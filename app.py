import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo

import redis
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from sapformat import build_sapformat, _process_date

app = FastAPI(title="SAPFORMAT Generator")
app.mount("/static", StaticFiles(directory="static"), name="static")

r = redis.Redis(
    host=os.getenv("REDIS_HOST", "127.0.0.1"),
    port=int(os.getenv("REDIS_PORT", "6379")),
    password=os.getenv("REDIS_PASSWORD") or None,
    decode_responses=True,
)


@app.get("/")
def home():
    path = "templates/index.html"
    if not os.path.isfile(path):
        raise HTTPException(404, "index.html ยังไม่พร้อม")
    return FileResponse(path)


@app.get("/api/me")
def me(request: Request):
    """ผู้ใช้ที่ login ผ่าน Authentik (ส่งต่อโดย nginx จาก outpost headers)"""
    return {
        "email": request.headers.get("x-authentik-email") or "",
        "username": request.headers.get("x-authentik-username") or "",
    }


@app.get("/api/customer/{no}")
def get_customer(no: str):
    raw = r.get(f"member:{no.strip()}")
    if not raw:
        raise HTTPException(404, "ไม่พบข้อมูลสมาชิก")
    data = json.loads(raw)  # member:{no} เก็บเป็น JSON string ไม่ใช่ hash
    return {"mbname": data.get("mbname", ""), "bank_accno": data.get("bank_accno", "")}


class Item(BaseModel):
    no: str
    name: str
    amount: str | float


class ExportBody(BaseModel):
    items: list[Item]
    senderAccount: str | None = None
    effectiveDate: str | None = None


@app.post("/api/export")
def export(body: ExportBody):
    if not body.senderAccount:
        raise HTTPException(400, "ต้องระบุ senderAccount")
    rows = []
    for it in body.items:
        no = it.no.strip()
        raw = r.get(f"member:{no}")
        if not raw:
            raise HTTPException(404, f"ไม่พบข้อมูลสมาชิก {no}")
        data = json.loads(raw)
        bank_accno = str(data.get("bank_accno") or "").strip()
        if not bank_accno:
            raise HTTPException(400, f"สมาชิก {no} ไม่มีเลขบัญชี bank_accno")
        name = it.name.strip() or data.get("mbname", "")
        rows.append({"no": no, "name": name, "bank_accno": bank_accno, "amount": it.amount})
    eff = body.effectiveDate or datetime.now(ZoneInfo("Asia/Bangkok")).strftime("%Y-%m-%d")
    try:
        data = build_sapformat(rows, body.senderAccount, eff)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    now = datetime.now(ZoneInfo("Asia/Bangkok"))
    stamp = f"{_process_date(eff)}_{now.strftime('%H%M%S')}"
    return Response(
        content=data,
        media_type="text/plain",
        headers={"Content-Disposition": f'attachment; filename="DCB_{stamp}.txt"'},
    )
