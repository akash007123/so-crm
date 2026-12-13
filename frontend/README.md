# Vantage CRM — Frontend Architecture & Standalone Setup Guide

The React + TypeScript + Tailwind CSS frontend lives in `/src` (served by Vite from the repository root so live preview on port 3000 stays active without breaking builds).

## Connecting Frontend to the Standalone MongoDB Backend

The frontend API client (`src/api/client.ts`) reads `VITE_API_BASE_URL` and automatically unwraps the standalone backend's `{ success, message, data, pagination }` JSON envelope.

1. Copy `frontend/.env.example` into `.env.local` at the project root:
   ```bash
   VITE_API_BASE_URL=http://localhost:5000/api/v1
   ```
2. Start the standalone MongoDB backend in one terminal:
   ```bash
   cd backend
   npm install
   npm run seed
   npm run dev
   ```
3. Start the Vite frontend dev server in another terminal:
   ```bash
   npx vite --port 5173
   ```
   *(Ensure `http://localhost:5173` is listed in `backend/.env` under `CORS_ORIGINS`.)*

## Frontend Capabilities Audited

See [`../frontend-analysis.md`](../frontend-analysis.md) for the complete page-by-page breakdown of all 13 pages, forms, charts, drag-and-drop dashboard customization, email template composer, automated lead scoring UI, and RBAC rules.
