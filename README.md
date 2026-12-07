# Intenext CRM — Customer & Service Management Dashboard

A full-stack Customer Relationship Management (CRM) and Service Management application built to manage customer information, service requests, operational workload, and performance insights in one workspace.

> **Live demo:** [Open Intenext CRM CRM](https://relay-crm-fgws.onrender.com/)  
> **Source code:** [GitHub repository](https://github.com/hkhimanshu26/Relay-CRM)

---

## Contents

- [Project overview](#project-overview)
- [Important project links](#important-project-links)
- [Technology stack](#technology-stack)
- [Features and how to use them](#features-and-how-to-use-them)
- [Analytics explained](#analytics-explained)
- [Intenext CRM AI Assistant](#intenext-crm-ai-assistant)
- [CSV exports](#csv-exports)
- [Database and data model](#database-and-data-model)
- [API reference](#api-reference)
- [Architecture and project structure](#architecture-and-project-structure)
- [Run locally](#run-locally)
- [Deployment on Render](#deployment-on-render)
- [Environment variables](#environment-variables)
- [Security and demo notes](#security-and-demo-notes)
- [Troubleshooting](#troubleshooting)

---

## Project overview

Intenext CRM provides a single workspace for maintaining customer records and tracking service requests from creation through completion. The dashboard gives a quick operational overview, while the Kanban board, activity history, analytics reports, CSV exports, and Gemini-powered assistant help users understand and manage their work.

The application is deployed as a **single Render Web Service**: the Flask backend serves the built React frontend and the JSON API from the same domain. A Render PostgreSQL database provides persistent storage.

### Assignment coverage

| Assignment requirement | Intenext CRM implementation |
|---|---|
| Add, view, edit and delete customers | Customers page and customer API |
| Store customer name and contact details | Name, email, phone and organisation |
| Create and manage service requests | Requests page and request API |
| Track Pending, In Progress and Completed | Request status controls and Kanban board |
| Dashboard summaries | Live dashboard metrics and activity |
| Search and filter | Global search and request filters |
| Responsive frontend | Responsive React interface |
| Backend APIs | Flask REST-style JSON endpoints |
| Database integration | SQLAlchemy with PostgreSQL on Render |
| Live public application | Render deployment |

---

## Important project links

### Application and source

| Resource | Link | Purpose |
|---|---|---|
| Live application | [https://relay-crm-fgws.onrender.com/](https://relay-crm-fgws.onrender.com/) | Open the Intenext CRM CRM interface |
| GitHub repository | [hkhimanshu26/Relay-CRM](https://github.com/hkhimanshu26/Relay-CRM) | Source code, commits and project files |
| Backend health check | [Open API health](https://relay-crm-fgws.onrender.com/api/health) | Check whether the Flask API is responding |

### Live API links

These are API endpoints, not separate user-interface pages. Opening a GET endpoint in a browser displays JSON data.

| API resource | Link | Description |
|---|---|---|
| Customers | [GET /api/customers](https://relay-crm-fgws.onrender.com/api/customers) | Returns customer records |
| Service requests | [GET /api/requests](https://relay-crm-fgws.onrender.com/api/requests) | Returns service requests |
| Dashboard summary | [GET /api/dashboard](https://relay-crm-fgws.onrender.com/api/dashboard) | Returns dashboard metrics and recent activity |
| Analytics — 7 days | [GET /api/analytics?period=7d](https://relay-crm-fgws.onrender.com/api/analytics?period=7d) | Seven-day analytics JSON |
| Analytics — 30 days | [GET /api/analytics?period=30d](https://relay-crm-fgws.onrender.com/api/analytics?period=30d) | Thirty-day analytics JSON |
| Analytics — 90 days | [GET /api/analytics?period=90d](https://relay-crm-fgws.onrender.com/api/analytics?period=90d) | Ninety-day analytics JSON |
| Analytics — 12 months | [GET /api/analytics?period=12m](https://relay-crm-fgws.onrender.com/api/analytics?period=12m) | Twelve-month analytics JSON |
| Analytics — all time | [GET /api/analytics?period=all](https://relay-crm-fgws.onrender.com/api/analytics?period=all) | All-time analytics JSON |
| Requests CSV | [Download requests CSV](https://relay-crm-fgws.onrender.com/api/export/requests.csv) | Downloads service-request report |

**Analytics interface:** Open the [live application](https://relay-crm-fgws.onrender.com/) and select **Analytics** from the left navigation. The analytics page is an in-app view, not a separate public route. The API links above expose the underlying report data as JSON.

### Hosting and database

- **Application hosting:** [Render](https://render.com/)
- **Render dashboard:** [https://dashboard.render.com/](https://dashboard.render.com/)
- **Database engine:** PostgreSQL, hosted on Render.
- **Database connection:** Configured privately through the Render environment variable named `DATABASE_URL`.

There is no public database browsing URL. PostgreSQL is accessed by the backend using its connection string; the connection string contains credentials and must not be published in this README, GitHub, screenshots, or the frontend. Use the Render dashboard while signed in to manage the database.

### External service and documentation

- [Google AI Studio](https://aistudio.google.com/) — create/manage the Gemini API key.
- [Google Gemini API documentation](https://ai.google.dev/gemini-api/docs) — Gemini API reference.
- [Flask documentation](https://flask.palletsprojects.com/)
- [React documentation](https://react.dev/)
- [Vite documentation](https://vite.dev/)
- [Flask-SQLAlchemy documentation](https://flask-sqlalchemy.palletsprojects.com/)
- [Render documentation](https://render.com/docs)

---

## Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 18 | Component-based user interface |
| Frontend tooling | Vite 6 | Development server and production build |
| Icons | Lucide React | Consistent interface icons |
| Styling | CSS | Responsive layout, themes and component styling |
| Backend | Python and Flask | Application server and API |
| ORM | Flask-SQLAlchemy / SQLAlchemy | Database models and queries |
| Database | PostgreSQL on Render | Persistent customer, request and activity data |
| Database driver | Psycopg 3 | PostgreSQL connectivity |
| AI integration | Google Gen AI SDK (Gemini) | CRM question answering and insights |
| Production server | Gunicorn | Runs Flask in production |
| Deployment | Render | Hosts the web service and PostgreSQL database |
| Version control | Git and GitHub | Source code and project history |

---

## Features and how to use them

### 1. Dashboard

The dashboard is the main overview of the workspace.

It provides:
- Total service requests.
- Total customers.
- Pending, in-progress and completed request counts.
- Overdue request count.
- Request creation trend.
- Request status distribution.
- Recent activity.
- Quick action to create a new request.
- Shortcut to export a complete CRM report.

**How it works:** The frontend requests the dashboard data from `GET /api/dashboard`. The backend calculates counts and recent activity from the current database records.

### 2. Customer management

The Customers page provides customer record management.

Available customer information:
- Customer name.
- Email address.
- Phone number.
- Organisation.
- Record creation date.

Available operations:
- **Add:** Create a customer record.
- **View:** Browse customer records and their associated service work.
- **Edit:** Update customer information.
- **Delete:** Remove a customer when it has no linked service requests. The backend prevents deleting a customer who still has requests, so linked records are not accidentally orphaned.
- **Search:** Find customers using the available search field.
- **Export:** Download a customer report as CSV.

**How it works:** Customer data is stored in PostgreSQL and accessed through the `/api/customers` endpoints. Email addresses are normalized to lowercase and duplicate email addresses are rejected.

### 3. Service request management

Service requests represent work that needs to be handled for a customer.

Each request can include:
- Request ID.
- Title.
- Description.
- Linked customer.
- Status.
- Priority.
- Due date.
- Creation date.
- Activity history.

Supported statuses:
- **Pending** — work has not started.
- **In Progress** — work is being handled.
- **Completed** — work has been finished.

Supported priorities:
- **Low**
- **Medium**
- **High**

Available operations:
- Create a request and link it to a customer.
- View request details.
- Edit request information.
- Change status and priority.
- Set or update a due date.
- Delete a request.
- Search and filter requests.
- Review request activity and notes.

The backend validates the linked customer, allowed status, allowed priority and date format before saving changes.

### 4. Kanban board

The Board page presents requests in three workflow columns:
- Pending
- In Progress
- Completed

It provides a visual way to understand the current workload and move requests through the service workflow. Request cards display useful details such as customer, priority and due-date information. Overdue work is visually highlighted.

### 5. Request details, activity timeline and notes

Opening a request displays its details and recorded activity.

The activity history can include:
- Request creation.
- Status changes.
- Priority changes.
- Notes added to the request.

This creates a basic chronological record of important request updates. Notes are limited to 500 characters by the backend.

### 6. Due dates and overdue tracking

A request is considered overdue when:
- It has a due date earlier than the current date; and
- Its status is not Completed.

Overdue information is reflected in request records, dashboard counts, analytics and assistant context. Completed requests are not counted as overdue.

### 7. Analytics

The Analytics page provides a deeper view of service performance. See [Analytics explained](#analytics-explained) for the metrics and reporting periods.

### 8. Intenext CRM AI Assistant

The floating **Ask Intenext CRM** assistant uses Google's Gemini API to answer questions about CRM records and provide operational insights. See [Intenext CRM AI Assistant](#intenext-crm-ai-assistant).

### 9. CSV reports and exports

The application supports exports for service requests, customers, analytics and the complete CRM report. See [CSV exports](#csv-exports).

### 10. Search

The global search field helps locate information in the workspace. Customer and request APIs also support server-side search parameters. The interface includes the `/` keyboard shortcut to focus search.

### 11. Notifications

The notification panel highlights relevant CRM alerts, including open overdue and high-priority requests. The **Mark all read** action stores the read state in the current browser's local storage.

These are in-app notifications. They are not email or browser push notifications.

### 12. Settings and appearance

The Settings page allows the user to:
- Change the displayed workspace name.
- Change the displayed profile name.
- Switch between light and dark themes.
- Reset the local preferences to their defaults.

Theme, workspace label, profile display name and notification read state are stored in browser local storage. They are browser-specific preferences, not shared database account settings.

### 13. Responsive interface

The interface adapts to different screen sizes, including desktop and smaller mobile layouts. Navigation, data tables, panels and the assistant are styled to remain usable on narrower screens.

---

## Analytics explained

Open the live app and select **Analytics** in the sidebar.

### Reporting periods

The report supports five periods:

| Period | Selection | Meaning |
|---|---|---|
| Last 7 days | `7d` | Current date and previous six days |
| Last 30 days | `30d` | Current date and previous 29 days |
| Last 90 days | `90d` | Current date and previous 89 days |
| Last 12 months | `12m` | Twelve-month reporting window |
| All time | `all` | All recorded data |

### Main metrics

- **Total requests:** Requests created during the selected reporting period.
- **Completion rate:** Completed requests divided by total requests in the selected period.
- **Overdue requests:** Open requests in the selected period whose due date has passed.
- **Customers added:** Customers created during the selected period.
- **Request volume:** Daily or monthly request creation trend.
- **Request status:** Pending, In Progress and Completed distribution.
- **Priority distribution:** Low, Medium and High priority counts.
- **Top customers:** Customers ranked by number of requests created during the selected period.

### Period comparison

For a bounded reporting period, selected-period totals are compared with the immediately preceding period of equal length. The report includes changes in request count, customer count, completed requests and completion rate.

### Resolution-time analysis

Resolution time is calculated using the recorded activity timestamp when a request changes to Completed.

The report includes:
- Average verified resolution time.
- Fastest verified resolution.
- Longest verified resolution.
- Resolution trend across the reporting period.
- Count of completed requests without a recorded completion timestamp.

Completed requests without a matching recorded completion event are excluded from resolution-time calculations rather than being assigned an estimated duration.

### Analytics export

Use **Export report** on the Analytics page to download a horizontal, spreadsheet-friendly CSV containing the selected-period summary, trend rows, top-customer data and available resolution/comparison metrics.

---

## Intenext CRM AI Assistant

The assistant is available through the floating **Ask Intenext CRM** control and the Help Center area.

### What it can do

1. **Smart CRM answers** — answer questions using CRM data, with customer names, request IDs, titles, priorities, statuses and due dates where relevant.
2. **Conversation context** — use recent messages in the currently open assistant conversation to understand follow-up questions.
3. **Interactive result cards** — show relevant customer and service-request cards. Selecting a request card opens the corresponding request; selecting a customer card takes the user to the customer list with that customer searched.
4. **CRM insights** — identify overdue work, high-priority open requests, upcoming due dates, workload concentration and recent request trends, with practical read-only recommendations.

### Example questions

- How many service requests do we have?
- Which requests are overdue?
- Show high-priority open requests.
- Which customers have the most open work?
- What is the status of request ID 6?
- Which requests are due in the next seven days?
- Compare the workload trend over recent weeks.
- What was the customer name of the pending request we discussed?

### How the AI integration works

1. The frontend sends the question and a limited recent conversation history to `POST /api/assistant`.
2. Flask reads a bounded CRM context from the database.
3. The backend sends the question, context and conversation history to the configured Gemini model using the Google Gen AI SDK.
4. Gemini returns a structured response.
5. The backend validates referenced IDs against the CRM records and returns the answer, result cards and insight text to the frontend.

The assistant is designed as a **read-only** helper. It does not create, edit or delete CRM records.

### Context and limitations

- Conversation context is held while the assistant panel remains open; it is not permanent cross-session chat history.
- The backend limits the number of customer and request records included in a prompt.
- The assistant uses summary totals for counts and is instructed not to invent CRM facts.
- AI responses depend on Gemini API availability, model availability and quota.
- The Gemini API key is stored on the backend as `GEMINI_API_KEY`; it must never be placed in frontend code or committed to GitHub.

---

## CSV exports

Intenext CRM includes four report types:

| Export | File name | Contents |
|---|---|---|
| Service requests | `relay-requests.csv` | Request ID, title, customer, status, priority, due date, overdue flag and creation date |
| Customers | `intenext-crm-customers.csv` | Customer ID, name, email, phone, organisation, creation date and request counts by status |
| Complete CRM report | `intenext-crm-complete-crm-report.csv` | Combined customer and request details, including customers without requests |
| Analytics | `intenext-crm-analytics-<period>.csv` | Summary, trend, top customers, comparison and resolution information for the selected period |

The customer, complete CRM and analytics reports are assembled in the frontend from the data already loaded by the application. The service-request CSV is generated by the backend endpoint.

---

## Database and data model

### Database technology

The deployed application uses **PostgreSQL hosted on Render**. SQLAlchemy provides the object-relational mapping layer, and Psycopg is the PostgreSQL driver.

For local development, the backend defaults to a SQLite database file when `DATABASE_URL` is not supplied.

### Main database models

#### Customer

Stores customer information:
- `id` — primary key.
- `name` — customer name.
- `email` — unique email address.
- `phone` — phone number.
- `organisation` — organisation name.
- `created_at` — record creation timestamp.

A customer can have multiple service requests.

#### ServiceRequest

Stores service work:
- `id` — primary key.
- `title` — request title.
- `description` — request description.
- `status` — Pending, In Progress or Completed.
- `priority` — Low, Medium or High.
- `due_date` — optional due date.
- `customer_id` — foreign key referencing Customer.
- `created_at` — creation timestamp.

Each request belongs to one customer and can have multiple activity records.

#### Activity

Stores request history:
- `id` — primary key.
- `request_id` — foreign key referencing ServiceRequest.
- `kind` — activity type, such as created, status, priority or note.
- `message` — activity description.
- `created_at` — activity timestamp.

Deleting a service request also deletes its related activity records through the configured relationship cascade.

### Relationship overview

```text
Customer
   |
   | one customer can have many requests
   v
ServiceRequest
   |
   | one request can have many activity entries
   v
Activity
```

### Database connection and privacy

The production database is not exposed as a public browser link. The Flask backend connects using the private `DATABASE_URL` environment variable configured in Render. Do not copy the connection string into source code, README files, screenshots, public issues or frontend environment variables.

The application calls `db.create_all()` during startup to create missing tables. It does not serve as a full schema migration system.

---

## API reference

Base URL:

```text
https://relay-crm-fgws.onrender.com/api
```

### Health

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Returns API service health |

### Customers

| Method | Endpoint | Description |
|---|---|---|
| GET | `/customers` | List customers |
| GET | `/customers?search=<term>` | Search customers |
| POST | `/customers` | Create a customer |
| PUT | `/customers/<id>` | Update a customer |
| DELETE | `/customers/<id>` | Delete a customer if it has no linked requests |

Example customer payload:

```json
{
  "name": "Aarav Sharma",
  "email": "aarav@example.com",
  "phone": "9876543210",
  "organisation": "Example Organisation"
}
```

### Service requests

| Method | Endpoint | Description |
|---|---|---|
| GET | `/requests` | List service requests |
| GET | `/requests?search=<term>` | Search requests |
| GET | `/requests?status=Pending` | Filter by status |
| POST | `/requests` | Create a request |
| GET | `/requests/<id>` | Get one request |
| PUT | `/requests/<id>` | Update a request |
| DELETE | `/requests/<id>` | Delete a request |

Example request payload:

```json
{
  "title": "Website access issue",
  "description": "Customer cannot access the dashboard.",
  "customer_id": 1,
  "status": "Pending",
  "priority": "Medium",
  "due_date": "2026-12-15"
}
```

Allowed status values: `Pending`, `In Progress`, `Completed`.

Allowed priority values: `Low`, `Medium`, `High`.

### Request activity

| Method | Endpoint | Description |
|---|---|---|
| GET | `/requests/<id>/activity` | List request activity |
| POST | `/requests/<id>/activity` | Add a note to a request |

Example note payload:

```json
{
  "message": "Customer was contacted and an update was shared."
}
```

### Dashboard and analytics

| Method | Endpoint | Description |
|---|---|---|
| GET | `/dashboard` | Dashboard totals, trend and recent activity |
| GET | `/analytics?period=7d` | Analytics for the selected period |
| GET | `/analytics?period=30d` | Analytics for the selected period |
| GET | `/analytics?period=90d` | Analytics for the selected period |
| GET | `/analytics?period=12m` | Analytics for the selected period |
| GET | `/analytics?period=all` | All-time analytics |

### AI assistant and export

| Method | Endpoint | Description |
|---|---|---|
| POST | `/assistant` | Ask the Gemini-powered CRM assistant |
| GET | `/export/requests.csv` | Download service-request CSV |

Example assistant payload:

```json
{
  "question": "Which requests are overdue?",
  "history": []
}
```

The assistant endpoint expects a JSON request body and a configured Gemini API key.

---

## Architecture and project structure

The production service serves the compiled React application and the Flask API from the same origin.

```text
Browser
   |
   v
Render Web Service
   |
   +---- React application (built by Vite)
   |
   +---- Flask JSON API
             |
             +---- SQLAlchemy ORM
             |         |
             |         v
             |    Render PostgreSQL
             |
             +---- Google Gemini API
                   (AI assistant requests)
```

Main project files:

```text
Relay-CRM/
├── backend/
│   ├── app.py              # Flask app, models and API endpoints
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Main React application and UI components
│   │   └── styles.css      # Application styling and responsive layouts
│   ├── package.json        # Frontend dependencies and scripts
│   └── vite.config.js      # Vite configuration
└── README.md               # Project documentation
```

---

## Run locally

### Prerequisites

Install:
- Python 3.10 or later.
- Node.js and npm.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/hkhimanshu26/Relay-CRM.git
cd Relay-CRM
```

### 2. Configure and run the backend

Windows PowerShell:

```powershell
cd backend
python -m venv venv
venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

macOS/Linux:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
```

The Flask server runs on:

```text
http://localhost:5000
```

If no `DATABASE_URL` is configured, the backend uses a local SQLite database file.

For AI assistant functionality, configure `GEMINI_API_KEY` in the backend environment. Without it, the rest of the CRM can run, but AI requests return a configuration error.

### 3. Run the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start Vite:

```bash
npm run dev
```

Open the local Vite URL printed in the terminal (normally `http://localhost:5173`).

### 4. Production frontend build

From the repository root:

```bash
cd frontend
npm install
npm run build
```

The generated production assets are written to `frontend/dist`, which Flask serves in the single-service deployment.

---

## Deployment on Render

The deployed project uses one Render Web Service for both frontend and backend, plus a Render PostgreSQL database.

### PostgreSQL database

1. Sign in to [Render Dashboard](https://dashboard.render.com/).
2. Create or select the PostgreSQL database dedicated to this project.
3. Copy the database's **Internal Database URL** for a web service in the same Render region.
4. Add it to the web service as `DATABASE_URL`.
5. Keep the URL private; do not commit it to GitHub.

### Web Service configuration

Connect the [GitHub repository](https://github.com/hkhimanshu26/Relay-CRM) to a Render Web Service and configure:

| Setting | Value |
|---|---|
| Root Directory | Leave blank (repository root) |
| Runtime | Python |
| Build Command | `cd frontend && npm install && npm run build && cd ../backend && pip install -r requirements.txt` |
| Start Command | `cd backend && gunicorn app:app` |

### Environment variables

Set the required variables in the Render service environment:

- `DATABASE_URL`
- `SECRET_KEY`
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (optional; the backend has a default model)

After deployment, verify:
- [Live application](https://relay-crm-fgws.onrender.com/)
- [Health endpoint](https://relay-crm-fgws.onrender.com/api/health)

Render may need to rebuild and restart the service after a code update or environment change. Free web services can spin down while idle, so the first request after inactivity may take longer.

---

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production: yes | PostgreSQL connection string; keep secret |
| `SECRET_KEY` | Production: yes | Flask session/signing secret; use a long random value |
| `GEMINI_API_KEY` | For AI assistant | Google Gemini API key; keep secret |
| `GEMINI_MODEL` | Optional | Gemini model identifier |
| `CORS_ORIGINS` | Optional | Allowed origins for API CORS configuration |
| `VITE_API_URL` | Local frontend development | Backend API base URL used by Vite frontend |

Do not commit real secrets or production connection strings. Use Render's Environment settings for production values and a local, untracked environment file for development.

---

## Security and demo notes

- The current assignment demo is publicly accessible and **does not implement login/authentication**. This keeps the evaluator's live link directly accessible, as authentication is not part of the stated assignment requirements.
- Do not enter real, confidential, regulated or sensitive customer information into the public demo.
- The Gemini API key and PostgreSQL connection string must remain backend-only secrets.
- The AI assistant is read-only and should not be treated as an automated action executor.
- The public GET API endpoints expose the demo CRM data. Do not store private customer information in the demo database.
- The local `seed.py` workflow described in earlier project notes is destructive: it drops and recreates tables. Do not run any destructive seed/reset script against a database containing records you need to preserve.

---

## Troubleshooting

### The website does not load

- Open the [health endpoint](https://relay-crm-fgws.onrender.com/api/health).
- Check the Render web service logs.
- Confirm the latest deployment completed successfully.

### Customer or request data does not load

- Check the browser developer console and Network tab.
- Verify the API endpoints are responding.
- Confirm `DATABASE_URL` is set correctly in Render.
- Check the Render PostgreSQL service status and web service logs.

### AI assistant returns an error

- Verify `GEMINI_API_KEY` is configured on the backend service.
- Check that `GEMINI_MODEL` is available to the API key.
- Check Gemini API quota and service availability.
- Never paste the API key into a public issue or commit it to the repository.

### CSV download does not start

- Check browser download permissions.
- Try the direct [requests CSV endpoint](https://relay-crm-fgws.onrender.com/api/export/requests.csv).
- For customer, analytics and complete CRM exports, use the relevant export action inside the application.

### Render service is slow on the first visit

A free Render web service may spin down after inactivity. Wait for it to wake up, then refresh the page.

---

## Project status

Intenext CRM is a working full-stack CRM demonstration with customer and service-request management, dashboard reporting, Kanban workflow, activity history, analytics, CSV exports, preferences and a Gemini-powered read-only assistant.

**Live demo:** [https://relay-crm-fgws.onrender.com/](https://relay-crm-fgws.onrender.com/)  
**GitHub:** [https://github.com/hkhimanshu26/Relay-CRM](https://github.com/hkhimanshu26/Relay-CRM)

---

*Built as a full-stack CRM and Service Management Dashboard project.*
