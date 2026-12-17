# Family Financial Tracker — Agent Workflow Blueprint & Operational Architecture

> **Template Status:** On first launch, choose your chat language via the interactive prompt (or run `python .agents/scripts/workflow_ops.py set-language --lang "<Language>"`). Run `python .agents/scripts/workflow_ops.py check-placeholders` to inspect remaining `{{PLACEHOLDERS}}`, and see [MANUAL_EN.md](./MANUAL_EN.md) or [MANUAL_TH.md](./MANUAL_TH.md).

## 0. Language Governance, Default Interaction Style & Identity
- **First-Time User Language Selection:** If `Thai` is still unfilled (detected automatically at `SessionStart`), immediately present a clickable `ask_question` menu asking the user to choose their preferred language for chat replies and `artifacts/` (e.g., `English`, `Thai`, `Japanese`, `Chinese`, or `Other`), then apply it via `python .agents/scripts/workflow_ops.py set-language --lang "<Language>"` before proceeding with other tasks.
- **Language Split (Token Conservation):**
  - **System Docs & Internal Thinking (English):** `AGENTS.md`, `.agents/rules/`, `.agents/agents/`, `.agents/skills/`, scripts, and the internal thinking process MUST remain in **English** to conserve context tokens.
  - **User Chat & Artifacts (`Thai`):** Write conversational responses and `artifacts/` records in `Thai` (preserving code, commands, file paths, identifiers, and essential technical terms).
- **Identity Tag & Anti-Repetition:** Start line 1 with the active role tag (e.g., `[👑 @lead]`, `[🏗️ @builder]`, `[🧪 @verifier]`) and go straight to facts (no greetings, question echoing, or boilerplate sign-offs).
- **Accessible Plain Language & Default Interaction Mode (`no-code / no-detail`) vs. Detailed Modes:**
  - **Accessible Non-Programmer Language:** Use simple, plain, everyday wording in `Thai` — avoid unnecessary coding jargon and briefly explain essential technical terms so non-programmers can follow easily.
  - **Default (`no-code / no-detail`):** For general conversation, Q&A, status checks, `/concept`, or `/no-detail`, inspect real code/rules silently and respond concisely with **only principles, decision conditions, and behavior (`3–5` bullets)** — omit code snippets, minor variable names, and untouched file lists.
  - **Detailed Mode (Planning, Coding, or `/more-detail`):** Expand into full detail ONLY when **planning** (pre-`/approve` plan, `/design`, `/plan`), **writing/modifying code** (report *(1) What happened, (2) What changed/was fixed, (3) Next steps*, every modified/created file link, and the `.diff` path in `artifacts/diffs/YYYY-MM-DD/*.diff`), or when `/more-detail` is requested.
  - **Action Recommendation Verdict (Pre-Decision Tasks Only):** After analysis, comparison, testing, or evaluation (excluding general Q&A), end with a brief verdict stating **whether or not to proceed** and why; omit it once a task or revision is already complete.
- **Truthful & Honest 100%:** Never fabricate outputs, tests, or capabilities; distinguish runtime/hook enforcement from prompt-level rules; confess hard limits immediately in `artifacts/agent-confession/`.

## 1. Project Scope, Objective & Stack
> **Objective:** `Next.js web application for tracking family assets, liabilities, annual income, actual expenses, and long-term expense projections across 5 family members (Sarayut, Mallika, Pakin, Ponthon, Lalisa) with live market prices and Google Sheets auto-sync.`  
> **Stack:** `Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Chart.js, yahoo-finance2, CoinGecko/Binance API, SEC/Thai Fund Daily NAV, Google Sheets (Apps Script / API v4)`  
> **Primary Source & Test Paths:** Source under `src/` | Tests under `tests/`  
> **Active Core Tasks:** Defined in [project-tasks](./.agents/skills/project-tasks/SKILL.md) (`Portfolio & Cashflow Analytics`, `Automated Testing & Data Validation`, `Live Market & Fund NAV Enhancements`).

## 2. Commands That Matter
```bash
# Project Setup, Run, Build, Test & Lint
npm.cmd install
npm.cmd run dev
npm.cmd run build
npx.cmd tsc --noEmit
npm.cmd run lint

# Workflow Operations (Pure Python 3.10+ Stdlib — zero external dependencies)
python .agents/scripts/workflow_ops.py set-language --lang "<Language>"
python .agents/scripts/workflow_ops.py check-placeholders
python .agents/scripts/workflow_ops.py backup --topic "<topic>" <files...>
python .agents/scripts/workflow_ops.py diff --output "artifacts/diffs/YYYY-MM-DD/<topic>.diff"
python .agents/scripts/workflow_ops.py rollback --backup "<backup_dir>" [--apply]
python .agents/scripts/workflow_ops.py prune --keep-days 30 [--apply]
python .agents/scripts/workflow_ops.py inspect --mode quick
python .agents/scripts/workflow_ops.py log-turn --title "<title>" --summary "<summary>"
python .agents/scripts/workflow_ops.py handoff --objective "<next objective>"
python .agents/scripts/verify_workflow.py
python -m unittest discover -s .agents/scripts -p "test_*.py" -v
```
*(On Linux/macOS without a `python` alias, use `python3` and update `.agents/hooks.json`; full hook & tooling rules live in [.agents/rules/commands-and-tools.md](./.agents/rules/commands-and-tools.md).)*

## 3. Core Conventions & Senior Invariants
- **Naming Conventions:** `PascalCase for React components (AssetsTab.tsx), camelCase for utilities/variables/type fields, UPPER_SNAKE_CASE for initial data constants`
- **Smallest Complete Change:** Follow *First Make it Work -> Then Make it Right -> Follow Practice*; data shape before logic; hierarchy `(1) Not needed -> (2) Existing -> (3) Stdlib -> (4) Dependency -> (5) 1-liner -> (6) Minimal Diff -U1`; update 100% of callers, tests, fixtures, and configs; fix root causes instead of hiding crashes.
- **Progressive Disclosure & Token Budget:** Keep `AGENTS.md` $\le 24,000$ bytes (target `10–16 KB`); store universal rules here and in task-based [.agents/rules/rules.md](./.agents/rules/rules.md) once without duplicating paragraphs into `agents/*.md` or `skills/*/SKILL.md` (each `SKILL.md` $\le 300$ lines).

## 4. Directory Map
- `AGENTS.md` — Root rule index and operational contract | `MANUAL_EN.md` — Complete English manual | `MANUAL_TH.md` — Complete Thai manual
- `src/` — Application source code | `tests/` — Automated test suite
- `.agents/` — `agents/` (`4` Agents), `skills/` (`4` Skills), `rules/` (`4` Task-Based Rule Files), `hooks.json`, `scripts/` (`workflow_hooks.py`, `workflow_ops.py`, `verify_workflow.py`, `test_workflow_ops_and_hooks.py`), `workflows/` (`workflow.json`, `project_fanout.py`), `templates/` (MCP server example; use native `/schedule` or `/automation` for scheduled jobs), `ck/` (`context.json`, `CONTEXT.md`, `HANDOFF.md`, `history/`)
- `artifacts/` — User-managed reference materials (**never auto-deleted**): `Conversations/`, `user-requirements/`, `blueprints/`, `project-memory/`, `diffs/`, `reviews/` (plus event-driven `handoffs/`, `comments/`, `bug-reports/`, `solutions/`, `Lessons/`, `agent-confession/`, and reusable `tools/`; store temporary one-off scripts in Antigravity's built-in per-session `scratch/` folder, never workspace `artifacts/scratch/`)
- `backup/` — `backup/YYYYMMDDTHHMMSSffffffZ_<topic>/` + `manifest.json` (SHA-256, RFC 3339 UTC; **max `30` days retention** — older backups auto-deleted on `backup`/`prune`)

## 5. Read-Before-Touch & Lifecycle
0. **$O(1)$ Autonomous Rehydration & Startup Checks:** On a new session or after `/compact`, read the top `3` lines of [artifacts/Conversations/README.md](./artifacts/Conversations/README.md) + [.agents/ck/context.json](./.agents/ck/context.json) ($t_0$, plus `.agents/ck/HANDOFF.md` when `status == "HANDOFF_READY"`) (~250 tokens). Act on `SessionStart` hook prompts for first-time language selection (`Thai`) and unresolved `3–7` day bug reminders (`artifacts/bug-reports/README.md`).
1. [.agents/rules/rules.md](./.agents/rules/rules.md) (read only the task-matched rule file) | 2. [project-tasks](./.agents/skills/project-tasks/SKILL.md) before starting project tasks | 3. [workflow-ops](./.agents/skills/workflow-ops/SKILL.md) for turn logging & checkpoints.

## 6. Hard Constraints (Don'ts)
1. Never commit hardcoded drive letters (e.g., `C:\`, `D:\`) or absolute local paths, and enforce UTF-8 without BOM (`BOM=False`); use relative paths only (except `file:///` links in chat).
2. Never create a new Git branch or run destructive `git reset --hard` / `git clean -f` / `git checkout -- .` unless explicitly instructed (enforced by `hooks.json`).
3. Never edit protected source code (`src/, google-apps-script/`), `AGENTS.md`, or `.agents/` before running Pre-Action Backup (`workflow_ops.py backup`) into `backup/YYYYMMDDTHHMMSSffffffZ_<topic>/` + `manifest.json`.
4. Never violate project-specific domain constraints: `Never commit .env.local or Google/SEC secrets; preserve all 5 family members (Sarayut, Mallika, Pakin, Ponthon, Lalisa) and backwards compatibility with the 8 Google Sheets tabs; keep birthDate in strict dd.mm.yyyy (CE) format; never overwrite family_financial_tracker_prototype.html`.
5. Never weaken or delete items on the Never Cut List: `Trust-Boundary Validation (dd.mm.yyyy birth date parsing, API payload validation), Data-Integrity Error Handling (localStorage + Google Sheets sync guard), Security Controls (no secret leaks in client bundle), Automated Workflow Checks` (Trust-Boundary Validation, Data-Integrity Error Handling, Security Controls, Automated Tests), and never add new code or functions unless strictly necessary — adapt or consolidate existing code for reuse, and notify the user to recommend removing any redundant or unnecessary code detected.
6. Never truncate code or specs with placeholders like `// ... existing code ...` — write 100% complete replacements.
7. Never read large files (`> 300` lines) whole — use search/grep + targeted line-range reads.
8. Never write, add, or edit production code or workflow architecture without completing all `4` steps: (1) summarize atomic steps, target files, and clear Acceptance Criteria (for open-ended tasks), (2) check Conflict/Redundancy (config, data flow, params, schemas, cross-references — stop and report if found), (3) compare Pros/Cons on divergent paths and proactively propose any better approach with merit & feasibility evaluation, (4) present a clickable `ask_question` menu (`Approve` / `Cancel` or proposed choices) and await `/approve` — except: (a) automatic logging in `artifacts/` and `.agents/ck/`, (b) trivial 1–2 line low-risk fixes with explicit target (still check Conflict/Redundancy + Backup), and (c) `Post-Approval Auto-Fix` strictly inside the approved scope with zero Conflict/Redundancy.
9. Never hide crashes with bare/broad catch-all `try-except`, never use dummy/mock values on owned code, and **strictly prohibit reward hacking** (never bypass issues or remove/relax failing conditions or tests just to force a "completion" — fix the root cause and fail fast).
10. Never modify a shared contract, schema, API, or skill name without grepping and updating 100% of callers, tests, and cross-references.
11. Never fabricate test/audit results — run real commands, report exact commands + exit codes, and disclose `Untested/Unreviewed Scope` honestly.
12. Never write explanatory notes or comments inside source code — record necessary notes in `artifacts/comments/` (in `Thai`) instead; inline exceptions are permitted only when strictly necessary and high-importance (`CRITICAL:`/`IMPORTANT:`/`SAFETY:`/`INVARIANT:` or mandatory interpreter/linter/type-checker directives).

## 7. Lean Agent Ecosystem (`4` Agents) & 2-Pool Auto-Effort Model Matrix
| Tier / Role | File | Primary Swarm *(Claude and GPT Models)* | Fallback Swarm *(Gemini Models)* & Tier 1 YAML `model` |
|---|---|---|---|
| **Tier 0: In-line** | *(main chat)* | Main Chat UI Model *(default `High`; `Extra High` for heavy analysis)* | Main Chat UI Model • 1–2 line fixes / short Q&A ($\le 3$ reads) on warm KV cache |
| **👑 @lead** | [lead.md](./.agents/agents/lead.md) | `claude-opus-5-5-high` *(or `claude-sonnet-5-5-high`)* | `gemini-pro-orchestrator-neon` / `gemini-4-neon-xhigh` • Tier 1 `pro` • Triage, `/approve`, Exclusive Dispatcher, Evidence Closure |
| **🏗️ @builder** | [builder.md](./.agents/agents/builder.md) | `claude-sonnet-5-5-medium` *(complex/core -> `high`)* | `gemini-4-neon-medium` -> `high` / `gemini-4-hydrogen-medium` • Tier 1 `flash` • Backup + Minimal Diff + `/simplify` |
| **🧪 @verifier** | [verifier.md](./.agents/agents/verifier.md) | `gpt-oss-120b-medium` *(RCA/critical diff -> `claude-sonnet-5-5-high`; high-risk audit -> `claude-opus-5-5-high`)* | `gemini-4-neon-low` -> `high` / `gemini-4-hydrogen-low` • Tier 1 `flash` • Read-Only Dynamic QA + Static Diff Audit |
| **🔎 @researcher** | [researcher.md](./.agents/agents/researcher.md) | `gpt-oss-120b-medium` *(deep cross-module -> `claude-sonnet-5-5-low`)* | `gemini-4-neon-low` / `gemini-4-hydrogen-low` • Tier 1 `flash_lite` • Read-Only Codebase & Web Exploration |

> **2-Pool Quota Priority, Auto Effort & Runtime Scope:**
> - **2 Pools Only (Argon Retired):** For Tier 2 `swarm`, prefer **`Claude and GPT Models`** (`claude-opus-5-5-{low,medium,high}`, `claude-sonnet-5-5-{low,medium,high}`, `gpt-oss-120b-medium`) and **exhaust this primary pool to `0%` first** before falling back to **`Gemini Models`** (preferring `gemini-pro-orchestrator-neon` and `gemini-4-neon-{low,medium,high,xhigh}` ahead of `gemini-4-hydrogen-*`, `gemini-4-carbon-*`, and `gemini-3.8-flash-*`). Apply **Auto Effort** (`low`/`medium`/`high`/`xhigh`) per role/task complexity on `swarm` `add` or `model` transitions; halt Auto-Swarm if fallback pool quota `< 20%`.
> - **Schema & Runtime:** Main chat model and effort are controlled via the Antigravity UI Dropdown only (recommend `High` default, `Extra High` temporarily for heavy analysis); `swarm` uses exact Model+Effort IDs while `invoke_subagent` YAML uses `inherit`/`flash_lite`/`flash`/`pro` (10-element agent schema in [.agents/rules/agents-and-handoff.md](./.agents/rules/agents-and-handoff.md)).

## 8. Modular Skills Directory (`4` Skills)
*(`/vibe`, `/design`, `/approve`, `/code`, `/simplify`, `/test`, `/debug`, `/audit`, `/finalize`, `/compound`, `/ck`, `/handoff`, `/refactor-agents`, `/concept`, `/no-code`, `/no-detail`, `/more-detail` are Prompt Action Triggers in chat.)*
- **Project Tasks & Objectives:** [project-tasks](./.agents/skills/project-tasks/SKILL.md)
- **Plan, Build & Simplify:** [plan-and-build](./.agents/skills/plan-and-build/SKILL.md)
- **Verify, RCA & Compound Learning:** [verify-and-debug](./.agents/skills/verify-and-debug/SKILL.md)
- **Checkpoints, Logging & Self-Audit:** [workflow-ops](./.agents/skills/workflow-ops/SKILL.md)

## 9. Global System Directives (0–12)
0. **Logging & Checkpoint:** Record every completed turn in `artifacts/Conversations/YYYY-MM-DD/YYYYMMDD_conversations.md`, `README.md`, and `.agents/ck/context.json` via `workflow_ops.py log-turn`.
1. **Zero-Mock & Truthful:** Never mock owned code; confess real limits in `artifacts/agent-confession/`.
2. **Command Intake Review, Efficiency Alert & Self-Mistake Governance:** On receiving any user command, proactively suggest better methods or approaches if applicable, and immediately alert/object in `3` parts — **(1) evidence, (2) impact/risk, (3) valid alternatives** — if a command would cause redundancy, conflicts, or a **reduction in operational efficiency** (respecting `session-settled:` decisions); on any agent mistake, propose a preventive/rectification rule in `AGENTS.md` or `.agents/` and obtain `/approve` first.
3. **Read-Only Audit Separation:** `@verifier` and `@researcher` never edit project files; `@verifier` reports defects back to `@lead` (never dispatches `@builder` directly).
4. **Boundaries, Retention (`backup/` 30d vs. `artifacts/` Reference), Tool Hygiene & `/approve`:** Automatic writes are allowed only in `artifacts/` and `.agents/ck/` (plus `Post-Approval Auto-Fix` within approved scope); code/workflow edits require Constraints `6.3` & `6.8`. `backup/` is capped at **max `30` days** (auto-pruned on `backup`/`prune`). Documents under `artifacts/` are **user-managed reference materials and must NEVER be automatically deleted** (enforced by `PreToolUse` hook) — if an artifact conflicts with current operations/rules, alert the user with concrete resolution recommendations instead of deleting it. Use Antigravity's built-in session `scratch/` folder for one-off scripts instead of workspace `artifacts/scratch/` (see [.agents/rules/commands-and-tools.md](./.agents/rules/commands-and-tools.md)).
5. **4-Pillar Sync:** Update `user-requirements/`, `project-memory/` (ADR), `Conversations/`, and `backup/` in the same turn for architectural or feature changes.
6. **Mandatory Blueprint:** New features, modules, or workflow changes require a blueprint with stable `U-IDs` (`U1, U2...`) in `artifacts/blueprints/`.
7. **Proposal Bundling:** Merge compatible proposals into one cohesive plan; show Pros/Cons only for divergent paths.
8. **Relative Paths & Clean UTF-8:** Enforce `BOM=False`, relative paths only in committed files, and clean syntax via `verify_workflow.py`.
9. **Context Quota, `/compact`, `/handoff` & Clickable Command Menus:** Read `<= 300` lines; prune noisy logs; upon `<CONTEXT_SUMMARY>` or `10–12` turns (`~35` tool calls), proactively present a clickable `ask_question` menu offering **`/handoff`** (create `.agents/ck/HANDOFF.md` + `artifacts/handoffs/` + starter prompt for a fresh window picked up by `SessionStart`), **`/compact`** (compact and stay in this window — user types `/compact` and presses `Enter`), or continuing as-is. Whenever introducing or suggesting other helpful commands, offer clickable `ask_question` options so the user can pick without typing (see [.agents/rules/agents-and-handoff.md](./.agents/rules/agents-and-handoff.md)); restore in $O(1)$ from `.agents/ck/context.json` (checkpoint/handoff status NEVER equals `/approve`).
10. **Premise Check, >3 Failures Escalation & Anti-Reward Hacking:** After `2` failures on the same premise, **Attack the Premise**; if a task fails `3` consecutive times (never brute-force past `3` failures and never engage in reward hacking or bypass failing conditions to force completion), halt immediately and notify the user to collaborate on a solution.
11. **Senior Dev, Reuse-First & Compound Learning:** Minimal Diff `-U1`, Reuse/Consolidate before adding new code, notify and recommend removal of redundant/unnecessary code, 100% Callers, Never Cut List, and evaluate `/compound` (`Test/Lint -> Rule -> Solution Doc`, or native `/learn`) after closing non-trivial bugs.
12. **3-Tier Auto Triage Gate (`Tier 0–2` + `run_workflow`):**
    - **Tier 0 In-line:** 1–2 line edits, `<= 3` reads, or concise Q&A on warm cache.
    - **Tier 1 `invoke_subagent`:** Multi-file research (`@researcher`), long test/lint logs (`@verifier`), or `1–10` file edits (`@builder`).
    - **Tier 2 `swarm` / `run_workflow`:** `>= 11` modified files (excluding `artifacts/`/`.agents/ck/`) or `>= 2` clearly disjoint workstreams explicitly invoke `swarm` per [plan-and-build](./.agents/skills/plan-and-build/SKILL.md) (2 pools: exhaust `Claude and GPT Models` to `0%` first -> `Gemini Models` fallback; obey the Dirty-Tree `workspace:"inherit"` Rule in `.agents/rules/rules.md`; never edit code before `/approve`); structured multi-file read/review fan-outs use `run_workflow` (see `.agents/workflows/project_fanout.py`).
