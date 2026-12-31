
// ================= v89: KÉO THẢ NÚT TRỢ LÝ AI + TỐI ƯU MOBILE/DESKTOP (CHẤM CÔNG · LỊCH TRỰC · XẾP LỊCH) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normVi = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

  // ---- 1. KÉO THẢ TỰ DO NÚT TRỢ LÝ AI (#aiDockWrap) & CỬA SỔ CHAT (#aiChatModal) ----
  (function initDraggableAi() {
    const dock = $('aiDockWrap');
    const modal = $('aiChatModal');
    if (!dock) return;
    const POS_KEY = 'kcc_ai_dock_pos_v1';
    let dragging = false, moved = false, startX = 0, startY = 0, origL = 12, origT = 0;

    function clampPos(el, left, top, fallbackW, fallbackH) {
      const pad = 8;
      const w = el.offsetWidth || fallbackW;
      const h = el.offsetHeight || fallbackH;
      const maxL = Math.max(pad, window.innerWidth - w - pad);
      const maxT = Math.max(pad, window.innerHeight - h - pad);
      return {
        left: Math.round(Math.min(maxL, Math.max(pad, left))),
        top: Math.round(Math.min(maxT, Math.max(pad, top))),
      };
    }

    function applyDockPos(left, top, save) {
      const p = clampPos(dock, left, top, 132, 42);
      dock.style.left = p.left + 'px';
      dock.style.top = p.top + 'px';
      dock.style.right = 'auto';
      dock.style.bottom = 'auto';
      if (save) {
        try {
          kccLsSet(POS_KEY, JSON.stringify({
            rx: p.left / Math.max(1, window.innerWidth),
            ry: p.top / Math.max(1, window.innerHeight),
          }));
        } catch (e) {}
      }
    }

    function resetDockDefault(save) {
      const h = dock.offsetHeight || 42;
      applyDockPos(12, window.innerHeight - h - 78, false);
      if (save) { try { kccLsDel(POS_KEY); } catch (e) {} }
    }

    function restoreDockPos() {
      try {
        const saved = JSON.parse(kccLsGet(POS_KEY) || 'null');
        if (saved && typeof saved.rx === 'number' && typeof saved.ry === 'number') {
          applyDockPos(saved.rx * window.innerWidth, saved.ry * window.innerHeight, false);
          return;
        }
      } catch (e) {}
      resetDockDefault(false);
    }

    window.clampAiModalInView = function () {
      if (!modal || window.innerWidth <= 640) return;
      const r = modal.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const p = clampPos(modal, r.left, r.top, 400, 520);
      modal.style.left = p.left + 'px';
      modal.style.top = p.top + 'px';
      modal.style.right = 'auto';
      modal.style.bottom = 'auto';
    };

    window.positionAiModalNearDock = function () {
      if (!modal) return;
      if (window.innerWidth <= 640) {
        modal.style.left = '8px';
        modal.style.right = '8px';
        modal.style.top = 'auto';
        modal.style.bottom = 'calc(70px + env(safe-area-inset-bottom))';
        return;
      }
      const r = dock.getBoundingClientRect();
      const mw = modal.classList.contains('wide') ? Math.min(740, window.innerWidth - 24) : Math.min(400, window.innerWidth - 24);
      const mh = Math.min(550, window.innerHeight - 104);
      const baseL = r.width ? r.left : 12;
      const baseT = r.height ? r.top : (window.innerHeight - 120);
      const onRight = (baseL + (r.width || 120) / 2) > window.innerWidth / 2;
      const left = Math.max(12, Math.min(window.innerWidth - mw - 12, onRight ? (baseL + (r.width || 120) - mw) : baseL));
      const top = Math.max(12, Math.min(window.innerHeight - mh - 12, baseT > window.innerHeight / 2 ? (baseT + (r.height || 42) - mh) : baseT));
      modal.style.left = Math.round(left) + 'px';
      modal.style.top = Math.round(top) + 'px';
      modal.style.right = 'auto';
      modal.style.bottom = 'auto';
    };

    let activePointerId = null;
    dock.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      moved = false;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      const r = dock.getBoundingClientRect();
      origL = r.left;
      origT = r.top;
      // Chỉ gọi setPointerCapture sau khi thực sự kéo >= 6px để click mở chat trên #btnAiFloat luôn hoạt động chuẩn
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) >= 6) {
        moved = true;
        dock.classList.add('dragging');
        try { dock.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (moved) applyDockPos(origL + dx, origT + dy, false);
    });
    const finishDockDrag = (e) => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const wasMoved = moved;
      dragging = false;
      moved = false;
      activePointerId = null;
      dock.classList.remove('dragging');
      if (wasMoved) {
        try {
          if (!dock.hasPointerCapture || dock.hasPointerCapture(e.pointerId)) dock.releasePointerCapture(e.pointerId);
        } catch (err) {}
        const r = dock.getBoundingClientRect();
        applyDockPos(r.left, r.top, true);
        dock.dataset.justDragged = String(Date.now());
      }
    };
    window.addEventListener('pointerup', finishDockDrag);
    window.addEventListener('pointercancel', finishDockDrag);
    dock.addEventListener('click', (e) => {
      if (Date.now() - Number(dock.dataset.justDragged || 0) < 260) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    dock.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      resetDockDefault(true);
    });
    dock.querySelector('.ai-drag-grip')?.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetDockDefault(true);
      dock.dataset.justDragged = String(Date.now());
    });

    // Cho phép kéo thanh tiêu đề khung chat trên Desktop để tránh che bảng chấm công / xếp lịch
    const head = modal?.querySelector('.ai-head');
    if (head && modal) {
      let mDrag = false, mMoved = false, mPid = null, mSx = 0, mSy = 0, mOl = 0, mOt = 0;
      head.addEventListener('pointerdown', (e) => {
        if (window.innerWidth <= 640 || e.target.closest('button')) return;
        mDrag = true;
        mMoved = false;
        mPid = e.pointerId;
        mSx = e.clientX;
        mSy = e.clientY;
        const r = modal.getBoundingClientRect();
        mOl = r.left;
        mOt = r.top;
      });
      window.addEventListener('pointermove', (e) => {
        if (!mDrag || (mPid !== null && e.pointerId !== mPid)) return;
        const dx = e.clientX - mSx, dy = e.clientY - mSy;
        if (!mMoved && Math.hypot(dx, dy) >= 4) {
          mMoved = true;
          try { head.setPointerCapture(e.pointerId); } catch (err) {}
        }
        if (!mMoved) return;
        const p = clampPos(modal, mOl + dx, mOt + dy, 400, 520);
        modal.style.left = p.left + 'px';
        modal.style.top = p.top + 'px';
        modal.style.right = 'auto';
        modal.style.bottom = 'auto';
      });
      const stopMDrag = (e) => {
        if (!mDrag || (mPid !== null && e.pointerId !== mPid)) return;
        const wasMoved = mMoved;
        mDrag = false;
        mMoved = false;
        mPid = null;
        if (wasMoved) {
          try {
            if (!head.hasPointerCapture || head.hasPointerCapture(e.pointerId)) head.releasePointerCapture(e.pointerId);
          } catch (err) {}
        }
      };
      window.addEventListener('pointerup', stopMDrag);
      window.addEventListener('pointercancel', stopMDrag);
    }

    window.restoreAiDockPos = restoreDockPos;
    window.addEventListener('resize', () => {
      if (dock.style.display !== 'none') restoreDockPos();
      if (modal && modal.style.display === 'block') {
        if (window.innerWidth <= 640) window.positionAiModalNearDock();
        else window.clampAiModalInView();
      }
    });
    setTimeout(restoreDockPos, 150);
  })();

  // ---- 2. LỌC NHANH & ĐỔI MẬT ĐỘ CỘT CHẤM CÔNG (#ccFilterBar) ----
  (function initCcFilterBar() {
    const grid = $('gridChamCong');
    const searchEl = $('ccFilterSearch');
    const clearEl = $('ccFilterClear');
    const chipsWrap = $('ccFilterChips');
    const colBtn = $('ccColToggle');
    if (!grid || !chipsWrap) return;
    const COL_KEY = 'kcc_cc_mob_cols_v1';
    let curFilter = 'all';

    function roleKind(cdRaw) {
      const c = normVi(cdRaw);
      if (!c) return 'OTHER';
      if (/\b(hl|ho ly)\b/.test(c)) return 'HL';
      if (/\b(bs|bac si|bac sy)\b/.test(c)) return 'BS';
      if (/\b(dd|dieu duong|ddhc|ys|y si)\b/.test(c)) return 'DD';
      return 'OTHER';
    }

    window.applyCcGridFilter = function () {
      const q = normVi(searchEl?.value || '');
      if (clearEl) clearEl.style.display = q ? '' : 'none';
      window.__ccFilterActive = (curFilter !== 'all' || !!q);
      const cards = grid.querySelectorAll('.nv-card');
      let unmarked = 0;
      cards.forEach((card) => {
        const sel = card.querySelector('.nv-select');
        const ten = card.querySelector('.nv-ten')?.textContent || sel?.dataset?.ten || '';
        const cd = sel?.dataset?.cd || '';
        const val = sel ? sel.value : '';
        if (sel && !val) unmarked++;
        let show = true;
        if (q && !normVi(ten + ' ' + cd + ' ' + val).includes(q)) show = false;
        if (show && curFilter === 'empty') show = !!(sel && !val);
        else if (show && (curFilter === 'BS' || curFilter === 'DD' || curFilter === 'HL')) show = roleKind(cd) === curFilter;
        else if (show && curFilter === 'duty') {
          const isD = (val && typeof isDutySym === 'function' && isDutySym(val)) || !!card.querySelector('.nv-tr, .nv-sw');
          show = isD;
        }
        card.classList.toggle('cc-hidden', !show);
      });
      if ($('ccUnmarkedCnt')) $('ccUnmarkedCnt').textContent = String(unmarked);
    };

    chipsWrap.addEventListener('click', (e) => {
      const b = e.target.closest('.cc-fchip[data-ccf]');
      if (!b) return;
      curFilter = b.dataset.ccf || 'all';
      chipsWrap.querySelectorAll('.cc-fchip').forEach((x) => x.classList.toggle('on', x === b));
      window.applyCcGridFilter();
    });
    searchEl?.addEventListener('input', () => window.applyCcGridFilter());
    clearEl?.addEventListener('click', () => {
      if (searchEl) searchEl.value = '';
      window.applyCcGridFilter();
      searchEl?.focus();
    });

    function applyMobCols(cols, save) {
      const c = cols === 2 ? 2 : 1;
      grid.classList.toggle('cc-mob-1col', c === 1);
      grid.classList.toggle('cc-mob-2col', c === 2);
      if (colBtn) colBtn.textContent = c === 1 ? '⊞ 2 cột' : '☰ 1 cột';
      if (save) { try { kccLsSet(COL_KEY, String(c)); } catch (e) {} }
      if (typeof fitGridColumns === 'function') fitGridColumns();
    }
    let initCols = 1;
    try { if (kccLsGet(COL_KEY) === '2') initCols = 2; } catch (e) {}
    applyMobCols(initCols, false);
    colBtn?.addEventListener('click', () => {
      const next = grid.classList.contains('cc-mob-2col') ? 1 : 2;
      applyMobCols(next, true);
    });
  })();

  // ---- 3. TỐI ƯU XEM LỊCH TRỰC (#lichTrucModal): THẺ THEO NGÀY + TÌM TÊN + TUẦN NÀY ----
  (function initLichTrucEnhancements() {
    const content = $('lichTrucContent');
    const inpSearch = $('ltSearchInput');
    const clrSearch = $('btnLtSearchClear');
    const btnCards = $('btnLtViewCards');
    const btnTable = $('btnLtViewTable');
    const btnMonth = $('btnLtViewMonth');
    const btnToday = $('btnLtToday');
    if (!content) return;

    let ltViewMode = 'table';
    window.__ltViewMode = 'table';
    let ltSelDayIdx = 0;
    let ltMonthGrp = 'all';
    let ltMonthOnlyHas = false;
    let ltMonthSimpleT = false;
    let ltMonthCache = null;

    function syncLtViewMode() {
      window.__ltViewMode = ltViewMode;
      content.classList.toggle('lt-mode-cards', ltViewMode === 'cards');
      content.classList.toggle('lt-mode-month', ltViewMode === 'month');
      btnCards?.classList.toggle('on', ltViewMode === 'cards');
      btnTable?.classList.toggle('on', ltViewMode === 'table');
      btnMonth?.classList.toggle('on', ltViewMode === 'month');
      if (btnToday) {
        btnToday.textContent = ltViewMode === 'month' ? '📍 Tháng này' : '📍 Tuần này';
        btnToday.title = ltViewMode === 'month' ? 'Quay về tháng hiện tại' : 'Quay về tuần hiện tại';
      }
      if (inpSearch) {
        inpSearch.placeholder = ltViewMode === 'month'
          ? '🔍 Tìm nhanh tên BS / ĐD / HL trong bảng tháng...'
          : '🔍 Tìm nhanh tên BS / ĐD / HL trong tuần...';
      }
      if ($('btnLtZaloBot')) {
        $('btnLtZaloBot').style.display = (ltViewMode !== 'month' && typeof canSendLichBot === 'function' && canSendLichBot()) ? '' : 'none';
      }
    }

    function getFilteredMonthRows(d) {
      return (d && Array.isArray(d.rows) ? d.rows : []).filter((r) => {
        if (ltMonthOnlyHas && !(r.total > 0)) return false;
        if (ltMonthGrp === 'BS' && r.group !== 'BS') return false;
        if (ltMonthGrp === 'DD' && r.group !== 'DD') return false;
        if (ltMonthGrp === 'HL' && r.group !== 'HL') return false;
        return true;
      });
    }

    function displayDutyCell(code) {
      if (!code) return '';
      if (ltMonthSimpleT) return 'T';
      return code;
    }

    function resolveMonthDayInfo(d, i) {
      const dtMap = d.dayTypes || {};
      if (dtMap[i]) return dtMap[i];
      const tet = (d.tetDays || {})[i];
      if (tet) return { kind: 'tet', label: tet };
      const hol = (d.holidays || {})[i];
      if (hol) return { kind: 'le', label: hol };
      const nb = (d.nghiBuDays || {})[i];
      if (nb) return { kind: 'nghi_bu', label: nb };
      const lb = (d.lamBuDays || {})[i];
      if (lb) return { kind: 'lam_bu', label: lb };
      const wkSet = new Set(d.weekendDays || []);
      if (wkSet.has(i)) return { kind: 'wk', label: 'Cuối tuần' };
      // Dự phòng nếu Worker cũ chưa tính dowOf đúng -> tự tính T7/CN trên trình duyệt
      const dw = new Date(d.year, (d.month || 1) - 1, i).getDay();
      if (dw === 0 || dw === 6) return { kind: 'wk', label: dw === 0 ? 'Chủ nhật' : 'Thứ 7' };
      return { kind: '', label: '' };
    }
    function monthDayClass(info) {
      if (!info || !info.kind) return '';
      if (info.kind === 'tet') return ' lt-m-tet';
      if (info.kind === 'le') return ' lt-m-hol';
      if (info.kind === 'nghi_bu') return ' lt-m-nb';
      if (info.kind === 'wk') return ' lt-m-wk';
      return '';
    }
    function monthDayDow(d, i) {
      const v = d.dow && d.dow[i - 1];
      if (v) return v;
      const DOW_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      return DOW_VN[new Date(d.year, (d.month || 1) - 1, i).getDay()] || '';
    }
    function monthDayExcelRgb(info, isHeader) {
      if (!info || !info.kind) return isHeader ? 'F8FAFC' : 'FFFFFF';
      if (info.kind === 'tet') return isHeader ? 'FCA5A5' : 'FECACA';
      if (info.kind === 'le') return isHeader ? 'FDE68A' : 'FEF3C7';
      if (info.kind === 'nghi_bu') return isHeader ? 'FED7AA' : 'FFEDD5';
      if (info.kind === 'wk') return isHeader ? 'FBCFE8' : 'FCE7F3';
      return isHeader ? 'F8FAFC' : 'FFFFFF';
    }

    function buildMonthSheetInnerHtml(d, rows, forPrint) {
      const dim = d.daysInMonth || 31;
      const tdIso = todayStr();
      const tdDay = tdIso.slice(0, 7) === d.thang ? parseInt(tdIso.slice(8, 10), 10) : -1;
      const daySums = {};
      const dayInfos = {};
      for (let i = 1; i <= dim; i++) {
        daySums[i] = 0;
        dayInfos[i] = resolveMonthDayInfo(d, i);
      }

      const dayNumThs = [];
      const dowThs = [];
      for (let i = 1; i <= dim; i++) {
        const info = dayInfos[i];
        const isTd = !forPrint && i === tdDay;
        const cls = 'lt-m-day' + monthDayClass(info) + (isTd ? ' lt-m-today' : '');
        const tip = info.label ? ` title="${escAttr(pad(i) + '/' + pad(d.month) + ': ' + info.label)}"` : '';
        dayNumThs.push(`<th class="${cls}"${tip}>${pad(i)}</th>`);
        dowThs.push(`<th class="${cls}"${tip}>${esc(monthDayDow(d, i))}</th>`);
      }

      const bodyTrs = rows.map((r, idx) => {
        let rowTot = 0;
        const tds = [];
        for (let i = 1; i <= dim; i++) {
          const raw = (r.days && r.days[i]) || '';
          const txt = displayDutyCell(raw);
          if (raw) { rowTot++; daySums[i]++; }
          const info = dayInfos[i];
          const isTd = !forPrint && i === tdDay;
          const valCls = raw
            ? (' lt-m-val' + (!ltMonthSimpleT && (raw === 'TN' || raw === 'TĐ') ? ' is-12' : '') + (!ltMonthSimpleT && (raw === 'TL' || raw === 'TT') ? ' is-le' : ''))
            : '';
          const cls = 'lt-m-day' + monthDayClass(info) + (isTd ? ' lt-m-today' : '') + valCls;
          const tipParts = [];
          if (raw) tipParts.push(`${r.ten} · ${pad(i)}/${pad(d.month)}: ${raw}`);
          if (info.label && info.kind !== 'wk') tipParts.push(info.label);
          tds.push(`<td class="${cls}"${tipParts.length ? ` title="${escAttr(tipParts.join(' — '))}"` : ''}>${esc(txt)}</td>`);
        }
        return `<tr data-mname="${escAttr(normVi(r.ten + ' ' + (r.chucdanh || '')))}">
          <td class="lt-m-stt">${idx + 1}</td>
          <td class="lt-m-name">${esc(String(r.ten || '').toLocaleUpperCase('vi-VN'))}</td>
          ${tds.join('')}
          <td class="lt-m-tot">${rowTot || ''}</td>
        </tr>`;
      }).join('');

      const grandTotal = rows.reduce((acc, r) => acc + (r.total || 0), 0);
      const footTds = [];
      for (let i = 1; i <= dim; i++) {
        const cls = 'lt-m-day' + monthDayClass(dayInfos[i]);
        footTds.push(`<td class="${cls}">${daySums[i] || ''}</td>`);
      }

      const titleTxt = d.dp ? 'LỊCH TRỰC DỰ PHÒNG THÁNG' : 'LỊCH TRỰC THÁNG';
      const headBlock = forPrint ? '' : `
        <div class="lt-m-hdr-org">${esc(d.orgParent || 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI')}<br>${esc(d.orgUnit || 'KHOA CẤP CỨU - HSTC - CĐ')}</div>
        <div class="lt-m-hdr-title">${titleTxt}</div>
        <div class="lt-m-hdr-sub">Tháng ${d.month} Năm ${d.year}</div>`;

      const legendHtml = `<div class="lt-m-legend">
        <span style="font-weight:800;">Chú thích:</span>
        <span class="lt-m-lg"><span class="lt-m-sw" style="background:#fce7f3;border-color:#db2777;"></span>Thứ 7 / CN (Ngày nghỉ)</span>
        <span class="lt-m-lg"><span class="lt-m-sw" style="background:#ffedd5;border-color:#ea580c;"></span>Nghỉ bù</span>
        <span class="lt-m-lg"><span class="lt-m-sw" style="background:#fef3c7;border-color:#d97706;"></span>Ngày lễ (TL)</span>
        <span class="lt-m-lg"><span class="lt-m-sw" style="background:#fecaca;border-color:#dc2626;"></span>Ngày Tết (TT)</span>
        <span class="lt-m-lg" style="color:#1d4ed8;"><b>TN/TĐ</b>: Trực 12h</span>
      </div>`;

      return `<div class="lt-month-sheet">
        ${headBlock}
        <table class="lt-m-tbl">
          <thead>
            <tr>
              <th rowspan="3" class="lt-m-stt">STT</th>
              <th rowspan="3" class="lt-m-name">Họ và tên</th>
              <th colspan="${dim}">Ngày trong tháng</th>
              <th rowspan="3" class="lt-m-tot">Tổng</th>
            </tr>
            <tr>${dayNumThs.join('')}</tr>
            <tr>${dowThs.join('')}</tr>
          </thead>
          <tbody>
            ${bodyTrs || `<tr><td colspan="${dim + 3}" style="padding:18px; color:#64748b; font-style:italic;">Chưa có lịch trực được xếp phù hợp bộ lọc trong tháng ${d.month}/${d.year}.</td></tr>`}
          </tbody>
          ${rows.length ? `<tfoot><tr><td colspan="2" style="text-align:right; padding-right:8px;">Tổng trực / ngày</td>${footTds.join('')}<td class="lt-m-tot">${grandTotal}</td></tr></tfoot>` : ''}
        </table>
        ${legendHtml}
      </div>`;
    }

    function exportLichTrucMonthExcel() {
      const d = ltMonthCache;
      if (!d || !d.success) return showToast('⚠️ Chưa có dữ liệu lịch trực tháng để xuất Excel.', 'warn', 2800);
      if (typeof XLSX === 'undefined') return showToast('⚠️ Thư viện Excel đang tải, vui lòng thử lại sau vài giây.', 'warn', 3000);
      const rows = getFilteredMonthRows(d);
      if (!rows.length) return showToast('ℹ️ Không có dòng nhân sự nào để xuất Excel.', 'warn', 2600);
      const dim = d.daysInMonth || 31;
      const lastCol = dim + 2;
      const ws = {};
      const thin = { style: 'thin', color: { rgb: '334155' } };
      const bdr = { top: thin, bottom: thin, left: thin, right: thin };
      const F = (sz, bold, italic, color) => ({ name: 'Times New Roman', sz, bold: !!bold, italic: !!italic, color: { rgb: color || '000000' } });
      const put = (r, c, v, s) => { ws[XLSX.utils.encode_cell({ r, c })] = { v, t: typeof v === 'number' ? 'n' : 's', s }; };

      put(0, 0, String(d.orgParent || 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI').toLocaleUpperCase('vi-VN'), { font: F(11, true), alignment: { horizontal: 'left' } });
      put(1, 0, String(d.orgUnit || 'KHOA CẤP CỨU - HSTC - CĐ').toLocaleUpperCase('vi-VN'), { font: F(11, true), alignment: { horizontal: 'left' } });
      put(2, 0, d.dp ? 'LỊCH TRỰC DỰ PHÒNG THÁNG' : 'LỊCH TRỰC THÁNG', { font: F(14, true), alignment: { horizontal: 'center' } });
      put(3, 0, `Tháng ${d.month} Năm ${d.year}`, { font: F(12, true, true), alignment: { horizontal: 'center' } });

      const merges = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
        { s: { r: 3, c: 0 }, e: { r: 3, c: lastCol } },
        { s: { r: 5, c: 0 }, e: { r: 7, c: 0 } },
        { s: { r: 5, c: 1 }, e: { r: 7, c: 1 } },
        { s: { r: 5, c: 2 }, e: { r: 5, c: 1 + dim } },
        { s: { r: 5, c: lastCol }, e: { r: 7, c: lastCol } },
      ];

      const dayInfos = {};
      for (let i = 1; i <= dim; i++) dayInfos[i] = resolveMonthDayInfo(d, i);

      const hdrSty = { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: bdr, fill: { fgColor: { rgb: 'F8FAFC' } } };
      for (let rr = 5; rr <= 7; rr++) {
        put(rr, 0, rr === 5 ? 'STT' : '', hdrSty);
        put(rr, 1, rr === 5 ? 'Họ và tên' : '', hdrSty);
        put(rr, lastCol, rr === 5 ? 'Tổng' : '', hdrSty);
      }
      for (let i = 1; i <= dim; i++) {
        const col = 1 + i;
        put(5, col, i === 1 ? 'Ngày trong tháng' : '', hdrSty);
        const info = dayInfos[i];
        const fillRgb = monthDayExcelRgb(info, true);
        const txtCol = info.kind === 'tet' ? '7F1D1D' : (info.kind === 'le' ? '78350F' : (info.kind === 'nghi_bu' ? '7C2D12' : (info.kind === 'wk' ? '831843' : '000000')));
        const cSty = { font: F(10, true, false, txtCol), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, fill: { fgColor: { rgb: fillRgb } } };
        put(6, col, pad(i), cSty);
        put(7, col, monthDayDow(d, i), cSty);
      }

      const daySums = {};
      for (let i = 1; i <= dim; i++) daySums[i] = 0;

      rows.forEach((r, idx) => {
        const rr = 8 + idx;
        put(rr, 0, idx + 1, { font: F(11), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr });
        put(rr, 1, String(r.ten || '').toLocaleUpperCase('vi-VN'), { font: F(11), alignment: { horizontal: 'left', vertical: 'center' }, border: bdr });
        let rowTot = 0;
        for (let i = 1; i <= dim; i++) {
          const raw = (r.days && r.days[i]) || '';
          const txt = displayDutyCell(raw);
          if (raw) { rowTot++; daySums[i]++; }
          const info = dayInfos[i];
          const fillRgb = monthDayExcelRgb(info, false);
          const fCol = (raw === 'TL' || raw === 'TT') ? 'B91C1C' : ((raw === 'TN' || raw === 'TĐ') ? '1D4ED8' : '000000');
          put(rr, 1 + i, txt, {
            font: F(11, !!txt, false, fCol),
            alignment: { horizontal: 'center', vertical: 'center' },
            border: bdr,
            fill: { fgColor: { rgb: fillRgb } },
          });
        }
        put(rr, lastCol, rowTot || '', { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, fill: { fgColor: { rgb: 'F1F5F9' } } });
      });

      const footR = 8 + rows.length;
      merges.push({ s: { r: footR, c: 0 }, e: { r: footR, c: 1 } });
      const fSty = { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, fill: { fgColor: { rgb: 'E2E8F0' } } };
      put(footR, 0, 'Tổng trực / ngày', { ...fSty, alignment: { horizontal: 'right', vertical: 'center' } });
      put(footR, 1, '', fSty);
      let grand = 0;
      for (let i = 1; i <= dim; i++) {
        grand += daySums[i];
        const info = dayInfos[i];
        const fFill = info.kind ? monthDayExcelRgb(info, false) : 'E2E8F0';
        put(footR, 1 + i, daySums[i] || '', { ...fSty, fill: { fgColor: { rgb: fFill } } });
      }
      put(footR, lastCol, grand, fSty);

      ws['!merges'] = merges;
      ws['!cols'] = [{ wch: 5 }, { wch: 26 }, ...Array.from({ length: dim }, () => ({ wch: 4.2 })), { wch: 6.5 }];
      ws['!rows'] = [{ hpt: 18 }, { hpt: 18 }, { hpt: 22 }, { hpt: 18 }, { hpt: 8 }, { hpt: 19 }, { hpt: 18 }, { hpt: 18 }];
      ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: footR, c: lastCol } });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `LichTruc_${pad(d.month)}_${d.year}`);
      XLSX.writeFile(wb, `${d.dp ? 'LichTrucDuPhongThang' : 'LichTrucThang'}_${d.year}_${pad(d.month)}.xlsx`);
      showToast(`✅ Đã xuất Excel Lịch trực tháng ${d.month}/${d.year}!`, 'ok', 2800);
    }

    function renderLichTrucMonthUi() {
      const d = ltMonthCache;
      if (!d || !d.success) return;
      const rows = getFilteredMonthRows(d);
      const dpBanner = d.dp
        ? `<div class="xl-dp-banner">🛡️ LỊCH TRỰC DỰ PHÒNG THÁNG ${d.month}/${d.year}</div>`
        : '';
      const barHtml = `<div class="lt-month-bar">
        <div class="lt-m-pills">
          <button type="button" class="lt-m-pill${ltMonthGrp === 'all' ? ' on' : ''}" data-mgrp="all">Tất cả (${(d.rows || []).length})</button>
          <button type="button" class="lt-m-pill${ltMonthGrp === 'BS' ? ' on' : ''}" data-mgrp="BS">👨‍⚕️ Bác sĩ</button>
          <button type="button" class="lt-m-pill${ltMonthGrp === 'DD' ? ' on' : ''}" data-mgrp="DD">👩‍⚕️ Điều dưỡng</button>
          <button type="button" class="lt-m-pill${ltMonthGrp === 'HL' ? ' on' : ''}" data-mgrp="HL">🧹 Hộ lý</button>
        </div>
        <div class="lt-m-opts">
          <label class="lt-m-chk" title="Ẩn những người chưa có lịch trực nào trong tháng"><input type="checkbox" id="ltMOnlyHas"${ltMonthOnlyHas ? ' checked' : ''}> Chỉ có trực</label>
          <label class="lt-m-chk" title="Hiển thị thống nhất chữ T cho mọi ca trực"><input type="checkbox" id="ltMSimpleT"${ltMonthSimpleT ? ' checked' : ''}> Gộp thành "T"</label>
          <button type="button" class="btn btn-green" id="btnLtMonthXlsx" style="padding:4px 10px; font-size:.74rem; background:#15803d;">📊 Xuất Excel</button>
        </div>
      </div>`;

      content.innerHTML = dpBanner + barHtml + `<div class="lt-month-scroll">${buildMonthSheetInnerHtml(d, rows, false)}</div>`;

      content.querySelector('.lt-month-bar')?.addEventListener('click', (e) => {
        const pb = e.target.closest('.lt-m-pill[data-mgrp]');
        if (pb) { ltMonthGrp = pb.dataset.mgrp; renderLichTrucMonthUi(); return; }
        if (e.target.closest('#btnLtMonthXlsx')) { exportLichTrucMonthExcel(); return; }
      });
      content.querySelector('#ltMOnlyHas')?.addEventListener('change', (e) => { ltMonthOnlyHas = !!e.target.checked; renderLichTrucMonthUi(); });
      content.querySelector('#ltMSimpleT')?.addEventListener('change', (e) => { ltMonthSimpleT = !!e.target.checked; renderLichTrucMonthUi(); });

      applyLtSearch();
    }

    window.loadLichTrucMonthView = async function () {
      const dateVal = ($('lichTrucDate')?.value || todayStr()).slice(0, 10);
      const thang = /^\d{4}-\d{2}/.test(dateVal) ? dateVal.slice(0, 7) : todayStr().slice(0, 7);
      const isLtDp = !!window.__ltDpMode;
      content.innerHTML = `<div style="padding: 40px 10px; text-align: center; color: var(--primary); font-weight: 700;">⏳ Đang tải Lịch trực tháng ${thang.slice(5)}/${thang.slice(0, 4)}...</div>`;
      const r = await apiFetch(loggedToken ? 'POST' : 'GET', 'xl_thang_truc', {
        thang,
        dp: isLtDp ? '1' : '0',
        user: loggedUser || '',
        token: loggedToken || '',
      }).catch(() => null);
      if (r && (r.ltDpShowWeeks || r.xlDpShowWeeks) && typeof window.setDpShowWeeks === 'function') window.setDpShowWeeks(r.ltDpShowWeeks, r.xlDpShowWeeks, true);
      if (r && r.dpApplyWeeks && typeof window.setDpApplyWeeks === 'function') window.setDpApplyWeeks(r.dpApplyWeeks, true);
      if (r && typeof r.ltDpShow === 'boolean') window.__ltDpShow = r.ltDpShow;
      if (typeof window.syncLtDpUi === 'function') window.syncLtDpUi();
      if (!r || !r.success) {
        ltMonthCache = null;
        window.__ltMonthData = null;
        content.innerHTML = `<div style="padding: 24px 12px; color: #dc2626; text-align: center; font-weight: 700;">⚠️ ${esc((r && r.message) || 'Không tải được Lịch trực tháng.')}</div>`;
        return;
      }
      ltMonthCache = r;
      window.__ltMonthData = r;
      if ($('lichTrucWeekText')) $('lichTrucWeekText').textContent = `(Tháng ${r.month} Năm ${r.year})`;
      syncLtViewMode();
      renderLichTrucMonthUi();
    };

    window.printLichTrucMonthA4 = function () {
      const d = ltMonthCache;
      if (!d || !d.success) { showToast('⚠️ Lịch trực tháng chưa tải xong hoặc chưa có dữ liệu.'); return; }
      const rows = getFilteredMonthRows(d);
      const printBody = `<style>
        .lt-month-sheet{padding:0!important;min-width:0!important;font-family:"Times New Roman",Times,serif!important;}
        table.lt-m-tbl{width:100%!important;border-collapse:collapse!important;font-size:9.5pt!important;color:#000!important;}
        table.lt-m-tbl th,table.lt-m-tbl td{border:1px solid #000!important;padding:2.5px 2px!important;text-align:center!important;position:static!important;box-shadow:none!important;}
        table.lt-m-tbl .lt-m-name{text-align:left!important;padding:2.5px 5px!important;min-width:130px!important;white-space:nowrap!important;}
        table.lt-m-tbl .lt-m-wk{background:#fce7f3!important;color:#9d174d!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
        table.lt-m-tbl .lt-m-nb{background:#ffedd5!important;color:#9a3412!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
        table.lt-m-tbl .lt-m-hol{background:#fef3c7!important;color:#92400e!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
        table.lt-m-tbl .lt-m-tet{background:#fecaca!important;color:#991b1b!important;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
        table.lt-m-tbl .lt-m-tot,table.lt-m-tbl tfoot td{background:#f1f5f9!important;font-weight:bold!important;}
        .lt-m-legend{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px;font-size:9pt;color:#000;}
        .lt-m-lg{display:inline-flex;align-items:center;gap:4px;}
        .lt-m-sw{display:inline-block;width:10px;height:10px;border:0.75pt solid #000;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
      </style>` + buildMonthSheetInnerHtml(d, rows, true);
      window.ndOpenPrint({
        title: d.dp ? 'LỊCH TRỰC DỰ PHÒNG THÁNG' : 'LỊCH TRỰC THÁNG',
        subtitle: `Tháng ${d.month} Năm ${d.year}`,
        soPrefix: d.dp ? 'LTDP' : 'LT',
        orient: 'landscape',
        sigProfile: 'chamtruc',
        fileName: `${d.dp ? 'LichTrucDuPhongThang' : 'LichTrucThang'}_${d.year}_${pad(d.month)}`,
        bodyHtml: printBody,
        maint: null,
      });
    };

    function applyLtSearch() {
      const q = normVi(inpSearch?.value || '');
      if (clrSearch) clrSearch.style.display = q ? '' : 'none';
      const tbl = content.querySelector('.lich-truc-table');
      if (tbl) {
        tbl.querySelectorAll('tbody td.cell-has-val').forEach((td) => {
          const hit = !!q && normVi(td.textContent + ' ' + (td.querySelector('[title]')?.getAttribute('title') || '')).includes(q);
          td.classList.toggle('lt-hit', hit);
          td.classList.toggle('lt-dim', !!q && !hit);
        });
      }
      const mc = content.querySelector('.lt-mobile-cards');
      if (mc) {
        const hitDays = new Set();
        mc.querySelectorAll('.lt-day-panel').forEach((panel) => {
          const dIdx = Number(panel.dataset.dayIdx);
          let dayHas = false;
          panel.querySelectorAll('.lt-day-chips > *').forEach((chip) => {
            const hit = !!q && normVi(chip.textContent + ' ' + (chip.getAttribute('title') || '')).includes(q);
            chip.classList.toggle('lt-hit', hit);
            chip.classList.toggle('lt-dim', !!q && !hit);
            if (hit) dayHas = true;
          });
          if (dayHas) hitDays.add(dIdx);
        });
        mc.querySelectorAll('.lt-day-pill').forEach((p) => {
          p.classList.toggle('has-hit', hitDays.has(Number(p.dataset.dayIdx)));
        });
        if (q && hitDays.size && !hitDays.has(ltSelDayIdx)) {
          selectLtDay(Array.from(hitDays)[0]);
        }
      }
      const mTbl = content.querySelector('.lt-m-tbl');
      if (mTbl) {
        mTbl.querySelectorAll('tbody tr[data-mname]').forEach((tr) => {
          const hit = !!q && (tr.dataset.mname || '').includes(q);
          tr.classList.toggle('lt-m-hit', hit);
          tr.classList.toggle('lt-m-dim', !!q && !hit);
        });
      }
    }

    function selectLtDay(idx) {
      ltSelDayIdx = idx;
      const mc = content.querySelector('.lt-mobile-cards');
      if (!mc) return;
      mc.querySelectorAll('.lt-day-pill').forEach((b) => b.classList.toggle('on', Number(b.dataset.dayIdx) === idx));
      mc.querySelectorAll('.lt-day-panel').forEach((p) => {
        p.style.display = Number(p.dataset.dayIdx) === idx ? '' : 'none';
      });
    }

    window.enhanceLichTrucUi = function (headers, todayCol, weekendCols, dayMetaList) {
      const tbl = content.querySelector('.lich-truc-table');
      if (!tbl || !Array.isArray(headers) || !headers.length) return;
      const nCols = headers.length;
      const groups = [];
      let curGrp = { title: '📅 Nhân sự trực', byDay: Array.from({ length: nCols }, () => []) };
      tbl.querySelectorAll('tbody tr').forEach((tr) => {
        const band = tr.querySelector('td.lt-band');
        if (band) {
          if (curGrp.byDay.some((a) => a.length)) groups.push(curGrp);
          curGrp = { title: band.textContent.trim(), byDay: Array.from({ length: nCols }, () => []) };
          return;
        }
        if (tr.children.length === nCols) {
          for (let c = 0; c < nCols; c++) {
            const td = tr.children[c];
            if (td && td.classList.contains('cell-has-val')) {
              const inner = td.innerHTML.trim();
              if (inner) curGrp.byDay[c].push(inner);
            }
          }
        }
      });
      if (curGrp.byDay.some((a) => a.length)) groups.push(curGrp);

      const mc = document.createElement('div');
      mc.className = 'lt-mobile-cards';

      let stripHtml = '<div class="lt-day-strip">';
      headers.forEach((h, i) => {
        const parts = String(h).split(' (');
        const dow = parts[0] || '';
        const dt = parts[1] ? parts[1].replace(/\)$/, '') : '';
        const dm = (Array.isArray(dayMetaList) && dayMetaList[i]) || null;
        const kind = dm ? dm.kind : ((weekendCols || []).includes(i) ? 'wk' : '');
        const pillCls = kind === 'tet' ? ' tet' : (kind === 'le' ? ' hol' : (kind === 'nghi_bu' ? ' nb' : (kind === 'wk' ? ' wk' : '')));
        const isTd = i === todayCol;
        const tip = dm && dm.label ? ` title="${escAttr(dm.label)}"` : '';
        stripHtml += `<button type="button" class="lt-day-pill${pillCls}${isTd ? ' today' : ''}" data-day-idx="${i}"${tip}><span class="lt-dp-dow">${esc(dow)}</span><span class="lt-dp-dt">${esc(dt)}</span></button>`;
      });
      stripHtml += '</div>';

      let panelsHtml = '';
      headers.forEach((h, i) => {
        const isTd = i === todayCol;
        let body = '';
        groups.forEach((g) => {
          const items = g.byDay[i] || [];
          const chips = items.length
            ? items.map((itemHtml) => (itemHtml.includes('xl-lt') ? itemHtml : `<span class="lt-raw-chip">${itemHtml}</span>`)).join('')
            : '<span style="font-size:.76rem;color:#94a3b8;font-style:italic;">Không có lịch</span>';
          body += `<div class="lt-day-grp"><div class="lt-day-grp-t">${esc(g.title)} (${items.length})</div><div class="lt-day-chips">${chips}</div></div>`;
        });
        panelsHtml += `<div class="lt-day-panel" data-day-idx="${i}" style="display:none;"><div class="lt-day-panel-head"><span>${esc(h)}${isTd ? ' · Hôm nay' : ''}</span></div>${body || '<div style="padding:14px;text-align:center;color:#64748b;">Chưa có lịch trực.</div>'}</div>`;
      });

      mc.innerHTML = stripHtml + panelsHtml;
      const tblWrap = content.querySelector('.table-wrapper');
      if (tblWrap) tblWrap.insertAdjacentElement('afterend', mc);
      else content.prepend(mc);

      mc.addEventListener('click', (e) => {
        const p = e.target.closest('.lt-day-pill[data-day-idx]');
        if (p) selectLtDay(Number(p.dataset.dayIdx));
      });

      const pickDay = todayCol >= 0 ? todayCol : Math.min(ltSelDayIdx, nCols - 1);
      selectLtDay(pickDay >= 0 ? pickDay : 0);
      syncLtViewMode();
      applyLtSearch();
    };

    btnCards?.addEventListener('click', () => {
      const wasMonth = ltViewMode === 'month';
      ltViewMode = 'cards'; syncLtViewMode();
      if (wasMonth && typeof loadLichTrucData === 'function') loadLichTrucData();
    });
    btnTable?.addEventListener('click', () => {
      const wasMonth = ltViewMode === 'month';
      ltViewMode = 'table'; syncLtViewMode();
      if (wasMonth && typeof loadLichTrucData === 'function') loadLichTrucData();
    });
    btnMonth?.addEventListener('click', () => {
      if (ltViewMode === 'month' && content.querySelector('.lt-m-tbl')) return;
      ltViewMode = 'month'; syncLtViewMode();
      if (typeof window.loadLichTrucMonthView === 'function') window.loadLichTrucMonthView();
    });
    inpSearch?.addEventListener('input', applyLtSearch);
    clrSearch?.addEventListener('click', () => {
      if (inpSearch) inpSearch.value = '';
      applyLtSearch();
      inpSearch?.focus();
    });
    btnToday?.addEventListener('click', () => {
      const inp = $('lichTrucDate');
      if (inp && typeof todayStr === 'function') {
        inp.value = todayStr();
        if (typeof loadLichTrucData === 'function') loadLichTrucData();
      }
    });
    syncLtViewMode();
  })();

  // ---- 4. LỌC TÊN NHANH TRONG XẾP LỊCH TRỰC (#xlSearchBar) ----
  (function initXlSearch() {
    const inp = $('xlSearchInput');
    const clr = $('xlSearchClear');
    const cnt = $('xlSearchCount');
    const grid = $('xlGrid');
    if (!inp || !grid) return;

    window.applyXlStaffFilter = function () {
      const q = normVi(inp.value || '');
      if (clr) clr.style.display = q ? '' : 'none';
      const rows = grid.querySelectorAll('.xl-t tbody tr');
      const cards = grid.querySelectorAll('.xl-day-card');
      let shown = 0, total = 0;
      if (rows.length) {
        rows.forEach((tr) => {
          const nm = tr.querySelector('td.nm');
          if (!nm) return;
          total++;
          const ok = !q || normVi(nm.textContent).includes(q);
          tr.classList.toggle('xl-row-hidden', !ok);
          if (ok) shown++;
        });
      } else if (cards.length) {
        cards.forEach((card) => {
          const nm = card.querySelector('.xl-day-name');
          if (!nm) return;
          total++;
          const ok = !q || normVi(nm.textContent).includes(q);
          card.classList.toggle('xl-row-hidden', !ok);
          if (ok) shown++;
        });
      }
      if (cnt) cnt.textContent = q && total ? `${shown}/${total} người` : '';
    };

    inp.addEventListener('input', () => window.applyXlStaffFilter());
    clr?.addEventListener('click', () => {
      inp.value = '';
      window.applyXlStaffFilter();
      inp.focus();
    });
  })();
  // ---- 5. TỰ THU GỌN KHUNG GIAO BAN (#gbPanel) TRÊN ĐIỆN THOẠI ----
  (function initMobileGbPanelCollapse() {
    const gb = $('gbPanel');
    if (!gb) return;
    const GB_PREF_KEY = 'kcc_gb_mob_open_v1';
    let userSet = '';
    try { userSet = sessionStorage.getItem(GB_PREF_KEY) || ''; } catch (e) {}
    if (window.innerWidth <= 768) {
      gb.open = userSet === '1';
    }
    gb.addEventListener('toggle', () => {
      if (window.innerWidth <= 768) {
        try { sessionStorage.setItem(GB_PREF_KEY, gb.open ? '1' : '0'); } catch (e) {}
      }
    });
  })();

  // ---- 6. PHÂN NHÓM + TÌM NHANH TRONG MENU CÔNG CỤ (#toolsBar) ----
  (function initToolsBarGroupsAndSearch() {
    const bar = $('toolsBar');
    const searchEl = $('toolsSearchInput');
    const clearEl = $('toolsSearchClear');
    const tabsEl = $('toolsGroupTabs');
    const emptyEl = $('toolsEmptyMsg');
    if (!bar || !tabsEl) return;

    const GRP_TITLES = {
      bc: '📊 Báo cáo & Thống kê',
      cc: '📋 Chấm công & Giao ban',
      truc: '📅 Lịch trực & Phép',
      cm: '🩺 Thiết bị & Chuyên môn',
      vb: '📄 Văn bản & Quỹ',
      dd: '🎓 Công cụ Điều dưỡng',
    };
    const btnGroups = (b) => String((b && b.dataset && b.dataset.tgrp) || 'cc').trim().split(/\s+/).filter(Boolean);
    let activeGrp = 'all';

    function isBaseVisible(btn) {
      if (!btn) return false;
      const had = btn.classList.contains('tool-filtered-out');
      if (had) btn.classList.remove('tool-filtered-out');
      const visible = window.getComputedStyle(btn).display !== 'none';
      if (had) btn.classList.add('tool-filtered-out');
      return visible;
    }

    function hasCustomToolsOrder() {
      try {
        if (typeof getMyOrderPref === 'function' && (getMyOrderPref('tools') || []).length) return true;
        if (typeof toolsOrderKhoa !== 'undefined' && Array.isArray(toolsOrderKhoa) && toolsOrderKhoa.length) return true;
      } catch (e) {}
      return false;
    }

    window.syncToolsMenuView = function () {
      bar.querySelectorAll('.tools-grp-hdr').forEach((h) => h.remove());
      const btns = Array.from(bar.querySelectorAll(':scope > .btn-tool'));
      const sorting = bar.classList.contains('sorting');

      if (sorting) {
        btns.forEach((b) => b.classList.remove('tool-filtered-out'));
        if (emptyEl) emptyEl.style.display = 'none';
        return;
      }

      const q = normVi(searchEl?.value || '');
      if (clearEl) clearEl.style.display = q ? '' : 'none';

      const grpVisibleCount = { bc: 0, cc: 0, truc: 0, cm: 0, vb: 0, dd: 0 };
      const baseVis = new Map();
      btns.forEach((b) => {
        const v = isBaseVisible(b);
        baseVis.set(b, v);
        if (v) btnGroups(b).forEach((g) => { if (grpVisibleCount[g] !== undefined) grpVisibleCount[g]++; });
      });

      tabsEl.querySelectorAll('.tools-gtab[data-tgrp-tab]').forEach((tab) => {
        const g = tab.dataset.tgrpTab;
        if (g === 'all') { tab.style.display = ''; return; }
        tab.style.display = (grpVisibleCount[g] || 0) > 0 ? '' : 'none';
      });
      if (activeGrp !== 'all' && !(grpVisibleCount[activeGrp] > 0)) {
        activeGrp = 'all';
        tabsEl.querySelectorAll('.tools-gtab').forEach((t) => t.classList.toggle('on', t.dataset.tgrpTab === 'all'));
      }

      let shownCount = 0;
      const shownBtns = [];
      btns.forEach((b) => {
        const gs = btnGroups(b);
        const matchGrp = activeGrp === 'all' || gs.includes(activeGrp);
        const grpTxt = gs.map((g) => GRP_TITLES[g] || '').join(' ');
        const hay = normVi((b.textContent || '') + ' ' + (b.title || '') + ' ' + grpTxt);
        const matchQ = !q || hay.includes(q);
        const ok = matchGrp && matchQ;
        b.classList.toggle('tool-filtered-out', !ok);
        if (ok && baseVis.get(b)) {
          shownCount++;
          shownBtns.push(b);
        }
      });

      if (emptyEl) emptyEl.style.display = shownCount === 0 ? '' : 'none';

      if (activeGrp === 'all' && !q && !hasCustomToolsOrder()) {
        const seenGrps = new Set();
        shownBtns.forEach((b) => {
          const g = btnGroups(b)[0] || 'cc';
          if (seenGrps.has(g) || !GRP_TITLES[g]) return;
          seenGrps.add(g);
          const hdr = document.createElement('div');
          hdr.className = 'tools-grp-hdr';
          hdr.textContent = GRP_TITLES[g];
          bar.insertBefore(hdr, b);
        });
      }
    };

    window.onToolsMenuOpened = function () {
      if (searchEl && searchEl.value) searchEl.value = '';
      window.syncToolsMenuView();
      if (searchEl && window.innerWidth > 768) {
        setTimeout(() => { try { searchEl.focus(); } catch (e) {} }, 40);
      }
    };

    tabsEl.addEventListener('click', (e) => {
      const tab = e.target.closest('.tools-gtab[data-tgrp-tab]');
      if (!tab) return;
      e.stopPropagation();
      activeGrp = tab.dataset.tgrpTab || 'all';
      tabsEl.querySelectorAll('.tools-gtab').forEach((t) => t.classList.toggle('on', t === tab));
      window.syncToolsMenuView();
    });
    searchEl?.addEventListener('input', () => window.syncToolsMenuView());
    searchEl?.addEventListener('click', (e) => e.stopPropagation());
    clearEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (searchEl) searchEl.value = '';
      window.syncToolsMenuView();
      searchEl?.focus();
    });
  })();

  // ---- 7. GỢI Ý CHẤM CÔNG KHI DI CHUỘT VÀO TÊN NHÂN VIÊN (4 KÝ HIỆU DÙNG GẦN NHẤT) ----
  (function initNvQuickChips() {
    const grid = $('gridChamCong');
    const modeSel = $('ccQuickChipsModeSel');
    const PREF_KEY = 'kcc_cc_quick_chips_v2';
    const RECENT_KEY = 'kcc_cc_emp_recent_v1';
    const FALLBACK_CODES = ['+', 'T', 'N', 'P'];
    const empKey = (ten) => normVi(ten).replace(/[^a-z0-9]/g, '');

    let localRecentMap = {};
    const sessionRecentMap = {};
    const serverRecentCache = {};
    let openQCard = null;
    let suppressHoverCard = null;
    let suppressClearTimer = null;
    let closeQTimer = null;
    let leaveQTimer = null;
    let qchipMode = 'hover'; // 'hover' (mặc định) | 'always' | 'off'

    try {
      const parsed = JSON.parse(kccLsGet(RECENT_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) localRecentMap = parsed;
    } catch (e) {}

    function saveLocalRecentMap() {
      try { kccLsSet(RECENT_KEY, JSON.stringify(localRecentMap)); } catch (e) {}
    }

    function pushCodeFront(arr, code) {
      const c = String(code || '').trim();
      if (!c) return Array.isArray(arr) ? arr.slice(0, 6) : [];
      const u = c.toUpperCase();
      const rest = (Array.isArray(arr) ? arr : []).filter((x) => String(x || '').trim().toUpperCase() !== u);
      return [c, ...rest].slice(0, 6);
    }

    function resolveEmpQuickDefs(ten, currentMa, serverRecent) {
      const kh = (typeof KY_HIEU === 'object' && KY_HIEU) ? KY_HIEU : {};
      const entries = Object.values(kh).filter((x) => x && x.ma);
      const nk = empKey(ten);
      if (nk && Array.isArray(serverRecent)) serverRecentCache[nk] = serverRecent.slice(0, 4);

      const candidates = [
        ...(nk && Array.isArray(sessionRecentMap[nk]) ? sessionRecentMap[nk] : []),
        ...(nk && Array.isArray(serverRecent) ? serverRecent : (nk && Array.isArray(serverRecentCache[nk]) ? serverRecentCache[nk] : [])),
        ...(nk && Array.isArray(localRecentMap[nk]) ? localRecentMap[nk] : []),
        ...FALLBACK_CODES,
      ];

      const out = [];
      const seen = new Set();
      const pushIfValid = (rawCode) => {
        if (out.length >= 4) return;
        const raw = String(rawCode || '').trim();
        if (!raw) return;
        const u = raw.toUpperCase();
        const hit = kh[raw] || entries.find((i) => String(i.ma || '').trim().toUpperCase() === u);
        if (!hit) return;
        const canonU = String(hit.ma).trim().toUpperCase();
        if (seen.has(canonU)) return;
        seen.add(canonU);
        out.push({ ma: hit.ma, label: hit.label || hit.ma, color: hit.color || '#16a34a' });
      };
      candidates.forEach(pushIfValid);
      if (out.length < 4) entries.forEach((it) => pushIfValid(it.ma));
      return out;
    }

    window.buildNvQuickChipsHtml = function (ten, currentMa, locked, serverRecent) {
      const defs = resolveEmpQuickDefs(ten, currentMa, serverRecent);
      if (!defs.length) return '';
      const dis = locked ? ' disabled' : '';
      const btnsHtml = defs.map((d) => {
        const on = currentMa && currentMa === d.ma ? ' on' : '';
        const col = /^#[0-9a-f]{3,8}$/i.test(String(d.color || '')) ? d.color : '#16a34a';
        return `<button type="button" class="nv-qbtn${on}" data-qma="${esc(d.ma)}" style="--qc:${col};" title="Chấm nhanh ${esc(d.ma)} · ${esc(d.label)} (bấm lại để bỏ chọn)"${dis}><span class="nv-qma">${esc(d.ma)}</span><span class="nv-qlbl">${esc(d.label)}</span></button>`;
      }).join('');
      return `<div class="nv-qhdr"><span>⚡ Gợi ý gần nhất</span><span style="opacity:.7; font-weight:700;">1 chạm</span></div><div class="nv-qbtns">${btnsHtml}</div>`;
    };

    function cancelLeaveTimer() {
      if (leaveQTimer) { clearTimeout(leaveQTimer); leaveQTimer = null; }
    }
    function closeOpenQCard() {
      cancelLeaveTimer();
      if (closeQTimer) { clearTimeout(closeQTimer); closeQTimer = null; }
      if (!openQCard) return;
      openQCard.classList.remove('qchip-open', 'qpop-up');
      openQCard = null;
    }
    function scheduleCloseQCard(delayMs) {
      cancelLeaveTimer();
      leaveQTimer = setTimeout(() => {
        leaveQTimer = null;
        closeOpenQCard();
      }, delayMs == null ? 140 : delayMs);
    }
    window.closeNvQuickPopover = closeOpenQCard;
    window.closeNvQuickPopoverAfterPick = function (card) {
      if (qchipMode !== 'hover') return;
      if (card) {
        suppressHoverCard = card;
        if (suppressClearTimer) clearTimeout(suppressClearTimer);
        suppressClearTimer = setTimeout(() => { suppressClearTimer = null; if (suppressHoverCard === card) suppressHoverCard = null; }, 420);
      }
      if (closeQTimer) clearTimeout(closeQTimer);
      closeQTimer = setTimeout(() => {
        closeQTimer = null;
        if (openQCard) {
          openQCard.classList.remove('qchip-open', 'qpop-up');
          openQCard = null;
        }
        if (card) card.classList.remove('qchip-open', 'qpop-up');
      }, 95);
    };

    function openQCardPopover(card) {
      if (!grid || !card || qchipMode !== 'hover' || grid.classList.contains('pick-mode')) return;
      cancelLeaveTimer();
      if (closeQTimer) { clearTimeout(closeQTimer); closeQTimer = null; }
      const sel = card.querySelector('.nv-select');
      const row = card.querySelector('.nv-qrow');
      if (!sel || sel.disabled || !row) return;
      if (!row.children.length) {
        const ten = sel.dataset.ten || card.querySelector('.nv-ten')?.textContent || '';
        const nk = empKey(ten);
        row.innerHTML = window.buildNvQuickChipsHtml(ten, sel.value || '', false, nk ? serverRecentCache[nk] : null);
      }
      if (!row.children.length) return;
      if (openQCard && openQCard !== card) closeOpenQCard();
      card.classList.remove('cc-card-locked');
      const bc = document.querySelector('.bottom-container');
      const bcTop = bc ? bc.getBoundingClientRect().top : window.innerHeight;
      const cr = card.getBoundingClientRect();
      const flipUp = (cr.bottom + 82 > bcTop) && (cr.top > 100);
      card.classList.toggle('qpop-up', flipUp);
      card.classList.add('qchip-open');
      openQCard = card;
    }

    window.recordEmpRecentCode = function (ten, ma, cardToRefresh) {
      const nk = empKey(ten);
      const code = String(ma || '').trim();
      if (!nk || !code) return;
      sessionRecentMap[nk] = pushCodeFront(sessionRecentMap[nk], code);
      localRecentMap[nk] = pushCodeFront(localRecentMap[nk], code);
      saveLocalRecentMap();
      if (cardToRefresh) {
        const row = cardToRefresh.querySelector('.nv-qrow');
        const sel = cardToRefresh.querySelector('.nv-select');
        if (row && sel) {
          const alreadyShown = Array.from(row.querySelectorAll('.nv-qbtn[data-qma]')).some((b) => b.dataset.qma === code);
          if (alreadyShown) {
            row.querySelectorAll('.nv-qbtn[data-qma]').forEach((b) => b.classList.toggle('on', b.dataset.qma === sel.value && !!sel.value));
          } else {
            row.innerHTML = window.buildNvQuickChipsHtml(ten, sel.value || '', !!sel.disabled, serverRecentCache[nk]);
          }
        }
      }
    };

    window.recordSavedRecentCodes = function (entries) {
      if (!Array.isArray(entries) || !entries.length) return;
      let changed = false;
      entries.forEach((e) => {
        const nk = empKey(e && e.ten);
        const code = String((e && e.kyhieu) || '').trim();
        if (!nk || !code) return;
        sessionRecentMap[nk] = pushCodeFront(sessionRecentMap[nk], code);
        localRecentMap[nk] = pushCodeFront(localRecentMap[nk], code);
        serverRecentCache[nk] = pushCodeFront(serverRecentCache[nk], code).slice(0, 4);
        changed = true;
      });
      if (changed) saveLocalRecentMap();
    };

    window.syncNvQuickChipsLock = function () {
      if (!grid) return;
      grid.querySelectorAll('.nv-card').forEach((card) => {
        const sel = card.querySelector('.nv-select');
        if (!sel) return;
        const dis = !!sel.disabled;
        const val = sel.value || '';
        card.classList.toggle('cc-card-locked', dis);
        if (dis && openQCard === card) closeOpenQCard();
        card.querySelectorAll('.nv-qbtn[data-qma]').forEach((b) => {
          b.disabled = dis;
          b.classList.toggle('on', !!val && b.dataset.qma === val);
        });
      });
    };

    function applyQuickChipsMode(mode, save) {
      const m = (mode === 'always' || mode === 'off') ? mode : 'hover';
      qchipMode = m;
      closeOpenQCard();
      if (grid) {
        grid.classList.toggle('cc-qchips-hover', m === 'hover');
        grid.classList.toggle('cc-qchips-always', m === 'always');
        grid.classList.toggle('cc-hide-qchips', m === 'off');
      }
      if (modeSel) modeSel.value = m;
      if (save) { try { kccLsSet(PREF_KEY, m); } catch (e) {} }
    }
    window.syncQuickChipsPrefUi = function () {
      if (modeSel) modeSel.value = qchipMode;
    };

    if (grid) {
      const handleHoverEnter = (e) => {
        if (e.pointerType === 'touch' || qchipMode !== 'hover') return;
        const card = e.target && e.target.closest ? e.target.closest('.nv-card') : null;
        if (!card || card.classList.contains('ck-card')) return;
        const sel = card.querySelector('.nv-select');
        if (!sel || sel.disabled) return;
        if (openQCard === card) { cancelLeaveTimer(); return; }
        if (card === suppressHoverCard) return;
        if (e.target.closest('.nv-truc, .nv-pick')) return;
        openQCardPopover(card);
      };
      const handleHoverLeave = (e) => {
        if (e.pointerType === 'touch') return;
        const rel = e.relatedTarget;
        if (suppressHoverCard && (!rel || !suppressHoverCard.contains(rel))) suppressHoverCard = null;
        if (!openQCard) return;
        if (rel && openQCard.contains(rel)) { cancelLeaveTimer(); return; }
        scheduleCloseQCard(140);
      };
      // Hỗ trợ cả Pointer Events lẫn Mouse Events + đệm 140ms chống tắt nháy khi rê chuột sang khung gợi ý
      grid.addEventListener('pointerover', handleHoverEnter);
      grid.addEventListener('mouseover', handleHoverEnter);
      grid.addEventListener('pointerout', handleHoverLeave);
      grid.addEventListener('mouseout', handleHoverLeave);
      grid.addEventListener('mouseleave', () => { suppressHoverCard = null; scheduleCloseQCard(120); });
      grid.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.nv-select')) closeOpenQCard();
      });
      // Mobile/cảm ứng: chạm vào tên nhân viên để bật/tắt khung 4 gợi ý gần nhất; chấm xong tự thu gọn ngay
      grid.addEventListener('click', (e) => {
        if (qchipMode !== 'hover' || grid.classList.contains('pick-mode')) return;
        const tenEl = e.target.closest('.nv-ten');
        if (tenEl) {
          const card = tenEl.closest('.nv-card');
          const sel = card ? card.querySelector('.nv-select') : null;
          if (!card || !sel || sel.disabled) return;
          suppressHoverCard = null;
          if (openQCard === card) closeOpenQCard();
          else openQCardPopover(card);
        }
      });
      document.addEventListener('click', (e) => {
        if (openQCard && !openQCard.contains(e.target)) closeOpenQCard();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && openQCard) closeOpenQCard();
      });

      const recByTen = {};
      if (Array.isArray(typeof currentData !== 'undefined' ? currentData : null)) {
        currentData.forEach((r) => { if (r && r.ten && Array.isArray(r.recent)) recByTen[empKey(r.ten)] = r.recent; });
      }
      grid.querySelectorAll('.nv-card').forEach((card) => {
        const row = card.querySelector('.nv-qrow');
        const sel = card.querySelector('.nv-select');
        if (sel) card.classList.toggle('cc-card-locked', !!sel.disabled);
        if (row && sel && !row.children.length) {
          row.innerHTML = window.buildNvQuickChipsHtml(sel.dataset.ten, sel.value || '', !!sel.disabled, recByTen[empKey(sel.dataset.ten)]);
        }
      });
    }

    let initMode = 'hover';
    try {
      const savedMode = kccLsGet(PREF_KEY);
      if (savedMode === 'hover' || savedMode === 'always' || savedMode === 'off') initMode = savedMode;
    } catch (e) {}
    applyQuickChipsMode(initMode, false);
    modeSel?.addEventListener('change', function () {
      applyQuickChipsMode(this.value, true);
      const lbl = this.value === 'hover' ? 'Gợi ý khi di chuột' : (this.value === 'always' ? 'Luôn hiện dưới mỗi thẻ' : 'Tắt gợi ý 1 chạm');
      showToast(`⚡ Đã chuyển chế độ gợi ý chấm công: ${lbl}`, 'ok', 2400);
    });
  })();

  // ---- 8. v93 GÓI A: THÔNG BÁO TOAST · CẢNH BÁO MẤT MẠNG · VUỐT NGANG MOBILE · CTRL+S · CHẾ ĐỘ TỐI TRỰC ĐÊM ----
  (function initV93UxPackA() {
    // 8a. Toast Notification đã khởi tạo sớm ở đầu trang (window.showToast)

    // 8b. Thanh cảnh báo mất mạng / khôi phục mạng
    let netBar = $('kccNetBanner');
    if (!netBar) {
      netBar = document.createElement('div');
      netBar.id = 'kccNetBanner';
      netBar.setAttribute('role', 'alert');
      netBar.textContent = '📡 Đang mất kết nối mạng — dữ liệu chấm công & lịch trực chưa gửi được lên máy chủ.';
      document.body.appendChild(netBar);
    }
    function syncOnlineBanner(notifyOnline) {
      const offline = (typeof navigator !== 'undefined' && navigator.onLine === false);
      netBar.classList.toggle('show', offline);
      if (!offline && notifyOnline) {
        window.showToast('🟢 Đã khôi phục kết nối mạng!', 'ok', 2600);
      }
    }
    syncOnlineBanner(false);
    window.addEventListener('offline', () => syncOnlineBanner(false));
    window.addEventListener('online', () => syncOnlineBanner(true));

    // 8c. Chế độ Tối cho tua trực đêm (🌙 Night Mode)
    const NIGHT_KEY = 'kcc_night_mode_v1';
    function applyNightMode(on, save) {
      document.documentElement.classList.toggle('night-mode', !!on);
      ['btnNightMode', 'dashBtnNight'].forEach((id) => {
        const b = $(id);
        if (!b) return;
        b.textContent = on ? '☀️' : '🌙';
        b.title = on ? 'Chuyển sang giao diện Sáng' : 'Bật Chế độ Tối cho tua trực đêm (dịu mắt)';
      });
      if (save) { try { kccLsSet(NIGHT_KEY, on ? '1' : '0'); } catch (e) {} }
    }
    let initNight = false;
    try { initNight = kccLsGet(NIGHT_KEY) === '1'; } catch (e) {}
    applyNightMode(initNight, false);
    ['btnNightMode', 'dashBtnNight'].forEach((id) => {
      $(id)?.addEventListener('click', () => {
        const next = !document.documentElement.classList.contains('night-mode');
        applyNightMode(next, true);
        window.showToast(next ? '🌙 Đã bật Chế độ Tối trực đêm.' : '☀️ Đã chuyển về giao diện Sáng.', 'info', 2000);
      });
    });

    // 8d. Phím tắt Ctrl+S / Cmd+S (lưu Xếp lịch trực hoặc Gửi báo công)
    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || String(e.key || '').toLowerCase() !== 's') return;
      const xlModal = $('xepLichModal');
      if (xlModal && getComputedStyle(xlModal).display === 'flex') {
        const sv = $('xlSave');
        if (sv && getComputedStyle(sv).display !== 'none' && !sv.disabled) {
          e.preventDefault();
          sv.click();
        }
        return;
      }
      const anyModalOpen = [...document.querySelectorAll('.print-modal-overlay')].some((ov) => {
        const st = getComputedStyle(ov);
        return st.display !== 'none' && st.visibility !== 'hidden';
      });
      if (!anyModalOpen) {
        const saveBtn = $('btnSaveBottom');
        if (saveBtn && !saveBtn.disabled && getComputedStyle(saveBtn).display !== 'none') {
          e.preventDefault();
          saveBtn.click();
        }
      }
    });

    // 8e. Vuốt trái / phải chuyển ngày trên điện thoại (Dashboard · Lịch Trực thẻ ngày · Phân Giường Ngày)
    function bindHorizontalSwipe(el, opts) {
      if (!el) return;
      let sx = 0, sy = 0, tracking = false;
      el.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length !== 1) { tracking = false; return; }
        if (e.target.closest('input, select, textarea, .table-wrapper, .dash-trend-svg-wrap, .cc-fchips, .lt-day-strip')) {
          tracking = false; return;
        }
        if (opts.guard && !opts.guard()) { tracking = false; return; }
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });
      el.addEventListener('touchend', (e) => {
        if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        if (dx < 0 && opts.onSwipeLeft) opts.onSwipeLeft();
        else if (dx > 0 && opts.onSwipeRight) opts.onSwipeRight();
      }, { passive: true });
    }

    // Swipe trên Dashboard tổng quan (nội bộ & công khai)
    bindHorizontalSwipe($('dashBody'), {
      guard: () => $('dashboardModal')?.style.display === 'flex',
      onSwipeLeft: () => $('dashBtnNextDay')?.click(),
      onSwipeRight: () => $('dashBtnPrevDay')?.click(),
    });

    // Swipe trên Lịch Trực chế độ thẻ theo ngày (T2 -> CN -> tuần sau / trước)
    bindHorizontalSwipe($('lichTrucContent'), {
      guard: () => $('lichTrucModal')?.style.display === 'flex' && $('lichTrucContent')?.classList.contains('lt-mode-cards'),
      onSwipeLeft: () => {
        const pills = [...document.querySelectorAll('#lichTrucContent .lt-day-pill')];
        const idx = pills.findIndex((p) => p.classList.contains('on'));
        if (idx >= 0 && idx < pills.length - 1) pills[idx + 1].click();
        else $('btnNextWeek')?.click();
      },
      onSwipeRight: () => {
        const pills = [...document.querySelectorAll('#lichTrucContent .lt-day-pill')];
        const idx = pills.findIndex((p) => p.classList.contains('on'));
        if (idx > 0) pills[idx - 1].click();
        else $('btnPrevWeek')?.click();
      },
    });

    // Swipe trên Phân Giường Ngày
    bindHorizontalSwipe($('phanGiuongNgayModal'), {
      guard: () => $('phanGiuongNgayModal')?.style.display === 'flex',
      onSwipeLeft: () => $('btnPgNextDay')?.click(),
      onSwipeRight: () => $('btnPgPrevDay')?.click(),
    });
  })();

  // ---- 9. v95.2: CẤU HÌNH ZALO BOT CREATOR (WEBHOOK + GỬI ĐỒNG LOẠT NHIỀU CHAT ID) ----
  (function initZaloBotAdminUi() {
    const box = $('admZaloBox');
    if (!box) return;
    const msgEl = $('admZaloMsg');
    const pillEl = $('admZaloStatusPill');
    const whInfoEl = $('admZaloWhInfo');
    const chatsBox = $('admZaloChatsList');
    const lastEl = $('admZaloLastInfo');
    let lastKnownChatsCache = [];
    let adminSchedCache = [];
    let mySchedCache = [];
    const sayZ = (text, isErr) => {
      if (!msgEl) return;
      msgEl.textContent = text || '';
      msgEl.style.color = isErr ? '#dc2626' : '#0f766e';
    };

    function appendChatIdUnique(inputEl, cid) {
      if (!inputEl || !cid) return { added: false, total: 0 };
      const cur = String(inputEl.value || '').split(/[,;\n\r\s]+/).map((s) => s.trim()).filter(Boolean);
      if (cur.includes(cid)) return { added: false, total: cur.length };
      cur.push(cid);
      inputEl.value = cur.join(', ');
      return { added: true, total: cur.length };
    }

    function renderKnownChatsList(chats) {
      if (!chatsBox) return;
      const arr = Array.isArray(chats) ? chats : [];
      if (!arr.length) {
        chatsBox.style.display = 'none';
        chatsBox.innerHTML = '';
        return;
      }
      chatsBox.style.display = 'flex';
      chatsBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:0.7rem; color:#0369a1; font-weight:800; padding-bottom:2px;">
          <span>📋 Danh sách đã nhắn cho Bot (${arr.length}) — bấm để cộng thêm vào danh sách nhận:</span>
          <button type="button" data-zclear-chats="1" style="border:1px solid #cbd5e1; background:#fff; color:#64748b; border-radius:4px; padding:1px 6px; font-size:0.66rem; font-weight:700; cursor:pointer;">🗑️ Xóa DS</button>
        </div>` + arr.map((ch) => `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; font-size:0.72rem; padding:4px 6px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">
          <span style="min-width:0; word-break:break-all;"><b>${ch.type === 'GROUP' ? '👥 Nhóm' : '👤 Cá nhân'}:</b> ${esc(ch.title)} · <code>${esc(ch.chatId)}</code>${ch.lastText ? ` <i style="color:#64748b;">("${esc(ch.lastText)}")</i>` : ''}${ch.at ? ` <span style="font-size:0.65rem; color:#94a3b8;">(${esc(ch.at)})</span>` : ''}</span>
          <span style="display:inline-flex; gap:4px; flex-shrink:0;">
            <button type="button" data-zpick="group" data-zid="${escAttr(ch.chatId)}" style="border:1px solid #0284c7; background:#e0f2fe; color:#0369a1; border-radius:5px; padding:2px 6px; font-size:0.68rem; font-weight:800; cursor:pointer;">+ DS khoa</button>
            <button type="button" data-zpick="admin" data-zid="${escAttr(ch.chatId)}" style="border:1px solid #475569; background:#f1f5f9; color:#334155; border-radius:5px; padding:2px 6px; font-size:0.68rem; font-weight:800; cursor:pointer;">+ Lãnh đạo</button>
            <button type="button" data-zpick="sched_bs" data-zid="${escAttr(ch.chatId)}" style="border:1px solid #2563eb; background:#eff6ff; color:#1d4ed8; border-radius:5px; padding:2px 6px; font-size:0.68rem; font-weight:800; cursor:pointer;">+ Sắp lịch BS</button>
            <button type="button" data-zpick="sched_dd" data-zid="${escAttr(ch.chatId)}" style="border:1px solid #0f766e; background:#f0fdfa; color:#0f766e; border-radius:5px; padding:2px 6px; font-size:0.68rem; font-weight:800; cursor:pointer;">+ Sắp lịch ĐD/HL</button>
          </span>
        </div>`).join('');
    }

    function renderZaloCfg(cfg, last, knownChats) {
      if (!cfg) return;
      if ($('admZaloEnabled')) $('admZaloEnabled').checked = !!cfg.enabled;
      if ($('admZaloToken')) {
        $('admZaloToken').value = '';
        $('admZaloToken').placeholder = cfg.hasToken
          ? `Đã lưu Token (${cfg.tokenMasked || '••••'}${cfg.tokenFromEnv ? ' · biến môi trường' : ''}) — để trống để giữ nguyên`
          : 'Dán Bot Token lấy từ zalo.me/s/botcreator';
      }
      if ($('btnAdmZaloClearToken')) $('btnAdmZaloClearToken').style.display = (cfg.hasToken && !cfg.tokenFromEnv) ? '' : 'none';
      if ($('admZaloGroupId')) $('admZaloGroupId').value = cfg.groupChatId || '';
      if ($('admZaloAdminId')) $('admZaloAdminId').value = cfg.adminChatId || '';
      if ($('admZaloBsSchedId')) $('admZaloBsSchedId').value = cfg.bsSchedChatId || '';
      if ($('admZaloDdSchedId')) $('admZaloDdSchedId').value = cfg.ddSchedChatId || '';
      if ($('admZaloAttWatch')) $('admZaloAttWatch').value = cfg.attCheckWatchNames || '';
      const dlStaff = $('admZaloStaffDatalist');
      if (dlStaff && Array.isArray(typeof currentData !== 'undefined' ? currentData : null)) {
        dlStaff.innerHTML = currentData.filter((r) => r && r.ten).map((r) => `<option value="${escAttr(r.ten)}">${esc(r.ten)}${r.chucdanh ? ' (' + esc(r.chucdanh) + ')' : ''}</option>`).join('');
      }
      if ($('admZaloWebUrl')) {
        const defUrl = (location.origin && location.origin !== 'null') ? (location.origin + location.pathname.replace(/\/index\.html$/i, '')).replace(/\/+$/, '') : '';
        $('admZaloWebUrl').value = cfg.webUrl || defUrl;
      }
      if ($('admZaloEvLeave')) $('admZaloEvLeave').checked = cfg.evLeave !== false;
      if ($('admZaloEvSwap')) $('admZaloEvSwap').checked = cfg.evSwap !== false;
      if ($('admZaloEvEquip')) $('admZaloEvEquip').checked = cfg.evEquipBroken !== false;
      if ($('admZaloEvBcb24h')) $('admZaloEvBcb24h').checked = cfg.evBcb24h !== false;
      if ($('admZaloEvTbTua18h')) $('admZaloEvTbTua18h').checked = cfg.evTbTua18h !== false;
      if ($('admZaloEvTbWeekThu08h')) $('admZaloEvTbWeekThu08h').checked = cfg.evTbWeekThu08h !== false;

      if (pillEl) {
        const active = !!(cfg.enabled && cfg.hasToken && (cfg.groupChatId || cfg.adminChatId || cfg.bsSchedChatId || cfg.ddSchedChatId));
        const cntSum = (cfg.groupCount || 0) + (cfg.adminCount || 0) + (cfg.bsSchedCount || 0) + (cfg.ddSchedCount || 0);
        pillEl.textContent = active
          ? (`🟢 Đang bật${cntSum ? ' (' + cntSum + ' đích)' : ''}`)
          : (cfg.hasToken ? '🟡 Đã có Token · Đang tắt' : 'Đang tắt');
        pillEl.style.background = active ? '#dcfce7' : (cfg.hasToken ? '#fef3c7' : '#e2e8f0');
        pillEl.style.color = active ? '#15803d' : (cfg.hasToken ? '#92400e' : '#475569');
      }
      if (whInfoEl) {
        if (cfg.webhookEnabled && cfg.webhookUrl) {
          whInfoEl.innerHTML = `🟢 <b>Webhook đang bật:</b> <code>${esc(cfg.webhookUrl)}</code> — Bất kỳ ai nhắn cho Bot sẽ tự động lưu Chat ID vào danh sách bên dưới (bấm <b>🔄 Tải DS đã nhắn</b> để cập nhật).`;
        } else {
          whInfoEl.innerHTML = '💡 <b>Khuyên dùng:</b> Bấm <b>🔗 Bật Webhook tự động</b> → ai cần nhận thông báo chỉ việc nhắn 1 câu (VD: <i>Hi</i>) cho Bot là Chat ID tự lưu vào danh sách. Hỗ trợ gửi đồng loạt <b>nhiều Chat ID cách nhau dấu phẩy</b> (tối đa 50 người).';
        }
      }
      if (Array.isArray(knownChats)) renderKnownChatsList(knownChats);
      if (lastEl && last && last.last) {
        const it = last.last;
        lastEl.innerHTML = `${it.ok ? '✅' : '⚠️'} Lần gửi gần nhất (${esc(it.at || '')} · <b>${esc(it.kind || '')}</b>): ${esc(it.message || '')}`;
      }
    }

    function renderZaloCronDebug(dbg, cfg) {
      const el = $('admZaloCronInfo');
      if (!el) return;
      const warnOff = cfg && !cfg.enabled
        ? '<div style="color:#b91c1c; font-weight:800; background:#fef2f2; border:1px solid #fca5a5; border-radius:6px; padding:4px 7px; margin-bottom:4px;">🚫 Công tắc tổng "Bật tự động gửi tin nhắn" ở trên ĐANG TẮT → Các lịch hẹn giờ sẽ KHÔNG tự chạy cho đến khi bạn tích bật và bấm "💾 Lưu cài đặt Zalo Bot"!</div>'
        : '';
      if (!dbg || !dbg.at) {
        el.innerHTML = warnOff + '<span style="color:#b45309; font-weight:700;">⚠️ Chưa ghi nhận lượt Cloudflare Cron nào chạy sau lần triển khai này.</span> Hãy đợi tối đa 5 phút rồi tải lại, hoặc bấm <b>⚡ Chạy kiểm tra lịch Cron ngay</b> (và kiểm tra Cloudflare Dashboard → Worker <code>chamcong</code> → Settings → Triggers → Cron Triggers đã có <code>*/5 * * * *</code>).';
        return;
      }
      const icon = dbg.skipped ? '🟡' : (dbg.ok === false || (dbg.failed || 0) > 0 ? '⚠️' : '🟢');
      const itemsHtml = Array.isArray(dbg.items) && dbg.items.length
        ? '<div style="margin-top:3px; padding-left:6px; border-left:2px solid #bae6fd;">' + dbg.items.map((x) => {
            const ic = x.status === 'sent' ? '✅' : (x.status === 'error' ? '❌' : 'ℹ️');
            return `<div>${ic} <b>${esc(x.title || '')}</b>${x.time ? ` (${esc(x.time)})` : ''}: ${esc(x.note || x.status || '')}</div>`;
          }).join('') + '</div>'
        : '';
      el.innerHTML = warnOff
        + `<div>${icon} Lần Cron chạy gần nhất: <b>${esc(dbg.at)}</b> (<code>${esc(dbg.cron || '')}</code>) · Lịch hẹn giờ đang bật: <b>${Number(dbg.activeTimed || 0)}</b> · Đã gửi: <b>${Number(dbg.sent || 0)}</b>${dbg.failed ? ` · <b style="color:#dc2626;">Lỗi: ${dbg.failed}</b>` : ''}${dbg.reason ? ` · <span style="color:#b45309;">${esc(dbg.reason)}</span>` : ''}${dbg.error ? ` · <span style="color:#dc2626;">${esc(dbg.error)}</span>` : ''}</div>`
        + itemsHtml;
    }

    async function loadZaloAdminCfg() {
      const adm = typeof isAdminActive === 'function' && isAdminActive();
      box.style.display = adm ? 'block' : 'none';
      if (!adm) return;
      try {
        const r = await apiFetch('POST', 'zalo_cfg_get', { user: loggedUser || '', token: loggedToken || '' });
        if (r && r.success && r.cfg) {
          lastKnownChatsCache = Array.isArray(r.knownChats) ? r.knownChats : [];
          renderZaloCfg(r.cfg, r.last, r.knownChats);
          renderZaloCronDebug(r.cronDebug, r.cfg);
          if (whInfoEl && r.whDebug && r.whDebug.at) {
            const dbg = r.whDebug;
            whInfoEl.innerHTML += `<br><span style="font-size:0.67rem; color:${dbg.ok ? '#0369a1' : '#dc2626'};">📡 Webhook nhận gần nhất (${esc(dbg.at)}): ${dbg.ok ? `✅ ${esc(dbg.title || dbg.chatId || 'OK')} (${esc(dbg.text || '')})` : esc(dbg.note || 'Lỗi')}</span>`;
          }
        }
      } catch (e) {}
      loadAdminCustomSchedules();
    }
    window.loadZaloAdminCfg = loadZaloAdminCfg;

    async function saveZaloCfg(opts) {
      if (!isAdminActive()) return;
      const o = opts || {};
      const btn = $('btnAdmZaloSave');
      const oldTxt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Đang lưu...'; }
      sayZ('');
      try {
        const payload = {
          enabled: !!$('admZaloEnabled')?.checked,
          botToken: o.clearToken ? '' : ($('admZaloToken')?.value || '').trim(),
          clearToken: !!o.clearToken,
          groupChatId: ($('admZaloGroupId')?.value || '').trim(),
          adminChatId: ($('admZaloAdminId')?.value || '').trim(),
          bsSchedChatId: ($('admZaloBsSchedId')?.value || '').trim(),
          ddSchedChatId: ($('admZaloDdSchedId')?.value || '').trim(),
          attCheckWatchNames: ($('admZaloAttWatch')?.value || '').trim(),
          webUrl: ($('admZaloWebUrl')?.value || '').trim(),
          evLeave: !!$('admZaloEvLeave')?.checked,
          evSwap: !!$('admZaloEvSwap')?.checked,
          evEquipBroken: !!$('admZaloEvEquip')?.checked,
          evBcb24h: !!$('admZaloEvBcb24h')?.checked,
          evTbTua18h: !!$('admZaloEvTbTua18h')?.checked,
          evTbWeekThu08h: !!$('admZaloEvTbWeekThu08h')?.checked,
        };
        const r = await apiFetch('POST', 'zalo_cfg_save', { user: loggedUser || '', token: loggedToken || '', cfg: JSON.stringify(payload) });
        if (r && r.success) {
          renderZaloCfg(r.cfg, null);
          sayZ('✅ ' + (r.message || 'Đã lưu cài đặt Zalo Bot.'));
          showToast('✅ Đã lưu cài đặt Zalo Bot!', 'ok', 2800);
        } else {
          sayZ('⚠️ ' + ((r && r.message) || 'Không lưu được cấu hình Zalo Bot.'), true);
        }
      } catch (e) {
        sayZ('❌ Lỗi lưu cấu hình: ' + e.message, true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = oldTxt; }
      }
    }

    $('btnAdmZaloSave')?.addEventListener('click', () => saveZaloCfg());
    $('btnAdmZaloRunCron')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      const oldTxt = this.textContent;
      this.disabled = true; this.textContent = '⏳ Đang kiểm tra…';
      sayZ('⏳ Đang chạy kiểm tra toàn bộ lịch Cron Zalo Bot…');
      try {
        const r = await apiFetch('POST', 'zalo_cron_run', { user: loggedUser || '', token: loggedToken || '' });
        if (r && r.success) {
          if (r.cronDebug) renderZaloCronDebug(r.cronDebug, { enabled: !r.skipped });
          if (r.last && r.last.last && lastEl) {
            const it = r.last.last;
            lastEl.innerHTML = `${it.ok ? '✅' : '⚠️'} Lần gửi gần nhất (${esc(it.at || '')} · <b>${esc(it.kind || '')}</b>): ${esc(it.message || '')}`;
          }
          sayZ(r.message || '✅ Đã kiểm tra xong.', !!(r.skipped || r.failed));
          loadAdminCustomSchedules();
        } else {
          sayZ('⚠️ ' + ((r && r.message) || 'Không chạy được kiểm tra Cron.'), true);
        }
      } catch (e) {
        sayZ('❌ Lỗi kiểm tra Cron: ' + e.message, true);
      } finally {
        this.disabled = false; this.textContent = oldTxt;
      }
    });
    $('btnAdmZaloClearToken')?.addEventListener('click', () => {
      if (!confirm('Xóa Bot Token Zalo đang lưu trên máy chủ?')) return;
      saveZaloCfg({ clearToken: true });
    });

    $('btnAdmZaloGetMe')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      this.disabled = true; sayZ('⏳ Đang kiểm tra kết nối Zalo Bot…');
      try {
        const r = await apiFetch('POST', 'zalo_get_me', {
          user: loggedUser || '', token: loggedToken || '',
          botToken: ($('admZaloToken')?.value || '').trim(),
        });
        sayZ((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Không kết nối được.'), !(r && r.success));
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    $('btnAdmZaloSetWh')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      this.disabled = true; sayZ('⏳ Đang đăng ký Webhook (/api/zalo-webhook) với Zalo Bot…');
      try {
        const r = await apiFetch('POST', 'zalo_set_webhook', {
          user: loggedUser || '', token: loggedToken || '',
          botToken: ($('admZaloToken')?.value || '').trim(),
        });
        sayZ((r && r.success ? '' : '⚠️ ') + ((r && r.message) || 'Không bật được Webhook.'), !(r && r.success));
        if (r && r.success) {
          if (r.cfg) renderZaloCfg(r.cfg, null);
          showToast('✅ Đã bật Webhook Zalo Bot tự động!', 'ok', 3200);
        }
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    $('btnAdmZaloDelWh')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      this.disabled = true; sayZ('⏳ Đang tắt Webhook…');
      try {
        const r = await apiFetch('POST', 'zalo_delete_webhook', {
          user: loggedUser || '', token: loggedToken || '',
          botToken: ($('admZaloToken')?.value || '').trim(),
        });
        sayZ((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Không thực hiện được.'), !(r && r.success));
        if (r && r.success && r.cfg) renderZaloCfg(r.cfg, null);
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    $('btnAdmZaloLoadKnown')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      this.disabled = true; sayZ('⏳ Đang tải danh sách Chat ID đã nhắn cho Bot…');
      try {
        const r = await apiFetch('POST', 'zalo_known_chats', { user: loggedUser || '', token: loggedToken || '' });
        if (!r || !r.success) {
          sayZ('⚠️ ' + ((r && r.message) || 'Không tải được danh sách.'), true);
          return;
        }
        renderKnownChatsList(r.chats || []);
        sayZ(((r.chats && r.chats.length) ? '✅ ' : 'ℹ️ ') + (r.message || ''));
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    $('btnAdmZaloGetChats')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      this.disabled = true; sayZ('⏳ Đang quét tin nhắn gần nhất từ Zalo Bot (getUpdates)…');
      try {
        const r = await apiFetch('POST', 'zalo_get_updates', {
          user: loggedUser || '', token: loggedToken || '',
          botToken: ($('admZaloToken')?.value || '').trim(),
        });
        if (!r || !r.success) {
          sayZ('⚠️ ' + ((r && r.message) || 'Không lấy được Chat ID.'), true);
          return;
        }
        const chats = r.chats || [];
        sayZ((chats.length ? '✅ ' : 'ℹ️ ') + (r.message || ''));
        renderKnownChatsList(chats);
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    chatsBox?.addEventListener('click', async (e) => {
      if (e.target.closest('button[data-zclear-chats]')) {
        if (!confirm('Xóa toàn bộ danh sách Chat ID gợi ý đã ghi nhận (không ảnh hưởng các Chat ID bạn đã lưu)?')) return;
        const r = await apiFetch('POST', 'zalo_known_chats', { user: loggedUser || '', token: loggedToken || '', clear: '1' }).catch(() => null);
        if (r && r.success) {
          renderKnownChatsList([]);
          sayZ('✅ ' + r.message);
        }
        return;
      }
      const btn = e.target.closest('button[data-zpick][data-zid]');
      if (!btn) return;
      const cid = btn.dataset.zid || '';
      const pk = btn.dataset.zpick || 'group';
      const dstMap = {
        group: { el: $('admZaloGroupId'), lbl: 'DS nhận chung khoa' },
        admin: { el: $('admZaloAdminId'), lbl: 'Lãnh đạo / ĐDHC' },
        sched_bs: { el: $('admZaloBsSchedId'), lbl: 'Người sắp lịch Bác sĩ' },
        sched_dd: { el: $('admZaloDdSchedId'), lbl: 'Người sắp lịch ĐD & HL' },
      };
      const pickInfo = dstMap[pk] || dstMap.group;
      if (pickInfo && pickInfo.el) {
        const res = appendChatIdUnique(pickInfo.el, cid);
        showToast(
          res.added
            ? `✅ Đã thêm Chat ID vào ${pickInfo.lbl} (hiện có ${res.total} đích). Nhớ bấm Lưu!`
            : `ℹ️ Chat ID này đã có sẵn trong ${pickInfo.lbl}.`,
          res.added ? 'ok' : 'info',
          2800
        );
      }
    });

    $('admZaloTestTpl')?.addEventListener('change', function () {
      const tgtEl = $('admZaloTestTarget');
      if (!tgtEl) return;
      if (this.value === 'fri_lock_bs') tgtEl.value = 'sched_bs';
      else if (this.value === 'fri_lock_dd') tgtEl.value = 'sched_dd';
    });

    $('btnAdmZaloTestSend')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      const target = $('admZaloTestTarget')?.value || 'admin';
      const tpl = $('admZaloTestTpl')?.value || 'test';
      const cid = target === 'group'
        ? ($('admZaloGroupId')?.value || '').trim()
        : (target === 'sched_bs'
            ? ($('admZaloBsSchedId')?.value || '').trim()
            : (target === 'sched_dd'
                ? ($('admZaloDdSchedId')?.value || '').trim()
                : ($('admZaloAdminId')?.value || '').trim()));
      this.disabled = true; sayZ('⏳ Đang tổng hợp dữ liệu & gửi thử qua Zalo Bot…');
      try {
        const r = await apiFetch('POST', 'zalo_test_send', {
          user: loggedUser || '', token: loggedToken || '',
          botToken: ($('admZaloToken')?.value || '').trim(),
          target, chatId: cid, template: tpl,
          ngay: (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : '',
        });
        sayZ((r && r.success ? '' : '⚠️ ') + ((r && r.message) || 'Không gửi được tin thử.'), !(r && r.success));
        if (r && r.success) {
          showToast(r.message, 'ok', 3400);
          loadZaloAdminCfg();
        }
      } catch (e) { sayZ('❌ Lỗi gửi thử: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    // ---- Quản lý lịch gửi tùy chỉnh & lịch cá nhân (dùng chung cho Admin & Tab Zalo cá nhân) ----
    const ZSC_TPL_LABELS = {
      custom: '✍️ Nội dung tự soạn',
      morning: '🌅 Tua trực & Phân giường hôm nay',
      giaoban: '📊 Tóm tắt Giao ban & Công suất giường',
      remind: '⏰ Nhắc thiếu báo công / giao ban (theo ĐDHC · nghỉ T7/CN/Lễ/Tết & khi ĐDHC nghỉ)',
      equip: '🩺 Cảnh báo Máy móc & Vệ sinh / TT 54',
      fri_lock_bs: '👨‍⚕️ Nhắc chốt lịch trực Bác sĩ (tuần sau)',
      fri_lock_dd: '👩‍⚕️ Nhắc chốt lịch trực Điều dưỡng & Hộ lý (tuần sau)',
      fri_lock: '⏳ Nhắc chốt lịch trực (Cả BS & ĐD/HL)',
      sun_week: '🖼️ Ảnh Lịch trực cả tuần (0 byte D1)',
      my_duty_today: '👤 Nhắc ca trực hôm nay (cá nhân)',
      my_duty_tomorrow: '🔔 Nhắc trước ca trực ngày mai (cá nhân)',
      my_duty_week: '📆 Lịch trực cá nhân trong tuần',
      my_duty_week_next: '📆 Lịch trực cá nhân tuần sau (tiếp theo)',
      event_auto: '⚡ Tự động gửi ngay khi có sự kiện',
      img_lich_truc: '🖼️ Ảnh Lịch trực tuần hiện tại (tự tạo · 0 byte D1)',
      img_lich_truc_next: '🖼️ Ảnh Lịch trực tuần sau / tiếp theo (tự tạo · 0 byte D1)',
      img_phan_giuong: '🛏️ Ảnh Phân giường ngày (tự tạo · 0 byte D1)',
      img_giao_ban: '📊 Ảnh Tóm tắt Giao ban (tự tạo · 0 byte D1)',
      img_custom_card: '📢 Ảnh Thẻ thông báo tự soạn (tự tạo · 0 byte D1)',
      img_url: '🌐 Ảnh từ đường dẫn URL bất kỳ (0 byte D1)',
    };
    const ZSC_EVENT_LABELS = {
      ev_bc_sot: '🚨 Báo công sót / chưa chấm đủ (theo ĐDHC · không báo T7/CN/Lễ/Tết & khi ĐDHC nghỉ)',
      ev_gb_err: '⚠️ Báo cáo Giao ban sai lệch / thiếu / quá tải',
      ev_doi_truc: '🔄 Báo công phát hiện Đổi trực ngoài lịch',
      ev_bc_any: '📋 Ngay sau khi gửi Báo công (mọi lần)',
      ev_qr_bc: '✍️ Khi có nhân viên tự gửi Báo công cá nhân / QR',
      ev_gb_any: '📊 Ngay sau khi gửi Báo cáo Giao ban',
      ev_pg_saved: '🛏️ Ngay sau khi lưu Phân giường ngày',
      ev_xl_saved: '📅 Ngay sau khi lưu Xếp lịch trực',
      ev_chot_bs: '👨‍⚕️ Khi Admin cài / đổi mốc chốt lịch Bác sĩ',
      ev_chot_dd: '👩‍⚕️ Khi Admin cài / đổi mốc chốt lịch ĐD & HL',
      ev_swap_new: '🔁 Ngay khi có Đề xuất / Đổi lịch trực',
      ev_leave_new: '🏖️ Ngay khi có Đơn xin nghỉ phép mới',
      ev_equip_broken: '🛠️ Ngay khi có Báo hỏng thiết bị mới',
    ev_equip_low: '⚠️ Khi nhóm thiết bị xuống dưới cơ số',
    ev_equip_pk: '🧩 Khi check-in phát hiện thiếu phụ kiện',
      ev_tutruc_alert: '💊 Khi bàn giao Tủ trực / Xe tiêm phát hiện thuốc/VTYT hết hạn hoặc thiếu cơ số',
      ev_swap_my: '👤 Khi lịch trực của tôi vừa đổi / được duyệt',
    };
    const ZSC_DOW_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    function fmtRepeatSummary(sc) {
      const r = sc.repeat || 'once';
      if (r === 'event') {
        const evs = (sc.eventTriggers || []).map((k) => ZSC_EVENT_LABELS[k] || k);
        return `⚡ Gửi ngay lập tức khi: ${evs.length ? evs.join(' · ') : '—'}`;
      }
      const fmtD = (iso) => (iso && iso.length === 10 ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : iso);
      let rule = '';
      if (r === 'once') {
        const ds = (sc.dates || []).map(fmtD);
        rule = `Ngày: ${ds.length ? ds.slice(0, 4).join(', ') + (ds.length > 4 ? ` (+${ds.length - 4})` : '') : '—'}`;
      } else if (r === 'daily') {
        rule = 'Lặp hằng ngày';
      } else if (r === 'weekly') {
        const dws = (sc.daysOfWeek || []).map((n) => ZSC_DOW_NAMES[n] || n);
        rule = `Hằng tuần (${dws.join(', ') || '—'})`;
      } else if (r === 'monthly') {
        const dms = (sc.daysOfMonth || []).map((v) => v === 'last' ? 'Cuối tháng' : ('Ngày ' + v));
        rule = `Hằng tháng (${dms.join(', ') || '—'})`;
      } else if (r === 'interval') {
        rule = `Mỗi ${sc.intervalDays || 1} ngày (từ ${fmtD(sc.startDate || '')})`;
      }
      if (r !== 'once' && (sc.startDate || sc.endDate)) {
        const rangeParts = [];
        if (sc.startDate && r !== 'interval') rangeParts.push('từ ' + fmtD(sc.startDate));
        if (sc.endDate) rangeParts.push('đến ' + fmtD(sc.endDate));
        if (rangeParts.length) rule += ` · ${rangeParts.join(' ')}`;
      }
      const ts = (sc.times || []).join(', ');
      return `${rule} · ⏰ ${ts || '—'}`;
    }

    function fmtTargetSummary(sc) {
      if (sc.scope === 'personal' || sc.targetType === 'self') {
        return `👤 Cá nhân (${sc.ownerName || sc.ownerUser || 'tôi'})`;
      }
      if (sc.targetType === 'admin') return '👔 Lãnh đạo / ĐDHC';
      if (sc.targetType === 'sched_bs') return '👨‍⚕️ Người sắp lịch Bác sĩ';
      if (sc.targetType === 'sched_dd') return '👩‍⚕️ Người sắp lịch ĐD & HL';
      if (sc.targetType === 'custom_ids') {
        const n = String(sc.targetChatIds || '').split(',').map((s) => s.trim()).filter(Boolean).length;
        return `🎯 Cá nhân/ID riêng (${n} đích${sc.targetStaffName ? ' · ' + sc.targetStaffName : ''})`;
      }
      return '👥 Nhóm / DS chung khoa';
    }

    function renderScheduleListInto(containerEl, list, isPersonalOnly) {
      if (!containerEl) return;
      if (!list || !list.length) {
        containerEl.innerHTML = `<div style="font-size:0.72rem; color:#64748b; padding:8px; text-align:center; border:1px dashed #cbd5e1; border-radius:6px;">Chưa có lịch gửi tùy chỉnh nào. Bấm <b>➕ ${isPersonalOnly ? 'Thêm lịch cá nhân' : 'Thêm lịch mới'}</b> để tạo lịch chọn ngày, nhiều giờ và lặp lại.</div>`;
        return;
      }
      containerEl.innerHTML = list.map((sc) => `
        <div class="zsc-card" data-zsc-id="${escAttr(sc.id)}" style="display:flex; align-items:flex-start; justify-content:space-between; gap:7px; flex-wrap:wrap; padding:6px 8px; border:1px solid ${sc.enabled ? '#7dd3fc' : '#cbd5e1'}; border-radius:7px; background:${sc.enabled ? '#f8fafc' : '#f1f5f9'}; opacity:${sc.enabled ? '1' : '.72'};">
          <label style="display:flex; align-items:flex-start; gap:7px; flex:1 1 240px; min-width:0; cursor:pointer;">
            <input type="checkbox" class="zsc-chk" data-zsc-toggle="${escAttr(sc.id)}" ${sc.enabled ? 'checked' : ''} style="margin-top:3px; cursor:pointer;">
            <span style="min-width:0; line-height:1.4;">
              <b style="color:#0f172a; font-size:0.77rem;">${esc(sc.title || sc.template)}</b>
              <span style="font-size:0.68rem; color:#0369a1; margin-left:4px;">[${esc(ZSC_TPL_LABELS[sc.template] || sc.template)}]</span>
              <div style="font-size:0.7rem; color:#334155;">${esc(fmtRepeatSummary(sc))}</div>
              <div style="font-size:0.68rem; color:#0f766e;">${esc(fmtTargetSummary(sc))}${sc.lastSentAt ? ` · <span style="color:#64748b;">Gửi gần nhất: ${esc(sc.lastSentAt)}</span>` : ''}</div>
              ${sc.template === 'custom' && sc.customText ? `<div style="font-size:0.69rem; color:#475569; margin-top:2px; white-space:pre-line;">"${esc(sc.customText.slice(0, 120))}${sc.customText.length > 120 ? '…' : ''}"</div>` : ''}
            </span>
          </label>
          <span style="display:inline-flex; gap:4px; flex-shrink:0; align-items:center;">
            <button type="button" data-zsc-act="test" data-id="${escAttr(sc.id)}" style="border:1px solid #0284c7; background:#e0f2fe; color:#0369a1; border-radius:5px; padding:3px 7px; font-size:0.69rem; font-weight:800; cursor:pointer;" title="Gửi thử lịch này ngay">📨 Thử</button>
            <button type="button" data-zsc-act="edit" data-id="${escAttr(sc.id)}" style="border:1px solid #94a3b8; background:#fff; color:#334155; border-radius:5px; padding:3px 7px; font-size:0.69rem; font-weight:800; cursor:pointer;" title="Chỉnh sửa lịch">✏️</button>
            <button type="button" data-zsc-act="del" data-id="${escAttr(sc.id)}" style="border:1px solid #fca5a5; background:#fef2f2; color:#b91c1c; border-radius:5px; padding:3px 7px; font-size:0.69rem; font-weight:800; cursor:pointer;" title="Xóa lịch">🗑️</button>
          </span>
        </div>`).join('');
    }

    function openScheduleEditor(wrapEl, mode, initItem, onSaved) {
      if (!wrapEl) return;
      const isPersonal = mode === 'personal';
      const it = initItem || {
        id: '', enabled: true, scope: isPersonal ? 'personal' : 'dept',
        title: '', template: isPersonal ? 'my_duty_tomorrow' : 'custom',
        customText: '', targetType: isPersonal ? 'self' : 'group',
        targetChatIds: '', targetStaffName: '',
        repeat: 'daily', dates: [todayStr()], daysOfWeek: [1, 2, 3, 4, 5],
        daysOfMonth: [1], intervalDays: 2, startDate: '', endDate: '',
        times: ['07:00'],
      };
      const st = {
        times: Array.isArray(it.times) && it.times.length ? it.times.slice() : ['07:00'],
        dates: Array.isArray(it.dates) && it.dates.length ? it.dates.slice() : [todayStr()],
        doms: Array.isArray(it.daysOfMonth) && it.daysOfMonth.length ? it.daysOfMonth.slice() : [1],
      };

      const tplKeys = isPersonal
        ? ['my_duty_today', 'my_duty_tomorrow', 'my_duty_week', 'my_duty_week_next', 'fri_lock_bs', 'fri_lock_dd', 'img_lich_truc', 'img_lich_truc_next', 'img_custom_card', 'img_url', 'custom', 'morning', 'sun_week']
        : ['img_lich_truc', 'img_lich_truc_next', 'img_phan_giuong', 'img_giao_ban', 'img_custom_card', 'img_url', 'custom', 'morning', 'giaoban', 'remind', 'equip', 'fri_lock_bs', 'fri_lock_dd', 'fri_lock', 'sun_week', 'my_duty_today', 'my_duty_tomorrow', 'my_duty_week', 'my_duty_week_next'];
      const evKeys = isPersonal
        ? ['ev_swap_my', 'ev_xl_saved']
        : ['ev_bc_sot', 'ev_qr_bc', 'ev_gb_err', 'ev_doi_truc', 'ev_chot_bs', 'ev_chot_dd', 'ev_bc_any', 'ev_gb_any', 'ev_pg_saved', 'ev_xl_saved', 'ev_swap_new', 'ev_leave_new', 'ev_equip_broken', 'ev_equip_low', 'ev_equip_pk', 'ev_tutruc_alert'];
      const isEvInit = it.repeat === 'event';
      const evChecked = Array.isArray(it.eventTriggers) ? it.eventTriggers : [];

      wrapEl.style.display = 'block';
      wrapEl.innerHTML = `
        <div class="zsc-form" style="padding:8px 9px; border:1.5px solid #0284c7; border-radius:8px; background:#f8fafc; display:flex; flex-direction:column; gap:6px; font-size:0.73rem;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <b style="color:#0369a1;">${it.id ? '✏️ Sửa lịch gửi' : (isPersonal ? '➕ Thêm lịch nhắc cá nhân' : '➕ Thêm lịch gửi tùy chỉnh')}</b>
            <label style="display:inline-flex; align-items:center; gap:4px; font-weight:800; cursor:pointer;"><input type="checkbox" class="zsc-f-en" ${it.enabled !== false ? 'checked' : ''}> Bật lịch này</label>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:6px;">
            <label style="display:flex; flex-direction:column; gap:2px; font-weight:700;">Tên lịch nhắc
              <input type="text" class="zsc-f-title" value="${escAttr(it.title || '')}" placeholder="VD: Cảnh báo báo công sót / Nhắc giao ban" style="border:1px solid #93c5fd; border-radius:6px; padding:4px 7px; font-size:13px !important; background:#fff;">
            </label>
            <label class="zsc-f-tpl-wrap" style="display:${isEvInit ? 'none' : 'flex'}; flex-direction:column; gap:2px; font-weight:700;">Loại nội dung gửi
              <select class="zsc-f-tpl" style="border:1px solid #93c5fd; border-radius:6px; padding:4px 6px; font-size:12.5px !important; font-weight:700; background:#fff;">
                ${tplKeys.map((k) => `<option value="${k}" ${it.template === k ? 'selected' : ''}>${esc(ZSC_TPL_LABELS[k] || k)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="zsc-f-url-wrap" style="display:${it.template === 'img_url' ? 'flex' : 'none'}; flex-direction:column; gap:2px;">
            <label style="font-weight:700;">Đường dẫn ảnh HTTPS (hoặc link chia sẻ Google Drive · không lưu trên D1):</label>
            <input type="url" class="zsc-f-photourl" value="${escAttr(it.photoUrl || '')}" placeholder="VD: https://drive.google.com/file/d/.../view hoặc https://.../anh.jpg" style="border:1px solid #5eead4; border-radius:6px; padding:4px 7px; font-size:12.5px !important; background:#fff;">
          </div>
          <div class="zsc-f-custom-wrap" style="display:${(it.template === 'custom' || String(it.template || '').startsWith('img_') || isEvInit) ? 'flex' : 'none'}; flex-direction:column; gap:2px;">
            <label class="zsc-f-text-lbl" style="font-weight:700;">${isEvInit ? 'Ghi chú kèm thêm (tùy chọn)' : (String(it.template || '').startsWith('img_') ? (it.template === 'img_custom_card' ? 'Nội dung in lên thẻ ảnh (bắt buộc)' : 'Chú thích kèm theo ảnh (tùy chọn)') : 'Nội dung tin nhắn tự soạn')} <span style="font-weight:400; color:#64748b;">(biến: <code>{ngay}</code>, <code>{thu}</code>, <code>{khoa}</code>, <code>{nguoi_gui}</code>, <code>{chitiet}</code>)</span></label>
            <textarea class="zsc-f-text" rows="2" placeholder="${isEvInit ? 'Để trống = tự gửi đầy đủ chi tiết lỗi/sót. Có thể ghi thêm lời nhắc ngắn…' : (String(it.template || '').startsWith('img_') ? 'Nhập nội dung in trên ảnh hoặc chú thích ngắn dưới ảnh…' : 'VD: Nhắc anh/chị hoàn thành báo cáo trước 16h ngày {ngay}!')}" style="border:1px solid #93c5fd; border-radius:6px; padding:5px 7px; font-size:12.5px !important; background:#fff; resize:vertical;">${esc(it.customText || '')}</textarea>
          </div>
          ${!isPersonal ? `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:6px;">
            <label style="display:flex; flex-direction:column; gap:2px; font-weight:700;">Gửi tới ai?
              <select class="zsc-f-target" style="border:1px solid #93c5fd; border-radius:6px; padding:4px 6px; font-size:12.5px !important; font-weight:700; background:#fff;">
                <option value="group" ${it.targetType === 'group' ? 'selected' : ''}>👥 Nhóm / DS chung khoa</option>
                <option value="admin" ${it.targetType === 'admin' ? 'selected' : ''}>👔 Lãnh đạo / ĐDHC</option>
                <option value="sched_bs" ${it.targetType === 'sched_bs' ? 'selected' : ''}>👨‍⚕️ Người sắp lịch Bác sĩ</option>
                <option value="sched_dd" ${it.targetType === 'sched_dd' ? 'selected' : ''}>👩‍⚕️ Người sắp lịch ĐD &amp; HL</option>
                <option value="custom_ids" ${it.targetType === 'custom_ids' ? 'selected' : ''}>🎯 Cá nhân / Chat ID riêng…</option>
              </select>
            </label>
            <label class="zsc-f-staff-wrap" style="display:${String(it.template || '').startsWith('my_duty_') ? 'flex' : 'none'}; flex-direction:column; gap:2px; font-weight:700;">Tên nhân viên (để lọc ca trực cá nhân)
              <input type="text" class="zsc-f-staff" value="${escAttr(it.targetStaffName || '')}" placeholder="VD: Dương Đình Hiếu" style="border:1px solid #93c5fd; border-radius:6px; padding:4px 7px; font-size:12.5px !important; background:#fff;">
            </label>
          </div>
          <div class="zsc-f-cids-wrap" style="display:${it.targetType === 'custom_ids' ? 'flex' : 'none'}; flex-direction:column; gap:4px;">
            <label style="font-weight:700;">Chat ID cá nhân / nhóm đích (nhiều ID cách nhau dấu phẩy):</label>
            <input type="text" class="zsc-f-cids" value="${escAttr(it.targetChatIds || '')}" placeholder="Dán Chat ID hoặc bấm chọn nhanh bên dưới" style="border:1px solid #93c5fd; border-radius:6px; padding:4px 7px; font-size:12.5px !important; background:#fff;">
            ${lastKnownChatsCache.length ? `<div style="display:flex; flex-wrap:wrap; gap:4px;">${lastKnownChatsCache.slice(0, 12).map((ch) => `<button type="button" class="zsc-pick-cid" data-cid="${escAttr(ch.chatId)}" style="border:1px solid #38bdf8; background:#e0f2fe; color:#0369a1; border-radius:999px; padding:1px 7px; font-size:0.67rem; font-weight:800; cursor:pointer;">+ ${esc(ch.title)}</button>`).join('')}</div>` : ''}
          </div>` : ''}

          <div style="padding:6px 8px; border:1px dashed #93c5fd; border-radius:7px; background:rgba(255,255,255,.7); display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
              <b style="color:#0369a1;">🔁 Cách gửi / Lặp lại:</b>
              <select class="zsc-f-rep" style="border:1px solid #93c5fd; border-radius:6px; padding:3px 6px; font-size:12.5px !important; font-weight:700; background:#fff;">
                <option value="event" ${it.repeat === 'event' ? 'selected' : ''}>⚡ Tự động gửi NGAY LẬP TỨC sau khi gửi (Báo công sót, Giao ban sai/thiếu…)</option>
                <option value="once" ${it.repeat === 'once' ? 'selected' : ''}>📌 Chọn ngày cụ thể (1 hoặc nhiều ngày)</option>
                <option value="daily" ${it.repeat === 'daily' ? 'selected' : ''}>📆 Hằng ngày</option>
                <option value="weekly" ${it.repeat === 'weekly' ? 'selected' : ''}>🗓️ Hằng tuần (chọn thứ T2–CN)</option>
                <option value="monthly" ${it.repeat === 'monthly' ? 'selected' : ''}>📅 Hằng tháng (chọn ngày 1–31 / Cuối tháng)</option>
                <option value="interval" ${it.repeat === 'interval' ? 'selected' : ''}>🔄 Theo chu kỳ mỗi N ngày</option>
              </select>
            </div>

            <div class="zsc-rep-event" style="display:${isEvInit ? 'flex' : 'none'}; flex-direction:column; gap:5px; padding:6px 8px; border:1px solid #fed7aa; border-radius:7px; background:#fffbeb;">
              <div style="font-weight:800; color:#9a3412; font-size:0.71rem;">⚡ Tích chọn các phần sẽ tự động gửi tin nhắn ngay lập tức khi phát sinh:</div>
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:4px 8px;">
                ${evKeys.map((k) => `<label style="display:inline-flex; align-items:center; gap:5px; font-weight:700; cursor:pointer; color:#1e293b;"><input type="checkbox" class="zsc-f-ev" value="${k}" ${evChecked.includes(k) ? 'checked' : ''}> ${esc(ZSC_EVENT_LABELS[k] || k)}</label>`).join('')}
              </div>
            </div>

            <div class="zsc-rep-once" style="display:${it.repeat === 'once' ? 'flex' : 'none'}; flex-direction:column; gap:4px;">
              <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                <input type="date" class="zsc-f-date-in" value="${todayStr()}" style="border:1px solid #93c5fd; border-radius:5px; padding:3px 6px; font-size:12.5px !important;">
                <button type="button" class="zsc-add-date btn-ghost-light" style="border:1px solid #0284c7; color:#0369a1; background:#fff; padding:3px 8px; font-size:0.71rem; font-weight:800;">+ Thêm ngày</button>
              </div>
              <div class="zsc-dates-chips" style="display:flex; flex-wrap:wrap; gap:4px;"></div>
            </div>

            <div class="zsc-rep-weekly" style="display:${it.repeat === 'weekly' ? 'flex' : 'none'}; flex-wrap:wrap; gap:6px; align-items:center;">
              ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label style="display:inline-flex; align-items:center; gap:3px; font-weight:700; cursor:pointer; padding:2px 6px; border:1px solid #cbd5e1; border-radius:5px; background:#fff;"><input type="checkbox" class="zsc-f-dow" value="${d}" ${(it.daysOfWeek || []).includes(d) ? 'checked' : ''}> ${ZSC_DOW_NAMES[d]}</label>`).join('')}
            </div>

            <div class="zsc-rep-monthly" style="display:${it.repeat === 'monthly' ? 'flex' : 'none'}; flex-direction:column; gap:4px;">
              <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                <input type="number" class="zsc-f-dom-in" min="1" max="31" value="1" style="width:62px; border:1px solid #93c5fd; border-radius:5px; padding:3px 6px; font-size:12.5px !important; text-align:center;">
                <button type="button" class="zsc-add-dom btn-ghost-light" style="border:1px solid #0284c7; color:#0369a1; background:#fff; padding:3px 8px; font-size:0.71rem; font-weight:800;">+ Thêm ngày trong tháng</button>
                <button type="button" class="zsc-add-dom-last btn-ghost-light" style="border:1px solid #0f766e; color:#0f766e; background:#f0fdfa; padding:3px 8px; font-size:0.71rem; font-weight:800;">+ Ngày cuối tháng</button>
              </div>
              <div class="zsc-dom-chips" style="display:flex; flex-wrap:wrap; gap:4px;"></div>
            </div>

            <div class="zsc-rep-interval" style="display:${it.repeat === 'interval' ? 'flex' : 'none'}; gap:6px; flex-wrap:wrap; align-items:center;">
              <span>Lặp mỗi</span>
              <input type="number" class="zsc-f-intv" min="1" max="365" value="${it.intervalDays || 2}" style="width:62px; border:1px solid #93c5fd; border-radius:5px; padding:3px 6px; font-size:12.5px !important; text-align:center;">
              <span>ngày</span>
            </div>

            <div class="zsc-rep-bounds" style="display:${(it.repeat !== 'once' && it.repeat !== 'event') ? 'flex' : 'none'}; gap:8px; flex-wrap:wrap; align-items:center;">
              <label style="display:inline-flex; align-items:center; gap:4px; font-weight:700;">Từ ngày (tùy chọn): <input type="date" class="zsc-f-start" value="${escAttr(it.startDate || '')}" style="border:1px solid #cbd5e1; border-radius:5px; padding:2px 5px; font-size:12px !important;"></label>
              <label style="display:inline-flex; align-items:center; gap:4px; font-weight:700;">Đến ngày (tùy chọn): <input type="date" class="zsc-f-end" value="${escAttr(it.endDate || '')}" style="border:1px solid #cbd5e1; border-radius:5px; padding:2px 5px; font-size:12px !important;"></label>
            </div>

            <div class="zsc-times-section" style="border-top:1px dashed #cbd5e1; padding-top:5px; display:${isEvInit ? 'none' : 'flex'}; flex-direction:column; gap:4px;">
              <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                <b style="color:#0369a1;">⏰ Giờ gửi (có thể thêm nhiều giờ):</b>
                <input type="time" class="zsc-f-time-in" value="07:00" style="border:1px solid #93c5fd; border-radius:5px; padding:2px 5px; font-size:12.5px !important;">
                <button type="button" class="zsc-add-time btn-ghost-light" style="border:1px solid #0284c7; color:#0369a1; background:#fff; padding:3px 8px; font-size:0.71rem; font-weight:800;">+ Thêm giờ</button>
              </div>
              <div class="zsc-times-chips" style="display:flex; flex-wrap:wrap; gap:4px;"></div>
            </div>
          </div>

          <div style="display:flex; gap:6px; justify-content:flex-end;">
            <button type="button" class="zsc-f-cancel btn-ghost-light" style="padding:5px 10px; font-size:0.73rem;">Hủy</button>
            <button type="button" class="zsc-f-save btn btn-green" style="background:#0369a1; padding:5px 14px; font-size:0.74rem;">💾 Lưu lịch gửi</button>
          </div>
        </div>`;

      const form = wrapEl.querySelector('.zsc-form');
      const drawChips = () => {
        const tBox = form.querySelector('.zsc-times-chips');
        if (tBox) {
          tBox.innerHTML = st.times.map((tm) => `<span class="zsc-chip" style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:999px; border:1px solid #7dd3fc; background:#e0f2fe; color:#0369a1; font-weight:800; font-size:0.71rem;">⏰ ${esc(tm)} <button type="button" data-rm-time="${escAttr(tm)}" style="border:none; background:none; color:#dc2626; font-weight:900; cursor:pointer; padding:0;">×</button></span>`).join('') || '<span style="color:#dc2626; font-size:0.69rem;">Chưa có giờ gửi</span>';
        }
        const dBox = form.querySelector('.zsc-dates-chips');
        if (dBox) {
          dBox.innerHTML = st.dates.map((dt) => `<span class="zsc-chip" style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:999px; border:1px solid #7dd3fc; background:#e0f2fe; color:#0369a1; font-weight:800; font-size:0.71rem;">📅 ${esc(dt.split('-').reverse().join('/'))} <button type="button" data-rm-date="${escAttr(dt)}" style="border:none; background:none; color:#dc2626; font-weight:900; cursor:pointer; padding:0;">×</button></span>`).join('') || '<span style="color:#dc2626; font-size:0.69rem;">Chưa chọn ngày</span>';
        }
        const mBox = form.querySelector('.zsc-dom-chips');
        if (mBox) {
          mBox.innerHTML = st.doms.map((v) => `<span class="zsc-chip" style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:999px; border:1px solid #7dd3fc; background:#e0f2fe; color:#0369a1; font-weight:800; font-size:0.71rem;">${v === 'last' ? 'Ngày cuối tháng' : ('Ngày ' + v)} <button type="button" data-rm-dom="${escAttr(String(v))}" style="border:none; background:none; color:#dc2626; font-weight:900; cursor:pointer; padding:0;">×</button></span>`).join('') || '<span style="color:#dc2626; font-size:0.69rem;">Chưa chọn ngày trong tháng</span>';
        }
      };
      drawChips();

      form.querySelector('.zsc-f-tpl')?.addEventListener('change', function () {
        const v = this.value;
        const isImg = v.startsWith('img_');
        const uw = form.querySelector('.zsc-f-url-wrap');
        if (uw) uw.style.display = v === 'img_url' ? 'flex' : 'none';
        const cw = form.querySelector('.zsc-f-custom-wrap');
        if (cw) cw.style.display = (v === 'custom' || isImg) ? 'flex' : 'none';
        const lbl = form.querySelector('.zsc-f-text-lbl');
        if (lbl) lbl.innerHTML = (isImg ? (v === 'img_custom_card' ? 'Nội dung in lên thẻ ảnh (bắt buộc)' : 'Chú thích kèm theo ảnh (tùy chọn)') : 'Nội dung tin nhắn tự soạn') + ' <span style="font-weight:400; color:#64748b;">(biến: <code>{ngay}</code>, <code>{thu}</code>, <code>{khoa}</code>, <code>{nguoi_gui}</code>, <code>{chitiet}</code>)</span>';
        const sw = form.querySelector('.zsc-f-staff-wrap');
        if (sw) sw.style.display = v.startsWith('my_duty_') ? 'flex' : 'none';
        const tgtSel = form.querySelector('.zsc-f-target');
        if (tgtSel && (v === 'fri_lock_bs' || v === 'fri_lock_dd')) {
          tgtSel.value = v === 'fri_lock_bs' ? 'sched_bs' : 'sched_dd';
          const cw2 = form.querySelector('.zsc-f-cids-wrap');
          if (cw2) cw2.style.display = 'none';
        }
      });
      form.querySelector('.zsc-f-target')?.addEventListener('change', function () {
        const w = form.querySelector('.zsc-f-cids-wrap');
        if (w) w.style.display = this.value === 'custom_ids' ? 'flex' : 'none';
      });
      form.querySelector('.zsc-f-rep')?.addEventListener('change', function () {
        const v = this.value;
        const isEv = v === 'event';
        ['event', 'once', 'weekly', 'monthly', 'interval'].forEach((k) => {
          const el = form.querySelector('.zsc-rep-' + k);
          if (el) el.style.display = v === k ? 'flex' : 'none';
        });
        const b = form.querySelector('.zsc-rep-bounds');
        if (b) b.style.display = (v !== 'once' && !isEv) ? 'flex' : 'none';
        const ts = form.querySelector('.zsc-times-section');
        if (ts) ts.style.display = isEv ? 'none' : 'flex';
        const tplWrap = form.querySelector('.zsc-f-tpl-wrap');
        if (tplWrap) tplWrap.style.display = isEv ? 'none' : 'flex';
        const cw = form.querySelector('.zsc-f-custom-wrap');
        if (cw) cw.style.display = (isEv || form.querySelector('.zsc-f-tpl')?.value === 'custom') ? 'flex' : 'none';
        const lbl = form.querySelector('.zsc-f-text-lbl');
        if (lbl) lbl.innerHTML = (isEv ? 'Ghi chú kèm thêm (tùy chọn)' : 'Nội dung tin nhắn tự soạn') + ' <span style="font-weight:400; color:#64748b;">(biến: <code>{ngay}</code>, <code>{thu}</code>, <code>{khoa}</code>, <code>{nguoi_gui}</code>, <code>{chitiet}</code>)</span>';
      });

      form.addEventListener('click', (e) => {
        const t = e.target;
        if (t.closest('.zsc-add-time')) {
          const v = (form.querySelector('.zsc-f-time-in')?.value || '').trim();
          if (v && !st.times.includes(v)) { st.times.push(v); st.times.sort(); drawChips(); }
          return;
        }
        if (t.closest('.zsc-add-date')) {
          const v = (form.querySelector('.zsc-f-date-in')?.value || '').trim();
          if (v && !st.dates.includes(v)) { st.dates.push(v); st.dates.sort(); drawChips(); }
          return;
        }
        if (t.closest('.zsc-add-dom')) {
          const n = parseInt(form.querySelector('.zsc-f-dom-in')?.value || '', 10);
          if (n >= 1 && n <= 31 && !st.doms.includes(n)) { st.doms.push(n); drawChips(); }
          return;
        }
        if (t.closest('.zsc-add-dom-last')) {
          if (!st.doms.includes('last')) { st.doms.push('last'); drawChips(); }
          return;
        }
        const rmT = t.closest('[data-rm-time]');
        if (rmT) { st.times = st.times.filter((x) => x !== rmT.dataset.rmTime); drawChips(); return; }
        const rmD = t.closest('[data-rm-date]');
        if (rmD) { st.dates = st.dates.filter((x) => x !== rmD.dataset.rmDate); drawChips(); return; }
        const rmM = t.closest('[data-rm-dom]');
        if (rmM) { st.doms = st.doms.filter((x) => String(x) !== rmM.dataset.rmDom); drawChips(); return; }
        const pickCid = t.closest('.zsc-pick-cid');
        if (pickCid) {
          appendChatIdUnique(form.querySelector('.zsc-f-cids'), pickCid.dataset.cid);
          return;
        }
        if (t.closest('.zsc-f-cancel')) {
          wrapEl.style.display = 'none';
          wrapEl.innerHTML = '';
          return;
        }
      });

      let timeInputDirty = false, dateInputDirty = false;
      form.querySelector('.zsc-f-time-in')?.addEventListener('change', () => { timeInputDirty = true; });
      form.querySelector('.zsc-f-date-in')?.addEventListener('change', () => { dateInputDirty = true; });
      form.querySelector('.zsc-f-save')?.addEventListener('click', async function () {
        const rep = form.querySelector('.zsc-f-rep')?.value || 'once';
        if (rep !== 'event' && timeInputDirty) {
          const tv = (form.querySelector('.zsc-f-time-in')?.value || '').trim();
          if (tv && !st.times.includes(tv)) {
            if (!it.id && st.times.length === 1 && st.times[0] === '07:00') st.times = [tv];
            else st.times.push(tv);
            st.times.sort();
          }
        }
        if (rep === 'once' && dateInputDirty) {
          const dv = (form.querySelector('.zsc-f-date-in')?.value || '').trim();
          if (dv && !st.dates.includes(dv)) {
            if (!it.id && st.dates.length === 1 && st.dates[0] === todayStr()) st.dates = [dv];
            else st.dates.push(dv);
            st.dates.sort();
          }
        }
        const isEv = rep === 'event';
        const tpl = isEv ? 'event_auto' : (form.querySelector('.zsc-f-tpl')?.value || 'custom');
        const dows = [...form.querySelectorAll('.zsc-f-dow:checked')].map((x) => parseInt(x.value, 10));
        const evTrigs = [...form.querySelectorAll('.zsc-f-ev:checked')].map((x) => x.value);
        const defTitle = isEv ? (ZSC_EVENT_LABELS[evTrigs[0]] || 'Thông báo tức thì') : (ZSC_TPL_LABELS[tpl] || tpl);
        const payload = {
          id: it.id || '',
          enabled: !!form.querySelector('.zsc-f-en')?.checked,
          scope: isPersonal ? 'personal' : 'dept',
          title: (form.querySelector('.zsc-f-title')?.value || '').trim() || defTitle,
          template: tpl,
          customText: (form.querySelector('.zsc-f-text')?.value || '').trim(),
          photoUrl: (form.querySelector('.zsc-f-photourl')?.value || '').trim(),
          targetType: isPersonal ? 'self' : (form.querySelector('.zsc-f-target')?.value || 'group'),
          targetChatIds: isPersonal ? '' : (form.querySelector('.zsc-f-cids')?.value || '').trim(),
          targetStaffName: isPersonal ? '' : (form.querySelector('.zsc-f-staff')?.value || '').trim(),
          repeat: rep,
          eventTriggers: evTrigs,
          dates: st.dates,
          daysOfWeek: dows,
          daysOfMonth: st.doms,
          intervalDays: parseInt(form.querySelector('.zsc-f-intv')?.value || '2', 10) || 2,
          startDate: (form.querySelector('.zsc-f-start')?.value || '').trim(),
          endDate: (form.querySelector('.zsc-f-end')?.value || '').trim(),
          times: st.times,
        };
        this.disabled = true;
        try {
          const r = await apiFetch('POST', 'zalo_sched_save', { user: loggedUser || '', token: loggedToken || '', item: JSON.stringify(payload) });
          if (r && r.success) {
            showToast('✅ ' + (r.message || 'Đã lưu lịch gửi!'), 'ok', 2800);
            wrapEl.style.display = 'none';
            wrapEl.innerHTML = '';
            if (onSaved) onSaved();
          } else {
            showToast('⚠️ ' + ((r && r.message) || 'Không lưu được lịch.'), 'err', 3600);
          }
        } catch (err) {
          showToast('❌ Lỗi lưu lịch: ' + err.message, 'err', 3600);
        } finally {
          this.disabled = false;
        }
      });
    }

    async function loadAdminCustomSchedules() {
      if (!isAdminActive()) return;
      const filter = $('admZaloSchedFilter')?.value || 'all';
      try {
        const r = await apiFetch('POST', 'zalo_sched_list', { user: loggedUser || '', token: loggedToken || '', scope: filter });
        if (r && r.success) {
          adminSchedCache = r.schedules || [];
          renderScheduleListInto($('admZaloSchedList'), adminSchedCache, false);
        }
      } catch (e) {}
    }

    $('admZaloSchedFilter')?.addEventListener('change', loadAdminCustomSchedules);
    $('btnAdmZaloAddSched')?.addEventListener('click', () => {
      openScheduleEditor($('admZaloSchedFormWrap'), 'dept', null, loadAdminCustomSchedules);
    });
    const ZSC_QUICK_PRESETS = {
      morning: { title: 'Tua trực & Phân giường sáng', template: 'morning', targetType: 'group', repeat: 'daily', times: ['06:45'] },
      giaoban: { title: 'Tóm tắt Giao ban & Công suất giường', template: 'giaoban', targetType: 'group', repeat: 'daily', times: ['07:30'] },
      remind: { title: 'Nhắc thiếu báo công / giao ban', template: 'remind', targetType: 'admin', repeat: 'weekly', daysOfWeek: [1, 2, 3, 4, 5], times: ['08:30'] },
      equip: { title: 'Cảnh báo Máy móc & Vệ sinh', template: 'equip', targetType: 'admin', repeat: 'daily', times: ['16:00'] },
      fri_lock_bs: { title: 'Nhắc chốt lịch trực Bác sĩ tuần sau', template: 'fri_lock_bs', targetType: 'sched_bs', repeat: 'weekly', daysOfWeek: [5], times: ['10:00'] },
      fri_lock_dd: { title: 'Nhắc chốt lịch trực ĐD & HL tuần sau', template: 'fri_lock_dd', targetType: 'sched_dd', repeat: 'weekly', daysOfWeek: [5], times: ['10:00'] },
      img_lich_truc: { title: 'Gửi ảnh Lịch trực tuần (tự tạo)', template: 'img_lich_truc', targetType: 'group', repeat: 'weekly', daysOfWeek: [0], times: ['19:00'] },
      img_lich_truc_next: { title: 'Lịch trực tuần sau (tiếp theo)', template: 'img_lich_truc_next', targetType: 'group', repeat: 'weekly', daysOfWeek: [5], times: ['16:00'] },
      img_phan_giuong: { title: 'Gửi ảnh Phân giường ngày (tự tạo)', template: 'img_phan_giuong', targetType: 'group', repeat: 'daily', times: ['07:00'] },
      ev_bc_sot: { title: 'Cảnh báo Báo công sót / âm nghỉ bù (tức thì)', template: 'event_auto', targetType: 'admin', repeat: 'event', eventTriggers: ['ev_bc_sot'], times: [] },
      ev_gb_err: { title: 'Cảnh báo Giao ban sai / thiếu / quá tải (tức thì)', template: 'event_auto', targetType: 'admin', repeat: 'event', eventTriggers: ['ev_gb_err'], times: [] },
      ev_doi_truc: { title: 'Cảnh báo Đổi trực ngoài lịch (tức thì)', template: 'event_auto', targetType: 'admin', repeat: 'event', eventTriggers: ['ev_doi_truc'], times: [] },
      ev_tutruc_alert: { title: 'Cảnh báo Bàn giao Tủ trực / Xe tiêm (hết hạn / thiếu cơ số)', template: 'event_auto', targetType: 'admin', repeat: 'event', eventTriggers: ['ev_tutruc_alert'], times: [] },
    };
    $('admZaloQuickPresets')?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-zpreset]');
      if (!b) return;
      const pre = ZSC_QUICK_PRESETS[b.dataset.zpreset];
      if (!pre) return;
      openScheduleEditor($('admZaloSchedFormWrap'), 'dept', Object.assign({
        id: '', enabled: true, scope: 'dept', customText: '', targetChatIds: '', targetStaffName: '',
        dates: [todayStr()], daysOfWeek: [1, 2, 3, 4, 5], daysOfMonth: [1], intervalDays: 2, startDate: '', endDate: '',
      }, pre), loadAdminCustomSchedules);
    });

    function bindSchedListEvents(listEl, formWrapEl, mode, getCache, reloadFn, sayFn) {
      if (!listEl) return;
      listEl.addEventListener('change', async (e) => {
        const chk = e.target.closest('input[data-zsc-toggle]');
        if (!chk) return;
        const id = chk.dataset.zscToggle;
        chk.disabled = true;
        try {
          const r = await apiFetch('POST', 'zalo_sched_toggle', { user: loggedUser || '', token: loggedToken || '', id, enabled: chk.checked ? '1' : '0' });
          if (r && r.success) {
            showToast(r.message, 'ok', 2400);
            reloadFn();
          } else {
            chk.checked = !chk.checked;
            showToast('⚠️ ' + ((r && r.message) || 'Không đổi được trạng thái.'), 'err', 3200);
          }
        } finally { chk.disabled = false; }
      });
      listEl.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-zsc-act][data-id]');
        if (!btn) return;
        const act = btn.dataset.zscAct, id = btn.dataset.id;
        const item = (getCache() || []).find((x) => x.id === id);
        if (act === 'edit' && item) {
          openScheduleEditor(formWrapEl, item.scope === 'personal' ? 'personal' : mode, item, reloadFn);
          return;
        }
        if (act === 'del') {
          if (!confirm(`Xóa lịch gửi "${(item && item.title) || id}"?`)) return;
          btn.disabled = true;
          try {
            const r = await apiFetch('POST', 'zalo_sched_del', { user: loggedUser || '', token: loggedToken || '', id });
            if (r && r.success) { showToast('✅ ' + r.message, 'ok', 2600); reloadFn(); }
            else showToast('⚠️ ' + ((r && r.message) || 'Không xóa được.'), 'err', 3200);
          } finally { btn.disabled = false; }
          return;
        }
        if (act === 'test') {
          btn.disabled = true;
          if (sayFn) sayFn('⏳ Đang gửi thử lịch…');
          try {
            const r = await apiFetch('POST', 'zalo_sched_test', {
              user: loggedUser || '', token: loggedToken || '', id,
              ngay: (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : '',
            });
            if (sayFn) sayFn((r && r.success ? '' : '⚠️ ') + ((r && r.message) || ''), !(r && r.success));
            showToast((r && r.message) || 'Không gửi được.', (r && r.success) ? 'ok' : 'err', 3400);
          } finally { btn.disabled = false; }
        }
      });
    }

    bindSchedListEvents($('admZaloSchedList'), $('admZaloSchedFormWrap'), 'dept', () => adminSchedCache, loadAdminCustomSchedules, sayZ);

    // ---- Tab "📨 Zalo cá nhân" cho mọi tài khoản nhân viên ----
    const sayMyZ = (text, isErr) => {
      const el = $('myZaloMsg');
      if (!el) return;
      el.textContent = text || '';
      el.style.color = isErr ? '#dc2626' : '#0f766e';
    };

    async function loadMyZaloPanel() {
      if (!isLoggedIn()) return;
      try {
        const r = await apiFetch('POST', 'zalo_sched_list', { user: loggedUser || '', token: loggedToken || '', scope: 'personal' });
        if (!r || !r.success) {
          sayMyZ('⚠️ ' + ((r && r.message) || 'Không tải được lịch Zalo cá nhân.'), true);
          return;
        }
        mySchedCache = r.schedules || [];
        if ($('myZaloChatId')) $('myZaloChatId').value = r.myChatId || '';
        const pill = $('myZaloBotPill');
        if (pill) {
          pill.textContent = r.botReady ? '🟢 Zalo Bot sẵn sàng' : (r.hasBotToken ? '🟡 Bot đang tạm tắt' : '⚪ Admin chưa bật Bot');
          pill.style.background = r.botReady ? '#dcfce7' : (r.hasBotToken ? '#fef3c7' : '#e2e8f0');
          pill.style.color = r.botReady ? '#15803d' : (r.hasBotToken ? '#92400e' : '#475569');
        }
        const hint = $('myZaloLinkHint');
        if (hint) {
          hint.innerHTML = `🔒 Bấm <b>🔑 Lấy mã liên kết 1 lần</b> rồi nhắn <code>/link &lt;MÃ&gt;</code> cho Bot (hiệu lực 10 phút), hoặc nhắn <code>/id</code> rồi dán Chat ID vào ô trên.${r.myStaffName ? ` · Nhân viên lọc lịch trực: <b>${esc(r.myStaffName)}</b>.` : ' · ⚠️ Tài khoản chưa gán tên nhân viên (liên hệ Admin nếu muốn tra lịch cá nhân).'}<div style="margin-top:4px;color:#0369a1;">💬 <b>Menu phím số trên Zalo (không cần gõ chữ):</b> Nhắn bất kỳ hoặc <code>0</code> để mở Menu → <code>1</code> Hôm nay · <code>2</code> Ngày mai · <code>3</code> Lịch tuần này · <code>4</code> Tuần sau · <code>5</code> Lịch tôi (tuần) · <code>6</code> Lịch tôi (tháng) · <code>7</code> Công · <code>8</code> Nghỉ bù · <code>9</code> Phép năm</div>`;
        }
        renderScheduleListInto($('myZaloSchedList'), mySchedCache, true);
      } catch (e) {
        sayMyZ('❌ Lỗi tải dữ liệu: ' + e.message, true);
      }
    }
    window.loadMyZaloPanel = loadMyZaloPanel;

    $('btnMyZaloReload')?.addEventListener('click', loadMyZaloPanel);
    $('btnMyZaloAddSched')?.addEventListener('click', () => {
      openScheduleEditor($('myZaloSchedFormWrap'), 'personal', null, loadMyZaloPanel);
    });
        $('btnMyZaloGenCode')?.addEventListener('click', async function () {
      this.disabled = true; sayMyZ('⏳ Đang tạo mã liên kết Zalo 1 lần…');
      try {
        const r = await apiFetch('POST', 'zalo_link_code_gen', { user: loggedUser || '', token: loggedToken || '' });
        const box = $('myZaloOtpBox');
        if (r && r.success && r.command) {
          if (box) {
            box.style.display = 'block';
            box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">`
              + `<span>🔐 Nhắn cho Bot Zalo (hiệu lực <b>${r.expiresInMin || 10} phút</b>, dùng 1 lần): <code style="font-size:0.86rem;font-weight:900;background:#ccfbf1;padding:2px 7px;border-radius:5px;color:#0f766e;">${esc(r.command)}</code></span>`
              + `<button type="button" id="btnCopyMyZaloOtp" class="btn btn-green" style="background:#0f766e;padding:3px 9px;font-size:0.71rem;">📋 Chép lệnh</button></div>`;
            $('btnCopyMyZaloOtp')?.addEventListener('click', () => {
              navigator.clipboard?.writeText(r.command).then(() => showToast('✅ Đã sao chép lệnh ' + r.command, 'ok', 2500)).catch(() => showToast('⚠️ Không sao chép tự động được.', 'warn'));
            });
          }
          sayMyZ('✅ ' + (r.message || 'Đã tạo mã liên kết 1 lần.'), false);
        } else {
          if (box) box.style.display = 'none';
          sayMyZ('⚠️ ' + ((r && r.message) || 'Không tạo được mã liên kết.'), true);
        }
      } catch (e) {
        sayMyZ('❌ Lỗi tạo mã liên kết: ' + e.message, true);
      } finally { this.disabled = false; }
    });
    $('btnMyZaloSaveChat')?.addEventListener('click', async function () {
      this.disabled = true; sayMyZ('⏳ Đang lưu Chat ID cá nhân…');
      try {
        const r = await apiFetch('POST', 'zalo_my_chat_save', {
          user: loggedUser || '', token: loggedToken || '',
          chatId: ($('myZaloChatId')?.value || '').trim(),
        });
        sayMyZ((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || ''), !(r && r.success));
        if (r && r.success) showToast('✅ ' + r.message, 'ok', 2800);
      } finally { this.disabled = false; }
    });
    $('btnMyZaloPing')?.addEventListener('click', async function () {
      this.disabled = true; sayMyZ('⏳ Đang gửi tin thử về Zalo cá nhân…');
      try {
        const r = await apiFetch('POST', 'zalo_sched_test', {
          user: loggedUser || '', token: loggedToken || '',
          selfPing: '1', chatId: ($('myZaloChatId')?.value || '').trim(),
        });
        sayMyZ((r && r.success ? '' : '⚠️ ') + ((r && r.message) || ''), !(r && r.success));
        showToast((r && r.message) || 'Không gửi được.', (r && r.success) ? 'ok' : 'err', 3400);
      } finally { this.disabled = false; }
    });

    bindSchedListEvents($('myZaloSchedList'), $('myZaloSchedFormWrap'), 'personal', () => mySchedCache, loadMyZaloPanel, sayMyZ);

    // ---- v95.6: Nén ảnh gọn nhẹ & Gửi ảnh trực tiếp qua Zalo Bot (không lưu lại trên D1) ----
    async function compressImageBlobForBot(blobOrFile) {
      if (!blobOrFile) throw new Error('Chưa có ảnh cần gửi.');
      // Nếu ảnh đã nhỏ (< 650 KB) và là PNG/JPEG chuẩn -> dùng trực tiếp luôn để giữ nét tối đa
      const isPngOrJpg = /^image\/(png|jpeg|jpg)$/i.test(blobOrFile.type || '');
      if (isPngOrJpg && blobOrFile.size <= 680 * 1024) {
        const dataUrl = await new Promise((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result || ''));
          fr.onerror = () => rej(new Error('Không đọc được tệp ảnh.'));
          fr.readAsDataURL(blobOrFile);
        });
        return { b64: dataUrl.split(',')[1] || '', mime: blobOrFile.type || 'image/png' };
      }
      // Ảnh lớn -> thu nhỏ tối đa 1600px và nén JPEG chất lượng 0.86 (thường chỉ còn ~180–450 KB)
      const imgUrl = URL.createObjectURL(blobOrFile);
      try {
        const img = await new Promise((res, rej) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = () => rej(new Error('Không giải mã được ảnh.'));
          im.src = imgUrl;
        });
        const maxSide = 1600;
        let w = img.naturalWidth || img.width || 1000;
        let h = img.naturalHeight || img.height || 800;
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const outUrl = cv.toDataURL('image/jpeg', 0.86);
        return { b64: outUrl.split(',')[1] || '', mime: 'image/jpeg' };
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    }

    window.zaloSendBlobViaBot = async function (blob, target, caption, customChatId, botToken) {
      if (!isAdminActive()) return { success: false, message: 'Chỉ Admin mới gửi ảnh qua Zalo Bot.' };
      const { b64, mime } = await compressImageBlobForBot(blob);
      return apiFetch('POST', 'zalo_send_photo', {
        user: loggedUser || '', token: loggedToken || '',
        botToken: botToken || '',
        mode: 'upload',
        target: target || 'group',
        chatId: customChatId || '',
        mime,
        dataB64: b64,
        caption: caption || '',
      });
    };

    // Nút 🤖 Gửi Bot trong Phân Giường Ngày (tự tạo ảnh PNG trên Worker -> 0 byte D1)
    async function sendWeeklyScheduleViaBot(btn, ngayIso, dpFlag) {
      if (typeof canSendLichBot !== 'function' || !canSendLichBot()) {
        showToast('⚠️ Tài khoản của bạn chưa được cấp quyền "🤖 Gửi lịch tuần (Bot)".', 'warn', 3200);
        return;
      }
      const oldTxt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Đang xuất & gửi…'; }
      try {
        const r = await apiFetch('POST', 'zalo_send_photo', {
          user: loggedUser || '', token: loggedToken || '',
          mode: 'auto', template: 'img_lich_truc', target: 'group',
          ngay: ngayIso || todayStr(),
          dp: dpFlag ? '1' : '0',
        });
        showToast((r && r.message) || 'Không gửi được ảnh Lịch trực.', (r && r.success) ? 'ok' : 'err', 4000);
      } catch (e) {
        showToast('❌ Lỗi gửi ảnh: ' + e.message, 'err', 3600);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = oldTxt; }
      }
    }

    $('btnLtZaloBot')?.addEventListener('click', function () {
      sendWeeklyScheduleViaBot(this, $('lichTrucDate')?.value || todayStr(), !!window.__ltDpMode);
    });
    $('xlZaloBot')?.addEventListener('click', function () {
      const wkMon = (typeof window.getXlActiveWeekDate === 'function' ? window.getXlActiveWeekDate() : '') || todayStr();
      const dpOn = !!document.querySelector('#xlModeTabsWrap.dp-on');
      sendWeeklyScheduleViaBot(this, wkMon, dpOn);
    });

    $('btnPgZaloBot')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      const ngay = $('phanGiuongNgayDate')?.value || todayStr();
      const oldTxt = this.textContent;
      this.disabled = true; this.textContent = '⏳ Đang gửi…';
      try {
        const r = await apiFetch('POST', 'zalo_send_photo', {
          user: loggedUser || '', token: loggedToken || '',
          mode: 'auto', template: 'img_phan_giuong', target: 'group', ngay,
        });
        showToast((r && r.message) || 'Không gửi được ảnh Phân giường.', (r && r.success) ? 'ok' : 'err', 3800);
      } catch (e) {
        showToast('❌ Lỗi gửi ảnh: ' + e.message, 'err', 3600);
      } finally {
        this.disabled = false; this.textContent = oldTxt;
      }
    });

    // Khung Gửi ảnh tùy chỉnh ngay trong Admin -> Zalo Bot & Lịch
    function syncAdminPhotoSrcUi() {
      const src = $('admZaloPhotoSrc')?.value || 'img_lich_truc';
      const isAuto = src.startsWith('img_');
      if ($('admZaloPhotoUrlWrap')) $('admZaloPhotoUrlWrap').style.display = src === 'url' ? '' : 'none';
      if ($('admZaloPhotoFileWrap')) $('admZaloPhotoFileWrap').style.display = src === 'upload' ? '' : 'none';
      if ($('admZaloPhotoCardTitleWrap')) $('admZaloPhotoCardTitleWrap').style.display = src === 'img_custom_card' ? '' : 'none';
      if ($('btnAdmZaloPhotoPreview')) $('btnAdmZaloPhotoPreview').style.display = isAuto ? '' : 'none';
      if (!isAuto && $('admZaloPhotoPreviewWrap')) $('admZaloPhotoPreviewWrap').style.display = 'none';
    }
    $('admZaloPhotoSrc')?.addEventListener('change', syncAdminPhotoSrcUi);
    $('admZaloPhotoTarget')?.addEventListener('change', function () {
      if ($('admZaloPhotoCustomCidWrap')) $('admZaloPhotoCustomCidWrap').style.display = this.value === 'custom' ? '' : 'none';
    });
    syncAdminPhotoSrcUi();

    $('btnAdmZaloPhotoPreview')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      const src = $('admZaloPhotoSrc')?.value || 'img_lich_truc';
      const ngay = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : todayStr();
      this.disabled = true; sayZ('⏳ Đang tự tạo ảnh PNG xem trước từ D1…');
      try {
        const r = await apiFetch('POST', 'zalo_img_preview_url', {
          user: loggedUser || '', token: loggedToken || '',
          template: src, ngay,
          title: ($('admZaloPhotoCardTitle')?.value || '').trim(),
          body: ($('admZaloPhotoCaption')?.value || '').trim(),
        });
        if (r && r.success && r.url) {
          if ($('admZaloPhotoPreviewImg')) $('admZaloPhotoPreviewImg').src = r.url;
          if ($('admZaloPhotoPreviewWrap')) $('admZaloPhotoPreviewWrap').style.display = '';
          sayZ('✅ Đã tạo ảnh PNG xem trước (tạo trực tiếp trong RAM, 0 byte lưu D1).');
        } else {
          sayZ('⚠️ ' + ((r && r.message) || 'Không tạo được link xem trước.'), true);
        }
      } catch (e) { sayZ('❌ Lỗi: ' + e.message, true); }
      finally { this.disabled = false; }
    });

    $('btnAdmZaloPhotoSend')?.addEventListener('click', async function () {
      if (!isAdminActive()) return;
      const src = $('admZaloPhotoSrc')?.value || 'img_lich_truc';
      const tgtVal = $('admZaloPhotoTarget')?.value || 'group';
      const customCid = tgtVal === 'custom'
        ? ($('admZaloPhotoCustomCid')?.value || '').trim()
        : (tgtVal === 'group'
            ? ($('admZaloGroupId')?.value || '').trim()
            : (tgtVal === 'admin'
                ? ($('admZaloAdminId')?.value || '').trim()
                : (tgtVal === 'sched_bs'
                    ? ($('admZaloBsSchedId')?.value || '').trim()
                    : (tgtVal === 'sched_dd' ? ($('admZaloDdSchedId')?.value || '').trim() : ''))));
      const target = tgtVal === 'custom' ? 'group' : tgtVal;
      const caption = ($('admZaloPhotoCaption')?.value || '').trim();
      const ngay = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : todayStr();
      if (tgtVal === 'custom' && !customCid) return sayZ('⚠️ Vui lòng nhập Chat ID đích cần gửi ảnh.', true);

      const oldT = this.textContent;
      this.disabled = true; this.textContent = '⏳ Đang tạo & gửi ảnh…';
      sayZ('⏳ Đang gửi ảnh qua Zalo Bot (không lưu ảnh trên D1)…');
      const unsavedTok = ($('admZaloToken')?.value || '').trim();
      try {
        let r;
        if (src === 'upload') {
          const f = $('admZaloPhotoFile')?.files?.[0];
          if (!f) { sayZ('⚠️ Vui lòng chọn 1 tệp ảnh từ máy trước khi gửi.', true); return; }
          r = await window.zaloSendBlobViaBot(f, target, caption, customCid, unsavedTok);
        } else if (src === 'url') {
          const pUrl = ($('admZaloPhotoUrl')?.value || '').trim();
          if (!pUrl) { sayZ('⚠️ Vui lòng dán đường dẫn URL ảnh HTTPS.', true); return; }
          r = await apiFetch('POST', 'zalo_send_photo', {
            user: loggedUser || '', token: loggedToken || '', botToken: unsavedTok,
            mode: 'url', photoUrl: pUrl, target, chatId: customCid, caption,
          });
        } else {
          r = await apiFetch('POST', 'zalo_send_photo', {
            user: loggedUser || '', token: loggedToken || '', botToken: unsavedTok,
            mode: 'auto', template: src, target, chatId: customCid, ngay,
            title: ($('admZaloPhotoCardTitle')?.value || '').trim(),
            caption,
          });
        }
        sayZ((r && r.success ? '' : '⚠️ ') + ((r && r.message) || 'Không gửi được ảnh.'), !(r && r.success));
        showToast((r && r.message) || 'Không gửi được ảnh.', (r && r.success) ? 'ok' : 'err', 3800);
        if (r && r.success) loadZaloAdminCfg();
      } catch (e) {
        sayZ('❌ Lỗi gửi ảnh: ' + e.message, true);
      } finally {
        this.disabled = false; this.textContent = oldT;
      }
    });
  })();

  // ---- 10. v95.4: TÌM NHANH MỤC ADMIN (#admQuickFind) · SUBNAV NHẢY NHANH · NÚT ĐÓNG TRÊN ----
  (function initAdminNavEnhancements() {
    $('btnAdmCloseTop')?.addEventListener('click', () => $('btnAdmCloseBot')?.click());

    function jumpToAdminTarget(tab, targetId) {
      if (typeof showAdminTab === 'function') showAdminTab(tab);
      if (!targetId) return;
      setTimeout(() => {
        const el = $(targetId);
        if (!el) return;
        try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
        el.classList.remove('adm-jump-flash');
        void el.offsetWidth;
        el.classList.add('adm-jump-flash');
      }, 60);
    }

    $('admSettingsSubnav')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-jump]');
      if (!btn) return;
      jumpToAdminTarget('settings', btn.dataset.jump);
    });

    const ADM_SEARCH_ITEMS = [
      { title: '🏷️ Tên hiển thị trên Web & Đầu khoa (NĐ 30)', tab: 'settings', tag: 'Cài đặt khoa', target: 'admSecOrg', kw: 'ten web dau khoa don vi chu quan dia danh nd30' },
      { title: '🛏️ Tổng số giường, giường Phổi, Lao, nhận bệnh', tab: 'settings', tag: 'Cài đặt khoa', target: 'admSecBeds', kw: 'giuong phoi lao nhan benh phan khu' },
      { title: '🩺 Ký hiệu chức danh Bác sĩ / Điều dưỡng', tab: 'settings', tag: 'Cài đặt khoa', target: 'admSecBeds', kw: 'chuc danh bac si dieu duong ky hieu ddhc bstk' },
      { title: '🧑‍⚕️ BS chưa CCHN, chưa CCHN Lao, Đi học, Trực riêng', tab: 'settings', tag: 'Cài đặt khoa', target: 'admSecSpecial', kw: 'cchn lao di hoc truc rieng ngoai vien phan cong dac biet' },
      { title: '🎛️ Bật / tắt các nút chức năng & Ghim nút màn hình chính', tab: 'settings', tag: 'Cài đặt khoa', target: 'admSecUi', kw: 'bat tat nut chuc nang ghim menu chan trang giao dien' },
      { title: '📱 Cài đặt giờ & In Mã QR Báo công hàng ngày', tab: 'settings', tag: 'Cài đặt khoa', target: 'btnAdmOpenQrBc', kw: 'qr bao cong in ma qr gio' },
      { title: '🤖 Cấu hình Trợ lý AI (OpenRouter / Gemini / Workers AI)', tab: 'ai', tag: 'Trợ lý AI', target: 'adminAiCfgBox', kw: 'ai tro ly gemini openrouter workers api key model' },
      { title: '📨 Kết nối Zalo Bot Creator, Token, Webhook & Chat ID', tab: 'zalo', tag: 'Zalo Bot', target: 'admZaloBox', kw: 'zalo bot token webhook chat id gui thu su kien' },
      { title: '🖼️ Gửi ảnh qua Zalo Bot ngay (Lịch trực, Phân giường, Giao ban, URL, File)', tab: 'zalo', tag: 'Zalo Bot', target: 'admZaloPhotoBox', kw: 'gui anh zalo bot hinh lich truc phan giuong giao ban url file' },
      { title: '🗓️ Lịch gửi Zalo tùy chỉnh (ngày, nhiều giờ, lặp lại, chốt lịch BS/ĐD)', tab: 'zalo', tag: 'Zalo Bot', target: 'admZaloSchedSection', kw: 'lich gui zalo tuy chinh lap lai gio ngay hen gio chot lich bs dd bac si dieu duong tuc thi bao cong sot giao ban sai' },
      { title: '🏷️ Ký hiệu chấm công, Ngày lễ & Dư tháng trước', tab: 'catalog', tag: 'Danh mục', target: 'admPane_catalog', kw: 'danh muc ky hieu cham cong ngay le nghi bu du thang truoc' },
      { title: '👥 Thêm / Sửa / Xóa nhân viên & Chuyển khoa', tab: 'emp', tag: 'Nhân viên', target: 'admPane_emp', kw: 'nhan vien them sua xoa chuyen khoa' },
      { title: '🏖️ Duyệt đơn nghỉ phép & Quản lý phép năm', tab: 'leave', tag: 'Nghỉ phép', target: 'admPane_leave', kw: 'nghi phep duyet don phep nam' },
      { title: '🔑 Quản lý tài khoản, phân quyền & cấp thêm lượt sửa', tab: 'acc', tag: 'Tài khoản', target: 'admPane_acc', kw: 'tai khoan phan quyen luot sua reset key dung thu hang loat' },
      { title: '💾 Sao lưu đám mây (Google Drive / OneDrive / LAN) & Khôi phục', tab: 'backup', tag: 'Sao lưu', target: 'admPane_backup', kw: 'sao luu backup google drive onedrive lan khoi phuc restore d1 cme' },
      { title: '👤 Hồ sơ cá nhân của tôi (Công tháng · Tồn bù · Phép · Lịch trực · Thi đua)', tab: 'profile', tag: 'Cá nhân', target: 'admPane_profile', kw: 'ho so cua toi cong thang ton bu phep nam lich truc thi dua ca nhan' },
      { title: '🔔 Lịch nhắc Zalo cá nhân của tôi', tab: 'myzalo', tag: 'Cá nhân', target: 'myZaloBox', kw: 'zalo ca nhan lich nhac cua toi link chat id' },
      { title: '⚡ Tùy chọn gợi ý chấm công di chuột & Popup sau khi gửi', tab: 'pw', tag: 'Cá nhân', target: 'admPersonalPrefsBox', kw: 'goi y di chuot 1 cham sau gui popup phan giuong dashboard tuy chon' },
      { title: '🔒 Đổi mật khẩu tài khoản', tab: 'pw', tag: 'Cá nhân', target: 'admPane_pw', kw: 'doi mat khau password bao mat' },
    ];

    const findIn = $('admQuickFind');
    const findPop = $('admQuickFindPop');
    const normVi = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

    function renderQuickFind() {
      if (!findIn || !findPop) return;
      const q = normVi(findIn.value);
      const visibleTabs = new Set(
        [...document.querySelectorAll('#admTabs .adm-tab')]
          .filter((b) => b.style.display !== 'none')
          .map((b) => b.dataset.tab)
      );
      const hits = ADM_SEARCH_ITEMS.filter((it) => {
        if (!visibleTabs.has(it.tab)) return false;
        if (!q) return true;
        return normVi(it.title + ' ' + it.tag + ' ' + it.kw).includes(q);
      });
      if (!hits.length) {
        findPop.innerHTML = '<div style="padding:8px; font-size:0.74rem; color:#64748b; text-align:center;">Không tìm thấy mục phù hợp.</div>';
      } else {
        findPop.innerHTML = hits.slice(0, 10).map((it) => `
          <button type="button" class="adm-find-item" data-ftab="${escAttr(it.tab)}" data-ftgt="${escAttr(it.target)}">
            <span>${esc(it.title)}</span>
            <span class="adm-find-tag">${esc(it.tag)}</span>
          </button>`).join('');
      }
      findPop.style.display = 'flex';
    }

    findIn?.addEventListener('focus', renderQuickFind);
    findIn?.addEventListener('input', renderQuickFind);
    findPop?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ftab]');
      if (!btn) return;
      findPop.style.display = 'none';
      if (findIn) findIn.value = '';
      jumpToAdminTarget(btn.dataset.ftab, btn.dataset.ftgt);
    });
    document.addEventListener('click', (e) => {
      if (findPop && findPop.style.display !== 'none' && !e.target.closest('.adm-find-wrap')) {
        findPop.style.display = 'none';
      }
    });
  })();

  // ---- 11. v95.8: TỰ ĐỘNG GẮN NÚT ✕ GÓC TRÊN PHẢI & KHỚP MÀN HÌNH ĐIỆN THOẠI CHO MỌI BẢNG POPUP ----
  (function initUniversalModalCloseX() {
    // Các modal ĐÃ có sẵn nút đóng ✕ / ✖ ở góc trên phải trong thanh tiêu đề
    const ALREADY_HAS_TOP_X = new Set([
      'adminPanelModal', 'xlDnModal', 'monthViewModal', 'gbReportModal',
      'buNegWarnModal', 'buDetailModal', 'pwaWelcomeModal', 'bcbModal',
      'tcModal', 'ccddModal', 'bbHopModal', 'bbhYearTdModal', 'qrBcModal',
      'inboxModal', 'dashboardModal', 'cloudBackupModal', 'lanScriptModal',
      'vanBanModal', 'vbViewerModal',
      'tbCheckWarnModal', 'eqLiveCamModal', 'eqPhotoModal',
    ]);

    // Ánh xạ chính xác ID nút đóng gốc của từng modal để giữ nguyên mọi logic dọn dẹp (camera, cảnh báo chưa lưu, v.v.)
    const CLOSE_BTN_MAP = {
      limitModal: 'btnLimitClose',
      successPopup: 'btnSuccessClose',
      keyModal: 'btnKeyClose',
      loginModal: 'btnCloseLoginModal',
      bulkPermModal: 'btnCloseBulkPerm',
      bulkAccModal: 'btnCloseBulkAcc',
      phanGiuongNgayModal: 'btnPhanGiuongNgayClose',
      phanGiuongThangModal: 'btnPhanGiuongThangClose',
      lichTrucModal: 'btnLichTrucClose',
      xepLichModal: 'xlClose',
      gpModal: 'gpClose',
      xlSwapModal: 'xlSwapClose',
      nhatKyModal: 'btnNkClose',
      exportMonthModal: 'btnExportMonthCancel',
      tbModal: 'tbClose',
      baoCaoModal: 'btnBcClose',
      exportTrucModal: 'btnExportTrucCancel',
      printModal: 'btnPrintCancel',
      eqModal: 'eqClose',
      eqViewModal: 'eqViewClose',
      eqQrScanModal: 'eqQrScanClose',
      eqFormModal: 'eqFCancel',
      eqAssignModal: 'eqAssignCancel',
      eqAutoAssignModal: 'eqAutoCancel',
      eqReturnModal: 'eqRetCancel',
      eqKkSessionModal: 'eqKkFCancel',
      eqTransferModal: 'eqDcCancel',
      eqRepairModal: 'eqScCancel',
      eqFieldsModal: 'eqFieldsCancel',
      eqLogModal: 'eqLCancel',
      eqImportModal: 'eqImpCancel',
      eqQrModal: 'eqQrClose',
      eqGroupModal: 'eqGroupCancel',
      eqCfgModal: 'eqCfgClose',
      eqTtCabModal: 'eqTtCabCancel',
      eqTtCheckModal: 'eqTtChkClose',
      eqTtImportModal: 'eqTtImpCancel',
      eqTtDrugModal: 'eqTtDrugCancel',
      eqTtVsModal: 'eqTtVsCancel',
      phepModal: 'phepClose',
      ntfOverlay: 'ntfCloseX',
      ndPrintModal: 'ndCancel',
      pwaHelpModal: 'btnPwaHelpClose',
      // Các modal đã có nút X riêng (dùng cho phím Esc)
      adminPanelModal: 'btnAdmCloseBot',
      xlDnModal: 'xlDnCloseTop',
      monthViewModal: 'mvCloseTop',
      gbReportModal: 'btnGbrCloseTop',
      buNegWarnModal: 'btnBuNegCloseTop',
      buDetailModal: 'btnBuDetCloseTop',
      pwaWelcomeModal: 'btnPwaWelcomeX',
      bcbModal: 'bcbBtnClose',
      tcModal: 'tcBtnClose',
      ccddModal: 'ccddBtnClose',
      bbHopModal: 'bbhBtnClose',
      bbhYearTdModal: 'ytdBtnClose',
      tdktRefModal: 'tdktRefClose',
      qrBcModal: 'qbcBtnClose',
        ccPreSubmitModal: 'btnCcPreSubCancel',
    tbCheckWarnModal: 'tbCheckWarnCloseX',
    eqPhotoModal: 'eqPhotoClose',
    eqLiveCamModal: 'eqLiveCamClose',
      inboxModal: 'ibxBtnClose',
      dashboardModal: 'dashBtnClose',
      cloudBackupModal: 'cbBtnTopX',
      lanScriptModal: 'lsBtnTopX',
      reportHubModal: 'rhBtnClose',
      vanBanModal: 'vbBtnClose',
      vbViewerModal: 'vbvBtnClose',
    };

    // Các modal có thanh header riêng ở đầu -> gắn nút ✕ gọn gàng ngay cuối thanh header để không che nút chức năng
    const INLINE_HEADER_TARGETS = {
      xepLichModal: '.xl-head',
      eqModal: '.eq-head > div',
      bulkPermModal: '.bp-head',
      bulkAccModal: '.ba-modal > div:first-child',
    };

    const standaloneView = (() => {
      try { return new URLSearchParams(location.search).get('view') || ''; } catch (e) { return ''; }
    })();

    function closeOverlayCleanly(overlay) {
      if (!overlay) return;
      const mid = overlay.id || '';
      if ((mid === 'lichTrucModal' && standaloneView === 'lichtruc') || (mid === 'dashboardModal' && (standaloneView === 'dashboard' || overlay.classList.contains('dash-public-standalone')))) {
        return;
      }
      const mappedId = CLOSE_BTN_MAP[mid];
      if (mappedId) {
        const btn = document.getElementById(mappedId);
        if (btn) { btn.click(); return; }
      }
      const fallbackBtn = [...overlay.querySelectorAll('button')].find((b) => {
        if (b.classList.contains('kcc-modal-x')) return false;
        const txt = String(b.textContent || '').trim();
        return /^(Đóng|Hủy|Đã hiểu|OK|✖|✕|×)$/i.test(txt);
      });
      if (fallbackBtn) { fallbackBtn.click(); return; }
      overlay.style.display = 'none';
    }

    // Danh sách nút Đóng ở cuối bảng bị thừa khi đã có nút ✕/✖ ở góc trên phải (ẩn hiển thị, giữ trong DOM để không mất sự kiện gốc)
    const EXTRA_BOTTOM_CLOSE_IDS = {
      adminPanelModal: ['btnAdmCloseBot'],
      xlSwapModal: ['xlSwapClose', 'xlSwapClose2'],
      xlDnModal: ['xlDnClose'],
      gbReportModal: ['btnGbrClose'],
      buDetailModal: ['btnBuDetClose'],
      cloudBackupModal: ['cbBtnCancel'],
      lanScriptModal: ['lsBtnClose'],
      tbCheckWarnModal: ['tbCheckWarnBtnLater'],
    };
    const KEEP_BOTTOM_CTA_MODALS = new Set(['limitModal', 'successPopup', 'pwaHelpModal', 'ccPreSubmitModal']);

    function hideRedundantBottomClose(overlay, mid) {
      if (KEEP_BOTTOM_CTA_MODALS.has(mid)) return;
      const toHide = [];
      const extraIds = EXTRA_BOTTOM_CLOSE_IDS[mid];
      if (Array.isArray(extraIds)) {
        extraIds.forEach((id) => { const b = document.getElementById(id); if (b && overlay.contains(b)) toHide.push(b); });
      }
      if (!ALREADY_HAS_TOP_X.has(mid)) {
        const mappedId = CLOSE_BTN_MAP[mid];
        if (mappedId) {
          const b = document.getElementById(mappedId);
          if (b && overlay.contains(b)) toHide.push(b);
        } else {
          const act = overlay.querySelector('.print-modal-actions');
          if (act) {
            const match = [...act.querySelectorAll('button')].find((b) => /^(Đóng|Hủy)$/i.test(String(b.textContent || '').trim()));
            if (match) toHide.push(match);
          }
        }
      }
      toHide.forEach((b) => {
        b.classList.add('kcc-bot-close-hidden');
        const bar = b.closest('.print-modal-actions, .cb-foot');
        if (bar) {
          const leftVisible = [...bar.querySelectorAll('button, a')].filter((el) =>
            !el.classList.contains('kcc-bot-close-hidden') && !el.closest('.kcc-bot-close-hidden')
          );
          if (leftVisible.length === 0) bar.classList.add('kcc-actions-empty');
        }
        // Riêng #lanScriptModal có thanh bọc cuối chỉ chứa duy nhất nút #lsBtnClose
        if (b.id === 'lsBtnClose' && b.parentElement && b.parentElement.querySelectorAll('button').length === 1) {
          b.parentElement.classList.add('kcc-actions-empty');
        }
      });
    }

    document.querySelectorAll('.print-modal-overlay').forEach((overlay) => {
      const mid = overlay.id || '';
      if (mid === 'lichTrucModal' && standaloneView === 'lichtruc') return;
      if (mid === 'dashboardModal' && (standaloneView === 'dashboard' || overlay.classList.contains('dash-public-standalone'))) return;

      const box = overlay.querySelector(':scope > .print-modal, :scope > .limit-popup');
      if (!box) return;

      // Ẩn nút Đóng thừa ở cuối bảng khi đã có nút ✕ ở góc trên phải
      hideRedundantBottomClose(overlay, mid);

      // Không gắn thêm nút ✕ nếu modal đã có sẵn nút đóng ở thanh tiêu đề trên cùng
      if (ALREADY_HAS_TOP_X.has(mid)) return;
      if (box.querySelector('.kcc-modal-x, .adm-close-x, .modal-x-btn')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kcc-modal-x';
      btn.textContent = '✕';
      btn.title = 'Đóng bảng này (Esc)';
      btn.setAttribute('aria-label', 'Đóng');
      btn.setAttribute('data-html2canvas-ignore', 'true');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeOverlayCleanly(overlay);
      });

      const inlineSel = INLINE_HEADER_TARGETS[mid];
      const inlineHost = inlineSel ? box.querySelector(inlineSel) : null;
      if (inlineHost) {
        btn.classList.add('kcc-modal-x-inline');
        inlineHost.appendChild(btn);
      } else if (box.classList.contains('limit-popup')) {
        btn.classList.add('kcc-modal-x-abs');
        box.prepend(btn);
      } else {
        box.classList.add('has-kcc-x');
        box.prepend(btn);
      }
    });

    // Giữ mọi khung hình modal luôn mở trên cùng khi bấm ra vùng tối bên ngoài — chỉ đóng khi bấm nút Đóng/✕
    const stayPulseStyle = document.createElement('style');
    stayPulseStyle.textContent = '@keyframes kccModalStayPulse{0%,100%{transform:scale(1)}40%{transform:scale(1.012);box-shadow:0 0 0 3px rgba(59,130,246,.55),0 18px 42px rgba(0,0,0,.35)}}.kcc-modal-stay{animation:kccModalStayPulse .28s ease-out;}';
    document.head.appendChild(stayPulseStyle);
    document.addEventListener('click', (e) => {
      const ov = e.target;
      if (!ov || !ov.classList || !ov.classList.contains('print-modal-overlay')) return;
      const box = ov.querySelector(':scope > .print-modal, :scope > .limit-popup');
      if (!box) return;
      box.classList.remove('kcc-modal-stay');
      void box.offsetWidth;
      box.classList.add('kcc-modal-stay');
      setTimeout(() => box.classList.remove('kcc-modal-stay'), 320);
    }, true);

    // ---- 12. v96.2: THU GỌN THÔNG MINH XẾP LỊCH TRỰC TRÊN ĐIỆN THOẠI (NHÌN TỔNG QUAN BẢNG) ----
    (function initXlMobileCompactUi() {
      const xlModalBox = document.querySelector('#xepLichModal .xl-modal');
      const btnTog = $('xlMobToolsToggle');
      const dpPill = $('xlMobDpPill');
      const alertBdg = $('xlMobAlertBadge');
      const modeWrap = $('xlModeTabsWrap');
      const balBar = $('xlBalanceBar');
      if (!xlModalBox || !btnTog) return;

      let expanded = false;
      function applyCompactState() {
        const isMob = window.innerWidth <= 720;
        const compact = isMob && !expanded;
        xlModalBox.classList.toggle('xl-mob-compact', compact);
        btnTog.classList.toggle('open', expanded);
        btnTog.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        // Giữ nguyên badge bên trong khi đổi chữ
        const firstTxt = btnTog.firstChild;
        if (firstTxt && firstTxt.nodeType === 3) {
          firstTxt.nodeValue = expanded ? '▲ Thu gọn' : '⚙️ Công cụ';
        }
      }

      function syncMobIndicators() {
        if (dpPill && modeWrap) {
          dpPill.style.display = modeWrap.classList.contains('dp-on') ? '' : 'none';
        }
        if (alertBdg && balBar) {
          const m = String(balBar.textContent || '').match(/Ca sát nhau\s*\((\d+)\)/i);
          const cnt = m ? parseInt(m[1], 10) : 0;
          if (cnt > 0) {
            alertBdg.textContent = String(cnt);
            alertBdg.style.display = '';
          } else {
            alertBdg.style.display = 'none';
          }
        }
      }

      btnTog.addEventListener('click', () => {
        expanded = !expanded;
        applyCompactState();
        if (expanded) xlModalBox.scrollTop = 0;
      });
      dpPill?.addEventListener('click', () => {
        expanded = true;
        applyCompactState();
        xlModalBox.scrollTop = 0;
      });
      // Tự thu gọn mỗi khi #xepLichModal chuyển từ ẩn sang mở (bấm nút chính, từ Lịch trực hay link #xeplich-bs/#xeplich-dd)
      const xlOverlay = $('xepLichModal');
      let wasXlOpen = !!(xlOverlay && getComputedStyle(xlOverlay).display !== 'none');
      if (xlOverlay && typeof MutationObserver === 'function') {
        new MutationObserver(() => {
          const isOpen = getComputedStyle(xlOverlay).display !== 'none';
          if (isOpen && !wasXlOpen) {
            expanded = false;
            applyCompactState();
            xlModalBox.scrollTop = 0;
          }
          wasXlOpen = isOpen;
        }).observe(xlOverlay, { attributes: true, attributeFilter: ['style'] });
      }
      // Khi mở hộp Cài giờ chốt lịch -> tự mở rộng để nhìn thấy khung cài giờ
      xlModalBox.addEventListener('click', (e) => {
        if (e.target.closest('#xlChotToggle')) {
          expanded = true;
          applyCompactState();
        }
      });
      window.addEventListener('resize', applyCompactState);

      if (typeof MutationObserver === 'function') {
        if (modeWrap) new MutationObserver(syncMobIndicators).observe(modeWrap, { attributes: true, attributeFilter: ['class', 'style'] });
        if (balBar) new MutationObserver(syncMobIndicators).observe(balBar, { childList: true, subtree: true, characterData: true });
      }
      applyCompactState();
      syncMobIndicators();
    })();

    // ---- 13. v97.2: CHUYỂN NHANH PHÂN GIƯỜNG NGÀY <-> THÁNG & GỌN MENU CÔNG CỤ ĐD ----
    $('btnPgSwitchToThang')?.addEventListener('click', () => {
      if ($('phanGiuongNgayModal')) $('phanGiuongNgayModal').style.display = 'none';
      $('btnShowPhanGiuongThang')?.click();
    });
    $('btnPgSwitchToNgay')?.addEventListener('click', () => {
      if ($('phanGiuongThangModal')) $('phanGiuongThangModal').style.display = 'none';
      $('btnShowPhanGiuongNgay')?.click();
    });
    $('btnCcHubJump')?.addEventListener('click', (e) => {
      const bar = $('toolsBar');
      if (bar && bar.classList.contains('sorting')) return;
      e.stopPropagation();
      const ddTab = document.querySelector('#toolsGroupTabs .tools-gtab[data-tgrp-tab="dd"]');
      if (bar && !bar.classList.contains('collapsed') && ddTab && window.getComputedStyle(ddTab).display !== 'none') {
        ddTab.click();
        bar.scrollTop = 0;
      } else if (typeof window.openCongCuTraCuu === 'function') {
        setToolsOpen(false);
        window.openCongCuTraCuu('gate');
      }
    });

    // ---- 14. v97.4: BẬT / TẮT NHANH POPUP PHÂN GIƯỜNG & DASHBOARD SAU KHI GỬI CHẤM CÔNG ----
    (function initAfterSavePopupControls() {
      const cbPg = $('ccOptAutoPg');
      const cbDash = $('ccOptAutoDash');
      const pgModalCb = $('pgAutoOpenChk');
      const dashModalCb = $('dashAutoOpenChk');

      function setLocalOpt(key, val, label) {
        const lp = loadLocalAfterSavePrefs();
        lp[key] = !!val;
        saveLocalAfterSavePrefs(lp);
        if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
        showToast(`${val ? '✅ Đã bật' : '🔕 Đã tắt'} tự mở ${label} sau khi gửi chấm công (trên thiết bị này).`, 'ok', 2600);
      }

      cbPg?.addEventListener('change', () => setLocalOpt('auto_open_pg', cbPg.checked, 'Bảng phân giường'));
      cbDash?.addEventListener('change', () => setLocalOpt('auto_open_dash', cbDash.checked, 'Dashboard tổng quan'));
      pgModalCb?.addEventListener('change', () => setLocalOpt('auto_open_pg', pgModalCb.checked, 'Bảng phân giường'));
      dashModalCb?.addEventListener('change', () => setLocalOpt('auto_open_dash', dashModalCb.checked, 'Dashboard tổng quan'));

      $('ccBtnResetAfterSave')?.addEventListener('click', () => {
        saveLocalAfterSavePrefs({});
        if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
        showToast('↺ Đã đặt lại theo cấu hình mặc định của khoa.', 'info', 2500);
      });

      $('ccBtnSaveAfterSaveDept')?.addEventListener('click', async function () {
        if (!hasPerm('cai_dat')) return;
        const pgVal = !!cbPg?.checked;
        const dashVal = !!cbDash?.checked;
        const oldTxt = this.textContent;
        this.disabled = true; this.textContent = '⏳ Đang lưu…';
        try {
          const r = await apiFetch('POST', 'save_settings', {
            user: loggedUser || '', token: loggedToken || '',
            uiFeaturesOnly: '1',
            uiFeatures: JSON.stringify({ auto_open_pg: pgVal ? 1 : 0, auto_open_dash: dashVal ? 1 : 0 }),
          });
          if (r && r.success) {
            if (r.uiFeatures && typeof r.uiFeatures === 'object') {
              uiFeaturesKhoa = r.uiFeatures;
              try { kccLsSet('ui_features', JSON.stringify(uiFeaturesKhoa)); } catch (e) {}
            }
            saveLocalAfterSavePrefs({});
            if (typeof renderAdminFeatureList === 'function') renderAdminFeatureList();
            if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
            showToast(`✅ Đã lưu mặc định toàn khoa: Phân giường (${pgVal ? 'Bật' : 'Tắt'}) · Dashboard (${dashVal ? 'Bật' : 'Tắt'})!`, 'ok', 3400);
          } else {
            showToast('⚠️ ' + ((r && r.message) || 'Không lưu được cài đặt toàn khoa.'), 'err', 3400);
          }
        } catch (e) {
          showToast('❌ Lỗi: ' + e.message, 'err', 3200);
        } finally {
          this.disabled = false; this.textContent = oldTxt;
        }
      });

      if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
    })();

    // Nhấn phím Esc đóng bảng trên cùng mà không cần tải lại trang
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const zaloView = document.querySelector('.zalo-view');
      if (zaloView) {
        const cls = zaloView.querySelector('[data-a="close"]');
        if (cls) cls.click(); else zaloView.remove();
        return;
      }
      const openOverlays = [...document.querySelectorAll('.print-modal-overlay, #phepModal, #ntfOverlay')].filter((ov) => {
        const st = getComputedStyle(ov);
        if (st.display === 'none' || st.visibility === 'hidden') return false;
        if (ov.id === 'lichTrucModal' && standaloneView === 'lichtruc') return false;
        if (ov.id === 'dashboardModal' && (standaloneView === 'dashboard' || ov.classList.contains('dash-public-standalone'))) return false;
        return true;
      });
      if (!openOverlays.length) return;
      openOverlays.sort((a, b) => (parseInt(getComputedStyle(b).zIndex, 10) || 0) - (parseInt(getComputedStyle(a).zIndex, 10) || 0));
      closeOverlayCleanly(openOverlays[0]);
    });
  })();
})();
