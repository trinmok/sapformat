# Runbook — SAPFORMAT Generator

> กฎเหล็ก: **deploy ขึ้น 192.168.0.204 / แตะ NPM / แตะ Authentik = รอ user สั่งเสมอ** AI ห้ามทำเอง

## Deploy

```bash
# จากเครื่อง dev → server
scp -r sapformat-app/ <user>@192.168.0.204:<path>/sapformat-app/

# บน server
cd <path>/sapformat-app
cp .env.example .env            # เติม REDIS_PASSWORD ของ ASL
docker compose up -d --build

# smoke test
curl -s localhost:8000/api/customer/<รหัสสมาชิกทดสอบ>
```

ไม่มี DB/migration — deploy ใหม่ = build ใหม่ จบในคำสั่งเดียว

## ดู log / สถานะ

```bash
docker ps | grep sapformat
docker logs -f sapformat
```

## Rollback

```bash
git checkout <commit ก่อนหน้า> บนเครื่อง dev
scp -r ... แล้ว docker compose up -d --build
```

stateless ทั้งหมด — rollback = deploy ไฟล์เก่า ไม่มีอะไรต้อง migrate

## Config

| ที่ | ทำอะไร |
|---|---|
| `.env` | REDIS_HOST / REDIS_PORT / REDIS_PASSWORD (ใช้ของ ASL เดิม) |
| NPM | เพิ่ม proxy host 1 entry → container port 8000 + forward-auth |
| Authentik | สร้าง App + group whitelist gmail (แอดมิน = user/pass Authentik) |

## Troubleshooting

| อาการ | เช็ค |
|---|---|
| เปิด URL แล้ว 502/504 | `docker ps` — container ขึ้นไหม · NPM target ถูก port ไหม |
| ทุก ๆ customer = 404 | `.env` REDIS_HOST/PASSWORD · Redis ของ ASL รันอยู่ไหม |
| export คืน 400 encode | ชื่อมีอักขระนอก TIS-620 → แก้ชื่อต้นทางใน Redis |
| export คืน 400 senderAccount | UI ไม่ได้ส่ง field (หน้า browser cache — hard refresh) |
| ไฟล์เปิดแล้วตัวหนังสือเพี้ยน / ธนาคารไม่รับ | encoding ถูก save ทับโดย Excel/Notepad → ต้อง export ใหม่ ห้ามแก้ไฟล์เอง |
| byte ไม่ตรง golden | รัน byte-diff: `python3 -c "..."` (ดู TASKS ข้อ 7) ก่อน deploy ทุกครั้ง |

## Local dev (เครื่องที่ไม่มี docker/fastapi)

```bash
python3 -m py_compile app.py sapformat.py   # static gate
node --check static/app.js
```

runtime test จริง (uvicorn + Redis) = ทำได้บน .204 เท่านั้น · ห้ามเพิ่ม pytest/CI — guardrail โปรเจกต์ห้าม
