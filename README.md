<div align="center">

# 🏪 Saarthi.ai

**An AI-powered shop management platform for India's shopkeepers** — speak or type a sale like you'd tell a friend and it becomes structured sales, stock, credit (udhaar) and profit numbers. Then just *ask your ledger* a question in Hindi, Hinglish or English — with the AI never allowed to touch the math.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](#-tech-stack)
[![Express](https://img.shields.io/badge/Express-4.19-000000?logo=express&logoColor=white)](#-tech-stack)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](#-tech-stack)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](#-tech-stack)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](#-tech-stack)
[![Gemini](https://img.shields.io/badge/Gemini-2.0--flash-4285F4?logo=googlegemini&logoColor=white)](#-tech-stack)
[![RAG](https://img.shields.io/badge/RAG-Ask%20Saarthi-8b5cf6)](#-ask-saarthi-rag)

[**🚀 Live App**](https://saarthi-ai-frontend.onrender.com) · [System Design Write-up](./SYSTEM_DESIGN.md)

</div>

<br/>

<p align="center">
  <img src="docs/screenshots/00-landing-hero.png" width="850" alt="Saarthi.ai landing page" />
</p>

---

## 📖 Table of Contents

- [What this is](#-what-this-is)
- [Features](#-features)
- [Architecture](#-architecture)
- [The Golden Rule — AI Never Calculates](#-the-golden-rule--ai-never-calculates)
- [Ask Saarthi (RAG)](#-ask-saarthi-rag)
- [Multi-Tenant Isolation](#-multi-tenant-isolation)
- [Product Walkthrough](#-product-walkthrough)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Database Schema](#-database-schema)
- [API Reference](#-api-reference)
- [System Design](#-system-design)
- [Deployment](#-deployment)
- [Live Demo](#-live-demo)

---

## 🧭 What this is

Small shop owners across India — kirana stores, tailors, freelancers — mostly don't maintain formal books. Saarthi.ai meets them where they already are: type or speak a sale the way you'd casually tell a friend ("sold ₹500 worth of milk"), and the app turns it into a structured, categorized entry on its own.

Every shop signs up as its own isolated **Tenant**, with one or more **Users** underneath it (owner + staff). From there the dashboard shows today's/week's/month's sales, expenses and net profit at a glance, low-stock and revenue-drop alerts fire automatically, and customer credit (**udhaar**) is tracked as an append-only ledger so a balance can never silently drift out of sync.

New: **Ask Saarthi** lets the owner simply ask — *"Ramesh ka kitna udhaar baaki hai?"*, *"is hafte sales kitni hui?"* — and get an answer grounded in their own records, with the exact entries it used shown underneath.

---

## ✨ Features

<table>
<tr><td width="33%" valign="top">

### 🧾 Entries
- **Speak-to-add**: type free text, speak it out loud, or snap a photo of a bill/khata page — AI turns it into a sale/expense entry
- Manual entry form as a fallback, always
- Full entry history with delete
- AI-written daily greeting summarizing today's numbers

</td><td width="33%" valign="top">

### 📊 Analytics & Reports
- Live dashboard: today / this week / this month
- Sales vs expenses charts (Area/Bar/Line/Pie)
- Category-wise breakdown of sales & expenses
- "Explain this number" AI popup on any stat card
- Date-range reports with CSV export

</td><td width="33%" valign="top">

### 📦 Stock & 💰 Udhaar
- Track items with unit, quantity & low-stock threshold
- Restock / usage / adjustment movement history
- Add customers and log credit given vs payments received
- Running balance always derived from the ledger, never stored
- AI-drafted WhatsApp-style reminders, sent by SMS or email

</td></tr>
<tr><td colspan="3" valign="top">

### 🔎 Ask Saarthi (RAG assistant)
- Chat with your own ledger in **Hindi, Hinglish or English**
- Retrieves the most relevant sales, expenses and udhaar records for *your shop only*, then answers from them
- **Every number is computed by the app, not the AI** — totals, udhaar balances and stock status come from tool calls into the same plain-JS services the dashboard uses
- Each answer shows the **records it was based on**; if the answer isn't in your data, it says so instead of guessing

</td></tr>
</table>

**Auth & accounts** — Register with email OTP verification or sign in with Google, JWT-based sessions, password reset flow, and a public `/system-health` status page for uptime checks.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    classDef user fill:#0c4a6e,stroke:#38bdf8,stroke-width:2px,color:#f0f9ff
    classDef api fill:#3b0764,stroke:#a78bfa,stroke-width:2px,color:#faf5ff
    classDef feat fill:#1e293b,stroke:#94a3b8,stroke-width:2px,color:#f1f5f9
    classDef rag fill:#4c1d95,stroke:#c4b5fd,stroke-width:2px,color:#f5f3ff
    classDef math fill:#78350f,stroke:#fbbf24,stroke-width:2px,color:#fffbeb
    classDef db fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#ecfdf5
    classDef ext fill:#831843,stroke:#f472b6,stroke-width:2px,color:#fdf2f8

    USER["👤 Shop owner<br/>React app (Vite)"]:::user

    subgraph SERVER ["⚙️ Backend: Node.js + Express"]
        API["🔐 API layer<br/>JWT login, tenant isolation, rate limits"]:::api

        subgraph FEATURES ["Features"]
            F1["🧾 Entries, Analytics,<br/>Stock, Udhaar, Alerts"]:::feat
            F2["🔎 Ask Saarthi<br/>(RAG assistant)"]:::rag
            F3["🔔 OTP and reminders<br/>(email and SMS)"]:::feat
        end

        MATH["🧮 Calculation services<br/>every total, balance and stock number<br/>is plain JavaScript, never the AI"]:::math
        JOBS["⏰ Daily jobs<br/>alerts and udhaar automation"]:::feat
    end

    DB[("🗄️ MongoDB Atlas<br/>shop records + search vectors")]:::db
    GEM{{"✨ Google Gemini<br/>reads text, voice and photos,<br/>writes answers, creates embeddings"}}:::ext
    MAIL{{"📨 Resend (email)<br/>TextBee (SMS)"}}:::ext

    USER -->|"HTTPS + JWT"| API
    API --> F1
    API --> F2
    API --> F3
    F1 --> MATH
    F2 -->|"numbers come from tools"| MATH
    JOBS --> MATH
    MATH -->|"tenant-scoped queries"| DB
    F2 -->|"vector search"| DB
    F1 -.->|"parse and narrate"| GEM
    F2 -.->|"embed and answer"| GEM
    F3 -.-> MAIL
```

**How to read it:** solid arrows are data flowing inside our system, dotted arrows are calls to outside services.

1. The owner's browser talks to the **API layer**, which checks the login and makes sure every request only touches *that shop's* data.
2. The request goes to one of three **features**: the regular app screens, the **Ask Saarthi** assistant, or email/SMS sending.
3. Anything involving a number goes through the **calculation services**, which are ordinary JavaScript reading from **MongoDB**. The AI never does the math.
4. **Gemini** is only used to understand what the owner typed or said, to phrase answers, and to turn records into search vectors for Ask Saarthi.

- **Frontend**: one React SPA with pages for Dashboard, Analytics, Stock, Udhaar, Alerts, Reports and Ask Saarthi, behind a login-gated layout.
- **Backend**: layered `routes → controllers → services/models`; every protected route sits behind JWT auth and a tenant-scoping helper.
- **geminiService**: quick-add parsing and narration. It never sees or produces final numbers.
- **ragService / embeddingService**: power Ask Saarthi (embed the question, retrieve this shop's records, answer through calculation tools).
- **statsService / udhaarService / stockService / alertService**: pure, reusable plain-JS modules that do every calculation in the app.

---

## 🧠 The Golden Rule — AI Never Calculates

> **The AI (Gemini) never calculates a number. All math — totals, percentages, balances, projections — is plain JavaScript on numbers already sitting in the database. Gemini only ever narrates or structures numbers it's handed.**

```mermaid
flowchart TD
    classDef input fill:#0f172a,stroke:#38bdf8,color:#e2e8f0,stroke-width:2px
    classDef ai fill:#0f172a,stroke:#f472b6,color:#e2e8f0,stroke-width:2px
    classDef stage fill:#0f172a,stroke:#a78bfa,color:#e2e8f0,stroke-width:2px
    classDef result fill:#065f46,stroke:#10b981,color:#ffffff,stroke-width:2px

    A(["🗣️ Free text / voice / photo"]):::input --> B["🤖 Gemini<br/>guesses type, amount, category"]:::ai
    B --> C["✅ Server-side validation<br/>validateQuickAdd.js"]:::stage
    C --> D(["💾 Entry saved to MongoDB"]):::result
    D --> E["📈 statsService<br/>plain JS: sums, %, balances"]:::stage
    E --> F["🤖 Gemini<br/>phrases the computed numbers"]:::ai
    F --> G(["💬 Greeting / alert / summary text"]):::result
```

This is why `/api/analytics/overview` and `/api/entries/stats` are **fast, DB-only endpoints** the dashboard renders from immediately — while `/api/analytics/summary`, the daily greeting, udhaar reminders and `/api/ask` are separate, slower, **AI-backed endpoints** the frontend loads independently so a flaky AI call never blocks real numbers from showing.

---

## 🔎 Ask Saarthi (RAG)

Ask Saarthi is a retrieval-augmented assistant over each shop's own ledger. The rule above still holds: retrieval finds *which records are relevant*, but any **total, balance or count** is produced by a tool that calls the same services as the dashboard.

```mermaid
flowchart TD
    classDef input fill:#0f172a,stroke:#38bdf8,color:#e2e8f0,stroke-width:2px
    classDef ai fill:#0f172a,stroke:#f472b6,color:#e2e8f0,stroke-width:2px
    classDef stage fill:#0f172a,stroke:#a78bfa,color:#e2e8f0,stroke-width:2px
    classDef db fill:#0f172a,stroke:#34d399,color:#e2e8f0,stroke-width:2px
    classDef result fill:#065f46,stroke:#10b981,color:#ffffff,stroke-width:2px

    Q(["💬 'Ramesh ka kitna udhaar baaki hai?'"]):::input --> E["🧬 Embed the question<br/>Gemini embeddings, 768-d"]:::ai
    E --> V["🔎 Vector search — this shop only<br/>Atlas $vectorSearch (cosine fallback)"]:::db
    V --> P["📋 Top matching records<br/>entries + udhaar transactions"]:::stage
    P --> G["🤖 Gemini answers from the records<br/>with function calling"]:::ai
    G -- "needs a total / balance / stock" --> T["🧮 Tools → existing services<br/>statsService · udhaarService · stockService"]:::stage
    T --> G
    G --> R(["✅ Answer + the records it used"]):::result
```

**How it works**

1. **Index** — whenever an entry or udhaar transaction is saved, a short text version of it is embedded and stored as a `LedgerChunk` (fire-and-forget, so indexing can never slow down or fail the original save). Deleting a record removes its chunk.
2. **Retrieve** — the question is embedded and matched against *that tenant's* chunks only, using MongoDB Atlas Vector Search. If the vector index isn't available, it transparently falls back to an in-app cosine search over the shop's most recent chunks.
3. **Answer** — Gemini receives the retrieved records plus three tools: `get_udhaar_balances`, `get_sales_expense_totals` and `get_stock_status`. Every figure in the reply comes from a tool result.
4. **Show your work** — the UI lists the records used under each answer, and the model is instructed to say "I couldn't find that" rather than guess.

**Safety properties**

- `tenantId` always comes from the verified JWT, never the request body; vector search, the fallback and every tool are tenant-scoped.
- Retrieved records are treated as untrusted data — the prompt tells the model to ignore any instruction found inside a record.
- Tool inputs are validated (strict `YYYY-MM-DD` dates, max 366-day range, regex-escaped customer names).
- If embedding or retrieval fails, tool-based answers (totals, balances, stock) still work.
- `/api/ask` sits behind the same AI rate limiter as the other Gemini endpoints.

**Measure it** — `backend/eval/questions.json` holds test questions with the facts a correct answer must contain; `npm run eval` runs them against a live backend and prints "X of Y correct".

---

## 🔒 Multi-Tenant Isolation

Every shop is a `Tenant`, and every other collection (`User`, `Entry`, `StockItem`, `UdhaarCustomer`, `UdhaarTransaction`, `Alert`, `LedgerChunk`) carries a `tenantId`. All reads/writes go through a `scopeToTenant` middleware helper — no controller is allowed to query a collection with a raw `tenantId` pulled straight from `req.body` or `req.params`, so one shop's data can never leak into another's dashboard or into another shop's AI answers.

---

## 🖼️ Product Walkthrough

### 1️⃣ Landing & Onboarding

<p align="center">
  <img src="docs/screenshots/01-landing-features.png" width="850" alt="Saarthi.ai feature highlights" />
</p>
<p align="center"><em>Speak-to-add entries, live sales analytics, smart stock alerts and credit tracking — the four pillars of the app.</em></p>

<p align="center">
  <img src="docs/screenshots/02-landing-steps.png" width="850" alt="Three-step setup" />
</p>
<p align="center"><em>Set up a shop in three steps — no formal bookkeeping knowledge required.</em></p>

### 2️⃣ Sign Up & Login

<table>
<tr>
<td width="50%">

**Login — email/password or Google**
<img src="docs/screenshots/03-auth-login.png" width="100%" alt="Login screen" />
</td>
<td width="50%">

**Create account — first 50 entries free**
<img src="docs/screenshots/04-auth-register.png" width="100%" alt="Registration screen" />
</td>
</tr>
</table>

### 3️⃣ Dashboard

<img src="docs/screenshots/05-dashboard.png" width="850" alt="Dashboard overview" />
<p align="center"><em>AI-written greeting up top, then today's/week's/month's sales, expenses, net profit and entry count at a glance.</em></p>

### 4️⃣ Adding an Entry — AI or Manual

<table>
<tr>
<td width="50%">

**Say what happened — AI parses it**
<img src="docs/screenshots/06-quickadd.png" width="100%" alt="Quick add entry via free text" />
</td>
<td width="50%">

**Manual entry form — always available**
<img src="docs/screenshots/07-manual-entry.png" width="100%" alt="Manual entry form" />
</td>
</tr>
</table>

### 5️⃣ Analytics

One dataset, four ways to read it. The same `/api/analytics/overview` response drives all four chart views below — switching tabs is instant (no refetch), and hovering any point shows the exact sales/expense split for that day. Pick whichever shape answers your question fastest: **Area** for the overall trend at a glance, **Bar** to compare specific days, **Line** to spot the exact day something changed, **Pie** for the sales-vs-expenses split over the whole range.

<table>
<tr>
<td width="50%">

**Area — overall trend**
<img src="docs/screenshots/08a-analytics-area.png" width="100%" alt="Sales vs expenses area chart" />
</td>
<td width="50%">

**Bar — day-by-day comparison, with tooltip**
<img src="docs/screenshots/08b-analytics-bar.png" width="100%" alt="Sales vs expenses bar chart" />
</td>
</tr>
<tr>
<td width="50%">

**Line — pinpoint the exact day something changed**
<img src="docs/screenshots/08c-analytics-line.png" width="100%" alt="Sales vs expenses line chart" />
</td>
<td width="50%">

**Pie — sales vs expenses split for the range**
<img src="docs/screenshots/08d-analytics-pie.png" width="100%" alt="Sales vs expenses pie chart" />
</td>
</tr>
</table>

Below the chart, `CategoryBreakdown` ranks categories by amount so an owner can answer "what's actually driving this number" in one glance, and `ExplainNumberModal` lets them tap any stat card to get a short AI-written explanation of it — grounded strictly in the numbers already computed by `statsService`, per the [golden rule](#-the-golden-rule--ai-never-calculates).

### 6️⃣ Stock

<table>
<tr>
<td width="50%">

**Add a stock item with a low-stock threshold**
<img src="docs/screenshots/09-stock-add.png" width="100%" alt="Add stock item" />
</td>
<td width="50%">

**Stock levels chart + item table**
<img src="docs/screenshots/10-stock-levels.png" width="100%" alt="Stock levels chart" />
</td>
</tr>
</table>

### 7️⃣ Credit (Udhaar)

<table>
<tr>
<td width="50%">

**Add a customer**
<img src="docs/screenshots/11-udhaar-add.png" width="100%" alt="Add udhaar customer" />
</td>
<td width="50%">

**Customer ledger + AI-drafted reminder**
<img src="docs/screenshots/12-udhaar-detail.png" width="100%" alt="Udhaar customer detail" />
</td>
</tr>
</table>

### 8️⃣ Alerts & Reports

<table>
<tr>
<td width="50%">

**Low-stock / revenue-drop alerts**
<img src="docs/screenshots/13-alerts.png" width="100%" alt="Alerts page" />
</td>
<td width="50%">

**Date-range reports with category breakdown**
<img src="docs/screenshots/14-reports.png" width="100%" alt="Reports page" />
</td>
</tr>
</table>

### 9️⃣ Ask Saarthi

<img src="docs/screenshots/15-ask-saarthi.png" width="850" alt="Ask Saarthi chat answering questions about udhaar and sales, with the records used shown" />
<p align="center"><em>Ask in Hindi, Hinglish or English. Numbers come from the app's own calculations, and "Records used" shows exactly which entries the answer was based on.</em></p>

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (Vite), React Router, Recharts, i18next, Tailwind CSS |
| Backend | Node.js, Express |
| Database | MongoDB + Mongoose |
| AI | Google Gemini (`gemini-2.0-flash`) — text, voice & image quick-add, narration, function calling |
| RAG | Gemini embeddings (`gemini-embedding-001`, 768-d) + MongoDB Atlas Vector Search, with in-app cosine fallback |
| Auth | JWT, bcryptjs, email OTP, Google Identity Services (`@react-oauth/google`) |
| Notifications | Resend (email, with Gmail API fallback), TextBee (SMS) |
| Jobs | node-cron (daily alert checks + udhaar automation) |
| Security | Helmet, express-mongo-sanitize, express-rate-limit, per-tenant query scoping |
| Testing | Jest, Supertest, mongodb-memory-server |
| Hosting | Render (backend + frontend), MongoDB Atlas |

---

## 📁 Project Structure

```
Saarthi.AI/
├── backend/
│   ├── src/
│   │   ├── config/          # DB connection
│   │   ├── controllers/     # auth, entries, analytics, stock, udhaar, alerts, reports, ask...
│   │   ├── middleware/      # JWT auth guard, tenant scoping, rate limiters
│   │   ├── models/          # Tenant, User, Entry, StockItem, UdhaarCustomer, UdhaarTransaction, Alert, LedgerChunk
│   │   ├── routes/          # Express routers
│   │   ├── services/        # geminiService, ragService, embeddingService, statsService, udhaarService, email/sms...
│   │   ├── jobs/            # alertCron, udhaarCron
│   │   ├── utils/           # jwt, cache, languages
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/              # backfillEmbeddings.js, runEval.js
│   ├── eval/                 # questions.json — accuracy test set for Ask Saarthi
│   ├── tests/                # Jest + Supertest integration & unit tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── dashboard/     # GreetingBanner, StatCard, QuickAdd, ManualEntryForm, ProfitGauge...
│   │   │   ├── analytics/     # SalesExpensesChart, CategoryBreakdown, ExplainNumberModal...
│   │   │   ├── stock/         # AddStockItemForm, StockLevelsChart, StockTable...
│   │   │   ├── udhaar/        # AddCustomerForm, CustomerDetail, AiReminderPanel...
│   │   │   ├── alerts/
│   │   │   └── layout/        # AppHeader
│   │   ├── pages/              # Landing, Auth, Dashboard, Analytics, Stock, Udhaar, Alerts, Reports, Ask, SystemHealth
│   │   ├── lib/                 # api.js, auth.js, format.js, i18next.js
│   │   ├── locales/             # en.json
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── docs/screenshots/
├── scripts/                  # migrate-language-pref-to-english.js
├── SYSTEM_DESIGN.md
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- A MongoDB connection string (Atlas free tier works fine)
- A Google Gemini API key
- (Optional) A Google OAuth Client ID for Google Sign-In
- (Optional) A [Resend](https://resend.com) API key for OTP/reminder emails, and a TextBee account for SMS reminders

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # fill in your own values
npm run dev                # or: npm start
```

API runs on `http://localhost:5000` by default.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env      # fill in your own values
npm run dev
```

Frontend runs on the default Vite port and talks to the backend via `VITE_API_URL`.

### 3. Ask Saarthi setup (one time)

New entries and udhaar transactions are indexed automatically. To index records that already existed:

```bash
cd backend
npm run backfill          # safe to re-run; skips records that are already indexed
```

**Recommended:** create an Atlas Vector Search index so retrieval is served by Atlas instead of the in-app fallback. In Atlas open the `ledgerchunks` collection → **Search Indexes** → **Create Search Index** → **Vector Search** → JSON editor, name it `ledger_vector_index`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "tenantId" }
  ]
}
```

To measure answer quality on your own data, fill in `backend/eval/questions.json` and run:

```bash
EVAL_TOKEN=<your JWT> EVAL_API_URL=http://localhost:5000 npm run eval
```

### 4. Tests

```bash
cd backend
npm test
```

Runs the Jest + Supertest suite against an in-memory MongoDB instance (`mongodb-memory-server`) — no real database needed.

---

## 🔐 Environment Variables

**`backend/.env`**

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign auth tokens |
| `JWT_EXPIRES_IN` | Token expiry (e.g. `7d`) |
| `PORT` | Port the API listens on |
| `GEMINI_API_KEY` | Google Gemini API key — powers quick-add, AI narration and Ask Saarthi |
| `GEMINI_MODEL` | Optional, defaults to `gemini-2.0-flash` |
| `EMBEDDING_MODEL` / `EMBEDDING_DIM` | Optional, default `gemini-embedding-001` / `768` (keep `EMBEDDING_DIM` equal to the Atlas index's `numDimensions`) |
| `RAG_VECTOR_INDEX` | Optional, name of the Atlas vector index (default `ledger_vector_index`) |
| `NODE_ENV` | Node environment |
| `RESEND_API_KEY` | Resend API key — when set, all email (OTP, reset, reminders, digest) is sent through Resend |
| `RESEND_FROM_EMAIL` | Sender, e.g. `Saarthi.ai <noreply@yourdomain.com>` (domain must be verified in Resend) |
| `TEXTBEE_API_KEY` / `TEXTBEE_DEVICE_ID` | TextBee (Android SMS gateway) credentials for udhaar SMS reminders |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID — used to verify Google Sign-In tokens |
| `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` / `GMAIL_SENDER_EMAIL` | Optional Gmail API credentials, used for email only if `RESEND_API_KEY` is not set |
| `CORS_ORIGINS` | Comma-separated list of allowed frontend origins |

**`frontend/.env`**

| Variable | Description |
|---|---|
| `VITE_API_URL` | `http://localhost:5000` locally; deployed backend URL in production |
| `VITE_GOOGLE_CLIENT_ID` | Same Google Client ID as the backend — safe to expose publicly |

Full, commented templates live in `backend/.env.example` and `frontend/.env.example`.

---

## 🗄️ Database Schema

```mermaid
erDiagram
    TENANT ||--o{ USER : has
    TENANT ||--o{ ENTRY : owns
    TENANT ||--o{ STOCKITEM : owns
    TENANT ||--o{ UDHAARCUSTOMER : owns
    TENANT ||--o{ ALERT : owns
    TENANT ||--o{ LEDGERCHUNK : indexes
    USER ||--o{ ENTRY : creates
    UDHAARCUSTOMER ||--o{ UDHAARTRANSACTION : logs
    ENTRY ||--o| LEDGERCHUNK : "embedded as"
    UDHAARTRANSACTION ||--o| LEDGERCHUNK : "embedded as"

    TENANT {
        string shopName
        string ownerName
        string businessType
        boolean isActive
    }
    USER {
        string name
        string email
        string authProvider "local / google"
        string languagePref "English / Hindi / Hinglish"
    }
    ENTRY {
        string type "sale / expense"
        number amount
        string category
        string description
        date date
    }
    STOCKITEM {
        string name
        string unit
        number currentQty
        number lowStockThreshold
        array movements "restock / usage / adjustment"
    }
    UDHAARCUSTOMER {
        string name
        string phone
        string email
    }
    UDHAARTRANSACTION {
        string type "credit / payment"
        number amount
        string note
    }
    ALERT {
        string type "revenue_drop / expense_spike / low_stock / category_zero"
        string severity "medium / high"
        string title
        string message
        boolean isRead
    }
    LEDGERCHUNK {
        string sourceType "entry / udhaar_txn"
        objectId sourceId
        string text
        array embedding "768 floats"
        date date
    }
```

| Collection | Purpose |
|---|---|
| **Tenant** | One shop/business. Every other collection carries a `tenantId` pointing back here, and every query is routed through a tenant-isolation helper. |
| **User** | Belongs to exactly one tenant; `local` (bcrypt-hashed password + OTP) or `google` auth provider. |
| **Entry** | A single sale or expense — the row everything else (stats, analytics, alerts) is computed from. AI never touches these numbers after creation. |
| **StockItem** | An inventory item with a low-stock threshold and a movement sub-log (`restock`/`usage`/`adjustment`) so quantity history is always auditable. |
| **UdhaarCustomer** | A customer the shop extends credit to. Balance owed is *never* stored — always derived from the ledger. |
| **UdhaarTransaction** | One ledger line (`credit` or `payment`) for a udhaar customer. Append-only: it can't be edited or deleted once written. |
| **Alert** | Deterministic-rule-triggered alert (low stock, revenue drop, etc.), at most one per `(tenant, type, day)`, optionally phrased by Gemini. |
| **LedgerChunk** | A *derived* search index for Ask Saarthi: one short text + embedding per entry/udhaar transaction. Never a source of truth — the real records are untouched. |

---

## 📡 API Reference

Base URL: `/api`. All routes except `register`/`login`/`google`/`forgot-password`/`reset-password`/`/system-health` require a `Bearer` JWT — the live backend URL only serves JSON under this base path, so opening it bare in a browser correctly shows a 404; hit `https://saarthi-ai-umhe.onrender.com/api/health` for a liveness check instead.

**How a request actually flows, end to end:**

```mermaid
flowchart LR
    classDef fe fill:#0f172a,stroke:#38bdf8,color:#e2e8f0,stroke-width:2px
    classDef mid fill:#0f172a,stroke:#fbbf24,color:#e2e8f0,stroke-width:2px
    classDef ctrl fill:#0f172a,stroke:#a78bfa,color:#e2e8f0,stroke-width:2px
    classDef svc fill:#0f172a,stroke:#f472b6,color:#e2e8f0,stroke-width:2px
    classDef db fill:#065f46,stroke:#10b981,color:#ffffff,stroke-width:2px

    A["🖥️ React SPA<br/>lib/api.js"]:::fe -->|"HTTPS + Bearer JWT"| B["🛡️ Helmet · CORS ·<br/>rate limiter"]:::mid
    B --> C["🔑 requireAuth<br/>verifies JWT → req.tenantId"]:::mid
    C --> D["🎯 Controller<br/>auth / entries / stock / udhaar / alerts / reports / ask"]:::ctrl
    D --> E["🧮 Service layer<br/>statsService · alertService · udhaarService · stockService"]:::svc
    D -.->|"quick-add / greeting / reminder / ask"| F["🤖 Gemini services<br/>geminiService · ragService"]:::svc
    F -.->|"tool calls"| E
    E --> G["🔒 scopeToTenant()<br/>tenantId always injected"]:::mid
    G --> H[("🗄️ MongoDB Atlas")]:::db
    H --> G --> E --> D --> A
```

Every arrow above is a real path in this repo — not aspirational. Full reasoning for each piece lives in [`SYSTEM_DESIGN.md`](./SYSTEM_DESIGN.md).

<details>
<summary><strong>Auth — <code>/api/auth</code></strong></summary>

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a shop + owner account directly |
| POST | `/register/request-otp` | Public | Request an email OTP to verify a new account |
| POST | `/register/verify-otp` | Public | Confirm the OTP and activate the account |
| POST | `/login` | Public | Email/password login |
| POST | `/google` | Public | Google Sign-In (login or signup) |
| POST | `/forgot-password` | Public | Request a password reset email |
| POST | `/reset-password` | Public | Reset password with the emailed token |
| POST | `/logout` | Public | Clear the session |
| GET | `/me` | Authenticated | Current user's profile |
| PATCH | `/language` | Authenticated | Update the AI's response language (English/Hindi/Hinglish) |

</details>

<details>
<summary><strong>Entries — <code>/api/entries</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/stats` | Today/week/month sales, expenses & net profit |
| GET | `/greeting` | AI-written one-line greeting summarizing today's numbers |
| GET | `/categories` | Distinct categories used so far, for autocomplete |
| POST | `/quick-add` | Free-text entry → Gemini guesses the fields → validated → saved |
| POST | `/quick-add/voice` | Base64 audio → Gemini transcribes & structures → validated → saved |
| POST | `/quick-add/image` | Base64 bill/khata photo → Gemini reads & structures → validated → saved |
| GET | `/` | List entries |
| POST | `/` | Create an entry manually |
| DELETE | `/:id` | Delete an entry |

</details>

<details>
<summary><strong>Ask Saarthi — <code>/api/ask</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| POST | `/` | Body `{ "question": "..." }` (max 500 chars). Returns `{ answer, sources, toolsUsed }` — `sources` are the ledger records the answer was based on, `toolsUsed` lists which calculation tools ran. AI rate-limited, tenant-scoped. |

</details>

<details>
<summary><strong>Analytics — <code>/api/analytics</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/overview` | Fast, DB-only chart data — never waits on AI |
| GET | `/summary` | AI-backed narrative summary, loaded independently of `/overview` |
| POST | `/explain-number` | AI explanation for a specific stat, on demand |

</details>

<details>
<summary><strong>Stock — <code>/api/stock</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/alerts/low-stock` | Items currently below their threshold |
| GET | `/` | List stock items |
| POST | `/` | Create a stock item |
| GET | `/:id` | Get one item + its movement history |
| POST | `/:id/restock` | Log a restock movement (increases quantity) |
| POST | `/:id/usage` | Log a usage movement (decreases quantity) |
| DELETE | `/:id` | Delete an item |

</details>

<details>
<summary><strong>Udhaar — <code>/api/udhaar</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/summary` | Total outstanding + top debtors |
| POST | `/run-daily-jobs` | Manually trigger the udhaar automation job |
| GET | `/customers` | List udhaar customers |
| POST | `/customers` | Add a customer |
| GET | `/customers/:id` | Get a customer + full transaction history |
| POST | `/customers/:id/transactions` | Log a `credit` or `payment` |
| GET | `/customers/:id/reminder` | AI-drafted WhatsApp-style reminder text |
| POST | `/customers/:id/send-reminder` | Send the reminder via SMS/email |
| DELETE | `/customers/:id` | Delete a customer |

</details>

<details>
<summary><strong>Alerts — <code>/api/alerts</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/unread-count` | Number of unread alerts |
| PATCH | `/read-all` | Mark every alert as read |
| POST | `/run` | Manually run the alert-check rules ("Run Check Now") |
| GET | `/` | List alerts |
| PATCH | `/:id/read` | Mark one alert as read |

</details>

<details>
<summary><strong>Reports — <code>/api/reports</code></strong></summary>

| Method | Route | Description |
|---|---|---|
| GET | `/` | Date-range report: totals, category breakdown, entry count |

</details>

<details>
<summary><strong>System Health — <code>/api/system-health</code></strong> (Public)</summary>

| Method | Route | Description |
|---|---|---|
| GET | `/` | Public status endpoint backing the `/system-health` page |

</details>

---

## 🧩 System Design

The five decisions that shape this codebase most — click through to [`SYSTEM_DESIGN.md`](./SYSTEM_DESIGN.md) for the full diagrams + reasoning behind each one:

| # | Decision | One-line summary |
|---|---|---|
| 1 | [AI Quick-Add Pipeline](./SYSTEM_DESIGN.md#1-ai-quick-add-pipeline) | Text/voice/photo → Gemini *guesses* → `validateQuickAddResult()` sanitizes & caps it → only then does it touch MongoDB |
| 2 | [Multi-Tenant Isolation](./SYSTEM_DESIGN.md#2-multi-tenant-isolation) | Every query is routed through `scopeToTenant()`, which injects `tenantId` last on reads and strips it from writes — no controller can accidentally cross tenants |
| 3 | [Alert Automation](./SYSTEM_DESIGN.md#3-alert-automation) | Deterministic JS rules decide *if* and *how severe* an alert is; Gemini only phrases the sentence, and a `(tenant, type, day)` unique index stops duplicate spam |
| 4 | [Udhaar Ledger Integrity](./SYSTEM_DESIGN.md#4-udhaar-ledger-integrity) | A customer's balance is never stored — it's always `sum(credit) − sum(payment)` recomputed from an append-only transaction log, so it can never silently drift |
| 5 | [Ask Saarthi: RAG with Grounded Numbers](./SYSTEM_DESIGN.md#5-ask-saarthi-rag-with-grounded-numbers) | Retrieval finds the relevant records per tenant; every figure in the answer comes from tool calls into the existing math services, never from the model |

```mermaid
flowchart TD
    classDef rule fill:#0f172a,stroke:#f472b6,color:#e2e8f0,stroke-width:2px
    classDef safe fill:#065f46,stroke:#10b981,color:#ffffff,stroke-width:2px

    R["🧠 Golden Rule<br/>AI never calculates a number"]:::rule --> P1["1️⃣ Quick-Add<br/>validated before save"]:::safe
    R --> P2["2️⃣ Tenant Isolation<br/>scoped on every query"]:::safe
    R --> P3["3️⃣ Alerts<br/>plain-JS thresholds, AI only phrases"]:::safe
    R --> P4["4️⃣ Udhaar Ledger<br/>balance always derived, never stored"]:::safe
    R --> P5["5️⃣ Ask Saarthi<br/>numbers come from tools, not the model"]:::safe
```

---

## ☁️ Deployment

- **Backend** → Render (root directory `backend`; build: `npm install`; start: `npm start`)
- **Frontend** → Render Static Site (root directory `frontend`; build: `npm run build`)
- **Database** → MongoDB Atlas (free tier)

Set `CORS_ORIGINS` on the backend to your deployed frontend URL, and `VITE_API_URL` on the frontend to your deployed backend URL. For email, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on the backend (a verified domain is required to email anyone other than your own Resend account). After the first deploy, run `npm run backfill` once and create the Atlas vector index (see [Getting Started](#3-ask-saarthi-setup-one-time)).

---

## 🌐 Live Demo

| | Link |
|---|---|
| **Frontend** | [saarthi-ai-frontend.onrender.com](https://saarthi-ai-frontend.onrender.com) |
| **Backend API** | [saarthi-ai-umhe.onrender.com](https://saarthi-ai-umhe.onrender.com) |

> ⏳ Hosted on Render's free tier — the backend spins down after inactivity, so the first request may take 30–60s to wake up. That's expected, not a bug.