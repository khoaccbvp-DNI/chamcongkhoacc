// ================= MODULE MÃ QR BÁO CÔNG HÀNG NGÀY (BẮT BUỘC QUÉT MÃ QR · ĐĂNG NHẬP · THEO TÀI KHOẢN & KHUNG GIỜ) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dmy = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : (s || ''));

  const st = {
    mode: 'cfg',
    source: 'qr',
    dayMode: 'single', // 'single' | 'multi'
    selectedDates: [], // sorted ISO strings
    perDayCodes: {},   // { 'YYYY-MM-DD': 'ma' }
    perDayCustom: false,
    info: null,
    selectedCode: '',
    qrToken: '',
    pendingQr: null,
  };

  function addDaysClient(iso, delta) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function dowLabelClient(iso) {
    const d = new Date(iso + 'T00:00:00');
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()] || '';
  }
  function isWeekendClient(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.getDay() === 0 || d.getDay() === 6;
  }

  function saySelf(msg, isErr) {
    const el = $('qbcSelfMsg'); if (!el) return;
    el.style.color = isErr ? '#dc2626' : '#15803d';
    el.textContent = msg || '';
  }
  function sayCfg(msg, isErr) {
    const el = $('qbcCfgMsg'); if (!el) return;
    el.style.color = isErr ? '#dc2626' : '#15803d';
    el.textContent = msg || '';
  }

  function clearQrHashFromUrl() {
    try {
      if (/^#qr-baocong/i.test(String(location.hash || '')) || /[?&](?:view=qr_baocong|qr_bc=1)/i.test(String(location.search || ''))) {
        const sp = new URLSearchParams(location.search || '');
        sp.delete('view'); sp.delete('qr_bc'); sp.delete('k');
        const qs = sp.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
      }
    } catch (e) {}
  }

  function setViewMode(m) {
    st.mode = m === 'self' ? 'self' : 'cfg';
    if ($('qbcPaneSelf')) $('qbcPaneSelf').style.display = st.mode === 'self' ? 'flex' : 'none';
    if ($('qbcPaneCfg')) $('qbcPaneCfg').style.display = st.mode === 'cfg' ? 'flex' : 'none';
    if ($('qbcModalTitle')) {
      $('qbcModalTitle').textContent = st.mode === 'self'
        ? (st.source === 'self' ? '✍️ Báo công cá nhân' : '📱 Quét QR Báo công hàng ngày')
        : '📱 Tạo & Cài đặt Mã QR Báo công hàng ngày';
    }
  }

  function buildQrBcUrl(qrCode) {
    const base = location.origin + location.pathname;
    return base + '#qr-baocong' + (qrCode ? '-' + encodeURIComponent(qrCode) : '');
  }

  function renderQrPreview(cfg) {
    if (!cfg) return;
    const url = buildQrBcUrl(cfg.qrCode || '');
    if ($('qbcQrUrlInput')) $('qbcQrUrlInput').value = url;
    const img = $('qbcQrImg');
    if (img && typeof window.makeQrImgSrc === 'function') {
      img.src = window.makeQrImgSrc(url, 320);
    }
    if ($('qbcQrSummary')) {
      $('qbcQrSummary').innerHTML = `
        <div><b>Trạng thái:</b> ${cfg.enabled ? '<span style="color:#15803d;">🟢 Đang bật</span>' : '<span style="color:#dc2626;">🔴 Đang tắt</span>'}</div>
        <div><b>Khung giờ báo công:</b> <span style="color:#0f766e; font-weight:900;">${esc(cfg.startTime)} – ${esc(cfg.endTime)}</span> (giờ VN)</div>
        <div><b>Cơ chế mã QR:</b> ${cfg.dailyRotate ? '<span style="color:#1d4ed8; font-weight:800;">Tự đổi mã mỗi ngày</span>' : 'Mã cố định dán bảng khoa'} · ${cfg.requireToken ? 'Bắt buộc quét đúng mã' : 'Không kiểm tra mã'}</div>
        <div><b>Quy định:</b> Quét QR → đăng nhập TK cá nhân → chỉ báo cho chính mình từ hôm nay trở về sau, <b>không báo bù</b>.</div>`;
    }
  }

  function selectCode(ma) {
    st.selectedCode = ma || '';
    if ($('qbcSelect')) $('qbcSelect').value = st.selectedCode;
    document.querySelectorAll('#qbcSymGrid .qbc-sym-btn').forEach((b) => {
      b.classList.toggle('on', b.dataset.code === st.selectedCode);
    });
    if (st.dayMode === 'multi' && !st.perDayCustom) {
      st.selectedDates.forEach((dIso) => { st.perDayCodes[dIso] = st.selectedCode; });
    }
    if (st.dayMode === 'multi' && st.perDayCustom) renderPerDayOverrides();
  }

  function isTodayAllowedNow(d) {
    if (!d) return false;
    const tw = d.todayWindow || d.window || {};
    return !!tw.ok;
  }

  function renderPerDayOverrides() {
    const listEl = $('qbcPerDayList');
    if (!listEl) return;
    if (!st.perDayCustom || !st.selectedDates.length) {
      listEl.style.display = 'none';
      listEl.innerHTML = '';
      return;
    }
    const khList = (st.info && Array.isArray(st.info.kyhieu)) ? st.info.kyhieu : [];
    const recMap = {};
    ((st.info && st.info.recentMine) || []).forEach((x) => { recMap[x.ngay] = x.ma; });
    listEl.style.display = 'flex';
    listEl.innerHTML = st.selectedDates.map((dIso) => {
      const curVal = st.perDayCodes[dIso] || recMap[dIso] || st.selectedCode || '';
      const optsHtml = khList.map((k) => `<option value="${escAttr(k.ma)}"${k.ma === curVal ? ' selected' : ''}>${esc(k.ma)}${k.label ? ' · ' + esc(k.label) : ''}</option>`).join('');
      return `<div class="qbc-pd-row" data-pd-date="${escAttr(dIso)}">
        <span><b>${dowLabelClient(dIso)} ${dmy(dIso).slice(0, 5)}</b>${recMap[dIso] ? ` <span style="color:#64748b;font-size:.69rem;">(đã chấm: ${esc(recMap[dIso])})</span>` : ''}</span>
        <select class="qbc-pd-sel" data-pd-date="${escAttr(dIso)}">${optsHtml}</select>
      </div>`;
    }).join('');
  }

  function renderMultiDayUi() {
    const d = st.info;
    const swWrap = $('qbcModeSwWrap');
    const multiBox = $('qbcMultiBox');
    const singleWrap = $('qbcSingleDateWrap');
    const allowFuture = !!(d && d.cfg && d.cfg.allowFuture);
    const canShowMulti = !!(d && !d.tokenInvalid && allowFuture && d.myStaff && d.cfg && d.cfg.enabled);
    if (!canShowMulti && st.dayMode === 'multi') st.dayMode = 'single';

    if (swWrap) {
      swWrap.style.display = canShowMulti ? 'flex' : 'none';
      swWrap.querySelectorAll('.qbc-mbtn[data-qbc-daymode]').forEach((b) => {
        b.classList.toggle('on', b.dataset.qbcDaymode === st.dayMode);
      });
    }
    if (singleWrap) singleWrap.style.display = st.dayMode === 'multi' ? 'none' : '';
    if (multiBox) multiBox.classList.toggle('on', st.dayMode === 'multi' && canShowMulti);

    if (st.dayMode !== 'multi' || !d) return;

    const today = d.today;
    const todayOpen = isTodayAllowedNow(d);
    const minSelectable = todayOpen ? today : addDaysClient(today, 1);
    const maxSelectable = addDaysClient(today, 60);

    // Lọc bỏ ngày không còn hợp lệ (VD hôm nay vừa hết giờ)
    st.selectedDates = st.selectedDates.filter((iso) => iso >= minSelectable && iso <= maxSelectable).sort();

    if ($('qbcRangeFrom')) {
      $('qbcRangeFrom').min = minSelectable;
      $('qbcRangeFrom').max = maxSelectable;
      if (!$('qbcRangeFrom').value || $('qbcRangeFrom').value < minSelectable) $('qbcRangeFrom').value = minSelectable;
    }
    if ($('qbcRangeTo')) {
      $('qbcRangeTo').min = minSelectable;
      $('qbcRangeTo').max = maxSelectable;
      const fromV = $('qbcRangeFrom')?.value || minSelectable;
      if (!$('qbcRangeTo').value || $('qbcRangeTo').value < fromV) $('qbcRangeTo').value = addDaysClient(fromV, 2);
    }

    const recMap = {};
    (d.recentMine || []).forEach((x) => { recMap[x.ngay] = x.ma; });
    const hlMap = d.holidays14 || {};
    const selSet = new Set(st.selectedDates);

    const grid = $('qbcDayGrid');
    if (grid) {
      const chips = [];
      for (let i = 0; i < 14; i++) {
        const iso = addDaysClient(today, i);
        const locked = i === 0 && !todayOpen;
        const hl = hlMap[iso] || null;
        const wk = isWeekendClient(iso);
        const on = selSet.has(iso);
        const cls = 'qbc-dchip' + (on ? ' on' : '') + (hl && hl.type === 'le' ? ' hol' : (wk ? ' wk' : ''));
        const existingMa = recMap[iso] || '';
        const stTxt = locked ? '🔒 Hết giờ' : (existingMa ? existingMa : (hl && hl.type === 'le' ? (hl.isTet ? 'Tết' : 'Lễ') : (i === 0 ? 'Hôm nay' : '')));
        chips.push(`<button type="button" class="${cls}" data-pick-date="${escAttr(iso)}"${locked ? ' disabled' : ''} title="${escAttr(dowLabelClient(iso) + ' ' + dmy(iso) + (hl && hl.ten ? ' · ' + hl.ten : '') + (existingMa ? ' · Đã chấm: ' + existingMa : ''))}">
          <span class="dc-dow">${dowLabelClient(iso)}</span>
          <span class="dc-dm">${iso.slice(8, 10)}/${iso.slice(5, 7)}</span>
          ${stTxt ? `<span class="dc-st">${esc(stTxt)}</span>` : ''}
        </button>`);
      }
      grid.innerHTML = chips.join('');
    }

    const cntTxt = $('qbcSelCountTxt');
    if (cntTxt) {
      if (!st.selectedDates.length) cntTxt.textContent = 'Chưa chọn ngày nào (chạm các ô ngày hoặc bấm ⚡ Chọn khoảng)';
      else {
        const preview = st.selectedDates.length <= 5
          ? st.selectedDates.map((x) => x.slice(8, 10) + '/' + x.slice(5, 7)).join(', ')
          : `${st.selectedDates[0].slice(8, 10)}/${st.selectedDates[0].slice(5, 7)} → ${st.selectedDates[st.selectedDates.length - 1].slice(8, 10)}/${st.selectedDates[st.selectedDates.length - 1].slice(5, 7)}`;
        cntTxt.textContent = `Đã chọn ${st.selectedDates.length} ngày: ${preview}`;
      }
    }
    if ($('qbcPerDayToggle')) $('qbcPerDayToggle').checked = !!st.perDayCustom;
    renderPerDayOverrides();

    // Cập nhật nút Gửi & mở khóa bảng chọn ký hiệu trong chế độ Nhiều ngày
    const canMultiSubmit = canShowMulti && st.selectedDates.length > 0;
    const sel = $('qbcSelect');
    if (sel) sel.disabled = !canShowMulti;
    document.querySelectorAll('#qbcSymGrid .qbc-sym-btn').forEach((b) => { b.disabled = !canShowMulti; });
    const subBtn = $('qbcBtnSubmit');
    if (subBtn) {
      subBtn.disabled = !canMultiSubmit;
      subBtn.textContent = st.selectedDates.length
        ? `✅ Gửi báo công ${st.selectedDates.length} ngày đã chọn`
        : '✅ Chọn ít nhất 1 ngày để gửi báo công';
    }
    const banner = $('qbcWinBanner');
    if (banner && canShowMulti) {
      banner.className = 'qbc-win future';
      banner.textContent = todayOpen
        ? `📆 Chế độ báo nhiều ngày: chọn tối đa 31 ngày từ hôm nay (${dmy(today)}) trở đi.`
        : `📆 Hôm nay (${dmy(today)}) đã ngoài khung giờ ${d.cfg.startTime}–${d.cfg.endTime}, bạn vẫn có thể chọn báo trước nhiều ngày từ ngày mai (${dmy(minSelectable)}) trở đi.`;
    }
  }

  function renderSelfPane() {
    const d = st.info;
    if (!d) return;
    if ($('qbcEmpName')) {
      $('qbcEmpName').textContent = d.myStaff ? `👤 ${d.myStaff}` : `⚠️ Tài khoản @${d.myUser} chưa gắn tên NV`;
    }
    if ($('qbcEmpSub')) {
      $('qbcEmpSub').textContent = `Tài khoản: @${d.myUser}${d.myCd ? ' · ' + d.myCd : ''} · Giờ hệ thống: ${d.nowTime} (${dmy(d.today)})`;
    }

    const dtIn = $('qbcDate');
    if (dtIn) {
      dtIn.min = d.today;
      dtIn.value = d.ngay || d.today;
      dtIn.disabled = d.tokenInvalid || !(d.cfg && d.cfg.allowFuture);
      dtIn.title = (d.cfg && d.cfg.allowFuture)
        ? 'Chỉ được chọn từ hôm nay trở về sau (không báo bù ngày đã qua)'
        : 'Đang khóa chỉ báo đúng ngày hôm nay';
    }

    const win = d.window || {};
    const banner = $('qbcWinBanner');
    const needScanBox = $('qbcNeedScanBox');
    const pickCard = $('qbcPickCard');
    let canSubmitNow = true;
    let bannerCls = 'open';
    let bannerTxt = win.reason || '';

    if (d.tokenInvalid) {
      canSubmitNow = false; bannerCls = 'closed';
      bannerTxt = '🔒 Cần quét đúng Mã QR Báo công dán tại khoa mới có thể báo công' + (d.cfg && d.cfg.dailyRotate ? ' (mã QR tự đổi mỗi ngày).' : '!');
    } else if (!d.myStaff) {
      canSubmitNow = false; bannerCls = 'closed';
      bannerTxt = `🔒 Tài khoản @${d.myUser} chưa được gắn tên nhân viên. Liên hệ Admin gắn họ tên nhân viên trong mục Tài khoản để tự báo công.`;
    } else if (!d.inRoster) {
      canSubmitNow = false; bannerCls = 'closed';
      bannerTxt = `⚠️ Không tìm thấy "${d.myStaff}" trong danh sách chấm công tháng ${d.ngay.slice(5, 7)}/${d.ngay.slice(0, 4)}.`;
    } else if (d.isCk) {
      canSubmitNow = false; bannerCls = 'closed';
      bannerTxt = `⚠️ Bạn đang ở trạng thái chuyển khoa (${d.ckNote || 'CK'}) ngày ${dmy(d.ngay)}, không thể báo công.`;
    } else if (d.monthLocked) {
      canSubmitNow = false; bannerCls = 'closed';
      bannerTxt = `🔐 Tháng ${d.ngay.slice(5, 7)}/${d.ngay.slice(0, 4)} đã được chốt, không thể báo công.`;
    } else if (!win.ok) {
      canSubmitNow = false;
      bannerCls = win.state === 'before' ? 'before' : 'closed';
      bannerTxt = (win.state === 'before' ? '⏳ ' : '🔒 ') + (win.reason || 'Ngoài khung giờ báo công.');
    } else {
      bannerCls = win.state === 'future' ? 'future' : 'open';
      bannerTxt = (win.state === 'future' ? '📅 ' : '🟢 ') + (win.reason || 'Đã xác thực Mã QR · đang trong khung giờ báo công.');
    }

    if (banner) {
      banner.className = 'qbc-win ' + bannerCls;
      banner.textContent = bannerTxt;
    }
    if (needScanBox) needScanBox.style.display = d.tokenInvalid ? '' : 'none';
    if (pickCard) pickCard.style.display = d.tokenInvalid ? 'none' : 'flex';

    const noteEl = $('qbcNoteBanner');
    if (noteEl) {
      if (d.cfg && d.cfg.note) { noteEl.style.display = ''; noteEl.textContent = '📌 ' + d.cfg.note; }
      else noteEl.style.display = 'none';
    }

    if ($('qbcCurrentInfo')) {
      const curHtml = d.currentCode
        ? `<span>✅ Đã chấm ngày ${dmy(d.ngay)}: <b style="color:#15803d; font-size:.88rem;">${esc(d.currentCode)}</b></span>`
        : `<span>⬜ Ngày ${dmy(d.ngay)}: <b style="color:#b45309;">Chưa báo công</b></span>`;
      const schHtml = d.schedCode
        ? `<span>📅 Lịch trực xếp: <b style="color:#7c3aed;">${esc(d.schedCode)}</b></span>`
        : '';
      const holHtml = d.holidayCode
        ? `<span style="background:${d.isTet ? '#fef2f2' : '#fffbeb'}; color:${d.isTet ? '#b91c1c' : '#b45309'}; border:1px solid ${d.isTet ? '#fca5a5' : '#fcd34d'}; padding:1px 7px; border-radius:999px; font-weight:800; font-size:.74rem;">${d.isTet ? '🧧 Ngày Tết' : '🌟 Ngày lễ'}${d.holidayName ? ' (' + esc(d.holidayName) + ')' : ''} → <b>${esc(d.holidayCode)}</b></span>`
        : '';
      $('qbcCurrentInfo').innerHTML = curHtml + schHtml + holHtml;
    }

    const khList = Array.isArray(d.kyhieu) ? d.kyhieu : [];
    const sel = $('qbcSelect');
    if (sel) {
      sel.innerHTML = '<option value="">— Chọn ký hiệu —</option>' + khList.map((k) =>
        `<option value="${escAttr(k.ma)}">${esc(k.ma)}${k.label ? ' — ' + esc(k.label) : ''}</option>`
      ).join('');
      sel.disabled = !canSubmitNow;
    }

    const grid = $('qbcSymGrid');
    if (grid) {
      grid.innerHTML = khList.slice(0, 16).map((k) => {
        const clr = k.color || '#0f766e';
        return `<button type="button" class="qbc-sym-btn" data-code="${escAttr(k.ma)}"${canSubmitNow ? '' : ' disabled'}>
          <span class="qbc-sym-code" style="color:${escAttr(clr)};">${esc(k.ma)}</span>
          <span class="qbc-sym-lbl">${esc(k.label || k.ma)}</span>
        </button>`;
      }).join('');
    }

    const initCode = d.currentCode || d.schedCode || d.holidayCode || (khList.find((k) => k.ma === '+')?.ma) || (khList[0]?.ma) || '';
    selectCode(initCode);

    const subBtn = $('qbcBtnSubmit');
    if (subBtn) {
      subBtn.disabled = !canSubmitNow;
      subBtn.textContent = d.currentCode
        ? `✅ Cập nhật báo công ngày ${dmy(d.ngay)}`
        : `✅ Xác nhận báo công ngày ${dmy(d.ngay)}`;
    }

    const recCard = $('qbcRecentCard'), recWrap = $('qbcRecentWrap');
    if (recCard && recWrap) {
      const rec = Array.isArray(d.recentMine) ? d.recentMine : [];
      if (rec.length) {
        recCard.style.display = '';
        recWrap.innerHTML = rec.map((x) => `<span class="qbc-chip">${dmy(x.ngay).slice(0, 5)}: <b style="color:#0f766e;">${esc(x.ma)}</b></span>`).join('');
      } else {
        recCard.style.display = 'none';
      }
    }
    renderMultiDayUi();
  }

  function renderCfgPane() {
    const d = st.info;
    if (!d || !d.canConfig) return;
    const cfg = d.cfg || {};
    if ($('qbcCfgEnabled')) $('qbcCfgEnabled').checked = cfg.enabled !== false;
    if ($('qbcCfgStart')) $('qbcCfgStart').value = cfg.startTime || '06:30';
    if ($('qbcCfgEnd')) $('qbcCfgEnd').value = cfg.endTime || '08:30';
    if ($('qbcCfgAllowFuture')) $('qbcCfgAllowFuture').checked = cfg.allowFuture !== false;
    if ($('qbcCfgAllowDirect')) $('qbcCfgAllowDirect').checked = cfg.allowDirectSelf !== false;
    if ($('qbcCfgRequireTok')) $('qbcCfgRequireTok').checked = cfg.requireToken !== false;
    if ($('qbcCfgDailyRotate')) $('qbcCfgDailyRotate').checked = !!cfg.dailyRotate;
    if ($('qbcCfgNote')) $('qbcCfgNote').value = cfg.note || '';

    const allKh = Array.isArray(d.allKyhieu) ? d.allKyhieu : (d.kyhieu || []);
    const allowSet = new Set((cfg.allowedCodes || []).map((x) => String(x).toUpperCase()));
    if ($('qbcCfgAllowedWrap')) {
      $('qbcCfgAllowedWrap').innerHTML = allKh.map((k) =>
        `<label style="display:inline-flex; align-items:center; gap:3px; cursor:pointer; font-weight:700;"><input type="checkbox" class="qbc-al-chk" value="${escAttr(k.ma)}"${allowSet.has(String(k.ma).toUpperCase()) ? ' checked' : ''}> ${esc(k.ma)}</label>`
      ).join('');
    }
    renderQrPreview(cfg);

    if ($('qbcLogDateLbl')) $('qbcLogDateLbl').textContent = dmy(d.ngay || d.today);
    const lw = $('qbcLogWrap');
    if (lw) {
      const logs = Array.isArray(d.todayLogs) ? d.todayLogs : [];
      lw.innerHTML = logs.length
        ? `<table class="qbc-log-tbl"><thead><tr><th>Thời gian</th><th>Nhân viên</th><th>Ký hiệu</th></tr></thead><tbody>`
          + logs.map((r) => `<tr><td>${esc(r.at)}</td><td><b>${esc(r.ten)}</b></td><td><b style="color:#0f766e;">${esc(r.thanh)}</b>${r.tu ? ` <span style="color:#64748b; font-size:.7rem;">(từ ${esc(r.tu)})</span>` : ''}</td></tr>`).join('')
          + '</tbody></table>'
        : '<div style="padding:12px; text-align:center; color:#64748b; font-size:.77rem;">Chưa có nhân viên nào quét QR báo công ngày này.</div>';
    }
  }

  async function loadQrBcInfo(targetDate, wantMode) {
    saySelf(''); sayCfg('');
    const mode = wantMode || st.mode;
    setViewMode(mode);
    if (mode === 'self' && $('qbcWinBanner')) {
      $('qbcWinBanner').className = 'qbc-win before';
      $('qbcWinBanner').textContent = '⏳ Đang xác thực mã QR & khung giờ báo công từ Cloudflare D1...';
    }
    const r = await apiFetch('POST', 'qr_bc_info', {
      user: loggedUser || '',
      token: loggedToken || '',
      ngay: targetDate || '',
      k: st.qrToken || '',
      source: st.source || 'qr',
    });
    if (!r || !r.success) {
      if (r && r.authError) {
        $('qrBcModal').style.display = 'none';
        promptLoginForQrBc(st.qrToken);
        return;
      }
      if (mode === 'self' && $('qbcWinBanner')) {
        $('qbcWinBanner').className = 'qbc-win closed';
        $('qbcWinBanner').textContent = '⚠️ ' + ((r && r.message) || 'Không tải được thông tin báo công.');
      } else {
        sayCfg('⚠️ ' + ((r && r.message) || 'Không tải được cấu hình QR.'), true);
      }
      return;
    }
    st.info = r;
    if (mode === 'cfg' && !r.canConfig) {
      $('qrBcModal').style.display = 'none';
      showToast('🔒 Chỉ Admin hoặc người có quyền Cài đặt mới được tạo & cấu hình Mã QR Báo công. Nhân viên vui lòng quét mã QR dán tại khoa.');
      return;
    }
    setViewMode(mode);
    if (mode === 'self') renderSelfPane();
    else renderCfgPane();
  }

  function promptLoginForQrBc(qrToken) {
    st.pendingQr = { k: qrToken || '' };
    const ld = $('appLoading'); if (ld) ld.style.display = 'none';
    const t = $('loginModalTitle');
    if (t) t.textContent = '📱 Đăng nhập để báo công hàng ngày';
    const lm = $('lgMsg');
    if (lm) {
      lm.style.color = '#0f766e';
      lm.textContent = 'Đã quét Mã QR Báo công — vui lòng đăng nhập tài khoản cá nhân để tự báo công.';
    }
    if ($('lgUser')) $('lgUser').value = '';
    if ($('lgPass')) $('lgPass').value = '';
    if ($('loginModal')) $('loginModal').style.display = 'flex';
    setTimeout(() => { try { $('lgUser')?.focus(); } catch (e) {} }, 60);
  }

  async function openQrBaoCongModal(opts) {
    const o = opts || {};
    const wantMode = o.fromQr ? 'self' : (o.mode || o.tab || 'cfg');
    st.source = o.source === 'self' ? 'self' : 'qr';
    if (o.k !== undefined) st.qrToken = String(o.k || '');
    else if (st.source === 'self') st.qrToken = '';

    if (wantMode === 'self') {
      if (!isLoggedIn()) {
        promptLoginForQrBc(st.qrToken);
        return;
      }
      st.pendingQr = null;
      st.dayMode = 'single';
      st.selectedDates = [];
      st.perDayCodes = {};
      st.perDayCustom = false;
      const ld = $('appLoading'); if (ld) ld.style.display = 'none';
      $('qrBcModal').style.display = 'flex';
      await loadQrBcInfo(o.ngay || '', 'self');
      return;
    }

    if (!isLoggedIn() || (!isAdminActive() && !hasPerm('cai_dat'))) {
      if (typeof window.openDevQrScanner === 'function') {
        window.openDevQrScanner();
      } else {
        showToast('📱 Nhân viên vui lòng quét Mã QR Báo công dán tại khoa bằng camera điện thoại.');
      }
      return;
    }
    $('qrBcModal').style.display = 'flex';
    await loadQrBcInfo('', 'cfg');
  }

  window.openQrBaoCongModal = openQrBaoCongModal;
  window.qrBcOnAuthChanged = async function () {
    if (isLoggedIn() && st.pendingQr) {
      const p = st.pendingQr;
      st.pendingQr = null;
      await openQrBaoCongModal({ k: p.k, fromQr: true });
      return;
    }
    if ($('qrBcModal')?.style.display === 'flex') {
      if (!isLoggedIn()) $('qrBcModal').style.display = 'none';
      else await loadQrBcInfo($('qbcDate')?.value || '', st.mode);
    }
  };

  function openQrPosterHtml(autoPrint) {
    const d = st.info;
    if (!d || !d.cfg) return;
    const cfg = d.cfg;
    const url = buildQrBcUrl(cfg.qrCode || '');
    const qrSrc = typeof window.makeQrImgSrc === 'function' ? window.makeQrImgSrc(url, 480) : '';
    let orgParent = 'BỆNH VIỆN PHỔI ĐỒNG NAI', orgUnit = 'KHOA CẤP CỨU - HSTC - CĐ';
    try {
      const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}');
      if (c.orgParent) orgParent = c.orgParent;
      if (c.orgUnit) orgUnit = c.orgUnit;
    } catch (e) {}

    const docHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>Mã QR Báo công hàng ngày</title>
    <style>
      @page { size: A4 portrait; margin: 16mm; }
      * { box-sizing: border-box; }
      body { font-family: "Times New Roman", Times, serif; color: #0f172a; margin: 0; padding: 14px; background: #e2e8f0; text-align: center; }
      .no-print { max-width: 190mm; margin: 0 auto 10px; background: #0f766e; color: #fff; padding: 8px 14px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #0f766e; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .poster { width: 180mm; max-width: 100%; margin: 0 auto; background: #fff; border: 3pt solid #0f766e; border-radius: 14pt; padding: 14mm 12mm; box-shadow: 0 3px 16px rgba(0,0,0,.15); }
      .org-p { font-size: 13pt; text-transform: uppercase; letter-spacing: .5pt; }
      .org-u { font-size: 14pt; font-weight: bold; text-transform: uppercase; color: #0f766e; margin-top: 2pt; }
      .title { font-size: 24pt; font-weight: bold; color: #0f172a; margin: 14pt 0 6pt; text-transform: uppercase; }
      .time-box { display: inline-block; background: #f0fdfa; border: 2pt solid #0d9488; color: #0f766e; border-radius: 10pt; padding: 7pt 18pt; font-size: 16pt; font-weight: bold; margin: 6pt 0 14pt; }
      .qr-wrap { display: inline-block; border: 2.5pt solid #0f766e; border-radius: 12pt; padding: 10pt; background: #fff; }
      .qr-wrap img { display: block; width: 92mm; height: 92mm; }
      .steps { text-align: left; max-width: 145mm; margin: 16pt auto 0; font-size: 13.5pt; line-height: 1.55; }
      .steps b { color: #0f766e; }
      .note { margin-top: 10pt; font-size: 12.5pt; font-style: italic; color: #991b1b; font-weight: bold; }
      @media print { body { background: #fff; padding: 0; } .no-print { display: none !important; } .poster { width: auto; box-shadow: none; } }
    </style></head><body>
    <div class="no-print"><span>${autoPrint ? '🖨️ Bảng Mã QR Báo công hàng ngày (Khổ A4)' : '🖥️ Màn hình trình chiếu Mã QR Báo công hôm nay (' + dmy(d.today) + ')'}</span><button type="button" onclick="window.print()">🖨️ In A4</button></div>
    <div class="poster">
      <div class="org-p">${esc(orgParent)}</div>
      <div class="org-u">${esc(orgUnit)}</div>
      <div class="title">QUÉT MÃ QR BÁO CÔNG HÀNG NGÀY</div>
      <div class="time-box">⏰ KHUNG GIỜ BÁO CÔNG: ${esc(cfg.startTime)} – ${esc(cfg.endTime)}${cfg.dailyRotate ? ' · NGÀY ' + dmy(d.today) : ''}</div>
      <div><div class="qr-wrap"><img src="${qrSrc}" alt="QR Báo công"></div></div>
      <div class="steps">
        <div><b>Bước 1:</b> Mở camera điện thoại (hoặc Zalo / nút 📷 Quét QR trên ứng dụng) quét mã QR phía trên.</div>
        <div><b>Bước 2:</b> Đăng nhập tài khoản cá nhân (nếu chưa đăng nhập trên máy).</div>
        <div><b>Bước 3:</b> Chọn ký hiệu chấm công của bản thân và bấm <b>Xác nhận báo công</b>.</div>
      </div>
      <div class="note">⚠️ Lưu ý: Bắt buộc quét đúng Mã QR tại khoa; tài khoản của ai chỉ báo được cho người đó, chỉ báo từ hôm nay trở về sau — quá giờ kết thúc (${esc(cfg.endTime)}) hệ thống tự khóa, không báo bù được.${cfg.note ? '<br>' + esc(cfg.note) : ''}</div>
    </div></body></html>`;

    const win = window.open('', '_blank', 'width=920,height=800');
    if (win && !win.closed) {
      win.document.open();
      win.document.write(autoPrint
        ? docHtml.replace('</body>', '<script>window.onload=function(){setTimeout(function(){window.focus();window.print();},300);};<\/script></body>')
        : docHtml);
      win.document.close();
      return;
    }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed; right:0; bottom:0; width:1px; height:1px; border:0; opacity:0;';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(docHtml); f.contentDocument.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => { try { f.remove(); } catch (e) {} }, 60000); }, 300);
  }

  function closeQrBcModal() {
    $('qrBcModal').style.display = 'none';
    st.qrToken = '';
    clearQrHashFromUrl();
  }

  const openPersonalBaoCong = () => {
    if (!isLoggedIn()) { btnOpenLogin?.click(); return; }
    if (!window.myNhanVien || !String(window.myNhanVien).trim()) {
      showToast('⚠️ Tài khoản của bạn chưa được gán tên nhân viên. Liên hệ Admin vào mục Tài khoản để gán tên nhân viên.');
      return;
    }
    const curPick = (ngayInput && ngayInput.value) || '';
    const td = todayStr();
    openQrBaoCongModal({ mode: 'self', source: 'self', ngay: curPick >= td ? curPick : td });
  };
  $('btnBaoCongCaNhan')?.addEventListener('click', openPersonalBaoCong);
  $('btnSelfBcFooter')?.addEventListener('click', openPersonalBaoCong);
  $('btnQrBaoCong')?.addEventListener('click', () => openQrBaoCongModal({ mode: 'cfg' }));
  $('btnAdmOpenQrBc')?.addEventListener('click', () => {
    if ($('adminPanelModal')) $('adminPanelModal').style.display = 'none';
    openQrBaoCongModal({ mode: 'cfg' });
  });
  $('qbcBtnClose')?.addEventListener('click', closeQrBcModal);
  $('qrBcModal')?.addEventListener('click', (e) => { if (e.target.id === 'qrBcModal') closeQrBcModal(); });
  $('btnCloseLoginModal')?.addEventListener('click', () => { st.pendingQr = null; clearQrHashFromUrl(); });
  $('qbcBtnOpenCam')?.addEventListener('click', () => {
    closeQrBcModal();
    if (typeof window.openDevQrScanner === 'function') window.openDevQrScanner();
  });

  $('qbcDate')?.addEventListener('change', function () {
    const v = this.value;
    if (!v) return;
    if (st.info && st.info.today && v < st.info.today) {
      this.value = st.info.today;
      saySelf('⛔ Không thể chọn ngày đã qua để báo bù!', true);
      return;
    }
    loadQrBcInfo(v, 'self');
  });

  $('qbcSymGrid')?.addEventListener('click', (e) => {
    const b = e.target.closest('.qbc-sym-btn[data-code]');
    if (b && !b.disabled) selectCode(b.dataset.code);
  });
  $('qbcSelect')?.addEventListener('change', function () { selectCode(this.value); });

  $('qbcModeSwWrap')?.addEventListener('click', (e) => {
    const b = e.target.closest('.qbc-mbtn[data-qbc-daymode]');
    if (!b || !st.info) return;
    const nextMode = b.dataset.qbcDaymode === 'multi' ? 'multi' : 'single';
    if (nextMode === st.dayMode) return;
    st.dayMode = nextMode;
    saySelf('');
    if (st.dayMode === 'multi' && !st.selectedDates.length) {
      const todayOpen = isTodayAllowedNow(st.info);
      const curD = $('qbcDate')?.value || st.info.today;
      const startD = (curD > st.info.today || (curD === st.info.today && todayOpen)) ? curD : addDaysClient(st.info.today, 1);
      st.selectedDates = [startD];
    }
    if (st.dayMode === 'single') renderSelfPane();
    else renderMultiDayUi();
  });

  $('qbcDayGrid')?.addEventListener('click', (e) => {
    const b = e.target.closest('.qbc-dchip[data-pick-date]');
    if (!b || b.disabled) return;
    const iso = b.dataset.pickDate;
    const idx = st.selectedDates.indexOf(iso);
    if (idx >= 0) {
      st.selectedDates.splice(idx, 1);
    } else {
      if (st.selectedDates.length >= 31) {
        saySelf('⚠️ Mỗi lần chỉ chọn tối đa 31 ngày.', true);
        return;
      }
      st.selectedDates.push(iso);
      st.selectedDates.sort();
      if (!st.perDayCodes[iso]) st.perDayCodes[iso] = st.selectedCode || '';
    }
    saySelf('');
    renderMultiDayUi();
  });

  $('qbcBtnApplyRange')?.addEventListener('click', () => {
    const d = st.info;
    if (!d) return;
    const f = ($('qbcRangeFrom')?.value || '').trim();
    const t = ($('qbcRangeTo')?.value || '').trim();
    if (!f || !t) return saySelf('⚠️ Vui lòng chọn đầy đủ Từ ngày và Đến ngày.', true);
    if (t < f) return saySelf('⚠️ Đến ngày phải lớn hơn hoặc bằng Từ ngày.', true);
    const todayOpen = isTodayAllowedNow(d);
    const minIso = todayOpen ? d.today : addDaysClient(d.today, 1);
    const maxIso = addDaysClient(d.today, 60);
    if (f < minIso) return saySelf(`⛔ Chỉ được chọn từ ngày ${dmy(minIso)} trở về sau.`, true);
    if (t > maxIso) return saySelf(`⛔ Chỉ được báo trước tối đa 60 ngày (đến ${dmy(maxIso)}).`, true);
    const skipWk = !!$('qbcSkipWeekend')?.checked;
    const picked = [];
    let cur = f;
    while (cur <= t) {
      if (!skipWk || !isWeekendClient(cur)) picked.push(cur);
      if (picked.length > 31) return saySelf('⚠️ Khoảng ngày đã chọn vượt quá 31 ngày/lần.', true);
      cur = addDaysClient(cur, 1);
    }
    if (!picked.length) return saySelf('⚠️ Không có ngày nào trong khoảng vừa chọn (đã bỏ hết T7, CN).', true);
    st.selectedDates = picked;
    picked.forEach((iso) => { if (!st.perDayCodes[iso]) st.perDayCodes[iso] = st.selectedCode || ''; });
    saySelf(`✅ Đã chọn ${picked.length} ngày (${dmy(picked[0])} → ${dmy(picked[picked.length - 1])}).`, false);
    renderMultiDayUi();
  });

  $('qbcBtnClearDays')?.addEventListener('click', () => {
    st.selectedDates = [];
    st.perDayCodes = {};
    saySelf('');
    renderMultiDayUi();
  });

  $('qbcPerDayToggle')?.addEventListener('change', function () {
    st.perDayCustom = !!this.checked;
    if (st.perDayCustom) {
      const recMap = {};
      ((st.info && st.info.recentMine) || []).forEach((x) => { recMap[x.ngay] = x.ma; });
      st.selectedDates.forEach((iso) => {
        if (!st.perDayCodes[iso]) st.perDayCodes[iso] = recMap[iso] || st.selectedCode || '';
      });
    }
    renderPerDayOverrides();
  });

  $('qbcPerDayList')?.addEventListener('change', (e) => {
    const sel = e.target.closest('.qbc-pd-sel[data-pd-date]');
    if (!sel) return;
    st.perDayCodes[sel.dataset.pdDate] = sel.value;
  });

  $('qbcBtnSubmit')?.addEventListener('click', async function () {
    const d = st.info;
    if (!d) return;
    const isMultiMode = st.dayMode === 'multi';
    const code = st.selectedCode || ($('qbcSelect')?.value || '').trim();
    const ngay = $('qbcDate')?.value || d.today;

    const postParams = {
      user: loggedUser,
      token: loggedToken,
      k: st.qrToken || '',
      source: st.source || 'qr',
    };

    if (isMultiMode) {
      if (!st.selectedDates.length) return saySelf('⚠️ Vui lòng chọn ít nhất 1 ngày để báo công.', true);
      if (st.perDayCustom) {
        const items = st.selectedDates.map((iso) => ({ ngay: iso, kyhieu: (st.perDayCodes[iso] || code || '').trim() }));
        if (items.some((x) => !x.kyhieu)) return saySelf('⚠️ Còn ngày chưa chọn ký hiệu báo công.', true);
        postParams.items = JSON.stringify(items);
        postParams.kyhieu = code;
      } else {
        if (!code) return saySelf('⚠️ Vui lòng chọn ký hiệu báo công.', true);
        postParams.dates = JSON.stringify(st.selectedDates);
        postParams.kyhieu = code;
      }
    } else {
      if (!code) return saySelf('⚠️ Vui lòng chọn ký hiệu báo công.', true);
      postParams.ngay = ngay;
      postParams.kyhieu = code;
    }

    this.disabled = true;
    saySelf(isMultiMode ? `⏳ Đang gửi báo công ${st.selectedDates.length} ngày lên Cloudflare D1...` : '⏳ Đang gửi báo công lên Cloudflare D1...', false);
    const r = await apiFetch('POST', 'qr_bc_submit', postParams);
    this.disabled = false;
    if (r && r.success) {
      saySelf('✅ ' + r.message, false);
      showToast('✅ ' + r.message, 'ok', 3800);
      clearQrHashFromUrl();
      const savedList = Array.isArray(r.savedDates) && r.savedDates.length ? r.savedDates : [ngay];
      savedList.forEach((isoD) => {
        const ym = String(isoD || '').slice(0, 7);
        if (typeof monthDataCache === 'object' && monthDataCache) delete monthDataCache[ym];
        if (typeof monthTrucCache === 'object' && monthTrucCache) delete monthTrucCache[ym];
      });
      await loadQrBcInfo(savedList[0] || ngay, 'self');
      if (loadedDay && savedList.includes(loadedDay) && typeof loadDay === 'function') loadDay(loadedDay);
      if (typeof window.refreshInbox === 'function') window.refreshInbox(false);
      const autoOpenDash = (typeof window.shouldAutoOpenAfterSave === 'function') ? window.shouldAutoOpenAfterSave('auto_open_dash') : !(uiFeaturesKhoa && (uiFeaturesKhoa.auto_open_dash === 0 || uiFeaturesKhoa.auto_open_dash === false));
      if (autoOpenDash && typeof window.openDeptDashboard === 'function') {
        setTimeout(() => {
          closeQrBcModal();
          window.openDeptDashboard({ ngay: savedList[0] || ngay, afterSave: true });
        }, 550);
      }
    } else {
      saySelf('⚠️ ' + ((r && r.message) || 'Gửi báo công thất bại.'), true);
    }
  });

  async function saveQrBcCfg(rotateCode) {
    const allowedCodes = [...document.querySelectorAll('#qbcCfgAllowedWrap .qbc-al-chk:checked')].map((c) => c.value);
    const btn = rotateCode ? $('qbcBtnRotateQr') : $('qbcBtnSaveCfg');
    if (btn) btn.disabled = true;
    sayCfg('⏳ Đang lưu cấu hình lên Cloudflare D1...', false);
    const r = await apiFetch('POST', 'qr_bc_cfg', {
      user: loggedUser,
      token: loggedToken,
      enabled: $('qbcCfgEnabled')?.checked ? '1' : '0',
      start_time: $('qbcCfgStart')?.value || '06:30',
      end_time: $('qbcCfgEnd')?.value || '08:30',
      allow_future: $('qbcCfgAllowFuture')?.checked ? '1' : '0',
      allow_direct_self: $('qbcCfgAllowDirect')?.checked ? '1' : '0',
      require_token: $('qbcCfgRequireTok')?.checked ? '1' : '0',
      daily_rotate: $('qbcCfgDailyRotate')?.checked ? '1' : '0',
      note: ($('qbcCfgNote')?.value || '').trim(),
      allowed_codes: JSON.stringify(allowedCodes),
      rotate_code: rotateCode ? '1' : '0',
    });
    if (btn) btn.disabled = false;
    if (r && r.success) {
      sayCfg('✅ ' + r.message, false);
      await loadQrBcInfo('', 'cfg');
    } else {
      sayCfg('⚠️ ' + ((r && r.message) || 'Lưu cấu hình thất bại.'), true);
    }
  }

  $('qbcBtnSaveCfg')?.addEventListener('click', () => saveQrBcCfg(false));
  $('qbcBtnRotateQr')?.addEventListener('click', () => {
    if (!confirm('Tạo mã QR mới? Mã QR cũ đã in sẽ ngay lập tức hết hiệu lực.')) return;
    saveQrBcCfg(true);
  });
  $('qbcBtnReloadLog')?.addEventListener('click', () => loadQrBcInfo('', 'cfg'));
  $('qbcBtnCopyUrl')?.addEventListener('click', async function () {
    const u = $('qbcQrUrlInput')?.value || '';
    if (!u) return;
    try { await navigator.clipboard.writeText(u); } catch (e) { $('qbcQrUrlInput')?.select(); document.execCommand('copy'); }
    const old = this.textContent; this.textContent = '✅ Đã chép link!';
    setTimeout(() => { this.textContent = old; }, 1600);
  });
  $('qbcBtnPrintPoster')?.addEventListener('click', () => openQrPosterHtml(true));
  $('qbcBtnScreenQr')?.addEventListener('click', () => openQrPosterHtml(false));

  function checkQrBcDeepLink() {
    const h = String(location.hash || '');
    const sp = new URLSearchParams(location.search || '');
    let matched = false, tok = '';
    const mh = h.match(/^#qr-baocong(?:-([A-Za-z0-9]+))?$/i);
    if (mh) { matched = true; tok = mh[1] || ''; }
    else if (sp.get('view') === 'qr_baocong' || sp.get('qr_bc') === '1') { matched = true; tok = sp.get('k') || ''; }
    if (!matched) return;
    openQrBaoCongModal({ k: tok, fromQr: true });
  }
  window.addEventListener('hashchange', checkQrBcDeepLink);
  setTimeout(checkQrBcDeepLink, 420);
})();
