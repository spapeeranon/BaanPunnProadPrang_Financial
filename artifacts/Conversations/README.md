# Conversations Vault

- 2026-12-17 — [👑 @lead]: [แก้ Error 403 การดึงราคา NAV กองทุนรวมไทย](./2026-12-17/20261217_conversations.md) — ปรับปรุง src/lib/marketData/thaiFunds.ts เพิ่ม browser headers + fallback /public/list + อัปเกรด SEC API เป็น POST ค้นหาตรงและรองรับ SEC_FACTSHEET_API_KEY / SEC_DAILY_INFO_API_KEY พร้อมทดสอบดึง SCBGOLDHRMF จริง (15.8339 บาท) และ next build ผ่าน Exit 0

- 2026-12-17 — [👑 @lead]: [Push โค้ดขึ้น GitHub Repository](./2026-12-17/20261217_conversations.md) — Commit 019ff27 (41 ไฟล์) และ push ขึ้น origin/main (BaanPunnProadPrang_Financial) สำเร็จ โดยเพิ่ม __pycache__/ ลง .gitignore และไม่หลุดไฟล์ .env.local หรือ backup/

- 2026-12-17 — [👑 @lead]: [เพิ่มกล่องราคา BTC/USD และแสดงวัน-เวลาดึงราคาหุ้น/BTC ล่าสุด](./2026-12-17/20261217_conversations.md) — ขยาย /api/market-prices ส่งคืน btcUsd, เพิ่ม formatDateTimeTH และแสดงกล่อง BTC/USD ข้าง USD/THB พร้อมวัน-เวลาดึงราคาหุ้นและ BTC ล่าสุด (tsc + next build + verify_workflow ผ่าน Exit 0)

- 2026-12-17 — [👑 @lead]: [ติดตั้งและตั้งค่า Antigravity Agent Workflow](./2026-12-17/20261217_conversations.md) — ติดตั้ง Antigravity Agent Workflow, ติดตั้ง Python 3.12, ตั้งค่าภาษาเป็น Thai และกรอกข้อมูลโปรเจกต์ Family Financial Tracker ครบทุกไฟล์ (0 placeholders คงเหลือ)

*(Entries are prepended automatically by `python .agents/scripts/workflow_ops.py log-turn`.)*
