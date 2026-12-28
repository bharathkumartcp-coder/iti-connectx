# ITI ConnectX (KKH-37), full-stack app

All data is fictional.

## Run
1. `mysql -u root -p < database/schema.sql`
2. `cd backend`, then `python -m venv venv` and activate it
3. `pip install -r requirements.txt`
4. Copy `.env.example` to `.env` and edit it
5. `python ../database/seed.py` (once)
6. `python app.py` (API at http://localhost:5000)

## Demo logins
| Role | Username | Password |
|---|---|---|
| Super Administrator | superadmin | Super@123 |
| District Officer | officer | Officer@123 |
| ITI Administrator | nagercoil, thuckalay, kuzhithurai, marthandam, colachel | Iti@12345 |

## API (send `Authorization: Bearer <token>`)
- `POST /api/login`
- `GET, POST /api/beneficiaries`; `PUT, DELETE /api/beneficiaries/<id>`
- `GET /api/dashboard`, `GET /api/report` (CSV)
- `GET, POST /api/itis`; `PUT /api/itis/<id>`
- `GET, POST /api/users`; `PUT /api/users/<id>`

Filters: `search, iti_id, category, course, academic_year, status, gender, sort, order`

## Frontend
Needs Node.js 18+. In a second terminal: `cd frontend`, `npm install`, `npm run dev`, then open http://localhost:5173. Keep Flask running.
