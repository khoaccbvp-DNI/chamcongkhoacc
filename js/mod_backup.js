// ================= SAO LƯU D1 TỰ ĐỘNG & THỦ CÔNG LÊN ĐÁM MÂY (SERVER-SIDE CRON + UI) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (t, ok) => {
    if (typeof bkSay === 'function') bkSay(t, ok);
    const s = $('cloudBackupStatus');
    if (s) { s.textContent = t; s.style.color = ok ? '#15803d' : '#b91c1c'; }
    const m = $('cbModalMsg');
    if (m) { m.textContent = t; m.style.color = ok ? '#15803d' : '#b91c1c'; }
  };

  let curCfg = null, curLast = null, browserAutoCheckedFor = '';

  const hourSel = $('cbHourVN');
  if (hourSel && !hourSel.options.length) {
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement('option');
      opt.value = String(h);
      opt.textContent = String(h).padStart(2, '0') + ':00 (giờ VN)';
      hourSel.appendChild(opt);
    }
  }

  function syncFreqInputs() {
    const f = $('cbFreq')?.value || 'daily';
    if ($('cbHourWrap')) $('cbHourWrap').style.display = (f === 'every6h' || f === 'every12h') ? 'none' : '';
    if ($('cbDowWrap')) $('cbDowWrap').style.display = f === 'weekly' ? '' : 'none';
    if ($('cbDomWrap')) $('cbDomWrap').style.display = f === 'monthly' ? '' : 'none';
  }
  $('cbFreq')?.addEventListener('change', syncFreqInputs);

  function fmtFreqText(cfg) {
    if (!cfg) return '';
    const hh = String(cfg.hourVN ?? 1).padStart(2, '0') + ':00';
    const dow = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][cfg.dowVN || 0] || 'CN';
    if (cfg.freq === 'every6h') return 'Mỗi 6 giờ';
    if (cfg.freq === 'every12h') return 'Mỗi 12 giờ';
    if (cfg.freq === 'weekly') return `Hàng tuần (${dow} lúc ${hh})`;
    if (cfg.freq === 'monthly') return `Ngày ${cfg.domVN || 1} hàng tháng (${hh})`;
    return `Hàng ngày (${hh} VN)`;
  }

  function renderPanelStatus() {
    const box = $('cloudBackupBox');
    if (box) box.style.display = isAdminActive() ? '' : 'none';
    if (!isAdminActive()) return;

    const pill = $('cloudBackupSchedPill');
    const st = $('cloudBackupStatus');
    const lb = $('cloudBackupLastBox');
    if (!curCfg) {
      if (pill) { pill.textContent = 'Chưa tải'; pill.style.background = '#e2e8f0'; pill.style.color = '#475569'; }
      return;
    }
    const cp = curCfg.configuredProviders || {};
    const activeNames = [];
    if (cp.gdrive) activeNames.push('Google Drive');
    if (cp.onedrive) activeNames.push('OneDrive');
    if (cp.webdav) activeNames.push('WebDAV/NAS');
    if (cp.webhook) activeNames.push('Webhook/n8n');

    if (pill) {
      if (curCfg.enabled && activeNames.length) {
        pill.textContent = '🟢 TỰ ĐỘNG BẬT · ' + fmtFreqText(curCfg);
        pill.style.background = '#dcfce7'; pill.style.color = '#166534';
      } else if (curCfg.enabled) {
        pill.textContent = '🟡 Bật nhưng chưa cấu hình đích';
        pill.style.background = '#fef3c7'; pill.style.color = '#92400e';
      } else {
        pill.textContent = '⚪ Tự động đang TẮT';
        pill.style.background = '#e2e8f0'; pill.style.color = '#475569';
      }
    }
    if (st) {
      st.style.color = activeNames.length ? '#0f172a' : '#64748b';
      st.innerHTML = activeNames.length
        ? `Đích đang bật: <b>${esc(activeNames.join(' · '))}</b>` + (curCfg.browserAutoBackup ? ' · Dự phòng mở web: Bật' : '')
        : 'Chưa bật đích sao lưu đám mây nào — bấm <b>⚙️ Cài đặt lịch tự động &amp; tài khoản Đám mây</b> để thiết lập.';
    }
    if (lb) {
      if (!curLast || !curLast.at) {
        lb.style.display = 'none';
      } else {
        const resPills = (curLast.results || []).map((x) =>
          `<span class="cb-pill ${x.ok ? 'ok' : 'err'}" title="${esc(x.detail || '')}">${x.ok ? '✅' : '❌'} ${esc(x.label)}</span>`
        ).join('');
        const trig = curLast.trigger === 'cron' ? 'Lịch tự động' : (curLast.trigger === 'browser_auto' ? 'Tự động khi mở web' : 'Bấm tay');
        const kb = Math.round((Number(curLast.sizeBytes) || 0) / 1024);
        const histRows = (curLast.history || []).slice(1, 6).map((h) =>
          `<div>• ${esc(h.at)} (${h.allOk ? '✅' : '⚠️'} ${h.okCount}/${h.totalCount} · ${esc(h.fileName || '')})</div>`
        ).join('');
        lb.style.display = 'block';
        lb.innerHTML = `<div><b>Lần gần nhất:</b> ${esc(curLast.at)} · <i>${esc(trig)}</i> · <b>${kb} KB</b> (${curLast.tableCount || 0} bảng)</div>`
          + `<div style="margin-top:2px;">${resPills}</div>`
          + (histRows ? `<details style="margin-top:4px;"><summary style="cursor:pointer;font-weight:700;color:#0369a1;">Lịch sử gần đây (${(curLast.history || []).length})</summary><div style="margin-top:3px;color:#475569;">${histRows}</div></details>` : '');
      }
    }
  }

  function fillModalFromCfg(c) {
    if (!c) return;
    $('cbEnabled').checked = !!c.enabled;
    $('cbFreq').value = c.freq || 'daily';
    $('cbHourVN').value = String(c.hourVN ?? 1);
    $('cbDowVN').value = String(c.dowVN ?? 0);
    $('cbDomVN').value = String(c.domVN ?? 1);
    $('cbKeepCount').value = String(c.keepCount ?? 30);
    $('cbIncludeLogs').checked = !!c.includeLogs;
    $('cbNotifyFail').checked = c.notifyOnFailure !== false;
    $('cbNotifyOk').checked = !!c.notifyOnSuccess;
    $('cbBrowserAuto').checked = !!c.browserAutoBackup;

    $('cbGdriveEnabled').checked = !!c.gdriveEnabled;
    $('cbGdriveUrl').value = c.gdriveUrl || '';
    $('cbGdriveFolderId').value = c.gdriveFolderId || '';
    $('cbGdriveSecret').value = '';
    $('cbGdriveSecretInfo').textContent = c.hasGdriveSecret ? '🔒 Đã lưu mã bí mật trên D1 (để trống nếu không đổi).' : 'Chưa đặt mã bí mật.';

    $('cbOnedriveEnabled').checked = !!c.onedriveEnabled;
    $('cbOnedriveFolder').value = c.onedriveFolder || 'KhoaCapCuu_Backup';
    $('cbOnedriveTenant').value = c.onedriveTenant || 'common';
    $('cbOnedriveClientId').value = c.onedriveClientId || '';
    $('cbOnedriveClientSecret').value = '';
    $('cbOnedriveRefreshToken').value = '';
    $('cbOnedriveAccessToken').value = '';
    const odParts = [];
    if (c.hasOnedriveClientSecret) odParts.push('Client Secret');
    if (c.hasOnedriveRefreshToken) odParts.push('Refresh Token');
    if (c.hasOnedriveAccessToken) odParts.push('Access Token');
    $('cbOnedriveSecretInfo').textContent = odParts.length ? ('🔒 Đã lưu trên D1: ' + odParts.join(', ') + ' (để trống nếu không đổi).') : 'Chưa lưu token OneDrive.';

    $('cbWebdavEnabled').checked = !!c.webdavEnabled;
    $('cbWebdavUrl').value = c.webdavUrl || '';
    $('cbWebdavUser').value = c.webdavUser || '';
    $('cbWebdavPass').value = '';
    $('cbWebdavSecretInfo').textContent = c.hasWebdavPass ? '🔒 Đã lưu mật khẩu WebDAV trên D1 (để trống nếu không đổi).' : 'Chưa đặt mật khẩu WebDAV.';

    $('cbWebhookEnabled').checked = !!c.webhookEnabled;
    $('cbWebhookUrl').value = c.webhookUrl || '';
    $('cbWebhookSecret').value = '';
    $('cbWebhookSecretInfo').textContent = c.hasWebhookSecret ? '🔒 Đã lưu Secret header trên D1 (để trống nếu không đổi).' : 'Chưa đặt Secret header.';

    syncFreqInputs();
  }

  function collectModalCfg() {
    return {
      enabled: !!$('cbEnabled').checked,
      freq: $('cbFreq').value,
      hourVN: Number($('cbHourVN').value || 1),
      dowVN: Number($('cbDowVN').value || 0),
      domVN: Number($('cbDomVN').value || 1),
      keepCount: Number($('cbKeepCount').value || 30),
      includeLogs: !!$('cbIncludeLogs').checked,
      notifyOnFailure: !!$('cbNotifyFail').checked,
      notifyOnSuccess: !!$('cbNotifyOk').checked,
      browserAutoBackup: !!$('cbBrowserAuto').checked,

      gdriveEnabled: !!$('cbGdriveEnabled').checked,
      gdriveUrl: $('cbGdriveUrl').value.trim(),
      gdriveSecret: $('cbGdriveSecret').value.trim(),
      gdriveFolderId: $('cbGdriveFolderId').value.trim(),

      onedriveEnabled: !!$('cbOnedriveEnabled').checked,
      onedriveFolder: $('cbOnedriveFolder').value.trim() || 'KhoaCapCuu_Backup',
      onedriveTenant: $('cbOnedriveTenant').value.trim() || 'common',
      onedriveClientId: $('cbOnedriveClientId').value.trim(),
      onedriveClientSecret: $('cbOnedriveClientSecret').value.trim(),
      onedriveRefreshToken: $('cbOnedriveRefreshToken').value.trim(),
      onedriveAccessToken: $('cbOnedriveAccessToken').value.trim(),

      webdavEnabled: !!$('cbWebdavEnabled').checked,
      webdavUrl: $('cbWebdavUrl').value.trim(),
      webdavUser: $('cbWebdavUser').value.trim(),
      webdavPass: $('cbWebdavPass').value.trim(),

      webhookEnabled: !!$('cbWebhookEnabled').checked,
      webhookUrl: $('cbWebhookUrl').value.trim(),
      webhookSecret: $('cbWebhookSecret').value.trim(),
    };
  }

  async function loadCloudBackupCfg() {
    if (!isAdminActive()) { renderPanelStatus(); return; }
    try {
      const r = await apiFetch('POST', 'cloud_backup_cfg_get', { user: loggedUser, token: loggedToken });
      if (r && r.success) {
        curCfg = r.cfg;
        curLast = r.last || null;
        renderPanelStatus();
        // Dự phòng: nếu Admin bật "Dự phòng tự chạy khi Admin mở web", gọi chạy ngầm tối đa 1 lần mỗi phiên
        if (curCfg && curCfg.enabled && curCfg.browserAutoBackup && browserAutoCheckedFor !== loggedUser + '|' + todayStr()) {
          browserAutoCheckedFor = loggedUser + '|' + todayStr();
          apiFetch('POST', 'cloud_backup_run', { user: loggedUser, token: loggedToken, trigger: 'browser_auto' }).then((rr) => {
            if (rr && !rr.skipped && rr.last) { curLast = rr.last; renderPanelStatus(); }
          }).catch(() => {});
        }
      }
    } catch (e) {}
  }
  window.loadCloudBackupCfg = loadCloudBackupCfg;

  async function saveCloudCfg(andRun) {
    const btn = andRun ? $('cbBtnSaveRun') : $('cbBtnSave');
    const oldTxt = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ Đang lưu...';
    try {
      const r = await apiFetch('POST', 'cloud_backup_cfg_save', {
        user: loggedUser,
        token: loggedToken,
        cfg: JSON.stringify(collectModalCfg()),
      });
      if (!r || !r.success) { say('⚠️ ' + ((r && r.message) || 'Lưu cấu hình thất bại.'), false); return; }
      curCfg = r.cfg;
      curLast = r.last || curLast;
      fillModalFromCfg(curCfg);
      renderPanelStatus();
      say('✅ ' + r.message, true);
      if (andRun) {
        await runCloudBackup('', btn);
      } else {
        setTimeout(() => { if ($('cloudBackupModal')) $('cloudBackupModal').style.display = 'none'; }, 400);
      }
    } catch (e) {
      say('❌ Lỗi lưu cấu hình: ' + e.message, false);
    } finally {
      btn.disabled = false; btn.textContent = oldTxt;
    }
  }

  async function runCloudBackup(provider, btn) {
    if (!isAdminActive()) return say('Chỉ Admin mới có quyền chạy sao lưu đám mây.', false);
    const oldTxt = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Đang sao lưu...'; }
    say('⏳ Đang trích xuất D1 và đẩy lên ' + (provider || 'tất cả đích đám mây') + '...', true);
    try {
      const inc = $('dbExpIncludeLogs') && $('dbExpIncludeLogs').checked ? '1' : '0';
      const r = await apiFetch('POST', 'cloud_backup_run', {
        user: loggedUser,
        token: loggedToken,
        provider: provider || '',
        trigger: 'manual',
        include_logs: inc,
      });
      if (r && r.last) curLast = r.last;
      renderPanelStatus();
      if (!r || !r.success) {
        say('⚠️ ' + ((r && r.message) || 'Sao lưu thất bại.'), false);
      } else {
        say((r.allOk ? '✅ ' : '⚠️ ') + r.message, !!r.allOk);
      }
    } catch (e) {
      say('❌ Lỗi kết nối khi sao lưu: ' + e.message, false);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldTxt; }
    }
  }

  async function openCfg() {
    if (!isAdminActive()) return say('Chỉ Admin mới cấu hình được sao lưu tự động.', false);
    if ($('cbModalMsg')) $('cbModalMsg').textContent = '';
    if ($('cloudBackupModal')) $('cloudBackupModal').style.display = 'flex';
    await loadCloudBackupCfg();
    if (curCfg) fillModalFromCfg(curCfg);
  }

  $('btnCloudBackupCfg')?.addEventListener('click', openCfg);
  $('cbBtnCancel')?.addEventListener('click', () => { if ($('cloudBackupModal')) $('cloudBackupModal').style.display = 'none'; });
  $('cbBtnTopX')?.addEventListener('click', () => { if ($('cloudBackupModal')) $('cloudBackupModal').style.display = 'none'; });
  $('cloudBackupModal')?.addEventListener('click', (e) => { if (e.target.id === 'cloudBackupModal') $('cloudBackupModal').style.display = 'none'; });
  $('cbBtnSave')?.addEventListener('click', () => saveCloudCfg(false));
  $('cbBtnSaveRun')?.addEventListener('click', () => saveCloudCfg(true));
  $('btnCloudBackupRunAll')?.addEventListener('click', function () { runCloudBackup('', this); });
  $('btnCloudBackupGdrive')?.addEventListener('click', function () { runCloudBackup('gdrive', this); });
  $('btnCloudBackupOnedrive')?.addEventListener('click', function () { runCloudBackup('onedrive', this); });
  $('btnCloudBackupWebdav')?.addEventListener('click', function () { runCloudBackup('webdav', this); });
  $('btnCloudBackupWebhook')?.addEventListener('click', function () { runCloudBackup('webhook', this); });
  $('cbBtnCopyCron')?.addEventListener('click', async function () {
    const txt = '[triggers]\ncrons = ["0 * * * *"]';
    try { await navigator.clipboard.writeText(txt); this.textContent = '✓ Đã chép'; setTimeout(() => { this.textContent = '📋 Chép Cron'; }, 1500); } catch (e) { prompt('Sao chép đoạn sau vào worker/wrangler.toml:', txt); }
  });

  // Kiểm tra tự động nhẹ nếu Admin mở web & bật browserAutoBackup
  setTimeout(() => { if (isAdminActive()) loadCloudBackupCfg(); }, 3500);
})();

// ================= SAO LƯU TỰ ĐỘNG VÀO THƯ MỤC MÁY / Ổ LAN (FILE SYSTEM ACCESS API + SCRIPT GENERATOR) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CFG_KEY = 'd1_local_lan_backup_cfg_v1';
  const IDB_NAME = 'd1_local_backup_v1', IDB_STORE = 'handles';
  let dirHandle = null, dirPermGranted = false, autoTimer = null, busy = false;

  const loadCfg = () => {
    try {
      const o = JSON.parse(localStorage.getItem(CFG_KEY) || '{}') || {};
      return {
        autoOn: !!o.autoOn,
        freqHours: Math.max(1, Number(o.freqHours) || 24),
        keepCount: Math.max(3, Math.min(365, Number(o.keepCount) || 30)),
        lastAt: String(o.lastAt || ''),
        lastMs: Number(o.lastMs) || 0,
        lastFile: String(o.lastFile || ''),
        lastDirName: String(o.lastDirName || ''),
      };
    } catch (e) {
      return { autoOn: false, freqHours: 24, keepCount: 30, lastAt: '', lastMs: 0, lastFile: '', lastDirName: '' };
    }
  };
  const saveCfg = (patch) => {
    const next = Object.assign(loadCfg(), patch || {});
    try { localStorage.setItem(CFG_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  };
  const say = (t, ok) => {
    if (typeof bkSay === 'function') bkSay(t, ok);
    const el = $('lbStatusTxt');
    if (el) { el.textContent = t; el.style.color = ok ? '#15803d' : '#b91c1c'; }
  };

  function idbOpen() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('No IndexedDB'));
      const rq = indexedDB.open(IDB_NAME, 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(IDB_STORE)) rq.result.createObjectStore(IDB_STORE); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  async function saveHandle(h) {
    try { const db = await idbOpen(); const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(h, 'dir'); } catch (e) {}
  }
  async function loadHandle() {
    try {
      const db = await idbOpen();
      return await new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const rq = tx.objectStore(IDB_STORE).get('dir');
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => rej(rq.error);
      });
    } catch (e) { return null; }
  }
  async function clearHandle() {
    try { const db = await idbOpen(); const tx = db.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).delete('dir'); } catch (e) {}
  }

  function renderLocalUi() {
    const cfg = loadCfg();
    if ($('lbAutoOn')) $('lbAutoOn').checked = !!cfg.autoOn;
    if ($('lbFreq')) $('lbFreq').value = String(cfg.freqHours || 24);
    if ($('lbKeep')) $('lbKeep').value = String(cfg.keepCount || 30);

    const pill = $('lbSchedPill'), runBtn = $('btnLbRunNow'), resBtn = $('btnLbResumeDir'), clrBtn = $('btnLbClearDir'), st = $('lbStatusTxt');
    const hasDir = !!dirHandle;
    if (runBtn) runBtn.disabled = !(hasDir && dirPermGranted);
    if (resBtn) {
      resBtn.style.display = (hasDir && !dirPermGranted) ? '' : 'none';
      if (hasDir) resBtn.textContent = `🔓 Bấm 1 lần để bật lại quyền ghi thư mục "${dirHandle.name}"`;
    }
    if (clrBtn) clrBtn.style.display = hasDir ? '' : 'none';

    if (pill) {
      if (hasDir && dirPermGranted && cfg.autoOn) {
        pill.textContent = `🟢 Tự lưu mỗi ${cfg.freqHours}h · ${dirHandle.name}`;
        pill.style.background = '#dcfce7'; pill.style.color = '#166534';
      } else if (hasDir && dirPermGranted) {
        pill.textContent = `📂 Đã chọn: ${dirHandle.name}`;
        pill.style.background = '#dbeafe'; pill.style.color = '#1e40af';
      } else if (hasDir) {
        pill.textContent = `🔒 Chờ cấp lại quyền · ${dirHandle.name}`;
        pill.style.background = '#fef3c7'; pill.style.color = '#92400e';
      } else {
        pill.textContent = 'Chưa chọn thư mục';
        pill.style.background = '#e2e8f0'; pill.style.color = '#475569';
      }
    }
    if (st) {
      st.style.color = '#334155';
      if (typeof window.showDirectoryPicker !== 'function') {
        st.textContent = 'Trình duyệt này chưa hỗ trợ ghi trực tiếp thư mục — hãy dùng nút "⚡ Tạo Script chạy ngầm 24/7" bên trên.';
      } else if (hasDir && dirPermGranted) {
        st.innerHTML = `📂 Đang kết nối thư mục <b>${esc(dirHandle.name)}</b>` + (cfg.lastAt ? ` · Lần gần nhất: <b>${esc(cfg.lastAt)}</b> (${esc(cfg.lastFile)})` : ' · Sẵn sàng lưu.');
      } else if (hasDir) {
        st.innerHTML = `Đã nhớ thư mục <b>${esc(dirHandle.name)}</b> — bấm nút vàng <b>🔓 Cấp lại quyền ghi</b> để kích hoạt tự lưu trong phiên này.`;
      } else {
        st.textContent = 'Chưa kết nối thư mục máy / ổ LAN (hỗ trợ Chrome & Edge trên máy tính).';
      }
    }
  }

  async function pruneLocalOldFiles(handle, keepCount) {
    let removed = 0;
    try {
      const list = [];
      for await (const [name, entry] of handle.entries()) {
        if (entry.kind !== 'file') continue;
        if (!/^chamcong_d1_backup_.*\.json$/i.test(name)) continue;
        const f = await entry.getFile();
        list.push({ name, ts: f.lastModified || 0 });
      }
      list.sort((a, b) => b.ts - a.ts);
      for (let i = keepCount; i < list.length; i++) {
        try { await handle.removeEntry(list[i].name); removed++; } catch (e) {}
      }
    } catch (e) {}
    return removed;
  }

  async function writeBackupToLocalDir(trigger) {
    if (busy || !dirHandle || !dirPermGranted || !isLoggedIn() || !hasPerm('sao_luu')) return;
    const cfg = loadCfg();
    if (trigger === 'auto') {
      if (!cfg.autoOn) return;
      const intervalMs = Math.max(1, cfg.freqHours) * 3600 * 1000;
      if (cfg.lastMs && (Date.now() - cfg.lastMs) < intervalMs) return;
    }
    busy = true;
    const btn = $('btnLbRunNow'), oldTxt = btn ? btn.textContent : '';
    if (trigger === 'manual' && btn) { btn.disabled = true; btn.textContent = '⏳ Đang ghi file...'; }
    try {
      const inc = $('dbExpIncludeLogs') && $('dbExpIncludeLogs').checked ? '1' : '0';
      const r = await apiFetch('POST', 'db_export', { user: loggedUser, token: loggedToken, include_logs: inc });
      if (!r || !r.success) throw new Error((r && r.message) || 'Không tải được dữ liệu D1.');
      const now = new Date();
      const pad2 = (n) => String(n).padStart(2, '0');
      const stamp = `${todayStr()}_${pad2(now.getHours())}${pad2(now.getMinutes())}`;
      const fileName = `chamcong_d1_backup_${stamp}.json`;
      const jsonText = JSON.stringify(r, null, 2);

      const fh = await dirHandle.getFileHandle(fileName, { create: true });
      const wr = await fh.createWritable();
      await wr.write(jsonText);
      await wr.close();

      const removed = await pruneLocalOldFiles(dirHandle, cfg.keepCount || 30);
      const kb = Math.round(new Blob([jsonText]).size / 1024);
      const atStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())} ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
      saveCfg({ lastAt: atStr, lastMs: Date.now(), lastFile: fileName, lastDirName: dirHandle.name });
      renderLocalUi();
      say(`✅ Đã lưu ${fileName} (${kb} KB, ${r.tableCount} bảng) vào thư mục "${dirHandle.name}"${removed ? ` · xóa ${removed} bản cũ` : ''}.`, true);
    } catch (e) {
      if (trigger === 'manual') say('❌ Không ghi được vào thư mục: ' + (e && e.message ? e.message : e), false);
    } finally {
      busy = false;
      if (btn) { btn.disabled = !(dirHandle && dirPermGranted); btn.textContent = oldTxt || '💾 Lưu vào thư mục ngay'; }
    }
  }

  function ensureLocalTimer() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    const cfg = loadCfg();
    if (dirHandle && dirPermGranted && cfg.autoOn) {
      autoTimer = setInterval(() => writeBackupToLocalDir('auto'), 15 * 60 * 1000);
      setTimeout(() => writeBackupToLocalDir('auto'), 2500);
    }
  }

  async function initSavedDir() {
    if (typeof window.showDirectoryPicker !== 'function') { renderLocalUi(); return; }
    const h = await loadHandle();
    if (h) {
      dirHandle = h;
      try {
        const perm = await h.queryPermission({ mode: 'readwrite' });
        dirPermGranted = perm === 'granted';
      } catch (e) { dirPermGranted = false; }
    }
    renderLocalUi();
    ensureLocalTimer();
  }

  $('btnLbPickDir')?.addEventListener('click', async () => {
    if (typeof window.showDirectoryPicker !== 'function') {
      say('⚠️ Trình duyệt này không hỗ trợ chọn thư mục — hãy dùng Chrome/Edge máy tính hoặc bấm nút "⚡ Tạo Script chạy ngầm 24/7".', false);
      return;
    }
    try {
      const h = await window.showDirectoryPicker({ mode: 'readwrite' });
      dirHandle = h;
      dirPermGranted = true;
      await saveHandle(h);
      saveCfg({ lastDirName: h.name, autoOn: true });
      renderLocalUi();
      ensureLocalTimer();
      say(`✅ Đã chọn thư mục "${h.name}". Bấm "💾 Lưu vào thư mục ngay" để thử hoặc chờ tự động lưu.`, true);
    } catch (e) {
      if (e && e.name !== 'AbortError') say('⚠️ Không chọn được thư mục: ' + (e.message || e), false);
    }
  });

  $('btnLbResumeDir')?.addEventListener('click', async () => {
    if (!dirHandle) return;
    try {
      const p = await dirHandle.requestPermission({ mode: 'readwrite' });
      dirPermGranted = p === 'granted';
      renderLocalUi();
      ensureLocalTimer();
      if (dirPermGranted) say(`✅ Đã bật lại quyền ghi cho thư mục "${dirHandle.name}".`, true);
    } catch (e) { say('⚠️ Chưa cấp lại được quyền thư mục: ' + (e.message || e), false); }
  });

  $('btnLbRunNow')?.addEventListener('click', () => writeBackupToLocalDir('manual'));
  $('btnLbClearDir')?.addEventListener('click', async () => {
    dirHandle = null; dirPermGranted = false;
    await clearHandle();
    saveCfg({ autoOn: false, lastDirName: '' });
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    renderLocalUi();
  });
  $('lbAutoOn')?.addEventListener('change', () => { saveCfg({ autoOn: !!$('lbAutoOn').checked }); renderLocalUi(); ensureLocalTimer(); });
  $('lbFreq')?.addEventListener('change', () => { saveCfg({ freqHours: Number($('lbFreq').value) || 24 }); renderLocalUi(); ensureLocalTimer(); });
  $('lbKeep')?.addEventListener('change', () => { saveCfg({ keepCount: Math.max(3, Math.min(365, Number($('lbKeep').value) || 30)) }); renderLocalUi(); });

  // ---- Trình tạo & tải bộ Script chạy ngầm 24/7 cho Windows / \\IP\Share / Linux NAS ----
  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 3000);
  }
  const psEsc = (s) => String(s || '').replace(/`/g, '``').replace(/"/g, '`"').replace(/\$/g, '`$');
  const shEsc = (s) => String(s || '').replace(/'/g, `'\"'\"'`);

  function getScriptInputs() {
    return {
      apiUrl: (typeof APPS_SCRIPT_URL === 'string' && /^https?:\/\//.test(APPS_SCRIPT_URL)) ? APPS_SCRIPT_URL : 'https://chamcong.khoaccbvp.workers.dev/api',
      targetDir: ($('lsTargetDir')?.value || '').trim() || 'D:\\Backup_KhoaCC',
      user: ($('lsAccUser')?.value || '').trim() || loggedUser || 'admin',
      pass: ($('lsAccPass')?.value || '').trim() || 'NHAP_MAT_KHAU_VAO_DAY',
      lanUser: ($('lsLanUser')?.value || '').trim(),
      lanPass: ($('lsLanPass')?.value || '').trim(),
      runTime: ($('lsRunTime')?.value || '01:00').trim(),
      keepCount: Math.max(3, Math.min(365, Number($('lsKeepCount')?.value) || 30)),
      incLogs: !!$('lsIncludeLogs')?.checked,
    };
  }

  function buildPs1(o) {
    return `# Tu dong sao luu Cloudflare D1 (Khoa Cap cuu) -> Thu muc may / Mang LAN
param(
  [string]$ApiUrl    = "${psEsc(o.apiUrl)}",
  [string]$User      = "${psEsc(o.user)}",
  [string]$Pass      = "${psEsc(o.pass)}",
  [string]$TargetDir = "${psEsc(o.targetDir)}",
  [string]$LanUser   = "${psEsc(o.lanUser)}",
  [string]$LanPass   = "${psEsc(o.lanPass)}",
  [int]$KeepCount    = ${o.keepCount},
  [bool]$IncludeLogs = $${o.incLogs ? 'true' : 'false'}
)
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Write-Log([string]$m) {
  $line = "[$((Get-Date).ToString('yyyy-MM-dd HH:mm:ss'))] $m"
  Write-Host $line
  try { Add-Content -Path (Join-Path $TargetDir "backup_log.txt") -Value $line -Encoding UTF8 -ErrorAction SilentlyContinue } catch {}
}
$mapped = $false
$tmp = ""
try {
  if ($TargetDir -like "\\\\*" -and $LanUser -ne "") {
    $p = $TargetDir.TrimEnd('\\') -split '\\\\'
    if ($p.Count -ge 4) { & net use "\\\\$($p[2])\\$($p[3])" /user:$LanUser $LanPass /persistent:no 2>&1 | Out-Null; $mapped = $true }
  }
  if (-not (Test-Path -LiteralPath $TargetDir)) { New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null }
  $lb = @{ action = "login"; user = $User; pass = $Pass } | ConvertTo-Json -Compress
  $lr = Invoke-RestMethod -Uri $ApiUrl -Method Post -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($lb)) -TimeoutSec 60
  if (-not $lr.success -or -not $lr.token) { throw "Dang nhap that bai: $($lr.message)" }
  $fn = "chamcong_d1_backup_$((Get-Date).ToString('yyyy-MM-dd_HHmm')).json"
  $fp = Join-Path $TargetDir $fn
  $tmp = "$fp.tmp"
  $eb = @{ action = "db_export"; user = $lr.user; token = $lr.token; include_logs = $(if ($IncludeLogs) { "1" } else { "0" }) } | ConvertTo-Json -Compress
  Invoke-WebRequest -Uri $ApiUrl -Method Post -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($eb)) -TimeoutSec 180 -UseBasicParsing -OutFile $tmp
  $jt = [IO.File]::ReadAllText($tmp, (New-Object Text.UTF8Encoding($false)))
  $d = $jt | ConvertFrom-Json
  if (-not $d.success -or -not $d.tables -or [int]$d.tableCount -le 0) { throw "Du lieu D1 khong hop le: $($d.message)" }
  Move-Item -LiteralPath $tmp -Destination $fp -Force
  $tmp = ""
  $kb = [Math]::Round((Get-Item -LiteralPath $fp).Length / 1024, 1)
  $rm = 0
  if ($KeepCount -ge 3) {
    $old = Get-ChildItem -LiteralPath $TargetDir -Filter "chamcong_d1_backup_*.json" -File | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepCount
    foreach ($f in $old) { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue; $rm++ }
  }
  $ex = if ($rm -gt 0) { " | Xoa $rm ban cu" } else { "" }
  Write-Log ("OK: $fn ($kb KB, $($d.tableCount) bang, $($d.totalRows) dong)$ex")
  exit 0
} catch {
  if ($tmp -and (Test-Path -LiteralPath $tmp)) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
  Write-Log ("LOI: " + $_.Exception.Message)
  exit 1
} finally {
  if ($mapped -and $TargetDir -like "\\\\*") {
    try { $p = $TargetDir.TrimEnd('\\') -split '\\\\'; if ($p.Count -ge 4) { & net use "\\\\$($p[2])\\$($p[3])" /delete /y 2>&1 | Out-Null } } catch {}
  }
}
`;
  }

  function buildBat(o) {
    return `@echo off\r\nchcp 65001 >nul\r\nset "PS1_FILE=%~dp0auto_backup_lan.ps1"\r\nif not exist "%PS1_FILE%" (\r\n  echo [LOI] Dat file cai_dat_lich_windows.bat cung thu muc voi auto_backup_lan.ps1!\r\n  pause\r\n  exit /b 1\r\n)\r\nschtasks /create /tn "KhoaCapCuu_AutoBackup_D1" /tr "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \\"%PS1_FILE%\\"" /sc DAILY /st ${o.runTime || '01:00'} /f\r\nif %errorlevel% neq 0 (\r\n  echo [LOI] Hay bam chuot phai chon Run as administrator!\r\n  pause\r\n  exit /b 1\r\n)\r\necho [OK] Da cai lich tu dong luc ${o.runTime || '01:00'} hang ngay! Dang chay thu lan dau...\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS1_FILE%"\r\npause\r\n`;
  }

  function buildSh(o) {
    const dir = o.targetDir.startsWith('/') ? o.targetDir : '/volume1/Backup/KhoaCapCuu';
    return `#!/usr/bin/env bash\nset -euo pipefail\nAPI_URL='${shEsc(o.apiUrl)}'\nUSER_NAME='${shEsc(o.user)}'\nUSER_PASS='${shEsc(o.pass)}'\nTARGET_DIR='${shEsc(dir)}'\nKEEP_COUNT=${o.keepCount}\nINCLUDE_LOGS=${o.incLogs ? 1 : 0}\nmkdir -p "$TARGET_DIR"\nLOG="$TARGET_DIR/backup_log.txt"\nlog() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG"; }\nLB=$(U="$USER_NAME" P="$USER_PASS" python3 -c 'import os,json;print(json.dumps({"action":"login","user":os.environ["U"],"pass":os.environ["P"]}))')\nLJ=$(curl -fsS -X POST "$API_URL" -H 'Content-Type: application/json; charset=utf-8' --data "$LB")\nTK=$(printf '%s' "$LJ" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("token","") if d.get("success") else "")')\nRU=$(printf '%s' "$LJ" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d.get("user","") if d.get("success") else "")')\n[ -n "$TK" ] || { log "LOI: Dang nhap that bai"; exit 1; }\nFN="chamcong_d1_backup_$(date '+%Y-%m-%d_%H%M').json"\nFP="$TARGET_DIR/$FN"\nEB=$(U="$RU" T="$TK" L="$INCLUDE_LOGS" python3 -c 'import os,json;print(json.dumps({"action":"db_export","user":os.environ["U"],"token":os.environ["T"],"include_logs":os.environ["L"]}))')\ncurl -fsS -X POST "$API_URL" -H 'Content-Type: application/json; charset=utf-8' --data "$EB" -o "$FP.tmp"\nCHK=$(python3 -c 'import sys,json;d=json.load(open(sys.argv[1],encoding="utf-8"));assert d.get("success") and int(d.get("tableCount") or 0)>0;print(d.get("tableCount"),"bang,",d.get("totalRows"),"dong")' "$FP.tmp") || { rm -f "$FP.tmp"; log "LOI: File sao luu khong hop le"; exit 1; }\nmv -f "$FP.tmp" "$FP"\nls -1t "$TARGET_DIR"/chamcong_d1_backup_*.json 2>/dev/null | tail -n +"$((KEEP_COUNT + 1))" | xargs -r rm -f --\nlog "OK: $FN ($CHK)"\n`;
  }

  $('btnLbOpenLanScript')?.addEventListener('click', () => {
    if ($('lsAccUser') && !$('lsAccUser').value) $('lsAccUser').value = loggedUser || 'admin';
    if ($('lsMsg')) $('lsMsg').textContent = '';
    if ($('lanScriptModal')) $('lanScriptModal').style.display = 'flex';
  });
  $('lsBtnClose')?.addEventListener('click', () => { if ($('lanScriptModal')) $('lanScriptModal').style.display = 'none'; });
  $('lsBtnTopX')?.addEventListener('click', () => { if ($('lanScriptModal')) $('lanScriptModal').style.display = 'none'; });
  $('lanScriptModal')?.addEventListener('click', (e) => { if (e.target.id === 'lanScriptModal') $('lanScriptModal').style.display = 'none'; });

  $('lsBtnDlPs1')?.addEventListener('click', () => {
    const o = getScriptInputs();
    downloadTextFile('auto_backup_lan.ps1', buildPs1(o));
    if ($('lsMsg')) { $('lsMsg').style.color = '#15803d'; $('lsMsg').textContent = '✅ Đã tải auto_backup_lan.ps1 (đích: ' + o.targetDir + '). Tiếp tục tải file số 2 (.bat)!'; }
  });
  $('lsBtnDlBat')?.addEventListener('click', () => {
    const o = getScriptInputs();
    downloadTextFile('cai_dat_lich_windows.bat', buildBat(o));
    if ($('lsMsg')) { $('lsMsg').style.color = '#15803d'; $('lsMsg').textContent = '✅ Đã tải cai_dat_lich_windows.bat (lịch ' + o.runTime + ' hàng ngày). Đặt chung thư mục với .ps1 rồi chạy Run as administrator.'; }
  });
  $('lsBtnDlSh')?.addEventListener('click', () => {
    const o = getScriptInputs();
    downloadTextFile('auto_backup_lan.sh', buildSh(o));
    if ($('lsMsg')) { $('lsMsg').style.color = '#15803d'; $('lsMsg').textContent = '✅ Đã tải auto_backup_lan.sh cho Linux / NAS Synology.'; }
  });

  setTimeout(initSavedDir, 1800);
})();
