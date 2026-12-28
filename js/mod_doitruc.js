// ================= MODULE ĐỀ XUẤT & DUYỆT ĐỔI TRỰC TỰ ĐỘNG (LỊCH TRỰC + XẾP LỊCH + CHẤM CÔNG) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dmy = (s) => (s && s.length === 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : (s || ''));
  const dm = (s) => (s && s.length === 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) : (s || ''));
  const dowTxt = (iso) => {
    if (!iso || iso.length < 10) return '';
    const d = new Date(iso + 'T00:00:00');
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()] || '';
  };
  const caTxt = (ca) => (ca === '24' ? 'Trực 24h' : (ca === 'N' ? 'Trực ngày 12h' : (ca === 'D' ? 'Trực đêm 12h' : ca)));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');

  const state = {
    tab: 'new',
    directMode: false,
    filter: 'cho',
    list: [],
    options: null,
    isAdmin: false,
    canReviewBs: false,
    canReviewDd: false,
    myUser: '',
    myName: '',
    loadedThang: '',
  };

  window.setSwapBadges = function (n) {
    const num = Math.max(0, Number(n) || 0);
    ['ltSwapBadge', 'xlSwapBadge', 'xlSwapTabBadge'].forEach((id) => {
      const el = $(id); if (!el) return;
      el.style.display = num > 0 ? 'inline-flex' : 'none';
      el.textContent = num > 99 ? '99+' : String(num);
    });
  };

  function setMsg(id, text, isErr) {
    const el = $(id); if (!el) return;
    el.style.color = isErr ? '#dc2626' : '#15803d';
    el.textContent = text || '';
  }

  function showTab(t) {
    state.tab = t;
    document.querySelectorAll('#xlSwapTabs .sw-tab').forEach((b) => b.classList.toggle('on', b.dataset.swTab === t));
    if ($('xlSwapPaneNew')) $('xlSwapPaneNew').style.display = t === 'new' ? '' : 'none';
    if ($('xlSwapPaneList')) $('xlSwapPaneList').style.display = t === 'list' ? '' : 'none';
  }

  function canReviewNhom(nhom) {
    if (state.isAdmin || isAdminActive()) return true;
    return nhom === 'BS' ? !!state.canReviewBs : !!state.canReviewDd;
  }

  function getCurGrpObj() {
    const g = ($('swNhom')?.value || 'DD').toUpperCase();
    return (state.options && state.options.groups && state.options.groups[g]) || { staff: [], shifts: {} };
  }

  function weekMonOf(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const dt = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
    const dow = dt.getUTCDay();
    dt.setUTCDate(dt.getUTCDate() - (dow === 0 ? 6 : dow - 1));
    return dt.toISOString().slice(0, 10);
  }
  function addDaysStr(iso, delta) {
    const dt = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + delta));
    return dt.toISOString().slice(0, 10);
  }
  function buildWeekListForOptions() {
    const months = (state.options && state.options.months) || [state.loadedThang || todayStr().slice(0, 7)];
    const firstIso = (months[0] || todayStr().slice(0, 7)) + '-01';
    const lastTh = months[months.length - 1] || todayStr().slice(0, 7);
    const lastDim = new Date(+lastTh.slice(0, 4), +lastTh.slice(5, 7), 0).getDate();
    const lastIso = `${lastTh}-${String(lastDim).padStart(2, '0')}`;
    const startMon = weekMonOf(firstIso);
    const out = [];
    for (let cur = startMon; cur <= lastIso; cur = addDaysStr(cur, 7)) {
      const sun = addDaysStr(cur, 6);
      out.push({ mon: cur, sun, label: `Tuần ${dm(cur)} – ${dmy(sun)}` });
    }
    return out;
  }
  function populateWeekSelect(preferDateIso) {
    const sel = $('swWeekSelect');
    if (!sel) return;
    const weeks = buildWeekListForOptions();
    state.weeks = weeks;
    sel.innerHTML = weeks.map((w) => `<option value="${escAttr(w.mon)}">${esc(w.label)}</option>`).join('')
      + '<option value="ALL">🌐 Tất cả các tuần (3 tháng)</option>';
    const targetMon = preferDateIso ? weekMonOf(preferDateIso) : (state.selectedWeekMon || weekMonOf(todayStr()));
    if (targetMon === 'ALL') sel.value = 'ALL';
    else if (weeks.some((w) => w.mon === targetMon)) sel.value = targetMon;
    else if (weeks.length) sel.value = weeks[Math.min(Math.floor(weeks.length / 2), weeks.length - 1)].mon;
    state.selectedWeekMon = sel.value;
  }
  function isDateInSelectedWeek(iso) {
    const wm = state.selectedWeekMon || 'ALL';
    if (wm === 'ALL' || !wm) return true;
    const sun = addDaysStr(wm, 6);
    return iso >= wm && iso <= sun;
  }
  function getShiftsForWeek(shiftsMap, ten, filterWeek) {
    const allArr = shiftsMap[ten] || [];
    if (!filterWeek || state.selectedWeekMon === 'ALL') return allArr;
    return allArr.filter((x) => isDateInSelectedWeek(x.ngay));
  }
  function renderWeekRosterBox() {
    const box = $('swWeekRosterBox');
    if (!box) return;
    const wm = state.selectedWeekMon || 'ALL';
    if (wm === 'ALL' || !state.options) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const grp = getCurGrpObj();
    const shifts = grp.shifts || {};
    const fromTen = $('swFromStaff')?.value || '';
    const [ngayA] = String($('swFromShift')?.value || '').split('|');
    const toTen = $('swToStaff')?.value || '';
    const [ngayB] = String($('swToShift')?.value || '').split('|');
    const days = [];
    let totalInWeek = 0;
    for (let i = 0; i < 7; i++) {
      const iso = addDaysStr(wm, i);
      const people = [];
      Object.keys(shifts).forEach((ten) => {
        (shifts[ten] || []).forEach((s) => {
          if (s.ngay === iso) {
            people.push({ ten, ca: s.ca });
            totalInWeek++;
          }
        });
      });
      people.sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
      days.push({ iso, people });
    }
    box.style.display = '';
    const shortNm = (t) => { const p = String(t || '').trim().split(/\s+/); return p.length <= 2 ? t : p.slice(-2).join(' '); };
    box.innerHTML = `<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
        <b style="color:#0f172a;">📋 Danh sách đã xếp tuần ${esc(dm(wm))}–${esc(dm(addDaysStr(wm, 6)))} (${totalInWeek} ca)</b>
        <span style="font-size:.67rem; color:#475569;">Bấm vào tên để chọn nhanh <b>A</b> (hoặc giữ <b>Shift</b> / bấm lần 2 khác người để chọn <b>B</b>)</span>
      </div>
      <div class="sw-roster-grid">${days.map((d) => `
        <div class="sw-roster-day">
          <div class="sw-roster-dh">${dowTxt(d.iso)} ${dm(d.iso)}</div>
          <div>${d.people.length ? d.people.map((p) => {
            const isA = norm(p.ten) === norm(fromTen) && d.iso === ngayA;
            const isB = norm(p.ten) === norm(toTen) && d.iso === ngayB;
            return `<button type="button" class="sw-roster-pill${isA ? ' picked-a' : (isB ? ' picked-b' : '')}" data-rten="${escAttr(p.ten)}" data-rngay="${escAttr(d.iso)}" data-rca="${escAttr(p.ca)}" title="${escAttr(p.ten + ' · ' + caTxt(p.ca))}">${esc(shortNm(p.ten))}${p.ca !== '24' ? ' (' + esc(p.ca) + ')' : ''}</button>`;
          }).join('') : '<span style="color:#94a3b8; font-size:.66rem;">Chưa xếp</span>'}</div>
        </div>`).join('')}</div>`;
  }

  function populateStaffSelects(autoSelectMe) {
    const grpKey = ($('swNhom')?.value || 'DD').toUpperCase();
    const grp = getCurGrpObj();
    const staff = grp.staff || [];
    const shifts = grp.shifts || {};
    const fromSel = $('swFromStaff'), toSel = $('swToStaff');
    if (!fromSel || !toSel) return;

    const canPickAny = canReviewNhom(grpKey === 'BS' ? 'BS' : 'DD');
    const myNk = norm(state.myName || '');
    const myMatch = myNk ? staff.find((s) => norm(s.ten) === myNk) : null;
    const weekOnly = (state.selectedWeekMon && state.selectedWeekMon !== 'ALL');

    const prevFrom = fromSel.value;
    let fromList = (!canPickAny && myMatch) ? [myMatch] : staff.slice();
    if (canPickAny && weekOnly) {
      const scheduledInWeek = fromList.filter((s) => getShiftsForWeek(shifts, s.ten, true).length > 0);
      if (scheduledInWeek.length) fromList = scheduledInWeek;
    }
    fromSel.innerHTML = fromList.length
      ? fromList.map((s) => {
          const wkArr = getShiftsForWeek(shifts, s.ten, weekOnly);
          const lbl = wkArr.length
            ? ` (${wkArr.map((x) => dowTxt(x.ngay) + ' ' + dm(x.ngay)).join(', ')})`
            : ' (chưa có ca tuần này)';
          return `<option value="${escAttr(s.ten)}">${esc(s.ten)}${esc(lbl)}</option>`;
        }).join('')
      : '<option value="">— Tuần này chưa xếp ca trực —</option>';
    fromSel.disabled = !canPickAny && !!myMatch;

    if (autoSelectMe && myMatch && fromList.some((s) => s.ten === myMatch.ten)) fromSel.value = myMatch.ten;
    else if (prevFrom && fromList.some((s) => s.ten === prevFrom)) fromSel.value = prevFrom;
    else if (myMatch && fromList.some((s) => s.ten === myMatch.ten)) fromSel.value = myMatch.ten;

    const chosenFrom = fromSel.value;
    const prevTo = toSel.value;
    const kieu = $('swKieu')?.value || 'doi_hai_chieu';
    const crossWeekB = !!$('swCrossWeekB')?.checked;
    let toList = staff.filter((s) => norm(s.ten) !== norm(chosenFrom));
    if (weekOnly && kieu === 'doi_hai_chieu' && !crossWeekB) {
      // Đưa những người đã xếp ca trong tuần lên đầu danh sách
      toList.sort((a, b) => {
        const ca = getShiftsForWeek(shifts, a.ten, true).length > 0 ? 0 : 1;
        const cb = getShiftsForWeek(shifts, b.ten, true).length > 0 ? 0 : 1;
        return (ca - cb) || a.ten.localeCompare(b.ten, 'vi');
      });
    }
    toSel.innerHTML = '<option value="">— Chọn đồng nghiệp đổi cùng —</option>' + toList.map((s) => {
      const wkArr = getShiftsForWeek(shifts, s.ten, weekOnly && !crossWeekB);
      const cntTxt = wkArr.length
        ? ` (${wkArr.map((x) => dowTxt(x.ngay) + ' ' + dm(x.ngay)).join(', ')})`
        : (weekOnly ? ' (rảnh tuần này)' : '');
      return `<option value="${escAttr(s.ten)}">${esc(s.ten)}${esc(cntTxt)}</option>`;
    }).join('');
    if (prevTo && toList.some((s) => s.ten === prevTo)) toSel.value = prevTo;

    populateShiftSelects();
  }

  function populateShiftSelects() {
    const grp = getCurGrpObj();
    const shifts = grp.shifts || {};
    const kieu = $('swKieu')?.value || 'doi_hai_chieu';
    const fromTen = $('swFromStaff')?.value || '';
    const toTen = $('swToStaff')?.value || '';
    const weekOnly = (state.selectedWeekMon && state.selectedWeekMon !== 'ALL');
    const crossWeekB = !!$('swCrossWeekB')?.checked;

    const fromShifts = getShiftsForWeek(shifts, fromTen, weekOnly);
    const fromShiftSel = $('swFromShift');
    if (fromShiftSel) {
      const prev = fromShiftSel.value;
      fromShiftSel.innerHTML = fromShifts.length
        ? fromShifts.map((x) => `<option value="${escAttr(x.ngay + '|' + x.ca)}">${dowTxt(x.ngay)} ${dmy(x.ngay)} · ${caTxt(x.ca)}</option>`).join('')
        : '<option value="">— Không có ca trực trong tuần đang chọn —</option>';
      if (prev && fromShifts.some((x) => (x.ngay + '|' + x.ca) === prev)) fromShiftSel.value = prev;
    }

    const toWrap = $('swToShiftWrap'), toShiftSel = $('swToShift');
    if (toWrap) toWrap.style.display = kieu === 'doi_hai_chieu' ? '' : 'none';
    if (toShiftSel && kieu === 'doi_hai_chieu') {
      const toShifts = getShiftsForWeek(shifts, toTen, weekOnly && !crossWeekB);
      const prev = toShiftSel.value;
      toShiftSel.innerHTML = !toTen
        ? '<option value="">— Hãy chọn người đổi cùng trước —</option>'
        : (toShifts.length
            ? toShifts.map((x) => `<option value="${escAttr(x.ngay + '|' + x.ca)}">${dowTxt(x.ngay)} ${dmy(x.ngay)} · ${caTxt(x.ca)}</option>`).join('')
            : '<option value="">— Chưa có ca tuần này (tích "Đổi chéo khác tuần" hoặc chọn "Nhờ trực thay") —</option>');
      if (prev && toShifts.some((x) => (x.ngay + '|' + x.ca) === prev)) toShiftSel.value = prev;
    }
    updateSwapPreview();
    renderWeekRosterBox();
  }

  function syncBatchUi() {
    const wrap = $('swBatchWrap');
    const items = state.batchItems || [];
    if (wrap) {
      if (!items.length) {
        wrap.style.display = 'none';
        wrap.innerHTML = '';
      } else {
        wrap.style.display = '';
        wrap.innerHTML = `<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px;">
            <b style="color:#166534;">📋 Danh sách đã thêm (${items.length} tua chờ gửi)</b>
            <button type="button" id="swBtnClearBatch" style="border:1px solid #fca5a5; background:#fef2f2; color:#b91c1c; border-radius:5px; padding:2px 7px; font-size:.69rem; font-weight:800; cursor:pointer;">🗑️ Xóa danh sách</button>
          </div>` + items.map((it, idx) => {
            const gLbl = it.nhom === 'BS' ? 'BS' : (it.nhom === 'HL' ? 'HL' : 'ĐD');
            const desc = it.kieu === 'doi_hai_chieu'
              ? `<b>${esc(it.nguoi_gui_ten)}</b> (${dowTxt(it.ngay_gui)} ${dm(it.ngay_gui)} · ${caTxt(it.ca_gui)}) ↔ <b>${esc(it.nguoi_doi_ten)}</b> (${dowTxt(it.ngay_doi)} ${dm(it.ngay_doi)} · ${caTxt(it.ca_doi)})`
              : `<b>${esc(it.nguoi_doi_ten)}</b> trực thay <b>${esc(it.nguoi_gui_ten)}</b> (${dowTxt(it.ngay_gui)} ${dm(it.ngay_gui)} · ${caTxt(it.ca_gui)})`;
            return `<div class="sw-batch-item">
              <span><b>#${idx + 1} [${gLbl}]</b> ${desc}${it.ly_do ? ` <i style="color:#64748b;">(${esc(it.ly_do)})</i>` : ''}</span>
              <button type="button" data-sw-rm="${idx}" style="border:none; background:#fee2e2; color:#dc2626; border-radius:5px; padding:2px 7px; font-weight:900; cursor:pointer;">×</button>
            </div>`;
          }).join('');
      }
    }
    syncDirectModeUi();
  }

  function updateSwapPreview() {
    const box = $('swPreviewBox'); if (!box) return;
    const kieu = $('swKieu')?.value || 'doi_hai_chieu';
    const fromTen = $('swFromStaff')?.value || '';
    const toTen = $('swToStaff')?.value || '';
    const [ngayA, caA] = String($('swFromShift')?.value || '').split('|');
    const [ngayB, caB] = String($('swToShift')?.value || '').split('|');
    if (!fromTen || !toTen || !ngayA || (kieu === 'doi_hai_chieu' && !ngayB)) {
      box.style.display = 'none';
      return;
    }
    box.style.display = '';
    if (kieu === 'doi_hai_chieu') {
      box.innerHTML = `📌 <b>Tóm tắt tua đang chọn (đổi chéo):</b><br>
        • Ngày <b>${dowTxt(ngayA)} ${dmy(ngayA)}</b> (${caTxt(caA)}): <b>${esc(fromTen)}</b> → chuyển cho <b>${esc(toTen)}</b> trực.<br>
        • Ngày <b>${dowTxt(ngayB)} ${dmy(ngayB)}</b> (${caTxt(caB)}): <b>${esc(toTen)}</b> → chuyển cho <b>${esc(fromTen)}</b> trực.`;
    } else {
      box.innerHTML = `📌 <b>Tóm tắt tua đang chọn (nhờ trực thay):</b><br>
        • Ngày <b>${dowTxt(ngayA)} ${dmy(ngayA)}</b> (${caTxt(caA)}): <b>${esc(toTen)}</b> trực thay cho <b>${esc(fromTen)}</b>.`;
    }
  }

  function renderSwapList() {
    const wrap = $('swListWrap'); if (!wrap) return;
    const f = state.filter;
    const rows = (state.list || []).filter((r) => f === 'all' || r.trang_thai === f);
    if (!rows.length) {
      wrap.innerHTML = `<div style="padding:18px; text-align:center; color:#64748b; font-size:.8rem;">Chưa có yêu cầu đổi trực nào${f !== 'all' ? ' ở mục này' : ''}.</div>`;
      return;
    }
    const stLbl = { cho: '⏳ Chờ duyệt', duyet: '✅ Đã duyệt', tuchoi: '❌ Từ chối', huy: '↩️ Đã hủy' };
    const meUser = String(state.myUser || loggedUser || '').toLowerCase();

    wrap.innerHTML = rows.map((r) => {
      const grpTxt = r.nhom === 'BS' ? '👨‍⚕️ Bác sĩ' : (r.is_hl ? '🧹 Hộ lý' : '👩‍⚕️ Điều dưỡng');
      const canRev = r.trang_thai === 'cho' && canReviewNhom(r.nhom);
      const canCan = r.trang_thai === 'cho' && (canRev || (meUser && String(r.nguoi_gui_user || '').toLowerCase() === meUser));
      const detail = r.kieu === 'doi_hai_chieu' && r.ngay_doi
        ? `<b>${esc(r.nguoi_gui_ten)}</b> (${dowTxt(r.ngay_gui)} ${dmy(r.ngay_gui)} · ${caTxt(r.ca_gui)}) <span style="color:#d97706; font-weight:900;">↔</span> <b>${esc(r.nguoi_doi_ten)}</b> (${dowTxt(r.ngay_doi)} ${dmy(r.ngay_doi)} · ${caTxt(r.ca_doi)})`
        : `<b>${esc(r.nguoi_doi_ten)}</b> trực thay <b>${esc(r.nguoi_gui_ten)}</b> ngày <b>${dowTxt(r.ngay_gui)} ${dmy(r.ngay_gui)}</b> (${caTxt(r.ca_gui)})`;
      return `<div class="sw-card ${escAttr(r.trang_thai)}">
        <div class="sw-card-head">
          <span style="font-weight:800; color:#334155;">${grpTxt} · <span style="font-weight:600; color:#64748b;">Gửi lúc ${esc(r.tao_luc)}${r.nguoi_gui_user ? ' (' + esc(r.nguoi_gui_user) + ')' : ''}</span></span>
          <span class="sw-st ${escAttr(r.trang_thai)}">${stLbl[r.trang_thai] || esc(r.trang_thai)}</span>
        </div>
        <div>${detail}</div>
        ${r.ly_do ? `<div style="color:#475569; margin-top:2px;">📝 <b>Lý do:</b> ${esc(r.ly_do)}</div>` : ''}
        ${r.trang_thai === 'duyet' ? `<div style="color:#15803d; font-size:.73rem; margin-top:3px;">✔ Duyệt bởi <b>${esc(r.duyet_boi)}</b> (${esc(r.duyet_luc)})${r.da_vao_cong ? ' · ' + esc(r.da_vao_cong) : ''}</div>` : ''}
        ${r.trang_thai === 'tuchoi' ? `<div style="color:#b91c1c; font-size:.73rem; margin-top:3px;">✖ Từ chối bởi <b>${esc(r.duyet_boi)}</b> (${esc(r.duyet_luc)})${r.ly_do_tc ? ' — Lý do: ' + esc(r.ly_do_tc) : ''}</div>` : ''}
        ${(canRev || canCan) ? `<div class="sw-acts">
          ${canRev ? `<button type="button" data-sw-act="duyet" data-sw-id="${escAttr(r.id)}" style="background:#16a34a;">✅ Duyệt &amp; Tự đổi lịch</button>` : ''}
          ${canRev ? `<button type="button" data-sw-act="tuchoi" data-sw-id="${escAttr(r.id)}" style="background:#dc2626;">❌ Từ chối</button>` : ''}
          ${canCan ? `<button type="button" data-sw-act="huy" data-sw-id="${escAttr(r.id)}" style="background:#64748b;">↩️ Hủy đơn</button>` : ''}
        </div>` : ''}
      </div>`;
    }).join('');
  }

  async function loadSwapData(thangPref, withOptions, autoSelectMe) {
    const th = (thangPref && /^\d{4}-\d{2}$/.test(thangPref)) ? thangPref : todayStr().slice(0, 7);
    state.loadedThang = th;
    const logged = isLoggedIn();
    if ($('xlSwapLoginHint')) $('xlSwapLoginHint').style.display = logged ? 'none' : '';
    if ($('xlSwapFormWrap')) $('xlSwapFormWrap').style.opacity = logged ? '1' : '.45';
    if ($('swBtnSubmit')) $('swBtnSubmit').disabled = !logged;

    setMsg('swListMsg', '⏳ Đang tải danh sách đổi trực...', false);
    const r = await apiFetch('POST', 'xl_swap_list', {
      thang: th,
      with_options: withOptions ? '1' : '0',
      user: loggedUser || '',
      token: loggedToken || '',
    });
    if (!r || !r.success) {
      setMsg('swListMsg', '⚠️ ' + ((r && r.message) || 'Không tải được dữ liệu đổi trực.'), true);
      return;
    }
    state.list = r.list || [];
    state.isAdmin = !!r.isAdmin;
    state.canReviewBs = !!r.canReviewBs;
    state.canReviewDd = !!r.canReviewDd;
    state.canSubmit = !!r.canSubmit;
    if (logged && !state.canSubmit) {
      if ($('xlSwapFormWrap')) $('xlSwapFormWrap').style.opacity = '.45';
      if ($('swBtnSubmit')) $('swBtnSubmit').disabled = true;
      setMsg('swNewMsg', '🔒 Tài khoản của bạn chưa được cấp quyền gửi yêu cầu Đổi trực.', true);
    }
    state.myUser = r.myUser || '';
    state.myName = r.myName || '';
    if (r.options) state.options = r.options;
    window.setSwapBadges(r.pendingReviewCount || 0);
    setMsg('swListMsg', '', false);

    populateWeekSelect(state.preferWeekDate || '');
    state.preferWeekDate = '';
    if (autoSelectMe && state.options && state.myName) {
      const nk = norm(state.myName);
      for (const gk of ['BS', 'DD', 'HL']) {
        if ((state.options.groups[gk]?.staff || []).some((s) => norm(s.ten) === nk)) {
          if ($('swNhom')) $('swNhom').value = gk;
          break;
        }
      }
    }
    populateStaffSelects(autoSelectMe);
    renderSwapList();
  }

  function isDirectSwapActive() {
    return !!state.directMode || !!state.isAdmin || (typeof isAdminActive === 'function' && isAdminActive());
  }

  function syncDirectModeUi() {
    const dir = isDirectSwapActive();
    const qCnt = (state.batchItems || []).length;
    const ttl = $('xlSwapModalTitle');
    if (ttl) {
      ttl.textContent = state.directMode
        ? '🔀 Đổi lịch trực chủ động (Áp dụng ngay)'
        : (dir ? '🔄 Đổi trực (Admin — áp dụng ngay)' : '🔄 Đề xuất & Duyệt Đổi trực');
      ttl.style.color = dir ? '#0f766e' : '#b45309';
    }
    const btn = $('swBtnSubmit');
    if (btn) {
      btn.textContent = dir
        ? (qCnt > 0 ? `⚡ Đổi trực ngay (${qCnt} tua đã chọn)` : '⚡ Đổi trực ngay (không cần duyệt)')
        : (qCnt > 0 ? `📨 Gửi duyệt ${qCnt} tua đổi trực` : '📨 Gửi yêu cầu duyệt đổi trực');
      btn.style.background = dir ? '#0f766e' : '#d97706';
    }
  }

  async function openSwapModal(opts) {
    const o = opts || {};
    state.directMode = !!o.direct;
    state.batchItems = [];
    state.preferWeekDate = o.weekDate || ($('lichTrucDate')?.value) || (typeof window.getXlActiveWeekDate === 'function' ? window.getXlActiveWeekDate() : '') || todayStr();
    if ($('swCrossWeekB')) $('swCrossWeekB').checked = false;
    syncBatchUi();
    const thang = o.thang || (state.preferWeekDate ? state.preferWeekDate.slice(0, 7) : '') || ($('xlThang')?.value) || todayStr().slice(0, 7);
    if (o.nhom && $('swNhom')) $('swNhom').value = o.nhom;
    setMsg('swNewMsg', '', false);
    if ($('swLyDo')) $('swLyDo').value = '';
    $('xlSwapModal').style.display = 'flex';
    await loadSwapData(thang, true, !o.nhom && !state.directMode);
    syncDirectModeUi();
    if (state.directMode) {
      showTab('new');
      setMsg('swNewMsg', '🔀 Chế độ chủ động: chọn 2 nhân sự & ngày trực rồi bấm Đổi trực ngay (tự cập nhật Xếp lịch, Lịch trực, Chấm công).', false);
    } else {
      const hasRev = (state.isAdmin || state.canReviewBs || state.canReviewDd) && state.list.some((x) => x.trang_thai === 'cho');
      showTab(o.tab || (hasRev ? 'list' : 'new'));
      if (isDirectSwapActive()) {
        setMsg('swNewMsg', '⚡ Tài khoản Admin tự đổi trực sẽ áp dụng ngay vào Xếp lịch, Lịch trực & Chấm công — không cần qua bước duyệt.', false);
      }
    }
  }

  window.openXlSwapModal = openSwapModal;
  window.refreshSwapBadgeOnly = async function () {
    if (!isLoggedIn()) { window.setSwapBadges(0); return; }
    try {
      const r = await apiFetch('POST', 'xl_swap_list', { status: 'cho', user: loggedUser || '', token: loggedToken || '' });
      if (r && r.success) window.setSwapBadges(r.pendingReviewCount || 0);
    } catch (e) {}
  };

  $('btnLtSwap')?.addEventListener('click', () => {
    const wd = $('lichTrucDate')?.value || todayStr();
    openSwapModal({ thang: wd.slice(0, 7), weekDate: wd });
  });
  $('xlSwapOpenBtn')?.addEventListener('click', () => {
    const wd = (typeof window.getXlActiveWeekDate === 'function' ? window.getXlActiveWeekDate() : '') || '';
    openSwapModal({ thang: $('xlThang')?.value || wd.slice(0, 7), nhom: $('xlNhom')?.value || '', weekDate: wd });
  });
  $('xlDirectSwapBtn')?.addEventListener('click', () => {
    const wd = (typeof window.getXlActiveWeekDate === 'function' ? window.getXlActiveWeekDate() : '') || '';
    openSwapModal({ thang: $('xlThang')?.value || wd.slice(0, 7), nhom: $('xlNhom')?.value || '', direct: true, weekDate: wd });
  });
  $('xlSwapClose')?.addEventListener('click', () => { $('xlSwapModal').style.display = 'none'; });
  $('xlSwapClose2')?.addEventListener('click', () => { $('xlSwapModal').style.display = 'none'; });
  $('xlSwapNeedLoginBtn')?.addEventListener('click', () => {
    const t = $('loginModalTitle'); if (t) t.textContent = '👤 Đăng nhập để gửi yêu cầu đổi trực';
    if ($('lgMsg')) { $('lgMsg').style.color = '#0369a1'; $('lgMsg').textContent = 'Đăng nhập tài khoản để gửi hoặc duyệt đổi trực.'; }
    if ($('loginModal')) $('loginModal').style.display = 'flex';
  });
  $('xlSwapTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('.sw-tab'); if (!b) return;
    showTab(b.dataset.swTab);
  });
  $('swWeekSelect')?.addEventListener('change', function () {
    state.selectedWeekMon = this.value;
    populateStaffSelects(false);
  });
  $('swBtnPrevWk')?.addEventListener('click', () => {
    const sel = $('swWeekSelect');
    if (!sel || sel.selectedIndex <= 0) return;
    if (sel.value === 'ALL') sel.selectedIndex = Math.max(0, sel.options.length - 2);
    else sel.selectedIndex = Math.max(0, sel.selectedIndex - 1);
    state.selectedWeekMon = sel.value;
    populateStaffSelects(false);
  });
  $('swBtnNextWk')?.addEventListener('click', () => {
    const sel = $('swWeekSelect');
    if (!sel) return;
    if (sel.value === 'ALL') sel.selectedIndex = 0;
    else if (sel.selectedIndex < sel.options.length - 2) sel.selectedIndex += 1;
    state.selectedWeekMon = sel.value;
    populateStaffSelects(false);
  });
  $('swCrossWeekB')?.addEventListener('change', () => populateStaffSelects(false));
  $('swWeekRosterBox')?.addEventListener('click', (e) => {
    const pill = e.target.closest('.sw-roster-pill[data-rten]');
    if (!pill) return;
    const rTen = pill.dataset.rten || '', rNgay = pill.dataset.rngay || '', rCa = pill.dataset.rca || '';
    const valShift = rNgay + '|' + rCa;
    const fromSel = $('swFromStaff'), toSel = $('swToStaff');
    const curFrom = fromSel?.value || '';
    const kieu = $('swKieu')?.value || 'doi_hai_chieu';
    // Nếu đang giữ Shift hoặc đã chọn A và bấm người khác -> chọn làm B; ngược lại chọn làm A
    const pickAsB = (e.shiftKey || (curFrom && norm(curFrom) !== norm(rTen) && $('swFromShift')?.value)) && toSel && (!fromSel.disabled || norm(curFrom) !== norm(rTen));
    if (pickAsB) {
      if ([...toSel.options].some((o) => o.value === rTen)) {
        toSel.value = rTen;
        populateShiftSelects();
        if (kieu === 'doi_hai_chieu' && $('swToShift')) {
          $('swToShift').value = valShift;
          updateSwapPreview();
          renderWeekRosterBox();
        }
      }
      return;
    }
    if (fromSel && !fromSel.disabled && [...fromSel.options].some((o) => o.value === rTen)) {
      fromSel.value = rTen;
      populateStaffSelects(false);
      if ($('swFromShift')) {
        $('swFromShift').value = valShift;
        updateSwapPreview();
        renderWeekRosterBox();
      }
    }
  });

  function readCurrentSwapFormItem() {
    const nhomRaw = ($('swNhom')?.value || 'DD').toUpperCase();
    const kieu = $('swKieu')?.value || 'doi_hai_chieu';
    const nguoiGui = $('swFromStaff')?.value || '';
    const nguoiDoi = $('swToStaff')?.value || '';
    const [ngayGui, caGui] = String($('swFromShift')?.value || '').split('|');
    const [ngayDoi, caDoi] = String($('swToShift')?.value || '').split('|');
    const lyDo = ($('swLyDo')?.value || '').trim();
    return {
      nhom: nhomRaw,
      is_hl: nhomRaw === 'HL' ? '1' : '0',
      kieu,
      nguoi_gui_ten: nguoiGui,
      ngay_gui: ngayGui || '',
      ca_gui: caGui || '',
      nguoi_doi_ten: nguoiDoi,
      ngay_doi: kieu === 'doi_hai_chieu' ? (ngayDoi || '') : '',
      ca_doi: kieu === 'doi_hai_chieu' ? (caDoi || '') : '',
      ly_do: lyDo,
    };
  }

  $('swBtnAddRow')?.addEventListener('click', () => {
    const it = readCurrentSwapFormItem();
    if (!it.nguoi_gui_ten || !it.ngay_gui) return setMsg('swNewMsg', '⚠️ Vui lòng chọn người xin đổi (A) và ca trực cần đổi.', true);
    if (!it.nguoi_doi_ten) return setMsg('swNewMsg', '⚠️ Vui lòng chọn đồng nghiệp đổi cùng (B).', true);
    if (it.kieu === 'doi_hai_chieu' && !it.ngay_doi) return setMsg('swNewMsg', '⚠️ Vui lòng chọn ca trực của B (hoặc chuyển sang "Nhờ trực thay").', true);
    state.batchItems = state.batchItems || [];
    if (state.batchItems.length >= 20) return setMsg('swNewMsg', '⚠️ Mỗi lần gửi tối đa 20 tua đổi trực.', true);
    const dup = state.batchItems.some((x) =>
      norm(x.nguoi_gui_ten) === norm(it.nguoi_gui_ten) && x.ngay_gui === it.ngay_gui && x.nhom === it.nhom
    );
    if (dup) return setMsg('swNewMsg', '⚠️ Tua trực này của ' + it.nguoi_gui_ten + ' đã có sẵn trong danh sách chờ gửi.', true);
    state.batchItems.push(it);
    setMsg('swNewMsg', `✅ Đã thêm tua #${state.batchItems.length} vào danh sách. Bạn có thể chọn tiếp tua khác hoặc bấm nút Gửi/Đổi bên dưới.`, false);
    syncBatchUi();
  });

  $('swBatchWrap')?.addEventListener('click', (e) => {
    if (e.target.closest('#swBtnClearBatch')) {
      state.batchItems = [];
      syncBatchUi();
      return;
    }
    const rm = e.target.closest('button[data-sw-rm]');
    if (rm) {
      const idx = parseInt(rm.dataset.swRm, 10);
      if (!isNaN(idx) && state.batchItems) {
        state.batchItems.splice(idx, 1);
        syncBatchUi();
      }
    }
  });

  $('swNhom')?.addEventListener('change', () => populateStaffSelects(true));
  $('swKieu')?.addEventListener('change', () => populateStaffSelects(false));
  $('swFromStaff')?.addEventListener('change', () => populateStaffSelects(false));
  $('swToStaff')?.addEventListener('change', populateShiftSelects);
  $('swFromShift')?.addEventListener('change', () => { updateSwapPreview(); renderWeekRosterBox(); });
  $('swToShift')?.addEventListener('change', () => { updateSwapPreview(); renderWeekRosterBox(); });

  $('swFilterRow')?.addEventListener('click', (e) => {
    const b = e.target.closest('.sw-fbtn[data-sw-f]'); if (!b) return;
    state.filter = b.dataset.swF;
    document.querySelectorAll('#swFilterRow .sw-fbtn[data-sw-f]').forEach((x) => x.classList.toggle('on', x.dataset.swF === state.filter));
    renderSwapList();
  });
  $('swBtnReload')?.addEventListener('click', () => loadSwapData(state.loadedThang, true, false));

  $('swBtnSubmit')?.addEventListener('click', async function () {
    if (!isLoggedIn()) return setMsg('swNewMsg', '⚠️ Vui lòng đăng nhập tài khoản trước.', true);
    const queued = (state.batchItems || []).slice();
    let payloadItems = [];
    if (queued.length > 0) {
      payloadItems = queued;
    } else {
      const it = readCurrentSwapFormItem();
      if (!it.nguoi_gui_ten || !it.ngay_gui) return setMsg('swNewMsg', '⚠️ Vui lòng chọn người xin đổi và ngày trực cần đổi.', true);
      if (!it.nguoi_doi_ten) return setMsg('swNewMsg', '⚠️ Vui lòng chọn đồng nghiệp muốn đổi cùng.', true);
      if (it.kieu === 'doi_hai_chieu' && !it.ngay_doi) return setMsg('swNewMsg', '⚠️ Vui lòng chọn ngày trực của đồng nghiệp (hoặc chuyển sang "Nhờ trực thay").', true);
      payloadItems = [it];
    }

    const isDir = isDirectSwapActive();
    if (isDir && payloadItems.length > 1) {
      const lines = payloadItems.map((it, idx) => `${idx + 1}. ` + (
        it.kieu === 'doi_hai_chieu'
          ? `${it.nguoi_gui_ten} (${dm(it.ngay_gui)}) ↔ ${it.nguoi_doi_ten} (${dm(it.ngay_doi)})`
          : `${it.nguoi_doi_ten} trực thay ${it.nguoi_gui_ten} (${dm(it.ngay_gui)})`
      ));
      if (!confirm(`Đổi lịch trực ngay (${payloadItems.length} tua):\n${lines.join('\n')}\n\nÁp dụng ngay vào Xếp lịch, Lịch trực và Chấm công?`)) return;
    }
    this.disabled = true;
    setMsg('swNewMsg', isDir ? `⏳ Đang đổi ${payloadItems.length} tua lịch & cập nhật Lịch trực + Xếp lịch + Chấm công...` : `⏳ Đang gửi ${payloadItems.length} tua yêu cầu đổi trực...`, false);
    const postParams = payloadItems.length > 1
      ? { items: JSON.stringify(payloadItems), user: loggedUser, token: loggedToken }
      : Object.assign({}, payloadItems[0], { user: loggedUser, token: loggedToken });
    const r = await apiFetch('POST', isDir ? 'xl_swap_direct' : 'xl_swap_create', postParams);
    this.disabled = false;
    if (r && r.success) {
      state.batchItems = [];
      syncBatchUi();
      if ($('swLyDo')) $('swLyDo').value = '';
      setMsg('swNewMsg', '✅ ' + r.message, false);
      showToast('✅ ' + r.message, 'ok', 3600);
      await loadSwapData(state.loadedThang, true, false);
      const touchedDays = new Set();
      payloadItems.forEach((it) => { if (it.ngay_gui) touchedDays.add(it.ngay_gui); if (it.ngay_doi) touchedDays.add(it.ngay_doi); });
      if (isDir) {
        if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
        if (typeof window.xlReloadIfOpen === 'function') window.xlReloadIfOpen();
        if (loadedDay && touchedDays.has(loadedDay) && typeof loadDay === 'function') loadDay(loadedDay);
        else if (loadedDay && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
        if (typeof window.refreshInbox === 'function') window.refreshInbox();
      } else {
        state.filter = 'cho';
        document.querySelectorAll('#swFilterRow .sw-fbtn[data-sw-f]').forEach((x) => x.classList.toggle('on', x.dataset.swF === 'cho'));
        showTab('list');
        setMsg('swListMsg', '✅ ' + r.message, false);
      }
    } else {
      setMsg('swNewMsg', '⚠️ ' + ((r && r.message) || (isDir ? 'Đổi lịch thất bại.' : 'Gửi yêu cầu đổi trực thất bại.')), true);
    }
  });

  $('swListWrap')?.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-sw-act]'); if (!b) return;
    const act = b.dataset.swAct, id = b.dataset.swId;
    const rec = (state.list || []).find((x) => x.id === id);
    if (!rec) return;

    if (act === 'duyet') {
      const desc = rec.kieu === 'doi_hai_chieu' && rec.ngay_doi
        ? `${rec.nguoi_gui_ten} (${dm(rec.ngay_gui)}) ↔ ${rec.nguoi_doi_ten} (${dm(rec.ngay_doi)})`
        : `${rec.nguoi_doi_ten} trực thay ${rec.nguoi_gui_ten} (${dm(rec.ngay_gui)})`;
      if (!confirm(`Duyệt đổi trực:\n${desc}\n\nHệ thống sẽ TỰ ĐỘNG đổi trên Lịch trực, Xếp lịch, gắn ghi chú và tự cập nhật vào Chấm công. Đồng ý duyệt?`)) return;
      b.disabled = true;
      setMsg('swListMsg', '⏳ Đang duyệt & tự động cập nhật Lịch trực + Xếp lịch + Chấm công...', false);
      const r = await apiFetch('POST', 'xl_swap_review', { id, decision: 'duyet', user: loggedUser, token: loggedToken });
      b.disabled = false;
      if (r && r.success) {
        setMsg('swListMsg', '✅ ' + r.message, false);
        await loadSwapData(state.loadedThang, true, false);
        if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
        if (typeof window.xlReloadIfOpen === 'function') window.xlReloadIfOpen();
        if (loadedDay && (loadedDay === rec.ngay_gui || loadedDay === rec.ngay_doi) && typeof loadDay === 'function') {
          loadDay(loadedDay);
        } else if (loadedDay && typeof applyTrucSchedule === 'function') {
          applyTrucSchedule(loadedDay);
        }
      } else {
        setMsg('swListMsg', '⚠️ ' + ((r && r.message) || 'Duyệt thất bại.'), true);
      }
      return;
    }

    if (act === 'tuchoi') {
      const lyDo = prompt('Nhập lý do từ chối (có thể để trống):', '');
      if (lyDo === null) return;
      b.disabled = true;
      const r = await apiFetch('POST', 'xl_swap_review', { id, decision: 'tuchoi', ly_do_tc: lyDo.trim(), user: loggedUser, token: loggedToken });
      b.disabled = false;
      if (r && r.success) {
        setMsg('swListMsg', '✅ ' + r.message, false);
        await loadSwapData(state.loadedThang, false, false);
      } else {
        setMsg('swListMsg', '⚠️ ' + ((r && r.message) || 'Từ chối thất bại.'), true);
      }
      return;
    }

    if (act === 'huy') {
      if (!confirm('Hủy yêu cầu đổi trực này?')) return;
      b.disabled = true;
      const r = await apiFetch('POST', 'xl_swap_cancel', { id, user: loggedUser, token: loggedToken });
      b.disabled = false;
      if (r && r.success) {
        setMsg('swListMsg', '✅ ' + r.message, false);
        await loadSwapData(state.loadedThang, false, false);
      } else {
        setMsg('swListMsg', '⚠️ ' + ((r && r.message) || 'Hủy yêu cầu thất bại.'), true);
      }
    }
  });

  const origSyncLtDp = window.syncLtDpUi;
  window.syncLtDpUi = function () {
    if (typeof origSyncLtDp === 'function') origSyncLtDp();
    if ($('xlSwapModal')?.style.display === 'flex') loadSwapData(state.loadedThang, true, true);
  };
})();
