// ================= MODULE BIÊN BẢN HỌP KHOA HÀNG THÁNG (TỪNG BƯỚC · CHUẨN NĐ 30/2020/NĐ-CP · D1) =================
(function () {
  // ===== DÙNG CHUNG CĂN CỨ PHÁP LÝ TĐKT 2026 & TOOLTIP CHO CẢ BIÊN BẢN THÁNG (IIFE 1) VÀ TỔNG HỢP NĂM (IIFE 2) =====
  const _tdktEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const _tdktNormDh = (v) => { const s = String(v || '').trim(); return s === 'Giấy khen' ? 'Giấy khen Giám đốc Sở Y tế' : s; };
  let getBbhTdTipCtx = null;

  // ===== CĂN CỨ PHÁP LÝ 2026 HIỂN THỊ KHI RÊ CHUỘT VÀO XẾP LOẠI / DANH HIỆU (v97.138) =====
  function getOrgCfg() {
    let orgParent = 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI', orgUnit = 'KHOA CẤP CỨU - HSTC - CĐ', place = 'Đồng Nai';
    try {
      const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}');
      if (c.orgParent) orgParent = c.orgParent;
      if (c.orgUnit) orgUnit = c.orgUnit;
      if (c.place) place = c.place;
    } catch (e) {}
    return { orgParent, orgUnit, place };
  }

  const TDKT_XL_BASIS = {
    'Hoàn thành xuất sắc nhiệm vụ': {
      badge: '🏆 HTXSNV · Trần ≤ 20% HTTNV+',
      cite: 'Quy định đánh giá, xếp loại chất lượng viên chức (NĐ 90/2020/NĐ-CP sửa đổi & NĐ 233/2026/NĐ-CP) · Đ.7.1a QC TĐKT BV Phổi 2026 · Đ.23.1a Luật 06/2026/QH16 · Đ.4.12d QĐ 127/2026 (làm tròn xuống)',
      criteria: 'Điểm kỳ/năm ≥ 95đ, đủ số tháng xét (≥ 10T cả năm, tính cả nghỉ thai sản theo Đ.4.5 NĐ 368/2026), không có tháng loại B/C/D.',
      note: 'Tỷ lệ HTXSNV không vượt quá 20% tổng số cá nhân đạt từ HTTNV trở lên (làm tròn xuống). Cá nhân đạt HTXSNV đủ chuẩn xét CSTĐCS điểm a và KHÔNG tính vào trần 10% CSTĐCS diện sáng kiến/NCKH.',
    },
    'Hoàn thành tốt nhiệm vụ': {
      badge: '✅ HTTNV · Đủ chuẩn LĐTT',
      cite: 'Đ.6, Đ.7.1b,c QC TĐKT BV Phổi 2026 · Đ.10 QĐ 127/2026/QĐ-UBND · Đ.5 NĐ 368/2026/NĐ-CP',
      criteria: 'Điểm kỳ/năm từ 85đ trở lên (hoặc hạ từ HTXSNV để đảm bảo trần ≤ 20%), không có 3 tháng liên tiếp loại C/D.',
      note: 'Đủ điều kiện xét danh hiệu “Lao động tiên tiến” (Đ.6 QC BV). Nếu có sáng kiến/NCKH được công nhận thì được xét CSTĐCS điểm b, c trong trần ≤ 10% tổng số LĐTT.',
    },
    'Hoàn thành nhiệm vụ': {
      badge: '🔹 HTNV',
      cite: 'Quy chế đánh giá viên chức & Bảng điểm thi đua BV Phổi TP Đồng Nai',
      criteria: 'Điểm kỳ/năm từ 70đ đến dưới 85đ, HOẶC có từ 3 tháng liên tiếp xếp loại C/D trở lên.',
      note: 'Chưa đủ chuẩn xét danh hiệu “Lao động tiên tiến” (yêu cầu từ HTTNV trở lên theo Đ.6 QC BV).',
    },
    'Không hoàn thành nhiệm vụ': {
      badge: '🔴 KHTNV',
      cite: 'Quy chế đánh giá viên chức & Đ.3 QC TĐKT BV Phổi 2026',
      criteria: 'Điểm kỳ/năm dưới 70đ hoặc vi phạm kỷ luật, không hoàn thành chỉ tiêu nhiệm vụ được giao.',
      note: 'Không xét danh hiệu thi đua, khen thưởng trong năm.',
    },
    'Không xét cuối năm': {
      badge: '⚪ Không xét cuối năm',
      cite: 'Đ.3, Đ.4.5 NĐ 368/2026/NĐ-CP · Quy chế đánh giá cuối năm',
      criteria: 'Đã nghỉ việc / chuyển công tác hoặc chưa đủ 6 tháng công tác trong năm.',
      note: 'Lưu ý Đ.4.5 NĐ 368/2026: Thời gian nghỉ thai sản theo quy định vẫn được tính là thời gian công tác để xét TĐKT (không xếp “Không xét” chỉ vì nghỉ thai sản).',
    },
    'Không xét kỳ này': {
      badge: '⚪ Không xét kỳ này',
      cite: 'Quy chế bình xét thi đua theo kỳ (3T / 6T / 9T)',
      criteria: 'Chưa đủ số tháng công tác/chấm điểm tối thiểu trong kỳ hoặc đã nghỉ việc/chuyển công tác.',
      note: 'Chỉ tổng hợp theo dõi, không tính vào mẫu số tỷ lệ bình xét kỳ này.',
    },
    'Xin HĐ xét': {
      badge: '🏛️ Đề nghị Hội đồng TĐKT xem xét',
      cite: 'Đ.17, Đ.20 QC TĐKT BV Phổi 2026 · Đ.4.5 NĐ 368/2026/NĐ-CP',
      criteria: 'Trường hợp đặc thù cần Hội đồng TĐKT Bệnh viện xem xét (đi học dài hạn có tham gia trực, nghỉ thai sản trọn kỳ chưa có điểm tháng, chuyển khoa...).',
      note: 'Cần ghi rõ lý do cụ thể trong Mục “Xin Hội đồng xét” của Biên bản họp khoa (biểu quyết Hội đồng ≥ 75%).',
    },
  };

  const TDKT_DH_BASIS = {
    'Chiến sĩ thi đua thành phố': {
      badge: '🌟 CSTĐ Thành phố · Thưởng 3,0 × MLCS',
      cite: 'Đ.10 QC TĐKT BV Phổi 2026 · Đ.8 QĐ 127/2026/QĐ-UBND · Đ.22 Luật 06/2026/QH16 · Đ.53.1b NĐ 368/2026',
      criteria: '1) Xuất sắc tiêu biểu chọn trong số cá nhân có 03 lần liên tục đạt CSTĐCS; 2) Có sáng kiến áp dụng hiệu quả, có khả năng nhân rộng hoặc nhiệm vụ KH, CN & ĐMST có phạm vi ảnh hưởng cấp thành phố.',
      note: 'Tỷ lệ phiếu đồng ý Hội đồng TĐKT ≥ 75%; nộp hồ sơ về Sở Nội vụ chậm nhất 30/4 hằng năm.',
    },
    'Bằng khen Chủ tịch UBND TP': {
      badge: '🏅 Bằng khen UBND TP · Trần ≤ 20% · Thưởng 1,5 × MLCS',
      cite: 'Đ.9 QC TĐKT BV Phổi 2026 · Đ.14.1 QĐ 127/2026/QĐ-UBND · Đ.74 Luật 06/2026/QH16 · Đ.57.1b NĐ 368/2026',
      criteria: 'Có 02 lần liên tục đến thời điểm đề nghị đạt CSTĐCS HOẶC 02 năm liên tục đạt HTXSNV.',
      note: 'Bệnh viện bình xét chọn không quá 20% tổng số cá nhân đủ điều kiện công trạng (làm tròn xuống theo Đ.4.12d QĐ 127/2026). Khen đột xuất TP thưởng 5,0 × MLCS.',
    },
    'Chiến sĩ thi đua cơ sở': {
      badge: '🏆 CSTĐ Cơ sở · Thưởng 1,0 × MLCS',
      cite: 'Đ.7 QC TĐKT BV Phổi 2026 · Đ.9 QĐ 127/2026 · Đ.5 & Đ.53.1c NĐ 368/2026 · Đ.23 Luật 06/2026/QH16',
      criteria: '• Điểm a: Được đánh giá HTXSNV (KHÔNG tính vào trần 10%).\n• Điểm b, c: Đạt chuẩn LĐTT + có sáng kiến được cơ sở công nhận hoặc nhiệm vụ KH, CN & ĐMST hiệu quả (trần ≤ 10% tổng số LĐTT, làm tròn xuống).',
      note: 'Kèm bằng, khung và thưởng 1,0 × MLCS; tỷ lệ phiếu đồng ý Hội đồng ≥ 75%.',
    },
    'Giấy khen Giám đốc Sở Y tế': {
      badge: '📜 Giấy khen GĐ Sở Y tế · Thưởng 0,3 × MLCS',
      cite: 'Đ.8 QC TĐKT BV Phổi 2026 · Đ.9 QĐ 1504/QĐ-SYT · Đ.16 QĐ 127/2026 · Đ.57.1e NĐ 368/2026',
      criteria: 'Gương mẫu chấp hành chủ trương Đảng, pháp luật Nhà nước và đạt 1 trong 3 chuẩn: có thành tích bình xét trong phong trào thi đua; lập nhiều thành tích hoặc thành tích đột xuất (gồm cấp cứu cứu sống ca bệnh khó, hiếm gặp — Đ.9.3c QC SYT); hoặc đạt HTTNV trở lên.',
      note: 'Khen chuyên đề: cán bộ lãnh đạo ≤ 30%, lao động trực tiếp ≥ 70%. Kèm bằng, khung và thưởng 0,3 × MLCS.',
    },
    'Lao động tiên tiến': {
      badge: '✅ Lao động tiên tiến · Không trần % · Thưởng 0,3 × MLCS',
      cite: 'Đ.6 QC TĐKT BV Phổi 2026 · Đ.10 QĐ 127/2026/QĐ-UBND · Đ.4.5 & Đ.53.1d NĐ 368/2026',
      criteria: '1) Được đánh giá, xếp loại từ Hoàn thành tốt nhiệm vụ trở lên; 2) Có tinh thần tự lực, tự cường, đoàn kết, tương trợ, tích cực tham gia phong trào thi đua.',
      note: 'Không khống chế trần tỷ lệ %. Thời gian nghỉ thai sản theo quy định vẫn tính là thời gian công tác. Tập thể khoa cần ≥ 80% cá nhân đạt LĐTT để xét Tập thể LĐTT/LĐXS.',
    },
    'Biểu dương cấp khoa': {
      badge: '👏 Biểu dương cấp khoa (Sơ kết kỳ)',
      cite: 'Đ.4.2 QC TĐKT BV Phổi 2026 · Bình xét sơ kết 3T/6T/9T cấp khoa',
      criteria: 'Đạt kết quả xuất sắc trong kỳ sơ kết 3 tháng / 6 tháng / 9 tháng (điểm kỳ ≥ 95đ, không có tháng B/C/D).',
      note: 'Hình thức động viên nội bộ khoa, làm cơ sở theo dõi bình xét cuối năm.',
    },
    'Không đề nghị': {
      badge: '— Không đề nghị khen thưởng',
      cite: 'Đ.3, Đ.6–Đ.10 QC TĐKT BV Phổi 2026',
      criteria: 'Chưa đủ điều kiện, chưa đủ thời gian xét, hoặc thuộc diện tạm chưa xét khen thưởng theo Đ.3.3 QC BV & Đ.4.4 NĐ 368/2026.',
      note: '',
    },
  };

  const TDKT_ABC_BASIS = {
    'A': { badge: 'Loại A · 91 – 100 điểm', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai', criteria: 'Đủ ngày công quy định (≥ 15 ngày/tháng), hoàn thành tốt/xuất sắc nhiệm vụ, tổng điểm từ 91 đến 100 điểm.' },
    'B': { badge: 'Loại B · 81 – 90 điểm', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai', criteria: 'Tổng điểm từ 81 đến 90 điểm, hoặc ngày công 10–<15 ngày, hoặc đi học 7–<15 công, hoặc tháng nghỉ hậu sản có chấm 85đ.' },
    'C': { badge: 'Loại C · 71 – 80 điểm', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai', criteria: 'Tổng điểm từ 71 đến 80 điểm, hoặc ngày công 7–<10 ngày, nghỉ bệnh > 6 ngày, hoặc bị hạ bậc do có 3 tháng liên tiếp loại C/D.' },
    'D': { badge: 'Loại D · Dưới 71 điểm', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai', criteria: 'Tổng điểm dưới 71 điểm hoặc có vi phạm quy chế chuyên môn / kỷ luật nặng.' },
    'K.xét': { badge: 'Không xét', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai & Đ.4.5 NĐ 368/2026', criteria: 'Nghỉ không lương, đi học tập trung (< 7 công), chưa đủ 6 tháng công tác hoặc đã nghỉ việc/chuyển công tác. Lưu ý: thời gian nghỉ thai sản vẫn tính là thời gian công tác xét TĐKT cuối năm.' },
    'Không xét': { badge: 'Không xét thi đua tháng', cite: 'Bảng điểm Thi đua BV Phổi TP Đồng Nai & Đ.4.5 NĐ 368/2026', criteria: 'Nghỉ không lý do, nghỉ không hưởng lương, đi học (< 7 công) hoặc ngày công < 7 ngày. Lưu ý: nghỉ thai sản vẫn được tính thời gian công tác xét TĐKT cuối năm.' },
    'Xin HĐ xét': { badge: 'Xin Hội đồng TĐKT xét', cite: 'Đ.17, Đ.20 QC TĐKT BV Phổi 2026 · Đ.4.5 NĐ 368/2026', criteria: 'Trường hợp đặc biệt (đi học dài hạn có tham gia trực, nghỉ thai sản trọn kỳ chưa có điểm tháng...) đề nghị Hội đồng TĐKT Bệnh viện xem xét quyết định.' },
  };

  function buildTdktBasisInfo(kind, val, rowCtx) {
    const v = kind === 'dh' ? _tdktNormDh(val) : String(val || '').trim();
    const map = kind === 'xl' ? TDKT_XL_BASIS : (kind === 'dh' ? TDKT_DH_BASIS : TDKT_ABC_BASIS);
    const base = map[v];
    if (!base) return null;
    const extra = [];
    if (rowCtx) {
      const mParts = [];
      if (rowCtx.diemTB) mParts.push(`Đ.TB: ${rowCtx.diemTB}`);
      if (rowCtx.nckh) mParts.push('+5đ NCKH/SK');
      if (rowCtx.diemNam) mParts.push(`Đ.Năm/Kỳ: ${rowCtx.diemNam}`);
      if (rowCtx.soThangCoDiem != null) mParts.push(`${rowCtx.soThangCoDiem}T có điểm`);
      if (rowCtx._cntMaternity > 0) mParts.push(`+${rowCtx._cntMaternity}T thai sản (Đ.4.5 NĐ 368)`);
      if (rowCtx.soThangA != null && rowCtx.soThangA > 0) mParts.push(`${rowCtx.soThangA}T loại A`);
      if (mParts.length) extra.push('📊 Hồ sơ: ' + mParts.join(' · '));
      if (kind === 'dh' && v === 'Chiến sĩ thi đua cơ sở') {
        if (rowCtx.xepLoaiNam === 'Hoàn thành xuất sắc nhiệm vụ') {
          extra.push('🎯 Đang xét theo Điểm a (HTXSNV) → KHÔNG tính vào trần 10% LĐTT.');
        } else {
          extra.push(`🎯 Đang xét theo Điểm b, c (LĐTT + Sáng kiến/NCKH) → Tính vào trần ≤ 10% LĐTT${rowCtx.nckh ? ' (đã có tích +NCKH/SK)' : ' (⚠️ chưa tích +NCKH/SK)'}.`);
        }
      }
      if (rowCtx._has3ConsecCD) extra.push('⚠️ Có ≥ 3 tháng liên tiếp loại C/D.');
      if (rowCtx.xetNamMuc) extra.push('🗓️ Mốc xét: ' + rowCtx.xetNamMuc);
      if (rowCtx.extraNote) extra.push('📝 ' + rowCtx.extraNote);
    }
    return {
      title: base.badge || v,
      cite: base.cite || '',
      criteria: base.criteria || '',
      note: base.note || '',
      extra,
    };
  }

  function buildTdktPlainTitle(kind, val, rowCtx) {
    const info = buildTdktBasisInfo(kind, val, rowCtx);
    if (!info) return '';
    return [
      info.title,
      info.cite ? ('Căn cứ: ' + info.cite) : '',
      info.criteria ? ('Tiêu chuẩn: ' + info.criteria) : '',
      info.note || '',
      ...(info.extra || []),
    ].filter(Boolean).join('\n');
  }

  let tdktTipEl = null;
  function ensureTdktTipEl() {
    if (!tdktTipEl) {
      tdktTipEl = document.getElementById('tdktBasisTip');
      if (!tdktTipEl) {
        tdktTipEl = document.createElement('div');
        tdktTipEl.id = 'tdktBasisTip';
        tdktTipEl.className = 'tdkt-basis-tip';
        tdktTipEl.setAttribute('role', 'tooltip');
        document.body.appendChild(tdktTipEl);
      }
    }
    return tdktTipEl;
  }
  function hideTdktTip() {
    if (tdktTipEl) tdktTipEl.style.display = 'none';
  }
  function posTdktTip(x, y) {
    if (!tdktTipEl || tdktTipEl.style.display === 'none') return;
    const pad = 14;
    const vw = window.innerWidth || 1200;
    const vh = window.innerHeight || 800;
    const r = tdktTipEl.getBoundingClientRect();
    let left = x + 14;
    let top = y + 16;
    if (left + r.width + pad > vw) left = Math.max(pad, x - r.width - 14);
    if (top + r.height + pad > vh) top = Math.max(pad, y - r.height - 14);
    tdktTipEl.style.left = left + 'px';
    tdktTipEl.style.top = top + 'px';
  }
  function showTdktTip(info, x, y) {
    if (!info) { hideTdktTip(); return; }
    const el = ensureTdktTipEl();
    el.innerHTML = `<div class="tbt-hd">${_tdktEsc(info.title)}</div>`
      + (info.cite ? `<div class="tbt-cite">⚖️ <b>Căn cứ:</b> ${_tdktEsc(info.cite)}</div>` : '')
      + (info.criteria ? `<div class="tbt-body">${_tdktEsc(info.criteria).replace(/\n/g, '<br>')}</div>` : '')
      + (info.note ? `<div class="tbt-note">💡 ${_tdktEsc(info.note)}</div>` : '')
      + (info.extra && info.extra.length ? `<div class="tbt-extra">${info.extra.map((s) => `<div>${_tdktEsc(s)}</div>`).join('')}</div>` : '');
    el.style.display = 'block';
    posTdktTip(x, y);
  }


(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
  const dmy = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : (s || ''));

  const STEP_NAMES = [
    '',
    'Thông tin & Quân số',
    'Đánh giá kết quả tháng',
    'Phương hướng tháng tới',
    'Ý kiến phát biểu',
    'Bình xét điểm thi đua',
    'Kết luận & Hoàn tất',
  ];

  const st = {
    step: 1,
    maxVisited: 1,
    list: [],
    canEdit: false,
    isAdmin: false,
    auto: null,
    opinions: [],
    thiDua: [],
    autoSeq: 0,
    isCurrentDraft: true,
    baselineSig: '',
    lastCloudSig: '',
  };

  function say(text, isErr) {
    const el = $('bbhMsg'); if (!el) return;
    el.style.color = isErr ? '#dc2626' : '#15803d';
    el.textContent = text || '';
  }

  function syncSoBbToggleUi() {
    const on = !!$('bbhShowSoBb')?.checked;
    if ($('bbhSoBb')) $('bbhSoBb').disabled = !on;
    if ($('bbhBtnAutoSo')) $('bbhBtnAutoSo').disabled = !on;
    if (!on && $('bbhSoWarn')) { $('bbhSoWarn').style.display = 'none'; $('bbhSoWarn').innerHTML = ''; }
    if ($('bbhShowSoBbTxt')) $('bbhShowSoBbTxt').textContent = on ? 'Đang bật' : 'Đang tắt';
    if ($('bbhShowSoBbLbl')) $('bbhShowSoBbLbl').classList.toggle('off', !on);
  }

  function syncNoiNhanToggleUi() {
    const on = !!$('bbhShowNoiNhan')?.checked;
    if ($('bbhNoiNhan')) $('bbhNoiNhan').disabled = !on;
    if ($('bbhShowNoiNhanTxt')) $('bbhShowNoiNhanTxt').textContent = on ? 'Đang bật' : 'Đang tắt';
    if ($('bbhShowNoiNhanLbl')) $('bbhShowNoiNhanLbl').classList.toggle('off', !on);
  }

  function syncOpinionsVisibilityUi() {
    const on = $('bbhIncOpinions') ? !!$('bbhIncOpinions').checked : true;
    if ($('bbhOpinionsWrap')) $('bbhOpinionsWrap').style.display = on ? 'flex' : 'none';
    if ($('bbhAddOpinion')) $('bbhAddOpinion').style.display = on ? '' : 'none';
    if ($('bbhOpinionsOffMsg')) $('bbhOpinionsOffMsg').style.display = on ? 'none' : '';
    if ($('bbhStepTab4')) $('bbhStepTab4').classList.toggle('skipped', !on);
    updateSectionLabels();
  }

  function syncThiDuaVisibilityUi() {
    const on = !!$('bbhIncThiDua')?.checked;
    if ($('bbhThiDuaBox')) $('bbhThiDuaBox').style.display = on ? 'flex' : 'none';
    if ($('bbhThiDuaOffMsg')) $('bbhThiDuaOffMsg').style.display = on ? 'none' : '';
    if ($('bbhStepTab5')) $('bbhStepTab5').classList.toggle('skipped', !on);
    updateSectionLabels();
  }

  function updateFinalSummary() {
    const el = $('bbhFinalSummary'); if (!el) return;
    const d = collectFormPayload();
    const soTxt = d.showSoBb ? `Số: ${d.soBb || '……/BB-KCC'}` : 'Không hiện số biên bản';
    el.textContent = `${soTxt} · Ngày họp ${dmy(d.ngayHop)} · Có mặt ${d.coMat}/${d.tong} (Vắng ${d.vang}) · Chủ trì: ${d.chuTri || '—'} · Thư ký: ${d.thuKy || '—'}.`;
  }

  function goStep(n) {
    const target = Math.max(1, Math.min(6, Number(n) || 1));
    if (st.step === 4) syncOpinionsFromDom();
    if (st.step === 5) syncThiDuaFromDom();
    st.step = target;
    if (target > st.maxVisited) st.maxVisited = target;

    document.querySelectorAll('#bbHopModal .bbh-step-pane').forEach((p) => {
      p.classList.toggle('on', +p.dataset.bbhPane === target);
    });
    document.querySelectorAll('#bbhStepper .bbh-step-tab').forEach((b) => {
      const k = +b.dataset.bbhStep;
      b.classList.toggle('on', k === target);
      b.classList.toggle('done', k < target);
    });
    const activeTab = document.querySelector(`#bbhStepper .bbh-step-tab[data-bbh-step="${target}"]`);
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      try { activeTab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
    }

    if ($('bbhStepProg')) $('bbhStepProg').textContent = `Bước ${target} / 6 · ${STEP_NAMES[target]}`;
    if ($('bbhStepPrev')) $('bbhStepPrev').disabled = target <= 1;
    const nxt = $('bbhStepNext');
    if (nxt) {
      if (target < 6) {
        nxt.textContent = `Tiếp theo: ${STEP_NAMES[target + 1]} ➡️`;
        nxt.className = 'bbh-nav-btn next';
      } else if (st.canEdit) {
        nxt.textContent = '💾 Hoàn tất & Lưu D1';
        nxt.className = 'bbh-nav-btn done';
      } else {
        nxt.textContent = '🖨️ In A4 (NĐ 30)';
        nxt.className = 'bbh-nav-btn next';
      }
    }
    if (target === 6) updateFinalSummary();
    if ($('bbhBodyScroll')) $('bbhBodyScroll').scrollTop = 0;
  }

  function nextMonthOf(ym) {
    const p = String(ym || '').split('-').map(Number);
    if (p.length !== 2 || !p[0] || !p[1]) return { m: 1, y: new Date().getFullYear() };
    return p[1] === 12 ? { m: 1, y: p[0] + 1 } : { m: p[1] + 1, y: p[0] };
  }


  function updateSectionLabels() {
    const ym = $('bbhThang')?.value || todayStr().slice(0, 7);
    const y = +ym.slice(0, 4) || new Date().getFullYear();
    const m = +ym.slice(5, 7) || (new Date().getMonth() + 1);
    const nm = nextMonthOf(ym);
    const incOp = $('bbhIncOpinions') ? !!$('bbhIncOpinions').checked : true;
    const incTd = $('bbhIncThiDua') ? !!$('bbhIncThiDua').checked : true;
    const incXinHd = !!$('bbhIncXinHd')?.checked;
    let nextNo = 3;
    const opNo = incOp ? nextNo++ : null;
    const tdNextNo = nextNo;
    const tdNo = incTd ? nextNo++ : null;
    if (!incTd && incXinHd) nextNo++;
    const klNo = nextNo;
    if ($('bbhSec1Hdr')) $('bbhSec1Hdr').textContent = `Bước 2/6 · 1. Đánh giá kết quả hoạt động tháng ${m} năm ${y}`;
    if ($('bbhBtnPullGbMonth')) $('bbhBtnPullGbMonth').textContent = `📊 Lấy số liệu tháng ${String(m).padStart(2, '0')}/${y}`;
    if ($('bbhSec2Hdr')) $('bbhSec2Hdr').textContent = `Bước 3/6 · 2. Triển khai văn bản và phương hướng nhiệm vụ tháng ${nm.m} năm ${nm.y}`;
    if ($('bbhSec3Hdr')) $('bbhSec3Hdr').textContent = incOp
      ? `Bước 4/6 · ${opNo}. Ý kiến phát biểu, thảo luận`
      : 'Bước 4/6 · Ý kiến phát biểu, thảo luận (đang tắt)';
    if ($('bbhIncThiDuaTxt')) $('bbhIncThiDuaTxt').textContent = `Hiện mục ${tdNextNo} trong biên bản`;
    if ($('bbhSec4Hdr')) $('bbhSec4Hdr').textContent = incTd
      ? `Bước 5/6 · ${tdNo}. Bình xét thi đua, đánh giá xếp loại tháng ${m} năm ${y}`
      : `Bước 5/6 · Bình xét thi đua, đánh giá xếp loại tháng ${m} năm ${y} (đang tắt)`;
    if ($('bbhSec5Hdr')) $('bbhSec5Hdr').textContent = `Bước 6/6 · ${klNo}. Kết luận của Chủ trì cuộc họp, Nơi nhận & Hoàn tất`;
  }

  function defaultConclusion(ym) {
    const y = +ym.slice(0, 4) || new Date().getFullYear();
    const m = +ym.slice(5, 7) || (new Date().getMonth() + 1);
    const nm = nextMonthOf(ym);
    return `Thống nhất đánh giá kết quả hoạt động tháng ${m}/${y} và phương hướng, nhiệm vụ tháng ${nm.m}/${nm.y}.\nYêu cầu toàn thể viên chức, người lao động trong khoa nghiêm túc thực hiện các nội dung đã kết luận và khắc phục kịp thời những tồn tại đã nêu.`;
  }

  function populateRoleSelects(staffList) {
    const list = Array.isArray(staffList) ? staffList : [];
    const buildOpts = (curVal) => {
      const hasCur = curVal && list.some((s) => norm(s.ten) === norm(curVal));
      return '<option value="">— Chọn nhân sự trong khoa —</option>'
        + (!hasCur && curVal ? `<option value="${escAttr(curVal)}" selected>${esc(curVal)}</option>` : '')
        + list.map((s) => `<option value="${escAttr(s.ten)}" data-cd="${escAttr(s.chucdanh || '')}">${esc(s.ten)}${s.chucdanh ? ' (' + esc(s.chucdanh) + ')' : ''}</option>`).join('');
    };
    const cSel = $('bbhChuTriSel'), sSel = $('bbhThuKySel');
    if (cSel) {
      const v = $('bbhChuTri')?.value || '';
      cSel.innerHTML = buildOpts(v);
      const match = list.find((s) => norm(s.ten) === norm(v));
      if (match) cSel.value = match.ten;
    }
    if (sSel) {
      const v = $('bbhThuKy')?.value || '';
      sSel.innerHTML = buildOpts(v);
      const match = list.find((s) => norm(s.ten) === norm(v));
      if (match) sSel.value = match.ten;
    }
  }

  function prettyTitleFromCd(cd, fallback) {
    const n = norm(cd || '');
    if (n.includes('truongkhoa')) return 'Trưởng khoa';
    if (n.includes('bstk') || n.includes('phutrachkhoa')) return 'Bác sĩ Phụ trách khoa';
    if (n.includes('ddtk') || n.includes('dieuduongtruong')) return 'Điều dưỡng trưởng khoa';
    if (n.includes('ptdd') || n.includes('phutrachdieuduong')) return 'Phụ trách điều dưỡng';
    if (n.includes('ddhc')) return 'Điều dưỡng hành chính';
    return cd || fallback || '';
  }

  function renderOpinions() {
    const wrap = $('bbhOpinionsWrap'); if (!wrap) return;
    const staff = (st.auto && st.auto.staff) || [];
    if (!st.opinions.length) {
      st.opinions = [{ nguoi: '', noiDung: '' }, { nguoi: '', noiDung: '' }];
    }
    const staffOpts = (cur) => {
      const hasCur = cur && staff.some((s) => norm(s.ten) === norm(cur));
      return '<option value="">— Chọn người phát biểu —</option>'
        + (!hasCur && cur ? `<option value="${escAttr(cur)}" selected>${esc(cur)}</option>` : '')
        + staff.map((s) => `<option value="${escAttr(s.ten)}"${norm(s.ten) === norm(cur) ? ' selected' : ''}>${esc(s.ten)}${s.chucdanh ? ' (' + esc(s.chucdanh) + ')' : ''}</option>`).join('');
    };
    wrap.innerHTML = st.opinions.map((op, idx) => `
      <div class="bbh-op-row" data-op-idx="${idx}">
        <select class="bbh-op-person">${staffOpts(op.nguoi || '')}</select>
        <textarea class="bbh-op-text" placeholder="Nội dung ý kiến phát biểu, đề xuất...">${esc(op.noiDung || '')}</textarea>
        <button type="button" class="bbh-op-del" data-op-del="${idx}" title="Xóa ý kiến">✕</button>
      </div>`).join('');
  }

  function syncOpinionsFromDom() {
    const rows = [...document.querySelectorAll('#bbhOpinionsWrap .bbh-op-row')];
    if (!rows.length) return;
    st.opinions = rows.map((r) => ({
      nguoi: (r.querySelector('.bbh-op-person')?.value || '').trim(),
      noiDung: (r.querySelector('.bbh-op-text')?.value || '').trim(),
    }));
  }

  function normalizeScoreKey(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(/\s*đ$/i, '').trim();
    if (!s) return { key: '', num: -Infinity, label: '' };
    const n = parseFloat(s.replace(',', '.'));
    if (!isNaN(n)) {
      const rounded = Math.round(n * 100) / 100;
      const lbl = String(rounded).replace('.', ',');
      return { key: lbl, num: rounded, label: lbl + 'đ' };
    }
    return { key: s, num: -9999, label: s };
  }

  function summarizeThiDuaResults(list) {
    const grades = {
      A: { count: 0, scores: {} },
      B: { count: 0, scores: {} },
      C: { count: 0, scores: {} },
      D: { count: 0, scores: {} },
    };
    let cKx = 0, cHd = 0;
    (list || []).forEach((r) => {
      const xlRaw = String((r && r.xepLoai) || '').trim();
      const xl = xlRaw.toUpperCase();
      if (grades[xl]) {
        grades[xl].count++;
        const sk = normalizeScoreKey(r.diem);
        const k = sk.key || '__EMPTY__';
        if (!grades[xl].scores[k]) grades[xl].scores[k] = { count: 0, num: sk.num, label: sk.label };
        grades[xl].scores[k].count++;
      } else if (xlRaw) {
        if (/HĐ|HD|HỘI ĐỒNG|HOI DONG/i.test(xlRaw)) cHd++;
        else cKx++;
      }
    });

    const fmtGrade = (g, asHtml) => {
      const info = grades[g];
      const base = asHtml ? `<b>${info.count}</b> loại ${g}` : `${info.count} loại ${g}`;
      if (!info.count) return base;
      const buckets = Object.entries(info.scores)
        .map(([k, v]) => ({ isEmpty: k === '__EMPTY__', count: v.count, num: v.num, label: v.label }))
        .sort((x, y) => {
          if (x.isEmpty !== y.isEmpty) return x.isEmpty ? 1 : -1;
          return y.num - x.num;
        });
      const detail = buckets.map((b) => (b.isEmpty ? `${b.count} chưa ghi điểm` : `${b.count} đạt ${esc(b.label)}`)).join(', ');
      return `${base} (${detail})`;
    };

    const activeGrades = ['A', 'B', 'C', 'D'].filter((g) => grades[g].count > 0);
    const partsPlain = activeGrades.map((g) => fmtGrade(g, false));
    const partsHtml = activeGrades.map((g) => fmtGrade(g, true));
    if (cKx) {
      partsPlain.push(`${cKx} không xét`);
      partsHtml.push(`<b>${cKx}</b> không xét`);
    }
    if (cHd) {
      partsPlain.push(`${cHd} xin HĐ xét`);
      partsHtml.push(`<b>${cHd}</b> xin HĐ xét`);
    }
    return {
      plain: partsPlain.length ? partsPlain.join('; ') : 'Chưa có dữ liệu xếp loại',
      html: partsHtml.length ? partsHtml.join('; ') : 'Chưa có dữ liệu xếp loại',
      total: (list || []).length,
    };
  }

  function updateThiDuaSummary() {
    const sum = summarizeThiDuaResults(st.thiDua || []);
    const txt = `Tổng hợp kết quả: ${sum.plain} (Tổng: ${sum.total} thành viên).`;
    if ($('bbhTdSumText')) $('bbhTdSumText').textContent = txt;
  }

  function calcGradeFromScoresClient(diemRaw) {
    const td = parseFloat(String(diemRaw == null ? '' : diemRaw).replace(',', '.'));
    if (isNaN(td)) return null;
    const clampedTd = Math.max(0, Math.min(100, td));
    const xepLoai = clampedTd >= 91 ? 'A' : (clampedTd >= 81 ? 'B' : (clampedTd >= 71 ? 'C' : 'D'));
    return { xepLoai, pct: Math.round(clampedTd * 10) / 10 };
  }

  function getAutoStaffByName(ten) {
    const list = (st.auto && Array.isArray(st.auto.staff)) ? st.auto.staff : [];
    const k = norm(ten);
    return list.find((s) => norm(s.ten) === k) || null;
  }

  let qaActiveIdx = -1;

  getBbhTdTipCtx = (idx) => {
    const rr = st.thiDua && st.thiDua[idx];
    if (!rr) return null;
    const autoS = getAutoStaffByName(rr.ten);
    const note = [rr.diem ? ('Điểm tháng: ' + rr.diem) : '', autoS && autoS.rule ? autoS.rule : '', rr.ghiChu || ''].filter(Boolean).join(' · ');
    return note ? { extraNote: note } : null;
  };

  function renderThiDuaTable() {
    const tbody = $('bbhThiDuaBody'); if (!tbody) return;
    if (!st.thiDua.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:14px; color:#64748b;">Chưa có danh sách nhân sự tháng này.</td></tr>';
      updateThiDuaSummary();
      return;
    }
    const xls = ['A', 'B', 'C', 'D', 'Không xét', 'Xin HĐ xét', ''];
    tbody.innerHTML = st.thiDua.map((r, idx) => {
      const autoS = getAutoStaffByName(r.ten);
      let subHtml = '';
      if (autoS && autoS.markedDays > 0) {
        const wTxt = String(Math.round((autoS.workDays || 0) * 10) / 10).replace('.', ',');
        const extra = [];
        if (autoS.benhDays > 0) extra.push(`ốm ${String(autoS.benhDays).replace('.', ',')}n`);
        if (autoS.phepDays > 0) extra.push(`phép ${String(autoS.phepDays).replace('.', ',')}n`);
        if (autoS.hocDays > 0) extra.push(`học ${String(autoS.hocDays).replace('.', ',')}n`);
        const warns = [];
        if ((autoS.maxConsecBu || 0) >= 3 - 1e-9) warns.push(`⚠️ bù liên tiếp ${String(autoS.maxConsecBu).replace('.', ',')}n`);
        if ((autoS.dxYearTimes || 0) > 3) warns.push(`⚠️ DX ${autoS.dxYearTimes} lần/năm`);
        const warnTxt = warns.length ? (' · ' + warns.join(' · ')) : '';
        subHtml = `<div class="bbh-td-sub${warns.length ? ' warn' : ''}">${wTxt} công${extra.length ? ' · ' + extra.join(', ') : ''}${warnTxt}</div>`;
      }
      return `
      <tr data-td-idx="${idx}">
        <td style="text-align:center; font-weight:700; color:#475569;">${idx + 1}</td>
        <td><b>${esc(r.ten)}</b>${subHtml}</td>
        <td style="text-align:center; font-size:.73rem; color:#475569;">${esc(r.chucdanh || '')}</td>
        <td>
          <select class="bbh-td-xl" data-tdkt-tip-k="abc" data-tdkt-bbh-idx="${idx}">
            ${xls.map((v) => `<option value="${escAttr(v)}" title="${escAttr(buildTdktPlainTitle('abc', v))}"${(r.xepLoai || '') === v ? ' selected' : ''}>${v ? (['A', 'B', 'C', 'D'].includes(v) ? 'Loại ' + v : v) : '— Chưa xếp —'}</option>`).join('')}
          </select>
        </td>
        <td><input type="text" class="bbh-td-diem" value="${escAttr(r.diem || '')}" placeholder="95" style="text-align:center;"></td>
        <td style="text-align:center;"><button type="button" class="bbh-td-qa-open" data-qa-idx="${idx}"${st.canEdit ? '' : ' disabled'} title="Cộng / trừ nhanh theo Bảng điểm BV Phổi thành phố Đồng Nai" style="padding:2px 6px; border:1px solid #93c5fd; background:#eff6ff; color:#0369a1; border-radius:5px; font-size:.72rem; font-weight:900; cursor:pointer;${st.canEdit ? '' : ' opacity:.4;'}">±</button></td>
        <td><input type="text" class="bbh-td-note" value="${escAttr(r.ghiChu || '')}" placeholder="Nghỉ phép, nghỉ bệnh, đi học..."></td>
      </tr>`;
    }).join('');
    updateThiDuaSummary();
  }

  function syncThiDuaFromDom() {
    document.querySelectorAll('#bbhThiDuaBody tr[data-td-idx]').forEach((tr) => {
      const i = +tr.dataset.tdIdx;
      if (!st.thiDua[i]) return;
      st.thiDua[i].xepLoai = tr.querySelector('.bbh-td-xl')?.value || '';
      st.thiDua[i].diem = (tr.querySelector('.bbh-td-diem')?.value || '').trim();
      st.thiDua[i].ghiChu = (tr.querySelector('.bbh-td-note')?.value || '').trim();
    });
  }

  function renderAttendanceBanner(att) {
    const box = $('bbhAttBanner'); if (!box || !att) return;
    const dTxt = dmy(att.ngay);
    if (!att.hasData) {
      box.className = 'bbh-att-banner warn';
      box.innerHTML = `<span>⚠️ Ngày họp <b>${esc(dTxt)}</b> hiện <b>chưa có dữ liệu chấm công</b> (tổng danh sách khoa: <b>${att.tong}</b> người). Bạn có thể chọn ngày đã chấm công hoặc nhập tay số có mặt/vắng.</span>`;
      return;
    }
    const vDet = (att.vangList || []).map((x) => `${esc(x.ten)} (${esc(x.ma)}: ${esc(x.lyDo)})`).join(', ');
    box.className = 'bbh-att-banner';
    box.innerHTML = `<span>✅ Tự động lấy theo chấm công ngày <b>${esc(dTxt)}</b>: Có mặt <b>${att.coMat}/${att.tong}</b> · Vắng <b>${att.vang}</b> (có lý do: ${att.vangCoLyDo}, không lý do: ${att.vangKhongLyDo})${att.chuaCham ? ` · Chưa chấm: ${att.chuaCham}` : ''}.${vDet ? `<br><span style="font-size:.72rem; color:#334155;">📋 Danh sách vắng: ${vDet}</span>` : ''}</span>`;
  }

  async function fetchAutoSnapshot(opts) {
    const o = opts || {};
    const seq = ++st.autoSeq;
    const thang = $('bbhThang')?.value || todayStr().slice(0, 7);
    const ngayHop = $('bbhNgayHop')?.value || todayStr();
    updateSectionLabels();
    if ($('bbhAttBanner')) {
      $('bbhAttBanner').className = 'bbh-att-banner';
      $('bbhAttBanner').textContent = `⏳ Đang lấy quân số ngày ${dmy(ngayHop)} & phép/bệnh tháng ${thang.slice(5)}/${thang.slice(0, 4)}...`;
    }
    const r = await apiFetch('POST', 'bb_hop_auto', { thang, ngay_hop: ngayHop, user: loggedUser || '', token: loggedToken || '' });
    if (seq !== st.autoSeq) return null;
    if (!r || !r.success) {
      if ($('bbhAttBanner')) {
        $('bbhAttBanner').className = 'bbh-att-banner warn';
        $('bbhAttBanner').textContent = '⚠️ Không tải được số liệu chấm công tự động.';
      }
      return null;
    }
    st.auto = r;
    const att = r.attendanceSummary || {};
    renderAttendanceBanner(att);

    if (o.applyAttendance && (att.hasData || !o.keepIfNoData)) {
      $('bbhTong').value = String(att.tong || 0);
      $('bbhCoMat').value = String(att.hasData ? (att.coMat || 0) : (att.tong || 0));
      $('bbhVang').value = String(att.hasData ? (att.vang || 0) : 0);
      $('bbhVangLd').value = String(att.hasData ? (att.vangCoLyDo || 0) : 0);
      $('bbhVangKld').value = String(att.hasData ? (att.vangKhongLyDo || 0) : 0);
      const vTxt = (att.vangList || []).map((x) => `${x.ten} (${x.lyDo})`).join(', ');
      $('bbhVangChiTiet').value = vTxt;
    }

    if (o.applyRoles) {
      if (r.chairDefault && r.chairDefault.ten && (o.forceRoles || !$('bbhChuTri').value.trim())) {
        $('bbhChuTri').value = r.chairDefault.ten;
        $('bbhChuTriCv').value = r.chairDefault.chucvu || 'Trưởng khoa';
      }
      if (r.secDefault && r.secDefault.ten && (o.forceRoles || !$('bbhThuKy').value.trim())) {
        $('bbhThuKy').value = r.secDefault.ten;
        $('bbhThuKyCv').value = r.secDefault.chucvu || 'Phụ trách điều dưỡng';
      }
    }
    populateRoleSelects(r.staff || []);

    if (o.applyThiDua) {
      const prevByNk = {};
      (st.thiDua || []).forEach((x) => { prevByNk[norm(x.ten)] = x; });
      st.thiDua = (r.staff || []).map((s) => {
        const old = prevByNk[norm(s.ten)];
        const atd = s.autoThiDua || null;
        const useAuto = !!(o.autoScore || o.resetGrades || !old);
        if (useAuto && atd) {
          return {
            ten: s.ten,
            chucdanh: s.chucdanh || '',
            xepLoai: atd.xepLoai || 'A',
            diem: atd.diem || '',
            ghiChu: atd.note || s.autoNote || '',
          };
        }
        return {
          ten: s.ten,
          chucdanh: s.chucdanh || '',
          xepLoai: (old && old.xepLoai) || (atd && atd.xepLoai) || 'A',
          diem: (old && old.diem !== undefined) ? old.diem : ((atd && atd.diem) || ''),
          ghiChu: (old && old.ghiChu) ? old.ghiChu : ((atd && atd.note) || s.autoNote || ''),
        };
      });
      renderThiDuaTable();
    }
    renderOpinions();
    if (st.step === 6) updateFinalSummary();
    return r;
  }

  function findLatestSavedMinute(excludeId) {
    const pool = (st.list || []).filter((x) => x && x.id && x.id !== excludeId);
    if (!pool.length) return null;
    return pool.find((x) => x.loai === 'thuong_ky') || pool[0];
  }

  function applyLatestContentIntoForm(latestItem, targetThang) {
    if (!latestItem) return false;
    const d = latestItem.data || {};
    if (typeof d.showSoBb === 'boolean') {
      $('bbhShowSoBb').checked = d.showSoBb;
      syncSoBbToggleUi();
    }
    if (typeof d.incOpinions === 'boolean' && $('bbhIncOpinions')) {
      $('bbhIncOpinions').checked = d.incOpinions;
      syncOpinionsVisibilityUi();
    }
    if (d.gioBd) $('bbhGioBd').value = d.gioBd;
    if (d.gioKt) $('bbhGioKt').value = d.gioKt;
    if (d.diaDiem) $('bbhDiaDiem').value = d.diaDiem;
    if (latestItem.chu_tri || d.chuTri) {
      $('bbhChuTri').value = latestItem.chu_tri || d.chuTri || '';
      $('bbhChuTriCv').value = d.chuTriCv || '';
    }
    if (latestItem.thu_ky || d.thuKy) {
      $('bbhThuKy').value = latestItem.thu_ky || d.thuKy || '';
      $('bbhThuKyCv').value = d.thuKyCv || '';
    }
    $('bbhS1ChuyenMon').value = d.s1ChuyenMon || '';
    $('bbhS1HoSo').value = d.s1HoSo || '';
    $('bbhS1DieuDuong').value = d.s1DieuDuong || '';
    $('bbhS1KyLuat').value = d.s1KyLuat || '';
    $('bbhS1TonTai').value = d.s1TonTai || '';
    $('bbhS2VanBan').value = d.s2VanBan || '';
    $('bbhS2TrongTam').value = d.s2TrongTam || '';
    $('bbhS2PhanCong').value = d.s2PhanCong || '';
    if (Array.isArray(d.opinions) && d.opinions.length) {
      st.opinions = d.opinions.map((x) => ({ nguoi: x.nguoi || '', noiDung: x.noiDung || '' }));
    }
    if (d.ketLuan) {
      const ym = targetThang || $('bbhThang').value || todayStr().slice(0, 7);
      const y = +ym.slice(0, 4), m = +ym.slice(5, 7), nm = nextMonthOf(ym);
      $('bbhKetLuan').value = String(d.ketLuan).replace(
        /Thống nhất đánh giá kết quả hoạt động tháng\s+\d{1,2}\/\d{4}\s+và phương hướng,\s*nhiệm vụ tháng\s+\d{1,2}\/\d{4}\.?/i,
        `Thống nhất đánh giá kết quả hoạt động tháng ${m}/${y} và phương hướng, nhiệm vụ tháng ${nm.m}/${nm.y}.`
      );
    }
    if (typeof d.showNoiNhan === 'boolean') {
      $('bbhShowNoiNhan').checked = d.showNoiNhan;
      syncNoiNhanToggleUi();
    }
    if (d.noiNhan !== undefined) $('bbhNoiNhan').value = d.noiNhan;
    if (Array.isArray(d.thiDua) && d.thiDua.length) {
      st.thiDua = d.thiDua.map((x) => ({
        ten: x.ten || '',
        chucdanh: x.chucdanh || '',
        xepLoai: x.xepLoai || 'A',
        diem: x.diem || '',
        ghiChu: '',
      }));
    }
    return true;
  }

  async function resetNewMinute(prefThang, prefNgay, blankMode) {
    const ngay = prefNgay || (ngayInput && ngayInput.value) || todayStr();
    const thang = prefThang || ngay.slice(0, 7);
    const y = +thang.slice(0, 4), m = +thang.slice(5, 7);
    $('bbhId').value = '';
    $('bbhLoai').value = 'thuong_ky';
    $('bbhThang').value = thang;
    $('bbhNgayHop').value = ngay;
    $('bbhShowSoBb').checked = true;
    syncSoBbToggleUi();
    $('bbhSoBb').value = `${String(m).padStart(2, '0')}/BB-KCC`;
    $('bbhGioBd').value = '14:00';
    $('bbhGioKt').value = '15:30';
    $('bbhTieuDe').value = `Họp khoa thường kỳ tháng ${m} năm ${y}`;
    $('bbhDiaDiem').value = 'Phòng giao ban Khoa Cấp cứu - Hồi sức tích cực - Chống độc, Bệnh viện Phổi thành phố Đồng Nai.';
    $('bbhChuTri').value = ''; $('bbhChuTriCv').value = '';
    $('bbhThuKy').value = ''; $('bbhThuKyCv').value = '';
    ['bbhS1ChuyenMon', 'bbhS1HoSo', 'bbhS1DieuDuong', 'bbhS1KyLuat', 'bbhS1TonTai', 'bbhS2VanBan', 'bbhS2TrongTam', 'bbhS2PhanCong'].forEach((id) => { if ($(id)) $(id).value = ''; });
    if ($('bbhIncOpinions')) $('bbhIncOpinions').checked = true;
    syncOpinionsVisibilityUi();
    $('bbhIncThiDua').checked = true;
    if ($('bbhIncCanCu')) $('bbhIncCanCu').checked = true;
    if ($('bbhCanCuText')) { $('bbhCanCuText').value = defaultBbhCanCuText($('bbhThang')?.value || todayStr().slice(0, 7)); $('bbhCanCuText').style.display = 'block'; }
    syncThiDuaVisibilityUi();
    $('bbhKetLuan').value = defaultConclusion(thang);
    $('bbhShowNoiNhan').checked = true;
    syncNoiNhanToggleUi();
    $('bbhNoiNhan').value = 'Ban Giám đốc (để báo cáo);\nPhòng Kế hoạch tổng hợp (nếu có);\nLưu: Khoa CC-HSTC-CĐ.';
    st.opinions = [{ nguoi: '', noiDung: '' }, { nguoi: '', noiDung: '' }];
    st.thiDua = [];
    if ($('bbhTdLyDo')) $('bbhTdLyDo').value = '';
    if ($('bbhTdXinHd')) $('bbhTdXinHd').value = '';
    if ($('bbhIncXinHd')) $('bbhIncXinHd').checked = false;
    if ($('bbhHistSelect')) $('bbhHistSelect').value = '';
    if ($('bbhBtnDel')) $('bbhBtnDel').style.display = 'none';
    updateSectionLabels();
    goStep(1);

    let copiedFrom = null;
    if (!blankMode) {
      const latestMeta = findLatestSavedMinute('');
      if (latestMeta) {
        try {
          const g = await apiFetch('POST', 'bb_hop_get', { id: latestMeta.id, user: loggedUser || '', token: loggedToken || '' });
          if (g && g.success && g.found && g.item) {
            applyLatestContentIntoForm(g.item, thang);
            copiedFrom = g.item;
          }
        } catch (e) {}
      }
    }

    if ($('bbhMetaTag')) {
      $('bbhMetaTag').textContent = copiedFrom
        ? `Biên bản mới · Kế thừa từ BB tháng ${copiedFrom.thang ? (copiedFrom.thang.slice(5) + '/' + copiedFrom.thang.slice(0, 4)) : dmy(copiedFrom.ngay_hop)} (chưa lưu)`
        : 'Biên bản mới (chưa lưu)';
    }

    await fetchAutoSnapshot({
      applyAttendance: true,
      applyRoles: true,
      forceRoles: !copiedFrom,
      applyThiDua: true,
      resetGrades: !copiedFrom,
    });
    if (copiedFrom) {
      const srcLabel = copiedFrom.thang ? `Tháng ${copiedFrom.thang.slice(5)}/${copiedFrom.thang.slice(0, 4)}` : dmy(copiedFrom.ngay_hop);
      say(`📋 Đã lấy sẵn dữ liệu từ biên bản gần nhất (${srcLabel}) & cập nhật quân số/phép bệnh tháng mới.`, false);
    }
    markBbhBaseline(true);
  }

  function fillMinuteFromItem(item) {
    if (!item) return;
    const d = item.data || {};
    $('bbhId').value = item.id || '';
    $('bbhLoai').value = item.loai || d.loai || 'thuong_ky';
    $('bbhThang').value = item.thang || d.thang || todayStr().slice(0, 7);
    $('bbhNgayHop').value = item.ngay_hop || d.ngayHop || todayStr();
    $('bbhShowSoBb').checked = d.showSoBb !== false;
    syncSoBbToggleUi();
    $('bbhSoBb').value = item.so_bb || d.soBb || '';
    $('bbhGioBd').value = d.gioBd || '14:00';
    $('bbhGioKt').value = d.gioKt || '15:30';
    $('bbhTieuDe').value = item.tieu_de || d.tieuDe || '';
    $('bbhDiaDiem').value = d.diaDiem || 'Phòng giao ban Khoa Cấp cứu - Hồi sức tích cực - Chống độc, Bệnh viện Phổi thành phố Đồng Nai.';
    $('bbhTong').value = String(d.tong ?? 0);
    $('bbhCoMat').value = String(d.coMat ?? 0);
    $('bbhVang').value = String(d.vang ?? 0);
    $('bbhVangLd').value = String(d.vangLd ?? 0);
    $('bbhVangKld').value = String(d.vangKld ?? 0);
    $('bbhVangChiTiet').value = d.vangChiTiet || '';
    $('bbhChuTri').value = item.chu_tri || d.chuTri || '';
    $('bbhChuTriCv').value = d.chuTriCv || '';
    $('bbhThuKy').value = item.thu_ky || d.thuKy || '';
    $('bbhThuKyCv').value = d.thuKyCv || '';
    $('bbhS1ChuyenMon').value = d.s1ChuyenMon || '';
    $('bbhS1HoSo').value = d.s1HoSo || '';
    $('bbhS1DieuDuong').value = d.s1DieuDuong || '';
    $('bbhS1KyLuat').value = d.s1KyLuat || '';
    $('bbhS1TonTai').value = d.s1TonTai || '';
    $('bbhS2VanBan').value = d.s2VanBan || '';
    $('bbhS2TrongTam').value = d.s2TrongTam || '';
    $('bbhS2PhanCong').value = d.s2PhanCong || '';
    if ($('bbhIncOpinions')) $('bbhIncOpinions').checked = d.incOpinions !== false;
    syncOpinionsVisibilityUi();
    $('bbhIncThiDua').checked = d.incThiDua !== false;
    if ($('bbhIncCanCu')) $('bbhIncCanCu').checked = d.incCanCu !== false;
    if ($('bbhCanCuText')) {
      $('bbhCanCuText').value = (typeof d.canCuText === 'string' && d.canCuText.trim()) ? d.canCuText : defaultBbhCanCuText(d.thang || $('bbhThang')?.value || todayStr().slice(0, 7));
      $('bbhCanCuText').style.display = ($('bbhIncCanCu') && $('bbhIncCanCu').checked) ? 'block' : 'none';
    }
    syncThiDuaVisibilityUi();
    $('bbhKetLuan').value = d.ketLuan || defaultConclusion($('bbhThang').value);
    $('bbhShowNoiNhan').checked = d.showNoiNhan !== false;
    syncNoiNhanToggleUi();
    $('bbhNoiNhan').value = d.noiNhan || 'Ban Giám đốc (để báo cáo);\nPhòng Kế hoạch tổng hợp (nếu có);\nLưu: Khoa CC-HSTC-CĐ.';
    st.opinions = Array.isArray(d.opinions) && d.opinions.length ? d.opinions.map((x) => ({ nguoi: x.nguoi || '', noiDung: x.noiDung || '' })) : [{ nguoi: '', noiDung: '' }];
    st.thiDua = Array.isArray(d.thiDua) ? d.thiDua.map((x) => ({ ten: x.ten || '', chucdanh: x.chucdanh || '', xepLoai: x.xepLoai || '', diem: x.diem || '', ghiChu: x.ghiChu || '' })) : [];
    if ($('bbhTdLyDo')) $('bbhTdLyDo').value = d.tdLyDo || '';
    if ($('bbhTdXinHd')) $('bbhTdXinHd').value = d.tdXinHd || '';
    if ($('bbhIncXinHd')) $('bbhIncXinHd').checked = (typeof d.incXinHd === 'boolean') ? d.incXinHd : !!String(d.tdXinHd || '').trim();
    qaActiveIdx = -1;
    if ($('bbhTdQuickAdj')) $('bbhTdQuickAdj').style.display = 'none';
    renderOpinions();
    renderThiDuaTable();
    updateSectionLabels();
    if ($('bbhMetaTag')) $('bbhMetaTag').textContent = `${d.isDraft ? '📝 Bản nháp · ' : ''}Cập nhật: ${item.cap_nhat || '—'}${item.boi ? ' · ' + item.boi : ''}`;
    if ($('bbhBtnDel')) $('bbhBtnDel').style.display = st.canEdit ? '' : 'none';
    goStep(1);
    markBbhBaseline(!!d.isDraft);
    fetchAutoSnapshot({ applyAttendance: false, applyRoles: false, applyThiDua: false });
  }

  function defaultBbhCanCuText(ymStr) {
    const ym = String(ymStr || todayStr().slice(0, 7));
    const y = +ym.slice(0, 4) || new Date().getFullYear();
    const m = +ym.slice(5, 7) || (new Date().getMonth() + 1);
    const { orgParent } = getOrgCfg();
    const orgP = typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(orgParent) : orgParent;
    return `Căn cứ Quy chế công tác thi đua, khen thưởng và Bảng điểm thi đua hàng tháng của ${orgP};\nCăn cứ kết quả chấm công, thực hiện quy chế chuyên môn và nhiệm vụ được giao tháng ${m} năm ${y}.`;
  }

  function collectFormPayload() {
    syncOpinionsFromDom();
    syncThiDuaFromDom();
    const showSoBb = !!$('bbhShowSoBb')?.checked;
    return {
      thang: $('bbhThang').value || todayStr().slice(0, 7),
      loai: $('bbhLoai').value || 'thuong_ky',
      showSoBb,
      soBb: showSoBb ? $('bbhSoBb').value.trim() : '',
      ngayHop: $('bbhNgayHop').value || todayStr(),
      gioBd: $('bbhGioBd').value || '',
      gioKt: $('bbhGioKt').value || '',
      tieuDe: $('bbhTieuDe').value.trim(),
      diaDiem: $('bbhDiaDiem').value.trim(),
      tong: parseInt($('bbhTong').value, 10) || 0,
      coMat: parseInt($('bbhCoMat').value, 10) || 0,
      vang: parseInt($('bbhVang').value, 10) || 0,
      vangLd: parseInt($('bbhVangLd').value, 10) || 0,
      vangKld: parseInt($('bbhVangKld').value, 10) || 0,
      vangChiTiet: $('bbhVangChiTiet').value.trim(),
      chuTri: $('bbhChuTri').value.trim(),
      chuTriCv: $('bbhChuTriCv').value.trim(),
      thuKy: $('bbhThuKy').value.trim(),
      thuKyCv: $('bbhThuKyCv').value.trim(),
      s1ChuyenMon: $('bbhS1ChuyenMon').value.trim(),
      s1HoSo: $('bbhS1HoSo').value.trim(),
      s1DieuDuong: $('bbhS1DieuDuong').value.trim(),
      s1KyLuat: $('bbhS1KyLuat').value.trim(),
      s1TonTai: $('bbhS1TonTai').value.trim(),
      s2VanBan: $('bbhS2VanBan').value.trim(),
      s2TrongTam: $('bbhS2TrongTam').value.trim(),
      s2PhanCong: $('bbhS2PhanCong').value.trim(),
      incOpinions: $('bbhIncOpinions') ? !!$('bbhIncOpinions').checked : true,
      opinions: st.opinions.filter((x) => x.nguoi || x.noiDung),
      incThiDua: $('bbhIncThiDua').checked,
      incCanCu: $('bbhIncCanCu') ? !!$('bbhIncCanCu').checked : true,
      canCuText: ($('bbhCanCuText') ? $('bbhCanCuText').value.trim() : '') || defaultBbhCanCuText($('bbhThang')?.value || todayStr().slice(0, 7)),
      thiDua: st.thiDua.slice(),
      tdLyDo: ($('bbhTdLyDo')?.value || '').trim(),
      incXinHd: !!$('bbhIncXinHd')?.checked,
      tdXinHd: ($('bbhTdXinHd')?.value || '').trim(),
      ketLuan: $('bbhKetLuan').value.trim(),
      showNoiNhan: !!$('bbhShowNoiNhan')?.checked,
      noiNhan: $('bbhNoiNhan').value.trim(),
    };
  }

  // ---- Tự động lưu nháp Biên bản họp khoa 2 lớp (Local tức thì 1,5s + D1 8s khi đã điền chữ · v97.9) ----
  let bbhLocalTimer = null;
  let bbhCloudTimer = null;
  let bbhAutoSavingCloud = false;
  const bbhAutoDraftKey = () => 'kcc_bbh_autodraft_v1_' + String(loggedUser || 'guest').toLowerCase();
  const bbhNowHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };

  function bbhPayloadSig(p) {
    if (!p) return '';
    return JSON.stringify({
      loai: p.loai, thang: p.thang, ngayHop: p.ngayHop, soBb: p.soBb, tieuDe: p.tieuDe,
      diaDiem: p.diaDiem, chuTri: p.chuTri, thuKy: p.thuKy,
      s1ChuyenMon: p.s1ChuyenMon, s1HoSo: p.s1HoSo, s1DieuDuong: p.s1DieuDuong,
      s1KyLuat: p.s1KyLuat, s1TonTai: p.s1TonTai,
      s2VanBan: p.s2VanBan, s2TrongTam: p.s2TrongTam, s2PhanCong: p.s2PhanCong,
      incOpinions: p.incOpinions, opinions: p.opinions, incThiDua: p.incThiDua, thiDua: p.thiDua, tdLyDo: p.tdLyDo, incXinHd: p.incXinHd, tdXinHd: p.tdXinHd, ketLuan: p.ketLuan, noiNhan: p.noiNhan,
    });
  }

  function hasTypedBbhContent(p) {
    if (!p) return false;
    const opHas = Array.isArray(p.opinions) && p.opinions.some((x) => (x && (String(x.nguoi || '').trim() || String(x.noiDung || '').trim())));
    return !!(
      String(p.s1ChuyenMon || '').trim() || String(p.s1HoSo || '').trim()
      || String(p.s1DieuDuong || '').trim() || String(p.s1KyLuat || '').trim()
      || String(p.s1TonTai || '').trim() || String(p.s2VanBan || '').trim()
      || String(p.s2TrongTam || '').trim() || String(p.s2PhanCong || '').trim()
      || String(p.tdLyDo || '').trim() || String(p.tdXinHd || '').trim() || String(p.ketLuan || '').trim() || opHas
    );
  }

  function markBbhBaseline(isDraftFlag) {
    st.isCurrentDraft = isDraftFlag !== false;
    clearTimeout(bbhLocalTimer);
    clearTimeout(bbhCloudTimer);
    const sig = bbhPayloadSig(collectFormPayload());
    st.baselineSig = sig;
    st.lastCloudSig = sig;
  }

  function readBbhLocalDraft() {
    try {
      const raw = localStorage.getItem(bbhAutoDraftKey());
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return (obj && obj.payload && hasTypedBbhContent(obj.payload)) ? obj : null;
    } catch (e) { return null; }
  }

  function clearBbhLocalDraft() {
    try { localStorage.removeItem(bbhAutoDraftKey()); } catch (e) {}
    if ($('bbhAutoDraftBar')) $('bbhAutoDraftBar').classList.remove('on');
  }

  function persistBbhLocalDraftNow() {
    const p = collectFormPayload();
    if (!hasTypedBbhContent(p)) return false;
    const sig = bbhPayloadSig(p);
    if (sig === st.baselineSig) return false;
    const hm = bbhNowHM();
    try {
      localStorage.setItem(bbhAutoDraftKey(), JSON.stringify({
        savedAt: Date.now(),
        savedHM: hm,
        id: $('bbhId')?.value || '',
        isOfficialEdit: !st.isCurrentDraft && !!($('bbhId')?.value),
        payload: p,
      }));
    } catch (e) { return false; }
    if ($('bbhMetaTag')) {
      $('bbhMetaTag').textContent = (!st.isCurrentDraft && $('bbhId')?.value)
        ? `🟡 Nháp cục bộ lúc ${hm} (chưa ghi đè bản chính thức)`
        : `🟢 Tự lưu nháp lúc ${hm}`;
    }
    return true;
  }

  async function syncBbhCloudDraftQuietly() {
    if (bbhAutoSavingCloud || !st.canEdit || !isLoggedIn()) return false;
    const p = collectFormPayload();
    if (!hasTypedBbhContent(p)) return false;
    if (!st.isCurrentDraft && $('bbhId')?.value) return false;
    const sig = bbhPayloadSig(p);
    if (sig === st.baselineSig || sig === st.lastCloudSig) return false;

    bbhAutoSavingCloud = true;
    try {
      p.isDraft = true;
      const r = await apiFetch('POST', 'bb_hop_save', {
        id: $('bbhId').value || '',
        thang: p.thang,
        loai: p.loai,
        so_bb: p.soBb,
        ngay_hop: p.ngayHop,
        tieu_de: p.tieuDe,
        chu_tri: p.chuTri,
        thu_ky: p.thuKy,
        data: JSON.stringify(p),
        user: loggedUser,
        token: loggedToken,
      });
      if (r && r.success) {
        if (r.id && $('bbhId')) $('bbhId').value = r.id;
        st.isCurrentDraft = true;
        st.lastCloudSig = sig;
        if ($('bbhMetaTag')) $('bbhMetaTag').textContent = `☁️ Tự lưu nháp D1 lúc ${bbhNowHM()}`;
        return true;
      }
    } catch (e) {} finally {
      bbhAutoSavingCloud = false;
    }
    return false;
  }

  function scheduleBbhAutoDraft() {
    if ($('bbHopModal')?.style.display !== 'flex' || !st.canEdit) return;
    clearTimeout(bbhLocalTimer);
    bbhLocalTimer = setTimeout(() => { persistBbhLocalDraftNow(); }, 1500);
    if (isLoggedIn() && (st.isCurrentDraft || !$('bbhId')?.value)) {
      clearTimeout(bbhCloudTimer);
      bbhCloudTimer = setTimeout(() => { syncBbhCloudDraftQuietly(); }, 8000);
    }
  }

  function refreshBbhAutoDraftBar() {
    const bar = $('bbhAutoDraftBar'); if (!bar) return;
    const dr = readBbhLocalDraft();
    if (!dr) { bar.classList.remove('on'); return; }
    const titleP = String(dr.payload.tieuDe || 'Biên bản họp khoa').slice(0, 60);
    if ($('bbhAutoDraftBarTxt')) {
      $('bbhAutoDraftBarTxt').textContent = `📝 Có bản nháp biên bản tự lưu lúc ${dr.savedHM || ''}: "${titleP}"`;
    }
    bar.classList.add('on');
  }

  function buildNd30DocumentHtml(d, forWord, orientOpt) {
    const orient = orientOpt === 'landscape' ? 'landscape' : 'portrait';
    const pgSzWord = orient === 'landscape' ? '29.7cm 21cm' : '21cm 29.7cm';
    const pgWPrint = orient === 'landscape' ? '297mm' : '210mm';
    const { orgParent, orgUnit } = getOrgCfg();
    const ym = d.thang || todayStr().slice(0, 7);
    const y = +ym.slice(0, 4) || new Date().getFullYear();
    const m = +ym.slice(5, 7) || (new Date().getMonth() + 1);
    const nm = nextMonthOf(ym);
    const pNgay = String(d.ngayHop || todayStr()).split('-');
    const ngDay = pNgay[2] || '…', ngMon = pNgay[1] || '…', ngYear = pNgay[0] || String(y);
    const [hBd, mBd] = String(d.gioBd || '14:00').split(':');
    const [hKt, mKt] = String(d.gioKt || '15:30').split(':');
    const fmtMulti = (txt, placeholder) => {
      const s = String(txt || '').trim();
      if (!s) return esc(placeholder || '… … … … … … … … … … … … … … … …');
      return esc(s).replace(/\n/g, '<br>');
    };
    const incOpinions = d.incOpinions !== false;
    const incThiDua = d.incThiDua !== false;
    let secCursor = 3;

    let secOpHtml = '';
    if (incOpinions) {
      const secOpNum = secCursor++;
      const ops = (d.opinions || []).filter((x) => x.nguoi || x.noiDung);
      const opsHtml = ops.length
        ? ops.map((x) => `<p class="body-p">- Ý kiến của Ông/Bà <b>${esc(x.nguoi || '… … … … … …')}</b>: ${fmtMulti(x.noiDung, '… … … … … … … … … … …')}</p>`).join('')
        : `<p class="body-p">- Ý kiến của Ông/Bà … … … … … …: … … … … … … … … … … … … …</p>
           <p class="body-p">- Ý kiến của Ông/Bà … … … … … …: … … … … … … … … … … … … …</p>`;
      secOpHtml = `
      <p class="sec-h">${secOpNum}. Ý kiến phát biểu, thảo luận</p>
      ${opsHtml}`;
    }

    let sec4Html = '';
    if (incThiDua) {
      const secTdNum = secCursor++;
      const tdSummary = summarizeThiDuaResults(d.thiDua || []);
      const tdRows = (d.thiDua || []).map((r, i) => {
        const xlRaw = String(r.xepLoai || '').trim();
        const xlLbl = xlRaw ? (['A', 'B', 'C', 'D'].includes(xlRaw) ? 'Loại ' + xlRaw : xlRaw) : '';
        const isNoScore = /KHÔNG XÉT|KHONG XET/i.test(xlRaw);
        const diemTxt = isNoScore ? '—' : (String(r.diem || '').trim() || '—');
        return `<tr>
          <td class="c nw">${i + 1}</td>
          <td class="nm">${esc(r.ten)}</td>
          <td class="c">${esc(r.chucdanh || '')}</td>
          <td class="c"><b>${esc(xlLbl)}</b></td>
          <td class="c nw"><b>${esc(diemTxt)}</b></td>
          <td class="nt">${esc(r.ghiChu || '')}</td>
        </tr>`;
      }).join('');
      const lyDoLines = String(d.tdLyDo || '').split('\n').map((s) => s.trim()).filter(Boolean);
      let lyDoHtml = '';
      if (lyDoLines.length === 1) {
        lyDoHtml = `<p class="body-p">- Lý do xếp loại B, C, D: ${esc(lyDoLines[0].replace(/^[-+•]\s*/, ''))}</p>`;
      } else if (lyDoLines.length > 1) {
        lyDoHtml = `<p class="body-p">- Lý do xếp loại B, C, D:</p>`
          + lyDoLines.map((l) => `<p class="body-p">+ ${esc(l.replace(/^[-+•]\s*/, ''))}</p>`).join('');
      }
      const xinHdLines = String(d.tdXinHd || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const showXinHd = d.incXinHd === true || (d.incXinHd !== false && xinHdLines.length > 0);
      let xinHdInlineHtml = '';
      if (showXinHd) {
        if (xinHdLines.length === 1) {
          xinHdInlineHtml = `<p class="body-p">- <b>Nội dung xin Hội đồng xét:</b> ${esc(xinHdLines[0].replace(/^[-+•]\s*/, ''))}</p>`;
        } else if (xinHdLines.length > 1) {
          xinHdInlineHtml = `<p class="body-p">- <b>Nội dung xin Hội đồng xét:</b></p>`
            + xinHdLines.map((l) => `<p class="body-p">+ ${esc(l.replace(/^[-+•]\s*/, ''))}</p>`).join('');
        } else {
          xinHdInlineHtml = `<p class="body-p">- <b>Nội dung xin Hội đồng xét:</b> … … … … … … … … … … …</p>`;
        }
      }
      sec4Html = `
        <p class="sec-h">${secTdNum}. Bình xét thi đua, đánh giá xếp loại tháng ${m} năm ${y}</p>
        ${d.incCanCu !== false ? (() => {
          const rawCc = String(d.canCuText || defaultBbhCanCuText(ym)).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          return rawCc.map((ln, idxL) => {
            const t = /[;.,:]$/.test(ln) ? ln : (ln + (idxL === rawCc.length - 1 ? '.' : ';'));
            return `<p class="body-p" style="font-style:italic; margin:0 0 3pt 0;">${esc(t)}</p>`;
          }).join('');
        })() : ''}
        <table class="td-tbl">
          <thead>
            <tr>
              <th style="width:7%;">STT</th>
              <th style="width:31%;">Họ và tên</th>
              <th style="width:11%;">Chức danh</th>
              <th style="width:15%;">Xếp loại</th>
              <th style="width:8.5%;">Điểm</th>
              <th style="width:27.5%;">Ghi chú</th>
            </tr>
          </thead>
          <tbody>${tdRows || '<tr><td class="c">1</td><td></td><td></td><td></td><td></td><td></td></tr>'}</tbody>
        </table>
        <p class="body-p">- Tổng hợp kết quả: ${tdSummary.html}.</p>
        ${lyDoHtml}
        ${xinHdInlineHtml}`;
    } else {
      const xinHdLines = String(d.tdXinHd || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const showXinHd = d.incXinHd === true || (d.incXinHd !== false && xinHdLines.length > 0);
      if (showXinHd) {
        const secHdNum = secCursor++;
        const hdBody = xinHdLines.length
          ? xinHdLines.map((l) => `<p class="body-p">- ${esc(l.replace(/^[-+•]\s*/, ''))}</p>`).join('')
          : `<p class="body-p">- … … … … … … … … … … …</p>`;
        sec4Html = `
        <p class="sec-h">${secHdNum}. Nội dung đề nghị Hội đồng Thi đua - Khen thưởng xem xét (Xin Hội đồng xét)</p>
        ${hdBody}`;
      }
    }

    const sec5Num = String(secCursor);
    const klLines = String(d.ketLuan || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const klHtml = (klLines.length ? klLines : [
      `Thống nhất đánh giá kết quả hoạt động tháng ${m}/${y} và phương hướng, nhiệm vụ tháng ${nm.m}/${nm.y}.`,
      'Yêu cầu toàn thể viên chức, người lao động trong khoa nghiêm túc thực hiện các nội dung đã kết luận và khắc phục kịp thời những tồn tại đã nêu.',
    ]).map((l) => `<p class="body-p">- ${esc(l.replace(/^[-•]\s*/, ''))}</p>`).join('');

    const nnLines = String(d.noiNhan || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const nnHtml = nnLines.map((l) => `<div>- ${esc(l.replace(/^[-•]\s*/, ''))}</div>`).join('');
    const soLineHtml = d.showSoBb !== false ? `<div class="so-bb">Số: ${esc(d.soBb || '……/BB-KCC')}</div>` : '';

    const wordHead = forWord
      ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`
      : `<html lang="vi">`;

    const pageRule = forWord
      ? `@page WordSection1 { size: ${pgSzWord}; mso-page-orientation: ${orient}; margin: 2cm 1.5cm 2cm 3cm; mso-header-margin: 1cm; mso-footer-margin: 1cm; mso-title-page: yes; mso-header: h1; mso-first-header: fh1; }
      div.WordSection1 { page: WordSection1; }
      div.mso-hdr-wrap { mso-element: header; display: none; }
      p.MsoHeader, div.MsoHeader { margin: 0; text-align: center; font-family: "Times New Roman", Times, serif; font-size: 13pt; mso-bidi-font-size: 13.0pt; font-weight: normal; font-style: normal; color: #000; }`
      : `@page { size: A4 ${orient}; margin: 20mm 15mm 20mm 30mm; @top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; } }
      @page :first { @top-center { content: none; } }
      * { box-sizing: border-box; }`;
    return `${forWord ? '' : '<!DOCTYPE html>'}${wordHead}<head><meta charset="UTF-8"><title>Biên bản họp khoa tháng ${m}/${y}</title>
    ${forWord ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DifferentFirstPageHeaderFooter/></w:WordDocument></xml><![endif]-->' : ''}
    <style>
      ${pageRule}
      html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { font-family: "Times New Roman", Times, serif; font-size: 13pt; line-height: 1.4; color: #000; background: ${forWord ? '#fff' : '#e2e8f0'}; margin: 0; padding: ${forWord ? '0' : '14px'}; }
      .no-print { max-width: ${pgWPrint}; margin: 0 auto 10px; background: #1e3a8a; color: #fff; padding: 8px 14px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #1e3a8a; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .page { width: ${forWord ? '100%' : pgWPrint}; max-width: 100%; margin: 0 auto; background: #fff; padding: ${forWord ? '0' : '20mm 15mm 20mm 30mm'}; ${forWord ? '' : 'box-shadow: 0 2px 12px rgba(0,0,0,.16);'} }
      table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
      table.hdr td { vertical-align: top; text-align: center; padding: 0; border: none; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; padding: 0; text-align: center; vertical-align: top; }
      .org-p { font-size: 12pt; font-weight: normal; text-transform: uppercase; line-height: 1.25; text-align: center; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; padding: 1pt 0 2.5pt; text-align: center; }
      table.nd-ctr td.nd-sp { height: 1pt; font-size: 1pt; line-height: 1pt; }
      table.nd-ctr td.org-rule { border-top: 0.75pt solid #000; mso-border-top-alt: solid windowtext .75pt; height: 1pt; font-size: 1pt; line-height: 1pt; }
      .so-bb { font-size: 13pt; font-weight: normal; margin-top: 5pt; text-align: center; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; white-space: nowrap; text-align: center; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; line-height: 1.25; padding: 1pt 0 3pt; white-space: nowrap; border-bottom: 1pt solid #000; mso-border-bottom-alt: solid windowtext 1pt; }
      .title-main { text-align: center; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 12pt 0 2pt; }
      table.nd-ctr td.title-sub-td { font-size: 13pt; font-weight: bold; line-height: 1.3; padding: 0 0 4pt; }
      .title-gap { height: 10pt; }
      p.body-p { margin: 0 0 6pt 0; text-align: justify; text-indent: 1.27cm; overflow-wrap: break-word; word-wrap: break-word; }
      p.sec-h { margin: 8pt 0 6pt 0; font-weight: bold; text-align: justify; text-indent: 1.27cm; }
      table.td-tbl { width: 100%; table-layout: auto; border-collapse: collapse; margin: 5pt 0 8pt; font-size: 13pt; line-height: 1.26; }
      table.td-tbl thead { display: table-header-group; }
      table.td-tbl th, table.td-tbl td { border: 0.75pt solid #000; mso-border-alt: solid windowtext .5pt; padding: 3pt 3pt; vertical-align: middle; }
      table.td-tbl th { text-align: center; font-weight: bold; background: #edf2f7; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 3.5pt 2.5pt; }
      table.td-tbl td.nm { padding-left: 4pt; padding-right: 3pt; white-space: normal; overflow-wrap: break-word; word-wrap: break-word; }
      table.td-tbl td.nt { padding-left: 4pt; padding-right: 3.5pt; text-align: left; overflow-wrap: break-word; word-wrap: break-word; }
      table.td-tbl tr { page-break-inside: avoid; break-inside: avoid; }
      .c { text-align: center; }
      .nw { white-space: nowrap; }
      table.sign { width: 100%; border-collapse: collapse; margin-top: 14pt; page-break-inside: avoid; break-inside: avoid; }
      table.sign td { width: 50%; text-align: center; vertical-align: top; border: none; padding: 0; }
      .sign-t { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
      .sign-n { font-style: italic; font-size: 13pt; margin-top: 1pt; }
      .sign-nm { font-weight: bold; font-size: 13pt; margin-top: 56pt; }
      .noi-nhan { margin-top: 14pt; font-size: 11pt; line-height: 1.3; page-break-inside: avoid; break-inside: avoid; }
      .noi-nhan-h { font-weight: bold; font-style: italic; font-size: 12pt; }
      ${forWord ? '' : '@media print { body { background: #fff; padding: 0; } .no-print { display: none !important; } .page { width: auto; margin: 0; padding: 0; box-shadow: none; } }'}
    </style></head><body>
    ${forWord ? '' : `<div class="no-print"><span>📑 Biên bản họp khoa chuẩn Nghị định 30/2020/NĐ-CP (Khổ A4)</span><button type="button" onclick="window.print()">🖨️ In A4 / Lưu PDF</button></div>`}
    <div class="WordSection1 page">
      <table class="hdr">
        <tr>
          <td style="width:46%;">
            <div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, orient === 'landscape' ? 44 : 27) : esc(orgParent)}</div>
            <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
              <tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, orient === 'landscape' ? 44 : 27) : esc(orgUnit)}</td></tr>
              <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
            </table>
            ${soLineHtml}
          </td>
          <td style="width:54%;">
            <div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
              <tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr>
            </table>
          </td>
        </tr>
      </table>

      <div class="title-main">BIÊN BẢN</div>
      <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
        <tr><td colspan="3" class="title-sub-td">${esc(d.tieuDe || `Họp khoa thường kỳ tháng ${m} năm ${y}`)}</td></tr>
        <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
      </table>
      <div class="title-gap"></div>

      <p class="body-p"><b>Thời gian bắt đầu:</b> ${esc(hBd || '…')} giờ ${esc(mBd || '…')} phút, ngày ${esc(ngDay)} tháng ${esc(ngMon)} năm ${esc(ngYear)}.</p>
      <p class="body-p"><b>Địa điểm:</b> ${esc(d.diaDiem || 'Phòng giao ban Khoa Cấp cứu - Hồi sức tích cực - Chống độc, Bệnh viện Phổi thành phố Đồng Nai.')}</p>
      <p class="body-p"><b>Thành phần tham dự:</b></p>
      <p class="body-p">- Tổng số viên chức, người lao động: <b>${d.tong}</b> người.</p>
      <p class="body-p">- Có mặt: <b>${d.coMat}/${d.tong}</b> người.</p>
      <p class="body-p">- Vắng mặt: <b>${d.vang}</b> người (có lý do: <b>${d.vangLd}</b>; không lý do: <b>${d.vangKld}</b>)${d.vangChiTiet ? `: ${esc(d.vangChiTiet)}` : ''}.</p>
      <p class="body-p">- Chủ trì: Ông/Bà <b>${esc(d.chuTri || '…………………………………')}</b> – Chức vụ: ${esc(d.chuTriCv || '………………………')}.</p>
      <p class="body-p">- Thư ký: Ông/Bà <b>${esc(d.thuKy || '…………………………………')}</b> – Chức vụ: ${esc(d.thuKyCv || '………………………')}.</p>

      <p class="sec-h">Nội dung:</p>
      <p class="sec-h">1. Đánh giá kết quả hoạt động tháng ${m} năm ${y}</p>
      <p class="body-p">- Công tác chuyên môn, cấp cứu, hồi sức và chỉ tiêu giường bệnh: ${fmtMulti(d.s1ChuyenMon)}</p>
      <p class="body-p">- Công tác hồ sơ bệnh án, quy chế chuyên môn và an toàn người bệnh: ${fmtMulti(d.s1HoSo)}</p>
      <p class="body-p">- Công tác điều dưỡng, kiểm soát nhiễm khuẩn, quản lý trang thiết bị, vật tư y tế: ${fmtMulti(d.s1DieuDuong)}</p>
      <p class="body-p">- Công tác chấp hành giờ giấc, kỷ luật lao động và giao tiếp ứng xử: ${fmtMulti(d.s1KyLuat)}</p>
      <p class="body-p">- Tồn tại, hạn chế cần khắc phục: ${fmtMulti(d.s1TonTai)}</p>

      <p class="sec-h">2. Triển khai văn bản và phương hướng nhiệm vụ tháng ${nm.m} năm ${nm.y}</p>
      <p class="body-p">- Triển khai các văn bản, thông báo mới của Bệnh viện và Sở Y tế: ${fmtMulti(d.s2VanBan)}</p>
      <p class="body-p">- Nhiệm vụ trọng tâm về chuyên môn, trực cấp cứu, đào tạo liên tục (CME): ${fmtMulti(d.s2TrongTam)}</p>
      <p class="body-p">- Phân công nhiệm vụ cụ thể, công tác bảo dưỡng trang thiết bị và thực hành tiết kiệm điện, nước: ${fmtMulti(d.s2PhanCong)}</p>

      ${secOpHtml}

      ${sec4Html}

      <p class="sec-h">${sec5Num}. Kết luận của Chủ trì cuộc họp</p>
      ${klHtml}

      <p class="body-p" style="margin-top:8pt;">Cuộc họp kết thúc vào lúc ${esc(hKt || '…')} giờ ${esc(mKt || '…')} phút cùng ngày.</p>
      <p class="body-p">Nội dung biên bản đã được thông qua trước toàn thể cuộc họp và được các thành viên dự họp nhất trí./.</p>

      <table class="sign">
        <tr>
          <td>
            <div class="sign-t">THƯ KÝ</div>
            <div class="sign-n">(Ký, ghi rõ họ tên)</div>
            <div class="sign-nm">${esc(d.thuKy || '……………………………')}</div>
          </td>
          <td>
            <div class="sign-t">CHỦ TRÌ</div>
            <div class="sign-n">(Ký, ghi rõ họ tên)</div>
            <div class="sign-nm">${esc(d.chuTri || '……………………………')}</div>
          </td>
        </tr>
      </table>

      ${d.showNoiNhan !== false && nnHtml ? `<div class="noi-nhan">
        <div class="noi-nhan-h">Nơi nhận:</div>
        ${nnHtml}
      </div>` : ''}
    </div>
    ${forWord ? `<div class="mso-hdr-wrap"><div style="mso-element:header" id="fh1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;">&nbsp;</p></div><div style="mso-element:header" id="h1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-begin"></span> PAGE <span style="mso-element:field-separator"></span></span><![endif]--><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;">2</span><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-end"></span></span><![endif]--></p></div></div>` : ''}
    </body></html>`;
  }

  async function refreshHistoryList(selectId) {
    const r = await apiFetch('POST', 'bb_hop_list', { user: loggedUser || '', token: loggedToken || '' });
    if (!r || !r.success) return null;
    st.list = r.list || [];
    st.canEdit = !!r.canEdit;
    st.isAdmin = !!r.isAdmin;
    const sel = $('bbhHistSelect');
    if (sel) {
      sel.innerHTML = '<option value="">— Tạo biên bản mới —</option>' + st.list.map((it) => {
        const tg = it.thang ? `Tháng ${it.thang.slice(5)}/${it.thang.slice(0, 4)}` : '';
        return `<option value="${escAttr(it.id)}">${it.isDraft ? '[📝 Nháp] ' : ''}${esc(tg)} · ${esc(it.tieu_de || 'Biên bản họp khoa')} (${dmy(it.ngay_hop)})</option>`;
      }).join('');
      if (selectId) sel.value = selectId;
    }
    ['bbhBtnSave', 'bbhBtnSave2', 'bbhBtnSaveNew', 'bbhBtnSaveNew2', 'bbhBtnSaveDraft', 'bbhBtnSaveDraft2', 'bbhBtnNew', 'bbhBtnCopyLatest', 'bbhBtnBlank', 'bbhBtnRefreshAuto', 'bbhBtnQuanSo', 'bbhBtnAutoScoreTd', 'bbhBtnAllA', 'bbhBtnSyncTd', 'bbhBtnAutoTdLyDo', 'bbhBtnAutoXinHd'].forEach((id) => {
      const el = $(id); if (el) el.style.display = st.canEdit ? '' : 'none';
    });
    if (!st.canEdit && $('bbhBtnDel')) $('bbhBtnDel').style.display = 'none';
    return r;
  }

  let bbhSoTimer = null;
  let bbhSoSeq = 0;
  function setBbhSoWarn(html, isErr) {
    const el = $('bbhSoWarn');
    if (!el) return;
    if (!html) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'block';
    el.style.color = isErr ? '#b91c1c' : '#15803d';
    el.innerHTML = html;
  }
  async function queryBbhNumbering(applyNext) {
    if (!isLoggedIn() || !$('bbhShowSoBb')?.checked) { setBbhSoWarn('', false); return null; }
    const seq = ++bbhSoSeq;
    const curSo = ($('bbhSoBb')?.value || '').trim();
    const ngay = ($('bbhNgayHop')?.value || ($('bbhThang')?.value ? $('bbhThang').value + '-28' : todayStr())).trim();
    const curId = ($('bbhId')?.value || '').trim();
    const r = await apiFetch('POST', 'vb_so_next', {
      user: loggedUser, token: loggedToken,
      ngay, nhom: 'Biên bản',
      so_mau: curSo || '.../BB-KCC',
      check_so: applyNext ? '' : curSo,
      exclude_id: curId,
    }).catch(() => null);
    if (!r || !r.success || seq !== bbhSoSeq) return null;
    if (applyNext && r.nextSo) {
      if ($('bbhSoBb')) $('bbhSoBb').value = r.nextSo;
      setBbhSoWarn(`✅ Số kế tiếp năm ${r.year}: <b>${esc(r.nextSo)}</b>`, false);
      return r;
    }
    if (r.duplicate && r.conflicts && r.conflicts.length) {
      const cf = r.conflicts[0];
      setBbhSoWarn(`⚠️ Trùng số với "${esc(cf.tieu_de || cf.so_vb)}" (${esc(cf.ngay_vb || '')}). <button type="button" id="bbhUseNextSoBtn" style="border:1px solid #0d9488;background:#f0fdfa;color:#0f766e;border-radius:4px;padding:0 5px;font-size:.67rem;font-weight:800;cursor:pointer;">Đổi → ${esc(r.nextSo)}</button>`, true);
      $('bbhUseNextSoBtn')?.addEventListener('click', () => {
        if ($('bbhSoBb')) $('bbhSoBb').value = r.nextSo;
        setBbhSoWarn(`✅ Đã đổi sang ${esc(r.nextSo)}`, false);
      });
    } else if (/^\d/.test(curSo)) {
      setBbhSoWarn(`✓ Hợp lệ năm ${r.year} (số kế tiếp: ${esc(r.nextSo)})`, false);
    } else {
      setBbhSoWarn('', false);
    }
    return r;
  }

  async function saveCurrentMinute(triggerBtn, isDraft, asNew, forceDup) {
    if (!isLoggedIn()) return say('⚠️ Cần đăng nhập để lưu biên bản lên D1.', true);
    const payload = collectFormPayload();
    payload.isDraft = !!isDraft;
    if (triggerBtn) triggerBtn.disabled = true;
    say(asNew ? '⏳ Đang lưu thành file Biên bản mới trên Cloudflare D1...' : (isDraft ? '⏳ Đang lưu bản nháp Biên bản họp khoa lên Cloudflare D1...' : '⏳ Đang lưu Biên bản họp khoa lên Cloudflare D1...'), false);
    const r = await apiFetch('POST', 'bb_hop_save', {
      id: asNew ? '' : ($('bbhId').value || ''),
      thang: payload.thang,
      loai: payload.loai,
      so_bb: payload.soBb,
      ngay_hop: payload.ngayHop,
      tieu_de: payload.tieuDe,
      chu_tri: payload.chuTri,
      thu_ky: payload.thuKy,
      check_dup: isDraft ? '0' : '1',
      force_dup: forceDup ? '1' : '0',
      data: JSON.stringify(payload),
      user: loggedUser,
      token: loggedToken,
    });
    if (triggerBtn) triggerBtn.disabled = false;
    if (r && r.duplicateSo) {
      const useNext = r.nextSo && confirm(`⚠️ ${r.message}\n\n• Bấm [OK] để tự động đổi sang số kế tiếp "${r.nextSo}" và lưu ngay.\n• Bấm [Hủy] để tự sửa hoặc giữ nguyên.`);
      if (useNext) {
        if ($('bbhSoBb')) $('bbhSoBb').value = r.nextSo;
        setBbhSoWarn(`✅ Đã đổi sang ${esc(r.nextSo)}`, false);
        return saveCurrentMinute(triggerBtn, isDraft, asNew, false);
      }
      if (confirm(`Bạn có muốn VẪN LƯU biên bản với số đang trùng "${payload.soBb}" không?`)) {
        return saveCurrentMinute(triggerBtn, isDraft, asNew, true);
      }
      say('⚠️ ' + r.message, true);
      queryBbhNumbering(false);
      return;
    }
    if (r && r.success) {
      $('bbhId').value = r.id;
      if ($('bbhMetaTag')) $('bbhMetaTag').textContent = `${isDraft ? '📝 Bản nháp · ' : ''}Cập nhật: ${r.cap_nhat || ''}${r.boi ? ' · ' + r.boi : ''}`;
      if ($('bbhBtnDel')) $('bbhBtnDel').style.display = '';
      clearBbhLocalDraft();
      markBbhBaseline(!!isDraft);
      await refreshHistoryList(r.id);
      if (typeof window.refreshVanBanArchiveQuietly === 'function') window.refreshVanBanArchiveQuietly();
      say(asNew ? ('📄 Đã lưu thành file Biên bản mới trên D1 (giữ nguyên bản cũ) — ' + (r.message || '')) : (isDraft ? '📝 Đã lưu nháp Biên bản họp khoa & đồng bộ bản nháp vào Văn bản đã soạn (chưa tính vào Tổng hợp thi đua năm cho tới khi bấm Lưu chính thức).' : ('✅ ' + r.message)), false);
    } else {
      say('⚠️ ' + ((r && r.message) || 'Lưu biên bản thất bại.'), true);
    }
  }

  function printCurrentMinute() {
    const d = collectFormPayload();
    const docHtml = buildNd30DocumentHtml(d, false, 'portrait');
    const fname = `BienBan_HopKhoa_${d.thang || todayStr().slice(0, 7)}_${d.ngayHop || todayStr()}.docx`;
    if (typeof window.ndOpenSmartPrint === 'function') {
      window.ndOpenSmartPrint(docHtml, { orient: 'auto', paper: 'A4', title: `Biên bản họp khoa tháng ${d.thang || ''}`, fileName: fname });
      return;
    }
    const win = window.open('', '_blank', 'width=1024,height=780');
    if (win && !win.closed) { win.document.open(); win.document.write(docHtml); win.document.close(); }
  }

  function exportWordCurrentMinute() {
    const d = collectFormPayload();
    const probeHtml = buildNd30DocumentHtml(d, true, 'portrait');
    const effOrient = typeof window.ndDetectBestOrient === 'function' ? window.ndDetectBestOrient(probeHtml).orient : 'portrait';
    const docHtml = effOrient === 'portrait' ? probeHtml : buildNd30DocumentHtml(d, true, effOrient);
    const fname = `BienBan_HopKhoa_${d.thang || todayStr().slice(0, 7)}_${d.ngayHop || todayStr()}.docx`;
    if (typeof window.downloadHtmlAsDocx === 'function') {
      window.downloadHtmlAsDocx(docHtml, fname, { landscape: effOrient === 'landscape' });
      say(`✅ Đã xuất file Word (.docx · A4 ${effOrient === 'landscape' ? 'ngang' : 'dọc'}) chuẩn Nghị định 30!`, false);
    } else {
      say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng, vui lòng tải lại trang.', true);
    }
  }

  async function openBienBanHopModal() {
    if (!isLoggedIn()) {
      const t = $('loginModalTitle'); if (t) t.textContent = '👤 Đăng nhập để dùng Biên bản họp khoa';
      if ($('lgMsg')) { $('lgMsg').style.color = '#0369a1'; $('lgMsg').textContent = 'Vui lòng đăng nhập tài khoản được cấp quyền Biên bản họp khoa.'; }
      if ($('loginModal')) $('loginModal').style.display = 'flex';
      return;
    }
    if (!hasPerm('xem_bb_hop') && !hasPerm('bb_hop')) {
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền Xem / Lập Biên bản họp khoa. Liên hệ Admin để được phân quyền.');
      return;
    }
    say('');
    $('bbHopModal').style.display = 'flex';
    const curNgay = (ngayInput && ngayInput.value) || todayStr();
    const curThang = curNgay.slice(0, 7);
    const hr = await refreshHistoryList('');
    if (!hr) {
      $('bbHopModal').style.display = 'none';
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền Xem / Lập Biên bản họp khoa.');
      return;
    }
    const existing = st.list.find((x) => x.thang === curThang && x.loai === 'thuong_ky') || (!st.canEdit && st.list[0]);
    if (existing) {
      $('bbhHistSelect').value = existing.id;
      const g = await apiFetch('POST', 'bb_hop_get', { id: existing.id, user: loggedUser || '', token: loggedToken || '' });
      if (g && g.success && g.found && g.item) {
        fillMinuteFromItem(g.item);
        refreshBbhAutoDraftBar();
        return;
      }
    }
    await resetNewMinute(curThang, curNgay, false);
    refreshBbhAutoDraftBar();
  }

  window.openBienBanHop = openBienBanHopModal;
  window.buildBbhNd30Html = buildNd30DocumentHtml;
  window.openBienBanHopById = async function (bbhId) {
    if (!bbhId) return openBienBanHopModal();
    if (!isLoggedIn()) {
      const t = $('loginModalTitle'); if (t) t.textContent = '👤 Đăng nhập để dùng Biên bản họp khoa';
      if ($('loginModal')) $('loginModal').style.display = 'flex';
      return;
    }
    if (!hasPerm('xem_bb_hop') && !hasPerm('bb_hop')) {
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền Xem / Lập Biên bản họp khoa.');
      return;
    }
    say('⏳ Đang mở biên bản họp khoa...', false);
    $('bbHopModal').style.display = 'flex';
    const hr = await refreshHistoryList(bbhId);
    if (!hr) {
      $('bbHopModal').style.display = 'none';
      return;
    }
    const g = await apiFetch('POST', 'bb_hop_get', { id: bbhId, user: loggedUser || '', token: loggedToken || '' });
    if (g && g.success && g.found && g.item) {
      if ($('bbhHistSelect')) $('bbhHistSelect').value = g.item.id;
      fillMinuteFromItem(g.item);
      say('');
    } else {
      say('⚠️ Không tìm thấy biên bản họp khoa tương ứng.', true);
    }
  };

  $('btnShowBienBanHop')?.addEventListener('click', openBienBanHopModal);
  $('bbhBtnClose')?.addEventListener('click', () => {
    const savedLocal = persistBbhLocalDraftNow();
    if (savedLocal) {
      if (st.canEdit && isLoggedIn() && (st.isCurrentDraft || !$('bbhId')?.value)) {
        syncBbhCloudDraftQuietly();
      }
      showToast('📝 Đã tự động lưu nháp Biên bản họp khoa.', 'info', 2600);
    }
    $('bbHopModal').style.display = 'none';
  });
  // Toàn màn hình & chống bấm nhầm ra ngoài làm mất biên bản đang soạn (chỉ đóng qua nút ✖ Đóng)
  $('bbhBodyScroll')?.addEventListener('input', scheduleBbhAutoDraft);
  $('bbhBodyScroll')?.addEventListener('change', scheduleBbhAutoDraft);
  $('bbhBtnRestoreDraft')?.addEventListener('click', () => {
    const dr = readBbhLocalDraft();
    if (!dr || !dr.payload) return;
    fillMinuteFromItem({
      id: dr.id || '',
      thang: dr.payload.thang,
      loai: dr.payload.loai,
      so_bb: dr.payload.soBb,
      ngay_hop: dr.payload.ngayHop,
      tieu_de: dr.payload.tieuDe,
      chu_tri: dr.payload.chuTri,
      thu_ky: dr.payload.thuKy,
      data: Object.assign({}, dr.payload, { isDraft: !dr.isOfficialEdit }),
    });
    if ($('bbhAutoDraftBar')) $('bbhAutoDraftBar').classList.remove('on');
    say(`♻️ Đã khôi phục bản nháp biên bản tự lưu lúc ${dr.savedHM || ''}!`, false);
  });
  $('bbhBtnDiscardDraft')?.addEventListener('click', () => {
    clearBbhLocalDraft();
    say('Đã bỏ bản nháp cục bộ.', false);
  });
  window.addEventListener('beforeunload', () => {
    if ($('bbHopModal')?.style.display === 'flex') persistBbhLocalDraftNow();
  });

  // Điều hướng từng bước (Stepper & Quay lại / Tiếp theo)
  $('bbhStepper')?.addEventListener('click', (e) => {
    const b = e.target.closest('.bbh-step-tab[data-bbh-step]');
    if (b) goStep(+b.dataset.bbhStep);
  });
  $('bbhStepPrev')?.addEventListener('click', () => {
    if (st.step > 1) goStep(st.step - 1);
  });
  $('bbhStepNext')?.addEventListener('click', function () {
    if (st.step < 6) goStep(st.step + 1);
    else if (st.canEdit) saveCurrentMinute(this, false);
    else printCurrentMinute();
  });

  // Bật / tắt Số biên bản
  $('bbhShowSoBb')?.addEventListener('change', () => { syncSoBbToggleUi(); if ($('bbhShowSoBb')?.checked) queryBbhNumbering(false); });
  $('bbhBtnAutoSo')?.addEventListener('click', async function () {
    const old = this.textContent; this.disabled = true; this.textContent = '⏳...';
    try { await queryBbhNumbering(true); }
    finally { this.disabled = !$('bbhShowSoBb')?.checked; this.textContent = old; }
  });
  $('bbhSoBb')?.addEventListener('input', () => { clearTimeout(bbhSoTimer); bbhSoTimer = setTimeout(() => queryBbhNumbering(false), 380); });
  $('bbhNgayHop')?.addEventListener('change', () => { clearTimeout(bbhSoTimer); bbhSoTimer = setTimeout(() => queryBbhNumbering(false), 180); });
  $('bbhShowNoiNhan')?.addEventListener('change', syncNoiNhanToggleUi);

  $('bbhBtnNew')?.addEventListener('click', () => { say(''); resetNewMinute($('bbhThang')?.value, $('bbhNgayHop')?.value, false); });
  $('bbhBtnBlank')?.addEventListener('click', () => {
    if (!confirm('Xóa trắng các ô nội dung để soạn mới từ đầu? (Quân số ngày họp và bảng nhân sự vẫn tự động điền)')) return;
    say('');
    resetNewMinute($('bbhThang')?.value, $('bbhNgayHop')?.value, true);
  });
  $('bbhBtnCopyLatest')?.addEventListener('click', async function () {
    const curId = $('bbhId')?.value || '';
    const latestMeta = findLatestSavedMinute(curId);
    if (!latestMeta) return say('⚠️ Chưa có biên bản họp nào đã lưu trước đó để lấy dữ liệu.', true);
    const srcLabel = latestMeta.thang ? `Tháng ${latestMeta.thang.slice(5)}/${latestMeta.thang.slice(0, 4)}` : dmy(latestMeta.ngay_hop);
    if (!confirm(`Lấy nội dung từ biên bản gần nhất (${srcLabel} · ${latestMeta.tieu_de || ''}) đè vào các mục văn bản hiện tại?\n(Quân số ngày họp & số ngày nghỉ phép/bệnh của tháng hiện tại vẫn được giữ đúng.)`)) return;
    this.disabled = true;
    say('⏳ Đang tải biên bản gần nhất...', false);
    const g = await apiFetch('POST', 'bb_hop_get', { id: latestMeta.id, user: loggedUser || '', token: loggedToken || '' });
    this.disabled = false;
    if (!g || !g.success || !g.found || !g.item) return say('⚠️ Không tải được biên bản gần nhất.', true);
    applyLatestContentIntoForm(g.item, $('bbhThang')?.value);
    await fetchAutoSnapshot({ applyAttendance: false, applyRoles: true, forceRoles: false, applyThiDua: true, resetGrades: false });
    say(`✅ Đã lấy dữ liệu từ biên bản gần nhất (${srcLabel}) — nhớ bấm 💾 Lưu D1 sau khi chỉnh sửa.`, false);
  });
  async function pullGiaoBanMonthToChuyenMon(btnEl) {
    const ym = $('bbhThang')?.value || todayStr().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) return say('⚠️ Tháng đánh giá chưa hợp lệ.', true);
    const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
    const dim = new Date(y, m, 0).getDate();
    if (btnEl) btnEl.disabled = true;
    say(`⏳ Đang lấy dữ liệu giao ban tháng ${String(m).padStart(2, '0')}/${y} từ Cloudflare D1...`, false);
    try {
      const r = await apiFetch('GET', 'get_giao_ban', { thang: ym });
      if (!r || !r.success || !Array.isArray(r.list)) {
        return say('⚠️ ' + ((r && r.message) || 'Không tải được dữ liệu giao ban tháng.'), true);
      }
      const num = (row, k) => parseInt((row && row[k]) || 0, 10) || 0;
      const days = r.list.filter((row) => {
        if (!row) return false;
        const anyN = ['benh_cu', 'nhap_vien', 'chuyen_toi', 'xuat_vien', 'chuyen_khoa', 'chuyen_tuyen', 'chuyen_dia_phuong', 'xin_ve', 'nang_xin_ve', 'tu_vong', 'tu_vong_ngoai_vien', 'xuat_vien_ngoai_vien', 'cs1', 'cs2', 'cs3', 'hien_dien']
          .some((k) => num(row, k) > 0);
        return anyN || !!String(row.nguoi_gui || '').trim();
      });
      if (!days.length) {
        return say(`⚠️ Chưa có dữ liệu báo cáo giao ban nào trong tháng ${String(m).padStart(2, '0')}/${y}.`, true);
      }

      const sum = {
        nhap_vien: 0, chuyen_toi: 0,
        xuat_vien: 0, chuyen_khoa: 0, chuyen_tuyen: 0, chuyen_dp: 0,
        xin_ve: 0, nang_xin_ve: 0, tu_vong: 0, tv_nv: 0, xv_nv: 0,
        cs1: 0, cs2: 0, cs3: 0, hd: 0,
      };
      days.forEach((row) => {
        sum.nhap_vien += num(row, 'nhap_vien');
        sum.chuyen_toi += num(row, 'chuyen_toi');
        sum.xuat_vien += num(row, 'xuat_vien');
        sum.chuyen_khoa += num(row, 'chuyen_khoa');
        sum.chuyen_tuyen += num(row, 'chuyen_tuyen');
        sum.chuyen_dp += num(row, 'chuyen_dia_phuong');
        sum.xin_ve += num(row, 'xin_ve');
        sum.nang_xin_ve += num(row, 'nang_xin_ve');
        sum.tu_vong += num(row, 'tu_vong');
        sum.tv_nv += num(row, 'tu_vong_ngoai_vien');
        sum.xv_nv += num(row, 'xuat_vien_ngoai_vien');
        sum.cs1 += num(row, 'cs1');
        sum.cs2 += num(row, 'cs2');
        sum.cs3 += num(row, 'cs3');
        sum.hd += num(row, 'hien_dien');
      });

      const nDays = days.length;
      const tongNhap = sum.nhap_vien + sum.chuyen_toi;
      const xinVeAll = sum.xin_ve + sum.nang_xin_ve;
      const tongRa = sum.xuat_vien + sum.chuyen_khoa + sum.chuyen_tuyen + sum.chuyen_dp + xinVeAll + sum.tu_vong + sum.tv_nv;
      const fmt1 = (v) => (Math.round(v * 10) / 10).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
      const hdAvg = sum.hd / nDays;
      const cs1Avg = sum.cs1 / nDays;
      const cs2Avg = sum.cs2 / nDays;
      const cs3Avg = sum.cs3 / nDays;
      const bedsPlan = Math.max(1, parseInt(typeof totalBedsKhoa !== 'undefined' ? totalBedsKhoa : ((typeof kccLsGet === 'function' ? kccLsGet('total_beds', '20') : '20') || 20), 10) || 20);
      const bedPct = (sum.hd / (bedsPlan * nDays)) * 100;

      const nhapParts = [`nhập viện: ${sum.nhap_vien} BN`];
      if (sum.chuyen_toi > 0) nhapParts.push(`khoa khác chuyển tới: ${sum.chuyen_toi} BN`);

      const raParts = [`ra viện: ${sum.xuat_vien} BN`];
      if (sum.chuyen_khoa > 0) raParts.push(`chuyển khoa: ${sum.chuyen_khoa} BN`);
      if (sum.chuyen_tuyen > 0) raParts.push(`chuyển tuyến: ${sum.chuyen_tuyen} BN`);
      if (sum.chuyen_dp > 0) raParts.push(`chuyển địa phương: ${sum.chuyen_dp} BN`);
      if (xinVeAll > 0) raParts.push(`xin về: ${xinVeAll} BN` + (sum.nang_xin_ve > 0 ? ` (trong đó nặng xin về: ${sum.nang_xin_ve} BN)` : ''));
      if (sum.tu_vong > 0) raParts.push(`tử vong tại khoa: ${sum.tu_vong} BN`);
      if (sum.tv_nv > 0) raParts.push(`tử vong ngoại viện: ${sum.tv_nv} BN`);

      const lines = [
        `Trong tháng ${m}/${y} (tổng hợp ${nDays}/${dim} ngày có báo cáo giao ban):`,
        `+ Tổng số BN vào khoa: ${tongNhap} BN (${nhapParts.join('; ')}).`,
        `+ Tổng số BN ra khoa: ${tongRa} BN (${raParts.join('; ')}).` + (sum.xv_nv > 0 ? ` Xuất viện ngoại viện: ${sum.xv_nv} BN.` : ''),
        `+ Chỉ tiêu giường bệnh (${bedsPlan} giường kế hoạch): tổng ${sum.hd.toLocaleString('vi-VN')} lượt ngày điều trị, trung bình ${fmt1(hdAvg)} BN/ngày (CS cấp I: ${fmt1(cs1Avg)}; CS cấp II: ${fmt1(cs2Avg)}; CS cấp III: ${fmt1(cs3Avg)} BN/ngày); công suất sử dụng giường bệnh đạt ${fmt1(bedPct)}%.`,
      ];
      const summaryText = lines.join('\n');

      const ta = $('bbhS1ChuyenMon');
      if (ta) {
        const cur = ta.value.trim();
        if (!cur) {
          ta.value = summaryText;
        } else {
          const replaceAll = confirm(`Ô "Công tác chuyên môn..." đang có nội dung.\n\n• Bấm [OK] để THAY THẾ bằng số liệu tháng ${m}/${y}.\n• Bấm [Hủy] để CHÈN THÊM số liệu xuống cuối ô.`);
          ta.value = replaceAll ? summaryText : (cur + '\n' + summaryText);
        }
        ta.focus();
      }
      say(`✅ Đã lấy dữ liệu tháng ${String(m).padStart(2, '0')}/${y} (${nDays} ngày giao ban · ${tongNhap} BN vào · ${tongRa} BN ra · CS giường ${fmt1(bedPct)}%).`, false);
    } catch (e) {
      say('⚠️ Lỗi tải dữ liệu giao ban tháng: ' + ((e && e.message) || e), true);
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  $('bbhBtnPullGbMonth')?.addEventListener('click', function () {
    pullGiaoBanMonthToChuyenMon(this);
  });

  $('bbhBtnQuanSo')?.addEventListener('click', async () => {
      say('⏳ Đang lấy quân số từ chấm công ngày họp...', false);
      const r = await fetchAutoSnapshot({ applyAttendance: true, keepIfNoData: true });
      if (!r) return say('⚠️ Không tải được số liệu chấm công.', true);
      const att = r.attendanceSummary || {};
      if (!att.hasData) return say('⚠️ Ngày họp chưa có chấm công, giữ nguyên số đang nhập.', true);
      say('✅ Đã lấy quân số từ chấm công. Bạn có thể sửa lại từng ô.' + (att.chuaCham ? ` Còn ${att.chuaCham} người chưa chấm.` : ''), false);
    });

    $('bbhBtnRefreshAuto')?.addEventListener('click', async () => {
    say('⏳ Đang cập nhật lại quân số & phép/bệnh từ chấm công...', false);
    await fetchAutoSnapshot({ applyAttendance: true, applyRoles: false, applyThiDua: true, resetGrades: false });
    say('✅ Đã đồng bộ lại quân số ngày họp và số ngày nghỉ phép, nghỉ bệnh của tháng!', false);
  });

  $('bbhHistSelect')?.addEventListener('change', async function () {
    const id = this.value;
    say('');
    if (!id) { await resetNewMinute('', '', false); return; }
    say('⏳ Đang tải biên bản...', false);
    const g = await apiFetch('POST', 'bb_hop_get', { id, user: loggedUser || '', token: loggedToken || '' });
    if (g && g.success && g.found && g.item) {
      fillMinuteFromItem(g.item);
      say('');
    } else {
      say('⚠️ Không tải được biên bản đã chọn.', true);
    }
  });

  $('bbhLoai')?.addEventListener('change', () => {
    const loai = $('bbhLoai').value;
    const ym = $('bbhThang').value || todayStr().slice(0, 7);
    const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
    $('bbhTieuDe').value = loai === 'dot_xuat' ? `Họp khoa đột xuất tháng ${m} năm ${y}` : `Họp khoa thường kỳ tháng ${m} năm ${y}`;
    $('bbhIncThiDua').checked = loai !== 'dot_xuat';
    syncThiDuaVisibilityUi();
  });

  $('bbhThang')?.addEventListener('change', () => {
    const ym = $('bbhThang').value; if (!ym) return;
    const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
    const loai = $('bbhLoai').value;
    $('bbhTieuDe').value = loai === 'dot_xuat' ? `Họp khoa đột xuất tháng ${m} năm ${y}` : `Họp khoa thường kỳ tháng ${m} năm ${y}`;
    if (!$('bbhId').value) {
      $('bbhSoBb').value = `${String(m).padStart(2, '0')}/BB-KCC`;
      $('bbhKetLuan').value = defaultConclusion(ym);
    }
    fetchAutoSnapshot({ applyAttendance: false, applyRoles: !$('bbhId').value, forceRoles: false, applyThiDua: true, resetGrades: false });
  });

  $('bbhNgayHop')?.addEventListener('change', () => {
    fetchAutoSnapshot({ applyAttendance: true, applyRoles: false, applyThiDua: false });
  });

  $('bbhChuTriSel')?.addEventListener('change', function () {
    const opt = this.options[this.selectedIndex];
    if (!this.value) return;
    $('bbhChuTri').value = this.value;
    $('bbhChuTriCv').value = prettyTitleFromCd(opt?.dataset?.cd || '', 'Chủ trì');
  });
  $('bbhThuKySel')?.addEventListener('change', function () {
    const opt = this.options[this.selectedIndex];
    if (!this.value) return;
    $('bbhThuKy').value = this.value;
    $('bbhThuKyCv').value = prettyTitleFromCd(opt?.dataset?.cd || '', 'Thư ký');
  });

  $('bbhAddOpinion')?.addEventListener('click', () => {
    syncOpinionsFromDom();
    st.opinions.push({ nguoi: '', noiDung: '' });
    renderOpinions();
  });
  $('bbhOpinionsWrap')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-op-del]'); if (!b) return;
    syncOpinionsFromDom();
    const idx = +b.dataset.opDel;
    st.opinions.splice(idx, 1);
    renderOpinions();
  });

  $('bbhIncOpinions')?.addEventListener('change', syncOpinionsVisibilityUi);
  $('bbhIncThiDua')?.addEventListener('change', syncThiDuaVisibilityUi);
  $('bbhIncCanCu')?.addEventListener('change', () => {
    if ($('bbhCanCuText')) $('bbhCanCuText').style.display = $('bbhIncCanCu').checked ? 'block' : 'none';
  });
  $('bbhBtnAutoCanCu')?.addEventListener('click', () => {
    if ($('bbhIncCanCu')) $('bbhIncCanCu').checked = true;
    if ($('bbhCanCuText')) {
      $('bbhCanCuText').value = defaultBbhCanCuText($('bbhThang')?.value || todayStr().slice(0, 7));
      $('bbhCanCuText').style.display = 'block';
    }
  });
  $('bbhBtnAutoScoreTd')?.addEventListener('click', async function () {
    const oldTxt = this.textContent;
    this.disabled = true; this.textContent = '⏳ Đang tính…';
    try {
      const r = await fetchAutoSnapshot({ applyAttendance: false, applyRoles: false, applyThiDua: true, autoScore: true, resetGrades: true });
      if (r && r.success) {
        if ($('bbhTdQuickAdj')) $('bbhTdQuickAdj').style.display = 'none';
        say('✅ Đã tự chấm Điểm thi đua & Xếp loại từ dữ liệu Chấm công theo Bảng điểm BV Phổi thành phố Đồng Nai!', false);
      }
    } finally {
      this.disabled = false; this.textContent = oldTxt;
    }
  });
  $('bbhBtnAllA')?.addEventListener('click', () => {
    syncThiDuaFromDom();
    st.thiDua.forEach((r) => {
      r.xepLoai = 'A';
      if (!r.diem) r.diem = '95';
    });
    renderThiDuaTable();
  });
  $('bbhBtnAutoTdLyDo')?.addEventListener('click', () => {
    syncThiDuaFromDom();
    const byGrade = { B: [], C: [], D: [], KHAC: [] };
    (st.thiDua || []).forEach((r) => {
      const xl = String(r.xepLoai || '').trim().toUpperCase();
      if (!xl || xl === 'A') return;
      const item = r.ten + (r.ghiChu ? ` (${r.ghiChu})` : '');
      if (byGrade[xl]) byGrade[xl].push(item);
      else if (/HĐ|HD|HỘI ĐỒNG|HOI DONG/i.test(xl)) return;
      else byGrade.KHAC.push(`${r.ten} (${r.xepLoai}${r.ghiChu ? ' - ' + r.ghiChu : ''})`);
    });
    const lines = [];
    ['B', 'C', 'D'].forEach((g) => {
      if (byGrade[g].length) lines.push(`Loại ${g}: ${byGrade[g].join('; ')}.`);
    });
    if (byGrade.KHAC.length) lines.push(`Không xét: ${byGrade.KHAC.join('; ')}.`);
    if (!lines.length) {
      say('ℹ️ Hiện không có thành viên nào xếp loại B, C, D hoặc Không xét trong bảng.', false);
      return;
    }
    if ($('bbhTdLyDo')) $('bbhTdLyDo').value = lines.join('\n');
    say(`✅ Đã tự gom ${lines.length} nhóm xếp loại B, C, D vào ô lý do — bạn có thể ghi thêm lý do cụ thể.`, false);
  });
  $('bbhIncXinHd')?.addEventListener('change', () => { updateSectionLabels(); scheduleBbhAutoDraft(); });
  $('bbhTdXinHd')?.addEventListener('input', () => {
    if ($('bbhTdXinHd')?.value.trim() && $('bbhIncXinHd') && !$('bbhIncXinHd').checked) {
      $('bbhIncXinHd').checked = true;
      updateSectionLabels();
    }
  });
  $('bbhBtnAutoXinHd')?.addEventListener('click', () => {
    syncThiDuaFromDom();
    const hdItems = (st.thiDua || []).filter((r) => /HĐ|HD|HỘI ĐỒNG|HOI DONG/i.test(String((r && r.xepLoai) || '')));
    if (!hdItems.length) {
      say('ℹ️ Chưa có thành viên nào chọn Xếp loại "Xin HĐ xét" trong bảng — bạn có thể chọn trong bảng hoặc nhập trực tiếp nội dung vào ô Xin Hội đồng xét.', false);
      if ($('bbhIncXinHd')) { $('bbhIncXinHd').checked = true; updateSectionLabels(); }
      $('bbhTdXinHd')?.focus();
      return;
    }
    const lines = hdItems.map((r) => {
      const cd = r.chucdanh ? ` (${r.chucdanh})` : '';
      const diem = (r.diem && String(r.diem).trim()) ? ` · Điểm: ${String(r.diem).trim()}` : '';
      const gc = r.ghiChu ? ` — ${r.ghiChu}` : ' — Đề nghị Hội đồng xem xét xếp loại thi đua tháng';
      return `Ông/Bà ${r.ten}${cd}${diem}${gc}.`;
    });
    if ($('bbhTdXinHd')) $('bbhTdXinHd').value = lines.join('\n');
    if ($('bbhIncXinHd')) $('bbhIncXinHd').checked = true;
    updateSectionLabels();
    scheduleBbhAutoDraft();
    say(`✅ Đã tự gom ${hdItems.length} trường hợp "Xin HĐ xét" vào mục Xin Hội đồng xét!`, false);
  });
  $('bbhBtnSyncTd')?.addEventListener('click', async () => {
    syncThiDuaFromDom();
    await fetchAutoSnapshot({ applyAttendance: false, applyRoles: false, applyThiDua: true, resetGrades: false });
    say('✅ Đã cập nhật lại danh sách thành viên & ghi chú nghỉ phép/nghỉ bệnh tháng!', false);
  });
  $('bbhThiDuaBody')?.addEventListener('click', (e) => {
    const qaBtn = e.target.closest('.bbh-td-qa-open[data-qa-idx]');
    if (!qaBtn || !st.canEdit) return;
    syncThiDuaFromDom();
    qaActiveIdx = +qaBtn.dataset.qaIdx;
    const row = st.thiDua[qaActiveIdx];
    const box = $('bbhTdQuickAdj');
    if (!row || !box) return;
    const autoS = getAutoStaffByName(row.ten);
    if ($('bbhTdQaTitle')) $('bbhTdQaTitle').textContent = `⚙️ Cộng / Trừ nhanh cho: ${row.ten} (${row.chucdanh || 'NV'})`;
    if ($('bbhTdQaMeta')) {
      const parts = [];
      if (autoS) {
        parts.push(`Ngày công: ${String(autoS.workDays || 0).replace('.', ',')} ngày`);
        if (autoS.benhDays) parts.push(`Nghỉ ốm: ${String(autoS.benhDays).replace('.', ',')}n` + (autoS.prevBenhDays ? ` (tháng trước: ${String(autoS.prevBenhDays).replace('.', ',')}n)` : ''));
        if (autoS.phepDays) parts.push(`Nghỉ phép: ${String(autoS.phepDays).replace('.', ',')}n`);
        if (autoS.hocDays) parts.push(`Đi học: ${String(autoS.hocDays).replace('.', ',')}n`);
        if ((autoS.maxConsecBu || 0) >= 3 - 1e-9) parts.push(`⚠️ Nghỉ bù liên tiếp ${String(autoS.maxConsecBu).replace('.', ',')} ngày`);
        if ((autoS.dxYearTimes || 0) > 3) parts.push(`⚠️ Phép đột xuất ${autoS.dxYearTimes} lần/năm`);
      }
      parts.push(`Hiện tại: ${row.xepLoai || '—'} · ${row.diem || '—'}đ`);
      $('bbhTdQaMeta').textContent = parts.join(' | ');
    }
    box.style.display = 'block';
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('bbhTdQaClose')?.addEventListener('click', () => {
    qaActiveIdx = -1;
    if ($('bbhTdQuickAdj')) $('bbhTdQuickAdj').style.display = 'none';
  });
  $('bbhTdQuickAdj')?.addEventListener('click', (e) => {
    const b = e.target.closest('.bbh-qa-btn[data-qa]');
    if (!b || qaActiveIdx < 0 || !st.thiDua[qaActiveIdx]) return;
    syncThiDuaFromDom();
    const row = st.thiDua[qaActiveIdx];
    const kind = b.dataset.qa;
    const appendNote = (txt) => { row.ghiChu = row.ghiChu ? (row.ghiChu + '; ' + txt) : txt; };
    const curTd = parseFloat(String(row.diem || '95').replace(',', '.'));
    const baseTd = isNaN(curTd) ? 95 : curTd;

    if (kind === 'reset_auto') {
      const autoS = getAutoStaffByName(row.ten);
      const atd = autoS && autoS.autoThiDua;
      if (atd) { row.xepLoai = atd.xepLoai || 'A'; row.diem = atd.diem || ''; row.ghiChu = atd.note || ''; }
    } else if (kind === 'hoc_ngan') {
      row.xepLoai = 'A'; row.diem = '95'; appendNote('Đào tạo ngắn hạn theo nhu cầu BV (Loại A · 95đ)');
    } else if (kind === 'benh_nn') {
      row.xepLoai = 'A'; row.diem = '95'; appendNote('Nghỉ bệnh nghề nghiệp (Loại A, không hưởng TNTT)');
    } else {
      const mapDelta = {
        shcm_ok: [2, '+2đ báo cáo SHCM đạt'],
        nckh: [5, '+5đ đề tài NCKH/sáng kiến'],
        tre_gb: [-1, '-1đ trễ/vắng giao ban hoặc chào cờ'],
        no_shcm: [-5, '-5đ không báo cáo SHCM theo phân công'],
        vp_tn: [-5, '-5đ vi phạm trách nhiệm/tiết kiệm (II.2b)'],
        vp_nq: [-5, '-5đ vi phạm nội quy/quy chế CM (III.1-2)'],
        vang_sh: [-5, '-5đ vắng sinh hoạt 1 buổi (IV.1b)'],
      };
      const cfg = mapDelta[kind];
      if (!cfg) return;
      const nextTd = Math.max(0, Math.min(100, baseTd + cfg[0]));
      row.diem = String(nextTd);
      const gr = calcGradeFromScoresClient(nextTd);
      if (gr && gr.xepLoai) row.xepLoai = gr.xepLoai;
      appendNote(cfg[1]);
    }
    renderThiDuaTable();
    if ($('bbhTdQaMeta')) $('bbhTdQaMeta').textContent = `Đã cập nhật: ${row.ten} → Loại ${row.xepLoai || '—'} · ${row.diem || '—'}đ`;
  });
  $('bbhThiDuaBody')?.addEventListener('change', (e) => {
    if (e.target.classList.contains('bbh-td-xl')) {
      const tr = e.target.closest('tr[data-td-idx]');
      if (tr && /KHÔNG XÉT|KHONG XET/i.test(e.target.value || '')) {
        const dIn = tr.querySelector('.bbh-td-diem');
        if (dIn) dIn.value = '';
      }
      syncThiDuaFromDom();
      updateThiDuaSummary();
    }
  });
  $('bbhThiDuaBody')?.addEventListener('input', (e) => {
    syncThiDuaFromDom();
    if (e.target.classList.contains('bbh-td-diem')) {
      const tr = e.target.closest('tr[data-td-idx]');
      if (!tr) return;
      const i = +tr.dataset.tdIdx;
      const row = st.thiDua[i];
      if (!row) return;
      if (row.xepLoai === 'Không xét' || row.xepLoai === 'Xin HĐ xét') return;
      const gr = calcGradeFromScoresClient(row.diem);
      if (gr && gr.xepLoai) {
        row.xepLoai = gr.xepLoai;
        const sel = tr.querySelector('.bbh-td-xl');
        if (sel) sel.value = gr.xepLoai;
        updateThiDuaSummary();
      }
    }
  });

  $('bbhBtnSave')?.addEventListener('click', function () { saveCurrentMinute(this, false, false); });
  $('bbhBtnSave2')?.addEventListener('click', function () { saveCurrentMinute(this, false, false); });
  $('bbhBtnSaveNew')?.addEventListener('click', function () { saveCurrentMinute(this, false, true); });
  $('bbhBtnSaveNew2')?.addEventListener('click', function () { saveCurrentMinute(this, false, true); });
  $('bbhBtnSaveDraft')?.addEventListener('click', function () { saveCurrentMinute(this, true); });
  $('bbhBtnSaveDraft2')?.addEventListener('click', function () { saveCurrentMinute(this, true); });
  $('bbhBtnPrint')?.addEventListener('click', printCurrentMinute);
  $('bbhBtnPrint2')?.addEventListener('click', printCurrentMinute);
  $('bbhBtnWord')?.addEventListener('click', exportWordCurrentMinute);
  $('bbhBtnWord2')?.addEventListener('click', exportWordCurrentMinute);

  $('bbhBtnDel')?.addEventListener('click', async function () {
    const id = $('bbhId').value; if (!id) return;
    if (!confirm('Xóa biên bản họp khoa này khỏi Cloudflare D1?')) return;
    this.disabled = true;
    const r = await apiFetch('POST', 'bb_hop_del', { id, user: loggedUser, token: loggedToken });
    this.disabled = false;
    if (r && r.success) {
      await refreshHistoryList('');
      await resetNewMinute('', '', false);
      say('✅ ' + r.message, false);
    } else {
      say('⚠️ ' + ((r && r.message) || 'Xóa biên bản thất bại.'), true);
    }
  });

  function checkBbhHash() {
    if (/^#(bbhop|hopkhoa)\b/i.test(String(location.hash || ''))) openBienBanHopModal();
  }
  window.addEventListener('hashchange', checkBbhHash);
  setTimeout(checkBbhHash, 530);
})();

// ================= TỔNG HỢP ĐIỂM THI ĐUA CỦA NĂM (TỪ BIÊN BẢN HỌP KHOA D1 · CHUẨN NĐ 30/2020/NĐ-CP) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const fmtAvg = (v) => (v === null || v === undefined || isNaN(v)) ? '' : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  const dmySlash = (s) => {
    const v = String(s || '').trim().slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v;
  };
  const st = {
    tab: 'scores',
    year: new Date().getFullYear(),
    asOfDate: todayStr(),
    includeDeparted: false,
    data: null,
    canEdit: false,
    nckhMap: {},
    nckhMeta: null,
    period: 'year',
    customFrom: 1,
    customTo: 3,
    ye: null,
    yeCache: {},
  };
  const NCKH_LEGACY_KEY = (y) => 'kcc_ytd_nckh_v1_' + String(y || '');
  function readLegacyLocalNckh(y) {
    try {
      const o = JSON.parse(localStorage.getItem(NCKH_LEGACY_KEY(y)) || '{}');
      if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
      const cleanObj = {};
      Object.entries(o).forEach(([k, v]) => { if (v && norm(k)) cleanObj[norm(k)] = true; });
      return Object.keys(cleanObj).length ? cleanObj : null;
    } catch (e) { return null; }
  }
  function clearLegacyLocalNckh(y) {
    try { localStorage.removeItem(NCKH_LEGACY_KEY(y)); } catch (e) {}
  }
  function finalYearScore(r) {
    if (r.diemTB == null || r.isDepartedYear) return null;
    const bonus = st.nckhMap[norm(r.ten)] ? 5 : 0;
    return Math.min(100, Math.round((Number(r.diemTB) + bonus) * 100) / 100);
  }

  function say(txt, isErr) {
    const el = $('ytdMsg'); if (!el) return;
    el.style.color = isErr ? '#dc2626' : '#15803d';
    el.textContent = txt || '';
  }


  function cellScoreText(cell) {
    if (!cell) return '';
    if (cell.score !== null && cell.score !== undefined) return String(cell.score);
    if (cell.xepLoai && !['A', 'B', 'C', 'D'].includes(cell.xepLoai.toUpperCase())) return cell.xepLoai;
    return cell.diemRaw || '';
  }

  function cellScoreClass(cell) {
    if (!cell) return '';
    if (cell.score !== null && cell.score !== undefined) {
      if (cell.score < 90) return 'c-low';
      if (cell.score <= 94) return 'c-warn';
      return '';
    }
    if (cell.xepLoai && !['A', 'B', 'C', 'D'].includes(cell.xepLoai.toUpperCase())) return 'c-gray';
    return '';
  }

  function cellGradeClass(xl) {
    const u = String(xl || '').trim().toUpperCase();
    if (u === 'A') return 'c-a';
    if (u === 'B') return 'c-b';
    if (u === 'C') return 'c-c';
    if (u === 'D') return 'c-d';
    if (u) return 'c-gray';
    return '';
  }

  function monthsRangeLabel(ms) {
    if (!ms || !ms.length) return 'chưa có biên bản';
    const sorted = [...ms].sort((a, b) => a - b);
    const p2 = (n) => String(n).padStart(2, '0');
    if (sorted.length === 1) return `tháng ${p2(sorted[0])}/${st.year}`;
    return `tháng ${p2(sorted[0])}–${p2(sorted[sorted.length - 1])}/${st.year} (${sorted.length} tháng có biên bản)`;
  }

  const YE_XL_OPTS = [
    'Hoàn thành xuất sắc nhiệm vụ',
    'Hoàn thành tốt nhiệm vụ',
    'Hoàn thành nhiệm vụ',
    'Không hoàn thành nhiệm vụ',
    'Không xét kỳ này',
    'Không xét cuối năm',
    'Xin HĐ xét',
  ];
  const YE_DH_OPTS = [
    'Chiến sĩ thi đua thành phố',
    'Bằng khen Chủ tịch UBND TP',
    'Chiến sĩ thi đua cơ sở',
    'Giấy khen Giám đốc Sở Y tế',
    'Lao động tiên tiến',
    'Biểu dương cấp khoa',
    'Không đề nghị',
  ];
  const normYeDanhHieu = (v) => {
    const s = String(v || '').trim();
    return s === 'Giấy khen' ? 'Giấy khen Giám đốc Sở Y tế' : s;
  };

  const YE_ABC_OPTS = ['A', 'B', 'C', 'D', 'K.xét', 'Xin HĐ xét', ''];
  const YE_ABC_KY_OPTS = ['12T', '6T', ''];
  function getYeAbcColLabel(pMeta, htmlBr) {
    if (pMeta && pMeta.isFullYear) return htmlBr ? 'XL A/B/C<br>(12T/6T)' : 'XL A/B/C (12T/6T)';
    const cnt = (pMeta && pMeta.count) || 12;
    return htmlBr ? `XL A/B/C<br>(${cnt}T)` : `XL A/B/C (${cnt}T)`;
  }
  function getYeAbcScopeShort(pMeta) {
    if (pMeta && pMeta.isFullYear) return '12T/6T';
    return `${(pMeta && pMeta.count) || 12}T`;
  }
  function fmtYeAbcText(r, pMeta, emptyBlank) {
    const v = String((r && r.xepLoaiABC) || '').trim();
    if (!v) return emptyBlank ? '' : '—';
    const ky = String((r && r.xepLoaiABCKy) || '').trim();
    if (['A', 'B', 'C', 'D'].includes(v) && pMeta && pMeta.isFullYear && (ky === '12T' || ky === '6T')) {
      return `${v} (${ky})`;
    }
    return v;
  }
  function yeAbcCls(v) {
    const u = String(v || '').trim().toUpperCase();
    if (u === 'A') return 'abc-a';
    if (u === 'B') return 'abc-b';
    if (u === 'C') return 'abc-c';
    if (u === 'D') return 'abc-d';
    if (u === 'K.XÉT' || u === 'K.XET') return 'abc-na';
    if (/HĐ|HD|HỘI ĐỒNG|HOI DONG/.test(u)) return 'abc-hd';
    return '';
  }
  function calcYeAbcFromScore(score, has3ConsecCD) {
    if (score === null || score === undefined || String(score).trim() === '') return '';
    const td = parseFloat(String(score).replace(',', '.'));
    if (!Number.isFinite(td)) return '';
    const clampedTd = Math.max(0, Math.min(100, td));
    let abc = clampedTd >= 91 ? 'A' : (clampedTd >= 81 ? 'B' : (clampedTd >= 71 ? 'C' : 'D'));
    if (has3ConsecCD && (abc === 'A' || abc === 'B')) abc = 'C';
    return abc;
  }
  const PERIOD_PRESETS = [
    { key: 'q1',   mFrom: 1,  mTo: 3,  btn: '3T · Quý I (T1–T3)',  shortName: 'Quý I (3 tháng: T1–T3)',  label: 'Quý I (3 tháng: T1–T3)',  upper: 'QUÝ I (3 THÁNG)',  soTag: 'BXQ1',  fileTag: 'Quy1_3Thang' },
    { key: 'q2',   mFrom: 4,  mTo: 6,  btn: '3T · Quý II (T4–T6)', shortName: 'Quý II (3 tháng: T4–T6)', label: 'Quý II (3 tháng: T4–T6)', upper: 'QUÝ II (3 THÁNG)', soTag: 'BXQ2',  fileTag: 'Quy2_3Thang' },
    { key: 'q3',   mFrom: 7,  mTo: 9,  btn: '3T · Quý III (T7–T9)',shortName: 'Quý III (3 tháng: T7–T9)',label: 'Quý III (3 tháng: T7–T9)',upper: 'QUÝ III (3 THÁNG)',soTag: 'BXQ3',  fileTag: 'Quy3_3Thang' },
    { key: 'q4',   mFrom: 10, mTo: 12, btn: '3T · Quý IV (T10–T12)',shortName: 'Quý IV (3 tháng: T10–T12)',label: 'Quý IV (3 tháng: T10–T12)',upper: 'QUÝ IV (3 THÁNG)',soTag: 'BXQ4',  fileTag: 'Quy4_3Thang' },
    { key: 'h1',   mFrom: 1,  mTo: 6,  btn: '6T đầu năm (T1–T6)',  shortName: '6 tháng đầu năm (T1–T6)', label: '6 tháng đầu năm (T1–T6)', upper: '6 THÁNG ĐẦU NĂM',  soTag: 'BX6T1', fileTag: '6ThangDauNam' },
    { key: 'h2',   mFrom: 7,  mTo: 12, btn: '6T cuối năm (T7–T12)',shortName: '6 tháng cuối năm (T7–T12)',label: '6 tháng cuối năm (T7–T12)',upper: '6 THÁNG CUỐI NĂM', soTag: 'BX6T2', fileTag: '6ThangCuoiNam' },
    { key: 'm9',   mFrom: 1,  mTo: 9,  btn: '9T đầu năm (T1–T9)',  shortName: '9 tháng đầu năm (T1–T9)', label: '9 tháng đầu năm (T1–T9)', upper: '9 THÁNG ĐẦU NĂM',  soTag: 'BX9T',  fileTag: '9ThangDauNam' },
    { key: 'year', mFrom: 1,  mTo: 12, btn: '🏆 Cả năm (T1–T12)',  shortName: 'Cuối năm (12 tháng)',     label: 'cuối năm',                upper: 'CUỐI NĂM',         soTag: 'BXCN',  fileTag: 'CuoiNam' },
  ];

  function canonicalPeriodBase(rawBase, mFrom, mTo) {
    const s = String(rawBase || '').trim().toLowerCase();
    const hit = PERIOD_PRESETS.find((x) => x.key === s);
    if (hit) return hit.key;
    const cm = s.match(/^m(\d{1,2})_(\d{1,2})$/);
    let f = cm ? parseInt(cm[1], 10) : parseInt(mFrom, 10);
    let t = cm ? parseInt(cm[2], 10) : parseInt(mTo, 10);
    if (f >= 1 && f <= 12 && t >= 1 && t <= 12) {
      if (f > t) { const tmp = f; f = t; t = tmp; }
      const pre = PERIOD_PRESETS.find((x) => x.mFrom === f && x.mTo === t);
      return pre ? pre.key : `m${f}_${t}`;
    }
    return 'year';
  }

  function canonicalPeriodKey(rawKey, mFrom, mTo) {
    const s = String(rawKey || '').trim().toLowerCase();
    const vm = s.match(/^([a-z0-9_]+?)__v([a-z0-9]{3,14})$/);
    if (vm) return canonicalPeriodBase(vm[1], mFrom, mTo) + '__v' + vm[2];
    return canonicalPeriodBase(s, mFrom, mTo);
  }

  function getPeriodMeta(periodKey) {
    const pk = canonicalPeriodKey(periodKey);
    const vm = pk.match(/^([a-z0-9_]+?)__v([a-z0-9]{3,14})$/);
    const baseKey = vm ? vm[1] : pk;
    const isCopy = !!vm;
    const pre = PERIOD_PRESETS.find((x) => x.key === baseKey);
    if (pre) {
      return Object.assign({}, pre, {
        key: pk, baseKey, isCopy,
        count: pre.mTo - pre.mFrom + 1,
        isFullYear: baseKey === 'year',
        btn: isCopy ? `${pre.btn.replace(/^🏆\s*/, '')} (bản lưu)` : pre.btn,
      });
    }
    const cm = baseKey.match(/^m(\d{1,2})_(\d{1,2})$/);
    const mFrom = cm ? parseInt(cm[1], 10) : 1;
    const mTo = cm ? parseInt(cm[2], 10) : 12;
    const count = Math.max(1, mTo - mFrom + 1);
    const rng = mFrom === mTo ? `T${mFrom}` : `T${mFrom}–T${mTo}`;
    return {
      key: pk, baseKey, isCopy,
      mFrom, mTo, count,
      isFullYear: false,
      btn: isCopy ? `${count}T (${rng} · bản lưu)` : `${count}T (${rng})`,
      shortName: `${count} tháng (${rng})`,
      label: `${count} tháng (${rng})`,
      upper: `${count} THÁNG (${rng})`,
      soTag: `BX${count}T`,
      fileTag: `${count}Thang_T${mFrom}_T${mTo}`,
    };
  }

  function getSavedPeriodBbMap(d) {
    const map = {};
    if (d && d.periodBbs && typeof d.periodBbs === 'object') Object.assign(map, d.periodBbs);
    if (d && d.yearBb && typeof d.yearBb === 'object' && !map.year) map.year = d.yearBb;
    return map;
  }

  function computePeriodRowStats(r, pMeta) {
    let cntScore = 0, cntMaternity = 0, cntMaternityScored = 0, sumScore = 0, cntA = 0, cntB = 0, cntC = 0, cntD = 0;
    let consecCD = 0, maxConsecCD = 0;
    const monthVals = {};
    for (let m = pMeta.mFrom; m <= pMeta.mTo; m++) {
      const cell = r.months && r.months[m];
      if (!cell) { consecCD = 0; continue; }
      monthVals[m] = cell;
      const hasNum = cell.score !== null && cell.score !== undefined;
      const mTxt = norm([cell.xepLoai, cell.lyDo, cell.ghiChu, cell.diemRaw].join(' '));
      const isMat = /thai\s*san|hau\s*san|\bts\b/.test(mTxt);
      if (hasNum) {
        cntScore++;
        sumScore += Number(cell.score);
        if (isMat) cntMaternityScored++;
      } else if (isMat) {
        // Khoản 5 Điều 4 NĐ 368/2026/NĐ-CP: Thời gian nghỉ thai sản vẫn được tính là thời gian công tác xét thi đua, khen thưởng
        cntMaternity++;
      }
      const xlUp = String(cell.xepLoai || '').trim().toUpperCase();
      if (xlUp === 'A') { cntA++; consecCD = 0; }
      else if (xlUp === 'B') { cntB++; consecCD = 0; }
      else if (xlUp === 'C') { cntC++; consecCD++; if (consecCD > maxConsecCD) maxConsecCD = consecCD; }
      else if (xlUp === 'D') { cntD++; consecCD++; if (consecCD > maxConsecCD) maxConsecCD = consecCD; }
      else { consecCD = 0; }
    }
    const effWorkMonths = cntScore + cntMaternity;
    const totalMaternity = cntMaternity + cntMaternityScored;
    const diemTB = cntScore > 0 ? Math.round((sumScore / cntScore) * 100) / 100 : null;
    const nckh = pMeta.isFullYear && !r.isDepartedYear && !!st.nckhMap[norm(r.ten)];
    const finalScore = (diemTB !== null && !r.isDepartedYear) ? Math.min(100, Math.round((diemTB + (nckh ? 5 : 0)) * 100) / 100) : null;
    const minReq = pMeta.isFullYear ? 6 : (pMeta.count === 3 ? 2 : (pMeta.count === 6 ? 4 : (pMeta.count === 9 ? 6 : Math.max(1, Math.ceil(pMeta.count * 0.6)))));
    const fullReq = pMeta.isFullYear ? 10 : Math.max(minReq, pMeta.count - (pMeta.count >= 6 ? 1 : 0));
    const xetMuc = r.isDepartedYear
      ? (pMeta.isFullYear ? (r.xetNamMuc || 'Không xét cuối năm') : ('Không xét (' + (r.departedReason || 'Đã nghỉ') + ')'))
      : (pMeta.isFullYear
          ? (effWorkMonths >= 10 ? (totalMaternity > 0 ? `Xét cả năm (${totalMaternity}T thai sản)` : 'Xét cả năm') : (effWorkMonths >= 6 ? (totalMaternity > 0 ? `Xét 6T (${totalMaternity}T thai sản)` : 'Xét 6 tháng') : 'Chưa đủ 6 tháng'))
          : (effWorkMonths >= minReq ? `Đủ xét ${pMeta.count}T (${effWorkMonths}/${pMeta.count}T)` : `Chưa đủ tháng (${effWorkMonths}/${pMeta.count}T)`));
    return {
      cntScore, cntMaternity, cntMaternityScored, totalMaternity, effWorkMonths, diemTB, nckh, finalScore,
      cntA, cntB, cntC, cntD,
      has3ConsecCD: maxConsecCD >= 3,
      minReq, fullReq, xetMuc, monthVals,
    };
  }

  function suggestPeriodRating(r, pStats, pMeta) {
    const noRateLbl = pMeta.isFullYear ? 'Không xét cuối năm' : 'Không xét kỳ này';
    if (r.isDepartedYear) {
      return { xl: noRateLbl, dh: 'Không đề nghị', abc: 'K.xét', abcKy: '', note: r.departedReason || 'Đã nghỉ việc / chuyển công tác' };
    }
    const fScore = pStats.finalScore;
    const cnt = pStats.effWorkMonths || pStats.cntScore || 0;
    const prevMonthsInRange = (r.prevDeptInfo && Array.isArray(r.prevDeptInfo.monthsFromPrev))
      ? r.prevDeptInfo.monthsFromPrev.filter((m) => m >= pMeta.mFrom && m <= pMeta.mTo)
      : [];
    const prevTxt = (r.prevDeptInfo && (pMeta.isFullYear || prevMonthsInRange.length > 0))
      ? (`Chuyển từ ${r.prevDeptInfo.khoa}` + (r.prevDeptInfo.phepDaNghi && pMeta.isFullYear ? ` (phép khoa cũ: ${r.prevDeptInfo.phepDaNghi} ngày)` : '') + (prevMonthsInRange.length ? ` · điểm T${prevMonthsInRange.join(',T')}` : ''))
      : '';
    const matTxt = (pStats.totalMaternity || 0) > 0 ? `Nghỉ thai sản ${pStats.totalMaternity} tháng (tính thời gian công tác theo Đ.4.5 NĐ 368/2026)` : '';
    const baseNote = [prevTxt, matTxt].filter(Boolean).join('; ');
    if (cnt < pStats.minReq) {
      const reason = pMeta.isFullYear ? 'Chưa đủ 6 tháng công tác/chấm điểm trong năm' : `Chưa đủ ${pStats.minReq} tháng chấm điểm trong kỳ ${pMeta.shortName}`;
      return { xl: noRateLbl, dh: 'Không đề nghị', abc: 'K.xét', abcKy: '', note: [baseNote, reason].filter(Boolean).join('; ') };
    }
    // Trường hợp đủ số tháng công tác nhờ nghỉ thai sản nhưng chưa có tháng nào có điểm số -> Xin HĐ xét (tránh rơi nhầm KHTNV)
    if (fScore === null) {
      const reason = (pStats.totalMaternity || 0) > 0
        ? 'Các tháng trong kỳ nghỉ thai sản chưa có điểm số — đề nghị Hội đồng TĐKT xem xét theo Đ.4.5 NĐ 368/2026'
        : 'Chưa có điểm số các tháng trong kỳ — đề nghị Hội đồng xem xét';
      return { xl: 'Xin HĐ xét', dh: 'Không đề nghị', abc: 'Xin HĐ xét', abcKy: '', note: [baseNote, reason].filter(Boolean).join('; ') };
    }
    if (pStats.has3ConsecCD) {
      const abcCap = calcYeAbcFromScore(fScore, true) || 'C';
      const abcKy3 = pMeta.isFullYear ? (cnt >= 10 ? '12T' : (cnt >= 6 ? '6T' : '')) : (pMeta.count === 6 ? '6T' : `${pMeta.count}T`);
      return { xl: 'Hoàn thành nhiệm vụ', dh: 'Không đề nghị', abc: abcCap, abcKy: abcKy3, note: [baseNote, 'Có 3 tháng liên tiếp loại C/D'].filter(Boolean).join('; ') };
    }
    const hasCD = (pStats.cntC || 0) > 0 || (pStats.cntD || 0) > 0;
    const abc = calcYeAbcFromScore(fScore, false) || '';
    const abcKy = pMeta.isFullYear ? (cnt >= 10 ? '12T' : (cnt >= 6 ? '6T' : '')) : (pMeta.count === 6 ? '6T' : `${pMeta.count}T`);
    if (fScore >= 95 && cnt >= pStats.fullReq && !hasCD && (pStats.cntB || 0) === 0) {
      // Điều 7.1a Quy chế TĐKT BV Phổi 2026 & Điều 23.1a Luật 06/2026/QH16: HTXSNV đủ chuẩn CSTĐCS (không tính vào trần 10% sáng kiến)
      const dh = pMeta.isFullYear ? 'Chiến sĩ thi đua cơ sở' : 'Biểu dương cấp khoa';
      return { xl: 'Hoàn thành xuất sắc nhiệm vụ', dh, abc, abcKy, note: baseNote };
    }
    if (fScore >= 85) {
      // Điều 6 Quy chế TĐKT BV Phổi 2026 & Điều 10 QĐ 127/2026: đạt HTTNV trở lên (đủ điều kiện xét năm, gồm cả thời gian nghỉ thai sản) -> LĐTT
      const dh = pMeta.isFullYear ? 'Lao động tiên tiến' : 'Không đề nghị';
      return { xl: 'Hoàn thành tốt nhiệm vụ', dh, abc, abcKy, note: baseNote };
    }
    if (fScore >= 70) {
      return { xl: 'Hoàn thành nhiệm vụ', dh: 'Không đề nghị', abc, abcKy, note: baseNote };
    }
    return { xl: 'Không hoàn thành nhiệm vụ', dh: 'Không đề nghị', abc, abcKy, note: baseNote };
  }

  const YE_COL_STORAGE_KEY = 'bbh_ye_hidden_cols_v1';
  const YE_VALID_COL_KEYS = new Set(['chucdanh', 'months', 'diemTB', 'nckh', 'diemNam', 'soThangA', 'xepLoaiABC', 'xepLoai', 'danhHieu', 'ghiChu']);
  function normYeHiddenCols(obj) {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      Object.keys(obj).forEach((k) => { if (YE_VALID_COL_KEYS.has(k) && obj[k]) out[k] = true; });
    }
    return out;
  }
  function loadDefaultYeHiddenCols() {
    try { return normYeHiddenCols(JSON.parse(localStorage.getItem(YE_COL_STORAGE_KEY) || '{}')); } catch (e) { return {}; }
  }
  function saveDefaultYeHiddenCols(obj) {
    try { localStorage.setItem(YE_COL_STORAGE_KEY, JSON.stringify(normYeHiddenCols(obj))); } catch (e) {}
  }
  function isYeColOn(ye, key) {
    return !(ye && ye.hiddenCols && ye.hiddenCols[key]);
  }
  function getYeToggleableCols(pMeta) {
    const showMonthCols = !pMeta.isFullYear && pMeta.count <= 6;
    const cols = [
      { key: 'chucdanh', label: 'Chức vụ' },
      { key: 'months', label: showMonthCols ? `Các tháng (T${pMeta.mFrom}–T${pMeta.mTo})` : 'Số tháng' },
      { key: 'diemTB', label: 'Đ.TB' },
    ];
    if (pMeta.isFullYear) {
      cols.push({ key: 'nckh', label: '+NCKH' });
      cols.push({ key: 'diemNam', label: 'Đ.Năm' });
    } else if (!showMonthCols) {
      cols.push({ key: 'diemNam', label: 'Đ.Kỳ' });
    }
    cols.push(
      { key: 'soThangA', label: 'Th.A' },
      { key: 'xepLoaiABC', label: getYeAbcColLabel(pMeta, false) },
      { key: 'xepLoai', label: pMeta.isFullYear ? 'Xếp loại cuối năm' : 'Xếp loại kỳ' },
      { key: 'danhHieu', label: 'Danh hiệu / Đề nghị' },
      { key: 'ghiChu', label: 'Ghi chú' },
    );
    return cols;
  }

  // Căn cứ pháp lý TĐKT có hiệu lực tại ngày lập văn bản (ghi theo Phụ lục I NĐ 30/2020: Luật không ghi số hiệu)
  function tdktPhapLy(isoDate) {
    const d = /^\d{4}-\d{2}-\d{2}/.test(String(isoDate || '')) ? String(isoDate).slice(0, 10) : todayStr();
    const out = ['Căn cứ Luật Thi đua, khen thưởng ngày 15 tháng 6 năm 2022;'];
    if (d >= '2026-10-01') {
      out.push('Căn cứ Luật sửa đổi, bổ sung một số điều của Luật Thi đua, khen thưởng ngày 23 tháng 4 năm 2026;');
      out.push('Căn cứ Nghị định số 368/2026/NĐ-CP ngày 25 tháng 9 năm 2026 của Chính phủ quy định chi tiết một số điều và biện pháp để tổ chức, hướng dẫn thi hành Luật Thi đua, khen thưởng;');
    } else {
      out.push('Căn cứ Nghị định số 152/2025/NĐ-CP ngày 14 tháng 6 năm 2025 của Chính phủ quy định về phân cấp, phân quyền trong lĩnh vực thi đua, khen thưởng; quy định chi tiết và hướng dẫn thi hành một số điều của Luật Thi đua, khen thưởng;');
    }
    out.push(d >= '2026-12-09'
      ? 'Căn cứ Quyết định số 127/2026/QĐ-UBND ngày 23 tháng 11 năm 2026 của Ủy ban nhân dân thành phố Đồng Nai ban hành Quy chế về công tác thi đua, khen thưởng trên địa bàn thành phố Đồng Nai;'
      : 'Căn cứ Quyết định số 22/2024/QĐ-UBND ngày 06 tháng 6 năm 2024 của Ủy ban nhân dân tỉnh Đồng Nai ban hành Quy chế về công tác thi đua, khen thưởng trên địa bàn tỉnh Đồng Nai;');
    return out;
  }
  window.tdktPhapLy = tdktPhapLy;

  function defaultYeCanCuText(year, pMeta, ngayHop) {
    const { orgParent, orgUnit } = getOrgCfg();
    const orgP = typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(orgParent) : orgParent;
    const orgU = typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(orgUnit) : orgUnit;
    const y = year || new Date().getFullYear();
    const perTxt = (pMeta && !pMeta.isFullYear) ? `${pMeta.label} năm ${y}` : `năm ${y}`;
    return [
      ...tdktPhapLy(ngayHop || `${y}-${String((pMeta && pMeta.mTo) || 12).padStart(2, '0')}-28`),
      `Căn cứ Quyết định số 1504/QĐ-SYT của Sở Y tế và Quy chế công tác thi đua, khen thưởng năm ${y} của ${orgP};`,
      `Căn cứ kết quả tổng hợp điểm thi đua các tháng ${perTxt} của ${orgU}.`,
    ].join('\n');
  }

  function ensureYearEndModel(forceAutoSuggest) {
    const d = st.data;
    if (!d) return null;
    const pMeta = getPeriodMeta(st.period);
    const pk = pMeta.key;
    const savedMap = getSavedPeriodBbMap(d);
    const saved = (!forceAutoSuggest && savedMap[pk] && Number(savedMap[pk].year) === Number(d.year)) ? savedMap[pk] : null;
    const savedByNk = {};
    if (saved && Array.isArray(saved.rows)) {
      saved.rows.forEach((x) => { if (x && x.ten) savedByNk[norm(x.ten)] = x; });
    }

    const allRows = d.rows || [];
    // Với kỳ ngắn (< 12 tháng), chỉ lấy nhân sự có dữ liệu trong khoảng tháng hoặc nhân sự còn đang công tác
    const scopedRows = pMeta.isFullYear
      ? allRows
      : allRows.filter((r) => {
          for (let m = pMeta.mFrom; m <= pMeta.mTo; m++) {
            if (r.months && r.months[m]) return true;
          }
          return !r.isDepartedYear;
        });

    const activeCnt = scopedRows.filter((r) => !r.isDepartedYear).length;
    const defMonthStr = String(pMeta.mTo).padStart(2, '0');
    const cached = (!forceAutoSuggest && st.yeCache && st.yeCache[pk] && Number(st.yeCache[pk].year) === Number(d.year)) ? st.yeCache[pk] : null;
    const perPhrase = pMeta.isFullYear ? `năm ${d.year}` : `${pMeta.label} năm ${d.year}`;

    const keptHiddenCols = (st.yeCache && st.yeCache[pk] && st.yeCache[pk].hiddenCols && typeof st.yeCache[pk].hiddenCols === 'object')
      ? normYeHiddenCols(st.yeCache[pk].hiddenCols)
      : ((saved && saved.hiddenCols && typeof saved.hiddenCols === 'object')
          ? normYeHiddenCols(saved.hiddenCols)
          : loadDefaultYeHiddenCols());
    const base = cached || {
      year: d.year,
      period: pk,
      mFrom: pMeta.mFrom,
      mTo: pMeta.mTo,
      periodLabel: pMeta.shortName,
      showSoBb: saved ? (saved.showSoBb !== false) : true,
      soBb: (saved && saved.soBb) || '……/BB-KCC',
      ngayHop: (saved && saved.ngayHop) || `${d.year}-${defMonthStr}-28`,
      gioBd: (saved && saved.gioBd) || '14:00',
      gioKt: (saved && saved.gioKt) || '16:30',
      diaDiem: (saved && saved.diaDiem) || 'Phòng giao ban Khoa Cấp cứu - Hồi sức tích cực - Chống độc, Bệnh viện Phổi thành phố Đồng Nai.',
      tieuDe: (saved && saved.tieuDe) || (pMeta.isFullYear
        ? `Về việc họp bình xét thi đua, đánh giá xếp loại viên chức, người lao động năm ${d.year}`
        : `Về việc họp sơ kết, bình xét thi đua ${pMeta.label} năm ${d.year}`),
      tong: saved && saved.tong != null ? saved.tong : activeCnt,
      coMat: saved && saved.coMat != null ? saved.coMat : activeCnt,
      vang: saved && saved.vang != null ? saved.vang : 0,
      vangChiTiet: (saved && saved.vangChiTiet) || '',
      chuTri: (saved && saved.chuTri) || d.chairName || '',
      chuTriCv: (saved && saved.chuTriCv) || 'Phụ trách khoa',
      thuKy: (saved && saved.thuKy) || d.secName || '',
      thuKyCv: (saved && saved.thuKyCv) || 'Điều dưỡng phụ trách',
      incCanCu: saved ? (saved.incCanCu !== false) : true,
      canCuText: (saved && typeof saved.canCuText === 'string' && saved.canCuText.trim()) ? saved.canCuText : defaultYeCanCuText(d.year, pMeta, saved && saved.ngayHop),
      incVote: saved ? (saved.incVote !== false) : pMeta.isFullYear,
      voteYes: (saved && saved.voteYes != null) ? saved.voteYes : activeCnt,
      voteTotal: (saved && saved.voteTotal != null) ? saved.voteTotal : activeCnt,
      s1TongKet: (saved && saved.s1TongKet) || `- Trong ${perPhrase}, tập thể khoa hoàn thành tốt các chỉ tiêu chuyên môn cấp cứu, hồi sức, điều trị người bệnh, thực hiện nghiêm quy chế chuyên môn, kiểm soát nhiễm khuẩn và an toàn người bệnh.\n- Các tháng trong kỳ đã tổ chức họp khoa, bình xét thi đua công khai, dân chủ theo Bảng điểm thi đua của Bệnh viện.`,
      incOpinions: saved ? (saved.incOpinions !== false) : true,
      s3YKien: (saved && saved.s3YKien) || `- Tập thể viên chức, người lao động khoa thống nhất với bảng tổng hợp điểm thi đua ${perPhrase} (bao gồm điểm chuyển từ khoa cũ đối với nhân sự chuyển khoa đến${pMeta.isFullYear ? ' và điểm cộng NCKH/sáng kiến' : ''}).\n- Nhất trí kết quả bình xét, xếp loại chất lượng ${perPhrase}.`,
      incXinHd: (saved && typeof saved.incXinHd === 'boolean') ? saved.incXinHd : !!String((saved && saved.sXinHd) || '').trim(),
      sXinHd: (saved && saved.sXinHd) || '',
      s4KetLuan: (saved && saved.s4KetLuan) || `- Thống nhất thông qua kết quả bình xét thi đua ${perPhrase} và gửi Phòng Tổ chức hành chính, Hội đồng Thi đua - Khen thưởng Bệnh viện xem xét, tổng hợp.`,
      showNoiNhan: saved ? (saved.showNoiNhan !== false) : true,
      noiNhan: (saved && saved.noiNhan) || 'Ban Giám đốc (để báo cáo);\nHội đồng Thi đua - Khen thưởng Bệnh viện;\nLưu: Khoa CC-HSTC-CĐ.',
      hiddenCols: keptHiddenCols,
      s2TomTat: (saved && typeof saved.s2TomTat === 'string') ? saved.s2TomTat : '',
      s2TomTatCustom: !!(saved && saved.s2TomTatCustom),
      updatedAt: (saved && saved.updatedAt) || '',
      updatedBy: (saved && saved.updatedBy) || '',
      rows: [],
    };

    if (forceAutoSuggest) base.removedNks = [];
    else if (!Array.isArray(base.removedNks)) base.removedNks = [];
    const removedSet = new Set(base.removedNks.map((k) => norm(k)).filter(Boolean));
    const keepSrc = forceAutoSuggest ? null : (cached || saved);
    const keepSet = keepSrc && Array.isArray(keepSrc.rows) && keepSrc.rows.length
      ? new Set(keepSrc.rows.map((x) => norm(x.ten))) : null;
    const curRowByNk = {};
    if (!forceAutoSuggest && Array.isArray(base.rows)) {
      base.rows.forEach((x) => { if (x && x.ten) curRowByNk[norm(x.ten)] = x; });
    }
    const visibleScopedRows = scopedRows.filter((r) => {
      const nk = norm(r.ten);
      if (removedSet.has(nk)) return false;
      if (keepSet && !keepSet.has(nk)) return false;
      return true;
    });
    base.rows = visibleScopedRows.map((r) => {
      const nk = norm(r.ten);
      const ps = computePeriodRowStats(r, pMeta);
      const sug = suggestPeriodRating(r, ps, pMeta);
      const prev = (!forceAutoSuggest && (curRowByNk[nk] || savedByNk[nk])) || null;
      return {
        ten: r.ten,
        chucdanh: r.chucdanh || '',
        soThangCoDiem: ps.cntScore,
        diemTB: ps.diemTB != null ? fmtAvg(ps.diemTB) : '',
        nckh: ps.nckh,
        diemNam: r.isDepartedYear ? 'K.xét' : (ps.finalScore != null ? fmtAvg(ps.finalScore) : ''),
        _numFinal: (!r.isDepartedYear && ps.finalScore != null) ? ps.finalScore : -1,
        _monthVals: ps.monthVals,
        soThangA: ps.cntA,
        _autoAbc: sug.abc,
        _autoAbcKy: sug.abcKy,
        _has3ConsecCD: !!ps.has3ConsecCD,
        _isDeparted: !!r.isDepartedYear,
        _underMinReq: (ps.effWorkMonths || ps.cntScore) < ps.minReq,
        _cntMaternity: ps.totalMaternity || 0,
        xepLoaiABC: (prev && prev.xepLoaiABC !== undefined) ? String(prev.xepLoaiABC) : sug.abc,
        xepLoaiABCKy: (prev && prev.xepLoaiABCKy !== undefined) ? String(prev.xepLoaiABCKy) : sug.abcKy,
        xetNamMuc: ps.xetMuc,
        xepLoaiNam: (prev && prev.xepLoaiNam) || sug.xl,
        danhHieu: normYeDanhHieu((prev && prev.danhHieu) || sug.dh),
        ghiChu: (prev && prev.ghiChu !== undefined) ? prev.ghiChu : sug.note,
      };
    });

    // Tự giữ trần <= 20% HTXSNV & áp dụng tiêu chuẩn CSTĐCS 2026 (Điều 23 Luật 06/2026, Điều 5 NĐ 368/2026, Điều 7 QC BV Phổi)
    if (forceAutoSuggest || !saved) {
      const goodOrAbove = base.rows.filter((x) => x.xepLoaiNam === 'Hoàn thành xuất sắc nhiệm vụ' || x.xepLoaiNam === 'Hoàn thành tốt nhiệm vụ');
      const maxXs = Math.floor(goodOrAbove.length * 0.2);
      const xsList = base.rows
        .filter((x) => x.xepLoaiNam === 'Hoàn thành xuất sắc nhiệm vụ')
        .sort((a, b) => (b._numFinal - a._numFinal) || ((b.nckh ? 1 : 0) - (a.nckh ? 1 : 0)) || (b.soThangA - a.soThangA));
      if (xsList.length > maxXs) {
        xsList.slice(maxXs).forEach((x) => {
          x.xepLoaiNam = 'Hoàn thành tốt nhiệm vụ';
          if (x.danhHieu === 'Chiến sĩ thi đua cơ sở') x.danhHieu = 'Lao động tiên tiến';
          else if (x.danhHieu === 'Biểu dương cấp khoa') x.danhHieu = 'Không đề nghị';
          const capNote = `Điều chỉnh HTTNV theo trần 20% HTXSNV (tối đa ${maxXs}/${goodOrAbove.length} người)`;
          x.ghiChu = x.ghiChu ? (x.ghiChu.includes('trần 20%') ? x.ghiChu : `${x.ghiChu}; ${capNote}`) : capNote;
        });
      }
      // Kỳ cả năm: xét thêm diện CSTĐCS theo điểm b, c Điều 7 (LĐTT + sáng kiến/NCKH) trong trần <= 10% tổng số LĐTT (làm tròn xuống theo QĐ 127/2026)
      if (pMeta.isFullYear) {
        const ldttExclXs = base.rows.filter((x) =>
          !x._underMinReq && x.xepLoaiNam === 'Hoàn thành tốt nhiệm vụ'
        );
        const maxCstdSk = Math.floor(ldttExclXs.length * 0.1);
        if (maxCstdSk > 0) {
          const skCands = ldttExclXs
            .filter((x) => x.nckh)
            .sort((a, b) => (b._numFinal - a._numFinal) || (b.soThangA - a.soThangA));
          skCands.slice(0, maxCstdSk).forEach((x) => {
            x.danhHieu = 'Chiến sĩ thi đua cơ sở';
            const skNote = `CSTĐCS diện sáng kiến/NCKH (Đ.7.1b,c · trần ≤10% trên ${ldttExclXs.length} LĐTT đã trừ HTXSNV: tối đa ${maxCstdSk})`;
            x.ghiChu = x.ghiChu ? (x.ghiChu.includes('Đ.7.1b,c') ? x.ghiChu : `${x.ghiChu}; ${skNote}`) : skNote;
          });
        }
      }
    }
    base.period = pk;
    base.mFrom = pMeta.mFrom;
    base.mTo = pMeta.mTo;
    base.periodLabel = pMeta.shortName;
    if (forceAutoSuggest) {
      base.s2TomTatCustom = false;
      base.s2TomTat = buildYeAutoSummaryText(base, pMeta);
    } else if (!base.s2TomTatCustom) {
      base.s2TomTat = buildYeAutoSummaryText(base, pMeta);
    }
    st.ye = base;
    st.yeCache[pk] = base;
    return base;
  }

  function summarizeYearEndRows(yeRows, pMeta) {
    const cXl = {}, cDh = {}, cAbc = {};
    let cntXs = 0, cntGoodPlus = 0, cntRated = 0, cnt12T = 0, cnt6T = 0;
    let cntLdttPool = 0, cntCstdTotal = 0, cntCstdXs = 0, cntCstdSk = 0;
    const LDTT_CORE = new Set(['Lao động tiên tiến', 'Chiến sĩ thi đua cơ sở', 'Bằng khen Chủ tịch UBND TP', 'Chiến sĩ thi đua thành phố']);
    const CSTD_EQUIV = new Set(['Chiến sĩ thi đua cơ sở', 'Bằng khen Chủ tịch UBND TP', 'Chiến sĩ thi đua thành phố']);
    (yeRows || []).forEach((r) => {
      const xl = String(r.xepLoaiNam || '').trim();
      const dh = normYeDanhHieu(r.danhHieu);
      const abc = String(r.xepLoaiABC || '').trim();
      const ky = String(r.xepLoaiABCKy || '').trim();
      const isGoodPlus = xl === 'Hoàn thành xuất sắc nhiệm vụ' || xl === 'Hoàn thành tốt nhiệm vụ';
      if (xl) {
        cXl[xl] = (cXl[xl] || 0) + 1;
        if (xl === 'Hoàn thành xuất sắc nhiệm vụ') { cntXs++; cntGoodPlus++; cntRated++; }
        else if (xl === 'Hoàn thành tốt nhiệm vụ') { cntGoodPlus++; cntRated++; }
        else if (xl === 'Hoàn thành nhiệm vụ' || xl === 'Không hoàn thành nhiệm vụ') cntRated++;
      }
      if (abc) {
        cAbc[abc] = (cAbc[abc] || 0) + 1;
        if (['A', 'B', 'C', 'D'].includes(abc)) {
          if (ky === '12T') cnt12T++;
          else if (ky === '6T') cnt6T++;
        }
      }
      if (dh && !/không đề nghị/i.test(dh)) cDh[dh] = (cDh[dh] || 0) + 1;
      // Chỉ tính Giấy khen GĐ SYT vào nhóm LĐTT nếu cá nhân đạt từ HTTNV trở lên (tránh khen đột xuất cho mức HTNV làm tăng sai mẫu số 10% CSTĐCS / 80% Tập thể)
      if (LDTT_CORE.has(dh) || (dh === 'Giấy khen Giám đốc Sở Y tế' && isGoodPlus)) cntLdttPool++;
      if (CSTD_EQUIV.has(dh)) {
        cntCstdTotal++;
        if (xl === 'Hoàn thành xuất sắc nhiệm vụ') cntCstdXs++;
        else cntCstdSk++;
      }
    });
    const maxXs = Math.floor(cntGoodPlus * 0.2);
    const pctXs = cntGoodPlus > 0 ? Math.round((cntXs * 1000) / cntGoodPlus) / 10 : 0;
    const overQuota = cntGoodPlus > 0 && cntXs > maxXs;
    const cntLdttExclXs = Math.max(0, cntLdttPool - cntCstdXs);
    const maxCstdSk = Math.floor(cntLdttExclXs * 0.1);
    const overCstdSk = !!(pMeta && pMeta.isFullYear && cntCstdSk > maxCstdSk);
    const pctLdtt = cntRated > 0 ? Math.round((cntLdttPool * 1000) / cntRated) / 10 : 0;
    const qualTtLdtt = !!(pMeta && pMeta.isFullYear && cntRated > 0 && pctLdtt >= 80);
    const qualTtLdxs = !!(qualTtLdtt && cntGoodPlus >= cntRated && cntCstdTotal >= 1);
    const cntBkTp = cDh['Bằng khen Chủ tịch UBND TP'] || 0;
    const cntCstdTp = cDh['Chiến sĩ thi đua thành phố'] || 0;

    let quotaHtml = '';
    if (cntGoodPlus > 0) {
      quotaHtml += overQuota
        ? `<div style="margin-top:4px;padding:5px 8px;border-radius:6px;background:#fef2f2;border:1px solid #fca5a5;color:#b91c1c;font-weight:800;">⚠️ VƯỢT TRẦN 20% HTXSNV (Quy định đánh giá VC &amp; Đ.4.12d QĐ 127/2026 làm tròn xuống): đang chọn <b>${cntXs}/${cntGoodPlus}</b> người đạt từ HTTNV trở lên (<b>${pctXs}%</b> — trần tối đa <b>${maxXs}</b> người; tổng xét: ${cntRated} người).</div>`
        : `<div style="margin-top:4px;padding:4px 8px;border-radius:6px;background:#f0fdf4;border:1px solid #86efac;color:#166534;font-weight:700;">✅ Tỷ lệ HTXSNV: <b>${cntXs}/${cntGoodPlus}</b> người đạt từ HTTNV trở lên (<b>${pctXs}%</b> · trần ≤ 20%, tối đa <b>${maxXs}</b> người · tổng xét: ${cntRated} người).</div>`;
    }
    if (pMeta && pMeta.isFullYear && cntRated > 0) {
      quotaHtml += overCstdSk
        ? `<div style="margin-top:4px;padding:5px 8px;border-radius:6px;background:#fef2f2;border:1px solid #fca5a5;color:#b91c1c;font-weight:800;">⚠️ VƯỢT TRẦN 10% CSTĐCS DIỆN SÁNG KIẾN/NCKH (Đ.5 NĐ 368/2026 &amp; Đ.7.2 QC BV): đang chọn <b>${cntCstdSk}</b> người HTTNV+SK/NCKH (trần tối đa <b>${maxCstdSk}</b> trên ${cntLdttExclXs} LĐTT đã trừ ${cntCstdXs} người điểm a HTXSNV).</div>`
        : `<div style="margin-top:4px;padding:4px 8px;border-radius:6px;background:#eff6ff;border:1px solid #93c5fd;color:#1e3a8a;font-weight:700;">🏅 Chuẩn Quy chế TĐKT 2026 (Luật 06/2026 · NĐ 368 · QĐ 127): CSTĐCS điểm a (HTXSNV): <b>${cntCstdXs}</b> · CSTĐCS điểm b,c (LĐTT+SK/NCKH): <b>${cntCstdSk}/${maxCstdSk}</b> (≤10% của ${cntLdttExclXs} LĐTT đã trừ điểm a) · Tập thể: <b>${qualTtLdxs ? '🏆 Đủ tỷ lệ Tập thể LĐXS (100% HTTNV+, ' + pctLdtt + '% LĐTT, có CSTĐCS — ĐK kèm: không ai bị kỷ luật trong năm &amp; tổ chức Đảng HTTNV+)' : (qualTtLdtt ? '✅ Đủ tỷ lệ Tập thể LĐTT (' + pctLdtt + '% ≥ 80% LĐTT — ĐK kèm: không bị kỷ luật từ cảnh cáo trở lên &amp; tổ chức Đảng HTTNV+)' : '⚠️ Chưa đạt ngưỡng 80% LĐTT (' + pctLdtt + '%)')}</b>.</div>`;
      if (cntBkTp > 0 || cntCstdTp > 0) {
        const hiNotes = [];
        if (cntBkTp > 0) hiNotes.push(`<b>${cntBkTp} Bằng khen UBND TP</b> (Đ.9 QC BV: yêu cầu 02 năm liên tục HTXSNV hoặc 02 lần liên tục CSTĐCS; Bệnh viện xét chọn ≤ 20% tổng số đủ ĐK công trạng)`);
        if (cntCstdTp > 0) hiNotes.push(`<b>${cntCstdTp} CSTĐ TP</b> (Đ.10 QC BV: yêu cầu 03 lần liên tục CSTĐCS + sáng kiến/nhiệm vụ KHCN cấp TP)`);
        quotaHtml += `<div style="margin-top:4px;padding:4px 8px;border-radius:6px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-weight:700;">📌 Lưu ý hồ sơ khen thưởng cấp TP: ${hiNotes.join(' · ')}.</div>`;
      }
    }
    const xlTxt = YE_XL_OPTS.filter((k) => cXl[k] > 0).map((k) => `<span class="tdkt-tip-cue" data-tdkt-tip-k="xl" data-tdkt-tip-v="${escAttr(k)}"><b>${cXl[k]}</b> ${esc(k)}</span>`).join('; ');
    const dhTxt = YE_DH_OPTS.filter((k) => cDh[k] > 0).map((k) => `<span class="tdkt-tip-cue" data-tdkt-tip-k="dh" data-tdkt-tip-v="${escAttr(k)}"><b>${cDh[k]}</b> ${esc(k)}</span>`).join('; ');
    const abcParts = ['A', 'B', 'C', 'D', 'K.xét', 'Xin HĐ xét'].filter((k) => cAbc[k] > 0).map((k) => `<span class="tdkt-tip-cue" data-tdkt-tip-k="abc" data-tdkt-tip-v="${escAttr(k)}"><b>${cAbc[k]}</b> ${esc(k)}</span>`);
    const abcKyNote = (pMeta && pMeta.isFullYear && (cnt12T > 0 || cnt6T > 0)) ? ` <span style="font-weight:600;color:#475569;">(12T: ${cnt12T} · 6T: ${cnt6T})</span>` : '';
    const abcHtml = abcParts.length ? (abcParts.join('; ') + abcKyNote) : '';
    const xlPlain = YE_XL_OPTS.filter((k) => cXl[k] > 0).map((k) => `${cXl[k]} ${k}`).join('; ');
    const dhPlain = YE_DH_OPTS.filter((k) => cDh[k] > 0).map((k) => `${cDh[k]} ${k}`).join('; ');
    const abcPlainParts = ['A', 'B', 'C', 'D', 'K.xét', 'Xin HĐ xét'].filter((k) => cAbc[k] > 0).map((k) => `${cAbc[k]} ${k}`);
    const abcKyPlain = (pMeta && pMeta.isFullYear && (cnt12T > 0 || cnt6T > 0)) ? ` (12T: ${cnt12T} · 6T: ${cnt6T})` : '';
    const abcPlain = abcPlainParts.length ? (abcPlainParts.join('; ') + abcKyPlain) : '';
    return {
      xlHtml: xlTxt || 'Chưa có dữ liệu xếp loại',
      dhHtml: dhTxt || 'Chưa có đề nghị danh hiệu',
      abcHtml,
      xlPlain: xlPlain || 'Chưa có dữ liệu xếp loại',
      dhPlain: dhPlain || 'Chưa có đề nghị danh hiệu',
      abcPlain,
      abcHasData: abcParts.length > 0,
      quotaHtml,
      cntXs, cntGoodPlus, cntRated, cntLdttPool, cntLdttExclXs, cntCstdTotal, cntCstdXs, cntCstdSk, maxCstdSk, overCstdSk, pctLdtt, qualTtLdtt, qualTtLdxs, maxXs, pctXs, overQuota, cnt12T, cnt6T,
    };
  }

  function buildYeAutoSummaryLinesForCol(ye, pMeta, colKey, sumOpt) {
    const s = sumOpt || summarizeYearEndRows(ye.rows, pMeta);
    const perPhrase = pMeta.isFullYear ? `năm ${ye.year}` : `${pMeta.label} năm ${ye.year}`;
    if (colKey === 'xepLoaiABC') {
      return s.abcHasData ? [`- Tổng hợp xếp loại A/B/C (${getYeAbcScopeShort(pMeta)}): ${s.abcPlain}.`] : [];
    }
    if (colKey === 'xepLoai') {
      const out = [`- Tổng hợp xếp loại ${perPhrase}: ${s.xlPlain}.`];
      if (s.cntGoodPlus > 0) {
        out.push(`- Tỷ lệ Hoàn thành xuất sắc nhiệm vụ: ${s.cntXs}/${s.cntGoodPlus} người đạt từ Hoàn thành tốt nhiệm vụ trở lên (${s.pctXs}%${s.overQuota ? ` — lưu ý vượt trần 20%, tối đa ${s.maxXs} người` : ` — đảm bảo trần ≤ 20% theo quy định`}).`);
      }
      return out;
    }
    if (colKey === 'danhHieu') {
      const out = [`- Đề nghị danh hiệu thi đua, khen thưởng: ${s.dhPlain}.`];
      if (pMeta && pMeta.isFullYear && s.cntRated > 0) {
        out.push(`- Tỷ lệ Chiến sĩ thi đua cơ sở (Đ.7 Quy chế BV & Đ.5 NĐ 368/2026): Điểm a (HTXSNV): ${s.cntCstdXs} người (không tính vào trần 10%); Điểm b, c (LĐTT có sáng kiến/NCKH): ${s.cntCstdSk}/${s.maxCstdSk} người (${s.overCstdSk ? 'lưu ý vượt trần 10% LĐTT' : `đảm bảo trần ≤ 10% trên ${s.cntLdttExclXs} LĐTT đã trừ điểm a`}).`);
        const ttNote = s.qualTtLdxs
          ? `đủ tỷ lệ đề nghị Tập thể Lao động xuất sắc (100% HTTNV trở lên, ${s.pctLdtt}% LĐTT, có CSTĐCS — đảm bảo không có cá nhân bị kỷ luật trong năm)`
          : (s.qualTtLdtt
              ? `đủ tỷ lệ đề nghị Tập thể Lao động tiên tiến (${s.pctLdtt}% ≥ 80% LĐTT — đảm bảo không có cá nhân bị kỷ luật từ cảnh cáo trở lên)`
              : `tỷ lệ LĐTT đạt ${s.pctLdtt}% (chưa đạt ngưỡng 80% LĐTT)`);
        out.push(`- Đối chiếu chuẩn tập thể khoa (Đ.11, Đ.13 Quy chế BV): ${ttNote}.`);
      }
      return out;
    }
    return [];
  }

  function buildYeAutoSummaryText(ye, pMeta, sumOpt) {
    if (!ye) return '';
    const pm = pMeta || getPeriodMeta(ye.period);
    const s = sumOpt || summarizeYearEndRows(ye.rows, pm);
    const lines = [];
    if (isYeColOn(ye, 'xepLoaiABC')) lines.push(...buildYeAutoSummaryLinesForCol(ye, pm, 'xepLoaiABC', s));
    if (isYeColOn(ye, 'xepLoai')) lines.push(...buildYeAutoSummaryLinesForCol(ye, pm, 'xepLoai', s));
    if (isYeColOn(ye, 'danhHieu')) lines.push(...buildYeAutoSummaryLinesForCol(ye, pm, 'danhHieu', s));
    return lines.join('\n');
  }

  function syncYeSummaryOnColToggle(ye, pMeta, colKey, isNowOn) {
    if (!ye) return;
    const pm = pMeta || getPeriodMeta(ye.period);
    if (!ye.s2TomTatCustom) {
      ye.s2TomTat = buildYeAutoSummaryText(ye, pm);
      return;
    }
    if (!['xepLoaiABC', 'xepLoai', 'danhHieu'].includes(colKey)) return;
    const matchRe = colKey === 'xepLoaiABC'
      ? /^[-•]?\s*Tổng hợp xếp loại A\/B\/C/i
      : (colKey === 'xepLoai'
          ? /^[-•]?\s*(?:Tổng hợp xếp loại (?!A\/B\/C)|Tỷ lệ Hoàn thành xuất sắc)/i
          : /^[-•]?\s*Đề nghị danh hiệu/i);
    const curLines = String(ye.s2TomTat || '').split('\n').map((x) => x.trim()).filter(Boolean);
    if (!isNowOn) {
      ye.s2TomTat = curLines.filter((ln) => !matchRe.test(ln)).join('\n');
    } else {
      const hasAlready = curLines.some((ln) => matchRe.test(ln));
      if (!hasAlready) {
        const addLines = buildYeAutoSummaryLinesForCol(ye, pm, colKey);
        ye.s2TomTat = [...curLines, ...addLines].join('\n');
      }
    }
  }

  function buildYeSumBarHtml(ye, pMeta, sumOpt) {
    const s = sumOpt || summarizeYearEndRows(ye.rows, pMeta);
    const perPhrase = pMeta.isFullYear ? `năm ${ye.year}` : `${pMeta.label} năm ${ye.year}`;
    const parts = [];
    if (isYeColOn(ye, 'xepLoaiABC') && s.abcHasData) {
      parts.push(`<div>• Xếp loại A/B/C (${esc(getYeAbcScopeShort(pMeta))}): ${s.abcHtml}.</div>`);
    }
    if (isYeColOn(ye, 'xepLoai')) {
      parts.push(`<div>• Xếp loại ${esc(perPhrase)}: ${s.xlHtml}.</div>`);
    }
    if (isYeColOn(ye, 'danhHieu')) {
      parts.push(`<div>• Đề nghị danh hiệu / khen thưởng: ${s.dhHtml}.</div>`);
    }
    if (isYeColOn(ye, 'xepLoai') && s.quotaHtml) {
      parts.push(s.quotaHtml);
    }
    return parts.join('');
  }

  function refreshYeSumBar() {
    if (!st.ye) return;
    const pMeta = getPeriodMeta(st.ye.period);
    const s = summarizeYearEndRows(st.ye.rows, pMeta);
    const sb = $('yeSumBar');
    if (sb) {
      const html = buildYeSumBarHtml(st.ye, pMeta, s);
      sb.innerHTML = html;
      sb.style.display = html ? '' : 'none';
    }
    if (!st.ye.s2TomTatCustom) {
      st.ye.s2TomTat = buildYeAutoSummaryText(st.ye, pMeta, s);
      const ta = $('yeS2TomTat');
      if (ta) ta.value = st.ye.s2TomTat;
    }
  }

  function exportPeriodExcel() {
    const ye = ensureYearEndModel(false);
    if (!ye || !ye.rows || !ye.rows.length) return say('⚠️ Chưa có dữ liệu để xuất Excel kỳ này.', true);
    if (typeof XLSX === 'undefined') return say('⚠️ Thư viện Excel đang tải, vui lòng thử lại sau vài giây.', true);
    const pMeta = getPeriodMeta(ye.period);
    const { orgParent, orgUnit, place } = getOrgCfg();
    const pNg = String(ye.ngayHop || '').split('-');
    const ngD = pNg[2] || '…', ngM = pNg[1] || String(pMeta.mTo).padStart(2, '0'), ngY = pNg[0] || String(ye.year);
    const thin = { style: 'thin', color: { rgb: '000000' } };
    const bdr = { top: thin, bottom: thin, left: thin, right: thin };
    const F = (sz, bold, italic, rgb) => ({ name: 'Times New Roman', sz, bold: !!bold, italic: !!italic, color: { rgb: rgb || '000000' } });
    const put = (ws, r, c, v, s, f) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = { s: s || { font: F(11) } };
      if (f) { cell.f = f; cell.t = 'n'; }
      else if (typeof v === 'number') { cell.v = v; cell.t = 'n'; }
      else { cell.v = v == null ? '' : String(v); cell.t = 's'; }
      ws[addr] = cell;
    };
    const colL = (c) => XLSX.utils.encode_col(c);
    const mArr = Array.from({ length: pMeta.count }, (_, i) => pMeta.mFrom + i);
    const colOn = (k) => isYeColOn(ye, k);
    const colsSpec = [
      { key: 'stt', title: 'STT', wch: 6 },
      { key: 'ten', title: 'Họ và tên', wch: 26 },
    ];
    if (colOn('chucdanh')) colsSpec.push({ key: 'chucdanh', title: 'Chức vụ', wch: 9 });
    if (colOn('months')) {
      mArr.forEach((m) => colsSpec.push({ key: 'm', m, title: `Tháng ${m}`, wch: 8 }));
      colsSpec.push({ key: 'soThang', title: 'Số tháng', wch: 9 });
    }
    if (colOn('diemTB')) colsSpec.push({ key: 'diemTB', title: 'Điểm TB', wch: 9 });
    if (pMeta.isFullYear && colOn('nckh')) colsSpec.push({ key: 'nckh', title: '+NCKH', wch: 8 });
    if (pMeta.isFullYear && colOn('diemNam')) colsSpec.push({ key: 'diemNam', title: 'Điểm năm', wch: 10 });
    else if (!pMeta.isFullYear && pMeta.count > 6 && colOn('diemNam')) colsSpec.push({ key: 'diemNam', title: 'Điểm kỳ', wch: 10 });
    if (colOn('soThangA')) colsSpec.push({ key: 'soThangA', title: 'Tháng A', wch: 9 });
    if (colOn('xepLoaiABC')) colsSpec.push({ key: 'xepLoaiABC', title: getYeAbcColLabel(pMeta, false), wch: pMeta.isFullYear ? 15 : 13 });
    if (colOn('xepLoai')) colsSpec.push({ key: 'xepLoai', title: pMeta.isFullYear ? 'Xếp loại cuối năm' : 'Xếp loại kỳ', wch: 26 });
    if (colOn('danhHieu')) colsSpec.push({ key: 'danhHieu', title: 'Danh hiệu / Đề nghị', wch: 21 });
    if (colOn('ghiChu')) colsSpec.push({ key: 'ghiChu', title: 'Ghi chú', wch: 24 });

    const headers = colsSpec.map((cs) => cs.title);
    const C_LAST = Math.max(1, headers.length - 1);
    const cSplit = Math.min(C_LAST - 1, Math.max(0, Math.floor(C_LAST * 0.42)));
    const ws = {};
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: cSplit } }, { s: { r: 0, c: cSplit + 1 }, e: { r: 0, c: C_LAST } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: cSplit } }, { s: { r: 1, c: cSplit + 1 }, e: { r: 1, c: C_LAST } },
      { s: { r: 2, c: cSplit + 1 }, e: { r: 2, c: C_LAST } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: C_LAST } },
      { s: { r: 5, c: 0 }, e: { r: 5, c: C_LAST } },
    ];
    put(ws, 0, 0, orgParent.toUpperCase(), { font: F(12, false), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 1, 0, orgUnit.toUpperCase(), { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 0, cSplit + 1, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 1, cSplit + 1, 'Độc lập - Tự do - Hạnh phúc', { font: F(13, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 2, cSplit + 1, `${place}, ngày ${ngD} tháng ${ngM} năm ${ngY}`, { font: F(12, false, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 4, 0, `BẢNG TỔNG HỢP ĐIỂM VÀ BÌNH XÉT THI ĐUA ${pMeta.upper} NĂM ${ye.year}`, { font: F(14, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws, 5, 0, `(Kèm theo Biên bản họp bình xét số ${ye.soBb || '…'} ngày ${ngD}/${ngM}/${ngY})`, { font: F(11.5, false, true), alignment: { horizontal: 'center', vertical: 'center' } });

    const R_HDR = 7;
    headers.forEach((h, c) => put(ws, R_HDR, c, h, {
      font: F(11, true, false, 'FFFFFF'),
      fill: { fgColor: { rgb: '1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: bdr,
    }));

    const firstMCol = colsSpec.findIndex((cs) => cs.key === 'm');
    const lastMCol = firstMCol >= 0 ? firstMCol + mArr.length - 1 : -1;
    const avgColIdx = colsSpec.findIndex((cs) => cs.key === 'diemTB');
    const nckhColIdx = colsSpec.findIndex((cs) => cs.key === 'nckh');
    const diemNamColIdx = colsSpec.findIndex((cs) => cs.key === 'diemNam');
    const fML = firstMCol >= 0 ? colL(firstMCol) : '';
    const lML = lastMCol >= 0 ? colL(lastMCol) : '';
    const R_START = R_HDR + 1;
    ye.rows.forEach((r, idx) => {
      const rr = R_START + idx, exR = rr + 1;
      const baseC = { font: F(11), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr };
      colsSpec.forEach((cs, cIdx) => {
        if (cs.key === 'stt') put(ws, rr, cIdx, idx + 1, baseC);
        else if (cs.key === 'ten') put(ws, rr, cIdx, r.ten, { font: F(11, true), alignment: { horizontal: 'left', vertical: 'center' }, border: bdr });
        else if (cs.key === 'chucdanh') put(ws, rr, cIdx, r.chucdanh || '', baseC);
        else if (cs.key === 'm') {
          const mc = r._monthVals && r._monthVals[cs.m];
          const v = mc ? (mc.score !== null && mc.score !== undefined ? Number(mc.score) : (mc.xepLoai || '')) : '';
          put(ws, rr, cIdx, v, baseC);
        } else if (cs.key === 'soThang') {
          if (fML && lML) put(ws, rr, cIdx, null, { ...baseC, font: F(11, true) }, `COUNT(${fML}${exR}:${lML}${exR})`);
          else put(ws, rr, cIdx, r.soThangCoDiem || 0, { ...baseC, font: F(11, true) });
        } else if (cs.key === 'diemTB') {
          if (fML && lML) put(ws, rr, cIdx, null, { ...baseC, font: F(11, true), numFmt: '0.##' }, `IF(COUNT(${fML}${exR}:${lML}${exR})>0,ROUND(AVERAGE(${fML}${exR}:${lML}${exR}),2),"")`);
          else {
            const tbRaw = String(r.diemTB || '').replace(',', '.').trim();
            const tbNum = Number(tbRaw);
            put(ws, rr, cIdx, tbRaw !== '' && Number.isFinite(tbNum) ? tbNum : (r.diemTB || ''), { ...baseC, font: F(11, true), numFmt: '0.##' });
          }
        } else if (cs.key === 'nckh') {
          put(ws, rr, cIdx, r.nckh ? 5 : '', { ...baseC, font: F(11, true, false, '0F766E') });
        } else if (cs.key === 'diemNam') {
          if (pMeta.isFullYear && avgColIdx >= 0 && nckhColIdx >= 0) {
            put(ws, rr, cIdx, null, { ...baseC, font: F(11, true, false, '0F766E'), numFmt: '0.##' }, `IF(ISNUMBER(${colL(avgColIdx)}${exR}),MIN(100,ROUND(${colL(avgColIdx)}${exR}+N(${colL(nckhColIdx)}${exR}),2)),"")`);
          } else {
            const nmRaw = String(r.diemNam || '').replace(',', '.').trim();
            const nv = Number(nmRaw);
            put(ws, rr, cIdx, nmRaw !== '' && Number.isFinite(nv) ? nv : (r.diemNam || ''), { ...baseC, font: F(11, true, false, '0F766E'), numFmt: '0.##' });
          }
        } else if (cs.key === 'soThangA') {
          if (fML && lML) put(ws, rr, cIdx, null, { ...baseC, font: F(11, true) }, `COUNTIF(${fML}${exR}:${lML}${exR},">=91")`);
          else put(ws, rr, cIdx, r.soThangA || 0, { ...baseC, font: F(11, true) });
        } else if (cs.key === 'xepLoaiABC') {
          const abcVal = String(r.xepLoaiABC || '').trim();
          const kyVal = String(r.xepLoaiABCKy || '').trim();
          const abcColor = abcVal === 'A' ? '15803D' : (abcVal === 'B' ? '1D4ED8' : (abcVal === 'C' ? 'B45309' : (abcVal === 'D' ? 'B91C1C' : (/HĐ|HD/i.test(abcVal) ? '6B21A8' : '475569'))));
          const scoreColForAbc = diemNamColIdx >= 0 ? diemNamColIdx : avgColIdx;
          const isAutoAbc = ['A', 'B', 'C', 'D'].includes(abcVal) && abcVal === r._autoAbc && !r._has3ConsecCD && !r._isDeparted && !r._underMinReq;
          const kySfx = (pMeta.isFullYear && (kyVal === '12T' || kyVal === '6T')) ? `&" (${kyVal})"` : '';
          if (isAutoAbc && scoreColForAbc >= 0) {
            const sL = colL(scoreColForAbc);
            put(ws, rr, cIdx, null, { ...baseC, font: F(11, true, false, abcColor) }, `IF(ISNUMBER(${sL}${exR}),IF(${sL}${exR}>=91,"A",IF(${sL}${exR}>=81,"B",IF(${sL}${exR}>=71,"C","D")))${kySfx},"")`);
          } else {
            put(ws, rr, cIdx, fmtYeAbcText(r, pMeta, true), { ...baseC, font: F(11, true, false, abcColor) });
          }
        } else if (cs.key === 'xepLoai') {
          put(ws, rr, cIdx, r.xepLoaiNam || '', { font: F(11, true), alignment: { horizontal: 'left', vertical: 'center', wrapText: true }, border: bdr });
        } else if (cs.key === 'danhHieu') {
          put(ws, rr, cIdx, r.danhHieu && !/không đề nghị/i.test(r.danhHieu) ? r.danhHieu : '', { font: F(11), alignment: { horizontal: 'left', vertical: 'center', wrapText: true }, border: bdr });
        } else if (cs.key === 'ghiChu') {
          put(ws, rr, cIdx, r.ghiChu || '', { font: F(10.5), alignment: { horizontal: 'left', vertical: 'center', wrapText: true }, border: bdr });
        }
      });
    });

    const rSig = R_START + ye.rows.length + 2;
    const sigL = C_LAST >= 2 ? 1 : 0;
    merges.push({ s: { r: rSig, c: sigL }, e: { r: rSig, c: cSplit } }, { s: { r: rSig + 1, c: sigL }, e: { r: rSig + 1, c: cSplit } }, { s: { r: rSig + 5, c: sigL }, e: { r: rSig + 5, c: cSplit } });
    merges.push({ s: { r: rSig, c: cSplit + 1 }, e: { r: rSig, c: C_LAST } }, { s: { r: rSig + 1, c: cSplit + 1 }, e: { r: rSig + 1, c: C_LAST } }, { s: { r: rSig + 5, c: cSplit + 1 }, e: { r: rSig + 5, c: C_LAST } });
    put(ws, rSig, sigL, 'THƯ KÝ', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws, rSig + 1, sigL, '(Ký, ghi rõ họ tên)', { font: F(11, false, true), alignment: { horizontal: 'center' } });
    put(ws, rSig + 5, sigL, ye.thuKy || '', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws, rSig, cSplit + 1, 'CHỦ TRÌ', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws, rSig + 1, cSplit + 1, '(Ký, ghi rõ họ tên)', { font: F(11, false, true), alignment: { horizontal: 'center' } });
    put(ws, rSig + 5, cSplit + 1, ye.chuTri || '', { font: F(12, true), alignment: { horizontal: 'center' } });

    ws['!merges'] = merges;
    ws['!cols'] = colsSpec.map((cs) => ({ wch: cs.wch }));
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rSig + 5, c: C_LAST } });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Binh_Xet_' + pMeta.soTag);
    if (window.ndWriteXlsx && XLSX.CFB) window.ndWriteXlsx(wb, `BangDiem_BinhXet_${pMeta.fileTag}_${ye.year}.xlsx`, { landscape: true }); else XLSX.writeFile(wb, `BangDiem_BinhXet_${pMeta.fileTag}_${ye.year}.xlsx`);
    say(`✅ Đã xuất Excel tổng hợp & bình xét ${pMeta.shortName} năm ${ye.year}!`, false);
  }

  function buildYearEndAwardListNd30Html(forWord, orientOpt) {
    const orient = orientOpt === 'portrait' ? 'portrait' : 'landscape';
    const pgSzWord = orient === 'landscape' ? '29.7cm 21cm' : '21cm 29.7cm';
    const pgWPrint = orient === 'landscape' ? '297mm' : '210mm';
    const ye = ensureYearEndModel(false);
    if (!ye) return '';
    const pMeta = getPeriodMeta(ye.period);
    const { orgParent, orgUnit, place } = getOrgCfg();
    const pNg = String(ye.ngayHop || '').split('-');
    const ngD = pNg[2] || '…', ngM = pNg[1] || String(pMeta.mTo).padStart(2, '0'), ngY = pNg[0] || String(ye.year);
    const groups = ['Chiến sĩ thi đua thành phố', 'Bằng khen Chủ tịch UBND TP', 'Chiến sĩ thi đua cơ sở', 'Giấy khen Giám đốc Sở Y tế', 'Lao động tiên tiến', 'Biểu dương cấp khoa'];
    const awarded = (ye.rows || []).filter((r) => groups.includes(normYeDanhHieu(r.danhHieu)));
    const scoreLbl = pMeta.isFullYear ? 'Điểm năm' : 'Điểm kỳ';
    const xlLbl = pMeta.isFullYear ? 'Xếp loại cuối năm' : 'Xếp loại kỳ';
    let bodyTables = '';
    let grpSeq = 0;
    groups.forEach((gName) => {
      const list = awarded.filter((r) => normYeDanhHieu(r.danhHieu) === gName);
      if (!list.length) return;
      grpSeq++;
      bodyTables += `<p class="sh">${grpSeq}. Đề nghị danh hiệu / hình thức: ${esc(gName)} (${list.length} cá nhân)</p>
        <table class="dt">
          <thead><tr>
            <th style="width:4.5%;">STT</th>
            <th style="width:22%;">Họ và tên</th>
            <th style="width:9%;">Chức vụ</th>
            <th style="width:7.5%;">Điểm TB</th>
            ${pMeta.isFullYear ? '<th style="width:7%;">+NCKH</th>' : ''}
            <th style="width:8%;">${scoreLbl}</th>
            ${isYeColOn(ye, 'xepLoaiABC') ? `<th style="width:${pMeta.isFullYear ? '10.5%' : '8%'};">${getYeAbcColLabel(pMeta, false)}</th>` : ''}
            <th style="width:${isYeColOn(ye, 'xepLoaiABC') ? (pMeta.isFullYear ? '17%' : '21%') : (pMeta.isFullYear ? '22%' : '25.5%')};">${xlLbl}</th>
            <th style="width:${isYeColOn(ye, 'xepLoaiABC') ? (pMeta.isFullYear ? '14.5%' : '20%') : (pMeta.isFullYear ? '20%' : '23.5%')};">Ghi chú</th>
          </tr></thead>
          <tbody>${list.map((r, i) => `<tr>
            <td class="c">${i + 1}</td>
            <td class="l"><b>${esc(r.ten)}</b></td>
            <td class="c">${esc(r.chucdanh || '')}</td>
            <td class="c">${esc(r.diemTB || '—')}</td>
            ${pMeta.isFullYear ? `<td class="c">${r.nckh ? '+5' : ''}</td>` : ''}
            <td class="c"><b>${esc(r.diemNam || '—')}</b></td>
            ${isYeColOn(ye, 'xepLoaiABC') ? `<td class="c"><b>${esc(fmtYeAbcText(r, pMeta))}</b></td>` : ''}
            <td class="l">${esc(r.xepLoaiNam || '')}</td>
            <td class="l">${esc(r.ghiChu || '')}</td>
          </tr>`).join('')}</tbody>
        </table>`;
    });
    if (!bodyTables) bodyTables = '<p class="bp">Chưa có cá nhân nào được chọn đề nghị danh hiệu thi đua / khen thưởng trong bảng bình xét.</p>';
    const sum = summarizeYearEndRows(ye.rows, pMeta);
    const titleScope = pMeta.isFullYear ? `NĂM ${ye.year}` : `${pMeta.upper} NĂM ${ye.year}`;
    const subScope = pMeta.isFullYear ? 'cuối năm' : pMeta.label;
    const wordHead = forWord
      ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`
      : `<html lang="vi">`;
    const pageRule = forWord
      ? `@page WordSection1 { size: ${pgSzWord}; mso-page-orientation: ${orient}; margin: 2cm 1.5cm 2cm 3cm; mso-header-margin: 1cm; mso-footer-margin: 1cm; mso-title-page: yes; mso-header: h1; mso-first-header: fh1; }
      div.WordSection1 { page: WordSection1; }
      div.mso-hdr-wrap { mso-element: header; display: none; }
      p.MsoHeader, div.MsoHeader { margin: 0; text-align: center; font-family: "Times New Roman", Times, serif; font-size: 13pt; mso-bidi-font-size: 13.0pt; font-weight: normal; font-style: normal; color: #000; }`
      : `@page { size: A4 ${orient}; margin: 20mm 15mm 20mm 30mm; @top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; } }
      @page :first { @top-center { content: none; } }
      * { box-sizing: border-box; }`;
    return `${forWord ? '' : '<!DOCTYPE html>'}${wordHead}<head><meta charset="UTF-8"><title>Danh sách đề nghị khen thưởng ${pMeta.shortName} năm ${ye.year}</title>
    ${forWord ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DifferentFirstPageHeaderFooter/></w:WordDocument></xml><![endif]-->' : ''}
    <style>
      ${pageRule}
      html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { font-family: "Times New Roman", Times, serif; font-size: 13pt; line-height: 1.4; color: #000; background: ${forWord ? '#fff' : '#e2e8f0'}; margin: 0; padding: ${forWord ? '0' : '14px'}; }
      .no-print { max-width: ${pgWPrint}; margin: 0 auto 10px; background: #1e3a8a; color: #fff; padding: 8px 14px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #1e3a8a; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .page { width: ${forWord ? '100%' : pgWPrint}; max-width: 100%; margin: 0 auto; background: #fff; padding: ${forWord ? '0' : '20mm 15mm 20mm 30mm'}; ${forWord ? '' : 'box-shadow: 0 2px 12px rgba(0,0,0,.16);'} }
      table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
      table.hdr td { vertical-align: top; text-align: center; padding: 0; border: none; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; padding: 0; text-align: center; vertical-align: top; }
      .org-p { font-size: 12pt; font-weight: normal; text-transform: uppercase; line-height: 1.25; text-align: center; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; padding: 1pt 0 2.5pt; text-align: center; }
      table.nd-ctr td.nd-sp { height: 1pt; font-size: 1pt; line-height: 1pt; }
      table.nd-ctr td.org-rule { border-top: 0.75pt solid #000; mso-border-top-alt: solid windowtext .75pt; height: 1pt; font-size: 1pt; line-height: 1pt; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; white-space: nowrap; text-align: center; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; line-height: 1.25; padding: 1pt 0 3pt; white-space: nowrap; border-bottom: 1pt solid #000; mso-border-bottom-alt: solid windowtext 1pt; }
      .dt { font-size: 13pt; font-style: italic; margin-top: 4pt; }
      .title-main { text-align: center; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 12pt 0 2pt; }
      table.nd-ctr td.title-sub-td { font-size: 13pt; font-style: italic; line-height: 1.3; padding: 0 0 4pt; }
      .title-gap { height: 8pt; }
      p.sh { margin: 8pt 0 4pt; font-weight: bold; font-size: 13pt; text-indent: 1.27cm; }
      p.bp { margin: 0 0 6pt; text-align: justify; text-indent: 1.27cm; }
      table.dt { width: 100%; border-collapse: collapse; table-layout: auto; margin: 4pt 0 10pt; font-size: 13pt; line-height: 1.28; }
      table.dt thead { display: table-header-group; }
      table.dt th, table.dt td { border: 0.75pt solid #000; mso-border-alt: solid windowtext .5pt; padding: 3.5pt 3.5pt; vertical-align: middle; overflow-wrap: break-word; }
      table.dt th { background: #edf2f7; font-weight: bold; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      table.dt tr { page-break-inside: avoid; break-inside: avoid; }
      table.dt td.c { text-align: center; } table.dt td.l { text-align: left; }
      table.sign { width: 100%; border-collapse: collapse; margin-top: 14pt; page-break-inside: avoid; break-inside: avoid; }
      table.sign td { border: none; vertical-align: top; text-align: center; width: 50%; padding: 0; }
      .sign-t { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
      .sign-n { font-style: italic; font-size: 13pt; margin-top: 1pt; }
      .sign-nm { font-weight: bold; font-size: 13pt; margin-top: 54pt; }
      ${forWord ? '' : '@media print { body { background: #fff; padding: 0; } .page { width: auto; margin: 0; padding: 0; box-shadow: none; } .no-print { display: none !important; } }'}
    </style></head><body>
    ${forWord ? '' : `<div class="no-print"><span>🏅 Danh sách đề nghị danh hiệu &amp; khen thưởng ${esc(pMeta.shortName)} năm ${ye.year} — Chuẩn NĐ 30/2020/NĐ-CP</span><button type="button" onclick="window.print()">🖨️ In A4 ngang / Lưu PDF</button></div>`}
    <div class="WordSection1 page">
      <table class="hdr"><tr>
        <td style="width:46%;">
          <div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, orient === 'landscape' ? 44 : 27) : esc(orgParent)}</div>
          <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
            <tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, orient === 'landscape' ? 44 : 27) : esc(orgUnit)}</td></tr>
            <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
          </table>
        </td>
        <td style="width:54%;">
          <div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
            <tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr>
          </table>
          <div class="dt">${esc(place)}, ngày ${esc(ngD)} tháng ${esc(ngM)} năm ${esc(ngY)}</div>
        </td>
      </tr></table>
      <div class="title-main">DANH SÁCH ĐỀ NGHỊ DANH HIỆU THI ĐUA VÀ HÌNH THỨC KHEN THƯỞNG ${esc(titleScope)}</div>
      <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
        <tr><td colspan="3" class="title-sub-td">(Kèm theo Biên bản họp bình xét thi đua ${esc(subScope)} số ${esc(ye.soBb || '…')} ngày ${esc(ngD)}/${esc(ngM)}/${esc(ngY)})</td></tr>
        <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
      </table>
      <div class="title-gap"></div>
      ${bodyTables}
      <p class="bp"><b>Tổng cộng đề nghị:</b> ${sum.dhHtml} (Tỷ lệ Hoàn thành xuất sắc nhiệm vụ: ${sum.cntXs}/${sum.cntGoodPlus} = ${sum.pctXs}%).</p>
      ${ye.incCanCu !== false ? `<p class="bp" style="font-style:italic; font-size:11.5pt;">(Tiêu chuẩn, tỷ lệ bình xét đối chiếu theo ${String(ye.ngayHop || '') >= '2026-12-09' ? 'Luật Thi đua, khen thưởng (sửa đổi, bổ sung năm 2026), Nghị định số 368/2026/NĐ-CP, Quyết định số 127/2026/QĐ-UBND' : (String(ye.ngayHop || '') >= '2026-10-01' ? 'Luật Thi đua, khen thưởng (sửa đổi, bổ sung năm 2026), Nghị định số 368/2026/NĐ-CP, Quyết định số 22/2024/QĐ-UBND' : 'Luật Thi đua, khen thưởng, Nghị định số 152/2025/NĐ-CP, Quyết định số 22/2024/QĐ-UBND')}, Quyết định số 1504/QĐ-SYT và Quy chế công tác TĐKT năm ${ye.year} của ${esc(typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(orgParent) : orgParent)}).</p>` : ''}
      <table class="sign"><tr>
        <td><div class="sign-t">NGƯỜI LẬP BẢNG / THƯ KÝ</div><div class="sign-n">(Ký, ghi rõ họ tên)</div><div class="sign-nm">${esc(ye.thuKy || '')}</div></td>
        <td><div class="sign-t">PHỤ TRÁCH KHOA / CHỦ TRÌ</div><div class="sign-n">(Ký, ghi rõ họ tên)</div><div class="sign-nm">${esc(ye.chuTri || '')}</div></td>
      </tr></table>
    </div>
    ${forWord ? `<div class="mso-hdr-wrap"><div style="mso-element:header" id="fh1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;">&nbsp;</p></div><div style="mso-element:header" id="h1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;color:#000;"><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;"><span style="mso-element:field-begin"></span> PAGE <span style="mso-element:field-separator"></span></span><![endif]--><span>2</span><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;"><span style="mso-element:field-end"></span></span><![endif]--></p></div></div>` : ''}
    </body></html>`;
  }

  function buildYearEndBbNd30Html(forWord, orientOpt) {
    const orient = orientOpt === 'portrait' ? 'portrait' : 'landscape';
    const pgSzWord = orient === 'landscape' ? '29.7cm 21cm' : '21cm 29.7cm';
    const pgWPrint = orient === 'landscape' ? '297mm' : '210mm';
    const ye = ensureYearEndModel(false);
    if (!ye) return '';
    const pMeta = getPeriodMeta(ye.period);
    const { orgParent, orgUnit } = getOrgCfg();
    const pNg = String(ye.ngayHop || '').split('-');
    const ngD = pNg[2] || '…', ngM = pNg[1] || String(pMeta.mTo).padStart(2, '0'), ngY = pNg[0] || String(ye.year);
    const [h1, m1] = String(ye.gioBd || '14:00').split(':');
    const [h2, m2] = String(ye.gioKt || '16:30').split(':');
    const sum = summarizeYearEndRows(ye.rows, pMeta);
    const fmtParas = (txt) => String(txt || '').split('\n').map((s) => s.trim()).filter(Boolean)
      .map((s) => `<p class="bp">${esc(s)}</p>`).join('') || '<p class="bp">… … …</p>';

    const showMonthCols = !pMeta.isFullYear && pMeta.count <= 6;
    const mArr = Array.from({ length: pMeta.count }, (_, i) => pMeta.mFrom + i);
    const perPhrase = pMeta.isFullYear ? `năm ${ye.year}` : `${pMeta.label} năm ${ye.year}`;

    const colOn = (k) => isYeColOn(ye, k);
    const prCols = [
      { w: 4, th: 'STT', td: (r, i) => `<td class="c">${i + 1}</td>` },
      { w: 17, th: 'Họ và tên', td: (r) => `<td class="l nm"><b>${esc(r.ten)}</b></td>` },
    ];
    if (colOn('chucdanh')) prCols.push({ w: 6.5, th: 'Chức vụ', td: (r) => `<td class="c nw">${esc(r.chucdanh || '')}</td>` });
    if (colOn('months')) {
      if (showMonthCols) {
        const mColW = pMeta.count <= 3 ? 6.5 : 4.6;
        mArr.forEach((m) => prCols.push({
          w: mColW,
          th: `T${m}`,
          td: (r) => {
            const mc = r._monthVals && r._monthVals[m];
            return `<td class="c">${esc(mc ? cellScoreText(mc) : '')}</td>`;
          },
        }));
      } else {
        prCols.push({ w: 5.5, th: 'Tháng', td: (r) => `<td class="c">${r.soThangCoDiem || 0}</td>` });
      }
    }
    if (colOn('diemTB')) prCols.push({ w: 5.5, th: 'Đ.TB', td: (r) => `<td class="c">${showMonthCols ? `<b>${esc(r.diemTB || '—')}</b>` : esc(r.diemTB || '—')}</td>` });
    if (!showMonthCols && pMeta.isFullYear && colOn('nckh')) prCols.push({ w: 6, th: '+NCKH', td: (r) => `<td class="c">${r.nckh ? '+5' : ''}</td>` });
    if (!showMonthCols && colOn('diemNam')) prCols.push({ w: 6, th: pMeta.isFullYear ? 'Đ.Năm' : 'Đ.Kỳ', td: (r) => `<td class="c"><b>${esc(r.diemNam || '—')}</b></td>` });
    if (colOn('soThangA')) prCols.push({ w: 5, th: 'Th.A', td: (r) => `<td class="c">${r.soThangA || 0}</td>` });
    if (colOn('xepLoaiABC')) prCols.push({ w: pMeta.isFullYear ? 9 : 6.8, th: getYeAbcColLabel(pMeta, false), td: (r) => `<td class="c nw"><b>${esc(fmtYeAbcText(r, pMeta))}</b></td>` });
    if (colOn('xepLoai')) prCols.push({ w: 18, th: pMeta.isFullYear ? 'Xếp loại cuối năm' : 'Xếp loại kỳ', td: (r) => `<td class="l"><b>${esc(r.xepLoaiNam || '')}</b></td>` });
    if (colOn('danhHieu')) prCols.push({ w: 15, th: showMonthCols ? 'Đề nghị' : 'Danh hiệu / Đề nghị', td: (r) => `<td class="l">${esc(r.danhHieu && !/không đề nghị/i.test(r.danhHieu) ? r.danhHieu : '—')}</td>` });
    if (colOn('ghiChu')) prCols.push({ w: 15, th: 'Ghi chú', td: (r) => `<td class="l">${esc(r.ghiChu || '')}</td>` });

    const sumW = prCols.reduce((acc, c) => acc + c.w, 0) || 100;
    const theadHtml = `<tr>${prCols.map((c) => `<th style="width:${(c.w * 100 / sumW).toFixed(1)}%;">${c.th}</th>`).join('')}</tr>`;
    const rowsHtml = (ye.rows || []).map((r, i) => `<tr>${prCols.map((c) => c.td(r, i)).join('')}</tr>`).join('');

    let secNo = 3;
    const opSec = ye.incOpinions !== false
      ? `<p class="sh">${secNo++}. Ý kiến phát biểu, thảo luận</p>${fmtParas(ye.s3YKien)}`
      : '';
    const showYeXinHd = ye.incXinHd === true || (ye.incXinHd !== false && !!String(ye.sXinHd || '').trim());
    const xinHdSec = showYeXinHd
      ? `<p class="sh">${secNo++}. Nội dung đề nghị Hội đồng Thi đua - Khen thưởng xem xét (Xin Hội đồng xét)</p>${fmtParas(ye.sXinHd)}`
      : '';
    const klSec = `<p class="sh">${secNo}. Kết luận của Chủ trì cuộc họp và kiến nghị, đề xuất</p>${fmtParas(ye.s4KetLuan)}`;
    const nnLines = String(ye.noiNhan || '').split('\n').map((s) => s.trim()).filter(Boolean)
      .map((s) => `<div>- ${esc(s.replace(/^[-•]\s*/, ''))}</div>`).join('');
    const soLineHtml = ye.showSoBb !== false ? `<div class="so-bb">Số: ${esc(ye.soBb || '……/BB-KCC')}</div>` : '';
    const subTitleTxt = String(ye.tieuDe || '').trim() || `Họp bình xét thi đua ${perPhrase}`;

    const wordHead = forWord
      ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`
      : `<html lang="vi">`;

    const pageRule = forWord
      ? `@page WordSection1 { size: ${pgSzWord}; mso-page-orientation: ${orient}; margin: 2cm 1.5cm 2cm 3cm; mso-header-margin: 1cm; mso-footer-margin: 1cm; mso-title-page: yes; mso-header: h1; mso-first-header: fh1; }
      div.WordSection1 { page: WordSection1; }
      div.mso-hdr-wrap { mso-element: header; display: none; }
      p.MsoHeader, div.MsoHeader { margin: 0; text-align: center; font-family: "Times New Roman", Times, serif; font-size: 13pt; mso-bidi-font-size: 13.0pt; font-weight: normal; font-style: normal; color: #000; }`
      : `@page { size: A4 ${orient}; margin: 20mm 15mm 20mm 30mm; @top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; } }
      @page :first { @top-center { content: none; } }
      * { box-sizing: border-box; }`;
    return `${forWord ? '' : '<!DOCTYPE html>'}${wordHead}<head><meta charset="UTF-8"><title>Biên bản họp bình xét ${esc(pMeta.shortName)} năm ${ye.year}</title>
    ${forWord ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DifferentFirstPageHeaderFooter/></w:WordDocument></xml><![endif]-->' : ''}
    <style>
      ${pageRule}
      html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { font-family: "Times New Roman", Times, serif; font-size: 13pt; line-height: 1.4; color: #000; background: ${forWord ? '#fff' : '#e2e8f0'}; margin: 0; padding: ${forWord ? '0' : '14px'}; }
      .no-print { max-width: ${pgWPrint}; margin: 0 auto 10px; background: #1e3a8a; color: #fff; padding: 8px 14px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #1e3a8a; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .page { width: ${forWord ? '100%' : pgWPrint}; max-width: 100%; margin: 0 auto; background: #fff; padding: ${forWord ? '0' : '20mm 15mm 20mm 30mm'}; ${forWord ? '' : 'box-shadow: 0 2px 12px rgba(0,0,0,.16);'} }
      table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
      table.hdr td { vertical-align: top; text-align: center; padding: 0; border: none; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; padding: 0; text-align: center; vertical-align: top; }
      .org-p { font-size: 12pt; font-weight: normal; text-transform: uppercase; line-height: 1.25; text-align: center; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; padding: 1pt 0 2.5pt; text-align: center; }
      table.nd-ctr td.nd-sp { height: 1pt; font-size: 1pt; line-height: 1pt; }
      table.nd-ctr td.org-rule { border-top: 0.75pt solid #000; mso-border-top-alt: solid windowtext .75pt; height: 1pt; font-size: 1pt; line-height: 1pt; }
      .so-bb { font-size: 13pt; font-weight: normal; margin-top: 5pt; text-align: center; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; white-space: nowrap; text-align: center; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; line-height: 1.25; padding: 1pt 0 3pt; white-space: nowrap; border-bottom: 1pt solid #000; mso-border-bottom-alt: solid windowtext 1pt; }
      .title-main { text-align: center; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 12pt 0 2pt; }
      table.nd-ctr td.title-sub-td { font-size: 13pt; font-weight: bold; line-height: 1.3; padding: 0 0 4pt; }
      .title-gap { height: 10pt; }
      p.bp { margin: 0 0 6pt 0; text-align: justify; text-indent: 1.27cm; overflow-wrap: break-word; }
      p.sh { margin: 8pt 0 6pt 0; font-weight: bold; font-size: 13pt; text-align: justify; text-indent: 1.27cm; }
      table.dt { width: 100%; border-collapse: collapse; table-layout: auto; margin: 6pt 0 8pt; font-size: ${prCols.length <= 7 ? '13pt' : (prCols.length <= 10 ? '11.5pt' : '10pt')}; line-height: 1.28; }
      table.dt thead { display: table-header-group; }
      table.dt th, table.dt td { border: 0.75pt solid #000; mso-border-alt: solid windowtext .5pt; padding: 3pt 3pt; vertical-align: middle; overflow-wrap: break-word; }
      table.dt th { background: #edf2f7; font-weight: bold; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 3.5pt 2.5pt; }
      table.dt tr { page-break-inside: avoid; break-inside: avoid; }
      table.dt td.c { text-align: center; }
      table.dt td.l { text-align: left; }
      table.dt td.nm { padding-left: 5pt; }
      .nw { white-space: nowrap; }
      table.sign { width: 100%; border-collapse: collapse; margin-top: 14pt; page-break-inside: avoid; break-inside: avoid; }
      table.sign td { border: none; vertical-align: top; text-align: center; width: 50%; padding: 0; }
      .sign-t { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
      .sign-n { font-style: italic; font-size: 13pt; margin-top: 1pt; }
      .sign-nm { font-weight: bold; font-size: 13pt; margin-top: 54pt; }
      .nn { margin-top: 14pt; font-size: 11pt; line-height: 1.32; page-break-inside: avoid; break-inside: avoid; }
      .nn-h { font-weight: bold; font-style: italic; font-size: 12pt; }
      ${forWord ? '' : '@media print { body { background: #fff; padding: 0; } .page { width: auto; margin: 0; padding: 0; box-shadow: none; } .no-print { display: none !important; } }'}
    </style></head><body>
    ${forWord ? '' : `<div class="no-print"><span>📜 Biên bản họp bình xét thi đua ${esc(pMeta.shortName)} năm ${ye.year} — Chuẩn Nghị định 30/2020/NĐ-CP (Khổ A4 ngang)</span><button type="button" onclick="window.print()">🖨️ In A4 ngang / Lưu PDF</button></div>`}
    <div class="WordSection1 page">
      <table class="hdr"><tr>
        <td style="width:46%;">
          <div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, orient === 'landscape' ? 44 : 27) : esc(orgParent)}</div>
          <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
            <tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, orient === 'landscape' ? 44 : 27) : esc(orgUnit)}</td></tr>
            <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
          </table>
          ${soLineHtml}
        </td>
        <td style="width:54%;">
          <div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
            <tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr>
          </table>
        </td>
      </tr></table>

      <div class="title-main">BIÊN BẢN</div>
      <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
        <tr><td colspan="3" class="title-sub-td">${esc(subTitleTxt)}</td></tr>
        <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
      </table>
      <div class="title-gap"></div>

      <p class="bp"><b>Thời gian bắt đầu:</b> ${esc(h1 || '…')} giờ ${esc(m1 || '…')} phút, ngày ${esc(ngD)} tháng ${esc(ngM)} năm ${esc(ngY)}.</p>
      <p class="bp"><b>Địa điểm:</b> ${esc(ye.diaDiem || '')}</p>
      <p class="bp"><b>Thành phần tham dự:</b></p>
      <p class="bp">- Tổng số viên chức, người lao động: <b>${ye.tong || 0}</b> người.</p>
      <p class="bp">- Có mặt: <b>${ye.coMat || 0}/${ye.tong || 0}</b> người.</p>
      <p class="bp">- Vắng mặt: <b>${ye.vang || 0}</b> người${ye.vangChiTiet ? ' (' + esc(ye.vangChiTiet) + ')' : ''}.</p>
      <p class="bp">- Chủ trì: Ông/Bà <b>${esc(ye.chuTri || '…………………………………')}</b> – Chức vụ: ${esc(ye.chuTriCv || '………………………')}.</p>
      <p class="bp">- Thư ký: Ông/Bà <b>${esc(ye.thuKy || '…………………………………')}</b> – Chức vụ: ${esc(ye.thuKyCv || '………………………')}.</p>

      <p class="sh">Nội dung:</p>
      ${ye.incCanCu !== false ? (() => {
        const ccLines = String(ye.canCuText || defaultYeCanCuText(ye.year, pMeta, ye.ngayHop)).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        return ccLines.map((ln, idxL) => {
          const t = /[;.,:]$/.test(ln) ? ln : (ln + (idxL === ccLines.length - 1 ? '.' : ';'));
          return `<p class="bp" style="font-style:italic; margin:0 0 3pt 0;">${esc(t)}</p>`;
        }).join('');
      })() : ''}
      <p class="sh">1. Tóm tắt kết quả thực hiện nhiệm vụ ${esc(perPhrase)}</p>
      ${fmtParas(ye.s1TongKet)}
      <p class="sh">2. Kết quả tổng hợp điểm thi đua và bình xét, đánh giá xếp loại ${esc(perPhrase)}</p>
      <table class="dt">
        <thead>${theadHtml}</thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${(() => {
        const rawSum = ye.s2TomTatCustom ? String(ye.s2TomTat || '') : buildYeAutoSummaryText(ye, pMeta, sum);
        const lines = rawSum.split('\n').map((s) => s.trim()).filter(Boolean);
        return lines.map((ln) => {
          const m = ln.match(/^([-•]\s*)?([^:]{2,95}:)(\s*.*)$/);
          if (m) return `<p class="bp">${esc(m[1] || '')}<b>${esc(m[2])}</b>${esc(m[3])}</p>`;
          return `<p class="bp">${esc(ln)}</p>`;
        }).join('');
      })()}
      ${opSec}
      ${xinHdSec}
      ${klSec}
      ${ye.incVote ? (() => {
        const vy = Math.max(0, parseInt(ye.voteYes, 10) || 0);
        const vt = Math.max(0, parseInt(ye.voteTotal, 10) || 0);
        const pctV = vt > 0 ? Math.round((vy * 1000) / vt) / 10 : 0;
        const passTxt = vt > 0 ? (pctV >= 75 ? 'đạt tỷ lệ ≥ 75% theo Điều 20 Quy chế TĐKT Bệnh viện' : 'chưa đạt ngưỡng 75% theo Điều 20 Quy chế TĐKT Bệnh viện') : '';
        return `<p class="bp"><b>Kết quả biểu quyết thông qua:</b> <b>${vy}/${vt}</b> thành viên dự họp tán thành (tỷ lệ <b>${pctV}%</b>${passTxt ? ' — ' + passTxt : ''}).</p>`;
      })() : ''}
      <p class="bp">Cuộc họp kết thúc vào lúc ${esc(h2 || '…')} giờ ${esc(m2 || '…')} phút cùng ngày. Nội dung biên bản đã được thông qua trước toàn thể cuộc họp và thống nhất ký tên./.</p>
      <table class="sign"><tr>
        <td><div class="sign-t">THƯ KÝ</div><div class="sign-n">(Ký, ghi rõ họ tên)</div><div class="sign-nm">${esc(ye.thuKy || '')}</div></td>
        <td><div class="sign-t">CHỦ TRÌ</div><div class="sign-n">(Ký, ghi rõ họ tên)</div><div class="sign-nm">${esc(ye.chuTri || '')}</div></td>
      </tr></table>
      ${ye.showNoiNhan && nnLines ? `<div class="nn"><div class="nn-h">Nơi nhận:</div>${nnLines}</div>` : ''}
    </div>
    ${forWord ? `<div class="mso-hdr-wrap"><div style="mso-element:header" id="fh1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;">&nbsp;</p></div><div style="mso-element:header" id="h1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;color:#000;"><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;"><span style="mso-element:field-begin"></span> PAGE <span style="mso-element:field-separator"></span></span><![endif]--><span>2</span><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;"><span style="mso-element:field-end"></span></span><![endif]--></p></div></div>` : ''}
    </body></html>`;
  }

  function renderYearEndBbTab(wrap) {
    const ye = ensureYearEndModel(false);
    if (!ye) return;
    const pMeta = getPeriodMeta(ye.period);
    const savedMap = getSavedPeriodBbMap(st.data);
    const isSavedOnD1 = !!savedMap[pMeta.key];
    const extraCustomKeys = Object.keys(savedMap).filter((k) => !PERIOD_PRESETS.some((p) => p.key === k));
    if (!PERIOD_PRESETS.some((p) => p.key === pMeta.key) && !extraCustomKeys.includes(pMeta.key)) {
      extraCustomKeys.push(pMeta.key);
    }
    const sum = summarizeYearEndRows(ye.rows, pMeta);
    const dis = st.canEdit ? '' : ' disabled';
    const showMonthCols = !pMeta.isFullYear && pMeta.count <= 6;
    const mArr = Array.from({ length: pMeta.count }, (_, i) => pMeta.mFrom + i);
    const mOpts = Array.from({ length: 12 }, (_, i) => i + 1);
    const perPhrase = pMeta.isFullYear ? `năm ${ye.year}` : `${pMeta.label} năm ${ye.year}`;

    const presetBtns = PERIOD_PRESETS.map((p) => {
      const sv = !!savedMap[p.key];
      return `<button type="button" class="ytd-per-btn${pMeta.key === p.key ? ' on' : ''}" data-ye-per="${escAttr(p.key)}" title="${sv ? 'Đã lưu trên D1' : 'Chưa lưu — bấm để soạn biên bản kỳ này'}">${esc(p.btn)}${sv ? '<span class="sv-dot" title="Đã lưu D1"></span>' : ''}</button>`;
    }).join('');
    const customSavedBtns = extraCustomKeys.map((ck) => {
      const cm = getPeriodMeta(ck);
      const sv = !!savedMap[ck];
      return `<button type="button" class="ytd-per-btn${pMeta.key === ck ? ' on' : ''}" data-ye-per="${escAttr(ck)}">📌 ${esc(cm.btn)}${sv ? '<span class="sv-dot" title="Đã lưu D1"></span>' : ''}</button>`;
    }).join('');

    const actBar = $('ytdYeActionBar');
    if (actBar) {
      actBar.style.display = 'flex';
      actBar.innerHTML = `
        <div class="ytd-ye-actbar-btns">
          <button type="button" id="yeBtnTdktRef" class="btn-ghost-light" style="padding:4px 9px; font-size:.74rem; border:1.5px solid #f59e0b; color:#92400e; background:#fffbeb; font-weight:800;" title="Mở popup tra cứu Quy chế TĐKT 2026 (Luật 06/2026, NĐ 368/2026, QĐ 127/2026, QĐ 1504/QĐ-SYT &amp; Quy chế BV Phổi) + Máy tính trần tỷ lệ &amp; tiền thưởng">📖 Quy chế TĐKT 2026</button>
          ${st.canEdit ? '<button type="button" id="yeBtnAutoSug" class="btn-ghost-light" style="padding:4px 9px; font-size:.74rem; border:1px solid #0ea5e9; color:#0369a1; font-weight:800;">🔄 Tự đề xuất xếp loại</button>' : ''}
          ${st.canEdit ? '<button type="button" id="yeBtnSaveD1" class="btn btn-green" style="padding:4px 11px; font-size:.75rem; background:#16a34a;" title="Lưu đè cập nhật biên bản đang mở">💾 Lưu</button><button type="button" id="yeBtnSaveNewD1" class="btn btn-green" style="padding:4px 11px; font-size:.75rem; background:#0f766e;" title="Lưu thành một bản biên bản mới riêng biệt trên D1 (không ghi đè bản hiện tại)">📄 Lưu file mới</button>' : ''}
          <button type="button" id="yeBtnExcel" class="btn btn-green" style="padding:4px 10px; font-size:.75rem; background:#0f766e;" title="Xuất Excel (.xlsx) tổng hợp điểm &amp; xếp loại riêng kỳ này">📊 Excel kỳ này</button>
          <button type="button" id="yeBtnWord" class="btn btn-green" style="padding:4px 10px; font-size:.75rem; background:#0369a1;">📝 Xuất Word (.docx)</button>
          <button type="button" id="yeBtnPrint" class="btn btn-green" style="padding:4px 10px; font-size:.75rem; background:#334155;">🖨️ In A4 (NĐ 30)</button>
          <button type="button" id="yeBtnAwardWord" class="btn btn-green" style="padding:4px 10px; font-size:.75rem; background:#7c3aed;" title="Xuất Word Phụ lục Danh sách đề nghị khen thưởng của kỳ này">🏅 Word DS Khen thưởng</button>
          <button type="button" id="yeBtnAwardPrint" class="btn btn-green" style="padding:4px 10px; font-size:.75rem; background:#b45309;" title="In A4 ngang Phụ lục Danh sách đề nghị khen thưởng chuẩn NĐ 30">🖨️ In DS Khen thưởng</button>
          ${st.canEdit && isSavedOnD1 ? '<button type="button" id="yeBtnDelD1" class="btn-ghost-light" style="padding:4px 9px; font-size:.74rem; border:1px solid #fca5a5; background:#fef2f2; color:#b91c1c; font-weight:800;" title="Xóa biên bản đã lưu của kỳ này trên D1">🗑️ Xóa BB</button>' : ''}
        </div>`;
    }

    const sumBarHtml = buildYeSumBarHtml(ye, pMeta, sum);
    if (!ye.s2TomTatCustom) ye.s2TomTat = buildYeAutoSummaryText(ye, pMeta, sum);

    const savedKeysAll = Object.keys(savedMap).sort((a, b) => String((savedMap[b] && savedMap[b].updatedAt) || '').localeCompare(String((savedMap[a] && savedMap[a].updatedAt) || '')));
    const savedSelectHtml = `<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:6px 10px;margin-bottom:8px;">
      <span style="font-size:.76rem;font-weight:800;color:#1e3a8a;white-space:nowrap;">📂 Biên bản đã lưu (${savedKeysAll.length}):</span>
      <select id="yeSavedSelect" style="flex:1;min-width:220px;border:1px solid #93c5fd;border-radius:6px;padding:4px 8px;font-size:13px !important;font-weight:700;background:#fff;color:#0f172a;">
        <option value="">${savedKeysAll.length ? '— Chọn biên bản đã lưu trên D1 —' : '— Chưa có biên bản nào lưu trên D1 năm ' + ye.year + ' —'}</option>
        ${savedKeysAll.map((sk) => {
          const item = savedMap[sk] || {};
          const sm = getPeriodMeta(sk);
          const lbl = `[${sm.shortName}${sm.isCopy ? ' · Bản lưu mới' : ''}] ${item.soBb ? item.soBb + ' · ' : ''}${String(item.tieuDe || '').slice(0, 56)}${item.updatedAt ? ' (' + item.updatedAt + ')' : ''}`;
          return `<option value="${escAttr(sk)}"${pMeta.key === sk ? ' selected' : ''}>${esc(lbl)}</option>`;
        }).join('')}
      </select>
    </div>`;

    wrap.innerHTML = `
      ${savedSelectHtml}
      <div class="ytd-per-bar">
        <span style="font-size:.75rem;font-weight:800;color:#1e3a8a;">📆 Chọn kỳ biên bản:</span>
        ${presetBtns}
        ${customSavedBtns}
        <span class="ytd-per-custom" title="Tạo biên bản theo khoảng tháng bất kỳ (VD: 2 tháng, 4 tháng, 5 tháng, 8 tháng...)">
          <span>Tùy chọn:</span>
          <select id="yeCustomFrom">${mOpts.map((m) => `<option value="${m}"${m === pMeta.mFrom ? ' selected' : ''}>T${m}</option>`).join('')}</select>
          <span>→</span>
          <select id="yeCustomTo">${mOpts.map((m) => `<option value="${m}"${m === pMeta.mTo ? ' selected' : ''}>T${m}</option>`).join('')}</select>
          <button type="button" id="yeBtnApplyCustomPer" class="btn-ghost-light" style="padding:2px 7px;font-size:.72rem;border:1px solid #3b82f6;color:#1d4ed8;font-weight:800;">Áp kỳ</button>
        </span>
      </div>

      <div class="ytd-ye-card">
        <h4>
          <span>📜 Biên bản họp bình xét thi đua ${esc(pMeta.shortName)} năm ${ye.year}${ye.updatedAt ? ` <span style="font-size:.71rem;color:#64748b;font-weight:600;">(Đã lưu ${esc(ye.updatedAt)}${ye.updatedBy ? ' · ' + esc(ye.updatedBy) : ''})</span>` : ' <span style="font-size:.71rem;color:#b45309;font-weight:700;">(Chưa lưu D1)</span>'}</span>
        </h4>
        <div class="ytd-ye-grid">
          <div class="ytd-ye-f"><span>Số biên bản <input type="checkbox" id="yeShowSoBb"${ye.showSoBb ? ' checked' : ''}${dis} style="width:auto;vertical-align:middle;" title="Bật/tắt in số biên bản"></span><div style="display:flex;gap:4px;align-items:center;"><input type="text" id="yeSoBbInput" data-yef="soBb" value="${escAttr(ye.soBb || '')}"${dis} style="flex:1;min-width:0;">${st.canEdit ? '<button type="button" id="yeBtnAutoSo" class="btn-ghost-light" title="Tự động lấy số biên bản kế tiếp theo năm trên D1" style="padding:3px 7px;font-size:.7rem;border:1px solid #0d9488;color:#0f766e;background:#f0fdfa;font-weight:800;white-space:nowrap;">🔢 Lấy số</button>' : ''}</div><div id="yeSoWarn" style="display:none;font-size:.69rem;font-weight:700;margin-top:2px;"></div></div>
          <label class="ytd-ye-f">Ngày họp<input type="date" data-yef="ngayHop" value="${escAttr(ye.ngayHop || '')}"${dis}></label>
          <label class="ytd-ye-f">Giờ bắt đầu<input type="time" data-yef="gioBd" value="${escAttr(ye.gioBd || '14:00')}"${dis}></label>
          <label class="ytd-ye-f">Giờ kết thúc<input type="time" data-yef="gioKt" value="${escAttr(ye.gioKt || '16:30')}"${dis}></label>
          <label class="ytd-ye-f">Chủ trì<input type="text" data-yef="chuTri" value="${escAttr(ye.chuTri || '')}"${dis}></label>
          <label class="ytd-ye-f">Chức vụ Chủ trì<input type="text" data-yef="chuTriCv" value="${escAttr(ye.chuTriCv || '')}"${dis}></label>
          <label class="ytd-ye-f">Thư ký<input type="text" data-yef="thuKy" value="${escAttr(ye.thuKy || '')}"${dis}></label>
          <label class="ytd-ye-f">Chức vụ Thư ký<input type="text" data-yef="thuKyCv" value="${escAttr(ye.thuKyCv || '')}"${dis}></label>
          <label class="ytd-ye-f">Tổng quân số<input type="number" min="0" data-yef="tong" value="${escAttr(ye.tong ?? 0)}"${dis}></label>
          <label class="ytd-ye-f">Có mặt<input type="number" min="0" data-yef="coMat" value="${escAttr(ye.coMat ?? 0)}"${dis}></label>
          <label class="ytd-ye-f">Vắng mặt<input type="number" min="0" data-yef="vang" value="${escAttr(ye.vang ?? 0)}"${dis}></label>
          <label class="ytd-ye-f">Lý do vắng (nếu có)<input type="text" data-yef="vangChiTiet" value="${escAttr(ye.vangChiTiet || '')}"${dis}></label>
          ${st.canEdit ? '<button type="button" id="yeBtnQuanSo" class="btn-ghost-light" style="align-self:end;padding:5px 11px;font-size:.76rem;border:1px solid #14b8a6;color:#0f766e;background:#f0fdfa;font-weight:800;">📥 Lấy quân số từ chấm công</button>' : ''}
        </div>
        <div class="ytd-ye-grid" style="margin-top:7px;">
          <label class="ytd-ye-f">Trích yếu / Tiêu đề cuộc họp<input type="text" data-yef="tieuDe" value="${escAttr(ye.tieuDe || '')}"${dis}></label>
          <label class="ytd-ye-f">Địa điểm họp<input type="text" data-yef="diaDiem" value="${escAttr(ye.diaDiem || '')}"${dis}></label>
        </div>
      </div>

      <div class="ytd-ye-card">
        <h4 style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;"><span>2. Bảng tổng hợp điểm &amp; bình xét xếp loại ${esc(perPhrase)} (${ye.rows.length} viên chức, người lao động · Kỳ T${pMeta.mFrom}–T${pMeta.mTo}${(st.data && st.data.asOfDate) ? ' · tính đến ' + esc(dmySlash(st.data.asOfDate)) : ''})</span>${st.canEdit ? '<button type="button" id="yeBtnSyncAtDate" class="btn-ghost-light" style="padding:3px 9px;font-size:.72rem;border:1px solid #14b8a6;color:#0f766e;background:#f0fdfa;font-weight:800;" title="Cập nhật lại danh sách nhân sự còn làm việc tại khoa và điểm các tháng tính đến đúng Ngày họp của biên bản này (tự bỏ người đã chuyển đi)">🔄 Lấy NS &amp; điểm tại ngày họp</button>' : ''}</h4>
        <div id="yeSumBar" class="ytd-ye-sum"${sumBarHtml ? '' : ' style="display:none;"'}>
          ${sumBarHtml}
        </div>
        ${(() => {
          const tCols = getYeToggleableCols(pMeta);
          const hidCnt = tCols.filter((c) => !isYeColOn(ye, c.key)).length;
          return `<div id="yeColBar" class="ytd-ye-cols">
            <span class="ytd-ye-cols-lbl">🎛️ Bật/tắt cột (hiển thị, in &amp; xuất):</span>
            ${tCols.map((c) => {
              const on = isYeColOn(ye, c.key);
              return `<label class="ytd-ye-col-chip${on ? ' on' : ''}"><input type="checkbox" data-ye-col="${escAttr(c.key)}"${on ? ' checked' : ''}>${esc(c.label)}</label>`;
            }).join('')}
            ${hidCnt ? '<button type="button" id="yeBtnShowAllCols" class="ytd-ye-cols-reset">↺ Hiện tất cả</button>' : ''}
          </div>`;
        })()}
        <div class="ytd-tbl-wrap" id="yeTblWrap" style="max-height:42vh;">
          <table class="ytd-tbl ytd-ye-tbl">
            <thead><tr>
              <th style="width:38px;">STT</th><th style="min-width:160px;">Họ và tên</th>
              ${isYeColOn(ye, 'chucdanh') ? '<th style="width:64px;">CV</th>' : ''}
              ${isYeColOn(ye, 'months') ? (showMonthCols ? mArr.map((m) => `<th style="width:50px;">T${m}</th>`).join('') : '<th style="width:46px;">Tháng</th>') : ''}
              ${isYeColOn(ye, 'diemTB') ? '<th style="width:52px;">Đ.TB</th>' : ''}
              ${pMeta.isFullYear && isYeColOn(ye, 'nckh') ? '<th style="width:48px;">+NCKH</th>' : ''}
              ${(pMeta.isFullYear || !showMonthCols) && isYeColOn(ye, 'diemNam') ? `<th style="width:58px;">${pMeta.isFullYear ? 'Đ.Năm' : 'Đ.Kỳ'}</th>` : ''}
              ${isYeColOn(ye, 'soThangA') ? '<th style="width:46px;">Th.A</th>' : ''}
              ${isYeColOn(ye, 'xepLoaiABC') ? `<th style="min-width:${pMeta.isFullYear ? '92px' : '76px'};">${getYeAbcColLabel(pMeta, true)}</th>` : ''}
              ${isYeColOn(ye, 'xepLoai') ? `<th style="min-width:185px;">${pMeta.isFullYear ? 'Xếp loại cuối năm' : 'Xếp loại kỳ'}</th>` : ''}
              ${isYeColOn(ye, 'danhHieu') ? '<th style="min-width:155px;">Danh hiệu / Đề nghị</th>' : ''}
              ${isYeColOn(ye, 'ghiChu') ? '<th style="min-width:165px;">Ghi chú</th>' : ''}
              ${st.canEdit ? '<th style="width:42px;">Xóa</th>' : ''}
            </tr></thead>
            <tbody>${ye.rows.map((r, idx) => `<tr>
              <td><b>${idx + 1}</b></td>
              <td style="text-align:left;font-weight:700;white-space:nowrap;">${esc(r.ten)}<div style="font-size:.65rem;color:#64748b;font-weight:600;">${esc(r.xetNamMuc || '')}</div></td>
              ${isYeColOn(ye, 'chucdanh') ? `<td>${esc(r.chucdanh || '')}</td>` : ''}
              ${isYeColOn(ye, 'months') ? (showMonthCols
                ? mArr.map((m) => {
                    const mc = r._monthVals && r._monthVals[m];
                    return `<td class="${mc && mc.fromPrevDept ? 'c-prev' : (mc && mc.fromExcel ? 'c-excel' : cellScoreClass(mc))}">${esc(mc ? cellScoreText(mc) : '')}</td>`;
                  }).join('')
                : `<td><b>${r.soThangCoDiem || 0}</b></td>`) : ''}
              ${isYeColOn(ye, 'diemTB') ? `<td style="color:#0f766e;font-weight:800;">${esc(r.diemTB || '—')}</td>` : ''}
              ${pMeta.isFullYear && isYeColOn(ye, 'nckh') ? `<td style="color:#0f766e;font-weight:800;">${r.nckh ? '+5' : ''}</td>` : ''}
              ${(pMeta.isFullYear || !showMonthCols) && isYeColOn(ye, 'diemNam') ? `<td style="color:#0f766e;font-weight:800;">${esc(r.diemNam || '—')}</td>` : ''}
              ${isYeColOn(ye, 'soThangA') ? `<td><b>${r.soThangA || 0}</b></td>` : ''}
              ${isYeColOn(ye, 'xepLoaiABC') ? `<td><div class="ytd-abc-cell"><select data-yer-abc="${idx}" data-tdkt-tip-k="abc" data-tdkt-tip-row="${idx}" class="ytd-abc-sel ${yeAbcCls(r.xepLoaiABC)}"${dis}>${YE_ABC_OPTS.map((o) => `<option value="${escAttr(o)}" title="${escAttr(buildTdktPlainTitle('abc', o))}"${String(r.xepLoaiABC || '') === o ? ' selected' : ''}>${o ? esc(o) : '—'}</option>`).join('')}</select>${pMeta.isFullYear ? `<select data-yer-abcky="${idx}" class="ytd-abcky-sel" title="Mức thời gian xét xếp loại A/B/C: 12 tháng hoặc 6 tháng (tính cả thời gian nghỉ thai sản theo Đ.4.5 NĐ 368/2026)"${dis}>${YE_ABC_KY_OPTS.map((k) => `<option value="${escAttr(k)}"${String(r.xepLoaiABCKy || '') === k ? ' selected' : ''}>${k === '12T' ? '12 th' : (k === '6T' ? '6 th' : '—')}</option>`).join('')}</select>` : ''}</div></td>` : ''}
              ${isYeColOn(ye, 'xepLoai') ? `<td><select data-yer-xl="${idx}" data-tdkt-tip-k="xl" data-tdkt-tip-row="${idx}"${dis}>${YE_XL_OPTS.map((o) => `<option value="${escAttr(o)}" title="${escAttr(buildTdktPlainTitle('xl', o))}"${r.xepLoaiNam === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></td>` : ''}
              ${isYeColOn(ye, 'danhHieu') ? `<td><select data-yer-dh="${idx}" data-tdkt-tip-k="dh" data-tdkt-tip-row="${idx}"${dis}>${YE_DH_OPTS.map((o) => `<option value="${escAttr(o)}" title="${escAttr(buildTdktPlainTitle('dh', o))}"${r.danhHieu === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></td>` : ''}
              ${isYeColOn(ye, 'ghiChu') ? `<td><input type="text" data-yer-gc="${idx}" value="${escAttr(r.ghiChu || '')}" placeholder="Ghi chú..."${dis}></td>` : ''}
              ${st.canEdit ? `<td><button type="button" class="ye-row-del" data-ye-del="${idx}" title="Xóa dòng nhân sự này khỏi Biên bản bình xét" style="border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;border-radius:5px;padding:2px 6px;cursor:pointer;font-size:.74rem;">🗑️</button></td>` : ''}
            </tr>`).join('')}</tbody>
          </table>
        </div>
        <div class="ytd-ye-sum-edit">
          <div class="ytd-ye-sum-edit-head">
            <span>📝 Tóm tắt kết quả dưới bảng (tự bật/tắt theo cột phía trên · cho phép sửa trước khi in/xuất Word) <span id="yeSumModeBadge" style="font-size:.69rem;padding:1px 7px;border-radius:999px;${ye.s2TomTatCustom ? 'background:#fef3c7;color:#92400e;border:1px solid #fcd34d;' : 'background:#dcfce7;color:#166534;border:1px solid #86efac;'}">${ye.s2TomTatCustom ? '✏️ Đã chỉnh sửa tay' : '✨ Tự động theo cột'}</span></span>
            ${st.canEdit ? '<button type="button" id="yeBtnAutoSum" class="btn-ghost-light" style="padding:2px 8px;font-size:.71rem;border:1px solid #60a5fa;color:#1d4ed8;background:#fff;font-weight:800;" title="Tạo lại nội dung tóm tắt tự động từ bảng và các cột đang bật">🔄 Tạo lại tự động</button>' : ''}
          </div>
          <textarea id="yeS2TomTat" data-yef="s2TomTat" placeholder="Nội dung tóm tắt dưới bảng (mỗi ý 1 dòng, tự ẩn mục tương ứng khi tắt cột). Để trống nếu không muốn in tóm tắt."${dis}>${esc(ye.s2TomTat || '')}</textarea>
        </div>
      </div>

      <div class="ytd-ye-card">
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:7px 9px; margin-bottom:8px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
            <label style="display:inline-flex; align-items:center; gap:5px; font-size:.76rem; font-weight:800; color:#1e3a8a; cursor:pointer;">
              <input type="checkbox" id="yeIncCanCu"${ye.incCanCu !== false ? ' checked' : ''}${dis} style="width:auto;"> ⚖️ Chèn phần “Căn cứ pháp lý TĐKT 2026” đầu biên bản (Bắt buộc theo Đ.18 QC BV — mặc định BẬT)
            </label>
            ${st.canEdit ? '<button type="button" id="yeBtnAutoCanCu" class="btn-ghost-light" style="padding:2px 8px; font-size:.71rem; border:1px solid #93c5fd; color:#1d4ed8; background:#fff; font-weight:700;">✨ Gợi ý mặc định 2026</button>' : ''}
          </div>
          <textarea id="yeCanCuText" data-yef="canCuText" rows="4" style="width:100%; margin-top:5px;${ye.incCanCu === false ? ' display:none;' : ''}"${dis}>${esc(ye.canCuText || defaultYeCanCuText(ye.year, pMeta))}</textarea>
        </div>
        <div class="ytd-ye-grid" style="grid-template-columns:1fr 1fr;">
          <label class="ytd-ye-f">1. Tóm tắt kết quả thực hiện nhiệm vụ ${esc(perPhrase)}<textarea data-yef="s1TongKet"${dis}>${esc(ye.s1TongKet || '')}</textarea></label>
          <label class="ytd-ye-f"><span>3. Ý kiến phát biểu, thảo luận <input type="checkbox" id="yeIncOp"${ye.incOpinions !== false ? ' checked' : ''}${dis} style="width:auto;vertical-align:middle;"> (bật/tắt in mục này)</span><textarea data-yef="s3YKien"${dis}>${esc(ye.s3YKien || '')}</textarea></label>
          <div class="ytd-ye-f" style="grid-column:1 / -1; background:#faf5ff; border:1.5px solid #d8b4fe; border-radius:9px; padding:8px 10px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <span style="color:#6b21a8; font-weight:800;">🏛️ Mục Xin Hội đồng xét (Đề nghị Hội đồng Thi đua - Khen thưởng xem xét)</span>
              <span style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <label style="display:inline-flex; align-items:center; gap:4px; color:#581c87; font-size:.73rem; font-weight:800; cursor:pointer;">
                  <input type="checkbox" id="yeIncXinHd"${ye.incXinHd ? ' checked' : ''}${dis} style="width:auto;"> Bật/tắt in mục này
                </label>
                ${st.canEdit ? '<button type="button" id="yeBtnAutoXinHd" class="btn-ghost-light" style="padding:2px 9px; font-size:.72rem; border:1px solid #c084fc; color:#6b21a8; background:#fff; font-weight:800;" title="Tự động gom các cá nhân có xếp loại Xin HĐ xét từ bảng trên vào mục này">⚡ Tự gom người Xin HĐ xét</button>' : ''}
              </span>
            </div>
            <textarea id="yeSXinHd" data-yef="sXinHd" placeholder="Nhập các trường hợp và nội dung đề nghị Hội đồng xét (mỗi trường hợp 1 dòng, VD: - Ông/Bà Nguyễn Văn A (ĐD) — đề nghị Hội đồng xem xét xếp loại...). Để trống nếu không có."${dis}>${esc(ye.sXinHd || '')}</textarea>
          </div>
          <label class="ytd-ye-f">Kết luận của Chủ trì &amp; kiến nghị đề xuất<textarea data-yef="s4KetLuan"${dis}>${esc(ye.s4KetLuan || '')}</textarea></label>
          <div style="grid-column:1 / -1; background:#f0fdf4; border:1px solid #86efac; border-radius:8px; padding:7px 9px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:.76rem;">
            <label style="display:inline-flex; align-items:center; gap:5px; font-weight:800; color:#166534; cursor:pointer;">
              <input type="checkbox" id="yeIncVote"${ye.incVote ? ' checked' : ''}${dis} style="width:auto;"> 🗳️ Ghi kết quả biểu quyết / tỷ lệ phiếu (Đ.18.1b &amp; Đ.20 QC BV ≥ 75%)
            </label>
            <span style="display:inline-flex; align-items:center; gap:5px;">
              Tán thành: <input type="number" id="yeVoteYes" data-yef="voteYes" min="0" value="${Number(ye.voteYes ?? ye.coMat ?? 0)}"${dis} style="width:62px; padding:3px 6px; border:1px solid #86efac; border-radius:6px; font-weight:800;">
              / Tổng dự họp: <input type="number" id="yeVoteTotal" data-yef="voteTotal" min="0" value="${Number(ye.voteTotal ?? ye.coMat ?? 0)}"${dis} style="width:62px; padding:3px 6px; border:1px solid #86efac; border-radius:6px; font-weight:800;">
              <b id="yeVotePctLbl" style="color:#15803d;">(${(Number(ye.voteTotal ?? ye.coMat ?? 0) > 0 ? Math.round((Number(ye.voteYes ?? ye.coMat ?? 0) * 1000) / Number(ye.voteTotal ?? ye.coMat ?? 0)) / 10 : 0)}%)</b>
            </span>
          </div>
          <label class="ytd-ye-f"><span>Nơi nhận <input type="checkbox" id="yeShowNn"${ye.showNoiNhan !== false ? ' checked' : ''}${dis} style="width:auto;vertical-align:middle;"> (bật/tắt in)</span><textarea data-yef="noiNhan"${dis}>${esc(ye.noiNhan || '')}</textarea></label>
        </div>
      </div>`;
  }

  function parseScoreAndGradeClient(rawVal, rawXl) {
    let diem = String(rawVal == null ? '' : rawVal).trim();
    let xl = String(rawXl == null ? '' : rawXl).trim();
    const tryExt = (str) => {
      const s = String(str || '').trim();
      if (!s) return null;
      const m = s.match(/^(-?\d+(?:[.,]\d+)?)\s*(?:[-–—\/(\s]*([ABCD])\)?)?$/i);
      if (!m) return null;
      const n = parseFloat(m[1].replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 100) return null;
      return { score: Math.round(n * 100) / 100, grade: m[2] ? m[2].toUpperCase() : '' };
    };
    let ext = tryExt(diem);
    if (!ext && !diem && xl) {
      const fromXl = tryExt(xl);
      if (fromXl) { ext = fromXl; xl = fromXl.grade || ''; }
    }
    if (ext) {
      const outXl = ext.grade || (/^[ABCD]$/i.test(xl) ? xl.toUpperCase() : '') || (ext.score >= 91 ? 'A' : (ext.score >= 81 ? 'B' : (ext.score >= 70 ? 'C' : 'D')));
      return { score: ext.score, diem: String(ext.score), xl: outXl };
    }
    const comb = diem || xl;
    const u = norm(comb);
    if (!u) return { score: null, diem: '', xl: '' };
    if (/khong\s*xet|k\.?\s*xet|^kx$/.test(u)) return { score: null, diem: '', xl: 'Không xét' };
    if (/xin\s*hd|hoi\s*dong|^hd$/.test(u)) return { score: null, diem: '', xl: 'Xin HĐ xét' };
    if (/^[abcd]$/.test(u)) return { score: null, diem: '', xl: u.toUpperCase() };
    return { score: null, diem: '', xl: xl || diem };
  }

  function canonNameKeyClient(ten) {
    const w = norm(String(ten || '').replace(/[.·_-]+/g, ' ')).split(/\s+/).filter(Boolean);
    if (!w.length) return '';
    if (w.length >= 2) {
      if (w[0] === 'ng') w[0] = 'nguyen';
      else if (w[0] === 'tr') w[0] = 'tran';
      else if (w[0] === 'ph') w[0] = 'pham';
    }
    for (let i = 1; i < w.length - 1; i++) {
      if (w[i] === 't') w[i] = 'thi';
      else if (w[i] === 'v') w[i] = 'van';
    }
    return w.join(' ');
  }

  let ytdEditMode = false;
  let ytdEditDraft = [];
  let ytdEditAliases = {};
  let ytdEditHiddenNks = [];
  let ytdMergeSrcIdx = -1;

  function cellInputDisplay(cell) {
    if (!cell) return '';
    if (cell.score !== null && cell.score !== undefined) return String(cell.score);
    if (cell.xepLoai && !['A', 'B', 'C', 'D'].includes(String(cell.xepLoai).toUpperCase())) return cell.xepLoai;
    return cell.diemRaw || cell.xepLoai || '';
  }

  function enterYtdEditMode(focusRowIdx) {
    if (!st.canEdit || !st.data) return;
    st.tab = 'scores';
    document.querySelectorAll('#ytdTabs .ytd-tab').forEach((x) => x.classList.toggle('on', x.dataset.ytdTab === 'scores'));
    const rows = (st.data && Array.isArray(st.data.rows)) ? st.data.rows : [];
    const meta = (st.data && st.data.excelImportMeta) || {};
    ytdEditAliases = Object.assign({}, (meta.aliases && typeof meta.aliases === 'object') ? meta.aliases : {});
    ytdEditHiddenNks = Array.isArray(meta.hiddenNks) ? meta.hiddenNks.slice() : [];
    ytdMergeSrcIdx = -1;
    ytdEditDraft = rows.map((r) => {
      const mVals = {}, hadM = {}, minVals = {}, hadMin = {};
      for (let m = 1; m <= 12; m++) {
        const c = r.months && r.months[m];
        const mc = r.minuteMonths && r.minuteMonths[m];
        mVals[m] = cellInputDisplay(c);
        hadM[m] = !!c;
        minVals[m] = cellInputDisplay(mc);
        hadMin[m] = !!mc;
      }
      return {
        origTen: r.ten,
        origCd: r.chucdanh || '',
        origNk: norm(r.ten).replace(/\s+/g, ''),
        ten: r.ten,
        chucdanh: r.chucdanh || '',
        months: mVals,
        hadMonth: hadM,
        minuteVals: minVals,
        hadMinute: hadMin,
        isManualRow: !Object.values(hadMin).some(Boolean),
      };
    });
    ytdEditMode = true;
    renderCurrentTab();
    if (typeof focusRowIdx === 'number' && focusRowIdx >= 0) {
      const targetIn = $('ytdContent')?.querySelector(`.ytd-ed-name[data-ed-i="${focusRowIdx}"]`);
      if (targetIn) { targetIn.focus(); targetIn.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }
    say('✏️ Đang ở chế độ chỉnh sửa bảng điểm — chỉnh xong bấm "💾 Lưu chỉnh sửa lên D1".', false);
  }

  function exitYtdEditMode() {
    ytdEditMode = false;
    ytdEditDraft = [];
    ytdMergeSrcIdx = -1;
    renderCurrentTab();
  }

  function calcDraftRowStats(dr) {
    let cnt = 0, sum = 0;
    for (let m = 1; m <= 12; m++) {
      const p = parseScoreAndGradeClient(dr.months[m], '');
      if (p.score !== null) { cnt++; sum += p.score; }
    }
    return { cnt, avg: cnt > 0 ? Math.round((sum / cnt) * 100) / 100 : null };
  }

  async function saveYtdEditDraft() {
    if (!st.canEdit || !ytdEditMode) return;
    const outRows = [];
    const aliases = Object.assign({}, ytdEditAliases);
    const hiddenSet = new Set(ytdEditHiddenNks);

    ytdEditDraft.forEach((dr) => {
      const ten = String(dr.ten || '').trim();
      if (!ten) return;
      const newNk = norm(ten).replace(/\s+/g, '');
      if (dr.origNk && newNk && dr.origNk !== newNk) {
        aliases[dr.origNk] = newNk;
      }
      hiddenSet.delete(newNk);
      const months = {};
      let hasManualMonth = false;
      for (let m = 1; m <= 12; m++) {
        const raw = String(dr.months[m] || '').trim();
        const origMin = String((dr.minuteVals && dr.minuteVals[m]) || '').trim();
        const hadMinM = !!(dr.hadMinute && dr.hadMinute[m]);
        if (!raw) {
          if (hadMinM) { months[m] = { clear: true }; hasManualMonth = true; }
        } else {
          const parsed = parseScoreAndGradeClient(raw, '');
          const pMin = hadMinM ? parseScoreAndGradeClient(origMin, '') : { diem: '', xl: '' };
          const sameAsMinute = hadMinM && parsed.diem === pMin.diem && parsed.xl === pMin.xl;
          if (!sameAsMinute) {
            if (parsed.diem || parsed.xl) {
              months[m] = { diem: parsed.diem, xl: parsed.xl, ghiChu: '' };
              hasManualMonth = true;
            } else if (hadMinM) {
              months[m] = { clear: true };
              hasManualMonth = true;
            }
          }
        }
      }
      const renamedOrCd = (dr.origTen && dr.origTen !== ten) || (dr.origCd !== undefined && dr.origCd !== String(dr.chucdanh || '').trim());
      if (hasManualMonth || dr.isManualRow || renamedOrCd) {
        outRows.push({ ten, chucdanh: String(dr.chucdanh || '').trim(), months });
      }
    });

    const saveBtn = $('ytdBtnSaveEdit');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ Đang lưu...'; }
    say(`⏳ Đang lưu chỉnh sửa (${outRows.length} nhân sự) năm ${st.year} lên Cloudflare D1...`, false);
    try {
      const r = await apiFetch('POST', 'bb_hop_year_import', {
        user: loggedUser || '',
        token: loggedToken || '',
        nam: st.year,
        mode: 'replace',
        is_edit: '1',
        sync_nckh: '0',
        aliases: JSON.stringify(aliases),
        hidden_nks: JSON.stringify([...hiddenSet]),
        rows: JSON.stringify(outRows),
      });
      if (r && r.success) {
        ytdEditMode = false;
        ytdEditDraft = [];
        ytdMergeSrcIdx = -1;
        await loadYearTd(st.year, st.asOfDate);
        say('✅ ' + r.message, false);
      } else {
        say('⚠️ ' + ((r && r.message) || 'Lưu chỉnh sửa thất bại.'), true);
      }
    } catch (err) {
      say('❌ Lỗi mạng khi lưu chỉnh sửa: ' + ((err && err.message) || err), true);
    } finally {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Lưu chỉnh sửa lên D1'; }
    }
  }

  function renderCurrentTab() {
    const wrap = $('ytdContent'), info = $('ytdInfoBar'), detBar = $('ytdDetFilterBar'), yeActBar = $('ytdYeActionBar');
    if (!wrap) return;
    const d = st.data;
    if (detBar) detBar.style.display = (d && d.rows && d.rows.length && st.tab === 'details') ? 'flex' : 'none';
    if (yeActBar && (st.tab !== 'yearend' || !d || !d.rows || !d.rows.length)) { yeActBar.style.display = 'none'; yeActBar.innerHTML = ''; }
    if (!d) return;

    const ms = d.monthsWithData || [];
    const rows = d.rows || [];
    const exclDep = Array.isArray(d.excludedDeparted) ? d.excludedDeparted : [];
    const hiddenNksMeta = (d.excelImportMeta && Array.isArray(d.excelImportMeta.hiddenNks)) ? d.excelImportMeta.hiddenNks : [];
    const asOfLbl = d.asOfDate ? dmySlash(d.asOfDate) : `31/12/${d.year}`;
    if (info) {
      const nckhTag = (() => {
        const nc = Object.keys(st.nckhMap || {}).filter((k) => st.nckhMap[k]).length;
        if (!nc) return '';
        const tip = (st.nckhMeta && st.nckhMeta.updatedAt) ? ('Cập nhật ' + st.nckhMeta.updatedAt + (st.nckhMeta.updatedBy ? ' bởi ' + st.nckhMeta.updatedBy : '')) : 'Đồng bộ Cloudflare D1';
        return ` · <span style="color:#0f766e; font-weight:800;" title="${escAttr(tip)}">☁️ +5đ NCKH: ${nc} người (D1)</span>`;
      })();
      const excelTag = d.excelImportMeta
        ? ` · <span style="color:#6d28d9; font-weight:800;" title="${escAttr((d.excelImportMeta.edited ? 'Lớp chỉnh sửa tay' : ('File: ' + (d.excelImportMeta.fileName || 'Excel mẫu'))) + ' · Lưu ' + (d.excelImportMeta.updatedAt || '') + (d.excelImportMeta.updatedBy ? ' bởi ' + d.excelImportMeta.updatedBy : ''))}">${d.excelImportMeta.edited ? '✏️ Có chỉnh sửa tay' : '📤 Excel mẫu'} (${d.excelImportMeta.count} dòng)</span>${st.canEdit ? ' <button type="button" id="ytdBtnEditExcelInline" style="border:1px solid #93c5fd;background:#eff6ff;color:#1d4ed8;border-radius:5px;padding:1px 7px;font-size:.69rem;font-weight:800;cursor:pointer;">✏️ Sửa</button> <button type="button" id="ytdBtnDelExcel" style="border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;border-radius:5px;padding:1px 6px;font-size:.69rem;font-weight:800;cursor:pointer;" title="Xóa toàn bộ lớp chỉnh sửa tay / Excel và lấy lại 100% từ Biên bản các tháng">↩️ Khôi phục gốc BB tháng</button>' : ''}`
        : '';
      const hiddenTag = hiddenNksMeta.length
        ? ` · <span style="color:#b91c1c;font-weight:800;">🗑️ Đã xóa tay ${hiddenNksMeta.length} dòng</span>${st.canEdit ? ' <button type="button" id="ytdBtnRestoreHidden" style="border:1px solid #fca5a5;background:#fff;color:#b91c1c;border-radius:5px;padding:1px 6px;font-size:.69rem;font-weight:800;cursor:pointer;">↩️ Khôi phục dòng xóa</button>' : ''}`
        : '';
      const depBar = exclDep.length
        ? `<div style="width:100%;margin-top:5px;padding:5px 8px;border-radius:7px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:.73rem;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>🚪 <b>${d.includeDeparted ? 'Đang hiện kèm' : 'Đã tự động bỏ'} ${exclDep.length} người chuyển khoa đi / nghỉ việc</b> tính đến <b>${esc(asOfLbl)}</b>: ${exclDep.map((x) => `<b>${esc(x.ten)}</b> <span style="color:#78350f;">(${esc(x.reason)})</span>`).join(' · ')}</span>
            <button type="button" id="ytdBtnToggleDeparted" style="border:1px solid #f59e0b;background:#fff;color:#92400e;border-radius:6px;padding:2px 8px;font-size:.7rem;font-weight:800;cursor:pointer;white-space:nowrap;">${d.includeDeparted ? '🚫 Ẩn người đã chuyển đi' : '👁️ Hiện cả người đã chuyển đi'}</button>
          </div>`
        : '';
      info.innerHTML = (rows.length || exclDep.length || hiddenNksMeta.length)
        ? `<span>✅ Năm <b>${d.year}</b> (tính đến <b>${esc(asOfLbl)}</b> · T1–T${d.asOfMonth || 12}): tự tổng hợp từ <b>${ms.length}</b> biên bản họp tháng (${esc(monthsRangeLabel(ms))}) · <b>${rows.length}</b> nhân sự còn làm việc tại khoa${nckhTag}${excelTag}${hiddenTag}${st.canEdit ? '' : ' · <span style="color:#64748b;">👁️ Chỉ xem</span>'}.</span>
           <span style="font-size:.73rem; color:#475569;">Chủ trì: <b>${esc(d.chairName || '—')}</b> · Thư ký: <b>${esc(d.secName || '—')}</b></span>${depBar}`
        : `<span>⚠️ Năm <b>${d.year}</b> (tính đến <b>${esc(asOfLbl)}</b>) chưa có biên bản họp khoa nào có bảng bình xét thi đua trên Cloudflare D1. Hãy lưu biên bản họp tháng hoặc bấm <b>✏️ Sửa bảng điểm</b> để nhập trực tiếp.</span>`;
    }

    if ($('ytdBtnEditTable')) {
      $('ytdBtnEditTable').style.display = st.canEdit ? '' : 'none';
      $('ytdBtnEditTable').textContent = ytdEditMode ? '✖ Thoát sửa' : '✏️ Sửa bảng điểm';
    }
    if ($('ytdBtnSyncMonths')) {
      $('ytdBtnSyncMonths').style.display = st.canEdit ? '' : 'none';
    }

    if (!rows.length && !ytdEditMode) {
      wrap.innerHTML = '<div style="padding:28px; text-align:center; color:#64748b; background:#fff; border:1px dashed #cbd5e1; border-radius:10px; font-size:.84rem;">Chưa có dữ liệu điểm thi đua cho nhân sự còn làm việc tại khoa trong năm ' + d.year + ' tính đến ' + esc(asOfLbl) + '.</div>';
      return;
    }

    const mCols = Array.from({ length: 12 }, (_, i) => i + 1);
    if (st.tab === 'scores' && ytdEditMode && st.canEdit) {
      const mergeBar = (ytdMergeSrcIdx >= 0 && ytdEditDraft[ytdMergeSrcIdx])
        ? `<div class="ytd-merge-bar">
            <span>🔗 Gộp dòng <b>${esc(ytdEditDraft[ytdMergeSrcIdx].ten)}</b> vào:</span>
            <select id="ytdMergeTargetSel" style="border:1px solid #d97706;border-radius:6px;padding:3px 7px;font-size:12.5px !important;font-weight:800;background:#fff;color:#0f172a;">
              ${ytdEditDraft.map((x, idx) => idx === ytdMergeSrcIdx ? '' : `<option value="${idx}">#${idx + 1} · ${esc(x.ten)} (${esc(x.chucdanh || '')})</option>`).join('')}
            </select>
            <button type="button" id="ytdMergeConfirmBtn" class="btn btn-green" style="padding:3px 10px;font-size:.73rem;background:#d97706;">✅ Xác nhận gộp</button>
            <button type="button" id="ytdMergeCancelBtn" class="btn-ghost-light" style="padding:3px 8px;font-size:.73rem;">Hủy</button>
          </div>`
        : '';
      const theadEd = `<thead><tr>
        <th class="stt-col" style="width:36px; left:0; z-index:4;">STT</th>
        <th class="nm-col" style="min-width:190px; left:36px; z-index:4;">Họ và tên</th>
        <th style="width:72px;">Chức vụ</th>
        ${mCols.map((m) => `<th style="min-width:64px;">T${m}</th>`).join('')}
        <th style="min-width:52px;">Tháng</th>
        <th style="min-width:56px;">Đ.TB</th>
        <th style="min-width:74px;">Thao tác</th>
      </tr></thead>`;
      const bodyEd = ytdEditDraft.map((dr, idx) => {
        const stRow = calcDraftRowStats(dr);
        return `<tr data-ed-row="${idx}">
          <td class="stt-c"><b>${idx + 1}</b></td>
          <td class="nm"><input type="text" class="ytd-ed-in ytd-ed-name" data-ed-i="${idx}" value="${escAttr(dr.ten)}" placeholder="Họ và tên..."></td>
          <td><input type="text" class="ytd-ed-in ytd-ed-cd" data-ed-i="${idx}" value="${escAttr(dr.chucdanh || '')}" placeholder="BS/ĐD/HL"></td>
          ${mCols.map((m) => `<td><input type="text" class="ytd-ed-in ytd-ed-cell" data-ed-i="${idx}" data-ed-m="${m}" value="${escAttr(dr.months[m] || '')}" placeholder="—"></td>`).join('')}
          <td><b class="ytd-ed-cnt" data-ed-cnt="${idx}">${stRow.cnt}</b></td>
          <td><b class="ytd-ed-avg" data-ed-avg="${idx}">${fmtAvg(stRow.avg)}</b></td>
          <td><span class="ytd-ed-act"><button type="button" class="ytd-ed-merge" data-ed-i="${idx}" title="Gộp dòng này vào một nhân sự khác (xử lý trùng tên)">🔗</button><button type="button" class="ytd-ed-del" data-ed-i="${idx}" title="Xóa dòng này khỏi bảng tổng hợp năm">🗑️</button></span></td>
        </tr>`;
      }).join('');
      wrap.innerHTML = `<div class="ytd-edit-bar">
          <div><b>✏️ Chế độ chỉnh sửa bảng điểm năm ${d.year}</b> (${ytdEditDraft.length} nhân sự) — Nhập số điểm (<code>95</code>, <code>90 B</code>), <code>K.xét</code>, <code>Xin HĐ xét</code> hoặc để trống. Bấm <b>🔗</b> để gộp người bị trùng tên, <b>🗑️</b> để xóa dòng thừa.</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="ytdBtnPullMonthsInEdit" class="btn-ghost-light" style="padding:5px 10px; font-size:.75rem; border:1px solid #14b8a6; color:#0f766e; background:#f0fdfa; font-weight:800;" title="Tự động điền lại điểm T1–T12 mới nhất từ các Biên bản họp tháng trong năm cho các nhân sự đang có">🔄 Kéo điểm từ BB tháng</button>
            <button type="button" id="ytdBtnAddRow" class="btn-ghost-light" style="padding:5px 10px; font-size:.75rem; border:1px solid #3b82f6; color:#1d4ed8; background:#fff; font-weight:800;">➕ Thêm nhân sự</button>
            <button type="button" id="ytdBtnCancelEdit" class="btn-ghost-light" style="padding:5px 10px; font-size:.75rem; border:1px solid #cbd5e1;">✖ Hủy sửa</button>
            <button type="button" id="ytdBtnSaveEdit" class="btn btn-green" style="padding:5px 13px; font-size:.76rem; background:#15803d;">💾 Lưu chỉnh sửa lên D1</button>
          </div>
        </div>
        ${mergeBar}
        <div class="ytd-tbl-wrap"><table class="ytd-tbl">${theadEd}<tbody>${bodyEd}</tbody></table></div>`;
      return;
    }

    if (st.tab === 'scores') {
      const thead = `<thead><tr>
        <th class="stt-col" style="width:40px; min-width:40px; left:0; z-index:4;">STT</th>
        <th class="nm-col" style="min-width:175px; left:40px; z-index:4;">Họ và tên</th>
        <th style="width:74px;">Chức vụ</th>
        ${mCols.map((m) => `<th style="min-width:56px;">T${m}</th>`).join('')}
        <th style="min-width:58px;">Tháng<br>có điểm</th>
        <th style="min-width:62px;">Điểm<br>TB</th>
        <th style="min-width:56px;" title="Tích chọn để cộng +5đ đề tài NCKH/sáng kiến tổng kết cuối năm (Mục I.2a)">+5đ<br>NCKH</th>
        <th style="min-width:66px;" title="Điểm cuối năm = Điểm TB + 5đ NCKH (tối đa 100đ)">Điểm<br>cuối năm</th>
        <th style="min-width:56px;">Tháng<br>loại A</th>
        ${st.canEdit ? '<th style="min-width:68px;">Sửa/Xóa</th>' : ''}
      </tr></thead>`;
      const bodyRows = rows.map((r) => `<tr>
        <td class="stt-c"><b>${r.stt}</b></td>
        <td class="nm">${esc(r.ten)}${r.has3ConsecCD ? ' <span style="font-size:.63rem;background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;border-radius:4px;padding:0 4px;font-weight:800;" title="3 tháng liên tiếp xếp loại C/D — Hội đồng xem xét kỷ luật">⚠️ 3T C/D</span>' : ''}${r.prevDeptInfo ? `<span class="ytd-prev-tag" title="${escAttr('Chuyển từ ' + r.prevDeptInfo.khoa + ' ngày ' + r.prevDeptInfo.ngay + (r.prevDeptInfo.phepDaNghi ? ' · Phép đã nghỉ khoa cũ: ' + r.prevDeptInfo.phepDaNghi + ' ngày' : ''))}">⬅️ ${esc(r.prevDeptInfo.khoa || 'Khoa cũ')}${r.prevDeptInfo.phepDaNghi ? ' · P:' + r.prevDeptInfo.phepDaNghi : ''}</span>` : ''}${r.xetNamMuc ? `<div style="font-size:.63rem;color:${r.isDepartedYear ? '#b91c1c' : (r.soThangCoDiem >= 10 ? '#15803d' : (r.soThangCoDiem >= 6 ? '#0369a1' : '#94a3b8'))};font-weight:700;">${esc(r.xetNamMuc)}</div>` : ''}</td>
        <td>${esc(r.chucdanh || '')}</td>
        ${mCols.map((m) => {
          const cell = r.months && r.months[m];
          const isPrev = !!(cell && cell.fromPrevDept);
          const isExcel = !!(cell && cell.fromExcel);
          const tip = cell && cell.ghiChu ? ` title="${escAttr('Tháng ' + m + ': ' + cell.ghiChu)}"` : '';
          const cls = isPrev ? 'c-prev' : (isExcel ? 'c-excel' : cellScoreClass(cell));
          const txt = cellScoreText(cell);
          const supMk = isPrev && txt ? '<sup style="font-size:.62em;margin-left:1px;">*</sup>' : (isExcel && txt ? '<sup style="font-size:.58em;margin-left:1px;">xl</sup>' : '');
          return `<td class="${cls}"${tip}>${esc(txt)}${supMk}</td>`;
        }).join('')}
        <td><b>${r.soThangCoDiem || 0}</b></td>
        <td><b>${fmtAvg(r.diemTB)}</b></td>
        <td><input type="checkbox" class="ytd-nckh-chk" data-nk="${escAttr(norm(r.ten))}" data-ten="${escAttr(r.ten)}"${st.nckhMap[norm(r.ten)] ? ' checked' : ''}${(r.isDepartedYear || !st.canEdit) ? ' disabled' : ''} title="${st.canEdit ? 'Tích chọn để lưu đồng bộ +5đ NCKH/sáng kiến cuối năm lên D1 cho toàn khoa' : 'Chế độ chỉ xem (không sửa được +5đ NCKH)'}"></td>
        <td style="color:#0f766e;"><b>${r.isDepartedYear ? 'K.xét' : fmtAvg(finalYearScore(r))}</b></td>
        <td><b>${r.soThangA || 0}</b></td>
        ${st.canEdit ? `<td><span style="display:inline-flex;gap:3px;"><button type="button" class="ytd-q-edit" data-q-i="${rows.indexOf(r)}" title="Chỉnh sửa dòng này" style="border:1px solid #93c5fd;background:#eff6ff;color:#1d4ed8;border-radius:5px;padding:2px 5px;cursor:pointer;font-size:.72rem;">✏️</button><button type="button" class="ytd-q-del" data-q-i="${rows.indexOf(r)}" title="Xóa dòng này khỏi bảng tổng hợp năm" style="border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;border-radius:5px;padding:2px 5px;cursor:pointer;font-size:.72rem;">🗑️</button></span></td>` : ''}
      </tr>`).join('');

      const msSum = d.monthSummary || {};
      const sumCnt = `<tr class="ytd-sum-row"><td colspan="3" style="text-align:left; padding-left:10px;">Số người được chấm điểm</td>${mCols.map((m) => `<td>${msSum[m]?.count || ''}</td>`).join('')}<td colspan="${st.canEdit ? 6 : 5}"></td></tr>`;
      const sumAvg = `<tr class="ytd-sum-row"><td colspan="3" style="text-align:left; padding-left:10px;">Điểm trung bình tháng</td>${mCols.map((m) => `<td>${fmtAvg(msSum[m]?.avg)}</td>`).join('')}<td colspan="${st.canEdit ? 6 : 5}"></td></tr>`;
      const sumMin = `<tr class="ytd-sum-row"><td colspan="3" style="text-align:left; padding-left:10px;">Điểm thấp nhất</td>${mCols.map((m) => `<td>${msSum[m]?.min != null ? msSum[m].min : ''}</td>`).join('')}<td colspan="${st.canEdit ? 6 : 5}"></td></tr>`;

      wrap.innerHTML = `<div class="ytd-tbl-wrap"><table class="ytd-tbl">${thead}<tbody>${bodyRows}${sumCnt}${sumAvg}${sumMin}</tbody></table></div>
        <div class="ytd-legend">
          <b>Ghi chú:</b><br>
          • <b>Ô trống:</b> người đó không có tên trong biên bản bình xét tháng đó (chưa vào khoa / chưa luân chuyển đến hoặc đã không còn trong danh sách).<br>
          • <b>“Không xét”:</b> nghỉ không lương, đi học tập trung… (lưu ý: thời gian <b>nghỉ thai sản</b> theo quy định vẫn được tính là thời gian công tác xét thi đua, khen thưởng theo Đ.4.5 NĐ 368/2026) · <b>“Xin HĐ xét”:</b> khoa đề nghị Hội đồng thi đua xem xét.<br>
          • <b>Màu sắc:</b> <span style="background:#fef3c7; color:#92400e; padding:0 5px; border-radius:4px; font-weight:700;">vàng = 90–94 điểm</span> · <span style="background:#fed7aa; color:#9a3412; padding:0 5px; border-radius:4px; font-weight:700;">cam = dưới 90 điểm</span> · <span style="background:#e2e8f0; color:#475569; padding:0 5px; border-radius:4px; font-weight:700;">xám = không xét / xin HĐ xét</span>. Điểm trung bình chỉ tính các tháng có điểm số.<br>
          • <b>Ô tím có dấu (*):</b> điểm bình xét chuyển từ khoa cũ của nhân sự chuyển khoa đến (kèm số ngày phép đã nghỉ ở khoa cũ <code>P:...</code>).<br>
          • <b>Ô xanh dương có dấu (<sup>xl</sup>):</b> điểm nhập từ <b>file Excel mẫu</b> (không ghi đè biên bản họp tháng gốc; có thể xóa lớp Excel bất kỳ lúc nào).
        </div>`;
      return;
    }

    if (st.tab === 'grades') {
      const thead = `<thead><tr>
        <th class="stt-col" style="width:40px; min-width:40px; left:0; z-index:4;">STT</th>
        <th class="nm-col" style="min-width:175px; left:40px; z-index:4;">Họ và tên</th>
        <th style="width:74px;">Chức vụ</th>
        ${mCols.map((m) => `<th style="min-width:54px;">T${m}</th>`).join('')}
        <th style="width:48px;">Loại A</th>
        <th style="width:48px;">Loại B</th>
        <th style="width:48px;">Loại C</th>
        <th style="width:48px;">Loại D</th>
        <th style="width:68px;">K.xét/HĐ</th>
      </tr></thead>`;
      const bodyRows = rows.map((r) => `<tr>
        <td class="stt-c"><b>${r.stt}</b></td>
        <td class="nm">${esc(r.ten)}</td>
        <td>${esc(r.chucdanh || '')}</td>
        ${mCols.map((m) => {
          const cell = r.months && r.months[m];
          const xl = cell ? (cell.xepLoai || '') : '';
          const cellDet = cell ? [cell.diemRaw ? cell.diemRaw + ' điểm' : '', cell.ghiChu || ''].filter(Boolean).join(' · ') : '';
          const tipAttr = xl ? ` data-tdkt-tip-k="abc" data-tdkt-tip-v="${escAttr(xl)}" data-tdkt-tip-extra="${escAttr(cellDet)}"` : '';
          return `<td class="${cellGradeClass(xl)}"${tipAttr}>${esc(xl)}</td>`;
        }).join('')}
        <td><b>${r.soThangA || 0}</b></td>
        <td>${r.soThangB || ''}</td>
        <td>${r.soThangC || ''}</td>
        <td>${r.soThangD || ''}</td>
        <td>${(r.soThangKhongXet || 0) + (r.soThangXinHd || 0) || ''}</td>
      </tr>`).join('');
      wrap.innerHTML = `<div class="ytd-tbl-wrap"><table class="ytd-tbl">${thead}<tbody>${bodyRows}</tbody></table></div>`;
      return;
    }

    if (st.tab === 'yearend') {
      renderYearEndBbTab(wrap);
      return;
    }

        // Tab 3: Chi tiết & ghi chú
    const mFilt = $('ytdDetMonth')?.value || '';
    const q = norm($('ytdDetSearch')?.value || '');
    const dets = (d.details || []).filter((x) => {
      if (mFilt && String(x.thang) !== mFilt) return false;
      if (q && !norm(`${x.ten} ${x.chucdanh} ${x.xepLoai} ${x.ghiChu}`).includes(q)) return false;
      return true;
    });
    const thead = `<thead><tr>
      <th style="width:64px;">Tháng</th>
      <th style="min-width:185px;">Họ và tên</th>
      <th style="width:82px;">Chức vụ</th>
      <th style="width:68px;">Điểm</th>
      <th style="width:120px;">Xếp loại / Kết quả</th>
      <th style="min-width:250px;">Ghi chú (theo biên bản)</th>
    </tr></thead>`;
    const bodyRows = dets.length
      ? dets.map((x) => `<tr>
          <td><b>Tháng ${x.thang}</b></td>
          <td class="nm">${esc(x.ten)}</td>
          <td>${esc(x.chucdanh || '')}</td>
          <td><b>${esc(x.diem)}</b></td>
          <td class="${cellGradeClass(x.xepLoai)}">${esc(x.xepLoai)}</td>
          <td class="note-c">${esc(x.ghiChu)}</td>
        </tr>`).join('')
      : '<tr><td colspan="6" style="padding:18px; color:#64748b;">Không có dòng chi tiết khớp bộ lọc.</td></tr>';
    wrap.innerHTML = `<div class="ytd-tbl-wrap"><table class="ytd-tbl">${thead}<tbody>${bodyRows}</tbody></table></div>`;
  }

  function buildYearTdNd30Html(forWord, orientOpt) {
    const orient = orientOpt === 'portrait' ? 'portrait' : 'landscape';
    const pgSzWord = orient === 'landscape' ? '29.7cm 21cm' : '21cm 29.7cm';
    const pgWPrint = orient === 'landscape' ? '297mm' : '210mm';
    const d = st.data;
    if (!d || !d.rows || !d.rows.length) return '';
    const { orgParent, orgUnit, place } = getOrgCfg();
    const nw = new Date();
    const dd = String(nw.getDate()).padStart(2, '0'), mm = String(nw.getMonth() + 1).padStart(2, '0'), yy = nw.getFullYear();
    const mCols = Array.from({ length: 12 }, (_, i) => i + 1);
    const msSum = d.monthSummary || {};
    const subText = `(Tổng hợp từ biên bản họp khoa ${monthsRangeLabel(d.monthsWithData)})`;

    const scoreRowsHtml = d.rows.map((r) => `<tr>
      <td class="c">${r.stt}</td>
      <td class="l"><b>${esc(r.ten)}</b></td>
      <td class="c">${esc(r.chucdanh || '')}</td>
      ${mCols.map((m) => {
        const cell = r.months && r.months[m];
        const cls = cellScoreClass(cell);
        const bg = cls === 'c-warn' ? ' style="background:#fff2cc;font-weight:bold;"' : (cls === 'c-low' ? ' style="background:#fce4d6;font-weight:bold;"' : (cls === 'c-gray' ? ' style="background:#e2e8f0;font-style:italic;font-size:9pt;"' : ''));
        return `<td class="c"${bg}>${esc(cellScoreText(cell))}</td>`;
      }).join('')}
      <td class="c"><b>${r.soThangCoDiem || 0}</b></td>
      <td class="c"><b>${fmtAvg(r.diemTB)}</b></td>
      <td class="c">${st.nckhMap[norm(r.ten)] ? '+5' : ''}</td>
      <td class="c"><b>${r.isDepartedYear ? 'K.xét' : fmtAvg(finalYearScore(r))}</b></td>
      <td class="c"><b>${r.soThangA || 0}</b></td>
      <td class="l" style="font-size:8.5pt;">${esc(r.xetNamMuc || '')}${r.has3ConsecCD ? ' (⚠️ 3T C/D)' : ''}</td>
    </tr>`).join('');

    const sumRowsHtml = `
      <tr class="sum-r"><td colspan="3" class="l"><b>Số người được chấm điểm</b></td>${mCols.map((m) => `<td class="c"><b>${msSum[m]?.count || ''}</b></td>`).join('')}<td colspan="6"></td></tr>
      <tr class="sum-r"><td colspan="3" class="l"><b>Điểm trung bình tháng</b></td>${mCols.map((m) => `<td class="c"><b>${fmtAvg(msSum[m]?.avg)}</b></td>`).join('')}<td colspan="6"></td></tr>
      <tr class="sum-r"><td colspan="3" class="l"><b>Điểm thấp nhất</b></td>${mCols.map((m) => `<td class="c"><b>${msSum[m]?.min != null ? msSum[m].min : ''}</b></td>`).join('')}<td colspan="6"></td></tr>`;

    const gradeRowsHtml = d.rows.map((r) => `<tr>
      <td class="c">${r.stt}</td>
      <td class="l"><b>${esc(r.ten)}</b></td>
      <td class="c">${esc(r.chucdanh || '')}</td>
      ${mCols.map((m) => {
        const cell = r.months && r.months[m];
        const xl = cell ? (cell.xepLoai || '') : '';
        const cls = cellGradeClass(xl);
        const bg = cls === 'c-b' ? ' style="background:#fff2cc;font-weight:bold;"' : ((cls === 'c-c' || cls === 'c-d') ? ' style="background:#fce4d6;font-weight:bold;"' : (cls === 'c-gray' ? ' style="background:#e2e8f0;font-style:italic;font-size:9pt;"' : ''));
        return `<td class="c"${bg}>${esc(xl)}</td>`;
      }).join('')}
      <td class="c"><b>${r.soThangA || 0}</b></td>
      <td class="c">${r.soThangB || ''}</td>
      <td class="c">${r.soThangC || ''}</td>
      <td class="c">${r.soThangD || ''}</td>
      <td class="c">${(r.soThangKhongXet || 0) + (r.soThangXinHd || 0) || ''}</td>
    </tr>`).join('');

    const wordHead = forWord
      ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">`
      : `<html lang="vi">`;

    const pageRule = forWord
      ? `@page WordSection1 { size: ${pgSzWord}; mso-page-orientation: ${orient}; margin: 2cm 1.5cm 2cm 3cm; mso-header-margin: 1cm; mso-footer-margin: 1cm; mso-title-page: yes; mso-header: h1; mso-first-header: fh1; }
      div.WordSection1 { page: WordSection1; }
      div.mso-hdr-wrap { mso-element: header; display: none; }
      p.MsoHeader, div.MsoHeader { margin: 0; text-align: center; font-family: "Times New Roman", Times, serif; font-size: 13pt; mso-bidi-font-size: 13.0pt; font-weight: normal; font-style: normal; color: #000; }`
      : `@page { size: A4 ${orient}; margin: 20mm 15mm 20mm 30mm; @top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; } }
      @page :first { @top-center { content: none; } }
      * { box-sizing: border-box; }`;
    return `${forWord ? '' : '<!DOCTYPE html>'}${wordHead}<head><meta charset="UTF-8"><title>Bảng tổng hợp điểm thi đua năm ${d.year}</title>
    ${forWord ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DifferentFirstPageHeaderFooter/></w:WordDocument></xml><![endif]-->' : ''}
    <style>
      ${pageRule}
      html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { font-family: "Times New Roman", Times, serif; font-size: 13pt; line-height: 1.38; color: #000; background: ${forWord ? '#fff' : '#e2e8f0'}; margin: 0; padding: ${forWord ? '0' : '12px'}; }
      .no-print { max-width: ${pgWPrint}; margin: 0 auto 10px; background: #1e3a8a; color: #fff; padding: 8px 14px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #1e3a8a; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .page { width: ${forWord ? '100%' : pgWPrint}; max-width: 100%; margin: 0 auto; background: #fff; padding: ${forWord ? '0' : '20mm 15mm 20mm 30mm'}; ${forWord ? '' : 'box-shadow: 0 2px 12px rgba(0,0,0,.16);'} }
      table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 8pt; }
      table.hdr td { vertical-align: top; text-align: center; padding: 0; border: none; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; padding: 0; text-align: center; vertical-align: top; }
      .org-p { font-size: 12pt; font-weight: normal; text-transform: uppercase; line-height: 1.25; text-align: center; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; padding: 1pt 0 2.5pt; text-align: center; }
      table.nd-ctr td.nd-sp { height: 1pt; font-size: 1pt; line-height: 1pt; }
      table.nd-ctr td.org-rule { border-top: 0.75pt solid #000; mso-border-top-alt: solid windowtext .75pt; height: 1pt; font-size: 1pt; line-height: 1pt; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; white-space: nowrap; text-align: center; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; line-height: 1.25; padding: 1pt 0 3pt; white-space: nowrap; border-bottom: 1pt solid #000; mso-border-bottom-alt: solid windowtext 1pt; }
      .dt { font-size: 13pt; font-style: italic; margin-top: 4pt; }
      .title-main { text-align: center; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 10pt 0 2pt; }
      .title-sub { text-align: center; font-size: 13pt; font-style: italic; margin: 0 0 8pt; }
      .sec-t { font-size: 13pt; font-weight: bold; margin: 12pt 0 5pt; text-transform: uppercase; }
      table.data-tbl { width: 100%; border-collapse: collapse; font-size: 10.5pt; margin-bottom: 6pt; }
      table.data-tbl th, table.data-tbl td { border: 0.5pt solid #000; mso-border-alt: solid windowtext .5pt; padding: 2.5pt 3pt; vertical-align: middle; }
      table.data-tbl thead { display: table-header-group; }
      table.data-tbl th { text-align: center; font-weight: bold; background: #ddebf7; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      table.data-tbl tr { page-break-inside: avoid; break-inside: avoid; }
      table.data-tbl tr.sum-r td { background: #eef6fc; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .c { text-align: center; } .l { text-align: left; }
      .note-blk { font-size: 11pt; line-height: 1.38; margin: 4pt 0 10pt; text-align: justify; }
      .brk { page-break-before: always; break-before: page; }
      table.sign { width: 100%; border-collapse: collapse; margin-top: 14pt; page-break-inside: avoid; break-inside: avoid; }
      table.sign td { width: 50%; text-align: center; vertical-align: top; border: none; padding: 0; }
      .sign-t { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
      .sign-n { font-style: italic; font-size: 13pt; margin-top: 1pt; }
      .sign-nm { font-weight: bold; font-size: 13pt; margin-top: 52pt; }
      ${forWord ? '' : '@media print { body { background: #fff; padding: 0; } .no-print { display: none !important; } .page { width: auto; margin: 0; padding: 0; box-shadow: none; } }'}
    </style></head><body>
    ${forWord ? '' : `<div class="no-print"><span>🏆 Bảng tổng hợp điểm thi đua năm ${d.year} — Chuẩn Nghị định 30/2020/NĐ-CP (Khổ A4 ngang)</span><button type="button" onclick="window.print()">🖨️ In A4 ngang / Lưu PDF</button></div>`}
    <div class="WordSection1 page">
      <table class="hdr">
        <tr>
          <td style="width:46%;">
            <div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, orient === 'landscape' ? 44 : 27) : esc(orgParent)}</div>
            <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
              <tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, orient === 'landscape' ? 44 : 27) : esc(orgUnit)}</td></tr>
              <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
            </table>
          </td>
          <td style="width:54%;">
            <div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
              <tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr>
            </table>
            <div class="dt">${esc(place)}, ngày ${dd} tháng ${mm} năm ${yy}</div>
          </td>
        </tr>
      </table>

      <div class="title-main">BẢNG TỔNG HỢP ĐIỂM THI ĐUA THEO THÁNG NĂM ${d.year}</div>
      <div class="title-sub">${esc(subText)}</div>

      <table class="data-tbl">
        <thead>
          <tr>
            <th style="width:3.5%;">STT</th>
            <th style="width:18%;">Họ và tên</th>
            <th style="width:6.5%;">Chức vụ</th>
            ${mCols.map((m) => `<th>T${m}</th>`).join('')}
            <th style="width:4.8%;">Tháng<br>có điểm</th>
            <th style="width:5.2%;">Điểm<br>TB</th>
            <th style="width:4.2%;">+NCKH</th>
            <th style="width:5.5%;">Cuối<br>năm</th>
            <th style="width:4.5%;">Loại A</th>
            <th style="width:10%;">Mốc xét</th>
          </tr>
        </thead>
        <tbody>${scoreRowsHtml}${sumRowsHtml}</tbody>
      </table>

      <div class="note-blk">
        <b>Ghi chú:</b> Ô trống: không có tên trong biên bản bình xét tháng đó; “Không xét”: nghỉ không lương, đi học tập trung… (thời gian nghỉ thai sản theo quy định vẫn tính là thời gian công tác xét TĐKT theo Đ.4.5 NĐ 368/2026); “Xin HĐ xét”: khoa đề nghị Hội đồng thi đua xem xét. Màu vàng = 90–94 điểm; cam = dưới 90 điểm; xám = không xét / xin Hội đồng xét. Điểm trung bình chỉ tính các tháng có điểm số.
      </div>

      <table class="sign">
        <tr>
          <td>
            <div class="sign-t">NGƯỜI LẬP BIỂU</div>
            <div class="sign-n">(Ký, ghi rõ họ tên)</div>
            <div class="sign-nm">${esc(d.secName || '……………………………')}</div>
          </td>
          <td>
            <div class="sign-t">PHỤ TRÁCH KHOA</div>
            <div class="sign-n">(Ký, ghi rõ họ tên)</div>
            <div class="sign-nm">${esc(d.chairName || '……………………………')}</div>
          </td>
        </tr>
      </table>

      <div class="brk"></div>
      <div class="sec-t">PHỤ LỤC: XẾP LOẠI THI ĐUA THEO THÁNG NĂM ${d.year}</div>
      <table class="data-tbl">
        <thead>
          <tr>
            <th style="width:3.5%;">STT</th>
            <th style="width:18%;">Họ và tên</th>
            <th style="width:6.5%;">Chức vụ</th>
            ${mCols.map((m) => `<th>T${m}</th>`).join('')}
            <th>Loại A</th><th>Loại B</th><th>Loại C</th><th>Loại D</th><th>K.xét/HĐ</th>
          </tr>
        </thead>
        <tbody>${gradeRowsHtml}</tbody>
      </table>
    </div>
    ${forWord ? `<div class="mso-hdr-wrap"><div style="mso-element:header" id="fh1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;">&nbsp;</p></div><div style="mso-element:header" id="h1"><p class="MsoHeader" style="margin:0;text-align:center;font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-begin"></span> PAGE <span style="mso-element:field-separator"></span></span><![endif]--><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;">2</span><!--[if supportFields]><span style="font-family:'Times New Roman',Times,serif;font-size:13pt;mso-bidi-font-size:13.0pt;font-weight:normal;font-style:normal;color:#000;"><span style="mso-element:field-end"></span></span><![endif]--></p></div></div>` : ''}
    </body></html>`;
  }

  function exportYearTdExcel() {
    const d = st.data;
    if (!d || !d.rows || !d.rows.length) return say('⚠️ Chưa có dữ liệu thi đua năm để xuất Excel.', true);
    if (typeof XLSX === 'undefined') return say('⚠️ Thư viện Excel chưa tải xong, vui lòng thử lại sau vài giây.', true);

    const { orgParent, orgUnit, place } = getOrgCfg();
    const nw = new Date();
    const dd = String(nw.getDate()).padStart(2, '0'), mm = String(nw.getMonth() + 1).padStart(2, '0'), yy = nw.getFullYear();
    const dateLine = `${place}, ngày ${dd} tháng ${mm} năm ${yy}`;
    const subText = `Tổng hợp từ biên bản họp khoa ${monthsRangeLabel(d.monthsWithData)}`;
    const thin = { style: 'thin', color: { rgb: '000000' } };
    const bdr = { top: thin, bottom: thin, left: thin, right: thin };
    const F = (sz, bold, italic, rgb) => ({ name: 'Times New Roman', sz, bold: !!bold, italic: !!italic, color: { rgb: rgb || '000000' } });
    const put = (ws, r, c, v, s, f) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = { s: s || { font: F(11) } };
      if (f) { cell.f = f; cell.t = 'n'; }
      else if (typeof v === 'number') { cell.v = v; cell.t = 'n'; }
      else { cell.v = v == null ? '' : String(v); cell.t = 's'; }
      ws[addr] = cell;
    };
    const colL = (c) => XLSX.utils.encode_col(c);

    // ===== SHEET 1: Điểm thi đua (Chuẩn NĐ 30: Quốc hiệu - Tiêu ngữ + Times New Roman + Công thức sống + Chữ ký) =====
    const ws1 = {};
    const C1_LAST = 20; // cols 0..20 (A..U: STT, Họ tên, Chức vụ, T1..T12, Số tháng, Điểm TB, +NCKH, Điểm cuối năm, Loại A, Mốc xét)
    const merges1 = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, { s: { r: 0, c: 7 }, e: { r: 0, c: C1_LAST } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, { s: { r: 1, c: 7 }, e: { r: 1, c: C1_LAST } },
      { s: { r: 2, c: 7 }, e: { r: 2, c: C1_LAST } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: C1_LAST } },
      { s: { r: 5, c: 0 }, e: { r: 5, c: C1_LAST } },
    ];
    put(ws1, 0, 0, orgParent.toUpperCase(), { font: F(12, false), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 1, 0, orgUnit.toUpperCase(), { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 0, 7, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 1, 7, 'Độc lập - Tự do - Hạnh phúc', { font: F(13, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 2, 7, dateLine, { font: F(12, false, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 4, 0, `BẢNG TỔNG HỢP ĐIỂM THI ĐUA THEO THÁNG NĂM ${d.year}`, { font: F(14, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 5, 0, subText, { font: F(12, false, true), alignment: { horizontal: 'center', vertical: 'center' } });

    const hdr1 = ['STT', 'Họ và tên', 'Chức vụ', ...Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`), 'Số tháng có điểm', 'Điểm TB', '+NCKH', 'Điểm cuối năm', 'Số tháng loại A', 'Mốc xét / Ghi chú'];
    const R_HDR = 7;
    hdr1.forEach((t, c) => put(ws1, R_HDR, c, t, {
      font: F(11, true, false, 'FFFFFF'),
      fill: { fgColor: { rgb: '1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: bdr,
    }));

    const R_START = R_HDR + 1; // 0-indexed row 8 => Excel row 9
    d.rows.forEach((r, idx) => {
      const rr = R_START + idx, exR = rr + 1;
      put(ws1, rr, 0, r.stt, { font: F(11), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr });
      put(ws1, rr, 1, r.ten, { font: F(11, true), alignment: { horizontal: 'left', vertical: 'center' }, border: bdr });
      put(ws1, rr, 2, r.chucdanh || '', { font: F(11), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr });
      for (let m = 1; m <= 12; m++) {
        const cell = r.months && r.months[m];
        const cIdx = 2 + m;
        let val = '', fillRgb = null, italic = false, bold = false;
        if (cell) {
          if (cell.score !== null && cell.score !== undefined) {
            val = cell.score;
            if (cell.score < 90) { fillRgb = 'FCE4D6'; bold = true; }
            else if (cell.score <= 94) { fillRgb = 'FFF2CC'; bold = true; }
          } else {
            val = cellScoreText(cell);
            if (val) { fillRgb = 'E2E8F0'; italic = true; }
          }
        }
        const sty = { font: F(11, bold, italic), alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: bdr };
        if (fillRgb) sty.fill = { fgColor: { rgb: fillRgb } };
        put(ws1, rr, cIdx, val, sty);
      }
      const nckhVal = (!r.isDepartedYear && st.nckhMap[norm(r.ten)]) ? 5 : 0;
      put(ws1, rr, 15, '', { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr }, `COUNT(D${exR}:O${exR})`);
      put(ws1, rr, 16, '', { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, numFmt: '0.00' }, `IFERROR(AVERAGE(D${exR}:O${exR}),"")`);
      put(ws1, rr, 17, nckhVal || '', { font: F(11, !!nckhVal), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr });
      if (r.isDepartedYear) {
        put(ws1, rr, 18, 'Không xét', { font: F(10.5, true, true, 'B91C1C'), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr });
      } else {
        put(ws1, rr, 18, '', { font: F(11, true, false, '0F766E'), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, numFmt: '0.00' }, `IF(ISNUMBER(Q${exR}),MIN(100,Q${exR}+N(R${exR})),"")`);
      }
      put(ws1, rr, 19, '', { font: F(11, true), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr }, `COUNTIF('Xếp loại'!D${exR}:O${exR},"A")`);
      const mocTxt = (r.xetNamMuc || '') + (r.has3ConsecCD ? ' · ⚠️ 3 tháng liền C/D' : '');
      put(ws1, rr, 20, mocTxt, { font: F(10, !!r.has3ConsecCD || !!r.isDepartedYear, false, (r.has3ConsecCD || r.isDepartedYear) ? 'B91C1C' : '000000'), alignment: { horizontal: 'left', vertical: 'center', wrapText: true }, border: bdr });
    });

    const R_END = R_START + d.rows.length - 1;
    const exStart = R_START + 1, exEnd = R_END + 1;
    const sumDefs = [
      ['Số người được chấm điểm', (cl) => `IFERROR(COUNT(${cl}${exStart}:${cl}${exEnd}),"")`, '0'],
      ['Điểm trung bình tháng',   (cl) => `IFERROR(AVERAGE(${cl}${exStart}:${cl}${exEnd}),"")`, '0.00'],
      ['Điểm thấp nhất',          (cl) => `IFERROR(MIN(${cl}${exStart}:${cl}${exEnd}),"")`, '0'],
    ];
    sumDefs.forEach(([lbl, fFn, nf], si) => {
      const rr = R_END + 1 + si;
      merges1.push({ s: { r: rr, c: 0 }, e: { r: rr, c: 2 } });
      for (let c = 0; c <= C1_LAST; c++) {
        const sty = { font: F(11, true), fill: { fgColor: { rgb: 'DDEBF7' } }, alignment: { horizontal: c < 3 ? 'left' : 'center', vertical: 'center' }, border: bdr };
        if (c >= 3 && c <= 14) { sty.numFmt = nf; put(ws1, rr, c, '', sty, fFn(colL(c))); }
        else put(ws1, rr, c, c === 0 ? lbl : '', sty);
      }
    });

    let curR = R_END + 5;
    const notes = [
      'Ghi chú:',
      '• Ô trống: người đó không có tên trong biên bản bình xét tháng đó (chưa vào khoa / chưa luân chuyển đến hoặc đã không còn trong danh sách).',
      '• “Không xét”: nghỉ không lương, đi học tập trung… (thời gian nghỉ thai sản theo quy định vẫn tính là thời gian công tác xét TĐKT theo Đ.4.5 NĐ 368/2026); “Xin HĐ xét”: khoa đề nghị Hội đồng thi đua xem xét.',
      '• Màu: vàng = 90–94 điểm; cam = dưới 90 điểm; xám = không xét / xin Hội đồng xét. Điểm trung bình chỉ tính các tháng có điểm số.',
      '• Chi tiết xếp loại, lý do trừ điểm và ghi chú từng tháng xem ở sheet “Xếp loại” và “Chi tiết & ghi chú”.',
    ];
    notes.forEach((nt, ni) => {
      merges1.push({ s: { r: curR, c: 0 }, e: { r: curR, c: C1_LAST } });
      put(ws1, curR, 0, nt, { font: F(10.5, ni === 0, ni > 0), alignment: { horizontal: 'left', vertical: 'center', wrapText: true } });
      curR++;
    });

    curR += 1;
    merges1.push({ s: { r: curR, c: 0 }, e: { r: curR, c: 7 } }, { s: { r: curR, c: 8 }, e: { r: curR, c: C1_LAST } });
    merges1.push({ s: { r: curR + 1, c: 0 }, e: { r: curR + 1, c: 7 } }, { s: { r: curR + 1, c: 8 }, e: { r: curR + 1, c: C1_LAST } });
    merges1.push({ s: { r: curR + 5, c: 0 }, e: { r: curR + 5, c: 7 } }, { s: { r: curR + 5, c: 8 }, e: { r: curR + 5, c: C1_LAST } });
    put(ws1, curR, 0, 'NGƯỜI LẬP BIỂU', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws1, curR, 8, 'PHỤ TRÁCH KHOA', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws1, curR + 1, 0, '(Ký, ghi rõ họ tên)', { font: F(11, false, true), alignment: { horizontal: 'center' } });
    put(ws1, curR + 1, 8, '(Ký, ghi rõ họ tên)', { font: F(11, false, true), alignment: { horizontal: 'center' } });
    put(ws1, curR + 5, 0, d.secName || '', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws1, curR + 5, 8, d.chairName || '', { font: F(12, true), alignment: { horizontal: 'center' } });

    ws1['!merges'] = merges1;
    ws1['!cols'] = [{ wch: 6 }, { wch: 25 }, { wch: 10 }, ...Array.from({ length: 12 }, () => ({ wch: 8.5 })), { wch: 10 }, { wch: 10 }, { wch: 8 }, { wch: 11 }, { wch: 10 }, { wch: 24 }];
    ws1['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: curR + 5, c: C1_LAST } });

    // ===== SHEET 2: Xếp loại =====
    const ws2 = {};
    const C2_LAST = 19; // A..T: STT, Họ tên, Chức vụ, T1..T12, Loại A, B, C, D, K.xét/HĐ
    const merges2 = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, { s: { r: 0, c: 7 }, e: { r: 0, c: C2_LAST } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, { s: { r: 1, c: 7 }, e: { r: 1, c: C2_LAST } },
      { s: { r: 2, c: 7 }, e: { r: 2, c: C2_LAST } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: C2_LAST } },
      { s: { r: 5, c: 0 }, e: { r: 5, c: C2_LAST } },
    ];
    put(ws2, 0, 0, orgParent.toUpperCase(), { font: F(12, false), alignment: { horizontal: 'center' } });
    put(ws2, 1, 0, orgUnit.toUpperCase(), { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws2, 0, 7, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { font: F(12, true), alignment: { horizontal: 'center' } });
    put(ws2, 1, 7, 'Độc lập - Tự do - Hạnh phúc', { font: F(13, true), alignment: { horizontal: 'center' } });
    put(ws2, 2, 7, dateLine, { font: F(12, false, true), alignment: { horizontal: 'center' } });
    put(ws2, 4, 0, `XẾP LOẠI THI ĐUA THEO THÁNG NĂM ${d.year}`, { font: F(14, true), alignment: { horizontal: 'center' } });
    put(ws2, 5, 0, subText, { font: F(12, false, true), alignment: { horizontal: 'center' } });

    const hdr2 = ['STT', 'Họ và tên', 'Chức vụ', ...Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`), 'Loại A', 'Loại B', 'Loại C', 'Loại D', 'K.xét/HĐ'];
    hdr2.forEach((t, c) => put(ws2, R_HDR, c, t, {
      font: F(11, true, false, 'FFFFFF'),
      fill: { fgColor: { rgb: '1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: bdr,
    }));
    d.rows.forEach((r, idx) => {
      const rr = R_START + idx, exR = rr + 1;
      put(ws2, rr, 0, r.stt, { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      put(ws2, rr, 1, r.ten, { font: F(11, true), alignment: { horizontal: 'left' }, border: bdr });
      put(ws2, rr, 2, r.chucdanh || '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      for (let m = 1; m <= 12; m++) {
        const cell = r.months && r.months[m];
        const xl = cell ? (cell.xepLoai || '') : '';
        const cls = cellGradeClass(xl);
        const sty = { font: F(11, ['c-b', 'c-c', 'c-d'].includes(cls), cls === 'c-gray'), alignment: { horizontal: 'center', wrapText: true }, border: bdr };
        if (cls === 'c-b') sty.fill = { fgColor: { rgb: 'FFF2CC' } };
        else if (cls === 'c-c' || cls === 'c-d') sty.fill = { fgColor: { rgb: 'FCE4D6' } };
        else if (cls === 'c-gray') sty.fill = { fgColor: { rgb: 'E2E8F0' } };
        put(ws2, rr, 2 + m, xl, sty);
      }
      put(ws2, rr, 15, '', { font: F(11, true), alignment: { horizontal: 'center' }, border: bdr }, `COUNTIF(D${exR}:O${exR},"A")`);
      put(ws2, rr, 16, '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr }, `COUNTIF(D${exR}:O${exR},"B")`);
      put(ws2, rr, 17, '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr }, `COUNTIF(D${exR}:O${exR},"C")`);
      put(ws2, rr, 18, '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr }, `COUNTIF(D${exR}:O${exR},"D")`);
      put(ws2, rr, 19, (r.soThangKhongXet || 0) + (r.soThangXinHd || 0) || '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
    });
    ws2['!merges'] = merges2;
    ws2['!cols'] = [{ wch: 6 }, { wch: 25 }, { wch: 10 }, ...Array.from({ length: 12 }, () => ({ wch: 10.5 })), { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 10 }];
    ws2['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: R_END, c: C2_LAST } });

    // ===== SHEET 3: Chi tiết & ghi chú =====
    const ws3 = {};
    const merges3 = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];
    put(ws3, 0, 0, `CHI TIẾT ĐIỂM THI ĐUA VÀ GHI CHÚ TỪNG THÁNG NĂM ${d.year}`, { font: F(13, true), alignment: { horizontal: 'center' } });
    ['Tháng', 'Họ và tên', 'Chức vụ', 'Điểm', 'Xếp loại / Kết quả', 'Ghi chú (theo biên bản)'].forEach((t, c) => put(ws3, 2, c, t, {
      font: F(11, true, false, 'FFFFFF'), fill: { fgColor: { rgb: '1F4E78' } }, alignment: { horizontal: 'center', vertical: 'center' }, border: bdr,
    }));
    (d.details || []).forEach((x, i) => {
      const rr = 3 + i;
      put(ws3, rr, 0, x.thang, { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      put(ws3, rr, 1, x.ten, { font: F(11, true), alignment: { horizontal: 'left' }, border: bdr });
      put(ws3, rr, 2, x.chucdanh || '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      put(ws3, rr, 3, x.diem === '' ? '' : x.diem, { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      put(ws3, rr, 4, x.xepLoai || '', { font: F(11), alignment: { horizontal: 'center' }, border: bdr });
      put(ws3, rr, 5, x.ghiChu || '', { font: F(11), alignment: { horizontal: 'left', wrapText: true }, border: bdr });
    });
    ws3['!merges'] = merges3;
    ws3['!cols'] = [{ wch: 8 }, { wch: 25 }, { wch: 11 }, { wch: 8 }, { wch: 18 }, { wch: 52 }];
    ws3['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(3, 2 + (d.details || []).length), c: 5 } });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws1, 'Điểm thi đua');
    XLSX.utils.book_append_sheet(wb, ws2, 'Xếp loại');
    XLSX.utils.book_append_sheet(wb, ws3, 'Chi tiết & ghi chú');
    if (window.ndWriteXlsx && XLSX.CFB) window.ndWriteXlsx(wb, `TongHop_DiemThiDua_${d.year}_ChuanND30.xlsx`, { landscape: true }); else XLSX.writeFile(wb, `TongHop_DiemThiDua_${d.year}_ChuanND30.xlsx`);
    say(`✅ Đã xuất Excel 3 sheet chuẩn NĐ 30 năm ${d.year}!`, false);
  }

  function defaultAsOfForYear(y) {
    const td = todayStr();
    const curY = parseInt(td.slice(0, 4), 10) || new Date().getFullYear();
    return Number(y) === curY ? td : `${y}-12-31`;
  }

  async function loadYearTd(targetYear, asOfOpt) {
    const y = parseInt(targetYear || $('ytdYearSel')?.value || st.year, 10) || new Date().getFullYear();
    const yearChanged = y !== st.year;
    st.year = y;
    if (asOfOpt && /^\d{4}-\d{2}-\d{2}$/.test(asOfOpt)) {
      st.asOfDate = asOfOpt;
    } else if (yearChanged || !st.asOfDate || !st.asOfDate.startsWith(String(y) + '-')) {
      st.asOfDate = defaultAsOfForYear(y);
    }
    if ($('ytdAsOfDate')) $('ytdAsOfDate').value = st.asOfDate;
    say('⏳ Đang tải...', false);
    if ($('ytdInfoBar')) $('ytdInfoBar').textContent = `⏳ Đang tổng hợp bảng điểm thi đua năm ${y} (tính đến ${dmySlash(st.asOfDate)}) từ các biên bản họp khoa trên D1...`;
    const r = await apiFetch('POST', 'bb_hop_year_td', {
      nam: y,
      as_of: st.asOfDate,
      include_departed: st.includeDeparted ? '1' : '0',
      user: loggedUser || '',
      token: loggedToken || '',
    });
    if (!r || !r.success) {
      say('⚠️ ' + ((r && r.message) || 'Không tải được tổng hợp thi đua năm.'), true);
      if ($('ytdInfoBar')) $('ytdInfoBar').textContent = '⚠️ ' + ((r && r.message) || 'Không tải được dữ liệu.');
      return;
    }
    st.data = r;
    st.ye = null;
    st.yeCache = {};
    st.canEdit = !!r.canEdit;
    st.nckhMeta = r.nckhMeta || null;
    st.nckhMap = (r.nckhMap && typeof r.nckhMap === 'object' && !Array.isArray(r.nckhMap)) ? Object.assign({}, r.nckhMap) : {};
    // Tự động chuyển dữ liệu +5đ NCKH cũ từ trình duyệt lên D1 (1 lần duy nhất) nếu trên D1 chưa từng lưu cho năm này
    if (st.canEdit && !(st.nckhMeta && st.nckhMeta.hasServerData) && !Object.keys(st.nckhMap).length) {
      const legacy = readLegacyLocalNckh(st.year);
      if (legacy) {
        st.nckhMap = Object.assign({}, legacy);
        apiFetch('POST', 'bb_hop_year_nckh_save', {
          user: loggedUser || '',
          token: loggedToken || '',
          nam: st.year,
          nckhMap: JSON.stringify(legacy),
        }).then((mr) => {
          if (mr && mr.success) {
            st.nckhMap = mr.nckhMap || st.nckhMap;
            st.nckhMeta = mr.nckhMeta || st.nckhMeta;
            clearLegacyLocalNckh(st.year);
            renderCurrentTab();
          }
        }).catch(() => {});
      }
    }
    if ($('ytdBtnImportXlsx')) $('ytdBtnImportXlsx').style.display = st.canEdit ? '' : 'none';
    if ($('ytdImportPreview')) { $('ytdImportPreview').style.display = 'none'; $('ytdImportPreview').innerHTML = ''; }
    say('');
    const ySel = $('ytdYearSel');
    if (ySel) {
      const yrs = Array.isArray(r.availableYears) && r.availableYears.length ? r.availableYears : [y];
      ySel.innerHTML = yrs.map((yy) => `<option value="${yy}"${yy === r.year ? ' selected' : ''}>Năm ${yy}</option>`).join('');
    }
    const mSel = $('ytdDetMonth');
    if (mSel) {
      mSel.innerHTML = '<option value="">Tất cả các tháng</option>' + (r.monthsWithData || []).map((m) => `<option value="${m}">Tháng ${m}/${r.year}</option>`).join('');
    }
    renderCurrentTab();
  }

  function openYearTdModal() {
    const prefY = parseInt(String($('bbhThang')?.value || todayStr()).slice(0, 4), 10) || new Date().getFullYear();
    ytdEditMode = false; ytdEditDraft = []; ytdMergeSrcIdx = -1;
    st.includeDeparted = false;
    st.asOfDate = defaultAsOfForYear(prefY);
    st.tab = 'scores';
    document.querySelectorAll('#ytdTabs .ytd-tab').forEach((b) => b.classList.toggle('on', b.dataset.ytdTab === 'scores'));
    if ($('ytdDetSearch')) $('ytdDetSearch').value = '';
    $('bbhYearTdModal').style.display = 'flex';
    loadYearTd(prefY);
  }

  window.openYearThiDuaModal = openYearTdModal;

  $('ytdContent')?.addEventListener('input', (e) => {
    if (ytdEditMode && st.tab === 'scores') {
      const idx = e.target.dataset && e.target.dataset.edI;
      if (idx !== undefined && ytdEditDraft[Number(idx)]) {
        const dr = ytdEditDraft[Number(idx)];
        if (e.target.classList.contains('ytd-ed-name')) { dr.ten = e.target.value; return; }
        if (e.target.classList.contains('ytd-ed-cd')) { dr.chucdanh = e.target.value; return; }
        if (e.target.classList.contains('ytd-ed-cell')) {
          const m = Number(e.target.dataset.edM);
          dr.months[m] = e.target.value;
          const stRow = calcDraftRowStats(dr);
          const cEl = $('ytdContent').querySelector(`.ytd-ed-cnt[data-ed-cnt="${idx}"]`);
          const aEl = $('ytdContent').querySelector(`.ytd-ed-avg[data-ed-avg="${idx}"]`);
          if (cEl) cEl.textContent = String(stRow.cnt);
          if (aEl) aEl.textContent = fmtAvg(stRow.avg);
          return;
        }
      }
      return;
    }
    if (st.tab !== 'yearend' || !st.ye) return;
    const f = e.target.dataset && e.target.dataset.yef;
    if (f) {
        // Đổi ngày họp: nếu căn cứ vẫn là mặc định (chưa sửa tay) thì cập nhật theo ngày mới
        if (f === 'ngayHop' && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
          const pm = getPeriodMeta(st.ye.period);
          if (st.ye.canCuText === defaultYeCanCuText(st.ye.year, pm, st.ye.ngayHop)) {
            st.ye.canCuText = defaultYeCanCuText(st.ye.year, pm, e.target.value);
            if ($('yeCanCuText')) $('yeCanCuText').value = st.ye.canCuText;
          }
        }
        st.ye[f] = ['tong', 'coMat', 'vang'].includes(f) ? (parseInt(e.target.value, 10) || 0) : e.target.value;
      if (f === 's2TomTat') {
        st.ye.s2TomTatCustom = true;
        const bdg = $('yeSumModeBadge');
        if (bdg) {
          bdg.textContent = '✏️ Đã chỉnh sửa tay';
          bdg.style.cssText = 'font-size:.69rem;padding:1px 7px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;';
        }
      }
      if (f === 'sXinHd' && String(e.target.value || '').trim() && !st.ye.incXinHd) {
        st.ye.incXinHd = true;
        if ($('yeIncXinHd')) $('yeIncXinHd').checked = true;
      }
      return;
    }
    const gcIdx = e.target.dataset && e.target.dataset.yerGc;
    if (gcIdx !== undefined && st.ye.rows[Number(gcIdx)]) {
      st.ye.rows[Number(gcIdx)].ghiChu = e.target.value;
    }
  });
  $('ytdContent')?.addEventListener('change', async (e) => {
    const cb = e.target.closest('.ytd-nckh-chk[data-nk]');
    if (cb) {
      if (!st.canEdit) {
        cb.checked = !!st.nckhMap[cb.dataset.nk];
        return say('🔒 Tài khoản chỉ xem không được chỉnh sửa +5đ NCKH.', true);
      }
      const k = cb.dataset.nk;
      const tenRaw = cb.dataset.ten || k;
      const nextVal = !!cb.checked;
      const prevVal = !!st.nckhMap[k];
      if (nextVal) st.nckhMap[k] = true; else delete st.nckhMap[k];
      renderCurrentTab();
      say(`⏳ Đang lưu +5đ NCKH (${tenRaw}) lên Cloudflare D1...`, false);
      try {
        const r = await apiFetch('POST', 'bb_hop_year_nckh_save', {
          user: loggedUser || '',
          token: loggedToken || '',
          nam: st.year,
          ten: tenRaw,
          checked: nextVal ? '1' : '0',
        });
        if (r && r.success) {
          if (r.nckhMap && typeof r.nckhMap === 'object') st.nckhMap = Object.assign({}, r.nckhMap);
          if (r.nckhMeta) st.nckhMeta = r.nckhMeta;
          clearLegacyLocalNckh(st.year);
          renderCurrentTab();
          say(`✅ Đã đồng bộ +5đ NCKH năm ${st.year} lên D1 cho toàn khoa!`, false);
        } else {
          if (prevVal) st.nckhMap[k] = true; else delete st.nckhMap[k];
          renderCurrentTab();
          say('⚠️ ' + ((r && r.message) || 'Lưu +5đ NCKH lên D1 thất bại.'), true);
        }
      } catch (err) {
        if (prevVal) st.nckhMap[k] = true; else delete st.nckhMap[k];
        renderCurrentTab();
        say('❌ Lỗi mạng khi lưu +5đ NCKH: ' + ((err && err.message) || err), true);
      }
      return;
    }
    if (st.tab !== 'yearend' || !st.ye) return;
    const colKey = e.target.dataset && e.target.dataset.yeCol;
    if (colKey && YE_VALID_COL_KEYS.has(colKey)) {
      st.ye.hiddenCols = normYeHiddenCols(st.ye.hiddenCols);
      const isNowOn = !!e.target.checked;
      if (isNowOn) delete st.ye.hiddenCols[colKey];
      else st.ye.hiddenCols[colKey] = true;
      saveDefaultYeHiddenCols(st.ye.hiddenCols);
      syncYeSummaryOnColToggle(st.ye, getPeriodMeta(st.ye.period), colKey, isNowOn);
      const wrapEl = $('yeTblWrap');
      const sl = wrapEl ? wrapEl.scrollLeft : 0, stp = wrapEl ? wrapEl.scrollTop : 0;
      renderCurrentTab();
      const wrapAfter = $('yeTblWrap');
      if (wrapAfter) { wrapAfter.scrollLeft = sl; wrapAfter.scrollTop = stp; }
      return;
    }
    if (!st.canEdit) return;
    if (e.target.id === 'yeShowSoBb') { st.ye.showSoBb = !!e.target.checked; return; }
    if (e.target.id === 'yeSavedSelect') {
      const pickKey = String(e.target.value || '').trim();
      if (!pickKey) return;
      st.period = canonicalPeriodKey(pickKey);
      st.ye = null;
      renderCurrentTab();
      say(`📂 Đã mở biên bản đã lưu: ${getPeriodMeta(st.period).shortName} năm ${st.year}.`, false);
      return;
    }
    if (e.target.id === 'yeIncCanCu') {
      st.ye.incCanCu = !!e.target.checked;
      if ($('yeCanCuText')) $('yeCanCuText').style.display = st.ye.incCanCu ? '' : 'none';
      return;
    }
    if (e.target.id === 'yeIncVote') { st.ye.incVote = !!e.target.checked; return; }
    if (e.target.id === 'yeVoteYes' || e.target.id === 'yeVoteTotal') {
      const vy = Math.max(0, parseInt($('yeVoteYes')?.value, 10) || 0);
      const vt = Math.max(0, parseInt($('yeVoteTotal')?.value, 10) || 0);
      st.ye.voteYes = vy; st.ye.voteTotal = vt;
      if ($('yeVotePctLbl')) {
        const pct = vt > 0 ? Math.round((vy * 1000) / vt) / 10 : 0;
        $('yeVotePctLbl').textContent = `(${pct}%)`;
        $('yeVotePctLbl').style.color = (vt > 0 && pct < 75) ? '#dc2626' : '#15803d';
      }
      return;
    }
    if (e.target.id === 'yeIncOp') { st.ye.incOpinions = !!e.target.checked; return; }
    if (e.target.id === 'yeIncXinHd') { st.ye.incXinHd = !!e.target.checked; return; }
    if (e.target.id === 'yeShowNn') { st.ye.showNoiNhan = !!e.target.checked; return; }
    const abcIdx = e.target.dataset && e.target.dataset.yerAbc;
    if (abcIdx !== undefined && st.ye.rows[Number(abcIdx)]) {
      const row = st.ye.rows[Number(abcIdx)];
      row.xepLoaiABC = e.target.value;
      e.target.className = 'ytd-abc-sel ' + yeAbcCls(e.target.value);
      refreshYeSumBar();
      return;
    }
    const abcKyIdx = e.target.dataset && e.target.dataset.yerAbcky;
    if (abcKyIdx !== undefined && st.ye.rows[Number(abcKyIdx)]) {
      st.ye.rows[Number(abcKyIdx)].xepLoaiABCKy = e.target.value;
      refreshYeSumBar();
      return;
    }
    const xlIdx = e.target.dataset && e.target.dataset.yerXl;
    if (xlIdx !== undefined && st.ye.rows[Number(xlIdx)]) {
      st.ye.rows[Number(xlIdx)].xepLoaiNam = e.target.value;
      refreshYeSumBar();
      return;
    }
    const dhIdx = e.target.dataset && e.target.dataset.yerDh;
    if (dhIdx !== undefined && st.ye.rows[Number(dhIdx)]) {
      st.ye.rows[Number(dhIdx)].danhHieu = e.target.value;
      refreshYeSumBar();
    }
  });
  async function handleYePanelClick(e) {
    if (e.target.closest('#yeBtnAutoCanCu')) {
      if (!st.ye) return;
      const pMeta = getPeriodMeta(st.period);
      st.ye.incCanCu = true;
      st.ye.canCuText = defaultYeCanCuText(st.ye.year, pMeta, st.ye.ngayHop);
      if ($('yeIncCanCu')) $('yeIncCanCu').checked = true;
      if ($('yeCanCuText')) { $('yeCanCuText').value = st.ye.canCuText; $('yeCanCuText').style.display = ''; }
      say('✅ Đã khôi phục đầy đủ căn cứ pháp lý TĐKT 2026 chuẩn NĐ 30!', false);
      return;
    }
    if (e.target.closest('#yeBtnAutoSum')) {
      if (!st.canEdit || !st.ye) return;
      st.ye.s2TomTatCustom = false;
      st.ye.s2TomTat = buildYeAutoSummaryText(st.ye, getPeriodMeta(st.ye.period));
      const ta = $('yeS2TomTat');
      if (ta) ta.value = st.ye.s2TomTat;
      const bdg = $('yeSumModeBadge');
      if (bdg) {
        bdg.textContent = '✨ Tự động theo cột';
        bdg.style.cssText = 'font-size:.69rem;padding:1px 7px;border-radius:999px;background:#dcfce7;color:#166534;border:1px solid #86efac;';
      }
      say('✅ Đã tạo lại nội dung tóm tắt tự động khớp theo các cột đang bật!', false);
      return;
    }
    if (e.target.closest('#yeBtnShowAllCols')) {
      if (st.ye) {
        const prevHid = Object.assign({}, st.ye.hiddenCols || {});
        st.ye.hiddenCols = {};
        saveDefaultYeHiddenCols({});
        const pmNow = getPeriodMeta(st.ye.period);
        ['xepLoaiABC', 'xepLoai', 'danhHieu'].forEach((ck) => {
          if (prevHid[ck]) syncYeSummaryOnColToggle(st.ye, pmNow, ck, true);
        });
        const wrapEl = $('yeTblWrap');
        const sl = wrapEl ? wrapEl.scrollLeft : 0, stp = wrapEl ? wrapEl.scrollTop : 0;
        renderCurrentTab();
        const wrapAfter = $('yeTblWrap');
        if (wrapAfter) { wrapAfter.scrollLeft = sl; wrapAfter.scrollTop = stp; }
      }
      return;
    }
    if (e.target.closest('#yeBtnAutoXinHd')) {
      if (!st.canEdit || !st.ye) return;
      const hdRows = (st.ye.rows || []).filter((r) => /HĐ|HD|HỘI ĐỒNG|HOI DONG/i.test(String(r.xepLoaiNam || '')) || /HĐ|HD|HỘI ĐỒNG|HOI DONG/i.test(String(r.xepLoaiABC || '')));
      if (!hdRows.length) {
        st.ye.incXinHd = true;
        if ($('yeIncXinHd')) $('yeIncXinHd').checked = true;
        $('yeSXinHd')?.focus();
        say('ℹ️ Chưa có cá nhân nào chọn "Xin HĐ xét" trong bảng — bạn có thể chọn trong bảng hoặc nhập trực tiếp nội dung vào mục Xin Hội đồng xét.', false);
        return;
      }
      const pMetaNow = getPeriodMeta(st.ye.period);
      const scopeTxt = pMetaNow.isFullYear ? `năm ${st.ye.year}` : `${pMetaNow.label} năm ${st.ye.year}`;
      const lines = hdRows.map((r) => {
        const cd = r.chucdanh ? ` (${r.chucdanh})` : '';
        const sc = (r.diemNam && r.diemNam !== 'K.xét') ? ` · Điểm: ${r.diemNam} (${r.soThangCoDiem || 0} tháng)` : (r.soThangCoDiem ? ` · ${r.soThangCoDiem} tháng có điểm` : '');
        const gc = r.ghiChu ? ` — ${r.ghiChu}` : ` — Đề nghị Hội đồng xem xét đánh giá, xếp loại ${scopeTxt}`;
        return `- Ông/Bà ${r.ten}${cd}${sc}${gc}.`;
      });
      st.ye.sXinHd = lines.join('\n');
      st.ye.incXinHd = true;
      if ($('yeSXinHd')) $('yeSXinHd').value = st.ye.sXinHd;
      if ($('yeIncXinHd')) $('yeIncXinHd').checked = true;
      say(`✅ Đã tự gom ${hdRows.length} trường hợp "Xin HĐ xét" vào mục Xin Hội đồng xét!`, false);
      return;
    }
    const perBtn = e.target.closest('button[data-ye-per]');
    if (perBtn) {
      st.period = canonicalPeriodKey(perBtn.dataset.yePer);
      st.ye = null;
      renderCurrentTab();
      say(`📆 Đang xem Biên bản kỳ: ${getPeriodMeta(st.period).shortName} năm ${st.year}.`, false);
      return;
    }
    if (e.target.closest('#yeBtnApplyCustomPer')) {
      let mf = parseInt($('yeCustomFrom')?.value || '1', 10) || 1;
      let mt = parseInt($('yeCustomTo')?.value || '3', 10) || 3;
      if (mf > mt) { const tmp = mf; mf = mt; mt = tmp; }
      st.customFrom = mf; st.customTo = mt;
      st.period = canonicalPeriodKey('', mf, mt);
      st.ye = null;
      renderCurrentTab();
      say(`📆 Đã chuyển sang kỳ bình xét: ${getPeriodMeta(st.period).shortName} năm ${st.year}.`, false);
      return;
    }
    if (e.target.closest('#yeBtnExcel')) {
      exportPeriodExcel();
      return;
    }
    if (e.target.closest('#yeBtnTdktRef')) {
      if (typeof window.openTdktRefPopup === 'function') {
        const curYe = st.ye || ensureYearEndModel(false);
        const sNow = curYe ? summarizeYearEndRows(curYe.rows, getPeriodMeta(curYe.period)) : null;
        window.openTdktRefPopup('rules', sNow ? { total: sNow.cntRated, htt: sNow.cntGoodPlus, ldtt: sNow.cntLdttPool, xs: sNow.cntXs } : null);
      }
      return;
    }
    const yeDelBtn = e.target.closest('.ye-row-del[data-ye-del]');
    if (yeDelBtn) {
      if (!st.canEdit || !st.ye || !Array.isArray(st.ye.rows)) return;
      const di = Number(yeDelBtn.dataset.yeDel);
      const rDel = st.ye.rows[di];
      if (!rDel) return;
      if (!confirm(`Xóa "${rDel.ten}" khỏi bảng bình xét của Biên bản kỳ này?`)) return;
      if (!Array.isArray(st.ye.removedNks)) st.ye.removedNks = [];
      const delNkYe = norm(rDel.ten);
      if (delNkYe && !st.ye.removedNks.includes(delNkYe)) st.ye.removedNks.push(delNkYe);
      st.ye.rows.splice(di, 1);
      st.ye.tong = st.ye.rows.length;
      if (Number(st.ye.coMat) > st.ye.tong) st.ye.coMat = st.ye.tong;
      st.ye.vang = Math.max(0, st.ye.tong - (Number(st.ye.coMat) || 0));
      if (Number(st.ye.voteTotal) > st.ye.tong) st.ye.voteTotal = st.ye.tong;
      if (Number(st.ye.voteYes) > Number(st.ye.voteTotal)) st.ye.voteYes = Number(st.ye.voteTotal);
      if (!st.ye.s2TomTatCustom) st.ye.s2TomTat = buildYeAutoSummaryText(st.ye, getPeriodMeta(st.ye.period));
      renderCurrentTab();
      say(`🗑️ Đã xóa "${rDel.ten}" khỏi Biên bản bình xét (bấm "💾 Lưu" để lưu lên D1).`, false);
      return;
    }
    if (e.target.closest('#yeBtnQuanSo')) {
        if (!st.canEdit || !st.ye) return;
        const ye = st.ye;
        const ngay = String(ye.ngayHop || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return say('⚠️ Hãy chọn Ngày họp trước.', true);
        say(`⏳ Đang lấy quân số chấm công ngày ${dmySlash(ngay)}...`, false);
        const r = await apiFetch('POST', 'bb_hop_auto', { thang: ngay.slice(0, 7), ngay_hop: ngay, user: loggedUser || '', token: loggedToken || '' });
        if (st.ye !== ye) return;
        if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Không tải được số liệu chấm công.'), true);
        const att = r.attendanceSummary || {};
        if (!att.hasData) return say(`⚠️ Ngày ${dmySlash(ngay)} chưa có chấm công, giữ nguyên số đang nhập.`, true);
        ye.tong = att.tong || 0;
        ye.coMat = att.coMat || 0;
        ye.vang = att.vang || 0;
        ye.vangChiTiet = (att.vangList || []).map((x) => `${x.ten} (${x.lyDo})`).join(', ');
        renderCurrentTab();
        say('✅ Đã lấy quân số từ chấm công. Bạn có thể sửa lại từng ô.' + (att.chuaCham ? ` Còn ${att.chuaCham} người chưa chấm.` : ''), false);
        return;
      }
      if (e.target.closest('#yeBtnSyncAtDate')) {
      if (!st.canEdit || !st.ye) return;
      const dtHop = String(st.ye.ngayHop || st.asOfDate || todayStr()).trim().slice(0, 10);
      const targetY = /^\d{4}-\d{2}-\d{2}$/.test(dtHop) ? parseInt(dtHop.slice(0, 4), 10) : st.year;
      st.includeDeparted = false;
      const curPer = st.period;
      await loadYearTd(targetY || st.year, /^\d{4}-\d{2}-\d{2}$/.test(dtHop) ? dtHop : st.asOfDate);
      st.period = curPer;
      st.tab = 'yearend';
      ensureYearEndModel(true);
      if (st.ye && /^\d{4}-\d{2}-\d{2}$/.test(dtHop)) st.ye.ngayHop = dtHop;
      renderCurrentTab();
      say(`✅ Đã đồng bộ lại danh sách nhân sự còn làm việc tại khoa & điểm các tháng tính đến ngày họp ${dmySlash(st.asOfDate)}!`, false);
      return;
    }
    if (e.target.closest('#yeBtnAutoSug')) {
      ensureYearEndModel(true);
      renderCurrentTab();
      say(`✅ Đã tự động đề xuất xếp loại &amp; danh hiệu ${getPeriodMeta(st.period).shortName} theo Quy chế TĐKT 2026 (trần ≤ 20% HTXSNV · CSTĐCS điểm a HTXSNV &amp; điểm b,c ≤ 10% LĐTT)!`, false);
      return;
    }
    const getYeOrientPref = () => 'auto';
    if (e.target.closest('#yeBtnWord')) {
      const pMeta = getPeriodMeta(st.period);
      const pref = getYeOrientPref();
      if (pref === 'appendix_manual' && typeof window.ndOpenSmartPrint === 'function') {
        const prHtml = buildYearEndBbNd30Html(false, 'portrait');
        if (!prHtml) return say('⚠️ Chưa có dữ liệu biên bản kỳ này.', true);
        window.ndOpenSmartPrint(prHtml, { orient: 'appendix_manual', paper: 'A4', title: `Biên bản bình xét ${pMeta.shortName} năm ${st.year}`, fileName: `BienBan_BinhXet_${pMeta.fileTag}_${st.year}_ChuanND30.docx` });
        say('✋ Chọn phần muốn tách Phụ lục rồi bấm "📝 Tải Word (.docx)" trên thanh xem trước!', false);
        return;
      }
      const probeHtml = buildYearEndBbNd30Html(true, pref === 'portrait' ? 'portrait' : 'landscape');
      if (!probeHtml) return say('⚠️ Chưa có dữ liệu biên bản kỳ này.', true);
      const isMulti = pref === 'mixed' || pref === 'appendix';
      const effOrient = isMulti ? 'portrait' : (pref === 'auto'
        ? (typeof window.ndDetectBestOrient === 'function' ? window.ndDetectBestOrient(probeHtml).orient : 'landscape')
        : pref);
      const docHtml = buildYearEndBbNd30Html(true, effOrient);
      const fname = `BienBan_BinhXet_${pMeta.fileTag}_${st.year}_ChuanND30.docx`;
      if (typeof window.downloadHtmlAsDocx === 'function') {
        window.downloadHtmlAsDocx(docHtml, fname, isMulti ? { orient: pref } : { landscape: effOrient === 'landscape' });
        const lblM = pref === 'mixed' ? 'Hỗn hợp Dọc/Ngang' : (pref === 'appendix' ? 'Kèm Phụ lục đính kèm' : `A4 ${effOrient === 'landscape' ? 'ngang' : 'dọc'}`);
        say(`✅ Đã xuất Word (.docx · ${lblM}) Biên bản họp bình xét ${pMeta.shortName} năm ${st.year}!`, false);
      } else say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng.', true);
      return;
    }
    if (e.target.closest('#yeBtnAwardWord')) {
      const pMeta = getPeriodMeta(st.period);
      const pref = getYeOrientPref();
      if (pref === 'appendix_manual' && typeof window.ndOpenSmartPrint === 'function') {
        const prHtml = buildYearEndAwardListNd30Html(false, 'portrait');
        if (!prHtml) return say('⚠️ Chưa có dữ liệu danh sách khen thưởng.', true);
        window.ndOpenSmartPrint(prHtml, { orient: 'appendix_manual', paper: 'A4', title: `Danh sách đề nghị khen thưởng ${pMeta.shortName} năm ${st.year}`, fileName: `DS_DeNghi_KhenThuong_${pMeta.fileTag}_${st.year}_ChuanND30.docx` });
        say('✋ Chọn phần muốn tách Phụ lục rồi bấm "📝 Tải Word (.docx)" trên thanh xem trước!', false);
        return;
      }
      const probeHtml = buildYearEndAwardListNd30Html(true, pref === 'portrait' ? 'portrait' : 'landscape');
      if (!probeHtml) return say('⚠️ Chưa có dữ liệu danh sách khen thưởng.', true);
      const isMulti = pref === 'mixed' || pref === 'appendix';
      const effOrient = isMulti ? 'portrait' : (pref === 'auto'
        ? (typeof window.ndDetectBestOrient === 'function' ? window.ndDetectBestOrient(probeHtml).orient : 'portrait')
        : pref);
      const docHtml = buildYearEndAwardListNd30Html(true, effOrient);
      const fname = `DS_DeNghi_KhenThuong_${pMeta.fileTag}_${st.year}_ChuanND30.docx`;
      if (typeof window.downloadHtmlAsDocx === 'function') {
        window.downloadHtmlAsDocx(docHtml, fname, isMulti ? { orient: pref } : { landscape: effOrient === 'landscape' });
        const lblM = pref === 'mixed' ? 'Hỗn hợp Dọc/Ngang' : (pref === 'appendix' ? 'Kèm Phụ lục đính kèm' : `A4 ${effOrient === 'landscape' ? 'ngang' : 'dọc'}`);
        say(`✅ Đã xuất Word (.docx · ${lblM}) Danh sách đề nghị khen thưởng ${pMeta.shortName} năm ${st.year}!`, false);
      } else say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng.', true);
      return;
    }
    if (e.target.closest('#yeBtnAwardPrint')) {
      const pMeta = getPeriodMeta(st.period);
      const pref = getYeOrientPref();
      const docHtml = buildYearEndAwardListNd30Html(false, pref === 'portrait' ? 'portrait' : 'landscape');
      if (!docHtml) return say('⚠️ Chưa có dữ liệu danh sách khen thưởng để in.', true);
      const fname = `DS_DeNghi_KhenThuong_${pMeta.fileTag}_${st.year}_ChuanND30.docx`;
      if (typeof window.ndOpenSmartPrint === 'function') {
        window.ndOpenSmartPrint(docHtml, { orient: pref, paper: 'A4', title: `Danh sách đề nghị khen thưởng ${pMeta.shortName} năm ${st.year}`, fileName: fname });
        return;
      }
      const win = window.open('', '_blank', 'width=1180,height=780');
      if (win && !win.closed) { win.document.open(); win.document.write(docHtml); win.document.close(); }
      return;
    }
    if (e.target.closest('#yeBtnPrint')) {
      const pMeta = getPeriodMeta(st.period);
      const pref = getYeOrientPref();
      const docHtml = buildYearEndBbNd30Html(false, pref === 'portrait' ? 'portrait' : 'landscape');
      if (!docHtml) return say('⚠️ Chưa có dữ liệu biên bản cuối năm để in.', true);
      const fname = `BienBan_BinhXet_${pMeta.fileTag}_${st.year}_ChuanND30.docx`;
      if (typeof window.ndOpenSmartPrint === 'function') {
        window.ndOpenSmartPrint(docHtml, { orient: pref, paper: 'A4', title: `Biên bản bình xét ${pMeta.shortName} năm ${st.year}`, fileName: fname });
        return;
      }
      const win = window.open('', '_blank', 'width=1180,height=780');
      if (win && !win.closed) { win.document.open(); win.document.write(docHtml); win.document.close(); }
      return;
    }
    const delBtn = e.target.closest('#yeBtnDelD1');
    if (delBtn) {
      if (!st.canEdit) return say('🔒 Tài khoản chỉ xem không được xóa Biên bản.', true);
      const pMeta = getPeriodMeta(st.period);
      if (!confirm(`Xóa Biên bản họp bình xét ${pMeta.shortName} năm ${st.year} đã lưu trên D1 (và bản đồng bộ trong Văn bản đã soạn)?`)) return;
      delBtn.disabled = true; delBtn.textContent = '⏳ Đang xóa...';
      try {
        const r = await apiFetch('POST', 'bb_hop_year_bb_del', {
          user: loggedUser || '',
          token: loggedToken || '',
          nam: st.year,
          period: pMeta.key,
          m_from: pMeta.mFrom,
          m_to: pMeta.mTo,
        });
        if (r && r.success) {
          if (st.data && st.data.periodBbs) delete st.data.periodBbs[pMeta.key];
          if (pMeta.key === 'year' && st.data) st.data.yearBb = null;
          delete st.yeCache[pMeta.key];
          if (pMeta.isCopy && pMeta.baseKey) st.period = pMeta.baseKey;
          st.ye = null;
          if (typeof window.refreshVanBanArchiveQuietly === 'function') window.refreshVanBanArchiveQuietly();
          renderCurrentTab();
          say('✅ ' + (r.message || 'Đã xóa Biên bản kỳ này.'), false);
        } else {
          say('⚠️ ' + ((r && r.message) || 'Xóa biên bản thất bại.'), true);
        }
      } catch (err) {
        say('❌ Lỗi mạng khi xóa biên bản: ' + ((err && err.message) || err), true);
      } finally {
        delBtn.disabled = false; delBtn.textContent = '🗑️ Xóa BB';
      }
      return;
    }
    if (e.target.closest('#yeBtnAutoSo')) {
      if (!st.canEdit || !st.ye) return;
      const btnSo = e.target.closest('#yeBtnAutoSo');
      const oldT = btnSo.textContent; btnSo.disabled = true; btnSo.textContent = '⏳...';
      try {
        const curMetaSo = getPeriodMeta(st.ye.period);
        const exclVbId = curMetaSo.key === 'year' ? `vbs_bbh_year_${st.year}` : `vbs_bbh_year_${st.year}_${curMetaSo.key}`;
        const rSo = await apiFetch('POST', 'vb_so_next', {
          user: loggedUser || '', token: loggedToken || '',
          nam: st.year, nhom: 'Biên bản',
          so_mau: st.ye.soBb || '.../BB-KCC',
          exclude_id: exclVbId,
        });
        if (rSo && rSo.success && rSo.nextSo) {
          st.ye.soBb = rSo.nextSo;
          st.ye.showSoBb = true;
          if ($('yeSoBbInput')) $('yeSoBbInput').value = rSo.nextSo;
          if ($('yeShowSoBb')) $('yeShowSoBb').checked = true;
          const wEl = $('yeSoWarn');
          if (wEl) { wEl.style.display = 'block'; wEl.style.color = '#15803d'; wEl.innerHTML = `✅ Đã lấy số kế tiếp năm ${rSo.year}: <b>${esc(rSo.nextSo)}</b>`; }
          say(`✅ Đã lấy số biên bản kế tiếp năm ${rSo.year}: ${rSo.nextSo}`, false);
        }
      } finally { btnSo.disabled = false; btnSo.textContent = oldT; }
      return;
    }
    const svBtn = e.target.closest('#yeBtnSaveD1, #yeBtnSaveNewD1');
    if (svBtn) {
      if (!st.canEdit) return say('🔒 Tài khoản chỉ xem không được lưu Biên bản.', true);
      const asNew = svBtn.id === 'yeBtnSaveNewD1';
      const ye = ensureYearEndModel(false);
      const curMeta = getPeriodMeta(ye.period);
      const targetKey = asNew ? `${curMeta.baseKey}__v${Date.now().toString(36).slice(-6)}` : curMeta.key;
      const pMeta = getPeriodMeta(targetKey);
      const runYeSave = async (forceDup) => {
        const cleanPayload = Object.assign({}, ye, {
          period: targetKey,
          rows: (ye.rows || []).map((r) => ({
            ten: r.ten, chucdanh: r.chucdanh, soThangCoDiem: r.soThangCoDiem,
            diemTB: r.diemTB, nckh: !!r.nckh, diemNam: r.diemNam, soThangA: r.soThangA,
            xepLoaiABC: String(r.xepLoaiABC || ''), xepLoaiABCKy: String(r.xepLoaiABCKy || ''),
            xetNamMuc: r.xetNamMuc, xepLoaiNam: r.xepLoaiNam, danhHieu: r.danhHieu, ghiChu: r.ghiChu,
          })),
        });
        return apiFetch('POST', 'bb_hop_year_bb_save', {
          user: loggedUser || '',
          token: loggedToken || '',
          nam: st.year,
          period: targetKey,
          m_from: pMeta.mFrom,
          m_to: pMeta.mTo,
          check_dup: '1',
          force_dup: forceDup ? '1' : '0',
          data: JSON.stringify(cleanPayload),
        });
      };
      svBtn.disabled = true; svBtn.textContent = asNew ? '⏳ Lưu file mới...' : '⏳ Đang lưu...';
      say(asNew ? `⏳ Đang lưu thành file Biên bản mới (${pMeta.shortName} năm ${st.year}) lên D1...` : `⏳ Đang lưu Biên bản họp bình xét ${pMeta.shortName} năm ${st.year} lên D1...`, false);
      try {
        let r = await runYeSave(false);
        if (r && r.duplicateSo) {
          const useNext = r.nextSo && confirm(`⚠️ ${r.message}\n\n• Bấm [OK] để tự động đổi sang số kế tiếp "${r.nextSo}" và lưu ngay.\n• Bấm [Hủy] để tự chỉnh hoặc giữ nguyên.`);
          if (useNext) {
            ye.soBb = r.nextSo;
            if ($('yeSoBbInput')) $('yeSoBbInput').value = r.nextSo;
            r = await runYeSave(false);
          } else if (confirm(`Bạn có muốn VẪN LƯU biên bản với số đang trùng "${ye.soBb}" không?`)) {
            r = await runYeSave(true);
          } else {
            say('⚠️ ' + r.message, true);
            return;
          }
        }
        if (r && r.success) {
          const savedItem = r.item || Object.assign({}, ye, { period: targetKey });
          if (asNew) {
            st.period = targetKey;
            ye.period = targetKey;
          }
          if (st.data) {
            st.data.periodBbs = st.data.periodBbs || {};
            st.data.periodBbs[targetKey] = savedItem;
            if (targetKey === 'year') st.data.yearBb = savedItem;
          }
          delete st.yeCache[pMeta.key];
          st.ye = null;
          if (typeof window.refreshVanBanArchiveQuietly === 'function') window.refreshVanBanArchiveQuietly();
          renderCurrentTab();
          say('✅ ' + (r.message || `Đã lưu Biên bản họp bình xét ${pMeta.shortName}!`), false);
        } else {
          say('⚠️ ' + ((r && r.message) || 'Lưu biên bản thất bại.'), true);
        }
      } catch (err) {
        say('❌ Lỗi mạng khi lưu biên bản: ' + ((err && err.message) || err), true);
      } finally {
        svBtn.disabled = false; svBtn.textContent = asNew ? '📄 Lưu file mới' : '💾 Lưu';
      }
    }
  }
  $('ytdContent')?.addEventListener('click', handleYePanelClick);
  $('ytdYeActionBar')?.addEventListener('click', handleYePanelClick);

  $('bbhBtnYearTd')?.addEventListener('click', openYearTdModal);
  $('bbhBtnYearTdStep5')?.addEventListener('click', openYearTdModal);
  $('ytdBtnClose')?.addEventListener('click', () => {
    if (ytdEditMode && !confirm('Bạn đang chỉnh sửa bảng điểm chưa lưu lên D1. Vẫn đóng?')) return;
    ytdEditMode = false; ytdEditDraft = []; ytdMergeSrcIdx = -1;
    $('bbhYearTdModal').style.display = 'none';
  });
  $('ytdYearSel')?.addEventListener('change', () => loadYearTd($('ytdYearSel').value));
  $('ytdAsOfDate')?.addEventListener('change', () => {
    const dt = String($('ytdAsOfDate')?.value || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
      const yFromDt = parseInt(dt.slice(0, 4), 10);
      loadYearTd(yFromDt || st.year, dt);
    }
  });
  $('ytdBtnReload')?.addEventListener('click', () => loadYearTd($('ytdYearSel')?.value, st.asOfDate));
  $('ytdBtnSyncMonths')?.addEventListener('click', async () => {
    if (!st.canEdit) return;
    const hasOverlay = !!(st.data && st.data.excelImportMeta);
    if (hasOverlay) {
      if (!confirm(`Tự lấy lại toàn bộ điểm thi đua năm ${st.year} từ các Biên bản họp tháng (tính đến ${dmySlash(st.asOfDate)}, tự bỏ người đã chuyển khoa đi / nghỉ việc)?\n\nLưu ý: thao tác này sẽ xóa lớp điểm sửa tay/Excel cũ để đồng bộ sạch 100% theo Biên bản các tháng trên D1.`)) return;
      const rDel = await apiFetch('POST', 'bb_hop_year_import_del', { user: loggedUser || '', token: loggedToken || '', nam: st.year });
      if (!rDel || !rDel.success) return say('⚠️ ' + ((rDel && rDel.message) || 'Không đồng bộ được.'), true);
    }
    st.includeDeparted = false;
    await loadYearTd(st.year, st.asOfDate);
    say(`✅ Đã tự động lấy điểm thi đua từ các Biên bản họp tháng tính đến ${dmySlash(st.asOfDate)} (chỉ giữ nhân sự còn làm việc tại khoa)!`, false);
  });
  $('ytdBtnTdktRef')?.addEventListener('click', () => {
    if (typeof window.openTdktRefPopup !== 'function') return;
    const curYe = st.ye || (st.data ? ensureYearEndModel(false) : null);
    const sNow = curYe ? summarizeYearEndRows(curYe.rows, getPeriodMeta(curYe.period)) : null;
    window.openTdktRefPopup('rules', sNow ? { total: sNow.cntRated, htt: sNow.cntGoodPlus, ldtt: sNow.cntLdttPool, xs: sNow.cntXs } : null);
  });
  $('bbhBtnTdktRef')?.addEventListener('click', () => {
    if (typeof window.openTdktRefPopup === 'function') window.openTdktRefPopup('rules');
  });
  $('ytdTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('.ytd-tab[data-ytd-tab]'); if (!b) return;
    if (ytdEditMode && b.dataset.ytdTab !== 'scores') ytdEditMode = false;
    st.tab = b.dataset.ytdTab;
    document.querySelectorAll('#ytdTabs .ytd-tab').forEach((x) => x.classList.toggle('on', x.dataset.ytdTab === st.tab));
    renderCurrentTab();
  });
  $('ytdDetMonth')?.addEventListener('change', renderCurrentTab);
  $('ytdDetSearch')?.addEventListener('input', renderCurrentTab);

  function downloadYearTdTemplateExcel() {
    if (typeof XLSX === 'undefined') return say('⚠️ Thư viện Excel đang tải, vui lòng thử lại sau vài giây.', true);
    const { orgParent, orgUnit, place } = getOrgCfg();
    const yr = st.year || new Date().getFullYear();
    const thin = { style: 'thin', color: { rgb: '94A3B8' } };
    const bdr = { top: thin, bottom: thin, left: thin, right: thin };
    const F = (sz, bold, italic, rgb) => ({ name: 'Times New Roman', sz, bold: !!bold, italic: !!italic, color: { rgb: rgb || '0F172A' } });
    const put = (ws, r, c, v, s, f) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = { s: s || { font: F(11) } };
      if (f) { cell.f = f; cell.t = 'n'; }
      else if (typeof v === 'number') { cell.v = v; cell.t = 'n'; }
      else { cell.v = v == null ? '' : String(v); cell.t = 's'; }
      ws[addr] = cell;
    };
    const colL = (c) => XLSX.utils.encode_col(c);

    // Lấy sẵn danh sách nhân sự hiện có từ bảng điểm năm hoặc từ currentData đang mở
    let seedStaff = [];
    if (st.data && Array.isArray(st.data.rows) && st.data.rows.length) {
      seedStaff = st.data.rows.map((r) => ({ ten: r.ten, chucdanh: r.chucdanh || '', months: r.months || {}, nckh: st.nckhMap[norm(r.ten)] ? 5 : 0 }));
    } else if (typeof currentData !== 'undefined' && Array.isArray(currentData) && currentData.length) {
      seedStaff = currentData.filter((r) => r && r.ten && !r.ck).map((r) => ({ ten: r.ten, chucdanh: r.chucdanh || '', months: {}, nckh: 0 }));
    } else {
      seedStaff = [
        { ten: 'NGUYỄN VĂN A (Ví dụ)', chucdanh: 'BS', months: { 1: { score: 95 }, 2: { score: 95 }, 3: { score: 94 } }, nckh: 5 },
        { ten: 'TRẦN THỊ B (Ví dụ)', chucdanh: 'ĐD', months: { 1: { score: 95 }, 2: { score: 90 }, 3: { xepLoai: 'Không xét' } }, nckh: 0 },
      ];
    }

    const ws1 = {};
    const C1_LAST = 20;
    const merges1 = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, { s: { r: 0, c: 7 }, e: { r: 0, c: C1_LAST } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, { s: { r: 1, c: 7 }, e: { r: 1, c: C1_LAST } },
      { s: { r: 2, c: 7 }, e: { r: 2, c: C1_LAST } },
      { s: { r: 4, c: 0 }, e: { r: 4, c: C1_LAST } },
      { s: { r: 5, c: 0 }, e: { r: 5, c: C1_LAST } },
    ];
    put(ws1, 0, 0, orgParent.toUpperCase(), { font: F(12, false), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 1, 0, orgUnit.toUpperCase(), { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 0, 7, 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { font: F(12, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 1, 7, 'Độc lập - Tự do - Hạnh phúc', { font: F(13, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 2, 7, `${place}, ngày ...... tháng ...... năm ${yr}`, { font: F(12, false, true), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 4, 0, `BẢNG TỔNG HỢP ĐIỂM THI ĐUA THEO THÁNG NĂM ${yr}`, { font: F(14, true, false, '1B3A5C'), alignment: { horizontal: 'center', vertical: 'center' } });
    put(ws1, 5, 0, '(File mẫu điền điểm các tháng để nhập trực tiếp lên hệ thống Chấm công - Họp khoa)', { font: F(11, false, true, '475569'), alignment: { horizontal: 'center', vertical: 'center' } });

    const hdr1 = ['STT', 'Họ và tên', 'Chức vụ', ...Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`), 'Số tháng có điểm', 'Điểm TB', '+NCKH', 'Điểm cuối năm', 'Số tháng loại A', 'Mốc xét / Ghi chú'];
    const R_HDR = 7;
    hdr1.forEach((t, c) => put(ws1, R_HDR, c, t, {
      font: F(11, true, false, 'FFFFFF'),
      fill: { fgColor: { rgb: '1B3A5C' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: bdr,
    }));

    const rowCount = Math.max(seedStaff.length + 5, 15);
    const R_START = R_HDR + 1;
    const R_END = R_START + rowCount - 1;
    for (let i = 0; i < rowCount; i++) {
      const rr = R_START + i, exR = rr + 1;
      const s = seedStaff[i] || null;
      const fillBg = i % 2 === 1 ? 'F7FAFC' : 'FFFFFF';
      const baseSty = { font: F(11), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, fill: { fgColor: { rgb: fillBg } } };
      put(ws1, rr, 0, s ? (i + 1) : '', { ...baseSty, font: F(11, true) }, s ? null : `IF(COUNTA(B${exR})>0,${i + 1},"")`);
      put(ws1, rr, 1, s ? s.ten : '', { ...baseSty, alignment: { horizontal: 'left', vertical: 'center' } });
      put(ws1, rr, 2, s ? s.chucdanh : '', baseSty);
      for (let m = 1; m <= 12; m++) {
        const mc = s && s.months && s.months[m];
        const val = mc ? (mc.score !== null && mc.score !== undefined ? mc.score : (mc.xepLoai || '')) : '';
        put(ws1, rr, 2 + m, val, baseSty);
      }
      put(ws1, rr, 15, null, { ...baseSty, font: F(11, true) }, `IF(COUNTA(B${exR})=0,"",COUNT(D${exR}:O${exR}))`);
      put(ws1, rr, 16, null, { ...baseSty, font: F(11, true), numFmt: '0.##' }, `IF(COUNT(D${exR}:O${exR})>0,ROUND(AVERAGE(D${exR}:O${exR}),2),"")`);
      put(ws1, rr, 17, s && s.nckh ? 5 : '', { ...baseSty, font: F(11, true, false, '0F766E') });
      put(ws1, rr, 18, null, { ...baseSty, font: F(11, true, false, '0F766E'), numFmt: '0.##', fill: { fgColor: { rgb: 'E6F4F1' } } }, `IF(ISNUMBER(Q${exR}),MIN(100,ROUND(Q${exR}+N(R${exR}),2)),"")`);
      put(ws1, rr, 19, null, { ...baseSty, font: F(11, true) }, `IF(COUNTA(B${exR})=0,"",COUNTIF(D${exR}:O${exR},">=91"))`);
      put(ws1, rr, 20, null, { ...baseSty, alignment: { horizontal: 'left', vertical: 'center' } }, `IF(COUNTA(B${exR})=0,"",IF(P${exR}>=10,"Xét cả năm",IF(P${exR}>=6,"Xét 6 tháng","Chưa đủ 6 tháng")))`);
    }

    const sumDefs = [
      [R_END + 1, 'Số người được chấm điểm', (L) => `COUNT(${L}${R_START + 1}:${L}${R_END + 1})`, '0'],
      [R_END + 2, 'Điểm trung bình tháng', (L) => `IF(COUNT(${L}${R_START + 1}:${L}${R_END + 1})>0,ROUND(AVERAGE(${L}${R_START + 1}:${L}${R_END + 1}),2),"")`, '0.##'],
      [R_END + 3, 'Điểm thấp nhất tháng', (L) => `IF(COUNT(${L}${R_START + 1}:${L}${R_END + 1})>0,MIN(${L}${R_START + 1}:${L}${R_END + 1}),"")`, '0.##'],
    ];
    sumDefs.forEach(([sr, lbl, fn, nf]) => {
      merges1.push({ s: { r: sr, c: 0 }, e: { r: sr, c: 2 } });
      const sSty = { font: F(11, true, false, '1B3A5C'), alignment: { horizontal: 'center', vertical: 'center' }, border: bdr, fill: { fgColor: { rgb: 'E2E8F0' } }, numFmt: nf };
      put(ws1, sr, 0, lbl, { ...sSty, alignment: { horizontal: 'left', vertical: 'center' } });
      put(ws1, sr, 1, '', sSty); put(ws1, sr, 2, '', sSty);
      for (let m = 1; m <= 12; m++) put(ws1, sr, 2 + m, null, sSty, fn(colL(2 + m)));
      for (let c = 15; c <= C1_LAST; c++) put(ws1, sr, c, '', sSty);
    });

    ws1['!merges'] = merges1;
    ws1['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 10 }, ...Array.from({ length: 12 }, () => ({ wch: 8.5 })), { wch: 10 }, { wch: 9.5 }, { wch: 8 }, { wch: 11 }, { wch: 10 }, { wch: 24 }];
    ws1['!rows'] = [{ hpt: 20 }, { hpt: 20 }, { hpt: 18 }, { hpt: 8 }, { hpt: 25 }, { hpt: 18 }, { hpt: 8 }, { hpt: 32 }];
    ws1['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: R_END + 3, c: C1_LAST } });

    // Sheet 2: Hướng dẫn nhập
    const wsG = {};
    put(wsG, 0, 0, 'HƯỚNG DẪN ĐIỀN & NHẬP FILE EXCEL MẪU ĐIỂM THI ĐUA NĂM', { font: F(13, true, false, 'FFFFFF'), fill: { fgColor: { rgb: '1B3A5C' } }, alignment: { horizontal: 'center', vertical: 'center' } });
    const gLines = [
      '1. Điền Họ và tên (cột B), Chức vụ (cột C) và điểm số các tháng vào cột Tháng 1 → Tháng 12 (VD: 95, 92, 88.5) hoặc chữ "Không xét" / "Xin HĐ xét".',
      '2. Cột "+NCKH" (cột R): điền 5 nếu có đề tài NCKH/sáng kiến cuối năm (hoặc để trống/0). Các cột tổng hợp tự tính bằng công thức.',
      '3. Lưu file (.xlsx) rồi vào mục "🏆 Bảng tổng hợp điểm thi đua theo tháng của năm" → chọn đúng năm → bấm "📤 Nhập Excel mẫu".',
      '4. Có thể chọn chế độ "Gộp bổ sung" (ưu tiên giữ biên bản họp tháng gốc, chỉ bổ sung tháng còn thiếu) hoặc "Ưu tiên file Excel".',
    ];
    gLines.forEach((txt, i) => put(wsG, i + 2, 0, txt, { font: F(11), alignment: { horizontal: 'left', vertical: 'center', wrapText: true } }));
    wsG['!cols'] = [{ wch: 105 }];
    wsG['!ref'] = 'A1:A7';

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws1, 'Diem_Thi_Dua_Nam');
    XLSX.utils.book_append_sheet(wb, wsG, 'Huong_Dan_Nhap');
    XLSX.writeFile(wb, `Mau_Bang_Tong_Hop_Diem_Thi_Dua_${yr}.xlsx`);
    say(`✅ Đã tải file Excel mẫu năm ${yr} (có sẵn ${seedStaff.length} nhân sự & công thức sống)!`, false);
  }

  let pendingImport = null;

  function parseYearTdWorkbook(wb, fileName) {
    const firstName = wb.SheetNames[0];
    const ws = wb.Sheets[firstName];
    if (!ws) return { err: 'File Excel không có sheet dữ liệu.' };
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    if (!aoa || !aoa.length) return { err: 'Sheet đầu tiên đang trống.' };

    // Tự phát hiện năm trong tiêu đề file nếu có
    let detectedYear = st.year;
    for (let r = 0; r < Math.min(8, aoa.length); r++) {
      const joined = (aoa[r] || []).join(' ');
      const ym = joined.match(/N[AĂÂ]M\s*(20\d{2})/i);
      if (ym) { detectedYear = parseInt(ym[1], 10); break; }
    }

    // Tìm dòng tiêu đề chứa cột "Họ và tên" + các cột Tháng 1..12 / T1..T12
    let hdrRow = -1, colName = -1, colCd = -1, colNckh = -1, colNote = -1;
    const monthCols = {};
    for (let r = 0; r < Math.min(20, aoa.length); r++) {
      const row = aoa[r] || [];
      let tmpName = -1, tmpCd = -1, tmpNckh = -1, tmpNote = -1;
      const tmpM = {};
      row.forEach((cell, c) => {
        const s = norm(cell);
        if (!s) return;
        if (tmpName < 0 && (s.includes('ho va ten') || s === 'ho ten' || s === 'ten nhan vien')) tmpName = c;
        else if (tmpCd < 0 && (s.includes('chuc vu') || s.includes('chuc danh') || s === 'cv')) tmpCd = c;
        else if (tmpNckh < 0 && s.includes('nckh')) tmpNckh = c;
        else if (tmpNote < 0 && (s.includes('ghi chu') || s.includes('moc xet'))) tmpNote = c;
        else {
          const mm = s.match(/^(?:thang\s*|t\s*)(\d{1,2})$/);
          if (mm) {
            const mn = parseInt(mm[1], 10);
            if (mn >= 1 && mn <= 12 && tmpM[mn] === undefined) tmpM[mn] = c;
          }
        }
      });
      if (tmpName >= 0 && Object.keys(tmpM).length >= 1) {
        hdrRow = r; colName = tmpName; colCd = tmpCd; colNckh = tmpNckh; colNote = tmpNote;
        Object.assign(monthCols, tmpM);
        break;
      }
    }
    if (hdrRow < 0) {
      return { err: 'Không nhận diện được dòng tiêu đề chứa cột "Họ và tên" và các cột "Tháng 1..12" (hoặc "T1..T12"). Hãy dùng đúng file Excel mẫu!' };
    }

    // Đọc thêm Sheet 2 ("Xep_Loai" / "Xếp loại") nếu có để lấy xếp loại A/B/C/D tường minh
    const xlSheetMap = {};
    const xlShName = wb.SheetNames.find((sn, idx) => idx > 0 && /xep.?loai/i.test(norm(sn)));
    if (xlShName && wb.Sheets[xlShName]) {
      const aoa2 = XLSX.utils.sheet_to_json(wb.Sheets[xlShName], { header: 1, raw: true, defval: '' });
      let h2 = -1, n2 = -1; const m2 = {};
      for (let r = 0; r < Math.min(15, aoa2.length); r++) {
        let tn = -1; const tm = {};
        (aoa2[r] || []).forEach((cell, c) => {
          const s = norm(cell);
          if (tn < 0 && (s.includes('ho va ten') || s === 'ho ten')) tn = c;
          const mm = s.match(/^(?:thang\s*|t\s*)(\d{1,2})$/);
          if (mm) { const mn = parseInt(mm[1], 10); if (mn >= 1 && mn <= 12) tm[mn] = c; }
        });
        if (tn >= 0 && Object.keys(tm).length >= 1) { h2 = r; n2 = tn; Object.assign(m2, tm); break; }
      }
      if (h2 >= 0) {
        for (let r = h2 + 1; r < aoa2.length; r++) {
          const nm = String((aoa2[r] || [])[n2] || '').trim();
          if (!nm) continue;
          const nk = norm(nm);
          xlSheetMap[nk] = xlSheetMap[nk] || {};
          Object.entries(m2).forEach(([mn, ci]) => {
            const v = String((aoa2[r] || [])[ci] || '').trim();
            if (v) xlSheetMap[nk][mn] = v;
          });
        }
      }
    }

    const stopRe = /^(so nguoi duoc cham diem|diem trung binh|diem thap nhat|tong cong|thu ky|chu tri|phu trach khoa|ghi chu)/;
    const parsedRows = [];
    const monthsHit = new Set();
    let nckhCount = 0;

    for (let r = hdrRow + 1; r < aoa.length; r++) {
      const row = aoa[r] || [];
      const firstCellNorm = norm(row[0] || '');
      const nameRaw = String(row[colName] || '').trim();
      const nameNorm = norm(nameRaw);
      if (stopRe.test(firstCellNorm) || stopRe.test(nameNorm)) break;
      if (!nameRaw || nameRaw.length < 2) continue;
      if (/\(vi du/i.test(nameNorm)) continue;

      const cd = colCd >= 0 ? String(row[colCd] || '').trim() : '';
      const rawNote = colNote >= 0 ? String(row[colNote] || '').trim() : '';
      const nckhRaw = colNckh >= 0 ? row[colNckh] : '';
      const hasNckh = nckhRaw === true || Number(String(nckhRaw).replace(',', '.')) >= 5 || /^(x|co|yes|true|\+?5)$/i.test(norm(nckhRaw));
      if (hasNckh) nckhCount++;

      const months = {};
      const xlRow = xlSheetMap[nameNorm] || {};
      Object.entries(monthCols).forEach(([mn, ci]) => {
        const rawV = row[ci];
        const s = rawV === null || rawV === undefined ? '' : String(rawV).trim();
        const xlExplicit = String(xlRow[mn] || '').trim();
        if (!s && !xlExplicit) return;
        const parsed = parseScoreAndGradeClient(s, xlExplicit);
        if (!parsed.diem && !parsed.xl) return;
        const cleanNote = rawNote && !/^xet (ca nam|6 thang)|^chua du 6 thang/i.test(norm(rawNote)) ? rawNote : '';
        months[mn] = { diem: parsed.diem, xl: parsed.xl, ghiChu: parsed.score !== null ? cleanNote : '' };
        monthsHit.add(Number(mn));
      });

      if (Object.keys(months).length) {
        const ck = canonNameKeyClient(nameRaw);
        const dupIdx = parsedRows.findIndex((pr) => canonNameKeyClient(pr.ten) === ck);
        if (dupIdx >= 0) {
          if (nameRaw.length > parsedRows[dupIdx].ten.length) parsedRows[dupIdx].ten = nameRaw;
          if (cd && !parsedRows[dupIdx].chucdanh) parsedRows[dupIdx].chucdanh = cd;
          Object.assign(parsedRows[dupIdx].months, months);
          if (hasNckh) parsedRows[dupIdx].nckh = 5;
        } else {
          parsedRows.push({ ten: nameRaw, chucdanh: cd, months, nckh: hasNckh ? 5 : 0 });
        }
      }
    }

    if (!parsedRows.length) {
      return { err: 'Không đọc được dòng nhân sự có điểm/xếp loại tháng nào (các dòng có chữ "(Ví dụ...)" được tự động bỏ qua).' };
    }
    return {
      fileName: fileName || 'Excel_Mau.xlsx',
      detectedYear,
      rows: parsedRows,
      months: [...monthsHit].sort((a, b) => a - b),
      nckhCount,
    };
  }

  function renderImportPreviewBox() {
    const box = $('ytdImportPreview');
    if (!box) return;
    if (!pendingImport) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const p = pendingImport;
    const curY = new Date().getFullYear();
    const yrOpts = [curY - 2, curY - 1, curY, curY + 1, p.detectedYear].filter((v, i, a) => v >= 2000 && a.indexOf(v) === i).sort((a, b) => b - a);
    const previewRows = p.rows.slice(0, 8).map((r, i) => {
      const ms = Object.keys(r.months).map(Number).sort((a, b) => a - b).map((m) => `T${m}:${r.months[m].diem || r.months[m].xl}`).join(', ');
      return `<tr><td style="text-align:center;">${i + 1}</td><td style="text-align:left;font-weight:700;">${esc(r.ten)}</td><td style="text-align:center;">${esc(r.chucdanh || '')}</td><td style="text-align:left;font-size:.73rem;">${esc(ms)}</td><td style="text-align:center;color:#0f766e;font-weight:800;">${r.nckh ? '+5' : ''}</td></tr>`;
    }).join('');
    box.style.display = 'block';
    box.innerHTML = `
      <h4>
        <span>📤 Xem trước dữ liệu nhập từ file: <code>${esc(p.fileName)}</code> (${p.rows.length} nhân sự · ${p.months.length} tháng: T${p.months.join(', T')}${p.nckhCount ? ' · ' + p.nckhCount + ' người +5đ NCKH' : ''})</span>
        <button type="button" id="ytdImpCancelX" style="border:none;background:transparent;font-weight:900;cursor:pointer;color:inherit;">✖</button>
      </h4>
      <div class="ytd-imp-opts">
        <label>📅 Nhập vào năm:
          <select id="ytdImpYearSel" style="border:1px solid #a78bfa;border-radius:6px;padding:3px 7px;font-weight:800;">
            ${yrOpts.map((yy) => `<option value="${yy}"${yy === p.detectedYear ? ' selected' : ''}>Năm ${yy}</option>`).join('')}
          </select>
        </label>
        <label title="Giữ nguyên điểm từ biên bản họp tháng đã lưu trên D1, chỉ bổ sung tháng/người còn trống"><input type="radio" name="ytdImpMode" value="merge" checked> Gộp bổ sung (giữ BB tháng gốc)</label>
        <label title="Hiển thị ưu tiên số liệu từ file Excel cho các tháng có trong file (biên bản tháng gốc vẫn không bị xóa)"><input type="radio" name="ytdImpMode" value="replace"> Ưu tiên file Excel</label>
        <label><input type="checkbox" id="ytdImpSyncNckh" checked> Đồng bộ cột +5đ NCKH lên D1</label>
      </div>
      <div class="ytd-tbl-wrap" style="max-height:200px;margin-bottom:8px;">
        <table class="ytd-tbl"><thead><tr><th style="width:36px;">STT</th><th style="min-width:160px;">Họ và tên</th><th style="width:66px;">CV</th><th>Điểm / Xếp loại các tháng đọc được</th><th style="width:54px;">+NCKH</th></tr></thead><tbody>${previewRows}</tbody></table>
      </div>
      ${p.rows.length > 8 ? `<div style="font-size:.73rem;color:#64748b;margin-bottom:6px;">… và ${p.rows.length - 8} nhân sự khác.</div>` : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" id="ytdImpCancelBtn" class="btn-ghost-light" style="padding:5px 12px;font-size:.76rem;">✖ Hủy</button>
        <button type="button" id="ytdImpConfirmBtn" class="btn btn-green" style="padding:5px 14px;font-size:.78rem;background:#6d28d9;">💾 Xác nhận lưu bảng điểm lên D1</button>
      </div>`;
  }

  $('ytdBtnTplXlsx')?.addEventListener('click', downloadYearTdTemplateExcel);
  $('ytdBtnImportXlsx')?.addEventListener('click', () => {
    if (!st.canEdit) return say('🔒 Tài khoản chỉ xem không được nhập Excel.', true);
    if (typeof XLSX === 'undefined') return say('⚠️ Thư viện Excel đang tải, vui lòng thử lại sau vài giây.', true);
    const inp = $('ytdImportFile');
    if (inp) { inp.value = ''; inp.click(); }
  });
  $('ytdImportFile')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    say('⏳ Đang đọc file Excel mẫu...', false);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target.result);
        const wb = (window.XLSXRead || XLSX).read(data, { type: 'array' });
        const parsed = parseYearTdWorkbook(wb, file.name);
        if (parsed.err) {
          pendingImport = null;
          renderImportPreviewBox();
          return say('⚠️ ' + parsed.err, true);
        }
        pendingImport = parsed;
        renderImportPreviewBox();
        say(`✅ Đã đọc ${parsed.rows.length} nhân sự (${parsed.months.length} tháng). Kiểm tra xem trước rồi bấm Lưu lên D1.`, false);
      } catch (err) {
        pendingImport = null;
        renderImportPreviewBox();
        say('❌ Không đọc được file Excel: ' + ((err && err.message) || err), true);
      }
    };
    reader.readAsArrayBuffer(file);
  });
  $('ytdImportPreview')?.addEventListener('click', async (e) => {
    if (e.target.closest('#ytdImpCancelX') || e.target.closest('#ytdImpCancelBtn')) {
      pendingImport = null;
      renderImportPreviewBox();
      say('');
      return;
    }
    const goBtn = e.target.closest('#ytdImpConfirmBtn');
    if (goBtn && pendingImport) {
      const targetY = parseInt($('ytdImpYearSel')?.value || pendingImport.detectedYear || st.year, 10) || st.year;
      const modeEl = document.querySelector('input[name="ytdImpMode"]:checked');
      const mode = (modeEl && modeEl.value === 'replace') ? 'replace' : 'merge';
      const syncNckh = $('ytdImpSyncNckh')?.checked !== false;
      goBtn.disabled = true; goBtn.textContent = '⏳ Đang lưu lên D1...';
      say(`⏳ Đang lưu ${pendingImport.rows.length} nhân sự năm ${targetY} lên D1...`, false);
      try {
        const r = await apiFetch('POST', 'bb_hop_year_import', {
          user: loggedUser || '',
          token: loggedToken || '',
          nam: targetY,
          mode,
          sync_nckh: syncNckh ? '1' : '0',
          file_name: pendingImport.fileName,
          rows: JSON.stringify(pendingImport.rows),
        });
        if (r && r.success) {
          pendingImport = null;
          renderImportPreviewBox();
          await loadYearTd(targetY);
          say('✅ ' + r.message, false);
        } else {
          say('⚠️ ' + ((r && r.message) || 'Nhập dữ liệu Excel thất bại.'), true);
        }
      } catch (err) {
        say('❌ Lỗi mạng khi nhập Excel: ' + ((err && err.message) || err), true);
      } finally {
        if (goBtn) { goBtn.disabled = false; goBtn.textContent = '💾 Xác nhận lưu bảng điểm lên D1'; }
      }
    }
  });
  $('ytdBtnEditTable')?.addEventListener('click', () => {
    if (!st.canEdit) return say('🔒 Tài khoản chỉ xem không được chỉnh sửa bảng điểm.', true);
    if (ytdEditMode) exitYtdEditMode();
    else enterYtdEditMode();
  });
  async function quickDeleteYtdRow(rowIdx) {
    if (!st.canEdit || !st.data || !Array.isArray(st.data.rows)) return;
    const rObj = st.data.rows[rowIdx];
    if (!rObj) return;
    if (!confirm(`Xóa dòng "${rObj.ten}" khỏi Bảng tổng hợp điểm thi đua năm ${st.year}?\n(Bạn có thể bấm "↩️ Khôi phục dòng xóa" bất kỳ lúc nào.)`)) return;
    const meta = (st.data && st.data.excelImportMeta) || {};
    const aliases = Object.assign({}, (meta.aliases && typeof meta.aliases === 'object') ? meta.aliases : {});
    const hiddenSet = new Set(Array.isArray(meta.hiddenNks) ? meta.hiddenNks : []);
    const delNk = norm(rObj.ten).replace(/\s+/g, '');
    if (delNk) hiddenSet.add(delNk);
    const keepRows = [];
    (st.data.rows || []).forEach((row, i) => {
      if (i === rowIdx) return;
      const mOut = {};
      let hasManual = false;
      for (let m = 1; m <= 12; m++) {
        const c = row.months && row.months[m];
        const mc = row.minuteMonths && row.minuteMonths[m];
        if (c && c.fromExcel) {
          mOut[m] = { diem: c.diemRaw || '', xl: c.xepLoai || '', ghiChu: c.ghiChu || '' };
          hasManual = true;
        } else if (!c && mc) {
          mOut[m] = { clear: true };
          hasManual = true;
        }
      }
      if (hasManual) keepRows.push({ ten: row.ten, chucdanh: row.chucdanh || '', months: mOut });
    });
    say(`⏳ Đang xóa "${rObj.ten}" khỏi bảng tổng hợp năm ${st.year}...`, false);
    const res = await apiFetch('POST', 'bb_hop_year_import', {
      user: loggedUser || '',
      token: loggedToken || '',
      nam: st.year,
      mode: 'replace',
      is_edit: '1',
      sync_nckh: '0',
      aliases: JSON.stringify(aliases),
      hidden_nks: JSON.stringify([...hiddenSet]),
      rows: JSON.stringify(keepRows),
    });
    if (res && res.success) {
      await loadYearTd(st.year, st.asOfDate);
      say(`🗑️ Đã xóa "${rObj.ten}" khỏi bảng tổng hợp điểm thi đua năm ${st.year}.`, false);
    } else {
      say('⚠️ ' + ((res && res.message) || 'Không xóa được dòng.'), true);
    }
  }

  $('ytdContent')?.addEventListener('click', (e) => {
    if (!ytdEditMode && st.tab === 'scores') {
      const qEd = e.target.closest('.ytd-q-edit[data-q-i]');
      if (qEd) { enterYtdEditMode(Number(qEd.dataset.qI)); return; }
      const qDel = e.target.closest('.ytd-q-del[data-q-i]');
      if (qDel) { quickDeleteYtdRow(Number(qDel.dataset.qI)); return; }
      return;
    }
    if (!ytdEditMode || st.tab !== 'scores') return;
    if (e.target.closest('#ytdBtnPullMonthsInEdit')) {
      let updatedCells = 0;
      ytdEditDraft.forEach((dr) => {
        for (let m = 1; m <= 12; m++) {
          if (dr.hadMinute && dr.hadMinute[m]) {
            const mv = String((dr.minuteVals && dr.minuteVals[m]) || '').trim();
            if (dr.months[m] !== mv) { dr.months[m] = mv; updatedCells++; }
          }
        }
      });
      renderCurrentTab();
      say(updatedCells ? `✅ Đã kéo lại ${updatedCells} ô điểm mới nhất từ Biên bản các tháng — bấm "💾 Lưu chỉnh sửa lên D1" để áp dụng!` : 'ℹ️ Toàn bộ ô đã khớp điểm mới nhất từ Biên bản các tháng.', false);
      return;
    }
    if (e.target.closest('#ytdBtnSaveEdit')) { saveYtdEditDraft(); return; }
    if (e.target.closest('#ytdBtnCancelEdit')) { exitYtdEditMode(); say(''); return; }
    if (e.target.closest('#ytdBtnAddRow')) {
      const mVals = {}, hadM = {};
      for (let m = 1; m <= 12; m++) { mVals[m] = ''; hadM[m] = false; }
      ytdEditDraft.push({ origTen: '', origNk: '', ten: '', chucdanh: '', months: mVals, hadMonth: hadM });
      renderCurrentTab();
      const inputs = $('ytdContent')?.querySelectorAll('.ytd-ed-name');
      if (inputs && inputs.length) inputs[inputs.length - 1].focus();
      return;
    }
    const delR = e.target.closest('.ytd-ed-del[data-ed-i]');
    if (delR) {
      const i = Number(delR.dataset.edI);
      const dr = ytdEditDraft[i];
      if (!dr) return;
      if (!confirm(`Xóa dòng "${dr.ten || '(trống)'}" khỏi Bảng tổng hợp điểm thi đua năm ${st.year}?`)) return;
      if (dr.origNk && !ytdEditHiddenNks.includes(dr.origNk)) ytdEditHiddenNks.push(dr.origNk);
      ytdEditDraft.splice(i, 1);
      if (ytdMergeSrcIdx === i) ytdMergeSrcIdx = -1;
      else if (ytdMergeSrcIdx > i) ytdMergeSrcIdx--;
      renderCurrentTab();
      return;
    }
    const mrgBtn = e.target.closest('.ytd-ed-merge[data-ed-i]');
    if (mrgBtn) {
      const i = Number(mrgBtn.dataset.edI);
      if (ytdEditDraft.length < 2) return say('⚠️ Cần ít nhất 2 nhân sự để gộp.', true);
      ytdMergeSrcIdx = (ytdMergeSrcIdx === i) ? -1 : i;
      renderCurrentTab();
      return;
    }
    if (e.target.closest('#ytdMergeCancelBtn')) { ytdMergeSrcIdx = -1; renderCurrentTab(); return; }
    if (e.target.closest('#ytdMergeConfirmBtn')) {
      const tIdx = parseInt($('ytdMergeTargetSel')?.value || '-1', 10);
      if (ytdMergeSrcIdx < 0 || tIdx < 0 || tIdx === ytdMergeSrcIdx || !ytdEditDraft[ytdMergeSrcIdx] || !ytdEditDraft[tIdx]) return;
      const src = ytdEditDraft[ytdMergeSrcIdx];
      const dst = ytdEditDraft[tIdx];
      for (let m = 1; m <= 12; m++) {
        if (!String(dst.months[m] || '').trim() && String(src.months[m] || '').trim()) {
          dst.months[m] = src.months[m];
        }
        if (src.hadMonth && src.hadMonth[m]) dst.hadMonth[m] = true;
      }
      if (!dst.chucdanh && src.chucdanh) dst.chucdanh = src.chucdanh;
      const srcNk = src.origNk || norm(src.ten).replace(/\s+/g, '');
      const dstNk = norm(dst.ten).replace(/\s+/g, '');
      if (srcNk && dstNk && srcNk !== dstNk) ytdEditAliases[srcNk] = dstNk;
      ytdEditDraft.splice(ytdMergeSrcIdx, 1);
      ytdMergeSrcIdx = -1;
      renderCurrentTab();
      say(`🔗 Đã gộp "${src.ten}" vào "${dst.ten}" — nhớ bấm "💾 Lưu chỉnh sửa lên D1" để áp dụng!`, false);
      return;
    }
  });
  $('ytdInfoBar')?.addEventListener('click', async (e) => {
    if (e.target.closest('#ytdBtnEditExcelInline')) { enterYtdEditMode(); return; }
    if (e.target.closest('#ytdBtnToggleDeparted')) {
      st.includeDeparted = !st.includeDeparted;
      await loadYearTd(st.year, st.asOfDate);
      return;
    }
    if (e.target.closest('#ytdBtnRestoreHidden')) {
      if (!st.canEdit) return;
      if (!confirm(`Khôi phục lại toàn bộ các dòng nhân sự đã xóa tay khỏi Bảng tổng hợp năm ${st.year}?`)) return;
      const meta = (st.data && st.data.excelImportMeta) || {};
      const keepRows = [];
      ((st.data && st.data.rows) || []).forEach((row) => {
        const mOut = {};
        let hasM = false;
        for (let m = 1; m <= 12; m++) {
          const c = row.months && row.months[m];
          if (c && c.fromExcel) { mOut[m] = { diem: c.diemRaw || '', xl: c.xepLoai || '', ghiChu: c.ghiChu || '' }; hasM = true; }
        }
        if (hasM) keepRows.push({ ten: row.ten, chucdanh: row.chucdanh || '', months: mOut });
      });
      const r = await apiFetch('POST', 'bb_hop_year_import', {
        user: loggedUser || '', token: loggedToken || '', nam: st.year, mode: 'replace', is_edit: '1', sync_nckh: '0',
        aliases: JSON.stringify((meta.aliases && typeof meta.aliases === 'object') ? meta.aliases : {}),
        hidden_nks: '[]',
        rows: JSON.stringify(keepRows),
      });
      if (r && r.success) { await loadYearTd(st.year, st.asOfDate); say('✅ Đã khôi phục các dòng đã xóa tay!', false); }
      return;
    }
    const delBtn = e.target.closest('#ytdBtnDelExcel');
    if (!delBtn || !st.canEdit) return;
    if (!confirm(`Xóa lớp dữ liệu điểm thi đua nhập từ file Excel của năm ${st.year}?\n(Các biên bản họp khoa từng tháng lưu trên D1 vẫn được giữ nguyên.)`)) return;
    delBtn.disabled = true;
    try {
      const r = await apiFetch('POST', 'bb_hop_year_import_del', { user: loggedUser || '', token: loggedToken || '', nam: st.year });
      if (r && r.success) {
        await loadYearTd(st.year, st.asOfDate);
        say('✅ ' + r.message, false);
      } else {
        say('⚠️ ' + ((r && r.message) || 'Không xóa được dữ liệu Excel.'), true);
      }
    } finally { delBtn.disabled = false; }
  });

    $('ytdBtnXlsx')?.addEventListener('click', exportYearTdExcel);
  $('ytdBtnWord')?.addEventListener('click', () => {
    const docHtml = buildYearTdNd30Html(true, 'landscape');
    if (!docHtml) return say('⚠️ Chưa có dữ liệu thi đua năm để xuất Word.', true);
    const fname = `TongHop_DiemThiDua_${st.year}_ChuanND30.docx`;
    if (typeof window.downloadHtmlAsDocx === 'function') {
      window.downloadHtmlAsDocx(docHtml, fname, { landscape: true });
      say(`✅ Đã xuất file Word (.docx · A4 ngang) Bảng tổng hợp điểm thi đua năm ${st.year}!`, false);
    } else say('⚠️ Trình xuất Word (.docx) chưa sẵn sàng.', true);
  });
  $('ytdBtnPrint')?.addEventListener('click', () => {
    const docHtml = buildYearTdNd30Html(false, 'landscape');
    if (!docHtml) return say('⚠️ Chưa có dữ liệu thi đua năm để in.', true);
    const fname = `TongHop_DiemThiDua_${st.year}_ChuanND30.docx`;
    if (typeof window.ndOpenSmartPrint === 'function') {
      window.ndOpenSmartPrint(docHtml, { orient: 'auto', paper: 'A4', title: `Tổng hợp điểm thi đua năm ${st.year}`, fileName: fname });
      return;
    }
    const win = window.open('', '_blank', 'width=1180,height=780');
    if (win && !win.closed) { win.document.open(); win.document.write(docHtml); win.document.close(); }
  });

  // ---- Bật tooltip rê chuột hiển thị căn cứ pháp lý cho các xếp loại & danh hiệu (v97.138) ----
  function resolveTdktTipFromTarget(el) {
    const t = el && el.closest ? el.closest('[data-tdkt-tip-k]') : null;
    if (!t) return null;
    const k = t.dataset.tdktTipK;
    if (!k) return null;
    let val = t.dataset.tdktTipV !== undefined ? t.dataset.tdktTipV : (t.value || '');
    let rowCtx = null;
    if (t.dataset.tdktTipRow !== undefined && st.ye && Array.isArray(st.ye.rows)) {
      rowCtx = st.ye.rows[Number(t.dataset.tdktTipRow)] || null;
    } else if (t.dataset.tdktBbhIdx !== undefined && typeof getBbhTdTipCtx === 'function') {
      rowCtx = getBbhTdTipCtx(Number(t.dataset.tdktBbhIdx));
    } else if (t.dataset.tdktTipExtra) {
      rowCtx = { extraNote: t.dataset.tdktTipExtra };
    }
    return buildTdktBasisInfo(k, val, rowCtx);
  }

  let activeTipTarget = null;
  function bindTdktHoverHost(hostId) {
    const host = $(hostId);
    if (!host) return;
    host.addEventListener('mouseover', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('[data-tdkt-tip-k]') : null;
      if (!t) { activeTipTarget = null; hideTdktTip(); return; }
      activeTipTarget = t;
      const info = resolveTdktTipFromTarget(t);
      if (info) showTdktTip(info, e.clientX, e.clientY);
      else hideTdktTip();
    });
    host.addEventListener('mousemove', (e) => {
      if (activeTipTarget && tdktTipEl && tdktTipEl.style.display !== 'none') {
        posTdktTip(e.clientX, e.clientY);
      }
    });
    host.addEventListener('mouseout', (e) => {
      if (!activeTipTarget) return;
      const rel = e.relatedTarget;
      if (!rel || !activeTipTarget.contains(rel)) {
        activeTipTarget = null;
        hideTdktTip();
      }
    });
    const clearTip = () => { activeTipTarget = null; hideTdktTip(); };
    host.addEventListener('mousedown', clearTip);
    host.addEventListener('change', clearTip);
    host.addEventListener('mouseleave', clearTip);
    host.addEventListener('scroll', clearTip, true);
  }
  bindTdktHoverHost('bbhYearTdModal');
  bindTdktHoverHost('bbHopModal');

})();
})();
