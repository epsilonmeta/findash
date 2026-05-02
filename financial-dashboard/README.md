# FinDash — Financial Dashboard

A full-stack financial dashboard with treasury yield curves, live news, portfolio management with risk analytics, stock charts, and a social portfolio-sharing marketplace.

---

## Features

| Feature | Details |
|---|---|
| **Treasury Curves** | US, Japan, UK, Germany (EU), India, China, Australia, Canada — live yield curves, 2s10s spreads, historical charts, multi-country comparison |
| **News Flow** | Aggregated from 10 free RSS sources (Reuters, CNBC, MarketWatch, Bloomberg, Yahoo Finance, WSJ, FT, Seeking Alpha, The Economist) — no API key needed |
| **Portfolio Manager** | Add holdings, track P&L, allocation pie chart, position-level return bars, VaR (95%/99% historical simulation), annualised volatility |
| **Stock Charts** | yfinance-powered OHLCV charts (line / bar / candlestick) with volume, period selector, 30+ popular tickers in dropdown, live search |
| **Community** | Public portfolio leaderboard, user profiles, return stats visible to all |
| **Subscriptions** | Stripe-powered monthly subscriptions — pay to unlock full holdings of a creator's portfolio |
| **Auth** | Username + password, JWT tokens, bcrypt hashes |
| **Android** | Capacitor.js wraps the React build into a native Android APK |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI, SQLAlchemy, SQLite (swap to PostgreSQL for prod) |
| Auth | python-jose (JWT), passlib (bcrypt) |
| Data | yfinance (stocks + treasury), feedparser (RSS news) |
| Risk | numpy / scipy (VaR, volatility) |
| Frontend | React 18, Vite, Tailwind CSS, Recharts |
| State | Zustand + TanStack React Query |
| Payments | Stripe Checkout |
| Mobile | Capacitor.js → Android APK |

---

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 20+
- (Android) Android Studio + JDK 17

### 1. Backend

```bash
cd financial-dashboard/backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — at minimum set a strong SECRET_KEY

# Run
uvicorn main:app --reload --port 8000
```

API docs at http://localhost:8000/docs

### 2. Frontend

```bash
cd financial-dashboard/frontend

npm install
npm run dev
```

Open http://localhost:5173

---

## Configuration (`.env`)

```env
# Required
SECRET_KEY=change-me-to-a-random-64-char-string

# Optional — needed for Stripe payments
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
SUBSCRIPTION_PRICE_CENTS=999      # $9.99/month

# Optional — FRED API for extended US treasury data
# Get free key at https://fred.stlouisfed.org/docs/api/api_key.html
FRED_API_KEY=

# Optional — NewsAPI fallback
# Get free key at https://newsapi.org
NEWS_API_KEY=
```

> **Note**: The app works without Stripe or FRED/NewsAPI keys. Treasury data and news use yfinance + free RSS feeds by default.

---

## Stripe Setup (for subscriptions)

1. Create a [Stripe account](https://dashboard.stripe.com/register)
2. Copy test keys to `.env`
3. Set up webhook forwarding locally:
   ```bash
   stripe listen --forward-to localhost:8000/api/payments/webhook
   ```
4. Copy the webhook secret to `STRIPE_WEBHOOK_SECRET` in `.env`

---

## Android Deployment

```bash
# 1. Build the React app
cd frontend
npm run build

# 2. Back to project root
cd ..

# 3. Initialise Capacitor (first time only)
npx cap init FinDash com.findash.app --web-dir frontend/dist

# 4. Add Android platform (first time only)
npx cap add android

# 5. Sync and open in Android Studio
npx cap sync android
npx cap open android

# 6. In Android Studio: Build > Generate Signed Bundle/APK
```

> For the Android app to reach your backend, set `VITE_API_URL=https://your-production-url` in `frontend/.env.production` before building, **or** update `frontend/vite.config.js` proxy to point at your deployed server.

---

## Web Deployment (production)

### Backend — any Linux VPS / Railway / Render
```bash
pip install gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```
Switch `DATABASE_URL` to a PostgreSQL connection string for production.

### Frontend — Vercel / Netlify / Cloudflare Pages
```bash
cd frontend
npm run build          # outputs to frontend/dist
# Deploy dist/ to your static host
```
Set `VITE_API_URL=https://your-backend-url` in the host's environment variables.

---

## Project Structure

```
financial-dashboard/
├── backend/
│   ├── main.py              FastAPI app + CORS
│   ├── config.py            Settings (pydantic-settings)
│   ├── database.py          SQLAlchemy engine
│   ├── models.py            User, Portfolio, Holding, Subscription, Watchlist
│   ├── auth.py              JWT helpers
│   ├── routers/
│   │   ├── auth.py          /api/auth   — register, login, me
│   │   ├── treasury.py      /api/treasury — yield curves, history
│   │   ├── news.py          /api/news   — RSS aggregator
│   │   ├── stocks.py        /api/stocks — quotes, history, info
│   │   ├── portfolio.py     /api/portfolio — CRUD + VaR metrics
│   │   ├── users.py         /api/users  — public profiles
│   │   └── payments.py      /api/payments — Stripe subscriptions
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx          Router
│   │   ├── main.jsx         Entry point + Capacitor init
│   │   ├── index.css        Tailwind + design system
│   │   ├── api/index.js     Axios client + all API calls
│   │   ├── store/auth.js    Zustand auth store
│   │   ├── hooks/debounce.js
│   │   ├── components/
│   │   │   └── Layout.jsx   Sidebar + mobile header
│   │   └── pages/
│   │       ├── Auth.jsx     Login / Register
│   │       ├── TreasuryCurves.jsx
│   │       ├── NewsFlow.jsx
│   │       ├── Portfolio.jsx
│   │       ├── StockCharts.jsx
│   │       └── Community.jsx  (CommunityPage, UserProfilePage, PublicPortfolioPage)
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── index.html
└── capacitor.config.json    Android/iOS native wrapper config
```

---

## API Reference (key endpoints)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Get JWT token |
| GET | `/api/treasury/all-curves` | — | Snapshot of all countries |
| GET | `/api/treasury/curve/{country}` | — | Full yield curve |
| GET | `/api/treasury/history/{country}/{maturity}` | — | Historical yields |
| GET | `/api/news` | — | Aggregated news feed |
| GET | `/api/stocks/popular` | — | Popular tickers list |
| GET | `/api/stocks/history/{ticker}` | — | OHLCV history |
| GET | `/api/portfolio` | JWT | List my portfolios |
| POST | `/api/portfolio` | JWT | Create portfolio |
| POST | `/api/portfolio/{id}/holdings` | JWT | Add holding |
| GET | `/api/users` | — | Browse public users |
| POST | `/api/payments/subscribe/{username}` | JWT | Start Stripe checkout |

---

## Data Sources (all free)

- **Stocks & US Treasury yields**: [yfinance](https://github.com/ranaroussi/yfinance)
- **International treasury yields**: Reuters / Reuters Refinitiv tickers via yfinance
- **News**: RSS feeds — Reuters, CNBC, MarketWatch, Bloomberg, Yahoo Finance, WSJ, FT, Seeking Alpha, The Economist
- **Payments**: [Stripe](https://stripe.com) (test mode is free)
