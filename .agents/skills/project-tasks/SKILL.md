---
name: project-tasks
description: "Project-specific objectives, active task backlog, acceptance criteria, and domain constraints for Family Financial Tracker. Activate before planning, implementing, or verifying project tasks."
---

# Skill: project-tasks (`Family Financial Tracker`)

> **Setup Note:** Project goals, tasks, and acceptance criteria below are configured for `Family Financial Tracker`. Run `python .agents/scripts/workflow_ops.py check-placeholders` anytime to verify no placeholders remain.

## 1. Project Mission & Objectives
- **Project Name:** `Family Financial Tracker`
- **Primary Objective:** `Next.js web application for tracking family assets, liabilities, annual income, actual expenses, and long-term expense projections across 5 family members (Sarayut, Mallika, Pakin, Ponthon, Lalisa) with live market prices and Google Sheets auto-sync.`
- **Technology Stack:** `Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Chart.js, yahoo-finance2, CoinGecko/Binance API, SEC/Thai Fund Daily NAV, Google Sheets (Apps Script / API v4)`
- **Primary Directories:** Source `src/` | Tests `tests/`

## 2. Active Project Task Catalog
Add, reorder, or remove tasks as your roadmap evolves:

### Task 1 — `Portfolio & Cashflow Analytics`
- **Objective:** `Add trend charts and annual summary analytics comparing net worth, asset allocation, and cashflow across all 5 family members.`
- **Target Scope:** `src/` / `tests/`
- **Acceptance Criteria:** `Charts render cleanly for family overview and individual member views; npx.cmd tsc --noEmit and npm.cmd run build pass with 0 errors and 0 console errors.`

### Task 2 — `Automated Testing & Data Validation`
- **Objective:** `Add automated unit tests for birthDate (dd.mm.yyyy) age calculation, expense projections, and Google Sheets 8-tab serialization/deserialization.`
- **Target Scope:** `src/` / `tests/`
- **Acceptance Criteria:** `All unit tests pass with exit code 0, covering leap years, legacy 8-column Sheets fallback, and invalid input rejection.`

### Task 3 — `Live Market & Fund NAV Enhancements`
- **Objective:** `Improve ticker mapping for Thai mutual funds (RMF/SSF), US/Thai stocks, crypto, and optional SEC Thailand Open API integration.`
- **Target Scope:** `src/` / `tests/`
- **Acceptance Criteria:** `POST /api/market-prices returns live prices across stocks, crypto, Thai funds, and USD/THB with graceful per-item fallback and zero uncaught errors.`

## 3. Domain Constraints & Never Cut List
- **Domain Constraints (Hard Don'ts):** `Never commit .env.local or Google/SEC secrets; preserve all 5 family members (Sarayut, Mallika, Pakin, Ponthon, Lalisa) and backwards compatibility with the 8 Google Sheets tabs; keep birthDate in strict dd.mm.yyyy (CE) format; never overwrite family_financial_tracker_prototype.html`
- **High-Blast-Radius Modules:** `src/components/FamilyFinancialTracker.tsx, src/lib/googleSheets.ts, src/utils/calculations.ts, src/app/api/family-data/route.ts, src/app/api/market-prices/route.ts`
- **Never Cut List:** `Trust-Boundary Validation (dd.mm.yyyy birth date parsing, API payload validation), Data-Integrity Error Handling (localStorage + Google Sheets sync guard), Security Controls (no secret leaks in client bundle), Automated Workflow Checks`

## 4. Authoritative Verification Commands
- **Install / Setup:** `npm.cmd install`
- **Run / Dev:** `npm.cmd run dev`
- **Build:** `npm.cmd run build`
- **Test:** `npx.cmd tsc --noEmit`
- **Lint / Typecheck:** `npm.cmd run lint`

## 5. Task Readiness Checklist
Before requesting `/approve` on any task above:
1. Map the task to concrete files, callers, and data/config contracts (`Static-confirmed`).
2. Confirm zero Conflict/Redundancy with existing modules or rules.
3. Define measurable acceptance criteria and rollback steps (`U1, U2...`).
