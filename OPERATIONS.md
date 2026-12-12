# OPERATIONS — sapformat

## What it is
เว็บฟอร์ม (FastAPI + uvicorn) สำหรับสร้าง/ดาวน์โหลดเอกสาร sapformat
อ่านข้อมูลจาก Redis ของ ASL และถูกป้องกันด้วย SSO ผ่าน authentik outpost

## Containers / images / networks
| container | image | network | หมายเหตุ |
|---|---|---|---|
| sapformat | build `.` (python:3.12-slim, uvicorn:8000) | proxy (172.18.0.8) + asl_internal (external) | ports `127.0.0.1:8000:8000` |

IP pin: sapformat=172.18.0.8 (proxy) — กันชนหลัง reboot, NPM upstream คงที่
bind host เฉพาะ 127.0.0.1 เพื่อกันการ bypass auth จาก LAN

## Ports + traffic
- host: `127.0.0.1:8000` เท่านั้น
- `sapformat.coop.co` → NPM:443 → `auth_request` → `ak-outpost-sapformat:9000`
  → 401 → redirect ไป sso flow → login แล้ว NPM proxy ไป `sapformat:8000`
- อ่าน `asl-redis` แบบ read-only ผ่าน network `asl_internal`

## Config / env (path + ชื่อตัวแปรเท่านั้น)
- compose: `~/apps/sapformat/docker-compose.yml`
- env-file: `~/apps/sapformat/.env` (มี `.env.example` ใน git)
- ชื่อตัวแปร: `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`

## Deploy
```bash
cd ~/apps/sapformat
docker compose up -d --build
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/    # 200
```

## Rollback
```bash
cd ~/apps/sapformat
git log --oneline -5
# คืนโค้ดที่ commit ก่อนหน้า แล้ว
docker compose up -d --build
```

## ทดสอบว่าทำงาน (ทั้งเส้น)
```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://sapformat.coop.co/
# 302 -> https://sapformat.coop.co/outpost.goauthentik.io/start?rd=...
curl -sL -o /dev/null -w '%{http_code} %{url_effective}\n' https://sapformat.coop.co/
# 200 -> https://sso.coopafdc.com/if/flow/default-authentication-flow/?...
```

## Dependencies
- authentik + ak-outpost-sapformat (auth)
- asl-redis (ข้อมูล)
- NPM (TLS/routing)

## Known pitfalls
1) **DNS หลัง reboot** — compose มี `dns:`; ถ้า resolve ไม่ได้: `docker compose up -d --force-recreate sapformat`
2) **outpost env ผิดคู่ → login loop** — ตรวจ `/home/webapp-admin/.config/ak-outpost-sapformat/env` ว่า
   `AUTHENTIK_HOST` = internal API และ `AUTHENTIK_HOST_BROWSER` = public URL (ห้ามสลับ)
3) อย่าเปลี่ยน host port เป็น 0.0.0.0 — จะ bypass SSO
