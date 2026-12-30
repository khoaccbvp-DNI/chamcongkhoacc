// ================= GÓC HỒ SƠ CÁ NHÂN CỦA TÔI (1 CHẠM: CÔNG THÁNG · TỒN BÙ · TỒN PHÉP · LỊCH TRỰC · THI ĐUA · v97.7) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dmy = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : (s || ''));
  const dowVN = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()] || '';
  };

  async function loadMySummary(thangOpt) {
    const body = $('myStatsBody');
    const sub = $('myStatsSub');
    if (!body) return;
    const th = thangOpt || $('myStatsMonth')?.value || todayStr().slice(0, 7);
    if ($('myStatsMonth')) $('myStatsMonth').value = th;
    body.innerHTML = '<div style="padding:28px;text-align:center;color:#0f766e;font-weight:700;">⏳ Đang tải hồ sơ cá nhân từ Cloudflare D1…</div>';
    try {
      const selNgay = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : '';
      const passNgay = (selNgay && selNgay.slice(0, 7) === th) ? selNgay : '';
      const r = await apiFetch('POST', 'my_summary', { user: loggedUser || '', token: loggedToken || '', thang: th, ngay: passNgay });
      if (!r || !r.success) {
        body.innerHTML = `<div style="padding:18px;text-align:center;color:#b91c1c;font-weight:700;">⚠️ ${esc((r && r.message) || 'Không tải được hồ sơ cá nhân.')}</div>`;
        return;
      }
      if (sub) sub.textContent = `${r.ten}${r.chucdanh ? ' · ' + r.chucdanh : ''} (@${r.myUser})`;
      const st = r.stats || {};
      const du = r.du || { truoc: 0, con: 0 };
      const ph = r.phep || { nam: th.slice(0, 4), tong: 0, dung: 0, con: 0, dxLan: 0 };
      const duColor = du.con < 0 ? '#dc2626' : (du.con > 0 ? '#15803d' : '#475569');

      const kpiHtml = `<div class="ms-kpi-grid">
        <div class="ms-kpi"><div class="ms-k-lbl">📅 Ngày công tháng ${th.slice(5)}/${th.slice(0, 4)}</div><div class="ms-k-val" style="color:#1d4ed8;">${st.workDays || 0} <small>ngày</small></div><div class="ms-k-sub">Đã chấm ${st.marked || 0} ngày · ${st.dutyCount || 0} tua trực</div></div>
        <div class="ms-kpi"><div class="ms-k-lbl">🔁 Dư nghỉ bù${du.asOf ? ` <span style="font-weight:700;color:#0369a1;">(đến ${dmy(du.asOf).slice(0, 5)})</span>` : (du.cutoffDay === 0 ? ' <span style="font-weight:700;color:#64748b;">(chưa phát sinh)</span>' : '')}</div><div class="ms-k-val" style="color:${duColor};">${du.con} <small>ngày</small></div><div class="ms-k-sub">Đầu tháng: ${du.truoc} · Không tính ngày chấm trước</div></div>
        <div class="ms-kpi"><div class="ms-k-lbl">🏖️ Tồn phép năm ${ph.nam}</div><div class="ms-k-val" style="color:#0f766e;">${ph.con} <small>/ ${ph.tong}</small></div><div class="ms-k-sub">Đã dùng: ${ph.dung}${ph.dxLan ? ` · Đột xuất: ${ph.dxLan}/3 lần` : ''}</div></div>
        <div class="ms-kpi"><div class="ms-k-lbl">🩺 Nghỉ khác tháng ${th.slice(5)}</div><div class="ms-k-val" style="color:#b45309;">${(st.phep || 0) + (st.benh || 0) + (st.hoc || 0)} <small>ngày</small></div><div class="ms-k-sub">Phép: ${st.phep || 0} · Ốm: ${st.benh || 0} · Học: ${st.hoc || 0}</div></div>
      </div>`;

      const dutyList = Array.isArray(r.upcomingDuty) ? r.upcomingDuty : [];
      const caTxt = (c0) => c0 === '24' ? 'Trực 24h' : (c0 === 'N' ? 'Trực ngày 12h' : (c0 === 'D' ? 'Trực đêm 12h' : c0));
      const dutyHtml = `<div class="ms-sec">
        <div class="ms-sec-h">🔥 Lịch trực 14 ngày sắp tới (${dutyList.length} tua)</div>
        ${dutyList.length
          ? `<div class="ms-chips">${dutyList.map((x) => `<span class="ms-chip duty">${dowVN(x.ngay)} <b>${dmy(x.ngay).slice(0, 5)}</b> · ${esc(caTxt(x.ca))}${x.dp ? ' 🛡️DP' : ''}</span>`).join('')}</div>`
          : '<div class="ms-empty">Không có tua trực nào được xếp trong 14 ngày tới.</div>'}
      </div>`;

      const dim = r.daysInMonth || 31;
      const daysObj = r.days || {};
      const dayCells = [];
      for (let d = 1; d <= dim; d++) {
        const iso = `${th}-${String(d).padStart(2, '0')}`;
        const ma = daysObj[d] || '';
        const dw = new Date(iso + 'T00:00:00').getDay();
        const isWk = dw === 0 || dw === 6;
        const isTd = iso === r.today;
        const cls = 'ms-dcell' + (ma ? ' has' : '') + (isWk ? ' wk' : '') + (isTd ? ' td' : '');
        dayCells.push(`<div class="${cls}" title="${dowVN(iso)} ${dmy(iso)}${ma ? ': ' + ma : ': chưa chấm'}"><span class="d-n">${d}</span><span class="d-m">${esc(ma || '·')}</span></div>`);
      }
      const gridHtml = `<div class="ms-sec">
        <div class="ms-sec-h">📋 Chấm công chi tiết tháng ${th.slice(5)}/${th.slice(0, 4)}</div>
        <div class="ms-dgrid">${dayCells.join('')}</div>
      </div>`;

      const tdList = Array.isArray(r.thiDuaMonths) ? r.thiDuaMonths : [];
      const tdHtml = `<div class="ms-sec">
        <div class="ms-sec-h">🏆 Điểm thi đua năm ${r.thiDuaYear || th.slice(0, 4)} (${tdList.length} tháng đã họp)</div>
        ${tdList.length
          ? `<div class="ms-chips">${tdList.map((x) => {
              const sc = x.diem ? `${x.diem}đ` : '';
              return `<span class="ms-chip td" title="${esc(x.ghiChu || '')}">T${x.thang}: <b>${esc(x.xepLoai || '—')}</b>${sc ? ' · ' + esc(sc) : ''}</span>`;
            }).join('')}</div>`
          : '<div class="ms-empty">Chưa có biên bản họp khoa lưu điểm thi đua trong năm này.</div>'}
      </div>`;

      body.innerHTML = kpiHtml + dutyHtml + gridHtml + tdHtml;
    } catch (e) {
      body.innerHTML = `<div style="padding:18px;text-align:center;color:#dc2626;font-weight:700;">❌ Lỗi kết nối: ${esc(e.message)}</div>`;
    }
  }

  function loadMySummaryPanel(thangOpt) {
    const body = $('myStatsBody');
    const sub = $('myStatsSub');
    if (!body) return;
    if (!isLoggedIn()) {
      body.innerHTML = '<div style="padding:18px;text-align:center;color:#64748b;font-weight:700;">🔒 Vui lòng đăng nhập để xem hồ sơ cá nhân.</div>';
      return;
    }
    if (!window.myNhanVien || !String(window.myNhanVien).trim()) {
      if (sub) sub.textContent = `@${loggedUser || ''} · Chưa gán tên nhân viên`;
      body.innerHTML = '<div style="padding:18px;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;color:#92400e;font-size:.82rem;line-height:1.5;font-weight:700;">⚠️ Tài khoản này chưa được gán với tên nhân viên trong danh sách khoa.<br><span style="font-weight:600;">Liên hệ Admin vào mục <b>🔑 Tài khoản</b> để chọn tên nhân viên tương ứng, sau đó bấm <b>🔄 Tải lại</b> để xem công tháng, tồn nghỉ bù, tồn phép năm, lịch trực &amp; điểm thi đua của riêng bạn.</span></div>';
      return;
    }
    const curYm = thangOpt || $('myStatsMonth')?.value || ((typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) || todayStr()).slice(0, 7);
    loadMySummary(curYm);
  }

  function openMySummaryModal() {
    if (!isLoggedIn()) { btnOpenLogin?.click(); return; }
    if (typeof setupAdminTabs === 'function') setupAdminTabs('profile');
    const adm = $('adminPanelModal');
    if (adm) adm.style.display = 'flex';
  }

  window.loadMySummaryPanel = loadMySummaryPanel;
  window.openMySummaryModal = openMySummaryModal;
  $('myStatsMonth')?.addEventListener('change', function () { loadMySummaryPanel(this.value); });
  $('myStatsBtnReload')?.addEventListener('click', () => loadMySummaryPanel($('myStatsMonth')?.value));
  $('myStatsBtnSelfBc')?.addEventListener('click', () => {
    if (typeof isRelayAccount === 'function' && isRelayAccount()) {
      showToast('🔒 Tài khoản trung gian không sử dụng chức năng Báo công cá nhân.');
      return;
    }
    if ($('adminPanelModal')) $('adminPanelModal').style.display = 'none';
    $('btnBaoCongCaNhan')?.click();
  });
})();
