// ===== TRÌNH XUẤT FILE WORD .DOCX CHUẨN OOXML (ZERO-DEPENDENCY · OFFLINE · CHUẨN NĐ 30/2020/NĐ-CP) =====
(function () {
  if (window.__KCC_DOCX_LOADED) return;
  window.__KCC_DOCX_LOADED = true;

  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  // ---- 1. CRC32 & ZIP STORE builder (UTF-8 filenames, chuẩn PKZIP 2.0) ----
  const CRC_TBL = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_TBL[n] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TBL[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  const utf8Enc = (str) => new TextEncoder().encode(String(str == null ? '' : str));
  function b64ToBytes(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function buildZipBlob(entries) {
    const locals = [];
    const centrals = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    for (const ent of entries) {
      const nameBytes = utf8Enc(ent.name);
      const dataBytes = ent.data instanceof Uint8Array ? ent.data : utf8Enc(ent.data);
      const crc = crc32(dataBytes);
      const sz = dataBytes.length;

      const lh = new ArrayBuffer(30);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, sz, true);
      lv.setUint32(22, sz, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      locals.push(new Uint8Array(lh), nameBytes, dataBytes);

      const ch = new ArrayBuffer(46);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, sz, true);
      cv.setUint32(24, sz, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centrals.push(new Uint8Array(ch), nameBytes);

      offset += 30 + nameBytes.length + sz;
    }

    let cdSize = 0;
    for (const part of centrals) cdSize += part.length;
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...locals, ...centrals, new Uint8Array(eocd)], { type: DOCX_MIME });
  }

  // ---- 2. XML & CSS helpers ----
  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseDeclBlock(raw) {
    const out = {};
    String(raw || '').split(';').forEach((part) => {
      const ix = part.indexOf(':');
      if (ix < 1) return;
      const k = part.slice(0, ix).trim().toLowerCase();
      const v = part.slice(ix + 1).replace(/!important/gi, '').trim();
      if (k && v) out[k] = v;
    });
    return out;
  }

  function parseCssRules(styleText) {
    const clean = String(styleText || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@media\s+[^{]+\{[\s\S]*?\}\s*\}/gi, '')
      .replace(/@page[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/gi, '');
    const rules = [];
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(clean))) {
      const sels = m[1].split(',').map((s) => s.trim()).filter(Boolean);
      const decls = parseDeclBlock(m[2]);
      if (!Object.keys(decls).length) continue;
      sels.forEach((sel) => {
        if (!sel || sel.startsWith('@') || sel.includes(':')) return;
        rules.push({ sel, decls });
      });
    }
    return rules;
  }

  function cssMatchSafe(el, sel) {
    try { return el.matches(sel); } catch (e) { return false; }
  }

  function getElStyle(el, cssRules) {
    const out = {};
    const spec = (sel) => (sel.match(/#[\w-]+/g) || []).length * 10000 + (sel.match(/\.[\w-]+|\[[^\]]*\]/g) || []).length * 100
      + (sel.match(/(^|[\s>+~])[a-z][a-z0-9]*/gi) || []).length;
    cssRules.filter((r) => cssMatchSafe(el, r.sel))
      .sort((a, b) => spec(a.sel) - spec(b.sel)) // sort ổn định: cùng mức thì quy tắc sau thắng
      .forEach((r) => Object.assign(out, r.decls));
    const inline = el.getAttribute && el.getAttribute('style');
    if (inline) Object.assign(out, parseDeclBlock(inline));
    return out;
  }

  function toTwips(val, refTwips) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === 'auto' || s === '0') return 0;
    let m;
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)pt$/))) return Math.round(parseFloat(m[1]) * 20);
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)cm$/))) return Math.round(parseFloat(m[1]) * 566.929);
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)mm$/))) return Math.round(parseFloat(m[1]) * 56.693);
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)in$/))) return Math.round(parseFloat(m[1]) * 1440);
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)px$/))) return Math.round(parseFloat(m[1]) * 15);
    if ((m = s.match(/^(-?\d+(?:\.\d+)?)%$/)) && refTwips) return Math.round((parseFloat(m[1]) / 100) * refTwips);
    return 0;
  }

  function toHalfPts(val, fallback) {
    const s = String(val || '').trim().toLowerCase();
    let m;
    if ((m = s.match(/^(\d+(?:\.\d+)?)pt$/))) return Math.max(12, Math.round(parseFloat(m[1]) * 2));
    if ((m = s.match(/^(\d+(?:\.\d+)?)px$/))) return Math.max(12, Math.round(parseFloat(m[1]) * 1.5));
    return fallback || 26;
  }

  function normHexColor(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === 'none' || s === 'transparent') return '';
    let m = s.match(/^#([0-9a-f]{6})$/);
    if (m) return m[1].toUpperCase();
    m = s.match(/^#([0-9a-f]{3})$/);
    if (m) return (m[1][0] + m[1][0] + m[1][1] + m[1][1] + m[1][2] + m[1][2]).toUpperCase();
    m = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (m) {
      const h = (n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
      return (h(m[1]) + h(m[2]) + h(m[3])).toUpperCase();
    }
    const named = { black: '000000', white: 'FFFFFF', red: 'DC2626', blue: '1D4ED8', green: '15803D', gray: '475569', grey: '475569' };
    return named[s] || '';
  }

  function parseBorderSpec(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === 'none' || s === '0' || s.startsWith('0pt') || s.startsWith('0px')) return null;
    const style = s.includes('dashed') ? 'dashed' : (s.includes('dotted') ? 'dotted' : 'single');
    let sz = 4;
    const wm = s.match(/(\d+(?:\.\d+)?)\s*(pt|px)/);
    if (wm) {
      const pts = wm[2] === 'px' ? parseFloat(wm[1]) * 0.75 : parseFloat(wm[1]);
      sz = Math.max(2, Math.min(24, Math.round(pts * 8)));
    }
    const colM = s.match(/#[0-9a-f]{3,6}|rgb\([^)]+\)|\b(black|gray|grey|red|blue)\b/);
    const color = colM ? (normHexColor(colM[0]) || '000000') : '000000';
    return { val: style, sz, color };
  }

  function parseMarginSides(st) {
    let top = null, right = null, bottom = null, left = null;
    if (st.margin) {
      const ps = st.margin.trim().split(/\s+/);
      if (ps.length === 1) top = right = bottom = left = ps[0];
      else if (ps.length === 2) { top = bottom = ps[0]; right = left = ps[1]; }
      else if (ps.length === 3) { top = ps[0]; right = left = ps[1]; bottom = ps[2]; }
      else if (ps.length >= 4) { top = ps[0]; right = ps[1]; bottom = ps[2]; left = ps[3]; }
    }
    if (st['margin-top'] !== undefined) top = st['margin-top'];
    if (st['margin-right'] !== undefined) right = st['margin-right'];
    if (st['margin-bottom'] !== undefined) bottom = st['margin-bottom'];
    if (st['margin-left'] !== undefined) left = st['margin-left'];
    return {
      top: top != null ? toTwips(top) : null,
      right: right != null ? toTwips(right) : null,
      bottom: bottom != null ? toTwips(bottom) : null,
      left: left != null ? toTwips(left) : null,
    };
  }

  function mapAlign(v) {
    const s = String(v || '').trim().toLowerCase();
    if (s === 'center') return 'center';
    if (s === 'right') return 'right';
    if (s === 'justify') return 'both';
    if (s === 'left') return 'left';
    return '';
  }

  // ---- 3. Core HTML -> OOXML .docx converter ----
  function htmlToDocxBlob(htmlStr, opts) {
    const o = opts || {};
    const rawHtml = String(htmlStr || '');
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    let styleText = '';
    doc.querySelectorAll('style').forEach((s) => { styleText += '\n' + (s.textContent || ''); });
    const cssRules = parseCssRules(styleText);

    // Tự nhận diện khổ giấy (A4 / A5) và hướng giấy (Dọc / Ngang)
    const isA5 = o.paper === 'A5' || /21cm\s+14\.8cm|14\.8cm\s+21cm|size:\s*A5/i.test(styleText);
    let isLandscape;
    if (o.orient === 'landscape' || o.landscape === true) isLandscape = true;
    else if (o.orient === 'portrait' || o.landscape === false) isLandscape = false;
    else if (o.orient === 'auto' || o.landscape === 'auto') {
      isLandscape = ndDetectBestOrientFromDoc(doc).orient === 'landscape';
    } else if (/landscape|297mm\s+210mm|29\.7cm\s+21cm|21cm\s+14\.8cm/i.test(styleText)) {
      isLandscape = true;
    } else if (/portrait|210mm\s+297mm|21cm\s+29\.7cm|14\.8cm\s+21cm/i.test(styleText)) {
      isLandscape = false;
    } else {
      isLandscape = ndDetectBestOrientFromDoc(doc).orient === 'landscape';
    }
    const pageW = isA5 ? (isLandscape ? 11906 : 8391) : (isLandscape ? 16838 : 11906);
    const pageH = isA5 ? (isLandscape ? 8391 : 11906) : (isLandscape ? 11906 : 16838);
    const pm = styleText.match(/@page(?!\s*:)[^{]*\{[^{}]*?\bmargin\s*:\s*([^;{}]+)/i);
    const pageMar = pm ? parseMarginSides({ margin: pm[1] }) : {};
    const marTop = pageMar.top || (isA5 ? 567 : 1134);
    const marRight = pageMar.right || (isA5 ? 709 : 850);
    const marBottom = pageMar.bottom || (isA5 ? 680 : 1134);
    const marLeft = pageMar.left || (isA5 ? 1134 : 1701);
    const contentW = pageW - marLeft - marRight;

    const bodyStyle = doc.body ? getElStyle(doc.body, cssRules) : {};
    const defaultSz = toHalfPts(bodyStyle['font-size'], 26);

    const mediaList = []; // { id, rId, ext, mime, bytes }
    let imgSeq = 0;

    function registerDataImg(src, wPx, hPx) {
      const m = String(src || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!m) return '';
      const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
      if (ext === 'webp') return '';
      const bytes = b64ToBytes(m[2]);
      imgSeq++;
      const rId = 'rIdImg' + imgSeq;
      const name = `word/media/image${imgSeq}.${ext}`;
      mediaList.push({ rId, name, target: `media/image${imgSeq}.${ext}`, bytes });
      const cx = Math.max(190500, Math.round((wPx || 80) * 9525));
      const cy = Math.max(190500, Math.round((hPx || 80) * 9525));
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">`
        + `<wp:extent cx="${cx}" cy="${cy}"/>`
        + `<wp:docPr id="${imgSeq}" name="Img${imgSeq}"/>`
        + `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">`
        + `<pic:pic><pic:nvPicPr><pic:cNvPr id="${imgSeq}" name="image${imgSeq}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr>`
        + `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
        + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>`
        + `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    }

    function isSkippedEl(el) {
      if (!el || el.nodeType !== 1) return false;
      const tag = el.tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'META' || tag === 'LINK' || tag === 'TITLE') return true;
      const cls = el.classList;
      if (cls && (cls.contains('no-print') || cls.contains('nd-pr-bar') || cls.contains('nd-sec-panel') || cls.contains('nd-sec-badge') || cls.contains('mso-hdr-wrap'))) return true;
      const st = (el.getAttribute('style') || '').toLowerCase();
      if (/display\s*:\s*none/.test(st)) return true;
      return false;
    }

    function buildRPr(fmt) {
      const p = ['<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'];
      if (fmt.bold) p.push('<w:b/><w:bCs/>');
      if (fmt.italic) p.push('<w:i/><w:iCs/>');
      if (fmt.underline) p.push('<w:u w:val="single"/>');
      if (fmt.color && fmt.color !== '000000') p.push(`<w:color w:val="${fmt.color}"/>`);
      else p.push('<w:color w:val="000000"/>');
      const sz = fmt.sz || defaultSz;
      p.push(`<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`);
      if (fmt.sup) p.push('<w:vertAlign w:val="superscript"/>');
      else if (fmt.sub) p.push('<w:vertAlign w:val="subscript"/>');
      return `<w:rPr>${p.join('')}</w:rPr>`;
    }

    function deriveTextFmt(el, baseFmt, st) {
      const f = Object.assign({}, baseFmt);
      const tag = el.tagName.toUpperCase();
      if (tag === 'B' || tag === 'STRONG' || tag === 'TH') f.bold = true;
      if (tag === 'I' || tag === 'EM') f.italic = true;
      if (tag === 'U') f.underline = true;
      if (tag === 'SUP') f.sup = true;
      if (tag === 'SUB') f.sub = true;
      if (tag === 'SMALL') f.sz = Math.max(16, (f.sz || defaultSz) - 4);
      if (st['font-weight']) {
        const fw = st['font-weight'].toLowerCase();
        if (fw === 'bold' || parseInt(fw, 10) >= 600) f.bold = true;
        else if (fw === 'normal' || parseInt(fw, 10) <= 500) f.bold = false;
      }
      if (st['font-style']) {
        f.italic = st['font-style'].toLowerCase().includes('italic');
      }
      if (st['text-decoration'] && st['text-decoration'].toLowerCase().includes('underline')) f.underline = true;
      if (st['font-size']) f.sz = toHalfPts(st['font-size'], f.sz || defaultSz);
      if (st.color) {
        const c = normHexColor(st.color);
        if (c) f.color = c;
      }
      if (st['text-transform'] && st['text-transform'].toLowerCase() === 'uppercase') f.upper = true;
      if (st['line-height']) {
        const lh = String(st['line-height']).trim();
        if (/^\d+(\.\d+)?$/.test(lh)) f.lh = parseFloat(lh);
        else if (toTwips(lh)) f.lh = toTwips(lh) / ((f.sz || defaultSz) * 10);
      }
      return f;
    }

    function collectRuns(node, fmt) {
      let xml = '';
      for (const ch of node.childNodes) {
        if (ch.nodeType === 3) {
          let txt = ch.nodeValue || '';
          txt = txt.replace(/\r?\n[ \t]*/g, ' ');
          if (!txt) continue;
          if (fmt.upper) txt = txt.toUpperCase();
          xml += `<w:r>${buildRPr(fmt)}<w:t xml:space="preserve">${xmlEsc(txt)}</w:t></w:r>`;
        } else if (ch.nodeType === 1) {
          if (isSkippedEl(ch)) continue;
          const tag = ch.tagName.toUpperCase();
          if (tag === 'BR') {
            xml += `<w:r>${buildRPr(fmt)}<w:br/></w:r>`;
          } else if (tag === 'IMG') {
            const wPx = parseInt(ch.getAttribute('width') || '80', 10) || 80;
            const hPx = parseInt(ch.getAttribute('height') || '80', 10) || 80;
            xml += registerDataImg(ch.getAttribute('src') || '', wPx, hPx);
          } else {
            const st = getElStyle(ch, cssRules);
            const nextFmt = deriveTextFmt(ch, fmt, st);
            xml += collectRuns(ch, nextFmt);
          }
        }
      }
      return xml;
    }

    function makeParagraphXml(runsXml, pOpts) {
      const po = pOpts || {};
      const ppr = [];
      if (po.pageBreakBefore) ppr.push('<w:pageBreakBefore/>');
      if (po.keepNext) ppr.push('<w:keepNext/>');
      if (po.jc) ppr.push(`<w:jc w:val="${po.jc}"/>`);
      const spAttrs = [];
      if (po.before !== null && po.before !== undefined) spAttrs.push(`w:before="${Math.max(0, Math.round(po.before))}"`);
      if (po.after !== null && po.after !== undefined) spAttrs.push(`w:after="${Math.max(0, Math.round(po.after))}"`);
      // Có line-height: đặt chiều cao dòng = cỡ chữ × line-height như trên trình duyệt
      if (po.lh) spAttrs.push(`w:line="${Math.round(po.lh * (po.sz || defaultSz) * 10)}"`, 'w:lineRule="atLeast"');
      else spAttrs.push(`w:line="${po.line || 276}"`, 'w:lineRule="auto"');
      ppr.push(`<w:spacing ${spAttrs.join(' ')}/>`);
      const indAttrs = [];
      if (po.indentLeft > 0) indAttrs.push(`w:left="${Math.round(po.indentLeft)}"`);
      if (po.firstLine > 0) indAttrs.push(`w:firstLine="${Math.round(po.firstLine)}"`);
      if (indAttrs.length) ppr.push(`<w:ind ${indAttrs.join(' ')}/>`);
      if (po.borderBottom) {
        ppr.push(`<w:pBdr><w:bottom w:val="${po.borderBottom.val}" w:sz="${po.borderBottom.sz}" w:space="2" w:color="${po.borderBottom.color}"/></w:pBdr>`);
      }
      return `<w:p><w:pPr>${ppr.join('')}</w:pPr>${runsXml}</w:p>`;
    }

    const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'TABLE', 'UL', 'OL', 'LI', 'HR', 'SECTION', 'HEADER', 'FOOTER']);

    function hasBlockChildren(el) {
      for (const ch of el.children) {
        if (!isSkippedEl(ch) && BLOCK_TAGS.has(ch.tagName.toUpperCase())) return true;
      }
      return false;
    }

    function convertTable(tblEl, availW, parentFmt) {
      const tblSt = getElStyle(tblEl, cssRules);
      const cls = tblEl.classList;
      const isLayoutTbl = cls.contains('hdr') || cls.contains('nd-hdr') || cls.contains('vb-nd-hdr') || cls.contains('vb-kg-tbl')
        || cls.contains('nd-ctr') || cls.contains('sign') || cls.contains('nd-sig') || cls.contains('nd-qr-tbl')
        || tblEl.getAttribute('border') === '0'
        || (tblSt.border && tblSt.border.toLowerCase() === 'none');
      const isCenteredAutoTbl = cls.contains('nd-ctr') || tblEl.getAttribute('align') === 'center'
        || (tblSt.width === 'auto' && tblSt.margin && tblSt.margin.includes('auto'));

      const trList = [];
      for (const child of tblEl.children) {
        const tg = child.tagName.toUpperCase();
        if (tg === 'THEAD' || tg === 'TBODY' || tg === 'TFOOT') {
          const isHead = tg === 'THEAD';
          for (const tr of child.children) {
            if (tr.tagName.toUpperCase() === 'TR') trList.push({ tr, isHead });
          }
        } else if (tg === 'TR') {
          trList.push({ tr: child, isHead: false });
        }
      }
      if (!trList.length) return '';

      // Tính số cột tối đa và ma trận rowspan/colspan
      let maxCols = 0;
      const gridRows = [];
      const activeSpan = []; // [{ rem, colSpan, cellMeta }]

      trList.forEach(({ tr, isHead }) => {
        const rowCells = [];
        let colIdx = 0;
        const rawTds = [...tr.children].filter((x) => x.tagName === 'TD' || x.tagName === 'TH');

        const flushCarried = () => {
          while (activeSpan[colIdx] && activeSpan[colIdx].rem > 0) {
            const sp = activeSpan[colIdx];
            rowCells.push({ vMergeCont: true, colSpan: sp.colSpan, st: sp.st, isTh: sp.isTh, colIdx });
            sp.rem--;
            colIdx += sp.colSpan;
          }
        };

        rawTds.forEach((td) => {
          flushCarried();
          const cs = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1);
          const rs = Math.max(1, parseInt(td.getAttribute('rowspan') || '1', 10) || 1);
          const tdSt = getElStyle(td, cssRules);
          const isTh = td.tagName === 'TH';
          const cellObj = { td, colSpan: cs, rowSpan: rs, st: tdSt, isTh, colIdx, vMergeStart: rs > 1 };
          rowCells.push(cellObj);
          if (rs > 1) {
            activeSpan[colIdx] = { rem: rs - 1, colSpan: cs, st: tdSt, isTh };
            for (let k = 1; k < cs; k++) activeSpan[colIdx + k] = { rem: 0, colSpan: 1 };
          }
          colIdx += cs;
        });
        flushCarried();
        if (colIdx > maxCols) maxCols = colIdx;
        gridRows.push({ isHead, cells: rowCells, tr });
      });
      if (!maxCols) return '';

      // Tính bề rộng bảng & từng cột (twips)
      let tblW = availW;
      if (isCenteredAutoTbl) {
        // Bảng con căn giữa (như gạch chân tên đơn vị / tiêu ngữ / tiêu đề biên bản)
        tblW = Math.min(availW, Math.max(2200, Math.round(availW * 0.88)));
      } else if (tblSt.width && tblSt.width !== '100%' && tblSt.width !== 'auto') {
        const parsedW = toTwips(tblSt.width, availW);
        if (parsedW > 400) tblW = Math.min(availW, parsedW);
      }

      if (isCenteredAutoTbl) {
        let widest = 0;
        const ctx2d = document.createElement('canvas').getContext('2d');
        gridRows.forEach((gr) => gr.cells.forEach((cell) => {
          if (!cell.td || cell.colSpan !== maxCols) return;
          const f = deriveTextFmt(cell.td, deriveTextFmt(tblEl, parentFmt, tblSt), cell.st);
          const pt = (f.sz || defaultSz) / 2;
          ctx2d.font = `${f.italic ? 'italic ' : ''}${f.bold ? 'bold ' : ''}${pt}px "Times New Roman", "Liberation Serif", serif`;
          String(cell.td.innerHTML).split(/<br\s*\/?>|<\/div>|<\/p>/i).forEach((part) => {
            const tmp = document.createElement('template');
            tmp.innerHTML = part;
            let t = tmp.content.textContent.replace(/\s+/g, ' ').trim();
            if (f.upper) t = t.toUpperCase();
            widest = Math.max(widest, ctx2d.measureText(t).width * 20); // pt -> twips
          });
        }));
        if (widest) tblW = Math.min(availW, Math.round(widest) + 60);
      }

      const colWidths = new Array(maxCols).fill(0);
      gridRows.forEach((gr) => {
        gr.cells.forEach((cell) => {
          if (cell.vMergeCont || cell.colSpan !== 1) return;
          if (colWidths[cell.colIdx] > 0) return;
          const wAttr = cell.st.width || (cell.td && cell.td.getAttribute('width') ? (cell.td.getAttribute('width') + (/%|pt|px|cm|mm/.test(cell.td.getAttribute('width')) ? '' : 'px')) : '');
          if (wAttr && wAttr !== 'auto') {
            const tw = toTwips(wAttr, tblW);
            if (tw > 120) colWidths[cell.colIdx] = tw;
          }
        });
      });

      const knownSum = colWidths.reduce((a, b) => a + b, 0);
      const zeroCols = colWidths.filter((w) => w === 0).length;
      if (zeroCols > 0) {
        const rem = Math.max(zeroCols * 500, tblW - knownSum);
        const each = Math.floor(rem / zeroCols);
        for (let i = 0; i < maxCols; i++) {
          if (colWidths[i] === 0) colWidths[i] = each;
        }
      }
      const finalSum = colWidths.reduce((a, b) => a + b, 0) || tblW;
      const minColTw = maxCols > 15 ? 110 : 200;
      if (Math.abs(finalSum - tblW) > 30) {
        const ratio = tblW / finalSum;
        let acc = 0;
        for (let i = 0; i < maxCols; i++) {
          if (i === maxCols - 1) colWidths[i] = Math.max(minColTw, tblW - acc);
          else { colWidths[i] = Math.max(minColTw, Math.round(colWidths[i] * ratio)); acc += colWidths[i]; }
        }
      }

      const tblFmt = deriveTextFmt(tblEl, parentFmt, tblSt);
      const forcedTblPt = parseFloat(tblEl.getAttribute('data-nd-tblsz') || '0') || Number(o.tblFontPt || 0);
      const tblFontMode = String(o.tblFontMode || '');
      const hasInlineTblSz = !!(tblEl.getAttribute('style') && /font-size\s*:/i.test(tblEl.getAttribute('style')));
      if (!isLayoutTbl) {
        if (forcedTblPt >= 7 && forcedTblPt <= 16) {
          tblFmt.sz = Math.round(forcedTblPt * 2);
        } else if (tblFontMode === 'match' && maxCols <= 6) {
          tblFmt.sz = defaultSz;
        } else if (!tblSt['font-size'] && maxCols <= 6) {
          tblFmt.sz = defaultSz;
        }
      }
      // Chỉ nhẹ tay giảm cỡ chữ & lề ô cho bảng thật sự dày (>= 7 cột chật) khi không khóa cứng cỡ chữ
      const avgColTw = Math.floor(tblW / Math.max(1, maxCols));
      let dataCellPadX = maxCols >= 6 ? 50 : 70, dataCellPadY = 48;
      const allowDocxAutoShrink = !isLayoutTbl && !(forcedTblPt >= 7 && !tblEl.getAttribute('data-nd-tblsz-auto')) && !hasInlineTblSz && maxCols >= 7;
      if (allowDocxAutoShrink) {
        if (avgColTw < 600) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 14); // 7pt
          dataCellPadX = 24; dataCellPadY = 30;
        } else if (avgColTw < 800) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 16); // 8pt
          dataCellPadX = 34; dataCellPadY = 36;
        } else if (avgColTw < 1000) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 18); // 9pt
          dataCellPadX = 42; dataCellPadY = 40;
        } else if (avgColTw < 1200) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 20); // 10pt
          dataCellPadX = 48; dataCellPadY = 44;
        } else if (avgColTw < 1400) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 22); // 11pt
          dataCellPadX = 52; dataCellPadY = 46;
        } else if (avgColTw < 1600) {
          tblFmt.sz = Math.min(tblFmt.sz || defaultSz, 24); // 12pt
          dataCellPadX = 56; dataCellPadY = 46;
        }
      }
      const tblBdr = isLayoutTbl
        ? '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>'
        : '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';

      const cellMar = isLayoutTbl
        ? '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="20" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="20" w:type="dxa"/></w:tblCellMar>'
        : `<w:tblCellMar><w:top w:w="${dataCellPadY}" w:type="dxa"/><w:left w:w="${dataCellPadX}" w:type="dxa"/><w:bottom w:w="${dataCellPadY}" w:type="dxa"/><w:right w:w="${dataCellPadX}" w:type="dxa"/></w:tblCellMar>`;

      const tblJc = isCenteredAutoTbl ? '<w:jc w:val="center"/>' : '';
      const tblLayout = '<w:tblLayout w:type="fixed"/>';
      const tblWAttr = `<w:tblW w:w="${tblW}" w:type="dxa"/>`;
      const tblGrid = `<w:tblGrid>${colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;

      const rowsXml = gridRows.map((gr) => {
        const trPr = `<w:trPr>${gr.isHead ? '<w:tblHeader/>' : ''}<w:cantSplit/></w:trPr>`;
        const tcsXml = gr.cells.map((cell) => {
          let cellW = 0;
          for (let k = 0; k < cell.colSpan; k++) cellW += (colWidths[cell.colIdx + k] || 800);
          const tcPr = [];
          tcPr.push(`<w:tcW w:w="${cellW}" w:type="dxa"/>`);
          if (cell.colSpan > 1) tcPr.push(`<w:gridSpan w:val="${cell.colSpan}"/>`);
          if (cell.vMergeStart) tcPr.push('<w:vMerge w:val="restart"/>');
          else if (cell.vMergeCont) tcPr.push('<w:vMerge/>');

          // Cell borders (override for ND30 horizontal lines inside layout tables)
          const bTop = parseBorderSpec(cell.st['border-top']);
          const bBot = parseBorderSpec(cell.st['border-bottom']);
          const bLeft = parseBorderSpec(cell.st['border-left']);
          const bRight = parseBorderSpec(cell.st['border-right']);
          if (bTop || bBot || bLeft || bRight) {
            const bParts = [];
            if (bTop) bParts.push(`<w:top w:val="${bTop.val}" w:sz="${bTop.sz}" w:space="0" w:color="${bTop.color}"/>`);
            if (bLeft) bParts.push(`<w:left w:val="${bLeft.val}" w:sz="${bLeft.sz}" w:space="0" w:color="${bLeft.color}"/>`);
            if (bBot) bParts.push(`<w:bottom w:val="${bBot.val}" w:sz="${bBot.sz}" w:space="0" w:color="${bBot.color}"/>`);
            if (bRight) bParts.push(`<w:right w:val="${bRight.val}" w:sz="${bRight.sz}" w:space="0" w:color="${bRight.color}"/>`);
            tcPr.push(`<w:tcBorders>${bParts.join('')}</w:tcBorders>`);
          }

          // Cell shading
          const bgRaw = cell.st['background-color'] || cell.st.background || '';
          const bgHex = normHexColor(bgRaw.split(/\s+/)[0]);
          if (bgHex && bgHex !== 'FFFFFF') {
            tcPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${bgHex}"/>`);
          }

          // Lề trong ô theo padding của bản xem in
          if (!allowDocxAutoShrink) {
            const pad = cell.st.padding !== undefined ? parseMarginSides({ margin: cell.st.padding }) : {};
            const mar = ['top', 'left', 'bottom', 'right'].map((k) => {
              const v = cell.st['padding-' + k] !== undefined ? toTwips(cell.st['padding-' + k]) : pad[k];
              return v === null || v === undefined ? '' : `<w:${k} w:w="${Math.max(isLayoutTbl ? 0 : 20, v)}" w:type="dxa"/>`;
            }).join('');
            if (mar) tcPr.push(`<w:tcMar>${mar}</w:tcMar>`);
          }

          // Vertical align
          const va = (cell.st['vertical-align'] || (cell.td && cell.td.getAttribute('valign')) || (isLayoutTbl ? 'top' : 'middle')).toLowerCase();
          tcPr.push(`<w:vAlign w:val="${va === 'top' ? 'top' : (va === 'bottom' ? 'bottom' : 'center')}"/>`);

          if (cell.vMergeCont) {
            return `<w:tc><w:tcPr>${tcPr.join('')}</w:tcPr><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p></w:tc>`;
          }

          const cellFmt = deriveTextFmt(cell.td, tblFmt, cell.st);
          const cellAlign = mapAlign(cell.st['text-align'] || (cell.isTh ? 'center' : ((isLayoutTbl && !cls.contains('vb-kg-tbl')) ? 'center' : 'left'))) || (cell.isTh ? 'center' : 'left');
          // Special tiny rule spacer row (org-rule / nd-sp)
          const isTinyRule = cell.td.classList.contains('org-rule') || cell.td.classList.contains('nd-sp') || cell.td.classList.contains('nd-line-l')
            || (cell.st.height && /^1pt$/i.test(cell.st.height));
          let innerXml = '';
          if (isTinyRule) {
            innerXml = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:rPr><w:sz w:val="2"/></w:rPr><w:t> </w:t></w:r></w:p>';
          } else {
            innerXml = convertChildren(cell.td, Math.max(400, cellW - 140), cellFmt, { jc: cellAlign, inTable: true });
            if (!innerXml || !innerXml.trim().endsWith('</w:p>')) {
              innerXml += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p>';
            }
          }
          return `<w:tc><w:tcPr>${tcPr.join('')}</w:tcPr>${innerXml}</w:tc>`;
        }).join('');
        return `<w:tr>${trPr}${tcsXml}</w:tr>`;
      }).join('');

      const mSides = parseMarginSides(tblSt);
      let out = '';
      if (mSides.top && mSides.top >= 160) {
        out += makeParagraphXml('', { before: 0, after: Math.min(240, mSides.top - 120), line: 120 });
      }
      out += `<w:tbl><w:tblPr>${tblWAttr}${tblJc}${tblBdr}${cellMar}${tblLayout}</w:tblPr>${tblGrid}${rowsXml}</w:tbl>`;
      if (!isCenteredAutoTbl && mSides.bottom && mSides.bottom >= 100) {
        const next = tblEl.nextElementSibling;
        const nextTop = next ? (parseMarginSides(getElStyle(next, cssRules)).top || 0) : 0;
        const gap = mSides.bottom - nextTop; // trình duyệt lấy margin lớn hơn, không cộng dồn
        if (gap >= 40) out += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${gap}" w:lineRule="exact"/></w:pPr></w:p>`;
        else if (next && next.tagName === 'TABLE') out += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
      }
      return out;
    }

    function convertChildren(container, availW, parentFmt, ctx) {
      const c = ctx || {};
      let xml = '';
      let pendingInline = '';

      const flushInline = () => {
        if (!pendingInline) return;
        xml += makeParagraphXml(pendingInline, {
          jc: c.jc || '',
          before: 0,
          after: c.inTable ? 0 : 100,
          line: c.inTable ? 252 : 276,
          lh: parentFmt.lh,
          sz: parentFmt.sz,
        });
        pendingInline = '';
      };

      for (const node of container.childNodes) {
        if (node.nodeType === 3) {
          let txt = (node.nodeValue || '').replace(/\r?\n[ \t]*/g, ' ');
          if (!txt.trim() && !pendingInline) continue;
          if (parentFmt.upper) txt = txt.toUpperCase();
          pendingInline += `<w:r>${buildRPr(parentFmt)}<w:t xml:space="preserve">${xmlEsc(txt)}</w:t></w:r>`;
          continue;
        }
        if (node.nodeType !== 1 || isSkippedEl(node)) continue;
        const tag = node.tagName.toUpperCase();

        if (tag === 'TABLE') {
          flushInline();
          xml += convertTable(node, availW, parentFmt);
          continue;
        }
        if (tag === 'HR') {
          flushInline();
          xml += makeParagraphXml('', { before: 40, after: 80, line: 80, borderBottom: { val: 'single', sz: 6, color: '000000' } });
          continue;
        }
        if (tag === 'UL' || tag === 'OL') {
          flushInline();
          let liIdx = 0;
          for (const li of node.children) {
            if (li.tagName.toUpperCase() !== 'LI' || isSkippedEl(li)) continue;
            liIdx++;
            const liSt = getElStyle(li, cssRules);
            const liFmt = deriveTextFmt(li, parentFmt, liSt);
            const bullet = tag === 'OL' ? `${liIdx}. ` : '- ';
            const runs = `<w:r>${buildRPr(liFmt)}<w:t xml:space="preserve">${xmlEsc(bullet)}</w:t></w:r>` + collectRuns(li, liFmt);
            xml += makeParagraphXml(runs, { jc: mapAlign(liSt['text-align']) || 'both', before: 0, after: 80, indentLeft: 360, line: 276 });
          }
          continue;
        }
        if (BLOCK_TAGS.has(tag)) {
          flushInline();
          const st = getElStyle(node, cssRules);
          const cls = node.classList;
          const nextFmt = deriveTextFmt(node, parentFmt, st);
          const isAfterBrk = cls.contains('a4-sheet') && cls.contains('brk');
          const pageBreakBefore = (!isAfterBrk && cls.contains('brk')) || /always|page/i.test(st['page-break-before'] || st['break-before'] || '');
          const pageBreakAfter = isAfterBrk || /always|page/i.test(st['page-break-after'] || st['break-after'] || '');

          const isEmptyHeightSpacer = tag === 'DIV' && st.height && !String(node.textContent || '').trim() && !node.querySelector('img, table, hr');
          if (cls.contains('title-gap') || cls.contains('nd-bb-gap') || cls.contains('nd-sig-space') || isEmptyHeightSpacer) {
            const hTw = toTwips(st.height || (cls.contains('nd-sig-space') ? '20mm' : '10pt'));
            if (hTw > 0 || cls.contains('title-gap') || cls.contains('nd-bb-gap') || cls.contains('nd-sig-space')) {
              xml += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${Math.max(120, hTw)}" w:lineRule="exact"/></w:pPr></w:p>`;
              continue;
            }
          }

          if (hasBlockChildren(node)) {
            if (pageBreakBefore) {
              xml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
            }
            const subAlign = mapAlign(st['text-align']) || c.jc || '';
            xml += convertChildren(node, availW, nextFmt, { jc: subAlign, inTable: c.inTable });
            if (pageBreakAfter) {
              xml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
            }
          } else {
            const runs = collectRuns(node, nextFmt);
            const mSides = parseMarginSides(st);
            const jc = mapAlign(st['text-align']) || c.jc || (tag === 'P' ? 'both' : '');
            const firstLine = toTwips(st['text-indent'] || '');
            const bBot = parseBorderSpec(st['border-bottom']);
            const before = mSides.top !== null ? mSides.top : (tag === 'H1' || tag === 'H2' ? 160 : 0);
            const after = mSides.bottom !== null ? mSides.bottom : (c.inTable ? 0 : (tag === 'P' ? 120 : 0));
            const keepNext = cls.contains('sh') || cls.contains('sec-h') || cls.contains('sec') || cls.contains('nd-bb-sec') || cls.contains('title-main');
            xml += makeParagraphXml(runs, {
              jc,
              before,
              after,
              indentLeft: mSides.left || 0,
              firstLine,
              line: c.inTable ? 252 : 280,
              lh: nextFmt.lh,
              sz: nextFmt.sz,
              pageBreakBefore,
              keepNext,
              borderBottom: bBot,
            });
          }
          continue;
        }
        // Inline node
        const st = getElStyle(node, cssRules);
        const nextFmt = deriveTextFmt(node, parentFmt, st);
        if (tag === 'BR') pendingInline += `<w:r>${buildRPr(parentFmt)}<w:br/></w:r>`;
        else if (tag === 'IMG') {
          const wPx = parseInt(node.getAttribute('width') || '80', 10) || 80;
          const hPx = parseInt(node.getAttribute('height') || '80', 10) || 80;
          pendingInline += registerDataImg(node.getAttribute('src') || '', wPx, hPx);
        } else {
          pendingInline += collectRuns(node, nextFmt);
        }
      }

      flushInline();
      return xml;
    }

    // Hỗ trợ tự động chia phần Dọc/Ngang hỗn hợp hoặc tách Phụ lục đính kèm chuẩn NĐ 30 khi xuất .docx trực tiếp
    if ((o.orient === 'mixed' || o.orient === 'appendix') && !doc.querySelector('.nd-sec')) {
      ndTransformDocForLayout(doc, o.orient);
    }

    const baseFmt = { bold: false, italic: false, underline: false, sz: defaultSz, color: '000000', upper: false, lh: 0 };
    if (/^\d+(\.\d+)?$/.test(bodyStyle['line-height'] || '')) baseFmt.lh = parseFloat(bodyStyle['line-height']);
    const showPageNum = o.pageNumbers !== false && !isA5;
    const buildSectPrXml = (secLand, isFirst, isApx, hasNextPageType) => {
      const sW = isA5 ? (secLand ? 11906 : 8391) : (secLand ? 16838 : 11906);
      const sH = isA5 ? (secLand ? 8391 : 11906) : (secLand ? 11906 : 16838);
      const useTitlePg = showPageNum && (isFirst || isApx);
      let hdrRefs = '';
      if (showPageNum) {
        hdrRefs = useTitlePg
          ? '<w:headerReference w:type="first" r:id="rIdHdr1"/><w:headerReference w:type="default" r:id="rIdHdr2"/>'
          : '<w:headerReference w:type="default" r:id="rIdHdr2"/>';
      }
      return '<w:sectPr>'
        + hdrRefs
        + (hasNextPageType ? '<w:type w:val="nextPage"/>' : '')
        + `<w:pgSz w:w="${sW}" w:h="${sH}"${secLand ? ' w:orient="landscape"' : ''}/>`
        + `<w:pgMar w:top="${marTop}" w:right="${marRight}" w:bottom="${marBottom}" w:left="${marLeft}" w:header="567" w:footer="567" w:gutter="0"/>`
        + (showPageNum && isApx ? '<w:pgNumType w:start="1"/>' : '')
        + (useTitlePg ? '<w:titlePg/>' : '')
        + '</w:sectPr>';
    };

    const rawSecNodes = [...doc.querySelectorAll('.nd-sec')].filter((el) => !isSkippedEl(el));
    let bodyXml = '';
    let sectPr = buildSectPrXml(isLandscape, true, false, false);

    if (rawSecNodes.length > 0) {
      // Gom các .nd-sec cùng hướng giấy & không phải Phụ lục thành 1 Word Section; khác hướng hoặc Phụ lục sinh Section riêng (<w:sectPr>)
      const wordGroups = [];
      rawSecNodes.forEach((secEl) => {
        const sOr = secEl.getAttribute('data-orient') === 'landscape' ? 'landscape' : 'portrait';
        const isApx = secEl.getAttribute('data-appendix') === '1';
        const hasBrk = secEl.getAttribute('data-break') === '1';
        const prev = wordGroups[wordGroups.length - 1];
        if (!prev || prev.orient !== sOr || isApx || prev.isApx) {
          wordGroups.push({ orient: sOr, isApx, nodes: [{ el: secEl, brk: false }] });
        } else {
          prev.nodes.push({ el: secEl, brk: hasBrk });
        }
      });

      wordGroups.forEach((grp, gIdx) => {
        const secLand = grp.orient === 'landscape';
        const sW = isA5 ? (secLand ? 11906 : 8391) : (secLand ? 16838 : 11906);
        const secContentW = sW - marLeft - marRight;
        let grpXml = '';
        grp.nodes.forEach((item, nIdx) => {
          if (nIdx > 0 && item.brk) grpXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
          grpXml += convertChildren(item.el, secContentW, baseFmt, { jc: '', inTable: false });
        });
        if (!grpXml) grpXml = '<w:p/>';
        bodyXml += grpXml;
        const grpSectPr = buildSectPrXml(secLand, gIdx === 0, grp.isApx, gIdx > 0);
        if (gIdx < wordGroups.length - 1) {
          bodyXml += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${grpSectPr}</w:pPr></w:p>`;
        } else {
          sectPr = grpSectPr;
        }
      });
    } else {
      const rootEl = doc.querySelector('.WordSection1, .Section1, .page') || doc.body;
      bodyXml = rootEl ? convertChildren(rootEl, contentW, baseFmt, { jc: '', inTable: false }) : '';
      if (!bodyXml) bodyXml = '<w:p/>';
    }

    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
      + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
      + ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
      + ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
      + ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
      + `<w:body>${bodyXml}${sectPr}</w:body></w:document>`;

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Default Extension="png" ContentType="image/png"/>'
      + '<Default Extension="jpg" ContentType="image/jpeg"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
      + '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
      + '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
      + '<Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
      + '</Types>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
      + '</Relationships>';

    const extraMediaRels = mediaList.map((m) =>
      `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.target}"/>`
    ).join('');
    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>'
      + '<Relationship Id="rIdHdr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>'
      + '<Relationship Id="rIdHdr2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/>'
      + extraMediaRels
      + '</Relationships>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:docDefaults>'
      + `<w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:color w:val="000000"/><w:sz w:val="${defaultSz}"/><w:szCs w:val="${defaultSz}"/></w:rPr></w:rPrDefault>`
      + '<w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>'
      + '</w:docDefaults>'
      + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>'
      + '</w:styles>';

    const settingsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/>'
      + '</w:settings>';

    const hdr1Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr></w:p></w:hdr>';

    const hdr2Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:p><w:pPr><w:pStyle w:val="Header"/><w:jc w:val="center"/></w:pPr>'
      + '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>'
      + '<w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>'
      + '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
      + '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr><w:t>2</w:t></w:r>'
      + '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>';

    const zipEntries = [
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rootRels },
      { name: 'word/_rels/document.xml.rels', data: docRels },
      { name: 'word/styles.xml', data: stylesXml },
      { name: 'word/settings.xml', data: settingsXml },
      { name: 'word/header1.xml', data: hdr1Xml },
      { name: 'word/header2.xml', data: hdr2Xml },
      { name: 'word/document.xml', data: documentXml },
      ...mediaList.map((m) => ({ name: m.name, data: m.bytes })),
    ];
    return buildZipBlob(zipEntries);
  }

  function downloadHtmlAsDocx(htmlStr, fileName, opts) {
    const cleanName = String(fileName || 'VanBan_ND30').replace(/\.docx?$/i, '') + '.docx';
    const blob = htmlToDocxBlob(htmlStr, opts);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return cleanName;
  }

  // ===== XUẤT EXCEL THEO BẢN XEM IN =====
  // Ghi workbook kèm khổ A4, hướng giấy và co vừa bề ngang trang (thư viện không tự ghi pageSetup)
  function ndWriteXlsx(wb, fileName, opts) {
    const X = window.XLSX, land = !!(opts && opts.landscape);
    const cfb = X.CFB.read(new Uint8Array(X.write(wb, { bookType: 'xlsx', type: 'array' })), { type: 'array' });
    cfb.FullPaths.forEach((path, i) => {
      if (!/xl\/worksheets\/sheet\d+\.xml$/.test(path)) return;
      let x = new TextDecoder().decode(new Uint8Array(cfb.FileIndex[i].content));
      if (/<pageSetup\b/.test(x)) return;
      if (/<sheetPr[^>]*\/>/.test(x)) x = x.replace(/<sheetPr([^>]*)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>');
      else if (/<sheetPr[\s>]/.test(x)) x = x.replace('</sheetPr>', '<pageSetUpPr fitToPage="1"/></sheetPr>');
      else x = x.replace(/<worksheet[^>]*>/, '$&<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
      const setup = `<pageSetup paperSize="9" orientation="${land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>`;
      if (/<pageMargins[^>]*\/>/.test(x)) x = x.replace(/<pageMargins[^>]*\/>/, '$&' + setup);
      else x = x.replace('</worksheet>', '<pageMargins left="0.5" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' + setup + '</worksheet>');
      const bytes = new TextEncoder().encode(x);
      cfb.FileIndex[i].content = bytes;
      cfb.FileIndex[i].size = bytes.length;
    });
    const out = X.CFB.write(cfb, { fileType: 'zip', type: 'array' });
    const url = URL.createObjectURL(new Blob([new Uint8Array(out)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // Chuyển HTML của bản xem in thành 1 sheet: tiêu đề, đoạn văn, bảng kẻ viền, chữ ký
  function ndHtmlToSheet(htmlStr) {
    const X = window.XLSX;
    const doc = new DOMParser().parseFromString(String(htmlStr || ''), 'text/html');
    let css = '';
    doc.querySelectorAll('style').forEach((s) => { css += s.textContent; });
    // Gắn iframe ẩn để trình duyệt tự tính kiểu chữ, căn lề y như khi xem in
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed; left:-10000px; top:0; width:1000px; height:800px; visibility:hidden;';
    document.body.appendChild(fr);
    const d = fr.contentDocument;
    d.open(); d.write('<!DOCTYPE html><html><head><style>' + css + '</style></head><body></body></html>'); d.close();
    d.body.innerHTML = doc.body.innerHTML;
    d.querySelectorAll('script, .no-print, .nd-pr-bar, .nd-sec-panel, .nd-sec-badge, .mso-hdr-wrap').forEach((e) => e.remove());

    const isData = (t) => [...t.rows].some((r) => [...r.cells].some((c) => parseFloat(fr.contentWindow.getComputedStyle(c).borderLeftWidth) > 0));
    const dataTables = [...d.querySelectorAll('table')].filter(isData);
    const widest = dataTables.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width
      || Math.max(...[...b.rows].map((r) => r.cells.length)) - Math.max(...[...a.rows].map((r) => r.cells.length)))[0];
    // Lưới cột của sheet lấy theo bề rộng thật của bảng nhiều cột nhất
    let edges = [];
    if (widest) {
      const row = [...widest.rows].sort((a, b) => b.cells.length - a.cells.length)[0];
      edges = [...row.cells].map((c) => c.getBoundingClientRect().width);
    }
    if (edges.length < 2) edges = new Array(6).fill(110);
    const n = edges.length, total = edges.reduce((a, b) => a + b, 0);
    const starts = []; edges.reduce((acc, w) => { starts.push(acc); return acc + w; }, 0);
    const chars = edges.map((w) => Math.max(4, Math.round((w / total) * 90 * 10) / 10));

    const ws = {}, merges = [], heights = [];
    let row = 0;
    const style = (el) => {
      const cs = fr.contentWindow.getComputedStyle(el);
      return {
        font: { name: 'Times New Roman', sz: Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2, bold: parseInt(cs.fontWeight, 10) >= 600, italic: cs.fontStyle === 'italic' },
        alignment: { horizontal: ['center', 'right', 'justify'].includes(cs.textAlign) ? cs.textAlign : 'left', vertical: 'top', wrapText: true },
        upper: cs.textTransform === 'uppercase',
        indent: parseFloat(cs.textIndent) > 0,
      };
    };
    const put = (r, c1, c2, text, st, bordered, rowSpan) => {
      const thin = { style: 'thin', color: { rgb: '000000' } };
      const s = { font: st.font, alignment: st.alignment };
      if (bordered) s.border = { top: thin, bottom: thin, left: thin, right: thin };
      const rs = rowSpan || 1;
      for (let y = r; y < r + rs; y++) for (let x = c1; x <= c2; x++) ws[X.utils.encode_cell({ r: y, c: x })] = { t: 's', v: '', s };
      ws[X.utils.encode_cell({ r, c: c1 })].v = text;
      if (c2 > c1 || rs > 1) merges.push({ s: { r, c: c1 }, e: { r: r + rs - 1, c: c2 } });
      const wch = chars.slice(c1, c2 + 1).reduce((a, b) => a + b, 0);
      const perLine = Math.max(1, Math.floor(wch * 11 / st.font.sz));
      const lines = text.split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / perLine)), 0);
      if (rs === 1) heights[r] = Math.max(heights[r] || 0, Math.ceil(lines * st.font.sz * 1.35) + (bordered ? 4 : 2));
    };
    const textOf = (el, st) => {
      const t = el.innerText.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
      return st.upper ? t.toUpperCase() : t; // innerText của iframe ẩn chưa áp text-transform
    };
    const BLOCK = /^(DIV|P|H[1-6]|TABLE|UL|OL|LI|SECTION|HEADER|FOOTER)$/;
    const walk = (el, c1, c2) => {
      if (fr.contentWindow.getComputedStyle(el).display === 'none') return;
      if (el.tagName === 'TABLE') return table(el, c1, c2);
      if ([...el.children].some((k) => BLOCK.test(k.tagName))) { [...el.children].forEach((k) => walk(k, c1, c2)); return; }
      const st = style(el);
      let t = textOf(el, st);
      if (!t) { if (el.getBoundingClientRect().height >= 8) row++; return; }
      const mt = parseFloat(fr.contentWindow.getComputedStyle(el).marginTop) * 0.75; // chừa chỗ ký tên
      if (mt >= 30) heights[row++] = Math.round(mt);
      if (el.tagName === 'LI') t = '- ' + t;
      if (st.indent) t = '        ' + t;
      put(row++, c1, c2, t, st);
    };
    const table = (t, c1, c2) => {
      if (isData(t)) {
        const used = new Set();
        const full = c1 === 0 && c2 === n - 1;
        [...t.rows].forEach((tr, ri) => {
          let c = 0;
          [...tr.cells].forEach((td) => {
            while (used.has(ri + ':' + c)) c++;
            // bảng ít cột hơn lưới: xác định cột theo vị trí thật trên bản xem in
            const tb = t.getBoundingClientRect(), b = td.getBoundingClientRect();
            const near = (px) => starts.concat(total).reduce((best, v, i, arr) => (Math.abs(v - px) < Math.abs(arr[best] - px) ? i : best), 0);
            let a = c, z = c + td.colSpan - 1;
            if (!full || t !== widest) {
              a = c1 + near(((b.left - tb.left) / tb.width) * total);
              z = Math.max(a, c1 + near(((b.right - tb.left) / tb.width) * total) - 1);
              a = Math.min(a, c2); z = Math.min(z, c2);
            }
            const st = style(td);
            st.alignment.vertical = 'center';
            put(row + ri, a, z, textOf(td, st), st, true, td.rowSpan);
            for (let y = 0; y < td.rowSpan; y++) for (let k = 0; k < td.colSpan; k++) used.add((ri + y) + ':' + (c + k));
            c += td.colSpan;
          });
        });
        row += t.rows.length;
        return;
      }
      // Bảng bố cục (quốc hiệu, chữ ký): các ô đặt cạnh nhau, nội dung xếp dọc trong từng ô
      [...t.rows].forEach((tr) => {
        const cells = [...tr.cells].filter((td) => td.textContent.trim());
        if (!cells.length) return;
        const top = row;
        let bottom = row, a = c1;
        cells.forEach((td, i) => {
          const b = td.getBoundingClientRect(), tb = t.getBoundingClientRect();
          let z = i === cells.length - 1 ? c2 : a;
          while (z < c2 - (cells.length - 1 - i) && (starts[z] + edges[z] / 2) / total < (b.right - tb.left) / tb.width - 0.05) z++;
          row = top;
          walk(td, a, z);
          bottom = Math.max(bottom, row);
          a = z + 1;
        });
        row = bottom;
      });
    };
    [...d.body.children].forEach((el) => walk(el, 0, n - 1));
    fr.remove();

    ws['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, row - 1), c: n - 1 } });
    ws['!cols'] = chars.map((wch) => ({ wch }));
    ws['!rows'] = Array.from({ length: row }, (_, i) => ({ hpt: heights[i] || 15 }));
    ws['!merges'] = merges;
    return ws;
  }

  window.ndWriteXlsx = ndWriteXlsx;
  window.ndHtmlToSheet = ndHtmlToSheet;

  // ===== TỰ ĐỘNG NHẬN DIỆN KHỔ GIẤY (DỌC / NGANG) & CỬA SỔ XEM TRƯỚC IN THÔNG MINH (CHUẨN NĐ 30/2020/NĐ-CP) =====
  const LAYOUT_TBL_RE = /\b(nd-hdr|vb-nd-hdr|vb-kg-tbl|hdr|nd-ctr|nd-sig|sign|sign-tbl|nd-qr-tbl)\b/i;

  function ndDetectBestOrientFromDoc(doc) {
    let maxCols = 0;
    let wideTable = false;
    try {
      const tables = doc ? doc.querySelectorAll('table') : [];
      tables.forEach((tbl) => {
        const cls = String(tbl.className || '');
        if (LAYOUT_TBL_RE.test(cls)) return;
        const rows = tbl.querySelectorAll('tr');
        if (!rows.length) return;
        // Bỏ qua bảng bố cục 2 cột không viền (Quốc hiệu / chữ ký)
        const firstCells = rows[0].querySelectorAll('th, td');
        if (rows.length <= 2 && firstCells.length <= 3) {
          const hasBorderAttr = tbl.querySelector('th') || /\b(nd-tbl|tbl|vb-tbl-md|td-tbl|pm-tbl)\b/i.test(cls);
          if (!hasBorderAttr) return;
        }
        let tblMax = 0;
        const lim = Math.min(rows.length, 25);
        for (let r = 0; r < lim; r++) {
          let cSum = 0;
          rows[r].querySelectorAll('th, td').forEach((cell) => {
            cSum += Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
          });
          if (cSum > tblMax) tblMax = cSum;
        }
        if (tblMax > maxCols) maxCols = tblMax;
        if (tblMax >= 7 || cls.includes('nd-compact')) wideTable = true;
      });
    } catch (e) {}
    const orient = (wideTable || maxCols >= 7) ? 'landscape' : 'portrait';
    const reason = orient === 'landscape'
      ? (maxCols >= 7 ? `Bảng rộng ${maxCols} cột` : 'Bảng biểu dàn ngang')
      : (maxCols > 0 ? `Văn bản / bảng ${maxCols} cột` : 'Văn bản hành chính tiêu chuẩn');
    return { orient, maxCols, reason };
  }

  function ndDetectBestOrient(htmlStr) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(String(htmlStr || ''), 'text/html');
      return ndDetectBestOrientFromDoc(doc);
    } catch (e) {
      return { orient: 'portrait', maxCols: 0, reason: 'Văn bản hành chính tiêu chuẩn' };
    }
  }

  // ===== PHÂN TÁCH PHẦN / TRANG DỌC-NGANG & TÁCH PHỤ LỤC ĐÍNH KÈM CHUẨN NĐ 30/2020/NĐ-CP =====
  const APX_SKIP_TBL_RE = /\b(nd-hdr|vb-nd-hdr|vb-kg-tbl|hdr|nd-ctr|pm-ctr|nd-sig|sign|sign-tbl|nd-qr-tbl)\b/i;
  const APX_HEADING_CLS_RE = /\b(sec-h|sh|sec|nd-sec-title|nd-bb-sec|nd-week-title)\b/i;

  function ndCountTblCols(tbl) {
    let maxC = 0;
    try {
      const rows = tbl.querySelectorAll('tr');
      const lim = Math.min(rows.length, 25);
      for (let r = 0; r < lim; r++) {
        let s = 0;
        rows[r].querySelectorAll('th, td').forEach((cell) => {
          s += Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
        });
        if (s > maxC) maxC = s;
      }
    } catch (e) {}
    return maxC;
  }

  function ndIsDataTable(el) {
    if (!el || el.nodeType !== 1 || el.tagName.toUpperCase() !== 'TABLE') return false;
    const cls = String(el.className || '');
    if (APX_SKIP_TBL_RE.test(cls)) return false;
    const rows = el.querySelectorAll('tr');
    if (!rows.length) return false;
    const firstCells = rows[0].querySelectorAll('th, td');
    if (rows.length <= 2 && firstCells.length <= 3 && !el.querySelector('th') && !/\b(nd-tbl|tbl|vb-tbl-md|td-tbl|dt|data-tbl|pm-tbl)\b/i.test(cls)) {
      return false;
    }
    return true;
  }

  function ndIsHeadingEl(el) {
    if (!el || el.nodeType !== 1) return false;
    const tg = el.tagName.toUpperCase();
    const cls = String(el.className || '');
    const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 200 || /^nội dung\s*:?$/i.test(txt)) return false;
    if (tg === 'H2' || tg === 'H3' || tg === 'H4') return true;
    if (APX_HEADING_CLS_RE.test(cls)) return true;
    if ((tg === 'P' || tg === 'DIV') && /^(?:[IVX]+\.|[0-9]+\.|Điều\s+\d+|Phần\s+|Mục\s+|PHỤ LỤC)/i.test(txt) && txt.length <= 150) return true;
    return false;
  }

  function ndCleanTitleFromHeading(raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim()
      .replace(/^(?:[IVX]+\.|[0-9]+\.|Mục\s+\d+[.:]?)\s*/i, '')
      .replace(/[:.]+$/, '').trim();
  }

  function ndExtractDocMetaFromRoot(root) {
    const pick = (sel) => {
      const el = root && root.querySelector ? root.querySelector(sel) : null;
      return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
    };
    const orgUnit = ndProperOrgName(pick('.org-u, .nd-org-u')) || 'Khoa Cấp cứu - HSTC - CĐ';
    const docMain = pick('.title-main, .nd-title') || 'Văn bản';
    const docSub = pick('.title-sub-td, .nd-bb-sub-td, .title-sub, .nd-sub');
    const soRaw = pick('.so, .nd-so');
    const dtRaw = pick('.dt, .nd-date');
    const fullTxt = String((root && root.textContent) || '').slice(0, 1800);
    const mSo = soRaw ? soRaw.match(/Số\s*:\s*(.+)/i) : fullTxt.match(/Số\s*:\s*([^\n]{2,35})/i);
    const mDt = dtRaw ? dtRaw.match(/ngày\s+.+/i) : fullTxt.match(/ngày\s+[\d….\s]{1,6}tháng\s+[\d….\s]{1,6}năm\s+[\d….]{2,6}/i);
    let docLabel = docMain;
    if (/^BIÊN BẢN$/i.test(docMain)) docLabel = docSub ? ('Biên bản ' + docSub.replace(/^\(|\)$/g, '')) : 'Biên bản';
    else if (/^BÁO CÁO$/i.test(docMain)) docLabel = docSub ? ('Báo cáo ' + docSub.replace(/^\(|\)$/g, '')) : 'Báo cáo';
    else if (docMain === docMain.toUpperCase() && docMain.length > 3) docLabel = docMain.charAt(0) + docMain.slice(1).toLowerCase();
    const soClean = mSo ? mSo[1].trim().replace(/^[….\s/]+$/, '') : '';
    const soPart = soClean ? ` số ${soClean}` : '';
    const dtPart = mDt ? ` ${mDt[0].trim().replace(/\.$/, '')}` : '';
    return { orgUnit, docLabel, soPart, dtPart };
  }

  function ndBuildAppendixHeaderHtml(apxIdx, totalApx, apxName, meta) {
    const numStr = totalApx > 1 ? String(apxIdx + 1).padStart(2, '0') : '';
    const nameUp = String(apxName || 'BẢNG TỔNG HỢP SỐ LIỆU').trim().toUpperCase();
    const refLine = `(Kèm theo ${meta.docLabel}${meta.soPart}${meta.dtPart} của ${meta.orgUnit})`;
    return `<div class="nd-apx-hdr" style="text-align:center;margin:0 0 10pt 0;">
      <div class="nd-apx-title" style="font-size:14pt;font-weight:bold;text-transform:uppercase;line-height:1.3;text-align:center;">PHỤ LỤC${numStr ? ' ' + numStr : ''}</div>
      <div class="nd-apx-name" style="font-size:13.5pt;font-weight:bold;text-transform:uppercase;line-height:1.3;text-align:center;margin-top:2pt;">${xmlEsc(nameUp)}</div>
      <div class="nd-apx-ref" style="font-size:13pt;font-style:italic;line-height:1.3;text-align:center;margin-top:2pt;">${xmlEsc(refLine)}</div>
      <table class="nd-ctr" align="center" cellspacing="0" cellpadding="0" style="margin:3pt auto 6pt;border-collapse:collapse;width:auto;">
        <tr><td style="width:29%;height:1pt;font-size:1pt;border:none;">&nbsp;</td><td style="width:42%;height:1pt;font-size:1pt;border:none;border-top:0.75pt solid #000;">&nbsp;</td><td style="width:29%;height:1pt;font-size:1pt;border:none;">&nbsp;</td></tr>
      </table>
    </div>`;
  }

  function ndBuildAppendixStubHtml(apxIdx, totalApx, apxName, meta) {
    const numStr = totalApx > 1 ? (' ' + String(apxIdx + 1).padStart(2, '0')) : '';
    const kindLow = String(meta.docLabel || 'văn bản').split(' ')[0].toLowerCase() === 'biên' ? 'biên bản' : 'văn bản';
    return `<p class="nd-apx-stub" style="font-size:13pt;font-style:italic;text-indent:1.27cm;margin:4pt 0 8pt 0;text-align:justify;">(Chi tiết xem tại <b>Phụ lục${numStr}: ${xmlEsc(apxName || 'Bảng số liệu')}</b> đính kèm theo ${kindLow} này).</p>`;
  }

  function ndTransformDocForLayout(doc, mode) {
    const root = doc.querySelector('.WordSection1, .Section1, .page') || doc.body;
    if (!root) return;
    const sheets = [...root.children].filter((el) => el.classList && (el.classList.contains('a4-sheet') || el.classList.contains('pm-page')));
    if (sheets.length > 1) {
      sheets.forEach((sh) => {
        const det = ndDetectBestOrientFromDoc(sh);
        const w = doc.createElement('div');
        w.className = 'nd-sec';
        w.setAttribute('data-orient', det.orient);
        w.setAttribute('data-break', '1');
        sh.parentNode.insertBefore(w, sh);
        w.appendChild(sh);
      });
      return;
    }

    const meta = ndExtractDocMetaFromRoot(root);
    const children = [...root.childNodes].filter((n) => {
      if (n.nodeType === 3) return !!String(n.nodeValue || '').trim();
      if (n.nodeType !== 1) return false;
      const cls = n.classList;
      if (cls && (cls.contains('no-print') || cls.contains('nd-pr-bar') || cls.contains('mso-hdr-wrap'))) return false;
      return true;
    });

    // Phân nhóm các phần tử thành: văn bản (prose) và bảng số liệu (table)
    const parts = [];
    let curProse = [];
    const flushProse = () => {
      if (curProse.length) {
        parts.push({ kind: 'prose', nodes: curProse, orient: 'portrait', appendix: false });
        curProse = [];
      }
    };
    children.forEach((node) => {
      if (node.nodeType === 1 && node.classList && node.classList.contains('brk')) {
        flushProse();
        return;
      }
      if (ndIsDataTable(node)) {
        let hEl = null, hTxt = '';
        for (let k = curProse.length - 1; k >= 0; k--) {
          if (curProse[k].nodeType === 3) continue;
          if (ndIsHeadingEl(curProse[k])) {
            hEl = curProse[k];
            hTxt = ndCleanTitleFromHeading(hEl.textContent);
          }
          break;
        }
        const cols = ndCountTblCols(node);
        flushProse();
        parts.push({
          kind: 'table',
          cols,
          headingEl: hEl,
          title: hTxt || `Bảng số liệu (${cols} cột)`,
          nodes: [node],
          orient: cols >= 7 ? 'landscape' : 'portrait',
          appendix: false,
        });
      } else {
        curProse.push(node);
      }
    });
    flushProse();

    const tblParts = parts.filter((p) => p.kind === 'table');
    if (!tblParts.length) return;
    const hasWide = tblParts.some((p) => p.cols >= 7);
    tblParts.forEach((p) => {
      const target = hasWide ? (p.cols >= 7) : true;
      if (mode === 'mixed') {
        p.orient = target ? 'landscape' : 'portrait';
        if (target && p.headingEl) {
          // Chuyển tiêu đề mục đi cùng bảng sang trang ngang tránh mồ côi
          const prevP = parts[parts.indexOf(p) - 1];
          if (prevP && prevP.kind === 'prose') {
            const hi = prevP.nodes.indexOf(p.headingEl);
            if (hi >= 0) { prevP.nodes.splice(hi, 1); p.nodes.unshift(p.headingEl); }
          }
        }
      } else if (mode === 'appendix') {
        if (target) {
          p.appendix = true;
          p.orient = p.cols >= 6 ? 'landscape' : 'portrait';
        }
      }
    });

    const apxParts = parts.filter((p) => p.appendix);
    const mainFrag = doc.createDocumentFragment();

    if (mode === 'appendix' && apxParts.length) {
      const mainSec = doc.createElement('div');
      mainSec.className = 'nd-sec';
      mainSec.setAttribute('data-orient', 'portrait');
      parts.forEach((p) => {
        if (p.appendix) {
          const ai = apxParts.indexOf(p);
          const tmp = doc.createElement('div');
          tmp.innerHTML = ndBuildAppendixStubHtml(ai, apxParts.length, p.title, meta);
          while (tmp.firstChild) mainSec.appendChild(tmp.firstChild);
        } else {
          p.nodes.forEach((n) => mainSec.appendChild(n));
        }
      });
      mainFrag.appendChild(mainSec);

      apxParts.forEach((p, ai) => {
        const apxSec = doc.createElement('div');
        apxSec.className = 'nd-sec nd-apx-sec';
        apxSec.setAttribute('data-orient', p.orient);
        apxSec.setAttribute('data-appendix', '1');
        apxSec.setAttribute('data-break', '1');
        const hdrTmp = doc.createElement('div');
        hdrTmp.innerHTML = ndBuildAppendixHeaderHtml(ai, apxParts.length, p.title, meta);
        while (hdrTmp.firstChild) apxSec.appendChild(hdrTmp.firstChild);
        p.nodes.forEach((n) => apxSec.appendChild(n));
        mainFrag.appendChild(apxSec);
      });
    } else {
      parts.forEach((p) => {
        if (!p.nodes.length) return;
        const sec = doc.createElement('div');
        sec.className = 'nd-sec';
        sec.setAttribute('data-orient', p.orient);
        p.nodes.forEach((n) => sec.appendChild(n));
        mainFrag.appendChild(sec);
      });
    }

    root.innerHTML = '';
    root.appendChild(mainFrag);
  }

  function ndOpenSmartPrint(docHtml, opts) {
    const o = opts || {};
    const rawHtml = String(docHtml || '');
    const paper = o.paper === 'A5' ? 'A5' : 'A4';
    const det = ndDetectBestOrient(rawHtml);
    const reqOr = String(o.orient || 'auto');
    const initMode = (reqOr === 'mixed' || reqOr === 'appendix' || reqOr === 'appendix_manual') ? reqOr : 'uniform';
    const isAuto = !o.orient || reqOr === 'auto';
    const initOrient = initMode !== 'uniform'
      ? 'portrait'
      : (isAuto ? det.orient : (reqOr === 'landscape' ? 'landscape' : 'portrait'));
    const marginCss = o.marginCss || (paper === 'A5' ? '10mm 12.5mm 12mm 20mm' : '20mm 15mm 20mm 30mm');
    const showPageNum = o.pageNumbers !== false && paper !== 'A5';
    const initFit1 = !!o.fitOnePage;
    const titleTxt = String(o.title || 'Xem trước & In văn bản (NĐ 30)').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
    const cleanFileName = String(o.fileName || '').trim();
    const autoBaseHint = initMode === 'mixed'
      ? '📑 Hỗn hợp: Nội dung Dọc · Bảng rộng Ngang'
      : (initMode === 'appendix'
        ? '🤖 Tự động tách bảng rộng thành Phụ lục đính kèm (NĐ 30)'
        : (initMode === 'appendix_manual'
          ? '✋ Tách Phụ lục bằng tay: bấm trực tiếp mục/bảng trên tờ giấy hoặc chọn bên trên'
          : (isAuto
            ? `✨ Tự chọn: ${paper} ${initOrient === 'landscape' ? 'Ngang' : 'Dọc'} (${det.reason})`
            : `Khổ giấy: ${paper} ${initOrient === 'landscape' ? 'Ngang' : 'Dọc'}`)));

    const buildPageRuleCss = (ornt) => {
      const pgNum = showPageNum
        ? '@top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; }'
        : '';
      const firstNone = showPageNum
        ? ' @page :first { @top-center { content: none; } } @page ndPort:first { @top-center { content: none; } } @page ndLand:first { @top-center { content: none; } }'
        : '';
      return `@page { size: ${paper} ${ornt}; margin: ${marginCss}; ${pgNum} }`
        + ` @page ndPort { size: ${paper} portrait; margin: ${marginCss}; ${pgNum} }`
        + ` @page ndLand { size: ${paper} landscape; margin: ${marginCss}; ${pgNum} }`
        + firstNone;
    };

    const previewW = (ornt) => {
      if (paper === 'A5') return ornt === 'landscape' ? '210mm' : '148mm';
      return ornt === 'landscape' ? '297mm' : '210mm';
    };

    const hasCustomBar = /class="[^"]*\bno-print\b/.test(rawHtml);
    const barCss = `
      html, body, .nd-smart-sheet, .nd-smart-sheet *, .nd-sec, .nd-sec * { -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }
      .nd-smart-sheet, .nd-smart-sheet * { box-sizing: border-box; }
      .nd-pr-bar { position: sticky; top: 0; z-index: 9999; max-width: 297mm; margin: 0 auto 10px; background: linear-gradient(135deg, #1e3a8a, #0369a1); color: #fff; padding: 8px 12px; border-radius: 9px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 12.5px; box-shadow: 0 3px 10px rgba(15,23,42,.22); }
      .nd-pr-bar .nd-pr-info { display: flex; flex-direction: column; gap: 2px; min-width: 190px; flex: 1 1 240px; }
      .nd-pr-bar .nd-pr-t { font-weight: 800; font-size: 13px; }
      .nd-pr-bar .nd-pr-h { font-size: 11.4px; opacity: .94; line-height: 1.3; }
      .nd-pr-bar .nd-pr-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .nd-pr-bar .nd-ogrp { display: inline-flex; background: rgba(255,255,255,.16); border: 1px solid rgba(255,255,255,.32); border-radius: 7px; padding: 2px; gap: 2px; }
      .nd-pr-bar .nd-obtn { border: none; background: transparent; color: #e0f2fe; font-weight: 700; font-size: 12px; padding: 4px 9px; border-radius: 5px; cursor: pointer; }
      .nd-pr-bar .nd-obtn.on { background: #fff; color: #1e3a8a; font-weight: 900; box-shadow: 0 1px 3px rgba(0,0,0,.18); }
      .nd-pr-bar .nd-fbtn { border: 1px solid rgba(255,255,255,.38); background: rgba(255,255,255,.14); color: #fff; font-weight: 700; font-size: 11.8px; padding: 5px 9px; border-radius: 7px; cursor: pointer; }
      .nd-pr-bar .nd-fbtn.on { background: #10b981; border-color: #6ee7b7; color: #fff; font-weight: 900; }
      .nd-pr-bar .nd-fbtn.sec-on { background: #f97316; border-color: #fed7aa; color: #fff; font-weight: 900; }
      .nd-pr-bar .nd-pbtn { border: none; border-radius: 7px; padding: 6px 12px; font-size: 12.5px; font-weight: 800; cursor: pointer; }
      .nd-pr-bar .nd-pbtn.pr { background: #facc15; color: #0f172a; }
      .nd-pr-bar .nd-pbtn.wd { background: #fff; color: #1d4ed8; }
      /* Bảng điều khiển Dọc/Ngang từng trang & Tách Phụ lục (Tự động / Bằng tay) */
      .nd-sec-panel { max-width: 297mm; margin: 0 auto 12px; background: #fff; border: 1.5px solid #93c5fd; border-radius: 10px; padding: 10px 12px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 12.2px; color: #0f172a; box-shadow: 0 4px 14px rgba(15,23,42,.15); display: none; }
      .nd-sec-panel.open { display: block; }
      .nd-sp-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 7px; margin-bottom: 8px; }
      .nd-sp-presets { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .nd-sp-pbtn { border: 1px solid #cbd5e1; background: #f8fafc; color: #1e3a8a; border-radius: 6px; padding: 4px 9px; font-size: 11.8px; font-weight: 700; cursor: pointer; }
      .nd-sp-pbtn:hover { background: #eff6ff; border-color: #60a5fa; }
      .nd-sp-pbtn.hl { background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; }
      .nd-sp-pbtn.apx { background: #fef3c7; border-color: #f59e0b; color: #92400e; }
      .nd-sp-pbtn.man { background: #ffedd5; border-color: #ea580c; color: #9a3412; }
      .nd-sp-pbtn.act { box-shadow: 0 0 0 2px rgba(29,78,216,.28); font-weight: 900; }
      .nd-sp-pbtn.apx.act { background: #f59e0b; color: #fff; border-color: #d97706; }
      .nd-sp-pbtn.man.act { background: #ea580c; color: #fff; border-color: #c2410c; }
      .nd-sp-list { display: flex; flex-direction: column; gap: 6px; max-height: 270px; overflow-y: auto; padding-right: 2px; }
      .nd-sp-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 9px; }
      .nd-sp-row.is-apx { background: #fffbeb; border-color: #fcd34d; }
      .nd-sp-lbl { display: flex; align-items: center; gap: 6px; flex: 1 1 220px; min-width: 180px; font-weight: 700; color: #0f172a; }
      .nd-sp-tag { font-size: 10.5px; font-weight: 800; padding: 1.5px 6px; border-radius: 999px; background: #e0f2fe; color: #0369a1; white-space: nowrap; }
      .nd-sp-tag.wide { background: #fee2e2; color: #b91c1c; }
      .nd-sp-tag.apx { background: #fde68a; color: #92400e; }
      .nd-sp-ctrl { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .nd-sp-ctrl select, .nd-sp-ctrl input[type="text"] { border: 1px solid #cbd5e1; border-radius: 6px; padding: 3px 7px; font-size: 11.8px; background: #fff; color: #0f172a; }
      .nd-sp-ctrl label { display: inline-flex; align-items: center; gap: 4px; font-size: 11.6px; font-weight: 700; color: #334155; cursor: pointer; }
      /* Khu vực Tách Phụ lục bằng tay */
      .nd-man-box { background: #fff7ed; border: 1.5px solid #fdba74; border-radius: 9px; padding: 8px 10px; margin-bottom: 8px; display: none; flex-direction: column; gap: 7px; }
      .nd-man-box.open { display: flex; }
      .nd-man-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11.8px; }
      .nd-man-row select, .nd-man-row input[type="text"] { border: 1px solid #fdba74; border-radius: 6px; padding: 3px 7px; font-size: 11.8px; background: #fff; color: #0f172a; max-width: 240px; }
      .nd-man-apx-list { display: flex; flex-direction: column; gap: 5px; }
      .nd-man-apx-card { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; background: #fff; border: 1px solid #fed7aa; border-radius: 7px; padding: 5px 8px; }
      .nd-man-apx-card.active-target { border-color: #ea580c; box-shadow: 0 0 0 1.5px rgba(234,88,12,.25); }
      .nd-auto-banner { background: #fef3c7; border: 1px solid #f59e0b; color: #78350f; border-radius: 7px; padding: 6px 9px; margin-bottom: 7px; font-size: 11.6px; display: none; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .nd-auto-banner.open { display: flex; }
      /* Chế độ bấm trực tiếp lên tờ giấy xem trước để tách / trả về VB chính */
      body.nd-pick-mode .nd-pickable { cursor: pointer !important; transition: outline .12s, background-color .12s; position: relative; }
      body.nd-pick-mode .nd-pickable:hover { outline: 2px dashed #ea580c !important; outline-offset: 2px; background-color: rgba(255, 237, 213, 0.55) !important; }
      body.nd-pick-mode .nd-sec[data-appendix="1"] .nd-pickable:hover { outline-color: #0284c7 !important; background-color: rgba(224, 242, 254, 0.6) !important; }
      .nd-pick-toast { position: fixed; bottom: 16px; right: 16px; z-index: 10000; background: #0f172a; color: #fff; padding: 7px 12px; border-radius: 8px; font-family: system-ui, sans-serif; font-size: 12px; font-weight: 700; box-shadow: 0 4px 14px rgba(0,0,0,.28); display: none; pointer-events: none; }
      .nd-sp-split { margin-top: 8px; padding-top: 7px; border-top: 1px dashed #cbd5e1; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11.8px; }
      .nd-sp-split select { border: 1px solid #cbd5e1; border-radius: 6px; padding: 3px 7px; font-size: 11.8px; max-width: 340px; }
      .nd-sp-apxbar { margin-top: 8px; padding: 7px 10px; border-radius: 8px; background: #fffbeb; border: 1px solid #f59e0b; display: none; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .nd-sp-apxbar.show { display: flex; }
      .nd-sp-apxbar button { border: none; border-radius: 6px; padding: 5px 10px; font-size: 11.8px; font-weight: 800; cursor: pointer; }
      /* Khung giấy xem trước từng phần — luôn giữ đúng bề rộng vật lý chuẩn NĐ 30 (210mm/297mm), thu phóng đều cả trang trên màn hình nhỏ */
      body.nd-smart-host { background: #cbd5e1 !important; padding: 10px !important; margin: 0 !important; overflow-x: auto; }
      .nd-smart-sheet { width: ${previewW(initOrient)}; margin: 0 auto 16px; background: #fff; padding: ${marginCss}; box-shadow: 0 3px 16px rgba(15,23,42,.22); border-radius: 3px; }
      .nd-smart-sheet.is-wrap-only { padding: 0; background: transparent; box-shadow: none; width: auto !important; }
      .nd-smart-sheet.has-nd-secs { padding: 0 !important; background: transparent !important; box-shadow: none !important; width: auto !important; }
      .nd-smart-sheet.has-nd-secs > .page, .nd-smart-sheet.has-nd-secs > .WordSection1 { padding: 0 !important; background: transparent !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
      .nd-sec { position: relative; margin: 0 auto 16px; background: #fff; padding: ${marginCss}; box-shadow: 0 3px 16px rgba(15,23,42,.22); border-radius: 3px; max-width: none !important; }
      .nd-sec[data-orient="portrait"] { width: ${previewW('portrait')}; page: ndPort; }
      .nd-sec[data-orient="landscape"] { width: ${previewW('landscape')}; page: ndLand; }
      .nd-sec.nd-sec-inner-sheet { padding: 0; background: transparent; box-shadow: none; }
      .nd-sec-badge { max-width: none; margin: 0 auto 5px; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #1e293b; color: #f8fafc; font-family: system-ui, sans-serif; font-size: 11.4px; font-weight: 700; }
      .nd-sec-badge.is-apx { background: #b45309; color: #fffbeb; }
      .nd-sec-badge[data-orient="portrait"] { width: ${previewW('portrait')}; }
      .nd-sec-badge[data-orient="landscape"] { width: ${previewW('landscape')}; }
      .nd-smart-sheet img, .nd-smart-sheet svg, .nd-smart-sheet canvas { max-width: 100%; height: auto; }
      table.nd-fit-tbl { width: 100% !important; max-width: 100% !important; border-collapse: collapse; }
      table.nd-fit-tbl.nd-fit-auto-layout { table-layout: auto !important; }
      table.nd-fit-tbl th, table.nd-fit-tbl td { white-space: normal !important; word-break: break-word; overflow-wrap: break-word; }
      table.nd-fit-tbl.nd-fit-break-all th, table.nd-fit-tbl.nd-fit-break-all td { overflow-wrap: anywhere; }
      table.nd-fit-tbl.nd-fit-auto-layout col { width: auto !important; }
      table.nd-fit-tbl.nd-fit-tight th, table.nd-fit-tbl.nd-fit-tight td { padding: 1.8pt 2.2pt !important; line-height: 1.2 !important; }
      select.nd-tblsz-sel { border: 1px solid rgba(255,255,255,.42); background: rgba(255,255,255,.16); color: #fff; font-weight: 800; font-size: 11.8px; padding: 4.5px 7px; border-radius: 7px; cursor: pointer; }
      select.nd-tblsz-sel option { color: #0f172a; background: #fff; }
      table.nd-fit-hdr { width: 100% !important; max-width: 100% !important; }
      table.nd-fit-hdr .nd-org-u, table.nd-fit-hdr .org-u, table.nd-fit-hdr .org-p { white-space: normal !important; }
      table.nd-fit-sig { width: 100% !important; max-width: 100% !important; page-break-inside: avoid; break-inside: avoid; }
      table.nd-fit-sig td { white-space: normal !important; word-break: break-word; }
      .nd-sec[data-orient="landscape"] .qr-grid, body.nd-orient-landscape .qr-grid { grid-template-columns: repeat(3, 1fr) !important; }
      .nd-sec[data-orient="portrait"] .qr-grid, body.nd-orient-portrait .qr-grid { grid-template-columns: repeat(2, 1fr) !important; }
      body.nd-smart-host .pm-page { width: ${previewW(initOrient)}; max-width: none !important; margin: 0 auto 14px; background: #fff; padding: ${marginCss}; box-shadow: 0 3px 16px rgba(15,23,42,.22); border-radius: 3px; }
      .nd-sec[data-orient="portrait"] .pm-head-nd, body.nd-orient-portrait .pm-head-nd { flex-wrap: wrap !important; row-gap: 2.5mm; }
      .nd-sec[data-orient="portrait"] .pm-head-nd .pm-nd-l, body.nd-orient-portrait .pm-head-nd .pm-nd-l { order: 1; width: 43% !important; }
      .nd-sec[data-orient="portrait"] .pm-head-nd .pm-nd-r, body.nd-orient-portrait .pm-head-nd .pm-nd-r { order: 2; width: 55% !important; }
      .nd-sec[data-orient="portrait"] .pm-head-nd .pm-title, body.nd-orient-portrait .pm-head-nd .pm-title { order: 3; flex: 0 0 100% !important; width: 100% !important; margin-top: 1mm; }
      .nd-sec[data-orient="portrait"] .pm-head-nd .pm-nd-l .org-p, .nd-sec[data-orient="portrait"] table.pm-ctr td.org-u, body.nd-orient-portrait .pm-head-nd .pm-nd-l .org-p, body.nd-orient-portrait table.pm-ctr td.org-u { white-space: normal !important; }
      .nd-sec[data-orient="portrait"] .pm-legend-grid, body.nd-orient-portrait .pm-legend-grid { grid-template-columns: repeat(3, 1fr) !important; }
      .nd-sec[data-orient="portrait"] .pm-sign, body.nd-orient-portrait .pm-sign { gap: 2mm; }
      .nd-sec[data-orient="portrait"] .pm-sign > div, body.nd-orient-portrait .pm-sign > div { min-width: 0 !important; flex: 1 1 0; font-size: 8pt !important; }
      ${hasCustomBar ? '.no-print { display: none !important; }' : ''}
      @media print {
        .nd-pr-bar, .nd-sec-panel, .nd-sec-badge, .nd-pick-toast, .no-print { display: none !important; }
        body.nd-pick-mode .nd-pickable, body.nd-pick-mode .nd-pickable:hover { outline: none !important; background-color: transparent !important; }
        body.nd-smart-host { background: #fff !important; padding: 0 !important; margin: 0 !important; }
        .nd-smart-sheet, .page, .a4-sheet, body.nd-smart-host .pm-page, .nd-sec { width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; border-radius: 0 !important; zoom: 1 !important; transform: none !important; }
        .nd-sec[data-break="1"], .nd-sec[data-appendix="1"] { break-before: page; page-break-before: always; }
        body.nd-print-only-main .nd-sec[data-appendix="1"] { display: none !important; }
        body.nd-print-only-appendix .nd-sec:not([data-appendix="1"]) { display: none !important; }
        body.nd-print-only-appendix .nd-sec.nd-apx-first-print { break-before: auto !important; page-break-before: auto !important; }
      }
    `;

    const bodyMatch = rawHtml.match(/<body([^>]*)>([\s\S]*)<\/body>/i);
    const hasInnerPage = /class="[^"]*\b(page|a4-sheet|pm-page)\b/.test(rawHtml);
    const barHtml = `<div class="nd-pr-bar" id="ndPrBar">
      <div class="nd-pr-info">
        <div class="nd-pr-t">🖨️ ${titleTxt}</div>
        <div class="nd-pr-h" id="ndPrHint">${autoBaseHint}</div>
      </div>
      <div class="nd-pr-acts">
        <div class="nd-ogrp" role="group" aria-label="Hướng giấy chung">
          <button type="button" class="nd-obtn${initMode === 'uniform' && initOrient === 'portrait' ? ' on' : ''}" id="ndBtnPort">📄 ${paper} Dọc</button>
          <button type="button" class="nd-obtn${initMode === 'uniform' && initOrient === 'landscape' ? ' on' : ''}" id="ndBtnLand">📄 ${paper} Ngang</button>
        </div>
        <button type="button" class="nd-fbtn${initMode !== 'uniform' ? ' sec-on' : ''}" id="ndBtnSecPanel" title="Chọn từng trang Dọc/Ngang hoặc tách Phụ lục (Tự động / Bằng tay)">📑 Từng trang &amp; Phụ lục</button>
        <select id="ndTblFontSel" class="nd-tblsz-sel" title="Chọn cỡ chữ bảng so với chữ văn bản (In &amp; Word .docx)">
          <option value="match">🔤 Bảng: Bằng chữ (13pt)</option>
          <option value="auto">✨ Bảng: Theo mẫu gốc</option>
          <option value="13">🔤 Bảng: 13pt</option>
          <option value="12">🔤 Bảng: 12pt</option>
          <option value="11">🔤 Bảng: 11pt</option>
          <option value="10">🔤 Bảng: 10pt</option>
          <option value="9">🔤 Bảng: 9pt</option>
        </select>
        <button type="button" class="nd-fbtn on" id="ndBtnViewScale" title="Thu phóng đều cả trang A4 vừa khung màn hình điện thoại/máy tính (không làm thay đổi cỡ chữ khi in)">📱 Vừa màn hình</button>
        <button type="button" class="nd-fbtn${initFit1 ? ' on' : ''}" id="ndBtnFit1" title="Tự co vừa gọn trong 1 trang giấy khi cần">📐 Vừa 1 trang</button>
        ${cleanFileName ? `<button type="button" class="nd-pbtn wd" id="ndBtnDocx">📝 Tải Word (.docx)</button>` : ''}
        <button type="button" class="nd-pbtn pr" id="ndBtnDoPrint">🖨️ In ngay / Lưu PDF</button>
      </div>
    </div>
    <div class="nd-sec-panel${initMode !== 'uniform' ? ' open' : ''}" id="ndSecPanel">
      <div class="nd-sp-head">
        <b style="color:#1e3a8a;">📑 Phân trang Dọc / Ngang &amp; Tách Phụ lục đính kèm (Chuẩn NĐ 30/2020/NĐ-CP)</b>
        <div class="nd-sp-presets">
          <button type="button" class="nd-sp-pbtn" id="ndPrePort">📄 Tất cả Dọc</button>
          <button type="button" class="nd-sp-pbtn" id="ndPreLand">📄 Tất cả Ngang</button>
          <button type="button" class="nd-sp-pbtn hl" id="ndPreMixed">✨ Hỗn hợp (Dọc/Ngang)</button>
          <button type="button" class="nd-sp-pbtn apx" id="ndPreApxAuto" title="Hệ thống tự nhận diện bảng rộng và tách thành Phụ lục đính kèm chuẩn NĐ 30">🤖 Tự động tách Phụ lục</button>
          <button type="button" class="nd-sp-pbtn man" id="ndPreApxManual" title="Tự chọn bất kỳ mục, đoạn văn hoặc bảng nào để đưa vào Phụ lục 01, 02...">✋ Tách Phụ lục bằng tay</button>
        </div>
      </div>
      <div class="nd-auto-banner" id="ndAutoApxBanner">
        <span>🤖 <b>Chế độ Tự động tách Phụ lục:</b> Hệ thống đã tự nhận diện bảng số liệu và tách thành Phụ lục chuẩn NĐ 30. Bạn có thể tích thêm/bớt bên dưới hoặc chuyển sang <b>✋ Tách bằng tay</b> để tự chọn từng đoạn/mục.</span>
        <button type="button" class="nd-sp-pbtn man" id="ndAutoToManualBtn">✋ Chỉnh tiếp bằng tay</button>
      </div>
      <div class="nd-man-box" id="ndManBox">
        <div class="nd-man-row" style="justify-content:space-between;">
          <div class="nd-man-row">
            <b style="color:#9a3412;">✋ Tách bằng tay vào:</b>
            <select id="ndManTarget" title="Chọn Phụ lục đích khi bấm chọn trên tờ giấy hoặc theo khoảng"></select>
            <button type="button" class="nd-sp-pbtn man" id="ndManAddApx">➕ Tạo Phụ lục mới</button>
            <button type="button" class="nd-sp-pbtn" id="ndManClearAll">↺ Trả hết về VB chính</button>
          </div>
          <label style="display:inline-flex;align-items:center;gap:4px;font-weight:800;color:#9a3412;cursor:pointer;">
            <input type="checkbox" id="ndManDirectChk" checked> 👆 Bấm trực tiếp mục/bảng trên tờ giấy để tách hoặc trả về
          </label>
        </div>
        <div class="nd-man-row" id="ndManRangeRow">
          <b>📌 Tách nhanh theo khoảng:</b>
          <span>Từ</span><select id="ndManFrom"></select>
          <span>→ Đến</span><select id="ndManTo"></select>
          <button type="button" class="nd-sp-pbtn apx" id="ndManRangeBtn">📎 Đưa khoảng này sang Phụ lục</button>
        </div>
        <div class="nd-man-apx-list" id="ndManApxCards"></div>
      </div>
      <div class="nd-sp-list" id="ndSecList"></div>
      <div class="nd-sp-split" id="ndSplitBar" style="display:none;">
        <b>✂️ Ngắt thêm trang riêng tại mục:</b>
        <select id="ndSplitSel"></select>
        <button type="button" class="nd-sp-pbtn hl" id="ndSplitAddBtn">➕ Tách thành phần mới</button>
        <button type="button" class="nd-sp-pbtn" id="ndSplitResetBtn" style="display:none;">↺ Bỏ ngắt trang thủ công</button>
      </div>
      <div class="nd-sp-apxbar" id="ndApxBar">
        <div style="font-size:11.6px;color:#78350f;"><b>📎 Đang có Phụ lục đính kèm:</b> Nút trên thanh xanh in/tải <b>gộp chung</b> (đúng khổ Dọc/Ngang từng phần); hoặc chọn tách riêng 2 bản:</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" id="ndPrintMainBtn" style="background:#1e3a8a;color:#fff;">🖨️ In Văn bản chính</button>
          ${cleanFileName ? '<button type="button" id="ndDocxMainBtn" style="background:#2563eb;color:#fff;">📝 Word VB chính</button>' : ''}
          <button type="button" id="ndPrintApxBtn" style="background:#b45309;color:#fff;">🖨️ In Phụ lục riêng</button>
          ${cleanFileName ? '<button type="button" id="ndDocxApxBtn" style="background:#d97706;color:#fff;">📝 Word Phụ lục</button>' : ''}
        </div>
      </div>
    </div>
    <div class="nd-pick-toast" id="ndPickToast"></div>`;

    const safeJs = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
    const marginLabel = marginCss === '20mm 15mm 20mm 30mm'
      ? 'Chuẩn NĐ 30 (Lề 20/15/20/30mm)'
      : ('Lề giấy: ' + marginCss);

    const ctrlScript = `<script>
      (function(){
        var curOrient = ${safeJs(initOrient)};
        var initMode = ${safeJs(initMode)};
        var paper = ${safeJs(paper)};
        var marginCss = ${safeJs(marginCss)};
        var marginLbl = ${safeJs(marginLabel)};
        var baseHint = ${safeJs(autoBaseHint)};
        var showPg = ${safeJs(showPageNum)};
        var fitOnePage = ${safeJs(initFit1)};
        var fitViewport = true;
        var tblFontMode = 'match';
        var baseFileName = ${safeJs(cleanFileName || 'VanBan_ND30')};

        var HDR_RE = /\\b(nd-hdr|vb-nd-hdr|hdr)\\b/i;
        var SIG_RE = /\\b(nd-sig|sign|sign-tbl)\\b/i;
        var SKIP_TBL_RE = /\\b(nd-hdr|vb-nd-hdr|vb-kg-tbl|hdr|nd-ctr|pm-ctr|nd-sig|sign|sign-tbl|nd-qr-tbl)\\b/i;
        var HEAD_CLS_RE = /\\b(sec-h|sh|sec|nd-sec-title|nd-bb-sec|nd-week-title)\\b/i;
        var LOCK_TOP_RE = /\\b(nd-hdr|vb-nd-hdr|hdr|title-main|nd-title|title-sub|nd-sub|title-gap|nd-bb-gap)\\b/i;

        function escH(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];}); }
        function dimsMm(ornt){
          if (paper === 'A5') return ornt === 'landscape' ? { w: 210, h: 148 } : { w: 148, h: 210 };
          return ornt === 'landscape' ? { w: 297, h: 210 } : { w: 210, h: 297 };
        }
        function parseMarginsMm(css){
          var p = String(css || '').trim().split(/\\s+/).map(function(s){
            var m = String(s).match(/^([\\d.]+)(mm|cm)?$/i);
            if (!m) return 20;
            return (m[2] && m[2].toLowerCase() === 'cm') ? parseFloat(m[1]) * 10 : parseFloat(m[1]);
          });
          if (p.length === 1) return { t: p[0], r: p[0], b: p[0], l: p[0] };
          if (p.length === 2) return { t: p[0], r: p[1], b: p[0], l: p[1] };
          if (p.length === 3) return { t: p[0], r: p[1], b: p[2], l: p[1] };
          return { t: p[0] || 20, r: p[1] || 15, b: p[2] || 20, l: p[3] || 30 };
        }
        function mmToPx(mm){ return mm * (96 / 25.4); }
        function countCols(tbl){
          if (!tbl || !tbl.querySelectorAll) return 0;
          var maxC = 0, rows = tbl.querySelectorAll('tr');
          for (var r = 0; r < Math.min(rows.length, 25); r++) {
            var s = 0;
            rows[r].querySelectorAll('th,td').forEach(function(c){ s += Math.max(1, parseInt(c.getAttribute('colspan') || '1', 10) || 1); });
            if (s > maxC) maxC = s;
          }
          return maxC;
        }
        function isDataTbl(el){
          if (!el || el.nodeType !== 1 || el.tagName.toUpperCase() !== 'TABLE') return false;
          var cls = String(el.className || '');
          if (SKIP_TBL_RE.test(cls)) return false;
          var rows = el.querySelectorAll('tr');
          if (!rows.length) return false;
          var fc = rows[0].querySelectorAll('th,td');
          if (rows.length <= 2 && fc.length <= 3 && !el.querySelector('th') && !/\\b(nd-tbl|tbl|vb-tbl-md|td-tbl|dt|data-tbl|pm-tbl)\\b/i.test(cls)) return false;
          return true;
        }
        function isHeadEl(el){
          if (!el || el.nodeType !== 1) return false;
          var tg = el.tagName.toUpperCase(), cls = String(el.className || '');
          var txt = String(el.textContent || '').replace(/\\s+/g, ' ').trim();
          if (!txt || txt.length > 200 || /^nội dung\\s*:?$/i.test(txt)) return false;
          if (tg === 'H2' || tg === 'H3' || tg === 'H4' || HEAD_CLS_RE.test(cls)) return true;
          if ((tg === 'P' || tg === 'DIV') && /^(?:[IVX]+\\.|[0-9]+\\.|Điều\\s+\\d+|Phần\\s+|Mục\\s+|PHỤ LỤC)/i.test(txt) && txt.length <= 150) return true;
          return false;
        }
        function cleanTitle(raw){
          return String(raw || '').replace(/\\s+/g, ' ').trim().replace(/^(?:[IVX]+\\.|[0-9]+\\.|Mục\\s+\\d+[.:]?)\\s*/i, '').replace(/[:.]+$/, '').trim();
        }
        function isLockedTopNode(node, idx){
          if (multiSheetMode) return idx === 0;
          if (!node || node.nodeType !== 1) return false;
          var cls = String(node.className || '');
          if (LOCK_TOP_RE.test(cls)) return true;
          if (idx <= 4 && node.tagName.toUpperCase() === 'TABLE' && /\\bnd-ctr\\b/i.test(cls)) return true;
          return false;
        }
        function labelOfOrigNode(node, idx){
          if (multiSheetMode) {
            var tSh = String((node.querySelector('h1, .mgr-name, .doc-title, .title-main') || node).textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 48);
            return 'Trang ' + (idx + 1) + (tSh ? (': ' + tSh) : '');
          }
          if (isDataTbl(node)) {
            var c = countCols(node);
            var rCnt = node.querySelectorAll('tr').length;
            return '📊 Bảng số liệu (' + c + ' cột · ' + rCnt + ' dòng)';
          }
          if (node.nodeType === 1 && SIG_RE.test(String(node.className || ''))) return '✍️ Khối chữ ký';
          var txt = String(node.textContent || '').replace(/\\s+/g, ' ').trim();
          if (isHeadEl(node)) return '📌 ' + txt.slice(0, 62);
          return (txt ? txt.slice(0, 64) : ('Khối #' + (idx + 1)));
        }

        var toastTimer = null;
        function flashToast(msg){
          var t = document.getElementById('ndPickToast'); if (!t) return;
          t.textContent = msg; t.style.display = 'block';
          clearTimeout(toastTimer);
          toastTimer = setTimeout(function(){ t.style.display = 'none'; }, 2400);
        }

        var smartSheet = document.getElementById('ndSmartSheet');
        var contentHost = (smartSheet && (smartSheet.querySelector('.WordSection1, .Section1, .page') || smartSheet)) || document.body;
        var origNodes = [];
        var multiSheetMode = false;
        var docMeta = { orgUnit: 'Khoa Cấp cứu - HSTC - CĐ', docLabel: 'Văn bản', soPart: '', dtPart: '' };
        var customBreakIdxSet = {};
        var partsState = [];

        // Trạng thái Tách Phụ lục: 'off' | 'auto' | 'manual'
        var apxMode = 'off';
        var directPickOn = true;
        var manualApxSeq = 1;
        var manualApxDefs = [{ id: 'apx_1', title: 'BẢNG SỐ LIỆU ĐÍNH KÈM', orient: 'landscape' }];
        var manualTargetApxId = 'apx_1';
        var manualAssign = {}; // { [origNodeIdx]: apxId }

        function extractMeta(host){
          function pick(sel){ var el = host.querySelector(sel); return el ? String(el.textContent || '').replace(/\\s+/g, ' ').trim() : ''; }
          var orgUnit = (window.opener && typeof window.opener.ndProperOrgName === 'function' ? window.opener.ndProperOrgName(pick('.org-u, .nd-org-u')) : pick('.org-u, .nd-org-u')) || 'Khoa Cấp cứu - HSTC - CĐ';
          var docMain = pick('.title-main, .nd-title') || 'Văn bản';
          var docSub = pick('.title-sub-td, .nd-bb-sub-td, .title-sub, .nd-sub');
          var soRaw = pick('.so, .nd-so'), dtRaw = pick('.dt, .nd-date');
          var fullTxt = String(host.textContent || '').slice(0, 1800);
          var mSo = soRaw ? soRaw.match(/Số\\s*:\\s*(.+)/i) : fullTxt.match(/Số\\s*:\\s*([^\\n]{2,35})/i);
          var mDt = dtRaw ? dtRaw.match(/ngày\\s+.+/i) : fullTxt.match(/ngày\\s+[\\d….\\s]{1,6}tháng\\s+[\\d….\\s]{1,6}năm\\s+[\\d….]{2,6}/i);
          var docLabel = docMain;
          if (/^BIÊN BẢN$/i.test(docMain)) docLabel = docSub ? ('Biên bản ' + docSub.replace(/^\\(|\\)$/g, '')) : 'Biên bản';
          else if (/^BÁO CÁO$/i.test(docMain)) docLabel = docSub ? ('Báo cáo ' + docSub.replace(/^\\(|\\)$/g, '')) : 'Báo cáo';
          else if (docMain === docMain.toUpperCase() && docMain.length > 3) docLabel = docMain.charAt(0) + docMain.slice(1).toLowerCase();
          var soClean = mSo ? mSo[1].trim().replace(/^[….\\s/]+$/, '') : '';
          docMeta = {
            orgUnit: orgUnit,
            docLabel: docLabel,
            soPart: soClean ? (' số ' + soClean) : '',
            dtPart: mDt ? (' ' + mDt[0].trim().replace(/\\.$/, '')) : ''
          };
        }

        function captureOriginalNodes(){
          extractMeta(contentHost);
          var directSheets = Array.prototype.slice.call(contentHost.children).filter(function(el){
            return el.classList && (el.classList.contains('a4-sheet') || el.classList.contains('pm-page'));
          });
          if (directSheets.length > 1) {
            multiSheetMode = true;
            origNodes = directSheets;
          } else {
            multiSheetMode = false;
            origNodes = Array.prototype.slice.call(contentHost.childNodes).filter(function(n){
              if (n.nodeType === 3) return !!String(n.nodeValue || '').trim();
              if (n.nodeType !== 1) return false;
              var cls = n.classList;
              if (cls && (cls.contains('no-print') || cls.contains('nd-pr-bar') || cls.contains('mso-hdr-wrap'))) return false;
              return true;
            });
          }
        }

        function buildPartsFromOrig(preserveCfg){
          var prevMap = {};
          if (preserveCfg) partsState.forEach(function(p){ prevMap[p.key] = p; });
          var next = [];
          if (multiSheetMode) {
            origNodes.forEach(function(sh, idx){
              var txt = String((sh.querySelector('h1, .mgr-name, .doc-title, .title-main') || sh).textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 48);
              var key = 'sh_' + idx;
              var old = prevMap[key];
              next.push({
                key: key, kind: 'sheet', title: 'Trang ' + (idx + 1) + (txt ? ': ' + txt : ''),
                cols: 0, orient: old ? old.orient : curOrient, pageBreak: idx > 0,
                appendix: old ? old.appendix : false, apxTitle: old ? old.apxTitle : (txt || ('Trang ' + (idx + 1))),
                canAppendix: idx > 0, nodes: [sh], headingEl: null
              });
            });
            partsState = next;
            return;
          }

          var curProse = [], proseIdx = 0, tblIdx = 0;
          function flushProse(forcedTitle, forcedBrk){
            if (!curProse.length) return;
            proseIdx++;
            var key = 'pr_' + proseIdx;
            var old = prevMap[key];
            var lbl = forcedTitle || (proseIdx === 1 ? 'Mở đầu & Nội dung chính' : ('Phần nội dung ' + proseIdx));
            if (!forcedTitle && proseIdx > 1) {
              for (var i = 0; i < curProse.length; i++) {
                if (curProse[i].nodeType === 1) {
                  var t0 = String(curProse[i].textContent || '').replace(/\\s+/g, ' ').trim();
                  if (t0) { lbl = t0.slice(0, 56); break; }
                }
              }
            }
            next.push({
              key: key, kind: 'prose', title: lbl, cols: 0,
              orient: old ? old.orient : curOrient,
              pageBreak: old ? old.pageBreak : !!forcedBrk,
              appendix: old ? old.appendix : false,
              apxTitle: old ? old.apxTitle : cleanTitle(lbl),
              canAppendix: proseIdx > 1,
              nodes: curProse.slice(), headingEl: null
            });
            curProse = [];
          }

          var nextProseBrk = false;
          origNodes.forEach(function(node, nIdx){
            if (node.nodeType === 1 && node.classList && node.classList.contains('brk')) {
              flushProse(null, nextProseBrk);
              nextProseBrk = true;
              return;
            }
            if (customBreakIdxSet[nIdx] && curProse.length) {
              flushProse(null, nextProseBrk);
              nextProseBrk = true;
            }
            if (isDataTbl(node)) {
              var hEl = null, hTxt = '';
              for (var k = curProse.length - 1; k >= 0; k--) {
                if (curProse[k].nodeType === 3) continue;
                if (isHeadEl(curProse[k])) { hEl = curProse[k]; hTxt = cleanTitle(hEl.textContent); }
                break;
              }
              var cols = countCols(node);
              flushProse(null, nextProseBrk);
              nextProseBrk = false;
              tblIdx++;
              var key = 'tb_' + tblIdx;
              var old = prevMap[key];
              var defTitle = hTxt || ('Bảng số liệu ' + tblIdx);
              next.push({
                key: key, kind: 'table', title: defTitle, cols: cols,
                orient: old ? old.orient : curOrient,
                pageBreak: old ? old.pageBreak : false,
                appendix: old ? old.appendix : false,
                apxTitle: old ? old.apxTitle : defTitle,
                canAppendix: true, nodes: [node], headingEl: hEl
              });
            } else {
              curProse.push(node);
            }
          });
          flushProse(null, nextProseBrk);
          partsState = next;
        }

        function ensureManualDef(id){
          var f = manualApxDefs.find(function(x){ return x.id === id; });
          if (f) return f;
          if (!manualApxDefs.length) {
            manualApxSeq++;
            manualApxDefs.push({ id: 'apx_' + manualApxSeq, title: 'PHỤ LỤC ĐÍNH KÈM', orient: 'landscape' });
          }
          manualTargetApxId = manualApxDefs[0].id;
          return manualApxDefs[0];
        }

        function importAutoToManual(){
          var autoApx = partsState.filter(function(p){ return p.appendix; });
          if (!autoApx.length) return;
          manualApxDefs = [];
          manualAssign = {};
          autoApx.forEach(function(p, i){
            var aid = 'apx_' + (i + 1);
            manualApxSeq = Math.max(manualApxSeq, i + 1);
            manualApxDefs.push({ id: aid, title: p.apxTitle || p.title || ('PHỤ LỤC ' + (i + 1)), orient: p.orient || 'landscape' });
            p.nodes.forEach(function(nd){
              var oi = origNodes.indexOf(nd);
              if (oi >= 0) manualAssign[oi] = aid;
            });
          });
          manualTargetApxId = manualApxDefs[0].id;
        }

        function applyPreset(mode){
          var tbls = partsState.filter(function(p){ return p.kind === 'table'; });
          var hasWide = tbls.some(function(p){ return p.cols >= 7; });
          if (mode === 'portrait' || mode === 'landscape') {
            apxMode = 'off';
            curOrient = mode;
            partsState.forEach(function(p, idx){ p.orient = mode; p.appendix = false; p.pageBreak = multiSheetMode ? (idx > 0) : false; });
          } else if (mode === 'mixed') {
            apxMode = 'off';
            curOrient = 'portrait';
            partsState.forEach(function(p){
              p.appendix = false;
              if (p.kind === 'table') {
                var makeLand = hasWide ? (p.cols >= 7) : (p.cols >= 5 || tbls.length === 1);
                p.orient = makeLand ? 'landscape' : 'portrait';
              } else if (p.kind === 'sheet') {
                p.orient = countCols(p.nodes[0].querySelector('table') || p.nodes[0]) >= 7 ? 'landscape' : 'portrait';
              } else {
                p.orient = 'portrait';
              }
            });
          } else if (mode === 'appendix') {
            apxMode = 'auto';
            curOrient = 'portrait';
            partsState.forEach(function(p){
              if (p.kind === 'table') {
                var detach = hasWide ? (p.cols >= 7) : true;
                p.appendix = detach;
                p.orient = detach ? (p.cols >= 6 ? 'landscape' : 'portrait') : 'portrait';
              } else {
                p.appendix = false;
                p.orient = 'portrait';
              }
            });
          } else if (mode === 'appendix_manual') {
            if (apxMode === 'auto') importAutoToManual();
            apxMode = 'manual';
            curOrient = 'portrait';
            directPickOn = true;
            var chk = document.getElementById('ndManDirectChk'); if (chk) chk.checked = true;
            ensureManualDef(manualTargetApxId);
          }
          renderLayoutAndFit(false);
        }

        function buildApxHeaderNode(ai, totalApx, apxName){
          var numStr = totalApx > 1 ? String(ai + 1).padStart(2, '0') : '';
          var nameUp = String(apxName || 'BẢNG TỔNG HỢP SỐ LIỆU').trim().toUpperCase();
          var refLine = '(Kèm theo ' + docMeta.docLabel + docMeta.soPart + docMeta.dtPart + ' của ' + docMeta.orgUnit + ')';
          var d = document.createElement('div');
          d.className = 'nd-apx-hdr';
          d.style.cssText = 'text-align:center;margin:0 0 10pt 0;';
          d.innerHTML = '<div class="nd-apx-title" style="font-size:14pt;font-weight:bold;text-transform:uppercase;line-height:1.3;text-align:center;">PHỤ LỤC' + (numStr ? ' ' + numStr : '') + '</div>'
            + '<div class="nd-apx-name" style="font-size:13.5pt;font-weight:bold;text-transform:uppercase;line-height:1.3;text-align:center;margin-top:2pt;">' + escH(nameUp) + '</div>'
            + '<div class="nd-apx-ref" style="font-size:13pt;font-style:italic;line-height:1.3;text-align:center;margin-top:2pt;">' + escH(refLine) + '</div>'
            + '<table class="nd-ctr" align="center" cellspacing="0" cellpadding="0" style="margin:3pt auto 6pt;border-collapse:collapse;width:auto;"><tr><td style="width:29%;height:1pt;font-size:1pt;border:none;">&nbsp;</td><td style="width:42%;height:1pt;font-size:1pt;border:none;border-top:0.75pt solid #000;">&nbsp;</td><td style="width:29%;height:1pt;font-size:1pt;border:none;">&nbsp;</td></tr></table>';
          return d;
        }
        function buildApxStubNode(ai, totalApx, apxName){
          var numStr = totalApx > 1 ? (' ' + String(ai + 1).padStart(2, '0')) : '';
          var kindLow = String(docMeta.docLabel || 'văn bản').split(' ')[0].toLowerCase() === 'biên' ? 'biên bản' : 'văn bản';
          var p = document.createElement('p');
          p.className = 'nd-apx-stub';
          p.style.cssText = 'font-size:13pt;font-style:italic;text-indent:1.27cm;margin:4pt 0 8pt 0;text-align:justify;';
          p.innerHTML = '(Chi tiết xem tại <b>Phụ lục' + numStr + ': ' + escH(apxName || 'Bảng số liệu') + '</b> đính kèm theo ' + kindLow + ' này).';
          return p;
        }

        function updatePageCss(defOrient){
          var pgNum = showPg ? '@top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; }' : '';
          var firstNone = showPg ? ' @page :first { @top-center { content: none; } } @page ndPort:first { @top-center { content: none; } } @page ndLand:first { @top-center { content: none; } }' : '';
          var st = document.getElementById('ndDynPageStyle');
          if (st) st.textContent = '@page { size: ' + paper + ' ' + defOrient + '; margin: ' + marginCss + '; ' + pgNum + ' }'
            + ' @page ndPort { size: ' + paper + ' portrait; margin: ' + marginCss + '; ' + pgNum + ' }'
            + ' @page ndLand { size: ' + paper + ' landscape; margin: ' + marginCss + '; ' + pgNum + ' }'
            + firstNone;
        }

        function markPickableNodes(){
          origNodes.forEach(function(n, idx){
            if (!n || n.nodeType !== 1) return;
            n.removeAttribute('data-nd-blk');
            n.classList.remove('nd-pickable');
            if (apxMode === 'manual' && !isLockedTopNode(n, idx)) {
              n.setAttribute('data-nd-blk', String(idx));
              n.classList.add('nd-pickable');
            }
          });
          document.body.classList.toggle('nd-pick-mode', apxMode === 'manual' && directPickOn);
        }

        function rebuildDomSections(){
          markPickableNodes();
          var mainGroups = [];
          var apxGroups = [];

          if (apxMode === 'manual') {
            var activeDefs = manualApxDefs.filter(function(def){
              return origNodes.some(function(_, i){ return manualAssign[i] === def.id; });
            });
            var stubInserted = {};
            var apxBuckets = {};
            activeDefs.forEach(function(d){ apxBuckets[d.id] = []; });

            var curNodes = [];
            var pushMain = function(isBrk){
              if (!curNodes.length) return;
              mainGroups.push({ orient: curOrient, breakBefore: mainGroups.length > 0 || !!isBrk, isApx: false, label: mainGroups.length ? ('Văn bản chính (phần ' + (mainGroups.length + 1) + ')') : 'Văn bản chính', nodes: curNodes.slice() });
              curNodes = [];
            };

            origNodes.forEach(function(node, idx){
              var aid = manualAssign[idx];
              if (aid && apxBuckets[aid]) {
                apxBuckets[aid].push(node);
                if (!stubInserted[aid]) {
                  stubInserted[aid] = true;
                  var ai = activeDefs.findIndex(function(x){ return x.id === aid; });
                  var def = activeDefs[ai];
                  if (def) curNodes.push(buildApxStubNode(ai, activeDefs.length, def.title));
                }
                return;
              }
              if (node.nodeType === 1 && node.classList && node.classList.contains('brk')) {
                pushMain(false);
                return;
              }
              if (customBreakIdxSet[idx] && curNodes.length) pushMain(true);
              if (multiSheetMode && curNodes.length) pushMain(true);
              curNodes.push(node);
            });
            pushMain(false);

            apxGroups = activeDefs.map(function(def, ai){
              var hdr = buildApxHeaderNode(ai, activeDefs.length, def.title);
              return {
                orient: def.orient === 'portrait' ? 'portrait' : 'landscape',
                breakBefore: true,
                isApx: true,
                label: 'PHỤ LỤC' + (activeDefs.length > 1 ? ' ' + String(ai + 1).padStart(2, '0') : '') + ': ' + def.title,
                nodes: [hdr].concat(apxBuckets[def.id])
              };
            });
          } else {
            var apxList = partsState.filter(function(p){ return p.appendix; });
            partsState.forEach(function(p){
              if (p.appendix) {
                var ai = apxList.indexOf(p);
                var stub = buildApxStubNode(ai, apxList.length, p.apxTitle || p.title);
                if (mainGroups.length) mainGroups[mainGroups.length - 1].nodes.push(stub);
                else mainGroups.push({ orient: curOrient, breakBefore: false, isApx: false, label: 'Nội dung chính', nodes: [stub] });
                return;
              }
              var movedHead = null;
              if (p.kind === 'table' && p.headingEl && mainGroups.length) {
                var prevG = mainGroups[mainGroups.length - 1];
                if (prevG.orient !== p.orient || p.pageBreak) {
                  var hi = prevG.nodes.indexOf(p.headingEl);
                  if (hi >= 0) { prevG.nodes.splice(hi, 1); movedHead = p.headingEl; }
                }
              }
              var prev = mainGroups[mainGroups.length - 1];
              var needNew = !prev || prev.orient !== p.orient || p.pageBreak || multiSheetMode;
              if (needNew) {
                mainGroups.push({
                  orient: p.orient,
                  breakBefore: mainGroups.length > 0,
                  isApx: false,
                  label: p.title,
                  nodes: (movedHead ? [movedHead] : []).concat(p.nodes)
                });
              } else {
                prev.nodes = prev.nodes.concat(p.nodes);
              }
            });

            apxGroups = apxList.map(function(p, ai){
              var hdr = buildApxHeaderNode(ai, apxList.length, p.apxTitle || p.title);
              return {
                orient: p.orient,
                breakBefore: true,
                isApx: true,
                label: 'PHỤ LỤC' + (apxList.length > 1 ? ' ' + String(ai + 1).padStart(2, '0') : '') + ': ' + (p.apxTitle || p.title),
                nodes: [hdr].concat(p.nodes)
              };
            });
          }

          var allGroups = mainGroups.filter(function(g){ return g.nodes.length > 0; }).concat(apxGroups);
          contentHost.innerHTML = '';
          if (smartSheet) smartSheet.classList.add('has-nd-secs');

          allGroups.forEach(function(g, gi){
            if (allGroups.length > 1 || g.isApx || apxMode === 'manual') {
              var bdg = document.createElement('div');
              bdg.className = 'nd-sec-badge' + (g.isApx ? ' is-apx' : '');
              bdg.setAttribute('data-orient', g.orient);
              var rHint = g.isApx
                ? (apxMode === 'manual' ? ' · Phụ lục (bấm khối để trả về VB chính)' : ' · Phụ lục đính kèm')
                : (apxMode === 'manual' && directPickOn ? ' · 👆 Bấm vào mục/bảng để tách sang Phụ lục' : (gi > 0 ? ' · Sang trang mới' : ''));
              bdg.innerHTML = '<span>' + (g.isApx ? '📎 ' : '📄 ') + escH(g.label) + '</span><span>' + paper + ' ' + (g.orient === 'landscape' ? 'Ngang' : 'Dọc') + rHint + '</span>';
              contentHost.appendChild(bdg);
            }
            var sec = document.createElement('div');
            sec.className = 'nd-sec' + (multiSheetMode ? ' nd-sec-inner-sheet' : '');
            sec.setAttribute('data-orient', g.orient);
            if (g.isApx) sec.setAttribute('data-appendix', '1');
            if (g.breakBefore) sec.setAttribute('data-break', '1');
            g.nodes.forEach(function(n){ sec.appendChild(n); });
            contentHost.appendChild(sec);
          });

          var firstOr = allGroups.length ? allGroups[0].orient : curOrient;
          updatePageCss(firstOr);
          document.body.classList.remove('nd-orient-portrait', 'nd-orient-landscape');
          document.body.classList.add('nd-orient-' + firstOr);

          var apxCount = apxGroups.length;
          var allSameOr = allGroups.length > 0 && allGroups.every(function(g){ return g.orient === firstOr && !g.isApx; });
          var bp = document.getElementById('ndBtnPort'), bl = document.getElementById('ndBtnLand'), bs = document.getElementById('ndBtnSecPanel');
          if (bp) bp.classList.toggle('on', apxMode === 'off' && allSameOr && firstOr === 'portrait');
          if (bl) bl.classList.toggle('on', apxMode === 'off' && allSameOr && firstOr === 'landscape');
          if (bs) {
            bs.classList.toggle('sec-on', !allSameOr || apxCount > 0 || apxMode !== 'off');
            bs.textContent = apxMode === 'manual'
              ? ('✋ Tách tay (' + apxCount + ' Phụ lục)')
              : (apxCount
                ? ('🤖 Tự động (' + apxCount + ' Phụ lục)')
                : (!allSameOr ? ('📑 Hỗn hợp (' + allGroups.length + ' phần)') : '📑 Từng trang & Phụ lục'));
          }
          var apxBar = document.getElementById('ndApxBar');
          if (apxBar) apxBar.classList.toggle('show', apxCount > 0);
          return { allGroups: allGroups, apxCount: apxCount, allSameOr: allSameOr, firstOr: firstOr };
        }

        function renderSecPanelUi(){
          var pAuto = document.getElementById('ndPreApxAuto'), pMan = document.getElementById('ndPreApxManual');
          if (pAuto) pAuto.classList.toggle('act', apxMode === 'auto');
          if (pMan) pMan.classList.toggle('act', apxMode === 'manual');
          var autoBan = document.getElementById('ndAutoApxBanner');
          if (autoBan) autoBan.classList.toggle('open', apxMode === 'auto');
          var manBox = document.getElementById('ndManBox');
          if (manBox) manBox.classList.toggle('open', apxMode === 'manual');

          var box = document.getElementById('ndSecList');
          if (!box) return;

          if (apxMode === 'manual') {
            ensureManualDef(manualTargetApxId);
            var selTgt = document.getElementById('ndManTarget');
            if (selTgt) {
              selTgt.innerHTML = manualApxDefs.map(function(d, i){
                return '<option value="' + escH(d.id) + '"' + (d.id === manualTargetApxId ? ' selected' : '') + '>Phụ lục ' + String(i + 1).padStart(2, '0') + ': ' + escH(d.title.slice(0, 32)) + '</option>';
              }).join('');
            }
            var cardsBox = document.getElementById('ndManApxCards');
            if (cardsBox) {
              cardsBox.innerHTML = manualApxDefs.map(function(d, i){
                var cnt = origNodes.filter(function(_, idx){ return manualAssign[idx] === d.id; }).length;
                return '<div class="nd-man-apx-card' + (d.id === manualTargetApxId ? ' active-target' : '') + '">'
                  + '<div style="display:flex;align-items:center;gap:6px;flex:1 1 240px;flex-wrap:wrap;">'
                  + '<b style="color:#b45309;">📎 PHỤ LỤC ' + String(i + 1).padStart(2, '0') + ':</b>'
                  + '<input type="text" data-man-title="' + escH(d.id) + '" value="' + escH(d.title) + '" placeholder="Tên Phụ lục..." style="flex:1;min-width:160px;">'
                  + '<span class="nd-sp-tag' + (cnt ? ' apx' : '') + '">' + cnt + ' khối</span>'
                  + '</div>'
                  + '<div style="display:flex;align-items:center;gap:5px;">'
                  + '<select data-man-or="' + escH(d.id) + '" title="Hướng giấy riêng cho Phụ lục này">'
                  + '<option value="landscape"' + (d.orient === 'landscape' ? ' selected' : '') + '>📄 ' + paper + ' Ngang</option>'
                  + '<option value="portrait"' + (d.orient === 'portrait' ? ' selected' : '') + '>📄 ' + paper + ' Dọc</option>'
                  + '</select>'
                  + (cnt ? '<button type="button" class="nd-sp-pbtn" data-man-empty="' + escH(d.id) + '" title="Trả các khối của phụ lục này về Văn bản chính">↩️ Trả về</button>' : '')
                  + (manualApxDefs.length > 1 ? '<button type="button" class="nd-sp-pbtn" data-man-del="' + escH(d.id) + '" style="color:#dc2626;" title="Xóa Phụ lục này">✖</button>' : '')
                  + '</div></div>';
              }).join('');
            }

            // Populate From / To range selectors & block checklist
            var selectable = [];
            origNodes.forEach(function(n, idx){
              if (n.nodeType === 1 && !isLockedTopNode(n, idx) && !(n.classList && n.classList.contains('brk'))) {
                selectable.push({ idx: idx, label: labelOfOrigNode(n, idx), isTbl: isDataTbl(n), assigned: manualAssign[idx] || '' });
              }
            });
            var fSel = document.getElementById('ndManFrom'), tSel = document.getElementById('ndManTo'), rRow = document.getElementById('ndManRangeRow');
            if (rRow) rRow.style.display = selectable.length >= 2 ? 'flex' : 'none';
            if (fSel && tSel && selectable.length) {
              var prevF = fSel.value, prevT = tSel.value;
              var optsHtml = selectable.map(function(s, k){ return '<option value="' + s.idx + '">' + (k + 1) + '. ' + escH(s.label.slice(0, 52)) + '</option>'; }).join('');
              fSel.innerHTML = optsHtml; tSel.innerHTML = optsHtml;
              if (prevF && selectable.some(function(s){ return String(s.idx) === prevF; })) fSel.value = prevF;
              if (prevT && selectable.some(function(s){ return String(s.idx) === prevT; })) tSel.value = prevT;
              else tSel.value = String(selectable[selectable.length - 1].idx);
            }

            box.innerHTML = selectable.map(function(s, k){
              var isApx = !!s.assigned;
              var selOpts = '<option value="">📄 Văn bản chính</option>' + manualApxDefs.map(function(d, i){
                return '<option value="' + escH(d.id) + '"' + (s.assigned === d.id ? ' selected' : '') + '>📎 Phụ lục ' + String(i + 1).padStart(2, '0') + '</option>';
              }).join('');
              return '<div class="nd-sp-row' + (isApx ? ' is-apx' : '') + '">'
                + '<div class="nd-sp-lbl"><span>' + (k + 1) + '. ' + escH(s.label) + '</span>' + (isApx ? '<span class="nd-sp-tag apx">📎 Phụ lục</span>' : (s.isTbl ? '<span class="nd-sp-tag wide">Bảng</span>' : '')) + '</div>'
                + '<div class="nd-sp-ctrl"><select data-man-blk="' + s.idx + '">' + selOpts + '</select></div>'
                + '</div>';
            }).join('') || '<div style="color:#64748b;padding:4px;">Không có khối nội dung nào để tách.</div>';

            var spBarM = document.getElementById('ndSplitBar');
            if (spBarM) spBarM.style.display = 'none';
            return;
          }

          // Chế độ bình thường / Hỗn hợp / Tự động tách Phụ lục
          box.innerHTML = partsState.map(function(p, idx){
            var tagHtml = p.appendix
              ? '<span class="nd-sp-tag apx">📎 Phụ lục</span>'
              : (p.kind === 'table'
                ? ('<span class="nd-sp-tag' + (p.cols >= 7 ? ' wide' : '') + '">Bảng ' + p.cols + ' cột</span>')
                : ('<span class="nd-sp-tag">' + (p.kind === 'sheet' ? 'Trang in' : 'Văn bản') + '</span>'));
            return '<div class="nd-sp-row' + (p.appendix ? ' is-apx' : '') + '" data-pidx="' + idx + '">'
              + '<div class="nd-sp-lbl"><span>' + (idx + 1) + '. ' + escH(p.title) + '</span>' + tagHtml + '</div>'
              + '<div class="nd-sp-ctrl">'
              + '<select data-sp-or="' + idx + '" title="Hướng giấy riêng cho phần này">'
              + '<option value="portrait"' + (p.orient === 'portrait' ? ' selected' : '') + '>📄 ' + paper + ' Dọc</option>'
              + '<option value="landscape"' + (p.orient === 'landscape' ? ' selected' : '') + '>📄 ' + paper + ' Ngang</option>'
              + '</select>'
              + (idx > 0 && !p.appendix && !multiSheetMode ? '<label title="Bắt đầu phần này ở trang mới"><input type="checkbox" data-sp-brk="' + idx + '"' + (p.pageBreak ? ' checked' : '') + '> Sang trang mới</label>' : '')
              + (p.canAppendix ? '<label title="Tách phần này thành Phụ lục đính kèm chuẩn NĐ 30"><input type="checkbox" data-sp-apx="' + idx + '"' + (p.appendix ? ' checked' : '') + '> 📎 Tách Phụ lục</label>' : '')
              + (p.appendix ? '<input type="text" data-sp-apxt="' + idx + '" value="' + escH(p.apxTitle || p.title) + '" placeholder="Tên Phụ lục..." style="width:190px;">' : '')
              + '</div></div>';
          }).join('');

          var spBar = document.getElementById('ndSplitBar'), spSel = document.getElementById('ndSplitSel'), spRst = document.getElementById('ndSplitResetBtn');
          if (spBar && spSel && !multiSheetMode) {
            var cands = [];
            origNodes.forEach(function(n, nIdx){
              if (nIdx > 2 && isHeadEl(n) && !customBreakIdxSet[nIdx]) {
                cands.push({ idx: nIdx, text: String(n.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 72) });
              }
            });
            var hasCustom = Object.keys(customBreakIdxSet).length > 0;
            spBar.style.display = (cands.length || hasCustom) ? 'flex' : 'none';
            if (spRst) spRst.style.display = hasCustom ? '' : 'none';
            spSel.innerHTML = cands.length
              ? cands.map(function(c){ return '<option value="' + c.idx + '">' + escH(c.text) + '</option>'; }).join('')
              : '<option value="">(Đã tách hết các mục)</option>';
          }
        }

        function resetAutoFit(){
          document.querySelectorAll('[data-nd-af]').forEach(function(el){
            el.style.removeProperty('font-size');
            el.style.removeProperty('zoom');
            el.style.removeProperty('width');
            el.style.removeProperty('table-layout');
            el.classList.remove('nd-fit-tbl', 'nd-fit-auto-layout', 'nd-fit-break-all', 'nd-fit-tight', 'nd-fit-hdr', 'nd-fit-sig');
            el.removeAttribute('data-nd-af');
            el.removeAttribute('data-nd-tblsz');
            el.removeAttribute('data-nd-tblsz-auto');
          });
          document.querySelectorAll('.nd-sec, .nd-sec-badge, .nd-smart-sheet, .page, .a4-sheet, .pm-page').forEach(function(el){
            el.style.removeProperty('zoom');
            el.removeAttribute('data-nd-fit1-zoom');
          });
        }

        function autoFitAllSections(isInit, metaInfo){
          resetAutoFit();
          var mg = parseMarginsMm(marginCss);
          var secs = Array.prototype.slice.call(document.querySelectorAll('.nd-sec'));
          if (!secs.length) secs = [smartSheet || document.body];
          var minTblPt = null, scaledPct = 100, didFit1 = false;

          secs.forEach(function(sec){
            var sOr = sec.getAttribute('data-orient') === 'landscape' ? 'landscape' : 'portrait';
            var dm = dimsMm(sOr);
            var availW = Math.max(220, Math.floor(mmToPx(dm.w - mg.l - mg.r)) - 2);
            var availH = Math.max(220, Math.floor(mmToPx(dm.h - mg.t - mg.b)) - 2);
            var innerSheet = sec.querySelector('.a4-sheet, .pm-page');
            if (innerSheet) innerSheet.style.width = dm.w + 'mm';
            var target = innerSheet || sec;
            // Luôn đo theo bề rộng vùng in vật lý thực tế của khổ giấy (A4 Dọc 165mm / A4 Ngang 252mm), KHÔNG dùng bề rộng màn hình điện thoại!
            var cs = window.getComputedStyle ? window.getComputedStyle(target) : null;
            var padX = cs ? ((parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)) : 0;
            var sheetAvailW = availW;

            target.querySelectorAll('table').forEach(function(tbl){
              if (tbl.parentElement && tbl.parentElement.closest('table')) return;
              var cls = String(tbl.className || '');
              if (HDR_RE.test(cls)) {
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  tbl.classList.add('nd-fit-hdr'); tbl.setAttribute('data-nd-af', '1');
                  if (tbl.scrollWidth > sheetAvailW + 1) tbl.style.zoom = Math.max(0.68, Math.min(1, (sheetAvailW - 1) / tbl.scrollWidth)).toFixed(4);
                }
                return;
              }
              if (SIG_RE.test(cls)) {
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  tbl.classList.add('nd-fit-sig'); tbl.setAttribute('data-nd-af', '1');
                  var sSteps = [12, 11, 10, 9.5, 9];
                  for (var si = 0; si < sSteps.length && tbl.scrollWidth > sheetAvailW + 1; si++) tbl.style.fontSize = sSteps[si] + 'pt';
                  if (tbl.scrollWidth > sheetAvailW + 1) tbl.style.zoom = Math.max(0.68, Math.min(1, (sheetAvailW - 1) / tbl.scrollWidth)).toFixed(4);
                }
                return;
              }
              if (SKIP_TBL_RE.test(cls)) return;
              // Tính cỡ chữ cơ bản của văn bản trong phần chứa bảng (mặc định 13pt chuẩn NĐ 30)
              var bodyCs = window.getComputedStyle ? window.getComputedStyle(target) : null;
              var bodyPx = bodyCs ? parseFloat(bodyCs.fontSize) : 17.333;
              var bodyPt = (bodyPx && bodyPx > 8) ? Math.round((bodyPx * 72 / 96) * 2) / 2 : 13;
              var tCols = countCols(tbl);
              var tol = 3; // tránh co bảng chỉ do lệch làm tròn 1-2px viền
              tbl.setAttribute('data-nd-af', '1');
              // Bước 1: Áp dụng cỡ chữ bảng theo lựa chọn người dùng (mặc định: Bằng cỡ chữ văn bản 13pt cho bảng văn bản ≤ 9 cột; giữ cỡ gọn cho bảng siêu rộng ≥ 10 cột như bảng chấm công 31 ngày .pm-tbl / bảng điểm năm 21 cột .data-tbl)
              var isUltraDenseTbl = /\b(?:pm-tbl|data-tbl)\b/i.test(cls) || tCols >= 10;
              var targetPt = null;
              if (tblFontMode === 'match' && !isUltraDenseTbl) targetPt = bodyPt;
              else if (/^\d+$/.test(tblFontMode)) targetPt = parseFloat(tblFontMode);
              if (targetPt !== null) {
                tbl.style.fontSize = targetPt + 'pt';
                tbl.setAttribute('data-nd-tblsz', String(targetPt));
                // Giữ cho bảng luôn rộng 100% và cho phép xuống dòng gọn thay vì bị co nhỏ chữ
                tbl.classList.add('nd-fit-tbl');
              }
              // Bước 2: Nếu bảng vẫn tràn bề rộng -> bật tự ngắt dòng & table-layout: auto TRƯỚC KHI giảm cỡ chữ!
              if (tbl.scrollWidth > sheetAvailW + tol) {
                tbl.classList.add('nd-fit-tbl');
                tbl.classList.add('nd-fit-auto-layout');
              }
              if (tbl.scrollWidth > sheetAvailW + tol) {
                tbl.classList.add('nd-fit-break-all');
              }
              // Bước 3: Nếu VẪN tràn thật (ví dụ bảng 10-21 cột), chỉ giảm từng nấc 0.5pt từ cỡ hiện tại (13 -> 12.5 -> ... -> 7)
              var fixedUserPt = /^\d+$/.test(tblFontMode);
              if (tbl.scrollWidth > sheetAvailW + tol && !fixedUserPt) {
                var curCs = window.getComputedStyle ? window.getComputedStyle(tbl) : null;
                var startPt = curCs ? Math.round((parseFloat(curCs.fontSize) * 72 / 96) * 2) / 2 : (targetPt || bodyPt);
                var allSteps = [13, 12.5, 12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8, 7.5, 7];
                var steps = allSteps.filter(function(sz){ return sz < startPt - 0.1; });
                for (var k = 0; k < steps.length && tbl.scrollWidth > sheetAvailW + tol; k++) {
                  if (steps[k] <= 9) tbl.classList.add('nd-fit-tight');
                  tbl.style.fontSize = steps[k] + 'pt';
                  tbl.setAttribute('data-nd-tblsz', String(steps[k]));
                  tbl.setAttribute('data-nd-tblsz-auto', '1');
                  minTblPt = (minTblPt === null) ? steps[k] : Math.min(minTblPt, steps[k]);
                }
              }
              // Bước 4: Chỉ dùng zoom làm giải pháp cuối nếu kể cả khi xuống 7pt (hoặc người dùng khóa cứng cỡ) bảng vẫn vượt khổ giấy
              if (tbl.scrollWidth > sheetAvailW + tol && (!fixedUserPt || tCols >= 10)) {
                var ratio = Math.max(0.42, Math.min(1, (sheetAvailW - 2) / tbl.scrollWidth));
                tbl.style.zoom = ratio.toFixed(4);
                scaledPct = Math.min(scaledPct, Math.round(ratio * 100));
              }
            });

            if (fitOnePage) {
              var padY = cs ? ((parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0)) : 0;
              var innerH = Math.max(0, target.scrollHeight - padY);
              var innerW = Math.max(0, target.scrollWidth - padX);
              var rW = innerW > sheetAvailW + 2 ? ((sheetAvailW - 2) / innerW) : 1;
              var rH = innerH > availH + 2 ? ((availH - 4) / innerH) : 1;
              var r1 = Math.min(rW, rH);
              if (r1 < 0.995) {
                r1 = Math.max(0.50, r1);
                target.style.zoom = r1.toFixed(4);
                target.setAttribute('data-nd-fit1-zoom', '1');
                scaledPct = Math.min(scaledPct, Math.round(r1 * 100));
                didFit1 = true;
              }
            }
          });

          var ht = document.getElementById('ndPrHint');
          if (ht) {
            var szTag = tblFontMode === 'match' ? 'Bảng bằng chữ' : (/^\d+$/.test(tblFontMode) ? ('Bảng ' + tblFontMode + 'pt') : 'Bảng theo mẫu');
            var fitNote = didFit1
              ? ('✅ Đã căn vừa 1 trang (' + scaledPct + '%)')
              : (scaledPct < 100
                ? ('⚠️ Bảng rất rộng — co còn ' + (minTblPt ? (minTblPt + 'pt · ') : '') + scaledPct + '%')
                : (minTblPt ? ('✅ Bảng rộng tự co: ' + minTblPt + 'pt') : ('✅ ' + szTag + ' · vừa khít')));
            var prefix;
            if (isInit) prefix = baseHint;
            else if (apxMode === 'manual') prefix = '✋ Tách bằng tay (' + (metaInfo ? metaInfo.apxCount : 0) + ' Phụ lục)';
            else if (metaInfo && metaInfo.apxCount > 0) prefix = '🤖 Tự động tách (' + metaInfo.apxCount + ' Phụ lục đính kèm)';
            else if (metaInfo && !metaInfo.allSameOr) prefix = '📑 Bố cục hỗn hợp (' + metaInfo.allGroups.length + ' phần Dọc/Ngang)';
            else prefix = 'Đang chọn: ' + paper + ' ' + ((metaInfo ? metaInfo.firstOr : curOrient) === 'landscape' ? 'Ngang' : 'Dọc');
            ht.textContent = prefix + ' · ' + marginLbl + ' · ' + fitNote;
          }
        }

        function applyViewportPreviewScale(){
          var vw = Math.max(280, (document.documentElement && document.documentElement.clientWidth) || window.innerWidth || 1024) - 20;
          var nodes = document.querySelectorAll('.nd-sec, .nd-sec-badge');
          nodes.forEach(function(el){
            if (el.getAttribute('data-nd-fit1-zoom')) return; // giữ nguyên zoom của Vừa 1 trang nếu đang bật
            el.style.removeProperty('zoom');
            if (!fitViewport) return;
            var sOr = el.getAttribute('data-orient') === 'landscape' ? 'landscape' : 'portrait';
            var dm = dimsMm(sOr);
            var fullPx = mmToPx(dm.w);
            if (fullPx > vw + 2) {
              var sc = Math.max(0.32, Math.min(1, vw / fullPx));
              el.style.zoom = sc.toFixed(4);
            }
          });
        }

        function renderLayoutAndFit(isInit){
          var info = rebuildDomSections();
          renderSecPanelUi();
          autoFitAllSections(isInit, info);
          applyViewportPreviewScale();
        }

        function exportDocxFiltered(filterMode){
          try {
            if (!(window.opener && typeof window.opener.downloadHtmlAsDocx === 'function')) {
              alert('Không kết nối được trình xuất .docx từ trang chính.');
              return;
            }
            var clone = document.documentElement.cloneNode(true);
            ['#ndPrBar', '#ndSecPanel', '#ndPickToast', '#ndSmartBarStyle', '#ndDynPageStyle'].forEach(function(sel){ var el = clone.querySelector(sel); if (el) el.remove(); });
            clone.querySelectorAll('.nd-sec-badge, script').forEach(function(s){ s.remove(); });
            if (filterMode === 'main') {
              clone.querySelectorAll('.nd-sec[data-appendix="1"]').forEach(function(el){ el.remove(); });
            } else if (filterMode === 'appendix') {
              clone.querySelectorAll('.nd-sec:not([data-appendix="1"])').forEach(function(el){ el.remove(); });
            }
            clone.querySelectorAll('[data-nd-blk], .nd-pickable').forEach(function(el){
              el.removeAttribute('data-nd-blk');
              el.classList.remove('nd-pickable');
            });
            clone.querySelectorAll('[data-nd-af]').forEach(function(el){
              el.style.removeProperty('zoom');
              el.classList.remove('nd-fit-tbl', 'nd-fit-auto-layout', 'nd-fit-break-all', 'nd-fit-tight', 'nd-fit-hdr', 'nd-fit-sig');
              el.removeAttribute('data-nd-af');
            });
            clone.querySelectorAll('.nd-sec, .nd-smart-sheet, .page, .a4-sheet, .pm-page').forEach(function(el){
              el.style.removeProperty('zoom');
              el.style.removeProperty('width');
            });
            if (clone.body) clone.body.classList.remove('nd-smart-host', 'nd-orient-portrait', 'nd-orient-landscape', 'nd-pick-mode', 'nd-print-only-main', 'nd-print-only-appendix');
            var cleanBase = String(baseFileName || 'VanBan_ND30').replace(/\\.docx?$/i, '');
            var outName = filterMode === 'appendix' ? (cleanBase + '_PhuLuc.docx') : (filterMode === 'main' ? (cleanBase + '_VanBanChinh.docx') : (cleanBase + '.docx'));
            var firstSec = clone.querySelector('.nd-sec');
            var firstLand = firstSec ? (firstSec.getAttribute('data-orient') === 'landscape') : (curOrient === 'landscape');
            window.opener.downloadHtmlAsDocx('<!DOCTYPE html>' + clone.outerHTML, outName, { landscape: firstLand, paper: paper, pageNumbers: showPg, tblFontMode: tblFontMode, tblFontPt: /^\d+$/.test(tblFontMode) ? parseFloat(tblFontMode) : 0 });
          } catch(e) { alert('Lỗi xuất Word: ' + (e && e.message || e)); }
        }

        function doPrintFiltered(filterMode){
          autoFitAllSections(false, null);
          document.body.classList.remove('nd-print-only-main', 'nd-print-only-appendix');
          if (filterMode === 'main') {
            document.body.classList.add('nd-print-only-main');
            var mSec = document.querySelector('.nd-sec:not([data-appendix="1"])');
            if (mSec) updatePageCss(mSec.getAttribute('data-orient') || 'portrait');
          } else if (filterMode === 'appendix') {
            document.body.classList.add('nd-print-only-appendix');
            var aSec = document.querySelector('.nd-sec[data-appendix="1"]');
            if (aSec) {
              aSec.classList.add('nd-apx-first-print');
              updatePageCss(aSec.getAttribute('data-orient') || 'landscape');
            }
          }
          var restore = function(){
            document.body.classList.remove('nd-print-only-main', 'nd-print-only-appendix');
            document.querySelectorAll('.nd-apx-first-print').forEach(function(el){ el.classList.remove('nd-apx-first-print'); });
            var fSec = document.querySelector('.nd-sec');
            if (fSec) updatePageCss(fSec.getAttribute('data-orient') || curOrient);
            applyViewportPreviewScale();
          };
          window.addEventListener('afterprint', restore, { once: true });
          window.focus();
          window.print();
          setTimeout(restore, 2000);
        }

        // Gắn sự kiện thanh công cụ chính
        var bp = document.getElementById('ndBtnPort'), bl = document.getElementById('ndBtnLand'), bs = document.getElementById('ndBtnSecPanel');
        var bf1 = document.getElementById('ndBtnFit1'), bpr = document.getElementById('ndBtnDoPrint'), bwd = document.getElementById('ndBtnDocx');
        var panel = document.getElementById('ndSecPanel');
        if (bp) bp.onclick = function(){ applyPreset('portrait'); };
        if (bl) bl.onclick = function(){ applyPreset('landscape'); };
        if (bs && panel) bs.onclick = function(){ panel.classList.toggle('open'); };
        var tfs = document.getElementById('ndTblFontSel');
        if (tfs) tfs.onchange = function(){ tblFontMode = tfs.value || 'match'; autoFitAllSections(false, null); applyViewportPreviewScale(); };
        var bvs = document.getElementById('ndBtnViewScale');
        if (bvs) bvs.onclick = function(){
          fitViewport = !fitViewport;
          bvs.classList.toggle('on', fitViewport);
          bvs.textContent = fitViewport ? '📱 Vừa màn hình' : '🔍 Tỉ lệ 100%';
          applyViewportPreviewScale();
        };
        if (bf1) bf1.onclick = function(){ fitOnePage = !fitOnePage; bf1.classList.toggle('on', fitOnePage); autoFitAllSections(false, null); applyViewportPreviewScale(); };
        window.addEventListener('resize', function(){ try { applyViewportPreviewScale(); } catch(e) {} });
        if (bpr) bpr.onclick = function(){ doPrintFiltered('all'); };
        if (bwd) bwd.onclick = function(){ exportDocxFiltered('all'); };

        // Gắn sự kiện nút chọn nhanh chế độ
        var pPort = document.getElementById('ndPrePort'), pLand = document.getElementById('ndPreLand'), pMix = document.getElementById('ndPreMixed');
        var pApxA = document.getElementById('ndPreApxAuto'), pApxM = document.getElementById('ndPreApxManual'), pA2M = document.getElementById('ndAutoToManualBtn');
        if (pPort) pPort.onclick = function(){ applyPreset('portrait'); };
        if (pLand) pLand.onclick = function(){ applyPreset('landscape'); };
        if (pMix) pMix.onclick = function(){ applyPreset('mixed'); };
        if (pApxA) pApxA.onclick = function(){ applyPreset('appendix'); };
        if (pApxM) pApxM.onclick = function(){ applyPreset('appendix_manual'); flashToast('✋ Chế độ tách bằng tay: bấm trực tiếp mục/bảng trên tờ giấy hoặc chọn bên trên'); };
        if (pA2M) pA2M.onclick = function(){ applyPreset('appendix_manual'); flashToast('✋ Đã chuyển sang chỉnh Phụ lục bằng tay'); };

        // Gắn sự kiện tách riêng VB chính & Phụ lục
        var bPm = document.getElementById('ndPrintMainBtn'), bDm = document.getElementById('ndDocxMainBtn'), bPa = document.getElementById('ndPrintApxBtn'), bDa = document.getElementById('ndDocxApxBtn');
        if (bPm) bPm.onclick = function(){ doPrintFiltered('main'); };
        if (bDm) bDm.onclick = function(){ exportDocxFiltered('main'); };
        if (bPa) bPa.onclick = function(){ doPrintFiltered('appendix'); };
        if (bDa) bDa.onclick = function(){ exportDocxFiltered('appendix'); };

        // Gắn sự kiện thanh Tách Phụ lục bằng tay
        var manTgt = document.getElementById('ndManTarget'), manAdd = document.getElementById('ndManAddApx'), manClr = document.getElementById('ndManClearAll'), manChk = document.getElementById('ndManDirectChk');
        var manRngBtn = document.getElementById('ndManRangeBtn'), manFrom = document.getElementById('ndManFrom'), manTo = document.getElementById('ndManTo'), manCards = document.getElementById('ndManApxCards');
        if (manTgt) manTgt.onchange = function(){ manualTargetApxId = manTgt.value; renderSecPanelUi(); };
        if (manAdd) manAdd.onclick = function(){
          manualApxSeq++;
          var nid = 'apx_' + manualApxSeq;
          manualApxDefs.push({ id: nid, title: 'PHỤ LỤC ĐÍNH KÈM ' + String(manualApxDefs.length + 1).padStart(2, '0'), orient: 'landscape' });
          manualTargetApxId = nid;
          renderSecPanelUi();
          flashToast('➕ Đã tạo Phụ lục ' + String(manualApxDefs.length).padStart(2, '0') + ' — bấm chọn mục/bảng để đưa vào');
        };
        if (manClr) manClr.onclick = function(){ manualAssign = {}; renderLayoutAndFit(false); flashToast('↺ Đã trả toàn bộ nội dung về Văn bản chính'); };
        if (manChk) manChk.onchange = function(){ directPickOn = !!manChk.checked; markPickableNodes(); renderLayoutAndFit(false); };
        if (manRngBtn && manFrom && manTo) manRngBtn.onclick = function(){
          var a = Number(manFrom.value), b = Number(manTo.value);
          if (isNaN(a) || isNaN(b)) return;
          var lo = Math.min(a, b), hi = Math.max(a, b), tgt = ensureManualDef(manualTargetApxId);
          var added = 0;
          for (var i = lo; i <= hi; i++) {
            if (origNodes[i] && origNodes[i].nodeType === 1 && !isLockedTopNode(origNodes[i], i) && !(origNodes[i].classList && origNodes[i].classList.contains('brk'))) {
              manualAssign[i] = tgt.id;
              added++;
            }
          }
          if (added) {
            // Tự gợi ý tên Phụ lục nếu vẫn là tên mặc định và khối đầu là tiêu đề mục
            if (/^(BẢNG SỐ LIỆU ĐÍNH KÈM|PHỤ LỤC ĐÍNH KÈM)/i.test(tgt.title) && isHeadEl(origNodes[lo])) {
              tgt.title = cleanTitle(origNodes[lo].textContent) || tgt.title;
            }
            renderLayoutAndFit(false);
            flashToast('📎 Đã tách ' + added + ' khối sang ' + tgt.title);
          }
        };
        if (manCards) {
          manCards.addEventListener('change', function(e){
            var t = e.target;
            if (t.dataset.manTitle) {
              var d = manualApxDefs.find(function(x){ return x.id === t.dataset.manTitle; });
              if (d) { d.title = t.value.trim() || 'PHỤ LỤC ĐÍNH KÈM'; renderLayoutAndFit(false); }
            } else if (t.dataset.manOr) {
              var d2 = manualApxDefs.find(function(x){ return x.id === t.dataset.manOr; });
              if (d2) { d2.orient = t.value === 'portrait' ? 'portrait' : 'landscape'; renderLayoutAndFit(false); }
            }
          });
          manCards.addEventListener('click', function(e){
            var bEmp = e.target.closest('[data-man-empty]');
            if (bEmp) {
              var idE = bEmp.dataset.manEmpty;
              Object.keys(manualAssign).forEach(function(k){ if (manualAssign[k] === idE) delete manualAssign[k]; });
              renderLayoutAndFit(false);
              flashToast('↩️ Đã trả các khối của phụ lục về Văn bản chính');
              return;
            }
            var bDel = e.target.closest('[data-man-del]');
            if (bDel) {
              var idD = bDel.dataset.manDel;
              Object.keys(manualAssign).forEach(function(k){ if (manualAssign[k] === idD) delete manualAssign[k]; });
              manualApxDefs = manualApxDefs.filter(function(x){ return x.id !== idD; });
              ensureManualDef(manualTargetApxId);
              renderLayoutAndFit(false);
            }
          });
        }

        // Bấm trực tiếp lên từng mục/bảng trên tờ giấy xem trước khi bật chế độ Tách bằng tay
        contentHost.addEventListener('click', function(e){
          if (apxMode !== 'manual' || !directPickOn) return;
          var blk = e.target && e.target.closest ? e.target.closest('[data-nd-blk]') : null;
          if (!blk) return;
          e.preventDefault();
          var idx = Number(blk.getAttribute('data-nd-blk'));
          if (isNaN(idx) || !origNodes[idx]) return;
          if (manualAssign[idx]) {
            delete manualAssign[idx];
            renderLayoutAndFit(false);
            flashToast('↩️ Đã trả khối về Văn bản chính');
          } else {
            var tgt = ensureManualDef(manualTargetApxId);
            manualAssign[idx] = tgt.id;
            if (/^(BẢNG SỐ LIỆU ĐÍNH KÈM|PHỤ LỤC ĐÍNH KÈM)/i.test(tgt.title)) {
              if (isHeadEl(origNodes[idx])) tgt.title = cleanTitle(origNodes[idx].textContent) || tgt.title;
              else if (isDataTbl(origNodes[idx]) && idx > 0 && isHeadEl(origNodes[idx - 1])) tgt.title = cleanTitle(origNodes[idx - 1].textContent) || tgt.title;
            }
            renderLayoutAndFit(false);
            var numIdx = manualApxDefs.indexOf(tgt) + 1;
            flashToast('📎 Đã tách sang Phụ lục ' + String(numIdx).padStart(2, '0'));
          }
        });

        // Gắn sự kiện danh sách phần / khối trong #ndSecList
        var secList = document.getElementById('ndSecList');
        if (secList) {
          secList.addEventListener('change', function(e){
            var t = e.target;
            if (t.dataset.manBlk !== undefined) {
              var bIdx = Number(t.dataset.manBlk);
              if (t.value) manualAssign[bIdx] = t.value;
              else delete manualAssign[bIdx];
              renderLayoutAndFit(false);
              return;
            }
            if (t.dataset.spOr !== undefined) {
              var p = partsState[Number(t.dataset.spOr)];
              if (p) { p.orient = t.value === 'landscape' ? 'landscape' : 'portrait'; renderLayoutAndFit(false); }
            } else if (t.dataset.spBrk !== undefined) {
              var p2 = partsState[Number(t.dataset.spBrk)];
              if (p2) { p2.pageBreak = !!t.checked; renderLayoutAndFit(false); }
            } else if (t.dataset.spApx !== undefined) {
              var p3 = partsState[Number(t.dataset.spApx)];
              if (p3) {
                p3.appendix = !!t.checked;
                if (p3.appendix && p3.cols >= 6) p3.orient = 'landscape';
                apxMode = partsState.some(function(x){ return x.appendix; }) ? 'auto' : 'off';
                renderLayoutAndFit(false);
              }
            } else if (t.dataset.spApxt !== undefined) {
              var p4 = partsState[Number(t.dataset.spApxt)];
              if (p4) { p4.apxTitle = t.value.trim() || p4.title; renderLayoutAndFit(false); }
            }
          });
        }

        var spAdd = document.getElementById('ndSplitAddBtn'), spRst = document.getElementById('ndSplitResetBtn'), spSel = document.getElementById('ndSplitSel');
        if (spAdd && spSel) spAdd.onclick = function(){
          var v = Number(spSel.value);
          if (!isNaN(v) && v > 0) { customBreakIdxSet[v] = true; buildPartsFromOrig(true); renderLayoutAndFit(false); }
        };
        if (spRst) spRst.onclick = function(){ customBreakIdxSet = {}; buildPartsFromOrig(true); renderLayoutAndFit(false); };

        window.__ndSetOrient = function(ornt){ applyPreset(ornt); };
        window.addEventListener('beforeprint', function(){ try { autoFitAllSections(false, null); } catch(e) {} });

        // Khởi tạo lần đầu
        captureOriginalNodes();
        buildPartsFromOrig(false);
        if (initMode === 'mixed' || initMode === 'appendix' || initMode === 'appendix_manual') applyPreset(initMode);
        else renderLayoutAndFit(true);
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function(){ autoFitAllSections(true, null); applyViewportPreviewScale(); }).catch(function(){});
        }
        setTimeout(function(){ autoFitAllSections(true, null); applyViewportPreviewScale(); }, 200);
      })();
    <\/script>`;

    let finalHtml;
    const vpMeta = /name\s*=\s*["']viewport["']/i.test(rawHtml) ? '' : '<meta name="viewport" content="width=device-width, initial-scale=1.0">';
    const headInject = `${vpMeta}<style id="ndSmartBarStyle">${barCss}</style><style id="ndDynPageStyle">${buildPageRuleCss(initOrient)}</style></head>`;
    const mergeBodyTag = (attrs) => {
      const addCls = `nd-smart-host nd-orient-${initOrient}`;
      if (/\bclass\s*=\s*"([^"]*)"/i.test(attrs)) {
        return `<body${attrs.replace(/\bclass\s*=\s*"([^"]*)"/i, (_, c0) => `class="${c0} ${addCls}"`)}>`;
      }
      if (/\bclass\s*=\s*'([^']*)'/i.test(attrs)) {
        return `<body${attrs.replace(/\bclass\s*=\s*'([^']*)'/i, (_, c0) => `class="${c0} ${addCls}"`)}>`;
      }
      return `<body${attrs} class="${addCls}">`;
    };
    if (bodyMatch) {
      const bAttrs = bodyMatch[1] || '';
      const bInner = bodyMatch[2] || '';
      const wrappedBody = hasInnerPage
        ? `${barHtml}<div id="ndSmartSheet" class="nd-smart-sheet is-wrap-only">${bInner}</div>`
        : `${barHtml}<div id="ndSmartSheet" class="nd-smart-sheet">${bInner}</div>`;
      const withHead = /<\/head>/i.test(rawHtml)
        ? rawHtml.replace(/<\/head>/i, () => headInject)
        : rawHtml.replace(/<body\b/i, () => `<head>${headInject}<body`);
      finalHtml = withHead.replace(/<body[^>]*>[\s\S]*<\/body>/i, () => `${mergeBodyTag(bAttrs)}${wrappedBody}${ctrlScript}</body>`);
    } else {
      finalHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>${titleTxt}</title>${headInject}<body class="nd-smart-host nd-orient-${initOrient}">${barHtml}<div id="ndSmartSheet" class="nd-smart-sheet">${rawHtml}</div>${ctrlScript}</body></html>`;
    }

    const winW = (initOrient === 'landscape' || initMode !== 'uniform') ? 1240 : 1020;
    const win = o.preWin && !o.preWin.closed ? o.preWin : window.open('', '_blank', `width=${winW},height=840`);
    if (win && !win.closed) {
      win.document.open();
      win.document.write(finalHtml);
      win.document.close();
      try { win.focus(); } catch (e) {}
      return { ok: true, orient: initOrient, mode: initMode, detected: det };
    }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed; right:0; bottom:0; width:1px; height:1px; border:0; opacity:0;';
    document.body.appendChild(f);
    const d = f.contentDocument || f.contentWindow.document;
    d.open();
    d.write(finalHtml);
    d.close();
    setTimeout(() => {
      const rm = () => { try { f.remove(); } catch (e) {} };
      try { f.contentWindow.addEventListener('afterprint', rm, { once: true }); } catch (e) {}
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
      setTimeout(rm, 60000);
    }, 450);
    return { ok: true, orient: initOrient, mode: initMode, detected: det, viaIframe: true };
  }

  // ===== CHUẨN HÓA NGẮT DÒNG TÊN CƠ QUAN / ĐƠN VỊ CHUẨN NĐ 30 (KHÔNG BAO GIỜ RỚT 1 CHỮ ĐƠN LẺ NHƯ "NAI") =====
  const ND30_JOIN_PAIRS = [
    ['ĐỒNG', 'NAI'], ['THÀNH', 'PHỐ'], ['BỆNH', 'VIỆN', 'PHỔI'], ['BỆNH', 'VIỆN'], ['SỞ', 'Y', 'TẾ'], ['BỘ', 'Y', 'TẾ'],
    ['HỒ', 'CHÍ', 'MINH'], ['BIÊN', 'HÒA'], ['PHƯỚC', 'TÂN'], ['CẤP', 'CỨU'], ['CÔNG', 'ĐOÀN'],
    ['CƠ', 'SỞ'], ['ĐẢNG', 'BỘ'], ['CHI', 'BỘ'], ['VIỆT', 'NAM'], ['TRUNG', 'TÂM'],
    ['PHÒNG', 'KHÁM'], ['ỦY', 'BAN'], ['NHÂN', 'DÂN'], ['HỘI', 'ĐỒNG'], ['HSTC', '-', 'CĐ'],
    ['CC', '–', 'HSTC', '–', 'CĐ'], ['CC', '-', 'HSTC', '-', 'CĐ'],
  ];
  function ndSplitOrgBalanced(rawLine, maxChars) {
    const s = String(rawLine || '').replace(/\s+/g, ' ').trim();
    const lim = Math.max(14, Number(maxChars) || 27);
    if (!s || s.length <= lim) return [s];
    const words = s.split(' ');
    if (words.length <= 2) return [s];
    const up = words.map((w) => w.toLocaleUpperCase('vi-VN'));
    // Đánh dấu các ranh giới giữa từ (idx = số từ bên trái) không được phép cắt đôi cụm từ ghép
    const noBreakAfter = new Set();
    for (let i = 0; i < up.length; i++) {
      for (let p = 0; p < ND30_JOIN_PAIRS.length; p++) {
        const pair = ND30_JOIN_PAIRS[p];
        if (i + pair.length <= up.length) {
          let match = true;
          for (let k = 0; k < pair.length; k++) {
            if (up[i + k] !== pair[k]) { match = false; break; }
          }
          if (match) {
            for (let k = 1; k < pair.length; k++) noBreakAfter.add(i + k);
          }
        }
      }
      if (words[i] === '-' || words[i] === '–') {
        if (i > 0) noBreakAfter.add(i);
        if (i + 1 < words.length) noBreakAfter.add(i + 1);
      }
    }
    const pickBestCut = (loW, hiW) => {
      let bestIdx = -1, bestScore = 1e9;
      for (let i = loW; i <= hiW; i++) {
        const left = words.slice(0, i).join(' ');
        const right = words.slice(i).join(' ');
        let score = Math.abs(left.length - right.length);
        // Phạt nặng nếu rớt 1 từ đơn lẻ ở đầu hoặc cuối
        if (i === 1 || i === words.length - 1) score += 200;
        // Phạt nếu cắt đôi cụm từ ghép tiếng Việt
        if (noBreakAfter.has(i)) score += 120;
        // Ưu tiên cả 2 dòng đều gọn trong ngưỡng lim
        if (left.length > lim) score += (left.length - lim) * 6;
        if (right.length > lim) score += (right.length - lim) * 6;
        // Ưu tiên ngắt ngay trước "THÀNH PHỐ" / "TỈNH" / "BỆNH VIỆN" / "KHOA"
        if (up[i] === 'THÀNH' || up[i] === 'TỈNH' || up[i] === 'BỆNH' || up[i] === 'KHOA') score -= 8;
        if (score < bestScore) { bestScore = score; bestIdx = i; }
      }
      return bestIdx;
    };
    const cut = pickBestCut(1, words.length - 1);
    if (cut <= 0 || cut >= words.length) return [s];
    const l1 = words.slice(0, cut).join(' ');
    const l2 = words.slice(cut).join(' ');
    // Nếu vẫn còn dòng quá dài (> lim + 12) thì chia tiếp 1 lần nữa
    const out = [];
    if (l1.length > lim + 12) out.push(...ndSplitOrgBalanced(l1, lim)); else out.push(l1);
    if (l2.length > lim + 12) out.push(...ndSplitOrgBalanced(l2, lim)); else out.push(l2);
    return out;
  }

  function ndFormatOrgHtml(text, opts) {
    const o = typeof opts === 'number' ? { maxChars: opts } : (opts || {});
    // Giới hạn 30 ký tự/dòng: tên dài luôn được ngắt chủ động, không để trình duyệt tự rớt chữ (kể cả khổ ngang)
    const maxChars = Math.min(Number(o.maxChars) || 27, 30);
    const upper = o.upper !== false;
    const raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if (!raw) return '';
    const escTxt = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const lines = [];
    raw.split('\n').forEach((part) => {
      const p = part.trim();
      if (!p) return;
      const t = upper ? p.toLocaleUpperCase('vi-VN') : p;
      ndSplitOrgBalanced(t, maxChars).forEach((ln) => lines.push(escTxt(ln)));
    });
    return lines.join('<br>');
  }

  // Chuyển tên cơ quan viết IN HOA toàn bộ (lưu ở Quốc hiệu/Đầu trang) sang viết hoa đúng Phụ lục II NĐ 30/2020/NĐ-CP khi chèn vào nội dung văn bản
  function ndProperOrgName(raw) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    const letters = s.replace(/[^A-Za-zÀ-ỹĐđ]/g, '');
    // Nếu người dùng đã gõ chữ thường/hoa sẵn (không phải IN HOA toàn bộ) thì giữ nguyên
    if (!letters || letters !== letters.toLocaleUpperCase('vi-VN')) return s;
    const KEEP_ACR = new Set([
      'CC', 'HSTC', 'CĐ', 'TCHC', 'KHTH', 'KSNK', 'VT', 'TBYT', 'SYT', 'BYT', 'UBND', 'HĐND',
      'BVP', 'KCC', 'TĐKT', 'CME', 'ĐD', 'BS', 'ĐDHC', 'PTĐD', 'BSTK', 'CSSK', 'YHCT', 'HSCC', 'ICU', 'VN', 'TP', 'TPHCM',
    ]);
    const LOWER_WORDS = new Set(['của', 'và', 'về', 'tại', 'trong', 'theo', 'cho', 'các', 'tỉnh', 'thành', 'phố', 'huyện', 'quận', 'thị', 'xã', 'phường', 'viện', 'cấp', 'cứu', 'hồi', 'sức', 'tích', 'cực', 'chống', 'độc', 'nội', 'ngoại', 'dược', 'dưỡng', 'điều', 'hành', 'chính', 'tổ', 'chức', 'kế', 'hoạch', 'tổng', 'hợp', 'vật', 'tư', 'trang', 'thiết', 'bị', 'tế', 'cơ', 'sở', 'trung', 'tâm', 'khám', 'chữa', 'bệnh', 'đa', 'chuyên', 'lao', 'nhi', 'sản', 'mắt', 'da', 'liễu', 'tâm', 'thần', 'truyền', 'nhiễm', 'công', 'đoàn', 'đảng', 'bộ', 'chi', 'phòng', 'ban', 'khoa', 'đơn', 'vị', 'nhân', 'dân', 'ủy']);
    const PROPER_NOUNS = new Set(['đồng', 'nai', 'biên', 'hòa', 'phước', 'tân', 'long', 'bình', 'thành', 'xuân', 'lộc', 'trảng', 'bom', 'nhơn', 'trạch', 'vĩnh', 'cửu', 'định', 'quán', 'tân', 'phú', 'cẩm', 'mỹ', 'thống', 'nhất', 'việt', 'nam', 'hồ', 'chí', 'minh', 'hà', 'nội', 'phổi', 'y']);
    const capFirst = (w) => w ? (w.charAt(0).toLocaleUpperCase('vi-VN') + w.slice(1)) : w;
    const tokens = s.split(' ');
    const out = tokens.map((tok, idx) => {
      const m = tok.match(/^([^A-Za-zÀ-ỹĐđ]*)([A-Za-zÀ-ỹĐđ]+)([^A-Za-zÀ-ỹĐđ]*)$/);
      if (!m) return tok;
      const [, pre, core, post] = m;
      const up = core.toLocaleUpperCase('vi-VN');
      const low = core.toLocaleLowerCase('vi-VN');
      if (KEEP_ACR.has(up)) return pre + up + post;
      const prevLow = idx > 0 ? tokens[idx - 1].replace(/[^A-Za-zÀ-ỹĐđ]/g, '').toLocaleLowerCase('vi-VN') : '';
      const nextLow = idx + 1 < tokens.length ? tokens[idx + 1].replace(/[^A-Za-zÀ-ỹĐđ]/g, '').toLocaleLowerCase('vi-VN') : '';
      // Đầu cụm hoặc sau dấu gạch ngang: viết hoa chữ cái đầu
      if (idx === 0 || tokens[idx - 1] === '-' || tokens[idx - 1] === '–' || tokens[idx - 1] === '/') {
        return pre + capFirst(low) + post;
      }
      // "thành phố" / "tỉnh" luôn viết thường trong tên cơ quan chuẩn NĐ 30 (VD: Bệnh viện Phổi thành phố Đồng Nai)
      if ((low === 'thành' && nextLow === 'phố') || (low === 'phố' && prevLow === 'thành')) {
        return pre + low + post;
      }
      // "Bệnh viện", "Sở Y tế", "Khoa Cấp cứu"
      if (low === 'cấp' && prevLow === 'khoa') return pre + capFirst(low) + post;
      if (low === 'hồi' && (prevLow === '-' || prevLow === '–' || tokens[idx - 1] === '-' || tokens[idx - 1] === '–')) return pre + capFirst(low) + post;
      if (PROPER_NOUNS.has(low)) return pre + capFirst(low) + post;
      if (LOWER_WORDS.has(low)) return pre + low + post;
      return pre + capFirst(low) + post;
    });
    return out.join(' ');
  }

  window.ndProperOrgName = ndProperOrgName;
  window.ndFormatOrgHtml = ndFormatOrgHtml;
  window.htmlToDocxBlob = htmlToDocxBlob;
  window.downloadHtmlAsDocx = downloadHtmlAsDocx;
  window.ndDetectBestOrient = ndDetectBestOrient;
  window.ndOpenSmartPrint = ndOpenSmartPrint;
})();
