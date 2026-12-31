// ================= MODULE QUẢN LÝ TRANG THIẾT BỊ · SỬA CHỮA · ĐIỀU CHUYỂN · NHẬT KÝ · BIÊN BẢN NĐ30 =================
(function () {
  const $ = (id) => document.getElementById(id);
  const DEF_FIELDS = [
    { key: 'nhom_tb', label: 'Nhóm thiết bị', type: 'text', show: false, options: [] },
    { key: 'hang_sx', label: 'Hãng sản xuất', type: 'text', show: false, options: [] },
    { key: 'nuoc_sx', label: 'Nước sản xuất', type: 'text', show: false, options: [] },
    { key: 'nam_sx', label: 'Năm sản xuất', type: 'number', show: false, options: [] },
    { key: 'nam_sd', label: 'Năm sử dụng', type: 'number', show: false, options: [] },
    { key: 'dvt', label: 'ĐVT', type: 'text', show: false, options: [] },
    { key: 'so_luong', label: 'Số lượng', type: 'number', show: false, options: [] },
    { key: 'nguon_kp', label: 'Nguồn kinh phí', type: 'text', show: false, options: [] },
    { key: 'nguyen_gia', label: 'Nguyên giá', type: 'number', show: false, options: [] },
    { key: 'han_kd', label: 'Hạn kiểm định', type: 'date', show: true, options: [] },
    { key: 'bao_hanh', label: 'Nhà cung cấp / Bảo hành', type: 'text', show: false, options: [] },
  ];
  const OPEN_SC_SET = new Set(['Chờ sửa', 'Đang sửa', 'Chờ linh kiện']);
  const UNASSIGNED_KEY = '__unassigned__';

  let state = {
    list: [], logs: [], repairs: [], transfers: [], inventories: [], dailyChecks: {}, dailyCheckDate: todayStr(), weeklyChecks: {}, weekRange: null, todayDutyStaff: [], amIOnDutyToday: false, weekLeaveByNorm: {}, checkSummary: null, photoStorage: 'd1_temp', customFields: DEF_FIELDS.slice(),
    maintTitle: '', maintNote: '', today: todayStr(),
    isAdmin: false, canManage: false, canLog: false, tab: 'list',
    repairView: 'tickets',
    activeKkId: '',
    groupByMgr: true,
  };
  let pickedLogIds = [];
  let pickedAssignIds = [];
  let dcFormItems = []; // [{ tb_id, ma, ten, model, serial, dvt, so_luong, tinh_trang_giao, phu_kien }]
  let scPickedDevIds = []; // for multi-device repair creation
  let impWb = null, impItems = [], impNewFields = [];
  let editFields = [];
  let qrBatchDevs = [], qrSingleLink = '', qrSingleName = '';

  const eqBaseUrl = () => location.href.split('#')[0].split('?')[0];
  const eqDevUrl = (id) => eqBaseUrl() + '#tb-dev-' + encodeURIComponent(id);
  const canPrintOfficialQr = () => !!state.isAdmin;
  function eqViewQrTag() {
    const seed = String(state.myUser || loggedUser || 'nv') + '|tb-view-only-v1';
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'v' + (h >>> 0).toString(36).slice(0, 6);
  }
  const eqDevViewUrl = (id) => eqBaseUrl() + '#tb-view-' + encodeURIComponent(id) + '~' + eqViewQrTag();
  const eqDevQrUrl = (id) => (canPrintOfficialQr() ? eqDevUrl(id) : eqDevViewUrl(id));
  const eqDcUrl = (id) => eqBaseUrl() + '#tb-dc-' + encodeURIComponent(id);
  const eqScUrl = (ids) => eqBaseUrl() + '#tb-sc-' + (Array.isArray(ids) ? ids : [ids]).map((x) => encodeURIComponent(x)).join(',');
  const eqTuTrucUrl = (maOrId) => eqBaseUrl() + '#tb-tutruc-' + encodeURIComponent(maOrId);

  const dmy = (s) => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 && /^\d{4}$/.test(p[0]) ? `${p[2]}/${p[1]}/${p[0]}` : String(s || ''); };
  const dmyLong = (s) => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 && /^\d{4}$/.test(p[0]) ? `ngày ${p[2]} tháng ${p[1]} năm ${p[0]}` : 'ngày ... tháng ... năm ......'; };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slugKey = (s, used) => {
    let base = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
    if (!base || /^\d/.test(base)) base = 'f_' + (base || Math.random().toString(36).slice(2, 6));
    let k = base, i = 2; while (used.has(k)) { k = base.slice(0, 28) + '_' + i; i++; } used.add(k); return k;
  };
  const diffDays = (a, b) => {
    if (!a || !b) return 9999;
    const p1 = a.split('-').map(Number), p2 = b.split('-').map(Number);
    return Math.round((Date.UTC(p1[0], p1[1] - 1, p1[2]) - Date.UTC(p2[0], p2[1] - 1, p2[2])) / 86400000);
  };
  const say = (t, err, id) => { const el = $(id || 'eqMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#dc2626' : '#15803d'; };
  const fmtMoney = (v) => { const n = Number(v) || 0; return n > 0 ? n.toLocaleString('vi-VN') + 'đ' : ''; };
  const fmtExtraVal = (f, v) => {
    if (v === undefined || v === null || String(v).trim() === '') return '';
    if (f && f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(String(v))) return dmy(v);
    if (f && f.type === 'number' && !isNaN(Number(String(v).replace(/,/g, '')))) return Number(String(v).replace(/,/g, '')).toLocaleString('vi-VN');
    return String(v);
  };
  const titleName = (s) => (window.ND30Sig && window.ND30Sig.toTitleNameVN) ? window.ND30Sig.toTitleNameVN(s) : String(s || '').trim();
  function defaultHeadName() {
    const roles = String(rolesBsTkKhoa || 'BSTK').toUpperCase().split(',').map((x) => x.trim()).filter(Boolean);
    const tk = (currentData || []).find((r) => r && r.ten && roles.some((x) => String(r.chucdanh || '').toUpperCase().includes(x)));
    return tk ? titleName(tk.ten) : '';
  }

  function mgrKeyOf(name) { const t = String(name || '').trim(); return t ? norm(t) : UNASSIGNED_KEY; }
  function getManagerStats() {
    const map = new Map(); let unassigned = 0;
    state.list.forEach((d) => {
      const m = String(d.nguoi_phu_trach || '').trim();
      if (!m) { unassigned++; return; }
      const k = norm(m), cur = map.get(k);
      if (cur) cur.count++; else map.set(k, { key: k, name: m, count: 1 });
    });
    return { list: [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi')), unassigned };
  }
  function isAssignedToMe(d) {
    if (!d) return false;
    const mgr = String(d.nguoi_phu_trach || '').trim();
    if (!mgr) return false;
    const keys = [];
    const k1 = norm(state.myStaffName || '');
    const k2 = norm(state.myUser || loggedUser || '');
    if (k1) keys.push(k1);
    if (k2 && !keys.includes(k2)) keys.push(k2);
    if (!keys.length) return false;
    if (keys.includes(norm(mgr))) return true;
    return mgr.split(/[,;/+&|\n]+/).map((x) => norm(x)).filter(Boolean).some((k) => keys.includes(k));
  }
  const isTuaTrucName = (raw) => { const n = norm(raw || ''); return n === 'tuatruc' || n.startsWith('tuatruc'); };
  const isTuaTrucDev = (d) => !!(d && (d.assign_mode === 'tua_truc' || (d.extra && d.extra._assign_mode === 'tua_truc') || (!(d.extra && d.extra._assign_mode === 'person') && isTuaTrucName(d.nguoi_phu_trach))));
  // Vệ sinh / khử khuẩn: ai đăng nhập (có quyền xem máy) cũng làm thay được với máy đã phân công
function canCleanDev(d) {
  return canActOnDev(d) || !!(d && state.canLog && String(d.nguoi_phu_trach || '').trim());
}
function canActOnDev(d) {
    if (!d) return false;
    if (state.canManage) return true;
    if (!state.canLog) return false;
    if (isTuaTrucDev(d)) {
      if (!state.todayDutyStaff || !state.todayDutyStaff.length) return true;
      return !!state.amIOnDutyToday;
    }
    return isAssignedToMe(d);
  }

  function matchMgrFilter(mgrName, filterVal) {
    if (!filterVal) return true;
    if (filterVal === UNASSIGNED_KEY) return !String(mgrName || '').trim();
    return norm(mgrName || '') === filterVal;
  }
  function fillStaffDatalist() {
    const dl = $('eqStaffDatalist'); if (!dl) return;
    const seen = new Set(), names = [];
    (currentData || []).forEach((r) => {
      if (r && r.ten && !r.ck) { const k = norm(r.ten); if (!seen.has(k)) { seen.add(k); names.push(titleName(r.ten)); } }
    });
    state.list.forEach((d) => {
      const m = String(d.nguoi_phu_trach || '').trim();
      if (m) { const k = norm(m); if (!seen.has(k)) { seen.add(k); names.push(m); } }
    });
    names.sort((a, b) => a.localeCompare(b, 'vi'));
    dl.innerHTML = names.map((n) => `<option value="${escAttr(n)}">`).join('');
  }
  function fillManagerSelects() {
    const { list, unassigned } = getManagerStats();
    const opts = '<option value="">👤 Tất cả người quản lý</option>'
      + (unassigned ? `<option value="${UNASSIGNED_KEY}">⚠️ Chưa phân người QL (${unassigned} máy)</option>` : '')
      + list.map((m) => `<option value="${escAttr(m.key)}">👤 ${esc(m.name)} (${m.count} máy)</option>`).join('');
    ['eqFilterMgr', 'eqScFilterMgr', 'eqRsMgr', 'eqSchedFilterMgr', 'eqKkFilterMgr', 'eqLogMgr'].forEach((id) => {
      const el = $(id); if (!el) return;
      const cur = el.value; el.innerHTML = opts;
      if (cur && [...el.options].some((o) => o.value === cur)) el.value = cur;
    });
    // Khoa nhận filter for Transfer tab
    const fk = $('eqDcFilterKhoa');
    if (fk) {
      const cur = fk.value;
      const ks = [...new Set((state.transfers || []).map((t) => String(t.khoa_nhan || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
      fk.innerHTML = '<option value="">🏥 Tất cả khoa nhận</option>' + ks.map((k) => `<option value="${escAttr(k)}">${esc(k)}</option>`).join('');
      if (cur && ks.includes(cur)) fk.value = cur;
    }
  }

  function ttBadge(tt) {
    const cls = tt === 'Hoạt động' ? 'eq-tt-ok' : (tt === 'Đang bảo trì' ? 'eq-tt-bt' : (tt === 'Hư hỏng' ? 'eq-tt-hh' : (tt === 'Điều chuyển' ? 'eq-tt-dc' : (tt === 'Dự phòng' ? 'eq-tt-dp' : 'eq-tt-ng'))));
    return `<span class="eq-badge ${cls}">${esc(tt)}</span>`;
  }
  function scStatusBadge(tt) {
    const cls = tt === 'Chờ sửa' ? 'eq-sc-cho' : (tt === 'Đang sửa' ? 'eq-sc-dang' : (tt === 'Chờ linh kiện' ? 'eq-sc-lk' : (tt === 'Đã sửa xong' ? 'eq-sc-xong' : 'eq-sc-tl')));
    return `<span class="eq-badge ${cls}">${esc(tt)}</span>`;
  }
  function dcStatusBadge(tt) {
    const cls = tt === 'Đang điều chuyển' ? 'eq-dc-open' : (tt === 'Đã thu hồi' ? 'eq-dc-ret' : 'eq-dc-done');
    return `<span class="eq-badge ${cls}">${esc(tt)}</span>`;
  }
  function scMucDoBadge(md) {
    const cls = md === 'Khẩn cấp' ? 'eq-md-khan' : (md === 'Cao' ? 'eq-md-cao' : (md === 'Thấp' ? 'eq-md-thap' : 'eq-md-tb'));
    return `<span class="eq-badge ${cls}">${esc(md)}</span>`;
  }
  const isNoVs = (d) => String((d && d.extra && d.extra._no_vs) || '') === '1';
  function dueInfo(dev) {
    if (isNoVs(dev)) return { kind: 'none', html: '<span style="color:#94a3b8;">Không cần kiểm tra VS</span>' };
    if (dev.tinh_trang === 'Ngưng sử dụng') return { kind: 'none', html: '<span style="color:#94a3b8;">Ngưng SD</span>' };
    if (dev.tinh_trang === 'Điều chuyển') return { kind: 'none', html: '<span style="color:#7c3aed; font-weight:700;">Đang ở khoa khác</span>' };
    const due = dev.ngay_vs_tiep;
    if (!due) return { kind: 'none', html: dev.lich_text ? `<span style="color:#0369a1; font-weight:700;">${esc(dev.lich_text)}</span>` : '<span style="color:#94a3b8;">Chưa đặt hạn</span>' };
    const df = diffDays(due, state.today);
    if (df < 0) return { kind: 'over', html: `<span class="eq-badge eq-due-over">⚠️ Quá hạn ${-df} ngày (${dmy(due)})</span>` };
    if (df === 0) return { kind: 'now', html: `<span class="eq-badge eq-due-now">🔔 Hôm nay (${dmy(due)})</span>` };
    if (df <= 7) return { kind: 'soon', html: `<span class="eq-badge eq-due-soon">⏳ Còn ${df} ngày (${dmy(due)})</span>` };
    return { kind: 'ok', html: `<span class="eq-badge eq-due-ok">✅ ${dmy(due)}</span>` };
  }
  function kdKeysOf() {
    const keys = ['han_kd'];
    (state.customFields || []).forEach((f) => {
      if (f && f.type === 'date' && f.key && !keys.includes(f.key)) {
        const nl = norm(f.label);
        if (nl.includes('kiem dinh') || nl.includes('hieu chuan')) keys.push(f.key);
      }
    });
    return keys;
  }
  function kdInfo(dev) {
    if (!dev || dev.tinh_trang === 'Ngưng sử dụng' || dev.tinh_trang === 'Điều chuyển') return { kind: 'none', date: '', days: 0 };
    const ex = dev.extra || {}, keys = kdKeysOf();
    let dt = '';
    for (const k of keys) {
      const raw = String(ex[k] || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) { dt = raw; break; }
    }
    if (!dt) return { kind: 'none', date: '', days: 0 };
    const df = diffDays(dt, state.today);
    if (df < 0) return { kind: 'expired', date: dt, days: -df };
    if (df <= 30) return { kind: 'soon', date: dt, days: df };
    return { kind: 'ok', date: dt, days: df };
  }
  function openRepairsByDev() {
    const m = {};
    (state.repairs || []).forEach((r) => { if (OPEN_SC_SET.has(r.trang_thai)) (m[r.tb_id] = m[r.tb_id] || []).push(r); });
    return m;
  }
  function activeTransferByDev() {
    const m = {};
    (state.transfers || []).forEach((t) => {
      if (t.trang_thai === 'Đã thu hồi') return;
      (t.items || []).forEach((it) => { if (it && it.tb_id && !m[it.tb_id]) m[it.tb_id] = t; });
    });
    return m;
  }

  const fmtDailyTime = (at) => {
    const m = String(at || '').match(/(\d{2}:\d{2})/);
    return m ? m[1] : String(at || '');
  };
  function fmtDurationBetween(startStr, endStr) {
    const parseTs = (s) => {
      const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
      if (!m) return 0;
      return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    };
    const t1 = parseTs(startStr), t2 = parseTs(endStr);
    if (!t1 || !t2 || t2 <= t1) return '';
    const mins = Math.round((t2 - t1) / 60000);
    if (mins < 60) return `${mins} phút`;
    const h = Math.floor(mins / 60), r = mins % 60;
    return r ? `${h} giờ ${r} phút` : `${h} giờ`;
  }
  function getDevCheckExempt(d, openScMapOpt) {
    if (!d) return { exempt: true, reason: 'inactive', label: 'Không xác định' };
    if (d.tinh_trang === 'Ngưng sử dụng') return { exempt: true, reason: 'inactive', label: 'Ngưng sử dụng' };
    if (d.tinh_trang === 'Điều chuyển') return { exempt: true, reason: 'transfer', label: 'Đang ở khoa khác' };
    if (d.tinh_trang === 'Hư hỏng' || d.tinh_trang === 'Đang bảo trì') {
      return { exempt: true, reason: 'broken', label: d.tinh_trang === 'Hư hỏng' ? 'Đã báo hỏng' : 'Đang bảo trì' };
    }
    const openScMap = openScMapOpt || openRepairsByDev();
    if (openScMap[d.id] && openScMap[d.id].length) {
      return { exempt: true, reason: 'broken', label: 'Đã báo hỏng (đang sửa)' };
    }
    if (isNoVs(d)) return { exempt: true, reason: 'novs', label: 'Không cần kiểm tra vệ sinh' };
    if (norm(String((d.extra || {})._nhom || '').trim()) === 'khac') {
      return { exempt: true, reason: 'nocheck', label: 'Nhóm Khác: không cần sạc, kiểm tra' };
    }
    if (String((d.extra || {})._no_checkin || '') === '1' && isTuaTrucDev(d)) {
      return { exempt: true, reason: 'nocheck', label: 'Không cần check-in đầu ca' };
    }
    return { exempt: false, reason: '', label: '' };
  }
  function getDevOwnerLeave(d) {
    if (!d || isTuaTrucDev(d)) return null;
    const lvMap = state.weekLeaveByNorm || {};
    const mgrRaw = String(d.nguoi_phu_trach || '').trim();
    if (!mgrRaw) return null;
    const parts = mgrRaw.split(/[,;/+&|\n]+/).map((s) => norm(s)).filter(Boolean);
    if (!parts.length) return null;
    const matched = parts.map((k) => lvMap[k]).filter(Boolean);
    return matched.length === parts.length ? matched[0] : null;
  }

  let pendingCheckPhoto = null; // { devId, phase, b64, mime, dataUrl, sizeKB, stampedAt, source: 'live_camera' }
  const photoViewCache = {};    // ref -> { dataUrl, storage, driveUrl }

  let liveCamStream = null, liveCamFacing = 'environment', liveCamTorchOn = false, liveCamTimer = 0;
  let liveCamCtx = null; // { devId, phase, ma, ten, who }
  let liveCamShot = null;

  function formatNowVNWatermark() {
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  }

  function setLiveCamStatus(msg, kind) {
    const el = $('eqLiveCamStatus'); if (!el) return;
    el.textContent = msg || '';
    if (kind === 'err') { el.style.background = '#fef2f2'; el.style.color = '#b91c1c'; el.style.borderColor = '#fecaca'; }
    else if (kind === 'ok') { el.style.background = '#f0fdf4'; el.style.color = '#15803d'; el.style.borderColor = '#bbf7d0'; }
    else { el.style.background = '#eff6ff'; el.style.color = '#1d4ed8'; el.style.borderColor = '#bfdbfe'; }
  }

  function updateLiveCamHud() {
    if (!liveCamCtx) return;
    const phaseLbl = liveCamCtx.label || (liveCamCtx.phase === 'finish' ? 'CHECK-OUT (LÀM XONG)' : 'CHECK-IN (BẮT ĐẦU)');
    const devLbl = [liveCamCtx.ma, liveCamCtx.ten].filter(Boolean).join(' · ').slice(0, 52);
    const l1 = $('eqLiveCamHudL1'), l2 = $('eqLiveCamHudL2'), hud = $('eqLiveCamHud');
    if (l1) l1.textContent = `${phaseLbl}  ·  ${formatNowVNWatermark()}`;
    if (l2) l2.textContent = [devLbl, liveCamCtx.who].filter(Boolean).join('  |  ');
    if (hud) hud.style.borderLeftColor = liveCamCtx.phase === 'finish' ? '#4ade80' : '#38bdf8';
  }

  function stopLiveCheckCamera() {
    if (liveCamTimer) { clearInterval(liveCamTimer); liveCamTimer = 0; }
    liveCamTorchOn = false;
    if (liveCamStream) {
      try { liveCamStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      liveCamStream = null;
    }
    const v = $('eqLiveCamVideo');
    if (v) v.srcObject = null;
    if ($('eqLiveCamTorch')) $('eqLiveCamTorch').style.display = 'none';
  }

  function closeLiveCheckCamera() {
    stopLiveCheckCamera();
    liveCamShot = null;
    if ($('eqLiveCamModal')) $('eqLiveCamModal').style.display = 'none';
    if (typeof syncQrShortcutHome === 'function') setTimeout(syncQrShortcutHome, 25);
  }

  async function startLiveCheckCameraStream() {
    stopLiveCheckCamera();
    liveCamShot = null;
    const v = $('eqLiveCamVideo'), imgEl = $('eqLiveCamSnapImg'), hud = $('eqLiveCamHud');
    if (v) v.style.display = 'block';
    if (imgEl) { imgEl.style.display = 'none'; imgEl.src = ''; }
    if (hud) hud.style.display = '';
    if ($('eqLiveCamSnapBtn')) { $('eqLiveCamSnapBtn').style.display = ''; $('eqLiveCamSnapBtn').disabled = true; }
    if ($('eqLiveCamRetry')) $('eqLiveCamRetry').style.display = 'none';
    if ($('eqLiveCamUseBtn')) $('eqLiveCamUseBtn').style.display = 'none';
    if ($('eqLiveCamTools')) $('eqLiveCamTools').style.display = 'flex';

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setLiveCamStatus('⚠️ Trình duyệt không hỗ trợ Camera trực tiếp (yêu cầu truy cập qua HTTPS và cấp quyền Camera). Hệ thống không cho phép lấy ảnh từ tệp/thư viện.', 'err');
      return;
    }
    setLiveCamStatus('⏳ Đang mở Camera trực tiếp...');
    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: liveCamFacing }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
      } catch (e1) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      liveCamStream = stream;
      if (v) {
        v.srcObject = stream;
        await v.play();
      }
      const track = stream.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === 'function') {
        try {
          const caps = track.getCapabilities();
          if (caps && caps.torch && $('eqLiveCamTorch')) {
            $('eqLiveCamTorch').style.display = '';
            $('eqLiveCamTorch').textContent = '🔦 Đèn pin';
          }
        } catch (eCaps) {}
      }
      updateLiveCamHud();
      liveCamTimer = setInterval(updateLiveCamHud, 1000);
      if ($('eqLiveCamSnapBtn')) $('eqLiveCamSnapBtn').disabled = false;
      setLiveCamStatus('📷 Hướng camera vào thiết bị & mức pin rồi bấm "📸 Chụp ảnh" (tự động gắn ngày giờ thật).', 'ok');
    } catch (err) {
      setLiveCamStatus('⚠️ Không mở được Camera: ' + ((err && err.message) || 'Vui lòng cấp quyền Camera cho trình duyệt') + '. Không cho phép lấy ảnh từ tệp!', 'err');
    }
  }

  function openLiveCheckCamera(dev, phase, extra) {
    if (!dev || !dev.id) return;
    liveCamCtx = {
      devId: dev.id,
      phase: phase === 'finish' ? 'finish' : 'start',
      via: 'manual',
      ma: dev.ma || '',
      ten: dev.ten || '',
      who: state.actorName || loggedUser || '',
      ...(extra || {}),
    };
    const isOut = liveCamCtx.phase === 'finish';
    if ($('eqLiveCamTitle')) $('eqLiveCamTitle').textContent = liveCamCtx.label ? '📷 Chụp ảnh vệ sinh máy' : isOut ? '📷 Chụp ảnh Check-out (Làm xong)' : '📷 Chụp ảnh Check-in (Bắt đầu)';
    if ($('eqLiveCamSub')) $('eqLiveCamSub').textContent = `${dev.ten}${dev.ma ? ' (' + dev.ma + ')' : ''} · Chụp trực tiếp từ Camera (không lấy ảnh từ tệp)`;
    if ($('eqLiveCamModal')) $('eqLiveCamModal').style.display = 'flex';
    startLiveCheckCameraStream();
  }

  function captureLiveVideoFrameWithWatermark() {
    const v = $('eqLiveCamVideo'), cv = $('eqLiveCamCanvas');
    if (!v || !cv || !liveCamStream || !v.videoWidth || !v.videoHeight) {
      setLiveCamStatus('⚠️ Camera chưa sẵn sàng — vui lòng đợi 1 giây rồi bấm Chụp lại.', 'err');
      return null;
    }
    const maxSide = 900;
    let w = v.videoWidth, h = v.videoHeight;
    if (w > maxSide || h > maxSide) {
      const scale = maxSide / Math.max(w, h);
      w = Math.max(240, Math.round(w * scale));
      h = Math.max(180, Math.round(h * scale));
    }
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.drawImage(v, 0, 0, w, h);

    // Tự động đóng dấu ngày giờ thật + pha Check-in/Check-out + mã máy + người chụp lên dải nền tối đáy ảnh
    const stampTime = formatNowVNWatermark();
    const meta = liveCamCtx || {};
    const phaseLbl = meta.label || (meta.phase === 'finish' ? 'CHECK-OUT (LÀM XONG)' : 'CHECK-IN (BẮT ĐẦU)');
    const devLbl = [meta.ma || '', meta.ten || ''].filter(Boolean).join(' · ').slice(0, 52);
    const whoLbl = meta.who ? String(meta.who).slice(0, 32) : '';
    const line1 = `${phaseLbl}  ·  ${stampTime}`;
    const line2 = [devLbl, whoLbl].filter(Boolean).join('  |  ');

    const fontSize = Math.max(14, Math.min(24, Math.round(w * 0.025)));
    const subFont = Math.max(12, Math.round(fontSize * 0.84));
    const padX = Math.max(10, Math.round(w * 0.018));
    const padY = Math.max(8, Math.round(fontSize * 0.45));
    const barH = Math.round(padY * 2 + fontSize * 1.25 + (line2 ? subFont * 1.35 : 0));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = meta.phase === 'finish' ? '#4ade80' : '#38bdf8';
    ctx.fillRect(0, h - barH, 5, barH);

    ctx.textBaseline = 'top';
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, Segoe UI, Arial, sans-serif`;
    ctx.fillStyle = '#fef08a';
    ctx.fillText(line1, padX + 4, h - barH + padY, w - padX * 2 - 8);
    if (line2) {
      ctx.font = `600 ${subFont}px system-ui, -apple-system, Segoe UI, Arial, sans-serif`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(line2, padX + 4, h - barH + padY + Math.round(fontSize * 1.28), w - padX * 2 - 8);
    }

    let dataUrl = cv.toDataURL('image/jpeg', 0.65);
    if (dataUrl.length > 260000) dataUrl = cv.toDataURL('image/jpeg', 0.50);
    if (dataUrl.length > 380000) dataUrl = cv.toDataURL('image/jpeg', 0.38);
    const b64 = dataUrl.replace(/^data:image\/[^;]+;base64,/i, '');
    const sizeKB = Math.max(1, Math.round((b64.length * 3) / 4 / 1024));
    return {
      devId: meta.devId,
      phase: meta.phase,
      b64,
      mime: 'image/jpeg',
      dataUrl,
      sizeKB,
      stampedAt: stampTime,
      source: 'live_camera',
      via: meta.via || 'manual',
    };
  }

  async function openEvidencePhotoViewer(ref, title, sub, driveUrlHint) {
    const modal = $('eqPhotoModal'), body = $('eqPhotoBody');
    if (!modal || !body || !ref) return;
    if ($('eqPhotoTitle')) $('eqPhotoTitle').textContent = title || '🖼️ Ảnh bằng chứng thiết bị';
    if ($('eqPhotoSub')) $('eqPhotoSub').textContent = sub || '';
    if ($('eqPhotoStorageTag')) $('eqPhotoStorageTag').textContent = ref.startsWith('gdrive:') ? '☁️ Lưu trữ: Google Drive' : '💾 Lưu trữ: Bộ nhớ tạm D1 (30 ngày)';
    const drLink = $('eqPhotoDriveLink'), dlLink = $('eqPhotoDlLink');
    if (drLink) { drLink.style.display = driveUrlHint ? '' : 'none'; if (driveUrlHint) drLink.href = driveUrlHint; }
    if (dlLink) dlLink.style.display = 'none';
    body.innerHTML = '<span style="color:#cbd5e1; font-size:.82rem;">⏳ Đang tải ảnh bằng chứng...</span>';
    modal.style.display = 'flex';

    const showLoaded = (obj) => {
      body.innerHTML = `<img src="${escAttr(obj.dataUrl)}" alt="Ảnh bằng chứng" style="max-width:100%; max-height:72vh; border-radius:8px; box-shadow:0 4px 18px rgba(0,0,0,.45);">`;
      if ($('eqPhotoStorageTag')) {
        const kb = obj.size ? ` · ${Math.max(1, Math.round(obj.size / 1024))} KB` : '';
        $('eqPhotoStorageTag').textContent = (obj.storage === 'gdrive' ? '☁️ Lưu trữ: Google Drive' : '💾 Lưu trữ: Tạm D1 (tự dọn sau 30 ngày)') + kb;
      }
      if (drLink && (obj.driveUrl || driveUrlHint)) {
        drLink.href = obj.driveUrl || driveUrlHint;
        drLink.style.display = '';
      }
      if (dlLink) {
        dlLink.href = obj.dataUrl;
        dlLink.download = `BangChung_${String(title || 'May').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 32)}.jpg`;
        dlLink.style.display = '';
      }
    };

    if (photoViewCache[ref]) { showLoaded(photoViewCache[ref]); return; }
    try {
      const r = await apiFetch('POST', 'tb_photo_get', { ref, user: loggedUser || '', token: loggedToken || '' });
      if (r && r.success && r.dataUrl) {
        photoViewCache[ref] = r;
        showLoaded(r);
      } else {
        body.innerHTML = `<div style="color:#fca5a5; font-size:.82rem; padding:14px;">⚠️ ${esc((r && r.message) || 'Không tải được ảnh bằng chứng.')}</div>`;
      }
    } catch (e) {
      body.innerHTML = `<div style="color:#fca5a5; font-size:.82rem; padding:14px;">⚠️ Lỗi tải ảnh: ${esc(e && e.message ? e.message : e)}</div>`;
    }
  }

  // Số phút còn phải chờ mới được Check-out (máy chủ vẫn là nơi quyết định)
  function stampMs(s) {
    const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})/);
    return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]) : 0;
  }
  function checkoutWaitMin(d) {
    const w = (state.weeklyChecks || {})[d.id];
    if (!state.minGap || isTuaTrucDev(d) || !w || w.work_status !== 'in_progress') return 0;
    const start = stampMs(w.start_at || w.at);
    if (!start) return 0;
    return Math.max(0, Math.ceil(state.minGap - (Date.now() + state.clockOffset - start) / 60000));
  }
  function warnTooSoon(d) {
    const wait = checkoutWaitMin(d);
    if (wait) showToast(`⏱️ "${d.ten}" còn ${wait} phút nữa mới được Check-out.`, 'warn', 4500);
    return !!wait;
  }

  // Máy đến hạn vệ sinh (và hôm nay chưa ghi vệ sinh) thì phải chụp ảnh
  function isVsDue(d) {
    return !!d && !isNoVs(d) && !getDevCheckExempt(d).exempt
      && !!d.ngay_vs_tiep && d.ngay_vs_tiep <= state.today && d.ngay_vs_cuoi !== state.today;
  }

  let successTimer = 0;
  function showCheckSuccess(title, sub, ms) {
    let box = $('eqOkOverlay');
    if (!box) {
      box = document.createElement('div');
      box.id = 'eqOkOverlay';
      box.setAttribute('role', 'status');
      box.style.cssText = 'position:fixed; inset:0; z-index:500; display:none; align-items:center; justify-content:center; background:rgba(15,23,42,.6); padding:16px;';
      box.addEventListener('click', () => { box.style.display = 'none'; });
      document.body.appendChild(box);
    }
    box.innerHTML = `<div style="background:#fff; color:#0f172a; border-radius:16px; padding:22px 20px; max-width:360px; width:100%; text-align:center; box-shadow:0 10px 40px rgba(0,0,0,.35);">
      <div style="font-size:3.2rem; line-height:1;">✅</div>
      <div style="font-size:1.15rem; font-weight:900; color:#15803d; margin-top:8px;">${esc(title)}</div>
      <div style="font-size:.86rem; margin-top:6px;">${esc(sub || '')}</div></div>`;
    box.style.display = 'flex';
    if (typeof beepKk === 'function') beepKk(true);
    if (navigator.vibrate) navigator.vibrate(120);
    clearTimeout(successTimer);
    return new Promise((res) => { successTimer = setTimeout(() => { box.style.display = 'none'; res(); }, ms || 2200); });
  }

  function openCleanPhoto(dev) {
    openLiveCheckCamera(dev, 'finish', {
      label: 'VỆ SINH',
      onUse: (shot) => triggerDailyCheck(dev, {
        via: 'qr', checkType: 'weekly_check', phase: 'finish', veSinh: true, pinOk: false,
        photoB64: shot.b64, photoMime: shot.mime, photoSource: 'live_camera', refreshModal: true,
      }),
    });
  }

  function isTuaPkPending(dev) {
    if (!dev || !isTuaTrucDev(dev)) return false;
    const accs = typeof devAccessoriesList === 'function' ? devAccessoriesList(dev) : [];
    if (!accs.length) return false;
    const pkDone = (grp && Array.isArray(grp.checks)) ? grp.checks.find((x) => x.tb_id === dev.id) : null;
    return !pkDone;
  }

  // Sau khi quét QR: tự phân luồng theo từng loại thiết bị
  // - Máy miễn (hỏng/điều chuyển/ngưng/không cần VS): báo rõ lý do miễn
  // - Nhóm Khác / không cần check-in: bỏ qua check-in, chỉ mở chụp ảnh vệ sinh nếu đến hạn
  // - Máy Tua trực: nếu cần kiểm phụ kiện -> mở thẻ kiểm phụ kiện + check-in; nếu đã check hôm nay -> kiểm tra hạn vệ sinh; chưa check -> tự check-in ngay
  // - Máy cá nhân: kiểm tra người phụ trách & lịch nghỉ phép -> tự mở Camera Check-in (Bắt đầu) / Check-out (Làm xong) / Vệ sinh
  async function afterQrScan(dev) {
    if (!dev || !state.canLog) return;
    const ex = getDevCheckExempt(dev);
    if (ex.exempt && ex.reason !== 'nocheck') {
      showToast(`🛠️ "${dev.ten}" đang ở trạng thái ${ex.label} — được miễn check-in.`, 'info', 3600);
      return;
    }
    if (ex.exempt && ex.reason === 'nocheck') {
      if (isVsDue(dev)) {
        openCleanPhoto(dev);
      } else {
        showToast(`🚫 "${dev.ten}" (${ex.label}) — chưa đến hạn vệ sinh.`, 'info', 3400);
      }
      return;
    }

    const isTua = isTuaTrucDev(dev);
    const hasOwner = !isTua && !!String(dev.nguoi_phu_trach || '').trim();

    if (isTua || !hasOwner) {
      const dChk = (state.dailyChecks || {})[dev.id];
      if (dChk) {
        if (isVsDue(dev)) {
          openCleanPhoto(dev);
        } else {
          const tm = fmtDailyTime(dChk.at);
          showCheckSuccess(isTua ? 'Tua trực đã check-in hôm nay' : 'Máy đã check hôm nay', `${dev.ten}${tm ? ' · ' + tm : ''}`);
        }
        return;
      }
      if (isTua && isTuaPkPending(dev)) {
        if ($('eqViewModal')) $('eqViewModal').style.display = 'none';
        if ($('eqQrScanModal')) $('eqQrScanModal').style.display = 'flex';
        syncQrLoginUI();
        renderQrShortcutTip();
        showTuaLoopConfirmCard(dev, { singleMode: true });
        return;
      }
      const r = await triggerDailyCheck(dev, { via: 'qr', refreshModal: true });
      if (r && r.needPk && isTua) {
        await loadGroupInfo().catch(() => {});
        if ($('eqViewModal')) $('eqViewModal').style.display = 'none';
        if ($('eqQrScanModal')) $('eqQrScanModal').style.display = 'flex';
        syncQrLoginUI();
        renderQrShortcutTip();
        showTuaLoopConfirmCard(dev, { singleMode: true });
        return;
      }
      if (r && r.success && !r.exempt && !(r.check && r.check.work_status === 'in_progress') && isVsDue(dev)) {
        await successDone;
        openCleanPhoto(dev);
      }
      return;
    }

    // Máy phân công theo cá nhân
    if (!canActOnDev(dev)) {
      if (isVsDue(dev)) {
        openCleanPhoto(dev);
      } else {
        showToast(`🔒 "${dev.ten}" do ${dev.nguoi_phu_trach} phụ trách — chỉ xem hồ sơ (hoặc bấm Check vệ sinh nếu làm hộ).`, 'info', 4000);
      }
      return;
    }
    const lv = getDevOwnerLeave(dev);
    if (lv) {
      if (isVsDue(dev)) {
        openCleanPhoto(dev);
      } else {
        showToast(`🏖️ ${dev.nguoi_phu_trach} đang nghỉ phép tuần này — miễn check-in tuần.`, 'info', 3800);
      }
      return;
    }
    const w = (state.weeklyChecks || {})[dev.id];
    if (w && w.work_status === 'done') {
      if (isVsDue(dev)) {
        openCleanPhoto(dev);
      } else {
        showCheckSuccess('Máy đã check đủ tuần này', dev.ten);
      }
      return;
    }
    const nextPhase = (w && w.work_status === 'in_progress') ? 'finish' : 'start';
    if (nextPhase === 'finish' && warnTooSoon(dev)) return;
    openLiveCheckCamera(dev, nextPhase, { via: 'qr' });
  }

  let successDone = Promise.resolve();

  async function triggerDailyCheck(devOrList, opts) {
    if (!isLoggedIn() || !state.canLog) return null;
    const o = opts || {};
    const isBatch = Array.isArray(devOrList);
    const devs = isBatch ? devOrList.filter((x) => x && x.id) : (devOrList && devOrList.id ? [devOrList] : []);
    if (!devs.length) return null;

    let effPhase = o.phase || '';
    let effCheckType = o.checkType || '';
    if (!isBatch && !o.remove && !effPhase) {
      const d0 = devs[0];
      if (isTuaTrucDev(d0)) {
        effCheckType = effCheckType || 'shift_checkin';
        effPhase = 'finish';
      } else {
        effCheckType = effCheckType || 'weekly_check';
        const curW = (state.weeklyChecks || {})[d0.id];
        if (!curW || curW.work_status === 'in_progress') effPhase = 'start';
        else effPhase = 'finish';
      }
    }

    const payload = {
      via: o.via || 'qr',
      remove: o.remove ? '1' : '0',
      sync_kk: o.syncKk === false ? '0' : '1',
      user: loggedUser || '',
      token: loggedToken || '',
    };
    if (isBatch) payload.tb_ids = JSON.stringify(devs.map((d) => d.id));
    else payload.tb_id = devs[0].id;
    if (effCheckType) payload.check_type = effCheckType;
    if (effPhase) payload.phase = effPhase;
    if (o.machineStatus !== undefined) payload.machine_status = String(o.machineStatus || '').trim();
    if (o.batteryStatus !== undefined) payload.battery_status = String(o.batteryStatus || '').trim();
    if (o.pinOk !== undefined) payload.pin_ok = o.pinOk ? '1' : '0';
    if (o.note !== undefined) payload.note = String(o.note || '').trim();
    if (o.photoB64) { payload.photo_b64 = o.photoB64; payload.photo_mime = o.photoMime || 'image/jpeg'; payload.photo_source = o.photoSource || 'live_camera'; }
    if (o.logVs) payload.log_vs = '1';
    if (o.veSinh) payload.ve_sinh = '1';

    try {
      const r = await apiFetch('POST', 'tb_daily_check', payload);
      if (!r || !r.success) {
        if (!o.silent && r && r.message) showToast('⚠️ ' + r.message, 'warn', 3200);
        return r;
      }
      if (r.exempt) {
        if (!o.silent && r.message) showToast(r.message, 'info', 3400);
        return r;
      }
      if (!state.dailyChecks || typeof state.dailyChecks !== 'object') state.dailyChecks = {};
      if (!state.weeklyChecks || typeof state.weeklyChecks !== 'object') state.weeklyChecks = {};
      if (r.removed && !isBatch) {
        delete state.dailyChecks[devs[0].id];
        if (state.weeklyChecks[devs[0].id] && state.weeklyChecks[devs[0].id].ngay === (r.ngay || state.dailyCheckDate)) {
          delete state.weeklyChecks[devs[0].id];
        }
      } else {
        const resMap = (r.checks && typeof r.checks === 'object') ? r.checks : (r.check && devs[0] ? { [devs[0].id]: r.check } : {});
        Object.keys(resMap).forEach((id) => {
          const item = Object.assign({ ngay: r.ngay || state.today }, resMap[id]);
          state.dailyChecks[id] = item;
          const prevW = state.weeklyChecks[id];
          if (!prevW || prevW.work_status !== 'done' || item.work_status === 'done') {
            state.weeklyChecks[id] = Object.assign({ source: 'check' }, item);
          }
        });
      }
      if (r.ngay) state.dailyCheckDate = r.ngay;
      if (!isBatch && pendingCheckPhoto && pendingCheckPhoto.devId === devs[0].id) pendingCheckPhoto = null;
      if (r.syncedKk && r.syncedKk.id) {
        const kk = (state.inventories || []).find((x) => x.id === r.syncedKk.id);
        if (kk && r.syncedKk.items) kk.items = r.syncedKk.items;
        renderInventory();
      }
      renderChips();
      renderList();
      if (o.refreshModal && !isBatch && $('eqViewModal')?.style.display === 'flex' && viewingDevId === devs[0].id) {
        openViewModal(devs[0]);
      }
      if (!o.silent) {
        if (isBatch) {
          showToast(r.message || `✅ Đã check-in ${r.count || devs.length} thiết bị!`, 'ok', 3600);
        } else {
          const dev = devs[0];
          const tm = r.check ? fmtDailyTime(r.check.at) : '';
          if (r.removed) showToast(`↺ Đã bỏ dấu check hôm nay của "${dev.ten}".`, 'info', 2500);
          else {
            const kkNote = r.syncedKk ? (r.syncedKk.newlyMarked ? ` · Đồng bộ KK "${r.syncedKk.ten_dot}"` : ` · Có trong KK "${r.syncedKk.ten_dot}"`) : '';
            const title = o.veSinh ? 'Đã ghi nhận vệ sinh'
              : (r.check && r.check.work_status === 'in_progress') ? 'Check-in BẮT ĐẦU thành công'
              : isTuaTrucDev(dev) ? 'Check-in đầu ca thành công'
              : (r.check && r.check.check_type === 'qr') ? 'Check-in thành công'
              : 'Hoàn tất KT & Sạc pin tuần';
            successDone = showCheckSuccess(title, `${dev.ten} · ${tm || 'vừa xong'}${kkNote}`);
          }
        }
      }
      if ((o.logVs || o.veSinh) && !isBatch && r.check && r.check.work_status === 'done') {
        loadAll().then(() => {
          const refreshed = state.list.find((x) => x.id === devs[0].id);
          if (refreshed && $('eqViewModal')?.style.display === 'flex' && viewingDevId === refreshed.id) openViewModal(refreshed);
        });
      }
      return r;
    } catch (e) {
      if (!o.silent) showToast('⚠️ Không lưu được check-in thiết bị: ' + (e && e.message ? e.message : e), 'warn', 3000);
      return null;
    }
  }

  function renderChips() {
    const openScMap = openRepairsByDev();
    const active = state.list.filter((d) => { const ex = getDevCheckExempt(d, openScMap); return !ex.exempt || ex.reason === 'nocheck'; });
    const dChecks = state.dailyChecks || {};
    const wChecks = state.weeklyChecks || {};
    const tuaActive = active.filter((d) => isTuaTrucDev(d) && !getDevCheckExempt(d, openScMap).exempt);
    const tuaDone = tuaActive.filter((d) => !!dChecks[d.id]).length;
    const tuaPend = Math.max(0, tuaActive.length - tuaDone);
    const personDevs = active.filter((d) => !isTuaTrucDev(d) && String(d.nguoi_phu_trach || '').trim());
    const leaveDevs = personDevs.filter((d) => !!getDevOwnerLeave(d));
    const personReq = personDevs.filter((d) => !getDevOwnerLeave(d));
    const personDone = personReq.filter((d) => wChecks[d.id] && wChecks[d.id].work_status === 'done').length;
    const personInProg = personReq.filter((d) => wChecks[d.id] && wChecks[d.id].work_status === 'in_progress').length;
    const personPend = Math.max(0, personReq.length - personDone);
    const brokenExemptCnt = state.list.filter((d) => getDevCheckExempt(d, openScMap).reason === 'broken').length;
    const dailyCheckedCnt = active.filter((d) => !!dChecks[d.id]).length;
    const ok = state.list.filter((d) => d.tinh_trang === 'Hoạt động').length;
    const bad = state.list.filter((d) => d.tinh_trang === 'Hư hỏng' || d.tinh_trang === 'Đang bảo trì').length;
    const dcDevCnt = state.list.filter((d) => d.tinh_trang === 'Điều chuyển').length;
    const due = active.filter((d) => d.ngay_vs_tiep && d.ngay_vs_tiep <= state.today).length;
    const soon = active.filter((d) => d.ngay_vs_tiep && d.ngay_vs_tiep > state.today && diffDays(d.ngay_vs_tiep, state.today) <= 7).length;
    const kdWarn = active.filter((d) => { const ki = kdInfo(d); return ki.kind === 'expired' || ki.kind === 'soon'; }).length;
    const kdExp = active.filter((d) => kdInfo(d).kind === 'expired').length;
    const openSc = (state.repairs || []).filter((r) => OPEN_SC_SET.has(r.trang_thai)).length;
    const openDc = (state.transfers || []).filter((t) => t.trang_thai === 'Đang điều chuyển').length;
    const overDc = (state.transfers || []).filter((t) => t.trang_thai === 'Đang điều chuyển' && t.ngay_du_kien_tra && t.ngay_du_kien_tra < state.today).length;
    const { list: mgrs, unassigned } = getManagerStats();
    const bSc = $('eqRepairBadge'); if (bSc) { bSc.textContent = String(openSc); bSc.style.display = openSc > 0 ? '' : 'none'; }
    const bDc = $('eqDcBadge'); if (bDc) { bDc.textContent = String(openDc); bDc.style.display = openDc > 0 ? '' : 'none'; }
    $('eqChips').innerHTML =
      `<span class="eq-chip" data-f="all">Tổng: ${state.list.length} máy</span>` +
      `<span class="eq-chip info" data-f="mgrs">👤 ${mgrs.length} người QL${unassigned ? ` · ⚠️ ${unassigned} chưa phân` : ''}</span>` +
      `<span class="eq-chip ok" data-f="ok">✅ Hoạt động: ${ok}</span>` +
      (bad ? `<span class="eq-chip bad" data-f="bad">🔧 Hư / Bảo trì: ${bad}</span>` : '') +
      `<span class="eq-chip purp" data-f="transfer">🚚 Điều chuyển: ${openDc} phiếu${dcDevCnt ? ` (${dcDevCnt} máy)` : ''}</span>` +
      (overDc ? `<span class="eq-chip bad" data-f="dc_over">⚠️ Quá hạn trả: ${overDc} phiếu</span>` : '') +
      `<span class="eq-chip ${openSc ? 'bad' : 'ok'}" data-f="repair">🛠️ Sửa chữa mở: ${openSc}</span>` +
      `<span class="eq-chip ${due ? 'bad' : 'ok'}" data-f="due">🧼 Cần VS: ${due}</span>` +
      (soon ? `<span class="eq-chip warn" data-f="soon">⏳ Sắp hạn VS: ${soon}</span>` : '') +
      (kdWarn ? `<span class="eq-chip ${kdExp ? 'bad' : 'warn'}" data-f="kd_warn">🧪 Kiểm định ≤30n: ${kdWarn}</span>` : '') +
      (tuaActive.length ? `<span class="eq-chip ${tuaPend ? 'bad' : 'ok'}" data-f="tua_pending" title="Máy phân Tua trực check-in đầu ca hôm nay (tự miễn máy đã báo hỏng)">🔥 Tua trực đầu ca: ${tuaDone}/${tuaActive.length}</span>` : '') +
      (personReq.length ? `<span class="eq-chip ${personPend ? 'warn' : 'ok'}" data-f="week_pending" title="Máy phân theo người check-in bắt đầu &amp; làm xong KT/sạc pin ≥ 1 lần/tuần (tự miễn máy hỏng &amp; người nghỉ phép)">🔋 KT/Sạc tuần: ${personDone}/${personReq.length}${personInProg ? ` (⚡${personInProg} đang làm)` : ''}</span>` : '') +
      (personInProg ? `<span class="eq-chip warn" data-f="week_inprog" title="Các máy đã check-in bắt đầu kiểm tra/cắm sạc nhưng chưa bấm Làm xong">⚡ Đang sạc/KT: ${personInProg}</span>` : '') +
      ((brokenExemptCnt || leaveDevs.length) ? `<span class="eq-chip info" data-f="exempt" title="Bấm xem các máy được miễn check-in do đang báo hỏng hoặc người phụ trách đang nghỉ phép">🛡️ Miễn: ${brokenExemptCnt ? `🛠️${brokenExemptCnt} hỏng` : ''}${brokenExemptCnt && leaveDevs.length ? ' · ' : ''}${leaveDevs.length ? `🏖️${leaveDevs.length} phép` : ''}</span>` : '') +
      `<span class="eq-chip info" data-f="daily_checked" title="Bấm xem các thiết bị đã quét QR check hiện diện hôm nay">📷 Quét QR hôm nay: ${dailyCheckedCnt}/${active.length}</span>`;
  }

  // ==================== IN BIÊN BẢN CHUẨN NGHỊ ĐỊNH 30/2020/NĐ-CP ====================
  function nd30SigBlock(cols) {
    const active = cols.filter((c) => c && c.title);
    if (!active.length) return '';
    const w = Math.floor(100 / active.length);
    const tds = active.map((c) => `<td style="width:${w}%; text-align:center; vertical-align:top; padding:0 5pt; border:none;">
      <div class="nd-sig-role">${esc(c.title)}</div>
      <div class="nd-sig-hint">${esc(c.sub || '(Ký, ghi rõ họ tên)')}</div>
      <div class="nd-sig-space"></div>
      <div class="nd-sig-name">${esc(c.name || '')}</div>
    </td>`).join('');
    return `<div class="nd-sig-wrap"><table class="nd-sig"><tr>${tds}</tr></table></div>`;
  }

  // 1) In Biên bản Điều chuyển / Bàn giao trang thiết bị (gộp nhiều máy, chuẩn NĐ 30)
  function openPrintTransferMinutes(rec) {
    if (!window.ndOpenPrint || !rec) return;
    const cfg = (() => { try { return JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}'); } catch (e) { return {}; } })();
    const unitName = cfg.orgUnit || 'Khoa Cấp cứu – HSTC – CĐ';
    const items = Array.isArray(rec.items) ? rec.items : [];
    const isMuon = rec.loai === 'Cho mượn';
    const docTitle = isMuon ? 'BIÊN BẢN BÀN GIAO CHO MƯỢN TRANG THIẾT BỊ Y TẾ'
      : (rec.loai === 'Bàn giao kho / Thanh lý' ? 'BIÊN BẢN BÀN GIAO TRANG THIẾT BỊ Y TẾ' : 'BIÊN BẢN ĐIỀU CHUYỂN VÀ BÀN GIAO TRANG THIẾT BỊ Y TẾ');
    const soPrefix = isMuon ? 'BBCM' : 'BBĐC';
    const rowsHtml = items.map((it, i) => `<tr>
      <td class="c">${i + 1}</td>
      <td class="c">${esc(it.ma)}</td>
      <td><b>${esc(it.ten)}</b>${it.model || it.serial ? `<br><span style="font-size:10pt;">${esc([it.model ? 'Model: ' + it.model : '', it.serial ? 'S/N: ' + it.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</td>
      <td class="c">${esc(it.dvt || 'Máy')}</td>
      <td class="c">${it.so_luong || 1}</td>
      <td>${esc(it.tinh_trang_giao || 'Hoạt động tốt')}</td>
      <td>${esc([it.phu_kien, it.ghi_chu].filter(Boolean).join(' · '))}</td>
    </tr>`).join('');
    const totalQty = items.reduce((s, x) => s + (Number(x.so_luong) || 1), 0);
    const bodyHtml = `
      <p class="nd-p nd-p-indent">Hôm nay, ${dmyLong(rec.ngay_chuyen)}, tại ${esc(unitName)}, chúng tôi gồm các bên dưới đây cùng tiến hành lập biên bản ${esc(rec.loai.toLowerCase())} và bàn giao trang thiết bị y tế với các nội dung cụ thể như sau:</p>
      <div class="nd-bb-sec">1. Thành phần tham gia bàn giao:</div>
      <p class="nd-p"><b>- Bên giao:</b> ${esc(unitName)}</p>
      <p class="nd-p" style="margin-left:16pt;">+ Ông/Bà: <b>${esc(rec.nguoi_giao || '. . . . . . . . . . . . . . . . . . ')}</b>${rec.chuc_vu_giao ? ` — Chức vụ: ${esc(rec.chuc_vu_giao)}` : ''}</p>
      ${rec.nguoi_ky_giao ? `<p class="nd-p" style="margin-left:16pt;">+ Đại diện lãnh đạo khoa: <b>${esc(rec.nguoi_ky_giao)}</b></p>` : ''}
      <p class="nd-p"><b>- Bên nhận:</b> ${esc(rec.khoa_nhan)}</p>
      <p class="nd-p" style="margin-left:16pt;">+ Ông/Bà: <b>${esc(rec.nguoi_nhan || '. . . . . . . . . . . . . . . . . . ')}</b>${rec.chuc_vu_nhan ? ` — Chức vụ: ${esc(rec.chuc_vu_nhan)}` : ''}</p>
      ${rec.nguoi_ky_nhan ? `<p class="nd-p" style="margin-left:16pt;">+ Đại diện lãnh đạo khoa nhận: <b>${esc(rec.nguoi_ky_nhan)}</b></p>` : ''}
      <div class="nd-bb-sec">2. Lý do và thời hạn ${esc(rec.loai.toLowerCase())}:</div>
      <p class="nd-p">- Lý do: ${esc(rec.ly_do || 'Phục vụ công tác chuyên môn theo nhu cầu điều trị của khoa nhận.')}</p>
      ${rec.ngay_du_kien_tra ? `<p class="nd-p">- Thời gian dự kiến bàn giao trả lại: <b>${dmy(rec.ngay_du_kien_tra)}</b>.</p>` : ''}
      ${rec.trang_thai === 'Đã thu hồi' && rec.ngay_tra ? `<p class="nd-p">- Ghi nhận đã thu hồi về khoa ngày: <b>${dmy(rec.ngay_tra)}</b>.</p>` : ''}
      <div class="nd-bb-sec">3. Danh mục trang thiết bị bàn giao (Tổng cộng: ${items.length} danh mục · ${totalQty} thiết bị):</div>
      <table class="nd-tbl" style="margin-top:4pt;">
        <thead><tr>
          <th style="width:28px;">STT</th><th style="width:68px;">Mã TS/Máy</th><th>Tên thiết bị / Model / Serial</th>
          <th style="width:44px;">ĐVT</th><th style="width:36px;">SL</th><th style="width:105px;">Tình trạng khi giao</th><th>Phụ kiện kèm theo / Ghi chú</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${rec.ghi_chu ? `<p class="nd-p"><b>Ghi chú thêm:</b> ${esc(rec.ghi_chu)}</p>` : ''}
      <p class="nd-p nd-p-indent" style="margin-top:6pt;">Hai bên đã cùng kiểm tra thực tế chủng loại, số lượng, tình trạng hoạt động và phụ kiện kèm theo của các trang thiết bị nêu trên. Bên nhận có trách nhiệm quản lý, bảo quản và sử dụng thiết bị đúng quy trình kỹ thuật.</p>
      <p class="nd-p nd-p-indent">Biên bản được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản để theo dõi và đối chiếu./.</p>
    `;
    const row1 = [
      { title: 'NGƯỜI GIAO', sub: '(Ký, ghi rõ họ tên)', name: titleName(rec.nguoi_giao) },
      { title: 'NGƯỜI NHẬN', sub: '(Ký, ghi rõ họ tên)', name: titleName(rec.nguoi_nhan) },
    ];
    const row2 = [
      { title: 'ĐẠI DIỆN BÊN GIAO', sub: '(Ký, ghi rõ họ tên)', name: titleName(rec.nguoi_ky_giao || defaultHeadName()) },
      { title: 'ĐẠI DIỆN BÊN NHẬN', sub: '(Ký, ghi rõ họ tên)', name: titleName(rec.nguoi_ky_nhan) },
    ];
    if (rec.nguoi_duyet) {
      row2.push({ title: 'DUYỆT CỦA LÃNH ĐẠO', sub: '(Ký, ghi rõ họ tên, đóng dấu)', name: titleName(rec.nguoi_duyet) });
    }
    const customSigHtml = nd30SigBlock(row1) + nd30SigBlock(row2);
    window.ndOpenPrint({
      title: docTitle,
      subtitle: `Về việc ${rec.loai.toLowerCase()} trang thiết bị sang ${rec.khoa_nhan}`,
      subBold: true,
      subNoParen: true,
      soPrefix,
      soKyHieu: rec.so_phieu || '',
      docDate: rec.ngay_chuyen || state.today,
      orient: 'portrait',
      fileName: `BienBanDieuChuyen_${rec.ngay_chuyen || todayStr()}`,
      canCuDefault: true,
      canCuLevel: 'req',
      canCuText: `Căn cứ nhu cầu chuyên môn và sự phê duyệt của Ban Giám đốc, Phòng Vật tư – Trang thiết bị y tế;\nCăn cứ lý do ${rec.loai.toLowerCase()}: ${rec.ly_do || 'phục vụ công tác điều trị người bệnh tại ' + rec.khoa_nhan}.`,
      bodyHtml,
      customSigHtml,
      qrText: eqDcUrl(rec.id),
      qrLabel: `Phiếu điều chuyển → ${rec.khoa_nhan} (${dmy(rec.ngay_chuyen)} · ${items.length} thiết bị). Quét QR để xem trạng thái & thu hồi.`,
    });
  }

  // 2) In Biên bản Báo hỏng / Đề nghị & Nghiệm thu Sửa chữa (gộp 1 hoặc nhiều máy vào cùng 1 phiếu chuẩn NĐ 30)
  function openPrintRepairMinutes(recs) {
    if (!window.ndOpenPrint) return;
    const list = (Array.isArray(recs) ? recs : [recs]).filter(Boolean);
    if (!list.length) { showToast('Chưa chọn phiếu sửa chữa nào để in biên bản.'); return; }
    const cfg = (() => { try { return JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}'); } catch (e) { return {}; } })();
    const unitName = cfg.orgUnit || 'Khoa Cấp cứu – HSTC – CĐ';
    const allDone = list.every((r) => r.trang_thai === 'Đã sửa xong');
    const anyDone = list.some((r) => r.trang_thai === 'Đã sửa xong');
    const docTitle = allDone
      ? 'BIÊN BẢN NGHIỆM THU SỬA CHỮA TRANG THIẾT BỊ Y TẾ'
      : 'BIÊN BẢN KIỂM TRA TÌNH TRẠNG VÀ ĐỀ NGHỊ SỬA CHỮA TRANG THIẾT BỊ Y TẾ';
    const subTitle = allDone
      ? `Về việc nghiệm thu hoàn thành sửa chữa ${list.length} trang thiết bị y tế`
      : `Về việc báo hỏng và đề nghị sửa chữa ${list.length} trang thiết bị y tế`;

    const refDate = allDone ? (list[0].ngay_xong || list[0].ngay_bao || state.today) : (list[0].ngay_bao || state.today);
    const reporters = [...new Set(list.map((r) => r.nguoi_bao).filter(Boolean))];
    const managers = [...new Set(list.map((r) => r.nguoi_quan_ly).filter(Boolean))];
    const vendors = [...new Set(list.map((r) => r.don_vi_sua).filter(Boolean))];
    const acceptors = [...new Set(list.map((r) => r.nguoi_nghiem_thu).filter(Boolean))];
    const totalCost = list.reduce((s, r) => s + (Number(r.chi_phi) || 0), 0);

    const rowsHtml = list.map((r, i) => {
      const dev = state.list.find((d) => d.id === r.tb_id);
      const ms = [dev && dev.model ? 'Model: ' + dev.model : '', dev && dev.serial ? 'S/N: ' + dev.serial : ''].filter(Boolean).join(' · ');
      const noteCol = allDone
        ? [r.noi_dung_sua, r.chi_phi ? 'Chi phí: ' + fmtMoney(r.chi_phi) : '', r.ghi_chu].filter(Boolean).join(' · ')
        : [r.muc_do !== 'Trung bình' ? 'Mức độ: ' + r.muc_do : '', r.don_vi_sua ? 'ĐV: ' + r.don_vi_sua : '', r.noi_dung_sua, r.ghi_chu].filter(Boolean).join(' · ');
      return `<tr>
        <td class="c">${i + 1}</td>
        <td class="c">${esc(r.ma)}</td>
        <td><b>${esc(r.ten)}</b>${ms ? `<br><span style="font-size:9.5pt;">${esc(ms)}</span>` : ''}${r.nguoi_quan_ly ? `<br><span style="font-size:9pt;">QL: ${esc(r.nguoi_quan_ly)}</span>` : ''}</td>
        <td class="c">${dmy(r.ngay_bao)}</td>
        <td>${esc(r.mo_ta_loi)}</td>
        <td>${esc(noteCol || (allDone ? 'Đã sửa chữa, kiểm tra hoạt động ổn định' : 'Đề nghị kiểm tra, sửa chữa kịp thời'))}</td>
        <td class="c">${esc(r.trang_thai)}</td>
      </tr>`;
    }).join('') + (totalCost > 0 ? `<tr><td colspan="5" style="text-align:right; font-weight:bold;">Tổng chi phí sửa chữa dự kiến / thực tế:</td><td colspan="2" style="font-weight:bold;">${totalCost.toLocaleString('vi-VN')} đồng</td></tr>` : '');

    const bodyHtml = `
      <p class="nd-p nd-p-indent">Hôm nay, ${dmyLong(refDate)}, tại ${esc(unitName)}, chúng tôi cùng tiến hành kiểm tra thực tế và lập biên bản ${allDone ? 'nghiệm thu hoàn thành sửa chữa' : 'xác nhận tình trạng hư hỏng và đề nghị sửa chữa'} các trang thiết bị y tế sau:</p>
      <div class="nd-bb-sec">1. Thành phần tham gia:</div>
      <p class="nd-p">- Đại diện khoa sử dụng (${esc(unitName)}): <b>${esc(reporters.join(', ') || managers.join(', ') || '. . . . . . . . . . . . . . . . . . ')}</b></p>
      <p class="nd-p">- Đại diện Bộ phận kỹ thuật / Đơn vị sửa chữa: <b>${esc(vendors.join(', ') || 'Phòng Vật tư – Thiết bị y tế')}</b></p>
      ${anyDone && acceptors.length ? `<p class="nd-p">- Người nghiệm thu tiếp nhận lại thiết bị: <b>${esc(acceptors.join(', '))}</b></p>` : ''}
      <div class="nd-bb-sec">2. Danh mục trang thiết bị ${allDone ? 'nghiệm thu sửa chữa' : 'báo hỏng / đề nghị sửa chữa'} (${list.length} máy):</div>
      <table class="nd-tbl nd-compact" style="margin-top:4pt;">
        <thead><tr>
          <th style="width:26px;">STT</th><th style="width:62px;">Mã máy</th><th>Tên thiết bị / Model / Serial</th>
          <th style="width:68px;">Ngày báo</th><th>Tình trạng hư hỏng / Lỗi</th>
          <th>${allDone ? 'Nội dung xử lý / Linh kiện / Chi phí' : 'Đề xuất xử lý / Ghi chú'}</th><th style="width:76px;">Trạng thái</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="nd-bb-sec">3. Kết luận và kiến nghị:</div>
      <p class="nd-p nd-p-indent">${allDone
        ? 'Các trang thiết bị nêu trên đã được sửa chữa, kiểm tra vận hành thử đạt yêu cầu kỹ thuật và bàn giao lại cho khoa tiếp tục sử dụng phục vụ công tác khám chữa bệnh.'
        : 'Đề nghị Phòng Vật tư – Thiết bị y tế và Ban Giám đốc xem xét, sớm tổ chức kiểm tra, sửa chữa hoặc thay thế linh kiện cho các trang thiết bị nêu trên để đảm bảo công tác cấp cứu, điều trị tại khoa.'}</p>
      <p class="nd-p nd-p-indent">Biên bản được lập thành 02 bản có giá trị như nhau, gửi Phòng Vật tư – Thiết bị y tế 01 bản và lưu tại khoa 01 bản./.</p>
    `;
    const customSigHtml = nd30SigBlock([
      { title: allDone ? 'NGƯỜI NGHIỆM THU' : 'NGƯỜI LẬP BIÊN BẢN', sub: '(Ký, ghi rõ họ tên)', name: titleName(allDone ? (acceptors[0] || reporters[0] || '') : (reporters[0] || managers[0] || '')) },
      { title: 'KỸ THUẬT / ĐƠN VỊ SỬA CHỮA', sub: '(Ký, ghi rõ họ tên)', name: '' },
      { title: 'TRƯỞNG KHOA', sub: '(Ký, ghi rõ họ tên)', name: defaultHeadName() },
    ]) + nd30SigBlock([
      { title: 'PHÒNG VẬT TƯ – TBYT', sub: '(Ký, ghi rõ họ tên)', name: '' },
      { title: 'DUYỆT CỦA BAN GIÁM ĐỐC', sub: '(Ký, ghi rõ họ tên, đóng dấu)', name: '' },
    ]);
    window.ndOpenPrint({
      title: docTitle,
      subtitle: subTitle,
      subBold: true,
      subNoParen: true,
      soPrefix: allDone ? 'BBNT' : 'BBSC',
      docDate: refDate,
      orient: list.length >= 4 ? 'landscape' : 'portrait',
      fileName: `BienBanSuaChua_${refDate}`,
      canCuDefault: true,
      canCuLevel: 'req',
      canCuText: `Căn cứ Quy chế quản lý, sử dụng, bảo dưỡng và sửa chữa trang thiết bị y tế của Bệnh viện Phổi thành phố Đồng Nai;\nCăn cứ phiếu báo hỏng và kết quả kiểm tra thực tế ${list.length} trang thiết bị y tế tại ${unitName}.`,
      bodyHtml,
      customSigHtml,
      qrText: eqScUrl(list.map((r) => r.id)),
      qrLabel: `Biên bản sửa chữa (${list.length} thiết bị · ${dmy(refDate)}). Quét QR để xem tiến độ sửa chữa & nghiệm thu.`,
    });
  }

  // ==================== TAB 1: DANH SÁCH THIẾT BỊ ====================
  // Ô lọc ngay dưới tiêu đề cột của bảng thiết bị
  const colF = { ma: '', ten: '', model: '', mgr: '', tt: '', due: '', nhom: '' };
  const groupOf = (d) => String((d && d.extra && d.extra._nhom) || '').trim();
  const groupNames = () => [...new Set(state.list.map(groupOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const hasColF = () => Object.values(colF).some(Boolean);
  function matchColFilter(d) {
    const has = (val, q) => !q || norm(val).includes(norm(q));
    if (!has(d.ma || '', colF.ma)) return false;
    if (!has([d.ten, d.vi_tri, d.ghi_chu].filter(Boolean).join(' '), colF.ten)) return false;
    if (!has([d.model, d.serial].filter(Boolean).join(' '), colF.model)) return false;
    if (!state.groupByMgr && !has(d.nguoi_phu_trach || '', colF.mgr)) return false;
    if (colF.tt && d.tinh_trang !== colF.tt) return false;
    if (colF.nhom && (colF.nhom === '-' ? !!groupOf(d) : groupOf(d) !== colF.nhom)) return false;
    if (colF.due) {
      const k = dueInfo(d).kind;
      if (colF.due === 'due' ? !(k === 'over' || k === 'now') : k !== colF.due) return false;
    }
    return true;
  }
  function colFilterRow() {
    const inp = (k, ph) => `<input type="search" class="eq-ctrl" data-colf="${k}" value="${escAttr(colF[k])}" placeholder="${ph}" aria-label="${ph}" style="width:100%; min-width:0; font-weight:600;">`;
    const sel = (k, label, opts) => `<select class="eq-ctrl" data-colf="${k}" aria-label="${label}" style="width:100%; min-width:0;">${[['', 'Tất cả'], ...opts].map(([v, n]) => `<option value="${escAttr(v)}"${colF[k] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    const ttList = [...new Set(state.list.map((d) => d.tinh_trang).filter(Boolean))].map((v) => [v, v]);
    return `<tr class="eq-colf">
      ${state.canLog ? '<th></th>' : ''}
      <th>${inp('ma', 'Lọc mã')}</th><th>${inp('ten', 'Lọc tên, vị trí')}${groupNames().length || colF.nhom ? sel('nhom', 'Lọc nhóm thiết bị', [['-', 'Chưa có nhóm'], ...groupNames().map((g) => [g, '🗂️ ' + g])]) : ''}</th><th class="eq-hide-m">${inp('model', 'Lọc model, serial')}</th>
      ${!state.groupByMgr ? `<th class="eq-hide-m">${inp('mgr', 'Lọc người QL')}</th>` : ''}
      <th>${sel('tt', 'Lọc tình trạng', ttList)}</th>
      <th>${sel('due', 'Lọc hạn vệ sinh', [['due', 'Đến hạn / quá hạn'], ['over', 'Quá hạn'], ['soon', 'Sắp đến hạn (7 ngày)'], ['ok', 'Còn hạn'], ['none', 'Chưa đặt hạn']])}</th>
      <th style="text-align:center;"><button type="button" class="btn-ghost-light" data-colf-clear style="padding:3px 9px; font-size:.73rem; border:1px solid #cbd5e1; background:#fff; color:#334155;">✖ Xóa lọc</button></th>
    </tr>`;
  }
  function bindColFilters() {
    const wrap = $('eqListWrap');
    // Hàng lọc dính ngay dưới hàng tiêu đề khi cuộn (không đè lên nhau)
    const headRow = wrap.querySelector('thead tr');
    if (headRow) wrap.querySelectorAll('tr.eq-colf th').forEach((th) => { th.style.top = (headRow.offsetHeight || 32) + 'px'; });
    const apply = (el) => {
      const k = el.dataset.colf, pos = el.selectionStart;
      colF[k] = el.value;
      renderList();
      const next = wrap.querySelector(`[data-colf="${k}"]`);
      if (!next) return;
      next.focus();
      if (next.tagName === 'INPUT' && pos != null) { try { next.setSelectionRange(pos, pos); } catch (e) {} }
    };
    wrap.querySelectorAll('[data-colf]').forEach((el) => {
      if (el.tagName === 'SELECT') { el.addEventListener('change', () => apply(el)); return; }
      let timer = 0;
      const later = () => { clearTimeout(timer); timer = setTimeout(() => apply(el), 300); };
      // Không vẽ lại khi bộ gõ tiếng Việt đang ghép chữ
      el.addEventListener('input', (ev) => { if (!ev.isComposing) later(); });
      el.addEventListener('compositionstart', () => clearTimeout(timer));
      el.addEventListener('compositionend', later);
    });
    wrap.querySelector('[data-colf-clear]')?.addEventListener('click', () => {
      Object.keys(colF).forEach((k) => { colF[k] = ''; });
      renderList();
    });
  }

  function getFilteredList() {
    const q = norm($('eqSearch').value), ftt = $('eqFilterTT').value, fdue = $('eqFilterDue').value, fmgr = $('eqFilterMgr').value, fdaily = $('eqFilterDaily')?.value || '';
    const dChecks = state.dailyChecks || {};
    const wChecks = state.weeklyChecks || {};
    const openScMap = openRepairsByDev();
    return state.list.filter((d) => {
      if (!matchColFilter(d)) return false;
      if (!matchMgrFilter(d.nguoi_phu_trach, fmgr)) return false;
      if (ftt && d.tinh_trang !== ftt) return false;
      if (fdaily) {
        const ex = getDevCheckExempt(d, openScMap);
        const lv = getDevOwnerLeave(d);
        const isTua = isTuaTrucDev(d);
        const w = wChecks[d.id];
        if (fdaily === 'tua_pending' && (!isTua || ex.exempt || !!dChecks[d.id])) return false;
        if (fdaily === 'tua_done' && (!isTua || !dChecks[d.id])) return false;
        if (fdaily === 'week_inprog' && (isTua || !(w && w.work_status === 'in_progress'))) return false;
        if (fdaily === 'week_pending' && (isTua || ex.exempt || !String(d.nguoi_phu_trach || '').trim() || !!lv || (w && w.work_status === 'done'))) return false;
        if (fdaily === 'week_done' && (isTua || !(w && w.work_status === 'done'))) return false;
        if (fdaily === 'exempt' && !(ex.reason === 'broken' || !!lv)) return false;
        if (fdaily === 'checked' && !dChecks[d.id]) return false;
        if (fdaily === 'nocheck' && ex.reason !== 'nocheck') return false;
        if (fdaily === 'unchecked' && (ex.exempt || !!lv || !!dChecks[d.id])) return false;
      }
      if (fdue) {
        const di = dueInfo(d);
        if (fdue === 'due' && !(di.kind === 'over' || di.kind === 'now')) return false;
        if (fdue === 'vs_over' && di.kind !== 'over') return false;
        if (fdue === 'soon' && di.kind !== 'soon') return false;
        if (fdue === 'kd_warn') { const ki = kdInfo(d); if (ki.kind !== 'expired' && ki.kind !== 'soon') return false; }
        if (fdue === 'none' && di.kind !== 'none') return false;
      }
      if (q) {
        const extraVals = Object.values(d.extra || {}).join(' ');
        if (!norm([d.ma, d.ten, d.model, d.serial, d.vi_tri, d.nguoi_phu_trach, d.lich_text, d.ghi_chu, extraVals].join(' ')).includes(q)) return false;
      }
      return true;
    });
  }

  function syncListSelBtn() {
    const n = document.querySelectorAll('#eqListWrap .eq-list-chk:checked').length;
    ['eqListSelCnt', 'eqListSelCnt2', 'eqListSelCnt3', 'eqListSelCnt5', 'eqListSelCnt6', 'eqListSelCnt7', 'eqListSelCnt8'].forEach((id) => { const el = $(id); if (el) el.textContent = String(n); });
    const c4 = $('eqListSelCnt4'); if (c4) c4.textContent = n > 0 ? String(n) : 'Tất cả';
    ['eqBtnAssignMgr', 'eqBtnAssignTua', 'eqBtnNoCheckin', 'eqBtnNeedCheckin', 'eqBtnGroup', 'eqBtnNoVs', 'eqBtnNeedVs', 'eqBtnBatchDc', 'eqBtnBatchFix'].forEach((id) => { const b = $(id); if (b) b.disabled = n === 0; });
  }

  function renderDevRow(d, shownFields, openScMap, actDcMap) {
    const di = dueInfo(d);
    const openSc = openScMap[d.id] || [];
    const actDc = actDcMap[d.id] || null;
    const sub = [
      groupOf(d) ? '🗂️ ' + esc(groupOf(d)) : '',
      d.vi_tri ? '📍 ' + esc(d.vi_tri) : '',
      d.nguoi_phu_trach ? '👤 <b>' + esc(d.nguoi_phu_trach) + '</b>' : isNoVs(d) ? '' : '<span style="color:#b45309;">⚠️ Chưa phân người QL</span>',
      d.ghi_chu ? '📝 ' + esc(d.ghi_chu) : '',
    ].filter(Boolean).join(' · ');
    const exTags = shownFields.map((f) => {
      const raw = (d.extra || {})[f.key];
      if (raw === undefined || raw === null || String(raw).trim() === '') return '';
      let tagCls = '', suffix = '';
      if (f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(String(raw))) {
        const df = diffDays(String(raw), state.today);
        if (df < 0) { tagCls = ' warn'; suffix = ` (quá ${-df}n)`; }
        else if (df <= 30) { tagCls = ' soon'; suffix = df === 0 ? ' (hôm nay)' : ` (còn ${df}n)`; }
      }
      return `<span class="eq-ex-tag${tagCls}">${esc(f.label)}: ${esc(fmtExtraVal(f, raw))}${suffix}</span>`;
    }).filter(Boolean).join('');
    const scTag = openSc.length
      ? `<div style="margin-top:2px;"><span class="eq-badge eq-sc-cho" style="cursor:pointer;" data-open-sc="${escAttr(openSc[0].id)}" title="Bấm để xem/cập nhật phiếu sửa chữa">🛠️ ${esc(openSc[0].trang_thai)}${openSc.length > 1 ? ` (+${openSc.length - 1})` : ''}</span></div>`
      : '';
    const dcTag = actDc
      ? `<div style="margin-top:2px;"><span class="eq-badge eq-dc-open" style="cursor:pointer;" data-open-dc="${escAttr(actDc.id)}" title="Bấm để xem/in biên bản điều chuyển">🚚 → ${esc(actDc.khoa_nhan)} (${dmy(actDc.ngay_chuyen)})</span></div>`
      : '';
    const lsub = [d.lich_text ? esc(d.lich_text) : '', d.chu_ky ? `Chu kỳ ${d.chu_ky}n` : '', d.ngay_vs_cuoi ? `Gần nhất: ${dmy(d.ngay_vs_cuoi)}` : ''].filter(Boolean).join(' · ');
    return `<tr>
      ${state.canLog ? `<td style="text-align:center;">${canActOnDev(d) ? `<input type="checkbox" class="eq-list-chk" value="${escAttr(d.id)}">` : '<span style="color:#cbd5e1;" title="Máy của người khác phụ trách">🔒</span>'}</td>` : ''}
      <td><b>${esc(d.ma || '—')}</b></td>
      <td><b>${esc(d.ten)}</b>${sub ? `<div style="font-size:.7rem; color:#64748b; margin-top:2px;">${sub}</div>` : ''}${exTags ? `<div style="margin-top:2px;">${exTags}</div>` : ''}</td>
      <td class="eq-hide-m">${esc(d.model || '—')}${d.serial ? `<div style="font-size:.7rem; color:#64748b;">S/N: ${esc(d.serial)}</div>` : ''}</td>
      ${!state.groupByMgr ? `<td class="eq-hide-m">${d.nguoi_phu_trach ? `<b>${esc(d.nguoi_phu_trach)}</b>` : '<span style="color:#b45309; font-size:.72rem;">Chưa phân</span>'}</td>` : ''}
      <td>${ttBadge(d.tinh_trang)}${(() => {
        const ex = getDevCheckExempt(d, openScMap);
        if (ex.reason === 'broken') {
          return `<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:700; color:#64748b; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:999px; padding:1px 6px;" title="Máy đang báo hỏng / bảo trì — không phải check-in">🛠️ Miễn (${esc(ex.label)})</span></div>`;
        }
        if (ex.reason === 'nocheck' || ex.reason === 'novs') return '<div style="margin-top:2px;"><span style="font-size:.7rem; font-weight:700; color:#475569; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px; padding:1px 6px;">🚫 ' + esc(ex.label) + '</span></div>';
    if (ex.exempt) return '';
        const chk = (state.dailyChecks || {})[d.id];
        if (isTuaTrucDev(d)) {
          if (chk) {
            const hm = fmtDailyTime(chk.at);
            const tip = `Tua trực đã check-in đầu ca hôm nay (${dmy(state.dailyCheckDate || state.today)}) lúc ${chk.at}${chk.by ? ' bởi ' + chk.by : ''}`;
            return `<div style="margin-top:2px;"><span class="eq-badge eq-tt-ok" style="font-size:.66rem;" title="${escAttr(tip)}">🔥 Đầu ca ${esc(hm)} (${chk.via === 'qr' ? 'QR' : 'tay'})</span></div>`;
          }
          return '<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:800; color:#c2410c; background:#fff7ed; border:1px solid #fdba74; border-radius:999px; padding:1px 6px;">🔥 Chưa check-in đầu ca</span></div>';
        }
        const lv = getDevOwnerLeave(d);
        if (lv) {
          return `<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:700; color:#0369a1; background:#f0f9ff; border:1px solid #7dd3fc; border-radius:999px; padding:1px 6px;" title="Người phụ trách có lịch nghỉ phép tuần này (${escAttr(lv.detail || lv.ma)}) — tự động cho qua">🏖️ Nghỉ phép (${esc(lv.ma)}) · Cho qua</span></div>`;
        }
        const wChk = (state.weeklyChecks || {})[d.id];
        if (wChk && wChk.work_status === 'in_progress') {
          const stHm = fmtDailyTime(wChk.start_at || wChk.at);
          const sub = [wChk.machine_status ? 'Máy: ' + wChk.machine_status : '', wChk.battery_status ? 'Pin: ' + wChk.battery_status : ''].filter(Boolean).join(' · ');
          return `<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:800; color:#0369a1; background:#e0f2fe; border:1px solid #38bdf8; border-radius:999px; padding:1px 6px;" title="${escAttr('Đã check-in bắt đầu lúc ' + (wChk.start_at || wChk.at) + (sub ? ' · ' + sub : '') + ' — Bấm xem máy để check-in Làm xong')}">⚡ Đang KT/sạc từ ${esc(stHm)}</span></div>`;
        }
        if (wChk && wChk.work_status === 'done') {
          const dtLbl = wChk.ngay ? (wChk.ngay.slice(8, 10) + '/' + wChk.ngay.slice(5, 7)) : fmtDailyTime(wChk.at);
          const tmRange = (wChk.start_at && wChk.finish_at && fmtDailyTime(wChk.start_at) !== fmtDailyTime(wChk.finish_at))
            ? `${fmtDailyTime(wChk.start_at)}→${fmtDailyTime(wChk.finish_at)}`
            : fmtDailyTime(wChk.finish_at || wChk.at);
          const detailTip = [
            `Hoàn tất tuần này (${dtLbl}${tmRange ? ' ' + tmRange : ''})`,
            wChk.finish_by || wChk.by ? `Bởi: ${wChk.finish_by || wChk.by}` : '',
            wChk.machine_status ? `Máy: ${wChk.machine_status}` : '',
            wChk.battery_status ? `Pin: ${wChk.battery_status}` : '',
            wChk.note ? `Ghi chú: ${wChk.note}` : '',
          ].filter(Boolean).join(' · ');
          const miniTxt = [wChk.machine_status, wChk.battery_status].filter(Boolean).join(' · ');
          return `<div style="margin-top:2px;"><span class="eq-badge eq-tt-ok" style="font-size:.66rem;" title="${escAttr(detailTip)}">${wChk.pin_ok ? '🔋 Xong KT & sạc' : '✅ Xong KT tuần'} (${esc(dtLbl)})${(wChk.photo_in_ref || wChk.photo_out_ref) ? ' 🖼️' : ''}</span>${miniTxt ? `<div style="font-size:.64rem; color:#15803d; margin-top:1px;">${esc(miniTxt.slice(0, 60))}</div>` : ''}</div>`;
        }
        if (String(d.nguoi_phu_trach || '').trim()) {
          return '<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:700; color:#b45309; background:#fefce8; border:1px solid #fde047; border-radius:999px; padding:1px 6px;">🔋 Chưa KT/sạc tuần này</span></div>';
        }
        return chk
          ? `<div style="margin-top:2px;"><span class="eq-badge eq-tt-ok" style="font-size:.66rem;">✅ Check ${esc(fmtDailyTime(chk.at))}</span></div>`
          : '<div style="margin-top:2px;"><span style="display:inline-block; font-size:.65rem; font-weight:700; color:#9a3412; background:#fff7ed; border:1px solid #fed7aa; border-radius:999px; padding:1px 6px;">⬜ Chưa check hôm nay</span></div>';
      })()}${dcTag}${scTag}</td>
      <td>${di.html}${lsub ? `<div style="font-size:.69rem; color:#64748b; margin-top:2px;">${lsub}</div>` : ''}</td>
      <td style="text-align:center;"><div class="eq-acts">
        <button type="button" data-view="${escAttr(d.id)}" title="Xem hồ sơ, điều chuyển, sửa chữa & nhật ký">👁️</button>
        <button type="button" class="qr" data-qr="${escAttr(d.id)}" title="Tạo & in tem mã QR dán lên máy">📱</button>
        ${canActOnDev(d) ? `<button type="button" class="mv" data-dc="${escAttr(d.id)}" title="Lập phiếu điều chuyển sang khoa khác">🚚</button>` : ''}
        ${canActOnDev(d) ? `<button type="button" class="fix" data-fix="${escAttr(d.id)}" title="Báo hỏng / Tạo phiếu sửa chữa">🛠️</button>` : ''}
        ${canCleanDev(d) ? `<button type="button" class="go" data-vs="${escAttr(d.id)}" title="Ghi nhật ký vệ sinh / bảo dưỡng">✅ VS</button>` : ''}
        ${state.canManage ? `<button type="button" data-edit="${escAttr(d.id)}" title="Sửa thiết bị">✏️</button><button type="button" class="del" data-del="${escAttr(d.id)}" title="Xóa thiết bị">🗑️</button>` : ''}
      </div></td>
    </tr>`;
  }

  function renderShiftBanner(openScMap) {
    const box = $('eqShiftBanner'); if (!box) return;
    const tuaActive = state.list.filter((d) => isTuaTrucDev(d) && !getDevCheckExempt(d, openScMap).exempt);
    if (!tuaActive.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const dChecks = state.dailyChecks || {};
    const pend = tuaActive.filter((d) => !dChecks[d.id]);
    const done = tuaActive.length - pend.length;
    const dutyNames = (state.todayDutyStaff || []).map((x) => `${x.ten} (${x.ma})`).join(', ');
    box.style.display = 'flex';
    box.style.background = pend.length ? '#fff7ed' : '#f0fdf4';
    box.style.borderColor = pend.length ? '#fdba74' : '#86efac';
    box.style.color = pend.length ? '#9a3412' : '#166534';
    box.innerHTML = `
      <div style="min-width:0;">
        <b>🔥 Check-in đầu ca Tua trực hôm nay (${dmy(state.dailyCheckDate || state.today)}): ${done}/${tuaActive.length} máy</b>${pend.length ? ` <span style="color:#dc2626; font-weight:800;">· Còn ${pend.length} máy chưa check-in</span>` : ' <span style="color:#15803d; font-weight:800;">· Đã đủ 100%!</span>'}
        <div style="font-size:.7rem; color:#475569; margin-top:2px;">👨‍⚕️ Tua trực hôm nay: <b>${esc(dutyNames || 'Chưa xếp lịch trực hôm nay')}</b>${state.amIOnDutyToday ? ' <span style="color:#0f766e; font-weight:800;">(Bạn đang trong tua trực)</span>' : ''}</div>
      </div>
      <div style="display:flex; gap:5px; flex-wrap:wrap;">
        ${pend.length ? '<button type="button" id="eqShiftFilterPend" class="btn-ghost-light" style="padding:3px 9px; font-size:.72rem; border:1px solid #fb923c; color:#c2410c; background:#fff; font-weight:800;">🔎 Xem máy chưa check-in</button>' : ''}
        ${state.canLog ? '<button type="button" id="eqShiftScanQrBtn" class="btn btn-green" style="background:#0284c7; padding:4px 9px; font-size:.72rem; font-weight:800;">🔥 Quét 1 vòng Tua trực</button>' : ''}
        ${(state.isAdmin && pend.length) ? `<button type="button" id="eqShiftCheckAllBtn" class="btn btn-green" style="background:#c2410c; padding:4px 9px; font-size:.72rem;" title="Chỉ Admin dùng khi sự cố mạng/thiết bị">✅ Check-in tất cả (${pend.length} · Admin)</button>` : ''}
      </div>`;
  }

  function renderList() {
    const shownFields = (state.customFields || []).filter((f) => f.show);
    const rows = getFilteredList();
    const openScMap = openRepairsByDev();
    const actDcMap = activeTransferByDev();
    renderShiftBanner(openScMap);
    const gBtn = $('eqToggleGroupMgr');
    if (gBtn) {
      gBtn.textContent = state.groupByMgr ? '👥 Nhóm theo người QL: Bật' : '👥 Nhóm theo người QL: Tắt';
      gBtn.classList.toggle('off', !state.groupByMgr);
    }
    if (!rows.length && !hasColF()) {
      $('eqListWrap').innerHTML = `<div style="padding:28px; text-align:center; color:#64748b;">${state.list.length ? 'Không có máy nào khớp bộ lọc.' : 'Chưa có thiết bị nào. Admin có thể bấm <b>⚙️ Tùy chỉnh cột</b>, <b>➕ Thêm máy</b> hoặc <b>📥 Nhập Excel</b> để bắt đầu.'}</div>`;
      syncListSelBtn();
      return;
    }
    const colSpan = (state.canLog ? 1 : 0) + (state.groupByMgr ? 6 : 7);
    const thead = `<thead><tr>
      ${state.canLog ? '<th style="width:30px; text-align:center;"><input type="checkbox" id="eqListChkAll" title="Chọn tất cả để phân QL / điều chuyển / báo hỏng gộp"></th>' : ''}
      <th style="width:74px;">Mã máy</th><th>Tên thiết bị / Vị trí</th><th class="eq-hide-m">Model / Serial</th>
      ${!state.groupByMgr ? '<th class="eq-hide-m">Người quản lý</th>' : ''}
      <th>Tình trạng</th><th>Lịch &amp; Hạn vệ sinh</th><th style="width:200px; text-align:center;">Thao tác</th>
    </tr>${colFilterRow()}</thead>`;

    let tbody = '';
    if (state.groupByMgr) {
      const groups = new Map();
      rows.forEach((d) => {
        const m = String(d.nguoi_phu_trach || '').trim(), k = m ? norm(m) : UNASSIGNED_KEY;
        if (!groups.has(k)) groups.set(k, { key: k, name: m || 'Chưa phân người quản lý', unassigned: !m, items: [] });
        groups.get(k).items.push(d);
      });
      const ordered = [...groups.values()].sort((a, b) => {
        const aTua = a.items.some(isTuaTrucDev), bTua = b.items.some(isTuaTrucDev);
        if (aTua !== bTua) return aTua ? -1 : 1;
        if (a.unassigned !== b.unassigned) return a.unassigned ? 1 : -1;
        return a.name.localeCompare(b.name, 'vi');
      });
      ordered.forEach((g) => {
        const isTuaGrp = g.items.some(isTuaTrucDev);
        const grpLeave = (!isTuaGrp && !g.unassigned) ? (state.weekLeaveByNorm || {})[norm(g.name)] : null;
        const nOk = g.items.filter((d) => d.tinh_trang === 'Hoạt động').length;
        const nBad = g.items.filter((d) => d.tinh_trang === 'Hư hỏng' || d.tinh_trang === 'Đang bảo trì').length;
        const nDc = g.items.filter((d) => d.tinh_trang === 'Điều chuyển').length;
        const nDue = g.items.filter((d) => d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển' && !isNoVs(d) && d.ngay_vs_tiep && d.ngay_vs_tiep <= state.today).length;
        const nSc = g.items.reduce((acc, d) => acc + (openScMap[d.id] ? openScMap[d.id].length : 0), 0);
        tbody += `<tr class="eq-mgr-hdr${g.unassigned ? ' unassigned' : ''}">
          <td colspan="${colSpan}">
            <div class="eq-mgr-bar">
              <span class="eq-mgr-title">${isTuaGrp ? '🔥' : (g.unassigned ? '⚠️' : '👤')} ${esc(g.name)} <span style="font-weight:700; font-size:.74rem; color:#475569;">(${g.items.length} thiết bị${isTuaGrp ? ' · Check-in đầu ca' : ''})</span>${grpLeave ? ` <span style="font-size:.69rem; font-weight:800; color:#0369a1; background:#e0f2fe; border:1px solid #7dd3fc; border-radius:999px; padding:1px 7px; margin-left:4px;">🏖️ Nghỉ phép (${esc(grpLeave.detail || grpLeave.ma)}) — Cho qua tuần này</span>` : ''}</span>
              <span class="eq-mgr-stats">
                <span class="eq-mgr-pill ok">✅ ${nOk} hoạt động</span>
                ${nDc ? `<span class="eq-mgr-pill purp">🚚 ${nDc} điều chuyển</span>` : ''}
                ${nBad ? `<span class="eq-mgr-pill bad">🔧 ${nBad} hư/bảo trì</span>` : ''}
                ${nSc ? `<span class="eq-mgr-pill bad">🛠️ ${nSc} sửa mở</span>` : ''}
                ${nDue ? `<span class="eq-mgr-pill warn">🧼 ${nDue} đến hạn VS</span>` : ''}
                ${state.canLog ? `<button type="button" class="btn-ghost-light" data-sel-mgr="${escAttr(g.key)}" style="padding:1px 7px; font-size:.69rem; border:1px solid #93c5fd; background:#fff; color:#1d4ed8;">☑ Chọn nhóm</button>` : ''}
                <button type="button" class="btn-ghost-light" data-only-mgr="${escAttr(g.key)}" style="padding:1px 7px; font-size:.69rem; border:1px solid #cbd5e1; background:#fff; color:#334155;">🔍 Lọc riêng</button>
              </span>
            </div>
          </td>
        </tr>`;
        tbody += g.items.map((d) => renderDevRow(d, shownFields, openScMap, actDcMap)).join('');
      });
    } else {
      tbody = rows.map((d) => renderDevRow(d, shownFields, openScMap, actDcMap)).join('');
    }
    if (!rows.length) tbody = `<tr><td colspan="${colSpan}" style="padding:24px; text-align:center; color:#64748b;">Không có máy nào khớp bộ lọc.</td></tr>`;
    $('eqListWrap').innerHTML = `<table class="eq-tbl">${thead}<tbody>${tbody}</tbody></table>`;
    bindColFilters();
    const chkAll = $('eqListChkAll');
    if (chkAll) chkAll.addEventListener('change', () => {
      document.querySelectorAll('#eqListWrap .eq-list-chk').forEach((c) => { c.checked = chkAll.checked; });
      syncListSelBtn();
    });
    syncListSelBtn();
  }

  // ==================== TAB 2: QUẢN LÝ SỬA CHỮA ====================
  function getFilteredRepairs() {
    const q = norm($('eqScSearch').value), fmgr = $('eqScFilterMgr').value, ftt = $('eqScFilterTT').value, fmd = $('eqScFilterMD').value;
    return (state.repairs || []).filter((r) => {
      if (!matchMgrFilter(r.nguoi_quan_ly, fmgr)) return false;
      if (ftt === 'open' && !OPEN_SC_SET.has(r.trang_thai)) return false;
      else if (ftt && ftt !== 'open' && r.trang_thai !== ftt) return false;
      if (fmd && r.muc_do !== fmd) return false;
      if (q) {
        const hay = [r.ma, r.ten, r.nguoi_quan_ly, r.nguoi_bao, r.mo_ta_loi, r.don_vi_sua, r.noi_dung_sua, r.nguoi_nghiem_thu, r.ghi_chu].join(' ');
        if (!norm(hay).includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const oa = OPEN_SC_SET.has(a.trang_thai) ? 0 : 1, ob = OPEN_SC_SET.has(b.trang_thai) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return (b.ngay_bao || '').localeCompare(a.ngay_bao || '');
    });
  }

  function syncScSelBtn() {
    const n = document.querySelectorAll('#eqRepairWrap .eq-sc-chk:checked').length;
    const cnt = $('eqScSelCnt'), btn = $('eqScBtnPrintBB');
    if (cnt) cnt.textContent = String(n);
    if (btn) btn.disabled = n === 0;
  }

  function renderRepairs() {
    const allR = state.repairs || [];
    const cCho = allR.filter((r) => r.trang_thai === 'Chờ sửa').length;
    const cDang = allR.filter((r) => r.trang_thai === 'Đang sửa').length;
    const cLk = allR.filter((r) => r.trang_thai === 'Chờ linh kiện').length;
    const cXong = allR.filter((r) => r.trang_thai === 'Đã sửa xong').length;
    const rows = getFilteredRepairs();
    const sumCost = rows.reduce((s, r) => s + (Number(r.chi_phi) || 0), 0);
    $('eqScKpis').innerHTML =
      `<span class="eq-sc-kpi" data-sctt="open" style="background:#fff1f2; border-color:#fca5a5; color:#b91c1c;">🔥 Đang mở: ${cCho + cDang + cLk}</span>` +
      `<span class="eq-sc-kpi" data-sctt="Chờ sửa" style="background:#fee2e2; border-color:#fca5a5; color:#b91c1c;">🔴 Chờ sửa: ${cCho}</span>` +
      `<span class="eq-sc-kpi" data-sctt="Đang sửa" style="background:#fef3c7; border-color:#fcd34d; color:#92400e;">🟠 Đang sửa: ${cDang}</span>` +
      `<span class="eq-sc-kpi" data-sctt="Chờ linh kiện" style="background:#ede9fe; border-color:#c4b5fd; color:#6d28d9;">🟣 Chờ LK: ${cLk}</span>` +
      `<span class="eq-sc-kpi" data-sctt="Đã sửa xong" style="background:#dcfce7; border-color:#86efac; color:#166534;">🟢 Đã xong: ${cXong}</span>` +
      `<span class="eq-sc-kpi" data-sctt="" style="background:#f0f9ff; border-color:#bae6fd; color:#0369a1; margin-left:auto;">💰 Tổng chi phí (đang lọc): <b>${sumCost.toLocaleString('vi-VN')}đ</b></span>`;

    if (!rows.length) {
      $('eqRepairWrap').innerHTML = `<div style="padding:28px; text-align:center; color:#64748b;">${allR.length ? 'Không có phiếu sửa chữa nào khớp bộ lọc.' : 'Chưa có phiếu báo hỏng / sửa chữa nào. Bấm <b>➕ Báo hỏng / Tạo phiếu sửa</b> để tạo phiếu (hỗ trợ gộp nhiều máy & in biên bản chuẩn NĐ 30).'}</div>`;
      syncScSelBtn();
      return;
    }
    $('eqRepairWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      <th style="width:30px; text-align:center;"><input type="checkbox" id="eqScChkAll" title="Chọn nhiều máy để gộp vào 1 biên bản sửa chữa chuẩn NĐ 30"></th>
      <th style="width:92px;">Ngày báo</th><th>Thiết bị &amp; Người quản lý</th><th>Tình trạng lỗi / Xử lý</th>
      <th style="width:118px;">Trạng thái</th><th class="eq-hide-m">Đơn vị sửa / Thời gian</th><th class="eq-hide-m" style="width:92px;">Chi phí</th>
      <th style="width:155px; text-align:center;">Thao tác</th>
    </tr></thead><tbody>` + rows.map((r) => {
      const isOpen = OPEN_SC_SET.has(r.trang_thai);
      const canEdit = state.canManage || (state.canLog && r.tao_boi === loggedUser);
      const canDel = state.canManage || (state.canLog && r.tao_boi === loggedUser && r.ngay_bao === state.today);
      const timeLines = [
        r.don_vi_sua ? '🏢 ' + esc(r.don_vi_sua) : '',
        r.ngay_gui ? 'Gửi: ' + dmy(r.ngay_gui) : '',
        r.ngay_xong ? 'Xong: ' + dmy(r.ngay_xong) : '',
        r.nguoi_nghiem_thu ? 'NT: ' + esc(r.nguoi_nghiem_thu) : '',
      ].filter(Boolean).join('<br>');
      return `<tr style="${isOpen && r.muc_do === 'Khẩn cấp' ? 'background:#fff1f2;' : ''}">
        <td style="text-align:center;"><input type="checkbox" class="eq-sc-chk" value="${escAttr(r.id)}"></td>
        <td><b>${dmy(r.ngay_bao)}</b><div style="margin-top:3px;">${scMucDoBadge(r.muc_do)}</div></td>
        <td>
          <b>${esc(r.ten)}</b>${r.ma ? ` <span style="color:#64748b;">(${esc(r.ma)})</span>` : ''}
          <div style="font-size:.7rem; color:#475569; margin-top:2px;">
            ${r.nguoi_quan_ly ? '👤 QL: <b>' + esc(r.nguoi_quan_ly) + '</b>' : '<span style="color:#b45309;">⚠️ Chưa phân QL</span>'}
            ${r.nguoi_bao ? ' · Báo: ' + esc(r.nguoi_bao) : ''}
          </div>
        </td>
        <td>
          <div>${esc(r.mo_ta_loi)}</div>
          ${r.noi_dung_sua ? `<div style="font-size:.72rem; color:#15803d; margin-top:2px;"><b>Xử lý:</b> ${esc(r.noi_dung_sua)}</div>` : ''}
          ${r.ghi_chu ? `<div style="font-size:.69rem; color:#64748b; margin-top:1px;">📝 ${esc(r.ghi_chu)}</div>` : ''}
        </td>
        <td>${scStatusBadge(r.trang_thai)}</td>
        <td class="eq-hide-m" style="font-size:.72rem; color:#334155;">${timeLines || '<span style="color:#94a3b8;">—</span>'}</td>
        <td class="eq-hide-m" style="font-weight:700; color:#0f172a;">${fmtMoney(r.chi_phi) || '<span style="color:#94a3b8;">—</span>'}</td>
        <td style="text-align:center;"><div class="eq-acts">
          <button type="button" class="pr" data-sc-print="${escAttr(r.id)}" title="In biên bản sửa chữa chuẩn NĐ 30 (kèm mã QR)">🖨️</button>
          <button type="button" class="qr" data-sc-qr="${escAttr(r.id)}" title="Xem / tải mã QR phiếu sửa chữa">📱</button>
          ${canEdit ? `<button type="button" data-sc-edit="${escAttr(r.id)}" title="Cập nhật phiếu sửa chữa">✏️</button>` : ''}
          ${canEdit && isOpen ? `<button type="button" class="go" data-sc-done="${escAttr(r.id)}" title="Đánh dấu đã sửa xong & nghiệm thu">✅</button>` : ''}
          ${canDel ? `<button type="button" class="del" data-sc-del="${escAttr(r.id)}" title="Xóa phiếu sửa">🗑️</button>` : ''}
        </div></td>
      </tr>`;
    }).join('') + '</tbody></table>';
    const chkAll = $('eqScChkAll');
    if (chkAll) chkAll.addEventListener('change', () => {
      document.querySelectorAll('#eqRepairWrap .eq-sc-chk').forEach((c) => { c.checked = chkAll.checked; });
      syncScSelBtn();
    });
    syncScSelBtn();
  }

  function renderScPickedChips() {
    const box = $('eqScPickedChips'); if (!box) return;
    if (!scPickedDevIds.length) {
      box.innerHTML = '<span style="font-size:.72rem; color:#94a3b8;">Chưa chọn thiết bị nào. Chọn ở danh sách trên rồi bấm "➕ Thêm máy".</span>';
      return;
    }
    box.innerHTML = scPickedDevIds.map((id) => {
      const d = state.list.find((x) => x.id === id);
      if (!d) return '';
      return `<span class="eq-sc-chip-dev">${esc(d.ten)}${d.ma ? ` (${esc(d.ma)})` : ''}<button type="button" data-rm-sc-dev="${escAttr(id)}" title="Bỏ máy này">×</button></span>`;
    }).join('');
  }

  function openRepairModal(rec, preselectDevIds, markDonePreset) {
    const optsHtml = '<option value="">— Chọn thiết bị —</option>' + state.list.filter((d) => rec || canActOnDev(d)).map((d) =>
      `<option value="${escAttr(d.id)}">${esc(d.ten)}${d.ma ? ' (' + esc(d.ma) + ')' : ''}${d.nguoi_phu_trach ? ' · QL: ' + esc(d.nguoi_phu_trach) : ''}</option>`
    ).join('');
    $('eqScDev').innerHTML = optsHtml;
    $('eqScAddDevSel').innerHTML = optsHtml;
    fillStaffDatalist();
    const isEdit = !!rec;
    $('eqScSingleWrap').style.display = isEdit ? '' : 'none';
    $('eqScMultiWrap').style.display = isEdit ? 'none' : '';
    if (!isEdit) {
      const arr = Array.isArray(preselectDevIds) ? preselectDevIds : (preselectDevIds ? [preselectDevIds] : []);
      scPickedDevIds = [...new Set(arr.filter(Boolean))];
      renderScPickedChips();
    } else {
      scPickedDevIds = [rec.tb_id];
      $('eqScDev').value = rec.tb_id || '';
    }
    $('eqScTitle').textContent = rec ? (markDonePreset ? '✅ Nghiệm thu hoàn thành sửa chữa' : '✏️ Cập nhật phiếu sửa chữa') : '🛠️ Báo hỏng / Tạo phiếu sửa chữa (gộp nhiều máy)';
    $('eqScId').value = rec ? rec.id : '';
    $('eqScNgayBao').value = rec ? (rec.ngay_bao || state.today) : state.today;
    $('eqScNguoiBao').value = rec ? (rec.nguoi_bao || '') : (state.actorName || loggedUser || '');
    $('eqScMucDo').value = rec ? (rec.muc_do || 'Trung bình') : 'Trung bình';
    $('eqScTrangThai').value = markDonePreset ? 'Đã sửa xong' : (rec ? (rec.trang_thai || 'Chờ sửa') : 'Chờ sửa');
    $('eqScMoTa').value = rec ? (rec.mo_ta_loi || '') : '';
    $('eqScDonVi').value = rec ? (rec.don_vi_sua || '') : '';
    $('eqScChiPhi').value = rec && rec.chi_phi ? String(rec.chi_phi) : '';
    $('eqScNgayGui').value = rec ? (rec.ngay_gui || '') : '';
    $('eqScNgayXong').value = markDonePreset ? state.today : (rec ? (rec.ngay_xong || '') : '');
    $('eqScNoiDung').value = rec ? (rec.noi_dung_sua || '') : '';
    $('eqScNghiemThu').value = markDonePreset ? (rec && rec.nguoi_nghiem_thu ? rec.nguoi_nghiem_thu : (loggedUser || '')) : (rec ? (rec.nguoi_nghiem_thu || '') : '');
    $('eqScGhiChu').value = rec ? (rec.ghi_chu || '') : '';
    $('eqScUpdTT').checked = true;
    $('eqScAutoLog').checked = true;
    say('', false, 'eqScMsg');
    $('eqRepairModal').style.display = 'flex';
    if (!rec) $('eqScMoTa').focus();
    else if (markDonePreset) $('eqScNoiDung').focus();
  }

  // ==================== TAB 3: ĐIỀU CHUYỂN TRANG THIẾT BỊ ====================
  function getFilteredTransfers() {
    const q = norm($('eqDcSearch').value), fk = $('eqDcFilterKhoa').value, ftt = $('eqDcFilterTT').value, fl = $('eqDcFilterLoai').value;
    return (state.transfers || []).filter((t) => {
      if (fk && t.khoa_nhan !== fk) return false;
      if (ftt === 'overdue') {
        if (!(t.trang_thai === 'Đang điều chuyển' && t.ngay_du_kien_tra && t.ngay_du_kien_tra < state.today)) return false;
      } else if (ftt && t.trang_thai !== ftt) return false;
      if (fl && t.loai !== fl) return false;
      if (q) {
        const itemsTxt = (t.items || []).map((x) => [x.ma, x.ten, x.model, x.serial, x.phu_kien].join(' ')).join(' ');
        const hay = [t.so_phieu, t.loai, t.khoa_nhan, t.nguoi_giao, t.nguoi_nhan, t.nguoi_ky_giao, t.nguoi_ky_nhan, t.nguoi_duyet, t.ly_do, t.ghi_chu, itemsTxt].join(' ');
        if (!norm(hay).includes(q)) return false;
      }
      return true;
    });
  }

  function renderTransfers() {
    const allT = state.transfers || [];
    const cOpen = allT.filter((t) => t.trang_thai === 'Đang điều chuyển').length;
    const cRet = allT.filter((t) => t.trang_thai === 'Đã thu hồi').length;
    const cDone = allT.filter((t) => t.trang_thai === 'Đã chuyển hẳn').length;
    const totalDevsOut = allT.filter((t) => t.trang_thai === 'Đang điều chuyển').reduce((s, t) => s + (t.items || []).length, 0);
    const cOver = allT.filter((t) => t.trang_thai === 'Đang điều chuyển' && t.ngay_du_kien_tra && t.ngay_du_kien_tra < state.today).length;
    $('eqDcKpis').innerHTML =
      `<span class="eq-sc-kpi" data-dctt="Đang điều chuyển" style="background:#f3e8ff; border-color:#d8b4fe; color:#6b21a8;">🚚 Đang điều chuyển: ${cOpen} phiếu (${totalDevsOut} máy)</span>` +
      (cOver ? `<span class="eq-sc-kpi" data-dctt="overdue" style="background:#fef2f2; border-color:#fca5a5; color:#b91c1c;">⚠️ Quá hạn trả: ${cOver} phiếu</span>` : '') +
      `<span class="eq-sc-kpi" data-dctt="Đã thu hồi" style="background:#dcfce7; border-color:#86efac; color:#166534;">✅ Đã thu hồi: ${cRet}</span>` +
      `<span class="eq-sc-kpi" data-dctt="Đã chuyển hẳn" style="background:#e0f2fe; border-color:#7dd3fc; color:#075985;">📦 Đã chuyển hẳn: ${cDone}</span>` +
      `<span class="eq-sc-kpi" data-dctt="" style="background:#f8fafc; border-color:#cbd5e1; color:#334155; margin-left:auto;">📋 Tổng số phiếu: <b>${allT.length}</b></span>`;

    const rows = getFilteredTransfers();
    if (!rows.length) {
      $('eqTransferWrap').innerHTML = `<div style="padding:28px; text-align:center; color:#64748b;">${allT.length ? 'Không có phiếu điều chuyển nào khớp bộ lọc.' : 'Chưa có phiếu điều chuyển thiết bị nào. Bấm <b>➕ Lập phiếu điều chuyển</b> (hoặc tích chọn nhiều máy ở Danh sách rồi bấm <b>🚚 Điều chuyển</b>).'}</div>`;
      return;
    }
    $('eqTransferWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      <th style="width:105px;">Ngày / Số phiếu</th><th>Khoa nhận &amp; Hình thức</th><th>Danh sách thiết bị bàn giao</th>
      <th class="eq-hide-m">Người giao · Nhận · Ký</th><th style="width:120px;">Trạng thái</th><th style="width:168px; text-align:center;">Thao tác</th>
    </tr></thead><tbody>` + rows.map((t) => {
      const canEdit = state.canManage || (state.canLog && t.tao_boi === loggedUser);
      const canDel = state.canManage || (state.canLog && t.tao_boi === loggedUser && t.ngay_chuyen === state.today);
      const items = t.items || [];
      const devListHtml = items.map((it, idx) => `<div style="font-size:.74rem; ${idx ? 'border-top:1px dashed #e2e8f0; margin-top:2px; padding-top:2px;' : ''}">
        <b>${idx + 1}. ${esc(it.ten)}</b>${it.ma ? ` <span style="color:#64748b;">(${esc(it.ma)})</span>` : ''}${it.so_luong > 1 ? ` ×${it.so_luong}` : ''}
        <span style="color:#475569; font-size:.69rem;"> · ${esc(it.tinh_trang_giao || 'Tốt')}${it.phu_kien ? ' · PK: ' + esc(it.phu_kien) : ''}</span>
      </div>`).join('');
      const pplLines = [
        t.nguoi_giao ? `<b>Giao:</b> ${esc(t.nguoi_giao)}` : '',
        t.nguoi_nhan ? `<b>Nhận:</b> ${esc(t.nguoi_nhan)}` : '',
        (t.nguoi_ky_giao || t.nguoi_ky_nhan) ? `<b>Ký:</b> ${esc([t.nguoi_ky_giao, t.nguoi_ky_nhan].filter(Boolean).join(' / '))}` : '',
        t.nguoi_duyet ? `<b>Duyệt:</b> ${esc(t.nguoi_duyet)}` : '',
      ].filter(Boolean).join('<br>');
      const isOverdueReturn = t.trang_thai === 'Đang điều chuyển' && t.ngay_du_kien_tra && t.ngay_du_kien_tra < state.today;
      return `<tr style="${isOverdueReturn ? 'background:#fff7ed;' : ''}">
        <td><b>${dmy(t.ngay_chuyen)}</b>${t.so_phieu ? `<div style="font-size:.69rem; color:#475569;">${esc(t.so_phieu)}</div>` : ''}</td>
        <td>
          <b style="color:#6d28d9;">🏥 ${esc(t.khoa_nhan)}</b>
          <div style="font-size:.7rem; color:#475569; margin-top:2px;">${esc(t.loai)}${t.ly_do ? ' · ' + esc(t.ly_do) : ''}</div>
          ${t.ngay_du_kien_tra ? `<div style="font-size:.69rem; color:${isOverdueReturn ? '#dc2626; font-weight:800;' : '#64748b;'}">Dự kiến trả: ${dmy(t.ngay_du_kien_tra)}${isOverdueReturn ? ' ⚠️ Quá hạn' : ''}</div>` : ''}
          ${t.ngay_tra ? `<div style="font-size:.69rem; color:#15803d; font-weight:700;">Đã thu hồi: ${dmy(t.ngay_tra)}</div>` : ''}
        </td>
        <td>${devListHtml || '<span style="color:#94a3b8;">—</span>'}</td>
        <td class="eq-hide-m" style="font-size:.72rem; line-height:1.4;">${pplLines || '<span style="color:#94a3b8;">—</span>'}</td>
        <td>${dcStatusBadge(t.trang_thai)}</td>
        <td style="text-align:center;"><div class="eq-acts" style="flex-wrap:wrap; justify-content:center;">
          <button type="button" class="pr" data-dc-print="${escAttr(t.id)}" title="In biên bản bàn giao / điều chuyển lúc giao (NĐ 30)">🖨️ ${t.trang_thai === 'Đã thu hồi' ? 'Giao' : 'BB'}</button>
          ${t.trang_thai === 'Đã thu hồi' ? `<button type="button" class="ret-pr" data-dc-ret-print="${escAttr(t.id)}" title="In Biên bản bàn giao trả lại / thu hồi thiết bị chuẩn NĐ 30">🖨️ Thu hồi</button>` : ''}
          <button type="button" class="qr" data-dc-qr="${escAttr(t.id)}" title="Xem / tải mã QR phiếu điều chuyển">📱</button>
          ${canEdit && t.trang_thai === 'Đang điều chuyển' ? `<button type="button" class="go" data-dc-ret="${escAttr(t.id)}" title="Lập biên bản thu hồi thiết bị về khoa">↩️</button>` : ''}
          ${canEdit && t.trang_thai === 'Đã thu hồi' ? `<button type="button" data-dc-ret="${escAttr(t.id)}" title="Sửa thông tin tình trạng & phụ kiện khi thu hồi">↩️✏️</button>` : ''}
          ${canEdit ? `<button type="button" data-dc-edit="${escAttr(t.id)}" title="Sửa phiếu điều chuyển">✏️</button>` : ''}
          ${canDel ? `<button type="button" class="del" data-dc-del="${escAttr(t.id)}" title="Xóa phiếu">🗑️</button>` : ''}
        </div></td>
      </tr>`;
    }).join('') + '</tbody></table>';
  }

  function syncDcItemsFromDom() {
    document.querySelectorAll('#eqDcItemsWrap .eq-dc-item').forEach((el) => {
      const idx = +el.dataset.idx;
      if (!dcFormItems[idx]) return;
      dcFormItems[idx].dvt = el.querySelector('.dc-dvt').value.trim() || 'Máy';
      dcFormItems[idx].so_luong = Math.max(1, parseInt(el.querySelector('.dc-sl').value, 10) || 1);
      dcFormItems[idx].tinh_trang_giao = el.querySelector('.dc-ttg').value.trim();
      dcFormItems[idx].phu_kien = el.querySelector('.dc-pk').value.trim();
    });
  }
  function renderDcItemsEditor() {
    $('eqDcItemCnt').textContent = String(dcFormItems.length);
    const wrap = $('eqDcItemsWrap');
    if (!dcFormItems.length) {
      wrap.innerHTML = '<div style="padding:14px; text-align:center; color:#64748b; font-size:.76rem;">Chưa có thiết bị nào trong phiếu. Chọn máy ở ô bên trên rồi bấm <b>➕ Thêm máy</b>.</div>';
      return;
    }
    wrap.innerHTML = dcFormItems.map((it, i) => `<div class="eq-dc-item" data-idx="${i}">
      <div class="eq-dc-item-top">
        <span><b>${i + 1}. ${esc(it.ten)}</b>${it.ma ? ` <span style="color:#64748b;">(${esc(it.ma)})</span>` : ''}${it.model || it.serial ? ` <span style="font-size:.7rem; color:#64748b;">· ${esc([it.model, it.serial ? 'S/N: ' + it.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</span>
        <button type="button" class="btn-ghost-light" data-rm-dc-item="${i}" style="padding:1px 7px; font-size:.72rem; color:#dc2626; border:1px solid #fca5a5;">✕</button>
      </div>
      <div class="eq-dc-item-fields">
        <input type="text" class="dc-dvt" value="${escAttr(it.dvt || 'Máy')}" placeholder="ĐVT">
        <input type="number" class="dc-sl" min="1" value="${escAttr(String(it.so_luong || 1))}" placeholder="SL">
        <input type="text" class="dc-ttg" value="${escAttr(it.tinh_trang_giao || 'Hoạt động tốt')}" placeholder="Tình trạng khi giao">
        <input type="text" class="dc-pk" value="${escAttr(it.phu_kien || '')}" placeholder="Phụ kiện kèm theo (dây nguồn, cảm biến...)">
      </div>
    </div>`).join('');
  }
  function addDevToDcForm(devId) {
    if (!devId) return;
    syncDcItemsFromDom();
    if (dcFormItems.some((x) => x.tb_id === devId)) return say('Thiết bị này đã có trong phiếu.', true, 'eqDcMsg');
    const d = state.list.find((x) => x.id === devId);
    if (!d) return;
    dcFormItems.push({
      tb_id: d.id, ma: d.ma || '', ten: d.ten || '', model: d.model || '', serial: d.serial || '',
      dvt: (d.extra && d.extra.dvt) ? String(d.extra.dvt) : 'Máy', so_luong: 1,
      tinh_trang_giao: d.tinh_trang === 'Hoạt động' ? 'Hoạt động tốt' : (d.tinh_trang || 'Hoạt động tốt'),
      phu_kien: '',
    });
    renderDcItemsEditor(); say('', false, 'eqDcMsg');
  }
  function openTransferModal(rec, preselectIds) {
    fillStaffDatalist();
    $('eqDcAddDevSel').innerHTML = '<option value="">— Chọn máy thêm vào phiếu —</option>' + state.list.filter((d) => rec || canActOnDev(d)).map((d) =>
      `<option value="${escAttr(d.id)}">${esc(d.ten)}${d.ma ? ' (' + esc(d.ma) + ')' : ''}${d.tinh_trang !== 'Hoạt động' ? ' [' + esc(d.tinh_trang) + ']' : ''}</option>`
    ).join('');
    $('eqDcTitle').textContent = rec ? '✏️ Cập nhật phiếu điều chuyển trang thiết bị' : '🚚 Lập phiếu điều chuyển / bàn giao trang thiết bị';
    $('eqDcId').value = rec ? rec.id : '';
    $('eqDcLoai').value = rec ? (rec.loai || 'Điều chuyển') : 'Điều chuyển';
    $('eqDcKhoaNhan').value = rec ? (rec.khoa_nhan || '') : '';
    $('eqDcSoPhieu').value = rec ? (rec.so_phieu || '') : '';
    $('eqDcTrangThai').value = rec ? (rec.trang_thai || 'Đang điều chuyển') : 'Đang điều chuyển';
    $('eqDcNgayChuyen').value = rec ? (rec.ngay_chuyen || state.today) : state.today;
    $('eqDcNgayDkTra').value = rec ? (rec.ngay_du_kien_tra || '') : '';
    $('eqDcNgayTra').value = rec ? (rec.ngay_tra || '') : '';
    $('eqDcNgayTraWrap').style.display = (rec && rec.trang_thai === 'Đã thu hồi') ? '' : 'none';
    $('eqDcLyDo').value = rec ? (rec.ly_do || '') : '';
    $('eqDcNguoiGiao').value = rec ? (rec.nguoi_giao || '') : (state.actorName || loggedUser || '');
    $('eqDcCvGiao').value = rec ? (rec.chuc_vu_giao || '') : '';
    $('eqDcNguoiNhan').value = rec ? (rec.nguoi_nhan || '') : '';
    $('eqDcCvNhan').value = rec ? (rec.chuc_vu_nhan || '') : '';
    $('eqDcKyGiao').value = rec ? (rec.nguoi_ky_giao || '') : defaultHeadName();
    $('eqDcKyNhan').value = rec ? (rec.nguoi_ky_nhan || '') : '';
    $('eqDcDuyet').value = rec ? (rec.nguoi_duyet || '') : '';
    $('eqDcGhiChu').value = rec ? (rec.ghi_chu || '') : '';
    $('eqDcUpdTT').checked = true;
    $('eqDcAutoLog').checked = true;
    dcFormItems = rec ? JSON.parse(JSON.stringify(rec.items || [])) : [];
    if (!rec && preselectIds && preselectIds.length) {
      preselectIds.forEach((id) => addDevToDcForm(id));
    }
    renderDcItemsEditor();
    say('', false, 'eqDcMsg');
    $('eqTransferModal').style.display = 'flex';
    if (!rec) $('eqDcKhoaNhan').focus();
  }

  // ==================== PHÂN CÔNG NGƯỜI QUẢN LÝ & HỒ SƠ MÁY ====================
  function openAssignModal(ids) {
    pickedAssignIds = ids.slice();
    const devs = ids.map((id) => state.list.find((d) => d.id === id)).filter(Boolean);
    if (!devs.length) return;
    fillStaffDatalist();
    $('eqAssignInfo').innerHTML = `Đang chọn <b>${devs.length} thiết bị</b>: ${devs.slice(0, 4).map((d) => esc(d.ten)).join(', ')}${devs.length > 4 ? ` và ${devs.length - 4} máy khác` : ''}`;
    $('eqAssignInput').value = devs.length === 1 ? (devs[0].nguoi_phu_trach || '') : '';
    const { list: mgrs } = getManagerStats();
    $('eqAssignQuick').innerHTML = '<span style="font-size:.7rem; font-weight:800; color:#475569; align-self:center;">Chọn nhanh:</span><button type="button" data-q-mgr="Tua trực" style="background:#fff7ed; border-color:#fdba74; color:#c2410c; font-weight:800;">🔥 Tua trực (Đầu ca)</button>'
      + mgrs.filter((m) => !isTuaTrucName(m.name)).slice(0, 12).map((m) => `<button type="button" data-q-mgr="${escAttr(m.name)}">👤 ${esc(m.name)} (${m.count})</button>`).join('')
      + '<button type="button" data-q-mgr="" style="background:#fef2f2; border-color:#fecaca; color:#b91c1c;">✖ Bỏ gán người QL</button>';
    say('', false, 'eqAssignMsg');
    $('eqAssignModal').style.display = 'flex';
    $('eqAssignInput').focus();
  }

  let viewingDevId = '', viewingDevViewOnlyQr = false, viewingDevViewOnlyReason = '', pendingTbLink = null, pendingViewDevId = '', pendingViewOnlyQr = false, pendingQrAutoCheckId = '', reopenScanAfterLogin = false;

  function openQrLoginPrompt(reasonText) {
    const t = $('loginModalTitle');
    if (t) t.textContent = '🔐 Đăng nhập để thao tác thiết bị';
    const lm = $('lgMsg');
    if (lm) {
      lm.style.color = '#0369a1';
      lm.textContent = reasonText || '📱 Quét QR thiết bị — đăng nhập tài khoản để check vệ sinh, báo hư hỏng hoặc điều chuyển.';
    }
    if ($('lgUser')) $('lgUser').value = '';
    if ($('lgPass')) $('lgPass').value = '';
    if ($('loginModal')) $('loginModal').style.display = 'flex';
    setTimeout(() => { try { $('lgUser')?.focus(); } catch (e) {} }, 60);
  }

  function openViewModal(d, opts) {
    const o = opts || {};
    viewingDevId = d.id;
    viewingDevViewOnlyQr = !!o.viewOnlyQr;
    viewingDevViewOnlyReason = o.viewOnlyReason || '';
    $('eqViewTitle').textContent = '📋 ' + d.ten + (d.ma ? ' (' + d.ma + ')' : '');
    const core = [
      ['Mã máy', d.ma], ['Tên thiết bị', d.ten], ['👤 Người quản lý', d.nguoi_phu_trach || '⚠️ Chưa phân người quản lý'],
      ['Model', d.model], ['Số Serial', d.serial], ['Vị trí', d.vi_tri], ['Tình trạng', d.tinh_trang],
      ['Chu kỳ vệ sinh', d.chu_ky ? d.chu_ky + ' ngày' : 'Không định kỳ'],
      ['Lịch vệ sinh', d.lich_text], ['Ngày VS gần nhất', dmy(d.ngay_vs_cuoi)], ['Hạn VS kế tiếp', dmy(d.ngay_vs_tiep)],
      ['Ghi chú', d.ghi_chu],
    ];
    const extraObj = d.extra || {}, shownKeys = new Set(), extraRows = [];
    (state.customFields || []).forEach((f) => {
      shownKeys.add(f.key);
      const val = extraObj[f.key];
      if (val !== undefined && val !== null && String(val).trim() !== '') extraRows.push([f.label, fmtExtraVal(f, val)]);
    });
    Object.keys(extraObj).forEach((k) => {
      if (!shownKeys.has(k) && String(extraObj[k] || '').trim() !== '') extraRows.push([k, String(extraObj[k])]);
    });
    const mkTbl = (arr) => '<table class="eq-tbl"><tbody>' + arr.filter((x) => x[1]).map(([k, v]) => `<tr><td style="width:36%; font-weight:700; color:#475569; background:#f8fafc;">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') + '</tbody></table>';
    const devQrSrc = window.makeQrImgSrc(eqDevQrUrl(d.id), 180);
    const canAct = canActOnDev(d);
    const mgrLabel = String(d.nguoi_phu_trach || '').trim();
    const ttChoices = ['Hoạt động', 'Đang bảo trì', 'Hư hỏng', 'Dự phòng', 'Ngưng sử dụng'];
    let quickHtml = '';
    if (canAct) {
      const ownTag = !state.canManage ? '<span class="eq-own-tag">✔ Máy bạn phụ trách</span>' : '';
      quickHtml = `<div class="eq-vw-quickbar">
        <button type="button" data-vw-clean="${escAttr(d.id)}" style="background:#16a34a;" title="Ký xác nhận vệ sinh / bảo dưỡng cho máy này">✅ Check vệ sinh</button>
        <button type="button" data-vw-st-open="${escAttr(d.id)}" style="background:#0284c7;" title="Cập nhật nhanh tình trạng hoạt động của máy">⚙️ Tình trạng</button>
        <button type="button" data-vw-fix="${escAttr(d.id)}" style="background:#ea580c;" title="Lập phiếu báo hư hỏng / sửa chữa cho máy này">🛠️ Báo sửa chữa</button>
        <button type="button" data-vw-dc="${escAttr(d.id)}" style="background:#7c3aed;" title="Lập phiếu điều chuyển / bàn giao máy này">🚚 Điều chuyển</button>
        <button type="button" data-vw-log="${escAttr(d.id)}" style="background:#0f766e;" title="Ghi nhật ký kiểm tra, khử khuẩn, bảo dưỡng">📜 Ghi nhật ký</button>
        ${state.canManage ? `<button type="button" data-vw-edit="${escAttr(d.id)}" style="background:#334155;" title="Chỉnh sửa thông tin máy">✏️ Sửa máy</button>` : ''}
      </div>
      <div id="eqVwStatusBox" class="eq-vw-status-box">
        <div style="font-size:.76rem; font-weight:800; color:#1e40af; margin-bottom:5px;">⚙️ Cập nhật nhanh tình trạng thiết bị ${ownTag}</div>
        <div class="eq-vw-status-row">
          <select id="eqVwStatusSel">${ttChoices.map((t) => `<option value="${escAttr(t)}"${d.tinh_trang === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
          <input type="text" id="eqVwStatusNote" placeholder="Ghi chú tình trạng (không bắt buộc)...">
          <button type="button" class="btn btn-green" data-vw-st-save="${escAttr(d.id)}" style="background:#1d4ed8; padding:5px 11px; font-size:.76rem;">💾 Lưu tình trạng</button>
        </div>
        <div id="eqVwStatusMsg" class="eq-vw-status-msg"></div>
      </div>`;
    } else if (!isLoggedIn()) {
      quickHtml = `<div class="eq-vw-login-box">
        <span>🔒 Chưa đăng nhập — Đăng nhập tài khoản để thao tác <b>Check vệ sinh · Tình trạng · Báo sửa chữa · Điều chuyển</b>${mgrLabel ? ` (máy phân cho <b>${esc(mgrLabel)}</b>)` : ''}.</span>
        <button type="button" data-vw-login="${escAttr(d.id)}">👤 Đăng nhập để thao tác</button>
      </div>`;
    } else if (!state.canLog) {
      quickHtml = `<div class="eq-vw-login-box" style="background:#f8fafc; border-color:#cbd5e1; color:#475569;">
        <span>🔒 Tài khoản <b>${esc(loggedUser)}</b> chưa được cấp quyền sử dụng mục Máy móc &amp; Thiết bị. Liên hệ Admin để được phân quyền.</span>
      </div>`;
    } else if (!mgrLabel) {
      quickHtml = `<div class="eq-vw-login-box" style="background:#fff7ed; border-color:#fdba74; color:#9a3412;">
        <span>⚠️ Thiết bị này <b>chưa được phân người quản lý</b> — chỉ Quản lý máy móc / Admin mới thao tác được.</span>
      </div>`;
    } else {
      const whoMe = state.myStaffName ? `${esc(state.myStaffName)} (${esc(loggedUser)})` : `tài khoản ${esc(loggedUser)} (chưa gắn tên NV)`;
      quickHtml = `<div class="eq-vw-login-box" style="background:#fef2f2; border-color:#fca5a5; color:#991b1b;">
        <span>🔒 Máy này được phân cho <b>${esc(mgrLabel)}</b> phụ trách — ${whoMe} vẫn vệ sinh thay được, nhật ký ghi tên bạn. Các thao tác khác chỉ người phụ trách.</span>
        <button type="button" data-vw-clean="${escAttr(d.id)}">✅ Check vệ sinh</button>
      </div>`;
    }
    const exInfo = getDevCheckExempt(d);
    const ownerLeave = getDevOwnerLeave(d);
    const isTua = isTuaTrucDev(d);
    const dChk = (state.dailyChecks || {})[d.id] || null;
    const wChk = (state.weeklyChecks || {})[d.id] || null;
    const wkLbl = (state.weekRange && state.weekRange.mon && state.weekRange.sun) ? `${dmy(state.weekRange.mon).slice(0, 5)} – ${dmy(state.weekRange.sun).slice(0, 5)}` : 'tuần này';
    const canUncheckDaily = !!(dChk && state.canLog && (state.canManage || (dChk.by && dChk.by === state.actorName)));
    const draftPh = (pendingCheckPhoto && pendingCheckPhoto.devId === d.id) ? pendingCheckPhoto : null;
    const stgBadge = state.photoStorage === 'gdrive'
      ? '<span style="color:#0369a1; font-weight:700;">☁️ Tự nén (~50 KB) &amp; lưu Google Drive</span>'
      : '<span style="color:#b45309; font-weight:700;">💾 Tự nén (~50 KB) lưu tạm D1 30 ngày (nối Google Drive trong Admin → Sao lưu để lưu lâu dài)</span>';
    const mkWeeklyFormHtml = (phaseMode, defMach, defBatt, defNote) => {
      const hasReadyPh = !!(draftPh && draftPh.phase === phaseMode);
      const isOut = phaseMode === 'finish';
      const phTitle = isOut ? 'Ảnh Check-out (Làm xong)' : 'Ảnh Check-in (Bắt đầu)';
      return `
      <div style="width:100%; margin-top:7px; padding-top:7px; border-top:1px dashed rgba(15,23,42,.18);">
        <div id="eqVwStartCamBar" style="display:${hasReadyPh ? 'none' : 'flex'}; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#fff; border:1.5px solid ${isOut ? '#86efac' : '#7dd3fc'}; border-radius:9px; padding:8px 10px;">
          <div style="flex:1 1 200px; min-width:0;">
            <div style="font-size:.75rem; font-weight:800; color:${isOut ? '#15803d' : '#0369a1'};">
              📷 Bước 1: Chụp ảnh trực tiếp → Bước 2: Điền thông tin máy &amp; xác nhận
            </div>
            <div style="font-size:.67rem; margin-top:2px;">${stgBadge}</div>
          </div>
          <button type="button" class="btn btn-green" data-vw-dcheck="${escAttr(d.id)}" data-vw-ctype="weekly_check" data-vw-phase="${escAttr(phaseMode)}" style="background:${isOut ? '#15803d' : '#0284c7'}; padding:7px 14px; font-size:.78rem; font-weight:800;">
            ${isOut ? '📷 Check-out (Chụp ảnh ngay)' : '📷 Check-in (Chụp ảnh ngay)'}
          </button>
        </div>
        <div id="eqVwFieldsBox" style="${hasReadyPh ? 'display:grid;' : 'display:none;'} grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:6px; background:#fff; border:1.5px solid #22c55e; border-radius:9px; padding:9px 10px;">
          <div style="grid-column:1 / -1; background:#f0fdf4; border:1px solid #86efac; border-radius:7px; padding:7px 9px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
              <div style="font-size:.73rem; font-weight:800; color:#15803d;">
                ✅ Đã chụp ${phTitle} — điền thông tin máy bên dưới rồi bấm Xác nhận gửi
              </div>
              <button type="button" class="btn-ghost-light" data-vw-snap="live" data-ph-dev="${escAttr(d.id)}" data-ph-phase="${escAttr(phaseMode)}" style="border:1px solid #0284c7; color:#0369a1; background:#fff; padding:3px 9px; font-size:.71rem; font-weight:800;">📷 Chụp lại</button>
            </div>
            <div id="eqVwPhotoPrev" style="margin-top:6px;">
              ${hasReadyPh ? `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"><img src="${escAttr(draftPh.dataUrl)}" alt="Preview" style="max-height:110px; max-width:180px; border-radius:6px; border:1.5px solid #22c55e;"><div style="font-size:.71rem; color:#15803d; font-weight:700;">✅ Chụp Camera trực tiếp: ${esc(draftPh.stampedAt)}<br>📦 Dung lượng sau nén: ~${draftPh.sizeKB} KB</div></div>` : ''}
            </div>
          </div>
          <label style="display:flex; flex-direction:column; gap:2px; font-size:.7rem; font-weight:700; color:#334155;">🩺 Tình trạng máy
            <input type="text" id="eqVwMachSt" value="${escAttr(defMach)}" placeholder="VD: Hoạt động tốt, dây/phụ kiện đủ..." style="padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:.75rem; background:#fff;">
          </label>
          <label style="display:flex; flex-direction:column; gap:2px; font-size:.7rem; font-weight:700; color:#334155;">🔋 Tình trạng pin / sạc
            <input type="text" id="eqVwBattSt" value="${escAttr(defBatt)}" placeholder="${isOut ? 'VD: Sạc đầy 100%, nguồn ổn định...' : 'VD: Pin 35%, đang cắm sạc...'}" style="padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:.75rem; background:#fff;">
          </label>
          <label style="grid-column:1 / -1; display:flex; flex-direction:column; gap:2px; font-size:.7rem; font-weight:700; color:#334155;">📝 Ghi chú chi tiết (nếu có)
            <input type="text" id="eqVwChkNote" value="${escAttr(defNote)}" placeholder="Ghi chú vệ sinh, test chức năng, phụ kiện..." style="padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:.75rem; background:#fff;">
          </label>
          <div style="grid-column:1 / -1; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:2px;">
            <span style="display:inline-flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <label style="font-size:.72rem; font-weight:700; display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" id="eqVwPinOk" ${isOut ? 'checked' : ''}> 🔋 Đã sạc pin</label>
              ${isOut ? '<label style="font-size:.72rem; font-weight:700; display:inline-flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" id="eqVwLogVs" checked> 📜 Tự ghi vào Nhật ký thiết bị</label>' : ''}
            </span>
            <span style="display:inline-flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-green" data-vw-dcheck="${escAttr(d.id)}" data-vw-ctype="weekly_check" data-vw-phase="${escAttr(phaseMode)}" style="background:${isOut ? '#15803d' : '#0284c7'}; padding:6px 14px; font-size:.76rem; font-weight:800;">
                ${isOut ? '💾 Xác nhận &amp; Gửi Check-out' : '💾 Xác nhận &amp; Gửi Check-in'}
              </button>
            </span>
          </div>
        </div>
      </div>`;
    };

    let dailyBannerHtml = '';
    if (viewingDevViewOnlyQr) {
      const isFromLink = viewingDevViewOnlyReason === 'link';
      dailyBannerHtml = `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#fef2f2; border:1.5px solid #fca5a5; color:#991b1b; border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:.76rem;">
        <div style="flex:1 1 210px;">
          <b>${isFromLink ? '🔒 Đã tắt Check-in / Check-out qua đường dẫn (link) để chống gian lận' : '🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để Check-in / Check-out'}</b>
          <div style="font-size:.71rem; color:#b91c1c; margin-top:2px;">${isFromLink ? 'Bạn chỉ xem được hồ sơ thiết bị khi mở từ link. Để Check-in / Check-out, vui lòng bấm nút bên cạnh để <b>quét trực tiếp tem QR bằng Camera tại máy</b>.' : 'Bạn vẫn xem được đầy đủ hồ sơ thiết bị này. Để Check-in / Check-out, vui lòng bấm nút bên cạnh để <b>quét trực tiếp tem QR dán trên thân máy</b>.'}</div>
        </div>
        <button type="button" class="btn btn-green" data-vw-open-qr="1" style="background:#0284c7; padding:6px 11px; font-size:.74rem; font-weight:800;">📷 Mở Camera Quét QR</button>
      </div>`;
    } else if (exInfo.reason === 'broken') {
      dailyBannerHtml = `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#f1f5f9; border:1.5px solid #cbd5e1; color:#475569; border-radius:8px; padding:7px 10px; margin-bottom:8px; font-size:.76rem;">
        <div><b>🛠️ Thiết bị đang ${esc(exInfo.label)} — được miễn check-in đầu ca &amp; kiểm tra sạc pin tuần</b><div style="font-size:.7rem; color:#64748b; margin-top:1px;">Khi máy sửa xong và chuyển về trạng thái "Hoạt động", hệ thống tự bật lại chế độ kiểm tra.</div></div>
      </div>`;
    } else if (!exInfo.exempt) {
      if (isTua) {
        dailyBannerHtml = dChk
          ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#f0fdf4; border:1.5px solid #86efac; color:#166534; border-radius:8px; padding:7px 10px; margin-bottom:8px; font-size:.76rem;">
              <div><b>🔥 Tua trực đã check-in đầu ca hôm nay (${dmy(state.dailyCheckDate || state.today)})</b><div style="font-size:.71rem; color:#15803d; margin-top:2px;">⏰ ${esc(dChk.at)} · 👤 ${esc(dChk.by || '—')} · ${dChk.via === 'qr' ? '📷 Quét QR' : '✍️ Thủ công'}${dChk.count > 1 ? ` · Quét ${dChk.count} lần` : ''}${dChk.machine_status ? ` · Máy: ${esc(dChk.machine_status)}` : ''}${dChk.battery_status ? ` · Pin: ${esc(dChk.battery_status)}` : ''}</div></div>
              ${canUncheckDaily ? `<button type="button" class="btn-ghost-light" data-vw-dcheck-rm="${escAttr(d.id)}" style="padding:3px 8px; font-size:.7rem; border:1px solid #fca5a5; color:#b91c1c; background:#fff;">↺ Bỏ check-in</button>` : ''}
            </div>`
          : `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#fff7ed; border:1.5px solid #fdba74; color:#9a3412; border-radius:8px; padding:7px 10px; margin-bottom:8px; font-size:.76rem;">
              <div><b>🔥 Máy phân công Tua trực — chưa check-in đầu ca hôm nay (${dmy(state.dailyCheckDate || state.today)})</b><div style="font-size:.7rem; color:#b45309; margin-top:1px;">Tua trực quét QR 1 lần hoặc bấm nút bên cạnh lúc đầu ca để xác nhận máy sẵn sàng.</div></div>
              ${state.canLog ? `<button type="button" class="btn btn-green" data-vw-dcheck="${escAttr(d.id)}" data-vw-ctype="shift_checkin" data-vw-phase="finish" style="background:#c2410c; padding:4px 10px; font-size:.73rem;">🔥 Check-in đầu ca</button>` : ''}
            </div>`;
      } else if (ownerLeave) {
        dailyBannerHtml = `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#f0f9ff; border:1.5px solid #7dd3fc; color:#0369a1; border-radius:8px; padding:7px 10px; margin-bottom:8px; font-size:.76rem;">
          <div><b>🏖️ Người phụ trách (${esc(d.nguoi_phu_trach)}) có lịch nghỉ phép tuần này (${esc(ownerLeave.detail || ownerLeave.ma)}) — Cho qua</b><div style="font-size:.7rem; color:#0284c7; margin-top:1px;">Hệ thống tự động miễn nhắc kiểm tra / sạc pin tuần ${esc(wkLbl)} cho máy này.${wChk && wChk.work_status === 'done' ? ` (Đã có người check hộ lúc ${esc(wChk.finish_at || wChk.at)})` : ''}</div></div>

        </div>`;
      } else if (wChk && wChk.work_status === 'in_progress') {
        dailyBannerHtml = `<div style="background:#f0f9ff; border:1.5px solid #38bdf8; color:#0c4a6e; border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:.76rem;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <div>
              <b>⚡ ĐANG KIỂM TRA / SẠC PIN TUẦN NÀY (${esc(wkLbl)}) — Chưa check-in làm xong</b>
              <div style="font-size:.71rem; color:#0369a1; margin-top:2px;">▶️ Bắt đầu lúc: <b>${esc(wChk.start_at || wChk.at)}</b> · 👤 ${esc(wChk.by || '—')}${wChk.machine_status ? ` · 🩺 Máy: <b>${esc(wChk.machine_status)}</b>` : ''}${wChk.battery_status ? ` · 🔋 Pin: <b>${esc(wChk.battery_status)}</b>` : ''}</div>
              ${wChk.photo_in_ref ? `<div style="margin-top:4px;"><button type="button" class="btn-ghost-light" data-vw-photo="${escAttr(wChk.photo_in_ref)}" data-vw-ptitle="${escAttr('Ảnh Check-in (Bắt đầu): ' + d.ten)}" data-vw-psub="${escAttr('Bắt đầu: ' + (wChk.start_at || wChk.at) + ' · ' + (wChk.by || ''))}" data-vw-purl="${escAttr(wChk.photo_in_url || '')}" style="padding:2px 8px; font-size:.7rem; border:1px solid #38bdf8; color:#0369a1; background:#fff; font-weight:800;">🖼️ Xem ảnh Check-in</button></div>` : ''}
            </div>
            ${canUncheckDaily ? `<button type="button" class="btn-ghost-light" data-vw-dcheck-rm="${escAttr(d.id)}" style="padding:3px 8px; font-size:.7rem; border:1px solid #fca5a5; color:#b91c1c; background:#fff;">↺ Hủy phiên</button>` : ''}
          </div>
          ${state.canLog ? mkWeeklyFormHtml('finish', wChk.machine_status || 'Hoạt động tốt', wChk.battery_status || 'Pin đầy 100%', wChk.note || '') : ''}
        </div>`;
      } else if (wChk && wChk.work_status === 'done') {
        const dur = fmtDurationBetween(wChk.start_at, wChk.finish_at);
        dailyBannerHtml = `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; background:#f0fdf4; border:1.5px solid #86efac; color:#166534; border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:.76rem;">
          <div style="flex:1; min-width:220px;">
            <b>${wChk.pin_ok ? '🔋 Đã hoàn tất kiểm tra &amp; sạc pin tuần này' : '✅ Đã hoàn tất kiểm tra máy tuần này'} (${esc(wkLbl)})</b>
            <div style="font-size:.71rem; color:#15803d; margin-top:2px;">
              ${wChk.start_at && wChk.finish_at && wChk.start_at !== wChk.finish_at ? `▶️ Bắt đầu: <b>${esc(wChk.start_at)}</b> → ✅ Xong: <b>${esc(wChk.finish_at)}</b>${dur ? ` (${esc(dur)})` : ''}` : `⏰ ${esc(wChk.finish_at || wChk.at || dmy(wChk.ngay))}`}
              · 👤 ${esc(wChk.finish_by || wChk.by || '—')}
            </div>
            ${(wChk.machine_status || wChk.battery_status || wChk.note) ? `<div style="font-size:.72rem; color:#0f172a; margin-top:3px; background:#fff; border:1px solid #bbf7d0; border-radius:6px; padding:4px 7px;">${wChk.machine_status ? `🩺 <b>Máy:</b> ${esc(wChk.machine_status)}` : ''}${wChk.machine_status && wChk.battery_status ? ' · ' : ''}${wChk.battery_status ? `🔋 <b>Pin:</b> ${esc(wChk.battery_status)}` : ''}${wChk.note ? `<div style="color:#475569; margin-top:2px;">📝 ${esc(wChk.note)}</div>` : ''}</div>` : ''}
            ${(wChk.photo_in_ref || wChk.photo_out_ref) ? `<div style="margin-top:5px; display:flex; gap:6px; flex-wrap:wrap;">
              ${wChk.photo_in_ref ? `<button type="button" class="btn-ghost-light" data-vw-photo="${escAttr(wChk.photo_in_ref)}" data-vw-ptitle="${escAttr('Ảnh Check-in (Bắt đầu): ' + d.ten)}" data-vw-psub="${escAttr('Bắt đầu: ' + (wChk.start_at || wChk.at) + ' · ' + (wChk.by || ''))}" data-vw-purl="${escAttr(wChk.photo_in_url || '')}" style="padding:3px 9px; font-size:.71rem; border:1px solid #38bdf8; color:#0369a1; background:#fff; font-weight:800;">🖼️ Ảnh Check-in</button>` : ''}
              ${wChk.photo_out_ref ? `<button type="button" class="btn-ghost-light" data-vw-photo="${escAttr(wChk.photo_out_ref)}" data-vw-ptitle="${escAttr('Ảnh Check-out (Làm xong): ' + d.ten)}" data-vw-psub="${escAttr('Làm xong: ' + (wChk.finish_at || wChk.at) + ' · ' + (wChk.finish_by || wChk.by || ''))}" data-vw-purl="${escAttr(wChk.photo_out_url || '')}" style="padding:3px 9px; font-size:.71rem; border:1px solid #22c55e; color:#15803d; background:#fff; font-weight:800;">🖼️ Ảnh Check-out</button>` : ''}
            </div>` : ''}
          </div>
          ${canUncheckDaily ? `<button type="button" class="btn-ghost-light" data-vw-dcheck-rm="${escAttr(d.id)}" style="padding:3px 8px; font-size:.7rem; border:1px solid #fca5a5; color:#b91c1c; background:#fff;">↺ Bỏ check hôm nay</button>` : ''}
        </div>`;
      } else {
        dailyBannerHtml = `<div style="background:#fefce8; border:1.5px solid #fde047; color:#854d0e; border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:.76rem;">
          <div>
            <b>🔋 Chưa check-in kiểm tra &amp; sạc pin tuần này (${esc(wkLbl)})</b>
            <div style="font-size:.7rem; color:#a16207; margin-top:1px;">Bấm <b>📷 Check-in</b> để mở Camera chụp ảnh, điền tình trạng máy &amp; pin rồi gửi; khi làm xong bấm <b>📷 Check-out</b> để chụp ảnh &amp; chốt hoàn tất.</div>
          </div>
          ${state.canLog ? mkWeeklyFormHtml('start', 'Hoạt động tốt', '', '') : ''}
        </div>`;
      }
    }
    let html = dailyBannerHtml + quickHtml + `<div style="display:flex; align-items:center; gap:10px; background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:7px 10px; margin-bottom:8px;">
      ${devQrSrc ? `<img src="${devQrSrc}" alt="QR" style="width:68px; height:68px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; flex-shrink:0;">` : ''}
      <div style="flex:1; min-width:0; font-size:.76rem; line-height:1.4;">
        <b style="color:#0369a1;">📱 Mã QR của thiết bị</b>
        <div style="color:#475569;">Dùng quét mã QR để xem nhanh hồ sơ thiết bị, lịch vệ sinh, báo hỏng và kiểm kê.</div>
        <div style="margin-top:4px; display:flex; gap:5px; flex-wrap:wrap;">
          <button type="button" class="btn btn-green" data-vw-qr="${escAttr(d.id)}" style="background:#0369a1; padding:3px 9px; font-size:.72rem;">🖨️ In tem QR dán máy</button>
        </div>
      </div>
    </div>` + mkTbl(core);
    if (extraRows.length) html += '<div class="eq-sec-hdr"><span>📌 Thông tin mở rộng</span></div>' + mkTbl(extraRows);

    // Lịch sử điều chuyển
    const devTransfers = (state.transfers || []).filter((t) => (t.items || []).some((it) => it && it.tb_id === d.id));
    html += `<div class="eq-sec-hdr"><span>🚚 Lịch sử điều chuyển (${devTransfers.length})</span>${canAct ? `<button type="button" class="btn btn-green" data-vw-dc="${escAttr(d.id)}" style="background:#7c3aed; padding:3px 9px; font-size:.72rem;">➕ Điều chuyển</button>` : ''}</div>`;
    if (devTransfers.length) {
      html += '<table class="eq-tbl"><thead><tr><th>Ngày</th><th>Khoa nhận / Hình thức</th><th>Giao / Nhận</th><th>Trạng thái</th><th></th></tr></thead><tbody>'
        + devTransfers.slice(0, 10).map((t) => `<tr>
            <td><b>${dmy(t.ngay_chuyen)}</b></td>
            <td><b>${esc(t.khoa_nhan)}</b> <span style="font-size:.7rem; color:#64748b;">(${esc(t.loai)})</span></td>
            <td style="font-size:.72rem;">${esc([t.nguoi_giao, t.nguoi_nhan].filter(Boolean).join(' → '))}</td>
            <td>${dcStatusBadge(t.trang_thai)}</td>
            <td><button type="button" class="btn-ghost-light" data-vw-dc-pr="${escAttr(t.id)}" style="padding:2px 6px; font-size:.7rem;">🖨️</button></td>
          </tr>`).join('') + '</tbody></table>';
    } else {
      html += '<div style="font-size:.75rem; color:#64748b; padding:6px 4px;">Chưa có lịch sử điều chuyển sang khoa khác.</div>';
    }

    // Lịch sử sửa chữa
    const devRepairs = (state.repairs || []).filter((r) => r.tb_id === d.id);
    html += `<div class="eq-sec-hdr"><span>🛠️ Lịch sử sửa chữa (${devRepairs.length})</span>${canAct ? `<button type="button" class="btn btn-green" data-vw-fix="${escAttr(d.id)}" style="background:#ea580c; padding:3px 9px; font-size:.72rem;">➕ Báo hỏng / Sửa chữa</button>` : ''}</div>`;
    if (devRepairs.length) {
      html += '<table class="eq-tbl"><thead><tr><th>Ngày báo</th><th>Lỗi / Xử lý</th><th>Trạng thái</th><th>Chi phí</th><th></th></tr></thead><tbody>'
        + devRepairs.slice(0, 12).map((r) => `<tr>
            <td><b>${dmy(r.ngay_bao)}</b></td>
            <td>${esc(r.mo_ta_loi)}${r.noi_dung_sua ? `<div style="font-size:.71rem; color:#15803d;">Xử lý: ${esc(r.noi_dung_sua)}</div>` : ''}</td>
            <td>${scStatusBadge(r.trang_thai)}</td>
            <td>${fmtMoney(r.chi_phi) || '—'}</td>
            <td><button type="button" class="btn-ghost-light" data-vw-sc-pr="${escAttr(r.id)}" style="padding:2px 6px; font-size:.7rem;">🖨️</button></td>
          </tr>`).join('') + '</tbody></table>';
    } else {
      html += '<div style="font-size:.75rem; color:#64748b; padding:6px 4px;">Chưa có lịch sử báo hỏng / sửa chữa.</div>';
    }

    // Nhật ký gần đây
    const devLogs = (state.logs || []).filter((r) => r.tb_id === d.id);
    html += `<div class="eq-sec-hdr"><span>📜 Nhật ký thiết bị gần đây (${devLogs.length})</span>${canAct ? `<button type="button" class="btn btn-green" data-vw-log="${escAttr(d.id)}" style="padding:3px 9px; font-size:.72rem;">✅ Ghi nhật ký</button>` : ''}</div>`;
    if (devLogs.length) {
      html += '<table class="eq-tbl"><thead><tr><th>Ngày</th><th>Loại</th><th>KQ</th><th>Người TH</th><th>Ghi chú</th></tr></thead><tbody>'
        + devLogs.slice(0, 15).map((r) => `<tr><td><b>${dmy(r.ngay)}</b></td><td>${esc(r.loai)}</td><td>${esc(r.ket_qua)}</td><td>${esc(r.nguoi_thuc_hien)}</td><td>${esc(r.ghi_chu)}</td></tr>`).join('') + '</tbody></table>';
    } else {
      html += '<div style="font-size:.75rem; color:#64748b; padding:6px 4px;">Chưa có dòng nhật ký nào cho thiết bị này.</div>';
    }
    $('eqViewBody').innerHTML = html;
    renderGroupPanel(d);
    $('eqViewModal').style.display = 'flex';
  }

  // ==================== TAB 4: LỊCH VỆ SINH ====================
  function renderSched() {
    const fmgr = $('eqSchedFilterMgr').value;
    const active = state.list.filter((d) => !isNoVs(d) && d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển' && matchMgrFilter(d.nguoi_phu_trach, fmgr)).slice().sort((a, b) => {
      const ka = a.ngay_vs_tiep || '9999-99-99', kb = b.ngay_vs_tiep || '9999-99-99';
      return ka < kb ? -1 : (ka > kb ? 1 : a.ten.localeCompare(b.ten, 'vi'));
    });
    if (!active.length) {
      $('eqSchedWrap').innerHTML = '<div style="padding:28px; text-align:center; color:#64748b;">Không có thiết bị nào đang hoạt động theo bộ lọc này.</div>';
      syncBulkBtn(); return;
    }
    $('eqSchedWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      ${state.canLog ? '<th style="width:32px; text-align:center;"><input type="checkbox" id="eqChkAll"></th>' : ''}
      <th>Thiết bị &amp; Người quản lý</th><th>Lịch cố định / Chu kỳ</th><th>VS gần nhất</th><th>Hạn kế tiếp</th>
      ${state.canLog ? '<th style="width:80px; text-align:center;">Ký VS</th>' : ''}
    </tr></thead><tbody>` + active.map((d) => {
      const di = dueInfo(d), isDue = di.kind === 'over' || di.kind === 'now';
      const meta = [d.vi_tri ? '📍 ' + esc(d.vi_tri) : '', d.nguoi_phu_trach ? '👤 ' + esc(d.nguoi_phu_trach) : ''].filter(Boolean).join(' · ');
      return `<tr style="${di.kind === 'over' ? 'background:#fff1f2;' : (di.kind === 'now' ? 'background:#fff7ed;' : '')}">
        ${state.canLog ? `<td style="text-align:center;">${canCleanDev(d) ? `<input type="checkbox" class="eq-chk" value="${escAttr(d.id)}" data-due="${isDue ? '1' : '0'}">` : '<span style="color:#cbd5e1;" title="Máy của người khác phụ trách">🔒</span>'}</td>` : ''}
        <td><b>${esc(d.ten)}</b>${d.ma ? ` <span style="color:#64748b;">(${esc(d.ma)})</span>` : ''}${meta ? `<div style="font-size:.7rem; color:#64748b;">${meta}</div>` : ''}</td>
        <td>${d.lich_text ? `<b>${esc(d.lich_text)}</b>` : '—'}${d.chu_ky ? `<div style="font-size:.69rem; color:#64748b;">Chu kỳ ${d.chu_ky} ngày</div>` : ''}</td>
        <td>${d.ngay_vs_cuoi ? dmy(d.ngay_vs_cuoi) : '<span style="color:#94a3b8;">Chưa ghi</span>'}</td>
        <td>${di.html}</td>
        ${state.canLog ? `<td style="text-align:center;">${canCleanDev(d) ? `<div class="eq-acts"><button type="button" class="go" data-vs="${escAttr(d.id)}">✅ VS</button></div>` : '<span style="font-size:.7rem; color:#94a3b8;" title="Chỉ người được phân quản lý mới ký được">🔒</span>'}</td>` : ''}
      </tr>`;
    }).join('') + '</tbody></table>';
    const chkAll = $('eqChkAll');
    if (chkAll) chkAll.addEventListener('change', () => { document.querySelectorAll('#eqSchedWrap .eq-chk').forEach((c) => { c.checked = chkAll.checked; }); syncBulkBtn(); });
    syncBulkBtn();
  }
  function syncBulkBtn() {
    const n = document.querySelectorAll('#eqSchedWrap .eq-chk:checked').length;
    $('eqBulkCnt').textContent = String(n);
    $('eqBulkClean').disabled = n === 0;
  }

  // ==================== TAB 5: NHẬT KÝ THIẾT BỊ ====================
  function getFilteredLogs() {
    const devId = $('eqLogDev').value, loai = $('eqLogLoai').value, fmgr = $('eqLogMgr').value, q = norm($('eqLogSearch').value);
    return (state.logs || []).filter((r) => {
      if (devId && r.tb_id !== devId) return false;
      if (loai && r.loai !== loai) return false;
      if (!matchMgrFilter(r.nguoi_quan_ly, fmgr)) return false;
      if (q && !norm([r.ma, r.ten, r.loai, r.ket_qua, r.nguoi_thuc_hien, r.nguoi_quan_ly, r.ghi_chu].join(' ')).includes(q)) return false;
      return true;
    });
  }
  function renderLogs() {
    const rows = getFilteredLogs();
    if (!rows.length) {
      $('eqLogWrap').innerHTML = '<div style="padding:28px; text-align:center; color:#64748b;">Chưa có dòng nhật ký nào theo bộ lọc này.</div>';
      return;
    }
    $('eqLogWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      <th style="width:92px;">Ngày</th><th>Thiết bị &amp; Người QL</th><th style="width:105px;">Loại</th><th style="width:102px;">Kết quả</th><th>Người thực hiện</th><th>Ghi chú</th><th style="width:48px;"></th>
    </tr></thead><tbody>` + rows.map((r) => {
      const kqCls = r.ket_qua === 'Đạt' ? 'eq-tt-ok' : (r.ket_qua === 'Hư hỏng' ? 'eq-tt-hh' : 'eq-tt-bt');
      const loaiCls = r.loai === 'Báo hỏng' ? 'eq-sc-cho' : (r.loai === 'Sửa chữa' ? 'eq-sc-dang' : (r.loai === 'Điều chuyển' ? 'eq-dc-open' : 'eq-tt-dp'));
      const canDel = state.canManage || (state.canLog && r.tao_boi === loggedUser && r.ngay === state.today);
      return `<tr>
        <td><b>${dmy(r.ngay)}</b></td>
        <td><b>${esc(r.ten)}</b>${r.ma ? ` <span style="color:#64748b;">(${esc(r.ma)})</span>` : ''}${r.nguoi_quan_ly ? `<div style="font-size:.69rem; color:#64748b;">👤 QL: ${esc(r.nguoi_quan_ly)}</div>` : ''}</td>
        <td><span class="eq-badge ${loaiCls}">${esc(r.loai)}</span></td>
        <td><span class="eq-badge ${kqCls}">${esc(r.ket_qua)}</span></td>
        <td>${esc(r.nguoi_thuc_hien)}</td>
        <td>${esc(r.ghi_chu)}</td>
        <td style="text-align:center;">${canDel ? `<div class="eq-acts"><button type="button" class="del" data-del-log="${escAttr(r.id)}" title="Xóa dòng nhật ký">🗑️</button></div>` : ''}</td>
      </tr>`;
    }).join('') + '</tbody></table>';
  }

  function syncUiAuth() {
    ['eqBtnAdd', 'eqBtnImport', 'eqBtnSample', 'eqBtnFields', 'eqBtnAssignMgr', 'eqBtnAssignTua', 'eqBtnNoCheckin', 'eqBtnNeedCheckin', 'eqBtnGroup', 'eqBtnGroupCfg', 'eqBtnNoVs', 'eqBtnNeedVs', 'eqBtnAutoAssign'].forEach((id) => { const el = $(id); if (el) el.style.display = state.canManage ? '' : 'none'; });
    $('eqMaintCfgBox').style.display = state.canManage ? '' : 'none';
    ['eqBulkClean', 'eqSelDue', 'eqScBtnAdd', 'eqDcBtnAdd', 'eqLogBtnNew', 'eqBtnBatchDc', 'eqBtnBatchFix', 'eqKkBtnNew', 'eqKkBtnCam', 'eqKkQuickGo'].forEach((id) => { const el = $(id); if (el) el.style.display = state.canLog ? '' : 'none'; });
  }

  async function loadAll(thangLog) {
    say('⏳ Đang tải dữ liệu trang thiết bị...');
    const params = { user: loggedUser || '', token: loggedToken || '' };
    if (thangLog) params.thang = thangLog;
    const r = await apiFetch('POST', 'tb_list', params);
    if (!r || !r.success) { say('⚠️ ' + ((r && r.message) || 'Không tải được dữ liệu máy móc.'), true); return; }
    state.list = r.list || []; state.logs = r.logs || []; state.repairs = r.repairs || []; state.transfers = r.transfers || []; state.inventories = r.inventories || []; state.dailyChecks = (r.dailyChecks && typeof r.dailyChecks === 'object') ? r.dailyChecks : {}; state.dailyCheckDate = r.dailyCheckDate || r.today || todayStr(); state.weeklyChecks = (r.weeklyChecks && typeof r.weeklyChecks === 'object') ? r.weeklyChecks : {}; state.weekRange = r.weekRange || null; state.todayDutyStaff = Array.isArray(r.todayDutyStaff) ? r.todayDutyStaff : []; state.amIOnDutyToday = !!r.amIOnDutyToday; state.weekLeaveByNorm = (r.weekLeaveByNorm && typeof r.weekLeaveByNorm === 'object') ? r.weekLeaveByNorm : {}; state.checkSummary = r.checkSummary || null; state.photoStorage = r.photoStorage || 'd1_temp';
    state.minGap = Number(r.minGap) || 0;
    state.clockOffset = (stampMs(r.serverNow) || 0) - Date.now();
    if ($('eqBtnGap')) {
      $('eqBtnGap').style.display = r.isAdmin ? '' : 'none';
      $('eqBtnGap').textContent = state.minGap ? `⏱️ Check-out sau ≥ ${state.minGap} phút` : '⏱️ Giãn cách check-out';
    }
    state.tuaDeadline = r.tuaDeadline || '18:00';
    if ($('eqBtnTuaTime')) {
      $('eqBtnTuaTime').style.display = r.isAdmin ? '' : 'none';
      $('eqBtnTuaTime').textContent = `⏰ Nhắc Tua: ${state.tuaDeadline}`;
    }
    state.tuaPopupEnabled = r.tuaPopupEnabled !== false;
    if ($('eqBtnTuaPopup')) {
      $('eqBtnTuaPopup').style.display = r.isAdmin ? '' : 'none';
      $('eqBtnTuaPopup').textContent = state.tuaPopupEnabled ? '🔔 Popup Tua: Bật' : '🔕 Popup Tua: Tắt';
      $('eqBtnTuaPopup').style.background = state.tuaPopupEnabled ? '#0f766e' : '#64748b';
    }
    state.customFields = Array.isArray(r.customFields) ? r.customFields : DEF_FIELDS.slice();
    state.maintTitle = r.maintTitle || ''; state.maintNote = r.maintNote || '';
    if (r.lastAutoAssign) { state.lastAutoAssign = r.lastAutoAssign; try { localStorage.setItem('tb_auto_assign_last_v1', JSON.stringify(r.lastAutoAssign)); } catch (e) {} } else if (!state.lastAutoAssign) { try { state.lastAutoAssign = JSON.parse(localStorage.getItem('tb_auto_assign_last_v1') || 'null'); } catch (e) {} }
    state.today = r.today || todayStr();
    state.isAdmin = !!r.isAdmin; state.canManage = !!r.canManage; state.canLog = !!r.canLog; state.actorName = r.actorName || ''; state.myStaffName = r.myStaffName || ''; state.myUser = r.myUser || '';
    $('eqMaintTitle').value = state.maintTitle;
    loadGroupInfo();
    $('eqMaintNote').value = state.maintNote;
    const curDev = $('eqLogDev').value;
    $('eqLogDev').innerHTML = '<option value="">Tất cả thiết bị</option>' + state.list.map((d) => `<option value="${escAttr(d.id)}">${esc(d.ten)}${d.ma ? ' (' + esc(d.ma) + ')' : ''}</option>`).join('');
    if (curDev) $('eqLogDev').value = curDev;
    fillStaffDatalist(); fillManagerSelects(); syncUiAuth();
    renderChips(); renderList(); renderRepairs(); renderRepairStats(); renderTransfers(); renderSched(); renderInventory(); renderLogs();
    say('');
    if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
    if (typeof checkReminders === 'function') checkReminders(false);
  }
  window.eqOpenAlert = async function (kind) {
    $('eqModal').style.display = 'flex';
    await loadAll();
    if (kind === 'kd_exp' || kind === 'kd_soon' || kind === 'kd') {
      showTab('list');
      $('eqSearch').value = ''; $('eqFilterTT').value = ''; $('eqFilterMgr').value = '';
      $('eqFilterDue').value = 'kd_warn';
      renderList();
    } else if (kind === 'vs_over' || kind === 'vs_today') {
      showTab('sched');
      $('eqSchedFilterMgr').value = '';
      renderSched();
    } else if (kind === 'dc_over') {
      showTab('transfer');
      $('eqDcSearch').value = ''; $('eqDcFilterKhoa').value = ''; $('eqDcFilterLoai').value = '';
      $('eqDcFilterTT').value = 'overdue';
      renderTransfers();
    } else if (kind === 'tua_pending' || kind === 'week_pending' || kind === 'my_week_pending') {
      showTab('list');
      $('eqSearch').value = ''; $('eqFilterTT').value = ''; $('eqFilterMgr').value = ''; $('eqFilterDue').value = '';
      if (kind === 'my_week_pending' && state.myStaffName && $('eqFilterMgr')) {
        const myK = norm(state.myStaffName);
        const opt = [...$('eqFilterMgr').options].find((o) => o.value === myK);
        if (opt) $('eqFilterMgr').value = myK;
      }
      if ($('eqFilterDaily')) $('eqFilterDaily').value = kind === 'my_week_pending' ? 'week_pending' : kind;
      renderList();
    } else if (kind === 'drug_exp' || kind === 'drug_urgent' || kind === 'drug_near' || kind === 'drug_low' || kind === 'tutruc') {
      showTab('tutruc');
      if (typeof ttSetSubTab === 'function') ttSetSubTab('drugs');
      if ($('eqTtFilterExp')) $('eqTtFilterExp').value = kind === 'drug_exp' ? 'expired' : (kind === 'drug_urgent' ? 'urgent' : (kind === 'drug_low' ? 'low' : 'warn_all'));
      if (typeof loadTuTrucData === 'function') await loadTuTrucData();
    } else {
      showTab('list');
    }
  };

  function showTab(t) {
    if (state.tab === 'inv' && t !== 'inv' && typeof stopKkCamera === 'function') stopKkCamera();
    state.tab = t;
    document.querySelectorAll('#eqTabs .eq-tab').forEach((b) => b.classList.toggle('active', b.dataset.t === t));
    ['list', 'repair', 'transfer', 'sched', 'inv', 'tutruc', 'chkrep', 'log'].forEach((k) => { const p = $('eqPane_' + k); if (p) p.style.display = k === t ? 'flex' : 'none'; });
    if (t === 'repair' && state.repairView === 'stats') renderRepairStats();
    if (t === 'inv') renderInventory();
    if (t === 'tutruc' && typeof ensureTuTrucLoaded === 'function') ensureTuTrucLoaded();
    if (t === 'chkrep' && typeof ensureCheckReportLoaded === 'function') ensureCheckReportLoaded();
  }
  function openModal() { $('eqModal').style.display = 'flex'; loadAll(); if (typeof loadTuTrucBadgeQuiet === 'function') loadTuTrucBadgeQuiet(); }
  window.openEqTab = async function (tab, opts) {
    const t = ['list', 'repair', 'transfer', 'sched', 'inv', 'tutruc', 'chkrep', 'log'].includes(tab) ? tab : 'list';
    $('eqModal').style.display = 'flex';
    if (t === 'repair' && opts && (opts.repairView === 'stats' || opts.repairView === 'tickets')) {
      state.repairView = opts.repairView;
      document.querySelectorAll('#eqRepairSubTabs .eq-rtab').forEach((b) => b.classList.toggle('active', b.dataset.rv === state.repairView));
      if ($('eqRepairTicketsBox')) $('eqRepairTicketsBox').style.display = state.repairView === 'tickets' ? 'flex' : 'none';
      if ($('eqRepairStatsBox')) $('eqRepairStatsBox').style.display = state.repairView === 'stats' ? 'flex' : 'none';
    }
    showTab(t);
    await loadAll();
    showTab(t);
    if (t === 'tutruc' && typeof loadTuTrucData === 'function') loadTuTrucData();
    if (t === 'chkrep' && typeof loadCheckReport === 'function') loadCheckReport();
  };

  function openDevForm(dev) {
    fillStaffDatalist();
    $('eqFormTitle').textContent = dev ? '✏️ Sửa thông tin thiết bị' : '➕ Thêm thiết bị mới';
    $('eqFId').value = dev ? dev.id : '';
    $('eqFMa').value = dev ? dev.ma : '';
    $('eqFTen').value = dev ? dev.ten : '';
    $('eqFModel').value = dev ? dev.model : '';
    $('eqFSerial').value = dev ? dev.serial : '';
    $('eqFViTri').value = dev ? dev.vi_tri : '';
    $('eqFTinhTrang').value = dev ? dev.tinh_trang : 'Hoạt động';
    $('eqFChuKy').value = dev ? String(dev.chu_ky) : '7';
    $('eqFLichText').value = dev ? dev.lich_text : '';
    $('eqFCuoi').value = dev ? dev.ngay_vs_cuoi : '';
    $('eqFTiep').value = dev ? dev.ngay_vs_tiep : '';
    $('eqFPhuTrach').value = dev ? dev.nguoi_phu_trach : '';
    if ($('eqFAssignMode')) $('eqFAssignMode').value = (dev && isTuaTrucDev(dev)) ? 'tua_truc' : 'person';
    $('eqFGhiChu').value = dev ? dev.ghi_chu : '';
    if ($('eqFNhom')) $('eqFNhom').value = groupOf(dev);
    if ($('eqFPhuKien')) $('eqFPhuKien').value = (dev && dev.extra && dev.extra._phu_kien) || '';
    fillGroupList();
    if ($('eqFNoVs')) $('eqFNoVs').checked = isNoVs(dev);
    if ($('eqFNoCheckin')) $('eqFNoCheckin').checked = !!(dev && dev.extra && dev.extra._no_checkin === '1');
    const cf = state.customFields || [], ex = (dev && dev.extra) || {};
    $('eqFExtraSec').style.display = cf.length ? '' : 'none';
    $('eqFExtraGrid').innerHTML = cf.map((f) => {
      const val = ex[f.key] !== undefined ? String(ex[f.key]) : '';
      if (f.type === 'select' && Array.isArray(f.options) && f.options.length) {
        const opts = [''].concat(f.options); if (val && !opts.includes(val)) opts.push(val);
        return `<label>${esc(f.label)}<select class="eq-ex-in" data-k="${escAttr(f.key)}">${opts.map((o) => `<option value="${escAttr(o)}"${o === val ? ' selected' : ''}>${o ? esc(o) : '— Chọn —'}</option>`).join('')}</select></label>`;
      }
      const itype = f.type === 'date' ? 'date' : (f.type === 'number' ? 'number' : 'text');
      return `<label>${esc(f.label)}<input type="${itype}" class="eq-ex-in" data-k="${escAttr(f.key)}" value="${escAttr(val)}" step="any"></label>`;
    }).join('');
    say('', false, 'eqFMsg'); $('eqFormModal').style.display = 'flex'; $('eqFTen').focus();
  }

  function renderFieldsEditor() {
    if (!editFields.length) {
      $('eqFieldsList').innerHTML = '<div style="padding:18px; text-align:center; color:#64748b;">Chưa có trường mở rộng nào (chỉ dùng 11 cột cơ bản).</div>';
      return;
    }
    $('eqFieldsList').innerHTML = editFields.map((f, i) => `
      <div class="eq-f-row" data-i="${i}">
        <input type="text" class="ef-lbl" value="${escAttr(f.label)}" placeholder="Tên cột">
        <select class="ef-type">
          <option value="text"${f.type === 'text' ? ' selected' : ''}>Chữ</option>
          <option value="number"${f.type === 'number' ? ' selected' : ''}>Số</option>
          <option value="date"${f.type === 'date' ? ' selected' : ''}>Ngày</option>
          <option value="select"${f.type === 'select' ? ' selected' : ''}>Danh sách</option>
        </select>
        <input type="text" class="ef-opts" value="${escAttr((f.options || []).join(', '))}" placeholder="Vd: Nhóm A, Nhóm B" style="${f.type === 'select' ? '' : 'opacity:.45;'}" ${f.type === 'select' ? '' : 'disabled'}>
        <label style="display:flex; align-items:center; justify-content:center; gap:4px; font-size:.74rem; cursor:pointer;"><input type="checkbox" class="ef-show"${f.show ? ' checked' : ''} style="width:auto;"> Hiện</label>
        <div class="eq-acts" style="justify-content:center;">
          <button type="button" data-mv="-1"${i === 0 ? ' disabled' : ''}>▲</button>
          <button type="button" data-mv="1"${i === editFields.length - 1 ? ' disabled' : ''}>▼</button>
          <button type="button" class="del" data-rm="1">✕</button>
        </div>
      </div>`).join('');
  }
  function syncEditFieldsFromDom() {
    document.querySelectorAll('#eqFieldsList .eq-f-row').forEach((row) => {
      const i = +row.dataset.i; if (!editFields[i]) return;
      editFields[i].label = row.querySelector('.ef-lbl').value.trim();
      editFields[i].type = row.querySelector('.ef-type').value;
      editFields[i].options = row.querySelector('.ef-opts').value.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
      editFields[i].show = row.querySelector('.ef-show').checked;
    });
  }

  function openLogForm(ids, presetLoai) {
    pickedLogIds = (ids || []).slice();
    fillStaffDatalist();
    const pickWrap = $('eqLPickDevWrap'), pickSel = $('eqLPickDev');
    if (!pickedLogIds.length) {
      pickSel.innerHTML = '<option value="">— Chọn thiết bị —</option>' + state.list.filter(canCleanDev).map((d) =>
        `<option value="${escAttr(d.id)}">${esc(d.ten)}${d.ma ? ' (' + esc(d.ma) + ')' : ''}${d.nguoi_phu_trach ? ' · QL: ' + esc(d.nguoi_phu_trach) : ''}</option>`
      ).join('');
      if ($('eqLogDev').value) pickSel.value = $('eqLogDev').value;
      pickWrap.style.display = ''; $('eqLTarget').style.display = 'none';
    } else {
      const devs = pickedLogIds.map((id) => state.list.find((d) => d.id === id)).filter(Boolean);
      if (!devs.length) return;
      pickWrap.style.display = 'none'; $('eqLTarget').style.display = '';
      $('eqLTarget').innerHTML = devs.length === 1
        ? `🩺 ${esc(devs[0].ten)}${devs[0].ma ? ' (' + esc(devs[0].ma) + ')' : ''}${devs[0].nguoi_phu_trach ? ' · 👤 QL: ' + esc(devs[0].nguoi_phu_trach) : ''}`
        : `🩺 Xác nhận hàng loạt cho <b>${devs.length} thiết bị</b>: ${devs.slice(0, 4).map((d) => esc(d.ten)).join(', ')}${devs.length > 4 ? '…' : ''}`;
    }
    $('eqLNgay').value = state.today || todayStr();
    $('eqLLoai').value = presetLoai || 'Vệ sinh'; $('eqLKq').value = 'Đạt'; $('eqLNote').value = ''; $('eqLUpdTT').checked = true;
    if (!$('eqLNguoi').value || $('eqLNguoi').value === loggedUser) $('eqLNguoi').value = state.actorName || loggedUser || '';
    // Làm thay máy của người khác: khóa ô người thực hiện đúng tên đang đăng nhập
  const lamThay = pickedLogIds.some((id) => !canActOnDev(state.list.find((d) => d.id === id)));
  if (lamThay) $('eqLNguoi').value = state.actorName || loggedUser || '';
  $('eqLNguoi').readOnly = lamThay;
  say('', false, 'eqLMsg'); $('eqLogModal').style.display = 'flex';
  }

  // ---- Xuất Excel ----
  function downloadSampleExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel chưa tải xong.'); return; }
    const cf = state.customFields || [];
    const headers = ['Mã máy', 'Tên thiết bị', 'Model', 'Serial', 'Vị trí', 'Tình trạng', 'Chu kỳ (ngày)', 'Lịch vệ sinh', 'Ngày VS cuối', 'Người quản lý', 'Ghi chú'].concat(cf.map((f) => f.label));
    const sampleExtra = (rowMap) => cf.map((f) => (f.key in rowMap ? rowMap[f.key] : ''));
    const sample = [
      ['MT-01', 'Máy thở Bennett 840', 'Puritan Bennett 840', 'PB840-001', 'Phòng Cấp cứu - G1', 'Hoạt động', 7, 'Thứ 2, Thứ 5', state.today, 'Nguyễn Văn A', 'Thay lọc vi khuẩn định kỳ'].concat(sampleExtra({ nhom_tb: 'Hồi sức', hang_sx: 'Medtronic', nuoc_sx: 'Mỹ', nam_sx: 2022, nam_sd: 2023, dvt: 'Máy', so_luong: 1 })),
      ['MON-01', 'Monitor theo dõi 5 thông số', 'BSM-3562', 'NK-2025-11', 'Phòng Cấp cứu - G2', 'Hoạt động', 7, 'Chủ nhật hằng tuần', state.today, 'Trần Thị B', 'Lau dây SpO2, đo huyết áp'].concat(sampleExtra({ nhom_tb: 'Theo dõi', hang_sx: 'Nihon Kohden', nuoc_sx: 'Nhật Bản', nam_sx: 2024, nam_sd: 2024, dvt: 'Máy', so_luong: 1 })),
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample]);
    ws['!cols'] = [{ wch: 11 }, { wch: 28 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 26 }].concat(cf.map(() => ({ wch: 18 })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'DanhSachMay'); XLSX.writeFile(wb, 'Mau_Danh_Sach_May_Moc.xlsx');
  }
  function exportDevsExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel chưa tải xong.'); return; }
    const cf = state.customFields || [];
    const list = getFilteredList().slice().sort((a, b) => (a.nguoi_phu_trach || 'zzz').localeCompare(b.nguoi_phu_trach || 'zzz', 'vi') || a.ten.localeCompare(b.ten, 'vi'));
    const headers = ['STT', 'Người quản lý', 'Mã máy', 'Tên thiết bị', 'Model', 'Serial', 'Vị trí', 'Tình trạng', 'Chu kỳ (ngày)', 'Lịch vệ sinh', 'Ngày VS cuối', 'Hạn VS kế tiếp', 'Ghi chú'].concat(cf.map((f) => f.label));
    const rows = list.map((d, i) => [i + 1, d.nguoi_phu_trach || 'Chưa phân', d.ma, d.ten, d.model, d.serial, d.vi_tri, d.tinh_trang, d.chu_ky, d.lich_text, dmy(d.ngay_vs_cuoi), dmy(d.ngay_vs_tiep), d.ghi_chu].concat(cf.map((f) => { const v = (d.extra || {})[f.key]; return f.type === 'date' ? dmy(v) : (v ?? ''); })));
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 20 }, { wch: 11 }, { wch: 28 }, { wch: 20 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 20 }, { wch: 13 }, { wch: 13 }, { wch: 24 }].concat(cf.map(() => ({ wch: 18 })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'MayMoc'); XLSX.writeFile(wb, `DanhSachMayMoc_${todayStr()}.xlsx`);
  }
  function exportRepairsExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel chưa tải xong.'); return; }
    const list = getFilteredRepairs();
    const headers = ['STT', 'Ngày báo', 'Mã máy', 'Tên thiết bị', 'Người quản lý', 'Người báo', 'Mức độ', 'Mô tả lỗi', 'Trạng thái', 'Đơn vị sửa', 'Ngày gửi', 'Ngày xong', 'Nội dung sửa / Linh kiện', 'Chi phí (VNĐ)', 'Người nghiệm thu', 'Ghi chú'];
    const rows = list.map((r, i) => [i + 1, dmy(r.ngay_bao), r.ma, r.ten, r.nguoi_quan_ly, r.nguoi_bao, r.muc_do, r.mo_ta_loi, r.trang_thai, r.don_vi_sua, dmy(r.ngay_gui), dmy(r.ngay_xong), r.noi_dung_sua, Number(r.chi_phi) || 0, r.nguoi_nghiem_thu, r.ghi_chu]);
    rows.push(['', '', '', 'TỔNG CỘNG (' + list.length + ' phiếu)', '', '', '', '', '', '', '', '', '', list.reduce((s, r) => s + (Number(r.chi_phi) || 0), 0), '', '']);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 11 }, { wch: 26 }, { wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 28 }, { wch: 15 }, { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 22 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'SuaChuaMay'); XLSX.writeFile(wb, `QuanLySuaChuaMay_${todayStr()}.xlsx`);
  }
  function exportTransfersExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel chưa tải xong.'); return; }
    const list = getFilteredTransfers();
    const headers = ['STT', 'Số phiếu', 'Ngày chuyển', 'Hình thức', 'Khoa nhận', 'Trạng thái', 'Danh sách thiết bị', 'Người giao', 'Người nhận', 'Người ký giao', 'Người ký nhận', 'Lãnh đạo duyệt', 'Dự kiến trả', 'Ngày thu hồi', 'Lý do', 'Ghi chú'];
    const rows = list.map((t, i) => [
      i + 1, t.so_phieu, dmy(t.ngay_chuyen), t.loai, t.khoa_nhan, t.trang_thai,
      (t.items || []).map((x) => `${x.ten}${x.ma ? ' (' + x.ma + ')' : ''}${x.so_luong > 1 ? ' x' + x.so_luong : ''}`).join('; '),
      t.nguoi_giao, t.nguoi_nhan, t.nguoi_ky_giao, t.nguoi_ky_nhan, t.nguoi_duyet,
      dmy(t.ngay_du_kien_tra), dmy(t.ngay_tra), t.ly_do, t.ghi_chu,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 36 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 26 }, { wch: 22 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'DieuChuyenMay'); XLSX.writeFile(wb, `DieuChuyenThietBi_${todayStr()}.xlsx`);
  }
  function exportLogsExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel chưa tải xong.'); return; }
    const list = getFilteredLogs();
    const headers = ['STT', 'Ngày', 'Mã máy', 'Tên thiết bị', 'Người quản lý', 'Loại công việc', 'Kết quả', 'Người thực hiện', 'Ghi chú', 'Ghi lúc'];
    const rows = list.map((r, i) => [i + 1, dmy(r.ngay), r.ma, r.ten, r.nguoi_quan_ly || '', r.loai, r.ket_qua, r.nguoi_thuc_hien, r.ghi_chu, r.tao_luc]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 11 }, { wch: 28 }, { wch: 18 }, { wch: 14 }, { wch: 13 }, { wch: 20 }, { wch: 30 }, { wch: 18 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'NhatKyThietBi'); XLSX.writeFile(wb, `NhatKyThietBi_${todayStr()}.xlsx`);
  }

  // ---- Parse Excel linh hoạt ----
  function excelDateStr(v) {
    if (v === null || v === undefined || v === '') return '';
    if (v instanceof Date && !isNaN(v.getTime())) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    if (typeof v === 'number' && v > 20000 && v < 80000) { const dt = new Date(Math.round((v - 25569) * 86400 * 1000)); return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`; }
    const s = String(v).trim();
    const m1 = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m1) return `${m1[1]}-${pad(+m1[2])}-${pad(+m1[3])}`;
    const m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m2) return `${m2[3]}-${pad(+m2[2])}-${pad(+m2[1])}`;
    return '';
  }
  function mapCoreCol(h) {
    const n = norm(h); if (!n) return '';
    if (/^(stt|tt|sott|no)$/.test(n)) return '_skip';
    if (/^(ma|mamay|mathietbi|mats|mataisan|code|kyhieu)$/.test(n) || (n.includes('ma') && (n.includes('may') || n.includes('thietbi')))) return 'ma';
    if (n.includes('tenthietbi') || n.includes('tenmay') || n.includes('tentaisan') || /^(ten|thietbi|may|maymoc|name|hangmuc)$/.test(n)) return 'ten';
    if (n === 'model' || n === 'modelhang' || n.includes('kymahieu') || n.includes('chungloai')) return 'model';
    if (n.includes('serial') || n.includes('somay') || n === 'sn' || n === 'soserie') return 'serial';
    if (n.includes('vitri') || n.includes('phong') || n.includes('buong') || n.includes('giuong') || n.includes('khuvuc') || n.includes('noisu')) return 'vi_tri';
    if (n.includes('tinhtrang') || n.includes('trangthai') || n.includes('hientrang') || n === 'status') return 'tinh_trang';
    if (n.includes('chuky') || n.includes('dinhky') || n === 'songay') return 'chu_ky';
    if (n.includes('lich') || n.includes('thoigianvs') || n === 'ngayvs') return 'lich_text';
    if (n.includes('vscuoi') || n.includes('vesinhcuoi') || n.includes('ngaycuoi') || n.includes('lancuoi') || n.includes('ngaythuchien')) return 'ngay_vs_cuoi';
    if (n.includes('vstiep') || n.includes('vesinhtiep') || n.includes('hantiep') || n.includes('ketiep') || n.includes('ngaytiep')) return 'ngay_vs_tiep';
    if (n.includes('phutrach') || n.includes('nguoiquanly') || n.includes('nguoiql') || n.includes('quanly') || n.includes('nguoipt')) return 'nguoi_phu_trach';
    if (n.includes('ghichu') || n === 'note' || n === 'mota') return 'ghi_chu';
    return '';
  }
  function guessFieldType(label) {
    const n = norm(label);
    if (n.includes('ngay') || n.includes('han') || n.includes('date')) return 'date';
    if (n.includes('soluong') || n.includes('namsx') || n.includes('namsudung') || n.includes('namsd') || n.includes('nguyengia') || n.includes('gia') || n === 'nam') return 'number';
    return 'text';
  }
  function parseSheetToItems(sheetName) {
    impItems = []; impNewFields = [];
    if (!impWb || !impWb.Sheets[sheetName]) return;
    const matrix = XLSX.utils.sheet_to_json(impWb.Sheets[sheetName], { header: 1, defval: '' });
    let hdrIdx = -1, coreMap = {};
    for (let r = 0; r < Math.min(12, matrix.length); r++) {
      const m = {}; (matrix[r] || []).forEach((cell, ci) => { const k = mapCoreCol(cell); if (k && k !== '_skip' && !(k in m)) m[k] = ci; });
      if ('ten' in m && Object.keys(m).length >= 2) { hdrIdx = r; coreMap = m; break; }
    }
    if (hdrIdx < 0) {
      for (let r = 0; r < Math.min(12, matrix.length); r++) {
        const m = {}; (matrix[r] || []).forEach((cell, ci) => { const k = mapCoreCol(cell); if (k && k !== '_skip' && !(k in m)) m[k] = ci; });
        if ('ten' in m) { hdrIdx = r; coreMap = m; break; }
      }
    }
    if (hdrIdx < 0) { $('eqImpInfo').innerHTML = '<span style="color:#dc2626;">⚠️ Không nhận diện được cột <b>Tên thiết bị</b>.</span>'; $('eqImpPreview').innerHTML = ''; $('eqImpRun').disabled = true; return; }
    const coreIdxSet = new Set(Object.values(coreMap)), existingCf = state.customFields || [], usedKeys = new Set(existingCf.map((f) => f.key)), extraCols = [];
    (matrix[hdrIdx] || []).forEach((cell, ci) => {
      if (coreIdxSet.has(ci)) return;
      const lbl = String(cell || '').replace(/\s+/g, ' ').trim(); if (!lbl || mapCoreCol(lbl) === '_skip') return;
      const nl = norm(lbl), found = existingCf.find((f) => norm(f.label) === nl || norm(f.key) === nl);
      if (found) extraCols.push({ ci, key: found.key, label: found.label, type: found.type, isNew: false });
      else { const key = slugKey(lbl, usedKeys), type = guessFieldType(lbl), nf = { ci, key, label: lbl.slice(0, 60), type, show: false, isNew: true }; extraCols.push(nf); impNewFields.push({ key: nf.key, label: nf.label, type: nf.type, show: false }); }
    });
    const get = (row, k) => (k in coreMap ? row[coreMap[k]] : ''), keepNew = $('eqImpAutoCols').checked;
    for (let r = hdrIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [], ten = String(get(row, 'ten') || '').replace(/\s+/g, ' ').trim();
      if (!ten) continue;
      const extra = {};
      extraCols.forEach((ec) => {
        if (ec.isNew && !keepNew) return;
        const rawV = row[ec.ci]; if (rawV === null || rawV === undefined || String(rawV).trim() === '') return;
        extra[ec.key] = ec.type === 'date' ? (excelDateStr(rawV) || String(rawV).trim()) : String(rawV).trim();
      });
      impItems.push({
        ma: String(get(row, 'ma') || '').trim(), ten, model: String(get(row, 'model') || '').trim(), serial: String(get(row, 'serial') || '').trim(),
        vi_tri: String(get(row, 'vi_tri') || '').trim(), tinh_trang: String(get(row, 'tinh_trang') || '').trim(), chu_ky: get(row, 'chu_ky'),
        lich_text: String(get(row, 'lich_text') || '').trim(), ngay_vs_cuoi: excelDateStr(get(row, 'ngay_vs_cuoi')), ngay_vs_tiep: excelDateStr(get(row, 'ngay_vs_tiep')),
        nguoi_phu_trach: String(get(row, 'nguoi_phu_trach') || '').trim(), ghi_chu: String(get(row, 'ghi_chu') || '').trim(), extra,
      });
    }
    const activeExtra = extraCols.filter((ec) => !ec.isNew || keepNew);
    $('eqImpInfo').innerHTML = `✅ Đọc được <b>${impItems.length} thiết bị</b> từ sheet "<b>${esc(sheetName)}</b>" (${activeExtra.length} cột mở rộng).`;
    $('eqImpPreview').innerHTML = impItems.length
      ? `<table class="eq-tbl"><thead><tr><th>#</th><th>Mã</th><th>Tên thiết bị</th><th>Người quản lý</th><th>Vị trí</th><th>Tình trạng</th></tr></thead><tbody>` +
        impItems.slice(0, 15).map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.ma)}</td><td><b>${esc(x.ten)}</b></td><td>${esc(x.nguoi_phu_trach)}</td><td>${esc(x.vi_tri)}</td><td>${esc(x.tinh_trang || 'Hoạt động')}</td></tr>`).join('') + '</tbody></table>'
      : '<div style="padding:18px; text-align:center; color:#64748b;">Không có dòng dữ liệu nào.</div>';
    $('eqImpRun').disabled = impItems.length === 0;
  }

  // ==================== EVENTS ====================
  $('btnShowThietBi')?.addEventListener('click', openModal);
  $('eqClose')?.addEventListener('click', () => { if (typeof stopKkCamera === 'function') stopKkCamera(); $('eqModal').style.display = 'none'; });
  $('eqViewClose')?.addEventListener('click', () => { viewingDevId = ''; $('eqViewModal').style.display = 'none'; syncQrShortcutHome(); });
  $('eqBtnReload')?.addEventListener('click', () => loadAll());
  document.querySelectorAll('#eqTabs .eq-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.t)));
  ['eqSearch', 'eqFilterMgr', 'eqFilterTT', 'eqFilterDue', 'eqFilterDaily'].forEach((id) => $(id)?.addEventListener(id === 'eqSearch' ? 'input' : 'change', renderList));
  $('eqToggleGroupMgr')?.addEventListener('click', () => { state.groupByMgr = !state.groupByMgr; renderList(); });
  ['eqScSearch', 'eqScFilterMgr', 'eqScFilterTT', 'eqScFilterMD'].forEach((id) => $(id)?.addEventListener(id === 'eqScSearch' ? 'input' : 'change', renderRepairs));
  ['eqDcSearch', 'eqDcFilterKhoa', 'eqDcFilterTT', 'eqDcFilterLoai'].forEach((id) => $(id)?.addEventListener(id === 'eqDcSearch' ? 'input' : 'change', renderTransfers));
  $('eqSchedFilterMgr')?.addEventListener('change', renderSched);
  ['eqLogMgr', 'eqLogDev', 'eqLogLoai', 'eqLogSearch'].forEach((id) => $(id)?.addEventListener(id === 'eqLogSearch' ? 'input' : 'change', renderLogs));

  $('eqChips')?.addEventListener('click', (e) => {
    const ch = e.target.closest('.eq-chip'); if (!ch) return;
    const f = ch.dataset.f;
    if (f === 'repair') { showTab('repair'); $('eqScFilterTT').value = 'open'; renderRepairs(); return; }
    if (f === 'transfer') { showTab('transfer'); $('eqDcFilterTT').value = ''; renderTransfers(); return; }
    if (f === 'dc_over') { showTab('transfer'); $('eqDcFilterTT').value = 'overdue'; renderTransfers(); return; }
    showTab('list'); $('eqSearch').value = ''; $('eqFilterTT').value = ''; $('eqFilterDue').value = ''; $('eqFilterMgr').value = ''; if ($('eqFilterDaily')) $('eqFilterDaily').value = '';
    if (f === 'mgrs') state.groupByMgr = true;
    else if (f === 'ok') $('eqFilterTT').value = 'Hoạt động';
    else if (f === 'bad') $('eqFilterTT').value = 'Hư hỏng';
    else if (f === 'due') $('eqFilterDue').value = 'due';
    else if (f === 'soon') $('eqFilterDue').value = 'soon';
    else if (f === 'kd_warn') $('eqFilterDue').value = 'kd_warn';
    else if (f === 'tua_pending' && $('eqFilterDaily')) $('eqFilterDaily').value = 'tua_pending';
    else if (f === 'week_inprog' && $('eqFilterDaily')) $('eqFilterDaily').value = 'week_inprog';
    else if (f === 'week_pending' && $('eqFilterDaily')) $('eqFilterDaily').value = 'week_pending';
    else if (f === 'exempt' && $('eqFilterDaily')) $('eqFilterDaily').value = 'exempt';
    else if (f === 'daily_checked' && $('eqFilterDaily')) $('eqFilterDaily').value = 'checked';
    else if (f === 'daily_unchecked' && $('eqFilterDaily')) $('eqFilterDaily').value = 'unchecked';
    renderList();
  });

  $('eqScKpis')?.addEventListener('click', (e) => { const k = e.target.closest('[data-sctt]'); if (!k) return; $('eqScFilterTT').value = k.dataset.sctt; renderRepairs(); });
  $('eqDcKpis')?.addEventListener('click', (e) => { const k = e.target.closest('[data-dctt]'); if (!k) return; $('eqDcFilterTT').value = k.dataset.dctt; renderTransfers(); });

  $('eqBtnAdd')?.addEventListener('click', () => openDevForm(null));
  $('eqBtnSample')?.addEventListener('click', downloadSampleExcel);
  $('eqImpSample2')?.addEventListener('click', downloadSampleExcel);
  $('eqBtnExport')?.addEventListener('click', exportDevsExcel);
  $('eqScBtnExport')?.addEventListener('click', exportRepairsExcel);
  $('eqDcBtnExport')?.addEventListener('click', exportTransfersExcel);
  $('eqLogExport')?.addEventListener('click', exportLogsExcel);
  $('eqScBtnAdd')?.addEventListener('click', () => openRepairModal(null, [], false));
  $('eqDcBtnAdd')?.addEventListener('click', () => openTransferModal(null, []));
  $('eqLogBtnNew')?.addEventListener('click', () => openLogForm([]));

  // Batch actions from Tab 1
  const getCheckedListIds = () => [...document.querySelectorAll('#eqListWrap .eq-list-chk:checked')].map((c) => c.value);
  $('eqBtnAssignMgr')?.addEventListener('click', () => { const ids = getCheckedListIds(); if (ids.length) openAssignModal(ids); });
  $('eqBtnAssignTua')?.addEventListener('click', async function () {
    const ids = getCheckedListIds();
    if (!ids.length) return;
    if (!confirm(`Phân công ${ids.length} thiết bị đã chọn cho "Tua trực" (check-in đầu ca hàng ngày)?`)) return;
    this.disabled = true;
    const r = await apiFetch('POST', 'tb_assign_manager', { tb_ids: JSON.stringify(ids), nguoi_phu_trach: 'Tua trực', assign_mode: 'tua_truc', user: loggedUser, token: loggedToken });
    this.disabled = false;
    if (r && r.success) { say('✅ ' + r.message); loadAll(); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu phân công Tua trực thất bại.'), true);
  });
  [['eqBtnNoCheckin', '1', 'Đánh dấu KHÔNG cần check-in đầu ca cho'], ['eqBtnNeedCheckin', '0', 'Yêu cầu check-in đầu ca lại cho']].forEach(([btn, val, ask]) => {
    $(btn)?.addEventListener('click', async function () {
      const ids = getCheckedListIds();
      if (!ids.length) return say('⚠️ Hãy tích chọn máy trước.', true);
      if (!confirm(`${ask} ${ids.length} thiết bị đã chọn?`)) return;
      this.disabled = true;
      const r = await apiFetch('POST', 'tb_assign_manager', { tb_ids: JSON.stringify(ids), no_checkin: val, user: loggedUser, token: loggedToken });
      this.disabled = false;
      if (r && r.success) { say('✅ ' + r.message); loadAll(); }
      else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true);
    });
  });
  [['eqBtnNoVs', '1', 'Đánh dấu KHÔNG cần phân công kiểm tra vệ sinh cho'], ['eqBtnNeedVs', '0', 'Yêu cầu kiểm tra vệ sinh lại cho']].forEach(([btn, val, ask]) => {
    $(btn)?.addEventListener('click', async function () {
      const ids = getCheckedListIds();
      if (!ids.length) return say('⚠️ Hãy tích chọn máy trước.', true);
      if (!confirm(`${ask} ${ids.length} thiết bị đã chọn?`)) return;
      this.disabled = true;
      const r = await apiFetch('POST', 'tb_assign_manager', { tb_ids: JSON.stringify(ids), no_vs: val, user: loggedUser, token: loggedToken });
      this.disabled = false;
      if (r && r.success) { say('✅ ' + r.message); loadAll(); }
      else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true);
    });
  });
  function fillGroupList() {
    const dl = $('eqGroupList');
    if (dl) dl.innerHTML = [...new Set([...groupNames(), 'Khác'])].map((g) => `<option value="${escAttr(g)}"></option>`).join('');
  }
  let pickedGroupIds = [];
  async function saveGroup(nhom) {
    const r = await apiFetch('POST', 'tb_assign_manager', { tb_ids: JSON.stringify(pickedGroupIds), nhom, user: loggedUser, token: loggedToken });
    if (r && r.success) { $('eqGroupModal').style.display = 'none'; say('✅ ' + r.message); loadAll(); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu nhóm thất bại.'), true, 'eqGroupMsg');
  }
  $('eqBtnGroup')?.addEventListener('click', () => {
    pickedGroupIds = getCheckedListIds();
    if (!pickedGroupIds.length) return say('⚠️ Hãy tích chọn máy trước.', true);
    fillGroupList();
    $('eqGroupInfo').textContent = `Đang chọn ${pickedGroupIds.length} thiết bị`;
    $('eqGroupName').value = '';
    say('', false, 'eqGroupMsg');
    $('eqGroupModal').style.display = 'flex';
    $('eqGroupName').focus();
  });
  $('eqGroupSave')?.addEventListener('click', () => {
    const nhom = $('eqGroupName').value.replace(/\s+/g, ' ').trim();
    if (!nhom) return say('⚠️ Nhập tên nhóm.', true, 'eqGroupMsg');
    saveGroup(nhom);
  });
  $('eqGroupRemove')?.addEventListener('click', () => { if (confirm(`Bỏ ${pickedGroupIds.length} thiết bị khỏi nhóm?`)) saveGroup(''); });
  $('eqGroupCancel')?.addEventListener('click', () => { $('eqGroupModal').style.display = 'none'; });
  // ===== Nhóm thiết bị: hướng dẫn nhanh · phụ kiện · cơ số sẵn sàng =====
  let grp = { groups: [], files: [], checks: [], low: [] };
  const splitPk = (s) => [...new Set(String(s || '').split(/[\n;,]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 30);
  const tbgCall = (action, data) => apiFetch('POST', action, { ...(data || {}), user: loggedUser, token: loggedToken });
  async function loadGroupInfo() {
    const r = await tbgCall('tbg_list');
    if (!r || !r.success) return;
    grp = r;
    renderLowBanner();
    if (viewingDevId && $('eqViewModal').style.display === 'flex') renderGroupPanel(state.list.find((x) => x.id === viewingDevId));
  }
  function renderLowBanner() {
    const box = $('eqLowBanner'); if (!box) return;
    const lines = grp.low.map((g) => `⚠️ <b>${esc(g.nhom)}</b>: còn ${g.ready}/${g.min} máy sẵn sàng`)
      .concat(grp.checks.filter((c) => c.thieu).map((c) => `🧩 <b>${esc(c.ten)}</b>${c.ma ? ' (' + esc(c.ma) + ')' : ''} thiếu: ${esc(c.thieu)}`));
    box.innerHTML = lines.map((x) => `<div>${x}</div>`).join('');
    box.style.display = lines.length ? 'block' : 'none';
  }
  function renderGroupPanel(d) {
    const body = $('eqViewBody'); if (!body || !d) return;
    body.querySelector('#eqGrpPanel')?.remove();
    const g = grp.groups.find((x) => x.nhom === groupOf(d));
    const files = g ? grp.files.filter((f) => f.nhom === g.nhom) : [];
    const items = splitPk([(g && g.phu_kien) || '', (d.extra || {})._phu_kien || ''].join('\n'));
    const hasGuide = !!(g && (g.huong_dan || g.link || files.length));
    if (!hasGuide && !items.length) return;
    const done = grp.checks.find((c) => c.tb_id === d.id);
    const missing = done ? splitPk(done.thieu) : [];
    const panel = document.createElement('div');
    panel.id = 'eqGrpPanel';
    let html = '';
    if (hasGuide) {
      html += `<div style="border:2px solid #0284c7; border-radius:9px; padding:9px 11px; margin-bottom:8px;"><b>📖 Hướng dẫn nhanh: ${esc(g.nhom)}</b>
        ${g.huong_dan ? `<div style="white-space:pre-wrap; margin-top:4px;">${esc(g.huong_dan)}</div>` : ''}
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">${files.map((f) => `<button type="button" class="btn btn-green" data-gfile="${escAttr(f.id)}" style="background:#0369a1;">${f.mime === 'application/pdf' ? '📄' : '🖼️'} ${esc(f.ten || 'Xem tệp')}</button>`).join('')}
        ${g.link && /^https?:\/\//i.test(g.link) ? `<a href="${escAttr(g.link)}" target="_blank" rel="noopener noreferrer">🔗 Mở tài liệu</a>` : ''}</div><div id="eqGFileView"></div></div>`;
    }
    if (items.length) {
      html += `<div style="border:2px solid #c2410c; border-radius:9px; padding:9px 11px; margin-bottom:8px;"><b>🧩 Kiểm phụ kiện</b> <span style="font-size:.72rem;">(tích món có đủ)</span>
        ${done ? `<div style="font-size:.74rem;">Đã kiểm hôm nay: ${esc(done.boi)}${done.thieu ? ` · <b style="color:#b91c1c;">thiếu ${esc(done.thieu)}</b>` : ' · đủ'}</div>` : ''}
        ${items.map((x) => `<label style="display:flex; gap:8px; align-items:center; padding:4px 0;"><input type="checkbox" class="eq-pk" value="${escAttr(x)}" style="width:19px; height:19px;"${done && !missing.includes(x) ? ' checked' : ''}> ${esc(x)}</label>`).join('')}
        ${state.canLog ? '<input type="text" id="eqPkNote" class="eq-ctrl" maxlength="200" placeholder="Ghi chú (nếu thiếu / hỏng)" style="width:100%;"><button type="button" class="btn btn-green" id="eqPkSave" style="margin-top:6px; background:#c2410c;">✅ Lưu kiểm phụ kiện</button>' : ''}</div>`;
    }
    panel.innerHTML = html;
    body.prepend(panel);
    panel.querySelectorAll('[data-gfile]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await tbgCall('tbg_file_get', { id: b.dataset.gfile });
      b.disabled = false;
      if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Không mở được tệp.'), true);
      const bin = atob(r.b64), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([buf], { type: r.mime }));
      // Điện thoại hay chặn cửa sổ mới sau khi tải: hiện ngay trong hồ sơ máy
      panel.querySelector('#eqGFileView').innerHTML = r.mime === 'application/pdf'
        ? `<a href="${url}" target="_blank" rel="noopener" download="${escAttr(r.ten || 'huong-dan.pdf')}" style="display:block; margin-top:8px; font-weight:800;">📄 Bấm để mở PDF</a>`
        : `<img src="${url}" alt="${escAttr(r.ten)}" style="max-width:100%; margin-top:8px; border-radius:6px;">`;
    }));
    panel.querySelector('#eqPkSave')?.addEventListener('click', async function () {
      const co = [...panel.querySelectorAll('.eq-pk:checked')].map((x) => x.value);
      if (co.length < items.length && !confirm(`Ghi nhận THIẾU ${items.length - co.length} phụ kiện?`)) return;
      this.disabled = true;
      const r = await tbgCall('tbg_pk_save', { tb_id: d.id, co: JSON.stringify(co), ghi_chu: panel.querySelector('#eqPkNote')?.value || '' });
      this.disabled = false;
      if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true);
      let msg = r.message;
      if (isTuaTrucDev(d) && !getDevCheckExempt(d).exempt && !(state.dailyChecks || {})[d.id]) {
        const ck = await tbgCall('tb_daily_check', { tb_id: d.id, check_type: 'shift_checkin' });
        msg += ck && ck.success ? ' Đã check-in đầu ca.' : ' Chưa check-in được: ' + ((ck && ck.message) || '');
      }
      say('✅ ' + msg);
      alert(msg);
      loadAll();
    });
  }
  const fillCfg = () => {
    const name = $('eqCfgName').value, g = grp.groups.find((x) => x.nhom === name) || {};
    $('eqCfgMin').value = g.toi_thieu || 0; $('eqCfgPk').value = g.phu_kien || '';
    $('eqCfgGuide').value = g.huong_dan || ''; $('eqCfgLink').value = g.link || '';
    $('eqCfgFiles').innerHTML = grp.files.filter((f) => f.nhom === name).map((f) => `<div>${esc(f.ten)} <button type="button" data-fdel="${escAttr(f.id)}" style="color:#b91c1c;">Xóa</button></div>`).join('');
    $('eqCfgFiles').querySelectorAll('[data-fdel]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Xóa tệp này?')) return;
      const r = await tbgCall('tbg_file_del', { id: b.dataset.fdel });
      if (r && r.success) { await loadGroupInfo(); fillCfg(); }
      else say('⚠️ ' + ((r && r.message) || 'Không xóa được.'), true, 'eqCfgMsg');
    }));
  };
  $('eqBtnGroupCfg')?.addEventListener('click', async () => {
    await loadGroupInfo();
    const names = [...new Set([...groupNames(), ...grp.groups.map((g) => g.nhom)])];
    if (!names.length) return say('⚠️ Chưa có nhóm nào. Hãy tích chọn máy rồi bấm "Thêm vào nhóm" trước.', true);
    $('eqCfgName').innerHTML = names.map((n) => `<option value="${escAttr(n)}">${esc(n)}</option>`).join('');
    say('', false, 'eqCfgMsg'); fillCfg();
    $('eqCfgModal').style.display = 'flex';
  });
  $('eqCfgName')?.addEventListener('change', fillCfg);
  $('eqCfgClose')?.addEventListener('click', () => { $('eqCfgModal').style.display = 'none'; });
  $('eqCfgSave')?.addEventListener('click', async () => {
    const r = await tbgCall('tbg_save', { nhom: $('eqCfgName').value, toi_thieu: $('eqCfgMin').value, phu_kien: $('eqCfgPk').value, huong_dan: $('eqCfgGuide').value, link: $('eqCfgLink').value.trim() });
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !(r && r.success), 'eqCfgMsg');
    if (r && r.success) loadGroupInfo();
  });
  // Ảnh được thu nhỏ trên máy trước khi tải lên; PDF giữ nguyên
  const readB64 = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  async function shrinkImage(file) {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.82).split(',')[1];
  }
  $('eqCfgFile')?.addEventListener('change', async function () {
    const f = this.files && this.files[0]; if (!f) return;
    this.value = '';
    try {
      const isImg = f.type.startsWith('image/');
      const b64 = isImg ? await shrinkImage(f) : await readB64(f);
      say('⏳ Đang tải tệp...', false, 'eqCfgMsg');
      const r = await tbgCall('tbg_file_add', { nhom: $('eqCfgName').value, ten: f.name, mime: isImg ? 'image/jpeg' : f.type, b64 });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Tải lên thất bại.'), !(r && r.success), 'eqCfgMsg');
      if (r && r.success) { await loadGroupInfo(); fillCfg(); }
    } catch (e) { say('⚠️ Không đọc được tệp.', true, 'eqCfgMsg'); }
  });
  // Cảnh báo cơ số ngay đầu trang chính khi mở app (đã đăng nhập)
  setTimeout(async () => {
    if (!loggedToken) return;
    const r = await tbgCall('tbg_list');
    if (!r || !r.success || !r.low.length) return;
    const bar = document.createElement('div');
    bar.style.cssText = 'background:#b91c1c; color:#fff; padding:7px 12px; font-size:.83rem; font-weight:700; display:flex; gap:10px; justify-content:space-between; align-items:center;';
    bar.innerHTML = `<span>⚠️ Thiếu cơ số thiết bị: ${r.low.map((g) => `${esc(g.nhom)} ${g.ready}/${g.min}`).join(' · ')}</span><button type="button" aria-label="Đóng cảnh báo" style="background:none; border:0; color:#fff; font-size:1rem; cursor:pointer;">✖</button>`;
    bar.querySelector('button').addEventListener('click', () => bar.remove());
    document.body.prepend(bar);
  }, 3500);
  $('eqShiftBanner')?.addEventListener('click', async (e) => {
    if (e.target.closest('#eqShiftFilterPend')) {
      if ($('eqFilterDaily')) $('eqFilterDaily').value = 'tua_pending';
      renderList();
      return;
    }
    if (e.target.closest('#eqShiftScanQrBtn')) {
      if (typeof openDevQrScanner === 'function') openDevQrScanner({ tuaLoop: true });
      return;
    }
    const bAll = e.target.closest('#eqShiftCheckAllBtn');
    if (bAll) {
      if (!state.isAdmin) {
        showToast('🔒 Chỉ Admin được phép check-in hàng loạt. Vui lòng dùng "🔥 Quét 1 vòng Tua trực" tại từng máy!', 'warn', 4000);
        return;
      }
      const openScMap = openRepairsByDev();
      const dChecks = state.dailyChecks || {};
      const pendDevs = state.list.filter((d) => isTuaTrucDev(d) && !getDevCheckExempt(d, openScMap).exempt && !dChecks[d.id]);
      if (!pendDevs.length) return;
      if (!confirm(`[Admin] Xác nhận check-in đầu ca hàng loạt cho ${pendDevs.length} thiết bị Tua trực hôm nay?`)) return;
      bAll.disabled = true;
      await triggerDailyCheck(pendDevs, { via: 'manual', checkType: 'shift_checkin', phase: 'finish' });
      bAll.disabled = false;
    }
  });
  $('eqBtnTuaTime')?.addEventListener('click', async () => {
    const v = prompt('Đặt giờ cảnh báo quá hạn check-in đầu ca Tua trực (định dạng HH:MM, ví dụ 17:30 hoặc 18:00):', String(state.tuaDeadline || '18:00'));
    if (v === null) return;
    const r = await tbgCall('tb_tua_time_save', { time: v.trim() });
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !(r && r.success));
    if (r && r.success) loadAll();
  });
  $('eqBtnTuaPopup')?.addEventListener('click', async function () {
    const next = state.tuaPopupEnabled === false;
    this.disabled = true;
    const r = await tbgCall('tb_tua_popup_save', { enabled: next ? '1' : '0' });
    this.disabled = false;
    say((r && r.success ? '' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !(r && r.success));
    if (r && r.success) {
      state.tuaPopupEnabled = !!r.tuaPopupEnabled;
      this.textContent = state.tuaPopupEnabled ? '🔔 Popup Tua: Bật' : '🔕 Popup Tua: Tắt';
      this.style.background = state.tuaPopupEnabled ? '#0f766e' : '#64748b';
      if (!state.tuaPopupEnabled && typeof window.closeTbCheckWarnPopup === 'function') window.closeTbCheckWarnPopup(false);
      if (typeof showToast === 'function' && r.message) showToast(r.message, 'ok', 3200);
      loadAll();
    }
  });
  $('eqBtnGap')?.addEventListener('click', async () => {
    const v = prompt('Check-out phải sau Check-in ít nhất bao nhiêu phút? (0 = không giới hạn)', String(state.minGap || 0));
    if (v === null) return;
    const r = await tbgCall('tb_gap_save', { minutes: v.trim() });
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !(r && r.success));
    if (r && r.success) loadAll();
  });
  $('eqBtnBatchDc')?.addEventListener('click', () => { const ids = getCheckedListIds(); if (ids.length) openTransferModal(null, ids); });
  $('eqBtnBatchFix')?.addEventListener('click', () => { const ids = getCheckedListIds(); if (ids.length) openRepairModal(null, ids, false); });

  $('eqAssignCancel')?.addEventListener('click', () => { $('eqAssignModal').style.display = 'none'; });
  $('eqAssignQuick')?.addEventListener('click', (e) => { const b = e.target.closest('[data-q-mgr]'); if (b) $('eqAssignInput').value = b.dataset.qMgr; });
  $('eqAssignSave')?.addEventListener('click', async function () {
    if (!pickedAssignIds.length) return;
    this.disabled = true; say('⏳ Đang lưu phân công...', false, 'eqAssignMsg');
    const mgrVal = $('eqAssignInput').value.trim(); const r = await apiFetch('POST', 'tb_assign_manager', { tb_ids: JSON.stringify(pickedAssignIds), nguoi_phu_trach: mgrVal, assign_mode: isTuaTrucName(mgrVal) ? 'tua_truc' : 'person', user: loggedUser, token: loggedToken });
    this.disabled = false;
    if (r && r.success) { $('eqAssignModal').style.display = 'none'; say('✅ ' + r.message); loadAll(); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu phân công thất bại.'), true, 'eqAssignMsg');
  });

  // ================= PHÂN TRANG THIẾT BỊ TỰ ĐỘNG (CÓ CÁCH CHIA, SỐ NGƯỜI CHỌN, GHI NHỚ LẦN CHIA GẦN NHẤT) =================
  const AUTO_MODE_META = {
  keep: { desc: '📌 Chia đều cho những người được tích, mỗi người giữ máy cũ nhiều nhất có thể; máy của người bỏ tích được chia lại. Dùng ô "Chuyển cả bộ máy cho…" hoặc chọn từng dòng để đổi người / Tua trực. Muốn chia mới, chọn cách chia khác.' },
    rotate:      { label: '🔄 Xoay vòng tránh trùng lần trước', desc: 'Cân bằng đều tổng số máy và từng loại máy; tự động xoay vòng để ưu tiên KHÔNG chia lại đúng máy người đó vừa quản lý ở lần chia gần nhất.' },
    by_type:     { label: '⚖️ Chia đều theo loại/tên máy', desc: 'Gom các máy cùng tên/chủng loại (vd: bơm tiêm điện, monitor, máy thở…) rồi rải đều từng loại cho mỗi nhân sự (tổng số máy chênh tối đa 1).' },
    by_location: { label: '📍 Gom theo vị trí / phòng', desc: 'Ưu tiên gom các thiết bị đặt cùng vị trí/phòng về cùng một người phụ trách để thuận tiện vệ sinh, kiểm kê theo từng khu vực.' },
    even:        { label: '📋 Chia đều lần lượt', desc: 'Sắp theo tên & mã thiết bị rồi chia vòng tròn đều cho các nhân sự được chọn.' },
    fill_empty:  { label: '➕ Chia bù cân bằng (giữ máy cũ)', desc: 'Giữ nguyên người quản lý của các máy đã phân; chỉ lấy các máy chưa có người quản lý bù vào cho những người đang giữ ít máy nhất.' },
    random:      { label: '🎲 Chia ngẫu nhiên cân bằng', desc: 'Xáo trộn ngẫu nhiên toàn bộ thiết bị rồi chia đều cho các nhân sự được chọn (bấm "Chia lại" để đổi phương án).' },
  };

  let autoPool = [];       // [{ name, cd, isDd, isPrev, isShift }]
  let autoSelected = new Set(); // norm(name)
  let autoPlan = [];       // [{ dev, prevMgr, newMgr }]
  let autoSeedShift = 0;   // tăng mỗi lần bấm "Chia lại / Xoay vòng khác"
  let autoShiftDate = '';  // YYYY-MM-DD nếu đang chia theo tua trực ngày cụ thể
  let autoShiftLabel = ''; // vd: "Tua trực ngày 22/12/2026 (Điều dưỡng)" hoặc "Theo 4 Tua trực"
  let autoShiftNormSet = new Set();

  function getLastAutoAssign() {
    if (state.lastAutoAssign && typeof state.lastAutoAssign === 'object') return state.lastAutoAssign;
    try { return JSON.parse(localStorage.getItem('tb_auto_assign_last_v1') || 'null'); } catch (e) { return null; }
  }

  function deviceTypeKey(d) {
    const raw = String((d && d.ten) || '').trim();
    if (!raw) return 'khac';
    // Bỏ hậu tố số thứ tự / mã số ở cuối tên (vd "Monitor theo dõi 01" -> "monitor theo doi") để gom đúng loại máy
    const base = raw.replace(/[\s#\-_/().]*\d+\s*$/g, '').trim() || raw;
    return norm(base);
  }

  function isNurseRole(cd) {
    const s = String(cd || '').trim().toUpperCase();
    if (!s) return true;
    if (typeof roleGroupOf === 'function') return roleGroupOf(s) === 'DD';
    return !/^(BS|BSTK|HL|HỘ LÝ|HO LY)/.test(s);
  }

  function buildAutoPeoplePool() {
    const last = getLastAutoAssign();
    const prevSet = new Set(((last && Array.isArray(last.people)) ? last.people : []).map((n) => norm(n)));
    const map = new Map();
    const addPerson = (name, cd) => {
      const cleanName = String(name || '').replace(/\s+/g, ' ').trim();
      if (!cleanName) return;
      const k = norm(cleanName);
      if (!map.has(k)) {
        map.set(k, { key: k, name: cleanName, cd: cd || '', isDd: isNurseRole(cd), isPrev: prevSet.has(k) });
      } else if (cd && !map.get(k).cd) {
        map.get(k).cd = cd;
        map.get(k).isDd = isNurseRole(cd);
      }
    };
    (currentData || []).forEach((r) => { if (r && r.ten && !r.ck) addPerson(titleName(r.ten), r.chucdanh || ''); });
    if (last && Array.isArray(last.people)) last.people.forEach((n) => addPerson(n, ''));
    state.list.forEach((d) => { if (d && d.nguoi_phu_trach) addPerson(d.nguoi_phu_trach, ''); });
    autoPool = [...map.values()].sort((a, b) => {
      // Ưu tiên hiển thị Điều dưỡng trước, rồi theo tên tiếng Việt
      if (a.isDd !== b.isDd) return a.isDd ? -1 : 1;
      return a.name.localeCompare(b.name, 'vi');
    });
  }

  function getSelectedPeopleList() {
    const last = getLastAutoAssign();
    const lastOrder = new Map(((last && Array.isArray(last.people)) ? last.people : []).map((n, i) => [norm(n), i]));
    return autoPool
      .filter((p) => autoSelected.has(p.key))
      .sort((a, b) => {
        const oa = lastOrder.has(a.key) ? lastOrder.get(a.key) : 9999;
        const ob = lastOrder.has(b.key) ? lastOrder.get(b.key) : 9999;
        return oa !== ob ? oa - ob : a.name.localeCompare(b.name, 'vi');
      })
      .map((p) => p.name);
  }

  function getAutoTargetDevices() {
    const scope = $('eqAutoScope')?.value || 'active';
    const mode = $('eqAutoMode')?.value || 'rotate';
    const checkedIds = new Set(getCheckedListIds());
    let devs = state.list.slice();
    if (scope === 'selected') {
      devs = devs.filter((d) => checkedIds.has(d.id));
    } else if (scope === 'unassigned') {
      devs = devs.filter((d) => !String(d.nguoi_phu_trach || '').trim() && d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển');
    } else if (scope === 'active') {
      devs = devs.filter((d) => d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển');
    }
    // Máy/giường đã chia cho nhân viên hoặc cho Tua trực thì không lấy ra chia tiếp
    const heldBySel = (d) => autoSelected.has(norm(d.nguoi_phu_trach || ''));
  if (mode !== 'keep' && $('eqAutoSkipAssigned')?.checked) {
      devs = devs.filter((d) => !isTuaTrucDev(d) && !heldBySel(d));
    }
    devs = devs.filter((d) => !isNoVs(d)); // không cần phân công kiểm tra vệ sinh
    if (mode === 'fill_empty') {
      devs = devs.filter((d) => !heldBySel(d) && !isTuaTrucDev(d));
    }
    return devs;
  }

  function renderAutoLastBanner() {
    const box = $('eqAutoLastBox'), txt = $('eqAutoLastText'), det = $('eqAutoLastDetail');
    const last = getLastAutoAssign();
    if (!box || !txt) return;
    if (!last || !last.count) {
      box.style.display = 'none';
      return;
    }
    const mInfo = AUTO_MODE_META[last.mode] || { label: last.mode || 'Tự động' };
    const nPeople = (last.people && last.people.length) || Object.keys(last.byPerson || {}).length || 0;
    txt.innerHTML = `🕒 <b>Lần chia gần nhất:</b> ${esc(last.at || '—')}${last.by ? ' · bởi <b>' + esc(last.by) + '</b>' : ''} · <b>${last.count} máy</b> cho <b>${nPeople} người/tua</b>${last.shiftLabel ? ' · <span style="color:#92400e;font-weight:800;">🩺 ' + esc(last.shiftLabel) + '</span>' : ''} · ${esc(mInfo.label)}`;
    if (det) {
      const bp = last.byPerson || {};
      const entries = Object.entries(bp).sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0], 'vi'));
      det.innerHTML = entries.length
        ? `<div style="display:flex; flex-wrap:wrap; gap:4px;">${entries.map(([nm, c]) => `<span style="background:#fff; border:1px solid #bfdbfe; border-radius:999px; padding:2px 8px; font-size:.71rem; font-weight:700;">👤 ${esc(nm)}: <b>${c} máy</b></span>`).join('')}</div>`
        : '<span style="color:#64748b;">Chưa có bảng tóm tắt chi tiết.</span>';
    }
    box.style.display = '';
  }

  function renderAutoPeopleGrid() {
    const grid = $('eqAutoPeopleGrid'), stat = $('eqAutoPeopleStats');
    if (!grid) return;
    const curCounts = {};
    state.list.forEach((d) => {
      const m = String(d.nguoi_phu_trach || '').trim();
      if (m) curCounts[norm(m)] = (curCounts[norm(m)] || 0) + 1;
    });
    grid.innerHTML = autoPool.map((p) => {
      const on = autoSelected.has(p.key);
      const curN = curCounts[p.key] || 0;
      return `<label class="eq-auto-pitem${on ? ' on' : ''}" title="${escAttr(p.name + (p.cd ? ' (' + p.cd + ')' : '') + ' · Hiện giữ ' + curN + ' máy')}">
        <input type="checkbox" class="eq-auto-pchk" value="${escAttr(p.key)}"${on ? ' checked' : ''}>
        <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(p.name)}</span>
        ${autoShiftNormSet.has(p.key) ? '<span class="shift-tag">Trực</span>' : ''}
        ${p.isPrev ? '<span class="prev-tag">Lần trước</span>' : ''}
        ${p.cd ? `<span class="cd">${esc(p.cd)}</span>` : ''}
      </label>`;
    }).join('') || '<div style="color:#64748b; font-size:.76rem; padding:6px;">Chưa có nhân sự — hãy thêm tên ở ô phía trên.</div>';

    const selN = getSelectedPeopleList().length;
    const devN = getAutoTargetDevices().length;
    if (stat) {
      const avg = selN ? (devN / selN).toFixed(1).replace(/\.0$/, '') : '0';
      stat.textContent = `Đã chọn ${selN}/${autoPool.length} người` + (selN && devN ? ` (≈ ${avg} máy/người)` : '');
    }
    const pickN = $('eqAutoPickN');
    if (pickN && selN > 0) pickN.value = String(selN);
  }

// Chia đều cho đúng số người đang chọn, mỗi người giữ tối đa máy cũ; máy của người bỏ tích được chia lại
function buildKeepPlan(devs, people) {
  const tua = devs.filter(isTuaTrucDev), rest = devs.filter((d) => !isTuaTrucDev(d));
  const mine = (nm) => rest.filter((d) => norm(d.nguoi_phu_trach || '') === norm(nm));
  const order = people.slice().sort((a, b) => mine(b).length - mine(a).length);
  const base = Math.floor(rest.length / people.length), extra = rest.length % people.length;
  const quota = new Map(order.map((nm, i) => [nm, base + (i < extra ? 1 : 0)]));
  const owner = new Map(), count = new Map();
  people.forEach((nm) => { const keep = mine(nm).slice(0, quota.get(nm)); keep.forEach((d) => owner.set(d.id, nm)); count.set(nm, keep.length); });
  rest.filter((d) => !owner.has(d.id)).forEach((d) => {
    const nm = people.find((p) => count.get(p) < quota.get(p));
    owner.set(d.id, nm); count.set(nm, count.get(nm) + 1);
  });
  return [...tua.map((d) => ({ dev: d, prevMgr: d.nguoi_phu_trach, newMgr: 'Tua trực' })),
    ...rest.map((d) => ({ dev: d, prevMgr: String(d.nguoi_phu_trach || '').trim(), newMgr: owner.get(d.id) }))]
    .sort((a, b) => a.newMgr.localeCompare(b.newMgr, 'vi') || (a.dev.ten || '').localeCompare(b.dev.ten || '', 'vi'));
}
  function computeAutoPlan() {
    const mode = $('eqAutoMode')?.value || 'rotate';
    const mInfo = AUTO_MODE_META[mode] || { desc: '' };
    if ($('eqAutoModeDesc')) $('eqAutoModeDesc').textContent = mInfo.desc;

    const devs = getAutoTargetDevices();
      const people = getSelectedPeopleList();
  if (mode === 'keep') {
    autoPlan = people.length ? buildKeepPlan(devs, people) : [];
    if ($('eqAutoDevCount')) $('eqAutoDevCount').textContent = `${devs.length} thiết bị · chia cho ${people.length} người`;
    renderAutoPreview();
    return;
  }
  if ($('eqAutoDevCount')) $('eqAutoDevCount').textContent = `${devs.length} thiết bị sẽ được chia`;

    if (!devs.length || !people.length) {
      autoPlan = [];
      renderAutoPreview();
      return;
    }

    const last = getLastAutoAssign();
    const prevMap = (last && last.prevMap && typeof last.prevMap === 'object') ? last.prevMap : {};
    const prevOf = (d) => String(d.nguoi_phu_trach || prevMap[d.id] || '').trim();
    const P = people.length;
    const baseOffset = (((last && Number.isFinite(+last.rotateOffset)) ? (+last.rotateOffset + 1) : 0) + autoSeedShift) % P;

    const counts = {};
    const typeCounts = {}; // person -> { typeKey: count }
    people.forEach((nm) => { counts[nm] = 0; typeCounts[nm] = {}; });

    // Nếu chế độ chia bù cân bằng, tính sẵn số máy hiện tại mỗi người đang giữ để bù cho đều
    if (mode === 'fill_empty') {
      const targetIds = new Set(devs.map((d) => d.id));
      state.list.forEach((d) => {
        if (targetIds.has(d.id) || d.tinh_trang === 'Ngưng sử dụng' || d.tinh_trang === 'Điều chuyển') return;
        const m = String(d.nguoi_phu_trach || '').trim();
        if (!m) return;
        const match = people.find((nm) => norm(nm) === norm(m));
        if (match) {
          counts[match]++;
          const tk = deviceTypeKey(d);
          typeCounts[match][tk] = (typeCounts[match][tk] || 0) + 1;
        }
      });
    }

    const plan = [];
    const pickBestPerson = (d, avoidPrev, tieShift) => {
      const tk = deviceTypeKey(d);
      const prevNorm = norm(prevOf(d));
      let best = people[0], bestScore = Infinity;
      for (let idx = 0; idx < P; idx++) {
        const pi = (idx + tieShift) % P;
        const nm = people[pi];
        const samePrev = avoidPrev && prevNorm && norm(nm) === prevNorm ? 1 : 0;
        // Ưu tiên: (1) cân bằng tổng số máy, (2) tránh trùng máy lần trước (nếu rotate), (3) cân bằng theo loại máy
        const score = counts[nm] * 1000 + (typeCounts[nm][tk] || 0) * 80 + samePrev * 350 + idx * 0.01;
        if (score < bestScore) { bestScore = score; best = nm; }
      }
      counts[best]++;
      typeCounts[best][tk] = (typeCounts[best][tk] || 0) + 1;
      return best;
    };

    if (mode === 'by_location') {
      // Gom cụm theo vị trí/phòng, sắp cụm lớn trước rồi gán cả cụm vào người đang ít máy nhất
      const locMap = new Map();
      devs.forEach((d) => {
        const lk = String(d.vi_tri || '').trim() || 'Chưa ghi vị trí';
        if (!locMap.has(lk)) locMap.set(lk, []);
        locMap.get(lk).push(d);
      });
      const groups = [...locMap.entries()].sort((a, b) => (b[1].length - a[1].length) || a[0].localeCompare(b[0], 'vi'));
      groups.forEach(([, gDevs], gi) => {
        // Nếu 1 phòng có quá nhiều máy (> 1.4 lần trung bình), tách bớt ra cho đều
        const maxPerGroup = Math.max(2, Math.ceil((devs.length / P) * 1.35));
        if (gDevs.length <= maxPerGroup) {
          let best = people[0], bestCnt = Infinity;
          for (let i = 0; i < P; i++) {
            const nm = people[(i + baseOffset + gi) % P];
            if (counts[nm] < bestCnt) { bestCnt = counts[nm]; best = nm; }
          }
          gDevs.forEach((d) => {
            counts[best]++;
            plan.push({ dev: d, prevMgr: prevOf(d), newMgr: best });
          });
        } else {
          gDevs.forEach((d, di) => {
            const chosen = pickBestPerson(d, false, baseOffset + di);
            plan.push({ dev: d, prevMgr: prevOf(d), newMgr: chosen });
          });
        }
      });
    } else if (mode === 'even') {
      const sorted = devs.slice().sort((a, b) => (a.ten || '').localeCompare(b.ten || '', 'vi') || (a.ma || '').localeCompare(b.ma || '', 'vi'));
      sorted.forEach((d, i) => {
        const nm = people[(i + baseOffset) % P];
        counts[nm]++;
        plan.push({ dev: d, prevMgr: prevOf(d), newMgr: nm });
      });
    } else if (mode === 'random') {
      const shuf = devs.slice();
      for (let i = shuf.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = shuf[i]; shuf[i] = shuf[j]; shuf[j] = t;
      }
      shuf.forEach((d, i) => {
        const nm = people[(i + baseOffset) % P];
        counts[nm]++;
        plan.push({ dev: d, prevMgr: prevOf(d), newMgr: nm });
      });
    } else {
      // rotate | by_type | fill_empty — gom theo loại máy để phân rải đều chủng loại
      const byType = new Map();
      devs.forEach((d) => {
        const tk = deviceTypeKey(d);
        if (!byType.has(tk)) byType.set(tk, []);
        byType.get(tk).push(d);
      });
      const ordered = [];
      [...byType.values()]
        .sort((a, b) => (b.length - a.length) || String(a[0].ten || '').localeCompare(String(b[0].ten || ''), 'vi'))
        .forEach((arr) => {
          arr.sort((a, b) => (a.ma || '').localeCompare(b.ma || '', 'vi'));
          arr.forEach((d) => ordered.push(d));
        });
      const avoidPrev = (mode === 'rotate');
      ordered.forEach((d, i) => {
        const chosen = pickBestPerson(d, avoidPrev, baseOffset + i);
        plan.push({ dev: d, prevMgr: prevOf(d), newMgr: chosen });
      });
    }

    autoPlan = plan.sort((a, b) => a.newMgr.localeCompare(b.newMgr, 'vi') || (a.dev.ten || '').localeCompare(b.dev.ten || '', 'vi'));
    renderAutoPreview();
  }

  function renderAutoPreview() {
    const sumEl = $('eqAutoSum'), tbody = $('eqAutoPreviewBody'), saveBtn = $('eqAutoSave');
    const people = getSelectedPeopleList();
    if (!sumEl || !tbody) return;

    if (!autoPlan.length) {
      const msg = !people.length
        ? 'Hãy tích chọn ít nhất 1 nhân sự ở Bước 2.'
        : 'Không có thiết bị nào khớp phạm vi & cách chia đang chọn.';
      sumEl.innerHTML = '';
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">${esc(msg)}</td></tr>`;
      if (saveBtn) saveBtn.disabled = true;
      return;
    }

    const byP = {};
    people.forEach((nm) => { byP[nm] = { list: [], changed: 0 }; });
    autoPlan.forEach((x) => {
      if (!byP[x.newMgr]) byP[x.newMgr] = { list: [], changed: 0 };
      byP[x.newMgr].list.push(x.dev);
      if (x.prevMgr && norm(x.prevMgr) !== norm(x.newMgr)) byP[x.newMgr].changed++;
    });

    const optList = ['Tua trực', ...people];
  autoPool.forEach((p) => { if (!optList.includes(p.name)) optList.push(p.name); });
    autoPlan.forEach((x) => { if (x.newMgr && !optList.includes(x.newMgr)) optList.push(x.newMgr); });
    const optsHtml = (cur) => optList.map((nm) => `<option value="${escAttr(nm)}"${nm === cur ? ' selected' : ''}>${esc(nm)}</option>`).join('');
    sumEl.innerHTML = Object.entries(byP).map(([nm, info]) => {
      const topNames = [...new Set(info.list.map((d) => d.ten))].slice(0, 3).join(', ');
      return `<div class="eq-auto-scard">
        <b><span>👤 ${esc(nm)}</span><span class="cnt">${info.list.length} máy</span></b>
        ${info.list.length ? `<select data-auto-move="${escAttr(nm)}" style="width:100%; margin:4px 0; font-size:.72rem;"><option value="">⇄ Chuyển cả bộ máy cho…</option>${optsHtml('')}</select>` : ''}
      <div class="sub">${info.list.length ? esc(topNames) + (info.list.length > 3 ? '…' : '') : 'Chưa gán máy nào'}</div>
        ${info.list.length ? `<div class="sacts"><button type="button" data-auto-print-one="${escAttr(nm)}" title="In A4 kèm mã QR riêng cho ${escAttr(nm)}">🖨️ In A4+QR</button><button type="button" data-auto-html-one="${escAttr(nm)}" title="Xuất file riêng cho ${escAttr(nm)}">📄 Xuất file</button></div>` : ''}
      </div>`;
    }).join('');


    tbody.innerHTML = autoPlan.map((x, idx) => {
      const d = x.dev;
      const isDiff = x.prevMgr && norm(x.prevMgr) !== norm(x.newMgr);
      const isSame = x.prevMgr && norm(x.prevMgr) === norm(x.newMgr);
      const tag = isDiff ? '<span class="eq-auto-chg">🔄 Đổi</span>' : (isSame ? '<span class="eq-auto-same">Giữ</span>' : '<span class="eq-auto-chg" style="background:#dcfce7;color:#166534;">Mới</span>');
      return `<tr>
        <td style="color:#64748b; font-weight:700;">${idx + 1}</td>
        <td><b>${esc(d.ten)}</b>${d.ma ? ` <span style="font-size:.68rem; color:#64748b;">(${esc(d.ma)})</span>` : ''}</td>
        <td style="color:#475569;">${esc(d.vi_tri || '—')}</td>
        <td style="color:#64748b;">${esc(x.prevMgr || 'Chưa gán')}${tag}</td>
        <td><select class="eq-auto-row-sel" data-idx="${idx}">${optsHtml(x.newMgr)}</select></td>
      </tr>`;
    }).join('');
    if (saveBtn) saveBtn.disabled = false;
  }

  function applyLastConfigToAutoModal() {
    const last = getLastAutoAssign();
    if (!last) return false;
    if (last.mode && AUTO_MODE_META[last.mode] && $('eqAutoMode')) $('eqAutoMode').value = last.mode;
    if (last.scope && ['active', 'unassigned', 'all'].includes(last.scope) && $('eqAutoScope')) $('eqAutoScope').value = last.scope;
    autoSelected = new Set();
    const prevList = Array.isArray(last.people) ? last.people : [];
    prevList.forEach((nm) => {
      const k = norm(nm);
      if (k && autoPool.some((p) => p.key === k)) autoSelected.add(k);
    });
    return autoSelected.size > 0;
  }

  function openAutoAssignModal() {
    if (!state.canManage) return;
    buildAutoPeoplePool();
    autoSeedShift = 0;
    autoShiftDate = ''; autoShiftLabel = ''; autoShiftNormSet = new Set();
    if ($('eqAutoShiftDate')) $('eqAutoShiftDate').value = (ngayInput && ngayInput.value) ? ngayInput.value : todayStr();
    if ($('eqAutoShiftBadge')) $('eqAutoShiftBadge').textContent = '';
    const checkedIds = getCheckedListIds();
    const selOpt = $('eqAutoScope')?.querySelector('option[value="selected"]');
    if (selOpt) selOpt.textContent = `☑️ Chỉ các máy đã tích chọn ở bảng (${checkedIds.length} máy)`;

    // Tự động nạp lại cấu hình & danh sách người từ lần chia gần nhất
    const restored = applyLastConfigToAutoModal();
    if ($('eqAutoSkipAssigned')) $('eqAutoSkipAssigned').checked = true;
    if (checkedIds.length > 0 && $('eqAutoScope')) {
      $('eqAutoScope').value = 'selected';
    } else if (!restored && $('eqAutoScope')) {
      $('eqAutoScope').value = 'active';
    }
    if (!restored) {
      autoSelected = new Set();
      const ddList = autoPool.filter((p) => p.isDd);
      (ddList.length ? ddList : autoPool).forEach((p) => autoSelected.add(p.key));
    }

  // Đang có máy đã chia thì mặc định giữ nguyên bộ máy; muốn chia lại từ đầu thì đổi "Cách chia"
  if (state.list.some((d) => String(d.nguoi_phu_trach || '').trim()) && $('eqAutoMode')) $('eqAutoMode').value = 'keep';
  if ($('eqAutoMode')?.value === 'keep') {
    const owners = new Set();
    state.list.filter((d) => !isTuaTrucDev(d)).forEach((d) => {
      const nm = String(d.nguoi_phu_trach || '').trim(); if (!nm) return;
      const k = norm(nm);
      if (!autoPool.some((p) => p.key === k)) autoPool.push({ key: k, name: nm, cd: '', isDd: true, isPrev: false });
      owners.add(k);
    });
    if (owners.size) autoSelected = owners;
  }
    renderAutoLastBanner();
    renderAutoPeopleGrid();
    computeAutoPlan();
    say('', false, 'eqAutoMsg');
    $('eqAutoAssignModal').style.display = 'flex';
  }

  $('eqBtnAutoAssign')?.addEventListener('click', openAutoAssignModal);
  $('eqAutoCancel')?.addEventListener('click', () => { $('eqAutoAssignModal').style.display = 'none'; });
  $('eqAutoToggleLastDet')?.addEventListener('click', () => {
    const d = $('eqAutoLastDetail'); if (d) d.style.display = d.style.display === 'none' ? '' : 'none';
  });
  $('eqAutoApplyLast')?.addEventListener('click', () => {
    if (!applyLastConfigToAutoModal()) return say('⚠️ Chưa có cấu hình lần chia trước.', true, 'eqAutoMsg');
    autoSeedShift = 0;
    renderAutoPeopleGrid();
    computeAutoPlan();
    say('♻️ Đã nạp lại đúng cách chia và danh sách người của lần chia gần nhất.', false, 'eqAutoMsg');
  });
  $('eqAutoSkipAssigned')?.addEventListener('change', () => { renderAutoPeopleGrid(); computeAutoPlan(); });
  $('eqAutoScope')?.addEventListener('change', () => { renderAutoPeopleGrid(); computeAutoPlan(); });
  $('eqAutoMode')?.addEventListener('change', () => { renderAutoPeopleGrid(); computeAutoPlan(); });
  $('eqAutoShuffleBtn')?.addEventListener('click', () => { autoSeedShift++; computeAutoPlan(); });

  $('eqAutoPeopleGrid')?.addEventListener('change', (e) => {
    const cb = e.target.closest('.eq-auto-pchk'); if (!cb) return;
    if (cb.checked) autoSelected.add(cb.value);
    else autoSelected.delete(cb.value);
    renderAutoPeopleGrid();
    computeAutoPlan();
  });
  $('eqAutoPickNBtn')?.addEventListener('click', () => {
    const n = Math.max(1, Math.min(autoPool.length, parseInt($('eqAutoPickN')?.value, 10) || 1));
    autoSelected = new Set();
    const preferred = autoPool.filter((p) => p.isDd);
    const src = preferred.length >= n ? preferred : autoPool;
    src.slice(0, n).forEach((p) => autoSelected.add(p.key));
    renderAutoPeopleGrid();
    computeAutoPlan();
  });
  $('eqAutoSelDd')?.addEventListener('click', () => {
    autoSelected = new Set(autoPool.filter((p) => p.isDd).map((p) => p.key));
    renderAutoPeopleGrid(); computeAutoPlan();
  });
  $('eqAutoSelLast')?.addEventListener('click', () => {
    const last = getLastAutoAssign();
    if (!last || !Array.isArray(last.people) || !last.people.length) return say('⚠️ Chưa có danh sách người lần chia trước.', true, 'eqAutoMsg');
    autoSelected = new Set(last.people.map((nm) => norm(nm)).filter((k) => autoPool.some((p) => p.key === k)));
    renderAutoPeopleGrid(); computeAutoPlan();
  });
  $('eqAutoSelAll')?.addEventListener('click', () => {
    autoSelected = new Set(autoPool.map((p) => p.key));
    renderAutoPeopleGrid(); computeAutoPlan();
  });
  $('eqAutoSelNone')?.addEventListener('click', () => {
    autoSelected = new Set();
    renderAutoPeopleGrid(); computeAutoPlan();
  });
  $('eqAutoAddBtn')?.addEventListener('click', () => {
    const raw = ($('eqAutoAddName')?.value || '').replace(/\s+/g, ' ').trim();
    if (!raw) return;
    const k = norm(raw);
    if (!autoPool.some((p) => p.key === k)) {
      autoPool.push({ key: k, name: raw, cd: '', isDd: true, isPrev: false });
    }
    autoSelected.add(k);
    $('eqAutoAddName').value = '';
    renderAutoPeopleGrid();
    computeAutoPlan();
  });
  $('eqAutoPreviewBody')?.addEventListener('change', (e) => {
    const sel = e.target.closest('.eq-auto-row-sel'); if (!sel) return;
    const idx = parseInt(sel.dataset.idx, 10);
    if (autoPlan[idx]) {
      autoPlan[idx].newMgr = sel.value;
      renderAutoPreview();
    }
  });
  $('eqAutoSum')?.addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-auto-move]'); if (!sel || !sel.value) return;
  const from = sel.dataset.autoMove;
  autoPlan.forEach((x) => { if (x.newMgr === from) x.newMgr = sel.value; });
  renderAutoPreview();
});
$('eqAutoSave')?.addEventListener('click', async function () {
    if (!autoPlan.length) return;
      const people = [...new Set(autoPlan.map((x) => x.newMgr).filter(Boolean))];
  if (!confirm(`Áp dụng phân công tự động ${autoPlan.length} thiết bị cho ${people.length} nhân sự và lưu lên Cloudflare D1?`)) return;
    const last = getLastAutoAssign();
    const nextOffset = (((last && Number.isFinite(+last.rotateOffset)) ? (+last.rotateOffset + 1) : 0) + autoSeedShift);
    const assignments = autoPlan.map((x) => ({ tb_id: x.dev.id, nguoi_phu_trach: x.newMgr }));
    const meta = {
      mode: $('eqAutoMode')?.value || 'rotate',
      scope: $('eqAutoScope')?.value || 'active',
      shiftDate: autoShiftDate || '',
      shiftLabel: autoShiftLabel || '',
      people,
      rotateOffset: nextOffset,
    };
    this.disabled = true;
    say('⏳ Đang lưu phân công tự động lên Cloudflare D1...', false, 'eqAutoMsg');
    const r = await apiFetch('POST', 'tb_auto_assign', {
      assignments: JSON.stringify(assignments),
      meta: JSON.stringify(meta),
      user: loggedUser,
      token: loggedToken,
    });
    this.disabled = false;
    if (r && r.success) {
      if (r.lastAutoAssign) {
        state.lastAutoAssign = r.lastAutoAssign;
        try { localStorage.setItem('tb_auto_assign_last_v1', JSON.stringify(r.lastAutoAssign)); } catch (e) {}
      }
      renderAutoLastBanner();
      say('✅ ' + r.message + ' Bạn có thể bấm "🖨️ In A4 + QR từng người" hoặc "📄 Xuất file" ngay bên dưới!', false, 'eqAutoMsg');
      say('✅ ' + r.message);
      loadAll();
    } else {
      say('⚠️ ' + ((r && r.message) || 'Lưu phân công tự động thất bại.'), true, 'eqAutoMsg');
    }
  });

  // ===== CHIA MÁY CHO TUA TRỰC (LẤY TỰ ĐỘNG TỪ LỊCH TRỰC / CHẤM CÔNG HOẶC CHIA THEO N TUA TRỰC) =====
  async function loadShiftTeamForAuto(onlyDd) {
    const day = ($('eqAutoShiftDate')?.value || '').trim() || (ngayInput && ngayInput.value) || todayStr();
    const dmyTxt = day.split('-').reverse().join('/');
    say(`⏳ Đang lấy danh sách tua trực ngày ${dmyTxt}...`, false, 'eqAutoMsg');

    const picked = new Map(); // norm -> { name, cd, ma }
    const addShiftMember = (ten, cd, ma) => {
      const cleanName = titleName(String(ten || '').trim());
      if (!cleanName) return;
      if (onlyDd && cd && !isNurseRole(cd)) return;
      const k = norm(cleanName);
      if (!picked.has(k)) picked.set(k, { key: k, name: cleanName, cd: cd || '', ma: ma || 'T' });
    };

    // 1) Nếu đúng ngày đang mở trên bảng chấm công và đã có người chấm trực, ưu tiên lấy theo thực tế chấm công
    if (typeof loadedDay !== 'undefined' && loadedDay === day && Array.isArray(currentData)) {
      currentData.forEach((r) => {
        if (!r || r.ck) return;
        const kh = String(r.kyhieu || '').trim();
        if (kh && typeof isDutySym === 'function' && isDutySym(kh)) {
          addShiftMember(r.ten, r.chucdanh || '', kh);
        }
      });
    }

    // 2) Nếu chưa có trên bảng chấm công (hoặc chọn ngày khác), gọi API truc_ngay từ Lịch trực
    if (!picked.size) {
      try {
        const res = await apiFetch('GET', 'truc_ngay', { ngay: day });
        if (res && res.success && Array.isArray(res.list)) {
          res.list.forEach((x) => {
            const ma = String((x && x.ma) || '').trim();
            const isT = ma && (ma.toUpperCase() === 'T' || (typeof isDutySym === 'function' && isDutySym(ma)));
            if (!isT) return;
            const staffRec = (currentData || []).find((r) => r && norm(r.ten) === norm(x.ten));
            const cd = (staffRec && staffRec.chucdanh) || (x.nhom === 'BS' ? 'BS' : (x.nhom === 'DD' ? 'ĐD' : ''));
            addShiftMember(x.ten, cd, ma);
          });
        }
      } catch (e) {}
    }

    if (!picked.size) {
      say(`⚠️ Không tìm thấy ${onlyDd ? 'Điều dưỡng trực' : 'nhân sự trực'} nào trong lịch/bảng công ngày ${dmyTxt}. Hãy kiểm tra Lịch trực hoặc chọn ngày khác.`, true, 'eqAutoMsg');
      return;
    }

    autoShiftDate = day;
    autoShiftLabel = `Tua trực ngày ${dmyTxt}` + (onlyDd ? ' (Điều dưỡng)' : ' (Cả tua)');
    autoShiftNormSet = new Set();
    autoSelected = new Set();

    picked.forEach((m) => {
      autoShiftNormSet.add(m.key);
      if (!autoPool.some((p) => p.key === m.key)) {
        autoPool.unshift({ key: m.key, name: m.name, cd: m.cd, isDd: isNurseRole(m.cd), isPrev: false });
      }
      autoSelected.add(m.key);
    });
    if ($('eqAutoShiftBadge')) $('eqAutoShiftBadge').textContent = `✅ ${autoShiftLabel}: ${picked.size} người`;
    renderAutoPeopleGrid();
    computeAutoPlan();
    say(`🩺 Đã chọn ${picked.size} nhân sự của ${autoShiftLabel} để chia thiết bị.`, false, 'eqAutoMsg');
  }

  $('eqAutoPickShiftDd')?.addEventListener('click', () => loadShiftTeamForAuto(true));
  $('eqAutoPickShiftAll')?.addEventListener('click', () => loadShiftTeamForAuto(false));
  $('eqAutoPickTuaBtn')?.addEventListener('click', () => {
    const n = Math.max(2, Math.min(12, parseInt($('eqAutoTuaCount')?.value, 10) || 4));
    autoShiftDate = '';
    autoShiftLabel = `Chia đều theo ${n} Tua trực`;
    autoShiftNormSet = new Set();
    autoSelected = new Set();
    for (let i = 1; i <= n; i++) {
      const nm = `Tua trực ${i}`;
      const k = norm(nm);
      autoShiftNormSet.add(k);
      if (!autoPool.some((p) => p.key === k)) {
        autoPool.unshift({ key: k, name: nm, cd: 'Tua', isDd: false, isPrev: false });
      }
      autoSelected.add(k);
    }
    if ($('eqAutoShiftBadge')) $('eqAutoShiftBadge').textContent = `✅ ${autoShiftLabel}`;
    renderAutoPeopleGrid();
    computeAutoPlan();
    say(`🏷️ Đã chọn ${n} nhóm (Tua trực 1 → Tua trực ${n}) để chia đều trang thiết bị.`, false, 'eqAutoMsg');
  });

  // ===== IN A4 & XUẤT FILE DANH SÁCH TỪNG NGƯỜI KÈM MÃ QR TỪNG MÁY =====
  function buildGroupsFromPlan(onlyPerson) {
    const map = new Map();
    autoPlan.forEach((x) => {
      const nm = String(x.newMgr || '').trim() || 'Chưa phân công';
      if (onlyPerson && norm(nm) !== norm(onlyPerson)) return;
      if (!map.has(nm)) map.set(nm, []);
      map.get(nm).push(x.dev);
    });
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], 'vi'))
      .map(([person, devices]) => ({ person, devices }));
  }

  function buildGroupsFromCurrentList() {
    const devs = getFilteredList().filter((d) => d.tinh_trang !== 'Ngưng sử dụng');
    const map = new Map();
    devs.forEach((d) => {
      const nm = String(d.nguoi_phu_trach || '').trim() || 'Chưa phân người quản lý';
      if (!map.has(nm)) map.set(nm, []);
      map.get(nm).push(d);
    });
    return [...map.entries()]
      .sort((a, b) => {
        if (a[0] === 'Chưa phân người quản lý') return 1;
        if (b[0] === 'Chưa phân người quản lý') return -1;
        return a[0].localeCompare(b[0], 'vi');
      })
      .map(([person, devices]) => ({ person, devices }));
  }

  function buildPerPersonQrA4Html(groups, opts) {
    const { orgParent, orgUnit } = getNdOrgLabels();
    const o = opts || {};
    const pageBreak = o.pageBreak !== false;
    const now = new Date();
    const dateLine = `Ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
    const subTitle = o.subTitle || '';
    const modeLabel = o.modeLabel || '';
    const totalDevsAll = groups.reduce((s, g) => s + g.devices.length, 0);

    const pagesHtml = groups.map((g, gIdx) => {
      const cardsHtml = g.devices.map((d) => window.buildStdQrCardHtml(
        { ...devToQrItem(d), mgr: g.person }, { orgParent, orgUnit, qrPx: 300 })).join('');

      const isLast = gIdx === groups.length - 1;
      return `<section class="a4-sheet${pageBreak && !isLast ? ' brk' : ''}">
        <table class="nd-hdr">
          <tr>
            <td style="width:46%;">
              <div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, 27) : esc(orgParent)}</div>
              <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
                <tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, 27) : esc(orgUnit)}</td></tr>
                <tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-line" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr>
              </table>
            </td>
            <td style="width:54%;">
              <div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
              <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0">
                <tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr>
              </table>
              <div class="dt">${esc(dateLine)}</div>
            </td>
          </tr>
        </table>

        <div class="doc-title">DANH SÁCH PHÂN CÔNG QUẢN LÝ TRANG THIẾT BỊ</div>
        ${subTitle ? `<div class="doc-sub">${esc(subTitle)}</div>` : ''}

        <div class="meta-bar">
          <div><b>Người phụ trách / Tua trực:</b> <span class="mgr-name">${esc(g.person)}</span></div>
          <div><b>Số lượng:</b> ${g.devices.length} thiết bị${groups.length > 1 ? ` (Tổng đợt: ${totalDevsAll} máy / ${groups.length} người)` : ''}</div>
          ${modeLabel ? `<div><b>Hình thức:</b> ${esc(modeLabel)}</div>` : ''}
        </div>

        <div class="qr-grid">${cardsHtml}</div>

        <div class="qr-tip">* Quét mã QR trên từng thẻ bằng điện thoại để mở thẳng hồ sơ, ký nhật ký vệ sinh, kiểm kê hoặc báo hỏng thiết bị.</div>

        <table class="sign-tbl">
          <tr>
            <td>
              <div class="st">NGƯỜI PHỤ TRÁCH / NHẬN BÀN GIAO</div>
              <div class="sn">(Ký, ghi rõ họ tên)</div>
              <div class="sp">${esc(g.person)}</div>
            </td>
            <td>
              <div class="st">NGƯỜI GIAO / ĐẠI DIỆN KHOA</div>
              <div class="sn">(Ký, ghi rõ họ tên)</div>
              <div class="sp">&nbsp;</div>
            </td>
          </tr>
        </table>
      </section>`;
    }).join('');

    return `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>Danh sách phân công thiết bị kèm mã QR (A4)</title><style>
      @page { size: A4 portrait; margin: 20mm 15mm 20mm 30mm; @top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 5pt; } }
      @page :first { @top-center { content: none; } }
      * { box-sizing: border-box; }
      body { font-family: "Times New Roman", Times, serif; font-size: 11.5pt; color: #000; background: #e2e8f0; margin: 0; padding: 12px; }
      .no-print { max-width: 210mm; margin: 0 auto 10px; background: #1e3a8a; color: #fff; padding: 8px 12px; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-family: system-ui, sans-serif; font-size: 13px; }
      .no-print button { border: none; background: #fff; color: #1e3a8a; font-weight: 800; padding: 6px 14px; border-radius: 6px; cursor: pointer; }
      .a4-sheet { width: 210mm; max-width: 100%; margin: 0 auto 14px; background: #fff; padding: 20mm 15mm 20mm 30mm; box-shadow: 0 2px 10px rgba(0,0,0,.15); }
      .nd-hdr { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
      .nd-hdr td { text-align: center; vertical-align: top; padding: 0; border: none; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; padding: 0; text-align: center; vertical-align: top; }
      .org-p { font-size: 12pt; font-weight: normal; text-transform: uppercase; line-height: 1.25; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; padding: 1pt 0 2.5pt; white-space: nowrap; }
      table.nd-ctr td.nd-sp { height: 1pt; font-size: 1pt; line-height: 1pt; }
      table.nd-ctr td.org-line { border-top: 0.75pt solid #000; height: 1pt; font-size: 1pt; line-height: 1pt; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; line-height: 1.25; white-space: nowrap; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; line-height: 1.25; padding: 1pt 0 3pt; white-space: nowrap; border-bottom: 1pt solid #000; }
      .dt { font-size: 10.5pt; font-style: italic; margin-top: 4px; }
      .doc-title { text-align: center; font-size: 13.5pt; font-weight: bold; margin: 8px 0 2px; letter-spacing: .2px; }
      .doc-sub { text-align: center; font-size: 11pt; font-style: italic; margin-bottom: 6px; }
      .meta-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; border: 0.75pt solid #333; background: #f8fafc; padding: 5px 8px; margin: 6px 0 8px; font-size: 10.5pt; }
      .mgr-name { font-size: 11.5pt; font-weight: bold; text-transform: uppercase; }
      .qr-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 3mm; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
      .std-qr-card { background: #fff; border: 1.5pt solid #0284c7; border-radius: 3mm; padding: 2.5mm; display: flex; flex-direction: column; justify-content: space-between; gap: 1.5mm; page-break-inside: avoid; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .std-qr-hdr { font-size: 7.4pt; font-weight: 900; text-align: center; color: #1e3a8a; border-bottom: 0.75pt solid #bae6fd; padding-bottom: 1mm; text-transform: uppercase; line-height: 1.25; }
      .std-qr-body { display: flex; align-items: center; gap: 2.5mm; flex: 1; }
      .std-qr-body img { width: 24mm; height: 24mm; flex-shrink: 0; border: 0.75pt solid #cbd5e1; border-radius: 2mm; padding: 1mm; }
      .std-qr-info { min-width: 0; flex: 1; font-size: 8.2pt; line-height: 1.3; word-break: break-word; }
      .std-qr-title { font-size: 9.2pt !important; }
      .std-qr-foot { font-size: 6.8pt; font-style: italic; text-align: center; color: #475569; border-top: 0.6pt dashed #cbd5e1; padding-top: 1mm; }
      .qr-tip { font-size: 9pt; font-style: italic; margin-top: 6px; color: #222; }
      .sign-tbl { width: 100%; border-collapse: collapse; margin-top: 12px; page-break-inside: avoid; break-inside: avoid; }
      .sign-tbl td { width: 50%; text-align: center; vertical-align: top; }
      .sign-tbl .st { font-weight: bold; font-size: 10.5pt; }
      .sign-tbl .sn { font-style: italic; font-size: 9.5pt; margin-top: 1px; }
      .sign-tbl .sp { font-weight: bold; font-size: 10.5pt; margin-top: 44px; }
      @media print {
        body { background: #fff; padding: 0; }
        .no-print { display: none !important; }
        .a4-sheet { width: auto; margin: 0; padding: 0; box-shadow: none; }
        .a4-sheet.brk { page-break-after: always; break-after: page; }
        .a4-sheet:not(.brk) { margin-bottom: 14mm; border-bottom: 1pt dashed #999; padding-bottom: 10mm; }
      }
    </style></head><body>
      <div class="no-print">
        <span>📋 Danh sách phân công trang thiết bị kèm mã QR (${groups.length} người/tua · ${totalDevsAll} thiết bị)</span>
        <button type="button" onclick="window.print()">🖨️ In A4 / Lưu PDF</button>
      </div>
      ${pagesHtml}
    </body></html>`;
  }

  function printA4HtmlDoc(docHtml) {
    if (typeof window.ndOpenSmartPrint === 'function') {
      window.ndOpenSmartPrint(docHtml, { orient: 'portrait', paper: 'A4', title: 'Danh sách phân công trang thiết bị kèm mã QR', fileName: `PhanCong_ThietBi_QR_${todayStr()}.docx` });
      return;
    }
    const win = window.open('', '_blank', 'width=1024,height=780');
    if (win && !win.closed) {
      win.document.open();
      win.document.write(docHtml);
      win.document.close();
      return;
    }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed; right:0; bottom:0; width:1px; height:1px; border:0; opacity:0;';
    document.body.appendChild(f);
    f.contentDocument.open();
    f.contentDocument.write(docHtml);
    f.contentDocument.close();
    setTimeout(() => {
      const rm = () => { try { f.remove(); } catch (e) {} };
      try { f.contentWindow.addEventListener('afterprint', rm, { once: true }); } catch (e) {}
      f.contentWindow.focus();
      f.contentWindow.print();
      setTimeout(rm, 60000);
    }, 350);
  }

  function downloadHtmlDoc(docHtml, filename) {
    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function exportPerPersonExcel(groups, opts) {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel (XLSX) chưa sẵn sàng. Vui lòng kiểm tra kết nối mạng.');
    const o = opts || {};
    const wb = XLSX.utils.book_new();
    // Sheet 1: Tổng hợp
    const sumRows = [
      ['DANH SÁCH PHÂN CÔNG QUẢN LÝ TRANG THIẾT BỊ'],
      [o.subTitle || ('Ngày xuất: ' + todayStr().split('-').reverse().join('/'))],
      [],
      ['STT', 'Người phụ trách / Tua trực', 'Số lượng máy', 'Danh sách thiết bị'],
    ];
    groups.forEach((g, idx) => {
      sumRows.push([idx + 1, g.person, g.devices.length, g.devices.map((d) => d.ten + (d.ma ? ' (' + d.ma + ')' : '')).join('; ')]);
    });
    const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
    wsSum['!cols'] = [{ wch: 6 }, { wch: 26 }, { wch: 14 }, { wch: 70 }];
    XLSX.utils.book_append_sheet(wb, wsSum, 'TongHop');

    // Sheet 2: Chi tiết tất cả + Link mã QR
    const allRows = [['STT', 'Người phụ trách / Tua trực', 'Mã TB', 'Tên thiết bị', 'Model', 'Serial', 'Vị trí', 'Tình trạng', 'Lịch vệ sinh', 'Ghi chú', 'Link mã QR']];
    let stt = 0;
    groups.forEach((g) => {
      g.devices.forEach((d) => {
        stt++;
        allRows.push([
          stt, g.person, d.ma || '', d.ten || '', d.model || '', d.serial || '',
          d.vi_tri || '', d.tinh_trang || '', d.lich_text || (d.chu_ky ? d.chu_ky + ' ngày' : ''),
          d.ghi_chu || '', eqDevQrUrl(d.id),
        ]);
      });
    });
    const wsAll = XLSX.utils.aoa_to_sheet(allRows);
    wsAll['!cols'] = [{ wch: 6 }, { wch: 22 }, { wch: 12 }, { wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 46 }];
    XLSX.utils.book_append_sheet(wb, wsAll, 'ChiTiet_TatCa');

    // Sheet riêng cho từng người (tối đa 30 sheet để file gọn)
    const usedNames = new Set(['TongHop', 'ChiTiet_TatCa']);
    groups.slice(0, 30).forEach((g, idx) => {
      const pRows = [
        ['PHÂN CÔNG QUẢN LÝ TRANG THIẾT BỊ — ' + g.person.toUpperCase()],
        [o.subTitle || ('Ngày: ' + todayStr().split('-').reverse().join('/'))],
        [],
        ['STT', 'Mã TB', 'Tên thiết bị', 'Model / Serial', 'Vị trí', 'Tình trạng', 'Lịch VS', 'Ghi chú', 'Link mã QR'],
      ];
      g.devices.forEach((d, i) => {
        pRows.push([
          i + 1, d.ma || '', d.ten || '', [d.model, d.serial].filter(Boolean).join(' / '),
          d.vi_tri || '', d.tinh_trang || '', d.lich_text || (d.chu_ky ? d.chu_ky + ' ngày' : ''),
          d.ghi_chu || '', eqDevQrUrl(d.id),
        ]);
      });
      const wsP = XLSX.utils.aoa_to_sheet(pRows);
      wsP['!cols'] = [{ wch: 6 }, { wch: 12 }, { wch: 28 }, { wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 46 }];
      let baseName = String(g.person || ('Nguoi_' + (idx + 1))).replace(/[\\/?*[\]:]/g, '').trim().slice(0, 26) || ('Nguoi_' + (idx + 1));
      let sName = baseName, suf = 2;
      while (usedNames.has(sName)) { sName = baseName.slice(0, 24) + '_' + (suf++); }
      usedNames.add(sName);
      XLSX.utils.book_append_sheet(wb, wsP, sName);
    });

    const slug = (o.fileSlug || 'PhanCongThietBi') + '_' + todayStr() + '.xlsx';
    XLSX.writeFile(wb, slug);
  }

  function getAutoPrintOpts() {
    const mode = $('eqAutoMode')?.value || 'rotate';
    const mInfo = AUTO_MODE_META[mode] || { label: '' };
    return {
      pageBreak: $('eqAutoPageBreak') ? $('eqAutoPageBreak').checked : true,
      subTitle: autoShiftLabel ? `Phân công cho: ${autoShiftLabel}` : `Đợt phân công tự động ngày ${todayStr().split('-').reverse().join('/')}`,
      modeLabel: mInfo.label.replace(/^[^\wÀ-ỹ]+\s*/u, ''),
      fileSlug: autoShiftDate ? ('PhanCongThietBi_TuaTruc_' + autoShiftDate) : 'PhanCongThietBi_TuDong',
    };
  }

  $('eqAutoPrintA4')?.addEventListener('click', () => {
    const groups = buildGroupsFromPlan();
    if (!groups.length) return say('⚠️ Chưa có danh sách phân công để in.', true, 'eqAutoMsg');
    printA4HtmlDoc(buildPerPersonQrA4Html(groups, getAutoPrintOpts()));
  });

  $('eqAutoExpHtml')?.addEventListener('click', () => {
    const groups = buildGroupsFromPlan();
    if (!groups.length) return say('⚠️ Chưa có danh sách phân công để xuất.', true, 'eqAutoMsg');
    const opts = getAutoPrintOpts();
    downloadHtmlDoc(buildPerPersonQrA4Html(groups, opts), `${opts.fileSlug}_${todayStr()}.html`);
    say('✅ Đã tải file HTML In A4 kèm đầy đủ mã QR từng thiết bị!', false, 'eqAutoMsg');
  });

  $('eqAutoExpXlsx')?.addEventListener('click', () => {
    const groups = buildGroupsFromPlan();
    if (!groups.length) return say('⚠️ Chưa có danh sách phân công để xuất Excel.', true, 'eqAutoMsg');
    exportPerPersonExcel(groups, getAutoPrintOpts());
    say('✅ Đã tải file Excel danh sách từng người kèm link mã QR!', false, 'eqAutoMsg');
  });

  $('eqAutoSum')?.addEventListener('click', (e) => {
    const bPr = e.target.closest('[data-auto-print-one]');
    if (bPr) {
      const nm = bPr.dataset.autoPrintOne;
      const groups = buildGroupsFromPlan(nm);
      if (groups.length) printA4HtmlDoc(buildPerPersonQrA4Html(groups, getAutoPrintOpts()));
      return;
    }
    const bHt = e.target.closest('[data-auto-html-one]');
    if (bHt) {
      const nm = bHt.dataset.autoHtmlOne;
      const groups = buildGroupsFromPlan(nm);
      if (groups.length) {
        const safe = nm.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
        downloadHtmlDoc(buildPerPersonQrA4Html(groups, getAutoPrintOpts()), `PhanCongThietBi_${safe || 'NhanSu'}_${todayStr()}.html`);
        say(`✅ Đã xuất file In A4 + QR riêng cho ${nm}!`, false, 'eqAutoMsg');
      }
    }
  });

  // Nút in A4 + QR theo từng người ngay từ Tab 1 (dữ liệu hiện tại đang lưu trên D1)
  $('eqBtnPrintByMgr')?.addEventListener('click', () => {
    const groups = buildGroupsFromCurrentList();
    if (!groups.length) return showToast('Chưa có thiết bị nào trong danh sách để in.');
    const last = getLastAutoAssign();
    const subTitle = (last && last.shiftLabel)
      ? `Phân công hiện hành (${last.shiftLabel} · cập nhật ${last.at || ''})`
      : `Danh sách phân công hiện hành ngày ${todayStr().split('-').reverse().join('/')}`;
    printA4HtmlDoc(buildPerPersonQrA4Html(groups, { pageBreak: true, subTitle, modeLabel: 'Theo phân công hiện tại' }));
  });

  // Tùy chỉnh cột
  $('eqBtnFields')?.addEventListener('click', () => { editFields = JSON.parse(JSON.stringify(state.customFields || [])); renderFieldsEditor(); say('', false, 'eqFieldsMsg'); $('eqFieldsModal').style.display = 'flex'; });
  $('eqFieldsCancel')?.addEventListener('click', () => { $('eqFieldsModal').style.display = 'none'; });
  $('eqFieldAddRow')?.addEventListener('click', () => { syncEditFieldsFromDom(); editFields.push({ key: '', label: '', type: 'text', show: false, options: [] }); renderFieldsEditor(); });
  $('eqFieldResetDef')?.addEventListener('click', () => { if (!confirm('Khôi phục bộ 11 trường mở rộng mẫu?')) return; editFields = JSON.parse(JSON.stringify(DEF_FIELDS)); renderFieldsEditor(); });
  $('eqFieldPresets')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-p]'); if (!b) return;
    syncEditFieldsFromDom();
    const [lbl, tp, opts] = b.dataset.p.split('|');
    if (editFields.some((f) => norm(f.label) === norm(lbl))) return say('Trường "' + lbl + '" đã có.', true, 'eqFieldsMsg');
    editFields.push({ key: '', label: lbl, type: tp || 'text', show: tp === 'date', options: opts ? opts.split(',') : [] });
    renderFieldsEditor(); say('', false, 'eqFieldsMsg');
  });
  $('eqFieldsList')?.addEventListener('change', (e) => {
    if (e.target.classList.contains('ef-type')) { const opt = e.target.closest('.eq-f-row').querySelector('.ef-opts'); const s = e.target.value === 'select'; opt.disabled = !s; opt.style.opacity = s ? '1' : '.45'; }
  });
  $('eqFieldsList')?.addEventListener('click', (e) => {
    const row = e.target.closest('.eq-f-row'); if (!row) return;
    const i = +row.dataset.i, bMv = e.target.closest('[data-mv]');
    if (bMv) { syncEditFieldsFromDom(); const j = i + Number(bMv.dataset.mv); if (j >= 0 && j < editFields.length) { const t = editFields[i]; editFields[i] = editFields[j]; editFields[j] = t; renderFieldsEditor(); } return; }
    if (e.target.closest('[data-rm]')) { syncEditFieldsFromDom(); editFields.splice(i, 1); renderFieldsEditor(); }
  });
  $('eqFieldsSave')?.addEventListener('click', async function () {
    syncEditFieldsFromDom();
    const valid = editFields.filter((f) => f.label && f.label.trim());
    this.disabled = true; say('⏳ Đang lưu...', false, 'eqFieldsMsg');
    const r = await apiFetch('POST', 'tb_fields_save', { fields: JSON.stringify(valid), user: loggedUser, token: loggedToken });
    this.disabled = false;
    if (r && r.success) { state.customFields = r.customFields || valid; $('eqFieldsModal').style.display = 'none'; renderList(); say('✅ ' + r.message); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true, 'eqFieldsMsg');
  });

  // Tab 1 table actions
  $('eqListWrap')?.addEventListener('change', (e) => { if (e.target.classList.contains('eq-list-chk')) syncListSelBtn(); });
  $('eqListWrap')?.addEventListener('click', async (e) => {
    const bQr = e.target.closest('[data-qr]'); if (bQr) { const d = state.list.find((x) => x.id === bQr.dataset.qr); if (d) openQrForDevices([d]); return; }
    const bOnly = e.target.closest('[data-only-mgr]'); if (bOnly) { $('eqFilterMgr').value = bOnly.dataset.onlyMgr; renderList(); return; }
    const bSelMgr = e.target.closest('[data-sel-mgr]');
    if (bSelMgr) {
      const k = bSelMgr.dataset.selMgr;
      document.querySelectorAll('#eqListWrap .eq-list-chk').forEach((c) => { const d = state.list.find((x) => x.id === c.value); if (d && mgrKeyOf(d.nguoi_phu_trach) === k) c.checked = true; });
      syncListSelBtn(); return;
    }
    const bOpenSc = e.target.closest('[data-open-sc]');
    if (bOpenSc) { const rec = (state.repairs || []).find((x) => x.id === bOpenSc.dataset.openSc); if (rec) openRepairModal(rec, [rec.tb_id], false); return; }
    const bOpenDc = e.target.closest('[data-open-dc]');
    if (bOpenDc) { const rec = (state.transfers || []).find((x) => x.id === bOpenDc.dataset.openDc); if (rec) openTransferModal(rec, []); return; }
    const bVw = e.target.closest('[data-view]'); if (bVw) { const d = state.list.find((x) => x.id === bVw.dataset.view); if (d) openViewModal(d); return; }
    const bDc = e.target.closest('[data-dc]'); if (bDc) return openTransferModal(null, [bDc.dataset.dc]);
    const bFix = e.target.closest('[data-fix]'); if (bFix) return openRepairModal(null, [bFix.dataset.fix], false);
    const bVs = e.target.closest('[data-vs]'); if (bVs) return openLogForm([bVs.dataset.vs]);
    const bEd = e.target.closest('[data-edit]'); if (bEd) { const d = state.list.find((x) => x.id === bEd.dataset.edit); if (d) openDevForm(d); return; }
    const bDl = e.target.closest('[data-del]');
    if (bDl) {
      const d = state.list.find((x) => x.id === bDl.dataset.del); if (!d) return;
      if (!confirm(`Xóa thiết bị "${d.ten}"${d.ma ? ' (' + d.ma + ')' : ''}?`)) return;
      const r = await apiFetch('POST', 'tb_del', { id: d.id, user: loggedUser, token: loggedToken });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi xóa.'), !(r && r.success));
      if (r && r.success) loadAll();
    }
  });

  // Quick actions inside Hồ sơ thiết bị
  $('eqViewBody')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-vw-open-qr]')) { if ($('eqViewModal')) $('eqViewModal').style.display = 'none'; openDevQrScanner(); return; }
    const bQr = e.target.closest('[data-vw-qr]'); if (bQr) { const d = state.list.find((x) => x.id === bQr.dataset.vwQr); if (d) openQrForDevices([d]); return; }
    const bSnap = e.target.closest('[data-vw-snap]');
    if (bSnap) {
      const d = state.list.find((x) => x.id === (bSnap.dataset.phDev || viewingDevId));
      if (d && !(bSnap.dataset.phPhase === 'finish' && warnTooSoon(d))) openLiveCheckCamera(d, bSnap.dataset.phPhase || 'start');
      return;
    }
    const bViewPh = e.target.closest('[data-vw-photo]');
    if (bViewPh) {
      openEvidencePhotoViewer(bViewPh.dataset.vwPhoto, bViewPh.dataset.vwPtitle, bViewPh.dataset.vwPsub, bViewPh.dataset.vwPurl);
      return;
    }
    const bDchk = e.target.closest('[data-vw-dcheck]');
    if (bDchk) {
      if (viewingDevViewOnlyQr) {
        showToast('🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để Check-in / Check-out!', 'warn', 4000);
        return;
      }
      const d = state.list.find((x) => x.id === bDchk.dataset.vwDcheck);
      if (d) {
        const ctype = bDchk.dataset.vwCtype || (isTuaTrucDev(d) ? 'shift_checkin' : 'weekly_check');
        const phase = bDchk.dataset.vwPhase || (ctype === 'shift_checkin' ? 'finish' : 'start');
        if (phase === 'finish' && warnTooSoon(d)) return;
        const needPh = !isTuaTrucDev(d) && !!String(d.nguoi_phu_trach || '').trim() && ctype === 'weekly_check';
        const readyPh = (pendingCheckPhoto && pendingCheckPhoto.devId === d.id && pendingCheckPhoto.phase === phase) ? pendingCheckPhoto : null;
        if (needPh && !readyPh) {
          openLiveCheckCamera(d, phase, { via: 'manual' });
          return;
        }
        const machSt = ($('eqVwMachSt')?.value || '').trim();
        const battSt = ($('eqVwBattSt')?.value || '').trim();
        const chkNote = ($('eqVwChkNote')?.value || '').trim();
        const pinEl = $('eqVwPinOk'), logEl = $('eqVwLogVs');
        const pinOk = ctype === 'weekly_check' ? (pinEl ? !!pinEl.checked : (phase === 'finish')) : false;
        const logVs = ctype === 'weekly_check' && phase === 'finish' ? (logEl ? !!logEl.checked : true) : false;
        bDchk.disabled = true;
        const oldLbl = bDchk.textContent;
        bDchk.textContent = readyPh ? '⏳ Đang tải ảnh & lưu...' : '⏳ Đang lưu...';
        triggerDailyCheck(d, {
          via: (readyPh && readyPh.via) || 'manual', checkType: ctype, phase,
          machineStatus: machSt, batteryStatus: battSt, note: chkNote,
          photoB64: readyPh ? readyPh.b64 : '', photoMime: readyPh ? readyPh.mime : '', photoSource: readyPh ? 'live_camera' : '',
          pinOk, logVs, veSinh: ctype === 'weekly_check' && phase === 'finish' && !!readyPh && isVsDue(d), refreshModal: true,
        }).finally(() => { bDchk.disabled = false; bDchk.textContent = oldLbl; });
      }
      return;
    }
    const bDchkRm = e.target.closest('[data-vw-dcheck-rm]');
    if (bDchkRm) {
      const d = state.list.find((x) => x.id === bDchkRm.dataset.vwDcheckRm);
      if (d && confirm(`Bỏ đánh dấu đã check hôm nay của "${d.ten}"?`)) {
        bDchkRm.disabled = true;
        triggerDailyCheck(d, { remove: true, refreshModal: true }).finally(() => { bDchkRm.disabled = false; });
      }
      return;
    }
    const bLg = e.target.closest('[data-vw-login]');
    if (bLg) { pendingViewDevId = bLg.dataset.vwLogin; pendingViewOnlyQr = !!viewingDevViewOnlyQr; openQrLoginPrompt('📱 Đăng nhập tài khoản để xem/thao tác thiết bị này.'); return; }
    const bCl = e.target.closest('[data-vw-clean]'); if (bCl) { $('eqViewModal').style.display = 'none'; openLogForm([bCl.dataset.vwClean], 'Vệ sinh'); return; }
    const bStOpen = e.target.closest('[data-vw-st-open]');
    if (bStOpen) {
      const box = $('eqVwStatusBox');
      if (box) { box.classList.toggle('open'); if (box.classList.contains('open')) $('eqVwStatusSel')?.focus(); }
      return;
    }
    const bStSave = e.target.closest('[data-vw-st-save]');
    if (bStSave) {
      const tbId = bStSave.dataset.vwStSave;
      const newTT = ($('eqVwStatusSel')?.value || '').trim();
      const note = ($('eqVwStatusNote')?.value || '').trim();
      const msgEl = $('eqVwStatusMsg');
      bStSave.disabled = true;
      if (msgEl) { msgEl.style.color = '#1d4ed8'; msgEl.textContent = '⏳ Đang lưu tình trạng lên Cloudflare D1...'; }
      apiFetch('POST', 'tb_status_save', { tb_id: tbId, tinh_trang: newTT, ghi_chu: note, user: loggedUser, token: loggedToken }).then(async (r) => {
        bStSave.disabled = false;
        if (r && r.success) {
          await loadAll();
          const updated = state.list.find((x) => x.id === tbId);
          if (updated) openViewModal(updated);
          say('✅ ' + r.message);
        } else {
          if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((r && r.message) || 'Lưu tình trạng thất bại.'); }
        }
      }).catch((err) => {
        bStSave.disabled = false;
        if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Lỗi mạng: ' + err.message; }
      });
      return;
    }
    const bEd = e.target.closest('[data-vw-edit]'); if (bEd) { const d = state.list.find((x) => x.id === bEd.dataset.vwEdit); if (d) { $('eqViewModal').style.display = 'none'; openDevForm(d); } return; }
    const bDc = e.target.closest('[data-vw-dc]'); if (bDc) { $('eqViewModal').style.display = 'none'; openTransferModal(null, [bDc.dataset.vwDc]); return; }
    const bDcPr = e.target.closest('[data-vw-dc-pr]'); if (bDcPr) { const t = (state.transfers || []).find((x) => x.id === bDcPr.dataset.vwDcPr); if (t) openPrintTransferMinutes(t); return; }
    const bScPr = e.target.closest('[data-vw-sc-pr]'); if (bScPr) { const r = (state.repairs || []).find((x) => x.id === bScPr.dataset.vwScPr); if (r) openPrintRepairMinutes([r]); return; }
    const bFix = e.target.closest('[data-vw-fix]'); if (bFix) { $('eqViewModal').style.display = 'none'; openRepairModal(null, [bFix.dataset.vwFix], false); return; }
    const bLog = e.target.closest('[data-vw-log]'); if (bLog) { $('eqViewModal').style.display = 'none'; openLogForm([bLog.dataset.vwLog], 'Kiểm tra'); return; }
  });
  $('eqLiveCamClose')?.addEventListener('click', closeLiveCheckCamera);
  $('eqLiveCamFlip')?.addEventListener('click', () => {
    liveCamFacing = liveCamFacing === 'environment' ? 'user' : 'environment';
    startLiveCheckCameraStream();
  });
  $('eqLiveCamTorch')?.addEventListener('click', async () => {
    if (!liveCamStream) return;
    const track = liveCamStream.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      liveCamTorchOn = !liveCamTorchOn;
      await track.applyConstraints({ advanced: [{ torch: liveCamTorchOn }] });
      if ($('eqLiveCamTorch')) $('eqLiveCamTorch').textContent = liveCamTorchOn ? '🔦 Đèn: Bật' : '🔦 Đèn pin';
    } catch (e) { liveCamTorchOn = false; }
  });
  $('eqLiveCamSnapBtn')?.addEventListener('click', () => {
    const shot = captureLiveVideoFrameWithWatermark();
    if (!shot) return;
    liveCamShot = shot;
    stopLiveCheckCamera();
    if ($('eqLiveCamVideo')) $('eqLiveCamVideo').style.display = 'none';
    if ($('eqLiveCamHud')) $('eqLiveCamHud').style.display = 'none';
    const imgEl = $('eqLiveCamSnapImg');
    if (imgEl) { imgEl.src = shot.dataUrl; imgEl.style.display = 'block'; }
    if ($('eqLiveCamSnapBtn')) $('eqLiveCamSnapBtn').style.display = 'none';
    if ($('eqLiveCamTools')) $('eqLiveCamTools').style.display = 'none';
    if ($('eqLiveCamRetry')) $('eqLiveCamRetry').style.display = '';
    const useBtn = $('eqLiveCamUseBtn');
    const isCustomUse = !!(liveCamCtx && liveCamCtx.onUse);
    if (useBtn) {
      useBtn.style.display = '';
      useBtn.textContent = isCustomUse ? '✅ Dùng ảnh này' : '✅ Dùng ảnh & điền thông tin';
    }
    setLiveCamStatus(
      isCustomUse
        ? `✅ Đã chụp trực tiếp & gắn ngày giờ (${shot.stampedAt} · ~${shot.sizeKB} KB). Bấm "✅ Dùng ảnh này" để xác nhận!`
        : `✅ Đã chụp trực tiếp & gắn ngày giờ (${shot.stampedAt} · ~${shot.sizeKB} KB). Bấm "✅ Dùng ảnh & điền thông tin" để nhập tình trạng máy!`,
      'ok'
    );
  });
  $('eqLiveCamRetry')?.addEventListener('click', () => {
    startLiveCheckCameraStream();
  });
  $('eqLiveCamUseBtn')?.addEventListener('click', () => {
    if (!liveCamShot) return;
    const shot = liveCamShot;
    const ctx = liveCamCtx;
    closeLiveCheckCamera();
    if (ctx && ctx.onUse) { ctx.onUse(shot); return; }
    pendingCheckPhoto = shot;
    // Nếu hồ sơ máy chưa mở hoặc đang xem máy khác -> mở lại đúng hồ sơ máy để hiện khung điền thông tin
    const fieldsBox0 = $('eqVwFieldsBox');
    if (!fieldsBox0 || viewingDevId !== shot.devId) {
      const dv = (state.list || []).find((x) => x.id === shot.devId);
      if (dv) openViewModal(dv);
    }
    const startBar = $('eqVwStartCamBar');
    if (startBar) startBar.style.display = 'none';
    const fieldsBox = $('eqVwFieldsBox');
    if (fieldsBox) fieldsBox.style.display = 'grid';
    const prevBox = $('eqVwPhotoPrev');
    if (prevBox) {
      prevBox.style.display = '';
      prevBox.innerHTML = `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"><img src="${escAttr(shot.dataUrl)}" alt="Preview" style="max-height:110px; max-width:180px; border-radius:6px; border:1.5px solid #22c55e;"><div style="font-size:.71rem; color:#15803d; font-weight:700;">✅ Chụp Camera trực tiếp: ${esc(shot.stampedAt)}<br>📦 Dung lượng sau nén: ~${shot.sizeKB} KB · Đã sẵn sàng gửi!</div></div>`;
    }
    showToast(
      shot.phase === 'finish'
        ? '✅ Đã chụp ảnh Check-out! Hãy điền tình trạng máy, pin bên dưới rồi bấm "💾 Xác nhận & Gửi Check-out".'
        : '✅ Đã chụp ảnh Check-in! Hãy điền tình trạng máy, pin bên dưới rồi bấm "💾 Xác nhận & Gửi Check-in".',
      'ok',
      4000
    );
    setTimeout(() => {
      try {
        if ($('eqVwFieldsBox')) $('eqVwFieldsBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const battIn = $('eqVwBattSt'), machIn = $('eqVwMachSt');
        if (battIn && !battIn.value.trim()) battIn.focus();
        else if (machIn) machIn.focus();
      } catch (e) {}
    }, 80);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && liveCamStream) stopLiveCheckCamera(); });
  $('eqPhotoClose')?.addEventListener('click', () => { if ($('eqPhotoModal')) $('eqPhotoModal').style.display = 'none'; });

  // Tab 2 Repair actions & multi-device save + print
  $('eqRepairWrap')?.addEventListener('change', (e) => { if (e.target.classList.contains('eq-sc-chk')) syncScSelBtn(); });
  $('eqScBtnPrintBB')?.addEventListener('click', () => {
    const ids = [...document.querySelectorAll('#eqRepairWrap .eq-sc-chk:checked')].map((c) => c.value);
    const recs = ids.map((id) => (state.repairs || []).find((x) => x.id === id)).filter(Boolean);
    openPrintRepairMinutes(recs);
  });
  $('eqRepairWrap')?.addEventListener('click', async (e) => {
    const bQr = e.target.closest('[data-sc-qr]'); if (bQr) { const r = (state.repairs || []).find((x) => x.id === bQr.dataset.scQr); if (r) openQrForRepair(r); return; }
    const bPr = e.target.closest('[data-sc-print]'); if (bPr) { const rec = (state.repairs || []).find((x) => x.id === bPr.dataset.scPrint); if (rec) openPrintRepairMinutes([rec]); return; }
    const bEd = e.target.closest('[data-sc-edit]'); if (bEd) { const rec = (state.repairs || []).find((x) => x.id === bEd.dataset.scEdit); if (rec) openRepairModal(rec, [rec.tb_id], false); return; }
    const bDn = e.target.closest('[data-sc-done]'); if (bDn) { const rec = (state.repairs || []).find((x) => x.id === bDn.dataset.scDone); if (rec) openRepairModal(rec, [rec.tb_id], true); return; }
    const bDl = e.target.closest('[data-sc-del]');
    if (bDl) {
      const rec = (state.repairs || []).find((x) => x.id === bDl.dataset.scDel); if (!rec) return;
      if (!confirm(`Xóa phiếu sửa chữa "${rec.ten}" (${dmy(rec.ngay_bao)})?`)) return;
      const r = await apiFetch('POST', 'tb_sc_del', { id: rec.id, user: loggedUser, token: loggedToken });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi xóa phiếu.'), !(r && r.success));
      if (r && r.success) loadAll();
    }
  });
  $('eqScAddDevBtn')?.addEventListener('click', () => {
    const id = $('eqScAddDevSel').value; if (!id) return;
    if (!scPickedDevIds.includes(id)) scPickedDevIds.push(id);
    $('eqScAddDevSel').value = '';
    renderScPickedChips();
  });
  $('eqScPickedChips')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm-sc-dev]'); if (!b) return;
    scPickedDevIds = scPickedDevIds.filter((x) => x !== b.dataset.rmScDev);
    renderScPickedChips();
  });
  $('eqScCancel')?.addEventListener('click', () => { $('eqRepairModal').style.display = 'none'; });
  $('eqScTrangThai')?.addEventListener('change', function () {
    if (this.value === 'Đã sửa xong' && !$('eqScNgayXong').value) $('eqScNgayXong').value = state.today || todayStr();
    if (this.value === 'Đang sửa' && !$('eqScNgayGui').value) $('eqScNgayGui').value = state.today || todayStr();
  });
  async function saveRepairTicket(andPrint) {
    const isEdit = !!$('eqScId').value;
    const tbIds = isEdit ? [$('eqScDev').value].filter(Boolean) : (scPickedDevIds.length ? scPickedDevIds.slice() : [$('eqScAddDevSel').value].filter(Boolean));
    const moTa = $('eqScMoTa').value.trim();
    if (!tbIds.length) return say('⚠️ Vui lòng chọn ít nhất 1 thiết bị.', true, 'eqScMsg');
    if (!moTa) return say('⚠️ Vui lòng nhập mô tả lỗi / tình trạng hư hỏng.', true, 'eqScMsg');
    const b1 = $('eqScSave'), b2 = $('eqScSavePrint');
    b1.disabled = true; b2.disabled = true; say('⏳ Đang lưu phiếu sửa chữa...', false, 'eqScMsg');
    const r = await apiFetch('POST', 'tb_sc_save', {
      id: $('eqScId').value, tb_id: tbIds[0], tb_ids: isEdit ? '' : JSON.stringify(tbIds),
      ngay_bao: $('eqScNgayBao').value, nguoi_bao: $('eqScNguoiBao').value.trim(),
      muc_do: $('eqScMucDo').value, trang_thai: $('eqScTrangThai').value, mo_ta_loi: moTa,
      don_vi_sua: $('eqScDonVi').value.trim(), ngay_gui: $('eqScNgayGui').value, ngay_xong: $('eqScNgayXong').value,
      noi_dung_sua: $('eqScNoiDung').value.trim(), chi_phi: $('eqScChiPhi').value,
      nguoi_nghiem_thu: $('eqScNghiemThu').value.trim(), ghi_chu: $('eqScGhiChu').value.trim(),
      update_tt: $('eqScUpdTT').checked ? '1' : '0', auto_log: $('eqScAutoLog').checked ? '1' : '0',
      user: loggedUser, token: loggedToken,
    });
    b1.disabled = false; b2.disabled = false;
    if (r && r.success) {
      $('eqRepairModal').style.display = 'none'; say('✅ ' + r.message);
      await loadAll($('eqLogMonth').value);
      if (andPrint) {
        const ids = Array.isArray(r.ids) && r.ids.length ? r.ids : (r.id ? [r.id] : []);
        const recs = ids.map((id) => (state.repairs || []).find((x) => x.id === id)).filter(Boolean);
        if (recs.length) openPrintRepairMinutes(recs);
      }
    } else say('⚠️ ' + ((r && r.message) || 'Lưu phiếu thất bại.'), true, 'eqScMsg');
  }
  $('eqScSave')?.addEventListener('click', () => saveRepairTicket(false));
  $('eqScSavePrint')?.addEventListener('click', () => saveRepairTicket(true));

  // Tab 3 Transfer actions & form save + print
  $('eqTransferWrap')?.addEventListener('click', async (e) => {
    const bQr = e.target.closest('[data-dc-qr]'); if (bQr) { const t = (state.transfers || []).find((x) => x.id === bQr.dataset.dcQr); if (t) openQrForTransfer(t); return; }
    const bPr = e.target.closest('[data-dc-print]'); if (bPr) { const t = (state.transfers || []).find((x) => x.id === bPr.dataset.dcPrint); if (t) openPrintTransferMinutes(t); return; }
    const bRetPr = e.target.closest('[data-dc-ret-print]'); if (bRetPr) { const t = (state.transfers || []).find((x) => x.id === bRetPr.dataset.dcRetPrint); if (t) openPrintReturnMinutes(t); return; }
    const bEd = e.target.closest('[data-dc-edit]'); if (bEd) { const t = (state.transfers || []).find((x) => x.id === bEd.dataset.dcEdit); if (t) openTransferModal(t, []); return; }
    const bRet = e.target.closest('[data-dc-ret]');
    if (bRet) {
      const t = (state.transfers || []).find((x) => x.id === bRet.dataset.dcRet);
      if (t) openReturnModal(t);
      return;
    }
    const bDl = e.target.closest('[data-dc-del]');
    if (bDl) {
      const t = (state.transfers || []).find((x) => x.id === bDl.dataset.dcDel); if (!t) return;
      if (!confirm(`Xóa phiếu điều chuyển → "${t.khoa_nhan}" (${dmy(t.ngay_chuyen)})?`)) return;
      const r = await apiFetch('POST', 'tb_dc_del', { id: t.id, user: loggedUser, token: loggedToken });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi xóa phiếu.'), !(r && r.success));
      if (r && r.success) loadAll();
    }
  });
  $('eqDcAddDevBtn')?.addEventListener('click', () => { addDevToDcForm($('eqDcAddDevSel').value); $('eqDcAddDevSel').value = ''; });
  $('eqDcItemsWrap')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm-dc-item]'); if (!b) return;
    syncDcItemsFromDom(); dcFormItems.splice(+b.dataset.rmDcItem, 1); renderDcItemsEditor();
  });
  $('eqDcTrangThai')?.addEventListener('change', function () {
    const isRet = this.value === 'Đã thu hồi';
    $('eqDcNgayTraWrap').style.display = isRet ? '' : 'none';
    if (isRet && !$('eqDcNgayTra').value) $('eqDcNgayTra').value = state.today || todayStr();
  });
  $('eqDcCancel')?.addEventListener('click', () => { $('eqTransferModal').style.display = 'none'; });
  async function saveTransferTicket(andPrint) {
    syncDcItemsFromDom();
    const khoaNhan = $('eqDcKhoaNhan').value.trim();
    if (!khoaNhan) return say('⚠️ Vui lòng nhập Khoa / Phòng nhận thiết bị.', true, 'eqDcMsg');
    if (!dcFormItems.length) {
      const quickId = $('eqDcAddDevSel').value;
      if (quickId) addDevToDcForm(quickId);
    }
    if (!dcFormItems.length) return say('⚠️ Vui lòng thêm ít nhất 1 thiết bị vào phiếu điều chuyển.', true, 'eqDcMsg');
    const b1 = $('eqDcSave'), b2 = $('eqDcSavePrint');
    b1.disabled = true; b2.disabled = true; say('⏳ Đang lưu phiếu điều chuyển...', false, 'eqDcMsg');
    const r = await apiFetch('POST', 'tb_dc_save', {
      id: $('eqDcId').value, so_phieu: $('eqDcSoPhieu').value.trim(), loai: $('eqDcLoai').value,
      khoa_nhan: khoaNhan, ngay_chuyen: $('eqDcNgayChuyen').value, ngay_du_kien_tra: $('eqDcNgayDkTra').value,
      ngay_tra: $('eqDcNgayTra').value, trang_thai: $('eqDcTrangThai').value,
      nguoi_giao: $('eqDcNguoiGiao').value.trim(), chuc_vu_giao: $('eqDcCvGiao').value.trim(),
      nguoi_nhan: $('eqDcNguoiNhan').value.trim(), chuc_vu_nhan: $('eqDcCvNhan').value.trim(),
      nguoi_ky_giao: $('eqDcKyGiao').value.trim(), nguoi_ky_nhan: $('eqDcKyNhan').value.trim(),
      nguoi_duyet: $('eqDcDuyet').value.trim(), ly_do: $('eqDcLyDo').value.trim(),
      items: JSON.stringify(dcFormItems), ghi_chu: $('eqDcGhiChu').value.trim(),
      update_tt: $('eqDcUpdTT').checked ? '1' : '0', auto_log: $('eqDcAutoLog').checked ? '1' : '0',
      user: loggedUser, token: loggedToken,
    });
    b1.disabled = false; b2.disabled = false;
    if (r && r.success) {
      $('eqTransferModal').style.display = 'none'; say('✅ ' + r.message);
      await loadAll($('eqLogMonth').value);
      if (andPrint && r.id) {
        const rec = (state.transfers || []).find((x) => x.id === r.id);
        if (rec) openPrintTransferMinutes(rec);
      }
    } else say('⚠️ ' + ((r && r.message) || 'Lưu phiếu điều chuyển thất bại.'), true, 'eqDcMsg');
  }
  $('eqDcSave')?.addEventListener('click', () => saveTransferTicket(false));
  $('eqDcSavePrint')?.addEventListener('click', () => saveTransferTicket(true));

  // Tab 4 Schedule actions
  $('eqSchedWrap')?.addEventListener('click', (e) => { const bVs = e.target.closest('[data-vs]'); if (bVs) openLogForm([bVs.dataset.vs]); });
  $('eqSchedWrap')?.addEventListener('change', (e) => { if (e.target.classList.contains('eq-chk')) syncBulkBtn(); });
  $('eqSelDue')?.addEventListener('click', () => { document.querySelectorAll('#eqSchedWrap .eq-chk').forEach((c) => { c.checked = c.dataset.due === '1'; }); syncBulkBtn(); });
  $('eqBulkClean')?.addEventListener('click', () => { const ids = [...document.querySelectorAll('#eqSchedWrap .eq-chk:checked')].map((c) => c.value); if (ids.length) openLogForm(ids); });
  $('eqMaintSave')?.addEventListener('click', async function () {
    this.disabled = true;
    const r = await apiFetch('POST', 'tb_maint_cfg', { title: $('eqMaintTitle').value.trim(), note: $('eqMaintNote').value.trim(), user: loggedUser, token: loggedToken });
    this.disabled = false;
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi lưu cấu hình.'), !(r && r.success));
    if (r && r.success) { state.maintTitle = r.maintTitle; state.maintNote = r.maintNote; if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData(); }
  });

  // Tab 5 Log actions
  $('eqLogLoad')?.addEventListener('click', () => loadAll($('eqLogMonth').value));
  $('eqLogAllTime')?.addEventListener('click', () => { $('eqLogMonth').value = ''; loadAll(''); });
  $('eqLogWrap')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del-log]'); if (!b) return;
    if (!confirm('Xóa dòng nhật ký này?')) return;
    const r = await apiFetch('POST', 'tb_vs_del', { id: b.dataset.delLog, user: loggedUser, token: loggedToken });
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi xóa nhật ký.'), !(r && r.success));
    if (r && r.success) loadAll($('eqLogMonth').value);
  });

  // Device form save
  $('eqFCancel')?.addEventListener('click', () => { $('eqFormModal').style.display = 'none'; });
  $('eqFAssignMode')?.addEventListener('change', function () {
    const inp = $('eqFPhuTrach');
    if (!inp) return;
    if (this.value === 'tua_truc' && !isTuaTrucName(inp.value)) inp.value = 'Tua trực';
    else if (this.value === 'person' && isTuaTrucName(inp.value)) inp.value = '';
  });
  $('eqFSave')?.addEventListener('click', async function () {
    const ten = $('eqFTen').value.trim(); if (!ten) return say('⚠️ Vui lòng nhập tên thiết bị.', true, 'eqFMsg');
    const extra = {}; document.querySelectorAll('#eqFExtraGrid .eq-ex-in').forEach((el) => { const v = String(el.value || '').trim(); if (v !== '') extra[el.dataset.k] = v; });
    this.disabled = true; say('⏳ Đang lưu...', false, 'eqFMsg');
    const r = await apiFetch('POST', 'tb_save', {
      id: $('eqFId').value, ma: $('eqFMa').value.trim(), ten, model: $('eqFModel').value.trim(),
      serial: $('eqFSerial').value.trim(), vi_tri: $('eqFViTri').value.trim(), tinh_trang: $('eqFTinhTrang').value,
      chu_ky: $('eqFChuKy').value, lich_text: $('eqFLichText').value.trim(), ngay_vs_cuoi: $('eqFCuoi').value,
      ngay_vs_tiep: $('eqFTiep').value, nguoi_phu_trach: $('eqFPhuTrach').value.trim(), assign_mode: $('eqFAssignMode') ? $('eqFAssignMode').value : 'person', ghi_chu: $('eqFGhiChu').value.trim(),
      ...($('eqFPhuKien') ? { phu_kien: $('eqFPhuKien').value.trim() } : {}),
      ...($('eqFNhom') ? { nhom: $('eqFNhom').value.trim() } : {}),
      no_vs: $('eqFNoVs')?.checked ? '1' : '0',
      no_checkin: $('eqFNoCheckin')?.checked ? '1' : '0',
      extra: JSON.stringify(extra), user: loggedUser, token: loggedToken,
    });
    this.disabled = false;
    if (r && r.success) { $('eqFormModal').style.display = 'none'; say('✅ ' + r.message); loadAll(); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true, 'eqFMsg');
  });

  // Log form save
  $('eqLCancel')?.addEventListener('click', () => { $('eqLogModal').style.display = 'none'; });
  $('eqLSave')?.addEventListener('click', async function () {
    let ids = pickedLogIds.slice();
    if (!ids.length) { const p = $('eqLPickDev').value; if (!p) return say('⚠️ Vui lòng chọn thiết bị.', true, 'eqLMsg'); ids = [p]; }
    this.disabled = true; say('⏳ Đang lưu...', false, 'eqLMsg');
    const r = await apiFetch('POST', 'tb_vs_save', {
      tb_ids: JSON.stringify(ids), ngay: $('eqLNgay').value, loai: $('eqLLoai').value,
      ket_qua: $('eqLKq').value, nguoi_thuc_hien: $('eqLNguoi').value.trim(), ghi_chu: $('eqLNote').value.trim(),
      update_tt: $('eqLUpdTT').checked ? '1' : '0', user: loggedUser, token: loggedToken,
    });
    this.disabled = false;
    if (r && r.success) { $('eqLogModal').style.display = 'none'; say('✅ ' + r.message); loadAll($('eqLogMonth').value); }
    else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true, 'eqLMsg');
  });

  // Import Excel
  $('eqBtnImport')?.addEventListener('click', () => { impWb = null; impItems = []; impNewFields = []; $('eqImpFile').value = ''; $('eqImpSheet').style.display = 'none'; $('eqImpInfo').textContent = ''; $('eqImpPreview').innerHTML = ''; $('eqImpRun').disabled = true; say('', false, 'eqImpMsg'); $('eqImportModal').style.display = 'flex'; });
  $('eqImpCancel')?.addEventListener('click', () => { $('eqImportModal').style.display = 'none'; });
  $('eqImpFile')?.addEventListener('change', async function () {
    const file = this.files && this.files[0]; if (!file) return;
    if (typeof XLSX === 'undefined') { say('⚠️ Thư viện Excel chưa tải xong.', true, 'eqImpMsg'); return; }
    try {
      const buf = await file.arrayBuffer(); impWb = (window.XLSXRead || XLSX).read(buf, { type: 'array', cellDates: true });
      const names = impWb.SheetNames || [];
      $('eqImpSheet').innerHTML = names.map((n) => `<option value="${escAttr(n)}">${esc(n)}</option>`).join('');
      $('eqImpSheet').style.display = names.length > 1 ? '' : 'none';
      parseSheetToItems(names[0]); say('', false, 'eqImpMsg');
    } catch (err) { say('❌ Không đọc được file Excel: ' + err.message, true, 'eqImpMsg'); }
  });
  $('eqImpSheet')?.addEventListener('change', function () { parseSheetToItems(this.value); });
  $('eqImpAutoCols')?.addEventListener('change', () => { if (impWb && $('eqImpSheet').value) parseSheetToItems($('eqImpSheet').value); });
  $('eqImpRun')?.addEventListener('click', async function () {
    if (!impItems.length) return;
    const mode = $('eqImpMode').value;
    if (mode === 'replace' && !confirm(`XÓA TOÀN BỘ danh sách máy hiện có và thay bằng ${impItems.length} máy từ file Excel?`)) return;
    this.disabled = true; say('⏳ Đang nhập dữ liệu lên D1...', false, 'eqImpMsg');
    const payload = { mode, items: JSON.stringify(impItems), user: loggedUser, token: loggedToken };
    if ($('eqImpAutoCols').checked && impNewFields.length) payload.new_fields = JSON.stringify(impNewFields);
    const r = await apiFetch('POST', 'tb_import', payload);
    this.disabled = false;
    if (r && r.success) { $('eqImportModal').style.display = 'none'; say('✅ ' + r.message); loadAll(); }
    else say('⚠️ ' + ((r && r.message) || 'Nhập Excel thất bại.'), true, 'eqImpMsg');
  });

  // In chuẩn NĐ 30 cho cả 5 tab của Quản lý trang thiết bị
  $('eqBtnPrint')?.addEventListener('click', function () {
    if (!window.ndOpenPrint) return;
    if (state.tab === 'list') {
      const list = getFilteredList(); if (!list.length) { showToast('Chưa có thiết bị nào để in.'); return; }
      const cf = state.customFields || [], shownCf = cf.filter((f) => f.show), useCf = shownCf.length ? shownCf : cf.slice(0, 4);
      const selMgrOpt = $('eqFilterMgr').selectedOptions[0];
      const mgrSub = $('eqFilterMgr').value ? ` · ${selMgrOpt.textContent.replace(/^[^\s]+\s/, '')}` : '';
      let rowsHtml = '';
      if (state.groupByMgr && !$('eqFilterMgr').value) {
        const groups = new Map();
        list.forEach((d) => { const m = String(d.nguoi_phu_trach || '').trim(), k = m ? norm(m) : UNASSIGNED_KEY; if (!groups.has(k)) groups.set(k, { name: m || 'Chưa phân người quản lý', unassigned: !m, items: [] }); groups.get(k).items.push(d); });
        const ordered = [...groups.values()].sort((a, b) => (a.unassigned !== b.unassigned ? (a.unassigned ? 1 : -1) : a.name.localeCompare(b.name, 'vi')));
        let stt = 0; const colCnt = 8 + useCf.length;
        ordered.forEach((g) => {
          rowsHtml += `<tr><td colspan="${colCnt}" style="background:#eff6ff; font-weight:bold; text-align:left; padding:4px 6px;">Người quản lý: ${esc(g.name)} (${g.items.length} thiết bị)</td></tr>`;
          g.items.forEach((d) => {
            stt++;
            rowsHtml += `<tr><td class="c">${stt}</td><td class="c">${esc(d.ma)}</td><td><b>${esc(d.ten)}</b>${d.model || d.serial ? `<br><span style="font-size:9.5pt;">${esc([d.model, d.serial ? 'S/N: ' + d.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</td><td>${esc(d.vi_tri)}</td><td class="c">${esc(d.tinh_trang)}</td><td>${esc([d.lich_text, d.chu_ky ? d.chu_ky + ' ngày/lần' : ''].filter(Boolean).join(' · '))}</td><td class="c">${dmy(d.ngay_vs_tiep)}</td>${useCf.map((f) => `<td>${esc(fmtExtraVal(f, (d.extra || {})[f.key]))}</td>`).join('')}<td>${esc(d.ghi_chu)}</td></tr>`;
          });
        });
      } else {
        rowsHtml = list.map((d, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(d.ma)}</td><td><b>${esc(d.ten)}</b>${d.model || d.serial ? `<br><span style="font-size:9.5pt;">${esc([d.model, d.serial ? 'S/N: ' + d.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</td><td>${esc(d.vi_tri)}</td><td class="c">${esc(d.tinh_trang)}</td><td>${esc([d.lich_text, d.chu_ky ? d.chu_ky + ' ngày/lần' : ''].filter(Boolean).join(' · '))}</td><td class="c">${dmy(d.ngay_vs_tiep)}</td>${useCf.map((f) => `<td>${esc(fmtExtraVal(f, (d.extra || {})[f.key]))}</td>`).join('')}<td>${esc(d.ghi_chu)}</td></tr>`).join('');
      }
      const bodyHtml = `<table class="nd-tbl nd-compact"><thead><tr><th style="width:28px;">STT</th><th>Mã máy</th><th>Tên thiết bị / Model / Serial</th><th>Vị trí</th><th>Tình trạng</th><th>Lịch vệ sinh</th><th>Hạn VS tiếp</th>${useCf.map((f) => `<th>${esc(f.label)}</th>`).join('')}<th>Ghi chú</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
      window.ndOpenPrint({ title: 'DANH MỤC QUẢN LÝ TRANG THIẾT BỊ Y TẾ', subtitle: `Tổng số: ${list.length} thiết bị${mgrSub} (cập nhật ngày ${dmy(state.today)})`, soPrefix: 'DMTB', orient: 'landscape', fileName: `DanhMucMayMoc_${todayStr()}`, bodyHtml, qrText: eqBaseUrl() + '#tb-tab-list', qrLabel: 'Quét QR để mở Danh mục trang thiết bị trực tuyến.' });
    } else if (state.tab === 'repair') {
      if (state.repairView === 'stats') { openPrintRepairStats(); return; }
      const checkedIds = [...document.querySelectorAll('#eqRepairWrap .eq-sc-chk:checked')].map((c) => c.value);
      if (checkedIds.length) {
        const recs = checkedIds.map((id) => (state.repairs || []).find((x) => x.id === id)).filter(Boolean);
        openPrintRepairMinutes(recs); return;
      }
      const list = getFilteredRepairs(); if (!list.length) { showToast('Chưa có phiếu sửa chữa nào để in.'); return; }
      const totalCost = list.reduce((s, r) => s + (Number(r.chi_phi) || 0), 0);
      const rows = list.map((r, i) => `<tr><td class="c">${i + 1}</td><td class="c">${dmy(r.ngay_bao)}</td><td><b>${esc(r.ten)}</b>${r.ma ? ' (' + esc(r.ma) + ')' : ''}${r.nguoi_quan_ly ? `<br><span style="font-size:9pt;">QL: ${esc(r.nguoi_quan_ly)}</span>` : ''}</td><td>${esc(r.mo_ta_loi)}</td><td class="c">${esc(r.trang_thai)}</td><td>${esc(r.don_vi_sua)}</td><td>${esc(r.noi_dung_sua)}</td><td class="c">${dmy(r.ngay_xong)}</td><td style="text-align:right;">${fmtMoney(r.chi_phi) || ''}</td><td>${esc(r.nguoi_nghiem_thu)}</td></tr>`).join('')
        + `<tr><td colspan="8" style="font-weight:bold; text-align:right;">Tổng chi phí sửa chữa (${list.length} phiếu):</td><td style="font-weight:bold; text-align:right;">${totalCost.toLocaleString('vi-VN')}đ</td><td></td></tr>`;
      const bodyHtml = `<table class="nd-tbl nd-compact"><thead><tr><th style="width:26px;">STT</th><th>Ngày báo</th><th>Thiết bị / Người QL</th><th>Mô tả hư hỏng</th><th>Trạng thái</th><th>Đơn vị sửa</th><th>Nội dung sửa chữa</th><th>Ngày xong</th><th>Chi phí</th><th>Nghiệm thu</th></tr></thead><tbody>${rows}</tbody></table>`;
      window.ndOpenPrint({ title: 'SỔ THEO DÕI BÁO HỎNG VÀ SỬA CHỮA TRANG THIẾT BỊ Y TẾ', subtitle: `Tính đến ngày ${dmy(state.today)} (${list.length} phiếu)`, soPrefix: 'SCTB', orient: 'landscape', fileName: `SoSuaChuaThietBi_${todayStr()}`, bodyHtml, qrText: eqBaseUrl() + '#tb-tab-repair', qrLabel: 'Quét QR để mở Sổ quản lý sửa chữa trực tuyến.' });
    } else if (state.tab === 'transfer') {
      const list = getFilteredTransfers(); if (!list.length) { showToast('Chưa có phiếu điều chuyển nào để in.'); return; }
      if (list.length === 1) { if (list[0].trang_thai === 'Đã thu hồi') openPrintReturnMinutes(list[0]); else openPrintTransferMinutes(list[0]); return; }
      const rows = list.map((t, i) => `<tr><td class="c">${i + 1}</td><td class="c">${dmy(t.ngay_chuyen)}${t.so_phieu ? '<br>' + esc(t.so_phieu) : ''}</td><td><b>${esc(t.khoa_nhan)}</b><br><span style="font-size:9pt;">${esc(t.loai)}</span></td><td>${(t.items || []).map((x, k) => `${k + 1}. <b>${esc(x.ten)}</b>${x.ma ? ' (' + esc(x.ma) + ')' : ''}${x.so_luong > 1 ? ' ×' + x.so_luong : ''}`).join('<br>')}</td><td>${esc(t.nguoi_giao)}</td><td>${esc(t.nguoi_nhan)}</td><td class="c">${esc(t.trang_thai)}${t.ngay_tra ? '<br>' + dmy(t.ngay_tra) : ''}</td><td>${esc([t.ly_do, t.ghi_chu].filter(Boolean).join(' · '))}</td></tr>`).join('');
      const bodyHtml = `<table class="nd-tbl nd-compact"><thead><tr><th style="width:26px;">STT</th><th>Ngày / Số phiếu</th><th>Khoa nhận</th><th>Danh sách thiết bị</th><th>Người giao</th><th>Người nhận</th><th>Trạng thái</th><th>Lý do / Ghi chú</th></tr></thead><tbody>${rows}</tbody></table>`;
      window.ndOpenPrint({ title: 'SỔ THEO DÕI ĐIỀU CHUYỂN VÀ BÀN GIAO TRANG THIẾT BỊ Y TẾ', subtitle: `Tính đến ngày ${dmy(state.today)} (${list.length} phiếu)`, soPrefix: 'DCTB', orient: 'landscape', fileName: `SoDieuChuyenThietBi_${todayStr()}`, bodyHtml, qrText: eqBaseUrl() + '#tb-tab-transfer', qrLabel: 'Quét QR để mở Sổ điều chuyển thiết bị trực tuyến.' });
    } else if (state.tab === 'inv') {
      openPrintInventoryMinutes(getActiveKk());
    } else if (state.tab === 'tutruc') {
      if (typeof openPrintTuTruc === 'function') openPrintTuTruc();
    } else if (state.tab === 'chkrep') {
      if (typeof openPrintCheckReport === 'function') openPrintCheckReport();
    } else if (state.tab === 'sched') {
      const fmgr = $('eqSchedFilterMgr').value;
      const active = state.list.filter((d) => d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển' && matchMgrFilter(d.nguoi_phu_trach, fmgr));
      if (!active.length) { showToast('Chưa có thiết bị nào để in lịch vệ sinh.'); return; }
      const rows = active.map((d, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(d.ma)}</td><td><b>${esc(d.ten)}</b></td><td>${esc(d.vi_tri)}</td><td>${esc(d.lich_text || (d.chu_ky ? `Định kỳ ${d.chu_ky} ngày` : ''))}</td><td class="c">${dmy(d.ngay_vs_cuoi)}</td><td class="c">${dmy(d.ngay_vs_tiep)}</td><td>${esc(d.nguoi_phu_trach)}</td><td style="width:70px;"></td></tr>`).join('');
      const bodyHtml = `<table class="nd-tbl"><thead><tr><th style="width:28px;">STT</th><th>Mã máy</th><th>Tên thiết bị</th><th>Vị trí</th><th>Lịch vệ sinh / Chu kỳ</th><th>VS gần nhất</th><th>Hạn kế tiếp</th><th>Người quản lý</th><th>Ký xác nhận</th></tr></thead><tbody>${rows}</tbody></table>` + (state.maintNote ? `<div class="nd-note"><b>Lưu ý:</b> ${esc(state.maintNote)}</div>` : '');
      window.ndOpenPrint({ title: 'LỊCH VỆ SINH VÀ BẢO DƯỠNG TRANG THIẾT BỊ Y TẾ', subtitle: `Áp dụng từ tháng ${todayStr().slice(5, 7)} năm ${todayStr().slice(0, 4)}`, soPrefix: 'LVS', orient: 'landscape', fileName: `LichVeSinhMay_${todayStr()}`, bodyHtml, qrText: eqBaseUrl() + '#tb-tab-sched', qrLabel: 'Quét QR để mở Lịch vệ sinh máy và ký xác nhận trên điện thoại.' });
    } else {
      const filtered = getFilteredLogs(); if (!filtered.length) { showToast('Chưa có dòng nhật ký nào để in.'); return; }
      const rows = filtered.map((r, i) => `<tr><td class="c">${i + 1}</td><td class="c">${dmy(r.ngay)}</td><td class="c">${esc(r.ma)}</td><td><b>${esc(r.ten)}</b>${r.nguoi_quan_ly ? `<br><span style="font-size:9pt;">QL: ${esc(r.nguoi_quan_ly)}</span>` : ''}</td><td class="c">${esc(r.loai)}</td><td class="c">${esc(r.ket_qua)}</td><td>${esc(r.nguoi_thuc_hien)}</td><td>${esc(r.ghi_chu)}</td></tr>`).join('');
      const ym = $('eqLogMonth').value;
      const bodyHtml = `<table class="nd-tbl"><thead><tr><th style="width:28px;">STT</th><th>Ngày</th><th>Mã máy</th><th>Tên thiết bị / Người QL</th><th>Nội dung</th><th>Kết quả</th><th>Người thực hiện</th><th>Ghi chú</th></tr></thead><tbody>${rows}</tbody></table>`;
      window.ndOpenPrint({ title: 'SỔ NHẬT KÝ VỆ SINH, BẢO DƯỠNG VÀ SỬA CHỮA THIẾT BỊ Y TẾ', subtitle: ym ? `Tháng ${ym.slice(5, 7)} năm ${ym.slice(0, 4)}` : `Tính đến ngày ${dmy(state.today)}`, soPrefix: 'NKTB', orient: 'landscape', fileName: `NhatKyThietBi_${ym || todayStr()}`, bodyHtml, qrText: eqBaseUrl() + '#tb-tab-log', qrLabel: 'Quét QR để mở Sổ nhật ký thiết bị trực tuyến.' });
    }
  });

  // Snapshot cleaning schedule to Zalo
  $('eqBtnZalo')?.addEventListener('click', function () {
    const fmgr = $('eqSchedFilterMgr')?.value || '';
    const active = state.list.filter((d) => d.tinh_trang !== 'Ngưng sử dụng' && d.tinh_trang !== 'Điều chuyển' && matchMgrFilter(d.nguoi_phu_trach, fmgr));
    if (!active.length) { showToast('Chưa có thiết bị nào để chụp lịch vệ sinh.'); return; }
    const box = document.createElement('div');
    const rowsHtml = active.map((d) => {
      const di = dueInfo(d);
      const timeTxt = [d.lich_text, d.ngay_vs_tiep ? 'Hạn: ' + dmy(d.ngay_vs_tiep) : '', d.nguoi_phu_trach ? 'QL: ' + d.nguoi_phu_trach : ''].filter(Boolean).join(' · ');
      return `<tr><td><b>${esc(d.ten)}</b>${d.ma ? ' (' + esc(d.ma) + ')' : ''}${d.vi_tri ? ' · ' + esc(d.vi_tri) : ''}</td><td>${esc(timeTxt || 'Định kỳ')}</td><td>${di.html}</td></tr>`;
    }).join('');
    box.innerHTML = `<h2>${esc(state.maintTitle || 'LỊCH VỆ SINH & BẢO DƯỠNG MÁY MÓC')}</h2>
      <div class="maint-wrapper"><table class="maint-table"><thead><tr><th style="padding:6px; text-align:left; background:#fee2e2; color:#b91c1c;">Thiết bị</th><th style="padding:6px; background:#fee2e2; color:#b91c1c;">Lịch &amp; Người quản lý</th><th style="padding:6px; background:#fee2e2; color:#b91c1c;">Trạng thái</th></tr></thead><tbody>${rowsHtml}</tbody></table>${state.maintNote ? `<div class="maint-note"><b>* Lưu ý:</b> ${esc(state.maintNote)}</div>` : ''}</div>`;
    chupLichGuiZalo(this, box, 820, `LichVeSinhMay_${todayStr()}.png`);
  });

  // ==================== MÃ QR THIẾT BỊ · IN TEM DÁN MÁY · QUÉT QR MỞ THẲNG PHIẾU ====================
  function getNdOrgLabels() {
    let p = 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI', u = 'KHOA CC – HSTC – CĐ';
    try {
      const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}');
      if (c.orgParent) p = c.orgParent;
      if (c.orgUnit) u = c.orgUnit;
    } catch (e) {}
    return { orgParent: p, orgUnit: u };
  }

  let qrPersonGroups = null;
  function renderQrModalCards() {
    const grid = $('eqQrGrid'); if (!grid) return;
    const { orgParent, orgUnit } = getNdOrgLabels();
    const showMgr = $('eqQrShowMgr').checked, showLoc = $('eqQrShowLoc').checked;
    $('eqQrCountLbl').textContent = `Số lượng: ${qrBatchDevs.length} tem QR`;
    grid.innerHTML = qrBatchDevs.map((item) => window.buildStdQrCardHtml(item, {
      orgParent, orgUnit, showMgr, showLoc, qrPx: 220,
    })).join('');
  }

  const qrNameKey = (ten) => String(ten || '').replace(/\s*(?:[#(\-–]\s*)?(?:số\s*)?\d+\s*\)?\s*$/i, '').trim() || String(ten || '');
let qrAllItems = [], qrOffNames = new Set();
function applyQrFilter() {
  const who = qrPersonGroups ? $('eqQrPerson').value : '';
  qrBatchDevs = qrAllItems.filter((it) => (!who || it.group === who) && !qrOffNames.has(it.loai || ''));
  renderQrModalCards();
}
function renderQrNameFilter() {
  let box = $('eqQrNames');
  if (!box) {
    box = document.createElement('div'); box.id = 'eqQrNames';
    box.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:6px 0; max-height:120px; overflow:auto; font-size:.76rem;';
    $('eqQrGrid').before(box);
    box.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-qrname]'); if (!cb) return;
      if (cb.checked) qrOffNames.delete(cb.dataset.qrname); else qrOffNames.add(cb.dataset.qrname);
      applyQrFilter();
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-qrall]'); if (!b) return;
      const on = b.dataset.qrall === '1';
      box.querySelectorAll('input[data-qrname]').forEach((cb) => { cb.checked = on; if (on) qrOffNames.delete(cb.dataset.qrname); else qrOffNames.add(cb.dataset.qrname); });
      applyQrFilter();
    });
  }
  const n = new Map();
  qrAllItems.forEach((it) => { if (it.loai) n.set(it.loai, (n.get(it.loai) || 0) + 1); });
  box.style.display = n.size > 1 ? 'flex' : 'none';
  box.innerHTML = '<b>Chọn theo tên máy:</b><button type="button" data-qrall="1">Tất cả</button><button type="button" data-qrall="0">Bỏ hết</button>'
    + [...n].sort((a, b) => a[0].localeCompare(b[0], 'vi')).map(([nm, c]) => `<label style="display:inline-flex; flex-direction:row; align-items:center; gap:4px; border:1px solid #cbd5e1; border-radius:999px; padding:2px 8px;"><input type="checkbox" data-qrname="${escAttr(nm)}" checked style="width:auto;">${esc(nm)} (${c})</label>`).join('');
}
function openQrModalItems(items, modalTitle) {
    qrBatchDevs = (items || []).filter(Boolean);
    if (!qrBatchDevs.length) { showToast('Chưa có thiết bị / phiếu nào để tạo mã QR.'); return; }
    qrPersonGroups = null;
  qrAllItems = qrBatchDevs.slice(); qrOffNames = new Set(); renderQrNameFilter();
  if ($('eqQrPersonWrap')) $('eqQrPersonWrap').style.display = 'none';
    $('eqQrTitle').textContent = modalTitle || '📱 Mã QR Trang thiết bị & In tem dán máy';
    const isSingle = qrBatchDevs.length === 1;
    qrSingleLink = isSingle ? qrBatchDevs[0].url : '';
    qrSingleName = isSingle ? (qrBatchDevs[0].fileSlug || 'TemQR') : 'TemQR_HangLoat';
    const isDeviceQr = isSingle && !!qrBatchDevs[0].isDevice;
    $('eqQrCopyLink').style.display = (isSingle && !isDeviceQr) ? '' : 'none';
    $('eqQrDownloadPng').style.display = isSingle ? '' : 'none';
    $('eqQrLinkBox').style.display = (isSingle && !isDeviceQr) ? '' : 'none';
    if (isSingle && !isDeviceQr) $('eqQrLinkBox').innerHTML = `<b>🔗 Liên kết trong mã QR:</b> ${esc(qrSingleLink)}`;
    say('', false, 'eqQrMsg');
    renderQrModalCards();
    $('eqQrModal').style.display = 'flex';
  }

  function devToQrItem(d) {
    const isOfficial = canPrintOfficialQr();
    return {
      url: eqDevQrUrl(d.id),
      isDevice: true,
      isViewOnlyQr: !isOfficial,
      title: d.ten,
      loai: qrNameKey(d.ten),
      ma: d.ma || '',
      sub1: [d.model, d.serial ? 'S/N: ' + d.serial : ''].filter(Boolean).join(' · '),
      loc: d.vi_tri || '',
      mgr: d.nguoi_phu_trach || '',
      foot: 'Quét QR xem hồ sơ · Ký VS · Báo hỏng',
      fileSlug: (isOfficial ? 'QR_' : 'QR_Xem_') + (d.ma || d.ten || 'May').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32),
    };
  }

  function openQrForDevices(devs) {
    openQrModalItems((devs || []).map(devToQrItem), devs.length === 1 ? `📱 Tem QR: ${devs[0].ten}` : `📱 In tem mã QR hàng loạt (${devs.length} thiết bị)`);
  }

  function openQrByPerson() {
    const ids = getCheckedListIds();
    let groups = buildGroupsFromCurrentList();
    if (ids.length) {
      const map = new Map();
      ids.map((id) => state.list.find((x) => x.id === id)).filter(Boolean).forEach((d) => {
        const nm = String(d.nguoi_phu_trach || '').trim() || 'Chưa phân người quản lý';
        if (!map.has(nm)) map.set(nm, []);
        map.get(nm).push(d);
      });
      groups = [...map].map(([person, devices]) => ({ person, devices })).sort((a, b) => a.person.localeCompare(b.person, 'vi'));
    }
    const all = groups.flatMap((g) => g.devices.map((d) => ({ ...devToQrItem(d), group: g.person })));
    openQrModalItems(all, '👤 In tem mã QR theo người phụ trách');
    if (!all.length) return;
    qrPersonGroups = all;
    const sel = $('eqQrPerson');
    sel.innerHTML = `<option value="">Tất cả (${groups.length} người, mỗi người một trang)</option>`
      + groups.map((g) => `<option value="${escAttr(g.person)}">${esc(g.person)} (${g.devices.length})</option>`).join('');
    $('eqQrPersonWrap').style.display = 'inline-flex';
  }
  $('eqBtnQrByPerson')?.addEventListener('click', openQrByPerson);
  $('eqQrPerson')?.addEventListener('change', () => {
    if (!qrPersonGroups) return;
    applyQrFilter();
  });

  function openQrForTransfer(t) {
    const items = t.items || [];
    openQrModalItems([{
      url: eqDcUrl(t.id),
      title: `PHIẾU ĐIỀU CHUYỂN → ${t.khoa_nhan}`,
      ma: t.so_phieu || ('Ngày ' + dmy(t.ngay_chuyen)),
      sub1: `${t.loai} · ${items.length} thiết bị (${t.trang_thai})`,
      loc: items.slice(0, 2).map((x) => x.ten).join(', ') + (items.length > 2 ? ` +${items.length - 2}` : ''),
      mgr: [t.nguoi_giao ? 'Giao: ' + t.nguoi_giao : '', t.nguoi_nhan ? 'Nhận: ' + t.nguoi_nhan : ''].filter(Boolean).join(' · '),
      foot: 'Quét QR để mở phiếu điều chuyển trên hệ thống',
      fileSlug: 'QR_PhieuDieuChuyen_' + (t.ngay_chuyen || todayStr()),
    }], `📱 Mã QR Phiếu điều chuyển → ${t.khoa_nhan}`);
  }

  function openQrForRepair(r) {
    openQrModalItems([{
      url: eqScUrl([r.id]),
      title: `PHIẾU SỬA CHỮA: ${r.ten}`,
      ma: r.ma || ('Báo ' + dmy(r.ngay_bao)),
      sub1: `${r.trang_thai} · ${r.muc_do}`,
      loc: (r.mo_ta_loi || '').slice(0, 70),
      mgr: r.nguoi_quan_ly ? 'QL: ' + r.nguoi_quan_ly : (r.nguoi_bao ? 'Báo: ' + r.nguoi_bao : ''),
      foot: 'Quét QR để xem tiến độ sửa chữa & nghiệm thu',
      fileSlug: 'QR_PhieuSuaChua_' + (r.ma || r.id),
    }], `📱 Mã QR Phiếu sửa chữa: ${r.ten}`);
  }

  $('eqQrClose')?.addEventListener('click', () => { $('eqQrModal').style.display = 'none'; });
  $('eqQrShowMgr')?.addEventListener('change', renderQrModalCards);
  $('eqQrShowLoc')?.addEventListener('change', renderQrModalCards);
  $('eqBtnPrintQrBatch')?.addEventListener('click', () => {
    const ids = getCheckedListIds();
    const devs = ids.length ? ids.map((id) => state.list.find((x) => x.id === id)).filter(Boolean) : getFilteredList();
    openQrForDevices(devs);
  });

  $('eqQrCopyLink')?.addEventListener('click', async () => {
    if (!qrSingleLink) return;
    try { await navigator.clipboard.writeText(qrSingleLink); say('✅ Đã sao chép liên kết QR.', false, 'eqQrMsg'); }
    catch (e) { prompt('Sao chép liên kết QR:', qrSingleLink); }
  });

  $('eqQrDownloadPng')?.addEventListener('click', async function () {
    const card = $('eqQrGrid')?.querySelector('.eq-qr-card');
    if (!card || typeof html2canvas !== 'function') {
      const img = card && card.querySelector('img');
      if (img && img.src.startsWith('data:image/')) {
        const a = document.createElement('a'); a.href = img.src; a.download = qrSingleName + '.png'; a.click();
      }
      return;
    }
    this.disabled = true; say('⏳ Đang tạo ảnh tem QR...', false, 'eqQrMsg');
    try {
      const hadNightQr = document.documentElement.classList.contains('night-mode');
      if (hadNightQr) document.documentElement.classList.remove('night-mode');
      let cv;
      try { cv = await html2canvas(card, { scale: 3, backgroundColor: '#ffffff' }); }
      finally { if (hadNightQr) document.documentElement.classList.add('night-mode'); }
      const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = qrSingleName + '.png'; a.click();
      say('✅ Đã tải ảnh tem QR.', false, 'eqQrMsg');
    } catch (e) { say('⚠️ Lỗi tạo ảnh: ' + e.message, true, 'eqQrMsg'); }
    finally { this.disabled = false; }
  });

  $('eqQrPrintBtn')?.addEventListener('click', () => {
    if (!qrBatchDevs.length) return;
    const { orgParent, orgUnit } = getNdOrgLabels();
    const sz = $('eqQrSize')?.value || 'm';
    const showMgr = !!$('eqQrShowMgr')?.checked, showLoc = !!$('eqQrShowLoc')?.checked;
    window.openStdQrPrintWindow(qrBatchDevs, {
      orgParent, orgUnit, size: sz, showMgr, showLoc,
      docTitle: 'In tem Mã QR Trang thiết bị',
      autoPrint: true,
      groupByPerson: !!qrPersonGroups,
    });
  });

  // Quét mã QR trên tem máy hoặc biên bản → bắt buộc đăng nhập tài khoản để check vệ sinh / báo hư hỏng / điều chuyển
  async function tbOpenFromLink(overrideTarget) {
    let kind = '', val = '';
    if (overrideTarget && overrideTarget.kind && overrideTarget.val) {
      kind = overrideTarget.kind; val = overrideTarget.val;
    } else {
      const h = String(location.hash || ''), sp = new URLSearchParams(location.search || '');
      const mh = h.match(/^#tb-(dev|view|dc|sc|tab|tutruc)-(.+)$/i);
      if (mh) { kind = mh[1].toLowerCase(); val = decodeURIComponent(mh[2]); }
      else if (sp.get('tb_view')) { kind = 'view'; val = sp.get('tb_view'); }
      else if (sp.get('tb')) { kind = 'dev'; val = sp.get('tb'); }
      else if (sp.get('tb_dc')) { kind = 'dc'; val = sp.get('tb_dc'); }
      else if (sp.get('tb_sc')) { kind = 'sc'; val = sp.get('tb_sc'); }
      else if (sp.get('tb_tutruc')) { kind = 'tutruc'; val = sp.get('tb_tutruc'); }
    }
    if (!kind || !val) return;

    const ld = $('appLoading'); if (ld) ld.style.display = 'none';

    pendingTbLink = null;
    if (isLoggedIn() && window.myQuyen && !hasPerm('xem_may_moc') && !hasPerm('may_moc')) {
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền sử dụng mục Máy móc & Thiết bị.');
      return;
    }
    // Chưa đăng nhập vẫn mở xem hồ sơ thiết bị từ mã QR + hiện nút Đăng nhập ngay trên đầu hồ sơ để thao tác
    $('eqModal').style.display = 'flex';
    await loadAll();
    if (isLoggedIn() && !state.canLog && !state.canManage) {
      $('eqModal').style.display = 'none';
      showToast('🔒 Tài khoản "' + (loggedUser || '') + '" chưa được cấp quyền sử dụng mục Máy móc & Thiết bị. Liên hệ Admin để được phân quyền.');
      return;
    }
    if (kind === 'tab') {
      if (['list', 'repair', 'transfer', 'sched', 'inv', 'tutruc', 'chkrep', 'log'].includes(val)) showTab(val);
    } else if (kind === 'tutruc') {
      showTab('tutruc');
      if (typeof openTuTrucCheckByCode === 'function') await openTuTrucCheckByCode(val);
    } else if (kind === 'dev' || kind === 'view') {
      showTab('list');
      const isCopyQr = kind === 'view';
      const cleanVal = isCopyQr ? String(val || '').split('~')[0] : val;
      const dev = state.list.find((x) => x.id === cleanVal || (x.ma && x.ma.toLowerCase() === cleanVal.toLowerCase()));
      if (dev) {
        // Đã tắt check-in/check-out qua đường dẫn (link) để chống gian lận — bắt buộc quét trực tiếp bằng Camera Quét QR trong app
        openViewModal(dev, { viewOnlyQr: true, viewOnlyReason: isCopyQr ? 'copy_qr' : 'link' });
        pendingQrAutoCheckId = '';
        pendingViewOnlyQr = true;
        showToast(
          isCopyQr
            ? '🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để Check-in / Check-out!'
            : '🔒 Đã tắt Check-in/Check-out qua link để tránh gian lận — vui lòng quét trực tiếp tem QR bằng Camera!',
          'warn',
          4500
        );
      } else say('⚠️ Không tìm thấy thiết bị có mã "' + cleanVal + '".', true);
    } else if (kind === 'dc') {
      showTab('transfer');
      const rec = (state.transfers || []).find((x) => x.id === val);
      if (rec) {
        const btn = $('eqTransferWrap')?.querySelector(`[data-dc-print="${CSS.escape(rec.id)}"]`);
        const tr = btn && btn.closest('tr');
        if (tr) { tr.classList.add('eq-hl-row'); tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        if (state.canManage || (state.canLog && rec.tao_boi === loggedUser)) openTransferModal(rec, []);
        else openPrintTransferMinutes(rec);
      } else say('⚠️ Không tìm thấy phiếu điều chuyển "' + val + '".', true);
    } else if (kind === 'sc') {
      showTab('repair');
      const ids = val.split(',').map((x) => x.trim()).filter(Boolean);
      const recs = ids.map((id) => (state.repairs || []).find((x) => x.id === id)).filter(Boolean);
      if (recs.length === 1) {
        const btn = $('eqRepairWrap')?.querySelector(`[data-sc-print="${CSS.escape(recs[0].id)}"]`);
        const tr = btn && btn.closest('tr');
        if (tr) { tr.classList.add('eq-hl-row'); tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        if (state.canManage || (state.canLog && recs[0].tao_boi === loggedUser)) openRepairModal(recs[0], [recs[0].tb_id], false);
        else openPrintRepairMinutes(recs);
      } else if (recs.length > 1) {
        recs.forEach((r) => {
          const chk = $('eqRepairWrap')?.querySelector(`.eq-sc-chk[value="${CSS.escape(r.id)}"]`);
          if (chk) { chk.checked = true; chk.closest('tr')?.classList.add('eq-hl-row'); }
        });
        syncScSelBtn();
        say(`✅ Đã chọn sẵn ${recs.length} thiết bị trong biên bản sửa chữa gộp — bấm "🖨️ In biên bản gộp" để in lại.`);
      } else say('⚠️ Không tìm thấy phiếu sửa chữa "' + val + '".', true);
    }
  }

  window.eqOnAuthChanged = async function () {
    if (isLoggedIn() && reopenScanAfterLogin) {
      reopenScanAfterLogin = false;
      await loadAll();
      openDevQrScanner();
      return;
    }
    if (isLoggedIn() && pendingTbLink) {
      const target = pendingTbLink;
      pendingTbLink = null;
      await tbOpenFromLink(target);
      return;
    }
    if (isLoggedIn() && pendingViewDevId) {
      const devId = pendingViewDevId;
      const shouldAutoQr = pendingQrAutoCheckId === devId && !pendingViewOnlyQr;
      const wasViewOnly = !!pendingViewOnlyQr;
      pendingViewDevId = '';
      pendingQrAutoCheckId = '';
      pendingViewOnlyQr = false;
      if (!isQrShortcutMode()) $('eqModal').style.display = 'flex';
      await Promise.all([loadAll(), loadGroupInfo().catch(() => {})]);
      const dv = state.list.find((x) => x.id === devId);
      if (dv) {
        openViewModal(dv, { viewOnlyQr: wasViewOnly });
        if (shouldAutoQr) afterQrScan(dv);
      }
      return;
    }
    if ($('eqModal')?.style.display === 'flex') {
      const keepViewOnly = viewingDevViewOnlyQr;
      await loadAll();
      if ($('eqViewModal')?.style.display === 'flex' && viewingDevId) {
        const dv = state.list.find((x) => x.id === viewingDevId);
        if (dv) openViewModal(dv, { viewOnlyQr: keepViewOnly });
      }
    }
  };
  $('btnCloseLoginModal')?.addEventListener('click', () => {
    pendingTbLink = null;
    pendingViewDevId = '';
    reopenScanAfterLogin = false;
  });

  // ==================== 1) BIÊN BẢN THU HỒI THIẾT BỊ CHUẨN NĐ 30 ====================
  let retFormItems = [];

  function openReturnModal(rec) {
    if (!rec) return;
    fillStaffDatalist();
    const ri = (rec.return_info && typeof rec.return_info === 'object') ? rec.return_info : {};
    const isEdit = rec.trang_thai === 'Đã thu hồi';
    $('eqRetTitle').textContent = isEdit ? '↩️ Cập nhật biên bản thu hồi thiết bị' : '↩️ Thu hồi & Bàn giao trả lại trang thiết bị';
    $('eqRetDcId').value = rec.id;
    $('eqRetSummary').innerHTML = `<b>Phiếu gốc:</b> ${esc(rec.loai)} → <b>${esc(rec.khoa_nhan)}</b> · ngày giao ${dmy(rec.ngay_chuyen)}${rec.so_phieu ? ' · Số: ' + esc(rec.so_phieu) : ''}${rec.ngay_du_kien_tra ? ' · Hẹn trả: ' + dmy(rec.ngay_du_kien_tra) : ''}`;
    $('eqRetNgay').value = rec.ngay_tra || state.today || todayStr();
    $('eqRetSoPhieu').value = ri.so_phieu_th || '';
    $('eqRetNguoiGiao').value = ri.nguoi_giao_tra || rec.nguoi_nhan || '';
    $('eqRetCvGiao').value = ri.chuc_vu_giao_tra || rec.chuc_vu_nhan || '';
    $('eqRetNguoiNhan').value = ri.nguoi_nhan_lai || rec.nguoi_giao || loggedUser || '';
    $('eqRetCvNhan').value = ri.chuc_vu_nhan_lai || rec.chuc_vu_giao || '';
    $('eqRetKyGiao').value = ri.nguoi_ky_giao_tra || rec.nguoi_ky_nhan || '';
    $('eqRetKyNhan').value = ri.nguoi_ky_nhan_lai || rec.nguoi_ky_giao || defaultHeadName();
    $('eqRetDuyet').value = ri.nguoi_duyet || rec.nguoi_duyet || '';
    $('eqRetNote').value = ri.ghi_chu || '';

    const savedMap = {};
    (Array.isArray(ri.items) ? ri.items : []).forEach((x) => { if (x && x.tb_id) savedMap[x.tb_id] = x; });
    retFormItems = (rec.items || []).map((it) => {
      const sv = savedMap[it.tb_id] || {};
      return {
        tb_id: it.tb_id || '', ma: it.ma || '', ten: it.ten || '',
        model: it.model || '', serial: it.serial || '', dvt: it.dvt || 'Máy',
        so_luong: it.so_luong || 1,
        tinh_trang_giao: it.tinh_trang_giao || 'Hoạt động tốt',
        phu_kien_giao: it.phu_kien || '',
        tinh_trang_nhan: sv.tinh_trang_nhan || 'Hoạt động bình thường',
        phu_kien_nhan: sv.phu_kien_nhan || it.phu_kien || 'Đầy đủ theo máy',
        ghi_chu: sv.ghi_chu || '',
      };
    });
    $('eqRetItemsWrap').innerHTML = retFormItems.map((it, idx) => `<div class="eq-ret-item" data-ridx="${idx}">
      <div style="font-size:.78rem; display:flex; justify-content:space-between; gap:6px; flex-wrap:wrap;">
        <span><b>${idx + 1}. ${esc(it.ten)}</b>${it.ma ? ` <span style="color:#64748b;">(${esc(it.ma)})</span>` : ''}${it.so_luong > 1 ? ` ×${it.so_luong}` : ''}</span>
        <span style="font-size:.69rem; color:#475569;">Lúc giao: ${esc(it.tinh_trang_giao)}${it.phu_kien_giao ? ' · PK: ' + esc(it.phu_kien_giao) : ''}</span>
      </div>
      <div class="eq-ret-item-fields">
        <input type="text" class="ret-tt" value="${escAttr(it.tinh_trang_nhan)}" placeholder="Tình trạng lúc nhận lại (vd: Hoạt động tốt / Hư hỏng...)">
        <input type="text" class="ret-pk" value="${escAttr(it.phu_kien_nhan)}" placeholder="Phụ kiện đi kèm lúc nhận lại (đủ/thiếu...)">
        <input type="text" class="ret-gc" value="${escAttr(it.ghi_chu)}" placeholder="Ghi chú riêng cho máy">
      </div>
    </div>`).join('') || '<div style="padding:10px; color:#64748b; text-align:center;">Không có thiết bị nào trong phiếu.</div>';
    say('', false, 'eqRetMsg');
    $('eqReturnModal').style.display = 'flex';
  }

  async function saveReturnTicket(andPrint) {
    const id = $('eqRetDcId').value;
    const rec = (state.transfers || []).find((x) => x.id === id);
    if (!rec) return;
    document.querySelectorAll('#eqRetItemsWrap .eq-ret-item').forEach((el) => {
      const idx = +el.dataset.ridx;
      if (!retFormItems[idx]) return;
      retFormItems[idx].tinh_trang_nhan = el.querySelector('.ret-tt').value.trim() || 'Hoạt động bình thường';
      retFormItems[idx].phu_kien_nhan = el.querySelector('.ret-pk').value.trim();
      retFormItems[idx].ghi_chu = el.querySelector('.ret-gc').value.trim();
    });
    const ngayTra = $('eqRetNgay').value || state.today || todayStr();
    const returnInfo = {
      so_phieu_th: $('eqRetSoPhieu').value.trim(),
      nguoi_giao_tra: $('eqRetNguoiGiao').value.trim(),
      chuc_vu_giao_tra: $('eqRetCvGiao').value.trim(),
      nguoi_nhan_lai: $('eqRetNguoiNhan').value.trim(),
      chuc_vu_nhan_lai: $('eqRetCvNhan').value.trim(),
      nguoi_ky_giao_tra: $('eqRetKyGiao').value.trim(),
      nguoi_ky_nhan_lai: $('eqRetKyNhan').value.trim(),
      nguoi_duyet: $('eqRetDuyet').value.trim(),
      ghi_chu: $('eqRetNote').value.trim(),
      items: retFormItems,
    };
    const b1 = $('eqRetSave'), b2 = $('eqRetSavePrint');
    b1.disabled = true; b2.disabled = true;
    say('⏳ Đang lưu thông tin thu hồi thiết bị...', false, 'eqRetMsg');
    const r = await apiFetch('POST', 'tb_dc_return', {
      id, ngay_tra: ngayTra, ghi_chu: returnInfo.ghi_chu,
      return_info: JSON.stringify(returnInfo),
      user: loggedUser, token: loggedToken,
    });
    b1.disabled = false; b2.disabled = false;
    if (r && r.success) {
      $('eqReturnModal').style.display = 'none';
      say('✅ ' + r.message);
      await loadAll($('eqLogMonth').value);
      if (andPrint) {
        const fresh = (state.transfers || []).find((x) => x.id === id);
        if (fresh) openPrintReturnMinutes(fresh);
      }
    } else {
      say('⚠️ ' + ((r && r.message) || 'Lưu thu hồi thất bại.'), true, 'eqRetMsg');
    }
  }

  function openPrintReturnMinutes(rec) {
    if (!window.ndOpenPrint || !rec) return;
    const cfg = (() => { try { return JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}'); } catch (e) { return {}; } })();
    const unitName = cfg.orgUnit || 'Khoa Cấp cứu – HSTC – CĐ';
    const ri = (rec.return_info && typeof rec.return_info === 'object') ? rec.return_info : {};
    const baseItems = Array.isArray(rec.items) ? rec.items : [];
    const riItems = Array.isArray(ri.items) && ri.items.length ? ri.items : baseItems.map((it) => ({
      tb_id: it.tb_id, ma: it.ma, ten: it.ten, model: it.model, serial: it.serial,
      dvt: it.dvt || 'Máy', so_luong: it.so_luong || 1,
      tinh_trang_giao: it.tinh_trang_giao || 'Hoạt động tốt',
      phu_kien_giao: it.phu_kien || '',
      tinh_trang_nhan: 'Hoạt động bình thường',
      phu_kien_nhan: it.phu_kien || 'Đầy đủ theo máy',
      ghi_chu: '',
    }));
    const refDate = rec.ngay_tra || state.today;
    const nguoiGiaoTra = ri.nguoi_giao_tra || rec.nguoi_nhan || '';
    const cvGiaoTra = ri.chuc_vu_giao_tra || rec.chuc_vu_nhan || '';
    const nguoiNhanLai = ri.nguoi_nhan_lai || rec.nguoi_giao || '';
    const cvNhanLai = ri.chuc_vu_nhan_lai || rec.chuc_vu_giao || '';
    const kyGiaoTra = ri.nguoi_ky_giao_tra || rec.nguoi_ky_nhan || '';
    const kyNhanLai = ri.nguoi_ky_nhan_lai || rec.nguoi_ky_giao || defaultHeadName();
    const nguoiDuyet = ri.nguoi_duyet || rec.nguoi_duyet || '';
    const noteCommon = ri.ghi_chu || rec.ghi_chu || '';

    const totalQty = riItems.reduce((s, x) => s + (Number(x.so_luong) || 1), 0);
    const rowsHtml = riItems.map((it, i) => `<tr>
      <td class="c">${i + 1}</td>
      <td class="c">${esc(it.ma)}</td>
      <td><b>${esc(it.ten)}</b>${it.model || it.serial ? `<br><span style="font-size:10pt;">${esc([it.model ? 'Model: ' + it.model : '', it.serial ? 'S/N: ' + it.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</td>
      <td class="c">${esc(it.dvt || 'Máy')}</td>
      <td class="c">${it.so_luong || 1}</td>
      <td>${esc(it.tinh_trang_nhan || 'Hoạt động bình thường')}</td>
      <td>${esc([it.phu_kien_nhan, it.ghi_chu].filter(Boolean).join(' · '))}</td>
    </tr>`).join('');

    const bodyHtml = `
      <p class="nd-p nd-p-indent">Hôm nay, ${dmyLong(refDate)}, tại ${esc(unitName)}, chúng tôi gồm hai bên dưới đây cùng tiến hành lập biên bản bàn giao trả lại (thu hồi) trang thiết bị y tế đã ${esc((rec.loai || 'điều chuyển').toLowerCase())} theo phiếu bàn giao ngày <b>${dmy(rec.ngay_chuyen)}</b>${rec.so_phieu ? ` (Số: <b>${esc(rec.so_phieu)}</b>)` : ''}:</p>
      <div class="nd-bb-sec">1. Thành phần bàn giao trả lại:</div>
      <p class="nd-p"><b>- Bên giao trả:</b> ${esc(rec.khoa_nhan)}</p>
      <p class="nd-p" style="margin-left:16pt;">+ Ông/Bà: <b>${esc(nguoiGiaoTra || '. . . . . . . . . . . . . . . . . . ')}</b>${cvGiaoTra ? ` — Chức vụ: ${esc(cvGiaoTra)}` : ''}</p>
      ${kyGiaoTra ? `<p class="nd-p" style="margin-left:16pt;">+ Đại diện lãnh đạo bên giao trả: <b>${esc(kyGiaoTra)}</b></p>` : ''}
      <p class="nd-p"><b>- Bên nhận lại (Thu hồi):</b> ${esc(unitName)}</p>
      <p class="nd-p" style="margin-left:16pt;">+ Ông/Bà: <b>${esc(nguoiNhanLai || '. . . . . . . . . . . . . . . . . . ')}</b>${cvNhanLai ? ` — Chức vụ: ${esc(cvNhanLai)}` : ''}</p>
      ${kyNhanLai ? `<p class="nd-p" style="margin-left:16pt;">+ Đại diện lãnh đạo khoa nhận lại: <b>${esc(kyNhanLai)}</b></p>` : ''}
      <div class="nd-bb-sec">2. Danh mục trang thiết bị bàn giao trả lại (Tổng cộng: ${riItems.length} danh mục · ${totalQty} thiết bị):</div>
      <table class="nd-tbl" style="margin-top:4pt;">
        <thead><tr>
          <th style="width:28px;">STT</th><th style="width:68px;">Mã TS/Máy</th><th>Tên thiết bị / Model / Serial</th>
          <th style="width:42px;">ĐVT</th><th style="width:34px;">SL</th><th style="width:118px;">Tình trạng lúc nhận lại</th><th>Phụ kiện đi kèm / Ghi chú</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${noteCommon ? `<p class="nd-p"><b>Nhận xét / Ghi chú chung:</b> ${esc(noteCommon)}</p>` : ''}
      <p class="nd-p nd-p-indent" style="margin-top:6pt;">Hai bên đã cùng kiểm tra thực tế chủng loại, số lượng, tình trạng kỹ thuật và đầy đủ phụ kiện đi kèm của các trang thiết bị nêu trên. Kể từ thời điểm ký biên bản, bên nhận lại tiếp nhận quản lý và đưa thiết bị trở lại phục vụ công tác chuyên môn tại ${esc(unitName)}.</p>
      <p class="nd-p nd-p-indent">Biên bản được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản để lưu hồ sơ theo dõi./.</p>
    `;

    const row1 = [
      { title: 'NGƯỜI GIAO TRẢ', sub: '(Ký, ghi rõ họ tên)', name: titleName(nguoiGiaoTra) },
      { title: 'NGƯỜI NHẬN LẠI', sub: '(Ký, ghi rõ họ tên)', name: titleName(nguoiNhanLai) },
    ];
    const row2 = [
      { title: 'ĐẠI DIỆN BÊN GIAO TRẢ', sub: '(Ký, ghi rõ họ tên)', name: titleName(kyGiaoTra) },
      { title: 'ĐẠI DIỆN BÊN NHẬN LẠI', sub: '(Ký, ghi rõ họ tên)', name: titleName(kyNhanLai) },
    ];
    if (nguoiDuyet) row2.push({ title: 'DUYỆT CỦA LÃNH ĐẠO', sub: '(Ký, ghi rõ họ tên, đóng dấu)', name: titleName(nguoiDuyet) });

    window.ndOpenPrint({
      title: 'BIÊN BẢN BÀN GIAO TRẢ LẠI TRANG THIẾT BỊ Y TẾ',
      subtitle: `Về việc thu hồi trang thiết bị y tế từ ${rec.khoa_nhan} về ${unitName}`,
      subBold: true,
      subNoParen: true,
      soPrefix: 'BBTH',
      soKyHieu: ri.so_phieu_th || '',
      docDate: refDate,
      orient: 'portrait',
      fileName: `BienBanThuHoi_${refDate}`,
      canCuDefault: true,
      canCuLevel: 'req',
      canCuText: `Căn cứ Biên bản bàn giao / điều chuyển trang thiết bị y tế ngày ${dmy(rec.ngay_chuyen)} giữa ${unitName} và ${rec.khoa_nhan};\nCăn cứ nhu cầu sử dụng thực tế và kết quả kiểm tra tình trạng thiết bị khi bàn giao trả lại.`,
      bodyHtml,
      customSigHtml: nd30SigBlock(row1) + nd30SigBlock(row2),
      qrText: eqDcUrl(rec.id),
      qrLabel: `Biên bản thu hồi thiết bị từ ${rec.khoa_nhan} (${dmy(refDate)} · ${riItems.length} thiết bị).`,
    });
  }

  $('eqRetCancel')?.addEventListener('click', () => { $('eqReturnModal').style.display = 'none'; });
  $('eqRetSave')?.addEventListener('click', () => saveReturnTicket(false));
  $('eqRetSavePrint')?.addEventListener('click', () => saveReturnTicket(true));

  // ==================== 2) THỐNG KÊ CHI PHÍ & TẦN SUẤT SỬA CHỮA (QUÝ / NĂM) ====================
  function parseMoneyNum(raw) {
    if (raw === undefined || raw === null || raw === '') return 0;
    const s = String(raw).replace(/[^\d.,]/g, '');
    if (!s) return 0;
    // Dạng VN 25.000.000 hoặc 25,000,000
    const cleaned = (s.match(/[.,]/g) || []).length >= 2 ? s.replace(/[.,]/g, '') : s.replace(/,/g, '');
    const n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  function fillRepairStatsYears() {
    const sel = $('eqRsYear'); if (!sel) return;
    const curY = Number((state.today || todayStr()).slice(0, 4)) || new Date().getFullYear();
    const ys = new Set([curY, curY - 1]);
    (state.repairs || []).forEach((r) => {
      const y = Number(String(r.ngay_bao || '').slice(0, 4));
      if (y >= 2020 && y <= 2100) ys.add(y);
    });
    const list = [...ys].sort((a, b) => b - a);
    const prev = sel.value;
    sel.innerHTML = list.map((y) => `<option value="${y}">Năm ${y}</option>`).join('');
    sel.value = (prev && list.includes(+prev)) ? prev : String(curY);
    if (!$('eqRsFrom').value) $('eqRsFrom').value = `${curY}-01-01`;
    if (!$('eqRsTo').value) $('eqRsTo').value = state.today || todayStr();
  }

  function getRepairStatsPeriod() {
    const mode = $('eqRsPeriod')?.value || 'year';
    const y = Number($('eqRsYear')?.value) || Number((state.today || todayStr()).slice(0, 4));
    const q = Number($('eqRsQuarter')?.value) || 1;
    if (mode === 'year') {
      return { mode, y, q, from: `${y}-01-01`, to: `${y}-12-31`, label: `Năm ${y}` };
    }
    if (mode === 'quarter') {
      const m1 = (q - 1) * 3 + 1, m2 = m1 + 2;
      const lastD = new Date(y, m2, 0).getDate();
      const roman = ['', 'I', 'II', 'III', 'IV'][q];
      return { mode, y, q, from: `${y}-${pad(m1)}-01`, to: `${y}-${pad(m2)}-${pad(lastD)}`, label: `Quý ${roman}/${y}` };
    }
    if (mode === 'range') {
      const f = $('eqRsFrom')?.value || `${y}-01-01`, t = $('eqRsTo')?.value || state.today;
      return { mode, y, q, from: f, to: t, label: `Từ ${dmy(f)} đến ${dmy(t)}` };
    }
    return { mode: 'all', y, q, from: '', to: '', label: 'Tất cả thời gian' };
  }

  function computeRepairStatsData() {
    fillRepairStatsYears();
    const per = getRepairStatsPeriod();
    const fmgr = $('eqRsMgr')?.value || '';
    const sortBy = $('eqRsSort')?.value || 'cost';
    const devById = {};
    (state.list || []).forEach((d) => { devById[d.id] = d; });

    const inPeriod = (state.repairs || []).filter((r) => {
      const nb = String(r.ngay_bao || '').slice(0, 10);
      if (per.from && nb && nb < per.from) return false;
      if (per.to && nb && nb > per.to) return false;
      const dv = devById[r.tb_id];
      const mgr = (dv && dv.nguoi_phu_trach) || r.nguoi_quan_ly || '';
      if (!matchMgrFilter(mgr, fmgr)) return false;
      return true;
    });

    const qStats = [0, 1, 2, 3].map((i) => ({ q: i + 1, count: 0, cost: 0 }));
    const byDev = new Map();
    let totalCost = 0, totalHigh = 0;

    inPeriod.forEach((r) => {
      const cost = Number(r.chi_phi) || 0;
      totalCost += cost;
      if (r.muc_do === 'Khẩn cấp' || r.muc_do === 'Cao') totalHigh++;
      const mm = Number(String(r.ngay_bao || '').slice(5, 7));
      if (mm >= 1 && mm <= 12) {
        const qi = Math.floor((mm - 1) / 3);
        qStats[qi].count++;
        qStats[qi].cost += cost;
      }
      const key = r.tb_id || ('name:' + norm(r.ten));
      if (!byDev.has(key)) {
        const dv = devById[r.tb_id] || null;
        const origPrice = dv && dv.extra ? parseMoneyNum(dv.extra.nguyen_gia) : 0;
        const namSd = dv && dv.extra ? String(dv.extra.nam_sd || dv.extra.nam_sx || '') : '';
        byDev.set(key, {
          tb_id: r.tb_id || '',
          ma: (dv && dv.ma) || r.ma || '',
          ten: (dv && dv.ten) || r.ten || '',
          model: (dv && dv.model) || '',
          vi_tri: (dv && dv.vi_tri) || '',
          tinh_trang: (dv && dv.tinh_trang) || '',
          nguoi_quan_ly: (dv && dv.nguoi_phu_trach) || r.nguoi_quan_ly || '',
          nam_sd: namSd,
          nguyen_gia: origPrice,
          count: 0, openCount: 0, urgentCount: 0, unfixable: false,
          totalCost: 0, lastDate: '', lastErr: '',
        });
      }
      const it = byDev.get(key);
      it.count++;
      if (OPEN_SC_SET.has(r.trang_thai)) it.openCount++;
      if (r.muc_do === 'Khẩn cấp' || r.muc_do === 'Cao') it.urgentCount++;
      if (r.trang_thai === 'Không sửa được / Thanh lý') it.unfixable = true;
      it.totalCost += cost;
      if (!it.lastDate || String(r.ngay_bao) >= it.lastDate) {
        it.lastDate = r.ngay_bao || '';
        it.lastErr = r.mo_ta_loi || '';
      }
    });

    const rows = [...byDev.values()].map((it) => {
      const pct = it.nguyen_gia > 0 ? Math.round((it.totalCost / it.nguyen_gia) * 1000) / 10 : 0;
      let recLevel = 'ok', recText = 'Theo dõi bình thường';
      if (it.unfixable || it.count >= 5 || (it.nguyen_gia > 0 && pct >= 50)) {
        recLevel = 'tl'; recText = 'Đề xuất thanh lý / thay mới';
      } else if (it.count >= 3 || (it.nguyen_gia > 0 && pct >= 30) || it.urgentCount >= 2) {
        recLevel = 'bt'; recText = 'Đề xuất bảo trì lớn';
      }
      return { ...it, pct, recLevel, recText };
    });

    if (sortBy === 'count') rows.sort((a, b) => (b.count - a.count) || (b.totalCost - a.totalCost) || a.ten.localeCompare(b.ten, 'vi'));
    else if (sortBy === 'pct') rows.sort((a, b) => (b.pct - a.pct) || (b.totalCost - a.totalCost) || (b.count - a.count));
    else rows.sort((a, b) => (b.totalCost - a.totalCost) || (b.count - a.count) || a.ten.localeCompare(b.ten, 'vi'));

    return { per, inPeriod, rows, qStats, totalCost, totalHigh };
  }

  function renderRepairStats() {
    if (!$('eqRsWrap')) return;
    const mode = $('eqRsPeriod')?.value || 'year';
    if ($('eqRsYear')) $('eqRsYear').style.display = (mode === 'year' || mode === 'quarter') ? '' : 'none';
    if ($('eqRsQuarter')) $('eqRsQuarter').style.display = mode === 'quarter' ? '' : 'none';
    if ($('eqRsRangeWrap')) $('eqRsRangeWrap').style.display = mode === 'range' ? 'inline-flex' : 'none';

    const data = computeRepairStatsData();
    const { per, inPeriod, rows, qStats, totalCost } = data;
    const nWarn = rows.filter((x) => x.recLevel !== 'ok').length;
    const nTl = rows.filter((x) => x.recLevel === 'tl').length;
    const avgCost = inPeriod.length ? Math.round(totalCost / inPeriod.length) : 0;

    $('eqRsKpis').innerHTML =
      `<div class="eq-rs-card" style="border-color:#93c5fd; background:#eff6ff;"><b style="color:#1d4ed8;">${inPeriod.length} lượt</b><span>Tổng lần hỏng (${esc(per.label)})</span></div>` +
      `<div class="eq-rs-card" style="border-color:#c4b5fd; background:#f5f3ff;"><b style="color:#6d28d9;">${rows.length} máy</b><span>Số máy phát sinh sửa chữa</span></div>` +
      `<div class="eq-rs-card" style="border-color:#86efac; background:#f0fdf4;"><b style="color:#15803d;">${totalCost.toLocaleString('vi-VN')}đ</b><span>Tổng chi phí sửa chữa</span></div>` +
      `<div class="eq-rs-card" style="border-color:#cbd5e1; background:#f8fafc;"><b>${avgCost.toLocaleString('vi-VN')}đ</b><span>Chi phí TB / lượt sửa</span></div>` +
      `<div class="eq-rs-card" style="border-color:${nWarn ? '#fca5a5' : '#86efac'}; background:${nWarn ? '#fef2f2' : '#f0fdf4'};"><b style="color:${nWarn ? '#b91c1c' : '#166534'};">${nWarn} máy${nTl ? ` (${nTl} thanh lý)` : ''}</b><span>Đề xuất bảo trì lớn / thanh lý</span></div>`;

    const qbar = $('eqRsQbar');
    if (qbar) {
      if (per.mode === 'year') {
        const roman = ['', 'I', 'II', 'III', 'IV'];
        qbar.style.display = '';
        qbar.innerHTML = qStats.map((q) => `<div class="eq-rs-qbox" data-rs-q="${q.q}" title="Bấm để lọc riêng Quý ${roman[q.q]}/${per.y}">
          <b>Quý ${roman[q.q]}/${per.y}: ${q.count} lượt</b>
          <span>${q.cost.toLocaleString('vi-VN')}đ</span>
        </div>`).join('');
      } else {
        qbar.style.display = 'none';
      }
    }

    if (!rows.length) {
      $('eqRsWrap').innerHTML = `<div style="padding:28px; text-align:center; color:#64748b;">Không có dữ liệu sửa chữa nào trong kỳ <b>${esc(per.label)}</b>.</div>`;
      return;
    }

    $('eqRsWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      <th style="width:36px; text-align:center;">STT</th>
      <th>Thiết bị &amp; Người quản lý</th>
      <th style="width:92px; text-align:center;">Tần suất hỏng</th>
      <th style="width:120px; text-align:right;">Tổng chi phí</th>
      <th class="eq-hide-m" style="width:115px; text-align:right;">Nguyên giá</th>
      <th class="eq-hide-m" style="width:130px;">Tỷ lệ CP / Nguyên giá</th>
      <th class="eq-hide-m" style="width:150px;">Lần hỏng gần nhất</th>
      <th style="width:170px;">Đề xuất quản lý</th>
    </tr></thead><tbody>` + rows.map((r, i) => {
      const barColor = r.pct >= 50 ? '#dc2626' : (r.pct >= 30 ? '#ea580c' : '#16a34a');
      const pctHtml = r.nguyen_gia > 0
        ? `<span class="eq-rs-pct-bar"><i style="width:${Math.min(100, r.pct)}%; background:${barColor};"></i></span><b style="color:${barColor};">${r.pct}%</b>`
        : '<span style="color:#94a3b8; font-size:.71rem;">Chưa nhập NG</span>';
      const recCls = r.recLevel === 'tl' ? 'eq-rec-tl' : (r.recLevel === 'bt' ? 'eq-rec-bt' : 'eq-rec-ok');
      const recIcon = r.recLevel === 'tl' ? '🔴 ' : (r.recLevel === 'bt' ? '🟠 ' : '🟢 ');
      return `<tr style="${r.recLevel === 'tl' ? 'background:#fff1f2;' : (r.recLevel === 'bt' ? 'background:#fffbeb;' : '')}">
        <td style="text-align:center; font-weight:700; color:#64748b;">${i + 1}</td>
        <td>
          <b style="cursor:pointer; color:#0369a1;" data-rs-dev="${escAttr(r.tb_id)}" title="Bấm xem hồ sơ chi tiết thiết bị">${esc(r.ten)}</b>${r.ma ? ` <span style="color:#64748b;">(${esc(r.ma)})</span>` : ''}
          <div style="font-size:.69rem; color:#475569; margin-top:2px;">
            ${[r.model ? 'Model: ' + esc(r.model) : '', r.nam_sd ? 'SD: ' + esc(r.nam_sd) : '', r.nguoi_quan_ly ? '👤 ' + esc(r.nguoi_quan_ly) : ''].filter(Boolean).join(' · ')}
          </div>
        </td>
        <td style="text-align:center;">
          <b style="font-size:.86rem; color:${r.count >= 3 ? '#b91c1c' : '#0f172a'};">${r.count} lần</b>
          ${r.urgentCount ? `<div style="font-size:.66rem; color:#dc2626; font-weight:700;">${r.urgentCount} khẩn/cao</div>` : ''}
          ${r.openCount ? `<div style="font-size:.66rem; color:#ea580c; font-weight:700;">${r.openCount} đang mở</div>` : ''}
        </td>
        <td style="text-align:right; font-weight:800; color:${r.totalCost > 0 ? '#0f172a' : '#94a3b8'};">${r.totalCost > 0 ? r.totalCost.toLocaleString('vi-VN') + 'đ' : '0đ'}</td>
        <td class="eq-hide-m" style="text-align:right; color:#475569;">${r.nguyen_gia > 0 ? r.nguyen_gia.toLocaleString('vi-VN') + 'đ' : '<span style="color:#94a3b8;">—</span>'}</td>
        <td class="eq-hide-m">${pctHtml}</td>
        <td class="eq-hide-m" style="font-size:.71rem; color:#334155;"><b>${dmy(r.lastDate)}</b><div style="color:#64748b; max-width:170px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escAttr(r.lastErr)}">${esc(r.lastErr)}</div></td>
        <td><span class="eq-badge ${recCls}">${recIcon}${esc(r.recText)}</span></td>
      </tr>`;
    }).join('') + `</tbody><tfoot><tr style="background:#f1f5f9; font-weight:800;">
      <td colspan="2" style="text-align:right; padding:6px;">Tổng cộng (${rows.length} thiết bị):</td>
      <td style="text-align:center; padding:6px;">${inPeriod.length} lần</td>
      <td style="text-align:right; padding:6px; color:#15803d;">${totalCost.toLocaleString('vi-VN')}đ</td>
      <td colspan="4"></td>
    </tr></tfoot></table>`;
  }

  function openPrintRepairStats() {
    if (!window.ndOpenPrint) return;
    const { per, inPeriod, rows, totalCost } = computeRepairStatsData();
    if (!rows.length) { showToast(`Chưa có dữ liệu sửa chữa nào trong kỳ ${per.label} để in báo cáo.`); return; }
    const cfg = (() => { try { return JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}'); } catch (e) { return {}; } })();
    const unitName = cfg.orgUnit || 'Khoa Cấp cứu – HSTC – CĐ';
    const warnRows = rows.filter((r) => r.recLevel !== 'ok');

    const rowsHtml = rows.map((r, i) => `<tr>
      <td class="c">${i + 1}</td>
      <td class="c">${esc(r.ma)}</td>
      <td><b>${esc(r.ten)}</b>${r.model ? `<br><span style="font-size:9.5pt;">Model: ${esc(r.model)}${r.nam_sd ? ' · SD: ' + esc(r.nam_sd) : ''}</span>` : ''}</td>
      <td>${esc(r.nguoi_quan_ly)}</td>
      <td class="c"><b>${r.count}</b>${r.urgentCount ? `<br><span style="font-size:9pt;">(${r.urgentCount} cao/khẩn)</span>` : ''}</td>
      <td style="text-align:right;"><b>${r.totalCost > 0 ? r.totalCost.toLocaleString('vi-VN') + 'đ' : '0đ'}</b></td>
      <td style="text-align:right;">${r.nguyen_gia > 0 ? r.nguyen_gia.toLocaleString('vi-VN') + 'đ' : '—'}</td>
      <td class="c">${r.nguyen_gia > 0 ? r.pct + '%' : '—'}</td>
      <td><b>${esc(r.recText)}</b>${r.lastErr ? `<br><span style="font-size:9pt;">Gần nhất (${dmy(r.lastDate)}): ${esc(r.lastErr)}</span>` : ''}</td>
    </tr>`).join('')
      + `<tr><td colspan="4" style="font-weight:bold; text-align:right;">TỔNG CỘNG (${rows.length} thiết bị):</td><td class="c" style="font-weight:bold;">${inPeriod.length} lần</td><td style="font-weight:bold; text-align:right;">${totalCost.toLocaleString('vi-VN')}đ</td><td colspan="3"></td></tr>`;

    const bodyHtml = `
      <p class="nd-p nd-p-indent">${esc(unitName)} báo cáo tổng hợp tần suất hư hỏng và chi phí sửa chữa trang thiết bị y tế kỳ <b>${esc(per.label)}</b> làm cơ sở đề xuất kế hoạch bảo trì lớn hoặc thanh lý, mua sắm thay thế như sau:</p>
      <p class="nd-p">- Tổng số lượt hư hỏng / sửa chữa trong kỳ: <b>${inPeriod.length} lượt</b> trên <b>${rows.length} thiết bị</b>.</p>
      <p class="nd-p">- Tổng kinh phí sửa chữa phát sinh: <b>${totalCost.toLocaleString('vi-VN')} đồng</b>.</p>
      <p class="nd-p">- Số thiết bị cần xem xét bảo trì lớn / thanh lý (hỏng ≥ 3 lần hoặc chi phí ≥ 30% nguyên giá): <b>${warnRows.length} thiết bị</b>.</p>
      <table class="nd-tbl nd-compact" style="margin-top:6pt;">
        <thead><tr>
          <th style="width:26px;">STT</th><th style="width:62px;">Mã TS</th><th>Tên thiết bị / Model / Năm SD</th><th>Người QL</th>
          <th style="width:52px;">Số lần hỏng</th><th style="width:88px;">Tổng chi phí</th><th style="width:86px;">Nguyên giá</th>
          <th style="width:46px;">% NG</th><th>Đề xuất bảo trì / thanh lý</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${warnRows.length ? `<div class="nd-bb-sec" style="margin-top:8pt;">Kiến nghị cụ thể của khoa:</div>` + warnRows.map((w, k) => `<p class="nd-p">${k + 1}. <b>${esc(w.ten)}</b>${w.ma ? ` (${esc(w.ma)})` : ''}: hỏng <b>${w.count} lần</b>, chi phí <b>${w.totalCost.toLocaleString('vi-VN')}đ</b>${w.nguyen_gia > 0 ? ` (${w.pct}% nguyên giá)` : ''} → <b>${esc(w.recText)}</b>.</p>`).join('') : ''}
      <p class="nd-p nd-p-indent" style="margin-top:6pt;">Kính trình Ban Giám đốc và Phòng Vật tư – Trang thiết bị y tế xem xét, phê duyệt phương án bảo trì / thay thế nhằm đảm bảo an toàn công tác cấp cứu và điều trị người bệnh./.</p>
    `;

    const customSigHtml = nd30SigBlock([
      { title: 'NGƯỜI LẬP BÁO CÁO', sub: '(Ký, ghi rõ họ tên)', name: titleName(loggedUser) },
      { title: 'TRƯỞNG KHOA', sub: '(Ký, ghi rõ họ tên)', name: defaultHeadName() },
      { title: 'PHÒNG VẬT TƯ – TBYT', sub: '(Ký, ghi rõ họ tên)', name: '' },
      { title: 'DUYỆT CỦA BAN GIÁM ĐỐC', sub: '(Ký, ghi rõ họ tên, đóng dấu)', name: '' },
    ]);

    window.ndOpenPrint({
      title: 'BÁO CÁO THỐNG KÊ CHI PHÍ, TẦN SUẤT SỬA CHỮA VÀ ĐỀ XUẤT BẢO TRÌ / THANH LÝ',
      subtitle: `Kỳ báo cáo: ${per.label} · ${unitName}`,
      subBold: true,
      subNoParen: true,
      soPrefix: 'BCSC',
      docDate: state.today,
      orient: 'landscape',
      fileName: `ThongKeSuaChua_${per.mode}_${per.y}`,
      canCuDefault: true,
      canCuLevel: 'rec',
      canCuText: `Căn cứ sổ theo dõi báo hỏng và sửa chữa trang thiết bị y tế kỳ ${per.label} tại ${unitName}.`,
      bodyHtml,
      customSigHtml,
      qrText: eqBaseUrl() + '#tb-tab-repair',
      qrLabel: `Báo cáo thống kê chi phí & tần suất sửa chữa (${per.label}).`,
    });
  }

  function exportRepairStatsExcel() {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, vui lòng thử lại.');
    const { per, rows } = computeRepairStatsData();
    if (!rows.length) return showToast('Chưa có dữ liệu thống kê để xuất.');
    const aoa = [['STT', 'Mã máy', 'Tên thiết bị', 'Model', 'Năm SD', 'Người quản lý', 'Số lần hỏng', 'Lượt khẩn/cao', 'Tổng chi phí (đ)', 'Nguyên giá (đ)', '% Chi phí / Nguyên giá', 'Lần hỏng gần nhất', 'Mô tả lỗi gần nhất', 'Đề xuất']];
    rows.forEach((r, i) => aoa.push([i + 1, r.ma, r.ten, r.model, r.nam_sd, r.nguoi_quan_ly, r.count, r.urgentCount, r.totalCost, r.nguyen_gia || '', r.nguyen_gia > 0 ? r.pct : '', dmy(r.lastDate), r.lastErr, r.recText]));
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [5, 13, 28, 16, 10, 18, 12, 12, 16, 16, 16, 14, 28, 24].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, 'ThongKeSuaChua');
    XLSX.writeFile(wb, `ThongKeSuaChua_${per.mode}_${per.y}_${todayStr()}.xlsx`);
  }

  $('eqRepairSubTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rv]'); if (!b) return;
    state.repairView = b.dataset.rv;
    document.querySelectorAll('#eqRepairSubTabs .eq-sub-tab').forEach((x) => x.classList.toggle('active', x === b));
    $('eqRepairTicketsBox').style.display = state.repairView === 'tickets' ? 'flex' : 'none';
    $('eqRepairStatsBox').style.display = state.repairView === 'stats' ? 'flex' : 'none';
    if (state.repairView === 'stats') renderRepairStats();
  });
  ['eqRsPeriod', 'eqRsYear', 'eqRsQuarter', 'eqRsFrom', 'eqRsTo', 'eqRsMgr', 'eqRsSort'].forEach((id) => $(id)?.addEventListener('change', renderRepairStats));
  $('eqRsQbar')?.addEventListener('click', (e) => {
    const q = e.target.closest('[data-rs-q]'); if (!q) return;
    $('eqRsPeriod').value = 'quarter'; $('eqRsQuarter').value = q.dataset.rsQ; renderRepairStats();
  });
  $('eqRsWrap')?.addEventListener('click', (e) => {
    const el = e.target.closest('[data-rs-dev]'); if (!el) return;
    const dv = state.list.find((d) => d.id === el.dataset.rsDev);
    if (dv) openViewModal(dv);
  });
  $('eqRsBtnPrint')?.addEventListener('click', openPrintRepairStats);
  $('eqRsBtnExport')?.addEventListener('click', exportRepairStatsExcel);

  // ==================== 3) KIỂM KÊ TÀI SẢN BẰNG CAMERA QUÉT QR LIÊN TỤC ====================
  let kkStream = null, kkRaf = 0, kkScanning = false, kkFacing = 'environment', kkSoundOn = true;
  let kkDetector = null, kkLastScanMap = {}; // tb_id -> timestamp cooldown (3s)

  function beepKk(okBeep) {
    if (!kkSoundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = okBeep ? 'sine' : 'triangle';
      osc.frequency.value = okBeep ? 1046 : 330;
      gain.gain.value = 0.14;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (okBeep ? 0.13 : 0.22));
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 350);
    } catch (e) {}
    if (navigator.vibrate) { try { navigator.vibrate(okBeep ? 70 : [60, 40, 60]); } catch (e) {} }
  }

  function getActiveKk() {
    const list = state.inventories || [];
    if (!list.length) return null;
    if (state.activeKkId) {
      const f = list.find((x) => x.id === state.activeKkId);
      if (f) return f;
    }
    state.activeKkId = list[0].id;
    return list[0];
  }

  function classifyKkRows(kk) {
    const itemsMap = (kk && kk.items) || {};
    const actDcMap = activeTransferByDev();
    return (state.list || []).map((d) => {
      const rec = itemsMap[d.id] || null;
      const dc = actDcMap[d.id] || null;
      let kkState = 'missing';
      if (rec) kkState = 'checked';
      else if (d.tinh_trang === 'Điều chuyển' || (dc && dc.trang_thai === 'Đang điều chuyển')) kkState = 'other_dept';
      else if (d.tinh_trang === 'Ngưng sử dụng') kkState = 'inactive';
      return { dev: d, rec, dc, kkState };
    });
  }

  function renderInventory() {
    const sel = $('eqKkSelect'); if (!sel) return;
    const invs = state.inventories || [];
    const openInvs = invs.filter((x) => x.trang_thai !== 'Đã chốt').length;
    const bKk = $('eqKkBadge');
    if (bKk) { bKk.textContent = String(openInvs); bKk.style.display = openInvs > 0 ? '' : 'none'; }

    if (!invs.length) {
      sel.innerHTML = '<option value="">— Chưa có đợt kiểm kê nào —</option>';
      ['eqKkBtnEdit', 'eqKkBtnDel'].forEach((id) => { const el = $(id); if (el) el.style.display = 'none'; });
      $('eqKkProgWrap').style.display = 'none';
      $('eqKkKpis').innerHTML = '';
      $('eqKkWrap').innerHTML = `<div style="padding:32px 16px; text-align:center; color:#475569; line-height:1.6;">
        <div style="font-size:1.8rem; margin-bottom:6px;">📷</div>
        <b>Chưa có đợt kiểm kê nào.</b><br>
        Bấm <b>➕ Đợt kiểm kê mới</b> (vd: <i>Kiểm kê Quý IV/2026</i>), sau đó bấm <b>📷 Quét QR liên tục</b> để dùng camera điện thoại quét lần lượt tem QR dán trên từng máy!
      </div>`;
      return;
    }

    const active = getActiveKk();
    sel.innerHTML = invs.map((k) => {
      const cnt = Object.keys(k.items || {}).length;
      return `<option value="${escAttr(k.id)}">${k.trang_thai === 'Đã chốt' ? '🔒 ' : '📷 '}${esc(k.ten_dot)} (${dmy(k.tu_ngay)} · ${cnt} máy)</option>`;
    }).join('');
    if (active) sel.value = active.id;

    const canEditSession = active && (state.canManage || (state.canLog && active.tao_boi === loggedUser));
    if ($('eqKkBtnEdit')) $('eqKkBtnEdit').style.display = canEditSession ? '' : 'none';
    if ($('eqKkBtnDel')) $('eqKkBtnDel').style.display = canEditSession ? '' : 'none';

    const allRows = classifyKkRows(active);
    const cChecked = allRows.filter((x) => x.kkState === 'checked').length;
    const cOther = allRows.filter((x) => x.kkState === 'other_dept').length;
    const cMissing = allRows.filter((x) => x.kkState === 'missing').length;
    const cInact = allRows.filter((x) => x.kkState === 'inactive').length;
    const cNeedAtDept = cChecked + cMissing;
    const pct = cNeedAtDept > 0 ? Math.round((cChecked / cNeedAtDept) * 100) : (allRows.length ? 100 : 0);

    $('eqKkProgWrap').style.display = 'flex';
    $('eqKkProgTxt').textContent = `Tiến độ tại khoa: ${cChecked}/${cNeedAtDept} máy (${pct}%)`;
    $('eqKkProgBar').style.width = pct + '%';
    $('eqKkSessionMeta').textContent = `${active.loai_ky} · ${dmy(active.tu_ngay)}${active.den_ngay && active.den_ngay !== active.tu_ngay ? ' → ' + dmy(active.den_ngay) : ''} · ${active.trang_thai}`;

    $('eqKkKpis').innerHTML =
      `<span class="eq-sc-kpi" data-kkf="" style="background:#f8fafc; border-color:#cbd5e1; color:#334155;">📋 Tổng sổ sách: ${allRows.length}</span>` +
      `<span class="eq-sc-kpi" data-kkf="checked" style="background:#dcfce7; border-color:#86efac; color:#166534;">✅ Đã kiểm kê: ${cChecked}</span>` +
      `<span class="eq-sc-kpi" data-kkf="missing" style="background:${cMissing ? '#fee2e2' : '#f0fdf4'}; border-color:${cMissing ? '#fca5a5' : '#86efac'}; color:${cMissing ? '#b91c1c' : '#166534'};">⚠️ Thiếu / Chưa quét: ${cMissing}</span>` +
      `<span class="eq-sc-kpi" data-kkf="other_dept" style="background:#f3e8ff; border-color:#d8b4fe; color:#6b21a8;">🚚 Đang ở khoa khác: ${cOther}</span>` +
      (cInact ? `<span class="eq-sc-kpi" data-kkf="inactive" style="background:#f1f5f9; border-color:#cbd5e1; color:#64748b;">⏸️ Ngưng SD: ${cInact}</span>` : '');

    const q = norm($('eqKkSearch')?.value || ''), fst = $('eqKkFilterSt')?.value || '', fmgr = $('eqKkFilterMgr')?.value || '';
    const filtered = allRows.filter((x) => {
      if (fst && x.kkState !== fst) return false;
      if (!matchMgrFilter(x.dev.nguoi_phu_trach, fmgr)) return false;
      if (q && !norm([x.dev.ma, x.dev.ten, x.dev.model, x.dev.serial, x.dev.vi_tri, x.dev.nguoi_phu_trach, x.dc && x.dc.khoa_nhan].join(' ')).includes(q)) return false;
      return true;
    });
    // Sắp xếp: Thiếu lên đầu (khi xem tất cả), hoặc theo trạng thái rõ ràng
    const prio = { missing: 0, other_dept: 1, checked: 2, inactive: 3 };
    filtered.sort((a, b) => (prio[a.kkState] - prio[b.kkState]) || a.dev.ten.localeCompare(b.dev.ten, 'vi'));

    if (!filtered.length) {
      $('eqKkWrap').innerHTML = '<div style="padding:28px; text-align:center; color:#64748b;">Không có thiết bị nào khớp bộ lọc kiểm kê.</div>';
      return;
    }

    const lockedSession = active.trang_thai === 'Đã chốt' && !state.canManage;
    $('eqKkWrap').innerHTML = `<table class="eq-tbl"><thead><tr>
      <th style="width:36px; text-align:center;">STT</th>
      <th style="width:92px;">Mã TS</th>
      <th>Tên thiết bị · Vị trí · Người QL</th>
      <th style="width:142px;">Trạng thái kiểm kê</th>
      <th class="eq-hide-m">Tình trạng thực tế / Ghi chú</th>
      <th style="width:136px; text-align:center;">Thao tác</th>
    </tr></thead><tbody>` + filtered.map((x, idx) => {
      const d = x.dev, r = x.rec;
      let stBadge = '';
      if (x.kkState === 'checked') {
        stBadge = `<span class="eq-badge eq-tt-ok">✅ Đã kiểm kê${r.via === 'qr' ? ' (QR)' : ''}</span><div style="font-size:.66rem; color:#15803d; margin-top:2px;">${esc(r.at || '')}${r.by ? ' · ' + esc(r.by) : ''}</div>`;
      } else if (x.kkState === 'other_dept') {
        stBadge = `<span class="eq-badge eq-tt-dc">🚚 Đang ở khoa khác</span>${x.dc ? `<div style="font-size:.67rem; color:#6d28d9; margin-top:2px;">→ ${esc(x.dc.khoa_nhan)} (${dmy(x.dc.ngay_chuyen)})</div>` : ''}`;
      } else if (x.kkState === 'inactive') {
        stBadge = '<span class="eq-badge eq-tt-ng">⏸️ Ngưng sử dụng</span>';
      } else {
        stBadge = '<span class="eq-badge eq-tt-hh">⚠️ Chưa kiểm kê</span>';
      }
      const noteTxt = r ? [r.tinh_trang_kk, r.ghi_chu].filter(Boolean).join(' · ') : (x.kkState === 'other_dept' && x.dc ? `Đang ${x.dc.loai.toLowerCase()} tại ${x.dc.khoa_nhan}` : d.tinh_trang);
      const rowBg = x.kkState === 'checked' ? 'background:#f0fdf4;' : (x.kkState === 'other_dept' ? 'background:#faf5ff;' : '');
      return `<tr style="${rowBg}" data-kk-row="${escAttr(d.id)}">
        <td style="text-align:center; color:#64748b; font-weight:700;">${idx + 1}</td>
        <td><b>${esc(d.ma || '—')}</b>${d.serial ? `<div style="font-size:.66rem; color:#64748b;">S/N: ${esc(d.serial)}</div>` : ''}</td>
        <td>
          <b>${esc(d.ten)}</b>${d.model ? ` <span style="font-size:.71rem; color:#64748b;">(${esc(d.model)})</span>` : ''}
          <div style="font-size:.69rem; color:#475569; margin-top:2px;">${[d.vi_tri ? '📍 ' + esc(d.vi_tri) : '', d.nguoi_phu_trach ? '👤 ' + esc(d.nguoi_phu_trach) : ''].filter(Boolean).join(' · ')}</div>
        </td>
        <td>${stBadge}</td>
        <td class="eq-hide-m" style="font-size:.73rem; color:#334155;">${esc(noteTxt || '—')}</td>
        <td style="text-align:center;"><div class="eq-acts">
          ${state.canLog && !lockedSession ? (r
            ? `<button type="button" data-kk-note="${escAttr(d.id)}" title="Ghi chú tình trạng thực tế">📝</button><button type="button" class="del" data-kk-unmark="${escAttr(d.id)}" title="Bỏ đánh dấu đã kiểm kê">↩️</button>`
            : `<button type="button" class="go" data-kk-mark="${escAttr(d.id)}" title="Đánh dấu đã kiểm kê thủ công">✅ Kiểm kê</button>`) : ''}
          <button type="button" data-kk-view="${escAttr(d.id)}" title="Xem hồ sơ máy">👁️</button>
        </div></td>
      </tr>`;
    }).join('') + '</tbody></table>';
  }

  function parseDeviceQrText(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return { dev: null, viewOnly: false };
    let idCandidate = '';
    let viewOnly = false;
    const mViewHash = raw.match(/#tb-view-([^&#?\s]+)/i);
    const mViewQ = raw.match(/[?&]tb_view=([^&#\s]+)/i);
    const mHash = raw.match(/#tb-dev-([^&#?\s]+)/i);
    const mQ = raw.match(/[?&]tb=([^&#\s]+)/i);
    if (mViewHash) { idCandidate = decodeURIComponent(mViewHash[1]).split('~')[0]; viewOnly = true; }
    else if (mViewQ) { idCandidate = decodeURIComponent(mViewQ[1]).split('~')[0]; viewOnly = true; }
    else if (mHash) idCandidate = decodeURIComponent(mHash[1]);
    else if (mQ) idCandidate = decodeURIComponent(mQ[1]);
    const list = state.list || [];
    if (idCandidate) {
      const f = list.find((d) => d.id === idCandidate || (d.ma && d.ma.toLowerCase() === idCandidate.toLowerCase()));
      if (f) return { dev: f, viewOnly };
    }
    if (viewOnly) return { dev: null, viewOnly: true };
    const low = raw.toLowerCase(), nRaw = norm(raw);
    const dev = list.find((d) =>
      d.id === raw
      || (d.ma && d.ma.toLowerCase() === low)
      || (d.serial && d.serial.toLowerCase() === low)
      || (nRaw.length >= 3 && ((d.ma && norm(d.ma) === nRaw) || (d.serial && norm(d.serial) === nRaw)))
    ) || null;
    return { dev, viewOnly: false };
  }

  function setKkToast(msg, kind) {
    const el = $('eqKkToast'); if (!el) return;
    el.textContent = msg;
    el.className = 'eq-kk-toast' + (kind ? ' ' + kind : '');
  }

  async function markDeviceInKk(dev, via, customNote) {
    const kk = getActiveKk();
    if (!kk) { setKkToast('⚠️ Hãy tạo 1 đợt kiểm kê trước khi quét!', 'warn'); return false; }
    if (kk.trang_thai === 'Đã chốt' && !state.canManage) {
      setKkToast('🔒 Đợt kiểm kê đã chốt, không thể quét thêm.', 'warn'); return false;
    }
    const already = !!(kk.items && kk.items[dev.id]);
    if (via === 'qr' && already && customNote === undefined) {
      beepKk(true);
      setKkToast(`ℹ️ Đã kiểm kê trước đó: ${dev.ten}${dev.ma ? ' (' + dev.ma + ')' : ''}`, 'ok');
      return true;
    }
    const r = await apiFetch('POST', 'tb_kk_scan', {
      kk_id: kk.id, tb_id: dev.id, via: via || 'manual',
      tinh_trang_kk: dev.tinh_trang === 'Hoạt động' ? 'Hoạt động tốt' : (dev.tinh_trang || 'Hoạt động tốt'),
      vi_tri_kk: dev.vi_tri || '',
      ...(customNote !== undefined ? { ghi_chu: customNote } : {}),
      user: loggedUser, token: loggedToken,
    });
    if (r && r.success) {
      kk.items = r.items || kk.items;
      if (r.syncedDaily && typeof r.syncedDaily === 'object') {
        state.dailyChecks = Object.assign(state.dailyChecks || {}, r.syncedDaily);
        if (r.dailyCheckDate) state.dailyCheckDate = r.dailyCheckDate;
        renderChips();
        renderList();
      }
      beepKk(true);
      const ret = $('eqKkReticle');
      if (ret) { ret.classList.add('hit'); setTimeout(() => ret.classList.remove('hit'), 450); }
      setKkToast(`✅ ĐÃ KIỂM KÊ: ${dev.ten}${dev.ma ? ' (' + dev.ma + ')' : ''}${dev.vi_tri ? ' · ' + dev.vi_tri : ''} — Tổng: ${r.checkedCount} máy`, 'ok');
      renderInventory();
      const row = $('eqKkWrap')?.querySelector(`[data-kk-row="${CSS.escape(dev.id)}"]`);
      if (row) row.classList.add('eq-hl-row');
      return true;
    }
    beepKk(false);
    setKkToast('⚠️ ' + ((r && r.message) || 'Lưu kiểm kê thất bại.'), 'warn');
    return false;
  }

  async function handleQrDecoded(rawText) {
    const now = Date.now();
    const parsedKk = parseDeviceQrText(rawText);
    if (parsedKk.viewOnly) {
      if (!kkLastScanMap['__view__'] || now - kkLastScanMap['__view__'] > 2500) {
        kkLastScanMap['__view__'] = now;
        beepKk(false);
        setKkToast('🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để kiểm kê!', 'warn');
      }
      return;
    }
    const dev = parsedKk.dev;
    if (!dev) {
      if (!kkLastScanMap['__miss__'] || now - kkLastScanMap['__miss__'] > 2500) {
        kkLastScanMap['__miss__'] = now;
        beepKk(false);
        setKkToast(`⚠️ Không khớp máy nào trong khoa: "${String(rawText).slice(0, 48)}"`, 'warn');
      }
      return;
    }
    if (kkLastScanMap[dev.id] && now - kkLastScanMap[dev.id] < 3000) return;
    kkLastScanMap[dev.id] = now;
    await markDeviceInKk(dev, 'qr');
  }

  function stopKkCamera() {
    kkScanning = false;
    if (kkRaf) { cancelAnimationFrame(kkRaf); kkRaf = 0; }
    if (kkStream) {
      try { kkStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      kkStream = null;
    }
    const v = $('eqKkVideo'); if (v) v.srcObject = null;
    if ($('eqKkCamBox')) $('eqKkCamBox').classList.remove('on');
    if ($('eqKkBtnCam')) $('eqKkBtnCam').textContent = '📷 Quét QR liên tục';
  }

  async function startKkCamera() {
    if (!getActiveKk()) { openKkSessionModal(null); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say('⚠️ Trình duyệt không hỗ trợ mở camera (cần mở qua HTTPS). Bạn vẫn có thể nhập Mã TS vào ô quét nhanh bên dưới.', true);
      return;
    }
    stopKkCamera();
    $('eqKkCamBox').classList.add('on');
    $('eqKkBtnCam').textContent = '⏹️ Tắt camera QR';
    setKkToast('⏳ Đang khởi động camera...');
    try {
      kkStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: kkFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const v = $('eqKkVideo');
      v.srcObject = kkStream;
      await v.play();
      if ('BarcodeDetector' in window) {
        try { kkDetector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { kkDetector = null; }
      }
      kkScanning = true;
      setKkToast('📷 Camera sẵn sàng — đưa lần lượt vào tem QR dán trên máy!');
      let lastTick = 0;
      const tick = async (ts) => {
        if (!kkScanning) return;
        if (ts - lastTick >= 220 && v.readyState >= 2 && v.videoWidth > 0) {
          lastTick = ts;
          try {
            let decoded = '';
            if (kkDetector) {
              const codes = await kkDetector.detect(v);
              if (codes && codes.length && codes[0].rawValue) decoded = codes[0].rawValue;
            } else if (typeof window.jsQR === 'function') {
              const cv = $('eqKkCanvas');
              const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w);
              if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
              const ctx = cv.getContext('2d', { willReadFrequently: true });
              ctx.drawImage(v, 0, 0, w, h);
              const imgData = ctx.getImageData(0, 0, w, h);
              const res = window.jsQR(imgData.data, w, h, { inversionAttempts: 'dontInvert' });
              if (res && res.data) decoded = res.data;
            }
            if (decoded) await handleQrDecoded(decoded);
          } catch (e) {}
        }
        if (kkScanning) kkRaf = requestAnimationFrame(tick);
      };
      kkRaf = requestAnimationFrame(tick);
    } catch (e) {
      stopKkCamera();
      say('⚠️ Không mở được camera: ' + (e && e.message ? e.message : 'Vui lòng cấp quyền Camera cho trình duyệt.'), true);
    }
  }

  function openKkSessionModal(kk) {
    fillStaffDatalist();
    const nowY = Number((state.today || todayStr()).slice(0, 4)) || new Date().getFullYear();
    const nowM = Number((state.today || todayStr()).slice(5, 7)) || (new Date().getMonth() + 1);
    const qRoman = ['I', 'II', 'III', 'IV'][Math.floor((nowM - 1) / 3)];
    $('eqKkFTitle').textContent = kk ? '✏️ Sửa / Chốt đợt kiểm kê' : '📷 Tạo đợt kiểm kê mới';
    $('eqKkFId').value = kk ? kk.id : '';
    $('eqKkFTen').value = kk ? kk.ten_dot : `Kiểm kê trang thiết bị Quý ${qRoman}/${nowY}`;
    $('eqKkFLoai').value = kk ? kk.loai_ky : 'Quý';
    $('eqKkFTT').value = kk ? kk.trang_thai : 'Đang kiểm kê';
    $('eqKkFTu').value = kk ? kk.tu_ngay : (state.today || todayStr());
    $('eqKkFDen').value = kk ? kk.den_ngay : (state.today || todayStr());
    $('eqKkFChuTri').value = kk ? kk.nguoi_chu_tri : (defaultHeadName() || loggedUser || '');
    $('eqKkFThanhVien').value = kk ? kk.thanh_vien : '';
    $('eqKkFGhiChu').value = kk ? kk.ghi_chu : '';
    say('', false, 'eqKkFMsg');
    $('eqKkSessionModal').style.display = 'flex';
    $('eqKkFTen').focus();
  }

  function openPrintInventoryMinutes(kk) {
    if (!window.ndOpenPrint) return;
    if (!kk) { showToast('Chưa có đợt kiểm kê nào để xuất biên bản.'); return; }
    const cfg = (() => { try { return JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}'); } catch (e) { return {}; } })();
    const unitName = cfg.orgUnit || 'Khoa Cấp cứu – HSTC – CĐ';
    const allRows = classifyKkRows(kk);
    const cChecked = allRows.filter((x) => x.kkState === 'checked').length;
    const cOther = allRows.filter((x) => x.kkState === 'other_dept').length;
    const cMissing = allRows.filter((x) => x.kkState === 'missing').length;
    const cInact = allRows.filter((x) => x.kkState === 'inactive').length;
    const missingRows = allRows.filter((x) => x.kkState === 'missing');
    const otherRows = allRows.filter((x) => x.kkState === 'other_dept');

    const rowsHtml = allRows.map((x, i) => {
      const d = x.dev, r = x.rec;
      const stTxt = x.kkState === 'checked'
        ? `Có mặt (Đã KK${r.via === 'qr' ? ' QR' : ''})`
        : (x.kkState === 'other_dept' ? `Ở khoa khác (${x.dc ? x.dc.khoa_nhan : 'Điều chuyển'})` : (x.kkState === 'inactive' ? 'Ngưng sử dụng' : 'THIẾU / CHƯA TÌM THẤY'));
      const note = r ? [r.tinh_trang_kk, r.ghi_chu].filter(Boolean).join(' · ') : (x.kkState === 'other_dept' && x.dc ? `Ngày chuyển ${dmy(x.dc.ngay_chuyen)}${x.dc.ngay_du_kien_tra ? ' · Hẹn trả ' + dmy(x.dc.ngay_du_kien_tra) : ''}` : d.ghi_chu);
      return `<tr style="${x.kkState === 'missing' ? 'background:#fff1f2;' : ''}">
        <td class="c">${i + 1}</td>
        <td class="c">${esc(d.ma)}</td>
        <td><b>${esc(d.ten)}</b>${d.model || d.serial ? `<br><span style="font-size:9pt;">${esc([d.model, d.serial ? 'S/N: ' + d.serial : ''].filter(Boolean).join(' · '))}</span>` : ''}</td>
        <td>${esc(d.vi_tri)}</td>
        <td>${esc(d.nguoi_phu_trach)}</td>
        <td class="c"><b>${esc(stTxt)}</b></td>
        <td>${esc(note)}</td>
      </tr>`;
    }).join('');

    const bodyHtml = `
      <p class="nd-p nd-p-indent">Hôm nay, ${dmyLong(kk.den_ngay || kk.tu_ngay || state.today)}, tại ${esc(unitName)}, Tổ kiểm kê trang thiết bị tiến hành thực hiện đợt <b>${esc(kk.ten_dot)}</b> (từ ${dmy(kk.tu_ngay)} đến ${dmy(kk.den_ngay || kk.tu_ngay)}):</p>
      <div class="nd-bb-sec">1. Thành phần Tổ kiểm kê:</div>
      <p class="nd-p">- Người chủ trì: <b>${esc(kk.nguoi_chu_tri || defaultHeadName() || '. . . . . . . . . . . . . . . . . . ')}</b></p>
      <p class="nd-p">- Thành viên tham gia: ${esc(kk.thanh_vien || '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . ')}</p>
      <div class="nd-bb-sec">2. Kết quả tổng hợp kiểm kê:</div>
      <table class="nd-tbl" style="margin-top:4pt; margin-bottom:6pt;">
        <thead><tr><th>Tổng theo sổ sách</th><th>Thực tế có mặt tại khoa</th><th>Đang điều chuyển / cho mượn</th><th>Thiếu / Chưa tìm thấy</th><th>Ngưng sử dụng</th></tr></thead>
        <tbody><tr><td class="c"><b>${allRows.length}</b></td><td class="c"><b>${cChecked}</b></td><td class="c"><b>${cOther}</b></td><td class="c"><b>${cMissing}</b></td><td class="c"><b>${cInact}</b></td></tr></tbody>
      </table>
      ${missingRows.length ? `<p class="nd-p"><b>- Danh sách thiết bị thiếu / chưa tìm thấy (${missingRows.length}):</b> ${missingRows.map((x) => `${esc(x.dev.ten)}${x.dev.ma ? ' (' + esc(x.dev.ma) + ')' : ''}`).join('; ')}.</p>` : '<p class="nd-p">- Không có thiết bị thiếu tại khoa.</p>'}
      ${otherRows.length ? `<p class="nd-p"><b>- Thiết bị đang ở khoa khác (${otherRows.length}):</b> ${otherRows.map((x) => `${esc(x.dev.ten)}${x.dev.ma ? ' (' + esc(x.dev.ma) + ')' : ''}${x.dc ? ' → ' + esc(x.dc.khoa_nhan) : ''}`).join('; ')}.</p>` : ''}
      ${kk.ghi_chu ? `<p class="nd-p"><b>Ghi chú:</b> ${esc(kk.ghi_chu)}</p>` : ''}
      <div class="nd-bb-sec">3. Bảng kê chi tiết kết quả kiểm kê từng trang thiết bị:</div>
      <table class="nd-tbl nd-compact" style="margin-top:4pt;">
        <thead><tr>
          <th style="width:26px;">STT</th><th style="width:62px;">Mã TS</th><th>Tên thiết bị / Model / Serial</th>
          <th>Vị trí</th><th>Người QL</th><th style="width:120px;">Kết quả kiểm kê</th><th>Tình trạng thực tế / Ghi chú</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p class="nd-p nd-p-indent" style="margin-top:6pt;">Biên bản kiểm kê kết thúc cùng ngày, các thành viên Tổ kiểm kê đã thống nhất nội dung và ký tên xác nhận./.</p>
    `;

    const customSigHtml = nd30SigBlock([
      { title: 'NGƯỜI PHỤ TRÁCH TÀI SẢN', sub: '(Ký, ghi rõ họ tên)', name: titleName(loggedUser) },
      { title: 'ĐẠI DIỆN TỔ KIỂM KÊ', sub: '(Ký, ghi rõ họ tên)', name: '' },
      { title: 'TRƯỞNG KHOA', sub: '(Ký, ghi rõ họ tên)', name: titleName(kk.nguoi_chu_tri || defaultHeadName()) },
      { title: 'PHÒNG VẬT TƯ – TBYT', sub: '(Ký, ghi rõ họ tên)', name: '' },
    ]);

    window.ndOpenPrint({
      title: 'BIÊN BẢN KIỂM KÊ TRANG THIẾT BỊ Y TẾ',
      subtitle: `${kk.ten_dot} · ${unitName}`,
      subBold: true,
      subNoParen: true,
      soPrefix: 'BBKK',
      docDate: kk.den_ngay || kk.tu_ngay || state.today,
      orient: 'landscape',
      fileName: `BienBanKiemKe_${kk.tu_ngay || todayStr()}`,
      canCuDefault: true,
      canCuLevel: 'req',
      canCuText: `Căn cứ Kế hoạch / Quyết định kiểm kê tài sản, trang thiết bị y tế năm ${String(kk.tu_ngay || todayStr()).slice(0, 4)} của Bệnh viện Phổi thành phố Đồng Nai;\nCăn cứ Sổ theo dõi quản lý trang thiết bị y tế tại ${unitName} (${kk.ten_dot}).`,
      bodyHtml,
      customSigHtml,
      qrText: eqBaseUrl() + '#tb-tab-inv',
      qrLabel: `Biên bản kiểm kê: ${kk.ten_dot} (${cChecked}/${allRows.length} thiết bị).`,
    });
  }

  function exportInventoryExcel(kk) {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, vui lòng thử lại.');
    if (!kk) return showToast('Chưa có đợt kiểm kê nào để xuất.');
    const allRows = classifyKkRows(kk);
    const aoa = [['STT', 'Mã TS', 'Tên thiết bị', 'Model', 'Serial', 'Vị trí', 'Người QL', 'Kết quả kiểm kê', 'Thời gian quét', 'Người quét', 'Cách quét', 'Tình trạng thực tế / Ghi chú']];
    allRows.forEach((x, i) => {
      const d = x.dev, r = x.rec;
      const stTxt = x.kkState === 'checked' ? 'Đã kiểm kê' : (x.kkState === 'other_dept' ? `Đang ở khoa khác (${x.dc ? x.dc.khoa_nhan : ''})` : (x.kkState === 'inactive' ? 'Ngưng sử dụng' : 'Thiếu / Chưa kiểm kê'));
      aoa.push([i + 1, d.ma, d.ten, d.model, d.serial, d.vi_tri, d.nguoi_phu_trach, stTxt, r ? r.at : '', r ? r.by : '', r ? (r.via === 'qr' ? 'Quét QR' : 'Thủ công') : '', r ? [r.tinh_trang_kk, r.ghi_chu].filter(Boolean).join(' · ') : d.ghi_chu]);
    });
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [5, 13, 28, 16, 16, 16, 18, 22, 16, 15, 11, 28].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, 'KiemKeTaiSan');
    XLSX.writeFile(wb, `KiemKeThietBi_${kk.tu_ngay || todayStr()}.xlsx`);
  }

  $('eqKkSelect')?.addEventListener('change', function () { state.activeKkId = this.value; renderInventory(); });
  $('eqKkBtnNew')?.addEventListener('click', () => openKkSessionModal(null));
  $('eqKkBtnEdit')?.addEventListener('click', () => { const kk = getActiveKk(); if (kk) openKkSessionModal(kk); });
  $('eqKkBtnDel')?.addEventListener('click', async () => {
    const kk = getActiveKk(); if (!kk) return;
    if (!confirm(`Xóa đợt kiểm kê "${kk.ten_dot}"?`)) return;
    stopKkCamera();
    const r = await apiFetch('POST', 'tb_kk_del', { id: kk.id, user: loggedUser, token: loggedToken });
    say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi xóa đợt kiểm kê.'), !(r && r.success));
    if (r && r.success) { state.activeKkId = ''; loadAll(); }
  });
  $('eqKkFCancel')?.addEventListener('click', () => { $('eqKkSessionModal').style.display = 'none'; });
  $('eqKkFSave')?.addEventListener('click', async function () {
    const tenDot = $('eqKkFTen').value.trim();
    if (!tenDot) return say('⚠️ Vui lòng nhập tên đợt kiểm kê.', true, 'eqKkFMsg');
    this.disabled = true; say('⏳ Đang lưu đợt kiểm kê...', false, 'eqKkFMsg');
    const r = await apiFetch('POST', 'tb_kk_save', {
      id: $('eqKkFId').value, ten_dot: tenDot, loai_ky: $('eqKkFLoai').value,
      trang_thai: $('eqKkFTT').value, tu_ngay: $('eqKkFTu').value, den_ngay: $('eqKkFDen').value,
      nguoi_chu_tri: $('eqKkFChuTri').value.trim(), thanh_vien: $('eqKkFThanhVien').value.trim(),
      ghi_chu: $('eqKkFGhiChu').value.trim(), user: loggedUser, token: loggedToken,
    });
    this.disabled = false;
    if (r && r.success) {
      $('eqKkSessionModal').style.display = 'none';
      state.activeKkId = r.id;
      say('✅ ' + r.message);
      await loadAll();
      showTab('inv');
    } else say('⚠️ ' + ((r && r.message) || 'Lưu thất bại.'), true, 'eqKkFMsg');
  });

  $('eqKkBtnCam')?.addEventListener('click', () => { if (kkScanning) stopKkCamera(); else startKkCamera(); });
  $('eqKkCamStop')?.addEventListener('click', stopKkCamera);
  $('eqKkCamFlip')?.addEventListener('click', () => { kkFacing = kkFacing === 'environment' ? 'user' : 'environment'; startKkCamera(); });
  $('eqKkCamSound')?.addEventListener('click', function () { kkSoundOn = !kkSoundOn; this.textContent = kkSoundOn ? '🔊 Bíp: Bật' : '🔇 Bíp: Tắt'; });
  $('eqKkBtnPrint')?.addEventListener('click', () => openPrintInventoryMinutes(getActiveKk()));
  $('eqKkBtnExport')?.addEventListener('click', () => exportInventoryExcel(getActiveKk()));

  async function doQuickCodeMark() {
    const inp = $('eqKkQuickCode'); if (!inp) return;
    const raw = inp.value.trim(); if (!raw) return;
    const parsedQ = parseDeviceQrText(raw);
    if (parsedQ.viewOnly) { say('🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để đánh dấu kiểm kê!', true); beepKk(false); return; }
    const dev = parsedQ.dev;
    if (!dev) { say(`⚠️ Không tìm thấy thiết bị khớp "${raw}".`, true); beepKk(false); return; }
    const ok = await markDeviceInKk(dev, 'qr');
    if (ok) { inp.value = ''; inp.focus(); say(`✅ Đã đánh dấu kiểm kê: ${dev.ten}${dev.ma ? ' (' + dev.ma + ')' : ''}`); }
  }
  $('eqKkQuickGo')?.addEventListener('click', doQuickCodeMark);
  $('eqKkQuickCode')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doQuickCodeMark(); } });
  ['eqKkSearch', 'eqKkFilterSt', 'eqKkFilterMgr'].forEach((id) => $(id)?.addEventListener(id === 'eqKkSearch' ? 'input' : 'change', renderInventory));
  $('eqKkKpis')?.addEventListener('click', (e) => { const k = e.target.closest('[data-kkf]'); if (!k) return; $('eqKkFilterSt').value = k.dataset.kkf; renderInventory(); });
  $('eqKkWrap')?.addEventListener('click', async (e) => {
    const kk = getActiveKk();
    const bVw = e.target.closest('[data-kk-view]');
    if (bVw) { const dv = state.list.find((d) => d.id === bVw.dataset.kkView); if (dv) openViewModal(dv); return; }
    const bMk = e.target.closest('[data-kk-mark]');
    if (bMk && kk) {
      const dv = state.list.find((d) => d.id === bMk.dataset.kkMark);
      if (dv) await markDeviceInKk(dv, 'manual');
      return;
    }
    const bNt = e.target.closest('[data-kk-note]');
    if (bNt && kk) {
      const dv = state.list.find((d) => d.id === bNt.dataset.kkNote); if (!dv) return;
      const cur = (kk.items && kk.items[dv.id] && kk.items[dv.id].ghi_chu) || '';
      const nt = prompt(`Ghi chú kiểm kê thực tế cho "${dv.ten}":`, cur);
      if (nt === null) return;
      await markDeviceInKk(dv, 'manual', nt.trim());
      return;
    }
    const bUm = e.target.closest('[data-kk-unmark]');
    if (bUm && kk) {
      const id = bUm.dataset.kkUnmark;
      const r = await apiFetch('POST', 'tb_kk_scan', { kk_id: kk.id, tb_id: id, remove: '1', user: loggedUser, token: loggedToken });
      if (r && r.success) { kk.items = r.items || {}; renderInventory(); say('✅ Đã bỏ đánh dấu kiểm kê.'); }
      else say('⚠️ ' + ((r && r.message) || 'Lỗi bỏ đánh dấu.'), true);
    }
  });

  // ==================== QUÉT MÃ QR THIẾT BỊ NHANH (CAMERA TRỰC TIẾP + ĐÈN PIN + ẢNH QR + NHẬP MÃ) ====================
  let qrStream = null, qrRaf = 0, qrScanning = false, qrFacing = 'environment', qrDetector = null, qrTorchOn = false, qrLastBad = { txt: '', at: 0 };
  let qrTuaLoopMode = false, qrTuaPaused = false, qrTuaActiveDev = null, qrTuaCooldown = {};

  function getTuaLoopStats() {
    const openScMap = openRepairsByDev();
    const dChecks = state.dailyChecks || {};
    const active = (state.list || []).filter((d) => isTuaTrucDev(d) && !getDevCheckExempt(d, openScMap).exempt);
    const pend = active.filter((d) => !dChecks[d.id]);
    return { total: active.length, done: active.length - pend.length, pend };
  }

  function devAccessoriesList(d) {
    if (!d) return [];
    const g = (grp && Array.isArray(grp.groups)) ? grp.groups.find((x) => x.nhom === groupOf(d)) : null;
    return splitPk([(g && g.phu_kien) || '', (d.extra || {})._phu_kien || ''].join('\n'));
  }

  function renderTuaLoopBar() {
    const bar = $('eqQrTuaBar');
    const btn = $('eqQrBtnTuaLoop');
    if (btn) {
      btn.textContent = qrTuaLoopMode ? '🔥 Đang quét vòng Tua trực (Tắt)' : '🔥 Quét 1 vòng Tua trực';
      btn.style.background = qrTuaLoopMode ? '#c2410c' : '#fff7ed';
      btn.style.color = qrTuaLoopMode ? '#fff' : '#c2410c';
    }
    if (!bar) return;
    if (!qrTuaLoopMode) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      if ($('eqQrTuaCard')) { $('eqQrTuaCard').style.display = 'none'; $('eqQrTuaCard').innerHTML = ''; }
      return;
    }
    const st = getTuaLoopStats();
    const remHtml = st.pend.length
      ? `<div style="margin-top:4px; font-size:.71rem; color:#475569; max-height:56px; overflow:auto;"><b>Còn lại (${st.pend.length}):</b> ${st.pend.map((d) => esc(d.ten)).join(' · ')}</div>`
      : '<div style="margin-top:3px; color:#15803d; font-weight:800;">✅ Đã hoàn tất 100% máy Tua trực hôm nay!</div>';
    bar.style.display = 'block';
    bar.style.background = st.pend.length ? '#fff7ed' : '#f0fdf4';
    bar.style.borderColor = st.pend.length ? '#fdba74' : '#86efac';
    bar.style.color = st.pend.length ? '#9a3412' : '#166534';
    bar.innerHTML = `<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;">
      <b>🔥 Vòng Tua trực hôm nay: ${st.done}/${st.total} máy</b>
      <span style="font-size:.7rem; color:#64748b;">Mốc nhắc: ${esc(state.tuaDeadline || '18:00')}</span>
    </div>${remHtml}`;
  }

  function resumeTuaLoopScan() {
    qrTuaPaused = false;
    qrTuaActiveDev = null;
    if ($('eqQrTuaCard')) { $('eqQrTuaCard').style.display = 'none'; $('eqQrTuaCard').innerHTML = ''; }
    if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'flex';
    const st = getTuaLoopStats();
    renderTuaLoopBar();
    setQrScanStatus(
      st.pend.length
        ? `📷 Vòng Tua trực (${st.done}/${st.total}) — chĩa camera vào tem QR máy tiếp theo (còn ${st.pend.length} máy).`
        : '✅ Đã hoàn tất 100% máy Tua trực hôm nay!',
      'ok'
    );
  }

  function showTuaLoopConfirmCard(dev, opts) {
    const o = opts || {};
    const isSingle = !!o.singleMode && !qrTuaLoopMode;
    const card = $('eqQrTuaCard');
    if (!card || !dev) return;
    qrTuaPaused = true;
    qrTuaActiveDev = dev;
    if (isSingle) setQrScanStatus(`🧩 "${dev.ten}" cần tích kiểm phụ kiện trước khi check-in đầu ca.`, 'ok');
    if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'none';
    const accs = devAccessoriesList(dev);
    const pkDone = (grp && Array.isArray(grp.checks)) ? grp.checks.find((x) => x.tb_id === dev.id) : null;
    const pkMiss = pkDone ? splitPk(pkDone.thieu) : [];
    const pkHtml = accs.length
      ? `<div style="margin-top:7px; padding:7px 9px; background:#fff7ed; border:1px solid #fdba74; border-radius:8px;">
          <div style="font-weight:800; color:#9a3412; font-size:.74rem; margin-bottom:4px;">🧩 Kiểm phụ kiện đi kèm (tích món ĐỦ):</div>
          ${accs.map((x) => `<label style="display:flex; gap:7px; align-items:center; padding:2px 0; font-size:.76rem; cursor:pointer;"><input type="checkbox" class="eq-tua-pk" value="${escAttr(x)}" style="width:17px; height:17px;"${!pkDone || !pkMiss.includes(x) ? ' checked' : ''}> ${esc(x)}</label>`).join('')}
        </div>`
      : '';
    card.style.display = 'block';
    card.innerHTML = `
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
        <div>
          <div style="font-weight:900; color:#0369a1; font-size:.88rem;">🔥 ${esc(dev.ten)}</div>
          <div style="font-size:.72rem; color:#475569;">${[dev.ma ? 'Mã: ' + dev.ma : '', dev.vi_tri ? '📍 ' + dev.vi_tri : ''].filter(Boolean).join(' · ') || 'Máy Tua trực'}</div>
        </div>
        <button type="button" id="eqTuaCardSkip" class="btn-ghost-light" style="padding:3px 8px; font-size:.71rem; border:1px solid #cbd5e1;">⏭️ Bỏ qua</button>
      </div>
      <div style="margin-top:6px; padding:6px 8px; background:#f0fdf4; border:1px solid #86efac; border-radius:7px; font-size:.74rem; color:#166534;">
        <b>Kiểm nhanh 3 chữ Đ (15 giây):</b> <b>ĐỦ</b> phụ kiện · <b>ĐẦY</b> pin/sạc · <b>ĐÈN</b> nguồn hoạt động tốt
      </div>
      ${pkHtml}
      <input type="text" id="eqTuaCardNote" class="eq-ctrl" maxlength="200" placeholder="Ghi chú nhanh nếu có (VD: pin 90%, mới thay giấy...)" style="width:100%; margin-top:7px;">
      <div style="display:flex; gap:7px; flex-wrap:wrap; margin-top:8px;">
        <button type="button" id="eqTuaCardOk" class="btn btn-green" style="flex:1 1 180px; background:#15803d; padding:8px 10px; font-size:.8rem; font-weight:800;">${isSingle ? '✅ Lưu phụ kiện &amp; Check-in' : '✅ Đạt (Đủ·Đầy·Đèn) — Tiếp máy sau'}</button>
        <button type="button" id="eqTuaCardBad" class="btn btn-green" style="background:#dc2626; padding:8px 10px; font-size:.78rem; font-weight:800;">⚠️ Báo thiếu / hỏng</button>
      </div>`;

    card.querySelector('#eqTuaCardSkip')?.addEventListener('click', () => {
      qrTuaCooldown[dev.id] = Date.now();
      if (isSingle) {
        qrTuaPaused = false;
        qrTuaActiveDev = null;
        if ($('eqQrTuaCard')) { $('eqQrTuaCard').style.display = 'none'; $('eqQrTuaCard').innerHTML = ''; }
        if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'flex';
        setQrScanStatus('📷 Đưa khung vuông vào tem mã QR dán trên thiết bị để check-in hoặc kiểm tra ngay.', 'ok');
        if (!qrScanning) startDevQrCamera();
        return;
      }
      resumeTuaLoopScan();
    });
    card.querySelector('#eqTuaCardBad')?.addEventListener('click', () => {
      const targetId = dev.id;
      closeDevQrScanner();
      $('eqModal').style.display = 'flex';
      showTab('list');
      openRepairModal(null, [targetId], false);
    });
    card.querySelector('#eqTuaCardOk')?.addEventListener('click', async function () {
      const noteVal = (card.querySelector('#eqTuaCardNote')?.value || '').trim();
      const pkCbs = [...card.querySelectorAll('.eq-tua-pk')];
      if (pkCbs.length) {
        const co = pkCbs.filter((x) => x.checked).map((x) => x.value);
        if (co.length < pkCbs.length && !confirm(`Ghi nhận THIẾU ${pkCbs.length - co.length} phụ kiện cho "${dev.ten}"?`)) return;
        this.disabled = true;
        this.textContent = '⏳ Đang lưu phụ kiện & check-in...';
        const pr = await tbgCall('tbg_pk_save', { tb_id: dev.id, co: JSON.stringify(co), ghi_chu: noteVal });
        if (!pr || !pr.success) {
          this.disabled = false;
          this.textContent = '✅ Đạt (Đủ·Đầy·Đèn) — Tiếp máy sau';
          setQrScanStatus('⚠️ ' + ((pr && pr.message) || 'Lưu kiểm phụ kiện thất bại.'), 'err');
          return;
        }
        await loadGroupInfo();
      } else {
        this.disabled = true;
        this.textContent = '⏳ Đang ghi nhận check-in...';
      }
      const r = await triggerDailyCheck(dev, {
        via: 'qr', checkType: 'shift_checkin', phase: 'finish',
        machineStatus: 'Đạt (Đủ·Đầy·Đèn)', note: noteVal,
        refreshModal: false,
      });
      this.disabled = false;
      if (r && r.success) {
        qrTuaCooldown[dev.id] = Date.now();
        if (typeof beepKk === 'function') beepKk(true);
        if (navigator.vibrate) navigator.vibrate(100);
        if (isSingle) {
          closeDevQrScanner();
          if (!isQrShortcutMode()) {
            $('eqModal').style.display = 'flex';
            showTab('list');
          }
          openViewModal(dev, { viewOnlyQr: false });
          if (isVsDue(dev)) {
            await successDone;
            openCleanPhoto(dev);
          }
          return;
        }
        const stAfter = getTuaLoopStats();
        renderTuaLoopBar();
        if (stAfter.total > 0 && stAfter.pend.length === 0) {
          closeDevQrScanner();
          showCheckSuccess('Hoàn tất 100% vòng Tua trực!', `${stAfter.done}/${stAfter.total} thiết bị đã check-in đầu ca.`, 2600);
          return;
        }
        resumeTuaLoopScan();
        setQrScanStatus(`✅ Đã check-in "${dev.ten}" (${stAfter.done}/${stAfter.total}) — tiếp tục quét máy kế tiếp!`, 'ok');
      } else {
        this.textContent = isSingle ? '✅ Lưu phụ kiện & Check-in' : '✅ Đạt (Đủ·Đầy·Đèn) — Tiếp máy sau';
        setQrScanStatus('⚠️ ' + ((r && r.message) || 'Check-in thất bại.'), 'err');
      }
    });
  }

  function setQrScanStatus(msg, kind) {
    const el = $('eqQrScanStatus'); if (!el) return;
    el.textContent = msg;
    el.className = 'eq-qr-status' + (kind ? ' ' + kind : '');
  }

  function stopDevQrCamera() {
    qrScanning = false;
    qrTorchOn = false;
    if (qrRaf) { cancelAnimationFrame(qrRaf); qrRaf = 0; }
    if (qrStream) {
      try { qrStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      qrStream = null;
    }
    const v = $('eqQrScanVideo'); if (v) v.srcObject = null;
    const tb = $('eqQrBtnTorch');
    if (tb) { tb.style.display = 'none'; tb.textContent = '🔦 Đèn pin'; }
  }

  function isQrShortcutMode() {
    return document.documentElement.classList.contains('qr-shortcut-mode');
  }
  function syncQrShortcutHome() {
    const hm = $('qrShortcutHome');
    if (!hm) return;
    if (!isQrShortcutMode()) { hm.classList.remove('show'); return; }
    const anyOpen = ['eqQrScanModal', 'eqViewModal', 'eqLiveCamModal', 'qrBcModal', 'loginModal', 'eqModal'].some((id) => {
      const el = $(id);
      return el && el.style.display && el.style.display !== 'none';
    });
    hm.classList.toggle('show', !anyOpen);
  }
  function closeDevQrScanner() {
    stopDevQrCamera();
    qrTuaLoopMode = false;
    qrTuaPaused = false;
    qrTuaActiveDev = null;
    if ($('eqQrTuaBar')) $('eqQrTuaBar').style.display = 'none';
    if ($('eqQrTuaCard')) { $('eqQrTuaCard').style.display = 'none'; $('eqQrTuaCard').innerHTML = ''; }
    if ($('eqQrScanModal')) $('eqQrScanModal').style.display = 'none';
    setTimeout(syncQrShortcutHome, 25);
  }

  async function resolveAndOpenQrText(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return false;

    // 0) Kiểm tra nếu là mã QR Báo công hàng ngày
    const mQbc = raw.match(/(?:#qr-baocong(?:-([A-Za-z0-9]+))?|[?&](?:view=qr_baocong|qr_bc=1)(?:[^#\s]*[?&]k=([A-Za-z0-9]+))?)/i);
    if (mQbc && (/#qr-baocong/i.test(raw) || /view=qr_baocong|qr_bc=1/i.test(raw))) {
      closeDevQrScanner();
      if (typeof beepKk === 'function') beepKk(true);
      const tok = mQbc[1] || mQbc[2] || '';
      if (typeof window.openQrBaoCongModal === 'function') window.openQrBaoCongModal({ k: tok, fromQr: true });
      return true;
    }

    // 1) Kiểm tra nếu là mã QR Tủ trực / Xe tiêm (#tb-tutruc-MA, ?tb_tutruc=MA hoặc mã tủ trực khớp danh mục)
    const mTt = raw.match(/(?:#tb-tutruc-|[?&]tb_tutruc=)([^&#\s]+)/i);
    if (mTt) {
      closeDevQrScanner();
      if (typeof beepKk === 'function') beepKk(true);
      const code = decodeURIComponent(mTt[1]);
      $('eqModal').style.display = 'flex';
      showTab('tutruc');
      if (typeof openTuTrucCheckByCode === 'function') await openTuTrucCheckByCode(code);
      return true;
    }
    if (typeof findTuTrucCabByRawCode === 'function') {
      const hitCab = await findTuTrucCabByRawCode(raw);
      if (hitCab) {
        closeDevQrScanner();
        if (typeof beepKk === 'function') beepKk(true);
        $('eqModal').style.display = 'flex';
        showTab('tutruc');
        if (typeof openTuTrucCheckByCode === 'function') await openTuTrucCheckByCode(hitCab.ma || hitCab.id);
        return true;
      }
    }

    // 1b) Kiểm tra nếu là mã QR phiếu sửa chữa hoặc phiếu điều chuyển
    const mSc = raw.match(/(?:#tb-sc-|[?&]tb_sc=)([^&#\s]+)/i);
    const mDc = raw.match(/(?:#tb-dc-|[?&]tb_dc=)([^&#\s]+)/i);
    if (mSc || mDc) {
      closeDevQrScanner();
      if (typeof beepKk === 'function') beepKk(true);
      await tbOpenFromLink({ kind: mSc ? 'sc' : 'dc', val: decodeURIComponent((mSc || mDc)[1]) });
      return true;
    }

    // 2) Đảm bảo đã tải danh sách thiết bị & nhóm phụ kiện từ D1 (dùng chung promise đang tải nếu có)
    if (qrPreloadPromise) {
      setQrScanStatus('⏳ Đang đồng bộ danh sách thiết bị...');
      try { await qrPreloadPromise; } catch (e) {}
    }
    if (!state.list || !state.list.length) {
      setQrScanStatus('⏳ Đang tải danh sách thiết bị từ Cloudflare D1...');
      await Promise.all([loadAll(), loadGroupInfo().catch(() => {})]);
    }

    const parsed = parseDeviceQrText(raw);
    const dev = parsed.dev;
    if (dev) {
      if (qrTuaLoopMode) {
        const nowTs = Date.now();
        if (qrTuaCooldown[dev.id] && nowTs - qrTuaCooldown[dev.id] < 2400) return false;
        if (parsed.viewOnly) {
          qrTuaCooldown[dev.id] = nowTs;
          if (typeof beepKk === 'function') beepKk(false);
          setQrScanStatus(`🔒 "${dev.ten}": vui lòng quét trực tiếp tem QR dán trên thân máy!`, 'err');
          return false;
        }
        if (!isLoggedIn() || !state.canLog) {
          setQrScanStatus('🔒 Vui lòng đăng nhập tài khoản nhân sự trước khi quét vòng Tua trực!', 'err');
          return false;
        }
        if (!isTuaTrucDev(dev)) {
          qrTuaCooldown[dev.id] = nowTs;
          if (typeof beepKk === 'function') beepKk(false);
          setQrScanStatus(`ℹ️ "${dev.ten}" là máy phân theo cá nhân (${dev.nguoi_phu_trach || 'chưa gán'}), không thuộc vòng Tua trực. Quét máy tiếp theo hoặc tắt chế độ vòng Tua trực để mở hồ sơ.`, '');
          return false;
        }
        const ex = getDevCheckExempt(dev);
        if (ex.exempt) {
          qrTuaCooldown[dev.id] = nowTs;
          if (typeof beepKk === 'function') beepKk(true);
          setQrScanStatus(`🛠️ "${dev.ten}" đang ${ex.label} (được miễn check-in) — chuyển sang máy tiếp theo!`, 'ok');
          return false;
        }
        if ((state.dailyChecks || {})[dev.id]) {
          qrTuaCooldown[dev.id] = nowTs;
          if (typeof beepKk === 'function') beepKk(true);
          setQrScanStatus(`✅ "${dev.ten}" đã check-in đầu ca hôm nay rồi — chuyển sang máy tiếp theo!`, 'ok');
          return false;
        }
        if (typeof beepKk === 'function') beepKk(true);
        showTuaLoopConfirmCard(dev);
        return false;
      }
      // Nếu là máy Tua trực chưa check-in hôm nay và cần tích phụ kiện -> hiện ngay thẻ kiểm phụ kiện trên màn hình quét
      if (!parsed.viewOnly && isLoggedIn() && state.canLog && isTuaTrucDev(dev) && !getDevCheckExempt(dev).exempt && !(state.dailyChecks || {})[dev.id] && isTuaPkPending(dev)) {
        if (typeof beepKk === 'function') beepKk(true);
        showTuaLoopConfirmCard(dev, { singleMode: true });
        return false;
      }
      closeDevQrScanner();
      if (typeof beepKk === 'function') beepKk(!parsed.viewOnly);
      if (!isQrShortcutMode()) {
        $('eqModal').style.display = 'flex';
        showTab('list');
      }
      openViewModal(dev, { viewOnlyQr: parsed.viewOnly });
      if (parsed.viewOnly) {
        pendingQrAutoCheckId = '';
        pendingViewOnlyQr = true;
        showToast('🔒 Vui lòng quét trực tiếp tem QR dán trên thân máy để Check-in / Check-out!', 'warn', 4200);
      } else if (isLoggedIn() && state.canLog) {
        afterQrScan(dev);
      } else if (!isLoggedIn()) {
        pendingQrAutoCheckId = dev.id;
        pendingViewOnlyQr = false;
      }
      return true;
    }

    const now = Date.now();
    if (qrLastBad.txt !== raw || now - qrLastBad.at > 2200) {
      qrLastBad = { txt: raw, at: now };
      if (typeof beepKk === 'function') beepKk(false);
      setQrScanStatus(`⚠️ Không tìm thấy thiết bị khớp mã "${raw.slice(0, 60)}" — vui lòng đưa camera lại gần tem QR dán trên máy.`, 'err');
    }
    return false;
  }

  let qrPreloadPromise = null;
  async function startDevQrCamera() {
    stopDevQrCamera();
    if ($('eqQrBtnRetryCam')) $('eqQrBtnRetryCam').style.display = 'none';
    if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'flex';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'none';
      setQrScanStatus('⚠️ Trình duyệt chưa hỗ trợ Camera trực tiếp (cần mở qua HTTPS bằng Safari/Chrome và cấp quyền Camera). Đã tắt quét từ ảnh & dán link để chống gian lận.', 'err');
      return;
    }
    setQrScanStatus('⏳ Đang khởi động camera...');
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: qrFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const v = $('eqQrScanVideo');
      v.srcObject = qrStream;
      await v.play();

      // Hiện nút Đèn pin nếu camera sau hỗ trợ torch
      try {
        const track = qrStream.getVideoTracks()[0];
        const caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : null;
        if (caps && caps.torch && $('eqQrBtnTorch')) {
          $('eqQrBtnTorch').style.display = '';
        }
      } catch (e) {}

      if ('BarcodeDetector' in window) {
        try { qrDetector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { qrDetector = null; }
      }
      qrScanning = true;
      setQrScanStatus('📷 Đưa khung vuông vào tem mã QR dán trên thiết bị để check-in / kiểm tra ngay.', 'ok');

      let lastTick = 0;
      const tick = async (ts) => {
        if (!qrScanning) return;
        if (!qrTuaPaused && ts - lastTick >= 200 && v.readyState >= 2 && v.videoWidth > 0) {
          lastTick = ts;
          try {
            let decoded = '';
            if (qrDetector) {
              const codes = await qrDetector.detect(v);
              if (codes && codes.length && codes[0].rawValue) decoded = codes[0].rawValue;
            } else if (typeof window.jsQR === 'function') {
              const cv = $('eqQrScanCanvas');
              const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w);
              if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
              const ctx = cv.getContext('2d', { willReadFrequently: true });
              ctx.drawImage(v, 0, 0, w, h);
              const imgData = ctx.getImageData(0, 0, w, h);
              const res = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
              if (res && res.data) decoded = res.data;
            }
            if (decoded) {
              const ok = await resolveAndOpenQrText(decoded);
              if (ok) return;
            }
          } catch (e) {}
        }
        if (qrScanning) qrRaf = requestAnimationFrame(tick);
      };
      qrRaf = requestAnimationFrame(tick);
    } catch (e) {
      stopDevQrCamera();
      if ($('eqQrBtnRetryCam')) $('eqQrBtnRetryCam').style.display = '';
      setQrScanStatus('⚠️ Chưa mở được Camera tự động: ' + ((e && e.message) || 'Vui lòng bấm nút bên dưới và cấp quyền Camera') + '.', 'err');
    }
  }

  async function openDevQrScanner(opts) {
    const o = opts || {};
    if (typeof stopKkCamera === 'function') stopKkCamera();
    if ($('eqViewModal')) $('eqViewModal').style.display = 'none';
    if ($('qrShortcutHome')) $('qrShortcutHome').classList.remove('show');
    qrTuaLoopMode = !!o.tuaLoop;
    qrTuaPaused = false;
    qrTuaActiveDev = null;
    qrTuaCooldown = {};
    if ($('eqQrTuaCard')) { $('eqQrTuaCard').style.display = 'none'; $('eqQrTuaCard').innerHTML = ''; }
    if ($('eqQrBtnGoHome')) $('eqQrBtnGoHome').style.display = isQrShortcutMode() ? '' : 'none';
    $('eqQrScanModal').style.display = 'flex';
    syncQrLoginUI();
    renderQrShortcutTip();
    renderTuaLoopBar();
    // Mở Camera ngay lập tức (không chờ tải danh sách mạng mới bật camera)
    startDevQrCamera();
    if (!state.list || !state.list.length) {
      const pLoad = Promise.all([loadAll(), loadGroupInfo().catch(() => {})])
        .then(() => { if (qrTuaLoopMode) renderTuaLoopBar(); })
        .catch(() => {})
        .finally(() => { if (qrPreloadPromise === pLoad) qrPreloadPromise = null; });
      qrPreloadPromise = pLoad;
    } else if (!grp || !Array.isArray(grp.groups) || !grp.groups.length) {
      const pGrp = loadGroupInfo().catch(() => {}).finally(() => { if (qrPreloadPromise === pGrp) qrPreloadPromise = null; });
      qrPreloadPromise = pGrp;
    }
  }

  const QR_SHORTCUT_TIP_KEY = 'kcc_qr_shortcut_tip_dismiss_v1';
  function isQrStandaloneApp() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function renderQrShortcutTip() {
    const tip = $('eqQrShortcutTip');
    const txt = $('eqQrShortcutTipText');
    const goBtn = $('eqQrShortcutTipBtn');
    if (!tip || !txt) return;
    if (isQrStandaloneApp()) {
      tip.style.display = 'none';
      return;
    }
    let dismissedAt = 0;
    try {
      dismissedAt = parseInt((typeof kccLsGet === 'function' ? kccLsGet(QR_SHORTCUT_TIP_KEY, '0') : localStorage.getItem(QR_SHORTCUT_TIP_KEY)) || '0', 10) || 0;
    } catch (e) {}
    if (dismissedAt && (Date.now() - dismissedAt) < 7 * 24 * 60 * 60 * 1000) {
      tip.style.display = 'none';
      return;
    }
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isInApp = /Zalo|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua);
    if (isInApp) {
      txt.innerHTML = `📲 <b>Đặt nút Quét QR ra màn hình chính (${isIOS ? 'iPhone' : 'Android'}):</b> mở bằng <b>${isIOS ? 'Safari' : 'Chrome'}</b> để thêm biểu tượng Quét QR 1 chạm!`;
      if (goBtn) goBtn.textContent = '📲 Xem hướng dẫn';
    } else if (isIOS) {
      txt.innerHTML = '📲 <b>Gợi ý iPhone:</b> Cài nút <b>Quét QR</b> thành shortcut riêng ra màn hình chính (Safari → <b>Chia sẻ</b> → <b>Thêm vào MH chính</b>) để bấm 1 chạm mở thẳng camera!';
      if (goBtn) goBtn.textContent = '🍎 Cài cho iPhone';
    } else if (isAndroid) {
      txt.innerHTML = '📲 <b>Gợi ý Android:</b> Cài nút <b>Quét QR</b> thành biểu tượng riêng trên màn hình chính để bấm 1 chạm mở thẳng camera!';
      if (goBtn) goBtn.textContent = '🤖 Cài cho Android';
    } else {
      txt.innerHTML = '📲 <b>Gợi ý:</b> Cài <b>Quét QR</b> thành shortcut riêng ra màn hình để mở nhanh camera 1 chạm (hỗ trợ cả iPhone &amp; Android).';
      if (goBtn) goBtn.textContent = '📲 Cài shortcut';
    }
    tip.style.display = 'flex';
  }
  function openQrShortcutInstaller() {
    stopDevQrCamera();
    const target = isQrStandaloneApp() ? './quetqr.html?install=1' : './quetqr.html';
    window.location.href = target;
  }

  window.openDevQrScanner = openDevQrScanner;

  function syncQrLoginUI() {
    const logged = isLoggedIn();
    if ($('eqQrBtnLogin')) $('eqQrBtnLogin').style.display = logged ? 'none' : '';
    const who = $('eqQrWho');
    if (who) { who.style.display = logged ? '' : 'none'; who.textContent = logged ? '👤 Đang đăng nhập: ' + loggedUser : ''; }
  }
  $('eqQrBtnLogin')?.addEventListener('click', () => {
    closeDevQrScanner();
    reopenScanAfterLogin = true;
    openQrLoginPrompt('📱 Đăng nhập xong hệ thống sẽ mở lại camera quét QR.');
  });

  $('btnScanQrDev')?.addEventListener('click', openDevQrScanner);
  $('eqBtnScanQr')?.addEventListener('click', openDevQrScanner);
  $('eqViewScanNext')?.addEventListener('click', openDevQrScanner);
  $('eqQrScanClose')?.addEventListener('click', closeDevQrScanner);
  $('eqQrBtnShortcut')?.addEventListener('click', openQrShortcutInstaller);
  $('eqQrShortcutTipBtn')?.addEventListener('click', openQrShortcutInstaller);
  $('eqQrShortcutTipClose')?.addEventListener('click', () => {
    if ($('eqQrShortcutTip')) $('eqQrShortcutTip').style.display = 'none';
    try {
      if (typeof kccLsSet === 'function') kccLsSet(QR_SHORTCUT_TIP_KEY, String(Date.now()));
      else localStorage.setItem(QR_SHORTCUT_TIP_KEY, String(Date.now()));
    } catch (e) {}
  });
  $('eqQrBtnTuaLoop')?.addEventListener('click', async () => {
    qrTuaLoopMode = !qrTuaLoopMode;
    qrTuaPaused = false;
    qrTuaActiveDev = null;
    qrTuaCooldown = {};
    if ($('eqQrScanStage')) $('eqQrScanStage').style.display = 'flex';
    if (qrTuaLoopMode && (!state.list || !state.list.length)) await loadAll().catch(() => {});
    renderTuaLoopBar();
    setQrScanStatus(
      qrTuaLoopMode
        ? '🔥 Đang bật chế độ Quét 1 vòng Tua trực — đưa camera lần lượt qua từng tem QR máy Tua trực!'
        : '📷 Đưa khung vuông vào tem mã QR dán trên thiết bị để mở hồ sơ ngay.',
      'ok'
    );
  });
  $('eqQrBtnFlip')?.addEventListener('click', () => {
    qrFacing = qrFacing === 'environment' ? 'user' : 'environment';
    startDevQrCamera();
  });
  $('eqQrBtnTorch')?.addEventListener('click', async () => {
    try {
      const track = qrStream && qrStream.getVideoTracks()[0];
      if (!track) return;
      qrTorchOn = !qrTorchOn;
      await track.applyConstraints({ advanced: [{ torch: qrTorchOn }] });
      $('eqQrBtnTorch').textContent = qrTorchOn ? '🔦 Tắt đèn pin' : '🔦 Đèn pin';
    } catch (e) {
      setQrScanStatus('ℹ️ Thiết bị này không hỗ trợ bật đèn pin từ trình duyệt.', '');
    }
  });
  $('eqQrBtnGoHome')?.addEventListener('click', () => { closeDevQrScanner(); window.location.href = './'; });
  $('qrShortcutHomeOpen')?.addEventListener('click', () => openDevQrScanner());
  $('qrShortcutHomeTua')?.addEventListener('click', () => openDevQrScanner({ tuaLoop: true }));
  $('qrShortcutHomeMain')?.addEventListener('click', () => { window.location.href = './'; });
  $('eqQrBtnRetryCam')?.addEventListener('click', () => startDevQrCamera());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (qrScanning) stopDevQrCamera();
    } else if ($('eqQrScanModal')?.style.display === 'flex' && !qrScanning && !qrTuaPaused) {
      startDevQrCamera();
    }
  });

  function checkScanHash() {
    let viewParam = '', modeParam = '';
    try {
      const sp = new URLSearchParams(location.search || '');
      viewParam = String(sp.get('view') || '').toLowerCase();
      modeParam = String(sp.get('mode') || '').toLowerCase();
    } catch (e) {}
    const h = String(location.hash || '');
    const isQrEntry = viewParam === 'quetqr' || /^#(quetqr|scanqr)\b/i.test(h);
    if (!isQrEntry) return;
    document.documentElement.classList.add('qr-shortcut-mode');
    const wantTua = modeParam === 'tua' || /^#(quetqr|scanqr)-tua\b/i.test(h);
    const ld = $('appLoading');
    if (ld) ld.style.display = 'none';
    openDevQrScanner(wantTua ? { tuaLoop: true } : undefined);
  }
  function onTbHashChange() {
    checkScanHash();
    tbOpenFromLink();
  }
  window.addEventListener('hashchange', onTbHashChange);
  if ((new URLSearchParams(location.search || '').get('view') || '').toLowerCase() === 'quetqr' || /^#(quetqr|scanqr)\b/i.test(String(location.hash || ''))) {
    checkScanHash();
  } else {
    setTimeout(tbOpenFromLink, 450);
    setTimeout(checkScanHash, 510);
  }

  // =========================================================================
  // BÁO CÁO CHECK-IN / CHECK-OUT THIẾT BỊ ĐÃ ĐƯỢC PHÂN CÔNG (v97.116)
  // =========================================================================
  const crState = {
    inited: false,
    loading: false,
    data: null,
  };

  function crSyncPeriodInputs() {
    const mode = $('eqCrMode')?.value || 'week';
    if ($('eqCrDay')) $('eqCrDay').style.display = (mode === 'day' || mode === 'week') ? '' : 'none';
    if ($('eqCrMonth')) $('eqCrMonth').style.display = mode === 'month' ? '' : 'none';
    if ($('eqCrFrom')) $('eqCrFrom').style.display = mode === 'range' ? '' : 'none';
    if ($('eqCrTo')) $('eqCrTo').style.display = mode === 'range' ? '' : 'none';
  }

  function crInitDefaults() {
    if (crState.inited) return;
    crState.inited = true;
    const t = state.today || todayStr();
    if ($('eqCrDay') && !$('eqCrDay').value) $('eqCrDay').value = t;
    if ($('eqCrMonth') && !$('eqCrMonth').value) $('eqCrMonth').value = t.slice(0, 7);
    if ($('eqCrFrom') && !$('eqCrFrom').value) $('eqCrFrom').value = t.slice(0, 7) + '-01';
    if ($('eqCrTo') && !$('eqCrTo').value) $('eqCrTo').value = t;
    crSyncPeriodInputs();
  }

  function crMatchStatus(st, filt) {
    if (!filt) return true;
    if (filt === 'not_done') return st === 'pending' || st === 'in_progress';
    return st === filt;
  }

  function crGetFilteredRows() {
    const rows = (crState.data && Array.isArray(crState.data.rows)) ? crState.data.rows : [];
    const mgr = $('eqCrMgr')?.value || '';
    const assign = $('eqCrAssign')?.value || '';
    const status = $('eqCrStatus')?.value || '';
    const q = norm($('eqCrSearch')?.value || '');
    return rows.filter((r) => {
      if (mgr && r.mgr_key !== mgr) return false;
      if (assign && r.assign_mode !== assign) return false;
      if (!crMatchStatus(r.status, status)) return false;
      if (q) {
        const hay = norm([r.ma, r.ten, r.model, r.vi_tri, r.nguoi_phu_trach, r.status_label, r.check_in_by, r.check_out_by, r.note, r.machine_status, r.battery_status].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function crGetFilteredHistory() {
    const hist = (crState.data && Array.isArray(crState.data.history)) ? crState.data.history : [];
    const mgr = $('eqCrMgr')?.value || '';
    const assign = $('eqCrAssign')?.value || '';
    const status = $('eqCrStatus')?.value || '';
    const q = norm($('eqCrSearch')?.value || '');
    return hist.filter((h) => {
      const mKey = h.assign_mode === 'tua_truc' ? '__tua_truc__' : (h.nguoi_phu_trach ? norm(h.nguoi_phu_trach) : '__unassigned__');
      if (mgr && mKey !== mgr) return false;
      if (assign && h.assign_mode !== assign) return false;
      if (status === 'done' && h.work_status !== 'done') return false;
      if (status === 'in_progress' && h.work_status !== 'in_progress') return false;
      if (status === 'not_done' && h.work_status !== 'in_progress') return false;
      if (status === 'pending' || status === 'leave' || status === 'exempt') return false;
      if (q) {
        const hay = norm([h.ma, h.ten, h.vi_tri, h.nguoi_phu_trach, h.check_in_by, h.check_out_by, h.note, h.machine_status, h.battery_status].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function crBuildStaffSummary(rows) {
    const mp = new Map();
    rows.forEach((r) => {
      if (!mp.has(r.mgr_key)) {
        mp.set(r.mgr_key, {
          key: r.mgr_key,
          name: r.nguoi_phu_trach,
          assign_mode: r.assign_mode,
          total: 0, need: 0, done: 0, in_progress: 0, pending: 0, leave: 0, exempt: 0, rate: 0,
        });
      }
      const s = mp.get(r.mgr_key);
      s.total++;
      if (r.status === 'exempt') s.exempt++;
      else if (r.status === 'leave') s.leave++;
      else {
        s.need++;
        if (r.status === 'done') s.done++;
        else if (r.status === 'in_progress') s.in_progress++;
        else s.pending++;
      }
    });
    return [...mp.values()].map((s) => {
      s.rate = s.need ? Math.round((s.done * 1000) / s.need) / 10 : 100;
      return s;
    }).sort((a, b) => {
      if (a.assign_mode !== b.assign_mode) return a.assign_mode === 'person' ? -1 : 1;
      return a.name.localeCompare(b.name, 'vi');
    });
  }

  function crFillMgrSelect() {
    const sel = $('eqCrMgr');
    if (!sel || !crState.data) return;
    const prev = sel.value;
    const staff = Array.isArray(crState.data.byStaff) ? crState.data.byStaff : [];
    sel.innerHTML = '<option value="">👤 Tất cả nhân viên (' + (crState.data.rows ? crState.data.rows.length : 0) + ' máy)</option>'
      + staff.map((s) => `<option value="${escAttr(s.key)}">${s.assign_mode === 'tua_truc' ? '🔥 ' : '👤 '}${esc(s.name)} (${s.done}/${s.need} xong)</option>`).join('');
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function crFmtDur(min) {
    if (min === null || min === undefined || !Number.isFinite(Number(min))) return '—';
    const m = Math.max(0, Math.round(Number(min)));
    if (m < 60) return m + ' phút';
    const h = Math.floor(m / 60), rm = m % 60;
    return rm ? `${h}g ${rm}p` : `${h} giờ`;
  }

  function crViaLabel(v) {
    if (v === 'qr') return '📷 QR';
    if (v === 'manual') return '✋ Thủ công';
    if (v === 'log') return '📜 Sổ VS';
    return '—';
  }

  function crPhotoBtnsHtml(r) {
    const btns = [];
    if (r.photo_in_ref) {
      btns.push(`<button type="button" class="btn-ghost-light eq-cr-photo" data-ref="${escAttr(r.photo_in_ref)}" data-url="${escAttr(r.photo_in_url || '')}" data-title="${escAttr('Ảnh Check-in · ' + r.ten)}" data-sub="${escAttr((r.check_in_at || '') + (r.check_in_by ? ' · ' + r.check_in_by : ''))}" style="padding:2px 6px; font-size:.69rem; border:1px solid #93c5fd; color:#1d4ed8;">🖼️ Vào</button>`);
    }
    if (r.photo_out_ref) {
      btns.push(`<button type="button" class="btn-ghost-light eq-cr-photo" data-ref="${escAttr(r.photo_out_ref)}" data-url="${escAttr(r.photo_out_url || '')}" data-title="${escAttr('Ảnh Check-out · ' + r.ten)}" data-sub="${escAttr((r.check_out_at || '') + (r.check_out_by ? ' · ' + r.check_out_by : ''))}" style="padding:2px 6px; font-size:.69rem; border:1px solid #86efac; color:#15803d;">🖼️ Ra</button>`);
    }
    return btns.length ? btns.join(' ') : '<span style="color:#94a3b8;">—</span>';
  }

  function renderCheckReport() {
    const wrap = $('eqCrWrap'), kpi = $('eqCrKpi'), lbl = $('eqCrPeriodLbl');
    if (!wrap) return;
    if (crState.loading) {
      wrap.innerHTML = '<div style="padding:28px; text-align:center; color:#64748b; font-weight:700;">⏳ Đang tổng hợp báo cáo Check-in / Check-out từ Cloudflare D1...</div>';
      return;
    }
    if (!crState.data) {
      wrap.innerHTML = '<div style="padding:28px; text-align:center; color:#64748b;">Bấm <b>🔍 Xem báo cáo</b> để tải dữ liệu.</div>';
      return;
    }

    if (lbl) lbl.textContent = crState.data.periodLabel || '';

    // KPI luôn tính theo bộ lọc Nhân viên + Phân công + Tìm kiếm (trước khi lọc trạng thái) để bấm chip chuyển trạng thái nhanh
    const allRows = crState.data.rows || [];
    const mgr = $('eqCrMgr')?.value || '';
    const assign = $('eqCrAssign')?.value || '';
    const curSt = $('eqCrStatus')?.value || '';
    const q = norm($('eqCrSearch')?.value || '');
    const baseRows = allRows.filter((r) => {
      if (mgr && r.mgr_key !== mgr) return false;
      if (assign && r.assign_mode !== assign) return false;
      if (q) {
        const hay = norm([r.ma, r.ten, r.model, r.vi_tri, r.nguoi_phu_trach, r.status_label, r.check_in_by, r.check_out_by, r.note].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const k = { total: baseRows.length, need: 0, done: 0, in_progress: 0, pending: 0, leave: 0, exempt: 0 };
    baseRows.forEach((r) => {
      if (r.status === 'exempt') k.exempt++;
      else if (r.status === 'leave') k.leave++;
      else {
        k.need++;
        if (r.status === 'done') k.done++;
        else if (r.status === 'in_progress') k.in_progress++;
        else k.pending++;
      }
    });
    const rate = k.need ? Math.round((k.done * 1000) / k.need) / 10 : 100;

    if (kpi) {
      kpi.innerHTML = `
        <button type="button" class="eq-cr-chip${!curSt ? ' on' : ''}" data-crst="">📋 Tổng: <b>${k.total}</b> máy · Hoàn thành: <b>${k.done}/${k.need} (${rate}%)</b></button>
        <button type="button" class="eq-cr-chip ok${curSt === 'done' ? ' on' : ''}" data-crst="done">✅ Đã xong: <b>${k.done}</b></button>
        <button type="button" class="eq-cr-chip prog${curSt === 'in_progress' ? ' on' : ''}" data-crst="in_progress">⚡ Đang làm: <b>${k.in_progress}</b></button>
        <button type="button" class="eq-cr-chip pend${curSt === 'pending' ? ' on' : ''}" data-crst="pending">⏳ Chưa làm: <b>${k.pending}</b></button>
        ${k.leave ? `<button type="button" class="eq-cr-chip lv${curSt === 'leave' ? ' on' : ''}" data-crst="leave">🏖️ Nghỉ phép: <b>${k.leave}</b></button>` : ''}
        ${k.exempt ? `<button type="button" class="eq-cr-chip ex${curSt === 'exempt' ? ' on' : ''}" data-crst="exempt">🛠️ Miễn check: <b>${k.exempt}</b></button>` : ''}`;
    }

    const view = $('eqCrView')?.value || 'dev';
    const rows = crGetFilteredRows();

    if (view === 'staff') {
      const staff = crBuildStaffSummary(rows);
      if (!staff.length) {
        wrap.innerHTML = '<div style="padding:26px; text-align:center; color:#64748b;">Không có dữ liệu khớp bộ lọc.</div>';
        return;
      }
      wrap.innerHTML = `<table class="eq-tbl">
        <thead><tr>
          <th style="width:42px; text-align:center;">STT</th>
          <th>Nhân viên phụ trách / Tua trực</th>
          <th style="width:100px; text-align:center;">Phân loại</th>
          <th style="width:72px; text-align:center;">Tổng máy</th>
          <th style="width:72px; text-align:center;">Cần làm</th>
          <th style="width:74px; text-align:center;">✅ Xong</th>
          <th style="width:78px; text-align:center;">⚡ Đang làm</th>
          <th style="width:78px; text-align:center;">⏳ Chưa làm</th>
          <th style="width:78px; text-align:center;">Miễn/Phép</th>
          <th style="width:130px;">Tỷ lệ hoàn thành</th>
          <th style="width:80px; text-align:center;">Chi tiết</th>
        </tr></thead>
        <tbody>${staff.map((s, i) => {
          const barClr = s.rate >= 90 ? '#16a34a' : (s.rate >= 50 ? '#d97706' : '#dc2626');
          return `<tr>
            <td style="text-align:center; font-weight:700;">${i + 1}</td>
            <td><b>${s.assign_mode === 'tua_truc' ? '🔥 ' : '👤 '}${esc(s.name)}</b></td>
            <td style="text-align:center;">${s.assign_mode === 'tua_truc' ? 'Tua trực' : 'Cá nhân'}</td>
            <td style="text-align:center; font-weight:800;">${s.total}</td>
            <td style="text-align:center;">${s.need}</td>
            <td style="text-align:center; font-weight:800; color:#15803d;">${s.done}</td>
            <td style="text-align:center; font-weight:800; color:#b45309;">${s.in_progress}</td>
            <td style="text-align:center; font-weight:800; color:#dc2626;">${s.pending}</td>
            <td style="text-align:center; color:#64748b;">${s.leave + s.exempt}</td>
            <td><span class="eq-cr-bar-p"><i style="width:${Math.min(100, s.rate)}%; background:${barClr};"></i></span><b style="color:${barClr};">${s.rate}%</b></td>
            <td style="text-align:center;"><button type="button" class="btn-ghost-light eq-cr-drill" data-mgr="${escAttr(s.key)}" style="padding:3px 8px; font-size:.71rem; border:1px solid #93c5fd; color:#1d4ed8;">Xem máy</button></td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
      return;
    }

    if (view === 'hist') {
      const hist = crGetFilteredHistory();
      if (!hist.length) {
        wrap.innerHTML = '<div style="padding:26px; text-align:center; color:#64748b;">Chưa có lượt Check-in / Check-out nào khớp bộ lọc trong kỳ này.</div>';
        return;
      }
      wrap.innerHTML = `<table class="eq-tbl">
        <thead><tr>
          <th style="width:42px; text-align:center;">STT</th>
          <th style="width:88px; text-align:center;">Ngày</th>
          <th>Thiết bị</th>
          <th>Phân công</th>
          <th style="width:120px;">Trạng thái</th>
          <th>Check-in (Bắt đầu)</th>
          <th>Check-out (Xong)</th>
          <th style="width:74px; text-align:center;">Thời lượng</th>
          <th style="width:70px; text-align:center;">Hình thức</th>
          <th style="width:94px; text-align:center;">Ảnh</th>
          <th>Tình trạng / Ghi chú</th>
        </tr></thead>
        <tbody>${hist.map((h, i) => {
          const stCls = h.work_status === 'done' ? 'done' : 'in_progress';
          const stTxt = h.work_status === 'done' ? (h.assign_mode === 'tua_truc' ? '✅ Đã check-in' : '✅ Đã xong') : '⚡ Đang làm';
          const infoTxt = [h.machine_status, h.battery_status ? 'Pin: ' + h.battery_status : '', h.pin_ok ? 'Đã sạc/KT pin' : '', h.note].filter(Boolean).join(' · ');
          return `<tr>
            <td style="text-align:center;">${i + 1}</td>
            <td style="text-align:center; white-space:nowrap; font-weight:700;">${dmy(h.ngay)}</td>
            <td><a href="#" class="eq-cr-open-dev" data-id="${escAttr(h.tb_id)}" style="font-weight:800; color:#0369a1; text-decoration:none;">${esc(h.ten)}</a>${h.ma ? `<div style="font-size:.7rem; color:#64748b;">${esc(h.ma)}${h.vi_tri ? ' · ' + esc(h.vi_tri) : ''}</div>` : ''}</td>
            <td><b>${h.assign_mode === 'tua_truc' ? '🔥 Tua trực' : esc(h.nguoi_phu_trach)}</b></td>
            <td><span class="eq-cr-st ${stCls}">${stTxt}</span></td>
            <td style="font-size:.73rem;"><div>${esc(h.start_at || '—')}</div>${h.check_in_by ? `<div style="color:#64748b;">${esc(h.check_in_by)}</div>` : ''}</td>
            <td style="font-size:.73rem;"><div>${esc(h.finish_at || '—')}</div>${h.check_out_by ? `<div style="color:#64748b;">${esc(h.check_out_by)}</div>` : ''}</td>
            <td style="text-align:center; white-space:nowrap;">${crFmtDur(h.duration_min)}</td>
            <td style="text-align:center; white-space:nowrap;">${crViaLabel(h.via)}</td>
            <td style="text-align:center; white-space:nowrap;">${crPhotoBtnsHtml(h)}</td>
            <td style="font-size:.73rem; color:#334155;">${esc(infoTxt || '—')}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
      return;
    }

    // Default view: 'dev' (Chi tiết theo thiết bị đã phân công)
    if (!rows.length) {
      wrap.innerHTML = '<div style="padding:26px; text-align:center; color:#64748b;">Không có thiết bị nào khớp điều kiện lọc.</div>';
      return;
    }
    wrap.innerHTML = `<table class="eq-tbl">
      <thead><tr>
        <th style="width:40px; text-align:center;">STT</th>
        <th>Thiết bị</th>
        <th>Nhân viên phụ trách</th>
        <th style="width:142px;">Trạng thái</th>
        <th style="width:82px; text-align:center;">Ngày TH</th>
        <th>Check-in (Bắt đầu)</th>
        <th>Check-out (Làm xong)</th>
        <th style="width:72px; text-align:center;">Thời lượng</th>
        <th style="width:54px; text-align:center;" title="Số ngày đã check trong kỳ">Lượt</th>
        <th style="width:94px; text-align:center;">Ảnh</th>
        <th>Tình trạng / Ghi chú</th>
      </tr></thead>
      <tbody>${rows.map((r, i) => {
        const infoTxt = r.status === 'exempt'
          ? r.exempt_label
          : (r.status === 'leave'
            ? ('Nghỉ phép: ' + r.leave_label)
            : [r.machine_status, r.battery_status ? 'Pin: ' + r.battery_status : '', r.pin_ok ? '🔋 Đã KT/sạc pin' : '', r.note].filter(Boolean).join(' · '));
        return `<tr>
          <td style="text-align:center; font-weight:700;">${i + 1}</td>
          <td><a href="#" class="eq-cr-open-dev" data-id="${escAttr(r.tb_id)}" style="font-weight:800; color:#0369a1; text-decoration:none;">${esc(r.ten)}</a><div style="font-size:.7rem; color:#64748b;">${esc([r.ma, r.vi_tri].filter(Boolean).join(' · '))}</div></td>
          <td><b>${r.assign_mode === 'tua_truc' ? '🔥 Tua trực' : esc(r.nguoi_phu_trach)}</b></td>
          <td><span class="eq-cr-st ${escAttr(r.status)}">${esc(r.status_label)}</span></td>
          <td style="text-align:center; white-space:nowrap;">${r.check_ngay ? dmy(r.check_ngay) : '—'}</td>
          <td style="font-size:.73rem;"><div>${esc(r.check_in_at || '—')}</div>${r.check_in_by ? `<div style="color:#64748b;">${esc(r.check_in_by)}</div>` : ''}</td>
          <td style="font-size:.73rem;"><div>${esc(r.check_out_at || '—')}</div>${r.check_out_by ? `<div style="color:#64748b;">${esc(r.check_out_by)}</div>` : ''}</td>
          <td style="text-align:center; white-space:nowrap;">${crFmtDur(r.duration_min)}</td>
          <td style="text-align:center; font-weight:800;">${r.check_count || 0}</td>
          <td style="text-align:center; white-space:nowrap;">${crPhotoBtnsHtml(r)}</td>
          <td style="font-size:.73rem; color:#334155;">${esc(infoTxt || '—')}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;
  }

  async function loadCheckReport() {
    crInitDefaults();
    crState.loading = true;
    renderCheckReport();
    const mode = $('eqCrMode')?.value || 'week';
    const params = { mode, user: loggedUser || '', token: loggedToken || '' };
    if (mode === 'day' || mode === 'week') params.ngay = $('eqCrDay')?.value || state.today || todayStr();
    else if (mode === 'month') params.thang = $('eqCrMonth')?.value || (state.today || todayStr()).slice(0, 7);
    else {
      params.tu = $('eqCrFrom')?.value || state.today || todayStr();
      params.den = $('eqCrTo')?.value || state.today || todayStr();
    }
    try {
      const r = await apiFetch('POST', 'tb_check_report', params);
      crState.loading = false;
      if (!r || !r.success) {
        crState.data = null;
        say('⚠️ ' + ((r && r.message) || 'Không tải được báo cáo Check-in / Check-out.'), true);
        renderCheckReport();
        return;
      }
      crState.data = r;
      crFillMgrSelect();
      renderCheckReport();
    } catch (e) {
      crState.loading = false;
      say('⚠️ Lỗi tải báo cáo: ' + (e && e.message ? e.message : e), true);
      renderCheckReport();
    }
  }

  function ensureCheckReportLoaded() {
    crInitDefaults();
    if (!crState.data && !crState.loading) loadCheckReport();
    else renderCheckReport();
  }

  function exportCheckReportExcel() {
    if (typeof XLSX === 'undefined') { showToast('Thư viện Excel đang tải, vui lòng thử lại sau vài giây.'); return; }
    if (!crState.data) { showToast('Chưa có dữ liệu báo cáo để xuất Excel.'); return; }
    const rows = crGetFilteredRows();
    const staff = crBuildStaffSummary(rows);
    const hist = crGetFilteredHistory();
    if (!rows.length && !hist.length) { showToast('Không có dòng dữ liệu nào khớp bộ lọc để xuất Excel.'); return; }

    const periodTxt = crState.data.periodLabel || `${crState.data.tu || ''} - ${crState.data.den || ''}`;
    const selMgrTxt = $('eqCrMgr')?.selectedOptions?.[0]?.textContent || 'Tất cả nhân viên';
    const selStTxt = $('eqCrStatus')?.selectedOptions?.[0]?.textContent || 'Mọi trạng thái';
    const filterLine = `Kỳ: ${periodTxt}  |  Nhân viên: ${selMgrTxt}  |  Trạng thái: ${selStTxt}  |  Xuất lúc: ${dmy(todayStr())}`;

    const thin = { style: 'thin', color: { rgb: 'CBD5E1' } };
    const bdr = { top: thin, bottom: thin, left: thin, right: thin };
    const stTitle = { font: { name: 'Times New Roman', sz: 14, bold: true, color: { rgb: '0F172A' } }, alignment: { horizontal: 'center', vertical: 'center' } };
    const stSub = { font: { name: 'Times New Roman', sz: 10, italic: true, color: { rgb: '475569' } }, alignment: { horizontal: 'center', vertical: 'center' } };
    const stHdr = { font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '1E3A5F' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: bdr };
    const stCell = (align, bold, rgbFg, rgbBg) => ({
      font: { name: 'Times New Roman', sz: 10.5, bold: !!bold, color: { rgb: rgbFg || '0F172A' } },
      fill: rgbBg ? { fgColor: { rgb: rgbBg } } : undefined,
      alignment: { horizontal: align || 'left', vertical: 'center', wrapText: true },
      border: bdr,
    });
    const statusColors = {
      done: ['166534', 'DCFCE7'],
      in_progress: ['92400E', 'FEF3C7'],
      pending: ['991B1B', 'FEE2E2'],
      leave: ['5B21B6', 'EDE9FE'],
      exempt: ['475569', 'E2E8F0'],
    };

    const styleSheet = (ws, aoa, colWidths, mergeCols, centerCols, statusColIdx, footerRowIdx) => {
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: mergeCols - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: mergeCols - 1 } },
      ];
      ws['!cols'] = colWidths.map((w) => ({ wch: w }));
      ws['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 26 }];
      for (let r = 0; r < aoa.length; r++) {
        for (let c = 0; c < mergeCols; c++) {
          const ref = XLSX.utils.encode_cell({ r, c });
          if (!ws[ref]) ws[ref] = { v: '', t: 's' };
          if (r === 0) ws[ref].s = stTitle;
          else if (r === 1) ws[ref].s = stSub;
          else if (r === 2) ws[ref].s = stHdr;
          else if (footerRowIdx !== null && r === footerRowIdx) {
            ws[ref].s = stCell(centerCols.has(c) ? 'center' : 'left', true, '0F172A', 'E2E8F0');
          } else {
            const zebra = r % 2 === 1 ? 'F8FAFC' : '';
            ws[ref].s = stCell(centerCols.has(c) ? 'center' : 'left', false, '0F172A', zebra);
          }
        }
      }
      if (statusColIdx >= 0) {
        for (let r = 3; r < aoa.length; r++) {
          if (footerRowIdx !== null && r === footerRowIdx) continue;
          const rawSt = ws['__stMap'] && ws['__stMap'][r];
          const pair = rawSt && statusColors[rawSt];
          if (pair) {
            const ref = XLSX.utils.encode_cell({ r, c: statusColIdx });
            if (ws[ref]) ws[ref].s = stCell('center', true, pair[0], pair[1]);
          }
        }
        delete ws['__stMap'];
      }
    };

    const wb = XLSX.utils.book_new();

    // Sheet 1: Tổng hợp theo nhân viên
    const s1Hdr = ['STT', 'Nhân viên phụ trách / Tua trực', 'Loại phân công', 'Tổng máy', 'Cần làm', 'Đã xong', 'Đang làm', 'Chưa làm', 'Nghỉ phép', 'Miễn check', 'Tỷ lệ hoàn thành (%)'];
    const s1Aoa = [
      ['BÁO CÁO TỔNG HỢP CHECK-IN / CHECK-OUT THIẾT BỊ THEO NHÂN VIÊN'],
      [filterLine],
      s1Hdr,
    ];
    let totM = 0, totNeed = 0, totDone = 0, totProg = 0, totPend = 0, totLv = 0, totEx = 0;
    staff.forEach((s, i) => {
      totM += s.total; totNeed += s.need; totDone += s.done; totProg += s.in_progress; totPend += s.pending; totLv += s.leave; totEx += s.exempt;
      s1Aoa.push([i + 1, s.name, s.assign_mode === 'tua_truc' ? 'Tua trực' : 'Cá nhân', s.total, s.need, s.done, s.in_progress, s.pending, s.leave, s.exempt, s.rate]);
    });
    const totRate = totNeed ? Math.round((totDone * 1000) / totNeed) / 10 : 100;
    s1Aoa.push(['', 'TỔNG CỘNG', '', totM, totNeed, totDone, totProg, totPend, totLv, totEx, totRate]);
    const ws1 = XLSX.utils.aoa_to_sheet(s1Aoa);
    styleSheet(ws1, s1Aoa, [6, 28, 14, 11, 10, 10, 11, 11, 11, 11, 18], s1Hdr.length, new Set([0, 2, 3, 4, 5, 6, 7, 8, 9, 10]), -1, s1Aoa.length - 1);
    XLSX.utils.book_append_sheet(wb, ws1, 'TongHop_NhanVien');

    // Sheet 2: Chi tiết thiết bị đã phân công
    const s2Hdr = ['STT', 'Mã máy', 'Tên thiết bị', 'Vị trí', 'Loại phân công', 'Nhân viên phụ trách', 'Trạng thái', 'Ngày thực hiện', 'Giờ Check-in', 'Người Check-in', 'Giờ Check-out', 'Người Check-out', 'Thời lượng (phút)', 'Số lượt', 'Hình thức', 'KT/Sạc pin', 'Tình trạng máy', 'Tình trạng pin', 'Ảnh CI/CO', 'Ghi chú'];
    const s2Aoa = [
      ['BÁO CÁO CHI TIẾT CHECK-IN / CHECK-OUT THIẾT BỊ ĐÃ PHÂN CÔNG'],
      [filterLine],
      s2Hdr,
    ];
    const s2StMap = {};
    rows.forEach((r, i) => {
      const rIdx = s2Aoa.length;
      s2StMap[rIdx] = r.status;
      const photoTxt = [r.photo_in_ref ? 'Có ảnh vào' : '', r.photo_out_ref ? 'Có ảnh ra' : ''].filter(Boolean).join(', ');
      const noteTxt = r.status === 'exempt' ? r.exempt_label : (r.status === 'leave' ? ('Nghỉ phép: ' + r.leave_label) : (r.note || ''));
      s2Aoa.push([
        i + 1, r.ma, r.ten, r.vi_tri,
        r.assign_mode === 'tua_truc' ? 'Tua trực' : 'Cá nhân',
        r.nguoi_phu_trach,
        r.status_label,
        r.check_ngay ? dmy(r.check_ngay) : '',
        r.check_in_at || '',
        r.check_in_by || '',
        r.check_out_at || '',
        r.check_out_by || '',
        r.duration_min !== null && r.duration_min !== undefined ? r.duration_min : '',
        r.check_count || 0,
        r.via === 'qr' ? 'Quét QR' : (r.via === 'manual' ? 'Thủ công' : (r.via === 'log' ? 'Sổ VS' : '')),
        r.pin_ok ? 'Đã KT/sạc' : '',
        r.machine_status || '',
        r.battery_status || '',
        photoTxt,
        noteTxt,
      ]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(s2Aoa);
    ws2['__stMap'] = s2StMap;
    styleSheet(ws2, s2Aoa, [6, 13, 28, 16, 13, 22, 22, 13, 19, 18, 19, 18, 14, 9, 11, 12, 18, 14, 16, 28], s2Hdr.length, new Set([0, 1, 4, 6, 7, 8, 10, 12, 13, 14, 15, 18]), 6, null);
    XLSX.utils.book_append_sheet(wb, ws2, 'BaoCao_ThietBi');

    // Sheet 3: Lịch sử từng lượt Check-in / Check-out
    const s3Hdr = ['STT', 'Ngày', 'Mã máy', 'Tên thiết bị', 'Loại phân công', 'Phụ trách', 'Trạng thái', 'Giờ Check-in', 'Người Check-in', 'Giờ Check-out', 'Người Check-out', 'Thời lượng (phút)', 'Hình thức', 'KT/Sạc pin', 'Tình trạng máy', 'Pin', 'Ghi chú'];
    const s3Aoa = [
      ['LỊCH SỬ CHI TIẾT CÁC LƯỢT CHECK-IN / CHECK-OUT TRONG KỲ'],
      [filterLine],
      s3Hdr,
    ];
    const s3StMap = {};
    hist.forEach((h, i) => {
      const rIdx = s3Aoa.length;
      s3StMap[rIdx] = h.work_status === 'done' ? 'done' : 'in_progress';
      s3Aoa.push([
        i + 1, dmy(h.ngay), h.ma, h.ten,
        h.assign_mode === 'tua_truc' ? 'Tua trực' : 'Cá nhân',
        h.nguoi_phu_trach,
        h.work_status === 'done' ? (h.assign_mode === 'tua_truc' ? 'Đã check-in' : 'Đã xong (Check-out)') : 'Đang làm (Chưa Check-out)',
        h.start_at || '', h.check_in_by || '',
        h.finish_at || '', h.check_out_by || '',
        h.duration_min !== null && h.duration_min !== undefined ? h.duration_min : '',
        h.via === 'qr' ? 'Quét QR' : 'Thủ công',
        h.pin_ok ? 'Đã KT/sạc' : '',
        h.machine_status || '', h.battery_status || '', h.note || '',
      ]);
    });
    const ws3 = XLSX.utils.aoa_to_sheet(s3Aoa);
    ws3['__stMap'] = s3StMap;
    styleSheet(ws3, s3Aoa, [6, 12, 13, 28, 13, 22, 22, 19, 18, 19, 18, 14, 11, 12, 18, 14, 28], s3Hdr.length, new Set([0, 1, 2, 4, 6, 7, 9, 11, 12, 13]), 6, null);
    XLSX.utils.book_append_sheet(wb, ws3, 'LichSu_CheckInOut');

    const fname = `BaoCao_CheckInOut_ThietBi_${crState.data.tu || todayStr()}_${crState.data.den || todayStr()}.xlsx`;
    XLSX.writeFile(wb, fname);
    showToast(`📊 Đã xuất file Excel "${fname}" (3 sheet)!`, 'ok', 3500);
  }

  function openPrintCheckReport() {
    if (!window.ndOpenPrint || !crState.data) { showToast('Chưa có dữ liệu báo cáo để in.'); return; }
    const rows = crGetFilteredRows();
    if (!rows.length) { showToast('Không có dữ liệu khớp bộ lọc để in.'); return; }
    const selMgrTxt = $('eqCrMgr')?.value ? ($('eqCrMgr').selectedOptions[0]?.textContent || '') : '';
    const sub = [crState.data.periodLabel || '', selMgrTxt ? ('Lọc: ' + selMgrTxt) : '', `Tổng: ${rows.length} thiết bị`].filter(Boolean).join(' · ');
    const tbody = rows.map((r, i) => `<tr>
      <td class="c">${i + 1}</td>
      <td class="c">${esc(r.ma)}</td>
      <td><b>${esc(r.ten)}</b>${r.vi_tri ? `<br><span style="font-size:9pt;">${esc(r.vi_tri)}</span>` : ''}</td>
      <td>${esc(r.nguoi_phu_trach)}</td>
      <td class="c"><b>${esc(r.status_label)}</b></td>
      <td class="c">${r.check_ngay ? dmy(r.check_ngay) : '—'}</td>
      <td>${esc(r.check_in_at || '—')}${r.check_in_by ? '<br>' + esc(r.check_in_by) : ''}</td>
      <td>${esc(r.check_out_at || '—')}${r.check_out_by ? '<br>' + esc(r.check_out_by) : ''}</td>
      <td class="c">${crFmtDur(r.duration_min)}</td>
      <td>${esc([r.machine_status, r.battery_status ? 'Pin: ' + r.battery_status : '', r.note || r.exempt_label || r.leave_label].filter(Boolean).join(' · '))}</td>
    </tr>`).join('');
    window.ndOpenPrint({
      title: 'BÁO CÁO CHECK-IN / CHECK-OUT THIẾT BỊ Y TẾ ĐÃ PHÂN CÔNG',
      subtitle: sub,
      orient: 'landscape',
      bodyHtml: `<table class="nd-tbl"><thead><tr><th>STT</th><th>Mã máy</th><th>Tên thiết bị</th><th>Phụ trách</th><th>Trạng thái</th><th>Ngày TH</th><th>Check-in</th><th>Check-out</th><th>Thời lượng</th><th>Ghi chú</th></tr></thead><tbody>${tbody}</tbody></table>`,
      fileName: `BaoCao_CheckInOut_ThietBi_${crState.data.tu || todayStr()}`,
    });
  }

  $('eqCrMode')?.addEventListener('change', () => { crSyncPeriodInputs(); loadCheckReport(); });
  $('eqCrBtnLoad')?.addEventListener('click', loadCheckReport);
  $('eqCrBtnQuickToday')?.addEventListener('click', () => {
    const t = state.today || todayStr();
    if ($('eqCrMode')) $('eqCrMode').value = 'day';
    if ($('eqCrDay')) $('eqCrDay').value = t;
    crSyncPeriodInputs(); loadCheckReport();
  });
  $('eqCrBtnQuickWeek')?.addEventListener('click', () => {
    const t = state.today || todayStr();
    if ($('eqCrMode')) $('eqCrMode').value = 'week';
    if ($('eqCrDay')) $('eqCrDay').value = t;
    crSyncPeriodInputs(); loadCheckReport();
  });
  $('eqCrBtnQuickMonth')?.addEventListener('click', () => {
    const t = state.today || todayStr();
    if ($('eqCrMode')) $('eqCrMode').value = 'month';
    if ($('eqCrMonth')) $('eqCrMonth').value = t.slice(0, 7);
    crSyncPeriodInputs(); loadCheckReport();
  });
  ['eqCrMgr', 'eqCrAssign', 'eqCrStatus', 'eqCrView'].forEach((id) => $(id)?.addEventListener('change', renderCheckReport));
  $('eqCrSearch')?.addEventListener('input', renderCheckReport);
  $('eqCrExportExcel')?.addEventListener('click', exportCheckReportExcel);
  $('eqCrPrint')?.addEventListener('click', openPrintCheckReport);
  $('eqCrKpi')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.eq-cr-chip[data-crst]');
    if (!btn) return;
    if ($('eqCrStatus')) $('eqCrStatus').value = btn.dataset.crst || '';
    renderCheckReport();
  });
  $('eqCrWrap')?.addEventListener('click', (e) => {
    const drill = e.target.closest('.eq-cr-drill[data-mgr]');
    if (drill) {
      if ($('eqCrMgr')) $('eqCrMgr').value = drill.dataset.mgr || '';
      if ($('eqCrView')) $('eqCrView').value = 'dev';
      renderCheckReport();
      return;
    }
    const ph = e.target.closest('.eq-cr-photo[data-ref]');
    if (ph) {
      openEvidencePhotoViewer(ph.dataset.ref, ph.dataset.title, ph.dataset.sub, ph.dataset.url || '');
      return;
    }
    const op = e.target.closest('.eq-cr-open-dev[data-id]');
    if (op) {
      e.preventDefault();
      const dv = (state.list || []).find((x) => x.id === op.dataset.id);
      if (dv) openViewModal(dv);
    }
  });


  // =========================================================================
  // VỆ SINH TỦ TRỰC, XE TIÊM, MÃ CHECK & CẢNH BÁO ĐỎ THUỐC / VTYT CẬN HẠN (v97.128)
  // =========================================================================
  const ttState = {
    sub: 'drugs',
    loading: false,
    data: null,
    canEdit: false,
    selectedCabId: '',
    pendingImport: null,
    activeCheckCab: null,
  };

  function openQrForTuTruc(cabs) {
    const list = (cabs || []).filter(Boolean);
    if (!list.length) return showToast('Chưa có tủ trực / xe tiêm nào để tạo mã QR.');
    openQrModalItems(list.map((cb) => ({
      url: eqTuTrucUrl(cb.ma || cb.id),
      title: `${cb.ten}`,
      loai: cb.loai || 'Tủ trực',
      ma: `MÃ CHECK: ${cb.ma}`,
      sub1: [cb.loai, cb.vi_tri].filter(Boolean).join(' · '),
      loc: `Chu kỳ VS: ${cb.chu_ky_vs || 7} ngày · ${cb.drugCount || 0} thuốc/VTYT`,
      mgr: cb.assign_mode === 'tua_truc' ? ('🔥 ' + (cb.nguoi_phu_trach || 'Tua trực')) : (cb.nguoi_phu_trach ? ('👤 ' + cb.nguoi_phu_trach) : ''),
      foot: 'Quét QR để Check vệ sinh tủ & Kiểm tra thuốc cận hạn',
      fileSlug: 'QR_TuTruc_' + String(cb.ma || cb.ten || 'TT').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32),
    })), list.length === 1 ? `📱 Mã QR Check Tủ: ${list[0].ten} (${list[0].ma})` : `📱 In tem QR Tủ trực & Xe tiêm (${list.length} tủ)`);
  }

  async function findTuTrucCabByRawCode(raw) {
    const s = String(raw || '').trim();
    if (!s || s.length > 40 || s.includes('://')) return null;
    if (!ttState.data && isLoggedIn()) {
      try {
        const r = await apiFetch('POST', 'tt_list', { user: loggedUser || '', token: loggedToken || '' });
        if (r && r.success) { ttState.data = r; ttState.canEdit = !!r.canEdit; }
      } catch (e) {}
    }
    const cabs = (ttState.data && Array.isArray(ttState.data.cabinets)) ? ttState.data.cabinets : [];
    const up = s.toUpperCase();
    return cabs.find((c) => c.ma && c.ma.toUpperCase() === up) || null;
  }

  function ttSetSubTab(sub) {
    ttState.sub = sub === 'logs' ? 'logs' : 'drugs';
    document.querySelectorAll('#eqTtSubTabs .eq-rtab').forEach((b) => {
      const on = b.dataset.ttv === ttState.sub;
      b.classList.toggle('active', on);
      b.style.background = on ? '#0284c7' : '#fff';
      b.style.color = on ? '#fff' : '#334155';
      b.style.borderColor = on ? '#0284c7' : '#cbd5e1';
    });
    if ($('eqTtDrugsBox')) $('eqTtDrugsBox').style.display = ttState.sub === 'drugs' ? 'flex' : 'none';
    if ($('eqTtLogsBox')) $('eqTtLogsBox').style.display = ttState.sub === 'logs' ? 'flex' : 'none';
    renderTuTruc();
  }

  function ttExpBadgeHtml(d) {
    if (d.trang_thai !== 'Đang dùng') return `<span class="eq-cr-st exempt">${esc(d.trang_thai)}</span>`;
    if (d.expStatus === 'expired') return `<span class="eq-cr-st" style="background:#dc2626;color:#fff;border:1px solid #991b1b;">🔴 HẾT HẠN (${Math.abs(d.daysLeft)}n)</span>`;
    if (d.expStatus === 'urgent') return `<span class="eq-cr-st" style="background:#ef4444;color:#fff;border:1px solid #b91c1c;">🔴 CẬN HẠN (${d.daysLeft}n)</span>`;
    if (d.expStatus === 'soon') return `<span class="eq-cr-st" style="background:#fee2e2;color:#b91c1c;border:1.5px solid #ef4444;">🔴 CẬN HẠN (${d.daysLeft}n)</span>`;
    if (d.expStatus === 'ok') return `<span class="eq-cr-st done">✅ Còn ${d.daysLeft} ngày</span>`;
    return '<span class="eq-cr-st exempt">Chưa ghi HD</span>';
  }

  function ttExpText(d) {
    if (d.trang_thai !== 'Đang dùng') return d.trang_thai;
    if (d.expStatus === 'expired') return `ĐÃ HẾT HẠN (${Math.abs(d.daysLeft)} ngày)`;
    if (d.expStatus === 'urgent') return `CẬN HẠN KHẨN (còn ${d.daysLeft} ngày)`;
    if (d.expStatus === 'soon') return `CẬN HẠN (còn ${d.daysLeft} ngày)`;
    if (d.expStatus === 'ok') return `Còn hạn (${d.daysLeft} ngày)`;
    return 'Chưa ghi hạn dùng';
  }

  function ttGetFilteredDrugs() {
    const list = (ttState.data && Array.isArray(ttState.data.drugs)) ? ttState.data.drugs : [];
    const q = norm($('eqTtSearch')?.value || '');
    const cabFilt = $('eqTtFilterPos')?.value || ttState.selectedCabId || '';
    const kind = $('eqTtFilterKind')?.value || '';
    const exp = $('eqTtFilterExp')?.value || '';
    const filtered = list.filter((d) => {
      if (cabFilt && d.tu_id !== cabFilt && norm(d.vi_tri) !== norm(cabFilt)) return false;
      if (kind && (d.loai_hang || 'Thuốc') !== kind) return false;
      if (exp === 'warn_all' && !d.isNearExpiry) return false;
      else if (exp === 'low' && !d.thieu_co_so) return false;
      else if (exp && exp !== 'warn_all' && exp !== 'low' && d.expStatus !== exp) return false;
      if (q) {
        const hay = norm([d.ten, d.loai_hang, d.hoat_chat, d.vi_tri, d.ma_tu, d.nhom, d.so_lo, d.ghi_chu].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Luôn đảm bảo Hết hạn -> Cận hạn (báo đỏ) -> Thiếu so với cơ số (báo cam) nằm trên cùng
    const rankOf = (d) => {
      if (d.expStatus === 'expired') return 0;
      if (d.expStatus === 'urgent') return 1;
      if (d.expStatus === 'soon') return 2;
      if (d.thieu_co_so) return 3;
      const m = { ok: 4, none: 5, inactive: 6 };
      return m[d.expStatus] ?? 9;
    };
    return filtered.sort((a, b) => {
      const ra = rankOf(a), rb = rankOf(b);
      if (ra !== rb) return ra - rb;
      if (a.daysLeft !== null && b.daysLeft !== null && a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
      return String(a.ten || '').localeCompare(String(b.ten || ''), 'vi');
    });
  }

  function ttGetFilteredLogs() {
    const list = (ttState.data && Array.isArray(ttState.data.logs)) ? ttState.data.logs : [];
    const ym = $('eqTtLogMonth')?.value || '';
    const cabFilt = $('eqTtLogCab')?.value || ttState.selectedCabId || '';
    const hm = $('eqTtLogHm')?.value || '';
    const q = norm($('eqTtLogSearch')?.value || '');
    return list.filter((l) => {
      if (ym && !String(l.ngay || '').startsWith(ym)) return false;
      if (cabFilt && l.tu_id !== cabFilt) return false;
      if (hm && l.hang_muc !== hm) return false;
      if (q && !norm([l.ma_tu, l.doi_tuong, l.ten_khu_vuc, l.hang_muc, l.ket_qua, l.nguoi_thuc_hien, l.ghi_chu].join(' ')).includes(q)) return false;
      return true;
    });
  }

  function ttSyncBadge() {
    const bdg = $('eqTtBadge');
    const s = ttState.data && ttState.data.summary;
    if (!bdg || !s) return;
    const warnN = (s.expired || 0) + (s.urgent || 0) + (s.soon || 0) + (s.lowStock || 0);
    bdg.textContent = String(warnN);
    bdg.style.display = warnN > 0 ? '' : 'none';
  }

  function ttPopulateCabinetSelects() {
    const cabs = (ttState.data && Array.isArray(ttState.data.cabinets)) ? ttState.data.cabinets : [];
    const optsAll = cabs.map((c) => `<option value="${escAttr(c.id)}">[${esc(c.ma)}] ${esc(c.ten)} (${c.drugCount || 0})</option>`).join('');
    ['eqTtFilterPos', 'eqTtLogCab'].forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      const prev = sel.value || ttState.selectedCabId || '';
      sel.innerHTML = `<option value="">🗄️ Tất cả tủ / xe (${cabs.length})</option>` + optsAll;
      if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    });
    const dCab = $('eqTtDCab');
    if (dCab) {
      dCab.innerHTML = optsAll + '<option value="__new__">➕ Nhập tên tủ mới bên dưới...</option>';
    }
    const vCab = $('eqTtVCab');
    if (vCab) {
      vCab.innerHTML = '<option value="">— Chọn tủ trực / xe tiêm —</option>' + optsAll;
    }
    const impCab = $('eqTtImpCabSel');
    if (impCab) {
      const prev = impCab.value || ttState.selectedCabId || '';
      impCab.innerHTML = '<option value="">✨ Tự nhận theo cột Tủ trực / Mã tủ trong file Excel</option>' + optsAll;
      if ([...impCab.options].some((o) => o.value === prev)) impCab.value = prev;
    }
  }

  function renderTuTruc() {
    const cabsBar = $('eqTtCabsBar');
    const redBanner = $('eqTtRedAlert');
    const kpi = $('eqTtKpi');
    const dWrap = $('eqTtDrugsWrap');
    const lWrap = $('eqTtLogsWrap');
    if (ttState.loading) {
      if (dWrap && ttState.sub === 'drugs') dWrap.innerHTML = '<div style="padding:26px;text-align:center;color:#64748b;font-weight:700;">⏳ Đang tải danh mục Tủ trực, Xe tiêm &amp; Thuốc/VTYT từ D1...</div>';
      if (lWrap && ttState.sub === 'logs') lWrap.innerHTML = '<div style="padding:26px;text-align:center;color:#64748b;font-weight:700;">⏳ Đang tải sổ vệ sinh Tủ trực &amp; Xe tiêm...</div>';
      return;
    }
    if (!ttState.data) return;
    const cabs = ttState.data.cabinets || [];
    const allDrugs = ttState.data.drugs || [];
    const s = ttState.data.summary || {};
    const curExp = $('eqTtFilterExp')?.value || '';
    ttSyncBadge();

    document.querySelectorAll('#eqPane_tutruc .eq-edit-only').forEach((el) => {
      el.style.display = ttState.canEdit ? '' : 'none';
    });

    // 1) Thanh chọn Tủ trực / Xe tiêm (mỗi tủ có tên riêng & mã check riêng)
    if (cabsBar) {
      const allCard = `<div class="eq-tt-cab${!ttState.selectedCabId ? ' on' : ''}${(s.nearExpiry || 0) > 0 ? ' has-red' : ''}" data-cab-sel="" style="min-width:155px;">
        <div class="eq-tt-cab-top"><span class="eq-tt-cab-code" style="background:#334155;">TẤT CẢ</span>${(s.nearExpiry || 0) > 0 ? `<span class="eq-tt-cab-red">🔴 ${s.nearExpiry} cận hạn</span>` : '<span style="font-size:.67rem;color:#15803d;font-weight:800;">✅ Ổn</span>'}</div>
        <div class="eq-tt-cab-name">🗄️ Toàn bộ Tủ &amp; Xe (${cabs.length})</div>
        <div class="eq-tt-cab-sub"><span>💊 ${s.totalDrugs || 0} thuốc/VTYT</span><span>🧼 ${s.totalLogs || 0} lượt</span></div>
      </div>`;
      const cabCards = cabs.map((cb) => {
        const isOn = ttState.selectedCabId === cb.id;
        const hasRed = (cb.nearExpCount || 0) > 0;
        const ic = cb.loai === 'Xe tiêm' ? '🛒' : (cb.loai === 'Hộp chống sốc' ? '🧰' : '🗄️');
        return `<div class="eq-tt-cab${isOn ? ' on' : ''}${hasRed ? ' has-red' : ''}" data-cab-sel="${escAttr(cb.id)}">
          <div class="eq-tt-cab-top" style="flex-wrap:wrap;">
            <span class="eq-tt-cab-code" title="Mã check vệ sinh &amp; thuốc của tủ">${esc(cb.ma)}</span>
            <span style="display:inline-flex;gap:3px;flex-wrap:wrap;">
              ${hasRed ? `<span class="eq-tt-cab-red">🔴 ${cb.nearExpCount} hạn</span>` : ''}
              ${(cb.lowStockCount || 0) > 0 ? `<span class="eq-tt-cab-low">⚠️ ${cb.lowStockCount} thiếu</span>` : ''}
              ${cb.pendingHandover ? '<span class="eq-tt-cab-bg" title="Tua trước đã bàn giao — chờ tua sau xác nhận nhận">🤝 Chờ nhận</span>' : ''}
              ${(!hasRed && !(cb.lowStockCount > 0) && !cb.pendingHandover) ? `<span style="font-size:.67rem;color:#15803d;font-weight:800;">✅ ${cb.drugCount} mục</span>` : ''}
            </span>
          </div>
          <div class="eq-tt-cab-name" title="${escAttr(cb.ten)}">${ic} ${esc(cb.ten)}</div>
          <div class="eq-tt-cab-sub">
            <span>${cb.assign_mode === 'tua_truc' ? `<b style="color:#c2410c;">🔥 ${esc(cb.nguoi_phu_trach || 'Tua trực')}</b>` : `<b style="color:#1d4ed8;">👤 ${esc(cb.nguoi_phu_trach || 'Chưa gán')}</b>`}</span>
            <span>🧼 ${cb.lastVsDate ? dmy(cb.lastVsDate) : 'Chưa VS'}</span>
          </div>
          <div class="eq-tt-cab-acts">
            <button type="button" class="eq-tt-cab-check" data-cab-ma="${escAttr(cb.ma)}" title="Check vệ sinh &amp; kiểm tra thuốc tủ này">✅ Check</button>
            <button type="button" class="eq-tt-cab-qr" data-cab-id="${escAttr(cb.id)}" title="Xem / In tem mã QR dán lên tủ">📱 QR</button>
            ${ttState.canEdit ? `<button type="button" class="eq-tt-cab-edit" data-cab-id="${escAttr(cb.id)}" title="Sửa tên / mã tủ">✏️</button><button type="button" class="eq-tt-cab-del" data-cab-id="${escAttr(cb.id)}" title="Xóa tủ">🗑️</button>` : ''}
          </div>
        </div>`;
      }).join('');
      cabsBar.innerHTML = allCard + cabCards;
    }

    // 2) Bảng BÁO ĐỎ Thuốc & VTYT cận hạn / hết hạn đưa lên trên cùng
    const scopedDrugs = ttState.selectedCabId
      ? allDrugs.filter((d) => d.trang_thai === 'Đang dùng' && d.tu_id === ttState.selectedCabId)
      : allDrugs.filter((d) => d.trang_thai === 'Đang dùng');
    const redItems = scopedDrugs.filter((d) => d.isNearExpiry);
    if (redBanner) {
      if (redItems.length) {
        const expN = redItems.filter((d) => d.expStatus === 'expired').length;
        const nearN = redItems.length - expN;
        redBanner.style.display = 'block';
        redBanner.innerHTML = `
          <div class="eq-tt-red-banner-head">
            <span>🚨 CẢNH BÁO ĐỎ THUỐC &amp; VTYT CẬN HẠN / HẾT HẠN (${redItems.length} mục${expN ? ` · ${expN} ĐÃ HẾT HẠN` : ''}${nearN ? ` · ${nearN} CẬN HẠN` : ''})</span>
            <button type="button" id="eqTtShowOnlyRed" class="btn-ghost-light" style="padding:2px 8px;font-size:.7rem;border:1px solid #dc2626;color:#b91c1c;background:#fff;font-weight:800;">🔍 Lọc riêng mục báo đỏ</button>
          </div>
          <div class="eq-tt-red-list">${redItems.slice(0, 12).map((d) => `<button type="button" class="eq-tt-red-pill${d.expStatus === 'expired' ? ' exp' : ''}" data-red-id="${escAttr(d.id)}" title="Bấm để đổi lô &amp; hạn dùng mới">${d.expStatus === 'expired' ? '⛔' : '🔴'} [${esc(d.loai_hang)}] ${esc(d.ten)}${d.ma_tu ? ` (${esc(d.ma_tu)})` : ''} · HD ${dmy(d.han_dung)} (${d.daysLeft < 0 ? `quá ${Math.abs(d.daysLeft)}n` : `còn ${d.daysLeft}n`})</button>`).join('')}${redItems.length > 12 ? `<span style="font-size:.71rem;font-weight:800;align-self:center;">… và ${redItems.length - 12} mục khác</span>` : ''}</div>`;
      } else {
        redBanner.style.display = 'none';
        redBanner.innerHTML = '';
      }
    }
    const lowBanner = $('eqTtLowAlert');
    const lowItems = scopedDrugs.filter((d) => d.thieu_co_so);
    if (lowBanner) {
      if (lowItems.length) {
        lowBanner.style.display = 'block';
        lowBanner.innerHTML = `
          <div class="eq-tt-low-head">
            <span>⚠️ CẢNH BÁO THUỐC &amp; VTYT THIẾU SO VỚI CƠ SỐ (${lowItems.length} mục)</span>
            <button type="button" id="eqTtShowOnlyLow" class="btn-ghost-light" style="padding:2px 8px;font-size:.7rem;border:1px solid #d97706;color:#92400e;background:#fff;font-weight:800;">🔍 Lọc riêng mục thiếu cơ số</button>
          </div>
          <div class="eq-tt-red-list">${lowItems.slice(0, 12).map((d) => `<button type="button" class="eq-tt-low-pill" data-low-id="${escAttr(d.id)}" title="Bấm để cập nhật lại số lượng thực tế">⚠️ [${esc(d.loai_hang)}] ${esc(d.ten)}${d.ma_tu ? ` (${esc(d.ma_tu)})` : ''}: còn ${d.so_luong}/${d.co_so} ${esc(d.don_vi)} (thiếu ${d.thieu_sl || (d.co_so - d.so_luong)})</button>`).join('')}${lowItems.length > 12 ? `<span style="font-size:.71rem;font-weight:800;align-self:center;">… và ${lowItems.length - 12} mục khác</span>` : ''}</div>`;
      } else {
        lowBanner.style.display = 'none';
        lowBanner.innerHTML = '';
      }
    }

    // 3) Thanh KPI lọc nhanh
    const scExp = scopedDrugs.filter((d) => d.expStatus === 'expired').length;
    const scUrg = scopedDrugs.filter((d) => d.expStatus === 'urgent').length;
    const scSoon = scopedDrugs.filter((d) => d.expStatus === 'soon').length;
    const scLow = scopedDrugs.filter((d) => d.thieu_co_so).length;
    if (kpi) {
      kpi.innerHTML = `
        <button type="button" class="eq-cr-chip${!curExp ? ' on' : ''}" data-ttexp="">💊 Đang dùng: <b>${scopedDrugs.length}</b></button>
        <button type="button" class="eq-cr-chip pend${curExp === 'warn_all' ? ' on' : ''}" data-ttexp="warn_all">🚨 Báo đỏ cận/hết hạn: <b>${scExp + scUrg + scSoon}</b></button>
        <button type="button" class="eq-cr-chip pend${curExp === 'expired' ? ' on' : ''}" data-ttexp="expired">🔴 Hết hạn: <b>${scExp}</b></button>
        <button type="button" class="eq-cr-chip pend${curExp === 'urgent' ? ' on' : ''}" data-ttexp="urgent">🔴 ≤30 ngày: <b>${scUrg}</b></button>
        <button type="button" class="eq-cr-chip pend${curExp === 'soon' ? ' on' : ''}" data-ttexp="soon">🔴 ≤90 ngày: <b>${scSoon}</b></button>
        <button type="button" class="eq-cr-chip lv${curExp === 'low' ? ' on' : ''}" data-ttexp="low">⚠️ Thiếu cơ số: <b>${scLow}</b></button>
        <span class="eq-cr-chip ok" data-ttgo="logs">🧼 VS Tủ trực: <b>${s.lastTuTrucVs ? dmy(s.lastTuTrucVs) : 'Chưa ghi'}</b></span>
        <span class="eq-cr-chip" data-ttgo="logs" style="background:#e0f2fe;border-color:#7dd3fc;color:#0369a1;">🛒 VS Xe tiêm: <b>${s.lastXeTiemVs ? dmy(s.lastXeTiemVs) : 'Chưa ghi'}</b></span>`;
    }

    if (ttState.sub === 'drugs' && dWrap) {
      const list = ttGetFilteredDrugs();
      if (!list.length) {
        dWrap.innerHTML = '<div style="padding:26px;text-align:center;color:#64748b;">Chưa có thuốc / VTYT nào khớp bộ lọc. Bấm <b>➕ Thêm thuốc/VTYT</b> hoặc <b>📤 Nhập Excel</b> để nhập nhanh từ file Excel.</div>';
        return;
      }
      dWrap.innerHTML = `<table class="eq-tbl">
        <thead><tr>
          <th style="width:36px;text-align:center;">STT</th>
          <th>Tên thuốc / VTYT</th>
          <th style="width:130px;">Tủ trực (Mã)</th>
          <th style="width:76px;text-align:center;">Số lô</th>
          <th style="width:88px;text-align:center;">Hạn dùng</th>
          <th style="width:130px;text-align:center;">Cảnh báo hạn</th>
          <th style="width:84px;text-align:center;">Thực / CS</th>
          <th>Ghi chú</th>
          ${ttState.canEdit ? '<th style="width:110px;text-align:center;">Thao tác</th>' : ''}
        </tr></thead>
        <tbody>${list.map((d, i) => {
          const rowCls = d.expStatus === 'expired' ? 'eq-tt-row-exp' : (d.isNearExpiry ? 'eq-tt-row-near' : (d.thieu_co_so ? 'eq-tt-row-low' : ''));
          const kindCls = d.loai_hang === 'VTYT' ? 'vtyt' : 'thuoc';
          return `<tr class="${rowCls}">
            <td style="text-align:center;font-weight:800;">${i + 1}</td>
            <td><span class="eq-tt-kind ${kindCls}">${esc(d.loai_hang || 'Thuốc')}</span><b>${esc(d.ten)}</b>${d.hoat_chat ? `<div style="font-size:.69rem;color:#64748b;">${esc(d.hoat_chat)} · ${esc(d.nhom)}</div>` : `<div style="font-size:.69rem;color:#64748b;">${esc(d.nhom)}</div>`}</td>
            <td><b>${esc(d.ten_tu || d.vi_tri)}</b>${d.ma_tu ? `<div><span class="eq-tt-cab-code" style="font-size:.64rem;padding:0 5px;">${esc(d.ma_tu)}</span></div>` : ''}</td>
            <td style="text-align:center;font-family:monospace;font-size:.73rem;">${esc(d.so_lo || '—')}</td>
            <td style="text-align:center;white-space:nowrap;font-weight:900;color:${d.isNearExpiry ? '#b91c1c' : 'inherit'};">${d.han_dung ? dmy(d.han_dung) : '—'}</td>
            <td style="text-align:center;">${ttExpBadgeHtml(d)}</td>
            <td style="text-align:center;font-weight:800;color:${d.thieu_co_so ? '#dc2626' : 'inherit'};">${d.so_luong}/${d.co_so} <span style="font-weight:600;color:#64748b;font-size:.69rem;">${esc(d.don_vi)}</span>${d.thieu_co_so ? `<div style="font-size:.65rem;color:#b45309;font-weight:900;">⚠️ Thiếu ${d.thieu_sl || (d.co_so - d.so_luong)}</div>` : ''}</td>
            <td style="font-size:.72rem;">${esc(d.ghi_chu || '—')}</td>
            ${ttState.canEdit ? `<td style="text-align:center;white-space:nowrap;">
              <button type="button" class="btn-ghost-light eq-tt-relot" data-id="${escAttr(d.id)}" style="padding:2px 6px;font-size:.7rem;border:1px solid #86efac;color:#15803d;" title="Đổi lô &amp; hạn dùng mới">🔄</button>
              <button type="button" class="btn-ghost-light eq-tt-edit" data-id="${escAttr(d.id)}" style="padding:2px 6px;font-size:.7rem;border:1px solid #93c5fd;color:#1d4ed8;" title="Sửa">✏️</button>
              <button type="button" class="btn-ghost-light eq-tt-del" data-id="${escAttr(d.id)}" style="padding:2px 6px;font-size:.7rem;border:1px solid #fca5a5;color:#dc2626;" title="Xóa">🗑️</button>
            </td>` : ''}
          </tr>`;
        }).join('')}</tbody>
      </table>`;
      return;
    }

    if (ttState.sub === 'logs' && lWrap) {
      const list = ttGetFilteredLogs();
      if (!list.length) {
        lWrap.innerHTML = '<div style="padding:26px;text-align:center;color:#64748b;">Chưa có nhật ký vệ sinh tủ trực / xe tiêm nào. Bấm <b>✅ Check</b> trên thẻ tủ hoặc quét mã QR của tủ!</div>';
        return;
      }
      lWrap.innerHTML = `<table class="eq-tbl">
        <thead><tr>
          <th style="width:36px;text-align:center;">STT</th>
          <th style="width:84px;text-align:center;">Ngày</th>
          <th style="width:130px;">Tủ / Xe (Mã)</th>
          <th style="width:140px;">Hạng mục</th>
          <th style="width:66px;text-align:center;">VS</th>
          <th style="width:104px;text-align:center;">Hết/Cận/Thiếu</th>
          <th style="width:110px;text-align:center;">Kết quả</th>
          <th style="width:116px;">Tua giao</th>
          <th style="width:145px;">Tua sau nhận</th>
          <th>Ghi chú</th>
          ${ttState.canEdit ? '<th style="width:44px;text-align:center;">Xóa</th>' : ''}
        </tr></thead>
        <tbody>${list.map((l, i) => {
          const kqCls = l.ket_qua === 'Đạt' ? 'done' : (l.ket_qua === 'Có thuốc hết hạn' ? 'pending' : 'in_progress');
          const bgHtml = l.trang_thai_bg === 'Đã nhận'
            ? `<div style="color:#15803d;font-weight:800;font-size:.73rem;">✅ ${esc(l.nguoi_nhan || 'Đã nhận')}</div><div style="font-size:.66rem;color:#475569;">${esc(l.nhan_luc || '')}${l.ghi_chu_nhan ? ' · ' + esc(l.ghi_chu_nhan) : ''}</div>`
            : (l.trang_thai_bg === 'Chờ nhận'
                ? `<div style="color:#0369a1;font-weight:800;font-size:.71rem;">⏳ Chờ tua sau nhận</div>${ttState.canEdit ? `<button type="button" class="btn-ghost-light eq-tt-log-recv" data-id="${escAttr(l.id)}" style="margin-top:2px;padding:1px 7px;font-size:.69rem;border:1px solid #0284c7;color:#0369a1;background:#f0f9ff;font-weight:800;">🤝 Xác nhận nhận</button>` : ''}`
                : '<span style="color:#94a3b8;font-size:.71rem;">—</span>');
          return `<tr>
            <td style="text-align:center;font-weight:700;">${i + 1}</td>
            <td style="text-align:center;white-space:nowrap;font-weight:700;">${dmy(l.ngay)}</td>
            <td><b>${esc(l.ten_khu_vuc || l.doi_tuong)}</b>${l.ma_tu ? `<div><span class="eq-tt-cab-code" style="font-size:.64rem;padding:0 5px;">${esc(l.ma_tu)}</span></div>` : `<div style="font-size:.68rem;color:#64748b;">${esc(l.doi_tuong)}</div>`}</td>
            <td>${esc(l.hang_muc)}</td>
            <td style="text-align:center;">${l.ve_sinh_ok ? '✅' : '⚠️'}</td>
            <td style="text-align:center;font-weight:800;"><span style="color:${l.so_het_han ? '#dc2626' : '#64748b'};" title="Hết hạn">${l.so_het_han}</span>/<span style="color:${l.so_sap_het ? '#dc2626' : '#64748b'};" title="Cận hạn">${l.so_sap_het}</span>/<span style="color:${l.so_thieu_co_so ? '#d97706' : '#64748b'};" title="Thiếu cơ số">${l.so_thieu_co_so || 0}</span></td>
            <td style="text-align:center;"><span class="eq-cr-st ${kqCls}">${esc(l.ket_qua)}</span></td>
            <td><b>${esc(l.nguoi_thuc_hien)}</b>${l.tao_luc ? `<div style="font-size:.65rem;color:#64748b;">${esc(l.tao_luc)}</div>` : ''}</td>
            <td>${bgHtml}</td>
            <td style="font-size:.72rem;color:#334155;">${esc(l.ghi_chu || '—')}</td>
            ${ttState.canEdit ? `<td style="text-align:center;"><button type="button" class="btn-ghost-light eq-tt-vs-del" data-id="${escAttr(l.id)}" style="padding:2px 6px;font-size:.7rem;border:1px solid #fca5a5;color:#dc2626;">🗑️</button></td>` : ''}
          </tr>`;
        }).join('')}</tbody>
      </table>`;
    }
  }

  async function loadTuTrucData() {
    ttState.loading = true;
    renderTuTruc();
    try {
      const r = await apiFetch('POST', 'tt_list', { user: loggedUser || '', token: loggedToken || '' });
      ttState.loading = false;
      if (!r || !r.success) {
        say('⚠️ ' + ((r && r.message) || 'Không tải được dữ liệu Tủ trực & Xe tiêm.'), true);
        return;
      }
      ttState.data = r;
      ttState.canEdit = !!r.canEdit;
      if (ttState.selectedCabId && !(r.cabinets || []).some((x) => x.id === ttState.selectedCabId)) {
        ttState.selectedCabId = '';
      }
      ttPopulateCabinetSelects();
      renderTuTruc();
    } catch (e) {
      ttState.loading = false;
      say('⚠️ Lỗi tải dữ liệu Tủ trực: ' + (e && e.message ? e.message : e), true);
    }
  }

  async function loadTuTrucBadgeQuiet() {
    if (ttState.data) { ttSyncBadge(); return; }
    try {
      const r = await apiFetch('POST', 'tt_list', { user: loggedUser || '', token: loggedToken || '' });
      if (r && r.success) {
        ttState.data = r;
        ttState.canEdit = !!r.canEdit;
        ttSyncBadge();
      }
    } catch (e) {}
  }

  function ensureTuTrucLoaded() {
    if (!ttState.data && !ttState.loading) loadTuTrucData();
    else { ttPopulateCabinetSelects(); renderTuTruc(); }
  }

  // ---- Modal Thêm / Sửa Tủ trực (tên riêng + mã check riêng) ----
  function openTtCabModal(cab) {
    if (!ttState.canEdit) return;
    $('eqTtCabTitle').textContent = cab ? `✏️ Sửa Tủ / Xe: ${cab.ten}` : '🗄️ Thêm Tủ trực / Xe tiêm mới';
    $('eqTtCId').value = cab ? cab.id : '';
    $('eqTtCTen').value = cab ? cab.ten : '';
    $('eqTtCMa').value = cab ? cab.ma : '';
    $('eqTtCLoai').value = cab ? (cab.loai || 'Tủ trực') : 'Tủ trực';
    $('eqTtCViTri').value = cab ? (cab.vi_tri || '') : '';
    $('eqTtCChuKy').value = cab ? String(cab.chu_ky_vs || 7) : '7';
    const modeVal = cab ? (cab.assign_mode || (isTuaTrucName(cab.nguoi_phu_trach) || !cab.nguoi_phu_trach ? 'tua_truc' : 'person')) : 'tua_truc';
    if ($('eqTtCAssignMode')) $('eqTtCAssignMode').value = modeVal;
    $('eqTtCPhuTrach').value = cab ? (cab.nguoi_phu_trach || (modeVal === 'tua_truc' ? 'Tua trực' : '')) : 'Tua trực';
    $('eqTtCGhiChu').value = cab ? (cab.ghi_chu || '') : '';
    if ($('eqTtCabMsg')) $('eqTtCabMsg').textContent = '';
    $('eqTtCabModal').style.display = 'flex';
    setTimeout(() => $('eqTtCTen')?.focus(), 40);
  }

  // ---- Modal Check nhanh Vệ sinh, Nhập Thuốc/VTYT & Bàn giao Tua trực theo Mã tủ / QR ----
  async function openTuTrucCheckByCode(code) {
    const cleanCode = String(code || '').trim();
    if (!cleanCode) return showToast('Vui lòng nhập hoặc quét mã tủ trực (VD: TT-01).');
    try {
      const r = await apiFetch('POST', 'tt_check_code', { user: loggedUser || '', token: loggedToken || '', code: cleanCode });
      if (!r || !r.success || !r.cabinet) {
        showToast('⚠️ ' + ((r && r.message) || `Không tìm thấy tủ khớp mã "${cleanCode}".`), 'err', 3500);
        return;
      }
      const cb = r.cabinet;
      ttState.activeCheckCab = cb;
      ttState.activeCheckDrugs = r.drugs || [];
      ttState.selectedCabId = cb.id;
      if ($('eqTtFilterPos')) $('eqTtFilterPos').value = cb.id;
      if ($('eqTtChkTitle')) $('eqTtChkTitle').textContent = `✅ Tủ / Xe: ${cb.ten}`;
      if ($('eqTtChkCodeBadge')) $('eqTtChkCodeBadge').textContent = `MÃ: ${cb.ma}`;
      if ($('eqTtChkMeta')) {
        $('eqTtChkMeta').innerHTML = `<b>${esc(cb.loai)}</b>${cb.vi_tri ? ` · 📍 ${esc(cb.vi_tri)}` : ''} · ${cb.assign_mode === 'tua_truc' ? `<b style="color:#c2410c;">🔥 Giao ${esc(cb.nguoi_phu_trach || 'Tua trực')}</b>` : `<b style="color:#1d4ed8;">👤 NV: ${esc(cb.nguoi_phu_trach || 'Chưa gán')}</b>`} · 💊 <b>${cb.drugCount}</b> mục · 🧼 VS gần nhất: <b>${cb.lastVsDate ? dmy(cb.lastVsDate) : 'Chưa ghi'}</b>`;
      }

      // 1) Khối Bàn giao từ Tua trước -> Tua sau Xem & Xác nhận nhận
      const hoBox = $('eqTtChkHandoverBox');
      const pendHo = r.pendingHandover || cb.pendingHandover || null;
      const lastHo = r.lastHandover || cb.lastHandover || null;
      if (hoBox) {
        if (pendHo) {
          hoBox.className = 'eq-tt-handover-box';
          hoBox.style.display = 'block';
          const defRecv = state.myStaffName || loggedUser || '';
          hoBox.innerHTML = `
            <div class="eq-tt-handover-head">
              <span>🤝 BÀN GIAO TỪ TUA TRƯỚC — CHỜ TUA SAU XEM &amp; XÁC NHẬN NHẬN</span>
              <span style="font-size:.71rem;background:#0284c7;color:#fff;padding:1px 8px;border-radius:999px;">⏳ Chờ nhận</span>
            </div>
            <div style="line-height:1.45;margin-bottom:6px;">
              • <b>Tua trước bàn giao:</b> ${esc(pendHo.nguoi_thuc_hien || '—')} (${dmy(pendHo.ngay)}${pendHo.tao_luc ? ' · ' + esc(pendHo.tao_luc) : ''}) · <b>${esc(pendHo.hang_muc || '')}</b><br>
              • <b>Tình trạng bàn giao:</b> Vệ sinh ${pendHo.ve_sinh_ok ? '✅ Đạt' : '⚠️ Chưa đạt'} · Hết hạn: <b style="color:${pendHo.so_het_han ? '#dc2626' : 'inherit'};">${pendHo.so_het_han || 0}</b> · Cận hạn: <b style="color:${pendHo.so_sap_het ? '#dc2626' : 'inherit'};">${pendHo.so_sap_het || 0}</b> · Thiếu cơ số: <b style="color:${pendHo.so_thieu_co_so ? '#b45309' : 'inherit'};">${pendHo.so_thieu_co_so || 0}</b> · Kết quả: <b>${esc(pendHo.ket_qua || '')}</b>
              ${pendHo.ghi_chu ? `<br>• <b>Ghi chú bàn giao:</b> <i>${esc(pendHo.ghi_chu)}</i>` : ''}
            </div>
            ${r.canEdit ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <input type="text" id="eqTtRecvName" list="eqStaffDatalist" class="eq-ctrl" value="${escAttr(defRecv)}" placeholder="Tên người nhận (Tua sau)" style="flex:1 1 150px;">
              <input type="text" id="eqTtRecvNote" class="eq-ctrl" placeholder="Ghi chú khi nhận bàn giao (tùy chọn)..." style="flex:2 1 180px;">
              <button type="button" id="eqTtChkReceiveBtn" data-ho-id="${escAttr(pendHo.id)}" class="btn btn-green" style="background:#0284c7;padding:5px 12px;font-size:.75rem;">🤝 Xác nhận nhận bàn giao</button>
            </div>` : ''}`;
        } else if (lastHo && lastHo.trang_thai_bg === 'Đã nhận') {
          hoBox.className = 'eq-tt-handover-box done';
          hoBox.style.display = 'block';
          hoBox.innerHTML = `<div class="eq-tt-handover-head"><span>✅ Bàn giao gần nhất đã được tua sau xác nhận nhận</span><span style="font-size:.7rem;">${dmy(lastHo.ngay)}</span></div>
            <div style="font-size:.73rem;">• <b>Tua giao:</b> ${esc(lastHo.nguoi_thuc_hien || '—')} (${esc(lastHo.tao_luc || dmy(lastHo.ngay))}) → <b>Tua sau nhận:</b> ${esc(lastHo.nguoi_nhan || '—')} (${esc(lastHo.nhan_luc || '')})${lastHo.ghi_chu_nhan ? ` · <i>${esc(lastHo.ghi_chu_nhan)}</i>` : ''}</div>`;
        } else {
          hoBox.style.display = 'none';
          hoBox.innerHTML = '';
        }
      }

      // 2) Cảnh báo ĐỎ (Hết hạn / Cận hạn) & Cảnh báo VÀNG (Thiếu so với cơ số) của tủ/xe này
      const nears = Array.isArray(r.nearExpiry) ? r.nearExpiry : [];
      const lows = Array.isArray(r.lowStock) ? r.lowStock : [];
      const hasExp = nears.some((x) => x.expStatus === 'expired');

      const redBox = $('eqTtChkRedBox');
      if (redBox) {
        if (nears.length) {
          redBox.style.display = 'block';
          redBox.innerHTML = `<div class="eq-tt-red-banner-head"><span>🔴 TỦ/XE NÀY CÓ ${nears.length} THUỐC / VTYT HẾT HẠN HOẶC CẬN HẠN — BÁO ĐỎ!</span></div>
            <div class="eq-tt-red-list">${nears.map((d) => `<button type="button" class="eq-tt-red-pill${d.expStatus === 'expired' ? ' exp' : ''}" data-chk-edit="${escAttr(d.id)}" data-chk-relot="1" title="Bấm để đổi lô &amp; hạn dùng mới">${d.expStatus === 'expired' ? '⛔' : '🔴'} [${esc(d.loai_hang)}] ${esc(d.ten)}${d.hoat_chat ? ` (${esc(d.hoat_chat)})` : ''} · HD ${dmy(d.han_dung)} (${d.daysLeft < 0 ? `quá ${Math.abs(d.daysLeft)}n` : `còn ${d.daysLeft}n`})</button>`).join('')}</div>`;
        } else {
          redBox.style.display = 'none';
          redBox.innerHTML = '';
        }
      }

      const lowBox = $('eqTtChkLowBox');
      if (lowBox) {
        if (lows.length) {
          lowBox.style.display = 'block';
          lowBox.innerHTML = `<div class="eq-tt-low-head"><span>⚠️ TỦ/XE NÀY CÓ ${lows.length} THUỐC / VTYT THIẾU SO VỚI CƠ SỐ!</span></div>
            <div class="eq-tt-red-list">${lows.map((d) => `<button type="button" class="eq-tt-low-pill" data-chk-edit="${escAttr(d.id)}" title="Bấm để cập nhật lại số lượng thực tế">⚠️ [${esc(d.loai_hang)}] ${esc(d.ten)}${d.hoat_chat ? ` (${esc(d.hoat_chat)})` : ''}: còn ${d.so_luong}/${d.co_so} ${esc(d.don_vi)} (thiếu ${d.thieu_sl || (d.co_so - d.so_luong)})</button>`).join('')}</div>`;
        } else {
          lowBox.style.display = 'none';
          lowBox.innerHTML = '';
        }
      }

      // 3) Khung nhập nhanh thuốc/VTYT ngay trong tủ này
      if ($('eqTtChkQuickAddBox')) $('eqTtChkQuickAddBox').style.display = r.canEdit ? 'block' : 'none';
      if ($('eqTtQdMsg')) $('eqTtQdMsg').textContent = '';

      // 4) Danh sách Thuốc & VTYT trong tủ/xe này (có nút Sửa / Đổi lô trực tiếp)
      const dList = r.drugs || [];
      if ($('eqTtChkDrugCount')) $('eqTtChkDrugCount').textContent = `${dList.length} mục${nears.length ? ` · 🔴 ${nears.length} hạn` : ''}${lows.length ? ` · ⚠️ ${lows.length} thiếu CS` : ''}`;
      const dWrap = $('eqTtChkDrugsWrap');
      if (dWrap) {
        dWrap.innerHTML = dList.length
          ? `<table class="eq-tbl"><thead><tr><th style="width:32px;text-align:center;">STT</th><th>Tên thuốc / VTYT &amp; Hàm lượng</th><th style="width:52px;text-align:center;">ĐVT</th><th style="width:88px;text-align:center;">SL / Cơ số</th><th style="width:84px;text-align:center;">Hạn dùng</th><th style="width:118px;text-align:center;">Cảnh báo</th>${r.canEdit ? '<th style="width:66px;text-align:center;">Sửa</th>' : ''}</tr></thead><tbody>${dList.map((d, i) => {
              const rc = d.expStatus === 'expired' ? 'eq-tt-row-exp' : (d.isNearExpiry ? 'eq-tt-row-near' : (d.thieu_co_so ? 'eq-tt-row-low' : ''));
              return `<tr class="${rc}">
                <td style="text-align:center;font-weight:700;">${i + 1}</td>
                <td><span class="eq-tt-kind ${d.loai_hang === 'VTYT' ? 'vtyt' : 'thuoc'}">${esc(d.loai_hang)}</span><b>${esc(d.ten)}</b>${d.hoat_chat ? `<div style="font-size:.69rem;color:#475569;">${esc(d.hoat_chat)}${d.so_lo ? ' · Lô: ' + esc(d.so_lo) : ''}</div>` : (d.so_lo ? `<div style="font-size:.69rem;color:#475569;">Lô: ${esc(d.so_lo)}</div>` : '')}</td>
                <td style="text-align:center;">${esc(d.don_vi || '—')}</td>
                <td style="text-align:center;font-weight:800;color:${d.thieu_co_so ? '#dc2626' : 'inherit'};">${d.so_luong}/${d.co_so}${d.thieu_co_so ? `<div style="font-size:.64rem;color:#b45309;font-weight:900;">Thiếu ${d.thieu_sl || (d.co_so - d.so_luong)}</div>` : ''}</td>
                <td style="text-align:center;font-weight:800;white-space:nowrap;">${d.han_dung ? dmy(d.han_dung) : '—'}</td>
                <td style="text-align:center;">${ttExpBadgeHtml(d)}</td>
                ${r.canEdit ? `<td style="text-align:center;white-space:nowrap;"><button type="button" class="btn-ghost-light" data-chk-edit="${escAttr(d.id)}" data-chk-relot="1" style="padding:1px 5px;font-size:.68rem;border:1px solid #86efac;color:#15803d;" title="Đổi lô / hạn dùng">🔄</button> <button type="button" class="btn-ghost-light" data-chk-edit="${escAttr(d.id)}" style="padding:1px 5px;font-size:.68rem;border:1px solid #93c5fd;color:#1d4ed8;" title="Sửa số lượng / cơ số / hạn dùng">✏️</button></td>` : ''}
              </tr>`;
            }).join('')}</tbody></table>`
          : '<div style="padding:14px;text-align:center;color:#64748b;font-size:.76rem;">Tủ/xe này chưa có thuốc hoặc VTYT nào. Hãy nhập nhanh ở khung màu xanh phía trên!</div>';
      }

      // 5) Form Check & Bàn giao Tua sau
      $('eqTtChkTuId').value = cb.id;
      $('eqTtChkMaTu').value = cb.ma;
      $('eqTtChkNgay').value = r.today || todayStr();
      $('eqTtChkHm').value = 'Bàn giao tua trực (VS & Thuốc/VTYT)';
      $('eqTtChkVsOk').checked = true;
      $('eqTtChkThuocOk').checked = !hasExp && lows.length === 0;
      if ($('eqTtChkBanGiao')) $('eqTtChkBanGiao').checked = true;
      $('eqTtChkKq').value = hasExp ? 'Có thuốc hết hạn' : (lows.length > 0 ? 'Thiếu cơ số / Cần bổ sung' : (nears.length ? 'Cần bổ sung / Xử lý' : 'Đạt'));
      $('eqTtChkNguoi').value = state.myStaffName || loggedUser || '';
      $('eqTtChkNote').value = '';
      if ($('eqTtChkMsg')) $('eqTtChkMsg').textContent = '';
      if ($('eqTtChkForm')) $('eqTtChkForm').style.display = r.canEdit ? '' : 'none';

      $('eqTtCheckModal').style.display = 'flex';
      if (!ttState.data) loadTuTrucData();
      else renderTuTruc();
    } catch (err) {
      showToast('❌ Lỗi tra mã tủ: ' + (err && err.message ? err.message : err), 'err', 3200);
    }
  }

  function openTtDrugModal(drug, relotMode) {
    if (!ttState.canEdit) return;
    ttPopulateCabinetSelects();
    $('eqTtDrugTitle').textContent = relotMode ? `🔄 Đổi lô & hạn dùng mới — ${drug.ten}` : (drug ? '✏️ Sửa thuốc / VTYT' : '💊 Thêm thuốc / VTYT vào Tủ trực');
    $('eqTtDId').value = drug ? drug.id : '';
    $('eqTtDTen').value = drug ? drug.ten : '';
    $('eqTtDLoaiHang').value = drug ? (drug.loai_hang || 'Thuốc') : 'Thuốc';
    $('eqTtDHoatChat').value = drug ? (drug.hoat_chat || '') : '';
    $('eqTtDDonVi').value = drug ? (drug.don_vi || 'Ống') : 'Ống';
    const dCab = $('eqTtDCab');
    const targetCabId = (drug && drug.tu_id) || ttState.selectedCabId || ((ttState.data && ttState.data.cabinets && ttState.data.cabinets[0]) ? ttState.data.cabinets[0].id : '__new__');
    if (dCab && [...dCab.options].some((o) => o.value === targetCabId)) dCab.value = targetCabId;
    const hitCab = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === (dCab ? dCab.value : ''));
    $('eqTtDViTri').value = drug ? (drug.ten_tu || drug.vi_tri || 'Tủ trực') : (hitCab ? hitCab.ten : 'Tủ trực cấp cứu');
    $('eqTtDNhom').value = drug ? (drug.nhom || 'Thuốc cấp cứu') : 'Thuốc cấp cứu';
    $('eqTtDSoLo').value = relotMode ? '' : (drug ? (drug.so_lo || '') : '');
    $('eqTtDHanDung').value = relotMode ? '' : (drug ? (drug.han_dung || '') : '');
    $('eqTtDCoSo').value = drug ? String(drug.co_so || 0) : '10';
    $('eqTtDSoLuong').value = drug ? String(relotMode ? (drug.co_so || drug.so_luong || 0) : (drug.so_luong || 0)) : '10';
    $('eqTtDWarn').value = drug ? String(drug.canh_bao_ngay || 90) : '90';
    $('eqTtDTrangThai').value = relotMode ? 'Đang dùng' : (drug ? (drug.trang_thai || 'Đang dùng') : 'Đang dùng');
    $('eqTtDGhiChu').value = relotMode ? (`Đổi từ lô cũ ${drug.so_lo || '—'} (HD ${dmy(drug.han_dung)})`) : (drug ? (drug.ghi_chu || '') : '');
    if ($('eqTtDrugMsg')) $('eqTtDrugMsg').textContent = '';
    $('eqTtDrugModal').style.display = 'flex';
    setTimeout(() => (relotMode ? $('eqTtDSoLo') : $('eqTtDTen'))?.focus(), 40);
  }

  function openTtVsModal(presetKind) {
    if (!ttState.canEdit) return;
    ttPopulateCabinetSelects();
    $('eqTtVId').value = '';
    $('eqTtVNgay').value = (ttState.data && ttState.data.today) || todayStr();
    const cabs = (ttState.data && ttState.data.cabinets) || [];
    let chosenCab = cabs.find((c) => c.id === ttState.selectedCabId) || null;
    if (!chosenCab && presetKind === 'xe') chosenCab = cabs.find((c) => c.loai === 'Xe tiêm') || null;
    if (!chosenCab && presetKind === 'tu') chosenCab = cabs.find((c) => c.loai === 'Tủ trực') || null;
    if ($('eqTtVCab')) $('eqTtVCab').value = chosenCab ? chosenCab.id : '';
    if (presetKind === 'xe') {
      $('eqTtVsTitle').textContent = '🛒 Ghi Vệ sinh Xe tiêm';
      $('eqTtVDoiTuong').value = 'Xe tiêm';
      $('eqTtVKhuVuc').value = chosenCab ? chosenCab.ten : 'Xe tiêm số 1';
      $('eqTtVHangMuc').value = 'Vệ sinh xe tiêm';
    } else if (presetKind === 'thuoc') {
      $('eqTtVsTitle').textContent = '🔍 Ghi Kiểm tra Thuốc & VTYT';
      $('eqTtVDoiTuong').value = chosenCab ? chosenCab.loai : 'Tủ trực & Xe tiêm';
      $('eqTtVKhuVuc').value = chosenCab ? chosenCab.ten : 'Tủ trực cấp cứu & Xe tiêm';
      $('eqTtVHangMuc').value = 'Kiểm tra thuốc & hạn dùng';
    } else {
      $('eqTtVsTitle').textContent = '🧼 Ghi Vệ sinh Tủ trực';
      $('eqTtVDoiTuong').value = 'Tủ trực';
      $('eqTtVKhuVuc').value = chosenCab ? chosenCab.ten : 'Tủ trực cấp cứu';
      $('eqTtVHangMuc').value = 'Vệ sinh tủ trực';
    }
    const s = (ttState.data && ttState.data.summary) || {};
    $('eqTtVVsOk').checked = true;
    $('eqTtVKtOk').checked = !(s.expired > 0);
    $('eqTtVKetQua').value = s.expired > 0 ? 'Có thuốc hết hạn' : (s.nearExpiry > 0 ? 'Cần bổ sung / Xử lý' : 'Đạt');
    $('eqTtVNguoi').value = state.myStaffName || loggedUser || '';
    $('eqTtVGhiChu').value = '';
    if ($('eqTtVsMsg')) $('eqTtVsMsg').textContent = '';
    $('eqTtVsModal').style.display = 'flex';
  }

  function downloadTuTrucTemplateExcel() {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, thử lại sau vài giây.');
    const selCab = ((ttState.data && ttState.data.cabinets) || []).find((c) => c.id === ttState.selectedCabId);
    const defTenTu = selCab ? selCab.ten : 'Tủ trực cấp cứu';
    const defMaTu = selCab ? selCab.ma : 'TT-01';
    const hdr = ['Tên thuốc / VTYT', 'Loại (Thuốc/VTYT)', 'Hoạt chất / Quy cách', 'Đơn vị', 'Tên tủ / xe', 'Mã tủ', 'Nhóm', 'Số lô', 'Hạn dùng (dd/mm/yyyy)', 'Cơ số', 'Thực tế', 'Cảnh báo trước (ngày)', 'Ghi chú'];
    const sample = [
      ['(VÍ DỤ) Adrenalin 1mg/1ml', 'Thuốc', 'Epinephrine 1mg/ml', 'Ống', 'Hộp chống sốc 1', 'HCS-01', 'Hộp chống sốc phản vệ', '250101', '31/12/2027', 10, 10, 90, 'Bảo quản tránh ánh sáng'],
      ['(VÍ DỤ) Atropin 0.25mg/1ml', 'Thuốc', 'Atropin sulfat', 'Ống', defTenTu, defMaTu, 'Thuốc cấp cứu', '250215', '30/06/2027', 10, 10, 90, ''],
      ['(VÍ DỤ) Bơm tiêm 10ml', 'VTYT', 'Nhựa y tế vô khuẩn', 'Cái', 'Xe tiêm số 1', 'XT-01', 'VTYT (Vật tư y tế)', '250310', '31/03/2027', 20, 20, 90, ''],
    ];
    const ws = XLSX.utils.aoa_to_sheet([hdr, ...sample]);
    ws['!cols'] = [26, 14, 22, 9, 20, 10, 20, 12, 18, 8, 8, 16, 24].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Thuoc_VTYT_TuTruc');
    XLSX.writeFile(wb, `Mau_Nhap_Thuoc_VTYT_${defMaTu}.xlsx`);
    showToast('📋 Đã tải file Excel mẫu (.xlsx) — hỗ trợ cả Thuốc & VTYT theo từng Tủ trực!', 'ok', 3200);
  }

  function parseTuTrucExcelFile(aoa) {
    if (!aoa || !aoa.length) return { err: 'File Excel đang trống.' };
    let hdrRow = -1;
    const cols = { ten: -1, loai_hang: -1, hoat_chat: -1, don_vi: -1, ten_tu: -1, ma_tu: -1, nhom: -1, so_lo: -1, han_dung: -1, co_so: -1, so_luong: -1, canh_bao: -1, ghi_chu: -1 };
    for (let r = 0; r < Math.min(12, aoa.length); r++) {
      const row = aoa[r] || [];
      const tmp = { ten: -1, loai_hang: -1, hoat_chat: -1, don_vi: -1, ten_tu: -1, ma_tu: -1, nhom: -1, so_lo: -1, han_dung: -1, co_so: -1, so_luong: -1, canh_bao: -1, ghi_chu: -1 };
      row.forEach((cell, c) => {
        const s = norm(cell);
        if (!s) return;
        if (tmp.ten < 0 && (s.includes('ten thuoc') || s.includes('ten hang') || s.includes('vat tu') || s === 'ten')) tmp.ten = c;
        else if (tmp.loai_hang < 0 && (s.includes('loai (thuoc') || s === 'loai' || s === 'loai hang' || s === 'phan loai')) tmp.loai_hang = c;
        else if (tmp.hoat_chat < 0 && (s.includes('hoat chat') || s.includes('ham luong') || s.includes('quy cach'))) tmp.hoat_chat = c;
        else if (tmp.don_vi < 0 && (s.includes('don vi') || s === 'dvt')) tmp.don_vi = c;
        else if (tmp.ma_tu < 0 && (s.includes('ma tu') || s.includes('ma xe') || s === 'ma check')) tmp.ma_tu = c;
        else if (tmp.ten_tu < 0 && (s.includes('ten tu') || s.includes('vi tri') || s.includes('tu truc') || s.includes('xe tiem'))) tmp.ten_tu = c;
        else if (tmp.nhom < 0 && s.includes('nhom')) tmp.nhom = c;
        else if (tmp.so_lo < 0 && (s.includes('so lo') || s === 'lo' || s === 'lo sx')) tmp.so_lo = c;
        else if (tmp.han_dung < 0 && (s.includes('han dung') || s === 'hd' || s.includes('het han') || s === 'date')) tmp.han_dung = c;
        else if (tmp.co_so < 0 && (s.includes('co so') || s === 'cs')) tmp.co_so = c;
        else if (tmp.so_luong < 0 && (s.includes('thuc te') || s.includes('so luong') || s === 'ton' || s === 'sl')) tmp.so_luong = c;
        else if (tmp.canh_bao < 0 && s.includes('canh bao')) tmp.canh_bao = c;
        else if (tmp.ghi_chu < 0 && s.includes('ghi chu')) tmp.ghi_chu = c;
      });
      if (tmp.ten >= 0) { hdrRow = r; Object.assign(cols, tmp); break; }
    }
    if (hdrRow < 0) {
      // Dự phòng nếu file đúng thứ tự cột mẫu cũ (không có tiêu đề khớp tên)
      hdrRow = 0;
      cols.ten = 0; cols.hoat_chat = 1; cols.don_vi = 2; cols.ten_tu = 3; cols.nhom = 4; cols.so_lo = 5; cols.han_dung = 6; cols.co_so = 7; cols.so_luong = 8; cols.canh_bao = 9; cols.ghi_chu = 10;
    }

    const fmtDateCell = (v) => {
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number' && XLSX.SSF && XLSX.SSF.parse_date_code) {
        const p = XLSX.SSF.parse_date_code(v);
        if (p) return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
      }
      return String(v).trim();
    };
    const rows = [];
    for (let i = hdrRow + 1; i < aoa.length; i++) {
      const r = aoa[i] || [];
      const ten = String(r[cols.ten] || '').trim();
      if (!ten || /^\(VÍ DỤ\)/i.test(ten) || /^(tổng cộng|ghi chú|người lập)/i.test(ten)) continue;
      const nhom = cols.nhom >= 0 ? String(r[cols.nhom] || '').trim() : '';
      const loaiRaw = cols.loai_hang >= 0 ? String(r[cols.loai_hang] || '').trim() : '';
      const loai_hang = /vtyt|vật tư|vat tu/i.test(loaiRaw + ' ' + nhom) ? 'VTYT' : 'Thuốc';
      const csVal = cols.co_so >= 0 ? (Number(r[cols.co_so]) || 0) : 0;
      const slRaw = cols.so_luong >= 0 ? r[cols.so_luong] : '';
      rows.push({
        ten,
        loai_hang,
        hoat_chat: cols.hoat_chat >= 0 ? String(r[cols.hoat_chat] || '').trim() : '',
        don_vi: (cols.don_vi >= 0 ? String(r[cols.don_vi] || '').trim() : '') || (loai_hang === 'VTYT' ? 'Cái' : 'Ống'),
        ten_tu: cols.ten_tu >= 0 ? String(r[cols.ten_tu] || '').trim() : '',
        vi_tri: cols.ten_tu >= 0 ? String(r[cols.ten_tu] || '').trim() : '',
        ma_tu: cols.ma_tu >= 0 ? String(r[cols.ma_tu] || '').trim() : '',
        nhom: nhom || (loai_hang === 'VTYT' ? 'VTYT (Vật tư y tế)' : 'Thuốc cấp cứu'),
        so_lo: cols.so_lo >= 0 ? String(r[cols.so_lo] || '').trim() : '',
        han_dung: cols.han_dung >= 0 ? fmtDateCell(r[cols.han_dung]) : '',
        co_so: csVal,
        so_luong: slRaw === '' || slRaw === undefined ? csVal : (Number(slRaw) || 0),
        canh_bao_ngay: cols.canh_bao >= 0 ? (Number(r[cols.canh_bao]) || 90) : 90,
        ghi_chu: cols.ghi_chu >= 0 ? String(r[cols.ghi_chu] || '').trim() : '',
      });
    }
    if (!rows.length) return { err: 'Không tìm thấy dòng thuốc / VTYT hợp lệ nào trong file Excel.' };
    return { rows };
  }

  function exportTuTrucExcel() {
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, thử lại sau vài giây.');
    if (!ttState.data) return showToast('Chưa có dữ liệu Tủ trực để xuất Excel.');
    const cabs = ttState.data.cabinets || [];
    const drugs = ttGetFilteredDrugs();
    const logs = ttGetFilteredLogs();
    const thin = { style: 'thin', color: { rgb: 'CBD5E1' } };
    const bdr = { top: thin, bottom: thin, left: thin, right: thin };
    const stT = { font: { name: 'Times New Roman', sz: 14, bold: true, color: { rgb: '0F172A' } }, alignment: { horizontal: 'center', vertical: 'center' } };
    const stSub = { font: { name: 'Times New Roman', sz: 10, italic: true, color: { rgb: '475569' } }, alignment: { horizontal: 'center', vertical: 'center' } };
    const stH = { font: { name: 'Times New Roman', sz: 11, bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '1E3A5F' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: bdr };
    const stC = (al, b, fg, bg) => ({ font: { name: 'Times New Roman', sz: 10.5, bold: !!b, color: { rgb: fg || '0F172A' } }, fill: bg ? { fgColor: { rgb: bg } } : undefined, alignment: { horizontal: al || 'left', vertical: 'center', wrapText: true }, border: bdr });

    const applySty = (ws, aoa, widths, cSet, stCol, redRowMap) => {
      const nc = widths.length;
      ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: nc - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: nc - 1 } }];
      ws['!cols'] = widths.map((w) => ({ wch: w }));
      ws['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 25 }];
      for (let r = 0; r < aoa.length; r++) {
        const isRed = !!(redRowMap && redRowMap[r]);
        const isExp = redRowMap && redRowMap[r] === 'expired';
        for (let c = 0; c < nc; c++) {
          const ref = XLSX.utils.encode_cell({ r, c });
          if (!ws[ref]) ws[ref] = { v: '', t: 's' };
          if (r === 0) ws[ref].s = stT;
          else if (r === 1) ws[ref].s = stSub;
          else if (r === 2) ws[ref].s = stH;
          else if (isRed) {
            ws[ref].s = stC(cSet.has(c) ? 'center' : 'left', c === stCol || isExp, isExp ? '991B1B' : 'B91C1C', isExp ? 'FECACA' : 'FEE2E2');
          } else {
            ws[ref].s = stC(cSet.has(c) ? 'center' : 'left', false, '0F172A', r % 2 === 1 ? 'F8FAFC' : '');
          }
        }
      }
    };

    const wb = XLSX.utils.book_new();
    // Sheet 1: Danh mục Thuốc & VTYT (Cận hạn báo đỏ lên trên cùng)
    const s1H = ['STT', 'Loại', 'Tên thuốc / VTYT', 'Hàm lượng / Hoạt chất', 'ĐVT', 'Tủ trực / Xe', 'Mã tủ', 'Số lô', 'Hạn dùng', 'Còn lại (ngày)', 'Cảnh báo hạn', 'Cơ số', 'Thực tế', 'Thiếu CS', 'Ghi chú'];
    const s1A = [['DANH MỤC THUỐC & VTYT TỦ TRỰC, XE TIÊM (CẬN HẠN BÁO ĐỎ TRÊN CÙNG)'], [`Ngày xuất: ${dmy(todayStr())} · Tổng: ${drugs.length} mục`], s1H];
    const s1Red = {};
    drugs.forEach((d, i) => {
      if (d.isNearExpiry) s1Red[s1A.length] = d.expStatus;
      s1A.push([i + 1, d.loai_hang || 'Thuốc', d.ten, d.hoat_chat, d.don_vi, d.ten_tu || d.vi_tri, d.ma_tu, d.so_lo, d.han_dung ? dmy(d.han_dung) : '', d.daysLeft !== null ? d.daysLeft : '', ttExpText(d), d.co_so, d.so_luong, d.thieu_co_so ? ('Thiếu ' + (d.thieu_sl || (d.co_so - d.so_luong))) : '', d.ghi_chu]);
    });
    const ws1 = XLSX.utils.aoa_to_sheet(s1A);
    applySty(ws1, s1A, [6, 9, 26, 20, 8, 18, 10, 12, 13, 12, 24, 8, 8, 11, 24], new Set([0, 1, 4, 6, 7, 8, 9, 10, 11, 12, 13]), 10, s1Red);
    XLSX.utils.book_append_sheet(wb, ws1, 'Thuoc_VTYT_CanHan');

    // Sheet 2: Danh sách Tủ trực & Xe tiêm kèm Mã check
    const s0H = ['STT', 'Mã check', 'Tên Tủ / Xe', 'Phân loại', 'Vị trí', 'Chu kỳ VS', 'Hình thức giao', 'Người phụ trách / Tua', 'Số thuốc/VTYT', 'Cận/Hết hạn', 'VS gần nhất'];
    const s0A = [['DANH SÁCH TỦ TRỰC, XE TIÊM & MÃ CHECK VỆ SINH'], [`Ngày xuất: ${dmy(todayStr())} · Tổng: ${cabs.length} tủ/xe`], s0H];
    const s0Red = {};
    cabs.forEach((cb, i) => {
      if (cb.nearExpCount > 0) s0Red[s0A.length] = cb.expiredCount > 0 ? 'expired' : 'soon';
      s0A.push([i + 1, cb.ma, cb.ten, cb.loai, cb.vi_tri, (cb.chu_ky_vs || 7) + ' ngày', cb.assign_mode === 'tua_truc' ? 'Tua trực' : 'Theo nhân viên', cb.nguoi_phu_trach || (cb.assign_mode === 'tua_truc' ? 'Tua trực' : ''), cb.drugCount, cb.nearExpCount, cb.lastVsDate ? dmy(cb.lastVsDate) : 'Chưa ghi']);
    });
    const ws0 = XLSX.utils.aoa_to_sheet(s0A);
    applySty(ws0, s0A, [6, 12, 22, 14, 18, 11, 14, 20, 13, 12, 14], new Set([0, 1, 3, 5, 6, 8, 9, 10]), 9, s0Red);
    XLSX.utils.book_append_sheet(wb, ws0, 'DanhSach_TuTruc');

    // Sheet 3: Sổ Vệ sinh Tủ trực & Xe tiêm
    const s2H = ['STT', 'Ngày', 'Mã tủ', 'Tủ / Xe', 'Hạng mục', 'Vệ sinh', 'Hết hạn', 'Cận hạn', 'Thiếu CS', 'Kết quả', 'Tua giao', 'Tua sau nhận', 'Giờ nhận', 'Ghi chú'];
    const s2A = [['SỔ THEO DÕI VỆ SINH TỦ TRỰC, XE TIÊM & KIỂM TRA THUỐC'], [`Ngày xuất: ${dmy(todayStr())} · Tổng: ${logs.length} lượt`], s2H];
    logs.forEach((l, i) => {
      s2A.push([i + 1, dmy(l.ngay), l.ma_tu, l.ten_khu_vuc || l.doi_tuong, l.hang_muc, l.ve_sinh_ok ? 'Đạt' : 'Chưa đạt', l.so_het_han, l.so_sap_het, l.so_thieu_co_so || 0, l.ket_qua, l.nguoi_thuc_hien, l.nguoi_nhan || (l.trang_thai_bg === 'Chờ nhận' ? 'Chờ nhận' : ''), l.nhan_luc || '', [l.ghi_chu, l.ghi_chu_nhan ? ('Nhận: ' + l.ghi_chu_nhan) : ''].filter(Boolean).join(' · ')]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(s2A);
    applySty(ws2, s2A, [6, 12, 10, 20, 22, 10, 8, 8, 9, 18, 18, 18, 15, 24], new Set([0, 1, 2, 5, 6, 7, 8, 9, 12]), -1, null);
    XLSX.utils.book_append_sheet(wb, ws2, 'SoVeSinh_TuTruc');

    const fname = `TuTruc_XeTiem_Thuoc_VTYT_${todayStr()}.xlsx`;
    XLSX.writeFile(wb, fname);
    showToast(`📊 Đã xuất file Excel "${fname}" (3 sheet .xlsx, cận hạn báo đỏ trên cùng)!`, 'ok', 3400);
  }

  function buildTuTrucNd30Body() {
    if (ttState.sub === 'logs') {
      const logs = ttGetFilteredLogs();
      const rows = logs.map((l, i) => `<tr>
        <td class="c">${i + 1}</td>
        <td class="c">${dmy(l.ngay)}</td>
        <td class="c"><b>${esc(l.ma_tu || '—')}</b></td>
        <td><b>${esc(l.ten_khu_vuc || l.doi_tuong)}</b></td>
        <td>${esc(l.hang_muc)}</td>
        <td class="c">${l.ve_sinh_ok ? 'Đạt' : 'Chưa đạt'}</td>
        <td class="c">${l.kiem_tra_thuoc_ok ? 'Đủ & còn hạn' : 'Có phát hiện'}</td>
        <td class="c">${l.so_het_han} / ${l.so_sap_het}</td>
        <td class="c"><b>${esc(l.ket_qua)}</b></td>
        <td>${esc(l.nguoi_thuc_hien)}</td>
        <td>${esc(l.ghi_chu || '')}</td>
      </tr>`).join('');
      return {
        title: 'SỔ THEO DÕI VỆ SINH TỦ TRỰC, XE TIÊM VÀ KIỂM TRA THUỐC',
        subtitle: `Cập nhật đến ngày ${dmy(todayStr())} (${logs.length} lượt kiểm tra)`,
        fileName: `SoVeSinh_TuTruc_XeTiem_${todayStr()}`,
        bodyHtml: `<table class="nd-tbl"><thead><tr><th>STT</th><th>Ngày</th><th>Mã tủ</th><th>Tủ / Xe</th><th>Hạng mục</th><th>Vệ sinh</th><th>KT Thuốc</th><th>Hết/Cận</th><th>Kết quả</th><th>Người TH</th><th>Ghi chú</th></tr></thead><tbody>${rows}</tbody></table>`,
      };
    }
    const drugs = ttGetFilteredDrugs();
    const rows = drugs.map((d, i) => {
      const redStyle = d.isNearExpiry ? ' style="background:#fee2e2;color:#b91c1c;"' : '';
      return `<tr>
        <td class="c"${redStyle}>${i + 1}</td>
        <td class="c"${redStyle}>${esc(d.loai_hang || 'Thuốc')}</td>
        <td${redStyle}><b>${esc(d.ten)}</b>${d.hoat_chat ? `<br><span style="font-size:9pt;">${esc(d.hoat_chat)}</span>` : ''}</td>
        <td class="c"${redStyle}>${esc(d.don_vi)}</td>
        <td${redStyle}>${esc(d.ten_tu || d.vi_tri)}${d.ma_tu ? ` (${esc(d.ma_tu)})` : ''}</td>
        <td class="c"${redStyle}>${esc(d.so_lo || '—')}</td>
        <td class="c"${redStyle}><b>${d.han_dung ? dmy(d.han_dung) : '—'}</b></td>
        <td class="c"${redStyle}><b>${esc(ttExpText(d))}</b></td>
        <td class="c"${redStyle}>${d.so_luong}/${d.co_so}</td>
        <td${redStyle}>${esc(d.ghi_chu || '')}</td>
      </tr>`;
    }).join('');
    return {
      title: 'DANH MỤC KIỂM TRA THUỐC, VTYT TỦ TRỰC VÀ CẢNH BÁO CẬN HẠN',
      subtitle: `Tính đến ngày ${dmy(todayStr())} (${drugs.length} mục — thuốc/VTYT cận hạn báo đỏ trên cùng)`,
      fileName: `KiemTra_Thuoc_VTYT_TuTruc_${todayStr()}`,
      bodyHtml: `<table class="nd-tbl"><thead><tr><th>STT</th><th>Loại</th><th>Tên thuốc / VTYT</th><th>ĐVT</th><th>Tủ / Xe (Mã)</th><th>Số lô</th><th>Hạn dùng</th><th>Cảnh báo hạn</th><th>SL/CS</th><th>Ghi chú</th></tr></thead><tbody>${rows}</tbody></table>`,
    };
  }

  function openPrintTuTruc() {
    if (!window.ndOpenPrint || !ttState.data) return showToast('Chưa có dữ liệu Tủ trực để in.');
    const spec = buildTuTrucNd30Body();
    window.ndOpenPrint({ title: spec.title, subtitle: spec.subtitle, orient: 'landscape', bodyHtml: spec.bodyHtml, fileName: spec.fileName });
  }

  function exportTuTrucDocx() {
    if (!ttState.data) return showToast('Chưa có dữ liệu Tủ trực để xuất Word.');
    if (typeof window.downloadHtmlAsDocx !== 'function') return openPrintTuTruc();
    const spec = buildTuTrucNd30Body();
    let orgParent = 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI', orgUnit = 'KHOA CẤP CỨU - HSTC - CĐ', place = 'Đồng Nai';
    try {
      const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}');
      if (c.orgParent) orgParent = c.orgParent;
      if (c.orgUnit) orgUnit = c.orgUnit;
      if (c.place) place = c.place;
    } catch (e) {}
    const tParts = todayStr().split('-');
    const html = `<html><head><meta charset="UTF-8"><style>
      @page WordSection1 { size: 29.7cm 21cm; mso-page-orientation: landscape; margin: 2cm 1.5cm 2cm 3cm; }
      body { font-family: "Times New Roman", Times, serif; font-size: 13pt; color: #000; }
      table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 10pt; }
      table.hdr td { border: none; text-align: center; vertical-align: top; }
      table.nd-ctr { margin: 0 auto; border-collapse: collapse; width: auto; }
      table.nd-ctr td { border: none; text-align: center; padding: 0; }
      .org-p { font-size: 12pt; text-transform: uppercase; text-align: center; }
      table.nd-ctr td.org-u { font-size: 12pt; font-weight: bold; text-transform: uppercase; }
      table.nd-ctr td.org-rule { border-top: 0.75pt solid #000; height: 1pt; }
      .qh { font-size: 12pt; font-weight: bold; text-transform: uppercase; text-align: center; }
      table.nd-ctr td.dl { font-size: 13pt; font-weight: bold; border-bottom: 1pt solid #000; }
      .title-main { text-align: center; font-size: 14pt; font-weight: bold; text-transform: uppercase; margin: 10pt 0 2pt; }
      .title-sub { text-align: center; font-size: 12.5pt; font-style: italic; margin: 0 0 8pt; }
      table.nd-tbl { width: 100%; border-collapse: collapse; font-size: 12pt; line-height: 1.25; }
      table.nd-tbl th, table.nd-tbl td { border: 0.75pt solid #000; padding: 3.5pt 4pt; vertical-align: middle; }
      table.nd-tbl th { background: #edf2f7; font-weight: bold; text-align: center; }
      .c { text-align: center; }
      table.sign { width: 100%; border-collapse: collapse; margin-top: 14pt; }
      table.sign td { border: none; text-align: center; vertical-align: top; width: 50%; }
      .sign-t { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
      .sign-n { font-style: italic; font-size: 13pt; }
    </style></head><body><div class="WordSection1">
      <table class="hdr"><tr>
        <td style="width:46%;"><div class="org-p">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgParent, 44) : esc(orgParent)}</div><table class="nd-ctr" align="center"><tr><td colspan="3" class="org-u">${typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(orgUnit, 44) : esc(orgUnit)}</td></tr><tr><td class="nd-sp" style="width:29%;">&nbsp;</td><td class="org-rule" style="width:42%;">&nbsp;</td><td class="nd-sp" style="width:29%;">&nbsp;</td></tr></table></td>
        <td style="width:54%;"><div class="qh">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div><table class="nd-ctr" align="center"><tr><td class="dl">Độc lập - Tự do - Hạnh phúc</td></tr></table><div style="font-style:italic;font-size:12.5pt;margin-top:3pt;text-align:center;">${esc(place)}, ngày ${tParts[2]} tháng ${tParts[1]} năm ${tParts[0]}</div></td>
      </tr></table>
      <div class="title-main">${esc(spec.title)}</div>
      <div class="title-sub">${esc(spec.subtitle)}</div>
      ${spec.bodyHtml}
      <table class="sign"><tr>
        <td><div class="sign-t">NGƯỜI KIỂM TRA / LẬP BIỂU</div><div class="sign-n">(Ký, ghi rõ họ tên)</div></td>
        <td><div class="sign-t">PHỤ TRÁCH KHOA</div><div class="sign-n">(Ký, ghi rõ họ tên)</div></td>
      </tr></table>
    </div></body></html>`;
    const ttOr = typeof window.ndDetectBestOrient === 'function' ? window.ndDetectBestOrient(spec.bodyHtml).orient : 'landscape';
    window.downloadHtmlAsDocx(html, spec.fileName + '.docx', { landscape: ttOr === 'landscape' });
    showToast(`📝 Đã xuất file Word "${spec.fileName}.docx" chuẩn NĐ 30!`, 'ok', 3200);
  }

  // ---- Event Wiring cho Tủ trực, Mã check, QR, Báo đỏ & Nhập Excel ----
  $('eqTtQuickCheckBtn')?.addEventListener('click', () => openTuTrucCheckByCode($('eqTtQuickCode')?.value || ''));
  $('eqTtQuickCode')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') openTuTrucCheckByCode(e.target.value); });
  $('eqTtScanQrBtn')?.addEventListener('click', () => openDevQrScanner());
  $('eqTtBtnAddCab')?.addEventListener('click', () => openTtCabModal(null));
  $('eqTtBtnQrAllCabs')?.addEventListener('click', () => openQrForTuTruc((ttState.data && ttState.data.cabinets) || []));

  $('eqTtCabsBar')?.addEventListener('click', async (e) => {
    const chk = e.target.closest('.eq-tt-cab-check[data-cab-ma]');
    if (chk) { e.stopPropagation(); openTuTrucCheckByCode(chk.dataset.cabMa); return; }
    const qrB = e.target.closest('.eq-tt-cab-qr[data-cab-id]');
    if (qrB) {
      e.stopPropagation();
      const cb = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === qrB.dataset.cabId);
      if (cb) openQrForTuTruc([cb]);
      return;
    }
    const edB = e.target.closest('.eq-tt-cab-edit[data-cab-id]');
    if (edB) {
      e.stopPropagation();
      const cb = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === edB.dataset.cabId);
      if (cb) openTtCabModal(cb);
      return;
    }
    const delB = e.target.closest('.eq-tt-cab-del[data-cab-id]');
    if (delB) {
      e.stopPropagation();
      const cb = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === delB.dataset.cabId);
      if (!cb) return;
      let delDrugs = '0';
      if (cb.drugCount > 0) {
        if (!confirm(`Tủ "${cb.ten}" (${cb.ma}) đang chứa ${cb.drugCount} thuốc/VTYT.\nBấm OK để XÓA TỦ CÙNG TOÀN BỘ THUỐC BÊN TRONG, hoặc Hủy để giữ lại.`)) return;
        delDrugs = '1';
      } else if (!confirm(`Xóa tủ "${cb.ten}" (${cb.ma})?`)) return;
      const r = await apiFetch('POST', 'tt_kho_del', { user: loggedUser || '', token: loggedToken || '', id: cb.id, del_drugs: delDrugs });
      if (r && r.success) {
        showToast('✅ ' + r.message, 'ok', 2800);
        if (ttState.selectedCabId === cb.id) ttState.selectedCabId = '';
        await loadTuTrucData();
        if (typeof checkReminders === 'function') checkReminders(false);
      } else showToast('⚠️ ' + ((r && r.message) || 'Không xóa được tủ.'), 'err', 3200);
      return;
    }
    const card = e.target.closest('.eq-tt-cab[data-cab-sel]');
    if (card) {
      ttState.selectedCabId = card.dataset.cabSel || '';
      if ($('eqTtFilterPos')) $('eqTtFilterPos').value = ttState.selectedCabId;
      if ($('eqTtLogCab')) $('eqTtLogCab').value = ttState.selectedCabId;
      renderTuTruc();
    }
  });

  $('eqTtRedAlert')?.addEventListener('click', (e) => {
    if (e.target.closest('#eqTtShowOnlyRed')) {
      ttSetSubTab('drugs');
      if ($('eqTtFilterExp')) $('eqTtFilterExp').value = 'warn_all';
      renderTuTruc();
      return;
    }
    const pill = e.target.closest('.eq-tt-red-pill[data-red-id]');
    if (pill && ttState.canEdit) {
      const d = ((ttState.data && ttState.data.drugs) || []).find((x) => x.id === pill.dataset.redId);
      if (d) openTtDrugModal(d, true);
    }
  });
  $('eqTtLowAlert')?.addEventListener('click', (e) => {
    if (e.target.closest('#eqTtShowOnlyLow')) {
      ttSetSubTab('drugs');
      if ($('eqTtFilterExp')) $('eqTtFilterExp').value = 'low';
      renderTuTruc();
      return;
    }
    const pill = e.target.closest('.eq-tt-low-pill[data-low-id]');
    if (pill && ttState.canEdit) {
      const d = ((ttState.data && ttState.data.drugs) || []).find((x) => x.id === pill.dataset.lowId);
      if (d) openTtDrugModal(d, false);
    }
  });

  $('eqTtSubTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('.eq-rtab[data-ttv]');
    if (b) ttSetSubTab(b.dataset.ttv);
  });
  $('eqTtKpi')?.addEventListener('click', (e) => {
    const goL = e.target.closest('[data-ttgo="logs"]');
    if (goL) { ttSetSubTab('logs'); return; }
    const ch = e.target.closest('.eq-cr-chip[data-ttexp]');
    if (!ch) return;
    ttSetSubTab('drugs');
    if ($('eqTtFilterExp')) $('eqTtFilterExp').value = ch.dataset.ttexp || '';
    renderTuTruc();
  });
  $('eqTtFilterPos')?.addEventListener('change', function () { ttState.selectedCabId = this.value || ''; renderTuTruc(); });
  $('eqTtLogCab')?.addEventListener('change', function () { ttState.selectedCabId = this.value || ''; renderTuTruc(); });
  ['eqTtFilterKind', 'eqTtFilterExp', 'eqTtLogMonth', 'eqTtLogHm'].forEach((id) => $(id)?.addEventListener('change', renderTuTruc));
  ['eqTtSearch', 'eqTtLogSearch'].forEach((id) => $(id)?.addEventListener('input', renderTuTruc));

  $('eqTtDCab')?.addEventListener('change', function () {
    const cb = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === this.value);
    if (cb && $('eqTtDViTri')) $('eqTtDViTri').value = cb.ten;
  });
  $('eqTtVCab')?.addEventListener('change', function () {
    const cb = ((ttState.data && ttState.data.cabinets) || []).find((x) => x.id === this.value);
    if (cb) {
      if ($('eqTtVDoiTuong')) $('eqTtVDoiTuong').value = cb.loai || 'Tủ trực';
      if ($('eqTtVKhuVuc')) $('eqTtVKhuVuc').value = cb.ten;
    }
  });

  $('eqTtBtnAddDrug')?.addEventListener('click', () => openTtDrugModal(null, false));
  $('eqTtBtnVsTu')?.addEventListener('click', () => openTtVsModal('tu'));
  $('eqTtBtnVsXe')?.addEventListener('click', () => openTtVsModal('xe'));
  $('eqTtBtnKtThuoc')?.addEventListener('click', () => openTtVsModal('thuoc'));
  $('eqTtBtnTplXlsx')?.addEventListener('click', downloadTuTrucTemplateExcel);
  $('eqTtBtnExpXlsx')?.addEventListener('click', exportTuTrucExcel);
  $('eqTtLogExpXlsx')?.addEventListener('click', exportTuTrucExcel);
  $('eqTtBtnExpDocx')?.addEventListener('click', exportTuTrucDocx);
  $('eqTtLogExpDocx')?.addEventListener('click', exportTuTrucDocx);

  // Modal lưu Tủ trực / Xe tiêm
  $('eqTtCabCancel')?.addEventListener('click', () => { $('eqTtCabModal').style.display = 'none'; });
  $('eqTtCAssignMode')?.addEventListener('change', function () {
    const inp = $('eqTtCPhuTrach');
    if (!inp) return;
    if (this.value === 'tua_truc' && !isTuaTrucName(inp.value)) inp.value = 'Tua trực';
    else if (this.value === 'person' && isTuaTrucName(inp.value)) { inp.value = ''; inp.focus(); }
  });
  $('eqTtCabSave')?.addEventListener('click', async function () {
    const ten = ($('eqTtCTen')?.value || '').trim();
    const msgEl = $('eqTtCabMsg');
    if (!ten) { if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Vui lòng nhập tên riêng cho tủ/xe.'; } return; }
    const assignMode = $('eqTtCAssignMode')?.value || 'tua_truc';
    const nguoiPt = ($('eqTtCPhuTrach')?.value || '').trim();
    if (assignMode === 'person' && !nguoiPt) {
      if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Đang chọn "Giao cho Nhân viên phụ trách" — vui lòng chọn hoặc nhập tên nhân viên.'; }
      $('eqTtCPhuTrach')?.focus();
      return;
    }
    this.disabled = true;
    try {
      const r = await apiFetch('POST', 'tt_kho_save', {
        user: loggedUser || '', token: loggedToken || '',
        id: $('eqTtCId')?.value || '',
        ten,
        ma: ($('eqTtCMa')?.value || '').trim(),
        loai: $('eqTtCLoai')?.value || 'Tủ trực',
        vi_tri: ($('eqTtCViTri')?.value || '').trim(),
        chu_ky_vs: $('eqTtCChuKy')?.value || '7',
        assign_mode: assignMode,
        nguoi_phu_trach: nguoiPt || (assignMode === 'tua_truc' ? 'Tua trực' : ''),
        ghi_chu: ($('eqTtCGhiChu')?.value || '').trim(),
      });
      if (r && r.success) {
        $('eqTtCabModal').style.display = 'none';
        showToast('✅ ' + r.message, 'ok', 3000);
        if (r.id) ttState.selectedCabId = r.id;
        await loadTuTrucData();
      } else if (msgEl) {
        const rawErr = (r && r.message) || 'Lưu tủ thất bại.';
        msgEl.style.color = '#dc2626';
        msgEl.textContent = rawErr.includes('Không tìm thấy hành động')
          ? '⚠️ Máy chủ Worker chưa chạy bản mới nhất (chưa nhận lệnh tt_kho_save). Hãy kiểm tra GitHub Actions "Deploy Worker" đã báo xanh.'
          : ('⚠️ ' + rawErr);
      }
    } finally { this.disabled = false; }
  });

  // Modal Check nhanh Tủ trực (Nhận bàn giao tua sau + Nhập nhanh thuốc/VTYT + Bàn giao)
  $('eqTtChkClose')?.addEventListener('click', () => { $('eqTtCheckModal').style.display = 'none'; });
  $('eqTtChkQrBtn')?.addEventListener('click', () => {
    if (ttState.activeCheckCab) openQrForTuTruc([ttState.activeCheckCab]);
  });
  $('eqTtCheckModal')?.addEventListener('click', async (e) => {
    const recvBtn = e.target.closest('#eqTtChkReceiveBtn');
    if (recvBtn) {
      const hoId = recvBtn.dataset.hoId || '';
      const recvName = ($('eqTtRecvName')?.value || '').trim() || state.myStaffName || loggedUser || '';
      const recvNote = ($('eqTtRecvNote')?.value || '').trim();
      recvBtn.disabled = true; recvBtn.textContent = '⏳ Đang xác nhận...';
      try {
        const r = await apiFetch('POST', 'tt_vs_receive', {
          user: loggedUser || '', token: loggedToken || '',
          id: hoId,
          tu_id: $('eqTtChkTuId')?.value || '',
          ma_tu: $('eqTtChkMaTu')?.value || '',
          nguoi_nhan: recvName,
          ghi_chu_nhan: recvNote,
        });
        if (r && r.success) {
          showToast(r.message || '✅ Đã xác nhận nhận bàn giao!', 'ok', 3200);
          await loadTuTrucData();
          if (ttState.activeCheckCab) await openTuTrucCheckByCode(ttState.activeCheckCab.ma || ttState.activeCheckCab.id);
        } else {
          showToast('⚠️ ' + ((r && r.message) || 'Xác nhận nhận bàn giao thất bại.'), 'err', 3400);
        }
      } finally { recvBtn.disabled = false; recvBtn.textContent = '🤝 Xác nhận nhận bàn giao'; }
      return;
    }
    const edBtn = e.target.closest('[data-chk-edit]');
    if (edBtn && ttState.canEdit) {
      const did = edBtn.dataset.chkEdit;
      const d = (ttState.activeCheckDrugs || []).find((x) => x.id === did)
        || ((ttState.data && ttState.data.drugs) || []).find((x) => x.id === did);
      if (d) openTtDrugModal(d, edBtn.dataset.chkRelot === '1');
      return;
    }
  });

  $('eqTtQdSaveBtn')?.addEventListener('click', async function () {
    const cb = ttState.activeCheckCab;
    const msgEl = $('eqTtQdMsg');
    if (!cb) return;
    const ten = ($('eqTtQDTen')?.value || '').trim();
    if (!ten) {
      if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Vui lòng nhập Tên thuốc / VTYT.'; }
      $('eqTtQDTen')?.focus();
      return;
    }
    const hanDung = ($('eqTtQDHanDung')?.value || '').trim();
    if (!hanDung) {
      if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Vui lòng chọn Hạn sử dụng.'; }
      $('eqTtQDHanDung')?.focus();
      return;
    }
    const loaiHang = $('eqTtQDLoai')?.value || 'Thuốc';
    const dvt = ($('eqTtQDDvt')?.value || '').trim() || (loaiHang === 'VTYT' ? 'Cái' : 'Ống');
    const soLuong = $('eqTtQDSoLuong')?.value ?? '0';
    const coSo = $('eqTtQDCoSo')?.value ?? '0';
    this.disabled = true;
    try {
      const r = await apiFetch('POST', 'tt_drug_save', {
        user: loggedUser || '', token: loggedToken || '',
        tu_id: cb.id,
        ma_tu: cb.ma,
        vi_tri: cb.ten,
        ten,
        loai_hang: loaiHang,
        hoat_chat: ($('eqTtQDHamLuong')?.value || '').trim(),
        don_vi: dvt,
        nhom: loaiHang === 'VTYT' ? 'VTYT (Vật tư y tế)' : 'Thuốc cấp cứu',
        so_lo: ($('eqTtQDSoLo')?.value || '').trim(),
        han_dung: hanDung,
        so_luong: String(soLuong),
        co_so: String(coSo),
        canh_bao_ngay: '90',
        trang_thai: 'Đang dùng',
      });
      if (r && r.success) {
        if ($('eqTtQDTen')) $('eqTtQDTen').value = '';
        if ($('eqTtQDHamLuong')) $('eqTtQDHamLuong').value = '';
        if ($('eqTtQDSoLo')) $('eqTtQDSoLo').value = '';
        if ($('eqTtQDHanDung')) $('eqTtQDHanDung').value = '';
        if (msgEl) { msgEl.style.color = '#15803d'; msgEl.textContent = '✅ ' + r.message; }
        showToast('✅ ' + r.message, 'ok', 2600);
        await loadTuTrucData();
        await openTuTrucCheckByCode(cb.ma || cb.id);
        if (typeof checkReminders === 'function') checkReminders(false);
      } else if (msgEl) {
        msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((r && r.message) || 'Lưu thuốc thất bại.');
      }
    } finally { this.disabled = false; }
  });

  $('eqTtChkSubmit')?.addEventListener('click', async function () {
    const msgEl = $('eqTtChkMsg');
    this.disabled = true;
    try {
      const r = await apiFetch('POST', 'tt_vs_save', {
        user: loggedUser || '', token: loggedToken || '',
        tu_id: $('eqTtChkTuId')?.value || '',
        ma_tu: $('eqTtChkMaTu')?.value || '',
        ngay: $('eqTtChkNgay')?.value || todayStr(),
        hang_muc: $('eqTtChkHm')?.value || 'Bàn giao tua trực (VS & Thuốc/VTYT)',
        ve_sinh_ok: $('eqTtChkVsOk')?.checked ? '1' : '0',
        kiem_tra_thuoc_ok: $('eqTtChkThuocOk')?.checked ? '1' : '0',
        ban_giao: $('eqTtChkBanGiao')?.checked ? '1' : '0',
        ket_qua: $('eqTtChkKq')?.value || 'Đạt',
        nguoi_thuc_hien: ($('eqTtChkNguoi')?.value || '').trim(),
        ghi_chu: ($('eqTtChkNote')?.value || '').trim(),
      });
      if (r && r.success) {
        showToast('✅ ' + r.message, 'ok', 3200);
        await loadTuTrucData();
        if (ttState.activeCheckCab) await openTuTrucCheckByCode(ttState.activeCheckCab.ma || ttState.activeCheckCab.id);
      } else if (msgEl) {
        msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((r && r.message) || 'Lưu check thất bại.');
      }
    } finally { this.disabled = false; }
  });

  // Modal Xem trước & Nhập Excel thuốc / VTYT
  $('eqTtBtnImpXlsx')?.addEventListener('click', () => {
    if (!ttState.canEdit) return;
    if (typeof XLSX === 'undefined') return showToast('Thư viện Excel đang tải, vui lòng thử lại.');
    const inp = $('eqTtImpFile');
    if (inp) { inp.value = ''; inp.click(); }
  });
  $('eqTtImpFile')?.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f || typeof XLSX === 'undefined') return;
    try {
      const wb = (window.XLSXRead || XLSX).read(await f.arrayBuffer(), { type: 'array', cellDates: false });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      const parsed = parseTuTrucExcelFile(aoa);
      if (parsed.err) return showToast('⚠️ ' + parsed.err, 'err', 3500);
      ttState.pendingImport = { fileName: f.name, rows: parsed.rows };
      ttPopulateCabinetSelects();
      if ($('eqTtImpCabSel')) $('eqTtImpCabSel').value = ttState.selectedCabId || '';
      if ($('eqTtImpModeSel')) $('eqTtImpModeSel').value = 'merge';
      if ($('eqTtImpMsg')) $('eqTtImpMsg').textContent = '';
      if ($('eqTtImpSummary')) {
        const thuocN = parsed.rows.filter((x) => x.loai_hang !== 'VTYT').length;
        const vtytN = parsed.rows.length - thuocN;
        $('eqTtImpSummary').innerHTML = `📄 File: <code>${esc(f.name)}</code> · Đọc được <b>${parsed.rows.length}</b> dòng (💊 ${thuocN} Thuốc · 🩹 ${vtytN} VTYT).`;
      }
      if ($('eqTtImpPreview')) {
        $('eqTtImpPreview').innerHTML = `<table class="eq-tbl"><thead><tr><th>STT</th><th>Loại</th><th>Tên thuốc / VTYT</th><th>Tủ / Mã tủ</th><th>Số lô</th><th>Hạn dùng</th><th>SL/CS</th></tr></thead><tbody>${parsed.rows.slice(0, 60).map((x, i) => `<tr><td style="text-align:center;">${i + 1}</td><td style="text-align:center;"><span class="eq-tt-kind ${x.loai_hang === 'VTYT' ? 'vtyt' : 'thuoc'}">${esc(x.loai_hang)}</span></td><td><b>${esc(x.ten)}</b></td><td>${esc(x.ten_tu || '(theo tủ chọn)')}${x.ma_tu ? ` [${esc(x.ma_tu)}]` : ''}</td><td style="text-align:center;">${esc(x.so_lo || '—')}</td><td style="text-align:center;font-weight:700;">${esc(x.han_dung || '—')}</td><td style="text-align:center;">${x.so_luong}/${x.co_so}</td></tr>`).join('')}</tbody></table>`;
      }
      $('eqTtImportModal').style.display = 'flex';
    } catch (err) {
      showToast('❌ Lỗi đọc file Excel: ' + (err && err.message ? err.message : err), 'err', 3500);
    }
  });
  $('eqTtImpCancel')?.addEventListener('click', () => { ttState.pendingImport = null; $('eqTtImportModal').style.display = 'none'; });
  $('eqTtImpConfirm')?.addEventListener('click', async function () {
    if (!ttState.pendingImport || !ttState.pendingImport.rows.length) return;
    const msgEl = $('eqTtImpMsg');
    const tuId = $('eqTtImpCabSel')?.value || '';
    const mode = $('eqTtImpModeSel')?.value || 'merge';
    if (mode === 'replace_cabinet' && !tuId) {
      if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Chế độ Ghi đè cần chọn 1 Tủ trực / Xe tiêm cụ thể ở ô trên.'; }
      return;
    }
    this.disabled = true; this.textContent = '⏳ Đang nhập...';
    try {
      const res = await apiFetch('POST', 'tt_drug_import', {
        user: loggedUser || '', token: loggedToken || '',
        tu_id: tuId,
        mode,
        rows: JSON.stringify(ttState.pendingImport.rows),
      });
      if (res && res.success) {
        ttState.pendingImport = null;
        $('eqTtImportModal').style.display = 'none';
        showToast('✅ ' + res.message, 'ok', 3400);
        await loadTuTrucData();
        if (typeof checkReminders === 'function') checkReminders(false);
      } else if (msgEl) {
        msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((res && res.message) || 'Nhập Excel thất bại.');
      }
    } finally { this.disabled = false; this.textContent = '💾 Xác nhận nhập lên D1'; }
  });

  // Modal lưu Thuốc / VTYT
  $('eqTtDrugCancel')?.addEventListener('click', () => { $('eqTtDrugModal').style.display = 'none'; });
  $('eqTtDrugSave')?.addEventListener('click', async function () {
    const ten = ($('eqTtDTen')?.value || '').trim();
    const msgEl = $('eqTtDrugMsg');
    if (!ten) { if (msgEl) { msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ Vui lòng nhập tên thuốc / VTYT.'; } return; }
    const cabSel = $('eqTtDCab')?.value || '';
    this.disabled = true;
    try {
      const r = await apiFetch('POST', 'tt_drug_save', {
        user: loggedUser || '', token: loggedToken || '',
        id: $('eqTtDId')?.value || '',
        tu_id: cabSel === '__new__' ? '' : cabSel,
        ten,
        loai_hang: $('eqTtDLoaiHang')?.value || 'Thuốc',
        hoat_chat: ($('eqTtDHoatChat')?.value || '').trim(),
        don_vi: ($('eqTtDDonVi')?.value || '').trim() || 'Ống',
        vi_tri: ($('eqTtDViTri')?.value || '').trim() || 'Tủ trực',
        nhom: $('eqTtDNhom')?.value || 'Thuốc cấp cứu',
        so_lo: ($('eqTtDSoLo')?.value || '').trim(),
        han_dung: ($('eqTtDHanDung')?.value || '').trim(),
        co_so: $('eqTtDCoSo')?.value || '0',
        so_luong: $('eqTtDSoLuong')?.value || '0',
        canh_bao_ngay: $('eqTtDWarn')?.value || '90',
        trang_thai: $('eqTtDTrangThai')?.value || 'Đang dùng',
        ghi_chu: ($('eqTtDGhiChu')?.value || '').trim(),
      });
      if (r && r.success) {
        $('eqTtDrugModal').style.display = 'none';
        showToast('✅ ' + r.message, 'ok', 2800);
        await loadTuTrucData();
        if ($('eqTtCheckModal')?.style.display === 'flex' && ttState.activeCheckCab) {
          await openTuTrucCheckByCode(ttState.activeCheckCab.ma || ttState.activeCheckCab.id);
        }
        if (typeof checkReminders === 'function') checkReminders(false);
      } else if (msgEl) {
        msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((r && r.message) || 'Lưu thất bại.');
      }
    } finally { this.disabled = false; }
  });

  // Modal ghi Sổ Vệ sinh
  $('eqTtVsCancel')?.addEventListener('click', () => { $('eqTtVsModal').style.display = 'none'; });
  $('eqTtVsSave')?.addEventListener('click', async function () {
    const msgEl = $('eqTtVsMsg');
    this.disabled = true;
    try {
      const r = await apiFetch('POST', 'tt_vs_save', {
        user: loggedUser || '', token: loggedToken || '',
        id: $('eqTtVId')?.value || '',
        tu_id: $('eqTtVCab')?.value || '',
        ngay: $('eqTtVNgay')?.value || todayStr(),
        doi_tuong: $('eqTtVDoiTuong')?.value || 'Tủ trực',
        ten_khu_vuc: ($('eqTtVKhuVuc')?.value || '').trim(),
        hang_muc: $('eqTtVHangMuc')?.value || 'Vệ sinh tủ trực',
        ve_sinh_ok: $('eqTtVVsOk')?.checked ? '1' : '0',
        kiem_tra_thuoc_ok: $('eqTtVKtOk')?.checked ? '1' : '0',
        ket_qua: $('eqTtVKetQua')?.value || 'Đạt',
        nguoi_thuc_hien: ($('eqTtVNguoi')?.value || '').trim(),
        ghi_chu: ($('eqTtVGhiChu')?.value || '').trim(),
      });
      if (r && r.success) {
        $('eqTtVsModal').style.display = 'none';
        showToast('✅ ' + r.message, 'ok', 2800);
        ttSetSubTab('logs');
        await loadTuTrucData();
      } else if (msgEl) {
        msgEl.style.color = '#dc2626'; msgEl.textContent = '⚠️ ' + ((r && r.message) || 'Lưu sổ thất bại.');
      }
    } finally { this.disabled = false; }
  });

  $('eqTtDrugsWrap')?.addEventListener('click', async (e) => {
    const ed = e.target.closest('.eq-tt-edit[data-id], .eq-tt-relot[data-id]');
    if (ed) {
      const d = ((ttState.data && ttState.data.drugs) || []).find((x) => x.id === ed.dataset.id);
      if (d) openTtDrugModal(d, ed.classList.contains('eq-tt-relot'));
      return;
    }
    const del = e.target.closest('.eq-tt-del[data-id]');
    if (del) {
      const d = ((ttState.data && ttState.data.drugs) || []).find((x) => x.id === del.dataset.id);
      if (!d || !confirm(`Xóa "${d.ten}" khỏi danh mục Tủ trực / Xe tiêm?`)) return;
      const r = await apiFetch('POST', 'tt_drug_del', { user: loggedUser || '', token: loggedToken || '', id: d.id });
      if (r && r.success) {
        showToast('✅ ' + r.message, 'ok', 2400);
        await loadTuTrucData();
        if (typeof checkReminders === 'function') checkReminders(false);
      }
    }
  });
  $('eqTtLogsWrap')?.addEventListener('click', async (e) => {
    const recv = e.target.closest('.eq-tt-log-recv[data-id]');
    if (recv) {
      const defNm = state.myStaffName || loggedUser || '';
      const nm = prompt('Tên người nhận bàn giao (Tua sau):', defNm);
      if (nm === null) return;
      const note = prompt('Ghi chú nhận bàn giao (có thể bỏ trống):', '') || '';
      const r = await apiFetch('POST', 'tt_vs_receive', { user: loggedUser || '', token: loggedToken || '', id: recv.dataset.id, nguoi_nhan: nm.trim() || defNm, ghi_chu_nhan: note.trim() });
      if (r && r.success) { showToast(r.message, 'ok', 3000); await loadTuTrucData(); }
      else showToast('⚠️ ' + ((r && r.message) || 'Xác nhận nhận thất bại.'), 'err', 3200);
      return;
    }
    const del = e.target.closest('.eq-tt-vs-del[data-id]');
    if (!del) return;
    if (!confirm('Xóa dòng nhật ký vệ sinh / kiểm tra này?')) return;
    const r = await apiFetch('POST', 'tt_vs_del', { user: loggedUser || '', token: loggedToken || '', id: del.dataset.id });
    if (r && r.success) { showToast('✅ ' + r.message, 'ok', 2400); await loadTuTrucData(); }
  });

  // ---- Gợi ý tự động Thuốc & VTYT đã từng nhập (tìm không dấu + tự điền hàm lượng, ĐVT, loại, cơ số) (v97.135) ----
  function ttBuildDrugSuggestions() {
    const raw = [
      ...((ttState.data && Array.isArray(ttState.data.drugs)) ? ttState.data.drugs : []),
      ...(Array.isArray(ttState.activeCheckDrugs) ? ttState.activeCheckDrugs : []),
    ];
    const map = new Map();
    raw.forEach((d) => {
      if (!d || !d.ten) return;
      const ten = String(d.ten).trim();
      const hc = String(d.hoat_chat || '').trim();
      const key = norm(ten) + '|' + norm(hc);
      const prev = map.get(key);
      if (!prev || String(d.cap_nhat || '') >= String(prev.cap_nhat || '')) {
        map.set(key, {
          ten,
          hoat_chat: hc,
          loai_hang: d.loai_hang || 'Thuốc',
          don_vi: d.don_vi || (d.loai_hang === 'VTYT' ? 'Cái' : 'Ống'),
          nhom: d.nhom || (d.loai_hang === 'VTYT' ? 'VTYT (Vật tư y tế)' : 'Thuốc cấp cứu'),
          co_so: Number(d.co_so) || 0,
          canh_bao_ngay: Number(d.canh_bao_ngay) || 90,
          cap_nhat: d.cap_nhat || '',
          _nTen: norm(ten),
          _nAll: norm([ten, hc, d.nhom || ''].join(' ')),
        });
      }
    });
    return [...map.values()].sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
  }

  function bindTtDrugAutocomplete(inputId, listId, onPick) {
    const inp = $(inputId);
    const box = $(listId);
    if (!inp || !box) return;
    let curHits = [];
    let activeIdx = -1;

    const closeBox = () => {
      box.style.display = 'none';
      box.innerHTML = '';
      curHits = [];
      activeIdx = -1;
    };

    const pickItem = (it) => {
      if (!it) return;
      onPick(it);
      closeBox();
    };

    const renderSug = (forceOpen) => {
      const q = norm(inp.value || '');
      const catalog = ttBuildDrugSuggestions();
      if (!catalog.length) { closeBox(); return; }
      if (!q && !forceOpen) { closeBox(); return; }
      const scored = [];
      for (const it of catalog) {
        if (!q) { scored.push({ it, rank: 2 }); continue; }
        if (it._nTen.startsWith(q)) scored.push({ it, rank: 0 });
        else if (it._nTen.includes(q)) scored.push({ it, rank: 1 });
        else if (it._nAll.includes(q)) scored.push({ it, rank: 2 });
      }
      scored.sort((a, b) => (a.rank - b.rank) || a.it.ten.localeCompare(b.it.ten, 'vi'));
      curHits = scored.slice(0, 10).map((x) => x.it);
      if (!curHits.length) { closeBox(); return; }
      activeIdx = 0;
      box.innerHTML = curHits.map((it, idx) => {
        const kCls = it.loai_hang === 'VTYT' ? 'vtyt' : 'thuoc';
        const subParts = [it.hoat_chat, `ĐVT: ${it.don_vi}`, it.co_so > 0 ? `Cơ số: ${it.co_so}` : ''].filter(Boolean).join(' · ');
        return `<div class="eq-tt-ac-item${idx === 0 ? ' on' : ''}" data-ac-i="${idx}">
          <div class="eq-tt-ac-main"><span class="eq-tt-kind ${kCls}">${esc(it.loai_hang)}</span><span>${esc(it.ten)}</span></div>
          ${subParts ? `<div class="eq-tt-ac-sub">${esc(subParts)}</div>` : ''}
        </div>`;
      }).join('');
      box.style.display = 'block';
    };

    inp.addEventListener('input', () => renderSug(false));
    inp.addEventListener('focus', () => { if (String(inp.value || '').trim()) renderSug(true); });
    inp.addEventListener('blur', () => { setTimeout(closeBox, 160); });
    inp.addEventListener('keydown', (e) => {
      if (box.style.display !== 'block' || !curHits.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % curHits.length;
        box.querySelectorAll('.eq-tt-ac-item').forEach((el, i) => el.classList.toggle('on', i === activeIdx));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + curHits.length) % curHits.length;
        box.querySelectorAll('.eq-tt-ac-item').forEach((el, i) => el.classList.toggle('on', i === activeIdx));
      } else if (e.key === 'Enter' && activeIdx >= 0 && curHits[activeIdx]) {
        e.preventDefault();
        pickItem(curHits[activeIdx]);
      } else if (e.key === 'Escape') {
        closeBox();
      }
    });
    box.addEventListener('mousedown', (e) => {
      const el = e.target.closest('.eq-tt-ac-item[data-ac-i]');
      if (!el) return;
      e.preventDefault();
      pickItem(curHits[Number(el.dataset.acI)]);
    });
  }

  bindTtDrugAutocomplete('eqTtQDTen', 'eqTtQDTenAc', (it) => {
    if ($('eqTtQDTen')) $('eqTtQDTen').value = it.ten;
    if ($('eqTtQDHamLuong')) $('eqTtQDHamLuong').value = it.hoat_chat || '';
    if ($('eqTtQDLoai')) $('eqTtQDLoai').value = it.loai_hang || 'Thuốc';
    if ($('eqTtQDDvt')) $('eqTtQDDvt').value = it.don_vi || 'Ống';
    if (it.co_so > 0) {
      if ($('eqTtQDCoSo')) $('eqTtQDCoSo').value = String(it.co_so);
      if ($('eqTtQDSoLuong')) $('eqTtQDSoLuong').value = String(it.co_so);
    }
    $('eqTtQDHanDung')?.focus();
  });

  bindTtDrugAutocomplete('eqTtDTen', 'eqTtDTenAc', (it) => {
    if ($('eqTtDTen')) $('eqTtDTen').value = it.ten;
    if ($('eqTtDHoatChat')) $('eqTtDHoatChat').value = it.hoat_chat || '';
    if ($('eqTtDLoaiHang')) $('eqTtDLoaiHang').value = it.loai_hang || 'Thuốc';
    if ($('eqTtDDonVi')) $('eqTtDDonVi').value = it.don_vi || 'Ống';
    if ($('eqTtDNhom') && [...$('eqTtDNhom').options].some((o) => o.value === it.nhom)) $('eqTtDNhom').value = it.nhom;
    if (it.co_so > 0) {
      if ($('eqTtDCoSo')) $('eqTtDCoSo').value = String(it.co_so);
      if (!$('eqTtDId')?.value && $('eqTtDSoLuong')) $('eqTtDSoLuong').value = String(it.co_so);
    }
    if (it.canh_bao_ngay && $('eqTtDWarn')) $('eqTtDWarn').value = String(it.canh_bao_ngay);
    $('eqTtDHanDung')?.focus();
  });

})();
