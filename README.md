# Relay CRM

A full-stack CRM and service-request management application built with React + Vite and Flask + SQLAlchemy.

## Features
- Dashboard with workload summary, status strip, request mix, 14-day trend and activity feed
- Customer management (create, edit, delete, search)
- Service requests with due dates, priorities and statuses
- Drag-and-drop Kanban board
- Request detail drawer with activity timeline and notes
- Overdue indicators and dashboard count
- CSV export
- Dark/light theme and `/` search shortcut
- Demo data spanning the last 14 days
- Responsive layout

## Single-platform deployment: Render

This project is configured to serve both the React frontend and Flask API from **one Render Web Service**. You can also create the PostgreSQL database on Render, keeping hosting and database management on the same platform.

### 1. Create a new Render PostgreSQL database
- In Render, create a new PostgreSQL database for Relay CRM.
- Do not reuse the database from your existing CRM.
- Copy the database's **Internal Database URL** for a web service in the same Render region.

### 2. Create one Render Web Service
Connect the GitHub repository containing this project and use:

| Setting | Value |
|---|---|
| Root Directory | Leave blank (repository root) |
| Runtime | Python |
| Build Command | `cd frontend && npm install && npm run build && cd ../backend && pip install -r requirements.txt` |
| Start Command | `cd backend && gunicorn app:app` |

Add environment variables:
- `DATABASE_URL`: Render PostgreSQL Internal Database URL
- `SECRET_KEY`: a long, randomly generated secret
- `CORS_ORIGINS`: `*` is not required for same-origin frontend/API requests; you may leave this unset for this single-service setup.

After deployment, the website and API share one domain:
- Website: `https://YOUR-SERVICE.onrender.com/`
- Health: `https://YOUR-SERVICE.onrender.com/api/health`
- Customers: `https://YOUR-SERVICE.onrender.com/api/customers`
- Dashboard: `https://YOUR-SERVICE.onrender.com/api/dashboard`

### 3. Optional demo data
For local development only, run `python seed.py` from the `backend` folder against a new/empty development database. It drops and recreates tables, so **never run it against a database containing data you need to keep**.

## Run locally

### Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

### Frontend (separate local dev server)
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend defaults to `http://localhost:5000/api`. For local Vite development, create `frontend/.env` with:
```env
VITE_API_URL=http://localhost:5000/api
```

## API endpoints
- `GET/POST /api/customers`
- `PUT/DELETE /api/customers/<id>`
- `GET/POST /api/requests`
- `GET/PUT/DELETE /api/requests/<id>`
- `GET/POST /api/requests/<id>/activity`
- `GET /api/dashboard`
- `GET /api/export/requests.csv`
- `GET /api/health`

## Important
- Authentication is not implemented yet. Do not enter real or confidential customer data into a public deployment until authentication and authorization are added.
- Use a separate PostgreSQL database for Relay CRM. Never reuse the database from the existing CRM.
- Render's free web services may spin down when idle. Check Render's current plan details for persistent database availability and pricing.
