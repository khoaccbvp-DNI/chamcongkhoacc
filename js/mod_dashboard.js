// ================= DASHBOARD TỔNG QUAN 1 MÀN HÌNH (TRƯỞNG KHOA, ĐDHC & LINK CÔNG KHAI · CLOUDFLARE D1) =================
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dmy = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : (s || ''));
  const dm = (s) => (s && s.length === 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : (s || ''));
  const money = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
  const fmtN = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 });

  function shiftIsoDate(iso, deltaDays) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? iso : todayStr();
    const d = new Date(base + 'T00:00:00');
    d.setDate(d.getDate() + deltaDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function shiftIsoMonth(iso, deltaMonths) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? iso : todayStr();
    const y = parseInt(base.slice(0, 4), 10);
    const m = parseInt(base.slice(5, 7), 10) - 1 + deltaMonths;
    const d = new Date(y, m, 1);
    const tToday = todayStr();
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (ym === tToday.slice(0, 7)) return tToday;
    const lastD = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const dayPick = Math.min(parseInt(base.slice(8, 10), 10) || 1, lastD);
    return `${ym}-${String(dayPick).padStart(2, '0')}`;
  }

  let dashAfterSaveMode = false;
  let dashPublicMode = false;
  let dashPublicKey = '';
  let dashLastShareCfg = null;
  let dashLastIsAdmin = false;
  let dashShareBtnTimer = null;
  let dashLastData = null;
  let dashTrendDays = window.innerWidth <= 520 ? 7 : 14;

  function buildBedTrendSvgHtml(trend14, totalBeds, activeIso, daysCount, interactive) {
    const raw = Array.isArray(trend14) ? trend14 : [];
    const n = daysCount === 7 ? 7 : 14;
    const pts = raw.slice(-n);
    if (!pts.length) return '';
    const hasAny = pts.some((p) => p.hasData);
    const maxPct = Math.max(115, ...pts.map((p) => (p.hasData ? (Number(p.occupancyPct) || 0) : 0))) + 8;
    const peak = pts.filter((p) => p.hasData).sort((a, b) => (b.occupancyPct - a.occupancyPct) || (b.hien_dien - a.hien_dien))[0] || null;
    const overCount = pts.filter((p) => p.hasData && p.occupancyPct >= 100).length;

    const W = 680, H = 166, padL = 34, padR = 14, padT = 22, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const step = plotW / pts.length;
    const barW = Math.max(14, Math.min(30, step * 0.54));
    const yOf = (pct) => padT + plotH - (Math.max(0, Math.min(maxPct, pct)) / maxPct) * plotH;
    const y100 = yOf(100);
    const y50 = yOf(50);

    let gridSvg = `
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>
      <line x1="${padL}" y1="${y50.toFixed(1)}" x2="${W - padR}" y2="${y50.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3,3"/>
      <line x1="${padL}" y1="${y100.toFixed(1)}" x2="${W - padR}" y2="${y100.toFixed(1)}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5,4"/>
      <text x="${padL - 4}" y="${(y100 + 3).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="800" fill="#dc2626">100%</text>
      <text x="${padL - 4}" y="${(y50 + 3).toFixed(1)}" text-anchor="end" font-size="9" font-weight="700" fill="#64748b">50%</text>
      <text x="${padL - 4}" y="${(padT + plotH + 3).toFixed(1)}" text-anchor="end" font-size="9" font-weight="700" fill="#64748b">0%</text>
    `;

    let barsSvg = '';
    const lineCoords = [];
    let nodesSvg = '';

    pts.forEach((p, idx) => {
      const cx = padL + step * idx + step / 2;
      const isCur = p.ngay === activeIso;
      const lbl = dm(p.ngay);
      const clickAttr = interactive ? ` data-dash-trend-day="${escAttr(p.ngay)}" style="cursor:pointer;"` : '';
      const tip = p.hasData
        ? `${dmy(p.ngay)}: ${p.hien_dien}/${totalBeds} giường (${p.occupancyPct}%) · Vào +${p.tong_nhap} · Ra -${p.tong_ra} · CS I: ${p.cs1}`
        : `${dmy(p.ngay)}: Chưa có số liệu giao ban`;

      if (isCur) {
        barsSvg += `<rect x="${(cx - step * 0.44).toFixed(1)}" y="${padT - 4}" width="${(step * 0.88).toFixed(1)}" height="${plotH + 8}" rx="6" fill="#dbeafe" opacity="0.55"/>`;
      }

      if (p.hasData) {
        const yTop = yOf(p.occupancyPct);
        const hBar = Math.max(3, padT + plotH - yTop);
        const fill = p.occupancyPct >= 100 ? '#ef4444' : (p.occupancyPct >= 85 ? '#f59e0b' : '#3b82f6');
        barsSvg += `<g${clickAttr}><title>${esc(tip)}</title>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${hBar.toFixed(1)}" rx="4" fill="${fill}" opacity="${isCur ? '0.96' : '0.78'}"/>
          <text x="${cx.toFixed(1)}" y="${Math.max(12, yTop - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${p.occupancyPct >= 100 ? '#b91c1c' : '#1e3a8a'}">${Math.round(p.occupancyPct)}%</text>
        </g>`;
        lineCoords.push(`${cx.toFixed(1)},${yTop.toFixed(1)}`);
        nodesSvg += `<circle cx="${cx.toFixed(1)}" cy="${yTop.toFixed(1)}" r="${isCur ? 4.2 : 3}" fill="#ffffff" stroke="${fill}" stroke-width="2" pointer-events="none"/>`;
      } else {
        barsSvg += `<g${clickAttr}><title>${esc(tip)}</title>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - 6).toFixed(1)}" width="${barW.toFixed(1)}" height="6" rx="2" fill="#e2e8f0"/>
          <text x="${cx.toFixed(1)}" y="${(padT + plotH - 9).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#94a3b8">—</text>
        </g>`;
      }

      barsSvg += `<text x="${cx.toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="${n === 7 ? '10.5' : '9'}" font-weight="${isCur ? '900' : '700'}" fill="${isCur ? '#1d4ed8' : '#475569'}"${clickAttr}>${esc(lbl)}</text>`;
      if (p.hasData) {
        barsSvg += `<text x="${cx.toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#64748b">${p.hien_dien} BN</text>`;
      }
    });

    const polySvg = lineCoords.length >= 2
      ? `<polyline fill="none" stroke="#1e3a8a" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="${lineCoords.join(' ')}" pointer-events="none"/>`
      : '';

    const summaryPill = peak
      ? `Đỉnh ${n} ngày: <b style="color:${peak.occupancyPct >= 100 ? '#dc2626' : '#1d4ed8'};">${peak.occupancyPct}%</b> (${peak.hien_dien}/${totalBeds} BN · ${dm(peak.ngay)})${overCount ? ` · <b style="color:#dc2626;">${overCount} ngày ≥100%</b>` : ''}`
      : 'Chưa có số liệu giao ban trong khoảng ngày này';

    const toggleHtml = interactive
      ? `<div class="dash-trend-tabs">
          <button type="button" class="dash-ttab${n === 7 ? ' on' : ''}" data-dash-trend-days="7">7 ngày</button>
          <button type="button" class="dash-ttab${n === 14 ? ' on' : ''}" data-dash-trend-days="14">14 ngày</button>
        </div>`
      : '';

    return `<div class="dash-trend-box">
      <div class="dash-trend-head">
        <div class="dash-trend-title">📈 Biểu đồ công suất giường ${n} ngày gần nhất <span class="dash-trend-meta">(${summaryPill})</span></div>
        ${toggleHtml}
      </div>
      ${hasAny
        ? `<div class="dash-trend-svg-wrap"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Biểu đồ công suất giường ${n} ngày">${gridSvg}${barsSvg}${polySvg}${nodesSvg}</svg></div>
           <div class="dash-trend-legend">
             <span><i style="background:#3b82f6;"></i>Bình thường (&lt;85%)</span>
             <span><i style="background:#f59e0b;"></i>Cao (85–99%)</span>
             <span><i style="background:#ef4444;"></i>Quá tải (≥100%)</span>
             <span style="margin-left:auto; color:#64748b;">${interactive ? 'Bấm vào cột ngày để xem chi tiết ngày đó' : `Chỉ tiêu: ${totalBeds} giường`}</span>
           </div>`
        : '<div style="font-size:.74rem; color:#64748b; padding:8px 0; text-align:center;">Chưa có dữ liệu giao ban trong ' + n + ' ngày gần nhất.</div>'}
    </div>`;
  }

  function buildDashExportHtml(d, forPrint) {
    const att = d.attendance || {};
    const ac = att.counts || {};
    const gb = d.giaoban || {};
    const mon = d.monthly || null;
    const mGb = (mon && mon.giaoban) || {};
    const mAtt = (mon && mon.attendance) || {};
    const mOps = (mon && mon.ops) || {};
    const eq = d.equipment;
    const bcb = d.bcb;
    const fund = d.fund;
    const app = d.approvals || {};
    const thLbl = mon ? `${mon.thang.slice(5)}/${mon.thang.slice(0, 4)}` : `${d.thang.slice(5)}/${d.thang.slice(0, 4)}`;
    const totCs = (mGb.cs1 || 0) + (mGb.cs2 || 0) + (mGb.cs3 || 0);
    const pCs1 = totCs ? Math.round((mGb.cs1 / totCs) * 100) : 0;
    const pCs2 = totCs ? Math.round((mGb.cs2 / totCs) * 100) : 0;
    const pCs3 = totCs ? Math.max(0, 100 - pCs1 - pCs2) : 0;
    const trendSvg = (mon && mon.bedTrend14) ? buildBedTrendSvgHtml(mon.bedTrend14, gb.totalBeds || 20, d.ngay, dashTrendDays, false) : '';

    if (forPrint) {
      return `
        <div style="font-family:'Times New Roman',serif; font-size:12.5pt; line-height:1.45; color:#000;">
          <p style="margin:0 0 8pt;"><b>I. TÌNH HÌNH TRONG NGÀY ${esc(dmy(d.ngay))}</b> (cập nhật lúc ${esc(d.nowTime || '')})</p>
          <table style="width:100%; border-collapse:collapse; margin-bottom:10pt; font-size:11.5pt;">
            <thead><tr style="background:#f1f5f9;">
              <th style="border:1px solid #334155; padding:5px;">Hạng mục</th>
              <th style="border:1px solid #334155; padding:5px;">Chỉ số ngày ${esc(dmy(d.ngay))}</th>
              <th style="border:1px solid #334155; padding:5px;">Ghi chú chi tiết</th>
            </tr></thead>
            <tbody>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Quân số báo công</b></td>
                <td style="border:1px solid #334155; padding:5px; text-align:center;"><b>${ac.marked || 0} / ${ac.total || 0}</b></td>
                <td style="border:1px solid #334155; padding:5px;">Đi làm: ${ac.lam || 0} · Trực: ${ac.truc || 0} · Nghỉ bù: ${ac.bu || 0} · Phép: ${ac.phep || 0}${ac.benh ? ' · Bệnh: ' + ac.benh : ''}${ac.hoc ? ' · Học: ' + ac.hoc : ''}${ac.unmarked ? ' · Chưa chấm: ' + ac.unmarked : ''}</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Giao ban &amp; Giường bệnh</b></td>
                <td style="border:1px solid #334155; padding:5px; text-align:center;"><b>${gb.hasData ? `${gb.hien_dien}/${gb.totalBeds} (${gb.occupancyPct}%)` : 'Chưa gửi'}</b></td>
                <td style="border:1px solid #334155; padding:5px;">${gb.hasData ? `Cũ: ${gb.benh_cu} · Vào: +${gb.tong_nhap} (NV ${gb.nhap_vien}, CT ${gb.chuyen_toi}) · Ra: -${gb.tong_ra} (XV ${gb.xuat_vien}${gb.chuyen_khoa ? ', CK ' + gb.chuyen_khoa : ''}${gb.chuyen_tuyen ? ', CTuyến ' + gb.chuyen_tuyen : ''}${gb.tu_vong ? ', TV ' + gb.tu_vong : ''}) · CS I/II/III: ${gb.cs1}/${gb.cs2}/${gb.cs3}` : 'Chưa có báo cáo giao ban ngày này'}</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Tua trực ngày</b></td>
                <td style="border:1px solid #334155; padding:5px; text-align:center;"><b>${(att.dutyList || []).length} người</b></td>
                <td style="border:1px solid #334155; padding:5px;">${(att.dutyList || []).length ? att.dutyList.map((u) => `${esc(u.ten)} (${esc(u.ma)})`).join(', ') : 'Chưa ghi nhận'}</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Chờ duyệt &amp; Chuyên môn</b></td>
                <td style="border:1px solid #334155; padding:5px; text-align:center;">Phép: ${app.pendingLeavesCount || 0} · Đổi trực: ${app.pendingSwapsCount || 0}</td>
                <td style="border:1px solid #334155; padding:5px;">${bcb ? `TT 54 chưa gửi: ${bcb.unsentCount} ca (quá 24h: ${bcb.overdue24hCount})` : ''}${bcb && eq ? ' · ' : ''}${eq ? `Thiết bị (${eq.total} máy): hư hỏng ${eq.brokenCount}, phiếu sửa mở ${eq.openRepairCount}, quá hạn VS ${eq.vsOverdueCount}` : ''}${fund ? ` · Tồn quỹ: ${money(fund.balance)}` : ''}</td>
              </tr>
            </tbody>
          </table>

          <p style="margin:8pt 0 6pt;"><b>II. TỔNG HỢP THÁNG ${esc(thLbl)}</b> (${mGb.daysReported || 0}/${(mon && (mon.daysElapsed || mon.daysInMonth)) || 0} ngày có báo cáo giao ban)</p>
          <table style="width:100%; border-collapse:collapse; margin-bottom:10pt; font-size:11.5pt;">
            <tbody>
              <tr>
                <td style="border:1px solid #334155; padding:5px; width:28%;"><b>Công suất giường TB tháng</b></td>
                <td style="border:1px solid #334155; padding:5px;"><b>${mGb.daysReported ? `${fmtN(mGb.avgHienDien)}/${mGb.totalBeds} BN (${mGb.avgOccupancyPct}%)` : '—'}</b> · Tổng ngày-giường: <b>${(mGb.sumHienDien || 0).toLocaleString('vi-VN')}</b>${mGb.daysReported ? ` · Cao nhất: ${mGb.maxHienDien} (${dm(mGb.maxHienDienDay)}) · Thấp nhất: ${mGb.minHienDien} (${dm(mGb.minHienDienDay)})` : ''}</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Lưu lượng bệnh nhân tháng</b></td>
                <td style="border:1px solid #334155; padding:5px;">Vào khoa: <b>+${mGb.tong_nhap || 0}</b> (Nhập viện ${mGb.nhap_vien || 0}, Chuyển tới ${mGb.chuyen_toi || 0}) · Ra khoa: <b>-${mGb.tong_ra || 0}</b> (Xuất viện ${mGb.xuat_vien || 0}, C.khoa ${mGb.chuyen_khoa || 0}, C.tuyến ${mGb.chuyen_tuyen || 0}, Xin về ${mGb.xin_ve || 0}, Tử vong ${mGb.tu_vong || 0})</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Phân loại Chăm sóc tháng</b></td>
                <td style="border:1px solid #334155; padding:5px;">Tổng ${totCs.toLocaleString('vi-VN')} lượt — CS I: <b>${mGb.cs1 || 0}</b> (${pCs1}%, TB ${fmtN(mGb.avgCs1)}/ngày) · CS II: <b>${mGb.cs2 || 0}</b> (${pCs2}%, TB ${fmtN(mGb.avgCs2)}/ngày) · CS III: <b>${mGb.cs3 || 0}</b> (${pCs3}%, TB ${fmtN(mGb.avgCs3)}/ngày)</td>
              </tr>
              <tr>
                <td style="border:1px solid #334155; padding:5px;"><b>Quân số &amp; Hoạt động tháng</b></td>
                <td style="border:1px solid #334155; padding:5px;">Quân số: <b>${mAtt.rosterTotal || 0}</b> · Tổng công lương: <b>${fmtN(mAtt.congLuong)}</b> · Lượt trực: <b>${mAtt.luotTruc || 0}</b> (Lễ ${fmtN(mAtt.trucLe)}) · Phép: <b>${fmtN(mAtt.luotPhep)}</b> · Nghỉ bù: <b>${mAtt.luotBu || 0}</b>${eq ? ` · VS thiết bị: ${mOps.vsDoneCount || 0} lượt · Sự cố: ${mOps.scReportedCount || 0}` : ''}${bcb ? ` · TT 54 tháng: ${mOps.bcbMonthCount || 0} ca` : ''}${mOps.thuMonth !== null && mOps.thuMonth !== undefined ? ` · Thu/Chi tháng: +${money(mOps.thuMonth)} / -${money(mOps.chiMonth)}` : ''}</td>
              </tr>
            </tbody>
          </table>
          ${trendSvg ? `<div style="margin-top:6pt; page-break-inside:avoid;">${trendSvg}</div>` : ''}
        </div>`;
    }

    // Bản ảnh chụp gọn đẹp gửi Zalo (giữ bố cục Dashboard trực quan, loại nút tương tác)
    return `
      <div style="background:linear-gradient(135deg,#1e3a8a,#0369a1); color:#fff; padding:12px 15px; border-radius:11px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div>
          <div style="font-size:1.05rem; font-weight:900;">📊 BÁO CÁO TỔNG QUAN ${esc(d.orgUnit || 'KHOA CẤP CỨU - HSTC - CĐ')}</div>
          <div style="font-size:.78rem; opacity:.92; margin-top:2px;">${esc(d.orgParent || 'BỆNH VIỆN PHỔI ĐỒNG NAI')} · Ngày ${esc(dmy(d.ngay))} (cập nhật ${esc(d.nowTime || '')})</div>
        </div>
        <div style="text-align:right; font-size:.76rem; font-weight:800; background:rgba(255,255,255,.18); padding:5px 10px; border-radius:8px;">
          Tháng ${esc(thLbl)}<br>Công suất TB: ${mGb.daysReported ? mGb.avgOccupancyPct + '%' : '—'}
        </div>
      </div>`;
  }

  function buildShareUrl(token) {
    const base = location.href.split('#')[0].split('?')[0];
    return `${base}?view=dashboard&k=${encodeURIComponent(token || '')}`;
  }

  async function copyShareTextSmart(url) {
    if (!url) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) return true;
    } catch (e) {}
    prompt('Sao chép thủ công link Dashboard công khai bên dưới:', url);
    return false;
  }

  function flashShareBtnLabel(text, durationMs) {
    const btn = $('dashBtnShare');
    if (!btn) return;
    clearTimeout(dashShareBtnTimer);
    btn.textContent = text;
    dashShareBtnTimer = setTimeout(() => {
      btn.textContent = '🔗 Link xem công khai';
    }, durationMs || 2200);
  }

  function closeDash() {
    if (dashPublicMode) return;
    if ($('dashShareBar')) $('dashShareBar').style.display = 'none';
    if ($('dashboardModal')) $('dashboardModal').style.display = 'none';
  }

  function syncShareBarUi(cfg, isAdm) {
    dashLastShareCfg = cfg || null;
    dashLastIsAdmin = !!isAdm;
    const pill = $('dashShareStatusPill');
    const urlInp = $('dashShareUrlInput');
    const admRow = $('dashShareAdminRow');
    const btnShare = $('dashBtnShare');
    if (btnShare && !dashPublicMode) {
      btnShare.classList.toggle('share-on', !!(cfg && cfg.enabled && cfg.token));
      btnShare.title = dashLastIsAdmin
        ? 'Cài đặt & lấy link chia sẻ Dashboard cho người ngoài xem không cần đăng nhập'
        : 'Bấm để tự động sao chép link Dashboard công khai gửi người ngoài xem';
    }
    if (pill) {
      if (cfg && cfg.enabled && cfg.token) {
        pill.textContent = '🟢 Đang bật công khai';
        pill.className = 'dash-chip grn';
      } else {
        pill.textContent = '⚪ Đang tắt';
        pill.className = 'dash-chip';
      }
    }
    if (urlInp) {
      urlInp.value = (cfg && cfg.token) ? buildShareUrl(cfg.token) : '';
      urlInp.placeholder = (cfg && cfg.token) ? '' : 'Chưa tạo mã link — Admin bấm "💾 Lưu cài đặt" để tạo';
    }
    if ($('dashShareEnabledChk')) $('dashShareEnabledChk').checked = !!(cfg && cfg.enabled);
    if ($('dashShareFundChk')) $('dashShareFundChk').checked = !!(cfg && cfg.includeFund);
    if (admRow) admRow.style.display = dashLastIsAdmin ? 'flex' : 'none';
    if (!dashLastIsAdmin && $('dashShareBar')) $('dashShareBar').style.display = 'none';
  }

  function jumpTo(action) {
    if (dashPublicMode) return;
    closeDash();
    if (action === 'att') {
      const dt = $('dashDate')?.value;
      if (dt && ngayInput && ngayInput.value !== dt && typeof loadDay === 'function') {
        ngayInput.value = dt;
        if (typeof updateDateDisplay === 'function') updateDateDisplay(dt);
        loadDay(dt);
      }
      return;
    }
    if (action === 'gb') {
      const p = $('gbPanel');
      if (p) { p.open = true; p.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return;
    }
    if (action === 'pg') {
      const dt = $('dashDate')?.value || loadedDay || ngayInput?.value || todayStr();
      if ($('phanGiuongNgayDate')) $('phanGiuongNgayDate').value = dt;
      if ($('phanGiuongNgayModal')) $('phanGiuongNgayModal').style.display = 'flex';
      if (typeof loadPhanGiuongNgay === 'function') loadPhanGiuongNgay(false);
      return;
    }
    if (action === 'phep') { $('btnGiayPhep')?.click(); return; }
    if (action === 'swap') { if (typeof window.openXlSwapModal === 'function') window.openXlSwapModal({ tab: 'list' }); return; }
    if (action === 'bcb') { $('btnShowBaoCaoBenh')?.click(); return; }
    if (action === 'tb') { $('btnShowThietBi')?.click(); return; }
    if (action === 'tc') { $('btnShowThuChi')?.click(); return; }
    if (action === 'bbh') { $('btnShowBienBanHop')?.click(); return; }
  }

  function renderDashboard(d) {
    dashLastData = d || null;
    const body = $('dashBody'); if (!body) return;
    const isPub = !!d.isPublic;
    if ($('dashMetaTime')) {
      const extraTag = isPub
        ? ' · 🌐 Chế độ xem công khai (Chỉ xem)'
        : (d.afterSave ? ' · ✅ Vừa gửi báo công' : '');
      $('dashMetaTime').textContent = `· ${dmy(d.ngay)} (${d.nowTime})${extraTag}`;
    }
    if ($('dashBtnToday')) {
      const onToday = d.ngay === d.today;
      $('dashBtnToday').style.opacity = onToday ? '.62' : '1';
    }
    if ($('dashBtnShare')) {
      const canShare = !isPub && !d.afterSave && (d.perms?.isAdmin || d.isRelay || hasPerm('dashboard'));
      $('dashBtnShare').style.display = canShare ? '' : 'none';
      if (canShare && d.shareCfg) syncShareBarUi(d.shareCfg, !!d.perms?.isAdmin);
    }

    const att = d.attendance || {};
    const ac = att.counts || {};
    const gb = d.giaoban || {};
    const mon = d.monthly || null;
    const app = d.approvals || {};
    const eq = d.equipment;
    const bcb = d.bcb;
    const fund = d.fund;
    const min = d.minute;
    const mr = d.missingReports || null;
    const dowOfIso = (iso) => {
      if (!iso || iso.length < 10) return '';
      const dt = new Date(iso + 'T00:00:00');
      return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][dt.getDay()] || '';
    };

    const totalPendingApprovals = (app.pendingLeavesCount || 0) + (app.pendingSwapsCount || 0) + ((fund && fund.pendingHandovers && fund.pendingHandovers.length) || 0);
    const eqIssues = eq ? ((eq.brokenCount || 0) + (eq.openRepairCount || 0) + (eq.vsOverdueCount || 0)) : 0;

    const kpi1Cls = (mr && mr.missingAttCount > 0) ? 'alert blink-red' : (ac.unmarked > 0 ? 'warn' : 'ok');
    const kpi2Cls = (mr && mr.missingGbCount > 0) ? 'alert blink-red' : (!gb.hasData ? 'warn' : (gb.occupancyPct >= 100 ? 'alert' : 'ok'));
    const kpi3Cls = totalPendingApprovals > 0 ? 'alert' : 'ok';
    const kpi4Cls = (bcb && bcb.overdue24hCount > 0) || eqIssues > 0 ? 'alert' : 'ok';
    const noJumpCls = isPub ? ' no-jump' : '';
    const jumpAttr = (act) => (isPub ? '' : ` data-dash-jump="${act}"`);

    const pubBannerHtml = isPub
      ? `<div class="dash-pub-banner">
          <span>🏥 <b>${esc(d.orgUnit || 'KHOA CẤP CỨU - HSTC - CĐ')}</b> · ${esc(d.orgParent || 'BỆNH VIỆN PHỔI ĐỒNG NAI')}</span>
          <span style="font-size:.72rem; color:#0f766e;">Dùng nút ◀ / ▶ phía trên để xem từng ngày &amp; tổng hợp tháng</span>
        </div>`
      : '';

    const kpisHtml = `<div class="dash-kpis">
      <div class="dash-kpi ${kpi1Cls}${noJumpCls}"${jumpAttr('att')}>
        <div class="dash-kpi-lbl"><span>👥 Quân số báo công</span><span>${(mr && mr.missingAttCount > 0) ? '<span class="dash-bang-pill">!</span>' : (ac.unmarked > 0 ? '⚠️' : '✅')}</span></div>
        <div class="dash-kpi-val">${ac.marked || 0} / ${ac.total || 0}</div>
        <div class="dash-kpi-sub">${(mr && mr.missingAttCount > 0) ? `<b style="color:#dc2626;">🚨 ${mr.missingAttCount} ngày trong tháng chưa báo công!</b> · ` : ''}${ac.unmarked > 0 ? `<b style="color:#b45309;">Còn ${ac.unmarked} người</b>` : 'Đủ 100% quân số ngày này'} · Trực: <b>${ac.truc || 0}</b></div>
      </div>

      <div class="dash-kpi ${kpi2Cls}${noJumpCls}"${jumpAttr('gb')}>
        <div class="dash-kpi-lbl"><span>🛏️ Công suất giường</span><span>${(mr && mr.missingGbCount > 0) ? '<span class="dash-bang-pill">!</span>' : (gb.hasData ? (gb.occupancyPct + '%') : 'Chưa gửi')}</span></div>
        <div class="dash-kpi-val">${gb.hasData ? `${gb.hien_dien} / ${gb.totalBeds}` : '—'}</div>
        <div class="dash-kpi-sub">${(mr && mr.missingGbCount > 0) ? `<b style="color:#dc2626;">🚨 ${mr.missingGbCount} ngày trong tháng chưa báo giao ban!</b>` : (gb.hasData ? `Vào: <b>+${gb.tong_nhap}</b> · Ra: <b>-${gb.tong_ra}</b> · CS I: <b style="color:#dc2626;">${gb.cs1}</b>` : 'Chưa có báo cáo giao ban ngày này')}</div>
      </div>

      <div class="dash-kpi ${kpi3Cls}${noJumpCls}"${jumpAttr(app.pendingLeavesCount ? 'phep' : (app.pendingSwapsCount ? 'swap' : 'tc'))}>
        <div class="dash-kpi-lbl"><span>⏳ Chờ duyệt / Xác nhận</span><span>${totalPendingApprovals > 0 ? '🔔' : '✅'}</span></div>
        <div class="dash-kpi-val">${totalPendingApprovals}</div>
        <div class="dash-kpi-sub">Phép: <b>${app.pendingLeavesCount || 0}</b> · Đổi trực: <b>${app.pendingSwapsCount || 0}</b>${fund ? ` · Quỹ: <b>${fund.pendingHandovers.length}</b>` : ''}</div>
      </div>

      <div class="dash-kpi ${kpi4Cls}${noJumpCls}"${jumpAttr(bcb && bcb.unsentCount > 0 ? 'bcb' : 'tb')}>
        <div class="dash-kpi-lbl"><span>🚨 Cảnh báo chuyên môn</span><span>${(bcb && bcb.overdue24hCount > 0) || eqIssues > 0 ? '🚨' : '✅'}</span></div>
        <div class="dash-kpi-val">${(bcb ? bcb.unsentCount : 0) + eqIssues}</div>
        <div class="dash-kpi-sub">${bcb ? `TT 54 chưa gửi: <b>${bcb.unsentCount}</b>${bcb.overdue24hCount ? ` (<span style="color:#dc2626;">${bcb.overdue24hCount} quá 24h</span>)` : ''}` : ''}${bcb && eq ? ' · ' : ''}${eq ? `Máy lỗi/quá VS: <b>${eqIssues}</b>` : ''}</div>
      </div>
    </div>`;

    // ===== TỔNG HỢP THÁNG MM/YYYY =====
    let monthlyHtml = '';
    if (mon && mon.giaoban && mon.attendance) {
      const mGb = mon.giaoban;
      const mAtt = mon.attendance;
      const mOps = mon.ops || {};
      const thLbl = `${mon.thang.slice(5)}/${mon.thang.slice(0, 4)}`;
      const avgOccClamped = Math.min(100, Math.max(0, mGb.avgOccupancyPct || 0));
      const totCs = (mGb.cs1 || 0) + (mGb.cs2 || 0) + (mGb.cs3 || 0);
      const pCs1 = totCs ? Math.round((mGb.cs1 / totCs) * 100) : 0;
      const pCs2 = totCs ? Math.round((mGb.cs2 / totCs) * 100) : 0;
      const pCs3 = totCs ? Math.max(0, 100 - pCs1 - pCs2) : 0;

      monthlyHtml = `<div class="dash-month-wrap">
        <div class="dash-month-head">
          <h4>📆 Tổng hợp tháng ${esc(thLbl)} <span class="dash-chip blu" style="font-size:.69rem;">${mGb.daysReported}/${mon.daysElapsed || mon.daysInMonth} ngày có giao ban</span>${mAtt.monthLocked ? `<span class="dash-chip grn" style="font-size:.69rem;">🔒 Đã chốt tháng${mAtt.lockedBy ? ' (' + esc(mAtt.lockedBy) + ')' : ''}</span>` : ''}</h4>
          <div class="dash-month-nav">
            <button type="button" class="dash-sbtn" data-dash-mshift="-1" title="Xem tổng tháng trước">◀ Tháng trước</button>
            <button type="button" class="dash-sbtn" data-dash-mshift="1" title="Xem tổng tháng sau">Tháng sau ▶</button>
          </div>
        </div>
        <div class="dash-month-grid">
          <div class="dash-mcard">
            <div class="dash-mcard-t"><span>🛏️ Công suất giường TB</span><span style="color:${mGb.avgOccupancyPct >= 100 ? '#dc2626' : '#0369a1'};">${mGb.daysReported ? mGb.avgOccupancyPct + '%' : '—'}</span></div>
            <div class="dash-mcard-big">${mGb.daysReported ? `${fmtN(mGb.avgHienDien)} / ${mGb.totalBeds} BN` : 'Chưa có số liệu'}</div>
            <div class="dash-bar-track"><div class="dash-bar-fill${mGb.avgOccupancyPct >= 95 ? ' high' : ''}" style="width:${avgOccClamped}%;"></div></div>
            <div class="dash-mcard-sub">Tổng ngày điều trị: <b>${(mGb.sumHienDien || 0).toLocaleString('vi-VN')}</b> ngày-giường${mGb.daysReported ? `<br>Cao nhất: <b>${mGb.maxHienDien}</b> (${dm(mGb.maxHienDienDay)}) · Thấp nhất: <b>${mGb.minHienDien}</b> (${dm(mGb.minHienDienDay)})` : ''}</div>
          </div>

          <div class="dash-mcard">
            <div class="dash-mcard-t"><span>🚑 Lưu lượng BN tháng</span><span>Vào / Ra</span></div>
            <div class="dash-mcard-big"><span style="color:#15803d;">+${mGb.tong_nhap}</span> <span style="color:#94a3b8; font-size:.95rem;">/</span> <span style="color:#1d4ed8;">-${mGb.tong_ra}</span></div>
            <div class="dash-chips">
              <span class="dash-chip grn">Nhập viện: ${mGb.nhap_vien}</span>
              <span class="dash-chip grn">Chuyển tới: ${mGb.chuyen_toi}</span>
              <span class="dash-chip blu">Xuất viện: ${mGb.xuat_vien}</span>
              ${mGb.chuyen_khoa ? `<span class="dash-chip">C.khoa: ${mGb.chuyen_khoa}</span>` : ''}
              ${mGb.chuyen_tuyen ? `<span class="dash-chip amb">C.tuyến: ${mGb.chuyen_tuyen}</span>` : ''}
              ${mGb.xin_ve ? `<span class="dash-chip amb">Xin về: ${mGb.xin_ve}${mGb.nang_xin_ve ? ' (Nặng ' + mGb.nang_xin_ve + ')' : ''}</span>` : ''}
              ${mGb.tu_vong ? `<span class="dash-chip red">Tử vong: ${mGb.tu_vong}</span>` : ''}
            </div>
          </div>

          <div class="dash-mcard">
            <div class="dash-mcard-t"><span>🩺 Phân loại Chăm sóc</span><span>${totCs.toLocaleString('vi-VN')} lượt</span></div>
            <div class="dash-chips">
              <span class="dash-chip red">CS I: ${mGb.cs1} (${fmtN(mGb.avgCs1)}/ngày)</span>
              <span class="dash-chip amb">CS II: ${mGb.cs2} (${fmtN(mGb.avgCs2)}/ngày)</span>
              <span class="dash-chip grn">CS III: ${mGb.cs3} (${fmtN(mGb.avgCs3)}/ngày)</span>
            </div>
            <div class="dash-cs-bar" title="Tỷ lệ CS I (${pCs1}%) · CS II (${pCs2}%) · CS III (${pCs3}%)">
              <div class="dash-cs-1" style="width:${pCs1}%;"></div>
              <div class="dash-cs-2" style="width:${pCs2}%;"></div>
              <div class="dash-cs-3" style="width:${pCs3}%;"></div>
            </div>
            <div class="dash-mcard-sub">Tỷ lệ tháng: <b style="color:#dc2626;">CS I ${pCs1}%</b> · <b style="color:#b45309;">CS II ${pCs2}%</b> · <b style="color:#15803d;">CS III ${pCs3}%</b></div>
          </div>

          <div class="dash-mcard">
            <div class="dash-mcard-t"><span>👥 Quân số &amp; Hoạt động</span><span>${mAtt.daysWithData}/${mon.daysElapsed || mon.daysInMonth} ngày</span></div>
            <div class="dash-mcard-big">${mAtt.rosterTotal} NS <span style="font-size:.82rem; font-weight:800; color:#1d4ed8;">· ${fmtN(mAtt.congLuong)} công</span></div>
            <div class="dash-chips">
              <span class="dash-chip grn">Trực: ${mAtt.luotTruc}${mAtt.trucLe ? ' (Lễ ' + fmtN(mAtt.trucLe) + ')' : ''}</span>
              <span class="dash-chip amb">Phép: ${fmtN(mAtt.luotPhep)}</span>
              <span class="dash-chip">Nghỉ bù: ${mAtt.luotBu}</span>
              ${mAtt.luotBenh ? `<span class="dash-chip red">Bệnh: ${mAtt.luotBenh}</span>` : ''}
              ${mAtt.luotHoc ? `<span class="dash-chip">Học: ${mAtt.luotHoc}</span>` : ''}
            </div>
            <div class="dash-mcard-sub">${eq ? `VS thiết bị: <b>${mOps.vsDoneCount || 0}</b> lượt · Sự cố: <b>${mOps.scReportedCount || 0}</b>${mOps.scCostMonth ? ' (' + money(mOps.scCostMonth) + ')' : ''}` : ''}${bcb ? `${eq ? ' · ' : ''}TT 54 tháng: <b>${mOps.bcbMonthCount || 0}</b> ca` : ''}${mOps.thuMonth !== null && mOps.thuMonth !== undefined ? `<br>Quỹ tháng: <b style="color:#15803d;">+${money(mOps.thuMonth)}</b> · <b style="color:#b91c1c;">-${money(mOps.chiMonth)}</b>` : ''}</div>
          </div>
        </div>
        ${buildBedTrendSvgHtml(mon.bedTrend14, mGb.totalBeds || gb.totalBeds || 20, d.ngay, dashTrendDays, true)}
      </div>`;
    }

    const attCard = `<div class="dash-card">
      <div class="dash-card-h">
        <h4>👥 Quân số &amp; Báo công ngày ${dmy(d.ngay)}</h4>
        ${isPub ? '' : '<button type="button" class="dash-jump" data-dash-jump="att">✍️ Mở bảng công</button>'}
      </div>
      <div class="dash-chips">
        <span class="dash-chip blu">Đi làm: ${ac.lam || 0}</span>
        <span class="dash-chip grn">Trực: ${ac.truc || 0}</span>
        <span class="dash-chip">Nghỉ bù: ${ac.bu || 0}</span>
        <span class="dash-chip amb">Phép: ${ac.phep || 0}</span>
        ${ac.benh ? `<span class="dash-chip red">Bệnh: ${ac.benh}</span>` : ''}
        ${ac.hoc ? `<span class="dash-chip">Đi học: ${ac.hoc}</span>` : ''}
        ${ac.vang ? `<span class="dash-chip red">Vắng khác: ${ac.vang}</span>` : ''}
      </div>
      ${att.unmarkedList && att.unmarkedList.length
        ? `<div style="font-size:.76rem; font-weight:800; color:#b45309;">⚠️ Chưa báo công (${ac.unmarked} người):</div>
           <div class="dash-chips">${att.unmarkedList.map((u) => `<span class="dash-chip amb">${esc(u.ten)}${u.cd ? ' (' + esc(u.cd) + ')' : ''}</span>`).join('')}</div>`
        : '<div class="dash-empty">✅ Toàn bộ quân số ngày này đã được chấm công đầy đủ!</div>'}
      ${att.dutyList && att.dutyList.length
        ? `<div style="font-size:.75rem; color:#334155;"><b>🩺 Tua trực ngày ${dm(d.ngay)} (${att.dutyList.length}):</b> ${att.dutyList.map((u) => `${esc(u.ten)} (<b>${esc(u.ma)}</b>)`).join(', ')}</div>`
        : ''}
    </div>`;

    const pctClamped = Math.min(100, Math.max(0, gb.occupancyPct || 0));
    const gbCard = `<div class="dash-card">
      <div class="dash-card-h">
        <h4>🛏️ Giao ban bệnh nhân ngày ${dmy(d.ngay)}</h4>
        ${isPub ? '' : `<div style="display:flex; gap:5px;">
          <button type="button" class="dash-jump" data-dash-jump="pg">🛏️ Phân giường</button>
          <button type="button" class="dash-jump" data-dash-jump="gb">📋 Giao ban</button>
        </div>`}
      </div>
      ${gb.hasData
        ? `<div>
            <div style="display:flex; justify-content:space-between; font-size:.77rem; font-weight:800; margin-bottom:4px;">
              <span>Hiện diện: <b>${gb.hien_dien}/${gb.totalBeds}</b> giường</span>
              <span style="color:${gb.occupancyPct >= 100 ? '#dc2626' : '#0369a1'};">Công suất ${gb.occupancyPct}%</span>
            </div>
            <div class="dash-bar-track"><div class="dash-bar-fill${gb.occupancyPct >= 95 ? ' high' : ''}" style="width:${pctClamped}%;"></div></div>
          </div>
          <div class="dash-chips">
            <span class="dash-chip">Bệnh cũ: ${gb.benh_cu}</span>
            <span class="dash-chip grn">Vào khoa: +${gb.tong_nhap} (NV ${gb.nhap_vien} · CT ${gb.chuyen_toi})</span>
            <span class="dash-chip blu">Ra khoa: -${gb.tong_ra} (XV ${gb.xuat_vien}${gb.chuyen_khoa ? ' · CK ' + gb.chuyen_khoa : ''}${gb.chuyen_tuyen ? ' · CTuyến ' + gb.chuyen_tuyen : ''})</span>
            ${gb.tu_vong ? `<span class="dash-chip red">Tử vong: ${gb.tu_vong}</span>` : ''}
            ${gb.nang_xin_ve ? `<span class="dash-chip red">Nặng XV: ${gb.nang_xin_ve}</span>` : ''}
          </div>
          <div class="dash-chips">
            <span class="dash-chip red">CS cấp I: ${gb.cs1}</span>
            <span class="dash-chip amb">CS cấp II: ${gb.cs2}</span>
            <span class="dash-chip grn">CS cấp III: ${gb.cs3}</span>
          </div>
          <div style="font-size:.72rem; color:#64748b;">Gửi bởi: <b>${esc(gb.nguoi_gui || '—')}</b>${gb.thoi_gian ? ' lúc ' + esc(gb.thoi_gian) : ''}</div>`
        : '<div class="dash-li amb">⚠️ Chưa gửi báo cáo giao ban ngày ' + dmy(d.ngay) + '.</div>'}
    </div>`;

    const appCard = `<div class="dash-card">
      <div class="dash-card-h">
        <h4>📝 Đơn nghỉ phép &amp; Đổi trực chờ duyệt</h4>
        ${isPub ? '' : `<div style="display:flex; gap:5px;">
          <button type="button" class="dash-jump" data-dash-jump="phep">🏖️ Duyệt phép (${app.pendingLeavesCount || 0})</button>
          <button type="button" class="dash-jump" data-dash-jump="swap">🔄 Duyệt đổi trực (${app.pendingSwapsCount || 0})</button>
        </div>`}
      </div>
      <div class="dash-list">
        ${(app.pendingLeaves || []).map((l) => `<div class="dash-li amb"><span>🏖️ <b>${esc(l.ten)}</b> · ${dm(l.tu)} → ${dm(l.den)} (${esc(l.ma)})</span><span style="font-size:.7rem; font-weight:800;">Chờ duyệt</span></div>`).join('')}
        ${(app.pendingSwaps || []).map((s) => `<div class="dash-li amb"><span>🔄 <b>${esc(s.from)}</b> (${dm(s.ngay_gui)}) ${s.kieu === 'doi_hai_chieu' && s.ngay_doi ? '↔ <b>' + esc(s.to) + '</b> (' + dm(s.ngay_doi) + ')' : '← <b>' + esc(s.to) + '</b> trực thay'}</span><span style="font-size:.7rem; font-weight:800;">Chờ duyệt</span></div>`).join('')}
        ${(!app.pendingLeavesCount && !app.pendingSwapsCount) ? '<div class="dash-empty">✅ Không có đơn nghỉ phép hay yêu cầu đổi trực nào tồn đọng!</div>' : ''}
      </div>
    </div>`;

    const opsRows = [];
    if (bcb) {
      if (bcb.unsentCount > 0) {
        opsRows.push(`<div class="dash-li ${bcb.overdue24hCount ? 'red' : 'amb'}">
          <span>🦠 <b>Báo cáo bệnh TT 54:</b> <b>${bcb.unsentCount}</b> ca chưa gửi${bcb.overdue24hCount ? ` (🚨 <b>${bcb.overdue24hCount} ca đã quá 24h!</b>)` : ''}</span>
          ${isPub ? '<span class="dash-chip amb">Chưa gửi</span>' : '<button type="button" class="dash-jump" data-dash-jump="bcb">Mở TT 54</button>'}
        </div>`);
      } else {
        opsRows.push(`<div class="dash-li"><span>🦠 <b>Báo cáo bệnh TT 54:</b> Đã gửi đủ tất cả hồ sơ (tháng này: <b>${bcb.monthCount || 0}</b> ca)</span><span class="dash-chip grn">Ổn</span></div>`);
      }
    }
    if (eq) {
      opsRows.push(`<div class="dash-li ${eqIssues ? 'red' : ''}">
        <span>🩺 <b>Máy móc (${eq.total} máy):</b> Hư hỏng <b>${eq.brokenCount}</b> · Bảo trì <b>${eq.maintCount}</b> · Phiếu sửa mở <b>${eq.openRepairCount}</b> · Quá hạn VS <b>${eq.vsOverdueCount}</b>${eq.vsTodayCount ? ' · Cần VS hôm nay <b>' + eq.vsTodayCount + '</b>' : ''}</span>
        ${isPub ? '' : '<button type="button" class="dash-jump" data-dash-jump="tb">Mở máy móc</button>'}
      </div>`);
    }
    if (fund) {
      opsRows.push(`<div class="dash-li ${fund.pendingHandovers.length ? 'amb' : ''}">
        <span>💰 <b>Quỹ nội bộ khoa:</b> Tồn sổ <b>${money(fund.balance)}</b>${fund.pendingHandovers.length ? ` · 🔔 <b>${fund.pendingHandovers.length} bàn giao chờ xác nhận</b>` : ''}</span>
        ${isPub ? '' : '<button type="button" class="dash-jump" data-dash-jump="tc">Mở Thu chi</button>'}
      </div>`);
    }
    if (min) {
      opsRows.push(`<div class="dash-li ${min.exists ? '' : 'amb'}">
        <span>📑 <b>Biên bản họp tháng ${d.thang.slice(5)}/${d.thang.slice(0, 4)}:</b> ${min.exists ? `Đã lưu (${dmy(min.ngay_hop)})` : 'Chưa lập biên bản thường kỳ tháng này'}</span>
        ${isPub ? '' : '<button type="button" class="dash-jump" data-dash-jump="bbh">Mở BB họp</button>'}
      </div>`);
    }

    const opsCard = `<div class="dash-card">
      <div class="dash-card-h">
        <h4>🏥 Chuyên môn · Thiết bị · Hành chính khoa</h4>
      </div>
      <div class="dash-list">${opsRows.join('') || '<div class="dash-empty">Chưa có mô-đun phụ nào được bật.</div>'}</div>
    </div>`;

    let missCardHtml = '';
    if (mr && mr.endDay > 0) {
      const thLbl = `${mr.thang.slice(5)}/${mr.thang.slice(0, 4)}`;
      const rangeEndIso = mr.checkedEndIso || mr.endIso;
      const rangeLbl = mr.checkedEndDay > 0 ? `từ 01/${mr.thang.slice(5)} đến ${dm(rangeEndIso)}` : `đầu tháng ${esc(thLbl)}`;
      const todayPendingNote = (mr.thang === String(d.today || '').slice(0, 7) && mr.todaySubmitted === false)
        ? ` · Hôm nay (${dm(d.today)}) chưa bấm gửi báo công nên không báo thiếu.`
        : '';
      if (mr.hasAlert) {
        const buildDashMissChips = (details, days, kind, icon, verb) => {
          const list = (Array.isArray(details) && details.length)
            ? details
            : (days || []).map((iso) => ({ ngay: iso, ownerLabel: '' }));
          return list.map((it) => {
            const iso = it.ngay || '';
            const who = it.ownerLabel ? ` · <span class="dm-who">${esc(it.ownerLabel)}</span>` : '';
            const tip = isPub ? `Bấm để xem Dashboard ngày ${dmy(iso)}` : `Bấm để mở ngày ${dmy(iso)} và ${verb} ngay`;
            return `<button type="button" class="dash-miss-chip" data-dash-day="${escAttr(iso)}" data-dash-kind="${kind}" title="${escAttr(tip)}">${icon} <b>${dm(iso)} (${dowOfIso(iso)})</b>${who}</button>`;
          }).join('');
        };
        const attChips = buildDashMissChips(mr.missingAttDetails, mr.missingAttDays, 'att', '✍️', 'báo công');
        const gbChips = buildDashMissChips(mr.missingGbDetails, mr.missingGbDays, 'gb', '📋', 'báo giao ban');
        missCardHtml = `<div class="dash-miss-card">
          <div class="dash-miss-title">
            <span style="display:inline-flex; align-items:center; gap:6px;"><span class="dash-bang-pill">!</span> 🚨 CẢNH BÁO NGÀY CHƯA BÁO CÔNG / BÁO GIAO BAN TRONG THÁNG ${esc(thLbl)} (${rangeLbl})</span>
            <span style="font-size:.73rem; font-weight:700; color:#7f1d1d;">${isPub ? 'Bấm vào ngày để xem chi tiết trên Dashboard' : 'Bấm trực tiếp vào ngày đỏ để điền bổ sung ngay'}</span>
          </div>
          ${mr.missingAttCount ? `<div class="dash-miss-row"><div class="dash-miss-lbl">✍️ Chưa báo công (${mr.missingAttCount} ngày):</div><div class="dash-chips">${attChips}</div></div>` : ''}
          ${mr.missingGbCount ? `<div class="dash-miss-row"><div class="dash-miss-lbl">📋 Chưa báo giao ban (${mr.missingGbCount} ngày):</div><div class="dash-chips">${gbChips}</div></div>` : ''}
        </div>`;
      } else {
        missCardHtml = `<div class="dash-miss-card ok"><div style="font-size:.79rem; font-weight:800; color:#15803d;">✅ Tháng ${esc(thLbl)} (${rangeLbl}): đã báo công và báo giao ban đầy đủ!${esc(todayPendingNote)}</div></div>`;
      }
    }

    body.innerHTML = pubBannerHtml + kpisHtml + monthlyHtml + missCardHtml + `<div class="dash-grid">${attCard}${gbCard}${appCard}${opsCard}</div>`;
  }

  async function loadDashboard(targetDate, afterSaveOpt) {
    const dt = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || ''))
      ? String(targetDate)
      : ($('dashDate')?.value || loadedDay || ngayInput?.value || todayStr());
    const isAfter = afterSaveOpt !== undefined ? !!afterSaveOpt : dashAfterSaveMode;
    if ($('dashDate')) $('dashDate').value = dt;
    if (dashPublicMode) {
      try {
        const sp = new URLSearchParams(location.search || '');
        sp.set('view', 'dashboard');
        if (dashPublicKey) sp.set('k', dashPublicKey);
        sp.set('ngay', dt);
        history.replaceState(null, '', location.pathname + '?' + sp.toString());
      } catch (e) {}
    }
    if ($('dashBody')) $('dashBody').innerHTML = '<div style="padding:36px; text-align:center; color:#1e40af; font-weight:800;">⏳ Đang tải Dashboard tổng quan ngày ' + dmy(dt) + '...</div>';
    const reqParams = dashPublicMode
      ? { ngay: dt, public: '1', share_key: dashPublicKey }
      : { ngay: dt, after_save: isAfter ? '1' : '0', user: loggedUser || '', token: loggedToken || '' };
    const r = await apiFetch('POST', 'dept_dashboard', reqParams);
    if (!r || !r.success) {
      if ($('dashBody')) {
        $('dashBody').innerHTML = '<div style="padding:28px; text-align:center; color:#dc2626; font-weight:800; line-height:1.5;">⚠️ '
          + esc((r && r.message) || 'Không tải được Dashboard tổng quan.')
          + (dashPublicMode ? '<div style="margin-top:12px;"><a href="' + esc(location.pathname) + '" style="display:inline-block;padding:7px 14px;border-radius:8px;background:#1d4ed8;color:#fff;text-decoration:none;font-size:.8rem;">🔑 Về trang đăng nhập nội bộ</a></div>' : '')
          + '</div>';
      }
      return;
    }
    renderDashboard(r);
  }

  function openDashboardModal(opts) {
    const o = (opts && typeof opts === 'object' && !('target' in opts)) ? opts : {};
    dashPublicMode = false;
    dashPublicKey = '';
    $('dashboardModal')?.classList.remove('dash-public-standalone');
    if ($('dashBtnClose')) $('dashBtnClose').style.display = '';
    if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
    if (!isLoggedIn()) {
      const t = $('loginModalTitle'); if (t) t.textContent = '👤 Đăng nhập để mở Dashboard tổng quan';
      if ($('loginModal')) $('loginModal').style.display = 'flex';
      return;
    }
    dashAfterSaveMode = !!o.afterSave;
    if (!dashAfterSaveMode && !hasPerm('dashboard') && !isRelayAccount()) {
      showToast('🔒 Tài khoản của bạn chưa được cấp quyền xem Dashboard tổng quan (dành cho Trưởng khoa, ĐDHC & Admin).');
      return;
    }
    if ($('dashShareBar')) $('dashShareBar').style.display = 'none';
    $('dashboardModal').style.display = 'flex';
    loadDashboard(o.ngay || loadedDay || ngayInput?.value || todayStr(), dashAfterSaveMode);
  }

  function openPublicDashboard(shareKey, targetDate) {
    dashPublicMode = true;
    dashPublicKey = String(shareKey || '').trim();
    dashAfterSaveMode = false;
    const modal = $('dashboardModal');
    if (modal) {
      modal.classList.add('dash-public-standalone');
      modal.style.display = 'flex';
    }
    if ($('dashBtnClose')) $('dashBtnClose').style.display = 'none';
    if ($('dashBtnShare')) $('dashBtnShare').style.display = 'none';
    if ($('dashShareBar')) $('dashShareBar').style.display = 'none';
    if (typeof window.syncAfterSavePopupToggles === 'function') window.syncAfterSavePopupToggles();
    document.title = 'Dashboard tổng quan khoa — Khoa Cấp cứu';
    loadDashboard(targetDate || todayStr(), false);
  }

  async function toggleShareBar() {
    if (dashPublicMode) return;
    const isAdmNow = dashLastIsAdmin || (typeof isAdminActive === 'function' && isAdminActive());
    // Tài khoản ngoài Admin: bấm nút là tự động sao chép link ngay, không mở thanh cài đặt
    if (!isAdmNow) {
      if ($('dashShareBar')) $('dashShareBar').style.display = 'none';
      if (dashLastShareCfg && dashLastShareCfg.token) {
        if (!dashLastShareCfg.enabled) {
          flashShareBtnLabel('⚠️ Admin đang tắt link', 2400);
          return;
        }
        const ok = await copyShareTextSmart(buildShareUrl(dashLastShareCfg.token));
        if (ok) flashShareBtnLabel('✅ Đã sao chép link!', 2200);
        return;
      }
      flashShareBtnLabel('⏳ Đang lấy link...', 4000);
      const r = await apiFetch('POST', 'dash_share_cfg', { op: 'ensure', user: loggedUser || '', token: loggedToken || '' });
      if (!r || !r.success || !r.cfg) {
        flashShareBtnLabel('⚠️ Không lấy được link', 2400);
        return;
      }
      syncShareBarUi(r.cfg, !!r.isAdmin);
      if (!r.cfg.token) {
        flashShareBtnLabel('⚠️ Admin chưa tạo link chia sẻ', 2600);
        return;
      }
      if (!r.cfg.enabled) {
        flashShareBtnLabel('⚠️ Admin đang tắt link', 2400);
        return;
      }
      const ok = await copyShareTextSmart(buildShareUrl(r.cfg.token));
      if (ok) flashShareBtnLabel('✅ Đã sao chép link!', 2200);
      return;
    }

    // Tài khoản Admin: mở/đóng thanh quản lý link chia sẻ (Bật/tắt, kèm Thu chi, Đổi mã mới, Sao chép)
    const bar = $('dashShareBar');
    if (!bar) return;
    const opening = bar.style.display !== 'flex';
    bar.style.display = opening ? 'flex' : 'none';
    if (!opening) return;
    const msg = $('dashShareMsg');
    if (msg) { msg.style.color = '#1e40af'; msg.textContent = '⏳ Đang kiểm tra cấu hình link chia sẻ...'; }
    const r = await apiFetch('POST', 'dash_share_cfg', { op: 'ensure', user: loggedUser || '', token: loggedToken || '' });
    if (!r || !r.success) {
      if (msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Không lấy được link chia sẻ.'); }
      return;
    }
    syncShareBarUi(r.cfg, !!r.isAdmin);
    if (msg) {
      msg.style.color = r.cfg?.enabled ? '#15803d' : '#b45309';
      msg.textContent = r.cfg?.enabled
        ? '✅ Link đã sẵn sàng — người nhận mở là xem được ngay không cần đăng nhập.'
        : '⚠️ Link hiện đang tắt — Admin tích "Bật link xem công khai" rồi bấm Lưu để mở.';
    }
  }

  async function saveShareCfg(regenerate) {
    const msg = $('dashShareMsg');
    if (regenerate && !confirm('Tạo mã link chia sẻ mới? Đường link cũ đã gửi trước đó sẽ ngừng hoạt động.')) return;
    if (msg) { msg.style.color = '#1e40af'; msg.textContent = '⏳ Đang lưu cài đặt chia sẻ...'; }
    const r = await apiFetch('POST', 'dash_share_cfg', {
      op: 'save',
      enabled: $('dashShareEnabledChk')?.checked ? '1' : '0',
      includeFund: $('dashShareFundChk')?.checked ? '1' : '0',
      regenerate: regenerate ? '1' : '0',
      user: loggedUser || '',
      token: loggedToken || '',
    });
    if (!r || !r.success) {
      if (msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ ' + ((r && r.message) || 'Lưu cấu hình thất bại.'); }
      return;
    }
    syncShareBarUi(r.cfg, !!r.isAdmin);
    if (msg) { msg.style.color = '#15803d'; msg.textContent = '✅ ' + (r.message || 'Đã lưu.'); }
  }

  window.openDeptDashboard = openDashboardModal;
  window.openPublicDashboard = openPublicDashboard;

  $('btnShowDashboard')?.addEventListener('click', openDashboardModal);
  $('dashBtnClose')?.addEventListener('click', closeDash);
  $('dashboardModal')?.addEventListener('click', (e) => { if (!dashPublicMode && e.target.id === 'dashboardModal') closeDash(); });
  $('dashDate')?.addEventListener('change', () => loadDashboard($('dashDate').value));
  $('dashBtnPrevDay')?.addEventListener('click', () => loadDashboard(shiftIsoDate($('dashDate')?.value, -1)));
  $('dashBtnNextDay')?.addEventListener('click', () => loadDashboard(shiftIsoDate($('dashDate')?.value, 1)));
  $('dashBtnToday')?.addEventListener('click', () => loadDashboard(todayStr()));
  $('dashBtnReload')?.addEventListener('click', () => loadDashboard($('dashDate').value));
  $('dashBtnZalo')?.addEventListener('click', function () {
    if (!dashLastData || !$('dashBody')) { showToast('⏳ Dashboard chưa tải xong dữ liệu.', 'warn', 2600); return; }
    const box = document.createElement('div');
    const bodyClone = $('dashBody').cloneNode(true);
    bodyClone.querySelectorAll('.dash-jump, .dash-month-nav, .dash-trend-tabs, .dash-pub-banner').forEach((el) => el.remove());
    bodyClone.querySelectorAll('.dash-miss-card, .dash-miss-chip, .dash-kpi.blink-red, .dash-bang-pill').forEach((el) => { el.style.animation = 'none'; });
    bodyClone.querySelectorAll('.dash-trend-svg-wrap svg').forEach((svgEl) => {
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svgEl.setAttribute('width', '910');
      svgEl.setAttribute('height', '222');
      svgEl.style.width = '910px';
      svgEl.style.height = '222px';
    });
    box.innerHTML = buildDashExportHtml(dashLastData, false) + bodyClone.innerHTML
      + `<div class="zalo-shot-note">Xuất từ Hệ thống điều hành Khoa Cấp cứu · ${esc(dmy(dashLastData.ngay))}</div>`;
    chupLichGuiZalo(this, box, 980, `Dashboard_KhoaCC_${dashLastData.ngay || todayStr()}.png`);
  });

  $('dashBtnPrint')?.addEventListener('click', () => {
    if (!dashLastData) { showToast('⏳ Dashboard chưa tải xong dữ liệu.', 'warn', 2600); return; }
    const d = dashLastData;
    const thLbl = `${d.thang.slice(5)}/${d.thang.slice(0, 4)}`;
    const bodyHtml = buildDashExportHtml(d, true);
    if (typeof window.ndOpenPrint === 'function') {
      window.ndOpenPrint({
        title: 'BÁO CÁO TỔNG QUAN ĐIỀU HÀNH KHOA',
        subtitle: `Ngày ${dmy(d.ngay)} & Tổng hợp tháng ${thLbl}`,
        soPrefix: 'BCTQ',
        docDate: d.ngay || todayStr(),
        orient: 'portrait',
        fileName: `BaoCao_TongQuan_KhoaCC_${d.ngay || todayStr()}`,
        bodyHtml,
        maint: null,
      });
    } else {
      const w = window.open('', '_blank', 'width=900,height=720');
      if (!w) return showToast('Trình duyệt đang chặn cửa sổ in.');
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Báo cáo tổng quan khoa</title></head><body style="padding:18px;">${bodyHtml}</body></html>`);
      w.document.close();
      setTimeout(() => w.print(), 300);
    }
  });

  $('dashBtnShare')?.addEventListener('click', toggleShareBar);
  $('dashBtnSaveShare')?.addEventListener('click', () => saveShareCfg(false));
  $('dashBtnRegenShare')?.addEventListener('click', () => saveShareCfg(true));
  $('dashBtnCopyShare')?.addEventListener('click', async () => {
    const url = ($('dashShareUrlInput')?.value || '').trim();
    const msg = $('dashShareMsg');
    if (!url) { if (msg) { msg.style.color = '#b91c1c'; msg.textContent = '⚠️ Chưa có link để sao chép.'; } return; }
    const ok = await copyShareTextSmart(url);
    if (ok && msg) { msg.style.color = '#15803d'; msg.textContent = '✅ Đã sao chép link Dashboard công khai! Có thể dán gửi Zalo/Email ngay.'; }
  });
  $('dashBtnOpenShare')?.addEventListener('click', () => {
    const url = ($('dashShareUrlInput')?.value || '').trim();
    if (url) window.open(url, '_blank', 'noopener');
  });

  $('dashBody')?.addEventListener('click', async (e) => {
    const tDaysBtn = e.target.closest('[data-dash-trend-days]');
    if (tDaysBtn) {
      const nextN = parseInt(tDaysBtn.dataset.dashTrendDays, 10) === 7 ? 7 : 14;
      if (nextN !== dashTrendDays && dashLastData) {
        dashTrendDays = nextN;
        renderDashboard(dashLastData);
      }
      return;
    }
    const tDayEl = e.target.closest('[data-dash-trend-day]');
    if (tDayEl) {
      const targetIso = tDayEl.dataset.dashTrendDay;
      if (targetIso && /^\d{4}-\d{2}-\d{2}$/.test(targetIso)) loadDashboard(targetIso);
      return;
    }
    const mShift = e.target.closest('[data-dash-mshift]');
    if (mShift) {
      const dmStep = parseInt(mShift.dataset.dashMshift, 10) || 0;
      if (dmStep) loadDashboard(shiftIsoMonth($('dashDate')?.value, dmStep));
      return;
    }
    const dBtn = e.target.closest('[data-dash-day]');
    if (dBtn) {
      const dt = dBtn.dataset.dashDay, kind = dBtn.dataset.dashKind;
      if (dashPublicMode) {
        if (dt) loadDashboard(dt);
        return;
      }
      closeDash();
      if (dt && ngayInput && typeof loadDay === 'function') {
        ngayInput.value = dt;
        if (typeof updateDateDisplay === 'function') updateDateDisplay(dt);
        await loadDay(dt);
      }
      if (kind === 'gb') {
        const p = $('gbPanel');
        if (p) setTimeout(() => p.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
      }
      return;
    }
    const t = e.target.closest('[data-dash-jump]');
    if (t && !dashPublicMode) jumpTo(t.dataset.dashJump);
  });

  document.addEventListener('keydown', (e) => {
    if ($('dashboardModal')?.style.display !== 'flex') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); loadDashboard(shiftIsoDate($('dashDate')?.value, -1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); loadDashboard(shiftIsoDate($('dashDate')?.value, 1)); }
  });

  function checkDashHash() {
    if (new URLSearchParams(location.search || '').get('view') === 'dashboard') return;
    if (/^#dashboard\b/i.test(String(location.hash || ''))) openDashboardModal();
  }
  window.addEventListener('hashchange', checkDashHash);
  setTimeout(checkDashHash, 540);
})();
