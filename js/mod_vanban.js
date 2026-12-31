// ================= DANH MỤC VĂN BẢN & SOẠN THẢO CHUẨN NGHỊ ĐỊNH 30/2020/NĐ-CP =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GROUPS_DEF = ['Tờ trình', 'Báo cáo', 'Đề nghị / Dự trù', 'Công văn', 'Thông báo', 'Biên bản', 'Giấy xác nhận', 'Kế hoạch', 'Khác'];
  const normTheThuc = (v) => { const s = String(v || '').trim(); return (s === 'don_gian' || s === 'cong_van') ? s : 'nd30'; };
  const AUTO_VARS = new Set(['ngay', 'thang', 'nam', 'khoa', 'benh_vien', 'dia_danh', 'nguoi_lap']);
  const VAR_LABELS = {
    ve_viec: 'Về việc / Nội dung chính',
    ly_do: 'Lý do / Căn cứ',
    ly_do_su_dung: 'Lý do đề nghị / sử dụng',
    noi_dung_de_xuat: 'Nội dung đề xuất',
    noi_dung_de_nghi: 'Nội dung đề nghị',
    noi_dung_thong_bao: 'Nội dung thông báo',
    noi_dung_ban_giao: 'Nội dung bàn giao',
    du_kien_kinh_phi: 'Dự kiến kinh phí',
    thoi_gian_thuc_hien: 'Thời gian thực hiện',
    thoi_gian_bao_cao: 'Giai đoạn / Thời điểm báo cáo',
    thoi_gian: 'Thời gian',
    dia_diem: 'Địa điểm',
    thanh_phan: 'Thành phần tham dự',
    ket_qua: 'Kết quả đạt được',
    ton_tai: 'Khó khăn, tồn tại',
    kien_nghi: 'Kiến nghị, đề xuất',
    ben_giao: 'Bên giao (Họ tên, chức danh)',
    ben_nhan: 'Bên nhận (Họ tên, chức danh)',
    chung_kien: 'Đại diện chứng kiến',
    ho_ten: 'Họ và tên',
    chuc_danh: 'Chức danh / Vị trí công tác',
    ten_vat_tu_1: 'Tên vật tư / thiết bị (dòng 1)',
    dvt_1: 'ĐVT (dòng 1)',
    so_luong_1: 'Số lượng (dòng 1)',
    ghi_chu_1: 'Tình trạng / Ghi chú (dòng 1)',
    ten_vat_tu_2: 'Tên vật tư / thiết bị (dòng 2)',
    dvt_2: 'ĐVT (dòng 2)',
    so_luong_2: 'Số lượng (dòng 2)',
    ghi_chu_2: 'Tình trạng / Ghi chú (dòng 2)',
  };

  let templates = [];
  let savedDocs = [];
  let activeTpl = null;
  let varValues = {};
  let hiddenMetaParts = {};   // { quoc_hieu: true, so_vb: true, ... }
  let hiddenSecParts = {};    // { "0": true, "2": true, ... }
  let autoRenumberOn = true;
  let vbGdriveConfigured = null; // null = chưa kiểm tra, false = chưa liên kết Drive, true = đã liên kết Drive
  const VB_NO_GDRIVE_MAX_BYTES = 2 * 1024 * 1024;

  const META_PARTS = [
    ['quoc_hieu', 'Quốc hiệu & Cơ quan'],
    ['so_vb', 'Số / Ký hiệu'],
    ['ngay_vb', 'Ngày tháng'],
    ['tieu_de', 'Tiêu đề'],
    ['trich_yeu', 'Trích yếu'],
    ['kinh_gui', 'Kính gửi'],
    ['noi_nhan', 'Nơi nhận'],
    ['chu_ky', 'Chữ ký'],
  ];

  // ===== BỘ TÁCH PHẦN & TỰ ĐỘNG NHẢY SỐ LIÊN TIẾP (La Mã, 1. 2. 3., 1.1. 1.2., Điều/Phần/Mục, A. B., a) b), STT bảng) =====
  const ROMAN_VALS = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  function intToRoman(num) {
    let n = Math.max(1, Math.min(399, parseInt(num, 10) || 1));
    let out = '';
    for (const [v, sym] of ROMAN_VALS) { while (n >= v) { out += sym; n -= v; } }
    return out;
  }
  function romanToInt(str) {
    const s = String(str || '').trim().toUpperCase();
    if (!/^[IVXLC]+$/.test(s)) return 0;
    const map = { I: 1, V: 5, X: 10, L: 50, C: 100 };
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const cur = map[s[i]], nxt = map[s[i + 1]] || 0;
      total += (cur < nxt) ? -cur : cur;
    }
    return intToRoman(total) === s ? total : 0;
  }
  function intToAlpha(num, upper) {
    const n = Math.max(1, parseInt(num, 10) || 1);
    const ch = String.fromCharCode(((n - 1) % 26) + (upper ? 65 : 97));
    return ch;
  }

  function detectHeadingPrefix(line, hasAlphaUpperHint) {
    const tr = String(line || '').trim();
    if (!tr || tr.startsWith('|')) return null;
    let m;
    if ((m = tr.match(/^(Phần\s+)([IVXLC]+)([.:)\-–]?\s*)(.*)$/i)) && romanToInt(m[2])) {
      return { kind: 'phan_roman', level: 1, prefix: m[1], origNum: m[2].toUpperCase(), sep: m[3] || '. ', rest: m[4] || '' };
    }
    if ((m = tr.match(/^(Phần\s+)(\d+)([.:)\-–]?\s*)(.*)$/i))) {
      return { kind: 'phan_num', level: 1, prefix: m[1], origNum: m[2], sep: m[3] || '. ', rest: m[4] || '' };
    }
    if ((m = tr.match(/^(Điều\s+)(\d+)([.:)\-–]?\s*)(.*)$/i))) {
      return { kind: 'dieu', level: 1, prefix: m[1], origNum: m[2], sep: m[3] || '. ', rest: m[4] || '' };
    }
    if ((m = tr.match(/^(Mục\s+)(\d+)([.:)\-–]?\s*)(.*)$/i))) {
      return { kind: 'muc', level: 1, prefix: m[1], origNum: m[2], sep: m[3] || '. ', rest: m[4] || '' };
    }
    if ((m = tr.match(/^([IVXLC]+)([.)]\s+)(.+)$/)) && romanToInt(m[1])) {
      if (!(m[1] === 'I' && hasAlphaUpperHint)) {
        return { kind: 'roman', level: 1, prefix: '', origNum: m[1], sep: m[2], rest: m[3] };
      }
    }
    if ((m = tr.match(/^(\d+)\.(\d+)([.)]?\s+)(.+)$/))) {
      return { kind: 'subnum', level: 3, prefix: '', origParent: parseInt(m[1], 10), origNum: m[1] + '.' + m[2], sep: m[3], rest: m[4] };
    }
    if ((m = tr.match(/^(\d+)([.)]\s+)(.+)$/))) {
      return { kind: 'num', level: 2, prefix: '', origNum: m[1], sep: m[2], rest: m[3] };
    }
    if ((m = tr.match(/^([A-Z])([.)]\s+)(.+)$/))) {
      return { kind: 'alpha_upper', level: 1, prefix: '', origNum: m[1], sep: m[2], rest: m[3] };
    }
    if ((m = tr.match(/^([a-z])([)]\s+)(.+)$/))) {
      return { kind: 'alpha_lower', level: 4, prefix: '', origNum: m[1], sep: m[2], rest: m[3] };
    }
    return null;
  }

  function isClosingLine(line) {
    const tr = String(line || '').trim();
    return /^(?:kính\s+mong|trên\s+đây|đề\s+nghị\s+toàn\s+thể|trân\s+trọng|xin\s+trân\s+trọng|tôi\s+xin\s+cam\s+đoan|biên\s+bản\s+(?:lập|được\s+lập)\s+thành|kính\s+trình\s+ban\s+giám\s+đốc)/i.test(tr);
  }

  function parseBodySections(text) {
    const rawLines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const hasAlphaAB = rawLines.some((l) => /^A[.)]\s+/.test(l.trim())) && rawLines.some((l) => /^B[.)]\s+/.test(l.trim()));
    const hasAnyHeading = rawLines.some((l) => {
      const tr = l.trim();
      return tr && !tr.startsWith('|') && !!detectHeadingPrefix(tr, hasAlphaAB);
    });

    const sections = [];
    if (!hasAnyHeading) {
      // Mẫu không đánh số (vd: Giấy đề nghị dự trù, Đơn cá nhân) -> tách từng đoạn văn & từng bảng thành các phần tắt/bật độc lập
      let i = 0;
      while (i < rawLines.length) {
        const tr = rawLines[i].trim();
        if (!tr) { i++; continue; }
        if (tr.startsWith('|') && tr.endsWith('|') && tr.split('|').length >= 3) {
          const tLines = [];
          while (i < rawLines.length && rawLines[i].trim().startsWith('|') && rawLines[i].trim().endsWith('|')) {
            tLines.push(rawLines[i]); i++;
          }
          const dataRows = tLines.filter((l) => !l.trim().slice(1, -1).split('|').every((c) => /^:?-+:?$/.test(c.trim())));
          sections.push({
            idx: sections.length, kind: 'table', level: 0, parentIdx: null,
            head: null, label: `📊 Bảng dữ liệu (${Math.max(0, dataRows.length - 1)} dòng)`,
            lines: tLines,
          });
          continue;
        }
        const pLines = [];
        while (i < rawLines.length && rawLines[i].trim() && !(rawLines[i].trim().startsWith('|') && rawLines[i].trim().endsWith('|'))) {
          pLines.push(rawLines[i]); i++;
        }
        const first = pLines[0].trim();
        const isCls = isClosingLine(first);
        sections.push({
          idx: sections.length, kind: isCls ? 'closing' : 'block', level: 0, parentIdx: null,
          head: null,
          label: (isCls ? 'Phần kết: ' : `Đoạn ${sections.length + 1}: `) + first.slice(0, 68),
          lines: pLines,
        });
      }
      return sections;
    }

    // Mẫu có đánh số (I., II., 1., 2., 1.1., Điều 1., Phần I., a)...) -> tách theo cấu trúc phân cấp
    let cur = null;
    let prevWasBlank = false;
    const stack = []; // các mục cha đang mở theo level

    const pushCur = () => {
      if (!cur) return;
      while (cur.lines.length && !cur.lines[cur.lines.length - 1].trim()) cur.lines.pop();
      if (cur.lines.length) {
        cur.idx = sections.length;
        sections.push(cur);
      }
      cur = null;
    };

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const tr = line.trim();
      if (!tr) {
        if (cur) cur.lines.push('');
        prevWasBlank = true;
        continue;
      }
      const head = detectHeadingPrefix(tr, hasAlphaAB);
      if (head) {
        pushCur();
        while (stack.length && stack[stack.length - 1].level >= head.level) stack.pop();
        const parentIdx = stack.length ? stack[stack.length - 1].idx : null;
        const sec = {
          idx: sections.length,
          kind: head.kind,
          level: head.level,
          parentIdx,
          head,
          label: `${head.prefix}${head.origNum}${head.sep}${head.rest}`.trim(),
          lines: [line],
        };
        cur = sec;
        stack.push({ level: head.level, idx: sections.length });
        prevWasBlank = false;
        continue;
      }
      if (cur && cur.level > 0 && prevWasBlank && isClosingLine(tr)) {
        pushCur();
        stack.length = 0;
        cur = {
          idx: sections.length, kind: 'closing', level: 0, parentIdx: null,
          head: null, label: 'Phần kết: ' + tr.slice(0, 65), lines: [line],
        };
        prevWasBlank = false;
        continue;
      }
      if (!cur) {
        cur = {
          idx: sections.length, kind: 'intro', level: 0, parentIdx: null,
          head: null, label: 'Phần mở đầu: ' + tr.slice(0, 62), lines: [line],
        };
      } else {
        cur.lines.push(line);
      }
      prevWasBlank = false;
    }
    pushCur();
    return sections;
  }

  function renumberMdTablesInText(text) {
    const lines = String(text || '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const tr = lines[i].trim();
      if (tr.startsWith('|') && tr.endsWith('|') && tr.split('|').length >= 3) {
        const block = [];
        while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
          block.push(lines[i]); i++;
        }
        const firstCells = block[0].trim().slice(1, -1).split('|').map((c) => c.trim());
        const isSttCol = /^(stt|tt|số\s*tt)$/i.test(firstCells[0] || '');
        if (isSttCol && block.length >= 2) {
          let seq = 0;
          out.push(block[0]);
          for (let r = 1; r < block.length; r++) {
            const cells = block[r].trim().slice(1, -1).split('|').map((c) => c.trim());
            if (cells.every((c) => /^:?-+:?$/.test(c))) { out.push(block[r]); continue; }
            if (/^\d+$/.test(cells[0] || '')) {
              seq++;
              cells[0] = String(seq);
              out.push('| ' + cells.join(' | ') + ' |');
            } else {
              out.push(block[r]);
            }
          }
        } else {
          out.push(...block);
        }
        continue;
      }
      out.push(lines[i]);
      i++;
    }
    return out.join('\n');
  }

  function computeSectionsState(text, hiddenMap, autoRenum) {
    const sections = parseBodySections(text);
    const hid = hiddenMap || {};
    const hiddenByIdx = new Set();
    const parentHiddenByIdx = new Set();

    sections.forEach((s) => {
      const ownOff = !!hid[String(s.idx)];
      const pOff = s.parentIdx !== null && (hiddenByIdx.has(s.parentIdx) || parentHiddenByIdx.has(s.parentIdx));
      if (pOff) { parentHiddenByIdx.add(s.idx); hiddenByIdx.add(s.idx); }
      else if (ownOff) { hiddenByIdx.add(s.idx); }
    });

    const counters = {};        // key: `${parentKey}|${kind}` -> count
    const effNumByIdx = {};     // idx -> effective displayed number (string)
    const computed = sections.map((s) => {
      const isOff = hiddenByIdx.has(s.idx);
      const isParentOff = parentHiddenByIdx.has(s.idx);
      let newNum = s.head ? s.head.origNum : '';
      let displayLine0 = s.lines[0] || '';
      let changedNum = false;

      if (!isOff && s.head) {
        const pKey = s.parentIdx !== null ? String(s.parentIdx) : 'root';
        const cKey = pKey + '|' + s.kind;
        counters[cKey] = (counters[cKey] || 0) + 1;
        const cnt = counters[cKey];

        if (autoRenum) {
          if (s.kind === 'roman' || s.kind === 'phan_roman') newNum = intToRoman(cnt);
          else if (s.kind === 'num' || s.kind === 'phan_num' || s.kind === 'dieu' || s.kind === 'muc') newNum = String(cnt);
          else if (s.kind === 'subnum') {
            const rawP = (s.parentIdx !== null && effNumByIdx[s.parentIdx]) ? String(effNumByIdx[s.parentIdx]) : '';
            const pNum = /^\d+$/.test(rawP) ? rawP : String(s.head.origParent || 1);
            newNum = `${pNum}.${cnt}`;
          } else if (s.kind === 'alpha_upper') newNum = intToAlpha(cnt, true);
          else if (s.kind === 'alpha_lower') newNum = intToAlpha(cnt, false);

          changedNum = newNum !== s.head.origNum;
          const leadWs = (s.lines[0] || '').match(/^\s*/)[0];
          displayLine0 = `${leadWs}${s.head.prefix}${newNum}${s.head.sep}${s.head.rest}`;
        }
        effNumByIdx[s.idx] = newNum;
      }

      const outLines = s.lines.slice();
      if (!isOff && s.head && autoRenum) outLines[0] = displayLine0;
      return {
        ...s,
        isOff,
        isParentOff,
        origNum: s.head ? s.head.origNum : '',
        newNum,
        changedNum,
        compiledText: outLines.join('\n'),
      };
    });

    const visibleBlocks = computed.filter((s) => !s.isOff).map((s) => s.compiledText);
    let compiledBody = visibleBlocks.join('\n\n');
    if (autoRenum) compiledBody = renumberMdTablesInText(compiledBody);
    return { sections: computed, compiledBody };
  }

  function renderPartTogglesUi() {
    const metaBox = $('vbMetaToggles');
    const secBox = $('vbSecToggles');
    const sumEl = $('vbTogSummary');
    if ($('vbAutoRenumber')) $('vbAutoRenumber').checked = !!autoRenumberOn;

    const theThuc = $('vbDocTheThuc')?.value || 'nd30';
    if (metaBox) {
      metaBox.innerHTML = META_PARTS.map(([k, lbl]) => {
        if (theThuc === 'don_gian' && (k === 'so_vb' || k === 'noi_nhan')) return '';
        const off = !!hiddenMetaParts[k];
        return `<button type="button" class="vb-mpill${off ? ' off' : ''}" data-mkey="${esc(k)}" title="Bấm để ${off ? 'bật lại' : 'tắt'} phần ${esc(lbl)}">${off ? '☐' : '☑'} ${esc(lbl)}</button>`;
      }).join('');
    }

    const { sections } = computeSectionsState($('vbDocNoiDung')?.value || '', hiddenSecParts, autoRenumberOn);
    const totalMeta = META_PARTS.filter(([k]) => !(theThuc === 'don_gian' && (k === 'so_vb' || k === 'noi_nhan'))).length;
    const onMeta = META_PARTS.filter(([k]) => !(theThuc === 'don_gian' && (k === 'so_vb' || k === 'noi_nhan')) && !hiddenMetaParts[k]).length;
    const onSecs = sections.filter((s) => !s.isOff).length;
    if (sumEl) {
      const offTot = (totalMeta - onMeta) + (sections.length - onSecs);
      sumEl.textContent = offTot > 0
        ? `(Đang bật ${onMeta + onSecs}/${totalMeta + sections.length} · đã tắt ${offTot} phần)`
        : `(Đang bật đủ ${totalMeta + sections.length} phần)`;
      sumEl.style.color = offTot > 0 ? '#b45309' : '#0369a1';
    }

    if (secBox) {
      if (!sections.length) {
        secBox.innerHTML = '<div style="font-size:.73rem;color:#64748b;padding:4px;">Chưa có nội dung văn bản để tách phần.</div>';
      } else {
        secBox.innerHTML = sections.map((s) => {
          const lvlCls = s.level >= 2 ? ` lvl-${Math.min(4, s.level)}` : '';
          const rowCls = s.isParentOff ? ' parent-off' : (s.isOff ? ' off' : '');
          const renumBadge = (!s.isOff && s.changedNum)
            ? `<span class="vb-renum-tag" title="Tự động nhảy số liên tiếp">${esc(s.head.prefix + s.origNum)} → ${esc(s.head.prefix + s.newNum)}</span>`
            : '';
          const dispTitle = (!s.isOff && s.head && autoRenumberOn)
            ? `${s.head.prefix}${s.newNum}${s.head.sep}${s.head.rest}`
            : s.label;
          return `<div class="vb-sec-row${lvlCls}${rowCls}">
            <button type="button" class="vb-sw-btn ${s.isOff ? 'off' : 'on'}" data-sidx="${s.idx}" ${s.isParentOff ? 'disabled title="Đang ẩn theo mục cha"' : ''}>${s.isParentOff ? 'Ẩn' : (s.isOff ? 'TẮT' : 'BẬT')}</button>
            ${renumBadge}
            <span class="vb-sec-txt" title="${esc(dispTitle)}">${esc(dispTitle)}</span>
          </div>`;
        }).join('');
      }
    }
  }

  function updateTplSectionsPreview() {
    const el = $('vbTplSecPreview');
    if (!el) return;
    const secs = parseBodySections($('vbTplNoiDung')?.value || '');
    if (!secs.length) {
      el.innerHTML = '📑 Nhập nội dung mẫu (có thể đánh số <code>I., II., 1., 2., 1.1., Điều 1., a)...</code>) — hệ thống sẽ tự tạo nút tắt/bật và tự nhảy số cho tất cả các phần khi soạn.';
      return;
    }
    const chips = secs.map((s) => `<span style="display:inline-block;background:#fff;border:1px solid #99f6e4;border-radius:6px;padding:1px 6px;margin:2px 3px 0 0;font-weight:700;">${esc(s.label.slice(0, 34))}${s.label.length > 34 ? '…' : ''}</span>`).join('');
    el.innerHTML = `📑 <b>Phát hiện ${secs.length} phần tắt/bật</b> (có đánh số sẽ tự động nhảy số liên tiếp khi tắt bớt):<div style="margin-top:2px;">${chips}</div>`;
  }
  let canEditVb = true;
  let activeFileHeader = null; // { layout, org_parent, org_unit, org_place, quoc_hieu, tieu_ngu, has_date } trích xuất từ file nạp lên
  let activeTplFileHeader = null;
  const DEF_QUOC_HIEU = 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM';
  const DEF_TIEU_NGU = 'Độc lập - Tự do - Hạnh phúc';
  const VALID_HDR_MODES = ['default', 'file', 'bv', 'khoa', 'cong_doan', 'chi_bo', 'quoc_hieu_only', 'custom', 'none'];
  const normHeaderMode = (m) => VALID_HDR_MODES.includes(String(m || '').trim()) ? String(m).trim() : 'default';

  function getHeaderPresetValues(mode) {
    const org = getOrgMeta();
    const m = normHeaderMode(mode);
    if (m === 'file' && activeFileHeader) {
      return {
        org_parent: activeFileHeader.org_parent || '',
        org_unit: activeFileHeader.org_unit || '',
        org_place: activeFileHeader.org_place || org.orgPlace,
        quoc_hieu: activeFileHeader.quoc_hieu !== undefined ? activeFileHeader.quoc_hieu : DEF_QUOC_HIEU,
        tieu_ngu: activeFileHeader.tieu_ngu !== undefined ? activeFileHeader.tieu_ngu : DEF_TIEU_NGU,
        show_date: activeFileHeader.has_date !== false,
      };
    }
    if (m === 'bv') {
      return {
        org_parent: 'SỞ Y TẾ THÀNH PHỐ ĐỒNG NAI',
        org_unit: org.orgParent || 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI',
        org_place: org.orgPlace,
        quoc_hieu: DEF_QUOC_HIEU,
        tieu_ngu: DEF_TIEU_NGU,
        show_date: true,
      };
    }
    if (m === 'cong_doan') {
      return {
        org_parent: 'CÔNG ĐOÀN NGÀNH Y TẾ ĐỒNG NAI',
        org_unit: 'CÔNG ĐOÀN CƠ SỞ ' + (org.orgParent || 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI'),
        org_place: org.orgPlace,
        quoc_hieu: DEF_QUOC_HIEU,
        tieu_ngu: DEF_TIEU_NGU,
        show_date: true,
      };
    }
    if (m === 'chi_bo') {
      return {
        org_parent: 'ĐẢNG BỘ ' + (org.orgParent || 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI'),
        org_unit: 'CHI BỘ ' + (org.orgUnit || 'KHOA CẤP CỨU - HSTC - CĐ'),
        org_place: org.orgPlace,
        quoc_hieu: 'ĐẢNG CỘNG SẢN VIỆT NAM',
        tieu_ngu: '',
        show_date: true,
      };
    }
    if (m === 'quoc_hieu_only') {
      return {
        org_parent: '',
        org_unit: '',
        org_place: org.orgPlace,
        quoc_hieu: DEF_QUOC_HIEU,
        tieu_ngu: DEF_TIEU_NGU,
        show_date: true,
      };
    }
    return {
      org_parent: org.orgParent,
      org_unit: org.orgUnit,
      org_place: org.orgPlace,
      quoc_hieu: DEF_QUOC_HIEU,
      tieu_ngu: DEF_TIEU_NGU,
      show_date: true,
    };
  }

  function syncDocHeaderUi(openFieldsOpt) {
    const mode = normHeaderMode($('vbDocHeaderMode')?.value);
    const hasFile = !!(activeFileHeader && typeof activeFileHeader === 'object');
    const fBadge = $('vbDocHeaderFileBadge');
    const fBtn = $('vbDocHeaderUseFileBtn');
    const fields = $('vbDocHeaderFields');
    if (fBadge) {
      fBadge.style.display = hasFile ? '' : 'none';
      if (hasFile) {
        fBadge.textContent = activeFileHeader.layout === 'none'
          ? '📎 File gốc không tiêu ngữ'
          : ('📎 Từ file: ' + (activeFileHeader.org_unit || activeFileHeader.org_parent || activeFileHeader.quoc_hieu || 'Đầu trang file').slice(0, 28));
      }
    }
    if (fBtn) fBtn.style.display = (hasFile && mode !== 'file') ? '' : 'none';
    if (fields) {
      if (mode === 'none') fields.style.display = 'none';
      else if (openFieldsOpt === true) fields.style.display = 'grid';
      else if (openFieldsOpt === false) fields.style.display = 'none';
      else if (mode === 'custom' || mode === 'file') fields.style.display = 'grid';
    }
  }

  function applyHeaderCfgToCompose(cfg, fileHdrOpt) {
    const c = (cfg && typeof cfg === 'object') ? cfg : {};
    activeFileHeader = (fileHdrOpt && typeof fileHdrOpt === 'object') ? Object.assign({}, fileHdrOpt) : ((c.file_header && typeof c.file_header === 'object') ? Object.assign({}, c.file_header) : null);
    const mode = normHeaderMode(c.mode || c.header_mode || 'default');
    if ($('vbDocHeaderMode')) $('vbDocHeaderMode').value = mode;
    const preset = getHeaderPresetValues(mode);
    const useCustomVals = mode !== 'default';
    if ($('vbDocOrgParent')) $('vbDocOrgParent').value = useCustomVals && c.org_parent !== undefined ? (c.org_parent || '') : preset.org_parent;
    if ($('vbDocOrgUnit')) $('vbDocOrgUnit').value = useCustomVals && c.org_unit !== undefined ? (c.org_unit || '') : preset.org_unit;
    if ($('vbDocOrgPlace')) $('vbDocOrgPlace').value = (c.org_place !== undefined && c.org_place !== '') ? c.org_place : preset.org_place;
    const qhVal = c.quoc_hieu !== undefined ? c.quoc_hieu : (c.hdr_quoc_hieu !== undefined ? c.hdr_quoc_hieu : preset.quoc_hieu);
    const tnVal = c.tieu_ngu !== undefined ? c.tieu_ngu : (c.hdr_tieu_ngu !== undefined ? c.hdr_tieu_ngu : preset.tieu_ngu);
    if ($('vbDocQuocHieu')) $('vbDocQuocHieu').value = useCustomVals ? (qhVal || '') : preset.quoc_hieu;
    if ($('vbDocTieuNgu')) $('vbDocTieuNgu').value = useCustomVals ? (tnVal || '') : preset.tieu_ngu;
    const sd = c.show_date !== undefined && c.show_date !== null ? !!c.show_date : (c.hdr_show_date !== undefined && c.hdr_show_date !== null ? !!c.hdr_show_date : preset.show_date);
    if ($('vbDocHdrShowDate')) $('vbDocHdrShowDate').checked = sd;
    syncDocHeaderUi(mode === 'custom' || mode === 'file' ? true : false);
  }

  function resolveDocHeaderEffective(doc) {
    const d = doc || {};
    const orgDef = getOrgMeta();
    const mode = normHeaderMode(d.header_mode || 'default');
    const fh = (d.file_header && typeof d.file_header === 'object') ? d.file_header : null;
    if (mode === 'none') {
      return { mode, hideAll: true, layout: 'none', orgParent: '', orgUnit: '', orgPlace: d.org_place || orgDef.orgPlace, quocHieu: '', tieuNgu: '', showDateOverride: false };
    }
    if (mode === 'file' && fh && fh.layout === 'none' && !d.org_parent && !d.org_unit && !d.hdr_quoc_hieu) {
      return { mode, hideAll: true, layout: 'none', orgParent: '', orgUnit: '', orgPlace: d.org_place || fh.org_place || orgDef.orgPlace, quocHieu: '', tieuNgu: '', showDateOverride: false };
    }
    const isQhOnly = mode === 'quoc_hieu_only'
      || (mode === 'file' && fh && fh.layout === 'qh_only' && !d.org_parent && !d.org_unit)
      || (mode === 'default' && d.the_thuc === 'don_gian');
    const orgParent = mode === 'default' ? (d.org_parent || orgDef.orgParent) : (d.org_parent !== undefined ? String(d.org_parent || '') : (fh ? fh.org_parent || '' : orgDef.orgParent));
    const orgUnit = mode === 'default' ? (d.org_unit || orgDef.orgUnit) : (d.org_unit !== undefined ? String(d.org_unit || '') : (fh ? fh.org_unit || '' : orgDef.orgUnit));
    const orgPlace = (d.org_place && String(d.org_place).trim()) || (fh && fh.org_place) || orgDef.orgPlace;
    const quocHieu = (mode === 'default')
      ? DEF_QUOC_HIEU
      : (d.hdr_quoc_hieu !== undefined ? String(d.hdr_quoc_hieu || '') : (fh && fh.quoc_hieu !== undefined ? fh.quoc_hieu : DEF_QUOC_HIEU));
    const tieuNgu = (mode === 'default')
      ? DEF_TIEU_NGU
      : (d.hdr_tieu_ngu !== undefined ? String(d.hdr_tieu_ngu || '') : (fh && fh.tieu_ngu !== undefined ? fh.tieu_ngu : DEF_TIEU_NGU));
    const showDateOverride = (d.hdr_show_date === true || d.hdr_show_date === false) ? d.hdr_show_date : null;
    return {
      mode,
      hideAll: false,
      layout: isQhOnly ? 'qh_only' : 'two_col',
      orgParent,
      orgUnit,
      orgPlace,
      quocHieu,
      tieuNgu,
      showDateOverride,
    };
  }
  let isAdminVb = false;
  let myUserVb = '';
  let myActorNameVb = '';

  function say(text, isErr) {
    const el = $('vbMsg');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = isErr ? '#b91c1c' : '#0f766e';
  }

  function populateGroupSelects(groups) {
    const list = (Array.isArray(groups) && groups.length) ? groups : GROUPS_DEF;
    ['vbDocNhom', 'vbTplNhom'].forEach((id) => {
      const s = $(id); if (!s) return;
      const cur = s.value;
      s.innerHTML = list.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
      if (cur && list.includes(cur)) s.value = cur;
    });
    ['vbPickGroup', 'vbTplFilterNhom', 'vbArchFilterNhom', 'vbArchUploadNhom'].forEach((id) => {
      const s = $(id); if (!s) return;
      const cur = s.value;
      const firstLbl = id === 'vbArchUploadNhom' ? '✨ Tự nhận diện nhóm' : 'Tất cả nhóm';
      s.innerHTML = `<option value="">${firstLbl}</option>` + list.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
      if (cur) s.value = cur;
    });
  }

  function getOrgMeta() {
    let p = (typeof orgParentKhoa !== 'undefined' && orgParentKhoa) ? orgParentKhoa : 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI';
    let u = (typeof orgUnitKhoa !== 'undefined' && orgUnitKhoa) ? orgUnitKhoa : 'KHOA CẤP CỨU - HSTC - CĐ';
    let pl = (typeof orgPlaceKhoa !== 'undefined' && orgPlaceKhoa) ? orgPlaceKhoa : 'Đồng Nai';
    try {
      const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}') || {};
      if (c.orgParent) p = c.orgParent;
      if (c.orgUnit) u = c.orgUnit;
      if (c.place) pl = c.place;
    } catch (e) {}
    return { orgParent: p, orgUnit: u, orgPlace: pl };
  }

  // Chuẩn hóa tên cơ quan/khoa theo Phụ lục II NĐ 30/2020/NĐ-CP khi đưa vào Kính gửi & Nội dung (không in hoa toàn bộ, giữ nguyên chữ viết tắt)
  function toNd30OrgProse(raw) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (s !== s.toLocaleUpperCase('vi-VN') || s === s.toLocaleLowerCase('vi-VN')) return s;
    const KEEP_UP = new Set(['HSTC', 'CĐ', 'CD', 'HSCC', 'KHTH', 'TBYT', 'KCC', 'BV', 'SYT', 'ĐDHC', 'DDHC', 'TT', 'NĐ', 'CP', 'BYT', 'UBND', 'TCHC', 'HCQT', 'CKI', 'CKII', 'BS', 'ĐD', 'KTV', 'ICU']);
    const LOW_WORDS = new Set(['viện', 'cấp', 'cứu', 'hồi', 'sức', 'tích', 'cực', 'chống', 'độc', 'thành', 'phố', 'tỉnh', 'huyện', 'quận', 'phường', 'xã', 'và', 'của', 'tại']);
    const CAP_FIRST = new Set(['bệnh', 'khoa', 'phòng', 'sở', 'trung', 'tâm', 'ban', 'giám', 'đốc', 'đồng', 'nai', 'phổi', 'nhân', 'dân', 'việt', 'nam', 'chí', 'minh', 'hà', 'nội', 'biên', 'hòa']);
    return s.split(' ').map((tok, idx) => {
      if (!tok || /^[-–—/.,:;()]+$/.test(tok)) return tok;
      const cleanUp = tok.replace(/^[(["']+|[)\].,:;!?']+$/g, '').toLocaleUpperCase('vi-VN');
      if (KEEP_UP.has(cleanUp)) return tok.toLocaleUpperCase('vi-VN');
      const low = tok.toLocaleLowerCase('vi-VN');
      if (idx === 0 || CAP_FIRST.has(low) || !LOW_WORDS.has(low)) {
        return low.charAt(0).toLocaleUpperCase('vi-VN') + low.slice(1);
      }
      return low;
    }).join(' ');
  }

  // Định dạng ngày tháng chuẩn NĐ 30/2020/NĐ-CP: ngày 01–09 có số 0; tháng 01–02 có số 0, tháng 3–12 KHÔNG có số 0
  function fmtNd30DateParts(ngayIso) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(ngayIso || '')) ? String(ngayIso) : todayStr();
    const [y, mStr, dStr] = iso.split('-');
    const dNum = parseInt(dStr, 10) || 1;
    const mNum = parseInt(mStr, 10) || 1;
    const dd = dNum < 10 ? ('0' + dNum) : String(dNum);
    const mm = mNum <= 2 ? ('0' + mNum) : String(mNum);
    return { dd, mm, yy: y };
  }

  function getBuiltInVarMap(ngayIso) {
    const org = getOrgMeta();
    const { dd, mm, yy } = fmtNd30DateParts(ngayIso);
    const rawLap = myActorNameVb || window.myNhanVien || loggedUser || '';
    const lapFmt = (window.ND30Sig && typeof window.ND30Sig.toTitleNameVN === 'function') ? window.ND30Sig.toTitleNameVN(rawLap) : rawLap;
    return {
      ngay: dd,
      thang: mm,
      nam: yy,
      khoa: toNd30OrgProse(org.orgUnit),
      benh_vien: toNd30OrgProse(org.orgParent),
      dia_danh: org.orgPlace,
      nguoi_lap: lapFmt,
    };
  }

  function buildSigCfgFromTemplate(tpl, ngayIso) {
    const t = tpl || {};
    if (Array.isArray(t.sig_slots) && t.sig_slots.length >= 2) {
      const slots = t.sig_slots.slice(0, 5).map((s) => {
        const sTitle = String((s && s.title) || '').trim().toLocaleUpperCase('vi-VN');
        const sName = String((s && s.name) || '').replace(/\.{3,}/g, '').trim();
        return {
          on: true,
          pos: 'auto',
          title: sTitle || 'NGƯỜI KÝ',
          source: sName ? 'manual' : 'blank',
          name: sName,
        };
      });
      return {
        nd30: true,
        nd30Header: false,
        showSub: !!t.sig_has_sub,
        showDate: false,
        gapRows: 5,
        slots,
      };
    }
    const title = String(t.chuc_danh_ky || 'PHỤ TRÁCH KHOA').trim().toLocaleUpperCase('vi-VN');
    const rawNk = t.nguoi_ky ? interpolate(t.nguoi_ky, {}, ngayIso) : '';
    const nk = rawNk.replace(/\.{3,}/g, '').trim();
    const isDon = t.the_thuc === 'don_gian';
    const isBienBan = String(t.nhom || '') === 'Biên bản' || /BIÊN BẢN/i.test(String(t.tieu_de || ''));
    if (isBienBan) {
      return {
        nd30: true, nd30Header: false, showSub: true, showDate: false, gapRows: 5,
        slots: [
          { on: true, pos: 'left',  title: 'ĐẠI DIỆN BÊN GIAO', source: 'blank', name: '' },
          { on: true, pos: 'right', title: title || 'ĐẠI DIỆN BÊN NHẬN', source: nk ? 'manual' : 'blank', name: nk },
        ],
      };
    }
    const isTkTitle = /PHỤ TRÁCH KHOA|TRƯỞNG KHOA/i.test(title);
    return {
      nd30: true,
      nd30Header: false,
      showSub: isDon,
      showDate: false,
      gapRows: 5,
      slots: [
        {
          on: true,
          pos: 'right',
          title: title || (isDon ? 'NGƯỜI LÀM ĐƠN' : 'PHỤ TRÁCH KHOA'),
          source: nk ? 'manual' : (isTkTitle ? 'auto_tk' : 'blank'),
          name: nk,
        },
      ],
    };
  }

  function cloneCurrentVbSigCfg() {
    if (!window.ND30Sig) return null;
    try { return JSON.parse(JSON.stringify(window.ND30Sig.load('vanban'))); } catch (e) { return null; }
  }

  function extractVarNames(tpl) {
    if (!tpl) return [];
    const blob = [tpl.trich_yeu, tpl.kinh_gui, tpl.noi_dung, tpl.noi_nhan, tpl.nguoi_ky].join('\n');
    const out = [], seen = new Set();
    const re = /\{\{\s*([A-Za-z0-9_À-ỹ-]+)\s*\}\}/g;
    let m;
    while ((m = re.exec(blob)) !== null) {
      const k = m[1].trim();
      if (!k || AUTO_VARS.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
    return out;
  }

  function labelForVar(key) {
    if (VAR_LABELS[key]) return VAR_LABELS[key];
    return key.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }

  function interpolate(text, customVars, ngayIso) {
    const built = getBuiltInVarMap(ngayIso);
    return String(text || '').replace(/\{\{\s*([A-Za-z0-9_À-ỹ-]+)\s*\}\}/g, (full, rawKey) => {
      const k = rawKey.trim();
      if (customVars && customVars[k] !== undefined && String(customVars[k]).trim() !== '') return String(customVars[k]);
      if (built[k] !== undefined && String(built[k]).trim() !== '') return String(built[k]);
      return '...................';
    });
  }

  function renderVarsForm(tpl) {
    const wrap = $('vbVarsWrap'), grid = $('vbVarsGrid');
    if (!wrap || !grid) return;
    const keys = extractVarNames(tpl);
    if (!keys.length) {
      wrap.style.display = 'none';
      grid.innerHTML = '';
      return;
    }
    wrap.style.display = 'flex';
    const longRe = /(noi_dung|ly_do|ket_qua|ton_tai|kien_nghi|de_xuat|de_nghi|thong_bao|ban_giao)/i;
    grid.innerHTML = keys.map((k) => {
      const isLong = longRe.test(k);
      const val = varValues[k] !== undefined ? varValues[k] : '';
      return `<label class="vb-f${isLong ? ' full' : ''}">${esc(labelForVar(k))} <span style="font-weight:400;color:#64748b;">({{${esc(k)}}})</span>`
        + (isLong
          ? `<textarea class="vb-var-inp" data-vkey="${esc(k)}" rows="2" placeholder="Nhập ${esc(labelForVar(k).toLowerCase())}...">${esc(val)}</textarea>`
          : `<input type="text" class="vb-var-inp" data-vkey="${esc(k)}" value="${esc(val)}" placeholder="Nhập ${esc(labelForVar(k).toLowerCase())}...">`)
        + `</label>`;
    }).join('');

    grid.querySelectorAll('.vb-var-inp').forEach((inp) => {
      inp.addEventListener('input', () => {
        varValues[inp.dataset.vkey] = inp.value;
        if ($('vbAutoSyncVars')?.checked) applyVarsToComposeFields();
      });
    });
  }

  function applyVarsToComposeFields() {
    if (!activeTpl) return;
    const ngay = $('vbDocNgay')?.value || todayStr();
    $('vbDocTrichYeu').value = interpolate(activeTpl.trich_yeu || '', varValues, ngay);
    $('vbDocKinhGui').value = interpolate(activeTpl.kinh_gui || '', varValues, ngay);
    $('vbDocNoiDung').value = interpolate(activeTpl.noi_dung || '', varValues, ngay);
    $('vbDocNoiNhan').value = interpolate(activeTpl.noi_nhan || '', varValues, ngay);
    if (activeTpl.nguoi_ky) {
      const resolvedNk = interpolate(activeTpl.nguoi_ky, varValues, ngay).replace(/\.{3,}/g, '').trim();
      $('vbDocNguoiKy').value = resolvedNk;
      if (/\{\{/.test(activeTpl.nguoi_ky) && window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
        const curSig = cloneCurrentVbSigCfg();
        if (curSig && Array.isArray(curSig.slots) && curSig.slots.length) {
          const targetSlot = curSig.slots.slice().reverse().find((s) => s.on) || curSig.slots[curSig.slots.length - 1];
          if (targetSlot && (targetSlot.source === 'manual' || targetSlot.source === 'blank')) {
            targetSlot.source = resolvedNk ? 'manual' : 'blank';
            targetSlot.name = resolvedNk;
            window.ND30Sig.setState('vanban', curSig, true);
          }
        }
      }
    }
    renderPreviewA4();
  }

  function loadTemplateIntoCompose(tpl, keepId) {
    activeTpl = tpl || null;
    if (!keepId) {
      $('vbDocId').value = '';
      $('vbEditModeTag').textContent = tpl ? ('Đang soạn từ mẫu: ' + tpl.ten) : 'Văn bản mới';
      hiddenMetaParts = {};
      hiddenSecParts = {};
      autoRenumberOn = true;
    }
    varValues = {};
    if (!tpl) {
      renderVarsForm(null);
      renderPreviewA4();
      return;
    }
    const ngay = $('vbDocNgay')?.value || todayStr();
    if (!$('vbDocNgay').value) $('vbDocNgay').value = todayStr();
    $('vbDocNhom').value = tpl.nhom || 'Khác';
    $('vbDocTheThuc').value = normTheThuc(tpl.the_thuc);
    applyHeaderCfgToCompose(tpl.header_cfg || { mode: 'default' }, tpl.header_cfg && tpl.header_cfg.file_header);
    if (typeof resetVbAiEditUi === 'function') resetVbAiEditUi();
    $('vbDocSo').value = tpl.so_mau || '';
    if (!keepId && tpl.so_mau && /^[.…_]+\//.test(String(tpl.so_mau).trim())) {
      queryVbNumbering({ applyNext: true, soMau: tpl.so_mau });
    } else {
      scheduleVbSoCheck(120);
    }
    $('vbDocTieuDe').value = tpl.tieu_de || tpl.ten.toUpperCase();
    $('vbDocChucDanhKy').value = tpl.chuc_danh_ky || '';
    $('vbDocNguoiKy').value = tpl.nguoi_ky ? interpolate(tpl.nguoi_ky, {}, ngay) : '';
    if (window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
      window.ND30Sig.setState('vanban', buildSigCfgFromTemplate(tpl, ngay), true);
    }
    vbStepIdx = 0;
    renderVarsForm(tpl);
    applyVarsToComposeFields();
    applySuggestedVbCanCu({ nhom: tpl.nhom, the_thuc: tpl.the_thuc, tieu_de: $('vbDocTieuDe').value, trich_yeu: $('vbDocTrichYeu').value, noi_dung: $('vbDocNoiDung').value, ngay_vb: ngay }, true);
    if (!keepId) renderSavedDocQuickSelect('');
    if (typeof loadXlFromDocText === 'function') loadXlFromDocText();
    if (!keepId) markVbBaseline(true);
  }

  function suggestVbCanCuForDoc(docHint) {
    const d = docHint || {};
    const org = getOrgMeta();
    const yr = String((d.ngay_vb || todayStr()).slice(0, 4) || new Date().getFullYear());
    const nhom = String(d.nhom || '').toLowerCase();
    const tt = String(d.tieu_de || '').toLowerCase();
    const ty = String(d.trich_yeu || '').toLowerCase();
    const bodyLow = String(d.noi_dung || '').trim().toLowerCase();
    const bodyAlreadyHas = /^căn cứ\b/i.test(bodyLow);
    const pName = (v, fb) => (typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(v) : v) || fb;
    const orgP = pName(org.orgParent, 'Bệnh viện Phổi thành phố Đồng Nai');
    const orgU = pName(org.orgUnit, 'Khoa Cấp cứu - HSTC - CĐ');

    if (/thi đua|khen thưởng|tđkt|bình xét/.test(tt + ' ' + ty)) {
      return {
        defaultOn: !bodyAlreadyHas,
        level: 'req',
        badge: bodyAlreadyHas ? '✅ Nội dung đã có Căn cứ' : '⚖️ Nên có (mặc định BẬT)',
        text: [
          ...(typeof window.tdktPhapLy === 'function' ? window.tdktPhapLy(d.ngay_vb) : []),
          `Căn cứ Quyết định số 1504/QĐ-SYT của Sở Y tế và Quy chế công tác thi đua, khen thưởng năm ${yr} của ${orgP};`,
          /biên bản/.test(nhom + ' ' + tt)
            ? `Căn cứ kết quả tổng hợp điểm thi đua năm ${yr} của ${orgU}.`
            : `Căn cứ Biên bản họp bình xét thi đua năm ${yr} của ${orgU}.`,
        ].join('\n'),
      };
    }
    if (d.the_thuc === 'cong_van' || /công văn|đơn|giấy xác nhận|thông báo|bảng phân công/.test(nhom + ' ' + tt)) {
      return {
        defaultOn: false,
        level: 'off',
        badge: 'ℹ️ Không bắt buộc (mặc định TẮT)',
        text: `Căn cứ kế hoạch công tác năm ${yr} của ${orgP};\nCăn cứ tình hình thực tế hoạt động chuyên môn tại ${orgU}.`,
      };
    }
    if (/tờ trình|kế hoạch|quyết định|đề nghị|dự trù|biên bản/.test(nhom + ' ' + tt)) {
      return {
        defaultOn: !bodyAlreadyHas,
        level: 'req',
        badge: bodyAlreadyHas ? '✅ Nội dung đã có Căn cứ' : '⚖️ Nên có (mặc định BẬT)',
        text: `Căn cứ kế hoạch hoạt động năm ${yr} của ${orgP};\nCăn cứ tình hình thực tế và nhu cầu chuyên môn tại ${orgU}.`,
      };
    }
    if (/báo cáo/.test(nhom + ' ' + tt)) {
      return {
        defaultOn: !bodyAlreadyHas,
        level: 'rec',
        badge: bodyAlreadyHas ? '✅ Nội dung đã có Căn cứ' : '💡 Gợi ý ngắn (mặc định BẬT)',
        text: `Căn cứ kế hoạch công tác năm ${yr} của ${orgP} và số liệu thực tế tại ${orgU}.`,
      };
    }
    return {
      defaultOn: false,
      level: 'off',
      badge: 'ℹ️ Tùy chọn (mặc định TẮT)',
      text: `Căn cứ tình hình thực tế hoạt động chuyên môn tại ${orgU}, ${orgP}.`,
    };
  }

  function syncVbCanCuUi(hintObj) {
    const chk = $('vbDocIncCanCu'), ta = $('vbDocCanCu'), bdg = $('vbDocCanCuBadge');
    if (!chk || !ta) return;
    ta.style.display = chk.checked ? 'block' : 'none';
    if (bdg && hintObj) {
      bdg.textContent = hintObj.badge || '';
      if (hintObj.level === 'req') { bdg.style.background = '#dcfce7'; bdg.style.color = '#166534'; }
      else if (hintObj.level === 'rec') { bdg.style.background = '#e0f2fe'; bdg.style.color = '#0369a1'; }
      else { bdg.style.background = '#f1f5f9'; bdg.style.color = '#475569'; }
    }
  }

  function applySuggestedVbCanCu(docHint, forceResetText) {
    const s = suggestVbCanCuForDoc(docHint);
    const chk = $('vbDocIncCanCu'), ta = $('vbDocCanCu');
    if (chk && ta) {
      chk.checked = s.defaultOn;
      if (forceResetText || !ta.value.trim()) ta.value = s.text;
    }
    syncVbCanCuUi(s);
  }

  function fmtVbDmy(iso) {
    const s = String(iso || '').trim().slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s;
  }

  function renderSavedDocQuickSelect(selectedIdOpt) {
    const sel = $('vbSavedDocSel');
    if (!sel) return;
    const curId = selectedIdOpt !== undefined ? String(selectedIdOpt || '') : String($('vbDocId')?.value || '');
    sel.innerHTML = `<option value="">— Chọn văn bản đã lưu trên D1 (${savedDocs.length} văn bản) —</option>` + savedDocs.map((r) => {
      const dt = (r && r.data) || {};
      const ng = r.ngay_vb ? fmtVbDmy(r.ngay_vb) : '';
      const dr = dt.is_draft ? '[Nháp] ' : '';
      const so = r.so_vb ? `${r.so_vb} · ` : '';
      const label = `${dr}[${r.nhom || 'Khác'}] ${so}${String(r.tieu_de || 'Không tiêu đề').slice(0, 52)}${ng ? ' (' + ng + ')' : ''}`;
      return `<option value="${escAttr(r.id)}"${curId && curId === r.id ? ' selected' : ''}>${esc(label)}</option>`;
    }).join('');
  }

  function collectComposeDoc() {
    const org = getOrgMeta();
    return {
      id: $('vbDocId')?.value || '',
      mau_id: activeTpl ? activeTpl.id : '',
      ten_mau: activeTpl ? activeTpl.ten : '',
      nhom: $('vbDocNhom')?.value || 'Khác',
      the_thuc: normTheThuc($('vbDocTheThuc')?.value),
      so_vb: ($('vbDocSo')?.value || '').trim(),
      ngay_vb: $('vbDocNgay')?.value || todayStr(),
      tieu_de: ($('vbDocTieuDe')?.value || '').trim(),
      trich_yeu: ($('vbDocTrichYeu')?.value || '').trim(),
      kinh_gui: $('vbDocKinhGui')?.value || '',
      inc_can_cu: !!$('vbDocIncCanCu')?.checked,
      can_cu: $('vbDocCanCu')?.value || '',
      noi_dung: $('vbDocNoiDung')?.value || '',
      noi_nhan: $('vbDocNoiNhan')?.value || '',
      chuc_danh_ky: (() => {
        const s = cloneCurrentVbSigCfg();
        const act = s && Array.isArray(s.slots) ? s.slots.filter((x) => x.on) : [];
        return (act.length ? act[act.length - 1].title : ($('vbDocChucDanhKy')?.value || '')).trim();
      })(),
      nguoi_ky: (() => {
        const s = cloneCurrentVbSigCfg();
        const res = (s && window.ND30Sig) ? window.ND30Sig.resolveFromCfg(s, currentData) : { items: [] };
        return (res.items.length ? res.items[res.items.length - 1].name : ($('vbDocNguoiKy')?.value || '')).trim();
      })(),
      sig_cfg: cloneCurrentVbSigCfg(),
      vars: Object.assign({}, varValues),
      part_toggles: {
        hiddenMeta: Object.assign({}, hiddenMetaParts),
        hiddenSecs: Object.assign({}, hiddenSecParts),
        autoRenumber: !!autoRenumberOn,
      },
      header_mode: normHeaderMode($('vbDocHeaderMode')?.value),
      org_parent: normHeaderMode($('vbDocHeaderMode')?.value) === 'default' ? org.orgParent : ($('vbDocOrgParent')?.value || '').trim(),
      org_unit: normHeaderMode($('vbDocHeaderMode')?.value) === 'default' ? org.orgUnit : ($('vbDocOrgUnit')?.value || '').trim(),
      org_place: ($('vbDocOrgPlace')?.value || '').trim() || org.orgPlace,
      hdr_quoc_hieu: normHeaderMode($('vbDocHeaderMode')?.value) === 'default' ? DEF_QUOC_HIEU : ($('vbDocQuocHieu')?.value || '').trim(),
      hdr_tieu_ngu: normHeaderMode($('vbDocHeaderMode')?.value) === 'default' ? DEF_TIEU_NGU : ($('vbDocTieuNgu')?.value || '').trim(),
      hdr_show_date: $('vbDocHdrShowDate') ? !!$('vbDocHdrShowDate').checked : true,
      file_header: activeFileHeader ? Object.assign({}, activeFileHeader) : null,
      source_format: ($('vbDocSourceFmt')?.value || 'word'),
    };
  }

  // ---- Tự động lưu nháp thông minh 2 lớp (Local tức thì 1,2s + Đồng bộ D1 6s khi đã điền chữ · v97.9) ----
  let vbCurrentIsDraft = true;
  let vbBaselineSig = '';
  let vbLocalTimer = null;
  let vbCloudTimer = null;
  let vbAutoSavingCloud = false;
  let vbLastCloudSig = '';

  const vbAutoDraftKey = () => 'kcc_vb_autodraft_v1_' + String(loggedUser || 'guest').toLowerCase();
  const vbNowHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };

  function setVbAutoDraftTag(txt, isLocalOnly) {
    const el = $('vbAutoDraftTag'); if (!el) return;
    if (!txt) { el.textContent = ''; el.className = 'vb-autodraft-tag'; return; }
    el.textContent = txt;
    el.className = 'vb-autodraft-tag on' + (isLocalOnly ? ' local' : '');
  }

  function vbDocContentSig(d) {
    if (!d) return '';
    return JSON.stringify({
      nhom: d.nhom || '',
      the_thuc: d.the_thuc || '',
      so_vb: d.so_vb || '',
      ngay_vb: d.ngay_vb || '',
      tieu_de: d.tieu_de || '',
      trich_yeu: d.trich_yeu || '',
      kinh_gui: d.kinh_gui || '',
      inc_can_cu: !!d.inc_can_cu,
      can_cu: d.can_cu || '',
      noi_dung: d.noi_dung || '',
      noi_nhan: d.noi_nhan || '',
      chuc_danh_ky: d.chuc_danh_ky || '',
      nguoi_ky: d.nguoi_ky || '',
      vars: d.vars || {},
    });
  }

  function hasTypedVbContent(d) {
    if (!d) return false;
    const hasVars = Object.values(d.vars || {}).some((v) => String(v || '').trim().length > 0);
    return !!(
      String(d.tieu_de || '').trim()
      || String(d.trich_yeu || '').trim()
      || String(d.kinh_gui || '').trim()
      || String(d.noi_dung || '').trim()
      || String(d.so_vb || '').trim()
      || hasVars
    );
  }

  function markVbBaseline(isDraftDoc) {
    vbCurrentIsDraft = isDraftDoc !== false;
    clearTimeout(vbLocalTimer);
    clearTimeout(vbCloudTimer);
    const snap = collectComposeDoc();
    vbBaselineSig = vbDocContentSig(snap);
    vbLastCloudSig = vbBaselineSig;
    setVbAutoDraftTag('', false);
  }

  function readVbLocalDraft() {
    try {
      const raw = localStorage.getItem(vbAutoDraftKey());
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return (obj && obj.doc && hasTypedVbContent(obj.doc)) ? obj : null;
    } catch (e) { return null; }
  }

  function clearVbLocalDraft() {
    try { localStorage.removeItem(vbAutoDraftKey()); } catch (e) {}
    if ($('vbAutoDraftBar')) $('vbAutoDraftBar').classList.remove('on');
  }

  function persistVbLocalDraftNow() {
    const d = collectComposeDoc();
    if (!hasTypedVbContent(d)) return false;
    const sig = vbDocContentSig(d);
    if (sig === vbBaselineSig) return false;
    const hm = vbNowHM();
    try {
      localStorage.setItem(vbAutoDraftKey(), JSON.stringify({
        savedAt: Date.now(),
        savedHM: hm,
        isOfficialEdit: !vbCurrentIsDraft && !!d.id,
        doc: d,
      }));
    } catch (e) { return false; }
    if (!vbCurrentIsDraft && d.id) {
      setVbAutoDraftTag(`🟡 Nháp cục bộ ${hm} (chưa ghi đè bản chính thức)`, true);
    } else {
      setVbAutoDraftTag(`🟢 Tự lưu nháp ${hm}`, true);
    }
    return true;
  }

  async function syncVbCloudDraftQuietly() {
    if (vbAutoSavingCloud || !canEditVb || !isLoggedIn()) return false;
    const d = collectComposeDoc();
    if (!hasTypedVbContent(d)) return false;
    if (!vbCurrentIsDraft && d.id) return false;
    const sig = vbDocContentSig(d);
    if (sig === vbBaselineSig || sig === vbLastCloudSig) return false;

    vbAutoSavingCloud = true;
    try {
      const payload = Object.assign({}, d, { is_draft: true });
      if (!payload.tieu_de) {
        const dtStr = (payload.ngay_vb || todayStr()).split('-').reverse().slice(0, 2).join('/');
        payload.tieu_de = 'BẢN NHÁP VĂN BẢN (' + dtStr + ')';
      }
      const r = await apiFetch('POST', 'vb_soan_save', { user: loggedUser, token: loggedToken, data: JSON.stringify(payload) });
      if (r && r.success) {
        if (r.id && $('vbDocId') && !$('vbDocId').value) $('vbDocId').value = r.id;
        vbCurrentIsDraft = true;
        vbLastCloudSig = sig;
        const hm = vbNowHM();
        setVbAutoDraftTag(`☁️ Tự lưu nháp D1 · ${hm}`, false);
        if ($('vbEditModeTag')) $('vbEditModeTag').textContent = '📝 Đã tự lưu nháp D1' + (payload.so_vb ? ' · ' + payload.so_vb : '');
        return true;
      }
    } catch (e) {} finally {
      vbAutoSavingCloud = false;
    }
    return false;
  }

  function scheduleVbAutoDraft() {
    if ($('vanBanModal')?.style.display !== 'flex') return;
    clearTimeout(vbLocalTimer);
    vbLocalTimer = setTimeout(() => { persistVbLocalDraftNow(); }, 1200);
    if (canEditVb && isLoggedIn() && (vbCurrentIsDraft || !$('vbDocId')?.value)) {
      clearTimeout(vbCloudTimer);
      vbCloudTimer = setTimeout(() => { syncVbCloudDraftQuietly(); }, 6000);
    }
  }

  function refreshVbAutoDraftBar() {
    const bar = $('vbAutoDraftBar');
    if (!bar) return;
    const draft = readVbLocalDraft();
    if (!draft) { bar.classList.remove('on'); return; }
    const titlePreview = String(draft.doc.tieu_de || draft.doc.trich_yeu || 'Chưa có tiêu đề').slice(0, 60);
    if ($('vbAutoDraftBarTxt')) {
      $('vbAutoDraftBarTxt').textContent = `📝 Có bản nháp tự lưu lúc ${draft.savedHM || ''}: "${titlePreview}"`;
    }
    bar.classList.add('on');
  }

  function restoreVbLocalDraft(draft) {
    if (!draft || !draft.doc) return;
    const d = draft.doc;
    activeTpl = templates.find((t) => t.id === d.mau_id) || null;
    if ($('vbPickTpl')) $('vbPickTpl').value = activeTpl ? activeTpl.id : '';
    $('vbDocId').value = d.id || '';
    vbCurrentIsDraft = !draft.isOfficialEdit;
    $('vbEditModeTag').textContent = draft.isOfficialEdit ? '🟡 Khôi phục nháp cục bộ' : '📝 Khôi phục bản nháp tự lưu';
    if ($('vbDocNhom')) $('vbDocNhom').value = d.nhom || 'Khác';
    if ($('vbDocTheThuc')) $('vbDocTheThuc').value = normTheThuc(d.the_thuc);
    applyHeaderCfgToCompose(d, d.file_header);
    if ($('vbDocSourceFmt')) $('vbDocSourceFmt').value = (d.source_format === 'excel' || d.source_format === 'doc') ? d.source_format : 'word';
    if ($('vbDocSo')) $('vbDocSo').value = d.so_vb || '';
    if ($('vbDocNgay')) $('vbDocNgay').value = d.ngay_vb || todayStr();
    if ($('vbDocTieuDe')) $('vbDocTieuDe').value = d.tieu_de || '';
    if ($('vbDocTrichYeu')) $('vbDocTrichYeu').value = d.trich_yeu || '';
    if ($('vbDocKinhGui')) $('vbDocKinhGui').value = d.kinh_gui || '';
    if ($('vbDocIncCanCu') && $('vbDocCanCu')) { const sugD = suggestVbCanCuForDoc(d); $('vbDocIncCanCu').checked = !!d.inc_can_cu; $('vbDocCanCu').value = d.can_cu || sugD.text; syncVbCanCuUi(sugD); }
    if ($('vbDocNoiDung')) $('vbDocNoiDung').value = d.noi_dung || '';
    if ($('vbDocNoiNhan')) $('vbDocNoiNhan').value = d.noi_nhan || '';
    if ($('vbDocChucDanhKy')) $('vbDocChucDanhKy').value = d.chuc_danh_ky || '';
    if ($('vbDocNguoiKy')) $('vbDocNguoiKy').value = d.nguoi_ky || '';
    if (window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
      window.ND30Sig.setState('vanban', d.sig_cfg || buildSigCfgFromTemplate(d, d.ngay_vb), true);
    }
    varValues = Object.assign({}, d.vars || {});
    const pt = (d.part_toggles && typeof d.part_toggles === 'object') ? d.part_toggles : {};
    hiddenMetaParts = Object.assign({}, pt.hiddenMeta || {});
    hiddenSecParts = Object.assign({}, pt.hiddenSecs || {});
    autoRenumberOn = pt.autoRenumber !== false;
    renderVarsForm(activeTpl);
    renderPreviewA4();
    if ($('vbAutoDraftBar')) $('vbAutoDraftBar').classList.remove('on');
    setVbAutoDraftTag(`♻️ Đã khôi phục nháp (${draft.savedHM || ''})`, true);
    say('♻️ Đã khôi phục toàn bộ nội dung bản nháp tự lưu!', false);
  }

  // ---- Chuyển nội dung văn bản (có đoạn văn, mục I./II., và bảng Markdown | a | b |) sang HTML chuẩn NĐ 30 ----
  function bodyTextToNd30Html(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const raw = lines[i];
      const tr = raw.trim();
      if (!tr) { i++; continue; }
      // Phát hiện bảng Markdown (| col1 | col2 |)
      if (tr.startsWith('|') && tr.endsWith('|') && tr.split('|').length >= 3) {
        const tblLines = [];
        while (i < lines.length) {
          const lt = lines[i].trim();
          if (lt.startsWith('|') && lt.endsWith('|')) { tblLines.push(lt); i++; }
          else break;
        }
        const rows = tblLines
          .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()))
          .filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
        if (rows.length) {
          let thtml = '<table class="vb-tbl-md"><thead><tr>' + rows[0].map((c) => `<th>${esc(c)}</th>`).join('') + '</tr></thead><tbody>';
          for (let r = 1; r < rows.length; r++) {
            thtml += '<tr>' + rows[r].map((c) => `<td>${esc(c)}</td>`).join('') + '</tr>';
          }
          thtml += '</tbody></table>';
          out.push(thtml);
        }
        continue;
      }
      const isHeading = /^(?:[IVXLC]+\.\s+\S|Phần\s+(?:[IVXLC]+|\d+)[.:)\-–\s]|Điều\s+\d+[.:)\-–\s]|Mục\s+\d+[.:)\-–\s])/.test(tr);
      const isCanCu = /^Căn cứ\b/i.test(tr);
      const isBullet = /^[-•+]\s+/.test(tr);
      if (isHeading) {
        out.push(`<p style="font-weight:bold;text-indent:1.27cm;margin:8pt 0 4pt;text-align:justify;">${esc(tr)}</p>`);
      } else if (isCanCu) {
        out.push(`<p style="font-style:italic;text-indent:1.27cm;margin:0 0 3pt 0;text-align:justify;">${esc(tr)}</p>`);
      } else if (isBullet) {
        out.push(`<p style="text-indent:1.27cm;margin:4pt 0;text-align:justify;">${esc(tr)}</p>`);
      } else {
        out.push(`<p style="text-indent:1.27cm;margin:6pt 0;text-align:justify;">${esc(tr)}</p>`);
      }
      i++;
    }
    return out.join('\n');
  }

  function getEffectiveDocBody(doc) {
    const pt = (doc && doc.part_toggles && typeof doc.part_toggles === 'object') ? doc.part_toggles : {};
    const hs = (pt.hiddenSecs && typeof pt.hiddenSecs === 'object') ? pt.hiddenSecs : {};
    const autoR = pt.autoRenumber !== false;
    return computeSectionsState(doc.noi_dung || '', hs, autoR).compiledBody;
  }

  function resolveDocSigners(doc) {
    if (doc && doc.sig_cfg && window.ND30Sig && typeof window.ND30Sig.resolveFromCfg === 'function') {
      return window.ND30Sig.resolveFromCfg(doc.sig_cfg, currentData);
    }
    const title = String((doc && doc.chuc_danh_ky) || '').trim();
    const name = String((doc && doc.nguoi_ky) || '').trim();
    if (!title && !name) return { cfg: { showSub: false, showDate: false, gapRows: 5 }, items: [] };
    const isDon = doc && doc.the_thuc === 'don_gian';
    return {
      cfg: { showSub: isDon, showDate: false, gapRows: 5 },
      items: [{ title: title.toLocaleUpperCase('vi-VN'), sub: isDon ? '(Ký, ghi rõ họ tên)' : '', name, pos: 'right', zone: 'right', frac: 0.86, idx: 0 }],
    };
  }

  function buildDocInnerHtml(doc) {
    const pt = (doc && doc.part_toggles && typeof doc.part_toggles === 'object') ? doc.part_toggles : {};
    const hm = (pt.hiddenMeta && typeof pt.hiddenMeta === 'object') ? pt.hiddenMeta : {};
    const showQH = !hm.quoc_hieu;
    const showSo = !hm.so_vb;
    const showNgay = !hm.ngay_vb;
    const showTieuDe = !hm.tieu_de;
    const showTrichYeu = !hm.trich_yeu;
    const showKinhGui = !hm.kinh_gui;
    const showNoiNhan = !hm.noi_nhan;
    const showChuKy = !hm.chu_ky;

    const hdr = resolveDocHeaderEffective(doc);
    const { dd, mm, yy } = fmtNd30DateParts(doc.ngay_vb);
    const dateLine = `${esc(hdr.orgPlace)}, ngày ${dd} tháng ${mm} năm ${yy}`;

    // Quốc hiệu 01 dòng duy nhất (white-space:nowrap, 12pt) & gạch dưới Tiêu ngữ dài đúng 100% chữ theo Phụ lục I NĐ 30/2020/NĐ-CP
    const qhTop = String(hdr.quocHieu || '').trim();
    const tnSub = String(hdr.tieuNgu || '').trim();
    const qhHtml = (qhTop ? `<div style="font-weight:bold;font-size:12pt;line-height:1.25;white-space:nowrap;">${esc(qhTop)}</div>` : '')
      + (tnSub
          ? `<table align="center" cellspacing="0" cellpadding="0" style="margin:2px auto 0;border-collapse:collapse;width:auto;"><tr><td style="font-weight:bold;font-size:13pt;line-height:1.3;white-space:nowrap;border-bottom:1px solid #000;padding:0 0 2px 0;text-align:center;">${esc(tnSub)}</td></tr></table>`
          : (qhTop ? `<table align="center" cellspacing="0" cellpadding="0" style="margin:2px auto 0;border-collapse:collapse;width:auto;"><tr><td style="width:28%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td><td style="width:44%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;border-top:1pt solid #000;">&nbsp;</td><td style="width:28%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td></tr></table>` : ''));

    const isCongVan = doc.the_thuc === 'cong_van'
      || (doc.the_thuc !== 'don_gian' && /^(công văn|cong van)$/i.test(String(doc.tieu_de || '').trim()));
    const isBienBan = doc.the_thuc !== 'don_gian' && (
      String(doc.nhom || '').trim().toLowerCase() === 'biên bản'
      || /^biên bản\b/i.test(String(doc.tieu_de || '').trim())
    );
    const cvTrichYeuTxt = String(doc.trich_yeu || '').trim();
    const cvTrichYeuFmt = cvTrichYeuTxt ? (/^v\/v\b/i.test(cvTrichYeuTxt) ? cvTrichYeuTxt : ('V/v ' + cvTrichYeuTxt.replace(/^về việc\s+/i, ''))) : '';
    const cvTrichYeuUnderSo = (isCongVan && showTrichYeu && cvTrichYeuFmt)
      ? `<div style="font-size:12pt;line-height:1.3;margin-top:4pt;text-align:left;padding-left:2pt;">${esc(cvTrichYeuFmt)}</div>`
      : '';
    // Theo Mẫu 1.5 Phụ lục III NĐ 30/2020/NĐ-CP: Biên bản không in dòng địa danh ngày tháng dưới Tiêu ngữ (trừ khi người dùng bật tường minh ở tùy chọn đầu trang)
    const showTopDate = showNgay && (hdr.showDateOverride !== null ? (hdr.showDateOverride && !isBienBan) : !isBienBan);

    let headerHtml = '';
    if (showQH && !hdr.hideAll) {
      if (hdr.layout === 'qh_only') {
        headerHtml = `<div style="text-align:center;margin-bottom:10pt;">${qhHtml}${showTopDate && hdr.mode !== 'default' ? `<div style="font-style:italic;font-size:13pt;margin-top:5pt;text-align:right;">${dateLine}</div>` : ''}</div>`;
      } else {
        const orgLim = (doc && doc._hdrMaxChars) ? doc._hdrMaxChars : 27;
        const fmtOrgVb = (t) => typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(t, orgLim) : esc(t).toLocaleUpperCase('vi-VN');
        const leftAgencyHtml = (hdr.orgParent ? `<div style="font-size:12pt;font-weight:normal;line-height:1.25;">${fmtOrgVb(hdr.orgParent)}</div>` : '')
          + (hdr.orgUnit ? `<table align="center" cellspacing="0" cellpadding="0" style="margin:1pt auto 0;border-collapse:collapse;width:auto;">
              <tr><td colspan="3" style="font-weight:bold;font-size:12pt;line-height:1.25;padding:0 0 2.5pt;text-align:center;border:none;">${fmtOrgVb(hdr.orgUnit)}</td></tr>
              <tr><td style="width:29%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td><td style="width:42%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;border-top:0.75pt solid #000;">&nbsp;</td><td style="width:29%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td></tr>
            </table>` : '');
        headerHtml = `<table class="vb-nd-hdr"><tr>
          <td style="width:46%;vertical-align:top;text-align:center;">
            ${leftAgencyHtml}
            ${showSo ? `<div style="font-size:13pt;margin-top:5pt;">Số: ${esc(doc.so_vb || '...../.......')}</div>` : ''}
            ${cvTrichYeuUnderSo}
          </td>
          <td style="width:54%;vertical-align:top;text-align:center;">
            ${qhHtml}
            ${showTopDate ? `<div style="font-style:italic;font-size:13pt;margin-top:5pt;">${dateLine}</div>` : ''}
          </td>
        </tr></table>`;
      }
    } else if (!hdr.hideAll && doc.the_thuc !== 'don_gian' && (showSo || showTopDate)) {
      headerHtml = `<table class="vb-nd-hdr"><tr>
        <td style="width:46%;text-align:center;">${showSo ? `<div style="font-size:13pt;">Số: ${esc(doc.so_vb || '...../.......')}</div>` : ''}${cvTrichYeuUnderSo}</td>
        <td style="width:54%;text-align:center;">${showTopDate ? `<div style="font-style:italic;font-size:13pt;">${dateLine}</div>` : ''}</td>
      </tr></table>`;
    }

    // Công văn (Mẫu 1.5 Phụ lục III NĐ 30): không in chữ "CÔNG VĂN" ở giữa; trích yếu đã đặt bên trái dưới Số
    // Văn bản có tên loại: Tên loại 14pt IN HOA đậm, Trích yếu 13–14pt đậm, gạch ngang dài 1/3–1/2 độ dài dòng chữ trích yếu đặt cân đối
    const titleHtml = (!isCongVan && (showTieuDe || (showTrichYeu && doc.trich_yeu)))
      ? `<div style="text-align:center;margin:12pt 0 10pt;">
          ${showTieuDe ? `<div style="font-weight:bold;font-size:14pt;text-transform:uppercase;line-height:1.3;">${esc(doc.tieu_de || 'VĂN BẢN')}</div>` : ''}
          ${(showTrichYeu && doc.trich_yeu) ? `<table align="center" cellspacing="0" cellpadding="0" style="margin:2pt auto 0;border-collapse:collapse;width:auto;">
            <tr><td colspan="3" style="font-weight:bold;font-size:13.5pt;line-height:1.3;padding:0 0 4pt;text-align:center;border:none;">${esc(doc.trich_yeu)}</td></tr>
            <tr><td style="width:29%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td><td style="width:42%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;border-top:0.75pt solid #000;">&nbsp;</td><td style="width:29%;height:1pt;font-size:1pt;line-height:1pt;padding:0;border:none;">&nbsp;</td></tr>
          </table>` : ''}
        </div>`
      : '';

    const kgLines = showKinhGui ? String(doc.kinh_gui || '').split('\n').map((s) => s.trim()).filter(Boolean) : [];
    let kgHtml = '';
    if (kgLines.length === 1) {
      kgHtml = `<p style="text-align:center;margin:8px 0 10px;text-indent:0;">Kính gửi: ${esc(kgLines[0])}</p>`;
    } else if (kgLines.length > 1) {
      kgHtml = `<table class="vb-kg-tbl" style="width:100%;border-collapse:collapse;margin:8px 0 10px;"><tr>
        <td style="width:24%;text-align:right;vertical-align:top;padding-right:8px;white-space:nowrap;border:none;">Kính gửi:</td>
        <td style="width:76%;text-align:left;vertical-align:top;border:none;">${kgLines.map((l) => `<div>- ${esc(l.replace(/^[-•]\s*/, ''))}</div>`).join('')}</td>
      </tr></table>`;
    }

    const ccLinesDoc = (doc && doc.inc_can_cu && doc.can_cu)
      ? String(doc.can_cu).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      : [];
    const canCuHtml = ccLinesDoc.length
      ? ccLinesDoc.map((ln, idxL) => {
          const isLast = idxL === ccLinesDoc.length - 1;
          const txt = /[;.,:]$/.test(ln) ? ln : (ln + (isLast ? (ccLinesDoc.length === 1 ? '.' : ',') : ';'));
          return `<p style="font-style:italic;text-indent:1.27cm;margin:0 0 3pt 0;text-align:justify;">${esc(txt)}</p>`;
        }).join('')
      : '';
    const bodyHtml = canCuHtml + bodyTextToNd30Html(getEffectiveDocBody(doc));

    // Nơi nhận chuẩn NĐ 30: chữ "Nơi nhận:" 12pt nghiêng đậm, các dòng dưới 11pt đứng
    const nnLines = showNoiNhan ? String(doc.noi_nhan || '').split('\n').map((s) => s.trim()).filter(Boolean) : [];
    const noiNhanHtml = nnLines.length
      ? `<div style="font-weight:bold;font-style:italic;font-size:12pt;line-height:1.3;">Nơi nhận:</div>${nnLines.map((l) => `<div style="font-size:11pt;line-height:1.32;">${esc(l)}</div>`).join('')}`
      : '';

    // Khối chữ ký tùy biến đa cột (1–5 cột, Trái → Giữa → Phải) giống ND30Sig
    const { cfg: sigCfg, items: signers } = showChuKy ? resolveDocSigners(doc) : { cfg: { showSub: false, showDate: false, gapRows: 5 }, items: [] };
    const gapPx = Math.max(44, (sigCfg.gapRows || 5) * 14);
    const rightMost = signers.length ? signers[signers.length - 1] : null;
    const renderOneSig = (it) => {
      const showSlotDate = ((doc.the_thuc === 'don_gian' && showNgay) || sigCfg.showDate) && it === rightMost;
      const titleHtmlLines = String(it.title || '').replace(/\r\n?/g, '\n').split(/\n|\s*\|\s*/).map((l) => esc(l.trim())).filter(Boolean).join('<br>');
      return `${showSlotDate ? `<div style="font-style:italic;font-size:13pt;margin-bottom:4pt;">${dateLine}</div>` : ''}
        <div style="font-weight:bold;font-size:13pt;text-transform:uppercase;line-height:1.3;">${titleHtmlLines}</div>
        ${it.sub ? `<div style="font-style:italic;font-size:13pt;margin-top:2pt;">${esc(it.sub)}</div>` : ''}
        <div class="nd-sig-space" style="height:${gapPx}px;"></div>
        ${it.name ? `<div style="font-weight:bold;font-size:13pt;">${esc(it.name)}</div>` : ''}`;
    };

    let footHtml = '';
    if (signers.length === 1 && signers[0].zone === 'right') {
      // Chuẩn NĐ 30 1 cột ký bên Phải: Nơi nhận nằm đối xứng bên Trái (44% / 56%)
      footHtml = `<table class="nd-sig" style="width:100%;border-collapse:collapse;margin-top:16px;page-break-inside:avoid;"><tr>
        <td style="width:44%;vertical-align:top;text-align:left;padding-right:8px;">${noiNhanHtml}</td>
        <td style="width:56%;vertical-align:top;text-align:center;">${renderOneSig(signers[0])}</td>
      </tr></table>`;
    } else if (signers.length >= 1) {
      const allAuto = signers.every((x) => x.pos === 'auto');
      let sigRowHtml = '';
      if (allAuto || signers.length >= 4) {
        const w = Math.floor(100 / signers.length);
        sigRowHtml = `<table class="nd-sig" style="width:100%;border-collapse:collapse;margin-top:16px;page-break-inside:avoid;"><tr>${signers.map((it) => `<td style="width:${w}%;vertical-align:top;text-align:center;padding:0 4px;">${renderOneSig(it)}</td>`).join('')}</tr></table>`;
      } else {
        const buckets = { left: [], center: [], right: [] };
        signers.forEach((it) => buckets[it.zone].push(it));
        const usedZones = ['left', 'center', 'right'].filter((z) => buckets[z].length > 0);
        if (usedZones.length === 2 && !buckets.center.length) {
          sigRowHtml = `<table class="nd-sig" style="width:100%;border-collapse:collapse;margin-top:16px;page-break-inside:avoid;"><tr>
            <td style="width:50%;vertical-align:top;text-align:center;padding:0 6px;">${buckets.left.map(renderOneSig).join('')}</td>
            <td style="width:50%;vertical-align:top;text-align:center;padding:0 6px;">${buckets.right.map(renderOneSig).join('')}</td>
          </tr></table>`;
        } else {
          const cols = ['left', 'center', 'right'].map((z) => {
            if (!buckets[z].length) return '<td style="width:33.3%;"></td>';
            if (buckets[z].length === 1) return `<td style="width:33.3%;vertical-align:top;text-align:center;padding:0 4px;">${renderOneSig(buckets[z][0])}</td>`;
            return `<td style="width:33.3%;vertical-align:top;text-align:center;padding:0 4px;"><table class="nd-sig" style="width:100%;border-collapse:collapse;"><tr>${buckets[z].map((it) => `<td style="vertical-align:top;text-align:center;padding:0 2px;">${renderOneSig(it)}</td>`).join('')}</tr></table></td>`;
          });
          sigRowHtml = `<table class="nd-sig" style="width:100%;border-collapse:collapse;margin-top:16px;page-break-inside:avoid;"><tr>${cols.join('')}</tr></table>`;
        }
      }
      footHtml = sigRowHtml + (noiNhanHtml ? `<div style="margin-top:14px;text-align:left;page-break-inside:avoid;">${noiNhanHtml}</div>` : '');
    } else if (noiNhanHtml || (doc.the_thuc === 'don_gian' && showNgay)) {
      footHtml = `<table class="nd-sig" style="width:100%;border-collapse:collapse;margin-top:16px;page-break-inside:avoid;"><tr>
        <td style="width:50%;vertical-align:top;text-align:left;">${noiNhanHtml}</td>
        <td style="width:50%;vertical-align:top;text-align:center;">${(doc.the_thuc === 'don_gian' && showNgay) ? `<div style="font-style:italic;font-size:12.5pt;">${dateLine}</div>` : ''}</td>
      </tr></table>`;
    }

    return headerHtml + titleHtml + kgHtml + bodyHtml + footHtml;
  }

  function resolveVbOrientForInner(innerHtml, orientOpt) {
    if (orientOpt === 'portrait' || orientOpt === 'landscape') return orientOpt;
    if (typeof window.ndDetectBestOrient === 'function') return window.ndDetectBestOrient(innerHtml).orient;
    return 'portrait';
  }

  function buildFullExportHtml(doc, isWord, orientOpt) {
    const probeInner = buildDocInnerHtml(doc);
    const title = esc(doc.tieu_de || 'VanBan');
    const effOrient = resolveVbOrientForInner(probeInner, orientOpt || (doc && doc.page_orient) || 'auto');
    const inner = effOrient === 'landscape' ? buildDocInnerHtml(Object.assign({}, doc, { _hdrMaxChars: 44 })) : probeInner;
    const pgSzWord = effOrient === 'landscape' ? '29.7cm 21cm' : '21cm 29.7cm';
    const printPageCss = `
      @page {
        size: A4 ${effOrient};
        margin: 20mm 15mm 20mm 30mm;
        @top-center { content: counter(page); font-family: 'Times New Roman', Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; }
      }
      @page :first {
        @top-center { content: none; }
      }
    `;
    const css = `
      html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { font-family: 'Times New Roman', Times, serif; font-size: 13pt; line-height: 1.42; color: #000; margin: 0; padding: 0; }
      p { margin: 6pt 0; text-align: justify; overflow-wrap: break-word; word-wrap: break-word; }
      table.vb-nd-hdr { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
      table.vb-nd-hdr td { vertical-align: top; text-align: center; padding: 0 4pt; }
      table.vb-tbl-md { width: 100%; border-collapse: collapse; margin: 8pt 0; font-size: 13pt; line-height: 1.28; }
      table.vb-tbl-md thead { display: table-header-group; }
      table.vb-tbl-md tr { page-break-inside: avoid; break-inside: avoid; }
      table.vb-tbl-md th, table.vb-tbl-md td { border: 0.75pt solid #000; mso-border-alt: solid windowtext .5pt; padding: 4pt 5pt; text-align: left; vertical-align: middle; }
      table.vb-tbl-md th { font-weight: bold; text-align: center; background: #f3f4f6; }
    `;
    if (isWord) {
      const wordHdrCss = `
        @page WordSection1 {
          size: ${pgSzWord};
          mso-page-orientation: ${effOrient};
          margin: 2cm 1.5cm 2cm 3cm;
          mso-header-margin: 1cm;
          mso-footer-margin: 1cm;
          mso-title-page: yes;
          mso-header: h1;
          mso-first-header: fh1;
        }
        div.WordSection1 { page: WordSection1; }
        div.mso-hdr-wrap { mso-element: header; display: none; }
        p.MsoHeader, div.MsoHeader { margin: 0; text-align: center; font-family: 'Times New Roman', Times, serif; font-size: 13pt; mso-bidi-font-size: 13.0pt; font-weight: normal; font-style: normal; color: #000; }
      `;
      const wordHdrEl = `<div style="mso-element:header" id="fh1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;">&nbsp;</p></div><div style="mso-element:header" id="h1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-begin"></span> PAGE <span style="mso-element:field-separator"></span></span><![endif]--><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;">2</span><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-end"></span></span><![endif]--></p></div>`;
      return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><title>${title}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DifferentFirstPageHeaderFooter/></w:WordDocument></xml><![endif]--><style>${wordHdrCss} ${css}</style></head><body><div class="WordSection1">${inner}</div><div class="mso-hdr-wrap">${wordHdrEl}</div></body></html>`;
    }
    return `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${title}</title><style>${printPageCss} ${css}</style></head><body>${inner}</body></html>`;
  }

  let vbZoomMode = 'fit'; // 'fit' | 'manual'
  let vbManualZoom = 1;

  function fitVbPreviewZoom() {
    const sc = $('vbPrevScroll'), stage = $('vbPrevStage'), sheet = $('vbPreviewA4');
    if (!sc || !stage || !sheet) return;
    const baseW = 794;
    const availW = Math.max(260, sc.clientWidth - 26);
    let scale = vbZoomMode === 'fit' ? (availW / baseW) : vbManualZoom;
    scale = Math.max(0.45, Math.min(1.6, scale));
    sheet.style.transform = `scale(${scale.toFixed(4)})`;
    const naturalH = Math.max(1123, sheet.scrollHeight || sheet.offsetHeight || 1123);
    stage.style.width = Math.round(baseW * scale) + 'px';
    stage.style.height = Math.round(naturalH * scale) + 'px';
    if ($('vbZoomLbl')) $('vbZoomLbl').textContent = Math.round(scale * 100) + '%';
    if ($('vbZoomFit')) $('vbZoomFit').classList.toggle('on', vbZoomMode === 'fit');
    if ($('vbZoom100')) $('vbZoom100').classList.toggle('on', vbZoomMode === 'manual' && Math.abs(vbManualZoom - 1) < 0.01);
  }

  function renderPreviewA4(skipStepRebuild) {
    try { renderPartTogglesUi(); } catch (e) { console.error('renderPartTogglesUi:', e); }
    try {
      if (typeof refreshVbStepperUi === 'function') refreshVbStepperUi(skipStepRebuild === true);
    } catch (e) { console.error('refreshVbStepperUi:', e); }
    const box = $('vbPreviewA4');
    if (!box) return;
    try {
      box.innerHTML = buildDocInnerHtml(collectComposeDoc());
    } catch (e) {
      box.innerHTML = `<div style="color:#b91c1c;font-family:system-ui,sans-serif;padding:12px;">⚠️ Lỗi hiển thị xem trước: ${esc(e && e.message ? e.message : e)}</div>`;
    }
    requestAnimationFrame(fitVbPreviewZoom);
  }

  // Biên bản bàn giao phép & điểm: dựng lại đúng mẫu từ bản chụp đã lưu
  function banGiaoHtml(doc) {
    const d = doc && doc.bangiao_data;
    if (!d || typeof window.ckHandoverHtml !== 'function') return '';
    return window.ckHandoverHtml(d.res, Object.assign({}, d.info, { org: d.org, ngayLap: d.ngayLap, soVb: d.soVb || (doc && doc.so_vb) || '', showSo: d.showSo !== false, showNoiNhan: d.showNoiNhan !== false }));
  }
  const banGiaoFileName = (doc) => `BienBan_BanGiao_${String(doc.bangiao_data.res.ten).replace(/\s+/g, '_')}_${doc.bangiao_data.res.nam}.docx`;

  function printBbhSyncedDoc(doc, orientPref) {
    if (!doc || !doc.bbh_data || typeof window.buildBbhNd30Html !== 'function') return false;
    const pref = orientPref || 'auto';
    const htmlStr = window.buildBbhNd30Html(doc.bbh_data, false, pref === 'landscape' ? 'landscape' : 'portrait');
    const ym = String(doc.bbh_data.thang || doc.ngay_vb || '').slice(0, 7).replace('-', '_');
    if (typeof window.ndOpenSmartPrint === 'function') {
      window.ndOpenSmartPrint(htmlStr, { orient: pref, paper: 'A4', title: doc.tieu_de || 'Biên bản họp khoa', fileName: `BienBan_HopKhoa_${ym || 'ND30'}.docx` });
      return true;
    }
    const win = window.open('', '_blank', 'width=1024,height=780');
    if (win && !win.closed) { win.document.open(); win.document.write(htmlStr); win.document.close(); }
    return true;
  }

  function exportBbhSyncedWord(doc, orientPref) {
    if (!doc || !doc.bbh_data || typeof window.buildBbhNd30Html !== 'function') return false;
    const pref = orientPref || 'auto';
    const effOrient = pref === 'landscape' ? 'landscape' : 'portrait';
    const htmlStr = window.buildBbhNd30Html(doc.bbh_data, true, effOrient);
    const ym = String(doc.bbh_data.thang || doc.ngay_vb || '').slice(0, 7).replace('-', '_');
    const fname = `BienBan_HopKhoa_${ym || 'ND30'}.docx`;
    if (typeof window.downloadHtmlAsDocx === 'function') {
      window.downloadHtmlAsDocx(htmlStr, fname, { landscape: effOrient === 'landscape' });
    } else say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng.', true);
    return true;
  }

  function printDoc(doc, orientPref) {
    const pref = orientPref || 'auto';
    if (doc && doc.bbh_data && printBbhSyncedDoc(doc, pref)) return;
    const htmlStr = banGiaoHtml(doc) || buildFullExportHtml(doc, false, pref);
    const slug = String((doc && doc.tieu_de) || 'VanBan').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'VanBan';
    const fname = `${slug}_${(doc && doc.ngay_vb) || todayStr()}.docx`;
    if (typeof window.ndOpenSmartPrint === 'function') {
      window.ndOpenSmartPrint(htmlStr, { orient: pref, paper: 'A4', title: (doc && doc.tieu_de) || 'Văn bản NĐ 30', fileName: fname });
      return;
    }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(htmlStr); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(() => { try { f.remove(); } catch (e) {} }, 60000); }, 280);
  }

  function exportWordDoc(doc, orientPref) {
    const pref = orientPref || 'auto';
    if (doc && doc.bbh_data && exportBbhSyncedWord(doc, pref)) return;
    const bg = banGiaoHtml(doc);
    if (bg && typeof window.downloadHtmlAsDocx === 'function') {
      window.downloadHtmlAsDocx(bg, banGiaoFileName(doc), { orient: 'portrait' });
      say('✅ Đã xuất biên bản bàn giao (.docx).', false);
      return;
    }
    if (pref === 'appendix_manual' && typeof window.ndOpenSmartPrint === 'function') {
      printDoc(doc, 'appendix_manual');
      say('✋ Chọn mục/bảng muốn tách Phụ lục rồi bấm "📝 Tải Word (.docx)" trên thanh xem trước!', false);
      return;
    }
    const isMulti = pref === 'mixed' || pref === 'appendix';
    const htmlStr = buildFullExportHtml(doc, true, isMulti ? 'portrait' : pref);
    const effOrient = isMulti ? 'portrait' : resolveVbOrientForInner(htmlStr, pref);
    const slug = String(doc.tieu_de || 'VanBan').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'VanBan';
    const fname = `${slug}_${doc.ngay_vb || todayStr()}.docx`;
    if (typeof window.downloadHtmlAsDocx === 'function') {
      window.downloadHtmlAsDocx(htmlStr, fname, isMulti ? { orient: pref } : { landscape: effOrient === 'landscape' });
      const lblM = pref === 'mixed' ? 'Hỗn hợp Dọc/Ngang' : (pref === 'appendix' ? 'Kèm Phụ lục đính kèm' : `A4 ${effOrient === 'landscape' ? 'ngang' : 'dọc'}`);
      say(`✅ Đã xuất tệp Word (.docx · ${lblM}) chuẩn Nghị định 30!`, false);
    } else say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng.', true);
  }

  function exportExcelDoc(doc) {
    // Ưu tiên dựng từ đúng HTML của bản xem in để giữ định dạng
    if (typeof window.ndHtmlToSheet === 'function' && window.XLSX && window.XLSX.CFB) {
      try {
        const html = buildFullExportHtml(doc, false, 'portrait');
        const land = typeof window.ndDetectBestOrient === 'function' && window.ndDetectBestOrient(html).orient === 'landscape';
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, window.ndHtmlToSheet(html), 'VanBan');
        const name = String((doc && doc.tieu_de) || 'VanBan').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60);
        window.ndWriteXlsx(wb, `${name}_${(doc && doc.ngay_vb) || todayStr()}.xlsx`, { landscape: land });
        say('✅ Đã xuất Excel theo định dạng bản xem in.');
        return;
      } catch (e) { console.warn('Xuất Excel theo xem in lỗi, dùng cách cũ:', e); }
    }
    if (typeof XLSX === 'undefined') { say('⚠️ Chưa tải được thư viện Excel (XLSX).', true); return; }
    const pt = (doc && doc.part_toggles && typeof doc.part_toggles === 'object') ? doc.part_toggles : {};
    const hm = (pt.hiddenMeta && typeof pt.hiddenMeta === 'object') ? pt.hiddenMeta : {};
    const hdr = resolveDocHeaderEffective(doc);
    const { dd, mm, yy } = fmtNd30DateParts(doc.ngay_vb);
    const aoa = [];
    const isCongVanXl = doc.the_thuc === 'cong_van' || (doc.the_thuc !== 'don_gian' && /^(công văn|cong van)$/i.test(String(doc.tieu_de || '').trim()));
    if (!hm.quoc_hieu && !hdr.hideAll) {
      if (hdr.layout !== 'qh_only') {
        if (hdr.orgParent || hdr.quocHieu) aoa.push([hdr.orgParent.toLocaleUpperCase('vi-VN'), '', '', hdr.quocHieu]);
        if (hdr.orgUnit || hdr.tieuNgu) aoa.push([hdr.orgUnit.toLocaleUpperCase('vi-VN'), '', '', hdr.tieuNgu]);
        const showXlDate = !hm.ngay_vb && hdr.showDateOverride !== false;
        if (!hm.so_vb || showXlDate) {
          aoa.push([(!hm.so_vb && doc.so_vb) ? ('Số: ' + doc.so_vb) : '', '', '', showXlDate ? `${hdr.orgPlace}, ngày ${dd} tháng ${mm} năm ${yy}` : '']);
        }
        if (isCongVanXl && !hm.trich_yeu && doc.trich_yeu) {
          const vv = /^v\/v\b/i.test(doc.trich_yeu) ? doc.trich_yeu : ('V/v ' + String(doc.trich_yeu).replace(/^về việc\s+/i, ''));
          aoa.push([vv]);
        }
      } else {
        if (hdr.quocHieu) aoa.push([hdr.quocHieu]);
        if (hdr.tieuNgu) aoa.push([hdr.tieuNgu]);
      }
      aoa.push([]);
    }
    if (!isCongVanXl) {
      if (!hm.tieu_de) aoa.push([(doc.tieu_de || 'VĂN BẢN').toUpperCase()]);
      if (!hm.trich_yeu && doc.trich_yeu) aoa.push([doc.trich_yeu]);
    }
    if (!hm.kinh_gui && doc.kinh_gui) {
      String(doc.kinh_gui).split('\n').map((s) => s.trim()).filter(Boolean).forEach((l, idx) => {
        aoa.push([idx === 0 ? ('Kính gửi: ' + l) : ('   ' + l)]);
      });
    }
    aoa.push([]);
    const lines = String(getEffectiveDocBody(doc) || '').replace(/\r\n?/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const tr = lines[i].trim();
      if (!tr) { aoa.push([]); continue; }
      if (tr.startsWith('|') && tr.endsWith('|') && tr.split('|').length >= 3) {
        const cells = tr.slice(1, -1).split('|').map((c) => c.trim());
        if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
        aoa.push(cells);
      } else {
        aoa.push([tr]);
      }
    }
    aoa.push([]);
    if (!hm.chu_ky) {
      const { cfg: sCfg, items: sItems } = resolveDocSigners(doc);
      if (sItems.length) {
        const titleRow = [], subRow = [], nameRow = [];
        if (sItems.length === 1 && sItems[0].zone === 'right') {
          titleRow.push('', '', '', sItems[0].title || '');
          subRow.push('', '', '', sItems[0].sub || '');
          nameRow.push('', '', '', sItems[0].name || '');
        } else {
          sItems.forEach((it) => { titleRow.push(it.title || ''); subRow.push(it.sub || ''); nameRow.push(it.name || ''); });
        }
        aoa.push(titleRow);
        if (sCfg.showSub && subRow.some(Boolean)) aoa.push(subRow);
        aoa.push([]); aoa.push([]); aoa.push([]);
        if (nameRow.some(Boolean)) aoa.push(nameRow);
      }
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const maxCols = aoa.reduce((m, r) => Math.max(m, r.length), 1);
    ws['!cols'] = Array.from({ length: maxCols }, (_, ci) => ({ wch: ci === 0 ? 34 : 20 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'VanBan');
    const slug = String(doc.tieu_de || 'VanBan').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'VanBan';
    XLSX.writeFile(wb, `${slug}_${doc.ngay_vb || todayStr()}.xlsx`);
    say('✅ Đã xuất tệp Excel (.xlsx)!', false);
  }

  // ---- Render chọn mẫu (Tab 1) & danh sách mẫu (Tab 2) ----
  function renderPickTplDropdown() {
    const sel = $('vbPickTpl'), grp = $('vbPickGroup')?.value || '';
    if (!sel) return;
    const curVal = sel.value || (activeTpl ? activeTpl.id : '');
    const filtered = templates.filter((t) => !grp || t.nhom === grp);
    sel.innerHTML = '<option value="">— Chọn mẫu văn bản (' + filtered.length + ' mẫu) —</option>'
      + filtered.map((t) => `<option value="${esc(t.id)}">[${esc(t.nhom)}] ${esc(t.ten)}</option>`).join('');
    if (curVal && filtered.some((t) => t.id === curVal)) sel.value = curVal;
  }

  function renderTemplateManagerList() {
    const box = $('vbTplListBox'); if (!box) return;
    const q = ($('vbTplSearch')?.value || '').trim().toLowerCase();
    const grp = $('vbTplFilterNhom')?.value || '';
    const editingId = $('vbTplId')?.value || '';
    const list = templates.filter((t) => {
      if (grp && t.nhom !== grp) return false;
      if (q && !(`${t.ten} ${t.nhom} ${t.tieu_de} ${t.trich_yeu}`.toLowerCase().includes(q))) return false;
      return true;
    });
    if ($('vbTplCount')) $('vbTplCount').textContent = String(templates.length);
    if (typeof renderTplCatPills === 'function') renderTplCatPills();
    if (!list.length) {
      box.innerHTML = '<div style="text-align:center;padding:18px;color:#64748b;font-size:.8rem;">Chưa có mẫu văn bản phù hợp. Bấm <b>➕ Tạo mẫu mới</b> để tạo!</div>';
      return;
    }
    const byGrp = new Map();
    list.forEach((t) => {
      const g = t.nhom || 'Khác';
      if (!byGrp.has(g)) byGrp.set(g, []);
      byGrp.get(g).push(t);
    });
    const order = [...GROUPS_DEF.filter((g) => byGrp.has(g)), ...[...byGrp.keys()].filter((g) => !GROUPS_DEF.includes(g))];
    box.innerHTML = order.map((g) => {
      const items = byGrp.get(g) || [];
      const inner = items.map((t) => {
        const canModify = canEditVb && (isAdminVb || (t.boi_user && t.boi_user.toLowerCase() === myUserVb.toLowerCase()));
        return `<div class="vb-tpl-item${t.id === editingId ? ' active' : ''}" data-tpl-id="${esc(t.id)}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
            <b style="font-size:.8rem;color:#0f172a;">${esc(t.ten)}</b>
          </div>
          <div style="font-size:.7rem;color:#475569;">${esc(t.tieu_de)}${t.so_mau ? ' · ' + esc(t.so_mau) : ''}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:3px;">
            <button type="button" class="vb-sbtn pri" data-act="use" data-id="${esc(t.id)}">📝 Dùng soạn</button>
            ${canEditVb ? `<button type="button" class="vb-sbtn" data-act="dup" data-id="${esc(t.id)}">📋 Nhân bản</button>` : ''}
            ${canModify ? `<button type="button" class="vb-sbtn blu" data-act="edit" data-id="${esc(t.id)}">✏️ Sửa</button>` : ''}
            ${canModify ? `<button type="button" class="vb-sbtn del" data-act="del" data-id="${esc(t.id)}">🗑️</button>` : ''}
          </div>
        </div>`;
      }).join('');
      return `<details class="vb-grp-acc" open style="margin-bottom:6px;">
        <summary style="padding:6px 9px;font-size:.77rem;"><span class="vb-acc-chev">▾</span><span>📁 ${esc(g)}</span><span class="vb-grp-cnt">${items.length}</span></summary>
        <div style="padding:6px;display:flex;flex-direction:column;gap:6px;background:#f8fafc;">${inner}</div>
      </details>`;
    }).join('');
  }

  function fillTplForm(tpl, isDuplicate) {
    const t = tpl || {};
    $('vbTplId').value = (!isDuplicate && t.id) ? t.id : '';
    $('vbTplTen').value = isDuplicate ? ((t.ten || 'Mẫu văn bản') + ' (Bản sao)') : (t.ten || '');
    $('vbTplNhom').value = t.nhom || 'Tờ trình';
    $('vbTplTheThuc').value = normTheThuc(t.the_thuc);
    $('vbTplThuTu').value = String(t.thu_tu || 100);
    $('vbTplSoMau').value = t.so_mau || '';
    $('vbTplTieuDe').value = t.tieu_de || '';
    $('vbTplTrichYeu').value = t.trich_yeu || '';
    $('vbTplKinhGui').value = t.kinh_gui || '';
    $('vbTplNoiDung').value = t.noi_dung || '';
    $('vbTplNoiNhan').value = t.noi_nhan || '- Như trên;\n- Lưu: Khoa Cấp cứu.';
    $('vbTplChucDanhKy').value = t.chuc_danh_ky || 'PHỤ TRÁCH KHOA';
    $('vbTplNguoiKy').value = t.nguoi_ky || '';
    const hc = (t.header_cfg && typeof t.header_cfg === 'object') ? t.header_cfg : null;
    activeTplFileHeader = (hc && hc.file_header && typeof hc.file_header === 'object') ? Object.assign({}, hc.file_header) : null;
    const tMode = normHeaderMode(hc && hc.mode);
    if ($('vbTplHeaderMode')) $('vbTplHeaderMode').value = tMode;
    if ($('vbTplOrgParent')) $('vbTplOrgParent').value = (hc && hc.org_parent) || '';
    if ($('vbTplOrgUnit')) $('vbTplOrgUnit').value = (hc && hc.org_unit) || '';
    if ($('vbTplOrgPlace')) $('vbTplOrgPlace').value = (hc && hc.org_place) || '';
    if ($('vbTplQuocHieu')) $('vbTplQuocHieu').value = (hc && hc.quoc_hieu !== undefined) ? hc.quoc_hieu : '';
    if ($('vbTplTieuNgu')) $('vbTplTieuNgu').value = (hc && hc.tieu_ngu !== undefined) ? hc.tieu_ngu : '';
    if ($('vbTplHeaderFields')) $('vbTplHeaderFields').style.display = (tMode === 'custom' || tMode === 'file') ? 'grid' : 'none';
    const isEdit = !!($('vbTplId').value);
    $('vbTplFormTitle').textContent = isEdit ? ('✏️ Đang sửa mẫu: ' + t.ten) : (isDuplicate ? '📋 Nhân bản thành mẫu mới' : '➕ Thêm mẫu văn bản mới');
    $('vbBtnTplDel').style.display = (isEdit && canEditVb) ? '' : 'none';
    renderTemplateManagerList();
    updateTplSectionsPreview();
  }

  function insertAtCursor(el, snippet) {
    if (!el) return;
    const s = el.selectionStart || 0, e = el.selectionEnd || 0;
    const v = el.value || '';
    el.value = v.slice(0, s) + snippet + v.slice(e);
    el.focus();
    const pos = s + snippet.length;
    el.setSelectionRange(pos, pos);
  }

  // ---- Render văn bản đã soạn (Tab 3: Xếp theo Nhóm xổ ra + Lọc ngày/tháng/nhóm/định dạng) ----
  let vbArchGrouped = true;
  const vbArchOpenState = {};

  function getDocFmtKey(d) {
    const dt = (d && d.data) || {};
    const f = String(dt.source_format || 'word').toLowerCase();
    const ext = String(dt.orig_ext || '').toLowerCase();
    if (f === 'excel' || ['xlsx', 'xls', 'csv'].includes(ext)) return 'excel';
    if (f === 'pdf' || ext === 'pdf') return 'pdf';
    if (f === 'word' || f === 'doc' || ['docx', 'doc'].includes(ext)) return 'word';
    return 'other';
  }

  function fmtBadgeHtml(d) {
    const dt = (d && d.data) || {};
    const fk = getDocFmtKey(d);
    const extUp = (dt.orig_ext || (fk === 'excel' ? 'XLSX' : (fk === 'pdf' ? 'PDF' : 'DOC'))).toUpperCase();
    if (fk === 'excel') return `<span class="vb-arch-badge-fmt xl">📊 ${esc(extUp)}</span>`;
    if (fk === 'pdf') return `<span class="vb-arch-badge-fmt" style="background:#fee2e2;color:#b91c1c;">📕 PDF</span>`;
    if (fk === 'word') return `<span class="vb-arch-badge-fmt doc">📄 ${esc(extUp)}</span>`;
    return `<span class="vb-arch-badge-fmt" style="background:#f1f5f9;color:#334155;">📝 ${esc(extUp)}</span>`;
  }

  function renderArchCatPills(baseList) {
    const box = $('vbArchCatPills'); if (!box) return;
    const cur = $('vbArchFilterNhom')?.value || '';
    const counts = {};
    (baseList || savedDocs).forEach((d) => { const g = d.nhom || 'Khác'; counts[g] = (counts[g] || 0) + 1; });
    const allGroups = [...GROUPS_DEF.filter((g) => counts[g] > 0), ...Object.keys(counts).filter((g) => !GROUPS_DEF.includes(g))];
    box.innerHTML = `<button type="button" class="vb-cat-pill${!cur ? ' on' : ''}" data-acat="">Tất cả (${(baseList || savedDocs).length})</button>`
      + allGroups.map((g) => `<button type="button" class="vb-cat-pill${cur === g ? ' on' : ''}" data-acat="${esc(g)}">${esc(g)} (${counts[g]})</button>`).join('');
  }

  function renderArchiveList() {
    const wrap = $('vbArchListContainer'); if (!wrap) return;
    if ($('vbArchCount')) $('vbArchCount').textContent = String(savedDocs.length);
    renderSavedDocQuickSelect();
    const q = ($('vbArchSearch')?.value || '').trim().toLowerCase();
    const grp = $('vbArchFilterNhom')?.value || '';
    const fmt = $('vbArchFilterFmt')?.value || '';
    const mo = ($('vbArchFilterMonth')?.value || '').trim();
    const dFrom = ($('vbArchDateFrom')?.value || '').trim();
    const dTo = ($('vbArchDateTo')?.value || '').trim();

    const baseFiltered = savedDocs.filter((d) => {
      const dt = (d && d.data) || {};
      const ngay = String(d.ngay_vb || '').slice(0, 10);
      if (mo && !ngay.startsWith(mo)) return false;
      if (dFrom && ngay && ngay < dFrom) return false;
      if (dTo && ngay && ngay > dTo) return false;
      if (fmt === 'draft') { if (!dt.is_draft) return false; }
      else if (fmt === 'official') { if (dt.is_draft) return false; }
      else if (fmt && getDocFmtKey(d) !== fmt) return false;
      if (q && !(`${d.so_vb} ${d.tieu_de} ${d.trich_yeu} ${d.boi} ${d.nhom} ${dt.orig_name || ''}`.toLowerCase().includes(q))) return false;
      return true;
    });
    renderArchCatPills(baseFiltered);

    const list = grp ? baseFiltered.filter((d) => (d.nhom || 'Khác') === grp) : baseFiltered;
    if (!list.length) {
      wrap.innerHTML = '<div style="text-align:center;padding:28px 16px;color:#64748b;background:#fff;border:1px solid #cbd5e1;border-radius:9px;font-size:.83rem;">📂 Không có văn bản nào khớp bộ lọc hiện tại.<br><span style="font-size:.74rem;">Bấm <b>📥 Đưa file lên (Excel / Word / PDF)</b> ở phía trên hoặc <b>↺ Xóa lọc</b> để xem tất cả.</span></div>';
      return;
    }

    const fmtD = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s || '');
    const allGroupOpts = [...new Set([...GROUPS_DEF, ...savedDocs.map((x) => x.nhom || 'Khác')])];
    const renderRow = (d) => {
      const dt = (d && d.data) || {};
      const canModify = canEditVb && (isAdminVb || !d.boi_user || d.boi_user.toLowerCase() === myUserVb.toLowerCase());
      const isDrive = dt.file_storage === 'gdrive' && !!dt.drive_file_id;
      const draftBadge = dt.is_draft ? '<span class="vb-orig-tag" style="background:#fef3c7;color:#92400e;border-color:#fcd34d;" title="Văn bản đang lưu nháp — mở lên soạn tiếp rồi bấm Lưu văn bản D1 để hoàn tất">📝 Nháp</span>' : '';
      const bbhBadge = dt.source_bbh_id ? '<span class="vb-orig-tag" style="background:#dbeafe;color:#1e40af;border-color:#93c5fd;" title="Tự động đồng bộ từ Biên bản họp khoa">📑 Họp khoa</span>' : '';
      const origBadge = dt.has_orig_file
        ? (isDrive
            ? (dt.drive_url
                ? `<a href="${escAttr(dt.drive_url)}" target="_blank" rel="noopener" class="vb-orig-tag" style="background:#e0f2fe;color:#0369a1;border-color:#7dd3fc;text-decoration:none;" title="Tệp > 1 MB đang lưu trên Google Drive (0 byte trên D1) — bấm mở trên Drive">☁️ Drive</a>`
                : `<span class="vb-orig-tag" style="background:#e0f2fe;color:#0369a1;border-color:#7dd3fc;" title="Tệp > 1 MB đang lưu trên Google Drive (0 byte trên D1)">☁️ Drive</span>`)
            : `<span class="vb-orig-tag" title="Lưu nguyên tệp gốc trên D1: ${escAttr(dt.orig_name || '')}">📎 File gốc</span>`)
        : '';
      const ndBadge = dt.is_nd30_normalized ? `<span class="vb-nd-tag">⚖️ NĐ 30</span>` : '';
      const grpCell = canModify
        ? `<select class="vb-row-grp" data-move-id="${esc(d.id)}" title="Đổi nhóm văn bản này">${allGroupOpts.map((g) => `<option value="${esc(g)}"${g === (d.nhom || 'Khác') ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>`
        : `<span class="vb-tpl-badge">${esc(d.nhom || 'Khác')}</span>`;
      return `<tr>
        <td style="white-space:nowrap;font-weight:700;">${esc(fmtD(d.ngay_vb))}</td>
        <td style="white-space:nowrap;">${fmtBadgeHtml(d)}${bbhBadge}${draftBadge}${origBadge}${ndBadge}${d.so_vb ? `<div style="margin-top:2px;"><code>${esc(d.so_vb)}</code></div>` : ''}</td>
        <td>
          <a href="#" class="vb-doc-link" data-dact="view" data-id="${esc(d.id)}">${esc(d.tieu_de)}</a>
          ${dt.orig_name ? `<div style="font-size:.69rem;color:#0f766e;margin-top:1px;">📄 ${esc(dt.orig_name)}${dt.orig_size ? ' (' + (dt.orig_size >= 1048576 ? (dt.orig_size / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(dt.orig_size / 1024)) + ' KB') + ')' : ''}</div>` : ''}
          ${d.trich_yeu ? `<div style="font-size:.72rem;color:#475569;margin-top:1px;">${esc(d.trich_yeu)}</div>` : ''}
        </td>
        <td>${grpCell}</td>
        <td style="font-size:.71rem;color:#475569;">${esc(d.boi || '')}<br><span>${esc(d.cap_nhat || '')}</span></td>
        <td style="white-space:nowrap;">
          <button type="button" class="vb-sbtn pri" data-dact="view" data-id="${esc(d.id)}" title="Mở xem đúng định dạng file gốc (Excel/Word/PDF) + Nút chuẩn hóa NĐ 30">👁️ Xem file</button>
          <button type="button" class="vb-sbtn blu" data-dact="nd30" data-id="${esc(d.id)}" title="Xem &amp; chuẩn hóa theo Nghị định 30/2020/NĐ-CP">⚖️ NĐ 30</button>
          <button type="button" class="vb-sbtn" data-dact="open" data-id="${esc(d.id)}" title="Mở lên khung soạn thảo">✏️</button>
          <button type="button" class="vb-sbtn" data-dact="download" data-id="${esc(d.id)}" title="Tải đúng file gốc (hoặc xuất Word/Excel)">⬇️</button>
          <button type="button" class="vb-sbtn" data-dact="print" data-id="${esc(d.id)}" title="In văn bản">🖨️</button>
          ${canModify ? `<button type="button" class="vb-sbtn del" data-dact="del" data-id="${esc(d.id)}" title="Xóa">🗑️</button>` : ''}
        </td>
      </tr>`;
    };

    const tblHead = `<thead><tr>
      <th style="width:86px;">Ngày VB</th>
      <th style="width:138px;">Loại file / Số</th>
      <th>Tiêu đề &amp; Tệp gốc</th>
      <th style="width:138px;">Xếp nhóm</th>
      <th style="width:130px;">Người lưu</th>
      <th style="width:248px;">Thao tác</th>
    </tr></thead>`;

    if (!vbArchGrouped) {
      wrap.innerHTML = `<div style="border:1px solid #cbd5e1;border-radius:9px;background:#fff;overflow:auto;"><table class="vb-arch-tbl">${tblHead}<tbody>${list.map(renderRow).join('')}</tbody></table></div>`;
      return;
    }

    const byGrp = new Map();
    list.forEach((d) => {
      const g = d.nhom || 'Khác';
      if (!byGrp.has(g)) byGrp.set(g, []);
      byGrp.get(g).push(d);
    });
    const order = [...GROUPS_DEF.filter((g) => byGrp.has(g)), ...[...byGrp.keys()].filter((g) => !GROUPS_DEF.includes(g))];

    wrap.innerHTML = order.map((g) => {
      const items = byGrp.get(g) || [];
      const xlCnt = items.filter((x) => getDocFmtKey(x) === 'excel').length;
      const wdCnt = items.filter((x) => getDocFmtKey(x) === 'word').length;
      const pdfCnt = items.filter((x) => getDocFmtKey(x) === 'pdf').length;
      const subParts = [];
      if (xlCnt) subParts.push(`📊 ${xlCnt} Excel`);
      if (wdCnt) subParts.push(`📄 ${wdCnt} Word`);
      if (pdfCnt) subParts.push(`📕 ${pdfCnt} PDF`);
      const isOpen = vbArchOpenState[g] !== false;
      return `<details class="vb-grp-acc" data-grp="${escAttr(g)}"${isOpen ? ' open' : ''}>
        <summary>
          <span class="vb-acc-chev">▾</span>
          <span>📁 ${esc(g)}</span>
          <span class="vb-grp-cnt">${items.length} văn bản</span>
          <span class="vb-grp-sub">${subParts.join(' · ')}</span>
        </summary>
        <div style="overflow-x:auto;"><table class="vb-arch-tbl">${tblHead}<tbody>${items.map(renderRow).join('')}</tbody></table></div>
      </details>`;
    }).join('');
  }

  function docRecordToObj(r) {
    const dt = (r && r.data && typeof r.data === 'object') ? r.data : {};
    return {
      id: r.id || '',
      mau_id: r.mau_id || '',
      nhom: r.nhom || 'Khác',
      so_vb: r.so_vb || '',
      ngay_vb: r.ngay_vb || todayStr(),
      tieu_de: r.tieu_de || '',
      trich_yeu: r.trich_yeu || '',
      the_thuc: dt.the_thuc || 'nd30',
      org_parent: dt.org_parent || '',
      org_unit: dt.org_unit || '',
      org_place: dt.org_place || '',
      header_mode: normHeaderMode(dt.header_mode || 'default'),
      hdr_quoc_hieu: dt.hdr_quoc_hieu,
      hdr_tieu_ngu: dt.hdr_tieu_ngu,
      hdr_show_date: dt.hdr_show_date !== undefined ? dt.hdr_show_date : null,
      file_header: (dt.file_header && typeof dt.file_header === 'object') ? dt.file_header : null,
      kinh_gui: dt.kinh_gui || '',
      inc_can_cu: dt.inc_can_cu !== undefined ? !!dt.inc_can_cu : false,
      can_cu: dt.can_cu || '',
      noi_dung: dt.noi_dung || '',
      noi_nhan: dt.noi_nhan || '',
      chuc_danh_ky: dt.chuc_danh_ky || '',
      nguoi_ky: dt.nguoi_ky || '',
      vars: dt.vars || {},
      part_toggles: (dt.part_toggles && typeof dt.part_toggles === 'object') ? dt.part_toggles : { hiddenMeta: {}, hiddenSecs: {}, autoRenumber: true },
      sig_cfg: (dt.sig_cfg && typeof dt.sig_cfg === 'object') ? dt.sig_cfg : null,
      source_format: dt.source_format || 'word',
      orig_name: dt.orig_name || '',
      orig_ext: dt.orig_ext || '',
      orig_mime: dt.orig_mime || '',
      orig_size: dt.orig_size || 0,
      has_orig_file: !!dt.has_orig_file,
      file_storage: dt.file_storage || 'd1',
      drive_file_id: dt.drive_file_id || '',
      drive_url: dt.drive_url || '',
      is_nd30_normalized: !!dt.is_nd30_normalized,
      is_draft: !!dt.is_draft,
      source_bbh_id: dt.source_bbh_id || '',
      bangiao_data: (dt.bangiao_data && typeof dt.bangiao_data === 'object') ? dt.bangiao_data : null,
      bbh_data: (dt.bbh_data && typeof dt.bbh_data === 'object') ? dt.bbh_data : null,
      ten_mau: dt.ten_mau || '',
    };
  }

  function openSavedDocInCompose(r, asCopy) {
    const d = docRecordToObj(r);
    activeTpl = templates.find((t) => t.id === d.mau_id) || null;
    if ($('vbPickTpl')) $('vbPickTpl').value = activeTpl ? activeTpl.id : '';
    $('vbDocId').value = asCopy ? '' : d.id;
    $('vbEditModeTag').textContent = asCopy ? ('Nhân bản từ: ' + d.tieu_de) : ((d.is_draft ? '📝 Đang sửa bản nháp' : 'Đang sửa văn bản đã lưu') + (d.so_vb ? ' · ' + d.so_vb : ''));
    $('vbDocNhom').value = d.nhom || 'Khác';
    $('vbDocTheThuc').value = normTheThuc(d.the_thuc);
    applyHeaderCfgToCompose(d, d.file_header);
    if (typeof resetVbAiEditUi === 'function') resetVbAiEditUi();
    if ($('vbDocSourceFmt')) $('vbDocSourceFmt').value = (d.source_format === 'excel' || d.source_format === 'doc') ? d.source_format : 'word';
    $('vbDocSo').value = asCopy ? '' : d.so_vb;
    if (asCopy && d.so_vb && normTheThuc(d.the_thuc) !== 'don_gian') {
      setTimeout(() => queryVbNumbering({ applyNext: true, asNew: true, soMau: d.so_vb }), 60);
    } else {
      setTimeout(() => scheduleVbSoCheck(80), 60);
    }
    $('vbDocNgay').value = asCopy ? todayStr() : (d.ngay_vb || todayStr());
    $('vbDocTieuDe').value = d.tieu_de;
    $('vbDocTrichYeu').value = d.trich_yeu;
    $('vbDocKinhGui').value = d.kinh_gui;
    $('vbDocNoiDung').value = d.noi_dung;
    if ($('vbDocIncCanCu') && $('vbDocCanCu')) {
      const sugS = suggestVbCanCuForDoc(d);
      $('vbDocIncCanCu').checked = d.inc_can_cu !== undefined ? !!d.inc_can_cu : false;
      $('vbDocCanCu').value = (d.can_cu !== undefined && String(d.can_cu).trim()) ? d.can_cu : sugS.text;
      syncVbCanCuUi(sugS);
    }
    renderSavedDocQuickSelect(asCopy ? '' : d.id);
    $('vbDocNoiNhan').value = d.noi_nhan;
    $('vbDocChucDanhKy').value = d.chuc_danh_ky;
    $('vbDocNguoiKy').value = d.nguoi_ky;
    if (window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
      window.ND30Sig.setState('vanban', d.sig_cfg || buildSigCfgFromTemplate(d, d.ngay_vb), true);
    }
    varValues = Object.assign({}, d.vars || {});
    const pt = (d.part_toggles && typeof d.part_toggles === 'object') ? d.part_toggles : {};
    hiddenMetaParts = Object.assign({}, pt.hiddenMeta || {});
    hiddenSecParts = Object.assign({}, pt.hiddenSecs || {});
    autoRenumberOn = pt.autoRenumber !== false;
    renderVarsForm(activeTpl);
    vbStepIdx = 0;
    renderPreviewA4();
    markVbBaseline(asCopy ? true : !!d.is_draft);
    switchVbTab('compose');
  }

  function switchVbTab(name) {
    document.querySelectorAll('#vanBanModal .vb-tab').forEach((b) => b.classList.toggle('on', b.dataset.vbTab === name));
    ['compose', 'templates', 'archive'].forEach((k) => {
      const p = $('vbPane' + k.charAt(0).toUpperCase() + k.slice(1));
      if (p) p.classList.toggle('on', k === name);
    });
    if (name === 'compose') requestAnimationFrame(fitVbPreviewZoom);
  }

  function applyReadOnlyUi() {
    ['vbBtnSaveDoc', 'vbBtnSaveAsNew', 'vbStepQuickSave', 'vbStepQuickSaveAsNew', 'vbBtnSaveDraft', 'vbBtnQuickNewTpl', 'vbBtnQuickImportWE', 'vbBtnOpenTplMgr', 'vbBtnNewTplForm', 'vbBtnTplSave', 'vbBtnTplDel', 'vbBtnTplImport', 'vbTplDropZone', 'vbBtnDocNormalizeNd30', 'vbStepQuickDraft', 'vbStepQuickSave', 'vbStepAddTopBtn'].forEach((id) => {
      const el = $(id);
      if (el) el.style.display = canEditVb ? '' : 'none';
    });
    ['vbAiEditorCard', 'vbvBtnAiEdit'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('vb-ro-hidden', !canEditVb);
    });
  }

  async function refreshAllVbData(keepCompose) {
    say('⏳ Đang tải danh mục văn bản từ Cloudflare D1...', false);
    const [rTpl, rDoc] = await Promise.all([
      apiFetch('POST', 'vb_mau_list', { user: loggedUser, token: loggedToken }),
      apiFetch('POST', 'vb_soan_list', { user: loggedUser, token: loggedToken }),
    ]);
    if (!rTpl || !rTpl.success) {
      say('⚠️ ' + ((rTpl && rTpl.message) || 'Không tải được danh mục văn bản.'), true);
      return false;
    }
    templates = Array.isArray(rTpl.list) ? rTpl.list : [];
    savedDocs = (rDoc && rDoc.success && Array.isArray(rDoc.list)) ? rDoc.list : [];
    canEditVb = rTpl.canEdit !== false;
    isAdminVb = !!rTpl.isAdmin;
    myUserVb = rTpl.user || loggedUser || '';
    myActorNameVb = rTpl.actorName || '';
    populateGroupSelects(rTpl.groups);
    applyReadOnlyUi();
    renderPickTplDropdown();
    renderTemplateManagerList();
    renderArchiveList();
    if (rDoc && typeof rDoc.gdriveReady === 'boolean') vbGdriveConfigured = rDoc.gdriveReady;
      refreshVbDriveBanner(!!(rDoc && rDoc.gdriveReady));
    if (!keepCompose && !activeTpl && templates.length) {
      if ($('vbPickTpl')) $('vbPickTpl').value = templates[0].id;
      loadTemplateIntoCompose(templates[0], false);
    } else {
      renderPreviewA4();
    }
    say(canEditVb ? `✅ Đã tải ${templates.length} mẫu văn bản · ${savedDocs.length} văn bản đã soạn.` : `👁️ Chế độ chỉ xem (${templates.length} mẫu · ${savedDocs.length} văn bản).`, false);
    return true;
  }

  async function openVanBanModal() {
    if (!isLoggedIn()) {
      const t = $('loginModalTitle'); if (t) t.textContent = '👤 Đăng nhập để dùng Danh mục văn bản';
      if ($('lgMsg')) { $('lgMsg').style.color = '#0369a1'; $('lgMsg').textContent = 'Vui lòng đăng nhập tài khoản để soạn & quản lý mẫu văn bản.'; }
      if ($('loginModal')) $('loginModal').style.display = 'flex';
      return;
    }
    if (!hasPerm('van_ban')) {
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền Danh mục văn bản. Liên hệ Admin để được cấp quyền.');
      return;
    }
    if (!$('vbDocNgay').value) $('vbDocNgay').value = todayStr();
    $('vanBanModal').style.display = 'flex';
    if (window.ND30Sig && typeof window.ND30Sig.mount === 'function') {
      window.ND30Sig.mount('vanban', 'vbSigHost');
      window.ND30Sig.onChange('vanban', renderPreviewA4);
    }
    switchVbTab('compose');
    await refreshAllVbData(!!$('vbDocNoiDung')?.value);
    refreshVbAutoDraftBar();
  }
  window.openVanBanModal = openVanBanModal;
  window.refreshVanBanArchiveQuietly = () => {
    if (savedDocs.length || $('vanBanModal')?.style.display === 'flex') {
      refreshAllVbData(true).catch(() => {});
    }
  };
  window.getVbComposeTextForAi = () => {
    const d = collectComposeDoc();
    return { title: d.tieu_de || 'Văn bản đang soạn', text: `Tiêu đề: ${d.tieu_de}\nSố: ${d.so_vb}\nNgày: ${d.ngay_vb}\nTrích yếu: ${d.trich_yeu}\nKính gửi: ${d.kinh_gui}\n\n${getEffectiveDocBody(d)}` };
  };
  window.getVbViewerTextForAi = () => {
    if (!viewerState || !viewerState.doc) return null;
    const d = viewerState.doc;
    const txt = isViewerExcel() ? sheetsToMarkdownSummary(viewerState.file.sheets) : (d.noi_dung || '');
    return { docId: d.id || '', title: d.tieu_de || d.orig_name || 'Tài liệu đang xem', text: `Tiêu đề: ${d.tieu_de}\nNhóm: ${d.nhom}\nSố: ${d.so_vb}\nNgày: ${d.ngay_vb}\nTrích yếu: ${d.trich_yeu}\n\n${txt}` };
  };

  // ---- Gắn sự kiện ----
  $('btnShowVanBan')?.addEventListener('click', openVanBanModal);
  $('vbBtnClose')?.addEventListener('click', () => {
    const savedLocal = persistVbLocalDraftNow();
    if (savedLocal) {
      if (canEditVb && isLoggedIn() && (vbCurrentIsDraft || !$('vbDocId')?.value)) {
        syncVbCloudDraftQuietly();
      }
      showToast('📝 Đã tự động lưu nháp văn bản đang soạn.', 'info', 2600);
    }
    $('vanBanModal').style.display = 'none';
  });
  $('vbPaneCompose')?.addEventListener('input', scheduleVbAutoDraft);
  $('vbPaneCompose')?.addEventListener('change', scheduleVbAutoDraft);
  $('vbBtnRestoreDraft')?.addEventListener('click', () => {
    const dr = readVbLocalDraft();
    if (dr) restoreVbLocalDraft(dr);
  });
  $('vbBtnDiscardDraft')?.addEventListener('click', () => {
    clearVbLocalDraft();
    setVbAutoDraftTag('', false);
    say('Đã bỏ bản nháp cục bộ.', false);
  });
  window.addEventListener('beforeunload', () => {
    if ($('vanBanModal')?.style.display === 'flex') persistVbLocalDraftNow();
  });
  $('vbZoomFit')?.addEventListener('click', () => { vbZoomMode = 'fit'; fitVbPreviewZoom(); });
  $('vbZoom100')?.addEventListener('click', () => { vbZoomMode = 'manual'; vbManualZoom = 1; fitVbPreviewZoom(); });
  $('vbZoomIn')?.addEventListener('click', () => {
    const sc = $('vbPrevScroll');
    const cur = vbZoomMode === 'fit' ? (sc ? Math.max(0.45, Math.min(1.6, (sc.clientWidth - 26) / 794)) : 1) : vbManualZoom;
    vbZoomMode = 'manual';
    vbManualZoom = Math.min(1.6, Math.round((cur + 0.1) * 10) / 10);
    fitVbPreviewZoom();
  });
  $('vbZoomOut')?.addEventListener('click', () => {
    const sc = $('vbPrevScroll');
    const cur = vbZoomMode === 'fit' ? (sc ? Math.max(0.45, Math.min(1.6, (sc.clientWidth - 26) / 794)) : 1) : vbManualZoom;
    vbZoomMode = 'manual';
    vbManualZoom = Math.max(0.5, Math.round((cur - 0.1) * 10) / 10);
    fitVbPreviewZoom();
  });
  $('vbBtnPrevWide')?.addEventListener('click', function () {
    const wrap = document.querySelector('#vbPaneCompose .vb-compose-wrap');
    if (!wrap) return;
    const wide = wrap.classList.toggle('prev-wide');
    this.classList.toggle('on', wide);
    this.textContent = wide ? '◫ Chia đôi soạn thảo' : '⛶ Toàn màn hình';
    vbZoomMode = 'fit';
    requestAnimationFrame(fitVbPreviewZoom);
  });
  window.addEventListener('resize', () => { if ($('vanBanModal')?.style.display === 'flex') fitVbPreviewZoom(); });
  if (typeof ResizeObserver !== 'undefined' && $('vbPrevScroll')) {
    new ResizeObserver(() => { if ($('vanBanModal')?.style.display === 'flex') fitVbPreviewZoom(); }).observe($('vbPrevScroll'));
  }
  // Toàn màn hình & chống bấm nhầm ra ngoài làm mất văn bản đang soạn (chỉ đóng qua nút ✖ Đóng)

  document.querySelectorAll('#vanBanModal .vb-tab').forEach((b) => {
    b.addEventListener('click', () => switchVbTab(b.dataset.vbTab));
  });

  $('vbPickGroup')?.addEventListener('change', renderPickTplDropdown);
  $('vbPickTpl')?.addEventListener('change', function () {
    const t = templates.find((x) => x.id === this.value);
    if (t) loadTemplateIntoCompose(t, false);
  });
  $('vbBtnApplyTpl')?.addEventListener('click', () => {
    const t = templates.find((x) => x.id === $('vbPickTpl')?.value);
    if (!t) return say('Hãy chọn một mẫu văn bản trước.', true);
    loadTemplateIntoCompose(t, false);
    say('✅ Đã nạp mẫu "' + t.ten + '".', false);
  });
  $('vbBtnFillVarsNow')?.addEventListener('click', () => { applyVarsToComposeFields(); say('✅ Đã áp các biến vào nội dung văn bản.', false); });
  $('vbBtnResetBlank')?.addEventListener('click', () => {
    activeTpl = null; varValues = {}; hiddenMetaParts = {}; hiddenSecParts = {}; autoRenumberOn = true;
    if ($('vbPickTpl')) $('vbPickTpl').value = '';
    $('vbDocId').value = '';
    $('vbEditModeTag').textContent = 'Soạn văn bản trống mới';
    if ($('vbDocTheThuc')) $('vbDocTheThuc').value = 'nd30';
    applyHeaderCfgToCompose({ mode: 'default' }, null);
    if (typeof resetVbAiEditUi === 'function') resetVbAiEditUi();
    $('vbDocNgay').value = todayStr();
    $('vbDocSo').value = ''; $('vbDocTieuDe').value = ''; $('vbDocTrichYeu').value = '';
    $('vbDocKinhGui').value = ''; $('vbDocNoiDung').value = ''; $('vbDocNoiNhan').value = '- Như trên;\n- Lưu: Khoa Cấp cứu.';
    if ($('vbDocIncCanCu')) $('vbDocIncCanCu').checked = false;
    if ($('vbDocCanCu')) $('vbDocCanCu').value = '';
    syncVbCanCuUi(suggestVbCanCuForDoc({}));
    renderSavedDocQuickSelect('');
    $('vbDocChucDanhKy').value = 'PHỤ TRÁCH KHOA'; $('vbDocNguoiKy').value = '';
    if (window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
      window.ND30Sig.setState('vanban', buildSigCfgFromTemplate({ chuc_danh_ky: 'PHỤ TRÁCH KHOA', the_thuc: 'nd30' }, todayStr()), true);
    }
    vbStepIdx = 0;
    renderVarsForm(null); renderPreviewA4();
    clearVbLocalDraft(); markVbBaseline(true);
  });

  $('vbDocIncCanCu')?.addEventListener('change', () => {
    const s = suggestVbCanCuForDoc(collectComposeDoc());
    if ($('vbDocIncCanCu').checked && $('vbDocCanCu') && !$('vbDocCanCu').value.trim()) $('vbDocCanCu').value = s.text;
    syncVbCanCuUi(s);
    renderPreviewA4();
  });
  $('vbDocCanCu')?.addEventListener('input', () => renderPreviewA4());
  $('vbBtnSuggestCanCu')?.addEventListener('click', () => {
    const dNow = collectComposeDoc();
    const s = suggestVbCanCuForDoc(Object.assign({}, dNow, { noi_dung: '' }));
    if ($('vbDocIncCanCu')) $('vbDocIncCanCu').checked = true;
    if ($('vbDocCanCu')) $('vbDocCanCu').value = s.text;
    syncVbCanCuUi(s);
    renderPreviewA4();
  });

  $('vbDocHeaderMode')?.addEventListener('change', function () {
    const m = normHeaderMode(this.value);
    const preset = getHeaderPresetValues(m);
    if (m !== 'custom' && m !== 'none') {
      if ($('vbDocOrgParent')) $('vbDocOrgParent').value = preset.org_parent;
      if ($('vbDocOrgUnit')) $('vbDocOrgUnit').value = preset.org_unit;
      if ($('vbDocOrgPlace')) $('vbDocOrgPlace').value = preset.org_place;
      if ($('vbDocQuocHieu')) $('vbDocQuocHieu').value = preset.quoc_hieu;
      if ($('vbDocTieuNgu')) $('vbDocTieuNgu').value = preset.tieu_ngu;
      if ($('vbDocHdrShowDate')) $('vbDocHdrShowDate').checked = preset.show_date !== false;
    }
    if (m === 'quoc_hieu_only' && $('vbDocTheThuc') && $('vbDocTheThuc').value !== 'don_gian') {
      // Giữ nguyên the_thuc hoặc tự thích ứng qua resolveDocHeaderEffective
    }
    syncDocHeaderUi(m === 'custom' || m === 'file' ? true : (m === 'default' || m === 'none' ? false : undefined));
    renderPreviewA4();
  });
  $('vbDocHeaderEditToggle')?.addEventListener('click', () => {
    const f = $('vbDocHeaderFields');
    if (!f) return;
    if (normHeaderMode($('vbDocHeaderMode')?.value) === 'none') {
      $('vbDocHeaderMode').value = 'custom';
      const p = getHeaderPresetValues('default');
      if ($('vbDocOrgParent') && !$('vbDocOrgParent').value) $('vbDocOrgParent').value = p.org_parent;
      if ($('vbDocOrgUnit') && !$('vbDocOrgUnit').value) $('vbDocOrgUnit').value = p.org_unit;
      if ($('vbDocQuocHieu') && !$('vbDocQuocHieu').value) $('vbDocQuocHieu').value = p.quoc_hieu;
      if ($('vbDocTieuNgu') && !$('vbDocTieuNgu').value) $('vbDocTieuNgu').value = p.tieu_ngu;
    }
    const opening = f.style.display === 'none';
    f.style.display = opening ? 'grid' : 'none';
    if (opening && normHeaderMode($('vbDocHeaderMode')?.value) === 'default') {
      const p = getHeaderPresetValues('default');
      if ($('vbDocOrgParent')) $('vbDocOrgParent').value = p.org_parent;
      if ($('vbDocOrgUnit')) $('vbDocOrgUnit').value = p.org_unit;
      if ($('vbDocOrgPlace')) $('vbDocOrgPlace').value = p.org_place;
      if ($('vbDocQuocHieu')) $('vbDocQuocHieu').value = p.quoc_hieu;
      if ($('vbDocTieuNgu')) $('vbDocTieuNgu').value = p.tieu_ngu;
    }
  });
  $('vbDocHeaderUseFileBtn')?.addEventListener('click', () => {
    if (!activeFileHeader) return;
    applyHeaderCfgToCompose({ mode: 'file', file_header: activeFileHeader }, activeFileHeader);
    renderPreviewA4();
    say('📄 Đã khôi phục phần đầu trang đúng theo file gốc!', false);
  });
  ['vbDocOrgParent', 'vbDocOrgUnit', 'vbDocOrgPlace', 'vbDocQuocHieu', 'vbDocTieuNgu'].forEach((id) => {
    $(id)?.addEventListener('input', () => {
      if ($('vbDocHeaderMode') && $('vbDocHeaderMode').value === 'default') $('vbDocHeaderMode').value = 'custom';
      renderPreviewA4();
    });
  });
  $('vbDocHdrShowDate')?.addEventListener('change', () => {
    if ($('vbDocHeaderMode') && $('vbDocHeaderMode').value === 'default') $('vbDocHeaderMode').value = 'custom';
    renderPreviewA4();
  });
  $('vbTplHeaderMode')?.addEventListener('change', function () {
    const m = normHeaderMode(this.value);
    if (m !== 'custom' && m !== 'none') {
      const savedFh = activeFileHeader;
      activeFileHeader = activeTplFileHeader;
      const p = getHeaderPresetValues(m);
      activeFileHeader = savedFh;
      if ($('vbTplOrgParent')) $('vbTplOrgParent').value = p.org_parent;
      if ($('vbTplOrgUnit')) $('vbTplOrgUnit').value = p.org_unit;
      if ($('vbTplOrgPlace')) $('vbTplOrgPlace').value = p.org_place;
      if ($('vbTplQuocHieu')) $('vbTplQuocHieu').value = p.quoc_hieu;
      if ($('vbTplTieuNgu')) $('vbTplTieuNgu').value = p.tieu_ngu;
    }
    if ($('vbTplHeaderFields')) $('vbTplHeaderFields').style.display = (m === 'custom' || m === 'file') ? 'grid' : 'none';
  });
  $('vbTplHeaderToggle')?.addEventListener('click', () => {
    const f = $('vbTplHeaderFields');
    if (f) f.style.display = f.style.display === 'none' ? 'grid' : 'none';
  });
  ['vbDocNhom', 'vbDocTheThuc', 'vbDocSo', 'vbDocTieuDe', 'vbDocTrichYeu', 'vbDocKinhGui', 'vbDocNoiDung', 'vbDocNoiNhan'].forEach((id) => {
    $(id)?.addEventListener('input', renderPreviewA4);
    $(id)?.addEventListener('change', renderPreviewA4);
  });
  $('vbDocNgay')?.addEventListener('change', () => {
    if (activeTpl && $('vbAutoSyncVars')?.checked) applyVarsToComposeFields();
    else renderPreviewA4();
  });

  $('vbBtnPrintDoc')?.addEventListener('click', () => { const doc = collectComposeDoc(); if ($('vbDocPrintExactFmt')?.checked && doc.source_format === 'excel') exportExcelDoc(doc); else printDoc(doc); });
  $('vbBtnWordDoc')?.addEventListener('click', () => exportWordDoc(collectComposeDoc()));
  $('vbBtnExcelDoc')?.addEventListener('click', () => exportExcelDoc(collectComposeDoc()));
  let vbSoCheckTimer = null;
  let vbSoCheckSeq = 0;
  function setVbSoStatus(html, kind) {
    const el = $('vbSoStatus');
    if (!el) return;
    if (!html) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'block';
    el.style.color = kind === 'err' ? '#b91c1c' : (kind === 'ok' ? '#15803d' : '#475569');
    el.innerHTML = html;
  }
  async function queryVbNumbering(opts) {
    const o = opts || {};
    if (!isLoggedIn()) return null;
    const seq = ++vbSoCheckSeq;
    const curSo = ($('vbDocSo')?.value || '').trim();
    const ngay = ($('vbDocNgay')?.value || todayStr()).trim();
    const nhom = ($('vbDocNhom')?.value || 'Khác').trim();
    const docId = o.asNew ? '' : ($('vbDocId')?.value || '').trim();
    const soMauHint = o.soMau || (activeTpl && activeTpl.so_mau) || curSo || '';
    const r = await apiFetch('POST', 'vb_so_next', {
      user: loggedUser,
      token: loggedToken,
      ngay,
      nhom,
      so_mau: soMauHint,
      check_so: o.applyNext ? '' : curSo,
      exclude_id: docId,
    }).catch(() => null);
    if (!r || !r.success || seq !== vbSoCheckSeq) return null;
    if (o.applyNext && r.nextSo) {
      if ($('vbDocSo')) $('vbDocSo').value = r.nextSo;
      renderPreviewA4();
      setVbSoStatus(`✅ Đã lấy số kế tiếp năm ${r.year}: <b>${esc(r.nextSo)}</b> (${r.usedCount ? `đã cấp ${r.usedCount} số cùng ký hiệu, lớn nhất: ${r.maxNum}` : 'số đầu tiên trong năm'}).`, 'ok');
      return r;
    }
    if (r.duplicate && r.conflicts && r.conflicts.length) {
      const cf = r.conflicts[0];
      setVbSoStatus(`⚠️ Trùng số năm ${r.year} với <b>${esc(cf.tieu_de || cf.so_vb)}</b> (${esc(cf.ngay_vb || '')}). <button type="button" id="vbBtnUseNextSo" style="margin-left:4px;border:1px solid #0d9488;background:#f0fdfa;color:#0f766e;border-radius:5px;padding:0 6px;font-size:.69rem;font-weight:800;cursor:pointer;">Đổi sang ${esc(r.nextSo)}</button>`, 'err');
      $('vbBtnUseNextSo')?.addEventListener('click', () => {
        if ($('vbDocSo')) $('vbDocSo').value = r.nextSo;
        renderPreviewA4();
        setVbSoStatus(`✅ Đã đổi sang số kế tiếp: <b>${esc(r.nextSo)}</b>.`, 'ok');
      });
    } else if (/^\d/.test(curSo)) {
      setVbSoStatus(`✓ Số <b>${esc(curSo)}</b> hợp lệ trong năm ${r.year} (số kế tiếp đề xuất: ${esc(r.nextSo)}).`, 'ok');
    } else if (r.nextSo && ($('vbDocTheThuc')?.value || 'nd30') !== 'don_gian') {
      setVbSoStatus(`💡 Gợi ý số kế tiếp năm ${r.year}: <b>${esc(r.nextSo)}</b> — bấm “🔢 Lấy số” để điền tự động.`, 'info');
    } else {
      setVbSoStatus('', '');
    }
    return r;
  }
  function scheduleVbSoCheck(delayMs) {
    clearTimeout(vbSoCheckTimer);
    vbSoCheckTimer = setTimeout(() => queryVbNumbering({ applyNext: false }), delayMs ?? 380);
  }
  $('vbBtnAutoSo')?.addEventListener('click', async function () {
    if (!canEditVb) return say('Tài khoản chỉ xem không được sửa văn bản.', true);
    const old = this.textContent; this.disabled = true; this.textContent = '⏳...';
    try { await queryVbNumbering({ applyNext: true }); }
    finally { this.disabled = false; this.textContent = old; }
  });
  $('vbDocSo')?.addEventListener('input', () => scheduleVbSoCheck(380));
  $('vbDocNgay')?.addEventListener('change', () => scheduleVbSoCheck(120));
  $('vbDocNhom')?.addEventListener('change', () => scheduleVbSoCheck(120));

  async function saveComposeDocToD1(btn, isDraft, asNew, forceDup) {
    if (!canEditVb) return say('Tài khoản chỉ xem không được lưu văn bản.', true);
    const d = collectComposeDoc();
    if (asNew) d.id = '';
    d.is_draft = !!isDraft;
    if (isDraft) {
      if (!d.tieu_de) {
        const dtStr = (d.ngay_vb || todayStr()).split('-').reverse().slice(0, 2).join('/');
        d.tieu_de = 'BẢN NHÁP VĂN BẢN (' + dtStr + ')';
        if ($('vbDocTieuDe')) $('vbDocTieuDe').value = d.tieu_de;
      }
    } else {
      if (!d.tieu_de) return say('⚠️ Vui lòng nhập Tiêu đề văn bản trước khi lưu chính thức.', true);
      if ($('vbDocAutoNd30')?.checked) {
        d.tieu_de = d.tieu_de.toLocaleUpperCase('vi-VN');
        d.chuc_danh_ky = String(d.chuc_danh_ky || '').toLocaleUpperCase('vi-VN');
        d.kinh_gui = normalizeKinhGuiNd30(d.kinh_gui);
        d.noi_dung = normalizeTextNd30(d.noi_dung, true);
        d.noi_nhan = normalizeNoiNhanNd30(d.noi_nhan);
      }
    }
    const old = btn.textContent; btn.disabled = true; btn.textContent = asNew ? '⏳ Lưu file mới...' : (isDraft ? '⏳ Lưu nháp...' : '⏳ Đang lưu...');
    try {
      const r = await apiFetch('POST', 'vb_soan_save', {
        user: loggedUser, token: loggedToken,
        check_dup: isDraft ? '0' : '1',
        force_dup: forceDup ? '1' : '0',
        data: JSON.stringify(d),
      });
      if (r && r.duplicateSo) {
        const useNext = r.nextSo && confirm(`⚠️ ${r.message}\n\n• Bấm [OK] để tự động đổi sang số kế tiếp "${r.nextSo}" và lưu ngay.\n• Bấm [Hủy] để tự chỉnh số hoặc giữ nguyên.`);
        if (useNext) {
          if ($('vbDocSo')) $('vbDocSo').value = r.nextSo;
          renderPreviewA4();
          btn.disabled = false; btn.textContent = old;
          return saveComposeDocToD1(btn, isDraft, asNew, false);
        }
        if (confirm(`Bạn có muốn VẪN LƯU văn bản với số đang trùng "${d.so_vb}" không?`)) {
          btn.disabled = false; btn.textContent = old;
          return saveComposeDocToD1(btn, isDraft, asNew, true);
        }
        say('⚠️ ' + r.message, true);
        scheduleVbSoCheck(50);
        return;
      }
      if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Lưu văn bản thất bại.'), true);
      if (r.id) {
        $('vbDocId').value = r.id;
        $('vbEditModeTag').textContent = (asNew ? '📄 Đã lưu file mới D1' : (isDraft ? '📝 Đã lưu nháp D1' : '✅ Đã lưu D1')) + (d.so_vb ? ' · ' + d.so_vb : '');
      }
      clearVbLocalDraft();
      markVbBaseline(!!isDraft);
      await refreshAllVbData(true);
      if (r.id) renderSavedDocQuickSelect(r.id);
      say(asNew ? '📄 Đã lưu thành file văn bản mới trên D1 (giữ nguyên bản cũ)!' : (isDraft ? '📝 Đã lưu bản nháp lên D1 (chưa chốt chính thức — bạn có thể mở lại soạn tiếp bất cứ lúc nào).' : ('✅ ' + r.message)), false);
    } finally { btn.disabled = false; btn.textContent = old; }
  }
  $('vbBtnSaveDoc')?.addEventListener('click', function () { saveComposeDocToD1(this, false, false); });
  $('vbBtnSaveAsNew')?.addEventListener('click', function () { saveComposeDocToD1(this, false, true); });
  $('vbBtnSaveDraft')?.addEventListener('click', function () { saveComposeDocToD1(this, true, false); });
  $('vbSavedDocSel')?.addEventListener('change', function () {
    const pickId = String(this.value || '').trim();
    if (!pickId) return;
    const rec = savedDocs.find((x) => x.id === pickId);
    if (rec) {
      openSavedDocInCompose(rec, false);
      say(`📂 Đã mở văn bản đã lưu: "${rec.tieu_de || ''}"`, false);
    }
  });
  $('vbBtnJumpArchive')?.addEventListener('click', () => switchVbTab('archive'));

  // Tab 2: Quản lý mẫu
  const openNewTpl = () => { fillTplForm(null, false); switchVbTab('templates'); $('vbTplTen')?.focus(); };
  $('vbBtnQuickNewTpl')?.addEventListener('click', openNewTpl);
  $('vbBtnOpenTplMgr')?.addEventListener('click', () => { switchVbTab('templates'); if (!$('vbTplId')?.value) fillTplForm(null, false); });
  $('vbBtnNewTplForm')?.addEventListener('click', () => fillTplForm(null, false));
  $('vbTplSearch')?.addEventListener('input', renderTemplateManagerList);
  $('vbTplFilterNhom')?.addEventListener('change', () => { renderTemplateManagerList(); if (typeof renderTplCatPills === 'function') renderTplCatPills(); });

  $('vbTplListBox')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) {
      const item = e.target.closest('.vb-tpl-item[data-tpl-id]');
      if (item) {
        const t = templates.find((x) => x.id === item.dataset.tplId);
        if (t) fillTplForm(t, false);
      }
      return;
    }
    const id = btn.dataset.id, act = btn.dataset.act;
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    if (act === 'use') {
      if ($('vbPickGroup')) $('vbPickGroup').value = '';
      renderPickTplDropdown();
      if ($('vbPickTpl')) $('vbPickTpl').value = t.id;
      loadTemplateIntoCompose(t, false);
      switchVbTab('compose');
      say('✅ Đang soạn theo mẫu "' + t.ten + '".', false);
    } else if (act === 'dup') {
      fillTplForm(t, true);
      $('vbTplTen')?.focus();
    } else if (act === 'edit') {
      fillTplForm(t, false);
      $('vbTplTen')?.focus();
    } else if (act === 'del') {
      if (!confirm(`Xóa mẫu văn bản "${t.ten}" khỏi Cloudflare D1?`)) return;
      const r = await apiFetch('POST', 'vb_mau_del', { user: loggedUser, token: loggedToken, id: t.id });
      if (r && r.success) {
        if ($('vbTplId').value === t.id) fillTplForm(null, false);
        await refreshAllVbData(true);
        say('✅ ' + r.message, false);
      } else say('⚠️ ' + ((r && r.message) || 'Không xóa được mẫu.'), true);
    }
  });

  $('vbBtnQuanSo')?.addEventListener('click', async () => {
      const toast = (m, t) => { if (typeof window.showToast === 'function') window.showToast(m, t || 'ok', 3500); };
      const ta = $('vbDocNoiDung');
      if (!ta) return;
      const ngay = $('vbDocNgay')?.value || todayStr();
      const r = await apiFetch('POST', 'bb_hop_auto', { thang: ngay.slice(0, 7), ngay_hop: ngay, user: loggedUser || '', token: loggedToken || '' });
      if (!r || !r.success) return toast('⚠️ ' + ((r && r.message) || 'Không tải được số liệu chấm công.'), 'warn');
      const att = r.attendanceSummary || {};
      if (!att.hasData) return toast('⚠️ Ngày của văn bản chưa có chấm công.', 'warn');
      const lyDo = (att.vangList || []).map((x) => `${x.ten} (${x.lyDo})`).join(', ');
      const block = `- Tổng quân số: ${att.tong || 0} người.\n- Có mặt: ${att.coMat || 0} người.\n- Vắng mặt: ${att.vang || 0} người.\n- Lý do vắng (nếu có): ${lyDo || 'Không'}.\n`;
      ta.setRangeText(block, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      toast('✅ Đã chèn quân số, bạn có thể sửa trực tiếp.' + (att.chuaCham ? ` Còn ${att.chuaCham} người chưa chấm.` : ''));
    });

    $('vbVarChipBar')?.addEventListener('click', (e) => {
    const b = e.target.closest('.vb-vchip[data-ins]');
    if (b) insertAtCursor($('vbTplNoiDung'), b.dataset.ins);
  });
  $('vbBtnCustomVar')?.addEventListener('click', () => {
    const raw = prompt('Nhập tên biến cần chèn (viết liền không dấu, vd: so_quyet_dinh, ten_thiet_bi):');
    if (!raw) return;
    const k = raw.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '');
    if (!k) return;
    insertAtCursor($('vbTplNoiDung'), `{{${k}}}`);
  });
  $('vbBtnInsertTbl')?.addEventListener('click', () => {
    insertAtCursor($('vbTplNoiDung'), '\n| STT | Nội dung | Đơn vị | Số lượng | Ghi chú |\n| --- | --- | --- | --- | --- |\n| 1 | {{muc_1}} | {{dvt_1}} | {{sl_1}} | {{ghichu_1}} |\n');
  });

  // ---- Bộ đọc file Word (.docx / .doc HTML) & Excel (.xlsx / .xls / .csv) thành mẫu văn bản NĐ 30 ----
  function normVbAscii(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  }

  function guessVbGroup(titleText, fileName) {
    const u = normVbAscii((titleText || '') + ' ' + (fileName || ''));
    if (/\bto trinh\b|ttr/.test(u)) return 'Tờ trình';
    if (/\bbao cao\b/.test(u)) return 'Báo cáo';
    if (/\bdu tru\b|\bde nghi\b|\bphieu linh\b|\bmua sam\b/.test(u)) return 'Đề nghị / Dự trù';
    if (/\bcong van\b/.test(u)) return 'Công văn';
    if (/\bthong bao\b/.test(u)) return 'Thông báo';
    if (/\bbien ban\b/.test(u)) return 'Biên bản';
    if (/\bke hoach\b/.test(u)) return 'Kế hoạch';
    if (/\bdon\b|\bxac nhan\b|\bcam ket\b|\bgiay gioi thieu\b/.test(u)) return 'Giấy xác nhận';
    return 'Khác';
  }

  function rowsToMdTable(rows) {
    const cleanRows = (rows || [])
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c == null ? '' : c).replace(/\r\n?|\n/g, ' ').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()) : []))
      .filter((r) => r.some(Boolean));
    if (!cleanRows.length) return '';
    let maxC = 0;
    cleanRows.forEach((r) => {
      let last = r.length - 1;
      while (last >= 0 && !r[last]) last--;
      if (last + 1 > maxC) maxC = last + 1;
    });
    if (maxC <= 1) return cleanRows.map((r) => r[0] || '').filter(Boolean).join('\n');
    const norm = cleanRows.map((r) => {
      const a = r.slice(0, maxC);
      while (a.length < maxC) a.push('');
      return a;
    });
    const hdr = '| ' + norm[0].join(' | ') + ' |';
    const sep = '| ' + norm[0].map(() => '---').join(' | ') + ' |';
    const body = norm.slice(1).map((r) => '| ' + r.join(' | ') + ' |');
    return [hdr, sep, ...body].join('\n');
  }

  function extractVietnameseDocStructure(blocks, fileName) {
    // blocks: [{ type: 'p', text }, { type: 'tbl', rows: [[...], ...] }]
    const baseName = String(fileName || 'Mẫu văn bản').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    let soMau = '', tieuDe = '', trichYeu = '', kinhGui = '', noiNhan = '', chucDanhKy = '', nguoiKy = '';
    const sigSlots = [];
    let sigHasSub = false;
    let theThuc = 'nd30';
    let fileHeader = null;
    const pAgencyLines = [];
    let pQuocHieu = '', pTieuNgu = '', pOrgPlace = '', pHasDate = false;
    const bodyOut = [];
    const remaining = [];
    const isRuleLine = (s) => /^[-–—_•*=\s]{3,}$/.test(String(s || '').trim());
    const parsePlaceDateLine = (s) => {
      const m = String(s || '').trim().match(/^([^,\n]{2,55}),\s*ngày\s+.*tháng\s+.*năm/i);
      return m ? m[1].trim() : '';
    };

    blocks.forEach((b, idx) => {
      if (b.type === 'tbl') {
        const flat = b.rows.map((r) => r.join(' ')).join(' ');
        const flatN = normVbAscii(flat);
        // 1) Bảng tiêu ngữ đầu trang NĐ 30 / Đảng (2 cột: Cơ quan / Số | Quốc hiệu / Ngày tháng)
        if (idx <= 2 && b.rows.length <= 4 && (flatN.includes('cong hoa xa hoi') || flatN.includes('doc lap - tu do') || flatN.includes('doc lap – tu do') || flatN.includes('dang cong san viet nam'))) {
          const leftLines = [];
          const rightLines = [];
          b.rows.forEach((row) => {
            if (!Array.isArray(row) || !row.length) return;
            const c0 = String(row[0] || '').trim();
            const cR = row.length >= 2 ? String(row[row.length - 1] || '').trim() : '';
            if (c0) c0.split('\n').map((x) => x.trim()).filter((x) => x && !isRuleLine(x)).forEach((x) => leftLines.push(x));
            if (cR && row.length >= 2) cR.split('\n').map((x) => x.trim()).filter((x) => x && !isRuleLine(x)).forEach((x) => rightLines.push(x));
          });
          const agLeft = [];
          leftLines.forEach((ln) => {
            if (/^số\s*:/i.test(ln)) {
              const sv = ln.replace(/^số\s*:\s*/i, '').trim();
              if (sv && !soMau) soMau = sv.slice(0, 50);
            } else if (/^v\/v\b/i.test(ln)) {
              if (!trichYeu) trichYeu = ln.trim();
              theThuc = 'cong_van';
            } else {
              agLeft.push(ln);
            }
          });
          let fQh = '', fTn = '', fPlace = '', fHasDate = false;
          rightLines.forEach((ln) => {
            const lnN = normVbAscii(ln);
            if (lnN.includes('cong hoa xa hoi') || lnN.includes('dang cong san viet nam')) {
              fQh = ln.trim();
            } else if (/^doc lap\s*[-–—]\s*tu do/.test(lnN)) {
              fTn = ln.trim();
            } else {
              const pl = parsePlaceDateLine(ln);
              if (pl) { fPlace = pl; fHasDate = true; }
            }
          });
          if (!soMau) {
            const mSo = flat.match(/Số\s*:\s*([^\n|]{2,40})/i);
            if (mSo) soMau = mSo[1].trim();
          }
          let fOrgP = '', fOrgU = '';
          if (agLeft.length === 1) {
            fOrgU = agLeft[0];
          } else if (agLeft.length >= 2) {
            fOrgP = agLeft.slice(0, -1).join(' ').replace(/\s+/g, ' ').trim();
            fOrgU = agLeft[agLeft.length - 1];
          }
          fileHeader = {
            layout: (fOrgP || fOrgU) ? 'two_col' : 'qh_only',
            org_parent: fOrgP,
            org_unit: fOrgU,
            org_place: fPlace,
            quoc_hieu: fQh || DEF_QUOC_HIEU,
            tieu_ngu: fTn,
            has_date: fHasDate,
          };
          return;
        }
        // 2) Tách chính xác hàng chữ ký ở cuối bảng (KHÔNG BAO GIỜ xóa nhầm bảng dữ liệu STT/Vật tư phía trên)
        const SIG_KW_RE = /(noi nhan|ky,?\s*ghi ro|thu truong|giam doc|phu trach|truong khoa|truong phong|phong tchc|phong khth|phong vat tu|phong ke hoach|ke toan|nguoi de nghi|nguoi lam don|nguoi bao cao|nguoi lap|dai dien|dieu duong truong|xac nhan|phe duyet|duyet)/;
        const DATA_HDR_RE = /(^|\b)(stt|ten vat tu|trang thiet bi|don vi tinh|dvt|so luong|tinh trang|ghi chu|don gia|thanh tien|hang muc|quy cach)(\b|$)/;
        const isPureSigRow = (row) => {
          const cells = (row || []).map((s) => String(s || '').trim()).filter(Boolean);
          if (!cells.length || cells.length > 6) return false;
          if (/^\d{1,3}[.)]?$/.test(cells[0])) return false; // Hàng dữ liệu có STT số (1, 2, 3...)
          const rowN = normVbAscii(cells.join(' '));
          if (DATA_HDR_RE.test(rowN)) return false; // Hàng tiêu đề bảng dữ liệu
          let sigHits = 0;
          let allShortRoleLike = true;
          for (const cTxt of cells) {
            if (cTxt.length > 180) { allShortRoleLike = false; break; }
            const cn = normVbAscii(cTxt);
            const firstLn = cTxt.split('\n')[0].trim();
            if (SIG_KW_RE.test(cn)) sigHits++;
            else if (!(firstLn.length <= 45 && firstLn === firstLn.toUpperCase() && /[A-ZÀ-Ỹ]/.test(firstLn))) {
              allShortRoleLike = false;
            }
          }
          return sigHits > 0 && allShortRoleLike;
        };
        if (idx >= blocks.length - 3 && b.rows.length >= 1) {
          let sigStart = b.rows.length;
          while (sigStart > 0 && isPureSigRow(b.rows[sigStart - 1])) sigStart--;
          if (sigStart < b.rows.length) {
            const dataRows = b.rows.slice(0, sigStart);
            const sigRows = b.rows.slice(sigStart);
            if (dataRows.length) remaining.push({ type: 'tbl', rows: dataRows });
            const sigCells = sigRows.flat().map((s) => String(s || '').trim()).filter(Boolean);
            sigCells.forEach((cell) => {
              const cn = normVbAscii(cell);
              if (cn.includes('noi nhan')) {
                const cleaned = cell.replace(/^\s*nơi\s*nhận\s*:?\s*/i, '').trim();
                if (cleaned) noiNhan = cleaned;
                return;
              }
              if (/ký,\s*ghi\s*rõ|\(ký/i.test(cell)) sigHasSub = true;
              const ls = cell.split('\n').map((x) => x.trim()).filter(Boolean);
              const roleLine = ls.find((x) => !/ngày\s+.*tháng|ký,\s*ghi\s*rõ|\(ký/i.test(x));
              const lastLine = ls[ls.length - 1];
              const nameLine = (lastLine && lastLine !== roleLine && !/ký,\s*ghi\s*rõ|\(ký|ngày\s+.*tháng/i.test(lastLine)) ? lastLine.slice(0, 100) : '';
              if (roleLine) {
                const rUp = roleLine.toLocaleUpperCase('vi-VN').slice(0, 100);
                sigSlots.push({ title: rUp, name: nameLine });
                if (!chucDanhKy) chucDanhKy = rUp;
                if (nameLine && !nguoiKy) nguoiKy = nameLine;
              }
            });
            return;
          }
        }
        remaining.push(b);
      } else {
        const t = String(b.text || '').trim();
        if (!t || isRuleLine(t)) return;
        const tn = normVbAscii(t);
        if (idx <= 6 && (tn.includes('cong hoa xa hoi chu nghia') || tn.includes('dang cong san viet nam'))) {
          if (idx === 0 && !pAgencyLines.length) theThuc = 'don_gian';
          pQuocHieu = t;
          return;
        }
        if (idx <= 6 && /^doc lap\s*[-–—]\s*tu do/.test(tn)) {
          pTieuNgu = t;
          return;
        }
        if (idx <= 6) {
          const pl = parsePlaceDateLine(t);
          if (pl) { pOrgPlace = pl; pHasDate = true; return; }
        }
        if (idx <= 5 && /^(so y te|bo y te|ubnd|uy ban nhan dan|benh vien|khoa |phong |cong doan|dang bo|chi bo|trung tam|hoi dong)/.test(tn) && t.length <= 120) {
          pAgencyLines.push(t);
          return;
        }
        if (idx <= 6 && /^số\s*:/i.test(t) && t.length <= 50) {
          soMau = t.replace(/^số\s*:\s*/i, '').trim();
          return;
        }
        remaining.push(b);
      }
    });

    if (!fileHeader) {
      if (pAgencyLines.length || pQuocHieu || pTieuNgu) {
        let fOrgP = '', fOrgU = '';
        if (pAgencyLines.length === 1) fOrgU = pAgencyLines[0];
        else if (pAgencyLines.length >= 2) {
          fOrgP = pAgencyLines.slice(0, -1).join(' ').replace(/\s+/g, ' ').trim();
          fOrgU = pAgencyLines[pAgencyLines.length - 1];
        }
        fileHeader = {
          layout: (fOrgP || fOrgU) ? 'two_col' : 'qh_only',
          org_parent: fOrgP,
          org_unit: fOrgU,
          org_place: pOrgPlace,
          quoc_hieu: pQuocHieu || DEF_QUOC_HIEU,
          tieu_ngu: pTieuNgu,
          has_date: pHasDate,
        };
      } else {
        fileHeader = { layout: 'none', org_parent: '', org_unit: '', org_place: '', quoc_hieu: '', tieu_ngu: '', has_date: false };
      }
    }

    // Tách dòng mềm (\n) ở các đoạn đầu để nhận diện chuẩn Tiêu đề / Trích yếu / Kính gửi
    const expandedRem = [];
    remaining.forEach((b, idxR) => {
      if (b.type === 'tbl') { expandedRem.push(b); return; }
      const rawT = String(b.text || '').trim();
      if (idxR <= 6 && rawT.includes('\n')) {
        rawT.split('\n').map((x) => x.trim()).filter(Boolean).forEach((ln) => expandedRem.push({ type: 'p', text: ln }));
      } else if (rawT) {
        expandedRem.push({ type: 'p', text: rawT });
      }
    });

    let kgCollecting = false;
    expandedRem.forEach((b, i) => {
      if (b.type === 'tbl') {
        kgCollecting = false;
        const md = rowsToMdTable(b.rows);
        if (md) bodyOut.push(md);
        return;
      }
      const t = b.text;
      if (!tieuDe && i <= 4 && t.length >= 3 && t.length <= 120 && t === t.toUpperCase() && /[A-ZÀ-Ỹ]/.test(t) && !/^[IVXLC]+\./.test(t)) {
        tieuDe = t;
        return;
      }
      if (!trichYeu && i <= 6 && /^(về việc|v\/v)\b/i.test(t)) {
        trichYeu = t;
        return;
      }
      if (/^kính\s*gửi\s*[:：]/i.test(t)) {
        const after = t.replace(/^kính\s*gửi\s*[:：]\s*/i, '').trim();
        kinhGui = after ? (kinhGui ? kinhGui + '\n' + after : after) : kinhGui;
        kgCollecting = true;
        return;
      }
      if (kgCollecting && /^[-•]\s+/.test(t) && bodyOut.length === 0) {
        kinhGui = kinhGui ? (kinhGui + '\n' + t) : t;
        return;
      }
      kgCollecting = false;
      bodyOut.push(t);
    });

    const finalTitle = tieuDe || baseName.toUpperCase();
    const nhom = guessVbGroup(finalTitle, baseName);
    if (nhom === 'Giấy xác nhận' && !soMau) theThuc = 'don_gian';

    return {
      ten: baseName,
      nhom,
      so_mau: soMau,
      tieu_de: finalTitle.slice(0, 175),
      trich_yeu: trichYeu.slice(0, 290),
      kinh_gui: kinhGui.slice(0, 950),
      noi_dung: bodyOut.join('\n\n').slice(0, 58000),
      noi_nhan: noiNhan || (theThuc === 'don_gian' ? '' : '- Như trên;\n- Lưu: Khoa Cấp cứu.'),
      chuc_danh_ky: chucDanhKy || (theThuc === 'don_gian' ? 'NGƯỜI LÀM ĐƠN' : 'PHỤ TRÁCH KHOA'),
      nguoi_ky: nguoiKy,
      sig_slots: sigSlots,
      sig_has_sub: sigHasSub,
      the_thuc: theThuc,
      file_header: fileHeader,
      header_cfg: fileHeader ? {
        mode: fileHeader.layout === 'none' ? 'none' : 'file',
        org_parent: fileHeader.org_parent || '',
        org_unit: fileHeader.org_unit || '',
        org_place: fileHeader.org_place || '',
        quoc_hieu: fileHeader.quoc_hieu || '',
        tieu_ngu: fileHeader.tieu_ngu || '',
        show_date: fileHeader.has_date !== false,
        file_header: fileHeader,
      } : null,
      thu_tu: 100,
    };
  }

  // ---- Giải nén tệp cụ thể trong .docx (ZIP chuẩn: hỗ trợ Stored=0 và Deflate=8 bằng DecompressionStream) ----
  async function extractZipEntryUtf8(arrayBuf, targetPath) {
    const bytes = new Uint8Array(arrayBuf);
    const dv = new DataView(arrayBuf);
    // Tìm End of Central Directory (0x06054b50) từ cuối file
    let eocd = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Tệp .docx không đúng cấu trúc ZIP.');
    const cdCount = dv.getUint16(eocd + 10, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder('utf-8');
    let ptr = cdOffset;
    for (let k = 0; k < cdCount; k++) {
      if (ptr + 46 > bytes.length || dv.getUint32(ptr, true) !== 0x02014b50) break;
      const method = dv.getUint16(ptr + 10, true);
      const compSize = dv.getUint32(ptr + 20, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const cmtLen = dv.getUint16(ptr + 32, true);
      const localOff = dv.getUint32(ptr + 42, true);
      const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + cmtLen;
      if (name === targetPath) {
        if (dv.getUint32(localOff, true) !== 0x04034b50) throw new Error('Lỗi header cục bộ trong .docx.');
        const lNameLen = dv.getUint16(localOff + 26, true);
        const lExtraLen = dv.getUint16(localOff + 28, true);
        const dataStart = localOff + 30 + lNameLen + lExtraLen;
        const compData = bytes.subarray(dataStart, dataStart + compSize);
        if (method === 0) return dec.decode(compData);
        if (method === 8) {
          if (typeof DecompressionStream === 'undefined') {
            throw new Error('Trình duyệt quá cũ không hỗ trợ giải nén .docx — hãy cập nhật Chrome/Edge/Safari mới hơn.');
          }
          const ds = new DecompressionStream('deflate-raw');
          const outPromise = new Response(ds.readable).arrayBuffer();
          const writer = ds.writable.getWriter();
          writer.write(compData).catch(() => {});
          writer.close().catch(() => {});
          const outBuf = await outPromise;
          return dec.decode(outBuf);
        }
        throw new Error('Phương thức nén ZIP (' + method + ') chưa được hỗ trợ.');
      }
    }
    throw new Error('Không tìm thấy ' + targetPath + ' trong file Word (.docx).');
  }

  function extractDocxParagraphText(pNode) {
    let out = '';
    const walk = (node) => {
      if (!node || !node.childNodes) return;
      for (const ch of node.childNodes) {
        if (ch.nodeType !== 1) continue;
        const ln = ch.localName || ch.nodeName.replace(/^.*:/, '');
        if (ln === 't' || ln === 'delText') {
          out += ch.textContent || '';
        } else if (ln === 'tab') {
          out += '    ';
        } else if (ln === 'br' || ln === 'cr') {
          out += '\n';
        } else if (ln !== 'instrText' && ln !== 'pPr' && ln !== 'rPr') {
          walk(ch);
        }
      }
    };
    walk(pNode);
    return out.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
  }

  async function parseDocxToTemplate(arrayBuf, fileName) {
    const xmlStr = await extractZipEntryUtf8(arrayBuf, 'word/document.xml');
    const xml = new DOMParser().parseFromString(xmlStr, 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Không phân tích được XML bên trong file Word.');
    const body = xml.getElementsByTagNameNS('*', 'body')[0] || xml.documentElement;
    const blocks = [];
    for (const ch of body.childNodes) {
      if (ch.nodeType !== 1) continue;
      const ln = ch.localName || ch.nodeName.replace(/^.*:/, '');
      if (ln === 'p') {
        const txt = extractDocxParagraphText(ch);
        if (txt) blocks.push({ type: 'p', text: txt });
      } else if (ln === 'tbl') {
        const rows = [];
        for (const tr of ch.childNodes) {
          if (tr.nodeType !== 1 || (tr.localName || tr.nodeName.replace(/^.*:/, '')) !== 'tr') continue;
          const cells = [];
          for (const tc of tr.childNodes) {
            if (tc.nodeType !== 1 || (tc.localName || tc.nodeName.replace(/^.*:/, '')) !== 'tc') continue;
            const pTexts = [];
            for (const p of tc.childNodes) {
              if (p.nodeType === 1 && (p.localName || p.nodeName.replace(/^.*:/, '')) === 'p') {
                const pt = extractDocxParagraphText(p);
                if (pt) pTexts.push(pt);
              }
            }
            cells.push(pTexts.join('\n'));
          }
          if (cells.some(Boolean)) rows.push(cells);
        }
        if (rows.length) blocks.push({ type: 'tbl', rows });
      }
    }
    return extractVietnameseDocStructure(blocks, fileName);
  }

  function parseHtmlToTemplate(htmlStr, fileName) {
    const doc = new DOMParser().parseFromString(htmlStr, 'text/html');
    const root = doc.body || doc.documentElement;
    const blocks = [];
    const walk = (el) => {
      if (!el || !el.childNodes) return;
      for (const ch of el.childNodes) {
        if (ch.nodeType === 3) {
          const t = (ch.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) blocks.push({ type: 'p', text: t });
          continue;
        }
        if (ch.nodeType !== 1) continue;
        const tag = ch.tagName.toUpperCase();
        if (['SCRIPT', 'STYLE', 'HEAD', 'XML', 'META', 'LINK'].includes(tag)) continue;
        if (tag === 'TABLE') {
          const rows = [...ch.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr')].map((tr) =>
            [...tr.querySelectorAll(':scope > th, :scope > td')].map((td) => (td.innerText || td.textContent || '').replace(/\u00a0/g, ' ').trim())
          ).filter((r) => r.some(Boolean));
          if (rows.length) blocks.push({ type: 'tbl', rows });
        } else if (['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE', 'PRE'].includes(tag)) {
          const t = (ch.innerText || ch.textContent || '').replace(/\u00a0/g, ' ').trim();
          if (t) blocks.push({ type: 'p', text: tag === 'LI' ? ('- ' + t) : t });
        } else if (ch.querySelector('table, p, h1, h2, h3, h4, ul, ol, div')) {
          walk(ch);
        } else {
          const t = (ch.innerText || ch.textContent || '').replace(/\u00a0/g, ' ').trim();
          if (t) blocks.push({ type: 'p', text: t });
        }
      }
    };
    walk(root);
    return extractVietnameseDocStructure(blocks, fileName);
  }

  function parseExcelToTemplate(arrayBuf, fileName) {
    if (typeof XLSX === 'undefined') throw new Error('Chưa tải được thư viện đọc Excel (XLSX).');
    const wb = (window.XLSXRead || XLSX).read(arrayBuf, { type: 'array' });
    const blocks = [];
    const sheetNames = (wb.SheetNames || []).filter((sn) => sn !== 'Hướng dẫn');
    const multi = sheetNames.length > 1;
    sheetNames.forEach((sn, si) => {
      const ws = wb.Sheets[sn];
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) || [];
      const nonEmpty = rawRows
        .map((r) => (Array.isArray(r) ? r.map((c) => String(c == null ? '' : c).trim()) : []))
        .filter((r) => r.some(Boolean));
      if (!nonEmpty.length) return;
      if (multi) blocks.push({ type: 'p', text: `${si + 1}. ${sn.toUpperCase()}` });

      // Tách các dòng tiêu đề phía trên (chỉ có 1-2 ô có chữ) khỏi khối bảng chính nhiều cột
      let tblStart = 0;
      const maxColsAll = nonEmpty.reduce((m, r) => Math.max(m, r.filter(Boolean).length), 0);
      if (maxColsAll >= 3) {
        while (tblStart < nonEmpty.length && tblStart < 8 && nonEmpty[tblStart].filter(Boolean).length <= 2) {
          const lineTxt = nonEmpty[tblStart].filter(Boolean).join('  ');
          if (lineTxt) blocks.push({ type: 'p', text: lineTxt });
          tblStart++;
        }
      }
      // Tách các dòng chữ ký cuối bảng (nếu có)
      let tblEnd = nonEmpty.length;
      const tailPs = [];
      if (maxColsAll >= 3) {
        while (tblEnd > tblStart + 1 && nonEmpty[tblEnd - 1].filter(Boolean).length <= 2) {
          const lineTxt = nonEmpty[tblEnd - 1].filter(Boolean).join('  ');
          if (lineTxt) tailPs.unshift(lineTxt);
          tblEnd--;
        }
      }
      const tblSlice = nonEmpty.slice(tblStart, tblEnd);
      if (tblSlice.length) {
        if (maxColsAll <= 1) tblSlice.forEach((r) => blocks.push({ type: 'p', text: r.filter(Boolean).join(' ') }));
        else blocks.push({ type: 'tbl', rows: tblSlice });
      }
      tailPs.forEach((t) => blocks.push({ type: 'p', text: t }));
    });
    return extractVietnameseDocStructure(blocks, fileName);
  }

  async function parseUploadedTemplateFile(file) {
    const name = String(file.name || '');
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
    const buf = await file.arrayBuffer();
    const u8 = new Uint8Array(buf);
    const isZip = u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b;
    const isOle2 = u8.length >= 8 && u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0;

    if (ext === 'docx' || (ext === 'doc' && isZip)) {
      return await parseDocxToTemplate(buf, name);
    }
    if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      return parseExcelToTemplate(buf, name);
    }
    if (ext === 'doc') {
      if (isOle2) {
        throw new Error(`Tệp "${name}" là Word nhị phân đời cũ (.doc 97-2003). Vui lòng mở bằng Word/WPS chọn "Lưu thành → .docx" rồi nhập lại để giữ nguyên 100% chữ tiếng Việt và bảng biểu.`);
      }
      const txt = new TextDecoder('utf-8').decode(u8);
      if (/<html|<!doctype|<table|<body|<p\b/i.test(txt)) {
        return parseHtmlToTemplate(txt, name);
      }
      return extractVietnameseDocStructure(txt.split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ type: 'p', text: t })), name);
    }
    const txt = new TextDecoder('utf-8').decode(u8);
    if (ext === 'html' || ext === 'htm') {
      return parseHtmlToTemplate(txt, name);
    }
    return extractVietnameseDocStructure(txt.split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ type: 'p', text: t })), name);
  }

  async function handleImportTemplateFiles(fileList) {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được thêm mẫu.', true);
    const arr = [...(fileList || [])].filter(Boolean);
    if (!arr.length) return;
    switchVbTab('templates');

    if (arr.length === 1) {
      const f = arr[0];
      say('⏳ Đang đọc tệp "' + f.name + '"...', false);
      try {
        const tpl = await parseUploadedTemplateFile(f);
        if ($('vbTplKeepFileHeader') && !$('vbTplKeepFileHeader').checked) tpl.header_cfg = { mode: 'default' };
        fillTplForm(tpl, false);
        $('vbTplTen')?.focus();
        say(`✅ Đã đọc "${f.name}" (nhóm: ${tpl.nhom}) — kiểm tra lại, có thể bấm "✨ Chấm … → {{biến}}" rồi bấm "💾 Lưu mẫu lên D1"!`, false);
      } catch (e) {
        say('⚠️ ' + (e && e.message ? e.message : 'Không đọc được tệp này.'), true);
      }
      return;
    }

    // Nhập hàng loạt nhiều file Word / Excel cùng lúc và tự động lưu lên D1
    if (!confirm(`Bạn đã chọn ${arr.length} file mẫu Word/Excel.\nHệ thống sẽ tự động đọc và lưu cả ${arr.length} mẫu này vào Danh mục văn bản (Cloudflare D1)?`)) return;
    let okCnt = 0; const errs = [];
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      say(`⏳ Đang nhập & lưu mẫu ${i + 1}/${arr.length}: "${f.name}"...`, false);
      try {
        const tpl = await parseUploadedTemplateFile(f);
        if ($('vbTplKeepFileHeader') && !$('vbTplKeepFileHeader').checked) tpl.header_cfg = { mode: 'default' };
        const r = await apiFetch('POST', 'vb_mau_save', { user: loggedUser, token: loggedToken, data: JSON.stringify(tpl) });
        if (r && r.success) okCnt++;
        else errs.push(`${f.name}: ${(r && r.message) || 'lỗi lưu D1'}`);
      } catch (e) {
        errs.push(`${f.name}: ${e && e.message ? e.message : 'không đọc được'}`);
      }
    }
    await refreshAllVbData(true);
    if (errs.length) {
      say(`⚠️ Đã lưu ${okCnt}/${arr.length} mẫu. Lỗi (${errs.length}): ${errs[0]}`, true);
    } else {
      say(`✅ Đã nhập và lưu thành công cả ${okCnt} mẫu từ Word/Excel lên Cloudflare D1!`, false);
    }
  }

  $('vbBtnTplImport')?.addEventListener('click', () => $('vbTplImportFile')?.click());
  $('vbBtnQuickImportWE')?.addEventListener('click', () => {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được thêm mẫu.', true);
    switchVbTab('templates');
    $('vbTplImportFile')?.click();
  });
  $('vbTplImportFile')?.addEventListener('change', function () {
    const fl = this.files;
    if (fl && fl.length) handleImportTemplateFiles(fl);
    this.value = '';
  });

  const vbDrop = $('vbTplDropZone');
  if (vbDrop) {
    vbDrop.addEventListener('click', () => $('vbTplImportFile')?.click());
    ['dragenter', 'dragover'].forEach((ev) => vbDrop.addEventListener(ev, (e) => { e.preventDefault(); vbDrop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => vbDrop.addEventListener(ev, (e) => { e.preventDefault(); vbDrop.classList.remove('over'); }));
    vbDrop.addEventListener('drop', (e) => {
      const fl = e.dataTransfer && e.dataTransfer.files;
      if (fl && fl.length) handleImportTemplateFiles(fl);
    });
  }

  // Nút tự động chuyển các chỗ chấm ...... / ……… thành {{biến}} thông minh theo nhãn đứng trước dấu hai chấm
  $('vbBtnDotsToVars')?.addEventListener('click', () => {
    const ta = $('vbTplNoiDung'); if (!ta) return;
    const raw = ta.value || '';
    let idx = 0; const used = new Set();
    const mkKey = (prefix) => {
      const cleanLbl = String(prefix || '').replace(/^[-•+\d.)\s]+/, '').trim();
      let base = normVbAscii(cleanLbl).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      if (base.length > 26) base = base.split('_').slice(-3).join('_');
      if (!base || base.length < 2) { idx++; base = 'muc_' + idx; }
      let k = base, n = 2;
      while (used.has(k) || AUTO_VARS.has(k)) { k = base + '_' + (n++); }
      used.add(k);
      return k;
    };
    let count = 0;
    const next = raw.split('\n').map((line) => {
      return line.replace(/([^:\n|]{0,40}:)?(\s*)(?:\.{3,}|…{2,}|_{4,})/g, (m, lbl, sp) => {
        count++;
        const key = mkKey(lbl ? lbl.replace(/:$/, '') : '');
        return `${lbl || ''}${sp || (lbl ? ' ' : '')}{{${key}}}`;
      });
    }).join('\n');
    if (!count) return say('ℹ️ Không thấy chỗ chấm trống (..., ……, ____) nào trong nội dung để chuyển đổi.', false);
    ta.value = next;
    say(`✨ Đã tự động chuyển ${count} chỗ trống thành biến {{...}} để tạo ô điền nhanh khi soạn!`, false);
  });

  $('vbBtnTplSave')?.addEventListener('click', async function () {
    if (!canEditVb) return say('Tài khoản chỉ xem không được sửa mẫu.', true);
    const payload = {
      id: $('vbTplId').value,
      ten: ($('vbTplTen').value || '').trim(),
      nhom: $('vbTplNhom').value || 'Khác',
      the_thuc: $('vbTplTheThuc').value,
      thu_tu: Number($('vbTplThuTu').value || 100),
      so_mau: ($('vbTplSoMau').value || '').trim(),
      tieu_de: ($('vbTplTieuDe').value || '').trim(),
      trich_yeu: ($('vbTplTrichYeu').value || '').trim(),
      kinh_gui: $('vbTplKinhGui').value || '',
      noi_dung: $('vbTplNoiDung').value || '',
      noi_nhan: $('vbTplNoiNhan').value || '',
      chuc_danh_ky: ($('vbTplChucDanhKy').value || '').trim(),
      nguoi_ky: ($('vbTplNguoiKy').value || '').trim(),
      header_cfg: (() => {
        const tm = normHeaderMode($('vbTplHeaderMode')?.value);
        if (tm === 'default') return null;
        return {
          mode: tm,
          org_parent: ($('vbTplOrgParent')?.value || '').trim(),
          org_unit: ($('vbTplOrgUnit')?.value || '').trim(),
          org_place: ($('vbTplOrgPlace')?.value || '').trim(),
          quoc_hieu: ($('vbTplQuocHieu')?.value || '').trim(),
          tieu_ngu: ($('vbTplTieuNgu')?.value || '').trim(),
          file_header: activeTplFileHeader || null,
        };
      })(),
    };
    if (!payload.ten) return say('⚠️ Vui lòng nhập Tên mẫu văn bản.', true);
    if ($('vbAutoFormatNd30')?.checked) { payload.tieu_de = payload.tieu_de.toLocaleUpperCase('vi-VN'); payload.chuc_danh_ky = payload.chuc_danh_ky.toLocaleUpperCase('vi-VN'); payload.kinh_gui = normalizeKinhGuiNd30(payload.kinh_gui); payload.noi_dung = normalizeTextNd30(payload.noi_dung, true); payload.noi_nhan = normalizeNoiNhanNd30(payload.noi_nhan); }
    const old = this.textContent; this.disabled = true; this.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'vb_mau_save', { user: loggedUser, token: loggedToken, data: JSON.stringify(payload) });
      if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Lưu mẫu thất bại.'), true);
      if (r.id) $('vbTplId').value = r.id;
      await refreshAllVbData(true);
      const saved = templates.find((x) => x.id === (r.id || payload.id));
      if (saved) fillTplForm(saved, false);
      say('✅ ' + r.message, false);
    } finally { this.disabled = false; this.textContent = old; }
  });

  $('vbBtnTplDel')?.addEventListener('click', async function () {
    const id = $('vbTplId').value; if (!id) return;
    const t = templates.find((x) => x.id === id);
    if (!confirm(`Xóa mẫu văn bản "${t ? t.ten : id}" khỏi Cloudflare D1?`)) return;
    const r = await apiFetch('POST', 'vb_mau_del', { user: loggedUser, token: loggedToken, id });
    if (r && r.success) {
      fillTplForm(null, false);
      await refreshAllVbData(true);
      say('✅ ' + r.message, false);
    } else say('⚠️ ' + ((r && r.message) || 'Không xóa được mẫu.'), true);
  });

  // ---- Sự kiện tắt / bật từng phần & tự động nhảy số ----
  $('vbMetaToggles')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mkey]');
    if (!b) return;
    const k = b.dataset.mkey;
    if (hiddenMetaParts[k]) delete hiddenMetaParts[k];
    else hiddenMetaParts[k] = true;
    renderPreviewA4();
  });
  $('vbSecToggles')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sidx]');
    if (!b || b.disabled) return;
    const k = String(b.dataset.sidx);
    if (hiddenSecParts[k]) delete hiddenSecParts[k];
    else hiddenSecParts[k] = true;
    renderPreviewA4();
  });
  $('vbAutoRenumber')?.addEventListener('change', function () {
    autoRenumberOn = !!this.checked;
    renderPreviewA4();
  });
  $('vbBtnEnableAllParts')?.addEventListener('click', () => {
    hiddenMetaParts = {};
    hiddenSecParts = {};
    renderPreviewA4();
    say('✅ Đã bật lại toàn bộ các phần của văn bản.', false);
  });
  $('vbBtnBakeToggles')?.addEventListener('click', () => {
    const curTxt = $('vbDocNoiDung')?.value || '';
    const { compiledBody } = computeSectionsState(curTxt, hiddenSecParts, autoRenumberOn);
    $('vbDocNoiDung').value = compiledBody;
    hiddenSecParts = {};
    renderPreviewA4();
    say('✅ Đã áp nội dung đã chọn và số thứ tự liên tiếp mới vào ô soạn thảo.', false);
  });
  $('vbTplNoiDung')?.addEventListener('input', updateTplSectionsPreview);

  function normalizeKinhGuiNd30(raw) {
    const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim().replace(/^[-•*]\s*/, '')).filter(Boolean);
    if (!lines.length) return '';
    return lines.map((l, idx) => {
      const base = l.replace(/[;.,]+$/, '').trim();
      return idx === lines.length - 1 ? (base + '.') : (base + ';');
    }).join('\n');
  }
  function normalizeNoiNhanNd30(raw) {
    const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!lines.length) return '';
    return lines.map((l, idx) => {
      const cleanL = l.replace(/^[-•*]\s*/, '').replace(/[;.,]+$/, '').trim();
      return '- ' + cleanL + (idx === lines.length - 1 ? '.' : ';');
    }).join('\n');
  }
  function normalizeTextNd30(raw, ensureEnding) {
    let lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
    lines = lines.map((line) => {
      const tr = line.trim();
      if (!tr) return '';
      if (tr.startsWith('|') && tr.endsWith('|')) return tr;
      let s = tr.replace(/[ \t]{2,}/g, ' ').replace(/Trân trọng cảm ơn!$/i, 'Trân trọng kính trình./.').replace(/!$/, './.');
      s = s.replace(/ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/gi, (m, d, mo, y) => {
        const dn = parseInt(d, 10), mn = parseInt(mo, 10);
        return `ngày ${dn < 10 ? '0' + dn : dn} tháng ${mn <= 2 ? '0' + mn : mn} năm ${y}`;
      });
      if (/^[•*]\s+/.test(s)) s = '- ' + s.replace(/^[•*]\s+/, '');
      return s;
    });
    const out = [];
    lines.forEach((l) => { if (l === '' && out.length && out[out.length - 1] === '') return; out.push(l); });
    // Tự bổ sung dấu kết thúc "./." ở đoạn cuối văn bản theo NĐ 30 (nếu không kết thúc bằng bảng Markdown)
    if (ensureEnding !== false && out.length) {
      let li = out.length - 1;
      while (li >= 0 && !out[li].trim()) li--;
      if (li >= 0) {
        const last = out[li].trim();
        if (!last.startsWith('|') && !last.endsWith('./.') && !last.endsWith(':') && !/^(?:[IVXLC]+\.|Điều\s+\d+|Mục\s+\d+)/.test(last)) {
          out[li] = last.replace(/\.+$/, '') + './.';
        }
      }
    }
    return out.join('\n').trim();
  }
  function applyNd30FormatToComposeForm() {
    if ($('vbDocTieuDe')) $('vbDocTieuDe').value = String($('vbDocTieuDe').value || '').trim().toLocaleUpperCase('vi-VN');
    if ($('vbDocChucDanhKy')) $('vbDocChucDanhKy').value = String($('vbDocChucDanhKy').value || '').trim().toLocaleUpperCase('vi-VN');
    if ($('vbDocKinhGui')) $('vbDocKinhGui').value = normalizeKinhGuiNd30($('vbDocKinhGui').value);
    if ($('vbDocNoiDung')) $('vbDocNoiDung').value = normalizeTextNd30($('vbDocNoiDung').value, true);
    if ($('vbDocNoiNhan')) $('vbDocNoiNhan').value = normalizeNoiNhanNd30($('vbDocNoiNhan').value);
    renderPreviewA4();
  }
  function applyNd30FormatToTplForm() {
    if ($('vbTplTieuDe')) $('vbTplTieuDe').value = String($('vbTplTieuDe').value || '').trim().toLocaleUpperCase('vi-VN');
    if ($('vbTplChucDanhKy')) $('vbTplChucDanhKy').value = String($('vbTplChucDanhKy').value || '').trim().toLocaleUpperCase('vi-VN');
    if ($('vbTplKinhGui')) $('vbTplKinhGui').value = normalizeKinhGuiNd30($('vbTplKinhGui').value);
    if ($('vbTplNoiDung')) $('vbTplNoiDung').value = normalizeTextNd30($('vbTplNoiDung').value, true);
    if ($('vbTplNoiNhan')) $('vbTplNoiNhan').value = normalizeNoiNhanNd30($('vbTplNoiNhan').value);
    updateTplSectionsPreview();
  }
  $('vbBtnTplNormalizeNd30')?.addEventListener('click', () => { applyNd30FormatToTplForm(); say('⚖️ Đã chuẩn hóa theo Nghị định 30/2020/NĐ-CP.', false); });
  $('vbBtnDocNormalizeNd30')?.addEventListener('click', () => {
    applyNd30FormatToComposeForm();
    say('⚖️ Đã chuẩn hóa nhanh thể thức & dấu câu theo Nghị định 30/2020/NĐ-CP!', false);
  });

  // ---- v96.3: AI BIÊN TẬP & CHUẨN HÓA TRỰC TIẾP VĂN BẢN TRONG KHUNG SOẠN THẢO ----
  let vbAiPendingEdit = null;
  let vbAiUndoSnap = null;
  function resetVbAiEditUi() {
    vbAiPendingEdit = null;
    vbAiUndoSnap = null;
    if ($('vbAiPreviewBox')) $('vbAiPreviewBox').style.display = 'none';
    if ($('vbAiUndoBtn')) $('vbAiUndoBtn').style.display = 'none';
    if ($('vbAiStatus')) $('vbAiStatus').textContent = '';
  }

  function captureComposeSnapForAi() {
    return {
      the_thuc: $('vbDocTheThuc')?.value || 'nd30',
      so_vb: $('vbDocSo')?.value || '',
      tieu_de: $('vbDocTieuDe')?.value || '',
      trich_yeu: $('vbDocTrichYeu')?.value || '',
      kinh_gui: $('vbDocKinhGui')?.value || '',
      noi_dung: $('vbDocNoiDung')?.value || '',
      noi_nhan: $('vbDocNoiNhan')?.value || '',
      chuc_danh_ky: $('vbDocChucDanhKy')?.value || '',
      sig_cfg: cloneCurrentVbSigCfg(),
    };
  }

  function restoreComposeSnapFromAi(snap) {
    if (!snap) return;
    if ($('vbDocTheThuc')) $('vbDocTheThuc').value = normTheThuc(snap.the_thuc);
    if ($('vbDocSo')) $('vbDocSo').value = snap.so_vb || '';
    if ($('vbDocTieuDe')) $('vbDocTieuDe').value = snap.tieu_de || '';
    if ($('vbDocTrichYeu')) $('vbDocTrichYeu').value = snap.trich_yeu || '';
    if ($('vbDocKinhGui')) $('vbDocKinhGui').value = snap.kinh_gui || '';
    if ($('vbDocNoiDung')) $('vbDocNoiDung').value = snap.noi_dung || '';
    if ($('vbDocNoiNhan')) $('vbDocNoiNhan').value = snap.noi_nhan || '';
    if ($('vbDocChucDanhKy')) $('vbDocChucDanhKy').value = snap.chuc_danh_ky || '';
    if (snap.sig_cfg && window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
      window.ND30Sig.setState('vanban', snap.sig_cfg, true);
    }
    renderPreviewA4();
  }

  async function runVbAiEdit(task, customInstr) {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được biên tập văn bản.', true);
    const curDoc = collectComposeDoc();
    const instr = String(customInstr || $('vbAiPromptInput')?.value || '').trim();
    if ((task === 'draft' || task === 'custom') && !instr && !curDoc.noi_dung && !curDoc.tieu_de) {
      if ($('vbAiStatus')) $('vbAiStatus').textContent = '⚠️ Hãy nhập yêu cầu cụ thể vào ô phía trên trước khi nhờ AI soạn/sửa.';
      $('vbAiPromptInput')?.focus();
      return;
    }
    const stEl = $('vbAiStatus');
    const prevBox = $('vbAiPreviewBox');
    const btnRun = $('vbBtnAiRun');
    const quickBtns = [...document.querySelectorAll('#vbAiEditorCard button[data-vb-ai]')];
    if (btnRun) btnRun.disabled = true;
    quickBtns.forEach((b) => { b.disabled = true; });
    if (prevBox) prevBox.style.display = 'none';
    if (stEl) stEl.textContent = '⏳ Trợ lý AI đang đọc & biên tập văn bản theo Nghị định 30/2020/NĐ-CP...';

    try {
      const r = await apiFetch('POST', 'ai_vb_edit', {
        user: loggedUser || '',
        token: loggedToken || '',
        task: task || 'nd30',
        instruction: instr,
        doc: JSON.stringify(curDoc),
      });
      if (!r || !r.success || !r.edited) {
        if (stEl) stEl.textContent = '⚠️ ' + ((r && r.message) || 'AI chưa phản hồi hợp lệ.');
        return;
      }
      vbAiPendingEdit = r.edited;
      if ($('vbAiPrevSummary')) $('vbAiPrevSummary').textContent = `✨ ${r.summary || 'AI đã đề xuất chỉnh sửa'} (${r.model || r.provider || 'AI'})`;
      if ($('vbAiPrevChanges')) {
        const ch = Array.isArray(r.changes) ? r.changes : [];
        $('vbAiPrevChanges').innerHTML = ch.length
          ? ch.map((x) => `<li>${esc(x)}</li>`).join('')
          : '<li>Đã rà soát và chuẩn hóa nội dung theo Nghị định 30/2020/NĐ-CP.</li>';
      }
      if ($('vbAiPrevText')) {
        const ed = r.edited;
        const lines = [];
        if (ed.tieu_de) lines.push('TIÊU ĐỀ: ' + ed.tieu_de);
        if (ed.trich_yeu) lines.push('TRÍCH YẾU: ' + ed.trich_yeu);
        if (ed.the_thuc) lines.push('THỂ THỨC: ' + (ed.the_thuc === 'cong_van' ? 'Công văn hành chính (Mẫu 1.5)' : (ed.the_thuc === 'don_gian' ? 'Đơn / Giấy cá nhân' : 'Chuẩn NĐ 30 đầy đủ')));
        if (ed.kinh_gui) lines.push('KÍNH GỬI:\n' + ed.kinh_gui);
        if (ed.noi_dung) lines.push('\nNỘI DUNG:\n' + ed.noi_dung);
        if (ed.noi_nhan) lines.push('\nNƠI NHẬN:\n' + ed.noi_nhan);
        if (ed.chuc_danh_ky) lines.push('\nCHỨC DANH KÝ: ' + ed.chuc_danh_ky);
        $('vbAiPrevText').textContent = lines.join('\n');
      }
      if (prevBox) prevBox.style.display = '';
      if (stEl) stEl.textContent = '✅ AI đã soạn xong — hãy kiểm tra rồi bấm "✅ Áp dụng vào văn bản".';
    } catch (e) {
      if (stEl) stEl.textContent = '❌ Lỗi kết nối AI: ' + (e && e.message ? e.message : e);
    } finally {
      if (btnRun) btnRun.disabled = false;
      quickBtns.forEach((b) => { b.disabled = false; });
    }
  }

  document.querySelectorAll('#vbAiEditorCard button[data-vb-ai]').forEach((btn) => {
    btn.addEventListener('click', () => runVbAiEdit(btn.dataset.vbAi || 'nd30'));
  });
  $('vbBtnAiRun')?.addEventListener('click', () => {
    const instr = ($('vbAiPromptInput')?.value || '').trim();
    const curDoc = collectComposeDoc();
    const task = (!curDoc.noi_dung && instr) ? 'draft' : (instr ? 'custom' : 'nd30');
    runVbAiEdit(task, instr);
  });
  $('vbAiPromptInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('vbBtnAiRun')?.click(); }
  });
  $('vbBtnAiApply')?.addEventListener('click', () => {
    if (!vbAiPendingEdit) return;
    vbAiUndoSnap = captureComposeSnapForAi();
    const ed = vbAiPendingEdit;
    if ($('vbDocTheThuc') && ed.the_thuc) $('vbDocTheThuc').value = normTheThuc(ed.the_thuc);
    if ($('vbDocSo') && ed.so_vb) $('vbDocSo').value = ed.so_vb;
    if ($('vbDocTieuDe') && ed.tieu_de) $('vbDocTieuDe').value = ed.tieu_de;
    if ($('vbDocTrichYeu') && ed.trich_yeu !== undefined) $('vbDocTrichYeu').value = ed.trich_yeu;
    if ($('vbDocKinhGui') && ed.kinh_gui !== undefined) $('vbDocKinhGui').value = normalizeKinhGuiNd30(ed.kinh_gui);
    if ($('vbDocNoiDung') && ed.noi_dung !== undefined) $('vbDocNoiDung').value = normalizeTextNd30(ed.noi_dung, true);
    if ($('vbDocNoiNhan') && ed.noi_nhan !== undefined) $('vbDocNoiNhan').value = normalizeNoiNhanNd30(ed.noi_nhan);
    if (ed.chuc_danh_ky) {
      if ($('vbDocChucDanhKy')) $('vbDocChucDanhKy').value = ed.chuc_danh_ky;
      const scfg = cloneCurrentVbSigCfg();
      if (scfg && Array.isArray(scfg.slots) && scfg.slots.length && window.ND30Sig && typeof window.ND30Sig.setState === 'function') {
        const activeSlots = scfg.slots.filter((s) => s.on);
        const lastSlot = activeSlots.length ? activeSlots[activeSlots.length - 1] : scfg.slots[scfg.slots.length - 1];
        if (lastSlot) lastSlot.title = ed.chuc_danh_ky;
        window.ND30Sig.setState('vanban', scfg, true);
      }
    }
    vbAiPendingEdit = null;
    if ($('vbAiPreviewBox')) $('vbAiPreviewBox').style.display = 'none';
    if ($('vbAiUndoBtn')) $('vbAiUndoBtn').style.display = '';
    if ($('vbAiStatus')) $('vbAiStatus').textContent = '✅ Đã áp dụng bản AI biên tập vào văn bản! Kiểm tra tờ A4 bên phải rồi bấm "💾 Lưu văn bản D1".';
    renderPreviewA4();
    say('✅ Đã áp dụng chỉnh sửa của AI vào văn bản (có thể bấm Hoàn tác nếu muốn).', false);
  });
  $('vbBtnAiDiscard')?.addEventListener('click', () => {
    vbAiPendingEdit = null;
    if ($('vbAiPreviewBox')) $('vbAiPreviewBox').style.display = 'none';
    if ($('vbAiStatus')) $('vbAiStatus').textContent = 'Đã bỏ qua đề xuất của AI.';
  });
  $('vbAiUndoBtn')?.addEventListener('click', () => {
    if (!vbAiUndoSnap) return;
    restoreComposeSnapFromAi(vbAiUndoSnap);
    vbAiUndoSnap = null;
    $('vbAiUndoBtn').style.display = 'none';
    if ($('vbAiStatus')) $('vbAiStatus').textContent = '↩️ Đã hoàn tác về nguyên bản trước khi AI sửa.';
    say('↩️ Đã hoàn tác văn bản về trạng thái trước khi AI áp dụng.', false);
  });
  $('vbvBtnAiEdit')?.addEventListener('click', () => {
    if (!viewerState.doc) return;
    const recOrSynth = viewerState.rec || { id: viewerState.doc.id, nhom: viewerState.doc.nhom, so_vb: viewerState.doc.so_vb, ngay_vb: viewerState.doc.ngay_vb, tieu_de: viewerState.doc.tieu_de, trich_yeu: viewerState.doc.trich_yeu, data: viewerState.doc };
    if (isViewerExcel()) {
      recOrSynth.data = Object.assign({}, recOrSynth.data || {}, { noi_dung: sheetsToMarkdownSummary(viewerState.file.sheets) });
    }
    viewerState.xlDirty = false;
    closeVbViewer();
    openSavedDocInCompose(recOrSynth, false);
    const card = $('vbAiEditorCard');
    if (card) {
      card.style.display = '';
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      $('vbAiPromptInput')?.focus();
    }
  });
  $('vbBtnSeedPresets')?.addEventListener('click', async function () {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được thêm mẫu.', true);
    const old = this.textContent; this.disabled = true; this.textContent = '⏳ Đang nạp...';
    try { const r = await apiFetch('POST', 'vb_mau_seed_presets', { user: loggedUser, token: loggedToken }); if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Lỗi nạp mẫu.'), true); await refreshAllVbData(true); say('✅ ' + r.message, false); } finally { this.disabled = false; this.textContent = old; }
  });
  function renderTplCatPills() {
    const box = $('vbTplCatPills'); if (!box) return;
    const cur = $('vbTplFilterNhom')?.value || '', counts = {};
    templates.forEach((t) => { counts[t.nhom || 'Khác'] = (counts[t.nhom || 'Khác'] || 0) + 1; });
    const cats = [''].concat(GROUPS_DEF.filter((g) => counts[g] > 0));
    box.innerHTML = cats.map((g) => `<button type="button" class="vb-cat-pill${cur === g ? ' on' : ''}" data-cat="${esc(g)}">${g ? `${esc(g)} (${counts[g]})` : `Tất cả (${templates.length})`}</button>`).join('');
  }
  $('vbTplCatPills')?.addEventListener('click', (e) => { const b = e.target.closest('.vb-cat-pill'); if (!b) return; if ($('vbTplFilterNhom')) $('vbTplFilterNhom').value = b.dataset.cat || ''; renderTplCatPills(); renderTemplateManagerList(); });
  let xlRows = [];
  function renderXlEditor() {
    const sc = $('vbXlScroll'), tbl = $('vbXlTable'), st = $('vbXlStatus'); if (!sc || !tbl) return;
    if (!xlRows.length) { sc.style.display = 'none'; if (st) st.innerHTML = 'Chưa có bảng trong ô soạn. Bấm <b>➕ Cột</b> hoặc <b>↻ Đọc từ văn bản</b>.'; return; }
    sc.style.display = '';
    if (st) st.textContent = `Đang chỉnh bảng ${xlRows[0].length} cột × ${Math.max(0, xlRows.length - 1)} dòng.`;
    tbl.innerHTML = '<thead><tr>' + xlRows[0].map((h, ci) => `<th><input type="text" data-r="0" data-c="${ci}" value="${escAttr(h)}"></th>`).join('') + '<th style="width:28px;">×</th></tr></thead><tbody>'
      + xlRows.slice(1).map((row, ri) => `<tr>${row.map((val, ci) => `<td><input type="text" data-r="${ri + 1}" data-c="${ci}" value="${escAttr(val)}"></td>`).join('')}<td style="text-align:center;"><button type="button" class="vb-sbtn del" data-xldel="${ri + 1}" style="padding:1px 5px;">×</button></td></tr>`).join('') + '</tbody>';
  }
  function extractFirstMdTableRange(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    let start = -1, end = -1;
    for (let i = 0; i < lines.length; i++) { const tr = lines[i].trim(); if (tr.startsWith('|') && tr.endsWith('|') && tr.split('|').length >= 3) { if (start < 0) start = i; end = i; } else if (start >= 0) break; }
    return { lines, start, end };
  }
  function loadXlFromDocText() {
    const { lines, start, end } = extractFirstMdTableRange($('vbDocNoiDung')?.value || '');
    if (start < 0) { xlRows = []; renderXlEditor(); return false; }
    const parsed = lines.slice(start, end + 1).map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim())).filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
    if (!parsed.length) { xlRows = []; renderXlEditor(); return false; }
    const maxC = parsed.reduce((m, r) => Math.max(m, r.length), 1);
    xlRows = parsed.map((r) => { const a = r.slice(0, maxC); while (a.length < maxC) a.push(''); return a; });
    renderXlEditor(); return true;
  }
  $('vbXlTable')?.addEventListener('input', (e) => { const inp = e.target; if (inp.tagName !== 'INPUT') return; const r = +inp.dataset.r, c = +inp.dataset.c; if (xlRows[r]) xlRows[r][c] = inp.value; });
  $('vbXlTable')?.addEventListener('click', (e) => { const b = e.target.closest('button[data-xldel]'); if (!b) return; const ri = +b.dataset.xldel; if (ri >= 1 && ri < xlRows.length) { xlRows.splice(ri, 1); renderXlEditor(); } });
  $('vbXlAddCol')?.addEventListener('click', () => { if (!xlRows.length) xlRows = [['STT', 'Nội dung', 'ĐVT', 'Số lượng', 'Ghi chú'], ['1', '', '', '', '']]; else { xlRows[0].push('Cột ' + (xlRows[0].length + 1)); for (let i = 1; i < xlRows.length; i++) xlRows[i].push(''); } renderXlEditor(); });
  $('vbXlDelCol')?.addEventListener('click', () => { if (!xlRows.length || xlRows[0].length <= 1) return; xlRows.forEach((r) => r.pop()); renderXlEditor(); });
  $('vbXlAddRow')?.addEventListener('click', () => { if (!xlRows.length) xlRows = [['STT', 'Nội dung', 'ĐVT', 'Số lượng', 'Ghi chú'], ['1', '', '', '', '']]; else { const nr = xlRows[0].map(() => ''); if (/^(stt|tt)$/i.test(xlRows[0][0] || '')) nr[0] = String(xlRows.length); xlRows.push(nr); } renderXlEditor(); });
  $('vbXlLoadFromDoc')?.addEventListener('click', () => { const ok = loadXlFromDocText(); say(ok ? '📊 Đã nạp bảng từ văn bản.' : 'ℹ️ Chưa có bảng — bấm ➕ Cột.', false); });
  $('vbXlApplyToDoc')?.addEventListener('click', () => {
    if (!xlRows.length) return say('Chưa có bảng để áp.', true);
    const md = rowsToMdTable(xlRows), ta = $('vbDocNoiDung'); if (!ta) return;
    const { lines, start, end } = extractFirstMdTableRange(ta.value);
    if (start >= 0) { lines.splice(start, end - start + 1, md); ta.value = lines.join('\n'); }
    else ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + md;
    renderPreviewA4(); say('✅ Đã áp bảng vào văn bản.', false);
  });
    // ---- Đọc & giữ nguyên định dạng gốc của file Excel (.xlsx/.xls/.csv), Word (.docx/.doc), PDF, HTML, TXT ----
  function arrayBufToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    const step = 8192;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }
  function base64ToBlob(b64, mime) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'application/octet-stream' });
  }
  function colIndexToLetter(c) {
    let s = '', n = c + 1;
    while (n > 0) { const rem = (n - 1) % 26; s = String.fromCharCode(65 + rem) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function extractExcelRichSheets(arrayBuf) {
    if (typeof XLSX === 'undefined') return [];
    const wb = (window.XLSXRead || XLSX).read(arrayBuf, { type: 'array', cellStyles: true, cellFormula: true });
    const normRgb = (cObj) => {
      if (!cObj) return '';
      const raw = String(cObj.rgb || '').replace(/^#/, '').trim();
      if (/^[0-9a-fA-F]{8}$/.test(raw)) return '#' + raw.slice(2).toLowerCase();
      if (/^[0-9a-fA-F]{6}$/.test(raw)) return '#' + raw.toLowerCase();
      return '';
    };
    return (wb.SheetNames || []).map((name) => {
      const ws = wb.Sheets[name];
      const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 }, e: { r: 9, c: 5 } };
      const maxR = Math.min(Math.max(ref.e.r, ref.s.r + 4), ref.s.r + 300);
      const maxC = Math.min(Math.max(ref.e.c, ref.s.c + 3), ref.s.c + 40);
      const rows = [];
      const styles = {};
      for (let r = ref.s.r; r <= maxR; r++) {
        const row = [];
        const relR = r - ref.s.r;
        for (let c = ref.s.c; c <= maxC; c++) {
          const relC = c - ref.s.c;
          const cell = ws[XLSX.utils.encode_cell({ r, c })];
          if (!cell) { row.push(''); continue; }
          const rawVal = cell.f ? ('=' + cell.f) : (cell.w !== undefined ? String(cell.w) : String(cell.v ?? ''));
          row.push(rawVal);
          if (cell.s && typeof cell.s === 'object') {
            const st = {};
            if (cell.s.font) {
              if (cell.s.font.bold) st.b = 1;
              if (cell.s.font.italic) st.i = 1;
              const fg = normRgb(cell.s.font.color);
              if (fg && fg !== '#000000') st.fg = fg;
            }
            if (cell.s.alignment && cell.s.alignment.horizontal) {
              const al = String(cell.s.alignment.horizontal).toLowerCase();
              if (al === 'center' || al === 'right' || al === 'left') st.h = al;
            }
            if (cell.s.fill && cell.s.fill.fgColor) {
              const bg = normRgb(cell.s.fill.fgColor);
              if (bg && bg !== '#ffffff' && bg !== '#000000') st.bg = bg;
            }
            if (Object.keys(st).length) styles[`${relR}:${relC}`] = st;
          }
        }
        rows.push(row);
      }
      while (rows.length > 5 && rows[rows.length - 1].every((v) => !String(v).trim())) rows.pop();
      const merges = (ws['!merges'] || []).map((m) => ({
        sr: m.s.r - ref.s.r, sc: m.s.c - ref.s.c,
        er: m.e.r - ref.s.r, ec: m.e.c - ref.s.c,
      })).filter((m) => m.sr >= 0 && m.sc >= 0 && m.er < rows.length && m.ec <= (maxC - ref.s.c));
      const numCols = rows.reduce((m, r) => Math.max(m, r.length), 1);
      const wsCols = Array.isArray(ws['!cols']) ? ws['!cols'] : [];
      const colWidths = Array.from({ length: numCols }, (_, ci) => {
        const wc = wsCols[ci + ref.s.c];
        if (wc && wc.wpx) return Math.max(54, Math.min(420, Math.round(wc.wpx)));
        if (wc && wc.wch) return Math.max(54, Math.min(420, Math.round(wc.wch * 8 + 14)));
        let maxLen = 6;
        for (let ri = 0; ri < Math.min(rows.length, 40); ri++) {
          const t = String((rows[ri] && rows[ri][ci]) || '');
          if (!t.startsWith('=')) maxLen = Math.max(maxLen, Math.min(42, t.length));
        }
        return Math.max(66, Math.min(280, maxLen * 8 + 20));
      });
      return { name, rows, merges, styles, colWidths };
    });
  }

  // ---- Xây dựng lại file .xlsx thật từ danh sách sheets (giữ nguyên tất cả sheet, công thức, gộp ô, kiểu chữ, màu, độ rộng cột) ----
  function buildWorkbookFromRichSheets(sheets) {
    const wb = XLSX.utils.book_new();
    const thinBorder = {
      top: { style: 'thin', color: { rgb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
      left: { style: 'thin', color: { rgb: 'CBD5E1' } },
      right: { style: 'thin', color: { rgb: 'CBD5E1' } },
    };
    const usedNames = new Set();
    (sheets || []).forEach((sh, si) => {
      const ws = {};
      const rows = Array.isArray(sh.rows) && sh.rows.length ? sh.rows : [['']];
      const maxC = rows.reduce((m, r) => Math.max(m, r.length), 1);
      const stMap = (sh.styles && typeof sh.styles === 'object') ? sh.styles : {};
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < maxC; c++) {
          const raw = rows[r] && rows[r][c] !== undefined ? String(rows[r][c]) : '';
          const st = stMap[`${r}:${c}`] || {};
          let cell;
          if (raw.startsWith('=') && raw.length > 1) {
            const evalVal = evalExcelCellDisplay(sh, r, c, new Set());
            const numVal = typeof evalVal === 'number' && !isNaN(evalVal) ? evalVal : undefined;
            cell = { t: numVal !== undefined ? 'n' : 's', f: raw.slice(1), v: numVal !== undefined ? numVal : String(evalVal) };
          } else if (raw !== '' && /^-?\d+(?:\.\d+)?$/.test(raw.trim())) {
            cell = { t: 'n', v: Number(raw.trim()) };
          } else {
            cell = { t: 's', v: raw };
          }
          const cs = {
            font: { name: 'Calibri', sz: 11, bold: !!st.b, italic: !!st.i, color: { rgb: (st.fg || '#000000').replace('#', '').toUpperCase() } },
            alignment: { horizontal: st.h || (cell.t === 'n' ? 'right' : 'left'), vertical: 'center', wrapText: true },
            border: thinBorder,
          };
          if (st.bg) cs.fill = { patternType: 'solid', fgColor: { rgb: st.bg.replace('#', '').toUpperCase() } };
          cell.s = cs;
          ws[XLSX.utils.encode_cell({ r, c })] = cell;
        }
      }
      ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length - 1), c: Math.max(0, maxC - 1) } });
      if (Array.isArray(sh.merges) && sh.merges.length) {
        ws['!merges'] = sh.merges.map((m) => ({ s: { r: m.sr, c: m.sc }, e: { r: m.er, c: m.ec } }));
      }
      if (Array.isArray(sh.colWidths) && sh.colWidths.length) {
        ws['!cols'] = sh.colWidths.map((w) => ({ wpx: Math.max(48, Math.round(w || 90)) }));
      }
      let sName = String(sh.name || `Sheet${si + 1}`).replace(/[\\/?*\[\]:]/g, ' ').trim().slice(0, 31) || `Sheet${si + 1}`;
      let base = sName, k = 2;
      while (usedNames.has(sName.toLowerCase())) { sName = base.slice(0, 27) + '_' + (k++); }
      usedNames.add(sName.toLowerCase());
      XLSX.utils.book_append_sheet(wb, ws, sName);
    });
    return wb;
  }

  function sheetsToMarkdownSummary(sheets) {
    const parts = [];
    const multi = (sheets || []).length > 1;
    (sheets || []).forEach((sh, si) => {
      const evaluated = (sh.rows || []).map((row, r) =>
        (row || []).map((_, c) => {
          const val = evalExcelCellDisplay(sh, r, c, new Set());
          return val === '' || val === null || val === undefined ? '' : String(val);
        })
      );
      const md = rowsToMdTable(evaluated);
      if (!md) return;
      if (multi) parts.push(`${si + 1}. ${String(sh.name || 'Sheet').toUpperCase()}\n${md}`);
      else parts.push(md);
    });
    return parts.join('\n\n').slice(0, 75000);
  }

  // ---- Bộ tính công thức Excel trực tiếp trên trình duyệt (=SUM, =AVERAGE, =MIN, =MAX, =COUNT, =ROUND, + - * / ô A1:B10) ----
  function parseCellRef(refStr) {
    const m = String(refStr || '').trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
    if (!m) return null;
    let col = 0;
    for (let i = 0; i < m[1].length; i++) col = col * 26 + (m[1].charCodeAt(i) - 64);
    return { r: parseInt(m[2], 10) - 1, c: col - 1 };
  }

  function toExcelNumber(val) {
    if (typeof val === 'number') return isNaN(val) ? NaN : val;
    const s = String(val ?? '').trim();
    if (!s) return 0;
    const cleaned = s.replace(/,/g, '');
    if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) return Number(cleaned);
    return NaN;
  }

  function evalExcelCellDisplay(sheet, r, c, visited) {
    const raw = (sheet && sheet.rows && sheet.rows[r] && sheet.rows[r][c] !== undefined) ? String(sheet.rows[r][c]) : '';
    if (!raw.startsWith('=') || raw.length <= 1) return raw;
    const key = `${r}:${c}`;
    if (visited.has(key)) return '#VÒNG!';
    visited.add(key);
    try {
      let expr = raw.slice(1).trim();
      const getRangeNums = (aRef, bRef) => {
        const a = parseCellRef(aRef), b = parseCellRef(bRef);
        if (!a || !b) return [];
        const r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
        const c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
        const nums = [];
        for (let rr = r1; rr <= r2; rr++) {
          for (let cc = c1; cc <= c2; cc++) {
            const rawCell = (sheet.rows[rr] && sheet.rows[rr][cc] !== undefined) ? String(sheet.rows[rr][cc]).trim() : '';
            if (!rawCell) continue;
            const v = evalExcelCellDisplay(sheet, rr, cc, new Set(visited));
            const n = toExcelNumber(v);
            if (!isNaN(n)) nums.push(n);
          }
        }
        return nums;
      };
      // Xử lý các hàm tổng hợp SUM / AVERAGE / AVG / MIN / MAX / COUNT / ROUND
      for (let pass = 0; pass < 6; pass++) {
        const next = expr.replace(/\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT|ROUND)\s*\(([^()]*)\)/gi, (_, fnRaw, argsStr) => {
          const fn = fnRaw.toUpperCase();
          const parts = argsStr.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
          if (fn === 'ROUND') {
            const v0 = evalSafeArith(parts[0] || '0', sheet, visited);
            const digits = Math.max(0, Math.min(6, parseInt(parts[1] || '0', 10) || 0));
            const fac = Math.pow(10, digits);
            return String(Math.round(v0 * fac) / fac);
          }
          const nums = [];
          parts.forEach((p) => {
            if (p.includes(':')) {
              const [a, b] = p.split(':');
              nums.push(...getRangeNums(a, b));
            } else {
              const v = evalSafeArith(p, sheet, visited);
              if (!isNaN(v)) nums.push(v);
            }
          });
          if (fn === 'SUM') return String(nums.reduce((s, x) => s + x, 0));
          if (fn === 'AVERAGE' || fn === 'AVG') return String(nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : 0);
          if (fn === 'MIN') return String(nums.length ? Math.min(...nums) : 0);
          if (fn === 'MAX') return String(nums.length ? Math.max(...nums) : 0);
          if (fn === 'COUNT') return String(nums.length);
          return '0';
        });
        if (next === expr) break;
        expr = next;
      }
      const res = evalSafeArith(expr, sheet, visited);
      if (typeof res === 'number' && !isNaN(res) && isFinite(res)) {
        return Math.round(res * 1000000) / 1000000;
      }
      return '#LỖI!';
    } catch (e) {
      return '#LỖI!';
    }
  }

  function evalSafeArith(exprStr, sheet, visited) {
    const replaced = String(exprStr || '').replace(/\$?[A-Za-z]{1,2}\$?\d+/g, (tok) => {
      const p = parseCellRef(tok);
      if (!p) return '0';
      const v = evalExcelCellDisplay(sheet, p.r, p.c, new Set(visited));
      const n = toExcelNumber(v);
      return isNaN(n) ? '0' : String(n);
    });
    if (!/^[\d\s+\-*/().]+$/.test(replaced)) return NaN;
    // Bộ phân tích biểu thức số học an toàn (recursive descent, không dùng eval/Function)
    const tokens = replaced.match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];
    function parseExpr() {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? (left + right) : (left - right);
      }
      return left;
    }
    function parseTerm() {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parseFactor();
        left = op === '*' ? (left * right) : (right === 0 ? NaN : left / right);
      }
      return left;
    }
    function parseFactor() {
      const t = peek();
      if (t === '+') { consume(); return parseFactor(); }
      if (t === '-') { consume(); return -parseFactor(); }
      if (t === '(') { consume(); const v = parseExpr(); if (peek() === ')') consume(); return v; }
      if (t !== undefined && /^\d/.test(t)) { consume(); return Number(t); }
      return NaN;
    }
    const val = parseExpr();
    return pos === tokens.length ? val : NaN;
  }

  async function extractDocxRichHtml(arrayBuf) {
    const xmlStr = await extractZipEntryUtf8(arrayBuf, 'word/document.xml');
    const xml = new DOMParser().parseFromString(xmlStr, 'application/xml');
    if (xml.querySelector('parsererror')) return '';
    const body = xml.getElementsByTagNameNS('*', 'body')[0] || xml.documentElement;
    const lnOf = (n) => (n && (n.localName || String(n.nodeName || '').replace(/^.*:/, ''))) || '';
    const getAttr = (el, key) => {
      if (!el || !el.attributes) return '';
      for (const a of el.attributes) {
        if ((a.localName || a.name.replace(/^.*:/, '')) === key) return a.value || '';
      }
      return '';
    };

    const parseBorderNode = (node) => {
      if (!node) return null;
      const val = String(getAttr(node, 'val') || '').trim().toLowerCase();
      if (!val) return null;
      if (val === 'none' || val === 'nil' || val === 'clear') return { none: true };
      const szRaw = parseInt(getAttr(node, 'sz'), 10);
      if (Number.isFinite(szRaw) && szRaw === 0) return { none: true };
      const pt = Number.isFinite(szRaw) && szRaw > 0 ? Math.max(0.5, Math.min(3, szRaw / 8)) : 0.75;
      const colRaw = String(getAttr(node, 'color') || '').trim();
      if (colRaw.toLowerCase() === 'ffffff') return { none: true };
      const color = /^[0-9a-f]{6}$/i.test(colRaw) ? ('#' + colRaw) : '#000000';
      let cssStyle = 'solid';
      if (val === 'double') cssStyle = 'double';
      else if (val.includes('dot')) cssStyle = 'dotted';
      else if (val.includes('dash')) cssStyle = 'dashed';
      return { none: false, css: `${pt.toFixed(2).replace(/\.00$/, '')}pt ${cssStyle} ${color}` };
    };
    const parseBordersBox = (boxNode) => {
      if (!boxNode) return {};
      const res = {};
      for (const ch of boxNode.childNodes) {
        if (ch.nodeType !== 1) continue;
        const ln = lnOf(ch);
        const side = ln === 'start' ? 'left' : (ln === 'end' ? 'right' : ln);
        if (['top', 'bottom', 'left', 'right', 'insideH', 'insideV'].includes(side)) {
          const parsed = parseBorderNode(ch);
          if (parsed) res[side] = parsed;
        }
      }
      return res;
    };

    // Đọc word/styles.xml: cỡ chữ mặc định & viền các Table Style
    const rawTblStyles = {};
    let defaultFontPt = 13;
    try {
      const stylesStr = await extractZipEntryUtf8(arrayBuf, 'word/styles.xml');
      const sXml = new DOMParser().parseFromString(stylesStr, 'application/xml');
      if (!sXml.querySelector('parsererror')) {
        const docDef = sXml.getElementsByTagNameNS('*', 'docDefaults')[0];
        if (docDef) {
          const szEl = docDef.getElementsByTagNameNS('*', 'sz')[0];
          const v = szEl ? parseInt(getAttr(szEl, 'val'), 10) : 0;
          if (v >= 16 && v <= 40) defaultFontPt = v / 2;
        }
        const sNodes = sXml.getElementsByTagNameNS('*', 'style');
        for (const sn of sNodes) {
          const sType = getAttr(sn, 'type');
          const sid = getAttr(sn, 'styleId');
          if (!sid) continue;
          if (sType === 'paragraph' && (getAttr(sn, 'default') === '1' || /^normal$/i.test(sid))) {
            const szEl = sn.getElementsByTagNameNS('*', 'sz')[0];
            const v = szEl ? parseInt(getAttr(szEl, 'val'), 10) : 0;
            if (v >= 16 && v <= 40) defaultFontPt = v / 2;
          }
          if (sType !== 'table') continue;
          let basedOn = '', borders = {};
          for (const ch of sn.childNodes) {
            if (ch.nodeType !== 1) continue;
            const ln = lnOf(ch);
            if (ln === 'basedOn') basedOn = getAttr(ch, 'val');
            else if (ln === 'tblPr') {
              for (const tp of ch.childNodes) {
                if (tp.nodeType === 1 && lnOf(tp) === 'tblBorders') borders = Object.assign(borders, parseBordersBox(tp));
              }
            }
          }
          rawTblStyles[sid] = { basedOn, borders };
        }
      }
    } catch (eSt) {}

    // Đọc lề trang thật từ w:sectPr > w:pgMar (twips -> px ở 96dpi: 1px = 15 twips)
    let padTop = 36, padRight = 38, padBottom = 36, padLeft = 56;
    const sectPr = body.getElementsByTagNameNS('*', 'sectPr')[0];
    if (sectPr) {
      const pgMar = sectPr.getElementsByTagNameNS('*', 'pgMar')[0];
      if (pgMar) {
        const toPx = (k, defV, lo, hi) => {
          const v = parseInt(getAttr(pgMar, k), 10);
          return Number.isFinite(v) && v >= 0 ? Math.max(lo, Math.min(hi, Math.round(v / 15))) : defV;
        };
        padTop = toPx('top', 36, 18, 80);
        padRight = toPx('right', 38, 18, 76);
        padBottom = toPx('bottom', 36, 18, 80);
        padLeft = toPx('left', 56, 22, 110);
      }
    }

    const resolveTblStyleBorders = (styleId) => {
      if (!styleId) return {};
      const chain = [];
      let cur = styleId;
      const seen = new Set();
      while (cur && rawTblStyles[cur] && !seen.has(cur)) {
        seen.add(cur);
        chain.unshift(rawTblStyles[cur].borders);
        cur = rawTblStyles[cur].basedOn;
      }
      const merged = Object.assign({}, ...chain);
      if (!Object.keys(merged).length && /tablegrid|gridtable/i.test(styleId)) {
        const defB = { none: false, css: '0.75pt solid #000000' };
        return { top: defB, bottom: defB, left: defB, right: defB, insideH: defB, insideV: defB };
      }
      return merged;
    };

    const renderRun = (rNode) => {
      let b = false, it = false, u = false, sz = 0, color = '', txt = '';
      for (const ch of rNode.childNodes) {
        if (ch.nodeType !== 1) continue;
        const ln = lnOf(ch);
        if (ln === 'rPr') {
          for (const pr of ch.childNodes) {
            if (pr.nodeType !== 1) continue;
            const pl = lnOf(pr);
            if (pl === 'b' && getAttr(pr, 'val') !== '0' && getAttr(pr, 'val') !== 'false') b = true;
            if (pl === 'i' && getAttr(pr, 'val') !== '0' && getAttr(pr, 'val') !== 'false') it = true;
            if (pl === 'u' && getAttr(pr, 'val') !== 'none') u = true;
            if (pl === 'sz') { const v = parseInt(getAttr(pr, 'val'), 10); if (v > 0) sz = v / 2; }
            if (pl === 'color') { const cv = getAttr(pr, 'val'); if (/^[0-9a-f]{6}$/i.test(cv) && cv.toLowerCase() !== '000000') color = '#' + cv; }
          }
        } else if (ln === 't' || ln === 'delText') txt += esc(ch.textContent || '');
        else if (ln === 'tab') txt += '&nbsp;&nbsp;&nbsp;&nbsp;';
        else if (ln === 'br' || ln === 'cr') txt += '<br>';
      }
      if (!txt) return '';
      let st = '';
      if (b) st += 'font-weight:bold;';
      if (it) st += 'font-style:italic;';
      if (u) st += 'text-decoration:underline;';
      if (sz && sz >= 8 && sz <= 36) st += `font-size:${sz}pt;`;
      if (color) st += `color:${color};`;
      return st ? `<span style="${st}">${txt}</span>` : txt;
    };

    const renderPara = (pNode) => {
      let align = '', indent = '', inner = '', bdrBot = '', spBefore = '', spAfter = '';
      for (const ch of pNode.childNodes) {
        if (ch.nodeType !== 1) continue;
        const ln = lnOf(ch);
        if (ln === 'pPr') {
          for (const pr of ch.childNodes) {
            if (pr.nodeType !== 1) continue;
            const pl = lnOf(pr);
            if (pl === 'jc') {
              const v = getAttr(pr, 'val');
              if (v === 'center') align = 'center';
              else if (v === 'right') align = 'right';
              else if (v === 'both' || v === 'distribute') align = 'justify';
            } else if (pl === 'ind') {
              const fl = parseInt(getAttr(pr, 'firstLine'), 10);
              if (fl > 200) indent = `text-indent:${Math.min(2.5, (fl / 567)).toFixed(2)}cm;`;
            } else if (pl === 'pBdr') {
              const bObj = parseBordersBox(pr);
              if (bObj.bottom && !bObj.bottom.none) bdrBot = `border-bottom:${bObj.bottom.css};padding-bottom:2px;`;
            } else if (pl === 'spacing') {
              const bf = parseInt(getAttr(pr, 'before'), 10);
              const af = parseInt(getAttr(pr, 'after'), 10);
              if (Number.isFinite(bf) && bf >= 0) spBefore = `margin-top:${Math.min(24, Math.round(bf / 20))}pt;`;
              if (Number.isFinite(af) && af >= 0) spAfter = `margin-bottom:${Math.min(24, Math.round(af / 20))}pt;`;
            }
          }
        } else if (ln === 'r') inner += renderRun(ch);
        else if (ln === 'hyperlink') {
          for (const hr of ch.childNodes) if (hr.nodeType === 1 && lnOf(hr) === 'r') inner += renderRun(hr);
        }
      }
      const mCss = (spBefore || spAfter) ? `${spBefore || 'margin-top:2px;'}${spAfter || 'margin-bottom:2px;'}` : 'margin:3px 0;';
      if (!inner.trim()) return `<p style="${mCss}${bdrBot}">&nbsp;</p>`;
      return `<p style="${mCss}${align ? 'text-align:' + align + ';' : ''}${indent}${bdrBot}">${inner}</p>`;
    };

    const renderTbl = (tblNode) => {
      let styleId = '';
      let ownTblBorders = {};
      const gridCols = [];
      for (const ch of tblNode.childNodes) {
        if (ch.nodeType !== 1) continue;
        const ln = lnOf(ch);
        if (ln === 'tblPr') {
          for (const tp of ch.childNodes) {
            if (tp.nodeType !== 1) continue;
            const tpl = lnOf(tp);
            if (tpl === 'tblStyle') styleId = getAttr(tp, 'val');
            else if (tpl === 'tblBorders') ownTblBorders = Object.assign(ownTblBorders, parseBordersBox(tp));
          }
        } else if (ln === 'tblGrid') {
          for (const gc of ch.childNodes) {
            if (gc.nodeType === 1 && lnOf(gc) === 'gridCol') {
              const w = parseInt(getAttr(gc, 'w'), 10);
              if (w > 0) gridCols.push(w);
            }
          }
        }
      }
      const baseTblBorders = Object.assign({}, resolveTblStyleBorders(styleId), ownTblBorders);

      const trNodes = [...tblNode.childNodes].filter((n) => n.nodeType === 1 && lnOf(n) === 'tr');
      const parsedRows = [];
      let maxGridCols = gridCols.length;
      const vMergeTracker = {};

      trNodes.forEach((tr, rIdx) => {
        let gridBefore = 0, gridAfter = 0;
        let rowBordersEx = null;
        for (const ch of tr.childNodes) {
          if (ch.nodeType !== 1) continue;
          const ln = lnOf(ch);
          if (ln === 'trPr') {
            for (const pr of ch.childNodes) {
              if (pr.nodeType !== 1) continue;
              const pl = lnOf(pr);
              if (pl === 'gridBefore') gridBefore = Math.max(0, parseInt(getAttr(pr, 'val'), 10) || 0);
              else if (pl === 'gridAfter') gridAfter = Math.max(0, parseInt(getAttr(pr, 'val'), 10) || 0);
            }
          } else if (ln === 'tblPrEx') {
            for (const ex of ch.childNodes) {
              if (ex.nodeType === 1 && lnOf(ex) === 'tblBorders') {
                rowBordersEx = Object.assign(rowBordersEx || {}, parseBordersBox(ex));
              }
            }
          }
        }
        const tcNodes = [...tr.childNodes].filter((n) => n.nodeType === 1 && lnOf(n) === 'tc');
        const rowCells = [];
        let colCursor = gridBefore;
        let rowTcWSum = 0;
        tcNodes.forEach((tc) => {
          let colspan = 1;
          let vMerge = '';
          let tcBorders = {};
          let vAlign = '';
          let bgHex = '';
          let tcW = 0;
          let cellInner = '';
          for (const ch of tc.childNodes) {
            if (ch.nodeType !== 1) continue;
            const ln = lnOf(ch);
            if (ln === 'tcPr') {
              for (const pr of ch.childNodes) {
                if (pr.nodeType !== 1) continue;
                const pl = lnOf(pr);
                if (pl === 'gridSpan') { const v = parseInt(getAttr(pr, 'val'), 10); if (v > 1) colspan = v; }
                else if (pl === 'vMerge') { vMerge = getAttr(pr, 'val') === 'restart' ? 'restart' : 'continue'; }
                else if (pl === 'tcBorders') { tcBorders = Object.assign(tcBorders, parseBordersBox(pr)); }
                else if (pl === 'vAlign') { const vv = getAttr(pr, 'val'); if (vv === 'center') vAlign = 'middle'; else if (vv === 'bottom') vAlign = 'bottom'; }
                else if (pl === 'shd') { const fill = getAttr(pr, 'fill'); if (/^[0-9a-f]{6}$/i.test(fill) && fill.toLowerCase() !== 'ffffff') bgHex = '#' + fill; }
                else if (pl === 'tcW') { const wv = parseInt(getAttr(pr, 'w'), 10); if (wv > 0 && getAttr(pr, 'type') !== 'pct') tcW = wv; }
              }
            } else if (ln === 'p') {
              cellInner += renderPara(ch);
            } else if (ln === 'tbl') {
              cellInner += renderTbl(ch);
            }
          }
          const colStart = colCursor;
          const colEnd = colCursor + colspan;
          colCursor = colEnd;
          if (tcW > 0) rowTcWSum += tcW;
          if (colEnd + gridAfter > maxGridCols) maxGridCols = colEnd + gridAfter;

          if (vMerge === 'continue' && vMergeTracker[colStart]) {
            const origin = vMergeTracker[colStart];
            origin.rowspan++;
            origin.endRow = rIdx;
            if (tcBorders.bottom) origin.tcBorders.bottom = tcBorders.bottom;
            return;
          }
          const cellObj = {
            rIdx, endRow: rIdx, colStart, colEnd, colspan, rowspan: 1,
            tcBorders, vAlign, bgHex, tcW, html: cellInner || '&nbsp;',
          };
          if (vMerge === 'restart') vMergeTracker[colStart] = cellObj;
          else delete vMergeTracker[colStart];
          rowCells.push(cellObj);
        });
        parsedRows.push({ cells: rowCells, colEndTotal: colCursor, gridBefore, gridAfter, rowBordersEx, rowTcWSum });
      });

      const numRows = parsedRows.length;
      if (!numRows) return '';

      // Kiểm tra nếu các hàng có tổng số cột/grid lệch nhau (VD: bảng 5 cột dữ liệu + hàng 4 cột chữ ký bị thò ra phải trong Word)
      // -> Tự tách thành các khối bảng căn chuẩn 100% chiều ngang theo đúng tcW của từng hàng (không bao giờ bị lệch/thò cột!)
      const hasVerticalSpan = parsedRows.some((r) => r.cells.some((c) => c.rowspan > 1));
      const colEndSet = new Set(parsedRows.map((r) => r.colEndTotal + r.gridAfter));
      const hasMismatchedRowWidths = !hasVerticalSpan && colEndSet.size > 1;

      const sideCssFor = (cell, side, rowObj, grpStart, grpEnd, grpMaxCol) => {
        const effTbl = rowObj.rowBordersEx ? Object.assign({}, baseTblBorders, rowObj.rowBordersEx) : baseTblBorders;
        const tcB = cell.tcBorders[side];
        if (tcB) return tcB.none ? 'none' : tcB.css;
        let tb = null;
        if (side === 'top') tb = cell.rIdx === grpStart ? (cell.rIdx === 0 ? effTbl.top : effTbl.insideH) : effTbl.insideH;
        else if (side === 'bottom') tb = cell.endRow >= grpEnd ? (cell.endRow >= numRows - 1 ? effTbl.bottom : effTbl.insideH) : effTbl.insideH;
        else if (side === 'left') tb = cell.colStart === 0 ? effTbl.left : effTbl.insideV;
        else if (side === 'right') tb = cell.colEnd >= grpMaxCol ? effTbl.right : effTbl.insideV;
        if (!tb || tb.none) return 'none';
        return tb.css;
      };

      const renderRowGroupTable = (rowsSlice, grpStart, grpEnd, usePerCellTcW, isSplitPart) => {
        const grpMaxCol = Math.max(1, ...rowsSlice.map((r) => r.colEndTotal + r.gridAfter));
        const sameCols = rowsSlice.every((r) => r.cells.length === rowsSlice[0].cells.length && !r.gridBefore && !r.gridAfter);
        let colgroupHtml = '';
        if (usePerCellTcW && sameCols && rowsSlice[0].rowTcWSum > 0) {
          const tot = rowsSlice[0].rowTcWSum;
          colgroupHtml = '<colgroup>' + rowsSlice[0].cells.map((c) => `<col style="width:${(((c.tcW || (tot / rowsSlice[0].cells.length)) * 100) / tot).toFixed(2)}%;">`).join('') + '</colgroup>';
        } else if (!usePerCellTcW && gridCols.length >= grpMaxCol) {
          const sl = gridCols.slice(0, grpMaxCol);
          const tot = sl.reduce((a, b) => a + b, 0);
          if (tot > 0) colgroupHtml = '<colgroup>' + sl.map((w) => `<col style="width:${((w * 100) / tot).toFixed(2)}%;">`).join('') + '</colgroup>';
        }
        const mTop = isSplitPart && grpStart > 0 ? '0' : '6px';
        const mBot = isSplitPart && grpEnd < numRows - 1 ? '0' : '6px';
        let h = `<table style="width:100%;border-collapse:collapse;margin:${mTop} 0 ${mBot} 0;${colgroupHtml ? 'table-layout:fixed;' : ''}">${colgroupHtml}<tbody>`;
        rowsSlice.forEach((rObj) => {
          h += '<tr>';
          if (rObj.gridBefore > 0 && !usePerCellTcW) {
            h += `<td colspan="${rObj.gridBefore}" style="border:none;padding:0;"></td>`;
          }
          rObj.cells.forEach((cell, ci) => {
            const effColspan = (!usePerCellTcW && ci === rObj.cells.length - 1 && !rObj.gridAfter && cell.colEnd < grpMaxCol)
              ? (cell.colspan + (grpMaxCol - cell.colEnd))
              : (usePerCellTcW ? 1 : cell.colspan);
            const effCell = effColspan !== cell.colspan ? Object.assign({}, cell, { colEnd: cell.colStart + effColspan }) : cell;
            const bTop = sideCssFor(effCell, 'top', rObj, grpStart, grpEnd, usePerCellTcW ? rObj.colEndTotal : grpMaxCol);
            const bRight = sideCssFor(effCell, 'right', rObj, grpStart, grpEnd, usePerCellTcW ? rObj.colEndTotal : grpMaxCol);
            const bBottom = sideCssFor(effCell, 'bottom', rObj, grpStart, grpEnd, usePerCellTcW ? rObj.colEndTotal : grpMaxCol);
            const bLeft = sideCssFor(effCell, 'left', rObj, grpStart, grpEnd, usePerCellTcW ? rObj.colEndTotal : grpMaxCol);
            let st = `border-top:${bTop};border-right:${bRight};border-bottom:${bBottom};border-left:${bLeft};padding:4px 6px;vertical-align:${cell.vAlign || 'top'};`;
            if (cell.bgHex) st += `background:${cell.bgHex};`;
            if (usePerCellTcW && !colgroupHtml && rObj.rowTcWSum > 0 && cell.tcW > 0) {
              st += `width:${((cell.tcW * 100) / rObj.rowTcWSum).toFixed(2)}%;`;
            }
            const attrs = (effColspan > 1 ? ` colspan="${effColspan}"` : '') + (cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : '');
            h += `<td${attrs} style="${st}">${cell.html}</td>`;
          });
          if (rObj.gridAfter > 0 && !usePerCellTcW) {
            h += `<td colspan="${rObj.gridAfter}" style="border:none;padding:0;"></td>`;
          }
          h += '</tr>';
        });
        return h + '</tbody></table>';
      };

      if (hasMismatchedRowWidths) {
        const groups = [];
        parsedRows.forEach((rObj, idxR) => {
          const sigKey = `${rObj.colEndTotal}|${rObj.cells.length}|${rObj.gridBefore}|${rObj.gridAfter}`;
          const prev = groups[groups.length - 1];
          if (prev && prev.sigKey === sigKey) {
            prev.rows.push(rObj);
            prev.end = idxR;
          } else {
            groups.push({ sigKey, start: idxR, end: idxR, rows: [rObj] });
          }
        });
        return groups.map((g) => renderRowGroupTable(g.rows, g.start, g.end, true, true)).join('');
      }

      return renderRowGroupTable(parsedRows, 0, numRows - 1, false, false);
    };

    let out = '';
    for (const ch of body.childNodes) {
      if (ch.nodeType !== 1) continue;
      const ln = lnOf(ch);
      if (ln === 'p') out += renderPara(ch);
      else if (ln === 'tbl') out += renderTbl(ch);
    }
    return `<div class="vbv-docx-v3" data-docx-v="3" style="padding:${padTop}px ${padRight}px ${padBottom}px ${padLeft}px;font-size:${defaultFontPt}pt;line-height:1.42;">${out}</div>`;
  }

  function sanitizePreviewHtml(rawHtml) {
    const src = String(rawHtml || '');
    if (!src) return '';
    if (typeof DOMParser !== 'undefined') {
      try {
        const doc = new DOMParser().parseFromString(src, 'text/html');
        const badTags = doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, base, meta, link, form, input, button, textarea, select, noscript, template');
        badTags.forEach((el) => el.remove());
        const urlAttrs = new Set(['href', 'src', 'xlink:href', 'action', 'poster', 'background']);
        const allEls = doc.body ? doc.body.querySelectorAll('*') : [];
        allEls.forEach((el) => {
          [...el.attributes].forEach((attr) => {
            const name = String(attr.name || '').toLowerCase();
            const val = String(attr.value || '');
            if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'ping') {
              el.removeAttribute(attr.name);
              return;
            }
            if (urlAttrs.has(name)) {
              const norm = val.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
              if (/^(?:javascript|vbscript):/i.test(norm) || /^data:(?:text\/html|application\/|image\/svg\+xml)/i.test(norm)) {
                el.removeAttribute(attr.name);
                return;
              }
            }
            if (name === 'style' && /(?:expression\s*\(|javascript:|vbscript:|@import|-moz-binding|behavior\s*:)/i.test(val)) {
              el.removeAttribute(attr.name);
            }
          });
        });
        return doc.body ? doc.body.innerHTML : '';
      } catch (e) {}
    }
    return src
      .replace(/<(?:script|iframe|frame|object|embed|applet|base|meta|link|form)\b[^>]*>[\s\S]*?<\/(?:script|iframe|frame|object|embed|applet|form)>/gi, '')
      .replace(/<(?:script|iframe|frame|object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\b(?:javascript|vbscript)\s*:/gi, '');
  }

  async function buildOriginalFileBundle(file) {
    const name = String(file.name || 'file');
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
    if (vbGdriveConfigured === false && file.size > VB_NO_GDRIVE_MAX_BYTES) {
      throw new Error(`Tệp vượt quá 2 MB (${(file.size / 1048576).toFixed(2)} MB) — bị chặn do chưa liên kết Google Drive! Hãy vào Admin → 💾 Sao lưu → ⚙️ Cài đặt tự động dán Google Apps Script URL để tự lưu sang Drive (tối đa 15 MB).`);
    }
    const buf = await file.arrayBuffer();
    const u8 = new Uint8Array(buf);
    const mime = file.type || (ext === 'pdf' ? 'application/pdf' : (ext === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : (ext === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/octet-stream')));
    if (buf.byteLength > 15 * 1024 * 1024) {
      throw new Error('Tệp vượt quá 15 MB. Vui lòng nén hoặc tách nhỏ tệp trước khi tải lên.');
    }
    if (vbGdriveConfigured === false && buf.byteLength > VB_NO_GDRIVE_MAX_BYTES) {
      throw new Error(`Tệp vượt quá 2 MB (${(buf.byteLength / 1048576).toFixed(2)} MB) — bị chặn do chưa liên kết Google Drive! Hãy liên kết Google Drive trong Admin → 💾 Sao lưu → ⚙️ Cài đặt tự động.`);
    }
    const b64 = arrayBufToBase64(buf);
    const isZip = u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4b;
    const isOle2 = u8.length >= 8 && u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0;

    if (['xlsx', 'xls', 'csv'].includes(ext)) {
      const sheets = extractExcelRichSheets(buf);
      const parsed = parseExcelToTemplate(buf, name);
      return { sourceFmt: 'excel', ext, mime, size: buf.byteLength, parsed, filePayload: { kind: 'excel', name, ext, mime, b64, sheets } };
    }
    if (ext === 'pdf') {
      const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
      const parsed = { ten: base, nhom: guessVbGroup(base, name), so_mau: '', tieu_de: base.toUpperCase(), trich_yeu: '', kinh_gui: '', noi_dung: '', noi_nhan: '', chuc_danh_ky: '', nguoi_ky: '', the_thuc: 'nd30' };
      return { sourceFmt: 'pdf', ext, mime: 'application/pdf', size: buf.byteLength, parsed, filePayload: { kind: 'pdf', name, ext, mime: 'application/pdf', b64 } };
    }
    if (ext === 'docx' || (ext === 'doc' && isZip)) {
      const parsed = await parseDocxToTemplate(buf, name);
      let richHtml = '';
      try { richHtml = await extractDocxRichHtml(buf); } catch (e) {}
      return { sourceFmt: 'word', ext: 'docx', mime, size: buf.byteLength, parsed, filePayload: { kind: 'docx', name, ext: 'docx', mime, b64, preview_html: richHtml } };
    }
    if (ext === 'doc') {
      if (isOle2) {
        const base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
        const parsed = { ten: base, nhom: guessVbGroup(base, name), so_mau: '', tieu_de: base.toUpperCase(), trich_yeu: '', kinh_gui: '', noi_dung: '(Tệp Word nhị phân .doc 97-2003 — bấm "⬇️ Tải file gốc" để mở bằng Microsoft Word, hoặc lưu thành .docx để xem trực tiếp và chuẩn hóa NĐ 30.)', noi_nhan: '', chuc_danh_ky: 'PHỤ TRÁCH KHOA', nguoi_ky: '', the_thuc: 'nd30' };
        return { sourceFmt: 'doc', ext: 'doc', mime: 'application/msword', size: buf.byteLength, parsed, filePayload: { kind: 'doc_bin', name, ext: 'doc', mime: 'application/msword', b64 } };
      }
      const txt = new TextDecoder('utf-8').decode(u8);
      const isHtml = /<html|<!doctype|<table|<body|<p\b/i.test(txt);
      const parsed = isHtml ? parseHtmlToTemplate(txt, name) : extractVietnameseDocStructure(txt.split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ type: 'p', text: t })), name);
      return { sourceFmt: 'doc', ext: 'doc', mime: 'application/msword', size: buf.byteLength, parsed, filePayload: { kind: isHtml ? 'html' : 'text', name, ext: 'doc', mime: 'application/msword', b64, preview_html: isHtml ? sanitizePreviewHtml(txt) : '', raw_text: isHtml ? '' : txt } };
    }
    const txt = new TextDecoder('utf-8').decode(u8);
    if (ext === 'html' || ext === 'htm') {
      const parsed = parseHtmlToTemplate(txt, name);
      return { sourceFmt: 'html', ext, mime: 'text/html', size: buf.byteLength, parsed, filePayload: { kind: 'html', name, ext, mime: 'text/html', b64, preview_html: sanitizePreviewHtml(txt) } };
    }
    const parsed = extractVietnameseDocStructure(txt.split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ type: 'p', text: t })), name);
    return { sourceFmt: 'text', ext: ext || 'txt', mime: 'text/plain', size: buf.byteLength, parsed, filePayload: { kind: 'text', name, ext: ext || 'txt', mime: 'text/plain', b64, raw_text: txt } };
  }

  async function handleImportArchiveFiles(fileList) {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được thêm văn bản.', true);
    const arr = [...(fileList || [])].filter(Boolean);
    if (!arr.length) return;
    if (vbGdriveConfigured === null) {
      try {
        const stGd = await apiFetch('POST', 'vb_drive_status', { user: loggedUser, token: loggedToken });
        if (stGd && stGd.success) vbGdriveConfigured = !!stGd.gdriveConfigured;
      } catch (e) {}
    }
    const autoNd30 = !!$('vbArchAutoNd30')?.checked;
    const chosenGroup = ($('vbArchUploadNhom')?.value || '').trim();
    const chosenDate = ($('vbArchUploadNgay')?.value || '').trim() || todayStr();
    let okCnt = 0, lastId = ''; const errs = [];
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      say(`⏳ Đang đọc & lưu nguyên file gốc (${i + 1}/${arr.length}): "${f.name}"...`, false);
      try {
        const b = await buildOriginalFileBundle(f);
        const parsed = b.parsed || {};
        const org = getOrgMeta();
        let tieuDe = parsed.tieu_de || f.name.replace(/\.[^.]+$/, '').toUpperCase();
        let chucDanhKy = parsed.chuc_danh_ky || (parsed.the_thuc === 'don_gian' ? 'NGƯỜI LÀM ĐƠN' : 'PHỤ TRÁCH KHOA');
        let noiDung = parsed.noi_dung || '';
        let noiNhan = parsed.noi_nhan || '';
        if (autoNd30 && b.sourceFmt !== 'pdf') {
          tieuDe = tieuDe.toLocaleUpperCase('vi-VN');
          chucDanhKy = chucDanhKy.toLocaleUpperCase('vi-VN');
          noiDung = normalizeTextNd30(noiDung, true);
          noiNhan = normalizeNoiNhanNd30(noiNhan);
        }
        const docPayload = {
          id: '', mau_id: '', ten_mau: '',
          nhom: chosenGroup || parsed.nhom || (b.sourceFmt === 'excel' ? 'Đề nghị / Dự trù' : 'Khác'),
          the_thuc: normTheThuc(parsed.the_thuc),
          so_vb: parsed.so_mau || '',
          ngay_vb: chosenDate,
          tieu_de: tieuDe,
          trich_yeu: parsed.trich_yeu || '',
          kinh_gui: (autoNd30 && b.sourceFmt !== 'pdf') ? normalizeKinhGuiNd30(parsed.kinh_gui || '') : (parsed.kinh_gui || ''),
          noi_dung: noiDung,
          noi_nhan: noiNhan,
          chuc_danh_ky: chucDanhKy,
          nguoi_ky: parsed.nguoi_ky || '',
          vars: {},
          part_toggles: { hiddenMeta: {}, hiddenSecs: {}, autoRenumber: true },
          sig_cfg: buildSigCfgFromTemplate(Object.assign({}, parsed, { chuc_danh_ky: chucDanhKy }), chosenDate),
          source_format: b.sourceFmt,
          orig_name: f.name,
          orig_ext: b.ext,
          orig_mime: b.mime,
          orig_size: b.size,
          has_orig_file: true,
          is_nd30_normalized: autoNd30 && b.sourceFmt !== 'pdf',
          header_mode: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header)
            ? (parsed.file_header.layout === 'none' ? 'none' : 'file')
            : 'default',
          org_parent: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header) ? (parsed.file_header.org_parent || '') : org.orgParent,
          org_unit: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header) ? (parsed.file_header.org_unit || '') : org.orgUnit,
          org_place: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header && parsed.file_header.org_place) ? parsed.file_header.org_place : org.orgPlace,
          hdr_quoc_hieu: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header) ? (parsed.file_header.quoc_hieu || '') : DEF_QUOC_HIEU,
          hdr_tieu_ngu: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header) ? (parsed.file_header.tieu_ngu || '') : DEF_TIEU_NGU,
          hdr_show_date: ($('vbArchKeepFileHeader')?.checked !== false && parsed.file_header) ? (parsed.file_header.has_date !== false) : true,
          file_header: parsed.file_header || null,
        };
        const r = await apiFetch('POST', 'vb_soan_save', {
          user: loggedUser, token: loggedToken,
          data: JSON.stringify(docPayload),
          file_payload: JSON.stringify(b.filePayload),
        });
        if (r && r.success) { okCnt++; lastId = r.id || lastId; }
        else errs.push(`${f.name}: ${(r && r.message) || 'lỗi lưu D1'}`);
      } catch (e) {
        errs.push(`${f.name}: ${e && e.message ? e.message : 'không đọc được'}`);
      }
    }
    await refreshAllVbData(true);
    if (errs.length) {
      say(`⚠️ Đã lưu ${okCnt}/${arr.length} file. Lỗi (${errs.length}): ${errs[0]}`, true);
    } else {
      say(vbGdriveConfigured
        ? `✅ Đã đưa ${okCnt} file lên mục Văn bản đã soạn (file ≤ 1 MB lưu D1 · file > 1 MB tự đẩy lên Google Drive)!`
        : `✅ Đã đưa ${okCnt} file (≤ 2 MB) lên mục Văn bản đã soạn trên D1 (liên kết Google Drive để đưa file > 2 MB)!`, false);
      if (okCnt === 1 && lastId) {
        const rec = savedDocs.find((x) => x.id === lastId);
        if (rec) openVbViewer(rec, 'orig');
      }
    }
  }

  async function refreshVbDriveBanner(gdriveReadyHint) {
    const strip = $('vbDriveStatusStrip');
    const btnOff = $('vbBtnOffloadDrive');
    try {
      const st = await apiFetch('POST', 'vb_drive_status', { user: loggedUser, token: loggedToken });
      if (!st || !st.success) return;
      vbGdriveConfigured = !!st.gdriveConfigured;
      if (strip) {
        if (st.gdriveConfigured) {
          const leftTxt = st.totalOver1MbCount > 0
            ? ` · Còn ${st.totalOver1MbCount} file cũ > 1 MB (~${(st.totalOver1MbBytes / 1048576).toFixed(1)} MB) trên D1`
            : ' · D1 gọn sạch';
          strip.style.color = '#0f766e';
          strip.textContent = `☁️ Google Drive sẵn sàng: file > 1 MB tự lưu Drive (tối đa 15 MB)${leftTxt}`;
        } else {
          strip.style.color = '#b91c1c';
          strip.textContent = '🚫 Chưa liên kết Google Drive (Admin → Sao lưu) — chặn tệp > 2 MB (chỉ cho phép lưu D1 ≤ 2 MB)';
        }
      }
      if (btnOff) {
        btnOff.style.display = (isAdminVb && st.gdriveConfigured && st.totalOver1MbCount > 0) ? '' : 'none';
        if (st.totalOver1MbCount > 0) {
          btnOff.textContent = `☁️ Chuyển ${st.totalOver1MbCount} file >1MB sang Drive`;
        }
      }
    } catch (e) {
      if (strip && gdriveReadyHint) strip.textContent = '☁️ Google Drive sẵn sàng: file > 1 MB tự lưu Drive (tối đa 15 MB)';
    }
  }

  $('vbBtnOffloadDrive')?.addEventListener('click', async function () {
    if (!isAdminVb) return;
    if (!confirm('Chuyển các tệp > 1 MB đang nằm trên Cloudflare D1 (Văn bản & Biểu mẫu) sang Google Drive để giải phóng dung lượng D1?\n(Mỗi lượt chuyển tối đa 5 tệp, tệp gốc giữ nguyên và mở xem bình thường)')) return;
    const oldT = this.textContent;
    this.disabled = true; this.textContent = '⏳ Đang chuyển sang Drive…';
    say('⏳ Đang đẩy các tệp > 1 MB từ D1 sang Google Drive...', false);
    try {
      const r = await apiFetch('POST', 'vb_offload_gdrive', { user: loggedUser, token: loggedToken, scope: 'all', limit: '5' });
      say((r && r.success ? '' : '⚠️ ') + ((r && r.message) || 'Không chuyển được tệp.'), !(r && r.success));
      showToast((r && r.message) || 'Lỗi chuyển tệp.', (r && r.success) ? 'ok' : 'err', 4200);
      await refreshAllVbData(true);
    } catch (e) {
      say('❌ Lỗi chuyển tệp: ' + e.message, true);
    } finally {
      this.disabled = false; this.textContent = oldT;
    }
  });

    // ---- Cửa sổ Xem & Chỉnh sửa trực tiếp như Excel (đa Sheet, công thức, gộp ô, định dạng, kéo cột) + Nút Chuẩn hóa NĐ 30 ----
  let viewerState = {
    rec: null, doc: null, file: null, mode: 'orig', activeSheet: 0, blobUrl: '',
    xlSel: { r1: 0, c1: 0, r2: 0, c2: 0 },
    xlDragging: false,
    xlEditing: null, // { r, c }
    xlDirty: false,
    xlUndo: [],
  };

  function clearViewerBlobUrl() {
    if (viewerState.blobUrl) { try { URL.revokeObjectURL(viewerState.blobUrl); } catch (e) {} viewerState.blobUrl = ''; }
  }

  function isViewerExcel() {
    return !!(viewerState.file && viewerState.file.kind === 'excel' && Array.isArray(viewerState.file.sheets) && viewerState.file.sheets.length);
  }

  function getActiveXlSheet() {
    if (!isViewerExcel()) return null;
    const idx = Math.max(0, Math.min(viewerState.activeSheet, viewerState.file.sheets.length - 1));
    viewerState.activeSheet = idx;
    const sh = viewerState.file.sheets[idx];
    if (!Array.isArray(sh.rows) || !sh.rows.length) sh.rows = [['', '', '', ''], ['', '', '', '']];
    if (!Array.isArray(sh.merges)) sh.merges = [];
    if (!sh.styles || typeof sh.styles !== 'object') sh.styles = {};
    const maxC = sh.rows.reduce((m, r) => Math.max(m, r.length), 1);
    sh.rows.forEach((r) => { while (r.length < maxC) r.push(''); });
    if (!Array.isArray(sh.colWidths)) sh.colWidths = [];
    while (sh.colWidths.length < maxC) sh.colWidths.push(110);
    return sh;
  }

  function normXlSel() {
    const s = viewerState.xlSel || { r1: 0, c1: 0, r2: 0, c2: 0 };
    return {
      r1: Math.min(s.r1, s.r2), r2: Math.max(s.r1, s.r2),
      c1: Math.min(s.c1, s.c2), c2: Math.max(s.c1, s.c2),
    };
  }

  function pushXlUndo() {
    if (!isViewerExcel()) return;
    try {
      viewerState.xlUndo.push(JSON.stringify(viewerState.file.sheets));
      if (viewerState.xlUndo.length > 25) viewerState.xlUndo.shift();
    } catch (e) {}
  }

  function markXlDirty() {
    viewerState.xlDirty = true;
    const b = $('vbvBtnSaveExcel');
    if (b && canEditVb && isViewerExcel()) {
      b.style.display = '';
      b.textContent = '💾 Lưu Excel lên D1 ●';
      b.style.background = '#ea580c';
    }
    if ($('vbvStatus')) $('vbvStatus').textContent = '● Có thay đổi chưa lưu — bấm "💾 Lưu Excel lên D1" để ghi lại.';
  }

  function syncXlDirtyBtn() {
    const b = $('vbvBtnSaveExcel');
    if (!b) return;
    const show = canEditVb && isViewerExcel() && viewerState.mode === 'orig';
    b.style.display = show ? '' : 'none';
    if (show) {
      b.textContent = viewerState.xlDirty ? '💾 Lưu Excel lên D1 ●' : '💾 Lưu Excel lên D1';
      b.style.background = viewerState.xlDirty ? '#ea580c' : '#16a34a';
    }
  }

  function renderExcelSheetHtml(sheet, interactive) {
    if (!sheet || !Array.isArray(sheet.rows) || !sheet.rows.length) {
      return '<div style="padding:20px;color:#64748b;text-align:center;">Sheet trống.</div>';
    }
    const rows = sheet.rows;
    const maxC = rows.reduce((m, r) => Math.max(m, r.length), 1);
    const colW = Array.isArray(sheet.colWidths) ? sheet.colWidths : [];
    const stMap = (sheet.styles && typeof sheet.styles === 'object') ? sheet.styles : {};
    const skip = new Set();
    const spanMap = {};
    (sheet.merges || []).forEach((m) => {
      const rs = m.er - m.sr + 1, cs = m.ec - m.sc + 1;
      if (rs > 1 || cs > 1) {
        spanMap[`${m.sr}:${m.sc}`] = { rs, cs };
        for (let r = m.sr; r <= m.er; r++) {
          for (let c = m.sc; c <= m.ec; c++) {
            if (r !== m.sr || c !== m.sc) skip.add(`${r}:${c}`);
          }
        }
      }
    });
    const sel = interactive ? normXlSel() : null;
    const actR = interactive ? viewerState.xlSel.r1 : -1;
    const actC = interactive ? viewerState.xlSel.c1 : -1;

    let h = '<table class="vbv-xl-tbl"><thead><tr><th class="rn" data-xl-all="1" title="Chọn toàn bộ bảng">◢</th>';
    for (let c = 0; c < maxC; c++) {
      const w = Math.max(54, Math.round(colW[c] || 110));
      const cSel = interactive && sel && c >= sel.c1 && c <= sel.c2 ? ' col-sel' : '';
      h += `<th class="${cSel}" data-xl-col="${c}" style="width:${w}px;min-width:${w}px;position:sticky;top:0;">${colIndexToLetter(c)}${interactive ? `<span class="vbv-col-resizer" data-xl-res="${c}" title="Kéo để đổi độ rộng cột ${colIndexToLetter(c)}"></span>` : ''}</th>`;
    }
    h += '</tr></thead><tbody>';
    for (let r = 0; r < rows.length; r++) {
      const rSel = interactive && sel && r >= sel.r1 && r <= sel.r2 ? ' row-sel' : '';
      h += `<tr><td class="rn${rSel}" data-xl-row="${r}">${r + 1}</td>`;
      for (let c = 0; c < maxC; c++) {
        const k = `${r}:${c}`;
        if (skip.has(k)) continue;
        const sp = spanMap[k];
        const attrs = (sp && sp.rs > 1 ? ` rowspan="${sp.rs}"` : '') + (sp && sp.cs > 1 ? ` colspan="${sp.cs}"` : '');
        const rawVal = rows[r][c] != null ? String(rows[r][c]) : '';
        const disp = rawVal.startsWith('=') ? evalExcelCellDisplay(sheet, r, c, new Set()) : rawVal;
        const dispStr = typeof disp === 'number' ? disp.toLocaleString('vi-VN', { maximumFractionDigits: 4 }) : String(disp ?? '');
        const st = stMap[k] || {};
        const isNumDisp = !st.h && (typeof disp === 'number' || (dispStr !== '' && /^-?\d+(?:[.,]\d+)?$/.test(dispStr.trim())));
        let css = '';
        if (st.b) css += 'font-weight:700;';
        if (st.i) css += 'font-style:italic;';
        if (st.h) css += `text-align:${st.h};`;
        else if (isNumDisp) css += 'text-align:right;';
        if (st.bg) css += `background:${st.bg};`;
        if (st.fg) css += `color:${st.fg};`;
        const w = Math.max(54, Math.round(colW[c] || 110));
        if (!sp || sp.cs === 1) css += `min-width:${w}px;`;

        let cls = interactive ? 'xl-cell' : '';
        if (interactive && sel) {
          const er = sp ? r + sp.rs - 1 : r;
          const ec = sp ? c + sp.cs - 1 : c;
          const overlaps = !(er < sel.r1 || r > sel.r2 || ec < sel.c1 || c > sel.c2);
          if (overlaps) cls += ' in-sel';
          if (r === actR && c === actC) cls += ' active';
        }
        const ttl = rawVal.startsWith('=') ? ` title="Công thức: ${escAttr(rawVal)}"` : '';
        h += `<td class="${cls}" data-r="${r}" data-c="${c}"${attrs}${css ? ` style="${css}"` : ''}${ttl}>${esc(dispStr)}</td>`;
      }
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }

  function syncXlFormulaBar() {
    const sh = getActiveXlSheet();
    if (!sh) return;
    const sel = normXlSel();
    const addr = (sel.r1 === sel.r2 && sel.c1 === sel.c2)
      ? `${colIndexToLetter(sel.c1)}${sel.r1 + 1}`
      : `${colIndexToLetter(sel.c1)}${sel.r1 + 1}:${colIndexToLetter(sel.c2)}${sel.r2 + 1}`;
    if ($('vbvXlAddr')) $('vbvXlAddr').textContent = addr;
    const r = viewerState.xlSel.r1, c = viewerState.xlSel.c1;
    const raw = (sh.rows[r] && sh.rows[r][c] !== undefined) ? String(sh.rows[r][c]) : '';
    const finp = $('vbvXlFormula');
    if (finp && document.activeElement !== finp) finp.value = raw;
    const st = (sh.styles && sh.styles[`${r}:${c}`]) || {};
    if ($('vbvXlBold')) $('vbvXlBold').classList.toggle('on', !!st.b);
    if ($('vbvXlItalic')) $('vbvXlItalic').classList.toggle('on', !!st.i);
    if ($('vbvXlAlL')) $('vbvXlAlL').classList.toggle('on', st.h === 'left');
    if ($('vbvXlAlC')) $('vbvXlAlC').classList.toggle('on', st.h === 'center');
    if ($('vbvXlAlR')) $('vbvXlAlR').classList.toggle('on', st.h === 'right');

    // Tính nhanh Tổng / Trung bình / Đếm cho vùng đang bôi đen (giống thanh trạng thái dưới cùng của Excel)
    const statEl = $('vbvXlStat');
    if (statEl) {
      let cnt = 0, numCnt = 0, sum = 0;
      for (let rr = sel.r1; rr <= sel.r2; rr++) {
        for (let cc = sel.c1; cc <= sel.c2; cc++) {
          const vRaw = (sh.rows[rr] && sh.rows[rr][cc] !== undefined) ? String(sh.rows[rr][cc]).trim() : '';
          if (!vRaw) continue;
          cnt++;
          const d = vRaw.startsWith('=') ? evalExcelCellDisplay(sh, rr, cc, new Set()) : vRaw;
          const n = toExcelNumber(d);
          if (!isNaN(n)) { numCnt++; sum += n; }
        }
      }
      if (numCnt >= 2) {
        const avg = sum / numCnt;
        statEl.textContent = `Đếm: ${cnt} · Tổng: ${sum.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} · TB: ${avg.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}`;
      } else {
        statEl.textContent = `${sh.rows.length} dòng × ${sh.rows[0].length} cột · Nháy đúp ô hoặc gõ trực tiếp để sửa · Hỗ trợ =SUM(), =AVERAGE(), =A1*B1`;
      }
    }
  }

  function refreshXlGridOnly(preserveScroll) {
    const sh = getActiveXlSheet();
    const gw = $('vbvXlGridWrap');
    if (!sh || !gw) return;
    const sl = preserveScroll ? gw.scrollLeft : 0;
    const st = preserveScroll ? gw.scrollTop : 0;
    gw.innerHTML = renderExcelSheetHtml(sh, true);
    if (preserveScroll) { gw.scrollLeft = sl; gw.scrollTop = st; }
    syncXlFormulaBar();
  }

  function startInlineCellEdit(r, c, initialChar) {
    if (!canEditVb || !isViewerExcel() || viewerState.mode !== 'orig') return;
    const sh = getActiveXlSheet(); if (!sh) return;
    viewerState.xlSel = { r1: r, c1: c, r2: r, c2: c };
    viewerState.xlEditing = { r, c };
    refreshXlGridOnly(true);
    const td = document.querySelector(`#vbvXlGridWrap td.xl-cell[data-r="${r}"][data-c="${c}"]`);
    if (!td) return;
    const oldRaw = (sh.rows[r] && sh.rows[r][c] !== undefined) ? String(sh.rows[r][c]) : '';
    td.classList.add('editing');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'xl-inline-inp';
    inp.value = initialChar !== undefined ? initialChar : oldRaw;
    td.innerHTML = '';
    td.appendChild(inp);
    inp.focus();
    if (initialChar !== undefined) inp.setSelectionRange(inp.value.length, inp.value.length);
    else inp.select();

    let done = false;
    const commit = (saveVal, moveDr, moveDc) => {
      if (done) return;
      done = true;
      viewerState.xlEditing = null;
      if (saveVal && inp.value !== oldRaw) {
        pushXlUndo();
        sh.rows[r][c] = inp.value;
        markXlDirty();
      }
      if (moveDr || moveDc) {
        const nr = Math.max(0, Math.min(sh.rows.length - 1, r + (moveDr || 0)));
        const nc = Math.max(0, Math.min(sh.rows[0].length - 1, c + (moveDc || 0)));
        viewerState.xlSel = { r1: nr, c1: nc, r2: nr, c2: nc };
      }
      refreshXlGridOnly(true);
    };
    inp.addEventListener('input', () => { if ($('vbvXlFormula')) $('vbvXlFormula').value = inp.value; });
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(true, ev.shiftKey ? -1 : 1, 0); }
      else if (ev.key === 'Tab') { ev.preventDefault(); commit(true, 0, ev.shiftKey ? -1 : 1); }
      else if (ev.key === 'Escape') { ev.preventDefault(); commit(false, 0, 0); }
    });
    inp.addEventListener('blur', () => commit(true, 0, 0));
  }

  function applyStyleToSelection(mutator) {
    if (!canEditVb || !isViewerExcel()) return;
    const sh = getActiveXlSheet(); if (!sh) return;
    const sel = normXlSel();
    pushXlUndo();
    for (let r = sel.r1; r <= sel.r2; r++) {
      for (let c = sel.c1; c <= sel.c2; c++) {
        const k = `${r}:${c}`;
        const cur = Object.assign({}, sh.styles[k] || {});
        mutator(cur, r, c);
        if (Object.keys(cur).length) sh.styles[k] = cur;
        else delete sh.styles[k];
      }
    }
    markXlDirty();
    refreshXlGridOnly(true);
  }

  function shiftStylesAndMerges(sh, kind, atIdx, delta) {
    const nextStyles = {};
    Object.keys(sh.styles || {}).forEach((k) => {
      const [rr, cc] = k.split(':').map(Number);
      if (kind === 'row') {
        if (delta < 0 && rr === atIdx) return;
        const nr = rr >= atIdx ? rr + delta : rr;
        if (nr >= 0) nextStyles[`${nr}:${cc}`] = sh.styles[k];
      } else {
        if (delta < 0 && cc === atIdx) return;
        const nc = cc >= atIdx ? cc + delta : cc;
        if (nc >= 0) nextStyles[`${rr}:${nc}`] = sh.styles[k];
      }
    });
    sh.styles = nextStyles;
    sh.merges = (sh.merges || []).map((m) => {
      const o = Object.assign({}, m);
      if (kind === 'row') {
        if (delta > 0) { if (o.sr >= atIdx) o.sr += delta; if (o.er >= atIdx) o.er += delta; }
        else { if (o.sr > atIdx) o.sr += delta; if (o.er >= atIdx) o.er += delta; }
      } else {
        if (delta > 0) { if (o.sc >= atIdx) o.sc += delta; if (o.ec >= atIdx) o.ec += delta; }
        else { if (o.sc > atIdx) o.sc += delta; if (o.ec >= atIdx) o.ec += delta; }
      }
      return o;
    }).filter((m) => m.sr <= m.er && m.sc <= m.ec && (m.sr !== m.er || m.sc !== m.ec));
  }

  function renderViewerBody() {
    const body = $('vbvBody'), banner = $('vbvNd30Banner');
    if (!body || !viewerState.doc) return;
    clearViewerBlobUrl();
    const isNd30 = viewerState.mode === 'nd30';
    if ($('vbvModeOrig')) {
      $('vbvModeOrig').classList.toggle('on', !isNd30);
      $('vbvModeOrig').textContent = isViewerExcel() ? (canEditVb ? '📊 Chỉnh sửa như Excel' : '📊 Xem bảng tính Excel') : '👁️ Xem đúng file gốc';
    }
    if ($('vbvModeNd30')) $('vbvModeNd30').classList.toggle('on', isNd30);
    if (banner) banner.style.display = isNd30 ? 'flex' : 'none';
    syncXlDirtyBtn();

    const bg = banGiaoHtml(viewerState.doc);
    ['vbvModeNd30', 'vbvBtnExcel'].forEach((id) => { if ($(id)) $(id).style.display = bg ? 'none' : ''; });
    if ($('vbvBtnEditCompose')) $('vbvBtnEditCompose').style.display = bg ? 'none' : '';
    if (bg) {
      if (banner) banner.style.display = 'none';
      if ($('vbvBtnSaveNd30')) $('vbvBtnSaveNd30').style.display = 'none';
      body.innerHTML = '<iframe sandbox="allow-same-origin allow-modals" style="width:min(860px,100%);height:78vh;min-height:680px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;"></iframe>';
      body.firstChild.srcdoc = bg.replace('</head>', '<style>body{padding:32px 40px;color:#000;background:#fff}</style></head>');
      return;
    }

    if (isNd30) {
      const effBody = isViewerExcel() ? sheetsToMarkdownSummary(viewerState.file.sheets) : (viewerState.doc.noi_dung || '');
      const ndDoc = Object.assign({}, viewerState.doc, {
        the_thuc: normTheThuc(viewerState.doc.the_thuc),
        tieu_de: String(viewerState.doc.tieu_de || '').toLocaleUpperCase('vi-VN'),
        chuc_danh_ky: String(viewerState.doc.chuc_danh_ky || 'PHỤ TRÁCH KHOA').toLocaleUpperCase('vi-VN'),
        kinh_gui: normalizeKinhGuiNd30(viewerState.doc.kinh_gui || ''),
        noi_dung: normalizeTextNd30(effBody, true),
        noi_nhan: normalizeNoiNhanNd30(viewerState.doc.noi_nhan || '- Như trên;\n- Lưu: Khoa Cấp cứu.'),
      });
      if (viewerState.autoRecoveredFromOrig && $('vbvStatus')) {
        $('vbvStatus').textContent = '✨ Đã tự khôi phục đầy đủ bảng dữ liệu & chữ ký từ tệp gốc — bấm "💾 Lưu bản chuẩn NĐ 30 lên D1" để lưu lại!';
      }
      body.innerHTML = `<div class="vb-a4-sheet" style="width:794px;max-width:100%;min-height:1050px;padding:64px 52px 64px 96px;">${buildDocInnerHtml(ndDoc)}</div>`;
      return;
    }

    const f = viewerState.file;
    if (!f) {
      if (viewerState.doc.bbh_data && typeof window.buildBbhNd30Html === 'function') {
        const rawBbhHtml = window.buildBbhNd30Html(viewerState.doc.bbh_data, false);
        const cleanBbhHtml = rawBbhHtml.replace(/<div class="no-print">[\s\S]*?<\/div>/, '');
        const bBlob = new Blob([cleanBbhHtml], { type: 'text/html;charset=utf-8' });
        viewerState.blobUrl = URL.createObjectURL(bBlob);
        body.innerHTML = `<iframe src="${escAttr(viewerState.blobUrl)}" style="width:min(860px,100%);height:78vh;min-height:680px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;box-shadow:0 4px 18px rgba(15,23,42,.15);" title="Xem trước Biên bản họp khoa chuẩn NĐ 30"></iframe>`;
        return;
      }
      body.innerHTML = `<div class="vb-a4-sheet" style="width:794px;max-width:100%;min-height:1050px;padding:64px 52px 64px 96px;">${buildDocInnerHtml(viewerState.doc)}</div>`;
      return;
    }
    if (f.kind === 'excel' && Array.isArray(f.sheets) && f.sheets.length) {
      const sh = getActiveXlSheet();
      const idx = viewerState.activeSheet;
      const tabsHtml = f.sheets.map((s, i) => `<button type="button" class="vbv-xl-tab${i === idx ? ' on' : ''}" data-sh="${i}" title="Bấm để chuyển sheet · Nháy đúp để đổi tên">📊 ${esc(s.name)}</button>`).join('');
      const ribbonHtml = canEditVb ? `<div class="vbv-xl-ribbon" id="vbvXlRibbon">
        <div class="vbv-rgrp">
          <button type="button" class="vbv-rbtn" id="vbvXlBold" title="In đậm (Ctrl+B)"><b>B</b></button>
          <button type="button" class="vbv-rbtn" id="vbvXlItalic" title="In nghiêng"><i>I</i></button>
          <button type="button" class="vbv-rbtn" id="vbvXlAlL" title="Căn trái">⬅</button>
          <button type="button" class="vbv-rbtn" id="vbvXlAlC" title="Căn giữa">⬌</button>
          <button type="button" class="vbv-rbtn" id="vbvXlAlR" title="Căn phải">➡</button>
          <label class="vbv-clr-lbl" title="Màu nền ô">🎨<input type="color" id="vbvXlBgClr" value="#fef08a"></label>
          <label class="vbv-clr-lbl" title="Màu chữ">A<input type="color" id="vbvXlFgClr" value="#dc2626"></label>
          <button type="button" class="vbv-rbtn" id="vbvXlClearFmt" title="Xóa định dạng vùng đang chọn">🧹</button>
        </div>
        <div class="vbv-rgrp">
          <button type="button" class="vbv-rbtn" id="vbvXlMerge" title="Gộp các ô đang bôi đen">⊞ Gộp ô</button>
          <button type="button" class="vbv-rbtn" id="vbvXlUnmerge" title="Bỏ gộp ô">⊟ Bỏ gộp</button>
        </div>
        <div class="vbv-rgrp">
          <button type="button" class="vbv-rbtn" id="vbvXlInsRow" title="Chèn thêm 1 dòng phía dưới dòng đang chọn">+ Dòng</button>
          <button type="button" class="vbv-rbtn del" id="vbvXlDelRow" title="Xóa dòng đang chọn">− Dòng</button>
          <button type="button" class="vbv-rbtn" id="vbvXlInsCol" title="Chèn thêm 1 cột bên phải cột đang chọn">+ Cột</button>
          <button type="button" class="vbv-rbtn del" id="vbvXlDelCol" title="Xóa cột đang chọn">− Cột</button>
        </div>
        <div class="vbv-rgrp">
          <button type="button" class="vbv-rbtn" id="vbvXlAutoSum" title="Chèn nhanh hàm =SUM(...) cộng các ô số phía trên">Σ Tự cộng</button>
          <button type="button" class="vbv-rbtn" id="vbvXlUndo" title="Hoàn tác (Ctrl+Z)">↶ Hoàn tác</button>
        </div>
      </div>` : '';
      const fbarHtml = `<div class="vbv-xl-fbar">
        <span class="vbv-xl-addr" id="vbvXlAddr">A1</span>
        <span class="vbv-xl-fx">fx</span>
        <input type="text" class="vbv-xl-finp" id="vbvXlFormula" ${canEditVb ? '' : 'readonly'} placeholder="Nhập giá trị hoặc công thức Excel (VD: =SUM(C2:C10), =B2*C2) rồi nhấn Enter...">
      </div>`;
      const sheetCtrls = canEditVb
        ? `<button type="button" class="vbv-rbtn" id="vbvXlAddSheet" title="Thêm sheet mới">➕ Sheet</button><button type="button" class="vbv-rbtn" id="vbvXlRenSheet" title="Đổi tên sheet đang mở">✏️</button>${f.sheets.length > 1 ? '<button type="button" class="vbv-rbtn del" id="vbvXlDelSheet" title="Xóa sheet đang mở">🗑️</button>' : ''}`
        : '';
      body.innerHTML = `<div class="vbv-xl-wrap" id="vbvXlWrap" tabindex="0">
        ${ribbonHtml}
        ${fbarHtml}
        <div class="vbv-xl-grid-wrap" id="vbvXlGridWrap">${renderExcelSheetHtml(sh, true)}</div>
        <div class="vbv-xl-foot">
          <div class="vbv-xl-tabs-row">${tabsHtml}${sheetCtrls}</div>
          <span class="vbv-xl-stat" id="vbvXlStat"></span>
        </div>
      </div>`;
      syncXlFormulaBar();
      return;
    }
    if (f.kind === 'pdf' && f.b64) {
      const blob = base64ToBlob(f.b64, 'application/pdf');
      viewerState.blobUrl = URL.createObjectURL(blob);
      body.innerHTML = `<iframe class="vbv-frame" src="${viewerState.blobUrl}"></iframe>`;
      return;
    }
    if (f.kind === 'html' && f.preview_html) {
      const iframe = document.createElement('iframe');
      iframe.className = 'vbv-frame';
      iframe.setAttribute('sandbox', '');
      iframe.srcdoc = sanitizePreviewHtml(f.preview_html);
      body.innerHTML = '';
      body.appendChild(iframe);
      return;
    }
    if (f.kind === 'docx' && f.preview_html) {
      const htmlStr = sanitizePreviewHtml(f.preview_html);
      const isV3 = htmlStr.includes('data-docx-v="3"');
      const isV2 = isV3 || htmlStr.includes('data-docx-v="2"');
      body.innerHTML = `<div class="vbv-docx-page${isV3 ? ' is-v3' : ''}">${isV2 ? htmlStr : ('<div class="vbv-docx-legacy">' + htmlStr + '</div>')}</div>`;
      return;
    }
    if (f.kind === 'text' && f.raw_text) {
      body.innerHTML = `<div class="vbv-docx-page" style="white-space:pre-wrap;font-family:'Times New Roman',serif;">${esc(f.raw_text)}</div>`;
      return;
    }
    body.innerHTML = `<div style="background:#fff;padding:28px;border-radius:10px;max-width:620px;text-align:center;box-shadow:0 3px 14px rgba(15,23,42,.15);">
      <div style="font-size:2rem;margin-bottom:8px;">📄</div>
      <div style="font-weight:800;font-size:.95rem;color:#0f172a;">${esc(f.name || viewerState.doc.tieu_de)}</div>
      <p style="font-size:.82rem;color:#475569;margin:8px 0 14px;">Định dạng tệp nhị phân này trình duyệt không vẽ trực tiếp — bấm <b>⬇️ Tải file gốc</b> để mở đúng bằng ứng dụng trên máy hoặc bấm <b>⚖️ Chuẩn hóa theo Nghị định 30</b> để xem trên web.</p>
    </div>`;
  }

  async function saveExcelWorkbookToD1() {
    if (!canEditVb || !isViewerExcel() || !viewerState.doc) return;
    const btn = $('vbvBtnSaveExcel');
    const oldTxt = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Đang lưu...'; }
    try {
      const sheets = viewerState.file.sheets;
      let b64 = viewerState.file.b64 || '';
      let sizeBytes = viewerState.doc.orig_size || 0;
      if (typeof XLSX !== 'undefined') {
        const wb = buildWorkbookFromRichSheets(sheets);
        const arrOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const u8 = arrOut instanceof Uint8Array ? arrOut : new Uint8Array(arrOut);
        sizeBytes = u8.byteLength;
        if (sizeBytes > 15 * 1024 * 1024) throw new Error('Tệp Excel vượt quá giới hạn 15 MB.');
        if (vbGdriveConfigured === false && sizeBytes > VB_NO_GDRIVE_MAX_BYTES) {
          throw new Error(`Tệp Excel (${(sizeBytes / 1048576).toFixed(2)} MB) vượt quá 2 MB khi chưa liên kết Google Drive! Hãy liên kết Google Drive trong Admin → 💾 Sao lưu.`);
        }
        b64 = arrayBufToBase64(u8.buffer);
      }
      const nextFileName = viewerState.file.name || viewerState.doc.orig_name || `${viewerState.doc.tieu_de || 'BangTinh'}.xlsx`;
      const updatedFile = {
        kind: 'excel',
        name: /\.xlsx$/i.test(nextFileName) ? nextFileName : (nextFileName.replace(/\.[^.]+$/, '') + '.xlsx'),
        ext: 'xlsx',
        mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        b64,
        sheets,
      };
      const updatedDoc = Object.assign({}, viewerState.doc, {
        source_format: 'excel',
        orig_name: updatedFile.name,
        orig_ext: 'xlsx',
        orig_mime: updatedFile.mime,
        orig_size: sizeBytes,
        has_orig_file: true,
        noi_dung: sheetsToMarkdownSummary(sheets) || viewerState.doc.noi_dung,
      });
      const r = await apiFetch('POST', 'vb_soan_save', {
        user: loggedUser, token: loggedToken,
        data: JSON.stringify(updatedDoc),
        file_payload: JSON.stringify(updatedFile),
      });
      if (!r || !r.success) {
        if ($('vbvStatus')) $('vbvStatus').textContent = '⚠️ ' + ((r && r.message) || 'Lưu bảng tính Excel thất bại.');
        return;
      }
      if (r.id) updatedDoc.id = r.id;
      updatedDoc.file_storage = r.storage || updatedDoc.file_storage || 'd1';
      if (r.driveUrl !== undefined) updatedDoc.drive_url = r.driveUrl || '';
      if ($('vbvBtnOpenDrive')) {
        $('vbvBtnOpenDrive').style.display = updatedDoc.drive_url ? '' : 'none';
        if (updatedDoc.drive_url) $('vbvBtnOpenDrive').href = updatedDoc.drive_url;
      }
      viewerState.file = updatedFile;
      viewerState.doc = updatedDoc;
      viewerState.xlDirty = false;
      syncXlDirtyBtn();
      await refreshAllVbData(true);
      const found = savedDocs.find((x) => x.id === updatedDoc.id);
      if (found) viewerState.rec = found;
      const szLbl = sizeBytes >= 1048576 ? (sizeBytes / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(sizeBytes / 1024)) + ' KB';
      const dstLbl = r.storage === 'gdrive' ? 'Google Drive (file > 1 MB)' : 'Cloudflare D1';
      if ($('vbvStatus')) $('vbvStatus').textContent = `✅ Đã lưu bảng tính Excel (${sheets.length} sheet, ${szLbl}) lên ${dstLbl}!`;
    } catch (e) {
      if ($('vbvStatus')) $('vbvStatus').textContent = '❌ Lỗi lưu Excel: ' + (e && e.message ? e.message : e);
    } finally {
      if (btn) { btn.disabled = false; syncXlDirtyBtn(); }
    }
  }

  async function openVbViewer(rec, initialMode) {
    const doc = docRecordToObj(rec);
    viewerState = {
      rec, doc, file: null, mode: initialMode || 'orig', activeSheet: 0, blobUrl: '',
      xlSel: { r1: 0, c1: 0, r2: 0, c2: 0 }, xlDragging: false, xlEditing: null, xlDirty: false, xlUndo: [],
    };
    const fmtD = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s || '');
    if ($('vbvTitle')) $('vbvTitle').textContent = (doc.source_format === 'excel' ? '📊 ' : '👁️ ') + doc.tieu_de;
    if ($('vbvMetaSub')) $('vbvMetaSub').textContent = `Nhóm: ${doc.nhom} · Ngày: ${fmtD(doc.ngay_vb)}${doc.orig_name ? ' · Tệp gốc: ' + doc.orig_name : ''}`;
    if ($('vbvBtnDownloadOrig')) $('vbvBtnDownloadOrig').style.display = doc.has_orig_file ? '' : 'none';
    if ($('vbvBtnSaveNd30')) $('vbvBtnSaveNd30').style.display = (canEditVb && !doc.source_bbh_id) ? '' : 'none';
    if ($('vbvBtnSaveExcel')) $('vbvBtnSaveExcel').style.display = 'none';
    if ($('vbvBtnOpenDrive')) {
      $('vbvBtnOpenDrive').style.display = doc.drive_url ? '' : 'none';
      if (doc.drive_url) $('vbvBtnOpenDrive').href = doc.drive_url;
    }
    if ($('vbvStatus')) $('vbvStatus').textContent = doc.has_orig_file
      ? (doc.file_storage === 'gdrive' ? '⏳ Đang tải tệp gốc (> 1 MB) từ Google Drive...' : '⏳ Đang tải tệp gốc từ D1...')
      : 'Văn bản soạn trên web';
    if ($('vbvBody')) $('vbvBody').innerHTML = '<div style="padding:30px;font-weight:700;color:#334155;">⏳ Đang tải nội dung tài liệu...</div>';
    if ($('vbViewerModal')) $('vbViewerModal').style.display = 'flex';

    if (doc.has_orig_file) {
      const r = await apiFetch('POST', 'vb_soan_file_get', { user: loggedUser, token: loggedToken, id: doc.id });
      if (r && r.success && r.file) {
        viewerState.file = r.file;
        const srcTag = r.storage === 'gdrive' ? ' [☁️ Google Drive]' : '';
        if ($('vbvBtnOpenDrive') && (r.driveUrl || doc.drive_url)) {
          $('vbvBtnOpenDrive').href = r.driveUrl || doc.drive_url;
          $('vbvBtnOpenDrive').style.display = '';
        }
        // Dựng lại bảng tính Excel (khi file lớn lưu trên Drive lược preview hoặc bản cũ thiếu colWidths)
        const needExcelRebuild = r.file.kind === 'excel' && r.file.b64 && typeof XLSX !== 'undefined'
          && (!Array.isArray(r.file.sheets) || !r.file.sheets.length || !r.file.sheets[0].colWidths);
        if (needExcelRebuild) {
          try {
            const bufX = await base64ToBlob(r.file.b64, r.file.mime).arrayBuffer();
            const richX = extractExcelRichSheets(bufX);
            if (richX.length) viewerState.file.sheets = richX;
          } catch (e) {}
        }
        // Dựng lại HTML xem trước chuẩn file gốc (v3) & tự khôi phục bảng/chữ ký bị thiếu ở bản chuẩn hóa cũ từ file .docx gốc
        if (r.file.kind === 'docx' && r.file.b64) {
          let bufD = null;
          const needPreviewV3 = !r.file.preview_html || !String(r.file.preview_html).includes('data-docx-v="3"');
          const curBodyHasTbl = /\|[\s-:]+\|/.test(String(viewerState.doc.noi_dung || ''));
          const curSigCnt = (viewerState.doc.sig_cfg && Array.isArray(viewerState.doc.sig_cfg.slots)) ? viewerState.doc.sig_cfg.slots.filter((x) => x && x.on).length : 0;
          if (needPreviewV3 || !curBodyHasTbl || curSigCnt <= 1) {
            try { bufD = await base64ToBlob(r.file.b64, r.file.mime).arrayBuffer(); } catch (e) {}
          }
          if (bufD && needPreviewV3) {
            try {
              const htmlD = await extractDocxRichHtml(bufD);
              if (htmlD) viewerState.file.preview_html = htmlD;
            } catch (e) {}
          }
          if (bufD && (!curBodyHasTbl || curSigCnt <= 1)) {
            try {
              const reparsed = await parseDocxToTemplate(bufD, r.file.name || doc.orig_name || 'TaiLieu.docx');
              if (reparsed) {
                const newHasTbl = /\|[\s-:]+\|/.test(String(reparsed.noi_dung || ''));
                const newSigCnt = Array.isArray(reparsed.sig_slots) ? reparsed.sig_slots.length : 0;
                if ((!curBodyHasTbl && newHasTbl) || (curSigCnt <= 1 && newSigCnt >= 2)) {
                  if (!curBodyHasTbl && newHasTbl) viewerState.doc.noi_dung = reparsed.noi_dung;
                  if (!viewerState.doc.kinh_gui && reparsed.kinh_gui) viewerState.doc.kinh_gui = reparsed.kinh_gui;
                  if (newSigCnt >= 2 && curSigCnt <= 1) {
                    viewerState.doc.sig_cfg = buildSigCfgFromTemplate(reparsed, viewerState.doc.ngay_vb || todayStr());
                    viewerState.doc.chuc_danh_ky = reparsed.chuc_danh_ky || viewerState.doc.chuc_danh_ky;
                  }
                  viewerState.autoRecoveredFromOrig = true;
                }
              }
            } catch (e) {}
          }
        }
        if ($('vbvStatus')) $('vbvStatus').textContent = r.file.kind === 'excel'
          ? `✅ Đang mở trình chỉnh sửa Excel${srcTag}: ${r.file.name || doc.orig_name} (${(viewerState.file.sheets || []).length} sheet)`
          : `✅ Đang mở tệp gốc${srcTag}: ${r.file.name || doc.orig_name}`;
        if ($('vbvBtnDownloadOrig')) $('vbvBtnDownloadOrig').style.display = r.file.b64 ? '' : 'none';
      } else {
        if ($('vbvStatus')) $('vbvStatus').textContent = (r && r.message)
          ? ('⚠️ ' + r.message + ' (đang hiển thị nội dung tóm tắt)')
          : 'Hiển thị từ nội dung đã lưu trên D1';
      }
    } else if (doc.source_format === 'excel') {
      // Văn bản Excel chưa có van_ban_files -> dựng ngay bảng tính từ bảng Markdown trong noi_dung để chỉnh sửa như Excel
      const { lines, start, end } = extractFirstMdTableRange(doc.noi_dung || '');
      let rows = [['STT', 'Nội dung', 'ĐVT', 'Số lượng', 'Ghi chú'], ['1', '', '', '', '']];
      if (start >= 0) {
        const parsed = lines.slice(start, end + 1).map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim())).filter((c) => !c.every((x) => /^:?-+:?$/.test(x)));
        if (parsed.length) rows = parsed;
      }
      viewerState.file = { kind: 'excel', name: `${doc.tieu_de || 'BangTinh'}.xlsx`, ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', b64: '', sheets: [{ name: 'Sheet1', rows, merges: [], styles: {}, colWidths: [] }] };
      if ($('vbvStatus')) $('vbvStatus').textContent = '✅ Đang mở trình chỉnh sửa Excel trực tiếp';
    }
    renderViewerBody();
  }

  function exportCurrentViewerExcel() {
    if (isViewerExcel() && typeof XLSX !== 'undefined') {
      const wb = buildWorkbookFromRichSheets(viewerState.file.sheets);
      const rawName = viewerState.file.name || (viewerState.doc && viewerState.doc.orig_name) || ((viewerState.doc && viewerState.doc.tieu_de) || 'BangTinh');
      const outName = /\.xlsx$/i.test(rawName) ? rawName : (rawName.replace(/\.[^.]+$/, '') + '.xlsx');
      XLSX.writeFile(wb, outName);
      if ($('vbvStatus')) $('vbvStatus').textContent = `✅ Đã xuất tệp Excel "${outName}" (${viewerState.file.sheets.length} sheet)!`;
      return;
    }
    if (viewerState.doc) exportExcelDoc(viewerState.doc);
  }

  function downloadOrigFromViewerOrRec(fileObj, docObj) {
    if (isViewerExcel() && viewerState.xlDirty) {
      exportCurrentViewerExcel();
      return;
    }
    if (fileObj && fileObj.b64) {
      const blob = base64ToBlob(fileObj.b64, fileObj.mime);
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = fileObj.name || docObj.orig_name || 'TaiLieu';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      return;
    }
    if (docObj && docObj.source_format === 'excel') exportExcelDoc(docObj);
    else if (docObj) exportWordDoc(docObj);
  }

  function printViewerActive() {
    if (!viewerState.doc) return;
    if (viewerState.mode === 'nd30' || !viewerState.file) {
      const effBody = isViewerExcel() ? sheetsToMarkdownSummary(viewerState.file.sheets) : (viewerState.doc.noi_dung || '');
      const ndDoc = Object.assign({}, viewerState.doc, {
        tieu_de: String(viewerState.doc.tieu_de || '').toLocaleUpperCase('vi-VN'),
        chuc_danh_ky: String(viewerState.doc.chuc_danh_ky || 'PHỤ TRÁCH KHOA').toLocaleUpperCase('vi-VN'),
        kinh_gui: normalizeKinhGuiNd30(viewerState.doc.kinh_gui || ''),
        noi_dung: normalizeTextNd30(effBody, true),
        noi_nhan: normalizeNoiNhanNd30(viewerState.doc.noi_nhan || ''),
      });
      printDoc(viewerState.mode === 'nd30' ? ndDoc : viewerState.doc, 'auto');
      return;
    }
    const f = viewerState.file;
    const vPref = 'auto';
    if (f.kind === 'excel' && Array.isArray(f.sheets) && f.sheets.length) {
      const sh = getActiveXlSheet();
      const prHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${esc(f.name || sh.name)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;margin:0;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #334155;padding:3px 6px;vertical-align:middle;}thead,th.rn,td.rn{display:none;}</style></head><body><h3 style="margin:0 0 6px;font-size:12pt;">${esc(f.name || '')} — ${esc(sh.name)}</h3>${renderExcelSheetHtml(sh, false)}</body></html>`;
      if (typeof window.ndOpenSmartPrint === 'function') {
        window.ndOpenSmartPrint(prHtml, { orient: vPref, paper: 'A4', marginCss: '10mm', pageNumbers: false, title: `${f.name || 'Bảng tính'} — ${sh.name}` });
        return;
      }
      const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'; document.body.appendChild(fr);
      fr.contentDocument.open(); fr.contentDocument.write(prHtml); fr.contentDocument.close();
      setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) {} setTimeout(() => { try { fr.remove(); } catch (e) {} }, 60000); }, 250);
      return;
    }
    if (f.kind === 'pdf' && viewerState.blobUrl) {
      window.open(viewerState.blobUrl, '_blank');
      return;
    }
    if ((f.kind === 'docx' || f.kind === 'html') && f.preview_html) {
      const safePreview = sanitizePreviewHtml(f.preview_html);
      const isV2Pr = safePreview.includes('data-docx-v="2"') || safePreview.includes('data-docx-v="3"');
      const prHtml = f.kind === 'html' ? `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${esc(f.name || '')}</title></head><body>${safePreview}</body></html>` : `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${esc(f.name || '')}</title><style>body{font-family:'Times New Roman',serif;font-size:13.5pt;line-height:1.45;color:#000;}table{width:100%;border-collapse:collapse;margin:6pt 0;}td,th{border:${isV2Pr ? 'none' : '1px solid #000'};padding:4pt 6pt;vertical-align:top;}</style></head><body>${safePreview}</body></html>`;
      if (typeof window.ndOpenSmartPrint === 'function') {
        window.ndOpenSmartPrint(prHtml, { orient: vPref, paper: 'A4', title: f.name || 'Tài liệu Word' });
        return;
      }
      const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;'; document.body.appendChild(fr);
      fr.contentDocument.open(); fr.contentDocument.write(prHtml); fr.contentDocument.close();
      setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) {} setTimeout(() => { try { fr.remove(); } catch (e) {} }, 60000); }, 250);
      return;
    }
    printDoc(viewerState.doc, vPref);
  }

  // ---- Gắn sự kiện Tab 3 (Upload, Drag-Drop, Bộ lọc ngày/tháng/nhóm/định dạng, Đổi nhóm nhanh, Viewer) ----
  if ($('vbArchUploadNgay') && !$('vbArchUploadNgay').value) $('vbArchUploadNgay').value = todayStr();

  $('vbBtnArchImport')?.addEventListener('click', () => {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được thêm văn bản.', true);
    $('vbArchImportFile')?.click();
  });
  $('vbArchImportFile')?.addEventListener('change', function () {
    const fl = this.files;
    if (fl && fl.length) handleImportArchiveFiles(fl);
    this.value = '';
  });
  const archDrop = $('vbArchDropZone');
  if (archDrop) {
    ['dragenter', 'dragover'].forEach((ev) => archDrop.addEventListener(ev, (e) => { e.preventDefault(); archDrop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => archDrop.addEventListener(ev, (e) => { e.preventDefault(); archDrop.classList.remove('over'); }));
    archDrop.addEventListener('drop', (e) => {
      const fl = e.dataTransfer && e.dataTransfer.files;
      if (fl && fl.length) handleImportArchiveFiles(fl);
    });
  }

  $('vbArchSearch')?.addEventListener('input', renderArchiveList);
  $('vbArchFilterNhom')?.addEventListener('change', renderArchiveList);
  $('vbArchFilterFmt')?.addEventListener('change', renderArchiveList);
  $('vbArchFilterMonth')?.addEventListener('change', function () {
    if (this.value) { if ($('vbArchDateFrom')) $('vbArchDateFrom').value = ''; if ($('vbArchDateTo')) $('vbArchDateTo').value = ''; }
    renderArchiveList();
  });
  $('vbArchDateFrom')?.addEventListener('change', () => { if ($('vbArchFilterMonth')) $('vbArchFilterMonth').value = ''; renderArchiveList(); });
  $('vbArchDateTo')?.addEventListener('change', () => { if ($('vbArchFilterMonth')) $('vbArchFilterMonth').value = ''; renderArchiveList(); });
  $('vbBtnClearArchFilter')?.addEventListener('click', () => {
    ['vbArchSearch', 'vbArchFilterNhom', 'vbArchFilterFmt', 'vbArchFilterMonth', 'vbArchDateFrom', 'vbArchDateTo'].forEach((id) => { if ($(id)) $(id).value = ''; });
    renderArchiveList();
  });
  $('vbBtnClearTplFilter')?.addEventListener('click', () => {
    if ($('vbTplSearch')) $('vbTplSearch').value = '';
    if ($('vbTplFilterNhom')) $('vbTplFilterNhom').value = '';
    renderTplCatPills(); renderTemplateManagerList();
  });
  $('vbBtnArchReload')?.addEventListener('click', () => refreshAllVbData(true));
  $('vbArchCatPills')?.addEventListener('click', (e) => {
    const b = e.target.closest('.vb-cat-pill'); if (!b) return;
    if ($('vbArchFilterNhom')) $('vbArchFilterNhom').value = b.dataset.acat || '';
    renderArchiveList();
  });
  $('vbArchExpandAll')?.addEventListener('click', () => {
    document.querySelectorAll('#vbArchListContainer details.vb-grp-acc').forEach((d) => { d.open = true; if (d.dataset.grp) vbArchOpenState[d.dataset.grp] = true; });
  });
  $('vbArchCollapseAll')?.addEventListener('click', () => {
    document.querySelectorAll('#vbArchListContainer details.vb-grp-acc').forEach((d) => { d.open = false; if (d.dataset.grp) vbArchOpenState[d.dataset.grp] = false; });
  });
  $('vbArchToggleView')?.addEventListener('click', function () {
    vbArchGrouped = !vbArchGrouped;
    this.textContent = vbArchGrouped ? '🗂️ Theo nhóm' : '📋 Bảng phẳng';
    renderArchiveList();
  });

  $('vbArchListContainer')?.addEventListener('toggle', (e) => {
    const det = e.target;
    if (det && det.tagName === 'DETAILS' && det.dataset.grp) vbArchOpenState[det.dataset.grp] = !!det.open;
  }, true);

  $('vbArchListContainer')?.addEventListener('change', async (e) => {
    const sel = e.target.closest('select.vb-row-grp');
    if (!sel) return;
    const id = sel.dataset.moveId, newGrp = sel.value;
    const r = await apiFetch('POST', 'vb_soan_move_group', { user: loggedUser, token: loggedToken, id, nhom: newGrp });
    if (r && r.success) {
      const rec = savedDocs.find((x) => x.id === id);
      if (rec) rec.nhom = newGrp;
      renderArchiveList();
      say('✅ ' + r.message, false);
    } else {
      say('⚠️ ' + ((r && r.message) || 'Không đổi được nhóm.'), true);
      renderArchiveList();
    }
  });

  $('vbArchListContainer')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-dact]');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.id, act = btn.dataset.dact;
    const rec = savedDocs.find((x) => x.id === id);
    if (!rec) return;
    if (act === 'view') { openVbViewer(rec, 'orig'); return; }
    if (act === 'nd30') { openVbViewer(rec, 'nd30'); return; }
    if (act === 'open' && rec.data && rec.data.bangiao_data) { openVbViewer(rec, 'orig'); return; }
    if (act === 'open') { const dtO = (rec && rec.data) || {}; if (dtO.source_bbh_id && typeof window.openBienBanHopById === 'function') { if ($('vanBanModal')) $('vanBanModal').style.display = 'none'; window.openBienBanHopById(dtO.source_bbh_id); return; } if (getDocFmtKey(rec) === 'excel') openVbViewer(rec, 'orig'); else openSavedDocInCompose(rec, false); return; }
    if (act === 'dup') { openSavedDocInCompose(rec, true); return; }
    if (act === 'download') {
      const obj = docRecordToObj(rec);
      if (obj.has_orig_file) {
        say(obj.file_storage === 'gdrive' ? '⏳ Đang tải tệp gốc từ Google Drive...' : '⏳ Đang tải tệp gốc...', false);
        const r = await apiFetch('POST', 'vb_soan_file_get', { user: loggedUser, token: loggedToken, id: obj.id });
        if (!r || !r.success || !r.file) {
          say('⚠️ ' + ((r && r.message) || 'Không tải được tệp gốc.'), true);
          return;
        }
        downloadOrigFromViewerOrRec(r.file, obj);
        say('✅ Đã tải tệp gốc' + (r.storage === 'gdrive' ? ' từ Google Drive.' : '.'), false);
      } else {
        downloadOrigFromViewerOrRec(null, obj);
      }
      return;
    }
    if (act === 'print') {
      const obj = docRecordToObj(rec);
      if ($('vbArchPrintExact')?.checked && obj.has_orig_file) {
        await openVbViewer(rec, 'orig');
        setTimeout(printViewerActive, 320);
      } else if ($('vbArchPrintExact')?.checked && obj.source_format === 'excel') {
        exportExcelDoc(obj);
      } else {
        printDoc(obj);
      }
      return;
    }
    if (act === 'del') {
      if (!confirm(`Xóa văn bản "${rec.tieu_de}" khỏi Cloudflare D1?`)) return;
      const r = await apiFetch('POST', 'vb_soan_del', { user: loggedUser, token: loggedToken, id: rec.id });
      if (r && r.success) {
        if ($('vbDocId').value === rec.id) $('vbDocId').value = '';
        await refreshAllVbData(true);
        say('✅ ' + r.message, false);
      } else say('⚠️ ' + ((r && r.message) || 'Không xóa được văn bản.'), true);
    }
  });

  // Tạo nhanh bảng tính Excel mới trực tiếp trên web
  $('vbBtnNewExcelDoc')?.addEventListener('click', () => {
    if (!canEditVb) return say('👁️ Tài khoản chỉ xem không được tạo file Excel.', true);
    const title = prompt('Nhập tên bảng tính Excel mới (VD: Dự trù vật tư tháng 12):', 'Bảng tính Khoa Cấp cứu');
    if (!title || !title.trim()) return;
    const cleanTitle = title.trim();
    const chosenGroup = ($('vbArchUploadNhom')?.value || '').trim() || 'Đề nghị / Dự trù';
    const chosenDate = ($('vbArchUploadNgay')?.value || '').trim() || todayStr();
    const org = getOrgMeta();
    const initSheets = [{
      name: 'Sheet1',
      rows: [
        ['STT', 'Tên mục / Nội dung', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Ghi chú'],
        ['1', '', '', '1', '0', '=D2*E2', ''],
        ['2', '', '', '1', '0', '=D3*E3', ''],
        ['3', '', '', '1', '0', '=D4*E4', ''],
        ['', 'TỔNG CỘNG', '', '=SUM(D2:D4)', '', '=SUM(F2:F4)', ''],
      ],
      merges: [],
      styles: {
        '0:0': { b: 1, h: 'center', bg: '#dcfce7' }, '0:1': { b: 1, h: 'center', bg: '#dcfce7' },
        '0:2': { b: 1, h: 'center', bg: '#dcfce7' }, '0:3': { b: 1, h: 'center', bg: '#dcfce7' },
        '0:4': { b: 1, h: 'center', bg: '#dcfce7' }, '0:5': { b: 1, h: 'center', bg: '#dcfce7' },
        '0:6': { b: 1, h: 'center', bg: '#dcfce7' },
        '4:1': { b: 1, bg: '#f1f5f9' }, '4:3': { b: 1, bg: '#f1f5f9' }, '4:5': { b: 1, bg: '#f1f5f9' },
      },
      colWidths: [56, 220, 74, 88, 105, 120, 140],
    }];
    const newDoc = {
      id: '', mau_id: '', ten_mau: '', nhom: chosenGroup, the_thuc: 'nd30', so_vb: '', ngay_vb: chosenDate,
      tieu_de: cleanTitle.toLocaleUpperCase('vi-VN'), trich_yeu: '', kinh_gui: '', noi_dung: '',
      noi_nhan: '- Như trên;\n- Lưu: Khoa Cấp cứu.', chuc_danh_ky: 'PHỤ TRÁCH KHOA', nguoi_ky: '',
      vars: {}, part_toggles: { hiddenMeta: {}, hiddenSecs: {}, autoRenumber: true },
      sig_cfg: buildSigCfgFromTemplate({ chuc_danh_ky: 'PHỤ TRÁCH KHOA', the_thuc: 'nd30' }, chosenDate),
      source_format: 'excel', orig_name: cleanTitle + '.xlsx', orig_ext: 'xlsx',
      orig_mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', orig_size: 0,
      has_orig_file: true, is_nd30_normalized: false,
      org_parent: org.orgParent, org_unit: org.orgUnit, org_place: org.orgPlace,
    };
    viewerState = {
      rec: null, doc: newDoc,
      file: { kind: 'excel', name: cleanTitle + '.xlsx', ext: 'xlsx', mime: newDoc.orig_mime, b64: '', sheets: initSheets },
      mode: 'orig', activeSheet: 0, blobUrl: '',
      xlSel: { r1: 1, c1: 1, r2: 1, c2: 1 }, xlDragging: false, xlEditing: null, xlDirty: true, xlUndo: [],
    };
    if ($('vbvTitle')) $('vbvTitle').textContent = '📊 ' + newDoc.tieu_de;
    if ($('vbvMetaSub')) $('vbvMetaSub').textContent = `Nhóm: ${chosenGroup} · Ngày: ${chosenDate} · Bảng tính Excel mới (chưa lưu)`;
    if ($('vbvBtnDownloadOrig')) $('vbvBtnDownloadOrig').style.display = 'none';
    if ($('vbvStatus')) $('vbvStatus').textContent = '● Bảng tính mới — chỉnh sửa xong bấm "💾 Lưu Excel lên D1"';
    if ($('vbViewerModal')) $('vbViewerModal').style.display = 'flex';
    renderViewerBody();
  });

  // Sự kiện cửa sổ Viewer & Trình chỉnh sửa Excel (#vbViewerModal)
  const closeVbViewer = () => {
    if (viewerState.xlDirty && !confirm('Bảng tính Excel đang có thay đổi chưa lưu lên D1.\nBạn vẫn muốn đóng?')) return;
    clearViewerBlobUrl();
    viewerState.xlDirty = false;
    viewerState.xlEditing = null;
    if ($('vbViewerModal')) $('vbViewerModal').style.display = 'none';
  };
  $('vbvBtnClose')?.addEventListener('click', closeVbViewer);
  $('vbvModeOrig')?.addEventListener('click', () => { viewerState.mode = 'orig'; renderViewerBody(); });
  $('vbvModeNd30')?.addEventListener('click', () => { viewerState.mode = 'nd30'; renderViewerBody(); });
  $('vbvBtnSaveExcel')?.addEventListener('click', saveExcelWorkbookToD1);
  $('vbvBtnDownloadOrig')?.addEventListener('click', () => downloadOrigFromViewerOrRec(viewerState.file, viewerState.doc));
  $('vbvBtnPrint')?.addEventListener('click', printViewerActive);
  $('vbvBtnWord')?.addEventListener('click', () => {
    if (!viewerState.doc) return;
    const effBody = isViewerExcel() ? sheetsToMarkdownSummary(viewerState.file.sheets) : (viewerState.doc.noi_dung || '');
    const d = Object.assign({}, viewerState.doc, {
      tieu_de: viewerState.mode === 'nd30' ? String(viewerState.doc.tieu_de || '').toLocaleUpperCase('vi-VN') : viewerState.doc.tieu_de,
      kinh_gui: viewerState.mode === 'nd30' ? normalizeKinhGuiNd30(viewerState.doc.kinh_gui || '') : viewerState.doc.kinh_gui,
      noi_dung: viewerState.mode === 'nd30' ? normalizeTextNd30(effBody, true) : effBody,
      noi_nhan: viewerState.mode === 'nd30' ? normalizeNoiNhanNd30(viewerState.doc.noi_nhan || '') : viewerState.doc.noi_nhan,
    });
    exportWordDoc(d, 'auto');
  });
  $('vbvBtnExcel')?.addEventListener('click', exportCurrentViewerExcel);
  $('vbvBtnEditCompose')?.addEventListener('click', () => {
    if (!viewerState.doc) return;
    if (viewerState.doc.source_bbh_id && typeof window.openBienBanHopById === 'function') {
      closeVbViewer();
      if ($('vanBanModal')) $('vanBanModal').style.display = 'none';
      window.openBienBanHopById(viewerState.doc.source_bbh_id);
      return;
    }
    const recOrSynth = viewerState.rec || { id: viewerState.doc.id, nhom: viewerState.doc.nhom, so_vb: viewerState.doc.so_vb, ngay_vb: viewerState.doc.ngay_vb, tieu_de: viewerState.doc.tieu_de, trich_yeu: viewerState.doc.trich_yeu, data: viewerState.doc };
    if (isViewerExcel()) {
      recOrSynth.data = Object.assign({}, recOrSynth.data || {}, { noi_dung: sheetsToMarkdownSummary(viewerState.file.sheets) });
    }
    viewerState.xlDirty = false;
    closeVbViewer();
    openSavedDocInCompose(recOrSynth, false);
  });
  $('vbvBtnOpenNd30Compose')?.addEventListener('click', () => {
    if (!viewerState.doc) return;
    const recOrSynth = viewerState.rec || { id: viewerState.doc.id, nhom: viewerState.doc.nhom, so_vb: viewerState.doc.so_vb, ngay_vb: viewerState.doc.ngay_vb, tieu_de: viewerState.doc.tieu_de, trich_yeu: viewerState.doc.trich_yeu, data: viewerState.doc };
    if (isViewerExcel()) {
      recOrSynth.data = Object.assign({}, recOrSynth.data || {}, { noi_dung: sheetsToMarkdownSummary(viewerState.file.sheets) });
    }
    viewerState.xlDirty = false;
    closeVbViewer();
    openSavedDocInCompose(recOrSynth, false);
    if ($('vbDocTieuDe')) $('vbDocTieuDe').value = String($('vbDocTieuDe').value || '').toLocaleUpperCase('vi-VN');
    if ($('vbDocKinhGui')) $('vbDocKinhGui').value = normalizeKinhGuiNd30($('vbDocKinhGui').value);
    if ($('vbDocNoiDung')) $('vbDocNoiDung').value = normalizeTextNd30($('vbDocNoiDung').value, true);
    if ($('vbDocNoiNhan')) $('vbDocNoiNhan').value = normalizeNoiNhanNd30($('vbDocNoiNhan').value);
    renderPreviewA4();
    say('⚖️ Đã chuyển sang khung soạn chuẩn Nghị định 30 để chỉnh sửa chi tiết.', false);
  });
  $('vbvBtnSaveNd30')?.addEventListener('click', async function () {
    if (!canEditVb || !viewerState.doc) return;
    const effBody = isViewerExcel() ? sheetsToMarkdownSummary(viewerState.file.sheets) : (viewerState.doc.noi_dung || '');
    const ndDoc = Object.assign({}, viewerState.doc, {
      the_thuc: normTheThuc(viewerState.doc.the_thuc),
      tieu_de: String(viewerState.doc.tieu_de || '').toLocaleUpperCase('vi-VN'),
      chuc_danh_ky: String(viewerState.doc.chuc_danh_ky || 'PHỤ TRÁCH KHOA').toLocaleUpperCase('vi-VN'),
      kinh_gui: normalizeKinhGuiNd30(viewerState.doc.kinh_gui || ''),
      noi_dung: normalizeTextNd30(effBody, true),
      noi_nhan: normalizeNoiNhanNd30(viewerState.doc.noi_nhan || '- Như trên;\n- Lưu: Khoa Cấp cứu.'),
      is_nd30_normalized: true,
    });
    const old = this.textContent; this.disabled = true; this.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'vb_soan_save', { user: loggedUser, token: loggedToken, data: JSON.stringify(ndDoc) });
      if (!r || !r.success) { if ($('vbvStatus')) $('vbvStatus').textContent = '⚠️ ' + ((r && r.message) || 'Lưu thất bại.'); return; }
      viewerState.doc = ndDoc;
      await refreshAllVbData(true);
      const updatedRec = savedDocs.find((x) => x.id === ndDoc.id);
      if (updatedRec) viewerState.rec = updatedRec;
      if ($('vbvStatus')) $('vbvStatus').textContent = '✅ Đã lưu bản chuẩn NĐ 30 (vẫn giữ nguyên tệp gốc)!';
    } finally { this.disabled = false; this.textContent = old; }
  });

  // ---- Tương tác trực tiếp trên lưới Excel (chọn vùng, kéo độ rộng cột, sửa ô, công thức, phím tắt, copy/paste, ribbon, sheet tabs) ----
  let colResizeState = null;
  window.addEventListener('mousemove', (e) => {
    if (colResizeState) {
      const sh = getActiveXlSheet(); if (!sh) return;
      const newW = Math.max(48, Math.min(480, colResizeState.startW + (e.clientX - colResizeState.startX)));
      sh.colWidths[colResizeState.col] = Math.round(newW);
      const th = document.querySelector(`#vbvXlGridWrap th[data-xl-col="${colResizeState.col}"]`);
      if (th) { th.style.width = newW + 'px'; th.style.minWidth = newW + 'px'; }
      return;
    }
  });
  window.addEventListener('mouseup', () => {
    if (colResizeState) { colResizeState = null; markXlDirty(); }
    viewerState.xlDragging = false;
  });

  $('vbvBody')?.addEventListener('mousedown', (e) => {
    if (!isViewerExcel() || viewerState.mode !== 'orig') return;
    const resizer = e.target.closest('.vbv-col-resizer[data-xl-res]');
    if (resizer) {
      e.preventDefault(); e.stopPropagation();
      const col = parseInt(resizer.dataset.xlRes, 10);
      const sh = getActiveXlSheet(); if (!sh) return;
      colResizeState = { col, startX: e.clientX, startW: sh.colWidths[col] || 110 };
      return;
    }
    const td = e.target.closest('td.xl-cell');
    if (td && !td.classList.contains('editing')) {
      const r = parseInt(td.dataset.r, 10), c = parseInt(td.dataset.c, 10);
      if (e.shiftKey) {
        viewerState.xlSel = { r1: viewerState.xlSel.r1, c1: viewerState.xlSel.c1, r2: r, c2: c };
      } else {
        viewerState.xlSel = { r1: r, c1: c, r2: r, c2: c };
        viewerState.xlDragging = true;
      }
      refreshXlGridOnly(true);
      $('vbvXlWrap')?.focus({ preventScroll: true });
      return;
    }
    const thCol = e.target.closest('th[data-xl-col]');
    if (thCol) {
      const c = parseInt(thCol.dataset.xlCol, 10), sh = getActiveXlSheet(); if (!sh) return;
      viewerState.xlSel = { r1: 0, c1: c, r2: sh.rows.length - 1, c2: c };
      refreshXlGridOnly(true);
      $('vbvXlWrap')?.focus({ preventScroll: true });
      return;
    }
    const tdRow = e.target.closest('td.rn[data-xl-row]');
    if (tdRow) {
      const r = parseInt(tdRow.dataset.xlRow, 10), sh = getActiveXlSheet(); if (!sh) return;
      viewerState.xlSel = { r1: r, c1: 0, r2: r, c2: sh.rows[0].length - 1 };
      refreshXlGridOnly(true);
      $('vbvXlWrap')?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('th[data-xl-all]')) {
      const sh = getActiveXlSheet(); if (!sh) return;
      viewerState.xlSel = { r1: 0, c1: 0, r2: sh.rows.length - 1, c2: sh.rows[0].length - 1 };
      refreshXlGridOnly(true);
      $('vbvXlWrap')?.focus({ preventScroll: true });
    }
  });

  $('vbvBody')?.addEventListener('mouseover', (e) => {
    if (!viewerState.xlDragging || !isViewerExcel() || viewerState.mode !== 'orig') return;
    const td = e.target.closest('td.xl-cell');
    if (!td) return;
    const r = parseInt(td.dataset.r, 10), c = parseInt(td.dataset.c, 10);
    if (viewerState.xlSel.r2 !== r || viewerState.xlSel.c2 !== c) {
      viewerState.xlSel.r2 = r; viewerState.xlSel.c2 = c;
      refreshXlGridOnly(true);
    }
  });

  $('vbvBody')?.addEventListener('dblclick', (e) => {
    if (!isViewerExcel() || viewerState.mode !== 'orig') return;
    const td = e.target.closest('td.xl-cell');
    if (td) {
      startInlineCellEdit(parseInt(td.dataset.r, 10), parseInt(td.dataset.c, 10));
      return;
    }
    const tab = e.target.closest('.vbv-xl-tab[data-sh]');
    if (tab && canEditVb) {
      const sh = getActiveXlSheet(); if (!sh) return;
      const nn = prompt('Đổi tên sheet:', sh.name);
      if (nn && nn.trim() && nn.trim() !== sh.name) {
        pushXlUndo(); sh.name = nn.trim().slice(0, 31); markXlDirty(); renderViewerBody();
      }
    }
  });

  $('vbvBody')?.addEventListener('click', (e) => {
    const t = e.target.closest('.vbv-xl-tab[data-sh]');
    if (t) {
      viewerState.activeSheet = parseInt(t.dataset.sh, 10) || 0;
      viewerState.xlSel = { r1: 0, c1: 0, r2: 0, c2: 0 };
      renderViewerBody();
      return;
    }
    if (!canEditVb || !isViewerExcel() || viewerState.mode !== 'orig') return;
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.id, sh = getActiveXlSheet(); if (!sh) return;
    const sel = normXlSel();

    if (id === 'vbvXlBold') {
      const curB = !!(sh.styles[`${viewerState.xlSel.r1}:${viewerState.xlSel.c1}`]?.b);
      applyStyleToSelection((s) => { if (curB) delete s.b; else s.b = 1; });
    } else if (id === 'vbvXlItalic') {
      const curI = !!(sh.styles[`${viewerState.xlSel.r1}:${viewerState.xlSel.c1}`]?.i);
      applyStyleToSelection((s) => { if (curI) delete s.i; else s.i = 1; });
    } else if (id === 'vbvXlAlL') { applyStyleToSelection((s) => { s.h = 'left'; }); }
    else if (id === 'vbvXlAlC') { applyStyleToSelection((s) => { s.h = 'center'; }); }
    else if (id === 'vbvXlAlR') { applyStyleToSelection((s) => { s.h = 'right'; }); }
    else if (id === 'vbvXlClearFmt') { applyStyleToSelection((s) => { Object.keys(s).forEach((k) => delete s[k]); }); }
    else if (id === 'vbvXlMerge') {
      if (sel.r1 === sel.r2 && sel.c1 === sel.c2) { if ($('vbvStatus')) $('vbvStatus').textContent = 'ℹ️ Kéo bôi đen từ 2 ô trở lên rồi bấm Gộp ô.'; return; }
      pushXlUndo();
      sh.merges = (sh.merges || []).filter((m) => (m.er < sel.r1 || m.sr > sel.r2 || m.ec < sel.c1 || m.sc > sel.c2));
      sh.merges.push({ sr: sel.r1, sc: sel.c1, er: sel.r2, ec: sel.c2 });
      const topVal = sh.rows[sel.r1][sel.c1];
      let firstVal = topVal;
      for (let r = sel.r1; r <= sel.r2; r++) {
        for (let c = sel.c1; c <= sel.c2; c++) {
          if (!firstVal && sh.rows[r][c]) firstVal = sh.rows[r][c];
          if (r !== sel.r1 || c !== sel.c1) sh.rows[r][c] = '';
        }
      }
      sh.rows[sel.r1][sel.c1] = firstVal;
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlUnmerge') {
      pushXlUndo();
      sh.merges = (sh.merges || []).filter((m) => (m.er < sel.r1 || m.sr > sel.r2 || m.ec < sel.c1 || m.sc > sel.c2));
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlInsRow') {
      pushXlUndo();
      const at = sel.r2 + 1;
      const newRow = sh.rows[0].map(() => '');
      sh.rows.splice(at, 0, newRow);
      shiftStylesAndMerges(sh, 'row', at, 1);
      viewerState.xlSel = { r1: at, c1: sel.c1, r2: at, c2: sel.c1 };
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlDelRow') {
      if (sh.rows.length <= 1) return;
      pushXlUndo();
      sh.rows.splice(sel.r1, 1);
      shiftStylesAndMerges(sh, 'row', sel.r1, -1);
      const nr = Math.min(sel.r1, sh.rows.length - 1);
      viewerState.xlSel = { r1: nr, c1: sel.c1, r2: nr, c2: sel.c1 };
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlInsCol') {
      pushXlUndo();
      const at = sel.c2 + 1;
      sh.rows.forEach((r) => r.splice(at, 0, ''));
      sh.colWidths.splice(at, 0, 110);
      shiftStylesAndMerges(sh, 'col', at, 1);
      viewerState.xlSel = { r1: sel.r1, c1: at, r2: sel.r1, c2: at };
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlDelCol') {
      if (sh.rows[0].length <= 1) return;
      pushXlUndo();
      sh.rows.forEach((r) => r.splice(sel.c1, 1));
      sh.colWidths.splice(sel.c1, 1);
      shiftStylesAndMerges(sh, 'col', sel.c1, -1);
      const nc = Math.min(sel.c1, sh.rows[0].length - 1);
      viewerState.xlSel = { r1: sel.r1, c1: nc, r2: sel.r1, c2: nc };
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlAutoSum') {
      const r = viewerState.xlSel.r1, c = viewerState.xlSel.c1;
      let top = r - 1;
      while (top >= 0) {
        const v = String(sh.rows[top][c] || '').trim();
        if (!v) break;
        const n = toExcelNumber(v.startsWith('=') ? evalExcelCellDisplay(sh, top, c, new Set()) : v);
        if (isNaN(n)) break;
        top--;
      }
      const startR = top + 1;
      if (startR >= r) { if ($('vbvStatus')) $('vbvStatus').textContent = 'ℹ️ Đặt ô chọn ngay phía dưới một cột số rồi bấm Σ Tự cộng.'; return; }
      const colL = colIndexToLetter(c);
      pushXlUndo();
      sh.rows[r][c] = `=SUM(${colL}${startR + 1}:${colL}${r})`;
      markXlDirty(); refreshXlGridOnly(true);
    } else if (id === 'vbvXlUndo') {
      if (!viewerState.xlUndo.length) return;
      try {
        viewerState.file.sheets = JSON.parse(viewerState.xlUndo.pop());
        markXlDirty(); renderViewerBody();
      } catch (e) {}
    } else if (id === 'vbvXlAddSheet') {
      const n = viewerState.file.sheets.length + 1;
      const nm = prompt('Tên sheet mới:', `Sheet${n}`);
      if (!nm || !nm.trim()) return;
      pushXlUndo();
      viewerState.file.sheets.push({
        name: nm.trim().slice(0, 31),
        rows: Array.from({ length: 10 }, () => ['', '', '', '', '', '']),
        merges: [], styles: {}, colWidths: [70, 160, 110, 110, 110, 140],
      });
      viewerState.activeSheet = viewerState.file.sheets.length - 1;
      viewerState.xlSel = { r1: 0, c1: 0, r2: 0, c2: 0 };
      markXlDirty(); renderViewerBody();
    } else if (id === 'vbvXlRenSheet') {
      const nn = prompt('Đổi tên sheet:', sh.name);
      if (nn && nn.trim() && nn.trim() !== sh.name) {
        pushXlUndo(); sh.name = nn.trim().slice(0, 31); markXlDirty(); renderViewerBody();
      }
    } else if (id === 'vbvXlDelSheet') {
      if (viewerState.file.sheets.length <= 1) return;
      if (!confirm(`Xóa sheet "${sh.name}"?`)) return;
      pushXlUndo();
      viewerState.file.sheets.splice(viewerState.activeSheet, 1);
      viewerState.activeSheet = Math.max(0, viewerState.activeSheet - 1);
      viewerState.xlSel = { r1: 0, c1: 0, r2: 0, c2: 0 };
      markXlDirty(); renderViewerBody();
    }
  });

  $('vbvBody')?.addEventListener('change', (e) => {
    if (!canEditVb || !isViewerExcel() || viewerState.mode !== 'orig') return;
    if (e.target.id === 'vbvXlBgClr') { applyStyleToSelection((s) => { s.bg = e.target.value; }); }
    else if (e.target.id === 'vbvXlFgClr') { applyStyleToSelection((s) => { s.fg = e.target.value; }); }
  });

  $('vbvBody')?.addEventListener('keydown', (e) => {
    if (!isViewerExcel() || viewerState.mode !== 'orig') return;
    const sh = getActiveXlSheet(); if (!sh) return;
    // Thanh công thức (fx)
    if (e.target.id === 'vbvXlFormula') {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!canEditVb) return;
        const r = viewerState.xlSel.r1, c = viewerState.xlSel.c1;
        if (sh.rows[r][c] !== e.target.value) {
          pushXlUndo(); sh.rows[r][c] = e.target.value; markXlDirty();
        }
        const nr = Math.min(sh.rows.length - 1, r + 1);
        viewerState.xlSel = { r1: nr, c1: c, r2: nr, c2: c };
        refreshXlGridOnly(true);
        $('vbvXlWrap')?.focus({ preventScroll: true });
      }
      return;
    }
    if (e.target.classList.contains('xl-inline-inp')) return;

    const r = viewerState.xlSel.r1, c = viewerState.xlSel.c1;
    const maxR = sh.rows.length - 1, maxC = sh.rows[0].length - 1;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (canEditVb && viewerState.xlUndo.length) {
        e.preventDefault();
        try { viewerState.file.sheets = JSON.parse(viewerState.xlUndo.pop()); markXlDirty(); renderViewerBody(); } catch (err) {}
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && canEditVb) {
      e.preventDefault();
      const curB = !!(sh.styles[`${r}:${c}`]?.b);
      applyStyleToSelection((s) => { if (curB) delete s.b; else s.b = 1; });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const sel = normXlSel();
      const lines = [];
      for (let rr = sel.r1; rr <= sel.r2; rr++) {
        const rowVals = [];
        for (let cc = sel.c1; cc <= sel.c2; cc++) rowVals.push(String((sh.rows[rr] && sh.rows[rr][cc]) || ''));
        lines.push(rowVals.join('\t'));
      }
      try { navigator.clipboard.writeText(lines.join('\n')); } catch (err) {}
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dr = e.key === 'ArrowDown' ? 1 : (e.key === 'ArrowUp' ? -1 : 0);
      const dc = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0);
      if (e.shiftKey) {
        viewerState.xlSel.r2 = Math.max(0, Math.min(maxR, viewerState.xlSel.r2 + dr));
        viewerState.xlSel.c2 = Math.max(0, Math.min(maxC, viewerState.xlSel.c2 + dc));
      } else {
        const nr = Math.max(0, Math.min(maxR, r + dr));
        const nc = Math.max(0, Math.min(maxC, c + dc));
        viewerState.xlSel = { r1: nr, c1: nc, r2: nr, c2: nc };
      }
      refreshXlGridOnly(true);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const nc = Math.max(0, Math.min(maxC, c + (e.shiftKey ? -1 : 1)));
      viewerState.xlSel = { r1: r, c1: nc, r2: r, c2: nc };
      refreshXlGridOnly(true);
      return;
    }
    if ((e.key === 'Enter' || e.key === 'F2') && canEditVb) {
      e.preventDefault();
      startInlineCellEdit(r, c);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && canEditVb) {
      e.preventDefault();
      const sel = normXlSel();
      pushXlUndo();
      for (let rr = sel.r1; rr <= sel.r2; rr++) {
        for (let cc = sel.c1; cc <= sel.c2; cc++) sh.rows[rr][cc] = '';
      }
      markXlDirty(); refreshXlGridOnly(true);
      return;
    }
    if (canEditVb && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startInlineCellEdit(r, c, e.key);
    }
  });

  // Hỗ trợ Ctrl+V dán nguyên vùng nhiều dòng × nhiều cột từ Excel máy tính vào thẳng lưới
  $('vbvBody')?.addEventListener('paste', (e) => {
    if (!canEditVb || !isViewerExcel() || viewerState.mode !== 'orig') return;
    if (e.target.id === 'vbvXlFormula' || e.target.classList.contains('xl-inline-inp')) return;
    const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    if (!text) return;
    e.preventDefault();
    const sh = getActiveXlSheet(); if (!sh) return;
    const pRows = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    const startR = viewerState.xlSel.r1, startC = viewerState.xlSel.c1;
    pushXlUndo();
    const needR = startR + pRows.length;
    const needC = startC + pRows.reduce((m, r) => Math.max(m, r.length), 1);
    while (sh.rows.length < needR) sh.rows.push(sh.rows[0].map(() => ''));
    if (needC > sh.rows[0].length) {
      const addC = needC - sh.rows[0].length;
      sh.rows.forEach((row) => { for (let k = 0; k < addC; k++) row.push(''); });
      for (let k = 0; k < addC; k++) sh.colWidths.push(110);
    }
    pRows.forEach((pr, ri) => {
      pr.forEach((val, ci) => { sh.rows[startR + ri][startC + ci] = val; });
    });
    viewerState.xlSel = { r1: startR, c1: startC, r2: startR + pRows.length - 1, c2: startC + pRows[0].length - 1 };
    markXlDirty(); refreshXlGridOnly(true);
  });

  // ================= CHẾ ĐỘ TRÌNH BÀY SOẠN VĂN BẢN THÀNH CÁC PHẦN GIỐNG BIÊN BẢN HỌP KHOA (v97.38) =================
  const VB_CMODE_LS = 'vb_compose_view_mode_v1';
  let vbComposeMode = 'full';
  try {
    const savedM = localStorage.getItem(VB_CMODE_LS);
    if (savedM === 'steps' || savedM === 'full') vbComposeMode = savedM;
  } catch (e) {}
  let vbStepIdx = 0;
  let vbStepList = [];
  let vbStepSnapshot = null; // { beforeText, afterText, secOrder } chống lệch mục khi sửa tiêu đề đang gõ

  function shortStepTitle(str, maxLen) {
    const s = String(str || '').replace(/\s+/g, ' ').trim();
    if (!s) return 'Nội dung';
    return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
  }

  function buildVbStepModel() {
    const rawText = $('vbDocNoiDung')?.value || '';
    const { sections } = computeSectionsState(rawText, hiddenSecParts, autoRenumberOn);
    const steps = [{ id: 'meta', kind: 'meta', label: 'Mẫu & Thể thức', isOff: false }];

    if (!sections.length) {
      steps.push({ id: 'empty', kind: 'empty', label: 'Nội dung văn bản', secIndices: [], secs: [], isOff: false });
    } else {
      // Gom mỗi mục cấp cha (parentIdx === null) cùng các mục con trực thuộc thành 1 Bước (giống Biên bản họp khoa)
      const rootGroups = [];
      const rootMap = new Map();
      const findRootIdx = (sec) => {
        let cur = sec;
        let guard = 0;
        while (cur && cur.parentIdx !== null && cur.parentIdx !== undefined && guard < 10) {
          cur = sections[cur.parentIdx];
          guard++;
        }
        return cur ? cur.idx : sec.idx;
      };
      sections.forEach((s) => {
        const rIdx = findRootIdx(s);
        if (!rootMap.has(rIdx)) {
          const g = { rootIdx: rIdx, rootSec: sections[rIdx] || s, secs: [] };
          rootMap.set(rIdx, g);
          rootGroups.push(g);
        }
        rootMap.get(rIdx).secs.push(s);
      });

      rootGroups.forEach((g, gPos) => {
        const rs = g.rootSec;
        const dispHead = (!rs.isOff && rs.head && autoRenumberOn)
          ? `${rs.head.prefix}${rs.newNum}${rs.head.sep}${rs.head.rest}`
          : rs.label;
        steps.push({
          id: 'sec_' + gPos,
          kind: 'sec',
          groupIdx: gPos,
          rootIdx: g.rootIdx,
          secIndices: g.secs.map((x) => x.idx),
          secs: g.secs,
          fullLabel: dispHead,
          label: shortStepTitle(dispHead, 26),
          isOff: !!rs.isOff,
          hasTable: g.secs.some((x) => x.kind === 'table' || (x.lines || []).some((l) => l.trim().startsWith('|'))),
        });
      });
    }

    steps.push({ id: 'foot', kind: 'foot', label: 'Nơi nhận & Chữ ký', isOff: false });
    return { steps, sections };
  }

  function joinSectionsToBodyText(sections) {
    return (sections || [])
      .map((s) => (s.lines || []).join('\n').replace(/^\n+|\n+$/g, ''))
      .filter((chunk) => chunk.length > 0)
      .join('\n\n');
  }

  function applyStepVisibility(activeStep) {
    const pane = $('vbPaneCompose');
    const isSteps = vbComposeMode === 'steps';
    if (pane) pane.classList.toggle('vb-steps-mode', isSteps);

    $('vbModeFullBtn')?.classList.toggle('on', !isSteps);
    $('vbModeStepsBtn')?.classList.toggle('on', isSteps);
    if ($('vbStepAddTopBtn')) $('vbStepAddTopBtn').style.display = (isSteps && canEditVb) ? '' : 'none';
    if ($('vbComposeModeHint')) {
      $('vbComposeModeHint').textContent = isSteps
        ? 'Đang soạn từng phần riêng biệt (giống Biên bản họp khoa)'
        : 'Đang xem toàn bộ văn bản trên 1 cột';
    }

    const hideToggle = (el, hide) => { if (el) el.classList.toggle('vb-step-hide', !!hide); };
    const secEditor = $('vbStepSecEditor');

    if (!isSteps) {
      ['vbCardPickTpl', 'vbVarsWrap', 'vbExcelEditorCard', 'vbTogglePartsCard', 'vbAiEditorCard', 'vbCardMainDoc', 'vbSecMetaWrap', 'vbSecBodyWrap', 'vbSecFootWrap'].forEach((id) => hideToggle($(id), false));
      if (secEditor) secEditor.classList.remove('on');
      if ($('vbMainCardTitle')) $('vbMainCardTitle').textContent = '2. Thông tin thể thức & Nội dung văn bản';
      return;
    }

    const kind = activeStep ? activeStep.kind : 'meta';
    hideToggle($('vbCardPickTpl'), kind !== 'meta');
    hideToggle($('vbVarsWrap'), kind !== 'meta');
    hideToggle($('vbExcelEditorCard'), kind !== 'sec' && kind !== 'empty');
    hideToggle($('vbAiEditorCard'), kind !== 'meta');
    hideToggle($('vbTogglePartsCard'), kind !== 'foot');
    hideToggle($('vbCardMainDoc'), kind !== 'meta' && kind !== 'foot');
    hideToggle($('vbSecMetaWrap'), kind !== 'meta');
    hideToggle($('vbSecBodyWrap'), true);
    hideToggle($('vbSecFootWrap'), kind !== 'foot');
    if (secEditor) secEditor.classList.toggle('on', kind === 'sec' || kind === 'empty');

    if ($('vbMainCardTitle')) {
      if (kind === 'meta') $('vbMainCardTitle').textContent = 'Bước 1 · Thông tin thể thức đầu văn bản (Chuẩn NĐ 30)';
      else if (kind === 'foot') $('vbMainCardTitle').textContent = `Bước ${vbStepList.length}/${vbStepList.length} · Nơi nhận, Chữ ký & Xuất văn bản`;
    }
  }

  function renderVbStepperBarOnly() {
    const bar = $('vbStepperBar');
    if (!bar) return;
    const total = vbStepList.length;
    bar.innerHTML = vbStepList.map((st, idx) => {
      const cls = ['vb-step-tab'];
      if (idx === vbStepIdx) cls.push('on');
      else if (idx < vbStepIdx && !st.isOff) cls.push('done');
      if (st.isOff) cls.push('skipped');
      return `<button type="button" class="${cls.join(' ')}" data-vb-sjump="${idx}" title="${escAttr(st.fullLabel || st.label)}"><span class="num">${idx + 1}</span><span class="lbl">${esc(st.label)}</span></button>`;
    }).join('');

    const cur = vbStepList[vbStepIdx];
    if ($('vbStepProgTxt')) {
      $('vbStepProgTxt').textContent = `Phần ${vbStepIdx + 1} / ${total}${cur ? ' · ' + cur.label : ''}`;
    }
    if ($('vbStepPrevBtn')) $('vbStepPrevBtn').disabled = vbStepIdx <= 0;
    if ($('vbStepNextBtn')) {
      const isLast = vbStepIdx >= total - 1;
      $('vbStepNextBtn').disabled = isLast;
      $('vbStepNextBtn').textContent = isLast ? '✓ Phần cuối cùng' : 'Phần tiếp theo →';
    }
    const activeTab = bar.querySelector('.vb-step-tab.on');
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      activeTab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }

  function renderVbStepSecEditor(activeStep, totalSteps) {
    const box = $('vbStepSecEditor');
    if (!box || !activeStep) return;
    if (activeStep.kind === 'empty') {
      vbStepSnapshot = null;
      box.innerHTML = `
        <div class="vb-step-sec-head">
          <h4>Bước ${vbStepIdx + 1}/${totalSteps} · Nội dung văn bản</h4>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${canEditVb ? '<button type="button" class="vb-sbtn blu" id="vbStepInitOutlineBtn" title="Tạo sẵn khung 3 phần I., II., III. chuẩn hành chính">✨ Chia sẵn 3 phần mẫu (I, II, III)</button>' : ''}
            ${canEditVb ? '<button type="button" class="vb-sbtn pri" data-step-act="add_top">➕ Thêm phần</button>' : ''}
          </div>
        </div>
        <label class="vb-f full">Nhập nội dung văn bản (khi gõ dòng bắt đầu bằng <code>I.</code>, <code>1.</code>, <code>Điều 1.</code>… hệ thống sẽ tự tách thành từng bước riêng):
          <textarea id="vbStepEmptyTa" rows="13" placeholder="VD:\nI. ĐẶC ĐIỂM TÌNH HÌNH\n- ...\n\nII. NỘI DUNG ĐỀ XUẤT\n- ...\n\nIII. TỔ CHỨC THỰC HIỆN\n- ..."${canEditVb ? '' : ' readonly'}></textarea>
        </label>`;
      return;
    }

    if (activeStep.kind !== 'sec') { vbStepSnapshot = null; return; }
    const allRawSecs = parseBodySections($('vbDocNoiDung')?.value || '');
    const idxs = (activeStep.secIndices || []).slice().sort((a, b) => a - b);
    const firstI = idxs.length ? idxs[0] : 0;
    const lastI = idxs.length ? idxs[idxs.length - 1] : -1;
    vbStepSnapshot = {
      beforeText: joinSectionsToBodyText(allRawSecs.slice(0, firstI)),
      afterText: joinSectionsToBodyText(allRawSecs.slice(lastI + 1)),
      secOrder: idxs,
    };
    const secs = activeStep.secs || [];
    const root = secs[0];
    const children = secs.slice(1);
    const contentStepCount = vbStepList.filter((x) => x.kind === 'sec').length;
    const gPos = activeStep.groupIdx;
    const canUp = canEditVb && gPos > 0;
    const canDown = canEditVb && gPos < contentStepCount - 1;
    const canAddChild = canEditVb && root && root.head && root.level === 1;
    const dis = canEditVb ? '' : ' readonly';

    const rootLines = root.lines || [];
    const rootHasHead = !!root.head;
    const rootHeadLine = rootHasHead ? (rootLines[0] || '') : '';
    const rootBodyText = rootHasHead ? rootLines.slice(1).join('\n').replace(/^\n+/, '') : rootLines.join('\n');

    const rootCardHtml = rootHasHead
      ? `<div class="vb-step-subcard${root.isOff ? ' is-off' : ''}">
          <div class="vb-step-sub-h">
            <span style="font-size:.73rem;font-weight:800;color:#0f766e;">Tiêu đề mục chính</span>
            <button type="button" class="vb-sw-btn ${root.isOff ? 'off' : 'on'}" data-step-toggle="${root.idx}">${root.isOff ? 'Đã tắt' : 'Đang bật'}</button>
          </div>
          <label class="vb-f full">Tên / Tiêu đề phần (giữ ký hiệu đầu dòng I., 1., Điều 1… để tự động đánh số)
            <input type="text" data-step-sidx="${root.idx}" data-step-part="head" value="${escAttr(rootHeadLine)}"${dis}>
          </label>
          <label class="vb-f full">${children.length ? 'Đoạn mở đầu của phần này (tùy chọn — nội dung chi tiết nằm ở các mục con bên dưới)' : 'Nội dung chi tiết của phần này (hỗ trợ gạch đầu dòng - và bảng | Cột 1 | Cột 2 |)'}
            <textarea data-step-sidx="${root.idx}" data-step-part="body" rows="${children.length ? 4 : 13}" placeholder="Nhập nội dung cho phần này..."${dis}>${esc(rootBodyText)}</textarea>
          </label>
        </div>`
      : `<div class="vb-step-subcard${root.isOff ? ' is-off' : ''}">
          <div class="vb-step-sub-h">
            <span style="font-size:.73rem;font-weight:800;color:#0f766e;">${esc(root.kind === 'table' ? '📊 Bảng dữ liệu Markdown' : (root.kind === 'closing' ? 'Phần kết thúc văn bản' : 'Đoạn nội dung'))}</span>
            <button type="button" class="vb-sw-btn ${root.isOff ? 'off' : 'on'}" data-step-toggle="${root.idx}">${root.isOff ? 'Đã tắt' : 'Đang bật'}</button>
          </div>
          <label class="vb-f full">Nội dung phần này
            <textarea data-step-sidx="${root.idx}" data-step-part="full" rows="13" placeholder="Nhập nội dung..."${dis}>${esc(rootBodyText)}</textarea>
          </label>
        </div>`;

    const childrenHtml = children.map((ch) => {
      const chLines = ch.lines || [];
      const chHead = ch.head ? (chLines[0] || '') : '';
      const chBody = ch.head ? chLines.slice(1).join('\n').replace(/^\n+/, '') : chLines.join('\n');
      const dispSub = (!ch.isOff && ch.head && autoRenumberOn) ? `${ch.head.prefix}${ch.newNum}${ch.head.sep}${ch.head.rest}` : ch.label;
      return `<div class="vb-step-subcard${ch.isOff ? ' is-off' : ''}" style="margin-left:${Math.min(18, Math.max(0, (ch.level - 1) * 8))}px;">
        <div class="vb-step-sub-h">
          <span style="font-size:.74rem;font-weight:800;color:#1e3a8a;">↳ ${esc(shortStepTitle(dispSub, 60))}</span>
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="vb-sw-btn ${ch.isOff ? 'off' : 'on'}" data-step-toggle="${ch.idx}" ${ch.isParentOff ? 'disabled' : ''}>${ch.isOff ? 'Đã tắt' : 'Đang bật'}</button>
            ${canEditVb ? `<button type="button" class="vb-sbtn del" data-step-del-one="${ch.idx}" title="Xóa mục con này">🗑️</button>` : ''}
          </div>
        </div>
        ${ch.head ? `<label class="vb-f full">Tiêu đề mục con<input type="text" data-step-sidx="${ch.idx}" data-step-part="head" value="${escAttr(chHead)}"${dis}></label>` : ''}
        <label class="vb-f full">Nội dung mục con
          <textarea data-step-sidx="${ch.idx}" data-step-part="${ch.head ? 'body' : 'full'}" rows="5" placeholder="Nhập nội dung mục con..."${dis}>${esc(chBody)}</textarea>
        </label>
      </div>`;
    }).join('');

    box.innerHTML = `
      <div class="vb-step-sec-head">
        <h4>Bước ${vbStepIdx + 1}/${totalSteps} · ${esc(shortStepTitle(activeStep.fullLabel || activeStep.label, 52))}</h4>
        <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
          ${canAddChild ? '<button type="button" class="vb-sbtn blu" data-step-act="add_child" title="Thêm mục con (1., 2., ...) vào trong phần này">➕ Mục con</button>' : ''}
          ${canEditVb ? '<button type="button" class="vb-sbtn" data-step-act="ins_table" title="Chèn nhanh bảng Markdown 5 cột vào cuối phần đang soạn">📊 Chèn bảng</button>' : ''}
          ${canUp ? '<button type="button" class="vb-sbtn" data-step-act="move_up" title="Đưa phần này lên trước">⬆️</button>' : ''}
          ${canDown ? '<button type="button" class="vb-sbtn" data-step-act="move_down" title="Đưa phần này xuống sau">⬇️</button>' : ''}
          ${canEditVb ? '<button type="button" class="vb-sbtn del" data-step-act="del_group" title="Xóa toàn bộ phần này">🗑️ Xóa phần</button>' : ''}
        </div>
      </div>
      ${rootCardHtml}
      ${childrenHtml}`;
  }

  function refreshVbStepperUi(skipEditorRebuild) {
    const { steps } = buildVbStepModel();
    vbStepList = steps;
    if (vbStepIdx >= vbStepList.length) vbStepIdx = Math.max(0, vbStepList.length - 1);
    if (vbStepIdx < 0) vbStepIdx = 0;
    const cur = vbStepList[vbStepIdx];
    applyStepVisibility(cur);
    if (vbComposeMode !== 'steps') return;
    renderVbStepperBarOnly();
    if (!skipEditorRebuild) {
      renderVbStepSecEditor(cur, vbStepList.length);
    }
  }

  function goVbStep(idx) {
    if (!vbStepList.length) refreshVbStepperUi(false);
    vbStepIdx = Math.max(0, Math.min(vbStepList.length - 1, Number(idx) || 0));
    refreshVbStepperUi(false);
    const sc = $('vbComposeColScroll');
    if (sc) sc.scrollTop = 0;
  }

  function setVbComposeMode(mode) {
    vbComposeMode = mode === 'steps' ? 'steps' : 'full';
    try { localStorage.setItem(VB_CMODE_LS, vbComposeMode); } catch (e) {}
    if (vbComposeMode === 'steps' && vbStepIdx >= vbStepList.length) vbStepIdx = 0;
    refreshVbStepperUi(false);
    requestAnimationFrame(fitVbPreviewZoom);
  }

  function syncActiveStepEditorToNoiDung() {
    const ta = $('vbDocNoiDung');
    const box = $('vbStepSecEditor');
    if (!ta || !box) return;
    const emptyTa = $('vbStepEmptyTa');
    if (emptyTa) {
      ta.value = emptyTa.value;
      renderPreviewA4(true);
      scheduleVbAutoDraft();
      return;
    }
    const editedMap = {};
    box.querySelectorAll('[data-step-sidx]').forEach((el) => {
      const idx = Number(el.dataset.stepSidx);
      const part = el.dataset.stepPart;
      if (!editedMap[idx]) editedMap[idx] = {};
      editedMap[idx][part] = el.value;
    });
    if (vbStepSnapshot && Array.isArray(vbStepSnapshot.secOrder) && vbStepSnapshot.secOrder.length) {
      const curChunks = [];
      vbStepSnapshot.secOrder.forEach((secIdx) => {
        const vals = editedMap[secIdx];
        if (!vals) return;
        let block = '';
        if (vals.full !== undefined) {
          block = String(vals.full || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
        } else {
          const hd = String(vals.head || '').replace(/\r?\n/g, ' ').trim();
          const bd = String(vals.body || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
          block = hd && bd ? (hd + '\n' + bd) : (hd || bd);
        }
        if (block) curChunks.push(block);
      });
      const allParts = [];
      if (vbStepSnapshot.beforeText) allParts.push(vbStepSnapshot.beforeText);
      if (curChunks.length) allParts.push(curChunks.join('\n\n'));
      if (vbStepSnapshot.afterText) allParts.push(vbStepSnapshot.afterText);
      ta.value = allParts.join('\n\n');
    } else {
      const sections = parseBodySections(ta.value || '');
      Object.entries(editedMap).forEach(([idxStr, vals]) => {
        const sec = sections[Number(idxStr)];
        if (!sec) return;
        if (vals.full !== undefined) {
          sec.lines = String(vals.full || '').replace(/\r\n?/g, '\n').split('\n');
        } else {
          const hd = String(vals.head || '').replace(/\r?\n/g, ' ').trim();
          const bd = String(vals.body || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
          sec.lines = bd ? [hd, ...bd.split('\n')] : [hd];
        }
      });
      ta.value = joinSectionsToBodyText(sections);
    }
    renderPreviewA4(true);
    scheduleVbAutoDraft();
  }

  function addNewTopSectionInStepper() {
    if (!canEditVb) return;
    const ta = $('vbDocNoiDung');
    if (!ta) return;
    const curText = String(ta.value || '').trim();
    const secs = parseBodySections(curText);
    const roots = secs.filter((s) => s.parentIdx === null && s.head);
    let newLine = 'I. TIÊU ĐỀ PHẦN MỚI\n- Nội dung chi tiết...';
    if (roots.length) {
      const last = roots[roots.length - 1].head;
      if (last.kind === 'roman') newLine = `${intToRoman(romanToInt(last.origNum) + 1)}${last.sep}TIÊU ĐỀ PHẦN MỚI\n- Nội dung chi tiết...`;
      else if (last.kind === 'phan_roman') newLine = `${last.prefix}${intToRoman(romanToInt(last.origNum) + 1)}${last.sep}TIÊU ĐỀ PHẦN MỚI\n- Nội dung chi tiết...`;
      else if (last.kind === 'phan_num' || last.kind === 'dieu' || last.kind === 'muc') newLine = `${last.prefix}${(parseInt(last.origNum, 10) || roots.length) + 1}${last.sep}Tiêu đề mới\n- Nội dung chi tiết...`;
      else if (last.kind === 'num') newLine = `${(parseInt(last.origNum, 10) || roots.length) + 1}${last.sep}Tiêu đề mục mới\n- Nội dung chi tiết...`;
      else if (last.kind === 'alpha_upper') newLine = `${intToAlpha(roots.length + 1, true)}${last.sep}Tiêu đề phần mới\n- Nội dung chi tiết...`;
    } else if (curText) {
      newLine = '1. Tiêu đề phần mới\n- Nội dung chi tiết...';
    }
    ta.value = curText ? (curText + '\n\n' + newLine) : newLine;
    const { steps } = buildVbStepModel();
    vbStepIdx = Math.max(1, steps.length - 2);
    renderPreviewA4(false);
    scheduleVbAutoDraft();
    say('✅ Đã thêm phần mới vào văn bản!', false);
  }

  $('vbComposeModeBar')?.addEventListener('click', (e) => {
    const mb = e.target.closest('button[data-vb-cmode]');
    if (mb) { setVbComposeMode(mb.dataset.vbCmode); return; }
    if (e.target.closest('#vbStepAddTopBtn')) addNewTopSectionInStepper();
  });
  $('vbStepperBar')?.addEventListener('click', (e) => {
    const tb = e.target.closest('button[data-vb-sjump]');
    if (tb) goVbStep(Number(tb.dataset.vbSjump));
  });
  $('vbStepPrevBtn')?.addEventListener('click', () => goVbStep(vbStepIdx - 1));
  $('vbStepNextBtn')?.addEventListener('click', () => goVbStep(vbStepIdx + 1));
  $('vbStepQuickDraft')?.addEventListener('click', () => $('vbBtnSaveDraft')?.click());
  $('vbStepQuickSave')?.addEventListener('click', () => $('vbBtnSaveDoc')?.click());
  $('vbStepQuickSaveAsNew')?.addEventListener('click', () => $('vbBtnSaveAsNew')?.click());
  $('vbStepQuickPrint')?.addEventListener('click', () => $('vbBtnPrintDoc')?.click());
  $('vbStepQuickWord')?.addEventListener('click', () => $('vbBtnWordDoc')?.click());
  $('vbStepQuickExcel')?.addEventListener('click', () => $('vbBtnExcelDoc')?.click());

  $('vbStepSecEditor')?.addEventListener('input', syncActiveStepEditorToNoiDung);
  $('vbStepSecEditor')?.addEventListener('click', (e) => {
    const tog = e.target.closest('button[data-step-toggle]');
    if (tog) {
      const idx = String(tog.dataset.stepToggle);
      if (hiddenSecParts[idx]) delete hiddenSecParts[idx];
      else hiddenSecParts[idx] = true;
      renderPreviewA4(false);
      scheduleVbAutoDraft();
      return;
    }
    if (e.target.closest('#vbStepInitOutlineBtn')) {
      if (!canEditVb) return;
      const ta = $('vbDocNoiDung');
      if (ta) {
        ta.value = 'I. ĐẶC ĐIỂM TÌNH HÌNH / CĂN CỨ\n- ...\n\nII. NỘI DUNG TRIỂN KHAI / ĐỀ XUẤT\n1. Nội dung thứ nhất:\n- ...\n\n2. Nội dung thứ hai:\n- ...\n\nIII. TỔ CHỨC THỰC HIỆN / KIẾN NGHỊ\n- ...';
        hiddenSecParts = {};
        vbStepIdx = 1;
        renderPreviewA4(false);
        scheduleVbAutoDraft();
        say('✅ Đã tạo sẵn khung 3 phần (I., II., III.) chuẩn hành chính!', false);
      }
      return;
    }
    const delOne = e.target.closest('button[data-step-del-one]');
    if (delOne && canEditVb) {
      const targetIdx = Number(delOne.dataset.stepDelOne);
      if (!confirm('Xóa mục con này khỏi nội dung văn bản?')) return;
      const ta = $('vbDocNoiDung');
      const secs = parseBodySections(ta?.value || '');
      if (secs[targetIdx]) {
        secs.splice(targetIdx, 1);
        ta.value = joinSectionsToBodyText(secs);
        hiddenSecParts = {};
        renderPreviewA4(false);
        scheduleVbAutoDraft();
      }
      return;
    }
    const actBtn = e.target.closest('button[data-step-act]');
    if (!actBtn || !canEditVb) return;
    const act = actBtn.dataset.stepAct;
    const curStep = vbStepList[vbStepIdx];
    const ta = $('vbDocNoiDung');
    if (!ta) return;

    if (act === 'add_top') { addNewTopSectionInStepper(); return; }
    if (!curStep || curStep.kind !== 'sec') return;

    if (act === 'add_child') {
      const secs = parseBodySections(ta.value || '');
      const lastChildIdx = curStep.secIndices[curStep.secIndices.length - 1];
      const existingNumChildren = curStep.secs.slice(1).filter((x) => x.head && x.head.kind === 'num').length;
      const newChild = { lines: [`${existingNumChildren + 1}. Tiêu đề mục con mới`, '- Nội dung chi tiết...'] };
      secs.splice(lastChildIdx + 1, 0, newChild);
      ta.value = joinSectionsToBodyText(secs);
      hiddenSecParts = {};
      renderPreviewA4(false);
      scheduleVbAutoDraft();
      return;
    }
    if (act === 'ins_table') {
      const secs = parseBodySections(ta.value || '');
      const lastIdx = curStep.secIndices[curStep.secIndices.length - 1];
      if (secs[lastIdx]) {
        secs[lastIdx].lines.push('', '| STT | Nội dung | ĐVT | Số lượng | Ghi chú |', '| --- | --- | --- | --- | --- |', '| 1 |  |  |  |  |');
        ta.value = joinSectionsToBodyText(secs);
        renderPreviewA4(false);
        scheduleVbAutoDraft();
        say('✅ Đã chèn bảng dữ liệu vào cuối phần đang soạn.', false);
      }
      return;
    }
    if (act === 'move_up' || act === 'move_down') {
      const contentSteps = vbStepList.filter((x) => x.kind === 'sec');
      const gPos = curStep.groupIdx;
      const swapPos = act === 'move_up' ? gPos - 1 : gPos + 1;
      if (swapPos < 0 || swapPos >= contentSteps.length) return;
      const secs = parseBodySections(ta.value || '');
      const chunks = contentSteps.map((st) => st.secIndices.map((i) => secs[i]).filter(Boolean));
      const tmp = chunks[gPos];
      chunks[gPos] = chunks[swapPos];
      chunks[swapPos] = tmp;
      ta.value = joinSectionsToBodyText(chunks.flat());
      hiddenSecParts = {};
      vbStepIdx = swapPos + 1;
      renderPreviewA4(false);
      scheduleVbAutoDraft();
      return;
    }
    if (act === 'del_group') {
      if (!confirm(`Xóa toàn bộ phần "${curStep.fullLabel || curStep.label}" khỏi văn bản?`)) return;
      const secs = parseBodySections(ta.value || '');
      const dropSet = new Set(curStep.secIndices);
      const kept = secs.filter((_, idx) => !dropSet.has(idx));
      ta.value = joinSectionsToBodyText(kept);
      hiddenSecParts = {};
      vbStepIdx = Math.max(0, vbStepIdx - 1);
      renderPreviewA4(false);
      scheduleVbAutoDraft();
    }
  });


  // ================= KÉO ĐIỀU CHỈNH ĐỘ RỘNG GIỮA PHẦN ĐIỀN VĂN BẢN & PHẦN XEM TRƯỚC A4 (v97.42) =================
  (function initVbComposeResizer() {
    const wrap = $('vbComposeWrap');
    const handle = $('vbComposeResizer');
    if (!wrap || !handle) return;

    const SPLIT_LS_KEY = 'vb_compose_split_pct_v1';
    const DEF_PCT = 38;
    let curPct = DEF_PCT;
    let rafId = 0;

    function getGridBaseWidth() {
      const cs = getComputedStyle(wrap);
      const padL = parseFloat(cs.paddingLeft) || 10;
      const padR = parseFloat(cs.paddingRight) || 10;
      return Math.max(400, (wrap.clientWidth || window.innerWidth || 1200) - padL - padR);
    }

    function clampPct(pct, gridW) {
      const w = gridW || getGridBaseWidth();
      const minPct = Math.max(18, Math.min(45, (260 / w) * 100));
      const maxPct = Math.min(82, Math.max(55, ((w - 272) / w) * 100));
      return Math.max(minPct, Math.min(maxPct, pct));
    }

    function applySplitPct(pct, persist) {
      if (pct == null || isNaN(pct)) {
        curPct = DEF_PCT;
        wrap.style.removeProperty('--vb-left-w');
        if (persist) { try { localStorage.removeItem(SPLIT_LS_KEY); } catch (e) {} }
      } else {
        curPct = Math.round(clampPct(Number(pct)) * 100) / 100;
        wrap.style.setProperty('--vb-left-w', curPct.toFixed(2) + '%');
        if (persist) { try { localStorage.setItem(SPLIT_LS_KEY, String(curPct)); } catch (e) {} }
      }
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          fitVbPreviewZoom();
        });
      }
    }

    // Khôi phục độ rộng đã kéo trước đó
    try {
      const saved = parseFloat(localStorage.getItem(SPLIT_LS_KEY) || '');
      if (isFinite(saved) && saved >= 18 && saved <= 82) {
        curPct = saved;
        wrap.style.setProperty('--vb-left-w', saved.toFixed(2) + '%');
      }
    } catch (e) {}

    let dragging = false;
    let activePointerId = null;

    function updateFromClientX(clientX) {
      const rect = wrap.getBoundingClientRect();
      if (!rect || rect.width < 480) return;
      const cs = getComputedStyle(wrap);
      const padL = parseFloat(cs.paddingLeft) || 10;
      const padR = parseFloat(cs.paddingRight) || 10;
      const gridW = Math.max(400, rect.width - padL - padR);
      const rawLeft = clientX - rect.left - padL - 6;
      const pct = (rawLeft / gridW) * 100;
      applySplitPct(pct, false);
    }

    function stopDrag() {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('is-resizing');
      handle.classList.remove('dragging');
      if (activePointerId !== null) {
        try { handle.releasePointerCapture(activePointerId); } catch (e) {}
        activePointerId = null;
      }
      applySplitPct(curPct, true);
    }

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      if (wrap.classList.contains('prev-wide') || window.innerWidth <= 900) return;
      dragging = true;
      activePointerId = e.pointerId;
      wrap.classList.add('is-resizing');
      handle.classList.add('dragging');
      try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });

    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    handle.addEventListener('pointerup', stopDrag);
    handle.addEventListener('pointercancel', stopDrag);

    // Nhấp đúp để khôi phục tỷ lệ mặc định
    handle.addEventListener('dblclick', () => {
      applySplitPct(null, true);
      say('↔ Đã đặt lại độ rộng mặc định giữa phần soạn thảo và xem trước.', false);
    });

    // Hỗ trợ chỉnh bằng phím mũi tên khi focus thanh chia
    handle.addEventListener('keydown', (e) => {
      if (wrap.classList.contains('prev-wide') || window.innerWidth <= 900) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); applySplitPct(curPct - 3, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); applySplitPct(curPct + 3, true); }
      else if (e.key === 'Home' || e.key === 'Enter') { e.preventDefault(); applySplitPct(null, true); }
    });
  })();

  // Áp chế độ hiển thị đã lưu (full / steps) ngay khi nạp module
  refreshVbStepperUi(false);
})();
