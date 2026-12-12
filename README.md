# SAPFORMAT Generator

ระบบสร้างไฟล์ SAPFORMAT (`.txt` fixed-width, encoding TIS-620) สำหรับโอนเงินให้ลูกค้า — เครื่องมือภายในสหกรณ์ ผู้ใช้ ≤10 คน งาน ≤20 รายการ/วัน

## ทำงานอย่างไร

กรอกรหัสลูกค้า + ยอดเงิน → ระบบดึงชื่อ/เลขบัญชีจาก Redis (อ่านอย่างเดียว) → เลือกบัญชีผู้ส่ง → กด Export → ดาวน์โหลดไฟล์ `DCB_DDMMYYYY_HHMMSS.txt` → import เข้า portal ธนาคาร

## Stack (LOCKED)

- Python 3.12 + FastAPI — container เดียว เสิร์ฟ static เอง
- Redis ตัวเดิมของ ASL Smart Loan (**READONLY**)
- static HTML + Vanilla JS (ไม่มี build step)
- TIS-620 bytes (single-byte ไม่มี BOM) · ไม่มี DB · ไม่มี auth ในโค้ด

## รัน

```bash
cp .env.example .env   # เติม REDIS_PASSWORD ของ ASL
docker compose up -d --build
```

สิทธิ์เข้าใช้ = NPM + Authentik forward-auth (กำหนด gmail ใน Authentik admin)

## เอกสาร

| ไฟล์ | เนื้อหา |
|---|---|
| [docs/user-manual.md](docs/user-manual.md) | คู่มือผู้ใช้ปลายทาง |
| [docs/api-reference.md](docs/api-reference.md) | endpoint + request/response |
| [docs/runbook.md](docs/runbook.md) | deploy, log, rollback, แก้ปัญหา |
| TASKS.md | สถานะงาน — ดู `👉 NEXT` บรรทัดบนสุด |
