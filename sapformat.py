"""SAPFORMAT writer — TMB DCB TXN/WHT records, TIS-620 bytes."""
import math
from datetime import datetime

COMPANY_NAME = "สอ.นทพ.จำกัด"


def _encode(text):
    try:
        return str(text).encode("tis-620")
    except UnicodeEncodeError as e:
        raise ValueError(f"encode TIS-620 ไม่ได้: {text!r} ({e})") from e


def _pad_right(text, width):
    b = _encode(str(text).strip())
    return b[:width].ljust(width, b" ")


def _pad_left_zero(text, width):
    b = _encode(str(text).strip())
    return b[-width:].rjust(width, b"0")


def _digits_only(text):
    return "".join(ch for ch in str(text) if ch.isdigit())


def _fmt_amount(amount):
    baht = f"{float(amount):.2f}"
    whole, frac = baht.split(".")
    return _pad_left_zero(whole, 12) + b"." + _encode(frac)


def _process_date(effective_date):
    s = str(effective_date).strip()
    if len(s) == 10 and s[4] == "-" and s[7] == "-":
        return datetime.strptime(s, "%Y-%m-%d").strftime("%d%m%Y")
    if len(s) == 8 and s.isdigit():
        return s
    raise ValueError(f"รูปแบบวันที่ไม่ถูกต้อง: {effective_date!r} (ต้อง YYYY-MM-DD หรือ DDMMYYYY)")


def _make_txn(no, name, bank_accno, amount, sender_account, process_date):
    # 45 fields per xlsx "Transaction Line" = 1258 bytes
    ref = str(no).strip()
    if len(ref) < 6:
        ref = ref.zfill(6)
    raw_payee = _pad_left_zero(_digits_only(bank_accno), 10)
    branch_code = (b"0" + raw_payee[:3]).decode("ascii")
    sender_str = _pad_right("0" + _digits_only(sender_account), 20)
    payee_str = _pad_right("0" + raw_payee.decode("ascii"), 20)
    record = (
        _encode("TXN")
        + _pad_right(COMPANY_NAME, 120)          # Payer Name
        + _pad_right(name, 340)                  # Benef Name + mail + addr1-4 + postal
        + _pad_right(ref, 16)                    # Customer Reference
        + _encode(process_date)                  # Effective Date
        + _encode(process_date)                  # Pickup Date (same as effective)
        + _pad_right("THB", 53)                  # Currency + SAP fields (3+15+15+20)
        + sender_str                             # Debit Account 20
        + _fmt_amount(amount)                    # Payment Amount 9(12).9(2)
        + _encode("011")                         # TMB bank code
        + _pad_right(branch_code, 13)            # 0+branch + spaces = 16
        + payee_str                              # Beneficiary account 20
        + _pad_right("0400", 181)                # SMART/Bahtnet/delivery/advise...
        + _pad_right("OUR", 13)                  # Charge On Account of
        + _pad_right("DCB", 442)                 # Transaction Type + rest + filler
        + _encode("END")
    )
    if len(record) != 1258:
        raise ValueError(f"TXN record ยาว {len(record)} ไม่เท่ากับ 1258")
    return record


def _make_wht():
    # layout 1837 bytes — จาก code.gs.txt + golden sample (xlsx ไม่มี WHT section)
    record = (
        _encode("WHT")
        + _pad_right("", 13)
        + _encode("0000000000000")
        + _pad_right("", 2)
        + _encode("000000000000.00")
        + _pad_right("", 42)
        + _encode("000000000000.00000000000000.00")
        + _pad_right("", 42)
        + _encode("000000000000.00")
        + _pad_right("", 144)
        + _pad_right(COMPANY_NAME, 120)
        + _pad_right(".", 1398)
    )
    if len(record) != 1837:
        raise ValueError(f"WHT record ยาว {len(record)} ไม่เท่ากับ 1837")
    return record


def build_sapformat(items, sender_account, effective_date):
    if not items:
        raise ValueError("ไม่มีรายการข้อมูล")
    sender_digits = _digits_only(sender_account)
    if not sender_digits:
        raise ValueError("senderAccount ต้องเป็นตัวเลข")
    if len(sender_digits) > 10:
        raise ValueError(f"senderAccount {sender_account!r} เกิน 10 หลัก")
    process_date = _process_date(effective_date)
    out = bytearray()
    for it in items:
        no = str(it.get("no", "")).strip()
        name = str(it.get("name", "")).strip()
        bank_accno = str(it.get("bank_accno", "")).strip()
        amount = it.get("amount")
        if not bank_accno:
            raise ValueError(f"รายการ {no}: ไม่มีเลขบัญชี bank_accno")
        payee_digits = _digits_only(bank_accno)
        if not payee_digits:
            raise ValueError(f"รายการ {no}: bank_accno ไม่มีตัวเลข ({bank_accno!r})")
        if len(payee_digits) > 10:
            # b[-10:] จะตัดหัวทิ้งเงียบ ๆ = โอนเข้าบัญชีผิด — ต้อง fail ตรงนี้
            raise ValueError(f"รายการ {no}: เลขบัญชี {bank_accno} เกิน 10 หลัก")
        for label, text in (("ชื่อ", name), ("รหัส", no)):
            if any(ord(ch) < 32 for ch in text):
                # \r \n \t ทำให้ record 1258B แตกบรรทัด → ธนาคารปฏิเสธทั้งไฟล์
                raise ValueError(f"รายการ {no or '?'}: {label} มีอักขระควบคุม (ขึ้นบรรทัด/แท็บ)")
        try:
            amt = float(amount)
        except (TypeError, ValueError):
            raise ValueError(f"รายการ {no}: amount ไม่ถูกต้อง ({amount!r})") from None
        if not math.isfinite(amt) or amt < 0.005 or amt >= 1e12:
            raise ValueError(
                f"รายการ {no}: amount ต้องอยู่ระหว่าง 0.01 ถึง 999999999999.99"
            )
        out += _make_txn(no, name, bank_accno, amt, sender_digits, process_date)
        out += b"\r\n"
        out += _make_wht()
        out += b"\r\n"
    return bytes(out)
