# Unified Diffs Index (`-U1`)

*(Store generated `.diff` files under `YYYY-MM-DD/<topic>.diff` via `workflow_ops.py diff --output ...` and link them here.)*

- `2026-12-17` — [configure_workflow.diff](./2026-12-17/configure_workflow.diff): ตั้งค่าภาษาเป็น `Thai` และกรอกข้อมูลโปรเจกต์ `Family Financial Tracker` ลงในไฟล์เวิร์กโฟลว์ครบทุกไฟล์ (`0` placeholders คงเหลือ)
- `2026-12-17` — [btc_usd_and_price_timestamps.diff](./2026-12-17/btc_usd_and_price_timestamps.diff): เพิ่มกล่องราคา `BTC/USD` ข้างกล่อง `USD/THB` และแสดงวันที่-เวลาดึงราคาหุ้นและราคา BTC ล่าสุดแยกชัดเจน
- `2026-12-17` — [fix_thai_fund_nav_403.diff](./2026-12-17/fix_thai_fund_nav_403.diff): แก้ปัญหา `HTTP 403` จากแหล่ง NAV กองทุนรวมไทย (เพิ่ม Header เบราว์เซอร์ + Fallback v1 + อัปเกรด SEC Thailand API เป็นการค้นหาตรงและรองรับคีย์แยก 2 ชุด)
