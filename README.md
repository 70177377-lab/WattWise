# WattWise — AI Powered Smart Electricity Saving System

WattWise is a full-stack SaaS web application designed to help households and small facilities monitor electricity consumption, estimate monthly utility bills, analyze appliance energy footprints, and lower power costs using AI-powered recommendations.

---

## Key Features

- **Modern SaaS Dashboard**: Total consumption (kWh), estimated monthly bill, daily & monthly usage, saving percentage, AI Energy Efficiency Score gauge, interactive Daily / Weekly / Monthly consumption graphs, recent activity log, and actionable recommendations.
- **Energy Analytics**: Historical consumption trends, peak vs off-peak load breakdown, statistical anomaly/spike detection, linear trend consumption forecasts, and appliance efficiency share insights. Clearly distinguishes real user-logged readings from sample demo data.
- **Electricity Bill Calculator**: Configurable electricity tariff rates, fixed charges, and taxes with itemized breakdown charts, saved estimate history, and clear estimate-only disclaimers.
- **AI Energy Assistant**: Context-aware conversational advisor powered by the official OpenAI Python SDK on the backend. Injects your actual consumption logs, appliance wattage profile, and tariff settings while keeping API keys strictly server-side.
- **Appliance Monitoring**: Track Air Conditioners, Refrigerators, Fans, TVs, Washing Machines, Lights, Water Pumps, and custom devices using `Energy (kWh) = (Wattage × Quantity × Hours) / 1000` with appliance-wise charts.
- **Saving Recommendations**: Curated & OpenAI-generated personalized energy-saving actions with estimated kWh and cost savings.
- **Notifications, Profile & Settings**: Real-time unread notification badges, household profile management, password updates, Dark Navy / Clean Light theme toggle, and configurable tariff defaults.

---

## Technologies Used

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Recharts, Axios, Lucide React Icons
- **Backend**: Python, FastAPI, SQLAlchemy, Pydantic v2, OpenAI Official SDK, PyJWT, bcrypt, python-dotenv
- **Database**: SQLite for local development (SQLAlchemy ORM structured for effortless migration to PostgreSQL)

---

## Project Folder Structure

```text
WattWise/
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI widgets (StatCard, EfficiencyGauge, Modals)
│   │   ├── pages/            # All 9 core pages + AuthPage
│   │   ├── layouts/          # Responsive sidebar + top nav shell
│   │   ├── services/         # Axios client & API endpoints
│   │   ├── hooks/            # AuthContext & ToastContext
│   │   ├── assets/           # Static assets
│   │   └── styles/           # Tailwind & custom theme CSS
│   ├── public/
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── app/
│   │   ├── routes/           # FastAPI API routers
│   │   ├── controllers/      # Request orchestration controllers
│   │   ├── services/         # Business logic, analytics, OpenAI integration
│   │   ├── models/           # SQLAlchemy ORM models & Pydantic schemas
│   │   ├── middleware/       # JWT auth & bcrypt password hashing
│   │   ├── utils/            # Environment configuration loader
│   │   └── main.py           # FastAPI entrypoint
│   ├── requirements.txt
│   ├── .env                  # Local backend secrets (gitignored)
│   └── .env.example
├── README.md
└── .gitignore
```

---

## Backend Installation & Setup

1. Navigate to the backend folder:
   ```bash
   cd WattWise/backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # Windows PowerShell:
   .\venv\Scripts\Activate.ps1
   # macOS / Linux:
   source venv/bin/activate
   ```
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables in `backend/.env` (copy from `backend/.env.example`):
   ```env
   OPENAI_API_KEY=your_openai_api_key_here
   OPENAI_MODEL=gpt-4.1-mini
   DATABASE_URL=sqlite:///./wattwise.db
   SECRET_KEY=replace_with_a_long_random_secret_string
   FRONTEND_URL=http://localhost:5173
   ```
5. Start the FastAPI backend server:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   - Backend API: `http://localhost:8000`
   - Interactive Swagger Docs: `http://localhost:8000/docs`

### PostgreSQL Migration Note
To switch from SQLite to PostgreSQL, install `psycopg2-binary` (or `psycopg[binary]`) and update `DATABASE_URL` in `backend/.env` to:
```env
DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/wattwise
```

---

## Frontend Installation & Setup

1. Navigate to the frontend folder:
   ```bash
   cd WattWise/frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Configure `frontend/.env` (copy from `frontend/.env.example`):
   ```env
   VITE_API_BASE_URL=http://localhost:8000
   ```
   > **Security Notice:** Never place `OPENAI_API_KEY` or any secret keys in `frontend/.env` or Vite variables. All OpenAI calls run exclusively through the FastAPI backend.

4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   - Frontend URL: `http://localhost:5173`

---

## OpenAI API Key Setup

1. Obtain an API key from [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys).
2. Paste it into `WattWise/backend/.env` under `OPENAI_API_KEY=...`.
3. Set `OPENAI_MODEL=gpt-4.1-mini` (or another chat model supported by your OpenAI account).
4. Restart the backend `uvicorn` process so the updated `.env` is loaded.

---

## Demo Account

On first startup, WattWise automatically seeds a clearly labeled demo account so you can inspect charts and appliances right away:

- **Email:** `demo@wattwise.ai`
- **Password:** `Demo@1234`

You can also register a new personal account anytime and log your own kWh meter readings and appliances.

---

## Deploying to Render (Blueprint)

WattWise includes a root [`render.yaml`](./render.yaml) Blueprint that provisions:
1. **`wattwise-db`**: Managed PostgreSQL database
2. **`wattwise-api`**: FastAPI Python Web Service (`rootDir: backend`, health check `/api/health`)
3. **`wattwise-web`**: React/Vite Static Site (`rootDir: frontend`, SPA rewrite `/* -> /index.html`)

### Steps on Render
1. Go to [https://dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint**.
2. Connect your GitHub repository (`70177377-lab/WattWise`) and select the `main` branch.
3. When prompted for `OPENAI_API_KEY` (`wattwise-api`), paste your OpenAI key (or leave blank to run with deterministic fallback and add it later in Environment settings).
4. Click **Apply** — Render will deploy PostgreSQL, the FastAPI backend, and the React frontend automatically.
5. After deploy, if Render assigns a suffixed frontend URL (e.g. `https://wattwise-web-xxxx.onrender.com`), `*.onrender.com` CORS is already permitted, or you can update `FRONTEND_URL` on `wattwise-api` to match your exact custom domain.
