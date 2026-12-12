# API Reference — SAPFORMAT Generator

FastAPI เสิร์ฟทุกอย่างจาก container เดียว port 8000 (ผ่าน NPM + Authentik ข้างหน้า)

## GET /

serve หน้า UI (`templates/index.html`)

## GET /static/*

assets คงที่ (`static/app.js`)

## GET /api/customer/{no}

ดึงข้อมูลสมาชิกจาก Redis `member:{no}` — **READONLY** (hgetall เท่านั้น)

**200**
```json
{"mbname": "ชื่อ-สกุล", "bank_accno": "1234567890"}
```

**404**
```json
{"detail": "ไม่พบข้อมูลสมาชิก"}
```

## POST /api/export

สร้างไฟล์ SAPFORMAT และส่งกลับเป็น download

**Request**
```json
{
  "items": [
    {"no": "012754", "name": "ชื่อสมาชิก", "amount": "300.00"}
  ],
  "senderAccount": "1352394918",
  "effectiveDate": "2026-10-04"
}
```

| field | บังคับ | หมายเหตุ |
|---|---|---|
| items[].no | ✅ | รหัสสมาชิก (pad เป็น 6 หลักในไฟล์) |
| items[].name | ✅ | ถ้าว่าง server ใช้ mbname จาก Redis |
| items[].amount | ✅ | มากกว่า 0 — format เป็น 9(12).9(2) ตอน build |
| senderAccount | ✅ | `1352394918` หรือ `1352275075` |
| effectiveDate | ❌ | default = วันนี้ (Asia/Bangkok) |

**200** — body = ไฟล์ bytes (TIS-620, ไม่มี BOM)
```
Content-Disposition: attachment; filename="DCB_DDMMYYYY_HHMMSS.txt"
```
โครงสร้างต่อ 1 รายการ: `TXN` (1258 bytes) + `\r\n` + `WHT` (1837 bytes) + `\r\n`

**400** — `{"detail": "..."}`
- ไม่มี senderAccount
- amount ≤ 0 หรือไม่ใช่ตัวเลข
- encode TIS-620 ไม่ได้ (อักขระนอกชุด)
- รูปแบบ effectiveDate ผิด
- items ว่าง

**404** — `{"detail": "ไม่พบข้อมูลสมาชิก {no}"}` (ตัวใดตัวหนึ่งใน items)

## ตัวอย่าง (curl)

```bash
curl -s http://localhost:8000/api/customer/012754
curl -s -X POST http://localhost:8000/api/export \
  -H "Content-Type: application/json" \
  -d '{"items":[{"no":"012754","name":"ชื่อ","amount":"300.00"}],
       "senderAccount":"1352394918","effectiveDate":"2026-10-04"}' \
  -o DCB_test.txt
```
