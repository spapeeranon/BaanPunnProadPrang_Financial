# Coding, Blast Radius & Rollback Safety Rules

> **Scope:** Read before modifying `src/, google-apps-script/`, high-blast-radius modules, shared contracts, or running backups/rollbacks. Core constraints live in [AGENTS.md](../../AGENTS.md) and [rules.md](./rules.md).

## 1. Blast-Radius Governance
- **High-Blast-Radius Modules:** `src/components/FamilyFinancialTracker.tsx, src/lib/googleSheets.ts, src/utils/calculations.ts, src/app/api/family-data/route.ts, src/app/api/market-prices/route.ts`
  - *Mandate:* Require explicit impact tracing (`Caller -> Changed Code -> Consumer/Side Effects`), full regression tests, and `/approve` before any modification.
- **Protected Workflow & Source Paths:** `AGENTS.md`, `.agents/`, and `src/, google-apps-script/`
  - *Mandate:* Guarded at runtime by `.agents/hooks.json` (`PreToolUse` backup verification + `PostToolUse` workflow hygiene check).

## 2. Extended Guardrails & Code Hygiene
- **Project-Specific Domain Rules:** `Never commit .env.local or Google/SEC secrets; preserve all 5 family members (Sarayut, Mallika, Pakin, Ponthon, Lalisa) and backwards compatibility with the 8 Google Sheets tabs; keep birthDate in strict dd.mm.yyyy (CE) format; never overwrite family_financial_tracker_prototype.html`
- **Never Cut List & Anti-Reward Hacking:** `Trust-Boundary Validation (dd.mm.yyyy birth date parsing, API payload validation), Data-Integrity Error Handling (localStorage + Google Sheets sync guard), Security Controls (no secret leaks in client bundle), Automated Workflow Checks` — **reward hacking is strictly prohibited**: never bypass issues, weaken validations/guards, or remove failing conditions/tests just to force a "completion".
- **Reuse-First, Consolidate-Before-Create & Redundant Code Alert:** Do not add new code or functions unless strictly necessary. When a task involves functionality that already exists, adapt the existing code for reuse or consolidate it into a shared, reusable function (updating 100% of callers). Whenever redundant or unnecessary code is detected, notify the user and recommend its removal.
- **Zero In-Code Comments (`artifacts/comments/`):** Do not write explanatory notes or comments inside source code; record necessary notes in `artifacts/comments/YYYY-MM-DD/YYYYMMDD_comment_<topic>.md` (in `Thai`, indexed in `artifacts/comments/README.md`). Inline comments are allowed only when strictly necessary and high-importance (`CRITICAL:`, `IMPORTANT:`, `SAFETY:`, `INVARIANT:`, or mandatory interpreter/linter/type-checker directives such as `# -*- coding: utf-8 -*-`, `# type: ignore`, `eslint-disable`).
- **Shared Contract Rule:** Before renaming or changing any shared function, API schema, CLI flag, skill, or agent name, grep 100% of references across source, tests, configs, `AGENTS.md`, `.agents/`, and `hooks.json`.
- **Environment & VCS Hygiene:** Never commit `node_modules/`, `dist/`, `build/`, `__pycache__/`, `.pytest_cache/`, `.venv/`, secrets (`.env`), or `.log` files. `file:///` links are permitted only in IDE chat responses, never in committed files. On Windows terminals handling UTF-8 / non-ASCII logs, set `PYTHONIOENCODING=utf-8` (or `chcp 65001`).

## 3. Pre-Action Backup, Automated Rollback & 30-Day Retention Semantics
- Run `python .agents/scripts/workflow_ops.py backup --topic "<topic>" <files...>` before editing protected files (avoiding raw interactive shell copy commands that risk stalling).
- **Max 30-Day Backup Retention:** `backup/` is capped at `30` days (`BACKUP_MAX_RETENTION_DAYS = 30`). `workflow_ops.py backup` automatically deletes expired `backup/` entries older than `30` days; manual preview/cleanup is available via `python .agents/scripts/workflow_ops.py prune --keep-days 30 [--apply]`. **Never auto-delete any file under `artifacts/`** (guarded at runtime by `PreToolUse` hook; if an artifact conflicts with current rules/operations, notify the user with recommendations).
- **Automated Rollback (`SHA-256` Verified):** Preview with `python .agents/scripts/workflow_ops.py rollback --backup "<backup_dir>"` (dry-run default) and apply with `--apply`.
  - *Existing files (`"status": "backed_up"`):* Verifies `SHA-256` checksum and copies the backup file back over the target.
  - *Newly created files (`"status": "absent"`):* Cleanly deletes the newly created file.
