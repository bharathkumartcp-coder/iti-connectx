import csv, io, os, re
from functools import wraps
import pymysql
from dotenv import load_dotenv
from flask import Flask, Response, abort, g, jsonify, request
from flask_cors import CORS
from itsdangerous import BadData, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()
app = Flask(__name__)
CORS(app, origins=os.getenv("FRONTEND_URL", "http://localhost:5173"))
signer = URLSafeTimedSerializer(os.environ["SECRET_KEY"])
ADMIN, OFFICER, SUPER = "iti_admin", "district_officer", "super_admin"
FIELDS = ["student_id", "name", "admission_no", "gender", "category", "course", "academic_year", "status"]
CHOICES = {"gender": ["Male", "Female", "Other"], "category": ["SC", "ST"],
           "status": ["Active", "Completed", "Discontinued"]}

def connect():
    return pymysql.connect(host=os.getenv("DB_HOST", "localhost"), user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"], database="iti_connectx",
        cursorclass=pymysql.cursors.DictCursor)

def query(sql, args=()):
    if "db" not in g:
        g.db = connect()
    with g.db.cursor() as cur:
        cur.execute(sql, args)
        rows = cur.fetchall()
    g.db.commit()
    return rows

@app.teardown_appcontext
def close(_):
    if "db" in g:
        g.db.close()

@app.errorhandler(HTTPException)
def http_error(e):
    return jsonify(error=e.description), e.code

@app.errorhandler(pymysql.err.IntegrityError)
def duplicate(_):
    return jsonify(error="Duplicate or invalid reference"), 409

def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else abort(400, "JSON object required")

def text(data, key, limit=100):
    value = str(data.get(key) or "").strip()
    if not value or len(value) > limit:
        abort(400, f"{key} is required (max {limit} characters)")
    return value

def allow(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            try:
                token = request.headers.get("Authorization", "").removeprefix("Bearer ")
                uid = signer.loads(token, max_age=8 * 3600)
            except BadData:
                abort(401, "Please log in")
            rows = query("""SELECT u.id,u.username,u.role,u.iti_id FROM users u
                LEFT JOIN itis i ON i.id=u.iti_id
                WHERE u.id=%s AND u.active AND COALESCE(i.active,1)""", (uid,))
            if not rows:
                abort(401, "Account disabled")
            g.user = rows[0]
            if g.user["role"] not in roles:
                abort(403, "Not permitted")
            return fn(*args, **kwargs)
        return wrapper
    return decorator

@app.post("/api/login")
def login():
    data = body()
    rows = query("""SELECT u.* FROM users u LEFT JOIN itis i ON i.id=u.iti_id
        WHERE username=%s AND u.active AND COALESCE(i.active,1)""", (text(data, "username", 50),))
    if not rows or not check_password_hash(rows[0]["password_hash"], str(data.get("password", ""))):
        abort(401, "Invalid username or password")
    user = {k: rows[0][k] for k in ("id", "username", "role", "iti_id")}
    return jsonify(token=signer.dumps(user["id"]), user=user)

def filters():
    """WHERE clause shared by list, dashboard and report. ITI admins are locked to their ITI."""
    where, args = ["1=1"], []
    if g.user["role"] == ADMIN:
        where.append("b.iti_id=%s"); args.append(g.user["iti_id"])
    elif request.args.get("iti_id"):
        where.append("b.iti_id=%s"); args.append(request.args["iti_id"])
    for key in ("category", "course", "academic_year", "status", "gender"):
        if request.args.get(key):
            where.append(f"b.{key}=%s"); args.append(request.args[key])
    if request.args.get("search"):
        where.append("(b.name LIKE %s OR b.student_id LIKE %s OR b.admission_no LIKE %s)")
        args += [f"%{request.args['search']}%"] * 3
    return " WHERE " + " AND ".join(where), args

def records():
    where, args = filters()
    sort = request.args.get("sort", "student_id")
    sort = sort if sort in FIELDS else "student_id"
    order = "DESC" if request.args.get("order") == "desc" else "ASC"
    return query("SELECT b.*, i.name AS iti FROM beneficiaries b JOIN itis i ON i.id=b.iti_id"
                 f"{where} ORDER BY b.{sort} {order}", args)

@app.get("/api/beneficiaries")
@allow(ADMIN, OFFICER)
def list_beneficiaries():
    return jsonify(records())

def clean_student():
    data = body()
    row = {k: text(data, k, {"student_id": 20, "admission_no": 30, "course": 60}.get(k, 100)) for k in FIELDS}
    for key, options in CHOICES.items():
        if row[key] not in options:
            abort(400, f"{key} must be one of {options}")
    year = re.fullmatch(r"(\d{4})-(\d{4})", row["academic_year"])
    if not year or int(year[2]) != int(year[1]) + 1:
        abort(400, "academic_year must look like 2026-2027")
    return row

def own_record(rid):
    if not query("SELECT id FROM beneficiaries WHERE id=%s AND iti_id=%s", (rid, g.user["iti_id"])):
        abort(404, "Record not found")

@app.post("/api/beneficiaries")
@allow(ADMIN)
def add_beneficiary():
    row = clean_student() | {"iti_id": g.user["iti_id"]}
    query(f"INSERT INTO beneficiaries ({','.join(row)}) VALUES ({','.join(['%s'] * len(row))})", list(row.values()))
    return jsonify(message="Beneficiary added"), 201

@app.route("/api/beneficiaries/<int:rid>", methods=["PUT", "DELETE"])
@allow(ADMIN)
def change_beneficiary(rid):
    own_record(rid)
    if request.method == "DELETE":
        query("DELETE FROM beneficiaries WHERE id=%s", (rid,))
    else:
        row = clean_student()
        query(f"UPDATE beneficiaries SET {','.join(k + '=%s' for k in row)} WHERE id=%s", [*row.values(), rid])
    return jsonify(message="Saved")

@app.get("/api/dashboard")
@allow(ADMIN, OFFICER, SUPER)
def dashboard():
    where, args = filters()
    def group(column):
        return query(f"SELECT {column} AS label, COUNT(*) AS total FROM beneficiaries b "
                     f"JOIN itis i ON i.id=b.iti_id{where} GROUP BY {column} ORDER BY label", args)
    by_category = group("b.category")
    return jsonify(total=sum(r["total"] for r in by_category), category=by_category,
                   iti=group("i.name"), course=group("b.course"), status=group("b.status"))

@app.get("/api/report")
@allow(ADMIN, OFFICER)
def report():
    out, cols = io.StringIO(), ["iti", *FIELDS]
    writer = csv.writer(out)
    writer.writerow(cols)
    for r in records():  # the quote prefix stops spreadsheet formula injection
        writer.writerow(["'" + r[c] if r[c].startswith(("=", "+", "-", "@")) else r[c] for c in cols])
    return Response(out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=beneficiaries.csv"})

@app.route("/api/itis", methods=["GET", "POST"])
@allow(ADMIN, OFFICER, SUPER)
def itis():
    if request.method == "GET":
        return jsonify(query("SELECT * FROM itis ORDER BY name"))
    if g.user["role"] != SUPER:
        abort(403, "Not permitted")
    query("INSERT INTO itis (name) VALUES (%s)", (text(body(), "name"),))
    return jsonify(message="ITI created"), 201

@app.put("/api/itis/<int:iid>")
@allow(SUPER)
def edit_iti(iid):
    data = body()
    query("UPDATE itis SET name=%s, active=%s WHERE id=%s",
          (text(data, "name"), bool(data.get("active", True)), iid))
    return jsonify(message="Saved")

@app.route("/api/users", methods=["GET", "POST"])
@app.route("/api/users/<int:uid>", methods=["PUT"])
@allow(SUPER)
def users(uid=None):
    if request.method == "GET":
        return jsonify(query("SELECT id,username,role,iti_id,active FROM users ORDER BY username"))
    data = body()
    role = data.get("role")
    if role not in (ADMIN, OFFICER, SUPER):
        abort(400, "Invalid role")
    iti = data.get("iti_id") if role == ADMIN else None
    if role == ADMIN and not iti:
        abort(400, "iti_id is required for an ITI administrator")
    active = bool(data.get("active", True))
    if uid == g.user["id"] and (role != SUPER or not active):
        abort(400, "You cannot remove your own access")
    password = str(data.get("password") or "")
    if (uid is None or password) and len(password) < 8:
        abort(400, "Password needs at least 8 characters")
    values = [text(data, "username", 50), role, iti, active]
    if uid is None:
        query("INSERT INTO users (username,role,iti_id,active,password_hash) VALUES (%s,%s,%s,%s,%s)",
              [*values, generate_password_hash(password)])
    else:
        query("UPDATE users SET username=%s,role=%s,iti_id=%s,active=%s WHERE id=%s", [*values, uid])
        if password:
            query("UPDATE users SET password_hash=%s WHERE id=%s", (generate_password_hash(password), uid))
    return jsonify(message="Saved")

if __name__ == "__main__":
    app.run(port=5000)
