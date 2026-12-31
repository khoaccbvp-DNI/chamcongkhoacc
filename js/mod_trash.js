// Thùng rác (Admin): xem và khôi phục dữ liệu đã xóa trong 30 ngày
(() => {
  const h = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const auth = () => ({ user: loggedUser || '', token: loggedToken || '' });
  async function load(box) {
    box.textContent = '⏳ Đang tải...';
    const r = await apiFetch('POST', 'trash_list', auth());
    if (!r.success) { box.textContent = r.message || 'Không tải được thùng rác.'; return; }
    if (!r.list.length) { box.textContent = 'Thùng rác đang trống.'; return; }
    box.innerHTML = r.list.map((x) => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #cbd5e1;"><span style="flex:1;min-width:0;"><b>${h(x.loai)}</b>: ${h(x.nhan)}<br><small>${h(x.at)} · ${h(x.boi)} · ${Number(x.n)} dòng</small></span><button type="button" data-grp="${h(x.grp)}">Khôi phục</button></div>`).join('');
  }
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('#btnTrash')) return;
    const d = document.createElement('dialog');
    d.style.cssText = 'width:min(560px,94vw);max-height:80vh;border:1px solid #94a3b8;border-radius:10px;padding:14px;';
    d.innerHTML = '<div style="display:flex;justify-content:space-between;"><b>🗑️ Thùng rác (30 ngày)</b><button type="button" data-close>✖</button></div><div data-box style="margin-top:8px;font-size:.85rem;"></div>';
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    const box = d.querySelector('[data-box]');
    d.addEventListener('click', async (ev) => {
      if (ev.target.closest('[data-close]')) return d.close();
      const b = ev.target.closest('button[data-grp]');
      if (!b) return;
      b.disabled = true;
      const r = await apiFetch('POST', 'trash_restore', { ...auth(), grp: b.dataset.grp });
      alert(r.message || (r.success ? 'Đã khôi phục.' : 'Không khôi phục được.'));
      load(box);
    });
    d.showModal();
    load(box);
  });
})();
