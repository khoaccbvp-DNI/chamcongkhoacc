// ================= TRỢ LÝ AI GEMINI NỘI BỘ WEB (CỬA SỔ GÓC TRÁI + ICON Y TẾ + TỰ LẤY MODEL MỚI NHẤT) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SESS_KEY = 'kcc_ai_chat_hist_v1';

  let aiStatus = { enabled: false, adminOnly: false, configured: false, model: 'gemini-3.5-flash-lite', allowDocs: true, allowSearch: true, allowFinance: true, allowHtml: true };
  let aiAttachedFile = null;
  const aiStaticIndexCache = { ready: false, loading: null, chunks: [] };
  let aiMode = 'auto';
  let aiHistory = [];
  let aiBusy = false;
  let aiDocsLoaded = false;
  let aiModelsFetchedOnce = false;

  try {
    const saved = JSON.parse(sessionStorage.getItem(SESS_KEY) || '[]');
    if (Array.isArray(saved) && saved.length) aiHistory = saved.slice(-12);
  } catch (e) {}

  function saveAiHistorySession() {
    try { sessionStorage.setItem(SESS_KEY, JSON.stringify(aiHistory.slice(-12))); } catch (e) {}
  }

  function canUseAiNow() {
    if (!isLoggedIn()) return false;
    if (!aiStatus || !aiStatus.enabled) return false;
    if (aiStatus.adminOnly && !isAdminActive()) return false;
    return true;
  }

  function syncAiResumePill() {
    const resBtn = $('btnAiResume'), lbl = $('aiResumeLbl');
    if (!resBtn) return;
    const isOpen = $('aiChatModal') && $('aiChatModal').style.display === 'block';
    const turns = Math.floor(aiHistory.length / 2);
    if (canUseAiNow() && !isOpen && turns > 0) {
      resBtn.style.display = 'inline-flex';
      if (lbl) lbl.textContent = `Tiếp tục (${turns})`;
    } else {
      resBtn.style.display = 'none';
    }
  }

  function syncAiFloatVisibility() {
    const show = canUseAiNow();
    const dock = $('aiDockWrap');
    const isOpen = $('aiChatModal') && $('aiChatModal').style.display === 'block';
    if (dock) {
      dock.style.display = (show && !isOpen) ? 'inline-flex' : 'none';
      if (show && !isOpen && typeof window.restoreAiDockPos === 'function') window.restoreAiDockPos();
    }
    document.querySelectorAll('.ai-only-btn').forEach((b) => { b.style.display = show ? '' : 'none'; });
    if (!show && $('aiChatModal') && $('aiChatModal').style.display !== 'none') {
      $('aiChatModal').style.display = 'none';
    }
    syncAiResumePill();
    const admBox = $('adminAiCfgBox');
    if (admBox) admBox.style.display = isAdminActive() ? '' : 'none';
  }
  window.syncAiFloatVisibility = syncAiFloatVisibility;

  function formatAiModelBadge(provider, model) {
    if (!model) return '';
    const shortM = String(model).replace(/^@cf\/[^/]+\//i, '').replace(/^[^/]+\//, '');
    if (provider === 'workers_ai') return '☁️ Workers AI · ' + shortM;
    if (provider === 'openrouter') return '🟣 OpenRouter · ' + (model === 'openrouter/free' ? 'free' : shortM);
    return '⚡ ' + shortM;
  }

  function setAiPublicStatus(st) {
    if (st && typeof st === 'object') aiStatus = Object.assign({}, aiStatus, st);
    if ($('aiModelBadge')) $('aiModelBadge').textContent = formatAiModelBadge(aiStatus.provider, aiStatus.model);
    syncAiFloatVisibility();
  }
  window.setAiPublicStatus = setAiPublicStatus;
  if (window.__pendingAiStatus) { setAiPublicStatus(window.__pendingAiStatus); delete window.__pendingAiStatus; }

  // ---- Phần cài đặt Admin: hỗ trợ OpenRouter (nhiều model :free), Google Gemini API & Cloudflare Workers AI ----
  let admAiLastCfg = null;
  let orModelsFetchedOnce = false;

  function getSelectedAdmAiProvider() {
    const v = $('admAiProvider')?.value;
    if (v === 'workers_ai' || v === 'openrouter') return v;
    return 'gemini';
  }

  function syncAdmAiProviderUi() {
    const prov = getSelectedAdmAiProvider();
    const gBox = $('admAiGeminiFields'), oBox = $('admAiOpenRouterFields'), wBox = $('admAiWorkersFields');
    const fbWrap = $('admAiFallbackWaiWrap');
    if (gBox) gBox.style.display = prov === 'gemini' ? 'flex' : 'none';
    if (oBox) oBox.style.display = prov === 'openrouter' ? 'flex' : 'none';
    if (wBox) wBox.style.display = prov === 'workers_ai' ? 'flex' : 'none';
    if (fbWrap) fbWrap.style.display = prov === 'workers_ai' ? 'none' : 'flex';
    if ($('btnAdmAiClearKey')) {
      const showClrG = prov === 'gemini' && admAiLastCfg && !admAiLastCfg.envKeySet && admAiLastCfg.hasApiKey;
      $('btnAdmAiClearKey').style.display = showClrG ? '' : 'none';
    }
    if ($('btnAdmAiClearOrKey')) {
      const showClrOr = prov === 'openrouter' && admAiLastCfg && !admAiLastCfg.envOpenrouterKeySet && admAiLastCfg.hasOpenrouterKey;
      $('btnAdmAiClearOrKey').style.display = showClrOr ? '' : 'none';
    }
  }

  function populateAdmDatalist(inpId, dlId, modelsList, selectedId, fallbackVal) {
    const inp = $(inpId), dl = $(dlId);
    if (!inp) return;
    const cur = selectedId || inp.value || fallbackVal;
    if (dl && Array.isArray(modelsList) && modelsList.length) {
      dl.innerHTML = modelsList.map((m, i) => {
        const id = typeof m === 'string' ? m : m.id;
        const lbl = typeof m === 'string' ? m : (m.label || m.id);
        return `<option value="${esc(id)}" label="${esc(i === 0 ? '⭐ ' + lbl : lbl)}"></option>`;
      }).join('');
    }
    inp.value = cur;
  }
  const populateAdmAiModels = (list, sel) => populateAdmDatalist('admAiModel', 'admAiModelList', list, sel, 'gemini-3.5-flash-lite');
  const populateAdmOrModels = (list, sel) => populateAdmDatalist('admAiOrModel', 'admAiOrModelList', list, sel, 'openrouter/free');
  const populateAdmWaiModels = (list, sel) => populateAdmDatalist('admAiWorkersModel', 'admAiWorkersModelList', list, sel, '@cf/meta/llama-3.3-70b-instruct-fp8-fast');

  async function fetchLatestGeminiModels(silent, autoPickRecommended) {
    if (!isAdminActive()) return;
    const btn = $('btnAdmAiFetchModels'), msg = $('admAiMsg');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳...'; }
    try {
      const r = await apiFetch('POST', 'ai_models', {
        user: loggedUser, token: loggedToken,
        provider: 'gemini',
        apiKey: ($('admAiApiKey')?.value || '').trim(),
        baseUrl: ($('admAiBaseUrl')?.value || '').trim(),
        gatewayToken: ($('admAiGatewayToken')?.value || '').trim(),
      });
      if (!r || !r.success || !Array.isArray(r.models)) {
        if (!silent && msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Không tải được danh sách model.'); }
        return;
      }
      const curVal = $('admAiModel')?.value || '';
      const pick = (autoPickRecommended || !r.models.some((m) => m.id === curVal)) ? r.recommended : curVal;
      populateAdmAiModels(r.models, pick);
      aiModelsFetchedOnce = true;
      if (!silent && msg) { msg.style.color = '#15803d'; msg.textContent = '✅ ' + r.message; }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  async function fetchLatestOpenRouterModels(silent, autoPickRecommended) {
    if (!isAdminActive()) return;
    const btn = $('btnAdmAiFetchOrModels'), msg = $('admAiMsg');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳...'; }
    try {
      const r = await apiFetch('POST', 'ai_models', {
        user: loggedUser, token: loggedToken,
        provider: 'openrouter',
        openrouterApiKey: ($('admAiOrApiKey')?.value || '').trim(),
        openrouterBaseUrl: ($('admAiOrBaseUrl')?.value || '').trim(),
      });
      if (!r || !r.success || !Array.isArray(r.models)) {
        if (!silent && msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Không tải được danh sách model OpenRouter.'); }
        return;
      }
      const curVal = $('admAiOrModel')?.value || '';
      const pick = (autoPickRecommended || !r.models.some((m) => m.id === curVal)) ? r.recommended : curVal;
      populateAdmOrModels(r.models, pick);
      orModelsFetchedOnce = true;
      if (!silent && msg) { msg.style.color = '#15803d'; msg.textContent = '✅ ' + r.message; }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  function renderAdmAiCfg(cfg, workersModels, openrouterModels) {
    if (!cfg) return;
    admAiLastCfg = cfg;
    const prov = cfg.provider === 'workers_ai' ? 'workers_ai' : (cfg.provider === 'openrouter' ? 'openrouter' : 'gemini');
    if ($('admAiEnabled')) $('admAiEnabled').checked = !!cfg.enabled;
    if ($('admAiProvider')) $('admAiProvider').value = prov;
    if ($('admAiAdminOnly')) $('admAiAdminOnly').checked = !!cfg.adminOnly;
    if ($('admAiAllowSearch')) $('admAiAllowSearch').checked = cfg.allowSearch !== false;
    if ($('admAiAllowDocs')) $('admAiAllowDocs').checked = cfg.allowDocs !== false;
    if ($('admAiAllowFinance')) $('admAiAllowFinance').checked = cfg.allowFinance !== false;
    if ($('admAiAllowHtml')) $('admAiAllowHtml').checked = cfg.allowHtml !== false;
    if ($('admAiFallbackWai')) $('admAiFallbackWai').checked = !!cfg.fallbackWorkersAi;
    populateAdmAiModels(null, cfg.model || 'gemini-3.5-flash-lite');
    populateAdmOrModels(openrouterModels || null, cfg.openrouterModel || 'openrouter/free');
    populateAdmWaiModels(workersModels || null, cfg.workersModel || '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
    if ($('admAiBaseUrl')) $('admAiBaseUrl').value = cfg.baseUrl || '';
    if ($('admAiOrBaseUrl')) $('admAiOrBaseUrl').value = cfg.openrouterBaseUrl || '';
    if ($('admAiApiKey')) {
      $('admAiApiKey').value = '';
      $('admAiApiKey').disabled = !!cfg.envKeySet;
      $('admAiApiKey').placeholder = cfg.envKeySet
        ? '🔒 Đang dùng Worker Secret GEMINI_API_KEY'
        : (cfg.hasApiKey ? '•••••••• (Đã lưu key · nhập mới để thay)' : 'Dán AIza... từ Google AI Studio');
    }
    if ($('admAiOrApiKey')) {
      $('admAiOrApiKey').value = '';
      $('admAiOrApiKey').disabled = !!cfg.envOpenrouterKeySet;
      $('admAiOrApiKey').placeholder = cfg.envOpenrouterKeySet
        ? '🔒 Đang dùng Worker Secret OPENROUTER_API_KEY'
        : (cfg.hasOpenrouterKey ? '•••••••• (Đã lưu OpenRouter Key · nhập mới để thay)' : 'Dán sk-or-v1-... từ openrouter.ai/keys');
    }
    if ($('admAiGatewayToken')) {
      $('admAiGatewayToken').value = '';
      $('admAiGatewayToken').disabled = !!cfg.envGatewayTokenSet;
      $('admAiGatewayToken').placeholder = cfg.envGatewayTokenSet
        ? '🔒 Đang dùng Worker Secret CF_AIG_TOKEN'
        : (cfg.hasGatewayToken ? '•••••••• (Đã lưu Gateway Token · nhập mới để thay)' : 'Dán Token khi bật Authenticated Gateway (tùy chọn)');
    }
    if ($('btnAdmAiClearGwToken')) $('btnAdmAiClearGwToken').style.display = (!cfg.envGatewayTokenSet && cfg.hasGatewayToken) ? '' : 'none';
    const wNote = $('admAiWaiBindNote');
    if (wNote) {
      if (cfg.hasWorkersAiBinding) {
        wNote.style.color = '#065f46';
        wNote.innerHTML = '✅ <b>Worker đã gắn binding Workers AI (env.AI)</b> — sẵn sàng chạy không bị chặn vùng và không cần API Key.';
      } else {
        wNote.style.color = '#b45309';
        wNote.innerHTML = '⚠️ <b>Worker chưa gắn binding Workers AI</b>: hãy thêm <code>[ai]</code> + <code>binding = "AI"</code> vào <code>worker/wrangler.toml</code> (hoặc Cloudflare Dashboard → Worker → Settings → Bindings → Add Workers AI tên <code>AI</code>) rồi deploy lại.';
      }
    }
    syncAdmAiProviderUi();
    const pill = $('admAiStatusPill');
    if (pill) {
      const modeTxt = prov === 'workers_ai' ? 'Workers AI' : (prov === 'openrouter' ? 'OpenRouter' : 'Gemini');
      if (cfg.enabled && cfg.configured) {
        pill.textContent = `🟢 Đang bật · ${modeTxt}` + (cfg.adminOnly ? ' (Chỉ Admin)' : '');
        pill.style.background = '#dcfce7'; pill.style.color = '#166534';
      } else if (cfg.enabled) {
        pill.textContent = prov === 'workers_ai' ? '🟡 Bật · Thiếu binding AI' : `🟡 Bật · Thiếu ${modeTxt} Key`;
        pill.style.background = '#fef3c7'; pill.style.color = '#92400e';
      } else {
        pill.textContent = '⚪ Đang tắt';
        pill.style.background = '#e2e8f0'; pill.style.color = '#475569';
      }
    }
    setAiPublicStatus({
      enabled: !!cfg.enabled, adminOnly: !!cfg.adminOnly, provider: prov, configured: !!cfg.configured,
      model: cfg.activeModel || (prov === 'workers_ai' ? cfg.workersModel : (prov === 'openrouter' ? cfg.openrouterModel : cfg.model)) || 'openrouter/free',
      allowDocs: cfg.allowDocs !== false, allowSearch: cfg.allowSearch !== false,
      allowFinance: cfg.allowFinance !== false, allowHtml: cfg.allowHtml !== false,
    });
  }

  async function loadAiAdminCfg() {
    const box = $('adminAiCfgBox');
    if (!isAdminActive()) { if (box) box.style.display = 'none'; return; }
    if (box) box.style.display = '';
    try {
      const r = await apiFetch('POST', 'ai_cfg_get', { user: loggedUser, token: loggedToken });
      if (r && r.success && r.cfg) {
        renderAdmAiCfg(r.cfg, r.workersModels, r.openrouterModels);
        if (r.cfg.provider === 'gemini' && r.cfg.hasApiKey && !aiModelsFetchedOnce) fetchLatestGeminiModels(true, false);
        if (r.cfg.provider === 'openrouter' && !orModelsFetchedOnce) fetchLatestOpenRouterModels(true, false);
      }
    } catch (e) {}
  }
  window.loadAiAdminCfg = loadAiAdminCfg;

  async function saveAiAdminCfg(opts) {
    if (!isAdminActive()) return;
    const o = opts || {};
    const btn = $('btnAdmAiSave'), msg = $('admAiMsg');
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Đang lưu...'; }
    try {
      const payload = {
        enabled: !!$('admAiEnabled')?.checked,
        provider: getSelectedAdmAiProvider(),
        adminOnly: !!$('admAiAdminOnly')?.checked,
        model: ($('admAiModel')?.value || 'gemini-3.5-flash-lite').trim(),
        openrouterModel: ($('admAiOrModel')?.value || 'openrouter/free').trim(),
        openrouterApiKey: o.clearOrKey ? '' : ($('admAiOrApiKey')?.value || '').trim(),
        openrouterBaseUrl: ($('admAiOrBaseUrl')?.value || '').trim(),
        workersModel: ($('admAiWorkersModel')?.value || '@cf/meta/llama-3.3-70b-instruct-fp8-fast').trim(),
        apiKey: o.clearKey ? '' : ($('admAiApiKey')?.value || '').trim(),
        baseUrl: ($('admAiBaseUrl')?.value || '').trim(),
        gatewayToken: o.clearGwToken ? '' : ($('admAiGatewayToken')?.value || '').trim(),
        clearApiKey: !!o.clearKey,
        clearOpenrouterKey: !!o.clearOrKey,
        clearGatewayToken: !!o.clearGwToken,
        fallbackWorkersAi: !!$('admAiFallbackWai')?.checked,
        allowSearch: !!$('admAiAllowSearch')?.checked,
        allowDocs: !!$('admAiAllowDocs')?.checked,
        allowFinance: !!$('admAiAllowFinance')?.checked,
        allowHtml: !!$('admAiAllowHtml')?.checked,
      };
      const r = await apiFetch('POST', 'ai_cfg_save', { user: loggedUser, token: loggedToken, cfg: JSON.stringify(payload) });
      if (!r || !r.success) {
        if (msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Lưu cấu hình AI thất bại.'); }
        return;
      }
      renderAdmAiCfg(r.cfg);
      if (msg) { msg.style.color = '#15803d'; msg.textContent = '✅ ' + r.message; }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  $('admAiProvider')?.addEventListener('change', () => {
    syncAdmAiProviderUi();
    if (getSelectedAdmAiProvider() === 'openrouter' && !orModelsFetchedOnce) fetchLatestOpenRouterModels(true, false);
  });
  document.querySelectorAll('#adminAiCfgBox .adm-or-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      if ($('admAiOrBaseUrl')) $('admAiOrBaseUrl').value = btn.dataset.orUrl || '';
      if ($('admAiOrModel') && btn.dataset.orModel) $('admAiOrModel').value = btn.dataset.orModel;
    });
  });
  $('btnAdmAiFetchModels')?.addEventListener('click', () => fetchLatestGeminiModels(false, true));
  $('btnAdmAiFetchOrModels')?.addEventListener('click', () => fetchLatestOpenRouterModels(false, true));
  $('btnAdmAiSave')?.addEventListener('click', () => saveAiAdminCfg({}));
  $('btnAdmAiClearKey')?.addEventListener('click', () => {
    if (!confirm('Xóa Gemini API Key đang lưu trên Cloudflare D1?')) return;
    saveAiAdminCfg({ clearKey: true });
  });
  $('btnAdmAiClearOrKey')?.addEventListener('click', () => {
    if (!confirm('Xóa OpenRouter API Key đang lưu trên Cloudflare D1?')) return;
    saveAiAdminCfg({ clearOrKey: true });
  });
  $('btnAdmAiClearGwToken')?.addEventListener('click', () => {
    if (!confirm('Xóa AI Gateway Token (cf-aig-authorization) đang lưu trên Cloudflare D1?')) return;
    saveAiAdminCfg({ clearGwToken: true });
  });
  $('btnAdmAiTest')?.addEventListener('click', async function () {
    const msg = $('admAiMsg'), old = this.textContent;
    const prov = getSelectedAdmAiProvider();
    this.disabled = true; this.textContent = '⏳ Đang thử...';
    if (msg) {
      msg.style.color = '#3730a3';
      msg.textContent = prov === 'workers_ai'
        ? '⏳ Đang kiểm tra kết nối Cloudflare Workers AI (env.AI)...'
        : (prov === 'openrouter'
          ? '⏳ Đang kiểm tra kết nối tới OpenRouter API qua Worker...'
          : '⏳ Đang kiểm tra kết nối tới Google Gemini API qua Worker...');
    }
    try {
      const r = await apiFetch('POST', 'ai_test', {
        user: loggedUser, token: loggedToken,
        provider: prov,
        apiKey: ($('admAiApiKey')?.value || '').trim(),
        model: ($('admAiModel')?.value || 'gemini-3.5-flash-lite').trim(),
        openrouterApiKey: ($('admAiOrApiKey')?.value || '').trim(),
        openrouterModel: ($('admAiOrModel')?.value || 'openrouter/free').trim(),
        openrouterBaseUrl: ($('admAiOrBaseUrl')?.value || '').trim(),
        workersModel: ($('admAiWorkersModel')?.value || '@cf/meta/llama-3.3-70b-instruct-fp8-fast').trim(),
        baseUrl: ($('admAiBaseUrl')?.value || '').trim(),
        gatewayToken: ($('admAiGatewayToken')?.value || '').trim(),
      });
      if (r && r.success) {
        if (prov === 'gemini') {
          if (Array.isArray(r.models) && r.models.length) populateAdmAiModels(r.models, r.model);
          else if (r.model) populateAdmAiModels(null, r.model);
        } else if (prov === 'openrouter') {
          if (r.model) populateAdmOrModels(null, r.model);
        } else if (r.model) {
          populateAdmWaiModels(null, r.model);
        }
        if (msg) { msg.style.color = '#15803d'; msg.textContent = `✅ ${r.message} ("${String(r.reply || '').slice(0, 80)}")`; }
      } else {
        if (msg) { msg.style.color = '#b91c1c'; msg.textContent = '❌ ' + ((r && r.message) || 'Kết nối thất bại.'); }
      }
    } finally { this.disabled = false; this.textContent = old; }
  });

  // ---- Markdown gọn an toàn (hỗ trợ cả bảng Markdown cho kết quả tính toán) ----
  function renderAiMarkdown(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let inUl = false, inOl = false, tblRows = [];
    const fmtInline = (s) => esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\*([^*]+)\*/g, '<i>$1</i>');
    const flushTable = () => {
      if (!tblRows.length) return;
      const bodyRows = tblRows.filter((r) => !/^\|?[\s:|-]+\|?$/.test(r));
      if (bodyRows.length) {
        const parseCells = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => fmtInline(c.trim()));
        const head = parseCells(bodyRows[0]);
        let h = '<table><thead><tr>' + head.map((c) => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
        bodyRows.slice(1).forEach((r) => {
          h += '<tr>' + parseCells(r).map((c) => `<td>${c}</td>`).join('') + '</tr>';
        });
        out.push(h + '</tbody></table>');
      }
      tblRows = [];
    };
    const closeLists = () => {
      flushTable();
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };
    lines.forEach((raw) => {
      const tr = raw.trim();
      if (!tr) { closeLists(); return; }
      if (/^\|.+\|$/.test(tr)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (inOl) { out.push('</ol>'); inOl = false; }
        tblRows.push(tr);
        return;
      }
      flushTable();
      if (/^#{1,3}\s+/.test(tr)) {
        closeLists();
        out.push(`<div style="font-weight:800;color:#0f766e;margin:5px 0 2px;">${fmtInline(tr.replace(/^#{1,3}\s+/, ''))}</div>`);
      } else if (/^[-•*]\s+/.test(tr)) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        out.push(`<li>${fmtInline(tr.replace(/^[-•*]\s+/, ''))}</li>`);
      } else if (/^\d+[.)]\s+/.test(tr)) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${fmtInline(tr.replace(/^\d+[.)]\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p style="margin:3px 0;">${fmtInline(tr)}</p>`);
      }
    });
    closeLists();
    return out.join('');
  }

  // ---- Đọc HTML màn hình đang mở + tìm kiếm toàn bộ trang công cụ HTML/JSON tĩnh trên web ----
  function aiNormVi(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  }

  function aiStripHtmlToText(raw, maxLen) {
    return String(raw || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|svg|noscript|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/(th|td)>/gi, ' | ')
      .replace(/<\/tr>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|section|article)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, maxLen || 9000);
  }

  function aiDomToReadable(root, maxLen) {
    if (!root) return '';
    try {
      const clone = root.cloneNode(true);
      clone.querySelectorAll('script,style,svg,noscript,input[type="password"],#aiChatModal,#aiDockWrap,#adminAiCfgBox').forEach((el) => el.remove());
      clone.querySelectorAll('table').forEach((tbl) => {
        const rows = [];
        tbl.querySelectorAll('tr').forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th,td')).map((td) => td.textContent.replace(/\s+/g, ' ').trim());
          if (cells.some(Boolean)) rows.push('| ' + cells.join(' | ') + ' |');
        });
        tbl.replaceWith(document.createTextNode('\n' + rows.slice(0, 70).join('\n') + '\n'));
      });
      return clone.textContent.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, maxLen || 8000);
    } catch (e) { return ''; }
  }

  function collectActiveWebScreenForAi() {
    // Ưu tiên modal/iframe đang mở trên cùng (tuyệt đối bỏ qua Báo cáo bệnh để không gửi định danh bệnh nhân)
    const modals = Array.from(document.querySelectorAll('.modal, [id$="Modal"]')).filter((el) => {
      if (!el || el.id === 'aiChatModal' || /baocao|bcb/i.test(el.id)) return false;
      const st = window.getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && el.offsetHeight > 40;
    });
    if (modals.length) {
      const top = modals[modals.length - 1];
      const fr = top.querySelector('iframe');
      if (fr && fr.src && !/baocaobenh/i.test(fr.src)) {
        try {
          if (fr.contentDocument && fr.contentDocument.body) {
            return {
              title: fr.contentDocument.title || top.id,
              text: aiDomToReadable(fr.contentDocument.body, 8500),
            };
          }
        } catch (e) {}
      }
      return {
        title: top.querySelector('h2,h3')?.textContent?.trim() || top.id,
        text: aiDomToReadable(top, 8500),
      };
    }
    const mainEl = document.querySelector('#mainApp, main, .container, body');
    return { title: (document.title || 'Trang chính') + ' (Màn hình hiện tại)', text: aiDomToReadable(mainEl, 6000) };
  }

  async function ensureStaticWebIndex() {
    if (aiStaticIndexCache.ready) return aiStaticIndexCache.chunks;
    if (aiStaticIndexCache.loading) return aiStaticIndexCache.loading;
    aiStaticIndexCache.loading = (async () => {
      const chunks = [];
      const fetchTxt = (u) => fetch(u, { cache: 'default' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
      const [ontapJson, chandoanHtml, ontapDdHtml, qd162Html, qd2131Html, qd3925Html, qd3892Html, qd4079Html, tracuuHtml, cmeHtml, thuchiHtml, ccddHtml] = await Promise.all([
        fetchTxt('./congcu/ontap_docs.json'),
        fetchTxt('./congcu/chandoan.html'),
        fetchTxt('./congcu/ontap_dd.html'),
        fetchTxt('./congcu/qd162.html'),
        fetchTxt('./congcu/qd2131.html'),
        fetchTxt('./congcu/qd3925.html'),
        fetchTxt('./congcu/qd3892.html'),
        fetchTxt('./congcu/qd4079.html'),
        fetchTxt('./congcu/tracuu.html'),
        fetchTxt('./congcu/cme.html'),
        fetchTxt('./thuchi.html'),
        fetchTxt('./congcuddkhoacc.html'),
      ]);
      const pushPiece = (src, text) => {
        const cleanT = String(text || '').replace(/\s+/g, ' ').trim();
        if (cleanT.length < 20) return;
        chunks.push({ src, text: cleanT.slice(0, 1400), norm: aiNormVi(src + ' ' + cleanT.slice(0, 1400)) });
      };
      // 1) 7 văn bản pháp quy đầy đủ trong ontap_docs.json (TT16, QĐ3916, TT20, TT31, TT07, TT32, TT51)
      try {
        const obj = JSON.parse(ontapJson || '{}');
        Object.entries(obj).forEach(([k, v]) => {
          const mt = String(v).match(/<title[^>]*>(.*?)<\/title>/i);
          const lbl = mt ? mt[1].replace(/\s+/g, ' ').trim() : k.toUpperCase();
          const txt = aiStripHtmlToText(v, 55000);
          for (let pos = 0; pos < txt.length; pos += 1200) {
            pushPiece(`${k.toUpperCase()} (${lbl})`, txt.slice(pos, pos + 1350));
          }
        });
      } catch (e) {}
      // 2) Danh mục thí điểm 178 Chẩn đoán điều dưỡng QĐ 4036/QĐ-BYT (chandoan.html)
      try {
        const m = chandoanHtml.match(/<script[^>]*id=["']data["'][^>]*>([\s\S]*?)<\/script>/i);
        if (m) {
          const parsed = JSON.parse(m[1]);
          if (parsed && Array.isArray(parsed.list)) {
            const domMap = {};
            (parsed.domains || []).forEach((dm) => { domMap[dm.id] = dm.name; });
            const typeMap = { HT: 'Vấn đề hiện tại', NC: 'Nguy cơ', TC: 'Tăng cường sức khỏe' };
            parsed.list.forEach((x) => {
              const parts = [
                `Lĩnh vực ${x.d}: ${domMap[x.d] || ''}`,
                `Loại: ${typeMap[x.t] || x.t}${x.dt ? ' [ĐT]' : ''}`,
                x.pair ? `Mã cặp tương ứng: ${x.pair}` : '',
                `Định nghĩa: ${x.def || ''}`,
                x.dc && x.dc.length ? `Đặc điểm xác định: ${x.dc.join('; ')}` : '',
                x.yt && x.yt.length ? `Yếu tố liên quan: ${x.yt.join('; ')}` : '',
                x.nc && x.nc.length ? `Yếu tố nguy cơ: ${x.nc.join('; ')}` : '',
                x.tt && x.tt.length ? `Tình trạng liên quan: ${x.tt.join('; ')}` : '',
                x.ly && x.ly.length ? `Lưu ý chuyên môn: ${x.ly.join('; ')}` : '',
              ].filter(Boolean).join(' · ');
              pushPiece(`Chẩn đoán ĐD ${x.c} · ${x.n}`, parts);
            });
          } else if (Array.isArray(parsed)) {
            parsed.forEach((d) => {
              const dxs = (d.dx || []).map((x) => `${x.c}: ${x.n}${x.note ? ' (' + x.note + ')' : ''}`).join('; ');
              pushPiece(`Chẩn đoán ĐD [${d.icd || ''}] ${d.name || ''}`, `Khoa: ${d.kh || ''} · ICD: ${d.icd || ''} · Bệnh: ${d.name || ''} · Chẩn đoán ĐD: ${dxs}`);
            });
          }
        }
      } catch (e) {}
      // 3) Ngân hàng câu hỏi ôn thi Điều dưỡng (ontap_dd.html)
      try {
        const m = ontapDdHtml.match(/const\s+Q\s*=\s*(\[[\s\S]*?\]);/);
        if (m) {
          const qs = JSON.parse(m[1]);
          (qs || []).forEach((q) => {
            const ans = (Array.isArray(q.opts) && typeof q.a === 'number') ? q.opts[q.a] : '';
            pushPiece(`Ôn tập ĐD [${q.id || ''}/${q.sec || ''}]`, `${q.q} | Đáp án: ${ans || (q.opts || []).join(' / ')}`);
          });
        }
      } catch (e) {}
      // 4) QĐ 162 Hướng dẫn Chẩn đoán & Điều trị Lao (qd162.html: PAGES + bảng liều thuốc D)
      try {
        const md = qd162Html.match(/const\s+D\s*=\s*(\{[\s\S]*?\});/);
        if (md) pushPiece('QĐ 162 — Bảng liều thuốc lao chuẩn', md[1].slice(0, 2600));
        const posP = qd162Html.indexOf('const PAGES = [');
        if (posP >= 0) {
          const endP = qd162Html.indexOf('];', posP);
          if (endP > posP) {
            const pages = JSON.parse(qd162Html.slice(posP + 14, endP + 1));
            (pages || []).forEach((pg) => {
              if (pg && pg.text) pushPiece(`QĐ 162 Lao (trang ${pg.n})`, pg.text);
            });
          }
        }
      } catch (e) {}
      // 4b) QĐ 2131 Hướng dẫn Chẩn đoán & Điều trị BPTNMT / COPD (qd2131.html: PAGES)
      try {
        const posP2 = qd2131Html.indexOf('const PAGES = [');
        if (posP2 >= 0) {
          const endP2 = qd2131Html.indexOf('];', posP2);
          if (endP2 > posP2) {
            const pages2 = JSON.parse(qd2131Html.slice(posP2 + 14, endP2 + 1));
            (pages2 || []).forEach((pg) => {
              if (pg && pg.text) pushPiece(`QĐ 2131 BPTNMT/COPD (${pg.lbl || ('trang ' + pg.n)})`, pg.text);
            });
          }
        }
      } catch (e) {}
      // 4c) QĐ 3925 (NKTN/CAUTI), QĐ 3892 (NKH/CLABSI), QĐ 4079 (KKTK DC/TBYT)
      [
        [qd3925Html, 'QĐ 3925 Giám sát NKTN/CAUTI'],
        [qd3892Html, 'QĐ 3892 Giám sát NKH/CLABSI'],
        [qd4079Html, 'QĐ 4079 Khử khuẩn Tiệt khuẩn DC/TBYT'],
      ].forEach(([rawHtml, tag]) => {
        try {
          if (!rawHtml) return;
          const p0 = rawHtml.indexOf('const PAGES = [');
          if (p0 >= 0) {
            const p1 = rawHtml.indexOf('];', p0);
            if (p1 > p0) {
              const pgs = JSON.parse(rawHtml.slice(p0 + 14, p1 + 1));
              (pgs || []).forEach((pg) => {
                if (pg && pg.text) pushPiece(`${tag} (${pg.lbl || ('trang ' + pg.n)})`, pg.text);
              });
            }
          }
        } catch (e) {}
      });
      // 5) Tra cứu Y tế & Thang điểm (tracuu.html: TT51 + các công cụ tính)
      try {
        const posT = tracuuHtml.indexOf('const TT51 = [');
        if (posT >= 0) {
          const endT = tracuuHtml.indexOf('const SUBS', posT);
          if (endT > posT) {
            const cleaned = aiStripHtmlToText(tracuuHtml.slice(posT, endT), 24000);
            for (let pos = 0; pos < cleaned.length; pos += 1200) {
              pushPiece('Tra cứu Y tế · Thông tư 51 Phản vệ', cleaned.slice(pos, pos + 1350));
            }
          }
        }
        pushPiece('Tra cứu Y tế (tracuu.html)', 'Các công cụ tích hợp trên tracuu.html: QĐ 162 Điều trị Lao, QĐ 2131 Điều trị BPTNMT (COPD), Thông tư 51 Phản vệ, Thang điểm NEWS2, GCS, RASS, mMRC, VAS, Morse, Braden, VIP, tính tốc độ truyền dịch (giọt/phút, ml/giờ) và tính liều khí dung (Berodual).');
      } catch (e) {}
      // 6) Các trang công cụ nội bộ còn lại
      if (cmeHtml) pushPiece('Trang Quản lý CME (congcu/cme.html)', aiStripHtmlToText(cmeHtml, 2600));
      if (thuchiHtml) pushPiece('Trang Thu chi nội bộ (thuchi.html)', aiStripHtmlToText(thuchiHtml, 2600));
      if (ccddHtml) pushPiece('Trang Ôn tập & Biểu mẫu ĐD (congcuddkhoacc.html)', aiStripHtmlToText(ccddHtml, 2600));

      aiStaticIndexCache.chunks = chunks;
      aiStaticIndexCache.ready = true;
      return chunks;
    })();
    return aiStaticIndexCache.loading;
  }

  async function searchStaticWebContext(query) {
    const qn = aiNormVi(query);
    const needStatic = /qd\s*162|qd162|qd\s*2131|qd2131|qd\s*3925|qd3925|qd\s*3892|qd3892|qd\s*4079|qd4079|cauti|nktn|clabsi|nkh|tiet nieu|nhiem khuan huyet|khu khuan|tiet khuan|spaulding|bowie|tktt|prion|iuss|copd|bptnmt|tac nghen man tinh|gold|bipap|clcr|lao|thong tu|tt\s*51|tt51|tt\s*16|tt\s*20|tt\s*31|tt\s*32|tt\s*07|qd\s*3916|phan ve|nhiem khuan|chat thai|ung xu|chan doan|icd|dieu duong|on tap|de cuong|news2|gcs|rass|morse|braden|vas|truyen dich|khi dung|lieu thuoc|phac do|html|trang|toan web|tat ca/.test(qn);
    if (!needStatic) return '';
    const chunks = await ensureStaticWebIndex();
    if (!chunks || !chunks.length) return '';
    const stop = new Set(['cho', 'toi', 'xem', 'tim', 'hay', 'cua', 'cac', 'nay', 'nhu', 'the', 'nao', 'lam', 'sao', 'tom', 'tat', 'tra', 'cuu', 'tinh', 'toan', 'theo', 'tren', 'web', 'html']);
    const toks = qn.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !stop.has(t)).slice(0, 10);
    if (!toks.length) return '';
    const scored = [];
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      let sc = 0;
      for (let j = 0; j < toks.length; j++) {
        if (ch.norm.includes(toks[j])) sc += (toks[j].length >= 4 ? 2 : 1);
      }
      if (sc > 0) scored.push({ ch, sc });
    }
    scored.sort((a, b) => b.sc - a.sc);
    return scored.slice(0, 5).map(({ ch }) => `[${ch.src}]\n${ch.text}`).join('\n\n').slice(0, 7500);
  }

  function appendAiBubble(kind, text, sources) {
    const box = $('aiMsgsBox'); if (!box) return null;
    const div = document.createElement('div');
    div.className = 'ai-bubble ' + kind;
    if (kind === 'user') div.textContent = text;
    else if (kind === 'err') div.textContent = '⚠️ ' + text;
    else {
      let inner = renderAiMarkdown(text);
      const srcHtml = (Array.isArray(sources) && sources.length)
        ? sources.map((s) => `<span class="ai-src-pill">${esc(s)}</span>`).join('')
        : '';
      inner += `<div class="ai-src-row">${srcHtml}<button type="button" class="vb-sbtn" data-ai-copy="1" style="margin-left:auto;padding:1px 6px;font-size:.64rem;">📋 Chép</button></div>`;
      div.innerHTML = inner;
      div.dataset.rawText = text;
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function renderWelcomeAndHistory() {
    const box = $('aiMsgsBox'); if (!box) return;
    box.innerHTML = '';
    appendAiBubble('bot', 'Xin chào! Tôi là **Trợ lý AI nội bộ toàn web** Khoa Cấp cứu — có thể **tra cứu, tóm tắt và tính toán** từ dữ liệu D1 (công tháng, lịch trực, phép năm, giao ban/giường, thu chi, thiết bị, CME, văn bản/Excel) lẫn các trang HTML công cụ (QĐ 162, Thông tư BYT, Chẩn đoán ĐD, Ôn tập).\n*Không nhập thông tin định danh bệnh nhân.*', ['📊 D1', '🌐 HTML Web', '🧮 Tính toán']);
    aiHistory.forEach((h) => {
      if (h && h.text) appendAiBubble(h.role === 'model' ? 'bot' : 'user', h.text);
    });
  }

  async function loadAiDocOptions() {
    const sel = $('aiDocSelect'); if (!sel || aiDocsLoaded) return;
    aiDocsLoaded = true;
    const opts = ['<option value="">— Chọn văn bản / biên bản trên D1 —</option>'];
    try {
      const [rVb, rBb] = await Promise.all([
        hasPerm('van_ban') ? apiFetch('POST', 'vb_soan_list', { user: loggedUser, token: loggedToken }).catch(() => null) : Promise.resolve(null),
        (hasPerm('xem_bb_hop') || hasPerm('bb_hop')) ? apiFetch('POST', 'bb_hop_list', { user: loggedUser, token: loggedToken }).catch(() => null) : Promise.resolve(null),
      ]);
      if (rVb && rVb.success && Array.isArray(rVb.list) && rVb.list.length) {
        opts.push('<optgroup label="📄 Văn bản đã soạn / file đưa lên">'
          + rVb.list.slice(0, 40).map((d) => `<option value="doc:${esc(d.id)}">[${esc(d.ngay_vb || '')}] [${esc(d.nhom || '')}] ${esc(d.tieu_de || '')}</option>`).join('')
          + '</optgroup>');
      }
      if (rBb && rBb.success && Array.isArray(rBb.list) && rBb.list.length) {
        opts.push('<optgroup label="📑 Biên bản họp khoa">'
          + rBb.list.slice(0, 15).map((b) => `<option value="bbh:${esc(b.id)}">[Tháng ${esc(b.thang || '')}] ${esc(b.tieu_de || 'Biên bản họp khoa')}</option>`).join('')
          + '</optgroup>');
      }
    } catch (e) {}
    sel.innerHTML = opts.join('');
  }

  function setAiMode(m) {
    aiMode = m || 'auto';
    document.querySelectorAll('#aiChatModal .ai-mbtn').forEach((b) => b.classList.toggle('on', b.dataset.aiMode === aiMode));
    const docBar = $('aiDocBar');
    if (docBar) docBar.style.display = (aiMode === 'summarize' && aiStatus.allowDocs) ? 'flex' : 'none';
    if (aiMode === 'summarize') loadAiDocOptions();
  }

  async function sendAiPrompt(promptText, extraOpts) {
    if (aiBusy) return;
    const txt = String(promptText || '').trim();
    if (!txt) return;
    if (!canUseAiNow()) { appendAiBubble('err', 'Trợ lý AI hiện đang tắt hoặc bạn chưa đăng nhập.'); return; }
    aiBusy = true;
    const sendBtn = $('aiBtnSend');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '⏳'; }
    appendAiBubble('user', txt);
    const loadingDiv = appendAiBubble('bot', '⏳ Đang tra cứu nội bộ và trả lời...');
    const o = extraOpts || {};
    try {
      const payload = {
        user: loggedUser, token: loggedToken, message: txt,
        mode: o.mode || aiMode,
        ngay: (typeof loadedDay !== 'undefined' && loadedDay) ? loadedDay : todayStr(),
        history: JSON.stringify(aiHistory.slice(-6)),
      };
      if (o.doc_id) payload.doc_id = o.doc_id;
      if (o.bbh_id) payload.bbh_id = o.bbh_id;
      if (o.inline_title) payload.inline_title = o.inline_title;
      if (o.inline_text) payload.inline_text = o.inline_text;
      else if (aiAttachedFile && aiAttachedFile.text) {
        payload.inline_title = aiAttachedFile.name;
        payload.inline_text = aiAttachedFile.text;
      }
      const useWebCtx = aiStatus.allowHtml !== false && (!$('aiUseWebCtx') || $('aiUseWebCtx').checked);
      if (useWebCtx) {
        if (!payload.inline_text) {
          const scr = collectActiveWebScreenForAi();
          if (scr && scr.text) {
            payload.web_title = scr.title;
            payload.web_context = scr.text;
          }
        }
        try {
          const sHits = await searchStaticWebContext(txt);
          if (sHits) payload.static_hits = sHits;
        } catch (e) {}
      }

      const r = await apiFetch('POST', 'ai_chat', payload);
      if (loadingDiv) loadingDiv.remove();
      if (!r || !r.success) {
        appendAiBubble('err', (r && r.message) || 'Không nhận được phản hồi từ Trợ lý AI.');
        if (r && r.disabled) { aiStatus.enabled = false; syncAiFloatVisibility(); }
        return;
      }
      if (r.model && (r.model !== aiStatus.model || (r.provider && r.provider !== aiStatus.provider))) {
        aiStatus.model = r.model;
        if (r.provider) aiStatus.provider = r.provider;
        if ($('aiModelBadge')) $('aiModelBadge').textContent = formatAiModelBadge(aiStatus.provider, r.model);
      }
      aiHistory.push({ role: 'user', text: txt }, { role: 'model', text: r.reply });
      if (aiHistory.length > 12) aiHistory = aiHistory.slice(-12);
      saveAiHistorySession();
      appendAiBubble('bot', r.reply, r.sources || []);
    } catch (e) {
      if (loadingDiv) loadingDiv.remove();
      appendAiBubble('err', 'Lỗi kết nối: ' + (e && e.message ? e.message : e));
    } finally {
      aiBusy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Gửi'; }
    }
  }

  function openAiModal(modeOpt) {
    if (!canUseAiNow()) return;
    if (typeof window.positionAiModalNearDock === 'function') window.positionAiModalNearDock();
    if ($('aiChatModal')) $('aiChatModal').style.display = 'block';
    if ($('aiDockWrap')) $('aiDockWrap').style.display = 'none';
    if ($('aiMsgsBox') && !$('aiMsgsBox').children.length) renderWelcomeAndHistory();
    if (modeOpt) setAiMode(modeOpt);
    syncAiResumePill();
    $('aiInput')?.focus();
  }
  function minimizeAiModal() {
    if ($('aiChatModal')) $('aiChatModal').style.display = 'none';
    syncAiFloatVisibility();
  }
  window.openAiModal = openAiModal;

  $('btnAiFloat')?.addEventListener('click', () => openAiModal());
  $('btnAiResume')?.addEventListener('click', () => openAiModal());
  $('aiBtnClose')?.addEventListener('click', minimizeAiModal);
  $('aiBtnWide')?.addEventListener('click', function () {
    const m = $('aiChatModal'); if (!m) return;
    const w = m.classList.toggle('wide');
    this.textContent = w ? '⤡' : '⤢';
    if (typeof window.clampAiModalInView === 'function') window.clampAiModalInView();
  });
  $('aiBtnClearChat')?.addEventListener('click', () => {
    aiHistory = []; saveAiHistorySession(); aiDocsLoaded = false;
    renderWelcomeAndHistory();
    if (aiMode === 'summarize') loadAiDocOptions();
  });

  document.querySelectorAll('#aiChatModal .ai-mbtn').forEach((b) => {
    b.addEventListener('click', () => setAiMode(b.dataset.aiMode));
  });
  $('aiQuickRow')?.addEventListener('click', (e) => {
    const b = e.target.closest('.ai-qchip[data-q]');
    if (b) sendAiPrompt(b.dataset.q);
  });
  $('aiBtnSend')?.addEventListener('click', () => {
    const inp = $('aiInput'); if (!inp) return;
    const txt = inp.value.trim(); if (!txt) return;
    inp.value = '';
    sendAiPrompt(txt);
  });
  $('aiInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('aiBtnSend')?.click(); }
  });
  $('aiBtnSumPicked')?.addEventListener('click', () => {
    const val = $('aiDocSelect')?.value || '';
    if (!val) return appendAiBubble('err', 'Vui lòng chọn 1 văn bản hoặc biên bản trong danh sách.');
    const lbl = $('aiDocSelect').options[$('aiDocSelect').selectedIndex]?.textContent || val;
    if (val.startsWith('doc:')) sendAiPrompt(`Tóm tắt ngắn gọn nội dung chính của văn bản: ${lbl}`, { mode: 'summarize', doc_id: val.slice(4) });
    else if (val.startsWith('bbh:')) sendAiPrompt(`Tóm tắt ngắn gọn nội dung chính của biên bản họp khoa: ${lbl}`, { mode: 'summarize', bbh_id: val.slice(4) });
  });
  $('aiMsgsBox')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-ai-copy]'); if (!btn) return;
    const bubble = btn.closest('.ai-bubble');
    const raw = bubble ? (bubble.dataset.rawText || bubble.innerText) : '';
    try { await navigator.clipboard.writeText(raw); btn.textContent = '✓'; setTimeout(() => { btn.textContent = '📋 Chép'; }, 1400); } catch (err) {}
  });
  $('vbBtnAiSum')?.addEventListener('click', () => {
    const info = typeof window.getVbComposeTextForAi === 'function' ? window.getVbComposeTextForAi() : null;
    if (!info || !info.text.trim()) return;
    openAiModal('summarize');
    sendAiPrompt(`Tóm tắt nhanh ý chính và rà soát thể thức Nghị định 30 của văn bản "${info.title}".`, { mode: 'summarize', inline_title: info.title, inline_text: info.text });
  });
  $('vbvBtnAiSum')?.addEventListener('click', () => {
    const info = typeof window.getVbViewerTextForAi === 'function' ? window.getVbViewerTextForAi() : null;
    if (!info) return;
    openAiModal('summarize');
    sendAiPrompt(`Tóm tắt ngắn gọn nội dung chính của tài liệu "${info.title}".`, { mode: 'summarize', doc_id: info.docId || '', inline_title: info.title, inline_text: info.text });
  });

  // Đính kèm tệp HTML / TXT / CSV / JSON trực tiếp trong khung chat AI
  $('aiBtnAttachFile')?.addEventListener('click', () => $('aiFileAttach')?.click());
  $('aiFileAttach')?.addEventListener('change', function () {
    const f = this.files && this.files[0];
    this.value = '';
    if (!f) return;
    if (f.size > 1500000) { appendAiBubble('err', 'Tệp đính kèm vượt quá 1,5 MB. Hãy chọn tệp HTML/TXT/CSV nhỏ hơn.'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const raw = String(rd.result || '');
      const text = /\.html?$/i.test(f.name) ? aiStripHtmlToText(raw, 16000) : raw.slice(0, 16000);
      aiAttachedFile = { name: f.name, text };
      if ($('aiAttachName')) $('aiAttachName').textContent = f.name;
      if ($('aiAttachPill')) $('aiAttachPill').style.display = 'inline-flex';
      appendAiBubble('bot', `Đã đính kèm tệp **${f.name}** (${text.length.toLocaleString('vi-VN')} ký tự). Hãy nhập yêu cầu tra cứu, tóm tắt hoặc tính toán!`, ['📎 ' + f.name]);
    };
    rd.readAsText(f, 'utf-8');
  });
  $('aiBtnClearAttach')?.addEventListener('click', () => {
    aiAttachedFile = null;
    if ($('aiAttachPill')) $('aiAttachPill').style.display = 'none';
  });

  setTimeout(syncAiFloatVisibility, 1200);
})();
