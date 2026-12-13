# Vantage CRM — Full-Stack Internal Sales CRM Platform

**Vantage CRM** is an internal enterprise Sales & Workforce CRM with strict separation between the **React + TypeScript frontend** and the standalone **Node.js + Express + JavaScript + MongoDB (Mongoose) backend**.

```text
Frontend (React + TypeScript + Tailwind)  <── REST API (/api/v1) ──>  Backend (Express + JS + Mongoose)  ──>  MongoDB
```

MongoDB is accessed exclusively by the backend.

---

## Architecture Documentation

| Document | Purpose |
| --- | --- |
| [`frontend-analysis.md`](./frontend-analysis.md) | Exhaustive audit of all 13 frontend pages, reusable components, forms, charts, drag-and-drop layouts, and RBAC matrix |
| [`backend-api-mapping.md`](./backend-api-mapping.md) | Complete mapping of every UI action to its `/api/v1/*` endpoint, permission guard, and Mongoose model |
| [`database-schema.md`](./database-schema.md) | All 20 MongoDB/Mongoose collections, fields, `ObjectId` relationships, enums, and compound/unique indexes |
| [`backend/README.md`](./backend/README.md) | Standalone Express + MongoDB backend setup, seeding, and test runner |
| [`frontend/README.md`](./frontend/README.md) | Standalone frontend setup and `VITE_API_BASE_URL` configuration |

---

## Key Capabilities

- **Admin-Controlled Signup & 4-Role RBAC:** `Admin`, `Manager`, `Sales Executive`, and `HR` roles with 37 backend-enforced permissions, Admin invite tokens (`VNT-*`), pending approval workflow, and strict HR/commercial data isolation.
- **Customizable Drag-and-Drop Dashboards:** Role-scoped Company, Team, Personal, and HR dashboards with per-user saved widget ordering, visibility, and column widths.
- **Automated Lead Scoring Engine:** Configurable firmographic, intent, behavioral, engagement, and negative scoring rules with live 0–100 score tiers (`Hot`, `Warm`, `Cold`) and transparent rule breakdowns.
- **Email Template Composer & Lead Email History:** Reusable merge-variable templates (`{{first_name}}`, `{{company_name}}`, etc.), outbound SMTP/logging, inbound reply tracking, and automatic timeline + score updates.
- **Deduplicated Lead-to-Deal Conversion & Kanban Pipeline:** Atomic conversion that reuses existing `Customer` records (compound unique index) plus a 7-stage drag-and-drop Kanban board with stage audit history.
- **Privacy-Hardened TV Sales Overview:** Fullscreen read-only office display auto-refreshing metrics and charts while stripping all customer and employee PII.

---

## Running Independently (Local Development)

### 1. Start the Standalone MongoDB Backend (`:5000`)
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

### 2. Run the Frontend Connected to the Standalone Backend
Create `.env.local` in the workspace root:
```bash
VITE_API_BASE_URL=http://localhost:5000/api/v1
```
Then run Vite:
```bash
npx vite --port 5173
```

### 3. Run Backend Automated Tests
```bash
cd backend
npm test
```
