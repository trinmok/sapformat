// SAPFORMAT Generator — Frontend (Vanilla JS)
// Port จาก code.gs.txt (UI logic) เท่านั้น — ตัวสร้างไฟล์ SAPFORMAT = sapformat.py (W1)

let txList = [];
let lastSearchedNo = ''; // รหัสที่ค้นหาสำเร็จล่าสุด — กันแถว "รหัส B ชื่อ A" (โอนผิดคน)
let confirmResolve = null; // callback ของ showConfirm (แทน dialog ยืนยันของเบราว์เซอร์)

/* --- แสดงผู้ใช้ที่ login ผ่าน Authentik (header ส่งโดย nginx) --- */
fetch('/api/me')
  .then(r => (r.ok ? r.json() : null))
  .then(d => {
    const email = d && (d.email || d.username);
    document.getElementById('userEmail').innerText = email || 'ไม่ทราบผู้ใช้';
    document.getElementById('userBox').title = email ? ('เข้าสู่ระบบด้วย ' + email) : 'ไม่พบข้อมูลผู้ใช้';
  })
  .catch(() => {
    document.getElementById('userEmail').innerText = 'ไม่ทราบผู้ใช้';
  });

/* --- DOM ready --- */
// default วันที่ทำรายการ = วันนี้
document.getElementById('effectiveDate').valueAsDate = new Date();

document.getElementById('searchBtn').addEventListener('click', searchMember);
document.getElementById('addBtn').addEventListener('click', addTransaction);
document.getElementById('exportBtn').addEventListener('click', exportFile);
document.getElementById('modalBtn').addEventListener('click', () => {
  if (confirmResolve) {
    const resolve = confirmResolve;
    confirmResolve = null;
    resolve(true);
  }
  closeModal();
});
document.getElementById('modalCancel').addEventListener('click', () => {
  if (confirmResolve) {
    const resolve = confirmResolve;
    confirmResolve = null;
    resolve(false);
  }
  closeModal();
});

// ปุ่มออกจากระบบใน topnav: ยืนยันด้วย showConfirm → redirect ไป sign_out ของ Authentik
document.querySelector('.btn-logout').addEventListener('click', async function () {
  const confirmed = await showConfirm(
    'ยืนยันออกจากระบบ',
    'ต้องการออกจากระบบ SAPFORMAT ใช่หรือไม่?<br>เมื่อออกแล้วจะต้องเข้าสู่ระบบใหม่เพื่อใช้งานต่อ'
  );
  if (!confirmed) return;
  window.location.assign('/outpost.goauthentik.io/sign_out?rd=' + encodeURIComponent(location.origin + '/'));
});

// Enter ที่ช่องรหัสลูกค้า → ค้นหา / ที่ช่องจำนวนเงิน → เพิ่มรายการ
document.getElementById('customerNo').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.keyCode === 13) {
    e.preventDefault();
    searchMember();
  }
});
document.getElementById('amount').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.keyCode === 13) {
    e.preventDefault();
    addTransaction();
  }
});

// แก้รหัสหลังค้นเจอ → ล้างชื่อ/บัญชีทันที (กันนำข้อมูลคนเดิมไปคู่รหัสใหม่)
document.getElementById('customerNo').addEventListener('input', function () {
  const v = this.value.trim().padStart(6, '0');
  if (v !== lastSearchedNo) {
    clearFields();
  }
});

/* --- ระบบจัดการ Modal --- */
function showModal(type, title, desc) {
  const modal = document.getElementById('customModal');
  const icon = document.getElementById('modalIcon');
  const titleEl = document.getElementById('modalTitle');
  const descEl = document.getElementById('modalDesc');
  const btn = document.getElementById('modalBtn');

  icon.className = 'modal-icon ' + type;
  btn.className = 'modal-btn ' + type;

  if (type === 'error') icon.innerHTML = '✕';
  else if (type === 'success') icon.innerHTML = '✓';
  else icon.innerHTML = '!';

  titleEl.innerText = title;
  descEl.innerHTML = desc;

  // โหมดแจ้งเตือนธรรมดา: ซ่อนปุ่มยกเลิก (จะถูกเปิดโดย showConfirm)
  document.getElementById('modalCancel').style.display = 'none';
  btn.innerText = 'ตกลง';

  modal.classList.add('active');
}

// Modal ยืนยัน (แทน dialog ยืนยันของเบราว์เซอร์) — คืน Promise<true|false>
function showConfirm(title, desc) {
  return new Promise((resolve) => {
    confirmResolve = resolve;
    showModal('warning', title, desc);
    document.getElementById('modalCancel').style.display = '';
    document.getElementById('modalBtn').innerText = 'ยืนยัน';
  });
}

function closeModal() {
  document.getElementById('customModal').classList.remove('active');
}

/* --- ระบบจัดการข้อมูล --- */
function escapeHTML(str) {
  if (!str) return '';
  return str.toString().replace(/[&<>'"]/g,
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

// GET /api/customer/{no} → { mbname, bank_accno } | 404
async function searchMember() {
  let customerNo = document.getElementById('customerNo').value.trim();
  if (!customerNo) {
    showModal('warning', 'ข้อมูลไม่ครบถ้วน', 'กรุณากรอกรหัสลูกค้าก่อนทำการค้นหา');
    return;
  }

  customerNo = customerNo.padStart(6, '0');
  document.getElementById('customerNo').value = customerNo;
  const statusEl = document.getElementById('searchStatus');
  statusEl.style.display = 'block';

  try {
    const res = await fetch('/api/customer/' + encodeURIComponent(customerNo));
    statusEl.style.display = 'none';

    if (res.status === 404) {
      showModal('error', 'ไม่พบข้อมูล', 'ไม่พบข้อมูลลูกค้ารหัสนี้');
      clearFields();
      return;
    }
    if (!res.ok) {
      showModal('error', 'เกิดข้อผิดพลาด', 'ไม่สามารถค้นหาข้อมูลได้ (HTTP ' + res.status + ')');
      clearFields();
      return;
    }

    const data = await res.json();
    document.getElementById('fullName').value = data.mbname || '';
    document.getElementById('bankAccount').value = data.bank_accno || '';
    lastSearchedNo = customerNo;
    // ค้นหาเจอ ให้ Focus ไปที่ช่องจำนวนเงินทันที
    document.getElementById('amount').focus();
  } catch (e) {
    statusEl.style.display = 'none';
    showModal('error', 'เกิดข้อผิดพลาด', 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้');
    clearFields();
  }
}

function addTransaction() {
  const customerNo = document.getElementById('customerNo').value.trim().padStart(6, '0');
  const fullName = document.getElementById('fullName').value;
  const bankAccount = document.getElementById('bankAccount').value;
  const amount = document.getElementById('amount').value;

  if (!fullName || !bankAccount) {
    showModal('warning', 'ข้อมูลไม่ถูกต้อง', 'กรุณาค้นหาและตรวจสอบข้อมูลลูกค้าให้ครบถ้วน');
    return;
  }
  if (customerNo !== lastSearchedNo) {
    // รหัสในช่องไม่ใช่ตัวที่ค้นมา → แถวจะมีชื่อ/บัญชีของอีกคน = โอนผิดคน
    showModal('warning', 'ข้อมูลไม่ตรงกัน', 'ข้อมูลด้านล่างไม่ตรงกับรหัสที่กรอก — กรุณาค้นหาข้อมูลใหม่ก่อนเพิ่มรายการ');
    return;
  }
  if (!amount || amount <= 0) {
    showModal('warning', 'จำนวนเงินไม่ถูกต้อง', 'กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท');
    return;
  }

  txList.push({ no: customerNo, name: fullName, amount: parseFloat(amount), bank_accno: bankAccount });

  updateTable();
  clearFields();
  document.getElementById('customerNo').value = '';
  // หลังเพิ่มเสร็จ ให้ Focus กลับไปที่ช่องรหัสลูกค้า เพื่อพิมพ์คนต่อไปได้เลย
  document.getElementById('customerNo').focus();

  document.getElementById('exportBtn').style.display = 'block';
}

function removeTx(index) {
  txList.splice(index, 1);
  updateTable();
  if (txList.length === 0) {
    document.getElementById('exportBtn').style.display = 'none';
  }
}

function updateTable() {
  const tbody = document.querySelector('#dataTable tbody');
  tbody.innerHTML = '';
  let totalAmt = 0;

  txList.forEach((tx, idx) => {
    totalAmt += tx.amount;
    tbody.innerHTML += `
      <tr>
        <td>${escapeHTML(tx.no)}</td>
        <td>${escapeHTML(tx.name)}</td>
        <td>${escapeHTML(tx.bank_accno)}</td>
        <td>${tx.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</td>
        <td style="text-align: center;"><button class="btn btn-danger" data-idx="${idx}">ลบ</button></td>
      </tr>`;
  });

  tbody.querySelectorAll('button.btn-danger').forEach(btn => {
    btn.addEventListener('click', function () {
      removeTx(parseInt(this.dataset.idx, 10));
    });
  });

  // ยอดรวม real-time + badge นับรายการใน header การ์ดขวา
  document.getElementById('totalRecords').innerText = txList.length + ' รายการ';
  document.getElementById('totalAmount').innerText = totalAmt.toLocaleString('th-TH', { minimumFractionDigits: 2 });

  // empty state แสดงเมื่อไม่มีรายการในตาราง
  const emptyEl = document.querySelector('.table-empty');
  if (emptyEl) {
    emptyEl.style.display = txList.length ? 'none' : 'flex';
  }
}

function clearFields() {
  document.getElementById('fullName').value = '';
  document.getElementById('bankAccount').value = '';
  document.getElementById('amount').value = '';
  lastSearchedNo = '';
}

// POST /api/export → ไฟล์ bytes (TIS-620) + Content-Disposition → download .txt
async function exportFile() {
  if (txList.length === 0) return;

  const senderSel = document.getElementById('senderAccount');
  const senderAccount = senderSel.value;
  const effectiveDate = document.getElementById('effectiveDate').value;

  if (!senderAccount) {
    showModal('warning', 'ข้อมูลไม่ครบถ้วน', 'กรุณาเลือกบัญชีผู้ส่งเงิน');
    return;
  }
  if (!effectiveDate) {
    showModal('warning', 'ข้อมูลไม่ครบถ้วน', 'กรุณาระบุวันที่ทำรายการ (มีผล)');
    return;
  }

  const selAccountText = senderSel.options[senderSel.selectedIndex].text;
  const totalText = document.getElementById('totalAmount').innerText;
  const confirmed = await showConfirm(
    'ยืนยันการสร้างไฟล์ SAPFORMAT',
    `บัญชีผู้โอน: ${escapeHTML(selAccountText)}<br>` +
    `จำนวน: ${txList.length} รายการ<br>` +
    `ยอดรวม: ${totalText} บาท<br><br>` +
    `ยืนยันใช่หรือไม่?`
  );
  if (!confirmed) {
    return;
  }

  const statusEl = document.getElementById('exportStatus');
  const exportBtn = document.getElementById('exportBtn');
  statusEl.style.display = 'block';
  exportBtn.disabled = true;

  try {
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // ส่ง raw ไม่ใส่ comma — รูปแบบไฟล์เป็นงาน sapformat.py (W1)
      body: JSON.stringify({
        items: txList.map(tx => ({ no: tx.no, name: tx.name, amount: tx.amount })),
        senderAccount: senderAccount,
        effectiveDate: effectiveDate
      })
    });

    if (!res.ok) {
      let errorMsg = 'ไม่สามารถสร้างไฟล์ได้ (HTTP ' + res.status + ')';
      try {
        const err = await res.json();
        if (err.detail) errorMsg = err.detail;
      } catch (e) { /* ไม่ใช่ JSON — ใช้ข้อความ default */ }
      showModal('error', 'เกิดข้อผิดพลาดในการสร้างไฟล์', escapeHTML(errorMsg));
      return;
    }

    // รับ bytes แล้วดาวน์โหลด
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/);
    const fileName = match ? match[1] : 'SAPFORMAT_export.txt';

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showModal('success', 'สร้างไฟล์สำเร็จ', `สร้างไฟล์ <b>${escapeHTML(fileName)}</b> สำเร็จ<br><br>ระบบจะทำการดาวน์โหลดไฟล์อัตโนมัติ`);

    // ล้างรายการหลัง export สำเร็จ
    txList = [];
    updateTable();
    document.getElementById('exportBtn').style.display = 'none';
  } catch (e) {
    showModal('error', 'เกิดข้อผิดพลาด', 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้');
  } finally {
    statusEl.style.display = 'none';
    exportBtn.disabled = false;
  }
}
