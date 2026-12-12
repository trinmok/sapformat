# TASKS.md — SAPFORMAT Generator

👉 NEXT: ข้อ 12 — [user] deploy .204: scp + docker compose up -d --build
สถานะ: [ ] ยังไม่เริ่ม | [~] กำลังทำ | [x] เสร็จ | [!] ติดปัญหา
อัปเดตล่าสุด: 2026-10-06 00:10
ความคืบหน้า: 11/16 ข้อ (69%) — โค้ด+คู่มือ+auth เสร็จ · เหลือ deploy/test (user)

## Phase 1: Setup & Skeleton (W1)
- [x] 1. สร้างโครงสร้างไฟล์ (Dockerfile, docker-compose.yml,
      app.py, sapformat.py, templates/, static/, .env.example)
- [x] 2. ตั้งค่า Redis client อ่าน member:{no} (READONLY)
- [x] 3. endpoint GET /api/customer/{no}
- [x] 4. index.html + app.js (reuse JS เดิมจาก code.gs.txt) (W2)

## Phase 2: SAPFORMAT Writer (W1)
- [x] 5. sapformat.py — build_sapformat() + encode TIS-620
- [x] 6. Padding + Header + Trailer record (ตาม xlsx spec)
- [x] 7. Validate กับ JS เดิมแบบ byte-diff (cmp -l)
      → orchestrator รันเอง: 6198B identical=True

## Phase 3: UI & Export (W2)
- [x] 8. ฟอร์มกรอก + ตารางรายการ
- [x] 9. ปุ่ม Export → ดาวน์โหลด .txt (TIS-620)
- [x] 10. ล้างรายการ + ยอดรวม real-time

## Phase 4: Deploy & Test
- [x] 11. Authentik app + NPM forward-auth (orchestrator)
      ✅ App SAPFORMAT + ProxyProvider forward_single + policy
      ✅ group sapformat-users = 5 gmail + authentik Admins
      ✅ NPM host id=6 sapformat.coop.co → sapformat:8000
      ✅ outpost container ak-outpost-sapformat (ws connected)
      ✅ chain test: HTTP→301, /→302→/start, /start→302 sso authorize
- [ ] 12. [user] deploy .204: scp + docker compose up -d --build
      + DNS MikroTik sapformat.coop.co → 192.168.0.204
- [ ] 13. [user] test login จริง + test portal ธนาคาร + byte-check
      กับ DCB_04102026_172517.txt

## Phase 5: Docs (D1 = orchestrator)
- [x] 14. README.md
- [x] 15. docs/user-manual.md
- [x] 16. docs/api-reference.md + docs/runbook.md
      (ครบ 4 ฉบับ · docs นับแยกจาก 8 ไฟล์ code)

## 🚧 Blockers / Notes
- (รอ user) Authentik/NPM config, deploy, test portal — TASKS ข้อ 11-13
- (หมายเหตุ) Redis ใช้ตัวเดิม ASL — READONLY
- (หมายเหตุ) Encoding = TIS-620 · ห้ามมี auth ในโค้ด
- (หมายเหตุ) เครื่อง dev ไม่มี docker/fastapi — runtime test
  ทำได้ตอน deploy บน .204 เท่านั้น (static gates ผ่านหมดแล้ว)
- (จบ cycle 1) W1+W2 ด้วย deepseek-chat (flash tier) — ไม่ต้อง escalate pro
