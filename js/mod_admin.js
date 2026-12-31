// ===== MODULE QUẢN TRỊ: TÀI KHOẢN · THỐNG KÊ D1 · DANH MỤC (KÝ HIỆU, NGÀY LỄ, DƯ THÁNG TRƯỚC) =====
// ================= QUẢN LÝ TÀI KHOẢN (QuanLyTaiKhoan.gs) =================
(function () {
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const normKey = s => norm(s).replace(/\s+/g, '');
    const say = (t, ok) => { const m = $('adminMsg'); if (m) { m.textContent = t || ''; m.style.color = ok ? '#16a34a' : '#dc2626'; } };
    let list = [], me = '', staff = [], lastBulkCreated = [], knownZaloChats = [];
    const QUYEN_BASIC = [
        ['cham_cong', '✍️ Chấm công'], ['giao_ban', '📋 Giao ban'], ['chot_thang', '🔒 Chốt tháng'],
        ['xem_cong_thang', '📅 Xem công tháng'], ['in_bao_cong', '🖨️ In báo công'], ['lich_truc', '📅 Lịch trực'], ['doi_truc', '🔄 Đổi trực'],
        ['xem_phan_giuong', '🛏️ Xem P.giường'], ['xem_may_moc', '🩺 Xem/VS Máy'],
        ['xuat_truc', '🏥 Xuất trực'], ['xuat_thang', '📅 Xuất tháng'], ['bao_cao', '📊 Báo cáo'],
        ['nhat_ky', '📜 Nhật ký'], ['giay_phep', '📝 Giấy phép'], ['cong_cu_dd', '🧮 Tính toán·Tra cứu'], ['van_ban', '📄 Danh mục văn bản'],
    ];
    const QUYEN_ADMIN = [
        ['tk_trung_gian', '👁️ TK trung gian'], ['dashboard', '📊 Dashboard tổng quan'], ['bao_cao_benh', '🦠 BC Bệnh (TT 54)'], ['xem_thu_chi', '💰 Xem Thu chi'], ['thu_chi', '💰 Sửa Thu chi'],
        ['xem_bb_hop', '📑 Xem BB họp'], ['bb_hop', '📑 Lập/Sửa BB họp'], ['duyet_doi_truc', '✅ Duyệt đổi trực'], ['gui_lich_bot', '🤖 Gửi lịch tuần (Bot)'],
        ['phan_giuong', '🛏️ Sửa P.giường'], ['may_moc', '🩺 QL Máy móc'],
        ['thong_bao', '📢 Thông báo'], ['phep', '🏖️ Phép năm/Duyệt'], ['nhan_vien', '👥 Nhân viên'],
        ['danh_muc', '🏷️ Danh mục'], ['cai_dat', '⚙️ Cài đặt'], ['sao_luu', '💾 Sao lưu D1'],
    ];
    const QUYEN = [...QUYEN_BASIC, ...QUYEN_ADMIN];

    // Tự sinh tên đăng nhập từ họ tên tiếng Việt:
    //  - short: TRƯƠNG MINH HUY -> huytm
    //  - full : TRƯƠNG MINH HUY -> truongminhhuy
    //  - dot  : TRƯƠNG MINH HUY -> huy.tm
    function makeBaseUsername(fullName, pattern) {
        const words = norm(fullName).split(' ').filter(Boolean);
        if (!words.length) return 'nv01';
        const last = words[words.length - 1];
        const initials = words.slice(0, -1).map(w => w[0]).join('');
        let base = '';
        if (pattern === 'full') base = words.join('');
        else if (pattern === 'dot') base = initials ? (last + '.' + initials) : last;
        else base = last + initials;
        base = base.replace(/[^a-z0-9._-]/g, '').slice(0, 26);
        if (base.length < 3) base = (words.join('').replace(/[^a-z0-9]/g, '') + '01').slice(0, Math.max(3, Math.min(26, words.join('').length + 2)));
        if (base.length < 3) base = (base + '000').slice(0, 3);
        return base;
    }
    function makeUniqueUsername(fullName, pattern, usedSet) {
        const base = makeBaseUsername(fullName, pattern);
        let cand = base, n = 2;
        while (usedSet.has(cand.toLowerCase())) {
            const suf = String(n++);
            cand = base.slice(0, 30 - suf.length) + suf;
        }
        usedSet.add(cand.toLowerCase());
        return cand;
    }
    function assignedMap() {
        const m = {};
        list.forEach(a => { if (a.nhanVien) m[normKey(a.nhanVien)] = a.user; });
        return m;
    }

    function nvOptions(cur) {
        const names = staff.map(x => x.ten); if (cur && !names.includes(cur)) names.unshift(cur);
        const used = new Set(list.map(a => a.nhanVien).filter(Boolean));
        return '<option value="">— chưa gán —</option>' + names.map(n => {
            const x = staff.find(y => y.ten === n);
            return `<option value="${esc(n)}" ${n === cur ? 'selected' : ''}>${esc(n)}${x && x.cd ? ' — ' + esc(x.cd) : ''}${used.has(n) && n !== cur ? ' (đã gán)' : ''}</option>`;
        }).join('');
    }
    function fillNewAccStaff() {
        const sel = $('newAccStaff'); if (!sel) return;
        const cur = sel.value, byNv = assignedMap();
        const free = staff.filter(x => !byNv[normKey(x.ten)]);
        const taken = staff.filter(x => !!byNv[normKey(x.ten)]);
        let h = '<option value="">— Chọn nhân viên trong khoa để gán (tùy chọn) —</option>';
        if (free.length) {
            h += '<optgroup label="Chưa có tài khoản (' + free.length + ')">' + free.map(x => `<option value="${esc(x.ten)}">${esc(x.ten)}${x.cd ? ' — ' + esc(x.cd) : ''}</option>`).join('') + '</optgroup>';
        }
        if (taken.length) {
            h += '<optgroup label="Đã có tài khoản (' + taken.length + ')">' + taken.map(x => `<option value="${esc(x.ten)}" disabled>${esc(x.ten)}${x.cd ? ' — ' + esc(x.cd) : ''} (TK: ${esc(byNv[normKey(x.ten)])})</option>`).join('') + '</optgroup>';
        }
        sel.innerHTML = h;
        if (cur && free.some(x => x.ten === cur)) sel.value = cur;
        const badge = $('accMissingBadge');
        if (badge) badge.textContent = staff.length ? `· Chưa có TK: ${free.length}/${staff.length} NV` : '';
    }
    function zaloOwnerByCid() {
        const m = {};
        list.forEach(a => { if (a.zaloChatId) m[String(a.zaloChatId).trim()] = a.user; });
        return m;
    }
    function zaloPickOptions(curCid, curUser) {
        const owners = zaloOwnerByCid();
        const priv = (knownZaloChats || []).filter(x => x && x.chatId && x.type !== 'GROUP');
        const grps = (knownZaloChats || []).filter(x => x && x.chatId && x.type === 'GROUP');
        const fmtOpt = (ch) => {
            const own = owners[ch.chatId];
            const tag = own && own !== curUser ? ` (đã gán: ${own})` : (own === curUser ? ' ✓' : '');
            const lbl = (ch.title && ch.title !== ch.chatId) ? `${ch.title} · ${ch.chatId}` : ch.chatId;
            return `<option value="${esc(ch.chatId)}"${ch.chatId === curCid ? ' selected' : ''}>${esc(lbl)}${esc(tag)}</option>`;
        };
        let h = '<option value="">— Chọn từ DS đã nhắn Bot —</option>';
        if (priv.length) h += `<optgroup label="👤 Cá nhân đã nhắn Bot (${priv.length})">${priv.map(fmtOpt).join('')}</optgroup>`;
        if (grps.length) h += `<optgroup label="👥 Nhóm đã nhắn Bot (${grps.length})">${grps.map(fmtOpt).join('')}</optgroup>`;
        if (!priv.length && !grps.length) h += '<option value="" disabled>Chưa có ai nhắn cho Bot (nhắn /id cho Bot trước)</option>';
        return h;
    }
    function fillNewAccZaloPick() {
        const sel = $('newAccZaloPick'); if (!sel) return;
        sel.innerHTML = zaloPickOptions('', '');
    }
    $('newAccZaloPick')?.addEventListener('change', function () {
        if (!this.value) return;
        const inp = $('newAccZalo');
        if (inp) inp.value = this.value;
    });
    $('newAccStaff')?.addEventListener('change', function () {
        if (!this.value) return;
        const uEl = $('newAccUser');
        if (uEl && !uEl.value.trim()) {
            const used = new Set(list.map(a => a.user.toLowerCase()));
            uEl.value = makeUniqueUsername(this.value, 'short', used);
        }
    });

    function draw() {
        const box = $('accListBox'); if (!box) return;
        const q = norm($('accSearch')?.value || ''), flt = $('accFilter')?.value || 'all';
        const filtered = list.map((a, i) => ({ a, i })).filter(({ a }) => {
            if (flt === 'unassigned' && a.nhanVien) return false;
            if (flt === 'assigned' && !a.nhanVien) return false;
            if (flt === 'has_zalo' && !a.zaloChatId) return false;
            if (flt === 'no_zalo' && a.zaloChatId) return false;
            if (q && !norm(a.user + ' ' + (a.nhanVien || '') + ' ' + (a.zaloChatId || '') + ' ' + (a.zaloTitle || '')).includes(q)) return false;
            return true;
        });
        box.innerHTML = filtered.map(({ a, i }) => {
            const self = a.user === me, has = k => (a.xepLich || '').split(',').includes(k);
            return `<div class="acc-card" data-i="${i}" style="background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:8px; margin-bottom:6px;">
              <div style="font-weight:800; font-size:0.85rem;">${esc(a.user)}${self ? ' <span style="color:#16a34a; font-weight:700;">(bạn)</span>' : ''}${a.hetHanQua ? ' <span style="color:#dc2626; font-size:0.7rem;">⛔ hết hạn</span>' : ''}</div>
              <div style="display:flex; gap:6px; margin:6px 0; flex-wrap:wrap; align-items:center;">
                <select class="acc-role emp-in" style="flex:1 1 110px; margin:0;" ${self ? 'disabled title="Không tự đổi quyền của mình"' : ''}>
                  <option value="nhanvien" ${a.role === 'nhanvien' ? 'selected' : ''}>👤 Nhân viên</option><option value="admin" ${a.role === 'admin' ? 'selected' : ''}>👑 Admin</option></select>
                <label style="font-size:0.7rem; color:#475569; flex:1 1 130px;">Hết hạn (trống = không giới hạn)
                  <input type="date" class="acc-exp emp-in" value="${esc(a.hetHan)}" style="margin:0;" ${self ? 'disabled' : ''}></label>
              </div>
              <div style="font-size:0.75rem; margin-bottom:6px;"><b>Gán nhân viên:</b>
                <select class="acc-nv emp-in" style="margin:4px 0 0; width:100%;">${nvOptions(a.nhanVien || '')}</select></div>
              <div style="font-size:0.74rem; margin-bottom:6px; padding:5px 7px; background:#f0f9ff; border:1px solid #bae6fd; border-radius:6px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:5px; flex-wrap:wrap; margin-bottom:4px;">
                  <b style="color:#0369a1;">📨 Chat ID Zalo cá nhân:</b>
                  <span style="display:inline-flex; align-items:center; gap:5px;">
                    <span class="acc-zalo-st" style="font-size:0.67rem; font-weight:800; color:${a.zaloChatId ? '#15803d' : '#64748b'};">${a.zaloChatId ? '🟢 Đã gán' : '⚪ Chưa gán'}</span>
                    <button type="button" data-act="test_zalo" style="border:1px solid #0284c7; background:#fff; color:#0369a1; border-radius:5px; padding:1px 7px; font-size:0.67rem; font-weight:800; cursor:pointer;" title="Gửi 1 tin nhắn thử tới Chat ID Zalo đang nhập để kiểm tra">📨 Gửi thử</button>
                  </span>
                </div>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                  <input type="text" class="acc-zalo emp-in" value="${esc(a.zaloChatId || '')}" placeholder="Dán Chat ID Zalo (để trống = gỡ liên kết)" autocomplete="off" style="flex:1 1 150px; margin:0; padding:3px 7px; font-size:0.74rem !important; font-family:ui-monospace,Consolas,monospace;">
                  <select class="acc-zalo-pick emp-in" style="flex:1 1 140px; margin:0; padding:3px 6px; font-size:0.72rem !important;" title="Chọn nhanh Chat ID từ những người đã nhắn cho Bot Zalo">${zaloPickOptions(a.zaloChatId || '', a.user)}</select>
                </div>
              </div>
              <div class="acc-admin-note" style="${a.role === 'admin' ? '' : 'display:none; '}font-size:0.74rem; margin-bottom:6px; background:#fefce8; border:1px solid #fde047; color:#854d0e; border-radius:6px; padding:5px 7px; font-weight:700;">👑 Admin mặc định có toàn bộ tất cả các quyền (25 quyền nút chức năng &amp; quản trị + Xếp lịch BS &amp; ĐD + Quản lý tài khoản)</div>
              <div class="acc-nv-perms" style="${a.role === 'admin' ? 'display:none; ' : ''}">
                <div style="font-size:0.73rem; margin-bottom:5px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:5px 6px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:4px;">
                    <b style="color:#334155;">Nút chức năng &amp; cơ bản:</b>
                    <span style="display:inline-flex; gap:3px; flex-wrap:wrap;">
                      <button type="button" data-qpreset="min" style="border:1px solid #cbd5e1; background:#fff; color:#475569; border-radius:4px; padding:1px 5px; font-size:0.65rem; font-weight:700; cursor:pointer;">Tối giản</button>
                      <button type="button" data-qpreset="basic" style="border:1px solid #a7f3d0; background:#ecfdf5; color:#047857; border-radius:4px; padding:1px 5px; font-size:0.65rem; font-weight:700; cursor:pointer;">Cơ bản</button>
                      <button type="button" data-qpreset="all" style="border:1px solid #93c5fd; background:#eff6ff; color:#1d4ed8; border-radius:4px; padding:1px 5px; font-size:0.65rem; font-weight:700; cursor:pointer;">Chọn hết</button>
                      <button type="button" data-qpreset="none" style="border:1px solid #fecaca; background:#fef2f2; color:#b91c1c; border-radius:4px; padding:1px 5px; font-size:0.65rem; font-weight:700; cursor:pointer;">Bỏ hết</button>
                    </span>
                  </div>
                  <div style="display:flex; flex-wrap:wrap; gap:3px 8px; margin-bottom:5px;">${QUYEN_BASIC.map(([k, lb]) => `<label style="white-space:nowrap; cursor:pointer;"><input type="checkbox" class="acc-q" data-q="${k}" ${a.role === 'admin' || (a.quyen || '').split(',').includes(k) ? 'checked' : ''}> ${lb}</label>`).join('')}</div>
                  <div style="border-top:1px dashed #cbd5e1; padding-top:4px; margin-top:2px;">
                    <b style="color:#0f766e; display:block; margin-bottom:3px;">Ủy quyền quản trị:</b>
                    <div style="display:flex; flex-wrap:wrap; gap:3px 8px;">${QUYEN_ADMIN.map(([k, lb]) => `<label style="white-space:nowrap; cursor:pointer;"><input type="checkbox" class="acc-q" data-q="${k}" ${a.role !== 'admin' && (a.quyen || '').split(',').includes(k) ? 'checked' : ''}> ${lb}</label>`).join('')}</div>
                  </div>
                </div>
                <div style="font-size:0.74rem; margin-bottom:6px;"><b>Quyền xếp lịch trực:</b>
                  <label style="margin-left:6px; cursor:pointer;"><input type="checkbox" class="acc-bs" ${a.role !== 'admin' && has('BS') ? 'checked' : ''}> Bác sĩ</label>
                  <label style="margin-left:6px; cursor:pointer;"><input type="checkbox" class="acc-dd" ${a.role !== 'admin' && has('DD') ? 'checked' : ''}> Điều dưỡng</label></div>
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.73rem; margin-bottom:6px; padding:4px 7px; background:#fffbeb; border:1px solid #fde68a; border-radius:6px;">
                  <b style="color:#92400e;">➕ Cấp thêm lượt sửa (sau 3 lượt chung):</b>
                  <input type="number" class="acc-ebonus" min="0" max="99" step="1" placeholder="0" value="${a.editBonus ? a.editBonus : ''}" title="Nhập số lượt cấp thêm sau khi cả khoa dùng hết 3 lượt chung (0 hoặc để trống = không cấp thêm)" style="width:52px; padding:2px 5px; border:1px solid #fbbf24; border-radius:5px; font-size:0.75rem; font-weight:800; text-align:center;">
                  <span style="color:#78350f; font-size:0.69rem;">(tổng 3+${a.editBonus || 0}=<b>${a.editTotalMax || 3}</b> · riêng <b>${a.editExtraUsed || 0}/${a.editBonus || 0}</b>)</span>
                  ${(a.editBonus > 0 || a.editExtraUsed > 0) ? '<button type="button" data-act="reset_edit" style="margin-left:auto; border:1px solid #f59e0b; background:#fff; color:#b45309; border-radius:5px; padding:2px 7px; font-size:0.69rem; font-weight:800; cursor:pointer;" title="Đặt lại lượt sửa cấp thêm riêng của tài khoản này về 0">↺ Reset riêng</button>' : ''}
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" data-act="save" class="btn btn-green" style="flex:1; padding:4px; font-size:0.75rem; background:#7c3aed;">💾 Lưu</button>
                <button type="button" data-act="pw" class="btn btn-green" style="flex:1; padding:4px; font-size:0.75rem; background:#d97706;" ${self ? 'disabled' : ''}>🔑 Đặt lại MK</button>
                <button type="button" data-act="del" class="btn btn-green" style="flex:1; padding:4px; font-size:0.75rem; background:#dc2626;" ${self ? 'disabled' : ''}>🗑️ Xóa</button>
              </div></div>`;
        }).join('') || '<div style="color:#64748b; font-size:0.8rem; text-align:center; padding:12px;">Không có tài khoản nào khớp bộ lọc.</div>';
    }
    $('accSearch')?.addEventListener('input', draw);
    $('accFilter')?.addEventListener('change', draw);

    function collect(card, a) {
        const role = card.querySelector('.acc-role').value;
        const bsEl = card.querySelector('.acc-bs'), ddEl = card.querySelector('.acc-dd');
        const xl = role === 'admin' ? 'BS,DD' : [(bsEl && bsEl.checked) ? 'BS' : '', (ddEl && ddEl.checked) ? 'DD' : ''].filter(Boolean).join(',');
        const elIn = card.querySelector('.acc-ebonus');
        const editBonus = role === 'admin' ? '' : (elIn ? String(elIn.value || '').trim() : '');
        const zIn = card.querySelector('.acc-zalo');
        const zaloChatId = zIn ? String(zIn.value || '').trim() : '';
        const o = { target: a.user, role, hetHan: card.querySelector('.acc-exp').value || '', xeplich: xl, nhanvien: card.querySelector('.acc-nv').value, editBonus, zaloChatId };
        if (role === 'admin') o.quyen = QUYEN.map(x => x[0]).join(',');
        else if (card.querySelector('.acc-q')) o.quyen = [...card.querySelectorAll('.acc-q:checked')].map(x => x.dataset.q).join(',');
        else o.quyen = QUYEN_BASIC.map(x => x[0]).join(',');
        return o;
    }
    function markDirty(card, on) { card.dataset.dirty = on ? '1' : ''; card.style.borderColor = on ? '#f59e0b' : '#e2e8f0'; card.style.background = on ? '#fffbeb' : '#fff'; updAll(); }
    function updAll() {
        const n = document.querySelectorAll('#accListBox .acc-card[data-dirty="1"]').length, b = $('btnAccSaveAll');
        if (b) { b.style.display = n ? '' : 'none'; b.textContent = '💾 Lưu tất cả (' + n + ')'; }
    }
    $('accListBox')?.addEventListener('input', e => { const c = e.target.closest('.acc-card'); if (c) markDirty(c, true); });
    $('accListBox')?.addEventListener('change', e => {
        const c = e.target.closest('.acc-card'); if (!c) return;
        if (e.target.classList.contains('acc-role')) {
            const isAdm = e.target.value === 'admin';
            const an = c.querySelector('.acc-admin-note'), np = c.querySelector('.acc-nv-perms');
            if (an) an.style.display = isAdm ? '' : 'none';
            if (np) np.style.display = isAdm ? 'none' : '';
        }
        if (e.target.classList.contains('acc-zalo-pick')) {
            const val = String(e.target.value || '').trim();
            const zIn = c.querySelector('.acc-zalo');
            if (val && zIn) {
                zIn.value = val;
                const st = c.querySelector('.acc-zalo-st');
                if (st) { st.textContent = '🟡 Chưa lưu'; st.style.color = '#b45309'; }
            }
        }
        markDirty(c, true);
    });
    $('btnAccSaveAll')?.addEventListener('click', async function () {
        const cards = [...document.querySelectorAll('#accListBox .acc-card[data-dirty="1"]')]; if (!cards.length) return;
        const items = cards.map(c => collect(c, list[+c.dataset.i]));
        this.disabled = true; const old = this.textContent; this.textContent = '⏳ Đang lưu…';
        const r = await apiFetch('POST', 'acc_update_all', { user: loggedUser, token: loggedToken, items: JSON.stringify(items) });
        this.disabled = false; this.textContent = old;
        say((r && r.message) || 'Không có phản hồi', r && r.success);
        load();
    });

    async function load() {
        const box = $('accListBox'); if (!box || typeof isAdminActive !== 'function' || !isAdminActive()) return;
        box.innerHTML = '<div style="text-align:center; color:#64748b; padding:8px;">Đang tải…</div>';
        const curDayRef = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : '';
        const r = await apiFetch('POST', 'acc_list', { user: loggedUser, token: loggedToken, ngay: curDayRef });
        if (!r || !r.success) {
            const m = (r && r.message) || 'Không tải được danh sách tài khoản.';
            const hint = /không tìm thấy hành động/i.test(m) ? '<br>Máy chủ chưa có chức năng này. Hãy cập nhật lại bản Cloudflare Worker mới nhất.' : '';
            box.innerHTML = '<div style="color:#dc2626; font-size:0.78rem; padding:8px; line-height:1.5;">⚠️ ' + esc(m) + hint + '</div>'; say(m); return;
        }
        list = r.accounts || []; me = r.me || loggedUser; knownZaloChats = Array.isArray(r.knownZaloChats) ? r.knownZaloChats : [];
        const shBar = $('accSharedEditBar'), shTxt = $('accSharedEditTxt');
        if (shBar && shTxt) {
            const dLbl = r.editLimitDay ? r.editLimitDay.split('-').reverse().join('/') : '';
            const sUsed = Number(r.sharedEditUsed || 0), sMax = Number(r.sharedEditLimit || 3);
            shBar.style.display = 'flex';
            shBar.style.background = sUsed >= sMax ? '#fef2f2' : '#eff6ff';
            shBar.style.borderColor = sUsed >= sMax ? '#fca5a5' : '#93c5fd';
            shBar.style.color = sUsed >= sMax ? '#991b1b' : '#1e3a8a';
            shTxt.innerHTML = `🔒 Lượt sửa báo công <b>chung cả khoa</b> (${esc(dLbl)}): <b>${sUsed}/${sMax}</b>${sUsed >= sMax ? ' · Đã hết lượt chung' : ''}`;
        }
        try {
            const rs = await apiFetch('POST', 'acc_staff', { user: loggedUser, token: loggedToken, ngay: (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : '' });
            staff = (rs && rs.success && rs.staff) || [];
        } catch (e) { staff = []; }
        fillNewAccStaff(); fillNewAccZaloPick();
        draw(); updAll();
    }

    $('accListBox')?.addEventListener('click', async e => {
        const qp = e.target.closest('button[data-qpreset]');
        if (qp) {
            const card = qp.closest('.acc-card'); if (!card) return;
            const mode = qp.dataset.qpreset;
            const basicSet = new Set(QUYEN_BASIC.map(x => x[0]));
            const minSet = new Set(MIN_QUYEN_KEYS);
            card.querySelectorAll('.acc-q').forEach(cb => {
                if (mode === 'all') cb.checked = true;
                else if (mode === 'none') cb.checked = false;
                else if (mode === 'min') cb.checked = minSet.has(cb.dataset.q);
                else cb.checked = basicSet.has(cb.dataset.q);
            });
            card.querySelectorAll('.acc-bs, .acc-dd').forEach(cb => { cb.checked = (mode === 'all'); });
            markDirty(card, true);
            return;
        }
        const btn = e.target.closest('button[data-act]'); if (!btn) return;
        const card = btn.closest('.acc-card'), a = list[+card.dataset.i]; if (!a) return;
        const act = btn.dataset.act; let r;
        if (act === 'save') {
            const o = collect(card, a);
            r = await apiFetch('POST', 'acc_update', { user: loggedUser, token: loggedToken, target: o.target, role: o.role, hetHan: o.hetHan, xeplich: o.xeplich, nhanvien: o.nhanvien, quyen: o.quyen, editBonus: o.editBonus, zaloChatId: o.zaloChatId });
        } else if (act === 'test_zalo') {
            const cid = String(card.querySelector('.acc-zalo')?.value || '').trim();
            if (!cid) { say('⚠️ Chưa nhập Chat ID Zalo cho tài khoản "' + a.user + '".'); return; }
            btn.disabled = true; const oldB = btn.textContent; btn.textContent = '⏳…';
            try {
                r = await apiFetch('POST', 'zalo_test_send', { user: loggedUser, token: loggedToken, chatId: cid, template: 'test' });
                say((r && r.message) || 'Không có phản hồi', r && r.success);
            } finally { btn.disabled = false; btn.textContent = oldB; }
            return;
        } else if (act === 'pw') {
            const np = prompt('Mật khẩu mới cho "' + a.user + '" (tối thiểu 6 ký tự):'); if (np === null) return;
            if (np.length < 6) { say('Mật khẩu mới tối thiểu 6 ký tự.'); return; }
            r = await apiFetch('POST', 'acc_reset_pw', { user: loggedUser, token: loggedToken, target: a.user, newPw: np });
        } else if (act === 'reset_edit') {
            const targetDay = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : todayStr();
            r = await apiFetch('POST', 'acc_reset_edit_limit', { user: loggedUser, token: loggedToken, scope: 'user', target: a.user, ngay: targetDay });
        } else if (act === 'del') {
            if (!confirm('Xóa tài khoản "' + a.user + '"? Không hoàn tác được.')) return;
            r = await apiFetch('POST', 'acc_delete', { user: loggedUser, token: loggedToken, target: a.user });
        }
        say((r && r.message) || 'Không có phản hồi', r && r.success);
        if (r && r.success) {
            const others = [...document.querySelectorAll('#accListBox .acc-card[data-dirty="1"]')].filter(c => c !== card).length;
            if (act === 'save' && others) { const o = collect(card, a); Object.assign(a, { role: o.role, hetHan: o.hetHan, xepLich: o.xeplich, nhanVien: o.nhanvien, quyen: o.quyen, zaloChatId: o.zaloChatId, editBonus: Math.max(0, parseInt(o.editBonus, 10) || 0), editTotalMax: 3 + Math.max(0, parseInt(o.editBonus, 10) || 0) }); const zst = card.querySelector('.acc-zalo-st'); if (zst) { zst.textContent = o.zaloChatId ? '🟢 Đã gán' : '⚪ Chưa gán'; zst.style.color = o.zaloChatId ? '#15803d' : '#64748b'; } markDirty(card, false); fillNewAccStaff(); fillNewAccZaloPick(); }
            else load();
        }
    });
    $('btnAccReload')?.addEventListener('click', load);
    $('btnResetSharedEdit')?.addEventListener('click', async function () {
        const targetDay = (typeof ngayInput !== 'undefined' && ngayInput && ngayInput.value) ? ngayInput.value : todayStr();
        this.disabled = true;
        const r = await apiFetch('POST', 'acc_reset_edit_limit', { user: loggedUser, token: loggedToken, scope: 'shared', ngay: targetDay });
        this.disabled = false;
        say((r && r.message) || 'Không có phản hồi', r && r.success);
        if (r && r.success) load();
    });
    window.accLoad = load;   // showAdminTab('acc') gọi hàm này mỗi lần mở tab

    // ================= TẠO TÀI KHOẢN HÀNG LOẠT TỪ DANH SÁCH NHÂN VIÊN TRONG KHOA =================
    function baSay(t, ok) { const m = $('baMsg'); if (m) { m.textContent = t || ''; m.style.color = ok ? '#16a34a' : '#dc2626'; } }
    function baValidate() {
        const existUsers = new Set(list.map(a => a.user.toLowerCase()));
        const seenInBulk = new Set();
        let picked = 0, bad = 0;
        document.querySelectorAll('#baTbody tr[data-ten]').forEach(tr => {
            const chk = tr.querySelector('.ba-chk');
            if (!chk || chk.disabled) return;
            const on = chk.checked;
            tr.classList.toggle('ba-picked', on);
            const uIn = tr.querySelector('.ba-user'), pIn = tr.querySelector('.ba-pw');
            uIn.classList.remove('ba-err'); pIn.classList.remove('ba-err');
            uIn.title = ''; pIn.title = '';
            if (!on) return;
            picked++;
            const u = uIn.value.trim(), ul = u.toLowerCase(), pw = pIn.value.trim();
            if (!/^[A-Za-z0-9._-]{3,30}$/.test(u)) { uIn.classList.add('ba-err'); uIn.title = 'Tên đăng nhập 3-30 ký tự, không dấu, không khoảng trắng'; bad++; }
            else if (existUsers.has(ul)) { uIn.classList.add('ba-err'); uIn.title = 'Tên đăng nhập đã tồn tại trong hệ thống'; bad++; }
            else if (seenInBulk.has(ul)) { uIn.classList.add('ba-err'); uIn.title = 'Trùng tên đăng nhập với dòng khác ở trên'; bad++; }
            else seenInBulk.add(ul);
            if (pw.length < 6) { pIn.classList.add('ba-err'); pIn.title = 'Mật khẩu tối thiểu 6 ký tự'; bad++; }
        });
        const info = $('baPickedInfo'), btn = $('btnDoBulkAcc');
        if (info) info.textContent = picked ? `Đã chọn ${picked} nhân viên` + (bad ? ` · ⚠️ ${bad} ô lỗi` : '') : 'Chưa chọn nhân viên nào';
        if (btn) {
            btn.disabled = picked === 0 || bad > 0;
            btn.textContent = picked ? `⚡ Tạo ${picked} tài khoản & Gán NV` : '⚡ Tạo tài khoản hàng loạt';
        }
        return { picked, bad };
    }

    function renderBulkTable(keepSelection) {
        const tb = $('baTbody'); if (!tb) return;
        const onlyUn = $('baOnlyUnassigned')?.checked !== false;
        const pattern = $('baPattern')?.value || 'short';
        const defPw = ($('baDefPw')?.value || '123456').trim() || '123456';
        const byNv = assignedMap();
        const usedUsers = new Set(list.map(a => a.user.toLowerCase()));
        const prevMap = {};
        if (keepSelection) {
            tb.querySelectorAll('tr[data-ten]').forEach(tr => {
                const chk = tr.querySelector('.ba-chk');
                if (chk && !chk.disabled) prevMap[tr.dataset.ten] = { checked: chk.checked, user: tr.querySelector('.ba-user').value, pw: tr.querySelector('.ba-pw').value, role: tr.querySelector('.ba-role').value };
            });
        }
        const freeCount = staff.filter(s => !byNv[normKey(s.ten)]).length;
        if ($('baSummary')) $('baSummary').textContent = `Chưa có TK: ${freeCount} / ${staff.length} NV`;

        const rows = staff.filter(s => !onlyUn || !byNv[normKey(s.ten)]);
        if (!rows.length) {
            tb.innerHTML = `<tr><td colspan="5" style="padding:20px; color:#16a34a; font-weight:700;">${staff.length ? '✅ Tất cả nhân viên trong khoa đều đã được gán tài khoản!' : '⚠️ Chưa đọc được danh sách nhân viên trong khoa.'}</td></tr>`;
            baValidate();
            return;
        }
        tb.innerHTML = rows.map(s => {
            const existTk = byNv[normKey(s.ten)] || '';
            const grp = typeof roleGroupOf === 'function' ? roleGroupOf(s.cd) : '';
            if (existTk) {
                return `<tr class="ba-has" data-ten="${esc(s.ten)}" data-cd="${esc(s.cd || '')}" data-grp="${esc(grp)}">
                  <td><input type="checkbox" class="ba-chk" disabled></td>
                  <td style="text-align:left;"><b>${esc(s.ten)}</b>${s.cd ? ` <span style="color:#64748b; font-size:0.72rem;">(${esc(s.cd)})</span>` : ''}</td>
                  <td colspan="3"><span class="ba-badge-ok">✅ Đã gán cho tài khoản: ${esc(existTk)}</span></td>
                </tr>`;
            }
            const prev = prevMap[s.ten];
            const uVal = (keepSelection && prev) ? prev.user : makeUniqueUsername(s.ten, pattern, usedUsers);
            const pVal = (keepSelection && prev) ? prev.pw : defPw;
            const rVal = (keepSelection && prev) ? prev.role : 'nhanvien';
            const checked = (keepSelection && prev) ? prev.checked : true;
            return `<tr data-ten="${esc(s.ten)}" data-cd="${esc(s.cd || '')}" data-grp="${esc(grp)}">
              <td><input type="checkbox" class="ba-chk" ${checked ? 'checked' : ''}></td>
              <td style="text-align:left;"><b>${esc(s.ten)}</b>${s.cd ? ` <span style="color:#64748b; font-size:0.72rem;">(${esc(s.cd)})</span>` : ''}</td>
              <td><input type="text" class="ba-in ba-user" value="${esc(uVal)}" autocomplete="off" autocapitalize="off"></td>
              <td><input type="text" class="ba-in ba-pw" value="${esc(pVal)}" autocomplete="off"></td>
              <td><select class="ba-in ba-role"><option value="nhanvien" ${rVal === 'nhanvien' ? 'selected' : ''}>Nhân viên</option><option value="admin" ${rVal === 'admin' ? 'selected' : ''}>Admin</option></select></td>
            </tr>`;
        }).join('');
        baValidate();
    }

    async function openBulkAccModal() {
        if (!isAdminActive()) return;
        $('baResultBox').style.display = 'none';
        baSay('', true);
        $('bulkAccModal').style.display = 'flex';
        if (!staff.length || !list.length) {
            $('baTbody').innerHTML = '<tr><td colspan="5" style="padding:20px; color:#64748b;">⏳ Đang tải danh sách nhân viên &amp; tài khoản…</td></tr>';
            await load();
        }
        renderBulkTable(false);
    }

    $('btnOpenBulkAcc')?.addEventListener('click', openBulkAccModal);
    $('btnOpenBulkAccTop')?.addEventListener('click', openBulkAccModal);
    $('btnCloseBulkAcc')?.addEventListener('click', () => { $('bulkAccModal').style.display = 'none'; });
    $('baOnlyUnassigned')?.addEventListener('change', () => renderBulkTable(true));
    $('baPattern')?.addEventListener('change', () => renderBulkTable(false));
    $('baApplyPw')?.addEventListener('click', () => {
        const pw = ($('baDefPw').value || '').trim();
        if (pw.length < 6) { baSay('⚠️ Mật khẩu mặc định phải tối thiểu 6 ký tự.', false); return; }
        document.querySelectorAll('#baTbody .ba-pw').forEach(inp => { inp.value = pw; });
        baSay('✅ Đã áp dụng mật khẩu mặc định cho tất cả dòng.', true);
        baValidate();
    });
    function baSelectBy(fn) {
        document.querySelectorAll('#baTbody tr[data-ten]').forEach(tr => {
            const chk = tr.querySelector('.ba-chk');
            if (chk && !chk.disabled) chk.checked = !!fn(tr);
        });
        baValidate();
    }
    $('baSelAll')?.addEventListener('click', () => baSelectBy(() => true));
    $('baSelNone')?.addEventListener('click', () => baSelectBy(() => false));
    const baSetPermPreset = (mode) => {
        const basicSet = new Set(QUYEN_BASIC.map(x => x[0]));
        const minSet = new Set(MIN_QUYEN_KEYS);
        document.querySelectorAll('#bulkAccModal .ba-q').forEach(cb => {
            if (mode === 'all') cb.checked = true;
            else if (mode === 'none') cb.checked = false;
            else if (mode === 'min') cb.checked = minSet.has(cb.dataset.q);
            else cb.checked = basicSet.has(cb.dataset.q);
        });
        if ($('baXlBs')) $('baXlBs').checked = (mode === 'all');
        if ($('baXlDd')) $('baXlDd').checked = (mode === 'all');
    };
    $('baPresetMin')?.addEventListener('click', () => baSetPermPreset('min'));
    $('baPresetBasic')?.addEventListener('click', () => baSetPermPreset('basic'));
    $('baPresetAll')?.addEventListener('click', () => baSetPermPreset('all'));
    $('baPresetNone')?.addEventListener('click', () => baSetPermPreset('none'));
    $('baSelBs')?.addEventListener('click', () => baSelectBy(tr => tr.dataset.grp === 'BS'));
    $('baSelDd')?.addEventListener('click', () => baSelectBy(tr => tr.dataset.grp === 'DD'));
    $('baSelHl')?.addEventListener('click', () => baSelectBy(tr => tr.dataset.grp === 'HL'));
    $('baTbody')?.addEventListener('input', baValidate);
    $('baTbody')?.addEventListener('change', baValidate);

    $('btnDoBulkAcc')?.addEventListener('click', async function () {
        const st = baValidate();
        if (!st.picked) return baSay('⚠️ Chưa chọn nhân viên nào.', false);
        if (st.bad) return baSay('⚠️ Có ô tên đăng nhập hoặc mật khẩu chưa hợp lệ (viền đỏ). Hãy sửa lại trước khi tạo.', false);

        const trialDays = ($('baTrial')?.value || '').trim();
        const quyen = [...document.querySelectorAll('#bulkAccModal .ba-q:checked')].map(x => x.dataset.q).join(',');
        const xeplich = [$('baXlBs')?.checked ? 'BS' : '', $('baXlDd')?.checked ? 'DD' : ''].filter(Boolean).join(',');
        const items = [];
        document.querySelectorAll('#baTbody tr[data-ten]').forEach(tr => {
            const chk = tr.querySelector('.ba-chk');
            if (!chk || chk.disabled || !chk.checked) return;
            items.push({
                user: tr.querySelector('.ba-user').value.trim(),
                pass: tr.querySelector('.ba-pw').value.trim(),
                role: tr.querySelector('.ba-role').value,
                nhanvien: tr.dataset.ten,
                cd: tr.dataset.cd || '',
                trialDays, quyen, xeplich
            });
        });
        if (!confirm(`Tạo ${items.length} tài khoản và tự động gán cho nhân viên đã chọn?`)) return;

        this.disabled = true; this.textContent = '⏳ Đang tạo…'; baSay('⏳ Đang tạo tài khoản hàng loạt…', true);
        try {
            const r = await apiFetch('POST', 'acc_add_bulk', { user: loggedUser, token: loggedToken, items: JSON.stringify(items) });
            baSay((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Không nhận được phản hồi từ máy chủ.'), !!(r && r.success));
            if (r && Array.isArray(r.created) && r.created.length) {
                const pwMap = {}; items.forEach(x => { pwMap[x.user.toLowerCase()] = x.pass; });
                lastBulkCreated = r.created.map(c => Object.assign({}, c, { pass: pwMap[c.user.toLowerCase()] || '' }));
                const lines = lastBulkCreated.map((c, idx) => `${idx + 1}. ${c.nhanvien}${c.cd ? ' (' + c.cd + ')' : ''} — TK: ${c.user} | MK: ${c.pass}${c.hetHan ? ' (hạn: ' + c.hetHan.split('-').reverse().join('/') + ')' : ''}`);
                $('baResultTitle').textContent = `✅ Đã tạo & gán thành công ${lastBulkCreated.length} tài khoản`;
                $('baResultText').value = lines.join('\n');
                $('baResultBox').style.display = '';
                await load();
                renderBulkTable(false);
            }
        } catch (err) {
            baSay('❌ Lỗi: ' + err.message, false);
        } finally {
            this.disabled = false; baValidate();
        }
    });

    $('baCopyResult')?.addEventListener('click', async function () {
        const txt = $('baResultText').value; if (!txt) return;
        try { await navigator.clipboard.writeText(txt); this.textContent = '✅ Đã sao chép'; }
        catch (e) { $('baResultText').select(); document.execCommand('copy'); this.textContent = '✅ Đã sao chép'; }
        setTimeout(() => { this.textContent = '📋 Sao chép gửi Zalo'; }, 1500);
    });
    $('baExportResult')?.addEventListener('click', () => {
        if (!lastBulkCreated.length || typeof XLSX === 'undefined') return;
        const rows = [['STT', 'Họ và tên', 'Chức danh', 'Tên đăng nhập', 'Mật khẩu ban đầu', 'Vai trò', 'Hạn dùng']];
        lastBulkCreated.forEach((c, i) => rows.push([i + 1, c.nhanvien || '', c.cd || '', c.user, c.pass, c.role === 'admin' ? 'Admin' : 'Nhân viên', c.hetHan ? c.hetHan.split('-').reverse().join('/') : 'Không giới hạn']));
        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 15 }];
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'TaiKhoan');
        XLSX.writeFile(wb, `DanhSach_TaiKhoan_Moi_${todayStr()}.xlsx`);
    });

    // ================= PHÂN QUYỀN HÀNG LOẠT CHO NHÂN VIÊN (#bulkPermModal) =================
    const bpSelected = new Set();
    let bpRenderedChecks = false;

    function bpSay(t, ok) {
        const m = $('bpMsg'); if (!m) return;
        m.textContent = t || '';
        m.style.color = ok ? '#15803d' : '#dc2626';
    }
    function bpMode() {
        const r = document.querySelector('#bpModeBar input[name="bpMode"]:checked');
        return r ? r.value : 'set';
    }
    function bpStaffCdOf(nvName) {
        const nk = normKey(nvName || '');
        if (!nk) return '';
        const f = (staff || []).find(s => normKey(s.ten) === nk);
        return f ? String(f.chucdanh || f.cd || '').trim() : '';
    }
    function bpRoleGroupOf(cd) {
        if (typeof roleGroupOf === 'function') return roleGroupOf(cd) || '';
        const u = norm(cd);
        if (!u) return '';
        if (u.includes('ho ly') || u === 'hl') return 'HL';
        if (u.includes('bac si') || u.startsWith('bs')) return 'BS';
        return 'DD';
    }
    function bpEnsurePermCheckboxes() {
        if (bpRenderedChecks) return;
        bpRenderedChecks = true;
        if ($('bpBasicWrap')) {
            $('bpBasicWrap').innerHTML = QUYEN_BASIC.map(([k, lbl]) =>
                `<label><input type="checkbox" class="bp-q" data-q="${esc(k)}" checked> ${lbl}</label>`
            ).join('');
        }
        if ($('bpAdminWrap')) {
            $('bpAdminWrap').innerHTML = QUYEN_ADMIN.map(([k, lbl]) =>
                `<label><input type="checkbox" class="bp-q" data-q="${esc(k)}"> ${lbl}</label>`
            ).join('');
        }
    }
    function bpApplyPreset(preset) {
        const basicSet = new Set(QUYEN_BASIC.map(x => x[0]));
        const minSet = new Set(MIN_QUYEN_KEYS);
        document.querySelectorAll('#bulkPermModal .bp-q').forEach(cb => {
            if (preset === 'all') cb.checked = true;
            else if (preset === 'none') cb.checked = false;
            else if (preset === 'min') cb.checked = minSet.has(cb.dataset.q);
            else cb.checked = basicSet.has(cb.dataset.q);
        });
    }
    function bpSyncCounts() {
        const nvList = (list || []).filter(a => a.role !== 'admin');
        const nSel = nvList.filter(a => bpSelected.has(a.user.toLowerCase())).length;
        if ($('bpTopStat')) $('bpTopStat').textContent = `Đã chọn ${nSel} / ${nvList.length} nhân viên`;
        const btn = $('btnDoBulkPerm');
        if (btn) {
            const m = bpMode();
            const actTxt = m === 'add' ? 'Bật thêm quyền' : (m === 'remove' ? 'Tắt bớt quyền' : 'Gán quyền');
            btn.textContent = `✅ ${actTxt} cho ${nSel} nhân viên`;
            btn.disabled = nSel === 0;
        }
    }
    function bpRenderStaffList() {
        const box = $('bpStaffList'); if (!box) return;
        const q = norm($('bpSearch')?.value || '');
        const nvAll = (list || []).filter(a => a.role !== 'admin');
        const rows = nvAll.filter(a => {
            if (!q) return true;
            const cd = bpStaffCdOf(a.nhanVien);
            return norm(a.user + ' ' + (a.nhanVien || '') + ' ' + cd).includes(q);
        });
        if ($('bpStaffCount')) $('bpStaffCount').textContent = `${rows.length}/${nvAll.length} TK nhân viên`;
        if (!rows.length) {
            box.innerHTML = `<div style="padding:18px; text-align:center; color:#64748b; font-size:.78rem;">${nvAll.length ? 'Không tìm thấy tài khoản khớp bộ lọc.' : 'Chưa có tài khoản Nhân viên nào (hãy tạo tài khoản trước).'}</div>`;
            bpSyncCounts();
            return;
        }
        box.innerHTML = rows.map(a => {
            const uk = a.user.toLowerCase();
            const chk = bpSelected.has(uk);
            const cd = bpStaffCdOf(a.nhanVien);
            const qCnt = String(a.quyen || '').split(',').filter(Boolean).length;
            const xl = String(a.xepLich || '').trim();
            return `<label class="bp-emp-item${chk ? ' sel' : ''}" data-bp-u="${esc(uk)}">
              <input type="checkbox" class="bp-emp-chk" value="${esc(a.user)}"${chk ? ' checked' : ''}>
              <div class="bp-emp-info">
                <div class="bp-emp-name">${esc(a.nhanVien || a.user)}${cd ? ` <span style="font-size:.7rem; font-weight:700; color:#475569;">(${esc(cd)})</span>` : ''}</div>
                <div class="bp-emp-sub">
                  <span>@${esc(a.user)}</span>
                  <span class="bp-pill">${qCnt}/${QUYEN.length} quyền</span>
                  ${xl ? `<span class="bp-pill xl">XL: ${esc(xl)}</span>` : ''}
                  ${a.hetHanQua ? '<span style="color:#dc2626; font-weight:700;">Hết hạn</span>' : ''}
                </div>
              </div>
            </label>`;
        }).join('');
        bpSyncCounts();
    }
    function bpPopulateCopyFrom() {
        const sel = $('bpCopyFrom'); if (!sel) return;
        const nvAll = (list || []).filter(a => a.role !== 'admin');
        sel.innerHTML = '<option value="">📋 Chép quyền từ 1 TK...</option>' + nvAll.map(a =>
            `<option value="${esc(a.user)}">${esc(a.nhanVien ? `${a.nhanVien} (${a.user})` : a.user)}</option>`
        ).join('');
    }
    async function openBulkPermModal() {
        if (!isAdminActive()) return;
        bpEnsurePermCheckboxes();
        bpSay('');
        await load();
        bpSelected.clear();
        if ($('bpSearch')) $('bpSearch').value = '';
        const setRadio = document.querySelector('#bpModeBar input[value="set"]');
        if (setRadio) setRadio.checked = true;
        bpApplyPreset('basic');
        if ($('bpApplyXl')) $('bpApplyXl').checked = false;
        if ($('bpXlBs')) { $('bpXlBs').checked = false; $('bpXlBs').disabled = true; }
        if ($('bpXlDd')) { $('bpXlDd').checked = false; $('bpXlDd').disabled = true; }
        bpPopulateCopyFrom();
        bpRenderStaffList();
        $('bulkPermModal').style.display = 'flex';
    }

    $('btnOpenBulkPerm')?.addEventListener('click', openBulkPermModal);
    $('btnOpenBulkPerm2')?.addEventListener('click', openBulkPermModal);
    $('btnCloseBulkPerm')?.addEventListener('click', () => { $('bulkPermModal').style.display = 'none'; });
      $('bpSearch')?.addEventListener('input', bpRenderStaffList);

    $('bpStaffList')?.addEventListener('change', e => {
        const cb = e.target.closest('.bp-emp-chk'); if (!cb) return;
        const uk = cb.value.toLowerCase();
        if (cb.checked) bpSelected.add(uk); else bpSelected.delete(uk);
        cb.closest('.bp-emp-item')?.classList.toggle('sel', cb.checked);
        bpSyncCounts();
    });
    $('bpSelAll')?.addEventListener('click', () => {
        document.querySelectorAll('#bpStaffList .bp-emp-chk').forEach(cb => {
            cb.checked = true;
            bpSelected.add(cb.value.toLowerCase());
            cb.closest('.bp-emp-item')?.classList.add('sel');
        });
        bpSyncCounts();
    });
    $('bpSelNone')?.addEventListener('click', () => {
        bpSelected.clear();
        document.querySelectorAll('#bpStaffList .bp-emp-chk').forEach(cb => {
            cb.checked = false;
            cb.closest('.bp-emp-item')?.classList.remove('sel');
        });
        bpSyncCounts();
    });
    document.querySelectorAll('#bulkPermModal button[data-bp-grp]').forEach(btn => {
        btn.addEventListener('click', () => {
            const wantGrp = btn.dataset.bpGrp;
            let matched = 0;
            (list || []).filter(a => a.role !== 'admin').forEach(a => {
                const cd = bpStaffCdOf(a.nhanVien);
                if (bpRoleGroupOf(cd) === wantGrp) {
                    bpSelected.add(a.user.toLowerCase());
                    matched++;
                }
            });
            bpRenderStaffList();
            bpSay(matched ? `Đã chọn thêm ${matched} tài khoản nhóm ${wantGrp === 'BS' ? 'Bác sĩ' : (wantGrp === 'HL' ? 'Hộ lý' : 'Điều dưỡng')}.` : `Chưa tìm thấy tài khoản nào có chức danh nhóm ${wantGrp}.`, matched > 0);
        });
    });

    document.querySelectorAll('#bulkPermModal button[data-bp-preset]').forEach(btn => {
        btn.addEventListener('click', () => bpApplyPreset(btn.dataset.bpPreset));
    });
    $('bpCopyFrom')?.addEventListener('change', function () {
        const u = this.value; if (!u) return;
        const acc = (list || []).find(a => a.user.toLowerCase() === u.toLowerCase());
        if (!acc) return;
        const qSet = new Set(String(acc.quyen || '').split(',').filter(Boolean));
        document.querySelectorAll('#bulkPermModal .bp-q').forEach(cb => { cb.checked = qSet.has(cb.dataset.q); });
        const xlSet = new Set(String(acc.xepLich || '').split(',').filter(Boolean));
        if ($('bpXlBs')) $('bpXlBs').checked = xlSet.has('BS');
        if ($('bpXlDd')) $('bpXlDd').checked = xlSet.has('DD');
        bpSay(`📋 Đã nạp bộ quyền từ "${acc.nhanVien || acc.user}" (${qSet.size} quyền).`, true);
        this.value = '';
    });
    $('bpModeBar')?.addEventListener('change', () => {
        const m = bpMode();
        if (m === 'add' || m === 'remove') bpApplyPreset('none');
        else bpApplyPreset('basic');
        bpSyncCounts();
    });
    $('bpApplyXl')?.addEventListener('change', function () {
        const on = this.checked;
        if ($('bpXlBs')) $('bpXlBs').disabled = !on;
        if ($('bpXlDd')) $('bpXlDd').disabled = !on;
    });

    $('btnDoBulkPerm')?.addEventListener('click', async function () {
        const targets = (list || []).filter(a => a.role !== 'admin' && bpSelected.has(a.user.toLowerCase())).map(a => a.user);
        if (!targets.length) return bpSay('⚠️ Vui lòng chọn ít nhất 1 nhân viên ở cột bên trái.');
        const mode = bpMode();
        const perms = [...document.querySelectorAll('#bulkPermModal .bp-q:checked')].map(cb => cb.dataset.q);
        const applyXl = !!$('bpApplyXl')?.checked;
        const xlArr = [];
        if (applyXl) {
            if ($('bpXlBs')?.checked) xlArr.push('BS');
            if ($('bpXlDd')?.checked) xlArr.push('DD');
        }
        if ((mode === 'add' || mode === 'remove') && !perms.length && !(applyXl && xlArr.length)) {
            return bpSay('⚠️ Vui lòng tích ít nhất 1 quyền cần ' + (mode === 'add' ? 'bật thêm.' : 'tắt bớt.'));
        }
        const modeDesc = mode === 'add'
            ? `BẬT THÊM ${perms.length} quyền đã tích (giữ nguyên các quyền khác)`
            : (mode === 'remove'
                ? `TẮT BỚT ${perms.length} quyền đã tích (giữ nguyên các quyền khác)`
                : `GÁN ĐÚNG ${perms.length}/${QUYEN.length} quyền đang tích (ghi đè toàn bộ quyền cũ)`);
        const xlDesc = applyXl ? `\n• Xếp lịch trực: ${xlArr.length ? xlArr.join(', ') : 'Không'}` : '\n• Xếp lịch trực: Giữ nguyên của từng người';
        if (!confirm(`Xác nhận phân quyền hàng loạt cho ${targets.length} tài khoản nhân viên?\n\n• Thao tác: ${modeDesc}${xlDesc}`)) return;

        this.disabled = true;
        bpSay('⏳ Đang gán quyền hàng loạt lên Cloudflare D1...', true);
        const r = await apiFetch('POST', 'acc_perms_bulk', {
            user: loggedUser,
            token: loggedToken,
            targets: JSON.stringify(targets),
            mode,
            quyen: perms.join(','),
            xl_mode: applyXl ? 'apply' : 'keep',
            xeplich: xlArr.join(','),
        });
        this.disabled = false;
        if (r && r.success) {
            bpSay('✅ ' + r.message, true);
            say('✅ ' + r.message, true);
            await load();
            bpPopulateCopyFrom();
            bpRenderStaffList();
        } else {
            const errMsg = (r && r.message) || 'Phân quyền hàng loạt thất bại.';
            const hint = /không tìm thấy hành động/i.test(errMsg) ? ' (Worker Cloudflare chưa được cập nhật — hãy tải đè worker/src/auth.js & worker/src/index.js rồi push lên main)' : '';
            bpSay('⚠️ ' + errMsg + hint);
        }
    });

})();

// ================= THỐNG KÊ DUNG LƯỢNG D1 & DỌN NHẬT KÝ CŨ (ADMIN -> TAB SAO LƯU) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const fmtBytes = (b) => {
    const n = Number(b) || 0;
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
    return n + ' B';
  };
  const fmtNum = (n) => (Number(n) || 0).toLocaleString('vi-VN');
  const dmy = (s) => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : (s || ''); };

  function fmtMinVN(mins) {
    const m = Math.max(1, Number(mins) || 0);
    const h = Math.floor(m / 60), r = m % 60;
    return h > 0 ? `${h} giờ ${r} phút` : `${r} phút`;
  }

  function renderQuotaPanel(q) {
    const box = $('dbQuotaPanel');
    if (!box) return;
    if (!q || !q.today) {
      box.innerHTML = '<span style="color:#64748b;">ℹ️ Chưa có dữ liệu bộ đếm hạn mức D1 (cần cập nhật Worker mới nhất).</span>';
      return;
    }
    const t = q.today, lim = q.limits || { readsDay: 5000000, writesDay: 100000 };
    const pR = Math.min(100, Number(t.pctRead) || 0);
    const pW = Math.min(100, Number(t.pctWrite) || 0);
    const cR = pR >= 90 ? '#dc2626' : (pR >= 70 ? '#d97706' : '#16a34a');
    const cW = pW >= 90 ? '#dc2626' : (pW >= 70 ? '#d97706' : '#0284c7');
    const badgeBg = !q.d1Reachable || t.level === 'crit' ? '#fef2f2;border:1px solid #fca5a5;color:#b91c1c'
      : (t.level === 'warn' ? '#fffbeb;border:1px solid #fcd34d;color:#92400e' : '#f0fdf4;border:1px solid #86efac;color:#166534');
    const statusTxt = !q.d1Reachable ? '🔴 Mất kết nối / quá tải D1'
      : (t.level === 'crit' ? '🔴 Sắp chạm trần hạn mức ngày!' : (t.level === 'warn' ? '🟡 Đã dùng trên 70% hạn mức ngày' : '🟢 Hoạt động bình thường'));

    const topRows = (q.topActions || []).slice(0, 8).map((a) => `<tr>
      <td style="padding:3px 5px;border-bottom:1px solid #f1f5f9;"><code>${esc(a.action)}</code></td>
      <td style="padding:3px 5px;border-bottom:1px solid #f1f5f9;text-align:right;">${fmtNum(a.req)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:#166534;">${fmtNum(a.r)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:#0369a1;">${fmtNum(a.w)}</td>
      <td style="padding:3px 5px;border-bottom:1px solid #f1f5f9;text-align:right;color:${a.err ? '#dc2626;font-weight:800' : '#94a3b8'};">${fmtNum(a.err)}</td>
    </tr>`).join('');

    const errList = (q.lastErrors || []);
    const errHtml = errList.length
      ? errList.slice(0, 8).map((e) => `<div style="padding:4px 6px;border-bottom:1px dashed #fecaca;line-height:1.35;">
          <span style="font-weight:800;color:#b91c1c;">[${esc(e.code || 'ERR')}]</span>
          <code style="font-size:.7rem;color:#334155;">${esc(e.action || '')}</code>
          <span style="color:#64748b;font-size:.7rem;">· ${esc(e.at || '')}</span><br>
          <span style="color:#7f1d1d;">${esc(e.msg || '')}</span>
          ${e.detail && e.detail !== e.msg ? `<div style="font-size:.69rem;color:#64748b;margin-top:1px;">Chi tiết: ${esc(e.detail)}</div>` : ''}
        </div>`).join('')
      : '<div style="padding:5px 6px;color:#166534;">✅ Không ghi nhận lỗi máy chủ / lỗi D1 nào trong ngày hôm nay.</div>';

    const histRows = (q.history || []).map((h) => `<tr>
      <td style="padding:2px 5px;border-bottom:1px solid #f1f5f9;font-weight:${h.day === q.utcDay ? '800' : '600'};">${esc(h.day)}</td>
      <td style="padding:2px 5px;border-bottom:1px solid #f1f5f9;text-align:right;">${fmtNum(h.requests)}</td>
      <td style="padding:2px 5px;border-bottom:1px solid #f1f5f9;text-align:right;">${fmtNum(h.rowsRead)}</td>
      <td style="padding:2px 5px;border-bottom:1px solid #f1f5f9;text-align:right;">${fmtNum(h.rowsWritten)}</td>
      <td style="padding:2px 5px;border-bottom:1px solid #f1f5f9;text-align:right;color:${h.errors ? '#dc2626;font-weight:800' : '#94a3b8'};">${fmtNum(h.errors)}</td>
    </tr>`).join('');

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <div style="font-weight:800;color:#1e3a8a;">📊 Bộ đếm hạn mức Cloudflare D1 (Ngày UTC: ${esc(q.utcDay)})</div>
        <span style="font-size:.71rem;font-weight:800;padding:2px 8px;border-radius:999px;${badgeBg};">${statusTxt}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-bottom:6px;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:6px 8px;">
          <div style="display:flex;justify-content:space-between;font-size:.74rem;margin-bottom:3px;">
            <span>📖 <b>Đọc D1 hôm nay:</b></span>
            <span><b style="color:${cR};">${fmtNum(t.rowsRead)}</b> / ${fmtNum(lim.readsDay)} (<b>${Number(t.pctRead || 0).toFixed(2)}%</b>)</span>
          </div>
          <div style="height:7px;background:#e2e8f0;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${Math.max(pR, t.rowsRead > 0 ? 1 : 0).toFixed(2)}%;background:${cR};"></div></div>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:6px 8px;">
          <div style="display:flex;justify-content:space-between;font-size:.74rem;margin-bottom:3px;">
            <span>✍️ <b>Ghi D1 hôm nay:</b></span>
            <span><b style="color:${cW};">${fmtNum(t.rowsWritten)}</b> / ${fmtNum(lim.writesDay)} (<b>${Number(t.pctWrite || 0).toFixed(2)}%</b>)</span>
          </div>
          <div style="height:7px;background:#e2e8f0;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${Math.max(pW, t.rowsWritten > 0 ? 1 : 0).toFixed(2)}%;background:${cW};"></div></div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;font-size:.72rem;color:#475569;margin-bottom:6px;">
        <span>⚡ <b>${fmtNum(t.requests)}</b> lượt gọi · <b>${fmtNum(t.queries)}</b> câu SQL (TB <b>${t.avgQueriesPerReq || 0}</b> · đỉnh <b>${fmtNum(t.peakQueryPerReq)}</b>/lượt) · Lỗi: <b style="color:${t.errors ? '#dc2626' : '#16a34a'};">${fmtNum(t.errors)}</b></span>
        <span>🔄 Đặt lại lúc <b>${esc(q.resetAtVn || '07:00 sáng')}</b> (còn ~<b>${fmtMinVN(q.resetInMin)}</b>)</span>
      </div>
      <details style="margin-bottom:5px;border:1px solid ${errList.length ? '#fca5a5' : '#cbd5e1'};border-radius:7px;background:${errList.length ? '#fef2f2' : '#f8fafc'};padding:5px 8px;"${errList.length ? ' open' : ''}>
        <summary style="cursor:pointer;font-weight:800;font-size:.74rem;color:${errList.length ? '#b91c1c' : '#334155'};">🩺 Nhật ký lỗi máy chủ &amp; D1 gần nhất (${errList.length})</summary>
        <div style="max-height:150px;overflow:auto;margin-top:4px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;font-size:.72rem;">${errHtml}</div>
        ${typeof isAdminActive === 'function' && isAdminActive() ? `<div style="display:flex;gap:6px;margin-top:5px;flex-wrap:wrap;">
          <button type="button" id="btnDbQuotaClearErr" class="btn-ghost-light" style="padding:3px 9px;font-size:.71rem;border:1px solid #fca5a5;color:#b91c1c;background:#fff;">🧹 Xóa log lỗi</button>
          <button type="button" id="btnDbQuotaResetDay" class="btn-ghost-light" style="padding:3px 9px;font-size:.71rem;border:1px solid #cbd5e1;color:#334155;background:#fff;">↺ Đặt lại bộ đếm hôm nay</button>
        </div>` : ''}
      </details>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px;">
        <details style="border:1px solid #e2e8f0;border-radius:7px;background:#f8fafc;padding:5px 8px;">
          <summary style="cursor:pointer;font-weight:800;font-size:.73rem;color:#1e40af;">🔥 Top hành động dùng D1 nhiều nhất hôm nay (${(q.topActions || []).length})</summary>
          <div style="max-height:145px;overflow:auto;margin-top:4px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;">
            <table style="width:100%;border-collapse:collapse;font-size:.71rem;">
              <thead><tr style="background:#f1f5f9;"><th style="padding:3px 5px;text-align:left;">Action</th><th style="padding:3px 5px;text-align:right;">Lượt</th><th style="padding:3px 5px;text-align:right;">Đọc</th><th style="padding:3px 5px;text-align:right;">Ghi</th><th style="padding:3px 5px;text-align:right;">Lỗi</th></tr></thead>
              <tbody>${topRows || '<tr><td colspan="5" style="padding:5px;text-align:center;color:#94a3b8;">Chưa có số liệu</td></tr>'}</tbody>
            </table>
          </div>
        </details>
        <details style="border:1px solid #e2e8f0;border-radius:7px;background:#f8fafc;padding:5px 8px;">
          <summary style="cursor:pointer;font-weight:800;font-size:.73rem;color:#0f766e;">📅 Lịch sử hạn mức D1 (7 ngày UTC gần nhất)</summary>
          <div style="max-height:145px;overflow:auto;margin-top:4px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;">
            <table style="width:100%;border-collapse:collapse;font-size:.71rem;">
              <thead><tr style="background:#f1f5f9;"><th style="padding:3px 5px;text-align:left;">Ngày UTC</th><th style="padding:3px 5px;text-align:right;">Lượt</th><th style="padding:3px 5px;text-align:right;">Đọc</th><th style="padding:3px 5px;text-align:right;">Ghi</th><th style="padding:3px 5px;text-align:right;">Lỗi</th></tr></thead>
              <tbody>${histRows || '<tr><td colspan="5" style="padding:5px;text-align:center;color:#94a3b8;">Chưa có dữ liệu</td></tr>'}</tbody>
            </table>
          </div>
        </details>
      </div>`;

    $('btnDbQuotaClearErr')?.addEventListener('click', async () => {
      const r = await apiFetch('POST', 'db_quota_reset', { user: loggedUser, token: loggedToken, mode: 'errors_only' });
      if (r && r.success) { renderQuotaPanel(r.quota); if (typeof bkSay === 'function') bkSay('✅ ' + r.message, true); }
    });
    $('btnDbQuotaResetDay')?.addEventListener('click', async () => {
      if (!confirm('Đặt lại bộ đếm Đọc/Ghi D1 ngày hôm nay về 0 (chỉ xóa bộ đếm theo dõi nội bộ, không ảnh hưởng dữ liệu khoa)?')) return;
      const r = await apiFetch('POST', 'db_quota_reset', { user: loggedUser, token: loggedToken, mode: 'all_today' });
      if (r && r.success) { renderQuotaPanel(r.quota); if (typeof bkSay === 'function') bkSay('✅ ' + r.message, true); }
    });
  }

  function renderStats(r) {
    window._lastDbStats = r || null;
    if (r && r.quota) renderQuotaPanel(r.quota);
    const sum = $('dbSummaryBar'), wrap = $('dbTablesWrap');
    if (!sum || !wrap) return;
    const lim = r.limitBytes || (500 * 1024 * 1024);
    const used = r.sizeBytes || 0;
    const pct = Math.min(100, (used / lim) * 100);
    const barColor = pct > 80 ? '#dc2626' : (pct > 50 ? '#d97706' : '#16a34a');
    sum.innerHTML =
      `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:4px;">` +
        `<span><b>Dung lượng D1${r.sizeExact ? '' : ' (ước tính)'}:</b> <b style="color:${barColor};">${fmtBytes(used)}</b> / 500 MB (${pct.toFixed(2)}%)${r.freeBytes ? ` · trống chờ tái dùng: ${fmtBytes(r.freeBytes)}` : ''}</span>` +
        `<span><b>${fmtNum(r.tableCount)}</b> bảng · <b>${fmtNum(r.totalRows)}</b> dòng dữ liệu</span>` +
      `</div>` +
      `<div style="height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden;">` +
        `<div style="height:100%; width:${Math.max(pct, used > 0 ? 1 : 0).toFixed(2)}%; background:${barColor}; transition:width .3s;"></div>` +
      `</div>`;

    const maxRows = Math.max(1, ...(r.tables || []).map((t) => t.rows || 0));
    wrap.innerHTML = `<table style="width:100%; border-collapse:collapse; font-size:0.75rem;">
      <thead><tr style="background:#f1f5f9; position:sticky; top:0; z-index:1;">
        <th style="padding:5px 6px; text-align:left; border-bottom:1px solid #cbd5e1;">Bảng dữ liệu</th>
        <th style="padding:5px 6px; text-align:left; border-bottom:1px solid #cbd5e1;">Nhóm</th>
        <th style="padding:5px 6px; text-align:right; border-bottom:1px solid #cbd5e1; width:92px;">Số dòng</th>
      </tr></thead><tbody>` + (r.tables || []).map((t) => {
        const w = Math.round((t.rows / maxRows) * 100);
        const hi = t.cleanable ? 'background:#fffbeb;' : '';
        return `<tr style="${hi}">
          <td style="padding:4px 6px; border-bottom:1px solid #f1f5f9;">
            <b>${esc(t.label)}</b> <code style="font-size:0.68rem; color:#64748b;">${esc(t.name)}</code>
            <div style="height:3px; background:#f1f5f9; border-radius:2px; margin-top:2px; overflow:hidden;"><div style="height:100%; width:${w}%; background:${t.cleanable ? '#f59e0b' : '#3b82f6'};"></div></div>
          </td>
          <td style="padding:4px 6px; border-bottom:1px solid #f1f5f9; color:#475569; white-space:nowrap;">${esc(t.group)}</td>
          <td style="padding:4px 6px; border-bottom:1px solid #f1f5f9; text-align:right; font-weight:800; color:${t.rows ? '#0f172a' : '#94a3b8'};">${fmtNum(t.rows)}</td>
        </tr>`;
      }).join('') + '</tbody></table>';

    const ci = r.cleanupInfo || {};
    const nk = ci.nhatky || {};
    $('dbNkInfo').innerHTML = `Hiện có <b>${fmtNum(nk.total)}</b> dòng` +
      (nk.oldest ? ` (từ ${esc(dmy(nk.oldest))} đến ${esc(dmy(nk.newest))})` : '') +
      `. Cũ hơn 90 ngày: <b>${fmtNum(nk.older90)}</b> · 180 ngày: <b>${fmtNum(nk.older180)}</b> · 365 ngày: <b>${fmtNum(nk.older365)}</b>.`;
    const ah = ci.api_history || {};
    $('dbAhInfo').innerHTML = `Hiện có <b>${fmtNum(ah.total)}</b> dòng` +
      (ah.oldest ? ` (từ ${esc(dmy(ah.oldest))} đến ${esc(dmy(ah.newest))})` : '') + '.';
    const ec = ci.edit_count || {};
    $('dbEcInfo').innerHTML = `Bảng <code>edit_count</code> hiện có <b>${fmtNum(ec.total)}</b> dòng (trong đó quá 30 ngày: <b>${fmtNum(ec.older30)}</b> dòng rác có thể xóa ngay).`;
    const ds = r.driveStats || {};
    if ($('dbOrphInfo')) {
      $('dbOrphInfo').innerHTML = `Đã đẩy Google Drive: <b>${fmtNum(ds.vbDriveCount)}</b> VB · <b>${fmtNum(ds.ccDriveCount)}</b> biểu mẫu`
        + ((ds.vbHeavyD1Count || ds.ccHeavyD1Count) ? ` · <span style="color:#b45309;">Còn <b>${fmtNum((ds.vbHeavyD1Count || 0) + (ds.ccHeavyD1Count || 0))}</b> tệp > 1 MB trên D1</span>` : ' · D1 gọn sạch')
        + `<br>Mảnh rác mồ côi / ảnh tạm quá hạn: <b>${fmtNum(ds.totalOrphans)}</b> dòng (VB: ${fmtNum(ds.orphanVbChunks)}, BM: ${fmtNum(ds.orphanCcChunks)}, ảnh tạm: ${fmtNum(ds.expiredTmpImgs)}).`;
    }
  }

  async function loadDbStats() {
    if (!hasPerm('sao_luu')) return;
    const sum = $('dbSummaryBar');
    if (sum) sum.textContent = '⏳ Đang tải thống kê cơ sở dữ liệu D1...';
    try {
      const r = await apiFetch('POST', 'db_stats', { user: loggedUser, token: loggedToken });
      if (!r || !r.success) {
        const msgTxt = (r && r.message) || 'Không tải được thống kê D1.';
        const codeTxt = (r && r.errCode) ? ` [${r.errCode}]` : '';
        if (sum) sum.innerHTML = '<span style="color:#dc2626;">⚠️ ' + esc(msgTxt + codeTxt) + '</span>';
        if ($('dbQuotaPanel')) $('dbQuotaPanel').innerHTML = '<div style="color:#b91c1c;font-weight:700;">🔴 ' + esc(msgTxt + codeTxt) + '</div>' + (r && r.errDetail ? `<div style="font-size:.71rem;color:#64748b;margin-top:2px;">Chi tiết: ${esc(r.errDetail)}</div>` : '');
        return;
      }
      renderStats(r);
    } catch (e) {
      if (sum) sum.innerHTML = '<span style="color:#dc2626;">❌ Lỗi: ' + esc(e.message) + '</span>';
    }
  }
  window.loadDbStats = loadDbStats;

  async function runCleanup(btn, target, confirmMsg, extra) {
    if (!confirm(confirmMsg)) return;
    const oldTxt = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ Đang dọn...';
    try {
      const r = await apiFetch('POST', 'db_cleanup', Object.assign({ user: loggedUser, token: loggedToken, target }, extra || {}));
      if (typeof bkSay === 'function') bkSay((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi dọn nhật ký.'), !!(r && r.success));
      if (r && r.success && r.stats) renderStats(r.stats);
      else if (r && r.success) loadDbStats();
    } catch (e) {
      if (typeof bkSay === 'function') bkSay('❌ Lỗi: ' + e.message, false);
    } finally {
      btn.disabled = false; btn.textContent = oldTxt;
    }
  }

  $('btnDbStatsReload')?.addEventListener('click', loadDbStats);
  $('btnDbCleanNk')?.addEventListener('click', function () {
    const keep = $('dbNkKeep').value;
    const label = keep === '0' ? 'XÓA TOÀN BỘ nhật ký sửa công (nhatky)' : `xóa các dòng nhật ký sửa công (nhatky) CŨ HƠN ${keep} ngày`;
    runCleanup(this, 'nhatky', `Xác nhận ${label}?\n\nDữ liệu chấm công thực tế KHÔNG bị ảnh hưởng.`, { keep_days: keep });
  });
  $('btnDbCleanAh')?.addEventListener('click', function () {
    const keep = $('dbAhKeep').value;
    const label = keep === '0' ? 'XÓA TOÀN BỘ lịch sử thao tác giao diện (api_history)' : `xóa lịch sử thao tác cũ và chỉ giữ ${keep} dòng mới nhất trong api_history`;
    runCleanup(this, 'api_history', `Xác nhận ${label}?`, { keep_rows: keep });
  });
  $('btnDbCleanEc')?.addEventListener('click', function () {
    runCleanup(this, 'edit_count', 'Dọn các dòng đếm lượt sửa (edit_count) đã quá 30 ngày?');
  });
  $('btnDbCleanOrphans')?.addEventListener('click', function () {
    runCleanup(this, 'orphans', 'Dọn toàn bộ mảnh dữ liệu tệp mồ côi (van_ban_files, cc_template_chunks) và ảnh tạm Zalo Bot hết hạn?\n\nDữ liệu văn bản/biểu mẫu đang dùng được giữ nguyên 100%.');
  });
  $('btnDbCleanAll')?.addEventListener('click', function () {
    const kd = $('dbNkKeep').value, kr = $('dbAhKeep').value;
    runCleanup(this, 'all_logs',
      `Dọn nhanh cả 3 bảng nhật ký theo mức đang chọn?\n• nhatky: ${kd === '0' ? 'xóa hết' : 'giữ ' + kd + ' ngày'}\n• api_history: ${kr === '0' ? 'xóa hết' : 'giữ ' + kr + ' dòng'}\n• edit_count: xóa quá 30 ngày\n\nDữ liệu chấm công, phân giường, lịch trực và máy móc được giữ nguyên 100%.`,
      { keep_days: kd, keep_rows: kr });
  });
})();

// ================= QUẢN LÝ DANH MỤC (KÝ HIỆU · NGÀY LỄ · DƯ THÁNG TRƯỚC) & SAO LƯU JSON D1 =================
(function () {
  const $ = (id) => document.getElementById(id);
  const say = (t, ok) => { if (typeof bkSay === 'function') bkSay(t, ok); };

  // ---- Sao lưu nhanh JSON D1 trên trình duyệt ----
  $('btnDbExportJson')?.addEventListener('click', async function () {
    const oldTxt = this.textContent;
    this.disabled = true; this.textContent = '⏳ Đang trích xuất dữ liệu D1...';
    say('⏳ Đang tải bản sao lưu D1...', true);
    try {
      const inc = $('dbExpIncludeLogs') && $('dbExpIncludeLogs').checked ? '1' : '0';
      const r = await apiFetch('POST', 'db_export', { user: loggedUser, token: loggedToken, include_logs: inc });
      if (!r || !r.success) return say('⚠️ ' + ((r && r.message) || 'Không xuất được sao lưu.'), false);
      const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `chamcong_d1_backup_${todayStr()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      say(`✅ Đã tải bản sao lưu D1 (${r.tableCount} bảng, ${Number(r.totalRows || 0).toLocaleString('vi-VN')} dòng).`, true);
    } catch (e) {
      say('❌ Lỗi xuất sao lưu: ' + e.message, false);
    } finally {
      this.disabled = false; this.textContent = oldTxt;
    }
  });
  // ---- Khôi phục (Restore) từ file sao lưu JSON (có xem trước số dòng & xác nhận) ----
  let rstParsed = null; // { fileName, exportedAt, today, tables: { name: rows[] } }
  const RST_SKIP_AUTO = new Set(['accounts', 'api_history', 'edit_count', 'du_cache']);
  const RST_FORBID = new Set(['d1_migrations', 'edit_count']);

  function rstLiveMap() {
    const m = {};
    const st = window._lastDbStats;
    if (st && Array.isArray(st.tables)) st.tables.forEach((t) => { m[t.name] = t; });
    return m;
  }

  function rstUpdateGoBtn() {
    const btn = $('btnDbRestoreGo'), chk = $('dbRestoreConfirmChk');
    if (!btn || !chk) return;
    const picked = [...document.querySelectorAll('#dbRestoreTblWrap input.rst-tbl-chk:checked')];
    const rowsSel = picked.reduce((s, el) => s + (parseInt(el.dataset.rows, 10) || 0), 0);
    btn.disabled = !(rstParsed && picked.length > 0 && chk.checked && isAdminActive());
    btn.textContent = picked.length
      ? `♻️ Khôi phục ${picked.length} bảng (${rowsSel.toLocaleString('vi-VN')} dòng)`
      : '♻️ Xác nhận & Khôi phục ngay';
  }

  function rstRenderPreview() {
    const prev = $('dbRestorePreview'), meta = $('dbRestoreMeta'), wrap = $('dbRestoreTblWrap');
    if (!rstParsed || !prev || !meta || !wrap) return;
    const live = rstLiveMap();
    const names = Object.keys(rstParsed.tables).filter((n) => /^[A-Za-z0-9_]+$/.test(n) && !RST_FORBID.has(n) && Array.isArray(rstParsed.tables[n]));
    names.sort((a, b) => (rstParsed.tables[b].length - rstParsed.tables[a].length) || a.localeCompare(b));
    const totalBackupRows = names.reduce((s, n) => s + rstParsed.tables[n].length, 0);
    const expTime = rstParsed.exportedAt ? new Date(rstParsed.exportedAt).toLocaleString('vi-VN') : (rstParsed.today || 'không rõ');

    meta.innerHTML = `<b>📄 File:</b> ${esc(rstParsed.fileName)} · <b>Xuất lúc:</b> ${esc(expTime)}<br>`
      + `<b>Tổng trong file:</b> ${names.length} bảng · <b>${totalBackupRows.toLocaleString('vi-VN')}</b> dòng`
      + (!isAdminActive() ? '<div style="color:#dc2626; font-weight:800; margin-top:3px;">🔒 Chỉ tài khoản Admin mới được phép thực thi Khôi phục.</div>' : '');

    wrap.innerHTML = `<table class="db-rst-tbl"><thead><tr>
      <th style="width:26px;">✓</th>
      <th>Bảng dữ liệu</th>
      <th class="num" style="width:76px;">Trong file</th>
      <th class="num" style="width:76px;">Hiện có D1</th>
    </tr></thead><tbody>` + names.map((n) => {
      const cnt = rstParsed.tables[n].length;
      const cur = live[n];
      const lbl = cur ? cur.label : n;
      const curCnt = cur ? cur.rows : null;
      const diffTxt = curCnt !== null && curCnt !== cnt
        ? ` <span style="font-size:0.66rem; font-weight:700; color:${cnt > curCnt ? '#16a34a' : '#dc2626'};">(${cnt > curCnt ? '+' : ''}${(cnt - curCnt).toLocaleString('vi-VN')})</span>`
        : '';
      const defOn = !RST_SKIP_AUTO.has(n);
      const isAcc = n === 'accounts';
      return `<tr style="${isAcc ? 'background:#fef2f2;' : ''}">
        <td><input type="checkbox" class="rst-tbl-chk" data-t="${escAttr(n)}" data-rows="${cnt}"${defOn ? ' checked' : ''} style="cursor:pointer;"></td>
        <td><b>${esc(lbl)}</b> <code style="font-size:0.67rem; color:#64748b;">${esc(n)}</code>${isAcc ? ' <span style="font-size:0.64rem; color:#b91c1c; font-weight:800;">🛡️ TK</span>' : ''}</td>
        <td class="num" style="font-weight:800; color:${cnt ? '#0f172a' : '#94a3b8'};">${cnt.toLocaleString('vi-VN')}</td>
        <td class="num" style="color:#475569;">${curCnt !== null ? curCnt.toLocaleString('vi-VN') + diffTxt : '—'}</td>
      </tr>`;
    }).join('') + '</tbody></table>';

    $('dbRestoreConfirmChk').checked = false;
    $('dbRestoreProgWrap').style.display = 'none';
    prev.style.display = '';
    rstUpdateGoBtn();
  }

  $('btnDbRestorePick')?.addEventListener('click', () => {
    if (!isAdminActive()) return say('🔒 Chỉ tài khoản Admin mới có quyền khôi phục dữ liệu D1!', false);
    const inp = $('dbRestoreFile');
    if (inp) { inp.value = ''; inp.click(); }
  });

  $('dbRestoreFile')?.addEventListener('change', async function () {
    const file = this.files && this.files[0];
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) return say('⚠️ File quá lớn (> 40 MB).', false);
    try {
      const txt = await file.text();
      const json = JSON.parse(txt);
      const tables = (json && json.tables && typeof json.tables === 'object' && !Array.isArray(json.tables)) ? json.tables : null;
      if (!tables || !Object.keys(tables).length) {
        return say('⚠️ File JSON không đúng cấu trúc bản sao lưu D1 (thiếu đối tượng "tables").', false);
      }
      if (!window._lastDbStats && typeof window.loadDbStats === 'function') await window.loadDbStats();
      rstParsed = { fileName: file.name, exportedAt: json.exportedAt || '', today: json.today || '', tables };
      rstRenderPreview();
      say(`ℹ️ Đã đọc file ${file.name}. Kiểm tra số dòng từng bảng bên dưới rồi xác nhận để khôi phục.`, true);
    } catch (e) {
      say('❌ Không đọc được file JSON: ' + e.message, false);
    }
  });

  $('dbRestoreTblWrap')?.addEventListener('change', (e) => {
    if (e.target.classList.contains('rst-tbl-chk')) rstUpdateGoBtn();
  });
  $('dbRestoreConfirmChk')?.addEventListener('change', rstUpdateGoBtn);
  $('btnDbRstAll')?.addEventListener('click', () => {
    document.querySelectorAll('#dbRestoreTblWrap input.rst-tbl-chk').forEach((c) => { c.checked = true; });
    rstUpdateGoBtn();
  });
  $('btnDbRstSafe')?.addEventListener('click', () => {
    document.querySelectorAll('#dbRestoreTblWrap input.rst-tbl-chk').forEach((c) => { c.checked = !RST_SKIP_AUTO.has(c.dataset.t); });
    rstUpdateGoBtn();
  });
  $('btnDbRstNone')?.addEventListener('click', () => {
    document.querySelectorAll('#dbRestoreTblWrap input.rst-tbl-chk').forEach((c) => { c.checked = false; });
    rstUpdateGoBtn();
  });
  $('btnDbRestoreCancel')?.addEventListener('click', () => {
    rstParsed = null;
    if ($('dbRestorePreview')) $('dbRestorePreview').style.display = 'none';
    if ($('dbRestoreFile')) $('dbRestoreFile').value = '';
    say('', true);
  });

  $('btnDbRestoreGo')?.addEventListener('click', async function () {
    if (!rstParsed || !isAdminActive()) return;
    const picked = [...document.querySelectorAll('#dbRestoreTblWrap input.rst-tbl-chk:checked')].map((c) => c.dataset.t);
    if (!picked.length) return say('⚠️ Chưa chọn bảng nào để khôi phục.', false);
    const mode = $('dbRestoreMode')?.value === 'merge' ? 'merge' : 'replace';
    const totalRows = picked.reduce((s, t) => s + (rstParsed.tables[t] || []).length, 0);
    const hasAcc = picked.includes('accounts');

    if (hasAcc && mode === 'replace') {
      const accRows = rstParsed.tables.accounts || [];
      const hasAdmin = accRows.some((r) => r && String(r.role || '').toLowerCase() === 'admin' && r.user && r.pass_hash);
      if (!hasAdmin) return say('❌ Bảng accounts trong file sao lưu không có tài khoản Admin nào — từ chối khôi phục bảng accounts!', false);
    }

    const modeDesc = mode === 'replace'
      ? 'XÓA SẠCH dữ liệu hiện tại của các bảng đã chọn và thay bằng dữ liệu trong file sao lưu'
      : 'GỘP dữ liệu từ file sao lưu vào D1 (giữ dữ liệu cũ, ghi đè dòng trùng khóa)';
    if (!confirm(`⚠️ XÁC NHẬN KHÔI PHỤC DỮ LIỆU CLOUDFLARE D1\n\n• File: ${rstParsed.fileName}\n• Chế độ: ${modeDesc}\n• Phạm vi: ${picked.length} bảng (${totalRows.toLocaleString('vi-VN')} dòng)${hasAcc ? '\n• BAO GỒM CẢ BẢNG TÀI KHOẢN (accounts)!' : ''}\n\nBạn chắc chắn muốn tiếp tục?`)) return;

    this.disabled = true;
    const btnPick = $('btnDbRestorePick'), btnCancel = $('btnDbRestoreCancel');
    if (btnPick) btnPick.disabled = true;
    if (btnCancel) btnCancel.disabled = true;
    const progWrap = $('dbRestoreProgWrap'), progBar = $('dbRestoreProgBar'), progTxt = $('dbRestoreProgTxt');
    if (progWrap) progWrap.style.display = '';
    const CHUNK_SIZE = 200;
    let doneRows = 0, doneTables = 0;

    try {
      for (let ti = 0; ti < picked.length; ti++) {
        const tName = picked[ti];
        const rows = tName === 'accounts' ? (rstParsed.tables[tName] || []).slice().sort((a, b) => (String(b && b.role || '').toLowerCase() === 'admin' ? 1 : 0) - (String(a && a.role || '').toLowerCase() === 'admin' ? 1 : 0)) : (rstParsed.tables[tName] || []);
        const totalChunks = Math.max(1, Math.ceil(rows.length / CHUNK_SIZE));
        for (let ci = 0; ci < totalChunks; ci++) {
          const part = rows.slice(ci * CHUNK_SIZE, (ci + 1) * CHUNK_SIZE);
          const clearFirst = (mode === 'replace' && ci === 0) ? '1' : '0';
          const pct = totalRows > 0 ? Math.min(98, Math.round((doneRows / totalRows) * 95)) : Math.round(((ti + 1) / picked.length) * 95);
          if (progBar) progBar.style.width = pct + '%';
          if (progTxt) progTxt.textContent = `⏳ Đang khôi phục bảng ${ti + 1}/${picked.length}: ${tName} (${Math.min(rows.length, (ci + 1) * CHUNK_SIZE).toLocaleString('vi-VN')}/${rows.length.toLocaleString('vi-VN')} dòng)...`;
          const r = await apiFetch('POST', 'db_restore', {
            user: loggedUser, token: loggedToken,
            table: tName, clear: clearFirst, rows: JSON.stringify(part),
          });
          if (!r || !r.success) throw new Error(`Lỗi tại bảng ${tName}: ${(r && r.message) || 'Không rõ nguyên nhân'}`);
          doneRows += part.length;
        }
        doneTables++;
      }
      if (progBar) progBar.style.width = '100%';
      if (progTxt) progTxt.textContent = '⏳ Đang làm mới bộ nhớ đệm & thống kê...';
      const fin = await apiFetch('POST', 'db_restore', { user: loggedUser, token: loggedToken, finalize: '1' });
      if (fin && fin.success && fin.stats && typeof window.loadDbStats === 'function') await window.loadDbStats();

      // Làm mới dữ liệu giao diện chính
      monthTrucCache = {}; monthDataCache = {};
      try {
        const [kh, hl] = await Promise.all([apiFetch('GET', 'kyhieu', { fresh: 1 }), apiFetch('GET', 'holidays')]);
        if (kh && kh.success && Array.isArray(kh.list)) { KY_HIEU = {}; kh.list.forEach((i) => { KY_HIEU[i.ma] = i; }); localStorage.setItem('kyhieu', JSON.stringify(kh.list)); }
        if (hl && hl.success && Array.isArray(hl.holidays)) { setHolidaysFromList(hl.holidays); localStorage.setItem('holidays', JSON.stringify(hl.holidays)); }
      } catch (e) {}
      if (typeof loadDay === 'function' && ngayInput && ngayInput.value) loadDay(ngayInput.value);
      if (typeof checkReminders === 'function') setTimeout(() => checkReminders(true), 600);

      if (progTxt) progTxt.textContent = `✅ Hoàn tất: đã khôi phục ${doneTables} bảng (${doneRows.toLocaleString('vi-VN')} dòng).`;
      say(`✅ Khôi phục thành công ${doneTables} bảng (${doneRows.toLocaleString('vi-VN')} dòng) từ file ${rstParsed.fileName}.`, true);
      rstParsed = null;
      if ($('dbRestoreFile')) $('dbRestoreFile').value = '';
      if ($('dbRestoreConfirmChk')) $('dbRestoreConfirmChk').checked = false;
    } catch (e) {
      if (progTxt) progTxt.textContent = '❌ ' + e.message;
      say('❌ Khôi phục bị gián đoạn: ' + e.message, false);
    } finally {
      if (btnPick) btnPick.disabled = false;
      if (btnCancel) btnCancel.disabled = false;
      rstUpdateGoBtn();
    }
  });

  // ===== Kéo tự động 1 chạm toàn bộ dữ liệu CME & Biểu mẫu cũ từ Google Apps Script về D1 =====
  $('btnCmeMigrateGo')?.addEventListener('click', async function () {
    if (!isAdminActive()) return say('🔒 Chỉ tài khoản Admin mới có quyền kéo dữ liệu cũ về D1!', false);
    const gasUrl = ($('cmeMigUrl')?.value || '').trim();
    const gasUser = ($('cmeMigUser')?.value || '').trim();
    const gasPass = ($('cmeMigPass')?.value || '');
    const incCme = !!$('cmeMigIncCme')?.checked;
    const incTpl = !!$('cmeMigIncTpl')?.checked;
    if (!/^https?:\/\//.test(gasUrl)) return say('⚠️ Đường dẫn Google Apps Script không hợp lệ.', false);
    if (!incCme && !incTpl) return say('⚠️ Hãy chọn ít nhất 1 mục cần kéo (CME hoặc Biểu mẫu).', false);
    if (incCme && (!gasUser || !gasPass)) {
      if (!incTpl) return say('⚠️ Vui lòng nhập tài khoản & mật khẩu Admin CME cũ để đọc dữ liệu CME.', false);
      if (!confirm('Bạn chưa nhập mật khẩu Admin CME cũ nên sẽ CHỈ kéo kho Biểu mẫu in nhanh (bỏ qua Hồ sơ CME & Khoa/Phòng).\n\nTiếp tục kéo Biểu mẫu luôn?')) return;
    }

    const wrap = $('cmeMigProgWrap'), bar = $('cmeMigProgBar'), txt = $('cmeMigProgTxt'), logBox = $('cmeMigLog');
    if (wrap) wrap.style.display = '';
    if (bar) bar.style.width = '4%';
    if (logBox) logBox.innerHTML = '';
    const log = (msg, err) => {
      if (txt) txt.textContent = msg;
      if (logBox) {
        logBox.innerHTML += `<div style="color:${err ? '#dc2626' : '#0f172a'};">${esc(msg)}</div>`;
        logBox.scrollTop = logBox.scrollHeight;
      }
    };
    const gasPost = async (payload) => {
      const r = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error('Google Apps Script HTTP ' + r.status);
      return r.json();
    };
    const d1Post = async (payload) => {
      const r = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ action: 'cc_cme', user: loggedUser, token: loggedToken }, payload)),
      });
      return r.json();
    };

    this.disabled = true;
    const oldLbl = this.textContent;
    this.textContent = '⏳ Đang kéo dữ liệu về Cloudflare D1...';
    let sumDep = 0, sumCme = 0, sumAudit = 0, sumTplOk = 0, sumTplErr = 0;

    try {
      // Phần 1: Kéo Khoa/Phòng, Hồ sơ CME, Gán khoa tài khoản, Nhật ký (khi có mật khẩu Admin CME cũ)
      if (incCme && gasUser && gasPass) {
        log('1/4 Đang đăng nhập Google Apps Script CME cũ...');
        const lg = await gasPost({ action: 'login', username: gasUser, password: gasPass });
        const gasTok = lg && lg.session && (lg.session.token || lg.session);
        if (!lg || (!lg.success && lg.status !== 'success') || !gasTok) {
          throw new Error('Đăng nhập CME cũ thất bại: ' + ((lg && lg.message) || 'Sai tài khoản/mật khẩu'));
        }
        if (bar) bar.style.width = '18%';
        log('2/4 Đang tải Khoa/Phòng, Hồ sơ CME, Tài khoản & Nhật ký từ Google Sheets cũ...');
        const [rDep, rCme, rUsr, rAud] = await Promise.all([
          gasPost({ action: 'getDepartments', token: gasTok }).catch(() => ({ data: [] })),
          gasPost({ action: 'getCME', token: gasTok }).catch(() => ({ data: [] })),
          gasPost({ action: 'getUsers', token: gasTok }).catch(() => ({ data: [] })),
          gasPost({ action: 'getAudit', token: gasTok }).catch(() => ({ data: [] })),
        ]);
        const deps = (rDep && Array.isArray(rDep.data)) ? rDep.data : [];
        const cmes = (rCme && Array.isArray(rCme.data)) ? rCme.data : [];
        const usrs = (rUsr && Array.isArray(rUsr.data)) ? rUsr.data : [];
        const auds = (rAud && Array.isArray(rAud.data)) ? rAud.data : [];
        log(`   → Đọc được: ${deps.length} Khoa/Phòng, ${cmes.length} CME, ${usrs.length} tài khoản, ${auds.length} nhật ký.`);
        if (bar) bar.style.width = '38%';

        log('3/4 Đang ghi Khoa/Phòng, CME & Nhật ký vào Cloudflare D1...');
        // Chia đợt 200 CME để không quá tải
        const cmeChunk = 200;
        const nLoops = Math.max(1, Math.ceil(cmes.length / cmeChunk));
        for (let ci = 0; ci < nLoops; ci++) {
          const partCme = cmes.slice(ci * cmeChunk, (ci + 1) * cmeChunk);
          const sv = await d1Post({
            op: 'migrate_batch',
            departments: ci === 0 ? deps : [],
            cmeRecords: partCme,
            users: ci === 0 ? usrs : [],
            auditLogs: ci === 0 ? auds : [],
          });
          if (!sv || !sv.success) throw new Error('Lỗi ghi D1: ' + ((sv && sv.message) || 'không rõ'));
          if (sv.counts) {
            sumDep += sv.counts.departments || 0;
            sumCme += sv.counts.cmeRecords || 0;
            sumAudit += sv.counts.auditLogs || 0;
          }
        }
        try { await gasPost({ action: 'logout', token: gasTok }); } catch (e) {}
        log(`✅ Đã chuyển xong CME lên D1 (${sumDep} Khoa/Phòng, ${sumCme} CME, ${sumAudit} nhật ký).`);
      }

      // Phần 2: Kéo toàn bộ file Biểu mẫu in nhanh từ Google Drive cũ sang D1
      if (incTpl) {
        if (bar) bar.style.width = '50%';
        log('4/4 Đang lấy danh sách Biểu mẫu in nhanh từ Google Apps Script cũ...');
        const rLst = await gasPost({ action: 'listTemplates' });
        const tpls = (rLst && rLst.success && Array.isArray(rLst.data)) ? rLst.data : [];
        log(`   → Tìm thấy ${tpls.length} biểu mẫu cần kéo về D1.`);
        for (let i = 0; i < tpls.length; i++) {
          const t = tpls[i];
          const pct = 50 + Math.round(((i + 1) / Math.max(1, tpls.length)) * 48);
          if (bar) bar.style.width = pct + '%';
          log(`   ⏳ [${i + 1}/${tpls.length}] Đang tải & lưu "${t.title || t.fileName || t.id}"...`);
          try {
            const rf = await gasPost({ action: 'getTemplateFile', id: t.id });
            if (!rf || !rf.success || !rf.data) throw new Error((rf && rf.message) || 'Không đọc được nội dung file');
            const st = await d1Post({
              op: 'migrate_template',
              id: t.id,
              title: t.title || '',
              group: t.group || 'Khác',
              description: t.description || '',
              fileName: rf.name || t.fileName || ((t.title || 'bieumau') + (t.ext ? '.' + t.ext : '')),
              ext: t.ext || '',
              mime: rf.mime || t.mime || 'application/octet-stream',
              size: t.size || 0,
              data: rf.data,
            });
            if (!st || !st.success) throw new Error((st && st.message) || 'Lỗi lưu D1');
            sumTplOk++;
          } catch (te) {
            sumTplErr++;
            log(`   ⚠️ Bỏ qua "${t.title || t.id}": ${te.message}`, true);
          }
        }
      }

      if (bar) bar.style.width = '100%';
      const summary = `✅ Hoàn tất kéo dữ liệu về Cloudflare D1: ${sumDep} Khoa/Phòng · ${sumCme} CME · ${sumAudit} nhật ký · ${sumTplOk} biểu mẫu` + (sumTplErr ? ` (${sumTplErr} lỗi)` : '') + '.';
      log(summary);
      say(summary, sumTplErr === 0);
      if (typeof window.loadDbStats === 'function') window.loadDbStats();
      if (typeof window.notifyCcddAuth === 'function') window.notifyCcddAuth();
    } catch (e) {
      log('❌ Lỗi kéo dữ liệu: ' + e.message, true);
      say('❌ ' + e.message, false);
    } finally {
      this.disabled = false;
      this.textContent = oldLbl;
    }
  });

  // ---- Chuyển sub-tab trong 🏷️ Danh mục ----
  let activeSub = 'kh';
  let khRows = [], hlRows = [], duRows = [];

  function showSub(sub) {
    activeSub = sub;
    document.querySelectorAll('#catSubTabs .emp-tab').forEach((b) => b.classList.toggle('active', b.dataset.cat === sub));
    ['kh', 'hl', 'du'].forEach((k) => { const el = $('catPane_' + k); if (el) el.style.display = k === sub ? '' : 'none'; });
    if (sub === 'kh') loadKh();
    else if (sub === 'hl') loadHl();
    else if (sub === 'du') loadDu();
  }
  document.querySelectorAll('#catSubTabs .emp-tab').forEach((b) => b.addEventListener('click', () => showSub(b.dataset.cat)));
  window.catOpenTab = function () { showSub(activeSub || 'kh'); };

  // ==================== 1. KÝ HIỆU CHẤM CÔNG ====================
  function renderKh() {
    const wrap = $('catKhWrap'); if (!wrap) return;
    if (!khRows.length) {
      wrap.innerHTML = '<div style="padding:18px; text-align:center; color:#64748b;">Chưa có ký hiệu nào. Bấm "➕ Thêm ký hiệu".</div>';
      return;
    }
    wrap.innerHTML = `<table style="width:100%; border-collapse:collapse; font-size:0.74rem;">
      <thead><tr style="background:#f1f5f9; position:sticky; top:0; z-index:2;">
        <th style="padding:5px 4px; border-bottom:1px solid #cbd5e1; width:64px;">Mã</th>
        <th style="padding:5px 4px; border-bottom:1px solid #cbd5e1; min-width:140px; text-align:left;">Mô tả</th>
        <th style="padding:5px 4px; border-bottom:1px solid #cbd5e1; width:46px;">Màu</th>
        <th style="padding:5px 4px; border-bottom:1px solid #cbd5e1; width:74px;">Nhóm</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:44px;" title="Công hưởng lương">Lương</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:44px;" title="Nghỉ không lương">K.Lg</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:44px;" title="Công BHXH">BHXH</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:58px;" title="Hệ số độc hại (0 / 0.5 / 1)">Độc hại</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:42px;" title="Tính là phiên trực">Trực</th>
        <th style="padding:5px 3px; border-bottom:1px solid #cbd5e1; width:48px;" title="Trực lễ (x2 nghỉ bù)">Trực lễ</th>
        <th style="padding:5px 4px; border-bottom:1px solid #cbd5e1; width:82px;">Thứ tự / Xóa</th>
      </tr></thead><tbody>` + khRows.map((x, i) => `
      <tr class="cat-kh-row" data-i="${i}" style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:3px;"><input type="text" class="ckh-ma" value="${escAttr(x.ma)}" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 4px; font-size:13px !important; font-weight:800; text-align:center;"></td>
        <td style="padding:3px;"><input type="text" class="ckh-lbl" value="${escAttr(x.label)}" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 5px; font-size:13px !important;"></td>
        <td style="padding:3px; text-align:center;"><input type="color" class="ckh-col" value="${/^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '#16a34a'}" style="width:32px; height:26px; border:1px solid #cbd5e1; border-radius:4px; padding:1px; cursor:pointer;"></td>
        <td style="padding:3px;"><input type="text" class="ckh-grp" value="${escAttr(x.group || '')}" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 4px; font-size:12px !important;"></td>
        <td style="text-align:center;"><input type="checkbox" class="ckh-lg"${x.luong > 0 ? ' checked' : ''}></td>
        <td style="text-align:center;"><input type="checkbox" class="ckh-kl"${x.khongluong > 0 ? ' checked' : ''}></td>
        <td style="text-align:center;"><input type="checkbox" class="ckh-bh"${x.bhxh > 0 ? ' checked' : ''}></td>
        <td style="padding:3px;"><input type="number" class="ckh-dh" step="0.5" min="0" max="2" value="${x.dochai ?? 0}" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 4px; font-size:13px !important; text-align:center;"></td>
        <td style="text-align:center;"><input type="checkbox" class="ckh-tr"${x.truc > 0 ? ' checked' : ''}></td>
        <td style="text-align:center;"><input type="checkbox" class="ckh-tl"${x.trucle > 0 ? ' checked' : ''}></td>
        <td style="padding:3px; text-align:center; white-space:nowrap;">
          <button type="button" data-mv="-1"${i === 0 ? ' disabled' : ''} style="padding:2px 5px; border:1px solid #cbd5e1; border-radius:4px; background:#fff; cursor:pointer;">▲</button>
          <button type="button" data-mv="1"${i === khRows.length - 1 ? ' disabled' : ''} style="padding:2px 5px; border:1px solid #cbd5e1; border-radius:4px; background:#fff; cursor:pointer;">▼</button>
          <button type="button" data-rm="1" style="padding:2px 5px; border:1px solid #fca5a5; border-radius:4px; background:#fff; color:#dc2626; cursor:pointer;">✕</button>
        </td>
      </tr>`).join('') + '</tbody></table>';
  }
  function syncKhDom() {
    document.querySelectorAll('#catKhWrap tr.cat-kh-row').forEach((tr) => {
      const i = +tr.dataset.i; if (!khRows[i]) return;
      khRows[i] = {
        ma: tr.querySelector('.ckh-ma').value.trim(),
        label: tr.querySelector('.ckh-lbl').value.trim(),
        color: tr.querySelector('.ckh-col').value,
        group: tr.querySelector('.ckh-grp').value.trim(),
        luong: tr.querySelector('.ckh-lg').checked ? 1 : 0,
        khongluong: tr.querySelector('.ckh-kl').checked ? 1 : 0,
        bhxh: tr.querySelector('.ckh-bh').checked ? 1 : 0,
        dochai: parseFloat(tr.querySelector('.ckh-dh').value) || 0,
        truc: tr.querySelector('.ckh-tr').checked ? 1 : 0,
        trucle: tr.querySelector('.ckh-tl').checked ? 1 : 0,
      };
    });
  }
  async function loadKh() {
    const wrap = $('catKhWrap'); if (wrap) wrap.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b;">⏳ Đang tải ký hiệu...</div>';
    const r = await apiFetch('GET', 'kyhieu', { fresh: 1, _: Date.now() });
    if (!r || !r.success) { if (wrap) wrap.innerHTML = '<div style="padding:16px; color:#dc2626;">Không tải được danh sách ký hiệu.</div>'; return; }
    khRows = (r.list || []).map((x) => ({
      ma: x.ma || '', label: x.label || '', color: x.color || '#16a34a', group: x.group || '',
      luong: x.luong > 0 ? 1 : 0, khongluong: x.khongluong > 0 ? 1 : 0, bhxh: x.bhxh > 0 ? 1 : 0,
      dochai: Number(x.dochai) || 0, truc: x.truc > 0 ? 1 : 0, trucle: x.trucle > 0 ? 1 : 0,
    }));
    renderKh();
  }
  $('btnCatKhReload')?.addEventListener('click', loadKh);
  $('btnCatKhAdd')?.addEventListener('click', () => {
    syncKhDom();
    khRows.push({ ma: '', label: '', color: '#16a34a', group: '', luong: 1, khongluong: 0, bhxh: 0, dochai: 0, truc: 0, trucle: 0 });
    renderKh();
    const ins = document.querySelectorAll('#catKhWrap .ckh-ma');
    if (ins.length) ins[ins.length - 1].focus();
  });
  $('catKhWrap')?.addEventListener('click', (e) => {
    const tr = e.target.closest('tr.cat-kh-row'); if (!tr) return;
    const i = +tr.dataset.i;
    const bMv = e.target.closest('[data-mv]');
    if (bMv) {
      syncKhDom();
      const j = i + Number(bMv.dataset.mv);
      if (j >= 0 && j < khRows.length) { const tmp = khRows[i]; khRows[i] = khRows[j]; khRows[j] = tmp; renderKh(); }
      return;
    }
    if (e.target.closest('[data-rm]')) {
      syncKhDom();
      if (khRows.length <= 1) return say('⚠️ Phải giữ ít nhất 1 ký hiệu.', false);
      if (!confirm(`Xóa ký hiệu "${khRows[i].ma || '(trống)'}"?`)) return;
      khRows.splice(i, 1); renderKh();
    }
  });
  $('btnCatKhSave')?.addEventListener('click', async function () {
    syncKhDom();
    const valid = khRows.filter((x) => x.ma);
    if (!valid.length) return say('⚠️ Danh sách ký hiệu trống.', false);
    const seen = new Set();
    for (const x of valid) {
      const k = x.ma.toUpperCase();
      if (seen.has(k)) return say(`⚠️ Ký hiệu "${x.ma}" bị trùng lặp.`, false);
      seen.add(k);
    }
    this.disabled = true; this.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'kh_save', { user: loggedUser, token: loggedToken, list: JSON.stringify(valid) });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !!(r && r.success));
      if (r && r.success) {
        await refreshKyHieu();
        if (typeof fillBulkKyHieu === 'function') fillBulkKyHieu();
        if (ngayInput && ngayInput.value) loadDay(ngayInput.value);
      }
    } catch (e) { say('❌ Lỗi: ' + e.message, false); }
    finally { this.disabled = false; this.textContent = '💾 Lưu ký hiệu'; }
  });

  // ==================== 2. NGÀY LỄ / NGHỈ BÙ / LÀM BÙ ====================
  function fillHlYearOptions() {
    const sel = $('catHlYear'); if (!sel) return;
    const cur = sel.value;
    const curY = new Date().getFullYear();
    const ys = new Set([String(curY), String(curY + 1)]);
    hlRows.forEach((r) => { if (r.ngay && /^\d{4}/.test(r.ngay)) ys.add(r.ngay.slice(0, 4)); });
    const sorted = [...ys].sort().reverse();
    sel.innerHTML = '<option value="">Tất cả năm (' + hlRows.length + ')</option>' + sorted.map((y) => `<option value="${y}">Năm ${y}</option>`).join('');
    if (cur && ys.has(cur)) sel.value = cur;
  }
  function renderHl() {
    const wrap = $('catHlWrap'); if (!wrap) return;
    const fy = ($('catHlYear') && $('catHlYear').value) || '';
    const indexed = hlRows.map((x, i) => ({ x, i })).filter(({ x }) => !fy || !x.ngay || x.ngay.startsWith(fy));
    if (!indexed.length) {
      wrap.innerHTML = '<div style="padding:18px; text-align:center; color:#64748b;">Chưa có ngày lễ nào trong năm đang chọn. Bấm <b>✨ Thêm lễ cố định năm</b> hoặc <b>➕ Thêm ngày</b>.</div>';
      return;
    }
    wrap.innerHTML = `<table style="width:100%; border-collapse:collapse; font-size:0.75rem;">
      <thead><tr style="background:#fef3c7; position:sticky; top:0; z-index:2;">
        <th style="padding:5px 6px; border-bottom:1px solid #fcd34d; width:148px;">Ngày</th>
        <th style="padding:5px 6px; border-bottom:1px solid #fcd34d; width:136px;">Loại ngày</th>
        <th style="padding:5px 6px; border-bottom:1px solid #fcd34d; text-align:left;">Tên ngày lễ / Ghi chú</th>
        <th style="padding:5px 6px; border-bottom:1px solid #fcd34d; width:46px;">Xóa</th>
      </tr></thead><tbody>` + indexed.map(({ x, i }) => `
      <tr class="cat-hl-row" data-i="${i}" style="border-bottom:1px solid #fef3c7;">
        <td style="padding:4px;"><input type="date" class="chl-ngay" value="${escAttr(x.ngay)}" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 5px; font-size:13px !important;"></td>
        <td style="padding:4px;"><select class="chl-type" style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 4px; font-size:13px !important; background:#fff; color:#0f172a;">
          <option value="le"${x.type === 'le' ? ' selected' : ''}>🌟 Ngày lễ (TL)</option>
          <option value="tet"${x.type === 'tet' ? ' selected' : ''}>🧧 Ngày Tết (TT)</option>
          <option value="nghi_bu"${x.type === 'nghi_bu' ? ' selected' : ''}>🛋️ Nghỉ bù lễ</option>
          <option value="lam_bu"${x.type === 'lam_bu' ? ' selected' : ''}>💼 Làm bù</option>
        </select></td>
        <td style="padding:4px;"><input type="text" class="chl-ten" value="${escAttr(x.ten)}" placeholder="Vd: Tết Dương lịch / Nghỉ bù 30/4..." style="width:100%; border:1px solid #cbd5e1; border-radius:5px; padding:3px 6px; font-size:13px !important;"></td>
        <td style="padding:4px; text-align:center;"><button type="button" data-rm="1" style="padding:2px 7px; border:1px solid #fca5a5; border-radius:5px; background:#fff; color:#dc2626; cursor:pointer;">✕</button></td>
      </tr>`).join('') + '</tbody></table>';
  }
  function syncHlDom() {
    document.querySelectorAll('#catHlWrap tr.cat-hl-row').forEach((tr) => {
      const i = +tr.dataset.i; if (!hlRows[i]) return;
      hlRows[i].ngay = tr.querySelector('.chl-ngay').value;
      hlRows[i].type = tr.querySelector('.chl-type').value;
      hlRows[i].ten = tr.querySelector('.chl-ten').value.trim();
    });
  }
  function formatHlTen(ten, type) {
    let clean = String(ten || '').trim();
    const low = clean.toLowerCase();
    if (type === 'nghi_bu') {
      if (!low.includes('nghỉ bù') && !low.includes('nghi bu')) clean = clean ? 'Nghỉ bù - ' + clean : 'Nghỉ bù lễ';
    } else if (type === 'lam_bu') {
      if (!low.includes('làm bù') && !low.includes('lam bu')) clean = clean ? 'Làm bù - ' + clean : 'Làm bù';
    } else if (type === 'tet') {
      clean = clean.replace(/^(nghỉ bù|nghi bu|làm bù|lam bu)\s*[-–:]?\s*/i, '').trim();
      if (!isTetNameClient(clean)) clean = clean ? 'Tết Nguyên đán - ' + clean : 'Tết Nguyên đán';
    } else {
      clean = clean.replace(/^(nghỉ bù|nghi bu|làm bù|lam bu)\s*[-–:]?\s*/i, '').trim() || 'Ngày lễ';
    }
    return clean;
  }
  async function loadHl() {
    const wrap = $('catHlWrap'); if (wrap) wrap.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b;">⏳ Đang tải ngày lễ...</div>';
    const r = await apiFetch('POST', 'holiday_raw', { user: loggedUser, token: loggedToken });
    if (!r || !r.success) { if (wrap) wrap.innerHTML = '<div style="padding:16px; color:#dc2626;">⚠️ ' + esc((r && r.message) || 'Không tải được danh sách ngày lễ.') + '</div>'; return; }
    hlRows = (r.list || []).map((x) => ({ ngay: x.ngay || '', ten: x.ten || '', type: x.type || 'le' }));
    fillHlYearOptions();
    renderHl();
  }
  $('catHlYear')?.addEventListener('change', () => { syncHlDom(); renderHl(); });
  $('btnCatHlAdd')?.addEventListener('click', () => {
    syncHlDom();
    const fy = ($('catHlYear') && $('catHlYear').value) || String(new Date().getFullYear() + 1);
    hlRows.unshift({ ngay: fy + '-01-01', type: 'le', ten: '' });
    renderHl();
    const ins = document.querySelectorAll('#catHlWrap .chl-ten');
    if (ins.length) ins[0].focus();
  });
  $('btnCatHlQuick')?.addEventListener('click', () => {
    syncHlDom();
    const defY = ($('catHlYear') && $('catHlYear').value) || String(new Date().getFullYear() + 1);
    const yStr = prompt('Nhập năm dương lịch muốn thêm sẵn Ngày lễ (TL) & Tết Nguyên đán (TT) theo lịch Dương + Âm:', defY);
    if (!yStr || !/^\d{4}$/.test(yStr.trim())) return;
    const y = yStr.trim(), yn = parseInt(y, 10);
    const preset = [
      { ngay: y + '-01-01', type: 'le', ten: 'Tết Dương lịch' },
      { ngay: y + '-04-30', type: 'le', ten: 'Ngày Giải phóng miền Nam 30/4' },
      { ngay: y + '-05-01', type: 'le', ten: 'Ngày Quốc tế Lao động 1/5' },
      { ngay: y + '-09-02', type: 'le', ten: 'Ngày Quốc khánh 2/9' },
    ];
    if (typeof solarToLunarVN === 'function') {
      const dt = new Date(yn, 0, 1);
      while (dt.getFullYear() === yn) {
        const dd = dt.getDate(), mm = dt.getMonth() + 1;
        const al = solarToLunarVN(dd, mm, yn);
        const iso = `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        if (!al.leap && al.month === 1 && al.day >= 1 && al.day <= 5) {
          preset.push({ ngay: iso, type: 'tet', ten: `Tết Nguyên đán (Mùng ${al.day} Tết)` });
        } else if (!al.leap && al.month === 3 && al.day === 10) {
          preset.push({ ngay: iso, type: 'le', ten: 'Giỗ Tổ Hùng Vương (10/3 ÂL)' });
        }
        dt.setDate(dt.getDate() + 1);
      }
    }
    const have = new Set(hlRows.map((r) => r.ngay));
    let added = 0;
    preset.forEach((it) => { if (!have.has(it.ngay)) { hlRows.push(it); added++; } });
    hlRows.sort((a, b) => a.ngay.localeCompare(b.ngay));
    fillHlYearOptions();
    if ($('catHlYear')) $('catHlYear').value = y;
    renderHl();
    say(added ? `✅ Đã thêm ${added} ngày lễ (TL) & Tết Nguyên đán Mùng 1–5 (TT) năm ${y}. Kiểm tra lại rồi bấm 💾 Lưu ngày lễ.` : `ℹ️ Các ngày lễ & Tết năm ${y} đã có sẵn.`, true);
  });
  $('catHlWrap')?.addEventListener('click', (e) => {
    const tr = e.target.closest('tr.cat-hl-row'); if (!tr) return;
    if (e.target.closest('[data-rm]')) {
      syncHlDom();
      hlRows.splice(+tr.dataset.i, 1);
      renderHl();
    }
  });
  $('btnCatHlSave')?.addEventListener('click', async function () {
    syncHlDom();
    const out = [], seen = new Set();
    for (const r of hlRows) {
      if (!r.ngay || !/^\d{4}-\d{2}-\d{2}$/.test(r.ngay)) continue;
      if (seen.has(r.ngay)) return say(`⚠️ Ngày ${r.ngay} bị trùng lặp.`, false);
      seen.add(r.ngay);
      out.push({ ngay: r.ngay, ten: formatHlTen(r.ten, r.type) });
    }
    out.sort((a, b) => a.ngay.localeCompare(b.ngay));
    this.disabled = true; this.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'holiday_save', { user: loggedUser, token: loggedToken, list: JSON.stringify(out) });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !!(r && r.success));
      if (r && r.success) {
        const hlRes = await apiFetch('GET', 'holidays');
        if (hlRes && hlRes.success && Array.isArray(hlRes.holidays)) {
          setHolidaysFromList(hlRes.holidays);
          try { localStorage.setItem('holidays', JSON.stringify(hlRes.holidays)); } catch (e) {}
          if (ngayInput && ngayInput.value) updateDateDisplay(ngayInput.value);
        }
        monthTrucCache = {}; monthDataCache = {};
        if (typeof bcMonthCache === 'object' && bcMonthCache) Object.keys(bcMonthCache).forEach(k => delete bcMonthCache[k]);
        if (typeof loadDay === 'function' && ngayInput && ngayInput.value) loadDay(ngayInput.value);
        loadHl();
      }
    } catch (e) { say('❌ Lỗi: ' + e.message, false); }
    finally { this.disabled = false; this.textContent = '💾 Lưu ngày lễ'; }
  });

  // ==================== 3. DƯ THÁNG TRƯỚC ====================
  function renderDu() {
    const wrap = $('catDuWrap'); if (!wrap) return;
    if (!duRows.length) {
      wrap.innerHTML = '<div style="padding:18px; text-align:center; color:#64748b;">Không có danh sách nhân viên trong tháng này.</div>';
      return;
    }
    wrap.innerHTML = `<table style="width:100%; border-collapse:collapse; font-size:0.76rem;">
      <thead><tr style="background:#dcfce7; position:sticky; top:0; z-index:2;">
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; width:36px;">TT</th>
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; text-align:left;">Họ và tên</th>
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; width:82px;">Chức danh</th>
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; width:105px;">Dư đầu tháng</th>
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; width:105px;">Còn hiện tại</th>
        <th style="padding:5px 6px; border-bottom:1px solid #86efac; width:125px;">Dư nhập tay</th>
      </tr></thead><tbody>` + duRows.map((x, i) => `
      <tr class="cat-du-row" data-ten="${escAttr(x.ten)}" style="border-bottom:1px solid #dcfce7;">
        <td style="padding:4px 6px; text-align:center; color:#64748b;">${i + 1}</td>
        <td style="padding:4px 6px; font-weight:700; color:#0f172a;">${esc(x.ten)}</td>
        <td style="padding:4px 6px; text-align:center; color:#475569;">${esc(x.cd)}</td>
        <td style="padding:4px 6px; text-align:center; font-weight:700; color:#7c3aed;">${x.duTruoc === '' ? '—' : x.duTruoc}</td>
        <td style="padding:4px 6px; text-align:center; font-weight:700; color:${Number(x.du) < 0 ? '#dc2626' : '#16a34a'};">${x.du === '' ? '—' : x.du}</td>
        <td style="padding:4px 6px;"><input type="number" step="0.5" class="cdu-in" value="${x.manualDu === '' ? '' : escAttr(String(x.manualDu))}" placeholder="Tự động" style="width:100%; border:1px solid #86efac; border-radius:5px; padding:3px 6px; font-size:13px !important; text-align:center; font-weight:700;"></td>
      </tr>`).join('') + '</tbody></table>';
  }
  async function loadDu() {
    const mEl = $('catDuMonth');
    if (mEl && !mEl.value) mEl.value = (ngayInput && ngayInput.value ? ngayInput.value : todayStr()).slice(0, 7);
    const thang = mEl ? mEl.value : todayStr().slice(0, 7);
    const wrap = $('catDuWrap'); if (wrap) wrap.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b;">⏳ Đang tải số dư tháng ' + esc(thang) + '...</div>';
    const r = await apiFetch('POST', 'du_truoc_get', { user: loggedUser, token: loggedToken, thang });
    if (!r || !r.success) { if (wrap) wrap.innerHTML = '<div style="padding:16px; color:#dc2626;">⚠️ ' + esc((r && r.message) || 'Không tải được dữ liệu.') + '</div>'; return; }
    duRows = r.list || [];
    renderDu();
  }
  $('btnCatDuLoad')?.addEventListener('click', loadDu);
  $('catDuMonth')?.addEventListener('change', loadDu);
  $('btnCatDuWarm')?.addEventListener('click', async function () {
    this.disabled = true; const old = this.textContent; this.textContent = '⏳ Đang tính...';
    try {
      const r = await apiFetch('POST', 'du_warm', { user: loggedUser, token: loggedToken });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lỗi tính đệm.'), !!(r && r.success));
    } catch (e) { say('❌ Lỗi: ' + e.message, false); }
    finally { this.disabled = false; this.textContent = old; }
  });
  $('btnCatDuSave')?.addEventListener('click', async function () {
    const thang = $('catDuMonth').value;
    if (!thang) return;
    const list = [...document.querySelectorAll('#catDuWrap tr.cat-du-row')].map((tr) => ({
      ten: tr.dataset.ten,
      du: tr.querySelector('.cdu-in').value.trim(),
    }));
    this.disabled = true; this.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'du_truoc_save', { user: loggedUser, token: loggedToken, thang, list: JSON.stringify(list) });
      say((r && r.success ? '✅ ' : '⚠️ ') + ((r && r.message) || 'Lưu thất bại.'), !!(r && r.success));
      if (r && r.success) {
        await loadDu();
        if (ngayInput && ngayInput.value && ngayInput.value.slice(0, 7) >= thang) loadDay(ngayInput.value);
      }
    } catch (e) { say('❌ Lỗi: ' + e.message, false); }
    finally { this.disabled = false; this.textContent = '💾 Lưu dư đầu tháng'; }
  });
})();
