// ================= XẾP LỊCH TRỰC (LichXep.gs) =================
(function () {
    const CA_LABEL = { N: 'N', D: 'Đ', '24': '24', P: 'P' };
    const DOW_TXT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let xl = { thang: '', nhom: 'BS', dp: false, xlDpShow: false, so: 1, days: 31, staff: [], grid: {}, daiNgay: [], swaps: [], chotRules: [], canEdit: false, isAdmin: false, brush: '12', lastBrushNhom: '', dirty: false, busy: false, view: 'tuan', seg: 0, selDay: 1, goLast: false, goDay: 0 };
    const xlEffNhom = (base) => (base || xl.nhom) + (xl.dp ? '_DP' : '');
    const defaultBrushFor = nhom => nhom === 'DD' ? '24' : '12';
    // Ghi nhớ & tự động đồng bộ lựa chọn gần nhất (ca trực 12h/24h/Phép & số người/tua) trên cả máy này (localStorage) lẫn Cloudflare D1
    const xlRemember = (k, v) => {
        const payload = JSON.stringify({ v: String(v), ts: Date.now() });
        try {
            localStorage.setItem('xl_' + k + '_' + xlEffNhom(), payload);
            if (!xl.dp) localStorage.setItem('xl_' + k + '_' + xl.nhom, payload);
        } catch (e) {}
    };
    const xlRecallMeta = (k) => {
        const keys = [xlEffNhom(), xl.nhom];
        for (const keySuffix of keys) {
            try {
                const raw = localStorage.getItem('xl_' + k + '_' + keySuffix);
                if (raw === null || raw === '') continue;
                if (raw.startsWith('{')) {
                    const obj = JSON.parse(raw);
                    if (obj && obj.v !== undefined && obj.v !== '') return { v: String(obj.v), ts: Number(obj.ts) || 0 };
                } else {
                    return { v: String(raw), ts: 0 };
                }
            } catch (e) {}
        }
        return null;
    };
    const xlRecall = k => { const m = xlRecallMeta(k); return m ? m.v : null; };

    const xlPrefTimers = {};
    const xlPrefPendingByKey = {};
    function syncXlPrefToD1(patch, opts) {
        if (!xl.canEdit || !isLoggedIn()) return Promise.resolve(null);
        const o = opts || {};
        const targetNhom = o.nhom || xlEffNhom();
        const targetThang = o.thang || xl.thang || $('xlThang')?.value || '';
        const k = targetNhom + '|' + targetThang;
        xlPrefPendingByKey[k] = Object.assign({}, xlPrefPendingByKey[k] || {}, patch || {});
        const flush = async () => {
            const sendPatch = Object.assign({}, xlPrefPendingByKey[k] || {});
            delete xlPrefPendingByKey[k];
            delete xlPrefTimers[k];
            const params = {
                nhom: targetNhom,
                thang: targetThang,
                user: loggedUser || '',
                token: loggedToken || '',
            };
            if (sendPatch.ca) params.ca = sendPatch.ca;
            if (sendPatch.so_nguoi) params.so_nguoi = sendPatch.so_nguoi;
            if (!params.ca && !params.so_nguoi) return null;
            try {
                return await apiFetch('POST', 'xl_pref_save', params);
            } catch (e) {
                return null;
            }
        };
        if (xlPrefTimers[k]) clearTimeout(xlPrefTimers[k]);
        if (o.immediate) return flush();
        return new Promise((resolve) => {
            xlPrefTimers[k] = setTimeout(() => { flush().then(resolve); }, 260);
        });
    }
    function setBrush(ca) {
        xl.brush = ca;
        document.querySelectorAll('#xlBrush .xl-b').forEach(x => x.classList.toggle('on', x.dataset.ca === ca));
    }
    const DN_PRESETS = [
        { kind: 'P',  defMa: 'P',  icon: '🏖️', short: 'Phép',       label: 'Nghỉ phép',  re: /PHEP/ },
        { kind: 'PS', defMa: 'P/+', icon: '🌅', short: 'Nghỉ sáng',  label: 'Sáng phép / Chiều làm',  re: /SANG PHEP/ },
        { kind: 'PC', defMa: '+/P', icon: '🌇', short: 'Nghỉ chiều', label: 'Sáng làm / Chiều phép',  re: /CHIEU PHEP/ },
        { kind: 'TC', defMa: 'TC', icon: '🏥', short: 'T.cường',    label: 'Tăng cường', re: /TANG CUONG|(^|[^A-Z])TC([^A-Z]|$)/ },
        { kind: 'HS', defMa: 'HS', icon: '👶', short: 'Hậu sản',    label: 'Hậu sản',    re: /HAU SAN|THAI SAN/ },
        { kind: 'H',  defMa: 'H',  icon: '📚', short: 'Đi học',     label: 'Đi học',     re: /DI HOC|(^|[^A-Z])HOC([^A-Z]|$)/ },
        { kind: 'CT', defMa: 'CT', icon: '💼', short: 'C.tác',      label: 'Công tác',   re: /CONG TAC/ },
        { kind: 'B',  defMa: 'B',  icon: '🤒', short: 'Nghỉ bệnh',  label: 'Nghỉ bệnh',  re: /BENH|DUONG SUC|CON OM|(^|[^A-Z])OM([^A-Z]|$)/ }
    ];
    function xlSpecInfo(ma) {
        const raw = String(ma || '').trim(), u = raw.toUpperCase();
        const kh = KY_HIEU[raw] || Object.values(KY_HIEU || {}).find(i => i && String(i.ma).toUpperCase() === u);
        const lbl = (kh && kh.label) ? kh.label : '';
        const norm = gbNorm(lbl);
        if (u === 'P' || /PHEP/.test(norm)) return { kind: 'P', icon: '🏖️', short: 'Phép', label: lbl || 'Nghỉ phép' };
        if (u === 'HS' || u === 'TS' || /HAU SAN|THAI SAN/.test(norm)) return { kind: 'HS', icon: '👶', short: 'Hậu sản', label: lbl || 'Hậu sản' };
        if (u === 'TC' || /TANG CUONG/.test(norm)) return { kind: 'TC', icon: '🏥', short: 'T.cường', label: lbl || 'Tăng cường' };
        if (u === 'H' || /DI HOC|(^|[^A-Z])HOC([^A-Z]|$)/.test(norm)) return { kind: 'H', icon: '📚', short: 'Đi học', label: lbl || 'Đi học' };
        if (u === 'CT' || /CONG TAC/.test(norm)) return { kind: 'CT', icon: '💼', short: 'C.tác', label: lbl || 'Công tác' };
        if (u === 'B' || u === 'DS' || u === 'CÔ' || /BENH|DUONG SUC|CON OM/.test(norm)) return { kind: 'B', icon: '🤒', short: 'Bệnh', label: lbl || 'Nghỉ bệnh' };
        return { kind: 'OT', icon: '📌', short: lbl ? lbl.slice(0, 9) : raw, label: lbl || raw };
    }
    window.xlSpecInfo = xlSpecInfo;
    const xlIso = d => xl.thang + '-' + p2(d);
    const xlDmy = iso => { const p = String(iso || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso; };
    const xlDm = iso => { const p = String(iso || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : iso; };
    function dnAt(ten, d) {
        const nk = trucNorm(ten), iso = xlIso(d);
        let found = null;
        for (let i = xl.daiNgay.length - 1; i >= 0; i--) {
            const x = xl.daiNgay[i];
            if (trucNorm(x.ten) === nk && x.tu <= iso && iso <= x.den) found = x;
        }
        return found;
    }
    function collectDnPoolForExt(ext) {
        const pool = (xl.daiNgay || []).slice();
        const seen = new Set(pool.map(x => x.id || `${trucNorm(x.ten)}|${x.ma}|${x.tu}|${x.den}`));
        if (ext && Array.isArray(ext.all) && ext.all.length) {
            const adjMonths = [...new Set(ext.all.map(o => o && o.thang).filter(Boolean))];
            adjMonths.forEach(th => {
                const ad = xlAdjData(th);
                if (!ad || !Array.isArray(ad.daiNgay)) return;
                ad.daiNgay.forEach(x => {
                    const k = x.id || `${trucNorm(x.ten)}|${x.ma}|${x.tu}|${x.den}`;
                    if (seen.has(k)) return;
                    seen.add(k);
                    pool.push(x);
                });
            });
        }
        return pool;
    }
    function dnItemsInRange(ten, rFrom, rTo, ext) {
        const nk = trucNorm(ten);
        const f = rFrom || (xl.thang + '-01'), t = rTo || (xl.thang + '-' + p2(xl.days));
        return collectDnPoolForExt(ext).filter(x => trucNorm(x.ten) === nk && x.tu <= t && x.den >= f);
    }
    function dnNoteHtml(ten, rFrom, rTo, ext) {
        const arr = dnItemsInRange(ten, rFrom, rTo, ext);
        if (!arr.length) return '';
        return arr.map(x => {
            const sp = xlSpecInfo(x.ma);
            const dTxt = x.tu === x.den ? xlDm(x.tu) : `${xlDm(x.tu)}–${xlDm(x.den)}`;
            const noteTxt = (sp.kind !== 'P' && x.ghichu) ? ` (${esc(x.ghichu)})` : '';
            return `${sp.icon} ${esc(x.ma)}: ${dTxt}${noteTxt}`;
        }).join(' · ');
    }
    function syncDnBadge() {
        const mFrom = xl.thang ? xl.thang + '-01' : '', mTo = xl.thang ? xl.thang + '-' + p2(xl.days) : '';
        const cnt = mFrom ? xl.daiNgay.filter(x => x.tu <= mTo && x.den >= mFrom).length : xl.daiNgay.length;
        const bd = $('xlDnBadge');
        if (bd) { bd.textContent = String(cnt); bd.style.display = cnt ? '' : 'none'; }
    }
    // Hoàn tác / làm lại (hỗ trợ cả ngày tháng hiện tại lẫn ngày tháng kế bên trong tuần cắt tháng)
    const hist = { u: [], r: [] };
    function snap() {
        const adj = {};
        Object.keys(xlAdjCache).forEach(k => {
            const e = xlAdjCache[k];
            if (e && e.ok && e.nhom === xlEffNhom()) adj[k] = { grid: e.grid, dirty: !!e.dirty };
        });
        return JSON.stringify({ grid: xl.grid, mainDirty: !!xl.mainDirty, adj });
    }
    function restoreSnap(str) {
        let st = null;
        try { st = JSON.parse(str); } catch (e) { return; }
        if (!st || typeof st !== 'object') return;
        xl.grid = st.grid || {};
        xl.mainDirty = !!st.mainDirty;
        Object.keys(st.adj || {}).forEach(k => {
            if (xlAdjCache[k] && xlAdjCache[k].ok) {
                xlAdjCache[k].grid = st.adj[k].grid || {};
                xlAdjCache[k].dirty = !!st.adj[k].dirty;
            }
        });
    }
    let xlDraftSaveTimer = null;
    const xlDraftKey = (thangOpt, effNhomOpt) => `kcc_xl_draft_v1_${thangOpt || xl.thang}_${effNhomOpt || xlEffNhom()}`;
    function xlWriteLocalDraftNow() {
        if (!xl.canEdit || !xl.dirty || !xl.thang) return;
        try {
            const adj = {};
            Object.keys(xlAdjCache).forEach(k => {
                const e = xlAdjCache[k];
                if (e && e.ok && e.dirty && e.nhom === xlEffNhom()) adj[e.thang] = e.grid || {};
            });
            const payload = { ts: Date.now(), thang: xl.thang, nhom: xlEffNhom(), so: xl.so, grid: xl.grid || {}, adj };
            localStorage.setItem(xlDraftKey(), JSON.stringify(payload));
        } catch (e) {}
    }
    function xlScheduleLocalDraft() {
        clearTimeout(xlDraftSaveTimer);
        if (!xl.canEdit || !xl.dirty || !xl.thang) return;
        xlDraftSaveTimer = setTimeout(xlWriteLocalDraftNow, 300);
    }
    function xlClearLocalDraft(thangOpt, effNhomOpt) {
        clearTimeout(xlDraftSaveTimer);
        try { localStorage.removeItem(xlDraftKey(thangOpt, effNhomOpt)); } catch (e) {}
        if ($('xlDraftBanner')) $('xlDraftBanner').style.display = 'none';
    }
    function xlReadLocalDraft() {
        if (!xl.thang) return null;
        try {
            const raw = localStorage.getItem(xlDraftKey());
            if (!raw) return null;
            const d = JSON.parse(raw);
            if (!d || typeof d !== 'object' || !d.grid || d.thang !== xl.thang || d.nhom !== xlEffNhom()) return null;
            return d;
        } catch (e) { return null; }
    }
    function xlGridsDiffer(a, b) {
        const names = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
        for (const nm of names) {
            const ga = (a && a[nm]) || {}, gb = (b && b[nm]) || {};
            const days = new Set([...Object.keys(ga), ...Object.keys(gb)]);
            for (const d of days) {
                if (String(ga[d] || '') !== String(gb[d] || '')) return true;
            }
        }
        return false;
    }
    function xlCheckLocalDraftBanner() {
        const bar = $('xlDraftBanner'), txt = $('xlDraftText');
        if (!bar) return;
        if (!xl.canEdit) { bar.style.display = 'none'; return; }
        const dr = xlReadLocalDraft();
        if (!dr || (!xlGridsDiffer(dr.grid, xl.grid) && !Object.keys(dr.adj || {}).length)) {
            if (dr) xlClearLocalDraft();
            bar.style.display = 'none';
            return;
        }
        const dt = new Date(dr.ts || Date.now());
        const tStr = `${p2(dt.getHours())}:${p2(dt.getMinutes())} ${p2(dt.getDate())}/${p2(dt.getMonth() + 1)}`;
        if (txt) txt.innerHTML = `💾 Tìm thấy <b>bản nháp chưa lưu trên máy</b> (tự lưu lúc <b>${esc(tStr)}</b>) — bấm khôi phục để tiếp tục xếp.`;
        bar.style.display = 'flex';
    }

    function updBtns() {
        if ($('xlUndo')) $('xlUndo').disabled = !hist.u.length;
        if ($('xlRedo')) $('xlRedo').disabled = !hist.r.length;
        const sv = $('xlSave');
        if (sv) {
            sv.classList.toggle('dirty', !!xl.dirty);
            sv.textContent = xl.dp ? (xl.dirty ? '💾 Lưu Lịch dự phòng ●' : '💾 Lưu Lịch dự phòng') : (xl.dirty ? '💾 Lưu thay đổi ●' : '💾 Lưu lịch trực');
        }
        if (xl.dirty) xlScheduleLocalDraft();
    }
    function pushHist() { hist.u.push(snap()); if (hist.u.length > 100) hist.u.shift(); hist.r = []; updBtns(); }
    function undo() { if (!hist.u.length) { say('Không còn thao tác để hoàn tác', true); return; } hist.r.push(snap()); restoreSnap(hist.u.pop()); xl.dirty = true; say('↶ Đã hoàn tác'); render(); updBtns(); }
    function redo() { if (!hist.r.length) { say('Không còn thao tác để làm lại', true); return; } hist.u.push(snap()); restoreSnap(hist.r.pop()); xl.dirty = true; say('↷ Đã làm lại'); render(); updBtns(); }
    // Chốt lịch theo ngày giờ Admin cài đặt (tuần sau tự động nhân lên +7 ngày theo tuần cũ nếu chưa cài; mặc định 14:00 T6 tuần trước)
    function utcMs(iso) { const [yy, mm, dd] = String(iso || '').split('-').map(Number); return Date.UTC(yy, mm - 1, dd); }
    function isoFromUtc(ms) { const d = new Date(ms); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    function addDaysIso(iso, delta) { return isoFromUtc(utcMs(iso) + delta * 86400000); }
    function weekMonIso(y, m, day) { const d = new Date(Date.UTC(y, m - 1, day)); return isoFromUtc(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000); }
    function lockInfoForMon(monIso) {
        const rules = xl.chotRules || [];
        let best = null;
        for (let i = 0; i < rules.length; i++) { if (rules[i].tuan <= monIso) best = rules[i]; else break; }
        let ngay, gio, source, fromWeek = '';
        if (best) {
            if (best.tuan === monIso) { ngay = best.ngay; gio = best.gio; source = 'custom'; }
            else {
                const diffDays = Math.round((utcMs(monIso) - utcMs(best.tuan)) / 86400000);
                ngay = addDaysIso(best.ngay, diffDays); gio = best.gio; source = 'inherited'; fromWeek = best.tuan;
            }
        } else {
            ngay = addDaysIso(monIso, -3); gio = '14:00'; source = 'default';
        }
        const [ny, nm, nd] = ngay.split('-').map(Number), [hh, mi] = gio.split(':').map(Number);
        const dl = new Date(ny, nm - 1, nd, hh, mi, 0);
        const when = gio + ' ' + DOW_TXT[dl.getDay()] + ' ' + p2(nd) + '/' + p2(nm);
        return { tuan: monIso, ngay, gio, dl, when, source, fromWeek, past: Date.now() >= dl.getTime() };
    }
    function lockInfo(day) { return lockInfoForMon(weekMonIso(+xl.thang.slice(0, 4), +xl.thang.slice(5, 7), day)); }
    const isLocked = day => !xl.dp && !xl.isAdmin && lockInfo(day).past;
    const say = (t, bad) => { $('xlMsg').style.color = bad ? '#dc2626' : '#16a34a'; $('xlMsg').textContent = t || ''; };
    const p2 = n => String(n).padStart(2, '0');
    const curMonth = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };
    const dow = d => new Date(+xl.thang.slice(0, 4), +xl.thang.slice(5, 7) - 1, d).getDay();
    function segs() {   // các tuần (T2–CN) cắt trong phạm vi tháng
        const out = []; let st = 1;
        for (let d = 2; d <= xl.days; d++) if (dow(d) === 1) { out.push([st, d - 1]); st = d; }
        out.push([st, xl.days]); return out;
    }
    function syncSegForDay(d) {
        const sg = segs(), idx = sg.findIndex(x => d >= x[0] && d <= x[1]);
        if (idx >= 0) xl.seg = idx;
    }
    function ensureSelDayInSeg() {
        const sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)];
        const wk = xlWeekDays(seg);
        if (xl.selIso && wk.some(o => o.iso === xl.selIso)) {
            const cur = wk.find(o => o.iso === xl.selIso);
            if (cur && cur.thang === xl.thang) xl.selDay = cur.d;
            return;
        }
        if (xl.selDay < seg[0] || xl.selDay > seg[1]) xl.selDay = seg[0];
        xl.selIso = xlIso(xl.selDay);
    }
    function shiftMonth(n, last, pickDay) {
        const [y, m] = $('xlThang').value.split('-').map(Number), d = new Date(y, m - 1 + n, 1);
        $('xlThang').value = d.getFullYear() + '-' + p2(d.getMonth() + 1);
        xl.goLast = !!last;
        if (pickDay) xl.goDay = pickDay;
        xlLoad();
    }
    function nav(dir) {
        if (xl.view === 'thang') return shiftMonth(dir);
        if (xl.view === 'ngay') {
            ensureSelDayInSeg();
            const nextIso = addDaysIso(xl.selIso || xlIso(xl.selDay), dir);
            const sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)];
            if (xlWeekDays(seg).some(o => o.iso === nextIso)) {
                xl.selIso = nextIso;
                if (nextIso.slice(0, 7) === xl.thang) xl.selDay = +nextIso.slice(8, 10);
                render(); return;
            }
            const nextYm = nextIso.slice(0, 7), nextD = +nextIso.slice(8, 10);
            if (nextYm === xl.thang) { xl.selDay = nextD; xl.selIso = nextIso; syncSegForDay(nextD); render(); return; }
            $('xlThang').value = nextYm; xl.goDay = nextD; xl.selIso = nextIso; xlLoad(); return;
        }
        const s = segs(), ns = xl.seg + dir;
        if (ns < 0) {
            const wx = xlWeekExt(s[0]);
            if (wx.pre.length) {
                const prevIso = addDaysIso(wx.pre[0].iso, -1);
                $('xlThang').value = prevIso.slice(0, 7); xl.goDay = +prevIso.slice(8, 10); xl.selIso = ''; return xlLoad();
            }
            return shiftMonth(-1, true);
        }
        if (ns >= s.length) {
            const wx = xlWeekExt(s[s.length - 1]);
            if (wx.post.length) {
                const nextIso = addDaysIso(wx.post[wx.post.length - 1].iso, 1);
                $('xlThang').value = nextIso.slice(0, 7); xl.goDay = +nextIso.slice(8, 10); xl.selIso = ''; return xlLoad();
            }
            xl.seg = 0; return shiftMonth(1, false, 1);
        }
        xl.seg = ns; xl.selDay = s[ns][0]; xl.selIso = xlIso(xl.selDay); render();
    }
    function syncViewTabs() {
        document.querySelectorAll('#xlViewTabs .xl-vt').forEach(b => b.classList.toggle('on', b.dataset.v === xl.view));
        const ca = $('xlBrushCa');
        if (ca) ca.style.display = xl.view === 'ngay' ? 'none' : '';
    }

    let xlLoadSeq = 0;
    async function xlLoad(keepSeg) {
        const keep = keepSeg === true;
        if (xl.dirty) { if (!confirm('Lịch đang sửa chưa lưu, bỏ thay đổi và tải lại?')) { $('xlThang').value = xl.thang; $('xlNhom').value = xl.nhom; return; } xlClearLocalDraft(); }
        const seq = ++xlLoadSeq;
        const nwDef = nextWeekTarget();
        xl.thang = $('xlThang').value || nwDef.thang;
        if (!$('xlThang').value) $('xlThang').value = xl.thang;
        xl.nhom = $('xlNhom').value;
        $('xlGrid').innerHTML = '<div style="padding:24px; text-align:center; color:#64748b;">⏳ Đang tải lịch trực…</div>'; say('');
        const effNhom = xlEffNhom();
        const r = await apiFetch('POST', 'xl_get', { thang: xl.thang, nhom: effNhom, user: loggedUser || '', token: loggedToken || '' });
        if (seq !== xlLoadSeq) return;
        if (r && (r.ltDpShowWeeks || r.xlDpShowWeeks) && typeof window.setDpShowWeeks === 'function') window.setDpShowWeeks(r.ltDpShowWeeks, r.xlDpShowWeeks, true);
        if (r && typeof r.xlDpShow === 'boolean') xl.xlDpShow = r.xlDpShow;
        if (r && typeof r.ltDpShow === 'boolean') window.__ltDpShow = r.ltDpShow;
        if (r && r.dpApplyWeeks && typeof window.setDpApplyWeeks === 'function') window.setDpApplyWeeks(r.dpApplyWeeks, true);
        if (typeof window.syncLtDpUi === 'function') window.syncLtDpUi();
        if (r && r.hidden && xl.dp) {
            xl.dp = false;
            syncXlDpUi();
            return xlLoad(keep);
        }
        if (!r || !r.success) { $('xlGrid').innerHTML = ''; say((r && r.message) || 'Không tải được lịch trực', true); syncXlDpUi(); return; }
        xl.days = r.days; xl.so = r.soNguoi || (xl.nhom === 'DD' ? 2 : 1);
        const srvPrefTs = Number(r.prefTs) || 0;
        const localSoMeta = xlRecallMeta('so');
        const localSoVal = localSoMeta ? +localSoMeta.v : 0;
        const chuaXep = !Object.values(r.grid || {}).some(g => Object.keys(g).length);
        if (!r.soExplicit && chuaXep && localSoVal >= 1 && localSoVal <= 6 && (!srvPrefTs || (localSoMeta && localSoMeta.ts > srvPrefTs))) {
            xl.so = localSoVal;
        }
        $('xlSo').value = String(xl.so); $('xlSo').disabled = !r.canEdit; xl.staff = r.staff || []; xl.daiNgay = r.daiNgay || []; xl.swaps = Array.isArray(r.swaps) ? r.swaps : []; xl.chotRules = r.chotRules || []; if (typeof r.swapPendingCount === 'number' && typeof window.setSwapBadges === 'function') window.setSwapBadges(r.swapPendingCount); xl.canEdit = !!r.canEdit; xl.isAdmin = !!r.isAdmin; xl.dirty = false; xl.mainDirty = false; xl.selIso = ''; hist.u = []; hist.r = []; Object.keys(xlAdjCache).forEach(k => delete xlAdjCache[k]);
        const effBrushKey = xlEffNhom();
        if (xl.lastBrushNhom !== effBrushKey) {
            const localCaMeta = xlRecallMeta('ca');
            const validCa = (v) => (v === '12' || v === '24' || v === 'P') ? v : '';
            const lCa = localCaMeta ? validCa(localCaMeta.v) : '';
            const sCa = validCa(r.defaultCa);
            const pickedCa = (lCa && (!sCa || (localCaMeta.ts > srvPrefTs))) ? lCa : (sCa || lCa || defaultBrushFor(xl.nhom));
            setBrush(pickedCa);
            xl.lastBrushNhom = effBrushKey;
        }
        if (!xl.isAdmin && $('xlChotBox')) $('xlChotBox').style.display = 'none';
        updBtns(); syncDnBadge();
        xl.grid = {};
        Object.keys(r.grid || {}).forEach(t => { xl.grid[t] = Object.assign({}, r.grid[t]); });
        xl.staff = xl.staff.filter(s => !s.hl).concat(xl.staff.filter(s => s.hl));   // hộ lý xuống cuối bảng
        // Chống hiện THỪA TÊN: gộp tên chỉ khác chữ hoa/thường, khoảng trắng; ẩn tên cũ không còn trong danh sách và không có ca nào
        const tenKey = t => String(t || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
        const byKey = new Map();
        xl.staff = xl.staff.filter(s => { const k = tenKey(s.ten); if (byKey.has(k)) return false; byKey.set(k, s); return true; });
        xl.ghost = {};   // tên trùng đã gộp -> khi Lưu sẽ xóa ca ở dòng tên cũ
        Object.keys(xl.grid).forEach(t => {
            const m = byKey.get(tenKey(t));
            if (m && m.ten === t) return;
            const g = xl.grid[t];
            if (m) {
                const dst = xl.grid[m.ten] = xl.grid[m.ten] || {};
                Object.keys(g).forEach(d => { if (!dst[d] && !isLocked(+d) && !(m.ckDays && m.ckDays[d])) dst[d] = g[d]; });
                xl.ghost[t] = g; delete xl.grid[t];
            } else if (Object.keys(g).length) xl.staff.push({ ten: t, cd: '(ngoài danh sách)' });   // còn ca: vẫn hiện để xóa ca
            else delete xl.grid[t];
        });
        // TÊN CẦN ẨN khỏi bảng Xếp lịch (thêm tên vào danh sách nếu cần). Chỉ ẩn khi người đó không có ca nào trong tháng.
        const XL_AN_TEN = ['ĐÀM THỊ NGỌC ANH'].map(tenKey);
        xl.staff = xl.staff.filter(s => !XL_AN_TEN.includes(tenKey(s.ten)) || Object.keys(xl.grid[s.ten] || {}).length > 0);
        // tuần mặc định: tuần kế tiếp của tuần hiện tại nếu đang ở tháng chứa tuần kế tiếp, ngược lại tuần đầu (hoặc tuần cuối khi lùi từ tháng sau)
        const sg = segs(), nw = nextWeekTarget();
        if (!keep) {
            if (xl.goDay) {
                const targetD = Math.min(xl.goDay, xl.days);
                xl.seg = Math.max(0, sg.findIndex(x => targetD >= x[0] && targetD <= x[1]));
                xl.selDay = targetD; xl.goDay = 0;
            } else if (xl.goLast) {
                xl.seg = sg.length - 1; xl.selDay = sg[xl.seg][1];
            } else if (xl.thang === nw.thang) {
                xl.seg = Math.max(0, sg.findIndex(x => nw.day >= x[0] && nw.day <= x[1]));
                xl.selDay = nw.day;
            } else {
                xl.seg = Math.min(xl.seg, sg.length - 1); xl.selDay = sg[xl.seg][0];
            }
        } else {
            xl.seg = Math.min(xl.seg, sg.length - 1);
            xl.selDay = Math.max(1, Math.min(xl.selDay, xl.days));
        }
        xl.goLast = false;
        const nhomTxt = (xl.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng') + (xl.dp ? ' (Dự phòng)' : '');
        $('xlInfo').innerHTML = (xl.dp ? `<div style="display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:6px; padding:1px 7px; font-weight:800; margin-right:6px;">🛡️ LỊCH DỰ PHÒNG${!xl.xlDpShow ? ' · đang ẩn' : ''}</div>` : '') + (r.assignee
            ? `Người xếp <b>${nhomTxt}</b>: <b style="color:#7c3aed;">${esc(r.assignee)}</b>${r.assigneeName ? ' (' + esc(r.assigneeName) + ')' : ''}${r.inherited ? ' <i>(kế thừa)</i>' : ''}${r.assignedBy ? ` · giao bởi ${esc(r.assignedBy)} (${esc(r.assignedAt)})` : ''}`
            : `Chưa giao ai xếp lịch <b>${nhomTxt}</b> — chỉ Admin xếp/giao được.`);
        if (xl.canEdit) {
            $('xlInfo').innerHTML += ' <span style="color:#16a34a; font-weight:800;">· ✔ Có quyền xếp</span>';
        } else if (!isLoggedIn()) {
            $('xlInfo').innerHTML += '<br><span style="color:#b45309; font-weight:700;">🔒 Chưa đăng nhập (chỉ xem).</span> <button type="button" id="xlInfoLoginBtn" class="btn" style="background:#7c3aed; color:#fff; padding:4px 10px; font-size:0.74rem; margin-left:4px;">👤 Đăng nhập để xếp lịch</button>';
        } else {
            $('xlInfo').innerHTML += '<br><span style="color:#64748b;">Chỉ xem (không phải người xếp)</span> <button type="button" id="xlInfoLoginBtn" class="btn" style="background:#64748b; color:#fff; padding:3px 9px; font-size:0.72rem; margin-left:4px;">🔁 Đổi tài khoản</button>';
        }
        $('xlInfoLoginBtn')?.addEventListener('click', () => openXlLogin(true));
        syncXlLoginBtn();
        $('xlBrush').style.display = xl.canEdit ? 'flex' : 'none';
        $('xlSave').style.display = xl.canEdit ? '' : 'none';
        updBtns();
        syncXlDpUi();
        const box = $('xlXferBox');
        if (xl.canEdit && !xl.dp) {
            const me = String(loggedUser || '').toLowerCase();
            $('xlXferUser').innerHTML = '<option value="">— chọn tài khoản —</option>' + (r.accounts || []).filter(u => u.toLowerCase() !== String(r.assignee || '').toLowerCase()).map(u => `<option value="${esc(u)}">${esc(u)}${u.toLowerCase() === me ? ' (tôi)' : ''}</option>`).join('');
            box.style.display = '';
            box.open = false;
        } else box.style.display = 'none';
        xlCheckLocalDraftBanner();
        render();
    }

    const ckAt = (s, d) => (s.ck || []).find(g => d >= g.tu && d <= g.den) || null;   // đoạn chuyển khoa chứa ngày d
    function ckNote(s) {   // chú thích ngày chuyển đi/đến dưới tên
        const m = p2(+xl.thang.slice(5, 7));
        return (s.ck || []).map(g => g.st === 'di'
            ? `➡️ đi ${esc(String(g.khoa || '').replace(/^\s*khoa\s+/i, ''))} từ ${p2(g.tu)}/${m}`
            : (g.den >= xl.days ? '⏸ chưa tới khoa' : `⬅️ tới từ ${p2(g.den + 1)}/${m}`)).join('; ');
    }
    // ===== Hỗ trợ xếp trực tiếp trọn tuần T2–CN kể cả khi tuần cắt qua tháng (không cần chuyển tháng) =====
    const xlAdjCache = {};
    function xlWeekExt(seg) {
        const y = +xl.thang.slice(0, 4), m = +xl.thang.slice(5, 7), pre = [], post = [];
        if (seg[0] === 1) { const n = (dow(1) + 6) % 7; if (n) { const pd = new Date(y, m - 1, 0), pl = pd.getDate(); for (let i = n - 1; i >= 0; i--) pre.push({ y: pd.getFullYear(), m: pd.getMonth() + 1, d: pl - i, adj: true }); } }
        if (seg[1] === xl.days) { const n = (7 - dow(xl.days)) % 7; if (n) { const nd = new Date(y, m, 1); for (let i = 1; i <= n; i++) post.push({ y: nd.getFullYear(), m: nd.getMonth() + 1, d: i, adj: true }); } }
        pre.concat(post).forEach(o => { o.thang = o.y + '-' + p2(o.m); o.iso = o.thang + '-' + p2(o.d); o.dw = new Date(o.y, o.m - 1, o.d).getDay(); });
        return { pre, post, all: pre.concat(post) };
    }
    function xlWeekDays(seg) {
        const y = +xl.thang.slice(0, 4), m = +xl.thang.slice(5, 7), ext = xlWeekExt(seg), mid = [];
        for (let d = seg[0]; d <= seg[1]; d++) mid.push({ y, m, d, thang: xl.thang, iso: xl.thang + '-' + p2(d), dw: dow(d), adj: false });
        return ext.pre.concat(mid, ext.post);
    }
    function xlAdjEntry(thang) {
        const e = xlAdjCache[xlEffNhom() + '|' + thang];
        return (e && e.ok) ? e : null;
    }
    function xlAdjData(thang) {
        const effNhom = xlEffNhom();
        const key = effNhom + '|' + thang, e = xlAdjCache[key];
        if (e && e.ok && (e.dirty || Date.now() - e.ts < 60000)) return e;
        if (!e || (!e.loading && !e.dirty)) {
            const nhom = effNhom, cur = xl.thang;
            xlAdjCache[key] = { loading: true, ts: Date.now() };
            apiFetch('POST', 'xl_get', { thang, nhom, user: loggedUser || '', token: loggedToken || '' }).then(r => {
                if (r && r.success) {
                    const grid = {}, byNorm = {}, staffByNorm = {}, staff = (r.staff || []).slice();
                    staff.forEach(s => { const nk = trucNorm(s.ten); staffByNorm[nk] = s; byNorm[nk] = s.ten; });
                    Object.keys(r.grid || {}).forEach(t => {
                        const nk = trucNorm(t), canon = byNorm[nk] || t;
                        grid[canon] = Object.assign({}, grid[canon] || {}, r.grid[t]);
                        if (!byNorm[nk]) byNorm[nk] = canon;
                    });
                    const hasAny = Object.values(grid).some(g => Object.keys(g).length > 0);
                    const isDdN = String(nhom).startsWith('DD'); const so = hasAny ? (r.soNguoi || (isDdN ? 2 : 1)) : (r.soNguoi || xl.so || (isDdN ? 2 : 1));
                    xlAdjCache[key] = {
                        ok: true, ts: Date.now(), thang, nhom, days: r.days,
                        so, canEdit: !!r.canEdit, isAdmin: !!r.isAdmin,
                        staff, staffByNorm, byNorm, grid, daiNgay: r.daiNgay || [],
                        dirty: false,
                    };
                } else xlAdjCache[key] = { ok: false, ts: Date.now() };
                if (xlEffNhom() === nhom && xl.thang === cur && (xl.view === 'tuan' || xl.view === 'ngay')) render();
            }).catch(() => { xlAdjCache[key] = { ok: false, ts: Date.now() }; });
        }
        return null;
    }
    function adjNameFor(ad, ten) { return ad.byNorm[trucNorm(ten)] || ten; }
    function adjGetCell(ad, ten, d) { return (ad.grid[adjNameFor(ad, ten)] || {})[d] || ''; }
    function adjSetCell(ad, ten, d, ca) {
        const nm = adjNameFor(ad, ten);
        ad.grid[nm] = ad.grid[nm] || {};
        if (ca) ad.grid[nm][d] = ca; else delete ad.grid[nm][d];
    }
    function adjIsHl(ad, ten) {
        const nk = trucNorm(ten);
        if (ad.staffByNorm[nk]) return !!ad.staffByNorm[nk].hl;
        const ms = xl.staff.find(x => trucNorm(x.ten) === nk);
        return !!(ms && ms.hl);
    }
    function adjCkAt(ad, ten, d) {
        const st = ad.staffByNorm[trucNorm(ten)];
        return st ? ckAt(st, d) : null;
    }
    function adjDnAt(ad, ten, iso) {
        const nk = trucNorm(ten);
        let found = null;
        const arr = (ad && ad.daiNgay && ad.daiNgay.length) ? ad.daiNgay : xl.daiNgay;
        for (let i = arr.length - 1; i >= 0; i--) {
            const x = arr[i];
            if (trucNorm(x.ten) === nk && x.tu <= iso && iso <= x.den) found = x;
        }
        return found;
    }
    function adjLockInfo(o) { return lockInfoForMon(weekMonIso(o.y, o.m, o.d)); }
    function adjIsLocked(ad, o) { return !(ad.isAdmin || xl.isAdmin) && adjLockInfo(o).past; }
    function adjCounts(ad, d, exceptTen) {
        let n = 0, dd = 0, c = 0;
        const exK = exceptTen ? trucNorm(exceptTen) : '';
        const seen = new Set();
        Object.keys(ad.grid).forEach(t => {
            const nk = trucNorm(t);
            if ((exK && nk === exK) || seen.has(nk) || adjIsHl(ad, t)) return;
            seen.add(nk);
            const v = (ad.grid[t] || {})[d];
            if (v === 'N') n++; else if (v === 'D') dd++; else if (v === '24') c++;
        });
        return { n, dd, c };
    }
    function adjHlCount(ad, d, exceptTen) {
        const exK = exceptTen ? trucNorm(exceptTen) : '';
        const seen = new Set();
        let cnt = 0;
        Object.keys(ad.grid).forEach(t => {
            const nk = trucNorm(t);
            if ((exK && nk === exK) || seen.has(nk) || !adjIsHl(ad, t)) return;
            seen.add(nk);
            if ((ad.grid[t] || {})[d] === '24') cnt++;
        });
        return cnt;
    }
    function adjDayProblem(ad, d) {
        const k = adjCounts(ad, d, null);
        return k.n + k.c > ad.so || k.dd + k.c > ad.so || adjHlCount(ad, d, null) > 1;
    }
    function adjBadDays(ad) {
        const o = [];
        for (let d = 1; d <= (ad.days || 31); d++) if (adjDayProblem(ad, d)) o.push(d);
        return o;
    }
    function cellAtIso(ten, iso) {
        const ym = iso.slice(0, 7), dd = +iso.slice(8, 10);
        if (ym === xl.thang) return (xl.grid[ten] || {})[dd] || '';
        const ad = xlAdjEntry(ym);
        return ad ? adjGetCell(ad, ten, dd) : '';
    }
    function xlDayKind(iso) {
        const h = (typeof holidaysData === 'object' && holidaysData) ? holidaysData[iso] : '';
        if (h === 'le') return 'le';
        if (h === 'nghi_bu') return 'we';
        if (h === 'lam_bu') return 'wd';
        const p = String(iso || '').split('-');
        if (p.length !== 3) return 'wd';
        const w = new Date(+p[0], +p[1] - 1, +p[2]).getDay();
        return (w === 0 || w === 6) ? 'we' : 'wd';
    }
    const isDutyCa = c => c === 'N' || c === 'D' || c === '24';
    function dutyStreakInfo(ten, iso) {
        if (!isDutyCa(cellAtIso(ten, iso))) return null;
        let back = 0, fwd = 0;
        while (back < 31 && isDutyCa(cellAtIso(ten, addDaysIso(iso, -(back + 1))))) back++;
        while (fwd < 31 && isDutyCa(cellAtIso(ten, addDaysIso(iso, fwd + 1)))) fwd++;
        return {
            len: back + 1 + fwd,
            pos: back + 1,
            startIso: addDaysIso(iso, -back),
            endIso: addDaysIso(iso, fwd),
        };
    }
    function shiftWarnInfo(ten, iso) {
        const cur = cellAtIso(ten, iso);
        if (!isDutyCa(cur)) return null;
        const prev1 = cellAtIso(ten, addDaysIso(iso, -1));
        const prev2 = cellAtIso(ten, addDaysIso(iso, -2));
        const st = dutyStreakInfo(ten, iso);
        let pair = null;
        if (prev1 === '24') pair = { level: 'high', msg: 'Trực liên tiếp ngay sau ca 24h hôm trước (không nghỉ)' };
        else if (prev1 === 'D' && (cur === 'N' || cur === '24')) pair = { level: 'high', msg: 'Nối ca ngay sau ca Đêm hôm trước (không có giờ nghỉ)' };
        else if (prev1 === 'D' && cur === 'D') pair = { level: 'high', msg: 'Trực 2 ca Đêm liên tiếp (nghỉ chỉ 12h)' };
        else if (prev1 === 'N' && cur === '24') pair = { level: 'high', msg: 'Trực ca 24h ngay sau ca Ngày hôm trước' };
        else if (prev1 === 'N' && (cur === 'N' || cur === 'D')) pair = { level: 'near', msg: '2 ca 12h liên tiếp 2 ngày liền' };
        else if (cur === '24' && prev2 === '24') pair = { level: 'near', msg: '2 ca 24h cách nhau chỉ 1 ngày (quá dày)' };
        // Cảnh báo trực >2 ngày liên tiếp (từ ngày thứ 3 trở đi trong chuỗi)
        if (st && st.len > 2 && st.pos >= 3) {
            const base = `Trực ${st.len} ngày liên tiếp (>2 ngày · ngày ${st.pos}/${st.len}: ${xlDm(st.startIso)}→${xlDm(st.endIso)})`;
            const extra = (pair && pair.level === 'high') ? ` · ${pair.msg}` : '';
            return { level: 'high', isStreak: true, streak: st, msg: base + extra };
        }
        return pair;
    }
    function immediateShiftNotice(ten, iso) {
        const st = dutyStreakInfo(ten, iso);
        if (st && st.len > 2) {
            return {
                level: 'high',
                msg: `đang xếp ${st.len} ngày trực liên tiếp (${xlDm(st.startIso)}→${xlDm(st.endIso)}, vượt quá 2 ngày liên tiếp)!`,
            };
        }
        const wi = shiftWarnInfo(ten, iso) || shiftWarnInfo(ten, addDaysIso(iso, 1)) || shiftWarnInfo(ten, addDaysIso(iso, 2));
        return wi ? { level: wi.level, msg: wi.msg } : null;
    }
    function fmtXlNum(n) { const r = Math.round((Number(n) || 0) * 10) / 10; return String(r).replace('.', ','); }
    function empStatsOf(ten) {
        const g = xl.grid[ten] || {};
        let a = 0, b = 0, c = 0, we = 0, le = 0, warnHigh = 0, warnNear = 0;
        const ex = {}, warns = [], streaks = [], seenStreak = new Set();
        for (let d = 1; d <= xl.days; d++) {
            const dn = dnAt(ten, d);
            if (dn) { ex[dn.ma] = (ex[dn.ma] || 0) + 1; continue; }
            const v = g[d];
            if (v === 'N') a++; else if (v === 'D') b++; else if (v === '24') c++; else if (v === 'P') ex.P = (ex.P || 0) + 1;
            if (v === 'N' || v === 'D' || v === '24') {
                const iso = xlIso(d), w = v === '24' ? 1 : 0.5, dk = xlDayKind(iso);
                if (dk === 'le') le += w;
                else if (dk === 'we') we += w;
                const wi = shiftWarnInfo(ten, iso);
                if (wi) {
                    if (wi.level === 'high') warnHigh++; else warnNear++;
                    if (wi.isStreak && wi.streak) {
                        const sk = wi.streak.startIso + '|' + wi.streak.endIso;
                        if (!seenStreak.has(sk)) {
                            seenStreak.add(sk);
                            streaks.push({ ten, d, len: wi.streak.len, startIso: wi.streak.startIso, endIso: wi.streak.endIso });
                        }
                    } else {
                        warns.push({ ten, d, iso, ca: v, level: wi.level, msg: wi.msg });
                    }
                }
            }
        }
        const totalEquiv = Math.round((c + (a + b) * 0.5) * 10) / 10;
        const weLe = Math.round((we + le) * 10) / 10;
        return { n: a, d: b, c24: c, totalEquiv, we: Math.round(we * 10) / 10, le: Math.round(le * 10) / 10, weLe, warnHigh, warnNear, warns, streaks, ex };
    }
    function computeGroupBalance() {
        const byTen = {}, allWarns = [], allStreaks = [];
        const core = [], hlList = [];
        let monthLeDays = 0;
        for (let d = 1; d <= xl.days; d++) if (xlDayKind(xlIso(d)) === 'le') monthLeDays++;
        xl.staff.forEach(s => {
            const st = empStatsOf(s.ten);
            byTen[s.ten] = st;
            st.warns.forEach(w => allWarns.push(w));
            st.streaks.forEach(sk => allStreaks.push(sk));
            // Xét cân bằng cho nhân sự đang làm việc bình thường trong tháng (không nghỉ dài ngày > 15 ngày, không ĐDHC nếu chưa xếp)
            let availDays = 0;
            for (let d = 1; d <= xl.days; d++) {
                if (ckAt(s, d)) continue;
                const dn = dnAt(s.ten, d);
                if (dn && dn.ma.toUpperCase() !== 'P') continue;
                availDays++;
            }
            const item = { s, st, availDays };
            if (s.hl) { if (availDays >= 10) hlList.push(item); }
            else if (!s.ddhc && availDays >= 10) core.push(item);
        });
        const weVals = core.map(x => x.st.weLe), totVals = core.map(x => x.st.totalEquiv);
        const minWe = weVals.length ? Math.min(...weVals) : 0, maxWe = weVals.length ? Math.max(...weVals) : 0;
        const avgWe = weVals.length ? weVals.reduce((a, b) => a + b, 0) / weVals.length : 0;
        const minTot = totVals.length ? Math.min(...totVals) : 0, maxTot = totVals.length ? Math.max(...totVals) : 0;
        const suggest = [...core].sort((x, y) => (x.st.weLe - y.st.weLe) || (x.st.totalEquiv - y.st.totalEquiv) || x.s.ten.localeCompare(y.s.ten, 'vi')).slice(0, 4);
        allStreaks.sort((a, b) => (b.len - a.len) || a.startIso.localeCompare(b.startIso));
        allWarns.sort((a, b) => (a.level === b.level ? (a.d - b.d) : (a.level === 'high' ? -1 : 1)));
        return { byTen, allWarns, allStreaks, core, hlList, monthLeDays, minWe, maxWe, avgWe, minTot, maxTot, suggest };
    }
    function renderBalanceBar(bal) {
        const box = $('xlBalanceBar'); if (!box) return;
        if (!xl.staff.length) { box.innerHTML = ''; return; }
        const rows = [];
        // Dòng 1: Gợi ý cân bằng cuối tuần / ngày lễ & tổng tua
        const sumChips = [];
        if (bal.core.length >= 2) {
            const weSpread = Math.round((bal.maxWe - bal.minWe) * 10) / 10;
            const totSpread = Math.round((bal.maxTot - bal.minTot) * 10) / 10;
            sumChips.push(`<span class="xl-bal-chip ${weSpread <= 1 ? 'ok' : ''}" title="Số tua trực T7/CN/lễ quy đổi (24h=1, 12h=0,5) của nhóm chính">⚖️ T7/CN &amp; Lễ: ${fmtXlNum(bal.minWe)}–${fmtXlNum(bal.maxWe)} tua</span>`);
            sumChips.push(`<span class="xl-bal-chip ${totSpread <= 1.5 ? 'ok' : ''}" title="Tổng số tua trực quy đổi 24h cả tháng của nhóm chính">📊 Tổng tua: ${fmtXlNum(bal.minTot)}–${fmtXlNum(bal.maxTot)}</span>`);
            if (bal.monthLeDays > 0) sumChips.push(`<span class="xl-bal-chip" style="background:#fef3c7; border-color:#fcd34d; color:#92400e;">🌟 Tháng có ${bal.monthLeDays} ngày lễ</span>`);
            if (bal.suggest.length && (bal.maxWe > 0 || xl.view === 'thang')) {
                const sugTxt = bal.suggest.map(x => `${esc(trucShort(x.s.ten))} (${fmtXlNum(x.st.weLe)})`).join(', ');
                sumChips.push(`<span class="xl-bal-chip sug" title="Nhân sự đang trực ít cuối tuần/ngày lễ nhất trong tháng — gợi ý ưu tiên xếp tiếp">💡 Gợi ý T7/CN: ${sugTxt}</span>`);
            }
        }
        if (sumChips.length) rows.push(`<div class="xl-bal-row">${sumChips.join('')}</div>`);
        // Dòng 2: Cảnh báo trực >2 ngày liên tiếp
        if (bal.allStreaks.length) {
            const shownS = bal.allStreaks.slice(0, 8).map(sk => {
                const tip = `${sk.ten}: trực ${sk.len} ngày liên tiếp (${xlDm(sk.startIso)} → ${xlDm(sk.endIso)}) — bấm để tới ô ngày thứ 3`;
                return `<button type="button" class="xl-bal-chip warn-hi" data-jump-xl-d="${sk.d}" data-jump-xl-ten="${escAttr(sk.ten)}" title="${escAttr(tip)}">🚨 ${esc(trucShort(sk.ten))}: ${sk.len} ngày (${xlDm(sk.startIso)}–${xlDm(sk.endIso)})</button>`;
            }).join('');
            const moreS = bal.allStreaks.length > 8 ? `<span style="color:#b91c1c; font-weight:700;">+${bal.allStreaks.length - 8} khác</span>` : '';
            rows.push(`<div class="xl-bal-row"><b style="color:#b91c1c;">🚨 Trực &gt;2 ngày liên tiếp (${bal.allStreaks.length}):</b>${shownS}${moreS}</div>`);
        }
        // Dòng 3: Cảnh báo ca trực sát nhau quá gần
        if (bal.allWarns.length) {
            const shown = bal.allWarns.slice(0, 8).map(w => {
                const cls = w.level === 'high' ? 'warn-hi' : 'warn-lo';
                const ic = w.level === 'high' ? '🔴' : '🟠';
                return `<button type="button" class="xl-bal-chip ${cls}" data-jump-xl-d="${w.d}" data-jump-xl-ten="${escAttr(w.ten)}" title="${escAttr(w.ten + ' · ngày ' + p2(w.d) + '/' + xl.thang.slice(5, 7) + ': ' + w.msg + ' (bấm để tới ô này)')}">${ic} ${esc(trucShort(w.ten))} (${p2(w.d)}/${xl.thang.slice(5, 7)})</button>`;
            }).join('');
            const more = bal.allWarns.length > 8 ? `<span style="color:#b91c1c; font-weight:700;">+${bal.allWarns.length - 8} khác</span>` : '';
            rows.push(`<div class="xl-bal-row"><b style="color:#b91c1c;">⚠️ Ca sát nhau (${bal.allWarns.length}):</b>${shown}${more}</div>`);
        }
        box.innerHTML = rows.join('');
    }

    function dayStatusObj(o) {
        if (!o.adj) {
            if (dayProblem(o.d)) return 'bad';
            const k = counts(o.d, null), n = k.n + k.c, dd = k.dd + k.c;
            if (n >= xl.so && dd >= xl.so) return 'ok';
            if (n > 0 || dd > 0 || hlCount(o.d, null) > 0) return 'part';
            return '';
        }
        const ad = xlAdjData(o.thang);
        if (!ad) return '';
        if (adjDayProblem(ad, o.d)) return 'bad';
        const k = adjCounts(ad, o.d, null), n = k.n + k.c, dd = k.dd + k.c;
        if (n >= ad.so && dd >= ad.so) return 'ok';
        if (n > 0 || dd > 0 || adjHlCount(ad, o.d, null) > 0) return 'part';
        return '';
    }

    function renderDayMode(y, m, seg) {
        ensureSelDayInSeg();
        const wk = xlWeekDays(seg);
        const cur = wk.find(o => o.iso === xl.selIso) || wk.find(o => !o.adj && o.d === xl.selDay) || wk[0];
        xl.selIso = cur.iso;
        if (!cur.adj) xl.selDay = cur.d;
        const isAdj = !!cur.adj, ad = isAdj ? xlAdjData(cur.thang) : null;
        let h = '<div class="xl-day-strip">';
        wk.forEach(o => {
            const st = dayStatusObj(o), we = o.dw === 0 || o.dw === 6;
            const oAd = o.adj ? xlAdjEntry(o.thang) : null;
            const oLk = o.adj ? (oAd ? adjIsLocked(oAd, o) : (!xl.isAdmin && adjLockInfo(o).past)) : isLocked(o.d);
            const numLbl = o.adj ? `${p2(o.d)}/${p2(o.m)}` : String(o.d);
            h += `<button type="button" class="xl-dp${o.iso === cur.iso ? ' on' : ''}${we ? ' we' : ''}${st ? ' ' + st : ''}${oLk ? ' lk' : ''}" data-iso="${o.iso}" data-day="${o.d}" data-thang="${o.thang}"><span class="dp-dow">${DOW_TXT[o.dw]}</span><span class="dp-num" style="${o.adj ? 'font-size:.74rem;' : ''}">${numLbl}</span><span class="dp-dot"></span></button>`;
        });
        h += '</div>';
        if (isAdj && !ad) {
            return h + `<div style="padding:26px; text-align:center; color:#64748b;">⏳ Đang tải lịch tháng ${cur.m}/${cur.y}…</div>`;
        }
        const d = cur.d, soLim = isAdj ? ad.so : xl.so;
        const k = isAdj ? adjCounts(ad, d, null) : counts(d, null), nTot = k.n + k.c, dTot = k.dd + k.c;
        const hasHl = xl.staff.some(s => s.hl), hlTot = hasHl ? (isAdj ? adjHlCount(ad, d, null) : hlCount(d, null)) : 0;
        const pTot = xl.staff.filter(s => {
            const c = isAdj ? adjGetCell(ad, s.ten, d) : ((xl.grid[s.ten] || {})[d] || '');
            const dn = isAdj ? adjDnAt(ad, s.ten, cur.iso) : dnAt(s.ten, d);
            return c === 'P' || (dn && dn.ma.toUpperCase() === 'P');
        }).length;
        const dnTot = xl.staff.filter(s => { const dn = isAdj ? adjDnAt(ad, s.ten, cur.iso) : dnAt(s.ten, d); return dn && dn.ma.toUpperCase() !== 'P'; }).length;
        const locked = isAdj ? adjIsLocked(ad, cur) : isLocked(d);
        const canEditDay = isAdj ? (ad.canEdit && !locked) : (xl.canEdit && !locked);
        const nCls = nTot > soLim ? ' bad' : (nTot === soLim ? ' ok' : '');
        const dCls = dTot > soLim ? ' bad' : (dTot === soLim ? ' ok' : '');
        const hlCls = hlTot > 1 ? ' bad' : (hlTot === 1 ? ' ok' : '');
        h += `<div class="xl-day-sum"><span>${DOW_TXT[cur.dw]}, ${p2(cur.d)}/${p2(cur.m)}/${cur.y}${isAdj ? ` <small style="color:#0369a1;">(Tháng ${cur.m}/${cur.y})</small>` : ''}${locked ? ' 🔒' : ''}</span><span class="xl-day-chips"><span class="xl-dchip${nCls}">☀️ Ngày ${nTot}/${soLim}</span><span class="xl-dchip${dCls}">🌙 Đêm ${dTot}/${soLim}</span>${k.c ? `<span class="xl-dchip">⏱️ 24h: ${k.c}</span>` : ''}${pTot ? `<span class="xl-dchip p">🏖️ Phép: ${pTot}</span>` : ''}${dnTot ? `<span class="xl-dchip">📋 Dài ngày: ${dnTot}</span>` : ''}${hasHl ? `<span class="xl-dchip${hlCls}">🧹 HL ${hlTot}/1</span>` : ''}</span></div>`;
        h += '<div class="xl-day-list">';
        if (!xl.staff.length) {
            h += `<div style="padding:20px; text-align:center; color:#64748b;">Chưa có nhân viên nhóm này trong bảng chấm công tháng ${m}/${y}.</div>`;
        }
        xl.staff.forEach((s, i) => {
            if (s.hl && !(xl.staff[i - 1] && xl.staff[i - 1].hl)) h += '<div class="xl-day-sec">🧹 Hộ lý — mỗi ngày 1 người, trực 24h</div>';
            const cs = isAdj ? adjCkAt(ad, s.ten, d) : ckAt(s, d);
            const dn = isAdj ? adjDnAt(ad, s.ten, cur.iso) : dnAt(s.ten, d);
            const c = isAdj ? adjGetCell(ad, s.ten, d) : ((xl.grid[s.ten] || {})[d] || '');
            const wi = !dn ? shiftWarnInfo(s.ten, cur.iso) : null;
            const spDn = dn ? xlSpecInfo(dn.ma) : null;
            const dis = !canEditDay ? 'disabled' : '';
            const cardCls = cs ? ' is-ck' : (dn ? ' has-' + spDn.kind : (c ? ' has-' + c : ''));
            const tAttr = `data-i="${i}" data-d="${d}" data-thang="${cur.thang}"`;
            const warnHtml = wi ? `<span class="xl-day-warn${wi.level === 'near' ? ' near' : ''}">${wi.level === 'high' ? '🔴' : '🟠'} ${esc(wi.msg)}</span>` : '';
            const st = empStatsOf(s.ten);
            const wlInline = (st.we > 0 || st.le > 0) ? `<span class="xl-wl-pill xl-wl-we">T7CN:${fmtXlNum(st.we)}${st.le ? ' · 🌟Lễ:' + fmtXlNum(st.le) : ''}</span>` : '';
            h += `<div class="xl-day-card${cardCls}"><div class="xl-day-left"><div class="xl-day-name">${esc(s.ten)}${s.hl ? ' <span style="color:#9d174d; font-size:.7rem;">(HL)</span>' : ''}${s.ddhc ? '<span class="xl-ddhc-tag">ĐDHC</span>' : ''}</div><div class="xl-day-sub"><span>${totalOf(s.ten)}</span>${wlInline}${warnHtml}${!isAdj && (s.ck || []).length ? `<span style="color:#b45309;">${ckNote(s)}</span>` : ''}${dn ? `<span style="color:#0e7490;">${spDn.icon} ${esc(spDn.label)} (${dn.tu === dn.den ? xlDm(dn.tu) : (xlDm(dn.tu) + '→' + xlDm(dn.den))})${spDn.kind !== 'P' && dn.ghichu ? ' · ' + esc(dn.ghichu) : ''}</span>` : ''}</div></div><div class="xl-day-btns">`;
            if (cs) {
                h += `<span class="xl-ck-badge">${cs.st === 'den' ? 'Chưa tới khoa' : 'Đã chuyển đi'}</span>`;
            } else if (dn) {
                h += `<span class="xl-ck-badge xl-lt-${spDn.kind}">${spDn.icon} ${esc(dn.ma)}</span>${(isAdj ? ad.canEdit : xl.canEdit) ? `<button type="button" class="xl-ca-btn xl-dn-edit-jump" data-dn-id="${esc(dn.id)}" title="Sửa lịch dài ngày" style="min-width:34px; padding:0 7px;">✏️</button>` : ''}`;
            } else if (s.hl) {
                const hlc = isAdj ? adjHlCount(ad, d, s.ten) : hlCount(d, s.ten);
                const dim = c !== '24' && hlc >= 1 ? ' dim' : '';
                h += `<button type="button" class="xl-ca-btn${c === '24' ? ' on-24' : ''}${dim}" ${tAttr} data-ca="24" ${dis}>🧹 24h</button>`;
                h += `<button type="button" class="xl-ca-btn${c === 'P' ? ' on-P' : ''}" ${tAttr} data-ca="P" ${dis} title="Nghỉ phép">🏖️ P</button>`;
            } else {
                const kk = isAdj ? adjCounts(ad, d, s.ten) : counts(d, s.ten);
                const rN = kk.n + kk.c < soLim, rD = kk.dd + kk.c < soLim;
                const dimN = c !== 'N' && !rN ? ' dim' : '';
                const dimD = c !== 'D' && !rD ? ' dim' : '';
                const dim24 = c !== '24' && !(rN && rD) ? ' dim' : '';
                const btnN = `<button type="button" class="xl-ca-btn${c === 'N' ? ' on-N' : ''}${dimN}" ${tAttr} data-ca="N" ${dis}>☀️ N</button>`;
                const btnD = `<button type="button" class="xl-ca-btn${c === 'D' ? ' on-D' : ''}${dimD}" ${tAttr} data-ca="D" ${dis}>🌙 Đ</button>`;
                const btn24 = `<button type="button" class="xl-ca-btn${c === '24' ? ' on-24' : ''}${dim24}" ${tAttr} data-ca="24" ${dis}>24h</button>`;
                const btnP = `<button type="button" class="xl-ca-btn${c === 'P' ? ' on-P' : ''}" ${tAttr} data-ca="P" ${dis} title="Nghỉ phép">🏖️ P</button>`;
                h += xl.nhom === 'DD' ? (btn24 + btnN + btnD + btnP) : (btnN + btnD + btn24 + btnP);
            }
            h += '</div></div>';
        });
        return h + '</div>';
    }

    function xlExtCell(s, i, o) {
        const ad = xlAdjData(o.thang);
        if (!ad) return '<td class="day-cell ro adj" style="color:#94a3b8;">…</td>';
        const we = (o.dw === 0 || o.dw === 6) ? ' we' : '';
        const cs = adjCkAt(ad, s.ten, o.d);
        if (cs) return `<td class="day-cell ro lk adj" style="background:#e2e8f0; color:#64748b; font-size:.6rem; font-weight:700;" title="${esc(cs.st === 'den' ? 'Chưa chuyển tới khoa' : 'Đã chuyển đi ' + (cs.khoa || ''))}">${cs.st === 'den' ? 'TK' : 'CK'}</td>`;
        const dn = adjDnAt(ad, s.ten, o.iso);
        if (dn) {
            const sp = xlSpecInfo(dn.ma);
            return `<td class="day-cell adj dn-cell dn-${sp.kind}" data-dn-id="${esc(dn.id)}" title="${esc(sp.label + ' (' + dn.ma + ') · ' + xlDmy(dn.tu) + ' → ' + xlDmy(dn.den))}">${esc(dn.ma)}</td>`;
        }
        const c = adjGetCell(ad, s.ten, o.d);
        const locked = adjIsLocked(ad, o);
        const editable = ad.canEdit && !locked;
        const wi = shiftWarnInfo(s.ten, o.iso);
        const wCls = wi ? (wi.level === 'high' ? ' warn' : ' warn-near') : '';
        const bad = c && c !== 'P' && adjDayProblem(ad, o.d);
        const dk = xlDayKind(o.iso), leCls = dk === 'le' ? ' le' : '';
        const baseTip = editable
            ? `Ngày ${p2(o.d)}/${p2(o.m)}/${o.y} (Tháng ${o.m}/${o.y}) — bấm để xếp trực tiếp`
            : (locked ? `Ngày ${p2(o.d)}/${p2(o.m)}/${o.y} đã chốt` : `Ngày ${p2(o.d)}/${p2(o.m)}/${o.y} (chỉ xem)`);
        const tip = wi ? `${baseTip} · ⚠️ ${wi.msg}` : baseTip;
        return `<td class="day-cell adj ${editable ? 'c' : 'ro'}${locked ? ' lk' : ''}${leCls || we}${c ? ' c' + c : ''}${wCls}${bad ? ' bad' : ''}" data-i="${i}" data-d="${o.d}" data-thang="${o.thang}" title="${esc(tip)}">${CA_LABEL[c] || ''}</td>`;
    }

    function render() {
        syncViewTabs();
        const gridEl = $('xlGrid');
        const prevTop = gridEl.scrollTop, prevLeft = gridEl.scrollLeft;
        const y = +xl.thang.slice(0, 4), m = +xl.thang.slice(5, 7), sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)];
        const from = xl.view === 'thang' ? 1 : seg[0], to = xl.view === 'thang' ? xl.days : seg[1];
        const ext = xl.view === 'thang' ? { pre: [], post: [], all: [] } : xlWeekExt(seg);
        renderPhepBox(from, to, ext);
        const wt = $('xlWeekTxt');
        if (xl.view === 'ngay') {
            ensureSelDayInSeg();
            const cIso = xl.selIso || xlIso(xl.selDay), cy = +cIso.slice(0, 4), cm = +cIso.slice(5, 7), cd = +cIso.slice(8, 10);
            const cdw = new Date(cy, cm - 1, cd).getDay();
            wt.style.display = '';
            wt.textContent = DOW_TXT[cdw] + ' ' + p2(cd) + '/' + p2(cm) + ' (T' + (xl.seg + 1) + ')';
        } else if (xl.view === 'thang') {
            wt.style.display = window.innerWidth <= 720 ? 'none' : '';
            wt.textContent = 'Tháng ' + m + '/' + y;
        } else {
            wt.style.display = '';
            const w0 = ext.pre[0], w1 = ext.post[ext.post.length - 1];
            wt.textContent = 'Tuần ' + (xl.seg + 1) + ': ' + (w0 || w1 ? `${p2(w0 ? w0.d : from)}/${p2(w0 ? w0.m : m)}–${p2(w1 ? w1.d : to)}/${p2(w1 ? w1.m : m)}` : p2(from) + '–' + p2(to) + '/' + p2(m));
        }
        const curXlWeekMon = getXlCurrentWeekMon();
        syncXlDpUi(curXlWeekMon);
        const lkEl = $('xlLock');
        if (xl.dp) {
            const curWkTxt = typeof window.dpWeekRangeText === 'function' ? window.dpWeekRangeText(curXlWeekMon) : curXlWeekMon;
            const apTxt = typeof window.dpApplySummaryText === 'function' ? window.dpApplySummaryText(curXlWeekMon) : '';
            const activeWeekBadges = Object.entries(window.__dpApplyWeeks || {})
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([mon, v]) => {
                    const g = [];
                    if (v.bs) g.push('BS');
                    if (v.dd) g.push('ĐD');
                    if (v.hl) g.push('HL');
                    return g.length ? `${window.dpWeekRangeText(mon)} (${g.join(',')})` : '';
                })
                .filter(Boolean);
            const activeListNote = activeWeekBadges.length
                ? `<br><span style="font-size:.7rem; color:#0f766e;">📌 Các tuần đang áp DP: <b>${esc(activeWeekBadges.join(' · '))}</b></span>`
                : '';
            lkEl.style.color = apTxt ? '#15803d' : '#92400e';
            lkEl.innerHTML = (apTxt
                ? `<span>⚡ <b>Tuần ${esc(curWkTxt)}</b> đang bật áp <b>Lịch dự phòng</b> vào chấm công cho: <b>${esc(apTxt)}</b> (chỉ có tác dụng trong tuần này).</span>`
                : `<span>🛡️ <b>Lịch dự phòng</b> lưu độc lập — <b>tuần ${esc(curWkTxt)}</b> hiện chưa bật áp vào chấm công (bật tuần nào chỉ áp tuần đó).</span>`)
                + activeListNote;
            if ($('xlChotBox')) $('xlChotBox').style.display = 'none';
        } else {
        const adminBtn = xl.isAdmin ? ' <button type="button" id="xlChotToggle" class="xl-lock-btn">⚙️ Cài giờ chốt</button>' : '';
        if (xl.view !== 'thang') {
            const refDay = xl.view === 'ngay' ? xl.selDay : from;
            const li = lockInfo(refDay);
            const tag = li.source === 'custom'
                ? '<span class="xl-lock-tag custom">Admin đã cài</span>'
                : (li.source === 'inherited' ? `<span class="xl-lock-tag inherited" title="Tự động cộng +7 ngày/tuần từ mốc đã cài của tuần ${xlDm(li.fromWeek)}">tự nhân từ tuần ${xlDm(li.fromWeek)}</span>` : '<span class="xl-lock-tag">mặc định</span>');
            const openBtn = (li.past && !xl.isAdmin && xl.canEdit) ? ' <button type="button" id="xlJumpOpen" class="xl-lock-btn" style="border-color:#2563eb; background:#eff6ff; color:#1d4ed8;">▶ Sang tuần chưa chốt</button>' : '';
            lkEl.style.color = li.past ? '#dc2626' : '#b45309';
            lkEl.innerHTML = `<span>${li.past ? '🔒 Tuần này đã chốt lúc ' + esc(li.when) + (xl.isAdmin ? ' (Admin vẫn sửa được)' : ' — không sửa được nữa') : '⏳ Chốt lịch lúc ' + esc(li.when)}</span> ${tag}${openBtn}${adminBtn}`;
        } else {
            lkEl.style.color = '#b45309';
            lkEl.innerHTML = `<span>ℹ️ Chốt theo mốc từng tuần (ô gạch chéo = đã chốt · tuần sau tự cộng 7 ngày theo tuần cũ nếu chưa cài)</span>${adminBtn}`;
        }
        if (xl.isAdmin && $('xlChotBox')?.style.display !== 'none') chotRefreshForm();
        }

        const bal = computeGroupBalance();
        renderBalanceBar(bal);
        const swCellMap = {};
        const fmtSw = (s) => (s && s.length === 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) : s);
        const caLblXl = (c) => c === '24' ? '24h' : (c === 'N' ? 'Ngày' : (c === 'D' ? 'Đêm' : (c || '24h')));
        (xl.swaps || []).forEach(sw => {
            const desc = sw.kieu === 'doi_hai_chieu' && sw.ngay_doi
                ? `Đổi trực: ${trucShort(sw.nguoi_gui_ten)} (${fmtSw(sw.ngay_gui)} · ${caLblXl(sw.ca_gui)}) ↔ ${trucShort(sw.nguoi_doi_ten)} (${fmtSw(sw.ngay_doi)} · ${caLblXl(sw.ca_doi)})`
                : `Trực thay: ${trucShort(sw.nguoi_doi_ten)} trực thay ${trucShort(sw.nguoi_gui_ten)} (${fmtSw(sw.ngay_gui)} · ${caLblXl(sw.ca_gui)})`;
            if (sw.ngay_gui && sw.nguoi_doi_ten) swCellMap[sw.ngay_gui + '|' + trucNorm(sw.nguoi_doi_ten)] = desc;
            if (sw.kieu === 'doi_hai_chieu' && sw.ngay_doi && sw.nguoi_gui_ten) swCellMap[sw.ngay_doi + '|' + trucNorm(sw.nguoi_gui_ten)] = desc;
        });
        const swBar = $('xlSwapNoteBar');
        if (swBar) {
            if (!xl.dp && (xl.swaps || []).length) {
                swBar.style.display = '';
                swBar.innerHTML = `<b>🔄 Ghi chú đổi trực:</b> ` + xl.swaps.map(sw =>
                    sw.kieu === 'doi_hai_chieu' && sw.ngay_doi
                        ? `<b>${esc(trucShort(sw.nguoi_gui_ten))}</b> (${fmtSw(sw.ngay_gui)} · ${caLblXl(sw.ca_gui)}) ↔ <b>${esc(trucShort(sw.nguoi_doi_ten))}</b> (${fmtSw(sw.ngay_doi)} · ${caLblXl(sw.ca_doi)})`
                        : `<b>${esc(trucShort(sw.nguoi_doi_ten))}</b> trực thay <b>${esc(trucShort(sw.nguoi_gui_ten))}</b> (${fmtSw(sw.ngay_gui)} · ${caLblXl(sw.ca_gui)})`
                ).join(' · ');
            } else {
                swBar.style.display = 'none';
            }
        }
        if (xl.view === 'ngay') {
            gridEl.innerHTML = renderDayMode(y, m, seg);
            gridEl.scrollTop = prevTop;
            if (typeof window.applyXlStaffFilter === 'function') window.applyXlStaffFilter();
            return;
        }

        const modeCls = xl.view === 'tuan' ? 'xl-week' : 'xl-month';
        const thExt = o => {
            const dk = xlDayKind(o.iso);
            const cls = dk === 'le' ? ' le' : (dk === 'we' ? ' we' : '');
            return `<th class="day-col adj${cls}" title="Ngày ${p2(o.d)}/${p2(o.m)}/${o.y}${dk === 'le' ? ' (🌟 Ngày lễ)' : ''} (Tháng ${o.m}/${o.y}) — có thể xếp trực tiếp tại tuần này">${p2(o.d)}/${p2(o.m)}${dk === 'le' ? '🌟' : ''}<br><span style="font-weight:400;">${DOW_TXT[o.dw]}</span></th>`;
        };
        let h = `<table class="xl-t ${modeCls}"><thead><tr><th class="nm">Họ tên</th>`;
        ext.pre.forEach(o => { h += thExt(o); });
        const xlTodayIso = todayStr();
        let xlTodayColIdx = -1;
        for (let d = from; d <= to; d++) {
            const dIso = xlIso(d);
            const dk = xlDayKind(dIso);
            const isTd = dIso === xlTodayIso;
            if (isTd) xlTodayColIdx = 1 + ext.pre.length + (d - from);
            const cls = (dk === 'le' ? ' le' : (dk === 'we' ? ' we' : '')) + (isTd ? ' xl-today-th' : '');
            h += `<th class="day-col${cls}"${dk === 'le' ? ' title="🌟 Ngày lễ (trực lễ tính x2 nghỉ bù)"' : (isTd ? ' title="Hôm nay"' : '')}>${d}${dk === 'le' ? '🌟' : (isTd ? '•' : '')}<br><span style="font-weight:400;">${DOW_TXT[dow(d)]}</span></th>`;
        }
        ext.post.forEach(o => { h += thExt(o); });
        h += '<th class="col-wl" title="Số tua trực Cuối tuần (T7/CN/nghỉ bù) & Ngày lễ trong tháng (24h=1, 12h=0,5)">T7CN·Lễ</th><th class="col-tot">Tổng tháng</th></tr></thead><tbody>';
        const totCols = to - from + 4 + ext.all.length;
        const canCompareWe = bal.core.length >= 2 && (bal.maxWe - bal.minWe) >= 1.5;
        xl.staff.forEach((s, i) => {
            if (s.hl && !(xl.staff[i - 1] && xl.staff[i - 1].hl)) h += `<tr><td colspan="${totCols}" style="background:#fce7f3; color:#9d174d; font-weight:800; text-align:left; padding:4px 8px;">🧹 Hộ lý — mỗi ngày 1 người, trực 24h</td></tr>`;
            const st = bal.byTen[s.ten] || empStatsOf(s.ten);
            const viewFromIso = (ext.pre && ext.pre.length) ? ext.pre[0].iso : xlIso(from);
            const viewToIso = (ext.post && ext.post.length) ? ext.post[ext.post.length - 1].iso : xlIso(to);
            const totStr = totalOf(s.ten), dnStr = dnNoteHtml(s.ten, viewFromIso, viewToIso, ext);
            const isCore = !s.hl && !s.ddhc && bal.core.some(x => x.s.ten === s.ten);
            let weCls = 'xl-wl-we', weTip = `Cuối tuần (T7/CN/nghỉ bù): ${fmtXlNum(st.we)} tua`;
            if (isCore && canCompareWe) {
                if (st.weLe >= bal.maxWe) { weCls = 'xl-wl-high'; weTip += ' · Cao nhất nhóm'; }
                else if (st.weLe <= bal.minWe) { weCls = 'xl-wl-low'; weTip += ' · Ít nhất nhóm (gợi ý xếp thêm)'; }
            }
            const wlHtml = `<span class="xl-wl-pill ${weCls}" title="${escAttr(weTip)}">${fmtXlNum(st.we)}</span>`
                + ((st.le > 0 || bal.monthLeDays > 0) ? `<span class="xl-wl-pill xl-wl-le" title="Trực ngày lễ trong tháng: ${fmtXlNum(st.le)} tua">🌟${fmtXlNum(st.le)}</span>` : '')
                + (st.warnHigh ? `<span class="xl-wl-pill xl-wl-warn" title="${st.warnHigh} ca trực sát liên tiếp (không nghỉ)">🔴${st.warnHigh}</span>` : '')
                + (st.warnNear ? `<span class="xl-wl-pill xl-wl-near" title="${st.warnNear} ca trực cách nhau quá gần">🟠${st.warnNear}</span>` : '');
            const mobWl = (st.we > 0 || st.le > 0) ? ` · CT:${fmtXlNum(st.we)}${st.le ? ' Lễ:' + fmtXlNum(st.le) : ''}` : '';
            h += `<tr><td class="nm" title="${esc(s.ten)} — ${esc(s.cd)}"><div>${esc(s.ten)}${s.hl ? ' <span style="color:#9d174d; font-size:.62rem;">(HL)</span>' : ''}${s.ddhc ? '<span class="xl-ddhc-tag">ĐDHC</span>' : ''}</div><div class="xl-nm-tot">${totStr}${mobWl}${st.warnHigh ? ' 🔴' + st.warnHigh : (st.warnNear ? ' 🟠' + st.warnNear : '')}</div>${(s.ck || []).length ? `<div style="color:#b45309; font-size:.58rem; font-weight:700;">${ckNote(s)}</div>` : ''}${dnStr ? `<div class="xl-dn-note">${dnStr}</div>` : ''}</td>`;
            ext.pre.forEach(o => { h += xlExtCell(s, i, o); });
            for (let d = from; d <= to; d++) {
                const cs = ckAt(s, d);
                if (cs) { h += `<td class="day-cell ro lk" style="background:#e2e8f0; color:#64748b; font-size:.6rem; font-weight:700;" title="${esc(cs.st === 'den' ? 'Chưa chuyển tới khoa' : 'Đã chuyển đi ' + (cs.khoa || ''))}">${cs.st === 'den' ? 'TK' : 'CK'}</td>`; continue; }
                const dn = dnAt(s.ten, d);
                if (dn) {
                    const sp = xlSpecInfo(dn.ma);
                    const tip = `${sp.label} (${dn.ma}) · ${dn.tu === dn.den ? xlDmy(dn.tu) : (xlDmy(dn.tu) + ' → ' + xlDmy(dn.den))}${sp.kind !== 'P' && dn.ghichu ? ' · ' + dn.ghichu : ''}`;
                    h += `<td class="day-cell dn-cell dn-${sp.kind}" data-dn-id="${esc(dn.id)}" title="${esc(tip)}">${esc(dn.ma)}</td>`;
                    continue;
                }
                const c = (xl.grid[s.ten] || {})[d] || '';
                const dk = xlDayKind(xlIso(d));
                const dayCls = dk === 'le' ? 'le ' : (dk === 'we' ? 'we ' : '');
                const curIso = xlIso(d);
                const wi = shiftWarnInfo(s.ten, curIso);
                const wCls = wi ? (wi.level === 'high' ? 'warn ' : 'warn-near ') : '';
                const swInfo = swCellMap[curIso + '|' + trucNorm(s.ten)] || '';
                const swCls = swInfo ? 'swapped ' : '';
                const tipParts = [wi ? '⚠️ ' + wi.msg : '', swInfo ? '🔄 ' + swInfo : ''].filter(Boolean);
                const cTip = tipParts.length ? ` title="${escAttr(tipParts.join(' | '))}"` : '';
                h += `<td class="day-cell ${xl.canEdit && !isLocked(d) ? 'c' : 'ro'} ${isLocked(d) ? 'lk ' : ''}${dayCls}${c ? 'c' + c : ''} ${wCls}${swCls}${c && c !== 'P' && dayProblem(d) ? 'bad' : ''}" data-i="${i}" data-d="${d}"${cTip}>${CA_LABEL[c] || ''}</td>`;
            }
            ext.post.forEach(o => { h += xlExtCell(s, i, o); });
            h += `<td class="col-wl">${wlHtml}</td><td class="tot">${totStr}</td></tr>`;
        });
        if (!xl.staff.length) h += `<tr><td colspan="${totCols}" style="padding:16px; color:#64748b;">Chưa có nhân viên nhóm này trong bảng chấm công tháng ${m}/${y}.</td></tr>`;
        h += '</tbody><tfoot>';
        [['N', '☀️ Ngày'], ['D', '🌙 Đêm'], ['24', '⏱️ 24h']].forEach(([ca, lb]) => {
            h += `<tr><td class="nm" style="background:#f1f5f9;">${lb}</td>`;
            const extCnt = o => {
                const ad = xlAdjData(o.thang); if (!ad) return '<td></td>';
                const k = adjCounts(ad, o.d, null);
                const cntCa = ca === 'N' ? k.n : (ca === 'D' ? k.dd : k.c);
                let tfCls = '';
                if (ca === 'N') tfCls = k.n + k.c > ad.so ? ' tf-bad' : (k.n + k.c === ad.so ? ' tf-ok' : '');
                else if (ca === 'D') tfCls = k.dd + k.c > ad.so ? ' tf-bad' : (k.dd + k.c === ad.so ? ' tf-ok' : '');
                return `<td class="${tfCls.trim()}">${cntCa || ''}</td>`;
            };
            ext.pre.forEach(o => { h += extCnt(o); });
            for (let d = from; d <= to; d++) {
                const cntCa = xl.staff.filter(s => !s.hl && ((xl.grid[s.ten] || {})[d]) === ca).length;
                const k = counts(d, null);
                let tfCls = '';
                if (ca === 'N') tfCls = k.n + k.c > xl.so ? ' tf-bad' : (k.n + k.c === xl.so ? ' tf-ok' : '');
                else if (ca === 'D') tfCls = k.dd + k.c > xl.so ? ' tf-bad' : (k.dd + k.c === xl.so ? ' tf-ok' : '');
                h += `<td class="${tfCls.trim()}">${cntCa || ''}</td>`;
            }
            ext.post.forEach(o => { h += extCnt(o); });
            h += '<td class="col-wl"></td><td class="col-tot"></td></tr>';
        });
        if (xl.staff.some(s => s.hl)) {
            h += '<tr><td class="nm" style="background:#fce7f3;">🧹 Hộ lý</td>';
            const extHl = o => {
                const ad = xlAdjData(o.thang); if (!ad) return '<td></td>';
                const cntHl = adjHlCount(ad, o.d, null);
                return `<td class="${cntHl > 1 ? 'tf-bad' : (cntHl === 1 ? 'tf-ok' : '')}">${cntHl || ''}</td>`;
            };
            ext.pre.forEach(o => { h += extHl(o); });
            for (let d = from; d <= to; d++) {
                const cntHl = xl.staff.filter(s => s.hl && ((xl.grid[s.ten] || {})[d]) === '24').length;
                h += `<td class="${cntHl > 1 ? 'tf-bad' : (cntHl === 1 ? 'tf-ok' : '')}">${cntHl || ''}</td>`;
            }
            ext.post.forEach(o => { h += extHl(o); });
            h += '<td class="col-wl"></td><td class="col-tot"></td></tr>';
        }
        const hasSpecial = xl.staff.some(s => {
            const g = xl.grid[s.ten] || {};
            for (let d = from; d <= to; d++) if (g[d] === 'P' || dnAt(s.ten, d)) return true;
            return ext.all.some(o => { const ad = xlAdjEntry(o.thang); return ad && (adjGetCell(ad, s.ten, o.d) === 'P' || !!adjDnAt(ad, s.ten, o.iso)); });
        });
        if (hasSpecial) {
            h += '<tr><td class="nm" style="background:#ecfeff; color:#155e75;">📋 Phép / Dài ngày</td>';
            const extSp = o => {
                const ad = xlAdjData(o.thang); if (!ad) return '<td></td>';
                const n = xl.staff.filter(s => adjGetCell(ad, s.ten, o.d) === 'P' || !!adjDnAt(ad, s.ten, o.iso)).length;
                return `<td style="${n ? 'background:#cffafe; color:#155e75;' : ''}">${n || ''}</td>`;
            };
            ext.pre.forEach(o => { h += extSp(o); });
            for (let d = from; d <= to; d++) {
                const cntS = xl.staff.filter(s => ((xl.grid[s.ten] || {})[d]) === 'P' || !!dnAt(s.ten, d)).length;
                h += `<td style="${cntS ? 'background:#cffafe; color:#155e75;' : ''}">${cntS || ''}</td>`;
            }
            ext.post.forEach(o => { h += extSp(o); });
            h += '<td class="col-wl"></td><td class="col-tot"></td></tr>';
        }
        gridEl.innerHTML = h + '</tfoot></table>';
        gridEl.scrollTop = prevTop;
        gridEl.scrollLeft = prevLeft;
        if (xlTodayColIdx > 0) {
            gridEl.querySelectorAll('.xl-t tbody tr').forEach(tr => {
                if (tr.children[xlTodayColIdx] && tr.children.length > 2) tr.children[xlTodayColIdx].classList.add('xl-today-td');
            });
        }
        if (typeof window.applyXlStaffFilter === 'function') window.applyXlStaffFilter();
    }

    function totalOf(ten) {
        const g = xl.grid[ten] || {}; let a = 0, b = 0, c = 0; const ex = {};
        for (let d = 1; d <= xl.days; d++) {
            const dn = dnAt(ten, d);
            if (dn) { ex[dn.ma] = (ex[dn.ma] || 0) + 1; continue; }
            const v = g[d];
            if (v === 'N') a++; else if (v === 'D') b++; else if (v === '24') c++; else if (v === 'P') ex.P = (ex.P || 0) + 1;
        }
        const exTxt = Object.keys(ex).map(k => `${k}:${ex[k]}`).join(' ');
        return `N${a} Đ${b} 24:${c}` + (exTxt ? ' ' + exTxt : '');
    }

    // Quy tắc: mỗi tua (Ngày / Đêm) tối đa xl.so người; người trực 24h chiếm 1 chỗ ở cả tua Ngày lẫn tua Đêm
    function counts(d, except) {
        let n = 0, dd = 0, c = 0;
        xl.staff.forEach(x => { if (x.ten === except || x.hl) return; const v = (xl.grid[x.ten] || {})[d]; if (v === 'N') n++; else if (v === 'D') dd++; else if (v === '24') c++; });
        return { n, dd, c };
    }
    const roomN = k => k.n + k.c < xl.so, roomD = k => k.dd + k.c < xl.so;
    const hlCount = (d, except) => xl.staff.filter(x => x.hl && x.ten !== except && (xl.grid[x.ten] || {})[d] === '24').length;
    function dayProblem(d) { const k = counts(d, null); return k.n + k.c > xl.so || k.dd + k.c > xl.so || hlCount(d, null) > 1; }
    const badDays = () => { const o = []; for (let d = 1; d <= xl.days; d++) if (dayProblem(d)) o.push(d); return o; };

    function paint(td) {
        if (!td || !td.dataset.i) return;
        const s = xl.staff[+td.dataset.i], d = +td.dataset.d, tgtThang = td.dataset.thang || xl.thang;
        if (!s) return;
        if (tgtThang !== xl.thang) {
            const ad = xlAdjEntry(tgtThang);
            if (!ad || !ad.canEdit) { say('Bạn không có quyền xếp lịch tháng ' + tgtThang + '.', true); return; }
            const [ay, am] = tgtThang.split('-').map(Number), o = { y: ay, m: am, d, thang: tgtThang };
            if (adjCkAt(ad, s.ten, d)) { say('Ngày ' + p2(d) + '/' + p2(am) + ': ' + s.ten + ' không ở khoa (chuyển khoa).', true); return; }
            if (adjIsLocked(ad, o)) { say('🔒 Ngày ' + p2(d) + '/' + p2(am) + ' thuộc tuần đã chốt lúc ' + adjLockInfo(o).when + ', không sửa được.', true); return; }
            const old = adjGetCell(ad, s.ten, d), k = adjCounts(ad, d, s.ten), soLim = ad.so;
            const rN = k.n + k.c < soLim, rD = k.dd + k.c < soLim;
            let neu = '';
            if (xl.brush === '') neu = '';
            else if (xl.brush === 'P') neu = old === 'P' ? '' : 'P';
            else if (s.hl) {
                if (old === '24') neu = '';
                else if (adjHlCount(ad, d, s.ten) < 1) neu = '24';
                else { say('⚠ Ngày ' + p2(d) + '/' + p2(am) + ' đã có 1 hộ lý trực 24h, xóa người đó trước khi thêm.', true); return; }
            } else if (xl.brush === '24') {
                if (old === '24') neu = '';
                else if (rN && rD) neu = '24';
                else { say('⚠ Ngày ' + p2(d) + '/' + p2(am) + ' đã đủ ' + soLim + ' người/tua nên không thêm ca 24h được. Xóa bớt người trước.', true); return; }
            } else if (old === 'N') neu = rD ? 'D' : '';
            else if (old === 'D') neu = '';
            else if (rN) neu = 'N';
            else if (rD) neu = 'D';
            else { say('⚠ Ngày ' + p2(d) + '/' + p2(am) + ' đã đủ ' + soLim + ' người ở cả tua Ngày lẫn tua Đêm, xóa bớt một người trước khi thêm.', true); return; }
            if (neu === old) return;
            pushHist();
            adjSetCell(ad, s.ten, d, neu);
            ad.dirty = true; xl.dirty = true; updBtns();
            const _wiAdj = isDutyCa(neu) ? immediateShiftNotice(s.ten, `${ay}-${p2(am)}-${p2(d)}`) : null;
            if (_wiAdj) say(`${_wiAdj.level === 'high' ? '🔴' : '🟠'} Cảnh báo (${trucShort(s.ten)} · ${p2(d)}/${p2(am)}): ${_wiAdj.msg}`, true);
            else say('Có thay đổi chưa lưu (gồm cả ngày tháng ' + am + '/' + ay + ')', false);
            render();
            return;
        }
        if (!xl.canEdit) return;
        if (ckAt(s, d)) { say('Ngày ' + d + ': ' + s.ten + ' không ở khoa (chuyển khoa), không xếp trực được.', true); return; }
        if (isLocked(d)) { say('🔒 Ngày ' + d + ' thuộc tuần đã chốt lúc ' + lockInfo(d).when + ', không sửa được.', true); return; }
        xl.grid[s.ten] = xl.grid[s.ten] || {};
        const g = xl.grid[s.ten], old = g[d] || '', k = counts(d, s.ten);
        let neu = '';
        if (xl.brush === '') neu = '';
        else if (xl.brush === 'P') neu = old === 'P' ? '' : 'P';
        else if (s.hl) {
            if (old === '24') neu = '';
            else if (hlCount(d, s.ten) < 1) neu = '24';
            else { say('⚠ Ngày ' + d + ' đã có 1 hộ lý trực 24h, xóa người đó trước khi thêm.', true); return; }
        } else if (xl.brush === '24') {
            if (old === '24') neu = '';
            else if (roomN(k) && roomD(k)) neu = '24';
            else { say('⚠ Ngày ' + d + ' đã đủ ' + xl.so + ' người/tua nên không thêm ca 24h được (24h chiếm cả tua Ngày lẫn Đêm). Xóa bớt người trước.', true); return; }
        } else if (old === 'N') neu = roomD(k) ? 'D' : '';
        else if (old === 'D') neu = '';
        else if (roomN(k)) neu = 'N';
        else if (roomD(k)) neu = 'D';
        else { say('⚠ Ngày ' + d + ' đã đủ ' + xl.so + ' người ở cả tua Ngày lẫn tua Đêm, xóa bớt một người trước khi thêm.', true); return; }
        if (neu === old) return;
        pushHist();
        if (neu) g[d] = neu; else delete g[d];
        xl.mainDirty = true; xl.dirty = true; updBtns();
        const _wi = isDutyCa(neu) ? immediateShiftNotice(s.ten, xlIso(d)) : null;
        if (_wi) say(`${_wi.level === 'high' ? '🔴' : '🟠'} Cảnh báo (${trucShort(s.ten)} · ngày ${d}): ${_wi.msg}`, true);
        else say('Có thay đổi chưa lưu', false);
        render();
    }

    function setCaDirect(idx, d, ca, tgtThang) {
        const s = xl.staff[idx]; if (!s) return;
        if (tgtThang && tgtThang !== xl.thang) {
            const ad = xlAdjEntry(tgtThang);
            if (!ad || !ad.canEdit) return;
            const [ay, am] = tgtThang.split('-').map(Number), o = { y: ay, m: am, d, thang: tgtThang };
            if (adjCkAt(ad, s.ten, d)) { say('Ngày ' + p2(d) + '/' + p2(am) + ': ' + s.ten + ' không ở khoa (chuyển khoa).', true); return; }
            if (adjIsLocked(ad, o)) { say('🔒 Ngày ' + p2(d) + '/' + p2(am) + ' thuộc tuần đã chốt lúc ' + adjLockInfo(o).when + ', không sửa được.', true); return; }
            const old = adjGetCell(ad, s.ten, d), k = adjCounts(ad, d, s.ten), soLim = ad.so;
            const rN = k.n + k.c < soLim, rD = k.dd + k.c < soLim;
            let neu = old === ca ? '' : ca;
            if (neu && neu !== 'P') {
                if (s.hl) {
                    if (neu !== '24') return;
                    if (adjHlCount(ad, d, s.ten) >= 1) { say('⚠ Ngày ' + p2(d) + '/' + p2(am) + ' đã có 1 hộ lý trực 24h, bỏ chọn người đó trước.', true); return; }
                } else if (neu === 'N' && !rN) {
                    say('⚠ Tua Ngày ' + p2(d) + '/' + p2(am) + ' đã đủ ' + soLim + ' người, bỏ bớt trước khi thêm.', true); return;
                } else if (neu === 'D' && !rD) {
                    say('⚠ Tua Đêm ' + p2(d) + '/' + p2(am) + ' đã đủ ' + soLim + ' người, bỏ bớt trước khi thêm.', true); return;
                } else if (neu === '24' && !(rN && rD)) {
                    say('⚠ Ngày ' + p2(d) + '/' + p2(am) + ' đã đủ ' + soLim + ' người/tua nên không thêm ca 24h được.', true); return;
                }
            }
            if (neu === old) return;
            pushHist();
            adjSetCell(ad, s.ten, d, neu);
            ad.dirty = true; xl.dirty = true; updBtns();
            const _wiAdj = isDutyCa(neu) ? immediateShiftNotice(s.ten, `${ay}-${p2(am)}-${p2(d)}`) : null;
            if (_wiAdj) say(`${_wiAdj.level === 'high' ? '🔴' : '🟠'} Cảnh báo (${trucShort(s.ten)} · ${p2(d)}/${p2(am)}): ${_wiAdj.msg}`, true);
            else say('Có thay đổi chưa lưu (gồm cả ngày tháng ' + am + '/' + ay + ')', false);
            render();
            return;
        }
        if (!xl.canEdit) return;
        if (ckAt(s, d)) { say('Ngày ' + d + ': ' + s.ten + ' không ở khoa (chuyển khoa).', true); return; }
        if (isLocked(d)) { say('🔒 Ngày ' + d + ' thuộc tuần đã chốt lúc ' + lockInfo(d).when + ', không sửa được.', true); return; }
        xl.grid[s.ten] = xl.grid[s.ten] || {};
        const g = xl.grid[s.ten], old = g[d] || '', k = counts(d, s.ten);
        let neu = old === ca ? '' : ca;
        if (neu && neu !== 'P') {
            if (s.hl) {
                if (neu !== '24') return;
                if (hlCount(d, s.ten) >= 1) { say('⚠ Ngày ' + d + ' đã có 1 hộ lý trực 24h, bỏ chọn người đó trước.', true); return; }
            } else if (neu === 'N' && !roomN(k)) {
                say('⚠ Tua Ngày ' + d + ' đã đủ ' + xl.so + ' người, bỏ bớt trước khi thêm.', true); return;
            } else if (neu === 'D' && !roomD(k)) {
                say('⚠ Tua Đêm ' + d + ' đã đủ ' + xl.so + ' người, bỏ bớt trước khi thêm.', true); return;
            } else if (neu === '24' && !(roomN(k) && roomD(k))) {
                say('⚠ Ngày ' + d + ' đã đủ ' + xl.so + ' người/tua nên không thêm ca 24h được.', true); return;
            }
        }
        if (neu === old) return;
        pushHist();
        if (neu) g[d] = neu; else delete g[d];
        xl.mainDirty = true; xl.dirty = true; updBtns();
        const _wi = isDutyCa(neu) ? immediateShiftNotice(s.ten, xlIso(d)) : null;
        if (_wi) say(`${_wi.level === 'high' ? '🔴' : '🟠'} Cảnh báo (${trucShort(s.ten)} · ngày ${d}): ${_wi.msg}`, true);
        else say('Có thay đổi chưa lưu', false);
        render();
    }

    function clearAll() {
        const sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)], m = +xl.thang.slice(5, 7), y = +xl.thang.slice(0, 4);
        if (xl.view === 'ngay') {
            ensureSelDayInSeg();
            const cur = xlWeekDays(seg).find(o => o.iso === xl.selIso);
            if (cur && cur.adj) {
                const ad = xlAdjEntry(cur.thang);
                if (!ad || !ad.canEdit || adjIsLocked(ad, cur)) { say('Không thể xóa ngày này (chưa tải, không có quyền hoặc đã chốt).', true); return; }
                let n = 0; xl.staff.forEach(s => { if (adjGetCell(ad, s.ten, cur.d)) n++; });
                if (!n) { say('Không có ca nào để xóa.', true); return; }
                if (!confirm(`Xóa tất cả ${n} ca trực của ngày ${p2(cur.d)}/${p2(cur.m)}/${cur.y}?`)) return;
                pushHist();
                xl.staff.forEach(s => { if (adjGetCell(ad, s.ten, cur.d)) adjSetCell(ad, s.ten, cur.d, ''); });
                ad.dirty = true; xl.dirty = true; say('🗑️ Đã xóa ' + n + ' ca (chưa lưu). Bấm ↶ Hoàn tác nếu xóa nhầm.'); updBtns(); render();
                return;
            }
        }
        const from = xl.view === 'thang' ? 1 : (xl.view === 'ngay' ? xl.selDay : seg[0]);
        const to = xl.view === 'thang' ? xl.days : (xl.view === 'ngay' ? xl.selDay : seg[1]);
        const extAll = xl.view === 'tuan' ? xlWeekExt(seg).all : [];
        let nMain = 0, nAdj = 0;
        xl.staff.forEach(s => { const g = xl.grid[s.ten] || {}; for (let d = from; d <= to; d++) if (g[d] && !isLocked(d)) nMain++; });
        extAll.forEach(o => {
            const ad = xlAdjEntry(o.thang);
            if (!ad || !ad.canEdit || adjIsLocked(ad, o)) return;
            xl.staff.forEach(s => { if (adjGetCell(ad, s.ten, o.d)) nAdj++; });
        });
        const n = nMain + nAdj;
        if (!n) { say('Không có ca nào để xóa (hoặc đã chốt).', true); return; }
        const ext = xl.view === 'tuan' ? xlWeekExt(seg) : { pre: [], post: [] };
        const w0 = ext.pre[0], w1 = ext.post[ext.post.length - 1];
        const scopeTxt = xl.view === 'thang' ? 'của cả tháng ' + m + '/' + y : (xl.view === 'ngay' ? 'của ngày ' + p2(from) + '/' + p2(m) : 'của tuần ' + (w0 || w1 ? `${p2(w0 ? w0.d : from)}/${p2(w0 ? w0.m : m)}–${p2(w1 ? w1.d : to)}/${p2(w1 ? w1.m : m)}` : p2(from) + '–' + p2(to) + '/' + p2(m)));
        if (!confirm('Xóa tất cả ' + n + ' ca trực ' + scopeTxt + '?\n(Chưa lưu cho tới khi bấm 💾; có thể bấm ↶ Hoàn tác)')) return;
        pushHist();
        if (nMain) {
            xl.staff.forEach(s => { const g = xl.grid[s.ten]; if (!g) return; for (let d = from; d <= to; d++) if (g[d] && !isLocked(d)) delete g[d]; });
            xl.mainDirty = true;
        }
        extAll.forEach(o => {
            const ad = xlAdjEntry(o.thang);
            if (!ad || !ad.canEdit || adjIsLocked(ad, o)) return;
            xl.staff.forEach(s => { if (adjGetCell(ad, s.ten, o.d)) { adjSetCell(ad, s.ten, o.d, ''); ad.dirty = true; } });
        });
        xl.dirty = true; say('🗑️ Đã xóa ' + n + ' ca (chưa lưu). Bấm ↶ Hoàn tác nếu xóa nhầm.'); updBtns(); render();
    }

    async function xlSave() {
        const effSaveNhom = xlEffNhom(); const dirtyAdj = Object.values(xlAdjCache).filter(e => e && e.ok && e.nhom === effSaveNhom && e.dirty);
        const saveMain = !!xl.mainDirty || !dirtyAdj.length;
        if (saveMain) {
            const bad = badDays();
            if (bad.length) { say('⚠ Chưa lưu: ngày ' + bad.join(', ') + ' (tháng ' + xl.thang + ') đang vượt quá ' + xl.so + ' người/tua (hoặc có hơn 1 hộ lý). Các ô viền cam cần sửa.', true); xl.view = 'thang'; render(); return; }
        }
        for (const ad of dirtyAdj) {
            const b = adjBadDays(ad);
            if (b.length) { say('⚠ Chưa lưu: ngày ' + b.join(', ') + ' (tháng ' + ad.thang + ') đang vượt quá ' + ad.so + ' người/tua (hoặc có hơn 1 hộ lý).', true); return; }
        }
        const balSave = computeGroupBalance();
        if (balSave.allStreaks && balSave.allStreaks.length) {
            const lines = balSave.allStreaks.slice(0, 8).map(sk => `• ${sk.ten}: ${sk.len} ngày liên tiếp (${xlDm(sk.startIso)} → ${xlDm(sk.endIso)})`);
            if (balSave.allStreaks.length > 8) lines.push(`• … và ${balSave.allStreaks.length - 8} chuỗi khác`);
            if (!confirm(`🚨 CẢNH BÁO XẾP LỊCH TRỰC >2 NGÀY LIÊN TIẾP:\n\n${lines.join('\n')}\n\nBạn vẫn muốn LƯU lịch trực này?\n[OK] = Vẫn lưu      [Hủy] = Quay lại chỉnh sửa`)) {
                const firstSk = balSave.allStreaks[0];
                const sg = segs(), si = sg.findIndex(s => firstSk.d >= s[0] && firstSk.d <= s[1]);
                if (si >= 0) xl.seg = si;
                if (xl.view === 'ngay') { xl.selDay = firstSk.d; xl.selIso = xlIso(firstSk.d); }
                render();
                return;
            }
        }
        if (xl.busy) return; xl.busy = true; say('Đang lưu…');
        const tasks = [];
        if (saveMain) {
            const data = {};
            xl.staff.forEach(s => { data[s.ten] = xl.grid[s.ten] || {}; });
            Object.entries(xl.ghost || {}).forEach(([t, g]) => {
                data[t] = Object.fromEntries(Object.entries(g).filter(([d]) => isLocked(+d)));
            });
            tasks.push({ thang: xl.thang, req: apiFetch('POST', 'xl_save', { thang: xl.thang, nhom: effSaveNhom, data: JSON.stringify(data), so_nguoi: xl.so, ca: (xl.brush === '12' || xl.brush === '24' || xl.brush === 'P') ? xl.brush : '', user: loggedUser || '', token: loggedToken || '' }) });
        }
        dirtyAdj.forEach(ad => {
            const data = {};
            ad.staff.forEach(s => { data[s.ten] = ad.grid[s.ten] || {}; });
            Object.keys(ad.grid || {}).forEach(t => { if (!(t in data)) data[t] = ad.grid[t] || {}; });
            tasks.push({ thang: ad.thang, ad, req: apiFetch('POST', 'xl_save', { thang: ad.thang, nhom: effSaveNhom, data: JSON.stringify(data), so_nguoi: ad.so, user: loggedUser || '', token: loggedToken || '' }) });
        });
        const results = await Promise.all(tasks.map(t => t.req.then(r => ({ ...t, r })).catch(e => ({ ...t, r: { success: false, message: e.message } }))));
        xl.busy = false;
        const okList = results.filter(x => x.r && x.r.success);
        const errList = results.filter(x => !(x.r && x.r.success));
        okList.forEach(x => {
            if (x.thang === xl.thang) xl.mainDirty = false;
            if (x.ad) x.ad.dirty = false;
        });
        if (!errList.length) {
            xl.dirty = false; xlClearLocalDraft(); updBtns();
            const monthsTxt = okList.map(x => x.thang.slice(5, 7) + '/' + x.thang.slice(0, 4)).join(' & ');
            say('✅ Đã lưu ' + (xl.dp ? 'Lịch dự phòng' : 'lịch trực') + ' (Tháng ' + monthsTxt + ')');
            Object.keys(xlAdjCache).forEach(k => delete xlAdjCache[k]);
            render();
            if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
            if (loadedDay && okList.some(x => loadedDay.startsWith(x.thang)) && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
        } else {
            xl.dirty = true; updBtns();
            say('⚠️ ' + errList.map(x => `Tháng ${x.thang}: ${(x.r && x.r.message) || 'Lưu thất bại'}`).join(' · '), true);
        }
    }

    async function xlXfer() {
        const u = $('xlXferUser').value; if (!u) { say('Hãy chọn tài khoản nhận quyền', true); return; }
        if (xl.dirty && !confirm('Lịch đang sửa chưa lưu. Chuyển quyền bây giờ sẽ không lưu được nữa (bạn sẽ mất quyền). Chuyển luôn?')) return;
        if (!confirm('Chuyển quyền xếp lịch tháng ' + xl.thang + ' cho "' + u + '"?' + (xl.isAdmin ? '' : '\nBạn sẽ không còn xếp được nữa.'))) return;
        const r = await apiFetch('POST', 'xl_chuyen', { thang: xl.thang, nhom: xl.nhom, nguoi_moi: u, user: loggedUser || '', token: loggedToken || '' });
        if (r && r.success) { xl.dirty = false; xlPermCache = null; await xlLoad(true); syncBtn(true); say('✅ ' + r.message); } else say((r && r.message) || 'Chuyển quyền thất bại', true);
    }

    // Kiểm tra quyền xếp lịch trực của tài khoản hiện tại (dùng cho nút ở màn Lịch Trực)
    let xlPermCache = null, xlPermSeq = 0, xlPendingFromLichTruc = false;
    function nextWeekTarget() {
        const n = new Date(), dw = n.getDay(), nm = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((dw + 6) % 7) + 7);   // thứ 2 của tuần kế tiếp
        return { thang: nm.getFullYear() + '-' + p2(nm.getMonth() + 1), day: nm.getDate() };
    }
    async function checkXlPerm(force) {
        if (!isLoggedIn()) return { logged: false, canBS: false, canDD: false, canAny: false, defaultNhom: '' };
        if (isAdminActive()) return { logged: true, canBS: true, canDD: true, canAny: true, defaultNhom: 'BS' };
        const { thang } = nextWeekTarget();
        const key = `${loggedUser}|${loggedToken}|${thang}`;
        if (!force && xlPermCache && xlPermCache.key === key) return xlPermCache.res;
        try {
            const [rBS, rDD] = await Promise.all([
                apiFetch('POST', 'xl_get', { thang, nhom: 'BS', user: loggedUser, token: loggedToken }).catch(() => null),
                apiFetch('POST', 'xl_get', { thang, nhom: 'DD', user: loggedUser, token: loggedToken }).catch(() => null)
            ]);
            const canBS = !!(rBS && rBS.success && rBS.canEdit);
            const canDD = !!(rDD && rDD.success && rDD.canEdit);
            const res = { logged: true, canBS, canDD, canAny: canBS || canDD, defaultNhom: canBS ? 'BS' : (canDD ? 'DD' : '') };
            xlPermCache = { key, res };
            return res;
        } catch (e) {
            return { logged: true, canBS: false, canDD: false, canAny: false, defaultNhom: '' };
        }
    }
    // Nút ở màn Lịch Trực: chưa đăng nhập -> "👤 Đăng nhập để xếp lịch"; đã đăng nhập & có quyền -> "🗓️ Xếp lịch"; đã đăng nhập nhưng không có quyền -> ẩn
    async function syncBtn(force) {
        const b = $('btnShowXepLich');
        const seq = ++xlPermSeq;
        const hb0 = $('btnHeaderXepLich'), gp = $('btnGiayPhep');   // nút Xếp lịch ở thanh tiêu đề + nút Giấy phép nghỉ: chỉ hiện khi tài khoản được cấp quyền xếp lịch
        const hb = { style: { set display(v) { if (hb0) { hb0.style.display = v; if (typeof window.syncTbBarLayout === 'function') requestAnimationFrame(() => window.syncTbBarLayout()); } } } };
        if (gp) gp.style.display = (hasPerm('giay_phep') || hasPerm('phep') || window.duyetPhepDD) ? '' : 'none';
        if (!isLoggedIn()) {
            if (hb) hb.style.display = 'none';
            if (b) {
                b.style.display = '';
                b.textContent = '👤 Đăng nhập để xếp lịch';
                b.style.background = '#7c3aed';
                b.style.color = '#fff';
                b.style.borderColor = '#7c3aed';
                b.title = 'Đăng nhập để xếp lịch trực (nếu tài khoản có quyền)';
                b.dataset.mode = 'login';
                b.dataset.nhom = '';
            }
            return { logged: false, canBS: false, canDD: false, canAny: false, defaultNhom: '' };
        }
        if (b && !isAdminActive()) {
            // Đang kiểm tra quyền tài khoản nhân viên: tạm ẩn để tránh hiện nhầm khi không có quyền
            const { thang } = nextWeekTarget();
            const key = `${loggedUser}|${loggedToken}|${thang}`;
            if (force || !xlPermCache || xlPermCache.key !== key) { b.style.display = 'none'; if (hb) hb.style.display = 'none'; }
        }
        const perm = await checkXlPerm(force);
        if (seq !== xlPermSeq) return perm;
        if (hb) hb.style.display = perm.canAny ? '' : 'none';
        if (!b) return perm;
        if (perm.canAny) {
            b.style.display = '';
            b.textContent = '🗓️ Xếp lịch';
            b.style.background = '#f5f3ff';
            b.style.color = '#7c3aed';
            b.style.borderColor = '#7c3aed';
            const nhomList = [perm.canBS ? 'Bác sĩ' : '', perm.canDD ? 'Điều dưỡng' : ''].filter(Boolean).join(', ');
            b.title = 'Chuyển sang xếp lịch trực (' + nhomList + ')';
            b.dataset.mode = 'open';
            b.dataset.nhom = perm.defaultNhom;
        } else {
            b.style.display = 'none';
            b.dataset.mode = 'none';
            b.dataset.nhom = '';
        }
        return perm;
    }
    function getXlCurrentWeekMon() {
        if (xl.view === 'ngay' && xl.selIso && /^\d{4}-\d{2}-\d{2}$/.test(xl.selIso)) {
            return window.dpWeekMonOfIso(xl.selIso);
        }
        if (xl.thang && xl.days) {
            const sg = segs();
            const seg = sg[Math.min(xl.seg || 0, Math.max(0, sg.length - 1))];
            if (seg && seg[0]) return window.dpWeekMonOfIso(xlIso(seg[0]));
        }
        return window.dpWeekMonOfIso(todayStr());
    }
    function syncXlDpUi(weekMonOpt) {
        const wrap = $('xlModeTabsWrap'); if (!wrap) return;
        const adm = !!xl.isAdmin || isAdminActive();
        const targetMon = weekMonOpt || getXlCurrentWeekMon();
        const wkTxt = typeof window.dpWeekRangeText === 'function' ? window.dpWeekRangeText(targetMon) : '';
        const ap = typeof window.getDpApplyForWeek === 'function' ? window.getDpApplyForWeek(targetMon) : { bs: false, dd: false, hl: false };
        const autoOn = !!(ap.bs || ap.dd || ap.hl);
        const manualOn = !!(targetMon && window.__xlDpShowWeeks && window.__xlDpShowWeeks[targetMon]);
        const wkShown = autoOn || manualOn;
        xl.xlDpShow = wkShown;

        const showWrap = adm || wkShown;
        wrap.style.display = showWrap ? 'flex' : 'none';
        if (!showWrap && xl.dp) xl.dp = false;
        wrap.classList.toggle('dp-on', !!xl.dp);
        wrap.querySelectorAll('.xl-dp-tab[data-xl-dp]').forEach(b => {
            b.classList.toggle('on', (b.dataset.xlDp === '1') === !!xl.dp);
        });
        const tag = $('xlDpHiddenTag');
        if (tag) {
            tag.style.display = (adm && !wkShown) ? '' : 'none';
            tag.textContent = '🔒 Ẩn tuần này';
        }
        const visBtn = $('xlDpToggleVis');
        if (visBtn) {
            visBtn.style.display = adm ? '' : 'none';
            visBtn.textContent = autoOn
                ? `⚡ Tự hiện tuần ${wkTxt} (đang áp DP)`
                : (manualOn ? `🙈 Ẩn tuần ${wkTxt}` : `👁️ Hiện tuần ${wkTxt}`);
            visBtn.classList.toggle('shown', wkShown);
            visBtn.classList.toggle('hidden-st', !wkShown);
        }
        const cpBtn = $('xlDpCopyMain');
        if (cpBtn) cpBtn.style.display = (xl.dp && xl.canEdit) ? '' : 'none';
        if (typeof window.renderDpApplyRow === 'function') window.renderDpApplyRow('xlDpApplyRow', 'xlDpApplyRo', !!xl.dp, adm, targetMon);
    }
    window.syncXlDpUiExternal = function () {
        syncXlDpUi();
        if ($('xepLichModal')?.style.display === 'flex' && xl.dp) render();
    };
    $('xlModeTabsWrap')?.addEventListener('click', async e => {
        const tab = e.target.closest('.xl-dp-tab[data-xl-dp]');
        if (tab) {
            const wantDp = tab.dataset.xlDp === '1';
            if (wantDp === !!xl.dp) return;
            if (xl.dirty) { if (!confirm('Lịch đang sửa chưa lưu, chuyển tab sẽ bỏ thay đổi chưa lưu?')) return; xlClearLocalDraft(); }
            xl.dirty = false; xl.mainDirty = false; xl.dp = wantDp;
            syncXlDpUi();
            xlLoad(true);
            return;
        }
        const apBtn = e.target.closest('.xl-dp-apply-btn[data-dp-apply]');
        if (apBtn && isAdminActive()) {
            const r = await window.toggleDpApplyGroup(apBtn.dataset.dpApply, apBtn, getXlCurrentWeekMon());
            if (r && r.success) say('✅ ' + r.message);
            else say('⚠️ ' + ((r && r.message) || 'Không lưu được cấu hình áp Lịch dự phòng.'), true);
            return;
        }
        const visBtn = e.target.closest('#xlDpToggleVis');
        if (visBtn && isAdminActive()) {
            const wkMon = getXlCurrentWeekMon();
            const ap = typeof window.getDpApplyForWeek === 'function' ? window.getDpApplyForWeek(wkMon) : { bs: false, dd: false, hl: false };
            if (ap.bs || ap.dd || ap.hl) {
                say(`ℹ️ Tuần ${window.dpWeekRangeText(wkMon)} đang áp Lịch dự phòng nên tự động hiển thị. Tắt áp DP nếu muốn ẩn.`);
                return;
            }
            const curManual = !!(wkMon && window.__xlDpShowWeeks && window.__xlDpShowWeeks[wkMon]);
            visBtn.disabled = true;
            const r = await apiFetch('POST', 'xl_dp_cfg', { xl_dp_show: curManual ? '0' : '1', week: wkMon, user: loggedUser || '', token: loggedToken || '' });
            visBtn.disabled = false;
            if (r && r.success) {
                if ((r.ltDpShowWeeks || r.xlDpShowWeeks) && typeof window.setDpShowWeeks === 'function') window.setDpShowWeeks(r.ltDpShowWeeks, r.xlDpShowWeeks, true);
                if (r.dpApplyWeeks && typeof window.setDpApplyWeeks === 'function') window.setDpApplyWeeks(r.dpApplyWeeks, true);
                syncXlDpUi(wkMon);
                say('✅ ' + r.message);
            } else {
                say('⚠️ ' + ((r && r.message) || 'Không lưu được cấu hình ẩn/hiện Lịch dự phòng.'), true);
            }
            return;
        }
        const cpBtn = e.target.closest('#xlDpCopyMain');
        if (cpBtn && xl.dp && xl.canEdit) {
            if (!confirm(`Chép toàn bộ lịch chính nhóm ${xl.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng'} tháng ${xl.thang} sang Lịch dự phòng?\n(Bạn có thể chỉnh sửa thêm rồi bấm "Lưu Lịch dự phòng")`)) return;
            cpBtn.disabled = true; say('⏳ Đang chép từ Lịch chính…');
            const r = await apiFetch('POST', 'xl_get', { thang: xl.thang, nhom: xl.nhom, user: loggedUser || '', token: loggedToken || '' });
            cpBtn.disabled = false;
            if (!r || !r.success) { say('⚠️ ' + ((r && r.message) || 'Không đọc được Lịch chính.'), true); return; }
            pushHist();
            const byKey = new Map();
            const tk = t => String(t || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
            xl.staff.forEach(s => byKey.set(tk(s.ten), s.ten));
            const newGrid = {};
            Object.entries(r.grid || {}).forEach(([t, g]) => {
                const canon = byKey.get(tk(t)) || t;
                newGrid[canon] = Object.assign({}, g || {});
            });
            xl.grid = newGrid;
            xl.mainDirty = true; xl.dirty = true;
            updBtns(); render();
            say('✅ Đã chép từ Lịch chính sang Lịch dự phòng — bấm "💾 Lưu Lịch dự phòng" để lưu lên D1.');
        }
    });

    function openXepLichModal(nhom) {
        if (nhom) $('xlNhom').value = nhom;
        const { thang, day } = nextWeekTarget();
        $('xlThang').value = thang;
        xl.dirty = false; xl.dp = false; xl.goDay = day; xl.goLast = false; xl.view = (window.innerWidth <= 640 ? 'ngay' : 'tuan'); xl.lastBrushNhom = ''; syncXlDpUi();
        if ($('xlChotBox')) $('xlChotBox').style.display = 'none';
        syncXlLoginBtn();
        $('xepLichModal').style.display = 'flex';
        xlLoad();
    }
    window.xlReloadIfOpen = function () {
        if ($('xepLichModal')?.style.display === 'flex' && !xl.dirty) xlLoad(true);
    };
    window.getXlActiveWeekDate = function () {
        try {
            const sg = segs();
            const seg = sg[Math.min(xl.seg || 0, Math.max(0, sg.length - 1))];
            if (seg && seg[0]) return xlIso(seg[0]);
        } catch (e) {}
        return '';
    };
    $('btnHeaderXepLich')?.addEventListener('click', async () => {
        if (isLoggedIn()) {
            const perm = await checkXlPerm(false);
            openXepLichModal(perm && perm.defaultNhom ? perm.defaultNhom : undefined);
        } else {
            openXepLichModal();
        }
    });
    $('btnShowLichTruc')?.addEventListener('click', () => syncBtn(false));
    $('btnCloseLoginModal')?.addEventListener('click', () => { xlPendingFromLichTruc = false; });
    $('btnShowXepLich')?.addEventListener('click', async () => {
        if (!isLoggedIn()) {
            xlPendingFromLichTruc = true;
            openXlLogin(true);
            return;
        }
        const perm = await checkXlPerm(false);
        if (perm.canAny) {
            openXepLichModal(perm.defaultNhom || undefined);
        } else {
            syncBtn(true);
            showToast('Tài khoản "' + loggedUser + '" hiện chưa có quyền xếp lịch trực.');
        }
    });
    $('xlClose')?.addEventListener('click', () => { if (xl.dirty) { if (!confirm('Lịch chưa lưu, đóng và bỏ thay đổi?')) return; xlClearLocalDraft(); } xl.dirty = false; xl.lastBrushNhom = ''; if ($('xlChotBox')) $('xlChotBox').style.display = 'none'; $('xepLichModal').style.display = 'none'; });
    $('xlNhom')?.addEventListener('change', () => xlLoad(true));
    $('xlThang')?.addEventListener('change', () => { xl.seg = 0; xl.selDay = 1; xl.goDay = 0; xl.goLast = false; xlLoad(); });
    $('xlPrev')?.addEventListener('click', () => nav(-1));
    $('xlNext')?.addEventListener('click', () => nav(1));
    $('xlViewTabs')?.addEventListener('click', e => {
        const b = e.target.closest('.xl-vt'); if (!b || b.dataset.v === xl.view) return;
        xl.view = b.dataset.v;
        if (xl.view === 'ngay') ensureSelDayInSeg();
        render();
    });
    $('xlSave')?.addEventListener('click', xlSave);
    window.addEventListener('beforeunload', xlWriteLocalDraftNow);
    window.addEventListener('pagehide', xlWriteLocalDraftNow);

    $('xlDraftRestore')?.addEventListener('click', async () => {
        if (!xl.canEdit) return;
        const dr = xlReadLocalDraft();
        if (!dr) { if ($('xlDraftBanner')) $('xlDraftBanner').style.display = 'none'; return; }
        // Tải bổ sung tháng kế bên nếu bản nháp có chỉnh sửa ở tuần vắt qua 2 tháng
        const missingAdj = Object.keys(dr.adj || {}).filter(th => th && th !== xl.thang && !xlAdjEntry(th));
        if (missingAdj.length) {
            const effN = xlEffNhom();
            await Promise.all(missingAdj.map(th =>
                apiFetch('POST', 'xl_get', { thang: th, nhom: effN, user: loggedUser || '', token: loggedToken || '' })
                    .then(r => {
                        if (r && r.success) {
                            const g = {}, byN = {}, sByN = {}, staffArr = (r.staff || []).slice();
                            staffArr.forEach(s => { const nk = trucNorm(s.ten); sByN[nk] = s; byN[nk] = s.ten; });
                            Object.keys(r.grid || {}).forEach(t => {
                                const nk = trucNorm(t), canon = byN[nk] || t;
                                g[canon] = Object.assign({}, g[canon] || {}, r.grid[t]);
                                if (!byN[nk]) byN[nk] = canon;
                            });
                            xlAdjCache[effN + '|' + th] = {
                                ok: true, loading: false, ts: Date.now(), thang: th, nhom: effN,
                                days: r.days || 31, so: r.soNguoi || xl.so, staff: staffArr, staffByNorm: sByN,
                                byNorm: byN, grid: g, daiNgay: r.daiNgay || [], chotRules: r.chotRules || [], dirty: false,
                            };
                        }
                    }).catch(() => {})
            ));
        }
        pushHist();
        let applied = 0;
        const staffMap = {};
        xl.staff.forEach(s => { staffMap[s.ten] = s; });
        Object.keys(dr.grid || {}).forEach(ten => {
            const sObj = staffMap[ten];
            const srcRow = dr.grid[ten] || {};
            const dstRow = xl.grid[ten] = xl.grid[ten] || {};
            for (let d = 1; d <= xl.days; d++) {
                if (isLocked(d)) continue;
                if (sObj && sObj.ckDays && sObj.ckDays[d]) continue;
                const val = String(srcRow[d] || '').trim();
                if (String(dstRow[d] || '') !== val) {
                    if (val) dstRow[d] = val; else delete dstRow[d];
                    applied++;
                }
            }
        });
        Object.entries(dr.adj || {}).forEach(([adjThang, adjGrid]) => {
            const ad = xlAdjEntry(adjThang);
            if (!ad) return;
            Object.keys(adjGrid || {}).forEach(ten => {
                const srcRow = adjGrid[ten] || {};
                const dstRow = ad.grid[ten] = ad.grid[ten] || {};
                Object.keys(srcRow).forEach(dStr => {
                    const dNum = +dStr;
                    if (!dNum || adjIsLocked(ad, { thang: adjThang, d: dNum, iso: adjThang + '-' + p2(dNum) })) return;
                    const val = String(srcRow[dStr] || '').trim();
                    if (String(dstRow[dNum] || '') !== val) {
                        if (val) dstRow[dNum] = val; else delete dstRow[dNum];
                        ad.dirty = true; applied++;
                    }
                });
            });
        });
        xl.mainDirty = true;
        xl.dirty = true;
        if ($('xlDraftBanner')) $('xlDraftBanner').style.display = 'none';
        updBtns();
        render();
        say(`♻️ Đã khôi phục bản nháp trên máy (${applied} ô thay đổi · giữ nguyên ngày đã chốt). Nhớ bấm "💾 Lưu"!`);
    });
    $('xlDraftDiscard')?.addEventListener('click', () => {
        if (!confirm('Xóa bản nháp chưa lưu trên máy này?')) return;
        xlClearLocalDraft();
        say('🗑️ Đã xóa bản nháp trên máy.');
    });

    async function autoFillWeekFromPrevious() {
        if (!xl.canEdit || xl.busy) return;
        const sg = segs();
        const seg = sg[Math.min(xl.seg || 0, Math.max(0, sg.length - 1))];
        if (!seg) return;
        const wk = xlWeekDays(seg);
        if (!wk || !wk.length) return;
        const curMon = wk[0].iso, curSun = wk[wk.length - 1].iso;
        const prevDays = [];
        for (let i = 0; i < 7; i++) {
            const iso = addDaysIso(curMon, i - 7);
            prevDays.push({ iso, thang: iso.slice(0, 7), d: +iso.slice(8, 10) });
        }
        const needMonths = [...new Set([...wk.map(o => o.thang), ...prevDays.map(o => o.thang)])];
        const effNhom = xlEffNhom();
        const monthGridMap = {};
        monthGridMap[xl.thang] = xl.grid || {};

        const btn = $('xlAutoPrevBtn');
        if (btn) btn.disabled = true;
        say('⏳ Đang đọc dữ liệu tuần trước để tự xếp lịch…');
        try {
            const toFetch = [];
            needMonths.forEach(th => {
                if (th === xl.thang) return;
                const cached = xlAdjEntry(th);
                if (cached) { monthGridMap[th] = cached.grid || {}; return; }
                toFetch.push(th);
            });
            if (toFetch.length) {
                const fetched = await Promise.all(toFetch.map(th =>
                    apiFetch('POST', 'xl_get', { thang: th, nhom: effNhom, user: loggedUser || '', token: loggedToken || '' })
                        .then(r => ({ th, r })).catch(() => ({ th, r: null }))
                ));
                fetched.forEach(({ th, r }) => {
                    if (r && r.success) {
                        const g = {};
                        Object.keys(r.grid || {}).forEach(t => { g[t] = Object.assign({}, r.grid[t]); });
                        monthGridMap[th] = g;
                        if (!xlAdjEntry(th) && wk.some(o => o.thang === th)) {
                            const byN = {}, sByN = {}, staffArr = (r.staff || []).slice();
                            staffArr.forEach(s => { const nk = trucNorm(s.ten); sByN[nk] = s; byN[nk] = s.ten; });
                            xlAdjCache[effNhom + '|' + th] = {
                                ok: true, loading: false, ts: Date.now(), thang: th, nhom: effNhom,
                                days: r.days || 31, so: r.soNguoi || xl.so, staff: staffArr, staffByNorm: sByN,
                                byNorm: byN, grid: g, daiNgay: r.daiNgay || [], chotRules: r.chotRules || [], dirty: false,
                            };
                        }
                    }
                });
            }

            const prevRangeLbl = `${prevDays[0].iso.slice(8, 10)}/${prevDays[0].iso.slice(5, 7)}–${prevDays[6].iso.slice(8, 10)}/${prevDays[6].iso.slice(5, 7)}`;
            const curRangeLbl = `${curMon.slice(8, 10)}/${curMon.slice(5, 7)}–${curSun.slice(8, 10)}/${curSun.slice(5, 7)}`;

            // Kiểm tra tuần trước có ca nào không
            const getCellInMap = (th, ten, dNum) => {
                const g = monthGridMap[th] || {};
                if (g[ten] && g[ten][dNum]) return String(g[ten][dNum]).trim();
                const nk = trucNorm(ten);
                const k = Object.keys(g).find(x => trucNorm(x) === nk);
                return k && g[k] ? String(g[k][dNum] || '').trim() : '';
            };

            let prevTotalShifts = 0;
            const prevSlotsByIdx = prevDays.map(po => {
                const mainSlots = [], hlSlots = [];
                xl.staff.forEach(s => {
                    const ca = getCellInMap(po.thang, s.ten, po.d);
                    if (ca === '24' || ca === 'N' || ca === 'D') {
                        prevTotalShifts++;
                        if (s.hl) hlSlots.push({ prefTen: s.ten, ca: '24' });
                        else mainSlots.push({ prefTen: s.ten, ca });
                    }
                });
                return { mainSlots, hlSlots };
            });

            if (!prevTotalShifts) {
                say(`⚠️ Tuần trước (${prevRangeLbl}) chưa có ca trực nào để tự xếp.`, true);
                return;
            }

            // Kiểm tra tuần hiện tại có ca chưa khóa hay không
            const unlockedTargetDays = wk.filter(o => {
                if (!o.adj) return !isLocked(o.d);
                const ad = xlAdjEntry(o.thang);
                return ad ? !adjIsLocked(ad, o) : false;
            });
            if (!unlockedTargetDays.length) {
                say(`🔒 Tất cả các ngày trong tuần ${curRangeLbl} đều đã chốt khóa.`, true);
                return;
            }

            const existingUnlockedShifts = unlockedTargetDays.reduce((acc, o) => {
                const g = o.adj ? (xlAdjEntry(o.thang)?.grid || {}) : (xl.grid || {});
                xl.staff.forEach(s => {
                    const c = (g[s.ten] && g[s.ten][o.d]) || '';
                    if (c === '24' || c === 'N' || c === 'D') acc++;
                });
                return acc;
            }, 0);

            const overwriteMsg = existingUnlockedShifts > 0
                ? `\n\nTuần ${curRangeLbl} hiện đã có ${existingUnlockedShifts} ca (sẽ được thay thế trên các ngày chưa chốt; giữ nguyên phép P & lịch dài ngày).`
                : '';
            if (!confirm(`📋 Tự xếp lịch tuần ${curRangeLbl} theo logic tuần trước (${prevRangeLbl})?\n• Ưu tiên giữ đúng nhịp tua tuần trước nếu nhân sự đủ điều kiện.\n• Tự động đổi người thay thế nếu gặp nghỉ phép, đi học, chuyển khoa hoặc trực sát ngày liên tiếp (kể cả CN tuần trước → T2 tuần này).\n• Có thể bấm ↶ Hoàn tác (Ctrl+Z) ngay nếu cần.${overwriteMsg}`)) {
                return;
            }

            pushHist();

            // Xóa các ca trực (24/N/D) trên ngày chưa chốt của tuần đích (giữ nguyên P)
            unlockedTargetDays.forEach(o => {
                const ad = o.adj ? xlAdjEntry(o.thang) : null;
                const g = o.adj ? (ad ? ad.grid : null) : xl.grid;
                if (!g) return;
                xl.staff.forEach(s => {
                    const cur = g[s.ten] && g[s.ten][o.d];
                    if (cur === '24' || cur === 'N' || cur === 'D') {
                        delete g[s.ten][o.d];
                        if (o.adj && ad) ad.dirty = true;
                        else xl.mainDirty = true;
                    }
                });
            });

            // Đếm tải hiện tại trong tháng để cân bằng người thay thế
            const loadCount = {};
            xl.staff.forEach(s => {
                const st = empStatsOf(s.ten);
                loadCount[s.ten] = { total: st.totalEquiv || 0, we: st.weLe || 0 };
            });

            const getAssignedAt = (iso, ten) => {
                const th = iso.slice(0, 7), dNum = +iso.slice(8, 10);
                if (th === xl.thang) return String((xl.grid[ten] && xl.grid[ten][dNum]) || '');
                const ad = xlAdjEntry(th);
                if (ad && ad.grid) return String((ad.grid[ten] && ad.grid[ten][dNum]) || '');
                return getCellInMap(th, ten, dNum);
            };

            const isStaffEligible = (s, o, wantCa) => {
                if (!s) return false;
                if (o.adj) {
                    const ad = xlAdjEntry(o.thang);
                    if (!ad) return false;
                    const sAdj = ad.staffByNorm && ad.staffByNorm[trucNorm(s.ten)];
                    if (sAdj && sAdj.ckDays && sAdj.ckDays[o.d]) return false;
                    if (adjDnAt(ad, s.ten, o.iso)) return false;
                    const cur = String(adjGetCell(ad, s.ten, o.d) || '');
                    if (cur) return false;
                } else {
                    if (s.ckDays && s.ckDays[o.d]) return false;
                    if (dnAt(s.ten, o.d)) return false;
                    const cur = String((xl.grid[s.ten] && xl.grid[s.ten][o.d]) || '');
                    if (cur) return false;
                }
                // Tránh trực sát ngày liên tiếp: nếu hôm trước trực 24h hoặc Đêm -> không xếp 24h hoặc Ngày; nếu hôm trước trực 24h -> không xếp Đêm
                const prevIso = addDaysIso(o.iso, -1);
                const prevCa = getAssignedAt(prevIso, s.ten);
                if (prevCa === '24') return false;
                if (prevCa === 'D' && (wantCa === '24' || wantCa === 'N')) return false;
                if (prevCa === 'N' && wantCa === '24') return false;
                // Tránh xung đột với ngày hôm sau (nếu ngày hôm sau đã có ca khóa sẵn)
                const nextIso = addDaysIso(o.iso, 1);
                const nextCa = getAssignedAt(nextIso, s.ten);
                if (wantCa === '24' && (nextCa === '24' || nextCa === 'N' || nextCa === 'D')) return false;
                if (wantCa === 'D' && (nextCa === '24' || nextCa === 'N')) return false;
                return true;
            };

            const writeCell = (s, o, ca) => {
                if (o.adj) {
                    const ad = xlAdjEntry(o.thang);
                    if (!ad) return;
                    const canon = (ad.byNorm && ad.byNorm[trucNorm(s.ten)]) || s.ten;
                    ad.grid[canon] = ad.grid[canon] || {};
                    ad.grid[canon][o.d] = ca;
                    ad.dirty = true;
                } else {
                    xl.grid[s.ten] = xl.grid[s.ten] || {};
                    xl.grid[s.ten][o.d] = ca;
                    xl.mainDirty = true;
                }
                const w = ca === '24' ? 1 : 0.5;
                loadCount[s.ten].total += w;
                const dk = xlDayKind(o.iso);
                if (dk === 'we' || dk === 'le') loadCount[s.ten].we += w;
            };

            const mainPool = xl.staff.filter(s => !s.hl);
            const hlPool = xl.staff.filter(s => s.hl);
            let filledCount = 0, rotatedCount = 0, skippedSlots = 0;

            wk.forEach((o, dayIdx) => {
                const locked = o.adj ? (xlAdjEntry(o.thang) ? adjIsLocked(xlAdjEntry(o.thang), o) : true) : isLocked(o.d);
                if (locked) return;
                const tpl = prevSlotsByIdx[dayIdx] || { mainSlots: [], hlSlots: [] };
                const soLim = o.adj ? (xlAdjEntry(o.thang)?.so || xl.so) : xl.so;
                const dk = xlDayKind(o.iso);
                const isWeOrLe = dk === 'we' || dk === 'le';

                // 1) Xếp nhóm chính (BS hoặc ĐD)
                let usedN = 0, usedD = 0;
                const daySlots = tpl.mainSlots.slice().sort((a, b) => (a.ca === '24' ? 0 : 1) - (b.ca === '24' ? 0 : 1));
                daySlots.forEach(slot => {
                    const needN = slot.ca === '24' || slot.ca === 'N';
                    const needD = slot.ca === '24' || slot.ca === 'D';
                    if ((needN && usedN >= soLim) || (needD && usedD >= soLim)) return;

                    let chosen = mainPool.find(s => s.ten === slot.prefTen && isStaffEligible(s, o, slot.ca));
                    let wasRotated = false;
                    if (!chosen) {
                        const cands = mainPool.filter(s => !s.ddhc && isStaffEligible(s, o, slot.ca));
                        const fallbackCands = cands.length ? cands : mainPool.filter(s => isStaffEligible(s, o, slot.ca));
                        fallbackCands.sort((a, b) => {
                            const la = loadCount[a.ten] || { total: 0, we: 0 };
                            const lb = loadCount[b.ten] || { total: 0, we: 0 };
                            if (isWeOrLe && la.we !== lb.we) return la.we - lb.we;
                            if (la.total !== lb.total) return la.total - lb.total;
                            return a.ten.localeCompare(b.ten, 'vi');
                        });
                        chosen = fallbackCands[0] || null;
                        wasRotated = !!chosen;
                    }
                    if (chosen) {
                        writeCell(chosen, o, slot.ca);
                        if (needN) usedN++;
                        if (needD) usedD++;
                        filledCount++;
                        if (wasRotated) rotatedCount++;
                    } else {
                        skippedSlots++;
                    }
                });

                // 2) Xếp Hộ lý (nếu nhóm ĐD có Hộ lý)
                if (hlPool.length && tpl.hlSlots.length) {
                    const hlSlot = tpl.hlSlots[0];
                    let chosenHl = hlPool.find(s => s.ten === hlSlot.prefTen && isStaffEligible(s, o, '24'));
                    let wasRotHl = false;
                    if (!chosenHl) {
                        const cands = hlPool.filter(s => isStaffEligible(s, o, '24'));
                        cands.sort((a, b) => {
                            const la = loadCount[a.ten] || { total: 0, we: 0 };
                            const lb = loadCount[b.ten] || { total: 0, we: 0 };
                            if (isWeOrLe && la.we !== lb.we) return la.we - lb.we;
                            if (la.total !== lb.total) return la.total - lb.total;
                            return a.ten.localeCompare(b.ten, 'vi');
                        });
                        chosenHl = cands[0] || null;
                        wasRotHl = !!chosenHl;
                    }
                    if (chosenHl) {
                        writeCell(chosenHl, o, '24');
                        filledCount++;
                        if (wasRotHl) rotatedCount++;
                    } else {
                        skippedSlots++;
                    }
                }
            });

            xl.dirty = true;
            updBtns();
            render();
            say(
                `✅ Đã tự xếp ${filledCount} ca cho tuần ${curRangeLbl} từ tuần trước`
                + (rotatedCount ? ` (tự xoay người thay thế ${rotatedCount} ca để tránh nghỉ/trực liên tiếp)` : '')
                + (skippedSlots ? ` · ${skippedSlots} ca chưa đủ người hợp lệ` : '')
                + '. Bấm ↶ Hoàn tác nếu cần.'
            );
        } finally {
            if (btn) btn.disabled = false;
        }
    }
    $('xlAutoPrevBtn')?.addEventListener('click', autoFillWeekFromPrevious);

    async function autoFillRemainingWeeksInMonth() {
        if (!xl.canEdit || xl.busy) return;
        const sg = segs();
        if (!sg.length) return;
        const y = +xl.thang.slice(0, 4), m = +xl.thang.slice(5, 7);

        // Xác định các tuần còn trống trong tháng hiện tại (chỉ xét các ngày thuộc tháng hiện tại & chưa chốt khóa)
        const emptyWeeks = [];
        sg.forEach((seg, sIdx) => {
            const unlockedDays = [];
            let hasShift = false;
            for (let d = seg[0]; d <= seg[1]; d++) {
                if (isLocked(d)) continue;
                unlockedDays.push(d);
                for (const s of xl.staff) {
                    const c = String((xl.grid[s.ten] && xl.grid[s.ten][d]) || '').trim();
                    if (c === '24' || c === 'N' || c === 'D') { hasShift = true; break; }
                }
            }
            if (unlockedDays.length && !hasShift) {
                emptyWeeks.push({ sIdx, seg, days: unlockedDays });
            }
        });

        if (!emptyWeeks.length) {
            showToast('ℹ️ Tất cả các tuần chưa chốt trong tháng này đều đã có ca trực.', 'info', 3400);
            say('ℹ️ Không còn tuần trống nào trong tháng ' + p2(m) + '/' + y + ' để tự xếp.');
            return;
        }

        const btn = $('xlAutoMonthBtn');
        if (btn) btn.disabled = true;
        say('⏳ Đang chuẩn bị dữ liệu để tự xếp các tuần trống trong tháng…');
        try {
            const effNhom = xlEffNhom();
            const prevDt = new Date(y, m - 2, 1);
            const prevThang = prevDt.getFullYear() + '-' + p2(prevDt.getMonth() + 1);
            let prevMonthGrid = {};
            const cachedPrev = xlAdjEntry(prevThang);
            if (cachedPrev) {
                prevMonthGrid = cachedPrev.grid || {};
            } else {
                const pr = await apiFetch('POST', 'xl_get', { thang: prevThang, nhom: effNhom, user: loggedUser || '', token: loggedToken || '' }).catch(() => null);
                if (pr && pr.success) {
                    Object.keys(pr.grid || {}).forEach(t => { prevMonthGrid[t] = Object.assign({}, pr.grid[t]); });
                }
            }

            const getCellInPrev = (ten, dNum) => {
                if (prevMonthGrid[ten] && prevMonthGrid[ten][dNum]) return String(prevMonthGrid[ten][dNum]).trim();
                const nk = trucNorm(ten);
                const k = Object.keys(prevMonthGrid).find(x => trucNorm(x) === nk);
                return k && prevMonthGrid[k] ? String(prevMonthGrid[k][dNum] || '').trim() : '';
            };

            const getAssignedAt = (iso, ten) => {
                const th = iso.slice(0, 7), dNum = +iso.slice(8, 10);
                if (th === xl.thang) return String((xl.grid[ten] && xl.grid[ten][dNum]) || '').trim();
                if (th === prevThang) return getCellInPrev(ten, dNum);
                const ad = xlAdjEntry(th);
                if (ad && ad.grid) return String((ad.grid[ten] && ad.grid[ten][dNum]) || '').trim();
                return '';
            };

            const wkLabels = emptyWeeks.map(w => `Tuần ${w.sIdx + 1} (${p2(w.days[0])}–${p2(w.days[w.days.length - 1])}/${p2(m)})`);
            if (!confirm(`📅 Tự xếp tiếp ${emptyWeeks.length} tuần trống còn lại của tháng ${p2(m)}/${y}?\n• Phạm vi: ${wkLabels.join(', ')}.\n• Giữ nguyên các tuần đã có lịch, ngày đã chốt, ô phép P & lịch dài ngày.\n• Cân bằng đều tổng ca và số ca T7/CN/Lễ cả tháng, tự giãn cách ngày nghỉ & tuyệt đối tránh trực sát ngày liên tiếp.\n• Có thể bấm ↶ Hoàn tác (Ctrl+Z) ngay trong 1 bước nếu cần.`)) {
                return;
            }

            pushHist();

            const mainPool = xl.staff.filter(s => !s.hl);
            const hlPool = xl.staff.filter(s => s.hl);
            const soLim = Math.max(1, Math.min(6, xl.so || (xl.nhom === 'DD' ? 2 : 1)));
            const defaultMode = (xl.brush === '12' || xl.brush === '24') ? xl.brush : defaultBrushFor(xl.nhom);

            // Tạo tải hiện có trong tháng + ngày trực gần nhất (tính cả 4 ngày cuối tháng trước)
            const prevDaysInMonth = new Date(y, m - 1, 0).getDate();
            const loadMap = {};
            xl.staff.forEach(s => {
                const st = empStatsOf(s.ten);
                let lastIdx = -99;
                for (let pd = Math.max(1, prevDaysInMonth - 4); pd <= prevDaysInMonth; pd++) {
                    const c = getCellInPrev(s.ten, pd);
                    if (c === '24' || c === 'N' || c === 'D') lastIdx = pd - prevDaysInMonth;
                }
                for (let d = 1; d <= xl.days; d++) {
                    const c = String((xl.grid[s.ten] && xl.grid[s.ten][d]) || '').trim();
                    if (c === '24' || c === 'N' || c === 'D') lastIdx = d;
                }
                loadMap[s.ten] = { total: st.totalEquiv || 0, we: st.weLe || 0, lastDay: lastIdx };
            });

            // Đọc mẫu cấu trúc ca (24 / N / D / HL) theo thứ trong tuần từ đúng thứ của tuần trước (hoặc cấu trúc mặc định theo xl.so & 12h/24h)
            const getTemplateForIso = (targetIso) => {
                const refIso = addDaysIso(targetIso, -7);
                const mainSlots = [], hlSlots = [];
                xl.staff.forEach(s => {
                    const ca = getAssignedAt(refIso, s.ten);
                    if (ca === '24' || ca === 'N' || ca === 'D') {
                        if (s.hl) hlSlots.push({ prefTen: s.ten, ca: '24' });
                        else mainSlots.push({ prefTen: s.ten, ca });
                    }
                });
                if (mainSlots.length || hlSlots.length) return { mainSlots, hlSlots };
                const defMain = [];
                for (let i = 0; i < soLim; i++) {
                    if (defaultMode === '24') defMain.push({ prefTen: '', ca: '24' });
                    else { defMain.push({ prefTen: '', ca: 'N' }); defMain.push({ prefTen: '', ca: 'D' }); }
                }
                const defHl = hlPool.length ? [{ prefTen: '', ca: '24' }] : [];
                return { mainSlots: defMain, hlSlots: defHl };
            };

            const isEligibleOnDay = (s, dNum, iso, wantCa) => {
                if (!s) return false;
                if (s.ckDays && s.ckDays[dNum]) return false;
                if (dnAt(s.ten, dNum)) return false;
                if (String((xl.grid[s.ten] && xl.grid[s.ten][dNum]) || '').trim()) return false;
                const prevCa = getAssignedAt(addDaysIso(iso, -1), s.ten);
                if (prevCa === '24') return false;
                if (prevCa === 'D' && (wantCa === '24' || wantCa === 'N')) return false;
                if (prevCa === 'N' && wantCa === '24') return false;
                const nextCa = getAssignedAt(addDaysIso(iso, 1), s.ten);
                if (wantCa === '24' && (nextCa === '24' || nextCa === 'N' || nextCa === 'D')) return false;
                if (wantCa === 'D' && (nextCa === '24' || nextCa === 'N')) return false;
                return true;
            };

            const pickBalancedStaff = (pool, dNum, iso, wantCa, prefTen, isWeOrLe) => {
                const nonHc = pool.filter(s => !s.ddhc && isEligibleOnDay(s, dNum, iso, wantCa));
                const cands = nonHc.length ? nonHc : pool.filter(s => isEligibleOnDay(s, dNum, iso, wantCa));
                if (!cands.length) return null;
                cands.sort((a, b) => {
                    const la = loadMap[a.ten] || { total: 0, we: 0, lastDay: -99 };
                    const lb = loadMap[b.ten] || { total: 0, we: 0, lastDay: -99 };
                    if (isWeOrLe && la.we !== lb.we) return la.we - lb.we;
                    if (la.total !== lb.total) return la.total - lb.total;
                    const gapA = dNum - la.lastDay;
                    const gapB = dNum - lb.lastDay;
                    if (gapA !== gapB) return gapB - gapA;
                    if (prefTen) {
                        if (a.ten === prefTen && b.ten !== prefTen) return -1;
                        if (b.ten === prefTen && a.ten !== prefTen) return 1;
                    }
                    return a.ten.localeCompare(b.ten, 'vi');
                });
                return cands[0];
            };

            let filledShifts = 0, skippedSlots = 0;
            emptyWeeks.forEach(w => {
                w.days.forEach(dNum => {
                    const iso = xlIso(dNum);
                    const dk = xlDayKind(iso);
                    const isWeOrLe = dk === 'we' || dk === 'le';
                    const tpl = getTemplateForIso(iso);

                    let usedN = 0, usedD = 0;
                    const daySlots = tpl.mainSlots.slice().sort((a, b) => (a.ca === '24' ? 0 : 1) - (b.ca === '24' ? 0 : 1));
                    daySlots.forEach(slot => {
                        const needN = slot.ca === '24' || slot.ca === 'N';
                        const needD = slot.ca === '24' || slot.ca === 'D';
                        if ((needN && usedN >= soLim) || (needD && usedD >= soLim)) return;
                        const chosen = pickBalancedStaff(mainPool, dNum, iso, slot.ca, slot.prefTen, isWeOrLe);
                        if (chosen) {
                            xl.grid[chosen.ten] = xl.grid[chosen.ten] || {};
                            xl.grid[chosen.ten][dNum] = slot.ca;
                            const weight = slot.ca === '24' ? 1 : 0.5;
                            loadMap[chosen.ten].total = Math.round((loadMap[chosen.ten].total + weight) * 10) / 10;
                            if (isWeOrLe) loadMap[chosen.ten].we = Math.round((loadMap[chosen.ten].we + weight) * 10) / 10;
                            loadMap[chosen.ten].lastDay = dNum;
                            if (needN) usedN++;
                            if (needD) usedD++;
                            filledShifts++;
                        } else {
                            skippedSlots++;
                        }
                    });

                    if (hlPool.length && tpl.hlSlots.length) {
                        const chosenHl = pickBalancedStaff(hlPool, dNum, iso, '24', tpl.hlSlots[0].prefTen, isWeOrLe);
                        if (chosenHl) {
                            xl.grid[chosenHl.ten] = xl.grid[chosenHl.ten] || {};
                            xl.grid[chosenHl.ten][dNum] = '24';
                            loadMap[chosenHl.ten].total = Math.round((loadMap[chosenHl.ten].total + 1) * 10) / 10;
                            if (isWeOrLe) loadMap[chosenHl.ten].we = Math.round((loadMap[chosenHl.ten].we + 1) * 10) / 10;
                            loadMap[chosenHl.ten].lastDay = dNum;
                            filledShifts++;
                        } else {
                            skippedSlots++;
                        }
                    }
                });
            });

            xl.mainDirty = true;
            xl.dirty = true;
            updBtns();
            render();
            const msg = `✅ Đã tự xếp ${filledShifts} ca cho ${emptyWeeks.length} tuần trống còn lại trong tháng ${p2(m)}/${y}`
                + (skippedSlots ? ` (${skippedSlots} ca chưa đủ người hợp lệ)` : '')
                + '. Bấm ↶ Hoàn tác nếu cần.';
            say(msg);
            showToast(msg, 'ok', 4200);
        } finally {
            if (btn) btn.disabled = false;
        }
    }
    $('xlAutoMonthBtn')?.addEventListener('click', autoFillRemainingWeeksInMonth);
    $('xlUndo')?.addEventListener('click', undo);
    $('xlRedo')?.addEventListener('click', redo);
    $('xlClear')?.addEventListener('click', clearAll);
    document.addEventListener('keydown', e => {
        if ($('xepLichModal').style.display !== 'flex' || !xl.canEdit || !(e.ctrlKey || e.metaKey)) return;
        if (/^(input|select|textarea)$/i.test(e.target.tagName)) return;
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    });
    $('xlSo')?.addEventListener('change', async () => {
        xl.so = +$('xlSo').value || 1;
        xlRemember('so', xl.so);
        const b = badDays();
        render();
        if (b.length) {
            xl.mainDirty = true; xl.dirty = true; updBtns();
            say('⚠ Ngày ' + b.join(', ') + ' đang vượt ' + xl.so + ' người/tua, cần sửa trước khi lưu.', true);
            syncXlPrefToD1({ so_nguoi: xl.so });
            return;
        }
        const res = await syncXlPrefToD1({ so_nguoi: xl.so }, { immediate: true });
        if (res && res.success && res.monthSaved) {
            say(`✅ Đã tự động lưu: ${xl.so} người/tua.`);
            if (loadedDay && loadedDay.startsWith(xl.thang) && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
        } else {
            xl.mainDirty = true; xl.dirty = true; updBtns();
            say(`✅ Đã ghi nhớ ${xl.so} người/tua trên máy, nhớ bấm Lưu lịch trực.`);
        }
    });
    $('xlXferBtn')?.addEventListener('click', xlXfer);
    $('xlBrush')?.addEventListener('click', e => {
        const b = e.target.closest('.xl-b'); if (!b) return;
        const ca = b.dataset.ca;
        setBrush(ca);
        if (ca === '12' || ca === '24' || ca === 'P') {
            xlRemember('ca', ca);
            syncXlPrefToD1({ ca });
        }
    });
    // ================= ADMIN CÀI ĐẶT NGÀY GIỜ CHỐT LỊCH TRỰC =================
    function chotPopulateWeeks(preferMon) {
        const sel = $('xlChotWeek'); if (!sel || !xl.thang) return;
        const y = +xl.thang.slice(0, 4), m = +xl.thang.slice(5, 7), sg = segs();
        const curSeg = sg[Math.min(xl.seg, sg.length - 1)];
        const curMon = weekMonIso(y, m, curSeg ? curSeg[0] : 1);
        sel.innerHTML = sg.map((s, idx) => {
            const mon = weekMonIso(y, m, s[0]);
            const li = lockInfoForMon(mon);
            const mark = li.source === 'custom' ? ' ★' : '';
            return `<option value="${mon}">Tuần ${idx + 1} (${p2(s[0])}–${p2(s[1])}/${p2(m)})${mark}</option>`;
        }).join('');
        const pick = (preferMon && [...sel.options].some(o => o.value === preferMon)) ? preferMon : curMon;
        sel.value = pick;
    }
    function chotFillFromWeek() {
        const mon = $('xlChotWeek')?.value; if (!mon) return;
        const li = lockInfoForMon(mon);
        $('xlChotDate').value = li.ngay;
        $('xlChotTime').value = li.gio;
        $('xlChotReset').style.display = li.source === 'custom' ? '' : 'none';
        const hint = $('xlChotHint');
        if (li.source === 'custom') {
            hint.textContent = `★ Tuần này đang dùng mốc Admin đã cài (${li.when}). Các tuần sau nếu chưa cài riêng sẽ tự động cộng thêm 7 ngày/tuần theo mốc này.`;
        } else if (li.source === 'inherited') {
            hint.textContent = `↪ Đang tự động kế thừa từ tuần ${xlDm(li.fromWeek)} (+7 ngày/tuần → ${li.when}). Lưu mốc mới nếu muốn đổi từ tuần này trở đi.`;
        } else {
            hint.textContent = `Mặc định 14:00 T6 tuần trước (${li.when}). Khi Admin lưu mốc mới, các tuần sau chưa cài sẽ tự động cộng thêm 7 ngày theo mốc này.`;
        }
    }
    function chotRefreshForm(preferMon) {
        chotPopulateWeeks(preferMon);
        chotFillFromWeek();
    }
    function jumpToOpenWeek() {
        const nw = nextWeekTarget();
        let mon = nw.thang + '-' + p2(nw.day);
        for (let i = 0; i < 8; i++) {
            if (!lockInfoForMon(mon).past) break;
            mon = addDaysIso(mon, 7);
        }
        const ym = mon.slice(0, 7), day = +mon.slice(8, 10);
        if (ym === xl.thang) {
            xl.selDay = day; syncSegForDay(day); render();
        } else {
            $('xlThang').value = ym; xl.goDay = day; xlLoad();
        }
    }
    $('xlLock')?.addEventListener('click', e => {
        if (e.target.closest('#xlJumpOpen')) { jumpToOpenWeek(); return; }
        if (!e.target.closest('#xlChotToggle') || !xl.isAdmin) return;
        const box = $('xlChotBox');
        const show = box.style.display === 'none';
        box.style.display = show ? 'flex' : 'none';
        if (show) chotRefreshForm();
    });
    $('xlChotClose')?.addEventListener('click', () => { $('xlChotBox').style.display = 'none'; });
    $('xlChotWeek')?.addEventListener('change', chotFillFromWeek);
    async function chotSave(isClear) {
        const tuan = $('xlChotWeek').value, ngay = $('xlChotDate').value, gio = $('xlChotTime').value;
        const both = $('xlChotBoth')?.checked ? '1' : '0';
        if (!isClear && (!ngay || !gio)) { say('⚠️ Chọn đủ ngày chốt và giờ chốt.', true); return; }
        if (isClear && !confirm('Bỏ mốc cài riêng cho tuần này để tự động kế thừa theo tuần trước?')) return;
        const btn = isClear ? $('xlChotReset') : $('xlChotSave');
        btn.disabled = true;
        try {
            const r = await apiFetch('POST', 'xl_chot_save', { tuan, nhom: xl.nhom, both, ngay, gio, clear: isClear ? '1' : '0', user: loggedUser || '', token: loggedToken || '' });
            if (r && r.success) {
                xl.chotRules = r.chotRules || [];
                say('✅ ' + r.message);
                render();
                chotRefreshForm(tuan);
            } else {
                say((r && r.message) || 'Không lưu được mốc chốt.', true);
            }
        } catch (err) {
            say('❌ Lỗi: ' + err.message, true);
        } finally {
            btn.disabled = false;
        }
    }
    $('xlChotSave')?.addEventListener('click', () => chotSave(false));
    $('xlChotReset')?.addEventListener('click', () => chotSave(true));

    $('xlBalanceBar')?.addEventListener('click', e => {
        const b = e.target.closest('[data-jump-xl-d]'); if (!b) return;
        const d = +b.dataset.jumpXlD, ten = b.dataset.jumpXlTen || '';
        if (!d) return;
        const sg = segs(), si = sg.findIndex(s => d >= s[0] && d <= s[1]);
        if (si >= 0) xl.seg = si;
        if (xl.view === 'ngay') { xl.selDay = d; xl.selIso = xlIso(d); }
        render();
        const idx = xl.staff.findIndex(s => s.ten === ten);
        const cell = idx >= 0 ? $('xlGrid')?.querySelector(`td[data-i="${idx}"][data-d="${d}"]`) : null;
        if (cell) {
            cell.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
            const oldBg = cell.style.boxShadow;
            cell.style.boxShadow = '0 0 0 4px #dc2626';
            setTimeout(() => { cell.style.boxShadow = oldBg; }, 1600);
        }
    });
        $('xlGrid')?.addEventListener('click', e => {
        const dp = e.target.closest('.xl-dp');
        if (dp) {
            if (dp.dataset.iso) xl.selIso = dp.dataset.iso;
            if (!dp.dataset.thang || dp.dataset.thang === xl.thang) xl.selDay = +dp.dataset.day;
            render(); return;
        }
        const dnJump = e.target.closest('.xl-dn-edit-jump, td.dn-cell');
        if (dnJump && dnJump.dataset.dnId) {
            openDnModal(dnJump.dataset.dnId);
            return;
        }
        const cb = e.target.closest('.xl-ca-btn');
        if (cb && !cb.disabled) {
            const idxEmp = +cb.dataset.i;
            const rawCa = String(cb.dataset.ca || '').toUpperCase();
            const empObj = xl.staff[idxEmp];
            if (empObj && !empObj.hl) {
                const prefCa = (rawCa === 'N' || rawCa === 'D') ? '12' : ((rawCa === '24' || rawCa === 'P') ? rawCa : '');
                if (prefCa) {
                    setBrush(prefCa);
                    xlRemember('ca', prefCa);
                    syncXlPrefToD1({ ca: prefCa });
                }
            }
            setCaDirect(idxEmp, +cb.dataset.d, cb.dataset.ca, cb.dataset.thang || xl.thang);
            return;
        }
        const tdC = e.target.closest('td.c');
        if (tdC) { paint(tdC); return; }
        const tdLk = e.target.closest('td.lk');
        if (tdLk && tdLk.dataset.d && xl.canEdit) {
            const d = +tdLk.dataset.d, tm = tdLk.dataset.thang || xl.thang;
            const [ly, lm] = tm.split('-').map(Number);
            const li = lockInfoForMon(weekMonIso(ly, lm, d));
            say('🔒 Ngày ' + p2(d) + '/' + p2(lm) + ' thuộc tuần đã chốt lúc ' + li.when + '. Bấm ▶ (hoặc "▶ Sang tuần chưa chốt") để xếp tuần tiếp theo.', true);
        }
    });

    // ================= LỊCH DÀI NGÀY (Tăng cường, Hậu sản, Nghỉ phép, Đi học, Công tác... Từ ngày → Đến ngày) =================
    function dnFindKyHieuCode(preset) {
        const list = Object.values(KY_HIEU || {}).filter(i => i && i.ma);
        const byExact = list.find(i => String(i.ma).toUpperCase() === preset.defMa.toUpperCase());
        if (byExact) return byExact.ma;
        const byLabel = list.find(i => preset.re.test(gbNorm(i.label || '')));
        if (byLabel) return byLabel.ma;
        return preset.defMa;
    }
    function dnFillFormSelects() {
        // Nhân viên trong nhóm hiện tại
        const tenSel = $('xlDnTen'), oldTen = tenSel.value;
        tenSel.innerHTML = xl.staff.map(s => `<option value="${esc(s.ten)}">${esc(s.ten)}${s.ddhc ? ' (ĐDHC)' : (s.hl ? ' (HL)' : '')}</option>`).join('') || '<option value="">— Chưa có nhân viên —</option>';
        if (oldTen && [...tenSel.options].some(o => o.value === oldTen)) tenSel.value = oldTen;

        // Ký hiệu chấm công (lấy từ sheet KyHieu bỏ ký hiệu trực/làm ngày, ưu tiên các loại dài ngày + thêm mặc định nếu sheet chưa có)
        const maSel = $('xlDnMa'), oldMa = maSel.value;
        const skip = new Set(['+', 'X', 'T', 'TN', 'TĐ', 'TL', 'TT', '+/N', 'N/+']);
        const opts = [], seen = new Set();
        DN_PRESETS.forEach(pr => {
            const code = dnFindKyHieuCode(pr), u = code.toUpperCase();
            if (seen.has(u)) return; seen.add(u);
            const kh = KY_HIEU[code] || Object.values(KY_HIEU || {}).find(i => i && String(i.ma).toUpperCase() === u);
            opts.push({ ma: code, label: kh ? `${code} · ${kh.label}` : `${code} · ${pr.label} (chưa có ở KyHieu)`, inKh: !!kh });
        });
        Object.values(KY_HIEU || {}).forEach(it => {
            if (!it || !it.ma) return;
            const u = String(it.ma).toUpperCase();
            if (seen.has(u) || skip.has(u) || isDutySym(it.ma)) return;
            seen.add(u);
            opts.push({ ma: it.ma, label: `${it.ma} · ${it.label || ''}`, inKh: true });
        });
        maSel.innerHTML = opts.map(o => `<option value="${esc(o.ma)}">${esc(o.label)}</option>`).join('');
        if (oldMa && [...maSel.options].some(o => o.value.toUpperCase() === oldMa.toUpperCase())) {
            maSel.value = [...maSel.options].find(o => o.value.toUpperCase() === oldMa.toUpperCase()).value;
        }
        dnSyncPresetHighlight();
    }
    // ----- Bảng chọn từng ngày trong khoảng Từ ngày → Đến ngày -----
    const DN_CAL_MAX = 62;              // khoảng dài hơn (vd hậu sản) thì lưu liên tục, không hiện bảng
    let dnOv = {};                      // ngày đã bấm riêng: { 'yyyy-mm-dd': mã, '' = không nghỉ }
    let dnCalOpen = null, dnCalBase = '';   // null = tự động: chỉ mở bảng khi nghỉ nửa ngày
    const dnLeaveCodes = () => ['P', 'PS', 'PC'].map(k => dnFindKyHieuCode(DN_PRESETS.find(p => p.kind === k)));
    const dnIsOff = iso => { const w = new Date(iso + 'T00:00:00').getDay(), t = holidaysData[iso]; return t === 'le' || t === 'nghi_bu' || (t !== 'lam_bu' && (w === 0 || w === 6)); };
    function dnRange() {
        const tu = $('xlDnTu').value, den = $('xlDnDen').value, out = [];
        if (!tu || !den || tu > den) return out;
        const d = new Date(tu + 'T00:00:00');
        for (let i = 0; i < 400; i++) {
            const iso = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
            if (iso > den) break;
            out.push(iso); d.setDate(d.getDate() + 1);
        }
        return out;
    }
    function dnCodeOf(iso) {            // mã của 1 ngày ('' = bỏ ngày này)
        const base = $('xlDnMa').value, v = dnOv[iso];
        if (v === undefined) return base;
        if (v === '') return '';
        return dnLeaveCodes().includes(base) ? v : base;
    }
    function dnSegments() {             // gộp các ngày liền nhau cùng mã thành từng đoạn để lưu
        const days = dnRange(), base = $('xlDnMa').value;
        if (days.length > DN_CAL_MAX) return [{ ma: base, tu: days[0], den: $('xlDnDen').value }];
        const segs = []; let cur = null;
        days.forEach(iso => {
            const ma = dnCodeOf(iso);
            if (!ma) { cur = null; return; }
            if (cur && cur.ma === ma) cur.den = iso;
            else { cur = { ma, tu: iso, den: iso }; segs.push(cur); }
        });
        return segs;
    }
    function dnCalRender() {
        const box = $('xlDnCal'); if (!box) return;
        const days = dnRange();
        const base = $('xlDnMa').value;
        if (base !== dnCalBase) { dnCalBase = base; dnCalOpen = null; }   // đổi ký hiệu -> về chế độ tự động
        if (!days.length || !base || days.length > DN_CAL_MAX) { box.innerHTML = ''; return; }
        const open = dnCalOpen !== null ? dnCalOpen : dnLeaveCodes().slice(1).includes(base);
        const custom = days.some(iso => dnCodeOf(iso) !== base);
        const bar = `<div class="xl-dn-cal-head" style="margin-bottom:${open ? 6 : 0}px;"><button type="button" data-toggle="${open ? 0 : 1}">${open ? '🙈 Ẩn bảng' : '📅 Chọn từng ngày'}</button>${!open && custom ? '<span style="color:#b45309;">Vẫn áp dụng các ngày đã chọn trong bảng</span>' : ''}</div>`;
        if (!open) { box.innerHTML = bar; return; }
        const [full, am, pm] = dnLeaveCodes(), leave = [full, am, pm].includes($('xlDnMa').value);
        let cells = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<span>${x}</span>`).join('');
        cells += '<i></i>'.repeat((new Date(days[0] + 'T00:00:00').getDay() + 6) % 7);
        let total = 0;
        days.forEach(iso => {
            const ma = dnCodeOf(iso);
            const cls = !ma ? '' : (ma === am ? 'am' : (ma === pm ? 'pm' : 'full'));
            const txt = !ma ? '–' : (leave ? (ma === am ? 'Sáng' : (ma === pm ? 'Chiều' : 'Cả ngày')) : esc(ma));
            if (ma) total += (ma === am || ma === pm) ? 0.5 : 1;
            cells += `<button type="button" class="xl-dn-day ${cls}${dnIsOff(iso) ? ' we' : ''}" data-iso="${iso}" title="${xlDmy(iso)}"><b>${xlDm(iso)}</b><small>${txt}</small></button>`;
        });
        box.innerHTML = bar + `<div class="xl-dn-cal-head"><span>Đã chọn: ${String(total).replace('.', ',')} ngày · bấm vào ngày để ${leave ? 'đổi Cả ngày → Sáng → Chiều → Bỏ' : 'chọn / bỏ'}</span><span><button type="button" data-all="1">Chọn hết</button> <button type="button" data-all="0">Bỏ hết</button> <button type="button" data-all="we">Bỏ T7, CN, lễ</button></span></div><div class="xl-dn-cal-grid">${cells}</div>`;
    }
    $('xlDnCal')?.addEventListener('click', e => {
        const tg = e.target.closest('button[data-toggle]');
        if (tg) { dnCalOpen = tg.dataset.toggle === '1'; dnCalRender(); return; }
        const all = e.target.closest('button[data-all]');
        if (all) {
            if (all.dataset.all === '1') dnOv = {};
            else dnRange().forEach(iso => { if (all.dataset.all === '0' || dnIsOff(iso)) dnOv[iso] = ''; });
            dnCalRender(); return;
        }
        const b = e.target.closest('.xl-dn-day'); if (!b) return;
        const iso = b.dataset.iso, base = $('xlDnMa').value, leave = dnLeaveCodes();
        const cycle = leave.includes(base) ? [...new Set(leave), ''] : [base, ''];
        dnOv[iso] = cycle[(cycle.indexOf(dnCodeOf(iso)) + 1) % cycle.length];
        dnCalRender();
    });
    function dnSyncPresetHighlight() {
        dnCalRender();
        const ma = $('xlDnMa').value, sp = xlSpecInfo(ma);
        const exact = DN_PRESETS.find(p => dnFindKyHieuCode(p).toUpperCase() === ma.toUpperCase());   // phân biệt cả ngày / sáng / chiều
        const onKind = exact ? exact.kind : sp.kind;
        document.querySelectorAll('#xlDnPresets .xl-dn-p').forEach(b => b.classList.toggle('on', b.dataset.kind === onKind));
        const inKh = !!trucCodeOf(ma);
        const hint = $('xlDnKhHint');
        if (hint) {
            if (ma && !inKh) {
                hint.style.display = '';
                hint.textContent = `ℹ️ Mã "${ma}" chưa có trong sheet KyHieu nên sẽ hiện trên Xếp lịch & Lịch trực, nhưng chưa tự điền vào Chấm công cho tới khi thêm mã "${ma}" vào sheet KyHieu.`;
            } else hint.style.display = 'none';
        }
    }
    function dnUpdateDaysCount() {
        dnCalRender();
        const tu = $('xlDnTu').value, den = $('xlDnDen').value, el = $('xlDnDaysCnt');
        if (!el) return;
        if (!tu || !den) { el.textContent = ''; return; }
        const diff = Math.round((new Date(den + 'T00:00:00') - new Date(tu + 'T00:00:00')) / 86400000) + 1;
        el.textContent = diff > 0 ? `(${diff} ngày)` : '(ngày không hợp lệ)';
        el.style.color = diff > 0 ? '#1d4ed8' : '#dc2626';
    }
    function dnResetForm() {
        dnOv = {}; dnCalOpen = null;
        $('xlDnEditId').value = '';
        $('xlDnNote').value = '';
        const baseDay = xl.view === 'ngay' ? xlIso(xl.selDay) : (xl.thang === curMonth() ? todayStr() : xl.thang + '-01');
        $('xlDnTu').value = baseDay;
        $('xlDnDen').value = baseDay;
        $('xlDnSubmit').textContent = '➕ Thêm lịch dài ngày';
        $('xlDnCancelEdit').style.display = 'none';
        dnUpdateDaysCount();
        dnSyncPresetHighlight();
    }
    // đợt phép đã bắt đầu trước hôm nay: khóa, chỉ Admin sửa; riêng phép Bác sĩ chưa tới ngày (tu > hôm nay) vẫn chỉnh sửa được
    const dnPast = x => !!x && !isAdminActive() && (x.segs || [x]).some(s => gpIsLeave(s) && s.tu < gpTodayIso());
    const dnIsBsFutureLeave = x => !!x && !x.pending && (x.nhom || xl.nhom) === 'BS' && (x.segs || [x]).every(s => gpIsLeave(s) && s.tu > gpTodayIso());
    const dnDelLocked = x => dnPast(x) || (!!(x && x.duyet) && !gpDirect(x.nhom || xl.nhom));
    const dnEditLocked = x => dnPast(x) || (!!(x && x.duyet) && !gpDirect(x.nhom || xl.nhom) && !dnIsBsFutureLeave(x));
    const dnLocked = dnDelLocked;
    const DN_LOCK_MSG = '🔒 Phép đã qua ngày hoặc đã được duyệt nên bị khóa (riêng phép Bác sĩ chưa tới ngày vẫn chỉnh sửa được).';
    function dnLoadToForm(rec) {
        if (!rec || !xl.canEdit) return;
        if (dnEditLocked(rec)) { showToast(DN_LOCK_MSG, 'warn', 4200); return; }
        dnOv = {}; dnCalOpen = null;
        $('xlDnEditId').value = rec.id;
        if (![...$('xlDnTen').options].some(o => o.value === rec.ten)) {
            $('xlDnTen').insertAdjacentHTML('afterbegin', `<option value="${esc(rec.ten)}">${esc(rec.ten)}</option>`);
        }
        $('xlDnTen').value = rec.ten;
        if (![...$('xlDnMa').options].some(o => o.value.toUpperCase() === rec.ma.toUpperCase())) {
            $('xlDnMa').insertAdjacentHTML('beforeend', `<option value="${esc(rec.ma)}">${esc(rec.ma)}</option>`);
        }
        $('xlDnMa').value = [...$('xlDnMa').options].find(o => o.value.toUpperCase() === rec.ma.toUpperCase()).value;
        $('xlDnTu').value = rec.tu;
        $('xlDnDen').value = rec.den;
        $('xlDnNote').value = rec.ghichu || '';
        $('xlDnSubmit').textContent = '💾 Cập nhật lịch';
        $('xlDnCancelEdit').style.display = '';
        dnUpdateDaysCount();
        dnSyncPresetHighlight();
    }
    function dnRenderList() {
        const onlyMonth = $('xlDnOnlyMonth')?.checked;
        const mFrom = xl.thang + '-01', mTo = xl.thang + '-' + p2(xl.days);
        const arr = onlyMonth ? xl.daiNgay.filter(x => x.tu <= mTo && x.den >= mFrom) : xl.daiNgay;
        const nhomTxt = xl.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng';
        $('xlDnListHead').textContent = `Danh sách ${nhomTxt} (${arr.length}${onlyMonth ? ' trong T' + (+xl.thang.slice(5, 7)) : ''})`;
        if (!arr.length) {
            $('xlDnList').innerHTML = '<div style="padding:18px; text-align:center; color:#64748b; font-size:.8rem;">Chưa có lịch dài ngày nào' + (onlyMonth ? ' trong tháng này.' : '.') + '</div>';
            return;
        }
        $('xlDnList').innerHTML = arr.map(x => {
            const sp = xlSpecInfo(x.ma);
            const days = Math.max(1, Math.round((new Date(x.den + 'T00:00:00') - new Date(x.tu + 'T00:00:00')) / 86400000) + 1);
            return `<div class="xl-dn-item"><div class="xl-dn-item-l"><div><span class="lt-dn-tag xl-lt-${sp.kind}">${sp.icon} ${esc(x.ma)}</span><b>${esc(x.ten)}</b> <span style="color:#64748b;">· ${esc(sp.label)}</span></div><div style="font-size:.73rem; color:#334155; margin-top:2px;">📅 ${xlDmy(x.tu)} → ${xlDmy(x.den)} <b>(${days} ngày)</b>${x.ghichu ? ' · ' + esc(x.ghichu) : ''}${x.duyet ? ` · <b style="color:#15803d;">✅ Đã duyệt (${esc(x.duyet.by)}, ${esc(x.duyet.at)})</b>` : ''}</div></div>${xl.canEdit && (!dnEditLocked(x) || !dnDelLocked(x)) ? `<div class="xl-dn-item-acts">${!dnEditLocked(x) ? `<button type="button" class="edit" data-id="${esc(x.id)}" title="${dnIsBsFutureLeave(x) && x.duyet ? 'Sửa phép Bác sĩ (chưa tới ngày)' : 'Sửa'}">✏️</button>` : ''}${!dnDelLocked(x) ? `<button type="button" class="del" data-id="${esc(x.id)}" title="Xóa">🗑️</button>` : ''}</div>` : ''}</div>`;
        }).join('');
    }
    function openDnModal(editId) {
        const nhomTxt = xl.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng';
        $('xlDnTitle').textContent = `📋 Lịch dài ngày · ${nhomTxt}`;
        $('xlDnFormWrap').style.display = xl.canEdit ? 'flex' : 'none';
        $('xlDnMsg').textContent = '';
        dnFillFormSelects();
        dnResetForm();
        if (editId) {
            const rec = xl.daiNgay.find(x => x.id === editId);
            if (rec && xl.canEdit) dnLoadToForm(rec);
        }
        dnRenderList();
        $('xlDnModal').style.display = 'flex';
    }
    $('xlDnOpenBtn')?.addEventListener('click', () => openDnModal(''));
    $('xlDnClose')?.addEventListener('click', () => { $('xlDnModal').style.display = 'none'; });
    $('xlDnCloseTop')?.addEventListener('click', () => { $('xlDnModal').style.display = 'none'; });
    $('xlDnOnlyMonth')?.addEventListener('change', dnRenderList);
    $('xlDnTu')?.addEventListener('change', () => {
        if ($('xlDnTu').value && (!$('xlDnDen').value || $('xlDnDen').value < $('xlDnTu').value)) $('xlDnDen').value = $('xlDnTu').value;
        dnUpdateDaysCount();
    });
    $('xlDnDen')?.addEventListener('change', dnUpdateDaysCount);
    $('xlDnMa')?.addEventListener('change', dnSyncPresetHighlight);
    $('xlDnPresets')?.addEventListener('click', e => {
        const b = e.target.closest('.xl-dn-p'); if (!b) return;
        const pr = DN_PRESETS.find(p => p.kind === b.dataset.kind); if (!pr) return;
        const code = dnFindKyHieuCode(pr);
        const opt = [...$('xlDnMa').options].find(o => o.value.toUpperCase() === code.toUpperCase());
        if (opt) $('xlDnMa').value = opt.value;
        dnSyncPresetHighlight();
    });
    $('xlDnQDur')?.addEventListener('click', e => {
        const b = e.target.closest('button[data-add]'); if (!b) return;
        const tu = $('xlDnTu').value || todayStr(); $('xlDnTu').value = tu;
        const d = new Date(tu + 'T00:00:00'); d.setDate(d.getDate() + (+b.dataset.add) - 1);
        $('xlDnDen').value = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
        dnUpdateDaysCount();
    });
    $('xlDnCancelEdit')?.addEventListener('click', dnResetForm);
    $('xlDnSubmit')?.addEventListener('click', async function () {
        const ten = $('xlDnTen').value, ma = $('xlDnMa').value, tu = $('xlDnTu').value, den = $('xlDnDen').value, ghichu = $('xlDnNote').value.trim(), id = $('xlDnEditId').value;
        const msg = $('xlDnMsg');
        const sayDn = (t, ok) => { msg.style.color = ok ? '#16a34a' : '#dc2626'; msg.textContent = t; };
        if (!ten || !ma || !tu || !den) return sayDn('⚠️ Nhập đủ nhân viên, ký hiệu và Từ ngày / Đến ngày.', false);
        if (tu > den) return sayDn('⚠️ Từ ngày phải nhỏ hơn hoặc bằng Đến ngày.', false);
        const editRecDn = id ? xl.daiNgay.find(x => x.id === id) : null;
        if (editRecDn && dnEditLocked(editRecDn)) return sayDn(DN_LOCK_MSG, false);
        if (editRecDn && editRecDn.duyet && !gpDirect(xl.nhom) && tu <= gpTodayIso()) return sayDn('⚠️ Phép Bác sĩ đã duyệt chỉ được chỉnh sửa khi ngày bắt đầu chưa tới (từ ngày mai trở đi).', false);
        const dy0 = id ? (dnDuyet[id] || null) : null;   // sửa lịch đã duyệt: giữ nguyên dấu duyệt
        const segs = dnSegments();
        if (!segs.length) return sayDn('⚠️ Chưa chọn ngày nào trong bảng.' + (id ? ' Muốn bỏ cả lịch này, bấm 🗑️ trong danh sách.' : ''), false);
        this.disabled = true; const oldTxt = this.textContent; this.textContent = '⏳ Đang lưu…';
        let done = 0, lastMsg = '', err = '';
        try {
            for (let i = 0; i < segs.length; i++) {
                if (segs.length > 1) this.textContent = `⏳ Đang lưu ${i + 1}/${segs.length}…`;
                const g = segs[i];
                const r = await apiFetch('POST', 'xl_dn_save', { id: i === 0 ? id : '', ref_id: i > 0 ? id : '', nhom: xl.nhom, ten, ma: g.ma, tu: g.tu, den: g.den, ghichu: dnMark(ghichu, dy0), user: loggedUser || '', token: loggedToken || '' });
                if (!r || !r.success) { err = (r && r.message) || 'Lưu thất bại.'; break; }
                done++; lastMsg = r.message; xl.daiNgay = r.daiNgay || xl.daiNgay;
            }
        } catch (ex) { err = ex.message; }
        finally { this.disabled = false; this.textContent = oldTxt; }
        if (done) {
            if (!err) dnResetForm();
            dnRenderList(); syncDnBadge();
            // Tải lại lưới Xếp lịch (nếu có xóa ca trùng) + làm mới Lịch Trực / Chấm công nếu đang mở
            if (xl.dirty) render(); else xlLoad(true);
            if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
            if (loadedDay && loadedDay >= tu && loadedDay <= den && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
        }
        if (err) sayDn(`⚠️ ${done ? `Mới lưu được ${done}/${segs.length} đoạn, xem lại danh sách. ` : ''}${err}`, false);
        else sayDn('✅ ' + (segs.length === 1 ? lastMsg : `Đã lưu ${segs.length} đoạn lịch cho ${ten}.`), true);
    });
    $('xlDnList')?.addEventListener('click', async e => {
        const btn = e.target.closest('button[data-id]'); if (!btn) return;
        const rec = xl.daiNgay.find(x => x.id === btn.dataset.id); if (!rec) return;
        if (btn.classList.contains('edit')) { dnLoadToForm(rec); return; }
        if (btn.classList.contains('del')) {
            if (dnLocked(rec)) { showToast(DN_LOCK_MSG, 'warn', 4200); return; }
            if (!confirm(`Xóa lịch ${rec.ma} của ${rec.ten} (${xlDmy(rec.tu)} → ${xlDmy(rec.den)})?`)) return;
            btn.disabled = true; btn.textContent = '⏳';
            const r = await apiFetch('POST', 'xl_dn_del', { id: rec.id, nhom: xl.nhom, user: loggedUser || '', token: loggedToken || '' });
            const msg = $('xlDnMsg');
            if (r && r.success) {
                xl.daiNgay = r.daiNgay || xl.daiNgay.filter(x => x.id !== rec.id);
                msg.style.color = '#16a34a'; msg.textContent = '✅ ' + r.message;
                if ($('xlDnEditId').value === rec.id) dnResetForm();
                dnRenderList(); syncDnBadge(); render();
                if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
                if (loadedDay && loadedDay >= rec.tu && loadedDay <= rec.den && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
            } else {
                msg.style.color = '#dc2626'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Xóa thất bại.');
                btn.disabled = false; btn.textContent = '🗑️';
            }
        }
    });


    // ================= GIẤY PHÉP NGHỈ PHÉP: nhiều đợt nghỉ trên 1 tờ -> Lưu vào Lịch dài ngày & Chấm công -> In / PDF / Word =================
    const GP_LY_DO = ['Việc gia đình', 'Việc riêng', 'Về quê', 'Đi du lịch', 'Khám bệnh / chăm sóc sức khỏe', 'Chăm con / người thân ốm', 'Nghỉ phép năm'];
    const GP_CV = ['Bác sĩ', 'Điều dưỡng', 'Điều dưỡng trưởng', 'Điều dưỡng hành chính', 'Hộ lý', 'Kỹ thuật viên', 'Trưởng khoa', 'Phó trưởng khoa'];
    let gpStaff = [], gpDn = { BS: [], DD: [] }, gpBusy = false, gpEditId = '', gpEditPend = false, gpPend = [], gpPendOk = true, gpRanges = [];
    const gpCode = kind => dnFindKyHieuCode(DN_PRESETS.find(p => p.kind === kind));
    // Giới hạn: sửa/xóa giấy phép tối đa 3 lần / 1 người / 1 tuần (tuần tính từ Thứ 2). Chỉ Admin không giới hạn; khoacc cũng bị giới hạn như mọi người.
    // Số lần đếm lưu trên máy này (localStorage).
    const GP_MAX_CHANGE = 3;
    const GP_ALL_USERS = [];   // quản lý hoàn toàn theo phân quyền tài khoản (phep)
    const gpWeekKey = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return gpIsoOf(d); };   // ngày Thứ 2 của tuần hiện tại
    const gpChgKey = st => 'gp_chg_' + trucNorm(st.ten).replace(/\s+/g, '_') + '_w' + gpWeekKey();
    const gpChgGet = st => { try { return +localStorage.getItem(gpChgKey(st)) || 0; } catch (e) { return 0; } };
    const gpChgAdd = st => { try { localStorage.setItem(gpChgKey(st), String(gpChgGet(st) + 1)); } catch (e) {} };
    const gpIsAdm = () => (typeof hasPerm === 'function' && hasPerm('phep')) || !!xl.isAdmin;
    const gpDirect = nhom => nhom === 'BS' ? gpIsAdm() : !!window.duyetPhepDD;   // ĐD/HL: chỉ Admin, TK, PTĐD
    const gpIsAll = () => gpIsAdm() || GP_ALL_USERS.includes(String(loggedUser || '').trim().toLowerCase());   // Admin / khoacc: xem tất cả + không giới hạn sửa/xóa
    const gpChgLeft = st => gpIsAdm() ? Infinity : Math.max(0, GP_MAX_CHANGE - gpChgGet(st));
    const gpChgMsg = st => `⚠️ ${st.ten} đã sửa/xóa đủ ${GP_MAX_CHANGE} lần trong tuần này, không sửa/xóa thêm được. Tuần sau (từ Thứ 2) sẽ được sửa/xóa lại, hoặc liên hệ Admin.`;
    const gpNum = n => { n = +n; const t = String(n).replace('.', ','); return (n < 10 && (n >= 1 || Number.isInteger(n))) ? '0' + t : t; };   // < 10 thêm số 0 phía trước: 03, 04,5
    const gpIsoOf = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    const gpTodayIso = () => gpIsoOf(new Date());
    function gpEachDay(tu, den, fn) {
        const d = new Date(tu + 'T00:00:00');
        for (let i = 0; i < 400; i++) { const iso = gpIsoOf(d); if (iso > den) break; fn(iso); d.setDate(d.getDate() + 1); }
    }
    function gpCur() { return gpStaff[+$('gpTen').value] || null; }
    // Chức vụ ghi rõ (Bác sĩ / Điều dưỡng / Hộ lý…) từ dữ liệu nhân viên
    function gpCvFor(st) {
        if (!st) return '';
        const raw = String(st.cd || '').trim(), g = roleGroupOf(raw), n = gbNorm(raw);
        const base = g === 'BS' ? 'Bác sĩ' : g === 'HL' ? 'Hộ lý' : g === 'DD' ? 'Điều dưỡng' : '';
        if (raw && /BAC SI|DIEU DUONG|HO LY/.test(n)) return raw;   // đã ghi rõ (vd "Điều dưỡng trưởng")
        return base || raw || (st.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng');
    }
    function gpSetCv(st) {
        const cv = gpCvFor(st), sel = $('gpCv');
        sel.innerHTML = GP_CV.map(x => `<option>${esc(x)}</option>`).join('') + '<option value="__other">Khác (tự điền)</option>';
        sel.value = GP_CV.includes(cv) ? cv : '__other';
        $('gpCvText').value = cv;
    }
    // ----- Các khoảng ngày nghỉ -----
    function gpRenderRanges() {
        const inp = 'padding:5px 6px; border:1.5px solid var(--border); border-radius:8px; font-size:14px; font-weight:600; background:#f8fafc; color:var(--text); min-width:0;';
        $('gpRanges').innerHTML = gpRanges.map((r, i) => `<div class="gp-rg" data-i="${i}" style="display:flex; gap:4px; align-items:center; flex-wrap:wrap; margin-bottom:6px;"><b style="font-size:.74rem; color:#475569; width:38px;">Đợt ${i + 1}</b><input type="date" data-f="tu" value="${r.tu}" style="${inp} flex:1 1 118px;"><span>→</span><input type="date" data-f="den" value="${r.den}" style="${inp} flex:1 1 118px;"><select data-f="buoi" ${r.tu !== r.den ? 'disabled' : ''} style="${inp}"><option value="full"${r.buoi === 'full' ? ' selected' : ''}>Cả ngày</option><option value="am"${r.buoi === 'am' ? ' selected' : ''}>Sáng</option><option value="pm"${r.buoi === 'pm' ? ' selected' : ''}>Chiều</option></select>${gpRanges.length > 1 ? '<button type="button" class="gp-rm" title="Bỏ đợt này" style="border:none; background:#fee2e2; color:#b91c1c; border-radius:6px; padding:3px 7px; cursor:pointer; font-weight:800;">✖</button>' : ''}</div>`).join('');
    }
    // Kế hoạch: từng đợt -> các đoạn liên tục (bỏ T7/CN/lễ nếu không tích "tính cả") + tổng số ngày
    function gpPlan() {
        const all = $('gpCaTuan').checked, ranges = [];
        for (const r of gpRanges) {
            if (!r.tu || !r.den) return { err: 'Nhập đủ Từ ngày / Đến ngày của các đợt.' };
            if (r.tu > r.den) return { err: 'Có đợt có Đến ngày nhỏ hơn Từ ngày.' };
            const buoi = r.tu === r.den ? r.buoi : 'full';
            const ma = gpCode(buoi === 'am' ? 'PS' : buoi === 'pm' ? 'PC' : 'P');
            const segs = []; let cur = null, total = 0;
            gpEachDay(r.tu, r.den, iso => {
                if (!all && dnIsOff(iso)) { cur = null; return; }
                total += buoi === 'full' ? 1 : 0.5;
                if (cur) cur.den = iso; else { cur = { ma, tu: iso, den: iso }; segs.push(cur); }
            });
            ranges.push({ tu: r.tu, den: r.den, buoi, ma, segs, total });
        }
        const sorted = ranges.slice().sort((a, b) => a.tu.localeCompare(b.tu));
        for (let i = 1; i < sorted.length; i++) if (sorted[i].tu <= sorted[i - 1].den) return { err: 'Các đợt nghỉ bị trùng ngày nhau.' };
        return { ranges: sorted, total: sorted.reduce((t, r) => t + r.total, 0), tu: sorted[0].tu, den: sorted[sorted.length - 1].den };
    }
    // Số ngày phép đã nghỉ trong năm (trước ngày bắt đầu của tờ này): gộp Lịch dài ngày + ký hiệu phép trong Chấm công các tháng đầu năm
    const gpMonthCache = {};
    async function gpFetchMonth(m) {
        const c = gpMonthCache[m]; if (c && Date.now() - c.t < 120000) return c.res;
        const res = await apiFetch('GET', 'month', { thang: m }).catch(() => null);
        if (res && res.success) gpMonthCache[m] = { t: Date.now(), res };
        return res;
    }
    function gpPriorMap(st, tu) {   // { 'yyyy-mm-dd': số ngày phép } từ Lịch dài ngày
        const map = {}; if (!st || !tu) return map;
        const yr = tu.slice(0, 4), from = yr + '-01-01', nk = trucNorm(st.ten);
        const pd = new Date(tu + 'T00:00:00'); pd.setDate(pd.getDate() - 1);
        const today = gpTodayIso();
        const prev = gpIsoOf(pd) < today ? gpIsoOf(pd) : today, half = [gpCode('PS'), gpCode('PC')];   // "đã nghỉ" = trước ngày bắt đầu tờ này VÀ không quá hôm nay (phép đăng ký cho ngày chưa tới thì chưa tính)
        (gpDn[st.nhom] || []).forEach(x => {
            if (trucNorm(x.ten) !== nk || !gpIsLeave(x)) return;
            const a = x.tu > from ? x.tu : from, b = x.den < prev ? x.den : prev;
            if (a > b || a.slice(0, 4) !== yr) return;
            gpEachDay(a, b > yr + '-12-31' ? yr + '-12-31' : b, iso => { if (!dnIsOff(iso)) map[iso] = Math.max(map[iso] || 0, half.includes(x.ma) ? 0.5 : 1); });
        });
        return map;
    }
    const gpPrior = (st, tu) => Object.values(gpPriorMap(st, tu)).reduce((t, v) => t + v, 0);
    async function gpPriorMapAsync(st, tu) {   // map { 'yyyy-mm-dd': số ngày } đã nghỉ trong năm trước ngày tu (Lịch dài ngày + Chấm công), chỉ đến hôm nay
        if (!st || !tu) return {};
        const map = gpPriorMap(st, tu), yr = tu.slice(0, 4), mEnd = +tu.slice(5, 7), nk = trucNorm(st.ten), months = [];
        for (let m = 1; m <= mEnd; m++) months.push(yr + '-' + p2(m));
        const results = await Promise.all(months.map(gpFetchMonth));
        results.forEach((res, i) => {
            if (!res || !res.success) return;
            const [yy, mm] = months[i].split('-').map(Number), dim = res.daysInMonth || new Date(yy, mm, 0).getDate();
            const nv = (res.employees || res.data || []).find(e => e && e.ten && trucNorm(e.ten) === nk); if (!nv) return;
            const dd = nv.days || nv.chamcong || {};
            for (let d = 1; d <= dim; d++) {
                const iso = months[i] + '-' + p2(d); if (iso >= tu || iso > gpTodayIso()) break;   // chỉ tính ngày đã qua / hôm nay
                let w = (typeof bcWeight === 'function' ? bcWeight(dd[d]) : null);
                if (!w && String(dd[d] || '').trim().toUpperCase() === 'P/+') w = { phep: 0.5 };   // sáng phép / chiều làm
                if (w && w.phep) map[iso] = Math.max(map[iso] || 0, w.phep);
            }
        });
        return map;
    }
    // ===== Phép năm: được nghỉ tới hết hạn bằng phép dồn (không tính vào số phép đã dùng của năm mới); hết phép dồn thì tính vào phép năm =====
    // Số tháng làm việc tới hiện tại của năm Y: năm đã qua = 12; năm nay = từ tháng bắt đầu tính (ngày "Tính từ" ở bảng Phép năm, mặc định T1) tới tháng hiện tại; năm chưa tới = 0
    function gpMonthsWorked(Y, xz, cfg) {
        const t = new Date(), cy = t.getFullYear(), cm = t.getMonth() + 1;
        if (Y < cy) return 12; if (Y > cy) return 0;
        const own = +(xz && xz.thangCT); if (own > 0) return Math.min(12, own);          // máy chủ đã tính riêng cho người này
        const m0 = cfg && cfg.tu && String(cfg.tu).slice(0, 4) === String(Y) ? (+String(cfg.tu).slice(5, 7) || 1) : 1;
        return Math.max(1, Math.min(12, cm - m0 + 1));
    }
    const gpPhepCache = {};
    window.gpClearPhepCache = () => { Object.keys(gpPhepCache).forEach(k => delete gpPhepCache[k]); };
    async function gpPhepYear(nam) {
        const c = gpPhepCache[nam]; if (c && Date.now() - c.t < 120000) return c.r;
        let r = null; try { r = await apiFetch('POST', 'phep', { user: loggedUser || '', token: loggedToken || '', op: 'get', nam: String(nam) }); } catch (e) {}
        if (r && r.success) { gpPhepCache[nam] = { t: Date.now(), r }; return r; }
        return null;
    }
    // Lấy thông tin phép năm Y + phép dồn từ năm Y-1 và hạn dùng phép dồn (cfg.han, mặc định 31/03/Y)
    async function gpCarryInfo(st, Y) {
        const nk = trucNorm(st.ten), find = r => r && (r.list || []).find(x => trucNorm(x.ten) === nk);
        const rz = await gpPhepYear(Y), xz = find(rz);
        const han = (rz && rz.cfg && rz.cfg.han) ? rz.cfg.han : (Y + '-03-31');
        let carry = xz && +xz.don > 0 ? +xz.don : 0;
        if (!carry && (!xz || !xz.saved)) {
            const rp = await gpPhepYear(Y - 1), xp = find(rp);
            const prevCon = xp ? (xp.conNam !== undefined ? +xp.conNam : +xp.con) : 0;
            if (prevCon > 0) {
                const toiDa = rz && rz.cfg && +rz.cfg.toiDa;
                carry = toiDa > 0 ? Math.min(prevCon, toiDa) : prevCon;
            }
        }
        return { rz, xz, carry, han };
    }
    async function gpPriorAsync(st, tu) {
        if (!st || !tu) return 0;
        const Y = +tu.slice(0, 4);
        const [map, ci] = await Promise.all([gpPriorMapAsync(st, tu), gpCarryInfo(st, Y).catch(() => ({ carry: 0, han: Y + '-03-31' }))]);
        let totalAll = 0, beforeHan = 0;
        Object.keys(map).forEach(k => { totalAll += map[k]; if (k <= ci.han) beforeHan += map[k]; });
        const carryUsed = Math.round(Math.min(ci.carry || 0, beforeHan) * 100) / 100;
        const namUsed = Math.round(Math.max(0, totalAll - carryUsed) * 100) / 100;
        gpPriorDetailTxt = gpPriorDetail(map) + (carryUsed > 0 ? ` · Không tính ${gpNum(carryUsed)} ngày trừ phép dồn năm ${Y - 1}.` : '');
        return namUsed;
    }
    function gpReqDays(pl) {   // các ngày phép của tờ này: [{iso, w}] (nửa buổi = 0,5)
        const out = [];
        (pl.ranges || []).forEach(r => r.segs.forEach(sg => { const w = [gpCode('PS'), gpCode('PC')].includes(sg.ma) ? 0.5 : 1; gpEachDay(sg.tu, sg.den, iso => out.push({ iso, w })); }));
        return out.sort((a, b) => a.iso.localeCompare(b.iso));
    }
    async function gpPhepCalc(st, pl) {
        if (!st || !pl || pl.err || !pl.ranges) return null;
        const days = gpReqDays(pl); if (!days.length) return null;
        const years = [], f1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
        let over = false;
        for (const Y of [...new Set(days.map(d => +d.iso.slice(0, 4)))]) {
            const { rz, xz, carry, han } = await gpCarryInfo(st, Y);
            if (!xz || !(+xz.tong)) continue;   // chưa nhập tổng phép năm này -> không đánh giá
            const q1 = han, mine = days.filter(d => +d.iso.slice(0, 4) === Y);
            const prior = await gpPriorMapAsync(st, mine[0].iso);
            let takenQ1 = 0, takenRest = 0; Object.keys(prior).forEach(k => { if (k <= q1) takenQ1 += prior[k]; else takenRest += prior[k]; });
            const carryPrior = Math.min(carry, takenQ1); let carryLeft = carry - carryPrior;
            let quotaUsed = takenRest + (takenQ1 - carryPrior) + (+xz.khac || 0), carryUsed = 0, quotaReq = 0, short = 0;
            const mW = gpMonthsWorked(Y, xz, rz.cfg), used0 = quotaUsed;
            mine.forEach(d => {
                let w = d.w;
                if (d.iso <= q1 && carryLeft > 0) { const u = Math.min(w, carryLeft); carryLeft -= u; carryUsed += u; w -= u; }
                if (w > 0) {
                    const avail = Math.max(0, (+xz.tong) / 12 * mW - quotaUsed);   // được nghỉ = tổng phép năm / 12 × số tháng làm việc tới hiện tại, trừ phần đã dùng
                    if (w > avail + 1e-9) short += w - avail;
                    quotaUsed += w; quotaReq += w;
                }
            });
            const mEnd = mW, accr = (+xz.tong) / 12 * mW, conTruoc = Math.max(0, accr - used0);
            if (short > 1e-9) over = true;
            const hanTxt = xlDmy(q1);
            years.push({ Y, tong: +xz.tong, carry, carryUsed, quotaReq, short, mEnd, accr, text:
                `Phép ${Y}: tổng ${f1(+xz.tong)} ngày/năm × ${mEnd}/12 tháng làm việc tới hiện tại = được nghỉ ${f1(accr)} ngày · đã dùng ${f1(used0)} (không tính phép dồn) · còn ${f1(conTruoc)}` +
                (carry > 0 ? ` · phép dồn từ ${Y - 1}: ${f1(carry)} (dùng đến ${hanTxt}${carryPrior > 0 ? ', đã dùng ' + f1(carryPrior) : ''})` : '') +
                ` · đợt này: ${carryUsed ? f1(carryUsed) + ' ngày trừ phép dồn' + (quotaReq ? ' + ' : '') : ''}${quotaReq || !carryUsed ? f1(quotaReq) + ' ngày trừ phép ' + Y : ''}` +
                (short > 1e-9 ? ` · ⚠️ vượt ${f1(short)} ngày` : '') });
        }
        return years.length ? { years, over } : null;
    }
    let gpPhepSeq = 0, gpPhepTimer = 0;
    function gpPhepUpdate() {
        const el = $('gpPhepInfo'); if (!el) return;
        clearTimeout(gpPhepTimer); const seq = ++gpPhepSeq;
        gpPhepTimer = setTimeout(async () => {
            const st = gpCur(), pl = gpPlan(); let c = null;
            if (st && !pl.err && pl.total) { try { c = await gpPhepCalc(st, pl); } catch (e) { c = null; } }
            if (seq !== gpPhepSeq) return;
            el.style.display = c ? '' : 'none'; if (!c) { el.innerHTML = ''; return; }
            el.style.color = c.over ? '#dc2626' : '#0e7490';
            el.innerHTML = c.years.map(y => esc(y.text)).join('<br>');
        }, 450);
    }
    let gpPriorDetailTxt = '';
    function gpPriorDetail(map) {   // gom các ngày đã tính thành đoạn: "05/01–09/01 (5)"
        const ks = Object.keys(map).sort(); if (!ks.length) return 'Chưa có ngày phép nào đã nghỉ trong năm.';
        const out = []; let a = ks[0], b = ks[0], sum = map[ks[0]];
        const next = iso => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + 1); return gpIsoOf(d); };
        const push = () => out.push((a === b ? xlDm(a) : xlDm(a) + '–' + xlDm(b)) + ' (' + gpNum(sum) + ')');
        for (let i = 1; i < ks.length; i++) { if (ks[i] === next(b)) { b = ks[i]; sum += map[ks[i]]; } else { push(); a = b = ks[i]; sum = map[ks[i]]; } }
        push(); return 'Đã tính: ' + out.join(', ');
    }
    let gpPriorSeq = 0, gpPriorP = Promise.resolve();
    function gpFillPrior() {   // tự điền ô "Đã nghỉ trong năm" (hiện ngay số từ Lịch dài ngày, rồi cập nhật khi có Chấm công)
        const pl = gpPlan(), st = gpCur(), seq = ++gpPriorSeq;
        if (pl.err || !st) return gpPriorP;
        $('gpDaNghi').value = String(gpPrior(st, pl.tu));
        $('gpDaNghi').title = 'Đang cập nhật từ Chấm công…';
        gpPriorP = gpPriorAsync(st, pl.tu).then(n => { if (seq === gpPriorSeq && $('gpAutoNghi').checked) { $('gpDaNghi').value = String(n); $('gpDaNghi').title = 'Tự lấy từ Lịch dài ngày + Chấm công (chỉ ngày đã nghỉ, đến hôm nay). ' + gpPriorDetailTxt; } }).catch(() => {});
        return gpPriorP;
    }
    const gpIsLeave = x => [gpCode('P'), gpCode('PS'), gpCode('PC')].includes(x.ma) || xlSpecInfo(x.ma).kind === 'P';
    function gpRefresh() {
        const pl = gpPlan(), el = $('gpCount');
        if (pl.err) { el.style.color = '#dc2626'; el.textContent = pl.err; return pl; }
        el.style.color = pl.total ? '#1d4ed8' : '#dc2626';
        el.textContent = pl.total ? (pl.ranges.length > 1 ? pl.ranges.map((r, i) => `Đợt ${i + 1}: ${gpNum(r.total)} ngày`).join(' · ') + ' — ' : '') + `Tổng ${gpNum(pl.total)} ngày` : 'Các đợt này toàn T7 / CN / lễ — tích "Tính cả T7, CN, ngày lễ" nếu vẫn muốn nghỉ.';
        if ($('gpAutoNghi').checked) gpFillPrior();
        gpPhepUpdate();
        return pl;
    }
    function gpCountRec(x) {   // số ngày phép của 1 bản ghi (bỏ T7/CN/lễ; nếu toàn ngày nghỉ thì tính hết)
        const half = [gpCode('PS'), gpCode('PC')].includes(x.ma); let a = 0, b = 0;
        gpEachDay(x.tu, x.den, iso => { b++; if (!dnIsOff(iso)) a++; });
        return (a || b) * (half ? 0.5 : 1);
    }
    // ===== Đơn xin phép CHỜ DUYỆT (chưa vào Lịch dài ngày / chấm công / xếp trực). Admin duyệt mới ghi vào lịch =====
    function gpPendGroups() {
        const m = {}; gpPend.forEach(r => { (m[r.grp] = m[r.grp] || []).push(r); });
        return Object.keys(m).map(g => {
            const rs = m[g].slice().sort((a, b) => a.tu.localeCompare(b.tu)), f = rs[0];
            return { id: g, pending: true, grp: g, nhom: f.nhom, ten: f.ten, ma: f.ma, tu: f.tu, den: rs.reduce((x, r) => r.den > x ? r.den : x, f.den), ghichu: f.ghichu, noi: f.noi || '', st: f.st, by: f.by, at: f.at, canDuyet: rs.every(r => r.canDuyet), xlBy: f.xlBy, xlAt: f.xlAt, lyDoTC: f.lyDoTC, segs: rs.map(r => ({ ma: r.ma, tu: r.tu, den: r.den })) };
        });
    }
    async function gpPendLoad() {
        let r = null; try { r = await apiFetch('POST', 'pc', { op: 'list', user: loggedUser || '', token: loggedToken || '' }); } catch (e) { r = null; }
        gpPendOk = !!(r && r.success); gpPend = gpPendOk ? (r.list || []) : [];
    }
    const gpFindRec = id => [...(gpDn.BS || []), ...(gpDn.DD || [])].find(x => x.id === id) || gpPendGroups().find(g => g.id === id);
    const gpCountAny = x => x.segs ? x.segs.reduce((s, sg) => s + gpCountRec(sg), 0) : gpCountRec(x);
    const gpBuoiOf = ma => ma === gpCode('PS') ? 'am' : ma === gpCode('PC') ? 'pm' : 'full';
    const gpRecRanges = x => (x.segs || [x]).map(sg => ({ tu: sg.tu, den: sg.den, buoi: gpBuoiOf(sg.ma), total: gpCountRec(sg) }));
    function gpRenderUpcoming() {   // danh sách nghỉ phép toàn khoa từ hôm nay trở đi: đã vào lịch + đơn chờ duyệt
        const box = $('gpUpcoming'), head = $('gpUpHead'); if (!box || !head) return;
        const today = gpTodayIso(), seen = new Set(), arr = [];
        const okSee = x => gpIsAll() || x.canDuyet || gpStaff.some(s => trucNorm(s.ten) === trucNorm(x.ten));   // khoacc / Admin: tất cả nhân viên; tài khoản khác: chỉ của mình
        ['BS', 'DD'].forEach(n => (gpDn[n] || []).forEach(x => {
            if (!x || !x.ten || !gpIsLeave(x) || !x.den || x.den < today || seen.has(x.id) || !okSee(x)) return;
            seen.add(x.id); arr.push(x);
        }));
        gpPendGroups().forEach(g => { if (g.st === 'cho' && g.den >= today && okSee(g)) arr.push(g); });
        arr.sort((a, b) => a.tu.localeCompare(b.tu) || String(a.ten).localeCompare(String(b.ten), 'vi'));
        const nCho = arr.filter(x => x.pending).length;
        head.textContent = `🏖️ Danh sách nghỉ phép từ hôm nay trở đi (${arr.length})` + (nCho ? ` — ${nCho} đơn chờ duyệt` : '') + ' — 🖨️ in · ✏️ sửa · 🗑️ xóa' + (gpIsAdm() ? ' · ✅ duyệt · ❌ từ chối' : '') + ' (phép đã qua ngày / đã duyệt bị khóa; phép Bác sĩ chưa tới ngày vẫn sửa được)';
        box.innerHTML = arr.length ? arr.map(x => {
            const half = !x.segs && [gpCode('PS'), gpCode('PC')].includes(x.ma), n = gpCountAny(x), dang = !x.pending && x.tu <= today;
            const can = x.canDuyet || gpStaff.some(s => trucNorm(s.ten) === trucNorm(x.ten));   // người này có trong danh sách được phép thao tác
            const apBtn = x.canDuyet && x.pending ? '<button type="button" data-act="ap" title="Duyệt: đưa vào chấm công / xếp trực">✅</button><button type="button" data-act="rj" title="Từ chối">❌</button>' : '';
            const edUpBtn = !dnEditLocked(x) ? `<button type="button" data-act="ed" title="${dnIsBsFutureLeave(x) && x.duyet ? 'Sửa phép Bác sĩ (chưa tới ngày)' : 'Sửa'}">✏️</button>` : '';
            const dlUpBtn = !dnDelLocked(x) ? '<button type="button" data-act="dl" title="Xóa">🗑️</button>' : '';
            const lkUpIco = (!edUpBtn && !dlUpBtn) ? '<span title="Đã khóa: đã qua ngày hoặc đã duyệt" style="padding:0 4px;">🔒</span>' : (!dlUpBtn ? '<span title="Phép Bác sĩ đã duyệt: chưa tới ngày vẫn sửa được; chỉ Admin / người có quyền Duyệt phép mới xóa được" style="padding:0 4px;">🔒</span>' : '');
            const btns = can ? `<div style="display:flex; gap:4px; flex:0 0 auto;">${apBtn}<button type="button" data-act="pr" title="In đơn xin nghỉ phép">🖨️</button>${edUpBtn}${dlUpBtn}${lkUpIco}</div>` : '';
            const badge = x.pending ? ' <span style="color:#a16207; font-weight:700;">· ⏳ chờ duyệt</span>' : (x.duyet ? ' <span style="color:#15803d; font-weight:700;">· ✅ đã duyệt</span>' : ' <span style="color:#0e7490; font-weight:700;">· đã vào lịch</span>');
            return `<div data-uid="${esc(x.id)}" style="display:flex; justify-content:space-between; align-items:center; gap:6px; border:1px solid #e2e8f0; border-radius:8px; padding:4px 8px; margin-bottom:4px; font-size:.76rem; ${can ? 'cursor:pointer;' : ''} ${x.pending ? 'background:#fefce8;' : (dang ? 'background:#fff7ed;' : '')}" ${can ? 'title="Bấm để chọn người này"' : ''}><div style="flex:1;"><b>${esc(x.ten)}</b>${dang ? ' <span style="color:#c2410c; font-weight:700;">· đang nghỉ</span>' : ''}${badge}<div><b>${xlDmy(x.tu)} → ${xlDmy(x.den)}</b> · ${gpNum(n)} ngày${half ? (x.ma === gpCode('PS') ? ' (sáng)' : ' (chiều)') : ''}</div>${(x.noi || x.ghichu) ? `<div style="color:#64748b;">${x.noi ? `📍 ${esc(x.noi)}` : ''}${x.noi && x.ghichu ? ' · ' : ''}${x.ghichu ? esc(x.ghichu) : ''}</div>` : ''}</div>${btns}</div>`;
        }).join('') : '<div style="color:#64748b; font-size:.76rem; padding:4px 0;">Chưa có ai đăng ký nghỉ phép từ hôm nay trở đi.</div>';
    }
    function gpRenderList() {
        gpRenderUpcoming();
        const st = gpCur(), box = $('gpList'), head = $('gpListHead');
        if (!st) { box.innerHTML = ''; head.textContent = ''; $('gpListBar').style.display = 'none'; return; }
        const nk = trucNorm(st.ten), yr = String(new Date().getFullYear());   // chỉ phép năm nay (và đợt đã đăng ký cho năm sau)
        const arr = (gpDn[st.nhom] || []).filter(x => trucNorm(x.ten) === nk && gpIsLeave(x) && x.den.slice(0, 4) >= yr)
            .concat(gpPendGroups().filter(g => trucNorm(g.ten) === nk && g.den.slice(0, 4) >= yr)).sort((a, b) => b.tu.localeCompare(a.tu));
        head.textContent = `Các đợt phép của ${st.ten} (${arr.length}) — tích chọn để in / xuất lại, hoặc sửa / xóa` + (gpIsAdm() ? '' : ` · tuần này đã sửa/xóa ${gpChgGet(st)}/${GP_MAX_CHANGE} lần`);
        $('gpListBar').style.display = arr.length ? 'flex' : 'none';
        box.innerHTML = arr.length ? arr.map(x => {
            const half = !x.segs && [gpCode('PS'), gpCode('PC')].includes(x.ma), n = gpCountAny(x);
            const badge = x.pending ? (x.st === 'tuchoi' ? ` <b style="color:#dc2626;">❌ Bị từ chối${x.lyDoTC ? ': ' + esc(x.lyDoTC) : ''}</b>` : ' <b style="color:#a16207;">⏳ Chờ duyệt (chưa vào chấm công / xếp trực)</b>')
                : (x.duyet ? ` <b style="color:#15803d;">✅ Đã duyệt (${esc(x.duyet.by)}, ${esc(x.duyet.at)})</b>` : '');
            const apBtn = x.canDuyet && x.pending ? `<button type="button" class="gp-ap" data-id="${esc(x.id)}" title="Duyệt: đưa vào chấm công / xếp trực">✅</button>${x.st === 'tuchoi' ? '' : `<button type="button" class="gp-rj" data-id="${esc(x.id)}" title="Từ chối">❌</button>`}` : '';
            const edBtn = !dnEditLocked(x) ? `<button type="button" class="gp-ed" data-id="${esc(x.id)}" title="${dnIsBsFutureLeave(x) && x.duyet ? 'Sửa phép Bác sĩ (chưa tới ngày)' : 'Sửa'}">✏️</button>` : '';
            const dlBtn = !dnDelLocked(x) ? `<button type="button" class="gp-dl" data-id="${esc(x.id)}" title="Xóa">🗑️</button>` : '';
            const lkIco = (!edBtn && !dlBtn) ? '<span title="Đã khóa: đã qua ngày hoặc đã duyệt" style="padding:0 4px;">🔒</span>' : (!dlBtn ? '<span title="Phép Bác sĩ đã duyệt: chưa tới ngày vẫn sửa được; chỉ Admin / người có quyền Duyệt phép mới xóa được" style="padding:0 4px;">🔒</span>' : '');
            const act = edBtn + dlBtn + lkIco;
            return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; border:1px solid #e2e8f0; border-radius:8px; padding:4px 8px; margin-bottom:4px; font-size:.76rem; ${gpEditId === x.id ? 'background:#fffbeb;' : (x.pending ? 'background:#fefce8;' : '')}"><label style="display:flex; gap:6px; align-items:flex-start; cursor:pointer; flex:1;"><input type="checkbox" class="gp-sel" data-id="${esc(x.id)}" style="width:auto; margin-top:2px;"><span><b>${xlDmy(x.tu)} → ${xlDmy(x.den)}</b> · ${gpNum(n)} ngày${half ? (x.ma === gpCode('PS') ? ' (sáng)' : ' (chiều)') : ''}${badge}<div style="color:#64748b;">${x.noi ? `📍 ${esc(x.noi)}` : ''}${x.noi && x.ghichu ? ' · ' : ''}${esc(x.ghichu || '')}</div></span></label><div style="display:flex; gap:4px; flex:0 0 auto;">${apBtn}${act}</div></div>`;
        }).join('') : '<div style="color:#64748b; font-size:.76rem; padding:4px 0;">Chưa có giấy phép nào.</div>';
    }
    function gpResetForm() {
        gpEditId = ''; gpEditPend = false; $('gpEditTag').style.display = 'none'; $('gpCancelEdit').style.display = 'none';
        ['gpGo', 'gpPdf', 'gpDoc'].forEach(id => { $(id).textContent = $(id).textContent.replace('Cập nhật', 'Lưu'); });
        const t = gpTodayIso(); gpRanges = [{ tu: t, den: t, buoi: 'full' }];
        $('gpCaTuan').checked = false; $('gpLyDoText').value = ''; $('gpLyDo').value = ''; if ($('gpNoi')) $('gpNoi').value = '';
        gpRenderRanges(); gpRefresh(); gpRenderList();
    }
    function gpStartEdit(rec) {
        gpEditId = rec.id; gpEditPend = !!rec.pending; $('gpEditTag').style.display = ''; $('gpCancelEdit').style.display = '';
        ['gpGo', 'gpPdf', 'gpDoc'].forEach(id => { $(id).textContent = $(id).textContent.replace('Lưu', 'Cập nhật'); });
        gpRanges = (rec.segs || [rec]).map(sg => ({ tu: sg.tu, den: sg.den, buoi: gpBuoiOf(sg.ma) }));
        $('gpLyDoText').value = rec.ghichu || ''; $('gpLyDo').value = '';
        if ($('gpNoi')) $('gpNoi').value = rec.noi || '';
        $('gpCaTuan').checked = true;   // giữ nguyên khoảng ngày đã lưu
        gpRenderRanges(); gpRefresh(); gpRenderList();
    }
    function gpAfterChange(nhom, tu, den) {   // làm mới Xếp lịch / Lịch trực / Chấm công
        Object.keys(gpMonthCache).forEach(k => delete gpMonthCache[k]);
        if (nhom === xl.nhom) { syncDnBadge(); if ($('xlDnModal')?.style.display === 'flex') dnRenderList(); }
        if ($('xepLichModal').style.display === 'flex') { if (xl.dirty) render(); else xlLoad(true); }
        if ($('lichTrucModal')?.style.display === 'flex' && typeof loadLichTrucData === 'function') loadLichTrucData();
        if (loadedDay && loadedDay >= tu && loadedDay <= den && typeof applyTrucSchedule === 'function') applyTrucSchedule(loadedDay);
    }
    async function gpMyKey() {   // tên nhân viên được gán cho tài khoản đang đăng nhập (rỗng = máy chủ không trả về)
        try {
            const r = await apiFetch('POST', 'my_perms', { user: loggedUser, token: loggedToken });
            const nv = r && (r.nhanVien || r.nhanvien || r.nhan_vien); if (nv) return trucNorm(nv);
        } catch (e) {}
        return '';
    }
    async function gpOpen() {
        if (!isLoggedIn()) { showToast('Vui lòng đăng nhập để lập giấy phép nghỉ.'); return; }
        const sel = $('gpTen'), msg = $('gpMsg');
        msg.style.color = '#64748b'; msg.textContent = '⏳ Đang tải danh sách nhân viên…';
        $('gpModal').style.display = 'flex';
        const gpOnly = gpIsAll() ? '' : await gpMyKey();   // khoacc / Admin: tất cả nhân viên; tài khoản khác: chỉ người được gán (nếu máy chủ trả về)
        $('gpLyDo').innerHTML = '<option value="">— Chọn lý do nhanh —</option>' + GP_LY_DO.map(x => `<option>${esc(x)}</option>`).join('') + '<option value="__other">Lý do khác (tự ghi bên dưới)</option>';
        const thang = curMonth();   // tháng hiện tại (không phụ thuộc tháng đang xem ở Xếp lịch)
        const [res, ros] = await Promise.all([
            Promise.all(['BS', 'DD'].map(n => apiFetch('POST', 'xl_get', { thang, nhom: n, user: loggedUser || '', token: loggedToken || '' }).catch(() => null).then(r => ({ n, r })))),
            apiFetch('GET', 'day', { ngay: todayStr() }).catch(() => null)
        ]);
        const roster = (ros && ros.success && Array.isArray(ros.data)) ? ros.data.filter(x => x && x.ten) : [];
        const ckOut = new Set(roster.filter(x => x.ck).map(x => trucNorm(x.ten)));        // đã chuyển khoa -> không còn làm trong khoa
        const rosCd = {}; roster.filter(x => !x.ck).forEach(x => { rosCd[trucNorm(x.ten)] = x.chucdanh || ''; });
        gpStaff = []; gpDn = { BS: [], DD: [] };
        const seen = new Set(), grp = { BS: '', DD: '' }, canBy = { BS: false, DD: false };
        const add = (n, ten, cd, hl) => {
            const k = trucNorm(ten); if (!k || seen.has(k) || ckOut.has(k)) return; if (gpOnly && k !== gpOnly) return; seen.add(k);
            cd = cd || rosCd[k] || (hl ? 'Hộ lý' : n === 'BS' ? 'Bác sĩ' : 'Điều dưỡng');
            const idx = gpStaff.push({ ten, cd, nhom: n, canEdit: canBy[n] }) - 1;
            grp[n] += `<option value="${idx}">${esc(ten)} — ${esc(cd)}</option>`;
        };
        res.forEach(({ n, r }) => { if (r && r.success) { gpDn[n] = r.daiNgay || []; canBy[n] = !!r.canEdit; } });
        res.forEach(({ n, r }) => {
            if (!r || !r.success) return;
            const list = (r.staff || []).filter(x => x && x.ten);
            list.filter(x => !x.hl).concat(list.filter(x => x.hl)).forEach(x => add(n, x.ten, x.cd, x.hl));
        });
        roster.filter(x => !x.ck).forEach(x => {   // người có trong bảng chấm công hôm nay nhưng chưa có ở danh sách xếp lịch
            const g = roleGroupOf(x.chucdanh); add(g === 'BS' ? 'BS' : 'DD', x.ten, x.chucdanh, g === 'HL');
        });
        const groups = (grp.BS ? `<optgroup label="Bác sĩ">${grp.BS}</optgroup>` : '') + (grp.DD ? `<optgroup label="Điều dưỡng / Hộ lý">${grp.DD}</optgroup>` : '');
        sel.innerHTML = groups || '<option value="">— Chưa có nhân viên —</option>';
        if (!gpStaff.length) { msg.style.color = '#dc2626'; msg.textContent = gpOnly ? '⚠️ Không tìm thấy nhân viên được gán cho tài khoản này trong danh sách khoa.' : '⚠️ Không tải được danh sách nhân viên. Kiểm tra kết nối / đăng nhập.'; return; }
        await gpPendLoad();
        msg.textContent = '';
        gpSetCv(gpCur()); gpResetForm();
    }
    // ----- Mẫu "ĐƠN XIN NGHỈ PHÉP" chuẩn NĐ 30/2020/NĐ-CP (hỗ trợ A5/A4 · Dọc/Ngang · Times New Roman) -----
    function gpParseKho(raw) {
        const s = String(raw || 'A5_landscape');
        if (s === 'A4') return { paper: 'A4', orient: 'landscape' };
        if (s === 'A5') return { paper: 'A5', orient: 'landscape' };
        const [p, o] = s.split('_');
        return { paper: p === 'A4' ? 'A4' : 'A5', orient: o === 'portrait' ? 'portrait' : 'landscape' };
    }
    function gpForm(st, cv, pl, lyDo, daNghi, spec, noiOpt) {
        const A4 = spec.paper === 'A4', isPort = spec.orient === 'portrait';
        let orgParent = 'BỆNH VIỆN PHỔI THÀNH PHỐ ĐỒNG NAI', orgUnit = 'KHOA CẤP CỨU - HSTC - CĐ', place = 'Đồng Nai';
        try {
            const c = JSON.parse(localStorage.getItem('nd30_print_cfg_v1') || '{}');
            if (c.orgParent) orgParent = c.orgParent;
            if (c.orgUnit) orgUnit = c.orgUnit;
            if (c.place) place = c.place;
        } catch (e) {}
        const dp = iso => { const [y, m, d] = iso.split('-'); return `${d} tháng ${m} năm ${y}`; };
        const ds = iso => xlDmy(iso);
        const now = new Date(), nd = `….. tháng ….. năm ${now.getFullYear()}`;
        const bt = b => b === 'am' ? ' (nghỉ buổi sáng)' : b === 'pm' ? ' (nghỉ buổi chiều)' : '';
        const soNgay = daNghi === '' || daNghi == null || isNaN(daNghi) ? '' : gpNum(daNghi) + ' ngày';
        const fs = A4 ? 12 : (isPort ? 9 : 10.5);
        const P = (txt, css) => `<p style="margin:0 0 ${A4 ? 5 : 3}pt 0; ${css || ''}">${txt}</p>`;
        const sigFs = A4 ? 11.5 : (isPort ? 8.5 : 10);
        const sig = `text-align:center; font-weight:bold; font-size:${sigFs}pt; text-transform:uppercase;`;
        let tg;
        if (pl.ranges.length === 1) {
            const r = pl.ranges[0];
            tg = P(`Thời gian xin nghỉ phép: ${gpNum(pl.total)} ngày${bt(r.buoi)}, từ ngày ${dp(r.tu)} đến hết ngày ${dp(r.den)}.`);
        } else {
            tg = P(`Thời gian xin nghỉ phép: ${gpNum(pl.total)} ngày, gồm ${pl.ranges.length} đợt:`) + pl.ranges.map((r, i) => P(`- Đợt ${i + 1}: từ ngày ${ds(r.tu)} đến hết ngày ${ds(r.den)} (${gpNum(r.total)} ngày${bt(r.buoi).replace(' (', ', ').replace(')', '')}).`, 'margin-left:17pt;')).join('');
        }
        const noi = String(noiOpt !== undefined ? noiOpt : (($('gpNoi') && $('gpNoi').value) || '')).trim();
        const colL = (!A4 && isPort) ? 44 : 46;
        const colR = 100 - colL;
        const maxOrgChars = A4 ? (isPort ? 27 : 44) : (isPort ? 20 : 35);
        const fmtOrg = (t) => typeof window.ndFormatOrgHtml === 'function' ? window.ndFormatOrgHtml(t, maxOrgChars) : esc(t);
        const hdrTbl = `<table class="nd-hdr" style="width:100%; border-collapse:collapse; margin-bottom:${A4 ? 12 : 8}pt;"><tr>
            <td style="width:${colL}%; vertical-align:top; text-align:center; padding:0 3pt 0 0;">
                <div style="font-size:${fs}pt; font-weight:normal; text-transform:uppercase; line-height:1.25;">${fmtOrg('SỞ Y TẾ THÀNH PHỐ ĐỒNG NAI')}</div>
                <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0" style="margin:1pt auto 0; border-collapse:collapse; width:auto;">
                    <tr><td colspan="3" style="font-size:${fs}pt; font-weight:bold; text-transform:uppercase; line-height:1.25; padding:0 0 2.5pt; text-align:center; border:none;">${fmtOrg(orgParent)}</td></tr>
                    <tr><td style="width:29%; height:1pt; font-size:1pt; border:none;">&nbsp;</td><td style="width:42%; height:1pt; font-size:1pt; border:none; border-top:0.75pt solid #000;">&nbsp;</td><td style="width:29%; height:1pt; font-size:1pt; border:none;">&nbsp;</td></tr>
                </table>
            </td>
            <td style="width:${colR}%; vertical-align:top; text-align:center; padding:0 0 0 3pt;">
                <div style="font-size:${fs}pt; font-weight:bold; text-transform:uppercase; line-height:1.25; white-space:nowrap;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0" style="margin:1pt auto 0; border-collapse:collapse; width:auto;">
                    <tr><td style="font-size:${fs + (isPort && !A4 ? 0.5 : 1)}pt; font-weight:bold; line-height:1.25; padding:0 0 3pt; white-space:nowrap; border:none; border-bottom:1pt solid #000;">Độc lập - Tự do - Hạnh phúc</td></tr>
                </table>
                <div style="font-size:${fs + 0.5}pt; font-style:italic; margin-top:4pt;">${esc(place)}, ngày ${nd}</div>
            </td>
        </tr></table>`;
        const sigTbl = `<table class="nd-sig" style="width:100%; border-collapse:collapse; margin-top:${A4 ? 14 : 10}pt;"><tr>
            <td style="width:20%; vertical-align:top; text-align:center; padding:0 2pt;">${P('GIÁM ĐỐC', sig)}</td>
            <td style="width:29%; vertical-align:top; text-align:center; padding:0 2pt;">${P('TRƯỞNG PHÒNG TCHC', sig)}</td>
            <td style="width:23%; vertical-align:top; text-align:center; padding:0 2pt;">${P('TRƯỞNG KHOA', sig)}</td>
            <td style="width:28%; vertical-align:top; text-align:center; padding:0 2pt;">${P('NGƯỜI XIN NGHỈ PHÉP', sig)}<div class="nd-sig-space" style="height:${A4 ? 22 : 16}mm;"></div>${P(esc(st.ten), sig)}</td>
        </tr></table>`;
        return hdrTbl
            + P('<b>ĐƠN XIN NGHỈ PHÉP</b>', `text-align:center; font-size:${A4 ? 14 : 13}pt; margin-top:${A4 ? 14 : 8}pt; margin-bottom:${A4 ? 10 : 6}pt;`)
            + P(`Họ và tên: <b>${esc(st.ten)}</b>`) + P(`Chức vụ: ${esc(cv)}`) + P(`Đơn vị công tác: ${esc(typeof window.ndProperOrgName === 'function' ? window.ndProperOrgName(orgUnit) : orgUnit)}`)
            + tg
            + P(`Nơi xin nghỉ phép: ${esc(noi)}`) + P(`Lý do xin nghỉ phép: ${esc(lyDo)}`) + P(`Tổng số ngày đã nghỉ phép trong năm: ${soNgay}`)
            + sigTbl;
    }
    const gpPx = kho => {
        const sp = gpParseKho(kho);
        if (sp.paper === 'A4') return sp.orient === 'portrait' ? { w: 210, h: 297, pw: 794, ph: 1123 } : { w: 297, h: 210, pw: 1123, ph: 794 };
        return sp.orient === 'portrait' ? { w: 148, h: 210, pw: 559, ph: 794 } : { w: 210, h: 148, pw: 794, ph: 559 };
    };
    // mode: print (in), pdf (dựng ảnh -> PDF), doc (Word)
    function gpBuildHtml(mode, st, cv, pl, lyDo, daNghi, kho, noiOpt) {
        const sp = gpParseKho(kho), A4 = sp.paper === 'A4', isPort = sp.orient === 'portrait', px = gpPx(kho);
        const fsBody = A4 ? '13pt' : '11.5pt';
        const marCss = A4 ? '20mm 15mm 20mm 30mm' : '10mm 12.5mm 12mm 20mm';
        const marWord = A4 ? '2cm 1.5cm 2cm 3cm' : '1cm 1.25cm 1.2cm 2cm';
        const szWord = A4 ? (isPort ? '21cm 29.7cm' : '29.7cm 21cm') : (isPort ? '14.8cm 21cm' : '21cm 14.8cm');
        const base = `* { box-sizing: border-box; }
html, body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
body { font-family: "Times New Roman", Times, serif; font-size: ${fsBody}; line-height: 1.38; color: #000; margin: 0; }
table { page-break-inside: avoid; }`;
        const title = `Đơn xin nghỉ phép - ${esc(st.ten)}`, body = gpForm(st, cv, pl, lyDo, daNghi, sp, noiOpt);
        if (mode === 'doc') {
            return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><title>${title}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>@page Section1 { size: ${szWord}; mso-page-orientation: ${sp.orient}; margin: ${marWord}; } div.Section1 { page: Section1; }\n${base}</style></head><body><div class="Section1">${body}</div></body></html>`;
        }
        const mode_css = mode === 'pdf' ? `html, body { background:#fff; } body { width: ${px.pw}px; padding: ${marCss}; }` : `@page { size: ${sp.paper} ${sp.orient}; margin: ${marCss}; }`;
        return `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${title}</title><style>\n${mode_css}\n${base}</style></head><body>${body}</body></html>`;
    }
    function gpPrint(html, win, sp, fname, titleTxt) {
        if (typeof window.ndOpenSmartPrint === 'function') {
            window.ndOpenSmartPrint(html, {
                orient: (sp && sp.orient) || 'landscape',
                paper: (sp && sp.paper) || 'A5',
                marginCss: (sp && sp.paper === 'A4') ? '20mm 15mm 20mm 30mm' : '10mm 12.5mm 12mm 20mm',
                pageNumbers: false,
                title: titleTxt || 'Đơn xin nghỉ phép',
                fileName: fname || 'Don_xin_nghi_phep.docx',
                preWin: win,
            });
            return;
        }
        if (win && !win.closed) { win.document.open(); win.document.write(html); win.document.close(); return; }
        const f = document.createElement('iframe');
        f.style.cssText = 'position:fixed; right:0; bottom:0; width:1px; height:1px; border:0; opacity:0;';
        document.body.appendChild(f);
        const d = f.contentWindow.document; d.open(); d.write(html); d.close();
        setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 400);
    }
    const gpFile = (st, ext) => 'Don_xin_nghi_phep_' + trucNorm(st.ten).replace(/\s+/g, '_') + '_' + gpTodayIso().replace(/-/g, '') + '.' + ext;
    function gpDownload(blob, name) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    async function gpMakePdf(html, kho, name) {
        if (!window.html2canvas || !window.jspdf) throw new Error('Chưa tải được thư viện tạo PDF (cần kết nối mạng). Thử lại hoặc dùng "In" rồi chọn Lưu thành PDF.');
        const sp = gpParseKho(kho), px = gpPx(kho), SC = 3;
        const f = document.createElement('iframe');
        f.style.cssText = `position:fixed; left:-10000px; top:0; width:${px.pw}px; height:${px.ph}px; border:0; background:#fff;`;
        document.body.appendChild(f);
        try {
            const d = f.contentWindow.document; d.open(); d.write(html); d.close();
            await new Promise(r => setTimeout(r, 400));
            const full = Math.max(d.body.scrollHeight, px.ph);
            f.style.height = full + 'px';
            const cv = await html2canvas(d.body, { scale: SC, backgroundColor: '#fff', width: px.pw, height: full, windowWidth: px.pw, windowHeight: full });
            const pdf = new window.jspdf.jsPDF({ orientation: sp.orient, unit: 'mm', format: sp.paper === 'A4' ? 'a4' : 'a5' });
            const pageH = px.ph * SC, pages = Math.max(1, Math.ceil(cv.height / pageH - 0.02));
            for (let p = 0; p < pages; p++) {
                const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(pageH, cv.height - p * pageH);
                part.getContext('2d').drawImage(cv, 0, p * pageH, cv.width, part.height, 0, 0, cv.width, part.height);
                if (p) pdf.addPage();
                pdf.addImage(part.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, px.w, px.w * part.height / part.width);
            }
            pdf.save(name);
        } finally { f.remove(); }
    }
    async function gpOutput(mode, st, cv, pl, lyDo, daNghi, win, noiOpt) {
        const kho = $('gpKho').value, sp = gpParseKho(kho);
        if (mode === 'print') return gpPrint(gpBuildHtml('print', st, cv, pl, lyDo, daNghi, kho, noiOpt), win, sp, gpFile(st, 'docx'), `Đơn xin nghỉ phép - ${st.ten}`);
        if (mode === 'doc') {
            const h = gpBuildHtml('doc', st, cv, pl, lyDo, daNghi, kho, noiOpt);
            if (typeof window.downloadHtmlAsDocx === 'function') {
                return window.downloadHtmlAsDocx(h, gpFile(st, 'docx'), { landscape: sp.orient === 'landscape', paper: sp.paper, pageNumbers: false });
            }
            throw new Error('Trình xuất Word (.docx) chưa sẵn sàng, vui lòng tải lại trang.');
        }
        return gpMakePdf(gpBuildHtml('pdf', st, cv, pl, lyDo, daNghi, kho, noiOpt), kho, gpFile(st, 'pdf'));
    }
    const gpOutTxt = { print: 'đang mở bản in…', pdf: 'đã tải file PDF.', doc: 'đã tải file Word.' };
    async function gpGo(mode) {
        if (gpBusy) return;
        const msg = $('gpMsg'), say = (t, ok) => { msg.style.color = ok ? '#16a34a' : '#dc2626'; msg.textContent = t; };
        const st = gpCur(), pl = gpPlan(), lyDo = $('gpLyDoText').value.trim(), cv = $('gpCvText').value.trim(), noi = (($('gpNoi') && $('gpNoi').value) || '').trim();
        if (!st) return say('⚠️ Chọn nhân viên.', false);
        const gpEditRec = gpEditId && !gpEditPend ? (gpDn[st.nhom] || []).find(x => x.id === gpEditId) : null;
        if (gpEditRec && dnEditLocked(gpEditRec)) return say(DN_LOCK_MSG, false);
        if (gpEditRec && gpEditRec.duyet && !gpDirect(st.nhom) && pl.ranges && pl.ranges.some(r => r.tu <= gpTodayIso())) {
            return say('⚠️ Phép Bác sĩ đã duyệt chỉ được chỉnh sửa khi ngày bắt đầu chưa tới (từ ngày mai trở đi).', false);
        }
        if (gpEditId && gpChgLeft(st) <= 0) return say(gpChgMsg(st), false);
        if (pl.err) return say('⚠️ ' + pl.err, false);
        if (!pl.total) return say('⚠️ Các đợt này toàn T7 / CN / lễ, không có ngày nghỉ phép nào.', false);
        if (!cv) return say('⚠️ Nhập hoặc chọn chức vụ.', false);
        if (!lyDo) return say('⚠️ Nhập hoặc chọn lý do nghỉ phép.', false);
        // (không chặn theo quyền xếp lịch ở máy khách: mọi tài khoản được lập giấy phép; máy chủ báo lỗi nếu không cho ghi)
        const nk = trucNorm(st.ten);
        const trung = (gpDn[st.nhom] || []).filter(x => x.id !== gpEditId && trucNorm(x.ten) === nk && pl.ranges.some(r => x.tu <= r.den && x.den >= r.tu));
        if (trung.length && !confirm(`${st.ten} đã có lịch dài ngày trùng các khoảng này:\n` + trung.map(x => `• ${x.ma}: ${xlDmy(x.tu)} → ${xlDmy(x.den)}`).join('\n') + '\n\nVẫn lưu thêm và xuất?')) return;
        try {
            const pc = await gpPhepCalc(st, pl);
            if (pc && pc.over && !confirm(`${st.ten}: đợt nghỉ này vượt số phép hiện có.\n\n` + pc.years.map(y => y.text).join('\n') + '\n\nVẫn lưu và xuất?')) return;
        } catch (e) {}
        if ($('gpAutoNghi').checked) { say('⏳ Đang lấy số ngày đã nghỉ trong năm…', true); await gpFillPrior(); }
        const daNghi = $('gpDaNghi').value === '' ? '' : +$('gpDaNghi').value;
        let win = null; if (mode === 'print') { try { win = window.open('', '_blank'); } catch (e) { win = null; } }   // mở sẵn khi bấm để không bị chặn popup
        gpBusy = true; const btns = ['gpGo', 'gpPdf', 'gpDoc'].map($), old = btns.map(b => b.textContent); btns.forEach(b => b.disabled = true);
        // Tài khoản thường (hoặc sửa đơn chờ): gửi ĐƠN CHỜ DUYỆT, chưa vào chấm công / xếp trực. Admin lập mới: duyệt luôn.
        const asPend = gpEditPend || (!gpEditId && !gpDirect(st.nhom));
        if (asPend && !gpPendOk) { gpBusy = false; btns.forEach((b, i) => { b.disabled = false; b.textContent = old[i]; }); if (win && !win.closed) win.close(); return say('⚠️ Máy chủ chưa cập nhật chức năng duyệt phép (thiếu DuyetPhep.gs). Liên hệ Admin.', false); }
        const dNow = new Date(), dyKeep = gpEditId && !gpEditPend ? (dnDuyet[gpEditId] || null) : (!gpEditId && !asPend ? { by: loggedUser || 'admin', at: p2(dNow.getDate()) + '/' + p2(dNow.getMonth() + 1) + '/' + dNow.getFullYear() } : null);   // Admin sửa đợt đã duyệt: giữ dấu; Admin lập mới: tự duyệt
        const segs = pl.ranges.flatMap(r => r.segs); let err = '', done = 0, first = true;
        try {
            if (asPend) {
                say('⏳ Đang gửi đơn chờ duyệt…', true);
                const r = await apiFetch('POST', 'pc', { op: 'save', grp: gpEditPend ? gpEditId : '', nhom: st.nhom, ten: st.ten, segs: JSON.stringify(segs.map(g => ({ ma: g.ma, tu: g.tu, den: g.den }))), ghichu: lyDo, noi_nghi: noi, user: loggedUser || '', token: loggedToken || '' });
                if (!r || !r.success) err = (r && r.message) || 'Gửi đơn thất bại.'; else { done = segs.length; gpPend = r.list || gpPend; }
            } else for (let i = 0; i < segs.length; i++) {
                say(`⏳ Đang lưu ${i + 1}/${segs.length}…`, true);
                const g = segs[i];
                const r = await apiFetch('POST', 'xl_dn_save', { id: first ? gpEditId : '', ref_id: first ? '' : gpEditId, nhom: st.nhom, ten: st.ten, ma: g.ma, tu: g.tu, den: g.den, ghichu: dnMark(lyDo, dyKeep), noi_nghi: noi, user: loggedUser || '', token: loggedToken || '' });
                first = false;
                if (!r || !r.success) { err = (r && r.message) || 'Lưu thất bại.'; break; }
                done++;
                gpDn[st.nhom] = r.daiNgay || gpDn[st.nhom];
                if (st.nhom === xl.nhom) xl.daiNgay = r.daiNgay || xl.daiNgay;
            }
        } catch (ex) { err = ex.message || 'Lỗi kết nối.'; }
        if (done && !asPend) gpAfterChange(st.nhom, pl.tu, pl.den);
        if (err) {
            gpBusy = false; btns.forEach((b, i) => { b.disabled = false; b.textContent = old[i]; });
            if (win && !win.closed) win.close();
            if (done) gpRenderList();
            return say(`⚠️ ${done ? `Mới lưu được ${done}/${segs.length} đoạn, xem lại danh sách bên dưới. ` : ''}${err} (chưa xuất file)`, false);
        }
        try { window.dispatchEvent(new CustomEvent('gp:saved', { detail: { ten: st.ten, pending: !!asPend, total: pl.total, ranges: pl.ranges.map(r => ({ tu: r.tu, den: r.den })) } })); } catch (e) {}   // báo cho popup: ai làm giấy cho ai
        if (asPend && typeof window.ntfRefreshAll === 'function') window.ntfRefreshAll();
        let outErr = '';
        try { await gpOutput(mode, st, cv, pl, lyDo, daNghi, win, noi); } catch (ex) { outErr = ex.message || 'Xuất file lỗi.'; }
        gpBusy = false; btns.forEach((b, i) => { b.disabled = false; b.textContent = old[i]; });
        const upd = !!gpEditId;
        if (upd) gpChgAdd(st);
        if (outErr) { say(`✅ Đã ${asPend ? 'gửi đơn' : 'lưu'} ${gpNum(pl.total)} ngày phép nhưng ⚠️ ${outErr}`, false); gpRenderList(); return; }
        gpResetForm();
        say(asPend ? `✅ Đã gửi đơn ${gpNum(pl.total)} ngày phép của ${st.ten} — CHỜ DUYỆT (chưa vào chấm công / xếp trực), ${gpOutTxt[mode]}` : `✅ Đã ${upd ? 'cập nhật' : 'ghi'} ${gpNum(pl.total)} ngày phép của ${st.ten} vào Lịch dài ngày & Chấm công, ${gpOutTxt[mode]}`, true);
    }
    // ----- Hiển thị lịch nghỉ phép cho người xếp lịch (Xếp lịch + Lịch trực) -----
    const gpHalfTxt = x => x.ma === gpCode('PS') ? ' (sáng)' : x.ma === gpCode('PC') ? ' (chiều)' : '';
    const gpLeaveLine = (x, fmtD) => `<div>🏖️ <b>${esc(x.ten)}</b> · ${x.tu === x.den ? fmtD(x.tu) : (fmtD(x.tu) + ' → ' + fmtD(x.den))}${gpHalfTxt(x)} · ${gpNum(gpCountRec(x))} ngày</div>`;
    function renderPhepBox(from, to, ext) {
        const el = $('xlPhepBox'); if (!el) return;
        const a = (ext && ext.pre && ext.pre.length) ? ext.pre[0].iso : (xl.thang + '-' + p2(from));
        const b = (ext && ext.post && ext.post.length) ? ext.post[ext.post.length - 1].iso : (xl.thang + '-' + p2(to));
        const list = collectDnPoolForExt(ext).filter(x => x.tu <= b && x.den >= a && xlSpecInfo(x.ma).kind === 'P').sort((p, q) => p.tu.localeCompare(q.tu));
        const fmt = iso => xlDm(iso), per = (from === 1 && to === xl.days) ? 'trong tháng' : 'trong tuần';
        el.innerHTML = list.length ? `<div class="xl-phep-box"><b class="t">🏖️ Lịch nghỉ phép ${per} (${list.length}) — người xếp lịch lưu ý, các ngày này đã được ghi P trong lưới</b>${list.map(x => gpLeaveLine(x, fmt)).join('')}</div>` : '';
    }
    // dùng cho Lịch trực (tuần / tháng): tách riêng khung "Lịch nghỉ phép" và khung "Lịch dài ngày" khác
    window.ltDnBoxes = (list, fmtD, per) => {
        const isP = x => xlSpecInfo(x.ma).kind === 'P', leave = list.filter(isP), other = list.filter(x => !isP(x));
        let h = '';
        if (leave.length) h += `<div class="lt-dn-box" style="background:#fff7ed; border-color:#fed7aa; color:#7c2d12;"><b class="t" style="color:#c2410c;">🏖️ Lịch nghỉ phép ${per}(${leave.length})</b>` + leave.map(x => gpLeaveLine(x, fmtD)).join('') + '</div>';
        if (other.length) h += `<div class="lt-dn-box"><b class="t">📋 Lịch dài ngày ${per}(Tăng cường · Hậu sản · Đi học · …)</b>` + other.map(x => {
            const sp = xlSpecInfo(x.ma);
            return `<div><span class="lt-dn-tag xl-lt-${sp.kind}">${sp.icon} ${esc(x.ma)}</span><b>${esc(x.ten)}</b> · ${esc(sp.label)} (${fmtD(x.tu)} → ${fmtD(x.den)})${x.ghichu ? ' · <span style="opacity:.85">' + esc(x.ghichu) + '</span>' : ''}</div>`;
        }).join('') + '</div>';
        return h;
    };
    // ----- Sự kiện -----
    $('btnGiayPhep')?.addEventListener('click', e => { e.preventDefault(); gpOpen(); });
    $('gpClose')?.addEventListener('click', () => { $('gpModal').style.display = 'none'; });
    $('gpGo')?.addEventListener('click', () => gpGo('print'));
    $('gpPdf')?.addEventListener('click', () => gpGo('pdf'));
    $('gpDoc')?.addEventListener('click', () => gpGo('doc'));
    $('gpTen')?.addEventListener('change', () => { if (gpEditId) gpResetForm(); gpSetCv(gpCur()); gpRefresh(); gpRenderList(); });
    $('gpCv')?.addEventListener('change', function () { if (this.value === '__other') { $('gpCvText').value = ''; $('gpCvText').focus(); } else $('gpCvText').value = this.value; });
    $('gpAutoNghi')?.addEventListener('change', gpRefresh);
    $('gpDaNghi')?.addEventListener('input', () => { $('gpAutoNghi').checked = false; });   // sửa tay -> tắt tự động
    $('gpCaTuan')?.addEventListener('change', gpRefresh);
    $('gpAddRange')?.addEventListener('click', () => {
        const last = gpRanges[gpRanges.length - 1];
        let t = gpTodayIso(); if (last && last.den) { const d = new Date(last.den + 'T00:00:00'); d.setDate(d.getDate() + 1); t = gpIsoOf(d); }
        gpRanges.push({ tu: t, den: t, buoi: 'full' }); gpRenderRanges(); gpRefresh();
    });
    $('gpRanges')?.addEventListener('click', e => {
        const rm = e.target.closest('.gp-rm'); if (!rm) return;
        gpRanges.splice(+rm.closest('.gp-rg').dataset.i, 1); gpRenderRanges(); gpRefresh();
    });
    $('gpRanges')?.addEventListener('change', e => {
        const el = e.target, row = el.closest('.gp-rg'); if (!row || !el.dataset.f) return;
        const r = gpRanges[+row.dataset.i], f = el.dataset.f; r[f] = el.value;
        if (f === 'tu' && (!r.den || r.den < r.tu)) { r.den = r.tu; row.querySelector('[data-f=den]').value = r.den; }
        const bs = row.querySelector('[data-f=buoi]'); bs.disabled = r.tu !== r.den; if (bs.disabled) { r.buoi = 'full'; bs.value = 'full'; }
        gpRefresh();
    });
    $('gpLyDo')?.addEventListener('change', function () {
        if (this.value === '__other') { $('gpLyDoText').value = ''; $('gpLyDoText').focus(); }
        else if (this.value) $('gpLyDoText').value = this.value;
    });
    $('gpCancelEdit')?.addEventListener('click', () => { gpResetForm(); $('gpMsg').textContent = ''; });
    // Danh sách các đợt đã lưu: in / PDF / Word lại các đợt được tích; sửa; xóa
    $('gpListBar')?.addEventListener('click', async e => {
        const b = e.target.closest('button[data-out]'); if (!b || gpBusy) return;
        const st = gpCur(), msg = $('gpMsg'), say = (t, ok) => { msg.style.color = ok ? '#16a34a' : '#dc2626'; msg.textContent = t; };
        const ids = [...$('gpList').querySelectorAll('.gp-sel:checked')].map(x => x.dataset.id);
        const recs = ids.map(gpFindRec).filter(Boolean).sort((p, q) => p.tu.localeCompare(q.tu));
        if (!recs.length) return say('⚠️ Tích chọn ít nhất 1 đợt trong danh sách.', false);
        const ranges = recs.flatMap(gpRecRanges);
        const pl = { ranges, total: ranges.reduce((t, r) => t + r.total, 0), tu: ranges[0].tu, den: ranges[ranges.length - 1].den };
        const lyDo = [...new Set(recs.map(x => (x.ghichu || '').trim()).filter(Boolean))].join('; ');
        const noi = [...new Set(recs.map(x => (x.noi || '').trim()).filter(Boolean))].join('; ') || (($('gpNoi') && $('gpNoi').value) || '').trim();
        const cv = $('gpCvText').value.trim() || gpCvFor(st);
        const mode = b.dataset.out;
        const daNghi = $('gpAutoNghi').checked ? await gpPriorAsync(st, pl.tu) : ($('gpDaNghi').value === '' ? '' : +$('gpDaNghi').value);
        let win = null; if (mode === 'print') { try { win = window.open('', '_blank'); } catch (er) { win = null; } }
        try { await gpOutput(mode, st, cv, pl, lyDo, daNghi, win, noi); say('✅ ' + gpOutTxt[mode][0].toUpperCase() + gpOutTxt[mode].slice(1), true); } catch (ex) { say('⚠️ ' + ex.message, false); }
    });
    $('gpList')?.addEventListener('click', async e => {
        const btn = e.target.closest('button[data-id]'); if (!btn || gpBusy) return;
        const st = gpCur(), rec = st && gpFindRec(btn.dataset.id); if (!rec) return;
        const msg = $('gpMsg'), say = (t, ok) => { msg.style.color = ok ? '#16a34a' : '#dc2626'; msg.textContent = t; };
        if (btn.classList.contains('gp-ap')) { await gpDuyetPend(rec, say); return; }
        if (btn.classList.contains('gp-rj')) { await gpTuChoi(rec, say); return; }
        if (btn.classList.contains('gp-ed')) {
            if (dnEditLocked(rec)) return say(DN_LOCK_MSG, false);
            if (gpChgLeft(st) <= 0) return say(gpChgMsg(st), false);
            gpStartEdit(rec); say('✏️ Đang sửa 1 đợt — chỉnh xong bấm "Cập nhật & …".', true); return;
        }
        if (dnDelLocked(rec)) return say(DN_LOCK_MSG, false);
        if (gpChgLeft(st) <= 0) return say(gpChgMsg(st), false);
        if (btn.classList.contains('gp-dl') && rec.pending) {   // xóa đơn chờ duyệt / bị từ chối
            if (!confirm(`Xóa đơn xin nghỉ phép ${xlDmy(rec.tu)} → ${xlDmy(rec.den)} của ${st.ten}?`)) return;
            gpBusy = true; say('⏳ Đang xóa đơn…', true);
            let r = null; try { r = await apiFetch('POST', 'pc', { op: 'del', grp: rec.grp, user: loggedUser || '', token: loggedToken || '' }); } catch (ex) { r = { success: false, message: ex.message }; }
            gpBusy = false;
            if (r && r.success) { gpChgAdd(st); gpPend = r.list || gpPend; if (gpEditId === rec.id) gpResetForm(); gpRenderList(); if (typeof window.ntfRefreshAll === 'function') window.ntfRefreshAll(); say('✅ ' + r.message, true); }
            else say('⚠️ ' + ((r && r.message) || 'Xóa thất bại.'), false);
            return;
        }
        if (btn.classList.contains('gp-dl')) {
            if (!confirm(`Xóa đợt phép ${xlDmy(rec.tu)} → ${xlDmy(rec.den)} của ${st.ten}? Lịch dài ngày và chấm công của các ngày này cũng bị xóa.` + (gpIsAdm() ? '' : `\n\n(Còn ${gpChgLeft(st)}/${GP_MAX_CHANGE} lần sửa/xóa cho người này trong tuần này)`))) return;
            gpBusy = true; btn.disabled = true; btn.textContent = '⏳';
            let r = null; try { r = await apiFetch('POST', 'xl_dn_del', { id: rec.id, nhom: st.nhom, user: loggedUser || '', token: loggedToken || '' }); } catch (ex) { r = { success: false, message: ex.message }; }
            gpBusy = false;
            if (r && r.success) {
                gpChgAdd(st);
                gpDn[st.nhom] = r.daiNgay || gpDn[st.nhom].filter(x => x.id !== rec.id);
                if (st.nhom === xl.nhom) xl.daiNgay = gpDn[st.nhom];
                if (gpEditId === rec.id) gpResetForm();
                gpAfterChange(st.nhom, rec.tu, rec.den); gpRefresh(); gpRenderList();
                say('✅ ' + (r.message || 'Đã xóa.'), true);
            } else { say('⚠️ ' + ((r && r.message) || 'Xóa thất bại.'), false); gpRenderList(); }
        }
    });

    // ----- Bấm vào danh sách nghỉ phép toàn khoa: chọn đúng người rồi sửa / xóa (dùng lại logic + giới hạn 3 lần/tuần của danh sách đợt phép) -----
    function gpSelectPerson(ten) {
        const k = trucNorm(ten), idx = gpStaff.findIndex(s => trucNorm(s.ten) === k); if (idx < 0) return false;
        if (+$('gpTen').value !== idx) { $('gpTen').value = String(idx); if ($('gpNoi')) $('gpNoi').value = ''; if (gpEditId) gpResetForm(); gpSetCv(gpCur()); gpRefresh(); gpRenderList(); }
        return true;
    }
    async function gpDuyetPend(rec, say) {   // Admin duyệt: đơn chờ -> ghi vào Lịch dài ngày + chấm công + xếp trực
        if (!rec.canDuyet) return say('⚠️ Bạn không có quyền duyệt đơn này (ĐD/Hộ lý: Admin, TK hoặc PTĐD).', false);
        if (!rec.pending) return say('Đợt phép này đã vào lịch rồi.', true);
        if (gpBusy) return; gpBusy = true; say('⏳ Đang duyệt và đưa vào chấm công / xếp trực…', true);
        let r = null; try { r = await apiFetch('POST', 'pc', { op: 'duyet', grp: rec.grp, user: loggedUser || '', token: loggedToken || '' }); } catch (ex) { r = { success: false, message: ex.message }; }
        gpBusy = false;
        if (r && r.list) gpPend = r.list;
        if (r && r.daiNgay) { gpDn[rec.nhom] = r.daiNgay; if (rec.nhom === xl.nhom) xl.daiNgay = r.daiNgay; gpAfterChange(rec.nhom, rec.tu, rec.den); }
        gpRenderList();
        if (typeof window.ntfRefreshAll === 'function') window.ntfRefreshAll();
        if (r && r.success) {
            if (loadedDay && loadedDay >= rec.tu && loadedDay <= rec.den && typeof loadDay === 'function') loadDay(loadedDay);
            if (typeof window.refreshInbox === 'function') window.refreshInbox();
            say(`✅ ${r.message || ('Đã duyệt phép của ' + rec.ten + ' (' + xlDmy(rec.tu) + ' → ' + xlDmy(rec.den) + ').')}`, true);
        }
        else say('⚠️ ' + ((r && r.message) || 'Không duyệt được.'), false);
    }
    async function gpTuChoi(rec, say) {   // Admin từ chối: đơn giữ lại kèm lý do, KHÔNG vào lịch
        if (!rec.canDuyet) return say('⚠️ Bạn không có quyền từ chối đơn này (ĐD/Hộ lý: Admin, TK hoặc PTĐD).', false);
        if (!rec.pending) return say('⚠️ Đợt phép này đã vào lịch; muốn bỏ thì xóa đợt phép.', false);
        const lyDo = prompt(`Từ chối phép của ${rec.ten} (${xlDmy(rec.tu)} → ${xlDmy(rec.den)}).\nLý do từ chối (có thể bỏ trống):`, rec.lyDoTC || '');
        if (lyDo === null) return;
        if (gpBusy) return; gpBusy = true; say('⏳ Đang từ chối…', true);
        let r = null; try { r = await apiFetch('POST', 'pc', { op: 'tuchoi', grp: rec.grp, lydo: lyDo.trim(), user: loggedUser || '', token: loggedToken || '' }); } catch (ex) { r = { success: false, message: ex.message }; }
        gpBusy = false;
        if (r && r.list) gpPend = r.list;
        gpRenderList();
        if (typeof window.ntfRefreshAll === 'function') window.ntfRefreshAll();
        if (r && r.success) say(`❌ Đã từ chối phép của ${rec.ten}. Đơn không vào chấm công / xếp trực.`, true);
        else say('⚠️ ' + ((r && r.message) || 'Không từ chối được.'), false);
    }
    $('gpUpcoming')?.addEventListener('click', async e => {
        if (gpBusy) return;
        const row = e.target.closest('[data-uid]'); if (!row) return;
        const msg = $('gpMsg'), say = (t, ok) => { msg.style.color = ok ? '#16a34a' : '#dc2626'; msg.textContent = t; };
        const rec = gpFindRec(row.dataset.uid); if (!rec) return;
        const a0 = e.target.closest('button[data-act]')?.dataset.act;   // duyệt / từ chối không cần người đó nằm trong danh sách được xếp
        if (a0 === 'ap') { await gpDuyetPend(rec, say); return; }
        if (a0 === 'rj') { await gpTuChoi(rec, say); return; }
        if (!gpSelectPerson(rec.ten)) return say('⚠️ Bạn không có quyền sửa / xóa giấy phép của người này.', false);
        const btn = e.target.closest('button[data-act]');
        if (!btn) { say(`Đã chọn ${rec.ten}.`, true); return; }
        if (btn.dataset.act === 'ap') { await gpDuyetPend(rec, say); return; }
        if (btn.dataset.act === 'rj') { await gpTuChoi(rec, say); return; }
        if (btn.dataset.act === 'ed' && dnEditLocked(rec)) return say(DN_LOCK_MSG, false);
        if (btn.dataset.act === 'dl' && dnDelLocked(rec)) return say(DN_LOCK_MSG, false);
        if (btn.dataset.act === 'pr') {   // in đơn của đúng đợt phép này (không tính vào giới hạn sửa/xóa)
            const st = gpCur(), mode = 'print';
            const rgs = gpRecRanges(rec);
            const pl = { ranges: rgs, total: rgs.reduce((s, r) => s + r.total, 0), tu: rgs[0].tu, den: rgs[rgs.length - 1].den };
            const lyDo = (rec.ghichu || '').trim(), noi = (rec.noi || '').trim() || (($('gpNoi') && $('gpNoi').value) || '').trim(), cv = $('gpCvText').value.trim() || gpCvFor(st);
            let win = null; try { win = window.open('', '_blank'); } catch (er) { win = null; }   // mở sẵn khi bấm để không bị chặn popup
            say('⏳ Đang chuẩn bị bản in…', true);
            try {
                const daNghi = $('gpAutoNghi').checked ? await gpPriorAsync(st, pl.tu) : ($('gpDaNghi').value === '' ? '' : +$('gpDaNghi').value);
                await gpOutput(mode, st, cv, pl, lyDo, daNghi, win, noi); say(`✅ Đã mở bản in đơn của ${st.ten}.`, true);
            } catch (ex) { if (win && !win.closed) win.close(); say('⚠️ ' + (ex.message || 'Không in được.'), false); }
            return;
        }
        const target = [...$('gpList').querySelectorAll(btn.dataset.act === 'ed' ? 'button.gp-ed' : 'button.gp-dl')].find(b => b.dataset.id === rec.id);
        if (!target) return say('⚠️ Không tìm thấy đợt phép này trong danh sách của người đó.', false);
        if (btn.dataset.act === 'ed') { const box = $('gpModal').querySelector('.print-modal'); if (box) box.scrollTo({ top: 0, behavior: 'smooth' }); }
        target.click();
    });

    // ----- Màn hình Admin (tab "Nghỉ phép"): danh sách ĐẦY ĐỦ nhân viên nghỉ phép: đã vào lịch + chờ duyệt + bị từ chối -----
    let admCd = {};
    const admPhepSay = (t, ok) => { const m = $('admPhepMsg'); if (m) { m.style.color = ok ? '#16a34a' : '#dc2626'; m.textContent = t; } };
    function admPhepRender() {
        const box = $('admPhepList'); if (!box) return;
        const today = gpTodayIso(), yr = String(new Date().getFullYear()), mode = $('admPhepRange').value, q = trucNorm($('admPhepQ').value || ''), g = $('admPhepGrp').value, sSel = $('admPhepSt').value;
        const all = [];
        ['BS', 'DD'].forEach(n => (gpDn[n] || []).forEach(x => { if (x && x.ten && x.den && gpIsLeave(x)) all.push(Object.assign({}, x, { nhom: n })); }));
        gpPendGroups().forEach(x => all.push(x));
        const stOf = x => x.pending ? x.st : 'duyet';
        const inRange = x => mode === 'up' ? x.den >= today : mode === 'year' ? (x.tu <= yr + '-12-31' && x.den >= yr + '-01-01') : true;
        const rows = all.filter(x => inRange(x) && (!g || x.nhom === g) && (!sSel || stOf(x) === sSel) && (!q || trucNorm(x.ten).includes(q)))
            .sort((a, b) => mode === 'all' ? b.tu.localeCompare(a.tu) : a.tu.localeCompare(b.tu) || String(a.ten).localeCompare(String(b.ten), 'vi'));
        const nowOff = all.filter(x => !x.pending && x.tu <= today && x.den >= today).length, soon = all.filter(x => !x.pending && x.tu > today).length;
        const cho = all.filter(x => x.pending && x.st === 'cho').length, tc = all.filter(x => x.pending && x.st === 'tuchoi').length;
        const chip = (txt, bg, fg) => `<span style="background:${bg}; color:${fg}; padding:3px 9px; border-radius:999px;">${txt}</span>`;
        $('admPhepSum').innerHTML = chip(`🏖️ Đang nghỉ hôm nay: ${nowOff}`, '#ffedd5', '#9a3412') + chip(`📅 Sắp nghỉ: ${soon}`, '#e0f2fe', '#075985') + chip(`⏳ Chờ duyệt: ${cho}`, '#fef9c3', '#854d0e') + chip(`❌ Bị từ chối: ${tc}`, '#fee2e2', '#991b1b');
        if (!rows.length) { box.innerHTML = '<div style="padding:14px; text-align:center; color:#64748b; font-size:.8rem;">Không có đợt nghỉ phép nào theo bộ lọc này.</div>'; return; }
        const th = 'position:sticky; top:0; background:#1e40af; color:#fff; padding:6px 8px; text-align:left; font-size:.72rem; white-space:nowrap;';
        box.innerHTML = `<table style="width:100%; border-collapse:collapse; font-size:.76rem;"><thead><tr><th style="${th}">#</th><th style="${th}">Họ và tên</th><th style="${th}">Nhóm / chức danh</th><th style="${th}">Từ ngày → Đến ngày</th><th style="${th}">Số ngày</th><th style="${th}">Trạng thái</th><th style="${th}">Lý do</th><th style="${th}"></th></tr></thead><tbody>` + rows.map((x, i) => {
            const cd = admCd[x.nhom + '|' + trucNorm(x.ten)] || (x.nhom === 'BS' ? 'Bác sĩ' : 'Điều dưỡng'), dang = !x.pending && x.tu <= today && x.den >= today;
            const stTxt = x.pending ? (x.st === 'tuchoi' ? `<b style="color:#dc2626;">❌ Bị từ chối</b>${x.lyDoTC ? '<div style="color:#64748b;">' + esc(x.lyDoTC) + '</div>' : ''}` : '<b style="color:#a16207;">⏳ Chờ duyệt</b>')
                : (x.duyet ? `<b style="color:#15803d;">✅ Đã duyệt</b><div style="color:#64748b;">${esc(x.duyet.by)}, ${esc(x.duyet.at)}</div>` : '<b style="color:#0e7490;">Đã vào lịch</b>') + (dang ? '<div style="color:#c2410c; font-weight:700;">đang nghỉ</div>' : '');
            const act = x.pending && x.canDuyet ? `<button type="button" data-act="ap" data-id="${esc(x.id)}" title="Duyệt: đưa vào chấm công / xếp trực" style="cursor:pointer;">✅</button>${x.st === 'tuchoi' ? '' : ` <button type="button" data-act="rj" data-id="${esc(x.id)}" title="Từ chối" style="cursor:pointer;">❌</button>`}` : '';
            return `<tr style="border-top:1px solid #e2e8f0; ${x.pending && x.st === 'cho' ? 'background:#fefce8;' : (dang ? 'background:#fff7ed;' : '')}"><td style="padding:5px 8px; color:#64748b;">${i + 1}</td><td style="padding:5px 8px;"><b>${esc(x.ten)}</b></td><td style="padding:5px 8px;">${esc(cd)}</td><td style="padding:5px 8px; white-space:nowrap;"><b>${xlDmy(x.tu)} → ${xlDmy(x.den)}</b></td><td style="padding:5px 8px;">${gpNum(gpCountAny(x))}${!x.segs && [gpCode('PS'), gpCode('PC')].includes(x.ma) ? (x.ma === gpCode('PS') ? ' (sáng)' : ' (chiều)') : ''}</td><td style="padding:5px 8px;">${stTxt}</td><td style="padding:5px 8px; color:#334155;">${esc(x.ghichu || '')}</td><td style="padding:5px 8px; white-space:nowrap;">${act}</td></tr>`;
        }).join('') + '</tbody></table>';
    }
    window.admPhepLoad = async function () {
        const box = $('admPhepList'); if (!box) return;
        box.innerHTML = '<div style="padding:14px; text-align:center; color:#64748b;">⏳ Đang tải danh sách nghỉ phép…</div>'; admPhepSay('', true);
        const res = await Promise.all(['BS', 'DD'].map(n => apiFetch('POST', 'xl_get', { thang: curMonth(), nhom: n, user: loggedUser || '', token: loggedToken || '' }).catch(() => null).then(r => ({ n, r }))));
        gpDn = { BS: [], DD: [] }; admCd = {};
        res.forEach(({ n, r }) => { if (r && r.success) { gpDn[n] = r.daiNgay || []; (r.staff || []).forEach(s => { admCd[n + '|' + trucNorm(s.ten)] = s.cd || ''; }); } });
        if (res.every(({ r }) => !r || !r.success)) { box.innerHTML = '<div style="padding:14px; text-align:center; color:#dc2626;">⚠️ Không tải được dữ liệu. Kiểm tra kết nối / đăng nhập.</div>'; return; }
        await gpPendLoad();
        if (!gpPendOk) admPhepSay('⚠️ Máy chủ chưa có DuyetPhep.gs nên chưa hiện được đơn chờ duyệt.', false);
        admPhepRender();
    };
    ['admPhepQ'].forEach(id => $(id)?.addEventListener('input', admPhepRender));
    ['admPhepRange', 'admPhepGrp', 'admPhepSt'].forEach(id => $(id)?.addEventListener('change', admPhepRender));
    $('admPhepReload')?.addEventListener('click', () => window.admPhepLoad());
    $('admPhepList')?.addEventListener('click', async e => {
        const b = e.target.closest('button[data-act]'); if (!b || gpBusy) return;
        const rec = gpFindRec(b.dataset.id); if (!rec) return;
        if (b.dataset.act === 'ap') await gpDuyetPend(rec, admPhepSay); else if (b.dataset.act === 'rj') await gpTuChoi(rec, admPhepSay);
        admPhepRender();
    });

    // ----- Nút đăng nhập trong màn Xếp lịch & đồng bộ sau khi đăng nhập / đăng xuất -----
    function syncXlLoginBtn() {
        const b = $('xlLoginBtn');
        const fb = $('xlLoginFooterBtn');
        if (b) {
            if (isAdminActive()) {
                b.innerHTML = '👑 ' + esc(loggedUser);
                b.style.background = '#eab308';
                b.title = 'Tài khoản Admin đang đăng nhập (bấm để quản lý / đăng xuất)';
            } else if (isLoggedIn()) {
                b.innerHTML = '👤 ' + esc(loggedUser);
                b.style.background = '#0ea5e9';
                b.title = 'Tài khoản đang đăng nhập (bấm để đổi mật khẩu / đăng xuất)';
            } else {
                b.innerHTML = '👤 Đăng nhập';
                b.style.background = '#7c3aed';
                b.title = 'Đăng nhập tài khoản để có quyền xếp lịch trực';
            }
        }
        const dsb = $('xlDirectSwapBtn');
        if (dsb) {
            const canDirect = !!(xl.canEdit || isAdminActive() || hasPerm('duyet_doi_truc'));
            dsb.style.display = (isLoggedIn() && canDirect) ? '' : 'none';
        }
        if (fb) {
            if (xl.canEdit) {
                fb.style.display = 'none';
            } else if (isLoggedIn()) {
                fb.style.display = '';
                fb.textContent = '🔁 Đổi tài khoản xếp lịch';
                fb.style.background = '#64748b';
            } else {
                fb.style.display = '';
                fb.textContent = '👤 Đăng nhập để xếp lịch';
                fb.style.background = '#7c3aed';
            }
        }
    }
    function openXlLogin(forceLoginModal) {
        if (!forceLoginModal && isLoggedIn()) { btnOpenLogin?.click(); return; }
        const m = $('loginModal');
        if (!m) return;
        const t = $('loginModalTitle');
        if (t) t.textContent = isLoggedIn() ? '🔁 Đổi tài khoản xếp lịch' : '👤 Đăng nhập để xếp lịch';
        $('lgMsg').textContent = '';
        $('lgUser').value = '';
        $('lgPass').value = '';
        m.style.display = 'flex';
        setTimeout(() => $('lgUser')?.focus(), 50);
    }
    $('xlLoginBtn')?.addEventListener('click', () => openXlLogin(false));
    $('xlLoginFooterBtn')?.addEventListener('click', () => openXlLogin(true));
    syncXlLoginBtn();
    syncBtn(false);
    window.xlRefreshAuth = async () => {
        xlPermCache = null;
        syncXlLoginBtn();
        const perm = await syncBtn(true);
        if (xlPendingFromLichTruc) {
            xlPendingFromLichTruc = false;
            if (isLoggedIn()) {
                if (perm && perm.canAny) {
                    openXepLichModal(perm.defaultNhom || undefined);
                    return;
                } else {
                    showToast('Tài khoản "' + loggedUser + '" hiện chưa có quyền xếp lịch trực.');
                }
            }
        }
        if ($('xepLichModal').style.display === 'flex') {
            if (!isLoggedIn()) xl.dirty = false;
            xlLoad(true);
        }
    };

    // ----- Link thẳng tới Xếp lịch trực: <trang>#xeplich (hoặc #xeplich-bs / #xeplich-dd, cũng nhận ?xeplich) -----
    function xlLink() { return location.href.split('#')[0].split('?')[0] + '#xeplich-' + String($('xlNhom').value || 'BS').toLowerCase(); }
    $('xlZalo')?.addEventListener('click', function () {
        if (!$('xlGrid').children.length || !xl.staff.length) { say('Lịch chưa tải xong hoặc chưa có nhân viên', true); return; }
        if (xl.dirty && !confirm('Lịch đang sửa CHƯA LƯU. Vẫn chụp ảnh bản đang sửa?')) return;
        const view = xl.view;
        if (view === 'ngay') { xl.view = 'tuan'; render(); }   // đang xem từng ngày thì chụp bảng cả tuần
        const table = $('xlGrid').querySelector('table.xl-t')?.cloneNode(true);
        const month = xl.view === 'thang', sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)];
        if (view === 'ngay') { xl.view = view; render(); }
        if (!table) return;
        table.querySelectorAll('tfoot, th.col-tot, td.tot').forEach(el => el.remove());
        table.querySelectorAll('td[colspan]').forEach(td => td.colSpan = td.colSpan - 1);
        table.querySelectorAll('td').forEach(td => td.classList.remove('lk', 'warn', 'bad'));   // bỏ gạch chéo / viền cảnh báo
        const y = xl.thang.slice(0, 4), m = xl.thang.slice(5, 7), wx = month ? { pre: [], post: [] } : xlWeekExt(seg), w0 = wx.pre[0], w1 = wx.post[wx.post.length - 1];
        const ky = month ? 'THÁNG ' + m + '/' + y : `TỪ ${p2(w0 ? w0.d : seg[0])}/${p2(w0 ? w0.m : +m)}/${w0 ? w0.y : y} ĐẾN ${p2(w1 ? w1.d : seg[1])}/${p2(w1 ? w1.m : +m)}/${w1 ? w1.y : y}`;
        const box = document.createElement('div');
        box.innerHTML = `<h2>${xl.dp ? 'LỊCH TRỰC DỰ PHÒNG ' : 'LỊCH TRỰC '}${xl.nhom === 'BS' ? 'BÁC SĨ' : 'ĐIỀU DƯỠNG'}<br>${ky}</h2>`;
        box.appendChild(table);
        box.insertAdjacentHTML('beforeend', '<div class="zalo-shot-note">24: trực 24h · N: ngày 12h · Đ: đêm 12h · P: nghỉ phép</div>');
        chupLichGuiZalo(this, box, month ? 1220 : 760, (xl.dp ? 'LichTrucDuPhong_' : 'LichTruc_') + xl.nhom + '_' + xl.thang + (month ? '' : '_tuan' + (xl.seg + 1)) + '.png');
    });
    $('xlPrint')?.addEventListener('click', function () {
        if (!$('xlGrid').children.length || !xl.staff.length) { say('Lịch chưa tải xong hoặc chưa có nhân viên', true); return; }
        if (xl.dirty && !confirm('Lịch đang sửa CHƯA LƯU. Vẫn in bản đang sửa?')) return;
        const view = xl.view;
        if (view === 'ngay') { xl.view = 'tuan'; render(); }
        const table = $('xlGrid').querySelector('table.xl-t')?.cloneNode(true);
        const month = xl.view === 'thang', sg = segs(), seg = sg[Math.min(xl.seg, sg.length - 1)];
        if (view === 'ngay') { xl.view = view; render(); }
        if (!table) return;
        table.querySelectorAll('tfoot, th.col-tot, td.tot').forEach(el => el.remove());
        table.querySelectorAll('td[colspan]').forEach(td => td.colSpan = Math.max(1, td.colSpan - 1));
        table.querySelectorAll('td').forEach(td => td.classList.remove('lk', 'warn', 'bad'));
        table.querySelectorAll('.xl-nm-tot').forEach(el => el.remove());
        const y = xl.thang.slice(0, 4), m = xl.thang.slice(5, 7);
        const nhomLbl = xl.nhom === 'BS' ? 'BÁC SĨ' : 'ĐIỀU DƯỠNG – HỘ LÝ';
        const wxP = month ? { pre: [], post: [] } : xlWeekExt(seg), p0 = wxP.pre[0], p1 = wxP.post[wxP.post.length - 1];
        const sub = month ? `Tháng ${m} năm ${y}` : `Tuần từ ngày ${p2(p0 ? p0.d : seg[0])}/${p2(p0 ? p0.m : +m)}/${p0 ? p0.y : y} đến ngày ${p2(p1 ? p1.d : seg[1])}/${p2(p1 ? p1.m : +m)}/${p1 ? p1.y : y}`;
        let extra = '<div class="nd-note"><b>Ghi chú ký hiệu:</b> 24 = Trực 24 giờ; N = Trực ngày 12 giờ; Đ = Trực đêm 12 giờ; P = Nghỉ phép.</div>';
        const ym = xl.thang;
        const pFromIso = month ? (ym + '-01') : (p0 ? p0.iso : xlIso(seg[0]));
        const pToIso = month ? (ym + '-' + p2(xl.days)) : (p1 ? p1.iso : xlIso(seg[1]));
        const dnM = collectDnPoolForExt(wxP).filter(x => x.tu <= pToIso && x.den >= pFromIso);
        if (!xl.dp && (xl.swaps || []).length) {
            const fSw = (s) => (s && s.length === 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) : s);
            const caNd = (c) => c === '24' ? '24h' : (c === 'N' ? 'Ngày' : (c === 'D' ? 'Đêm' : (c || '24h')));
            extra += '<div class="nd-note" style="margin-top:4pt;"><b>🔄 Ghi chú đổi trực:</b> ' +
                xl.swaps.map(sw => sw.kieu === 'doi_hai_chieu' && sw.ngay_doi
                    ? `${esc(trucShort(sw.nguoi_gui_ten))} (${fSw(sw.ngay_gui)} · ${caNd(sw.ca_gui)}) ↔ ${esc(trucShort(sw.nguoi_doi_ten))} (${fSw(sw.ngay_doi)} · ${caNd(sw.ca_doi)})`
                    : `${esc(trucShort(sw.nguoi_doi_ten))} trực thay ${esc(trucShort(sw.nguoi_gui_ten))} (${fSw(sw.ngay_gui)} · ${caNd(sw.ca_gui)})`
                ).join('; ') + '</div>';
        }
        if (dnM.length) {
            extra += `<div class="nd-note" style="margin-top:4pt;"><b>Lịch dài ngày ${month ? 'trong tháng' : 'trong tuần'}:</b> ` +
                dnM.map(x => {
                    const isP = xlSpecInfo(x.ma).kind === 'P';
                    const dTxt = x.tu === x.den ? x.tu.split('-').reverse().join('/') : `${x.tu.split('-').reverse().join('/')} – ${x.den.split('-').reverse().join('/')}`;
                    return `${esc(x.ten)} (${esc(x.ma)}: ${dTxt}${!isP && x.ghichu ? ' – ' + esc(x.ghichu) : ''})`;
                }).join('; ') + '.</div>';
        }
        table.className = 'nd-tbl' + (month ? ' nd-compact' : '');
        window.ndOpenPrint({
            title: (xl.dp ? 'BẢNG PHÂN CÔNG LỊCH TRỰC DỰ PHÒNG ' : 'BẢNG PHÂN CÔNG LỊCH TRỰC ') + nhomLbl,
            subtitle: sub,
            soPrefix: xl.dp ? 'LTDP' : 'LT',
            orient: 'landscape',
            fileName: `${xl.dp ? 'LichTrucDuPhong' : 'LichTruc'}_${xl.nhom}_${xl.thang}`,
            bodyHtml: table.outerHTML + extra,
        });
    });
    $('xlCopyLink')?.addEventListener('click', async () => {
        const url = xlLink();
        try { await navigator.clipboard.writeText(url); say('🔗 Đã sao chép link: ' + url); }
        catch (e) { prompt('Sao chép link Xếp lịch trực:', url); }
    });
    function xlOpenFromLink() {
        const m = (location.hash + ' ' + location.search).toLowerCase().match(/xeplich(?:[-=_](bs|dd))?/);
        if (!m) return;
        const nhom = m[1] ? m[1].toUpperCase() : '';
        if ($('xepLichModal').style.display === 'flex') {
            if (nhom && $('xlNhom').value !== nhom) { $('xlNhom').value = nhom; xlLoad(true); }
            return;
        }
        const loadingScreen = $('appLoading');
        if (loadingScreen) loadingScreen.style.display = 'none';
        openXepLichModal(nhom);
    }
    window.addEventListener('hashchange', xlOpenFromLink);
    setTimeout(xlOpenFromLink, 400);
})();
