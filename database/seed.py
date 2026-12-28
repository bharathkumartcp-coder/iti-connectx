"""Loads fictional demo data. Run once, after schema.sql."""
import sys, pathlib, random
sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "backend"))
from app import connect
from werkzeug.security import generate_password_hash as hashed

random.seed(37)
towns = ["Nagercoil", "Thuckalay", "Kuzhithurai", "Marthandam", "Colachel"]
db = connect(); cur = db.cursor()
for i, town in enumerate(towns, 1):
    cur.execute("INSERT INTO itis (id,name) VALUES (%s,%s)", (i, f"ITI {town}"))

users = [("superadmin", "Super@123", "super_admin", None),
         ("officer", "Officer@123", "district_officer", None)]
users += [(t.lower(), "Iti@12345", "iti_admin", i) for i, t in enumerate(towns, 1)]
for name, pw, role, iti in users:
    cur.execute("INSERT INTO users (username,password_hash,role,iti_id) VALUES (%s,%s,%s,%s)",
                (name, hashed(pw), role, iti))

first = ["Arun", "Divya", "Karthik", "Meena", "Suresh", "Priya", "Vignesh", "Anitha", "Manoj", "Kavitha"]
courses = ["Electrician", "Fitter", "Welder", "COPA", "Mechanic Motor Vehicle"]
for n in range(1, 61):
    g = n % 10
    cur.execute("""INSERT INTO beneficiaries (student_id,name,iti_id,admission_no,gender,
        category,course,academic_year,status) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
        (f"STU{n:04}", f"{first[g]} {random.choice('ABKMPRS')}", (n - 1) % 5 + 1, f"ADM{n:04}",
         "Female" if g % 2 else "Male", random.choice(["SC", "SC", "SC", "ST"]),
         random.choice(courses), random.choice(["2025-2026", "2026-2027"]),
         random.choice(["Active", "Active", "Active", "Completed", "Discontinued"])))
db.commit()
print("Seeded 5 ITIs, 7 users, 60 beneficiaries")
