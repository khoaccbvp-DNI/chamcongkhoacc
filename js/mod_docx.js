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
    for (let i = 0; i < cssRules.length; i++) {
      if (cssMatchSafe(el, cssRules[i].sel)) Object.assign(out, cssRules[i].decls);
    }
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
    const marTop = isA5 ? 567 : 1134;
    const marRight = isA5 ? 709 : 850;
    const marBottom = isA5 ? 680 : 1134;
    const marLeft = isA5 ? 1134 : 1701;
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
      if (cls && (cls.contains('no-print') || cls.contains('nd-pr-bar') || cls.contains('mso-hdr-wrap'))) return true;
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
      spAttrs.push(`w:line="${po.line || 276}"`, 'w:lineRule="auto"');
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
      const isLayoutTbl = cls.contains('hdr') || cls.contains('nd-hdr') || cls.contains('vb-nd-hdr')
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
      // Tự co cỡ chữ & lề ô bảng rộng vừa khít bề rộng vùng in NĐ 30 (A4 Dọc 165mm / A4 Ngang 252mm)
      const avgColTw = Math.floor(tblW / Math.max(1, maxCols));
      let dataCellPadX = 70, dataCellPadY = 55;
      if (!isLayoutTbl && maxCols >= 6) {
        if (avgColTw < 650) {
          tblFmt.sz = Math.min(tblFmt.sz || 22, 14); // 7pt cho bảng siêu nhiều cột
          dataCellPadX = 24; dataCellPadY = 30;
        } else if (avgColTw < 950) {
          tblFmt.sz = Math.min(tblFmt.sz || 22, 16); // 8pt
          dataCellPadX = 36; dataCellPadY = 38;
        } else if (avgColTw < 1250) {
          tblFmt.sz = Math.min(tblFmt.sz || 22, 18); // 9pt
          dataCellPadX = 48; dataCellPadY = 45;
        } else if (avgColTw < 1550) {
          tblFmt.sz = Math.min(tblFmt.sz || 22, 20); // 10pt
          dataCellPadX = 56; dataCellPadY = 48;
        }
      }
      const tblBdr = isLayoutTbl
        ? '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>'
        : '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';

      const cellMar = isLayoutTbl
        ? '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="20" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="20" w:type="dxa"/></w:tblCellMar>'
        : `<w:tblCellMar><w:top w:w="${dataCellPadY}" w:type="dxa"/><w:left w:w="${dataCellPadX}" w:type="dxa"/><w:bottom w:w="${dataCellPadY}" w:type="dxa"/><w:right w:w="${dataCellPadX}" w:type="dxa"/></w:tblCellMar>`;

      const tblJc = isCenteredAutoTbl ? '<w:jc w:val="center"/>' : '';
      const tblLayout = isCenteredAutoTbl ? '<w:tblLayout w:type="autofit"/>' : '<w:tblLayout w:type="fixed"/>';
      const tblWAttr = isCenteredAutoTbl ? '<w:tblW w:w="0" w:type="auto"/>' : `<w:tblW w:w="${tblW}" w:type="dxa"/>`;
      const tblGrid = `<w:tblGrid>${colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;

      const rowsXml = gridRows.map((gr) => {
        const trPr = `<w:trPr>${gr.isHead ? '<w:tblHeader/>' : ''}<w:cantSplit/></w:trPr>`;
        const tcsXml = gr.cells.map((cell) => {
          let cellW = 0;
          for (let k = 0; k < cell.colSpan; k++) cellW += (colWidths[cell.colIdx + k] || 800);
          const tcPr = [];
          tcPr.push(isCenteredAutoTbl ? '<w:tcW w:w="0" w:type="auto"/>' : `<w:tcW w:w="${cellW}" w:type="dxa"/>`);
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

          // Vertical align
          const va = (cell.st['vertical-align'] || (cell.td && cell.td.getAttribute('valign')) || (isLayoutTbl ? 'top' : 'middle')).toLowerCase();
          tcPr.push(`<w:vAlign w:val="${va === 'top' ? 'top' : (va === 'bottom' ? 'bottom' : 'center')}"/>`);

          if (cell.vMergeCont) {
            return `<w:tc><w:tcPr>${tcPr.join('')}</w:tcPr><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p></w:tc>`;
          }

          const cellFmt = deriveTextFmt(cell.td, tblFmt, cell.st);
          const cellAlign = mapAlign(cell.st['text-align'] || (cell.isTh ? 'center' : (isLayoutTbl ? 'center' : 'left'))) || (cell.isTh ? 'center' : 'left');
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
        out += makeParagraphXml('', { before: 0, after: Math.min(180, mSides.bottom - 60), line: 100 });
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
              xml += makeParagraphXml('', { before: 0, after: Math.max(120, hTw), line: 120 });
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
            const after = mSides.bottom !== null ? mSides.bottom : (c.inTable ? 0 : (tag === 'P' ? 120 : 40));
            const keepNext = cls.contains('sh') || cls.contains('sec-h') || cls.contains('sec') || cls.contains('nd-bb-sec') || cls.contains('title-main');
            xml += makeParagraphXml(runs, {
              jc,
              before,
              after,
              indentLeft: mSides.left || 0,
              firstLine,
              line: c.inTable ? 252 : 280,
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

    const rootEl = doc.querySelector('.WordSection1, .Section1, .page') || doc.body;
    const baseFmt = { bold: false, italic: false, underline: false, sz: defaultSz, color: '000000', upper: false };
    let bodyXml = rootEl ? convertChildren(rootEl, contentW, baseFmt, { jc: '', inTable: false }) : '';
    if (!bodyXml) bodyXml = '<w:p/>';

    const showPageNum = o.pageNumbers !== false && !isA5;
    const sectPr = '<w:sectPr>'
      + (showPageNum ? '<w:headerReference w:type="first" r:id="rIdHdr1"/><w:headerReference w:type="default" r:id="rIdHdr2"/>' : '')
      + `<w:pgSz w:w="${pageW}" w:h="${pageH}"${isLandscape ? ' w:orient="landscape"' : ''}/>`
      + `<w:pgMar w:top="${marTop}" w:right="${marRight}" w:bottom="${marBottom}" w:left="${marLeft}" w:header="567" w:footer="567" w:gutter="0"/>`
      + (showPageNum ? '<w:titlePg/>' : '')
      + '</w:sectPr>';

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

  // ===== TỰ ĐỘNG NHẬN DIỆN KHỔ GIẤY (DỌC / NGANG) & CỬA SỔ XEM TRƯỚC IN THÔNG MINH (CHUẨN NĐ 30/2020/NĐ-CP) =====
  const LAYOUT_TBL_RE = /\b(nd-hdr|vb-nd-hdr|hdr|nd-ctr|nd-sig|sign|sign-tbl|nd-qr-tbl)\b/i;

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

  function ndOpenSmartPrint(docHtml, opts) {
    const o = opts || {};
    const rawHtml = String(docHtml || '');
    const paper = o.paper === 'A5' ? 'A5' : 'A4';
    const det = ndDetectBestOrient(rawHtml);
    const isAuto = !o.orient || o.orient === 'auto';
    const initOrient = isAuto ? det.orient : (o.orient === 'landscape' ? 'landscape' : 'portrait');
    const marginCss = o.marginCss || (paper === 'A5' ? '10mm 12.5mm 12mm 20mm' : '20mm 15mm 20mm 30mm');
    const showPageNum = o.pageNumbers !== false && paper !== 'A5';
    const initFit1 = !!o.fitOnePage;
    const titleTxt = String(o.title || 'Xem trước & In văn bản (NĐ 30)').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
    const cleanFileName = String(o.fileName || '').trim();
    const autoBaseHint = isAuto
      ? `✨ Tự chọn: ${paper} ${initOrient === 'landscape' ? 'Ngang' : 'Dọc'} (${det.reason})`
      : `Khổ giấy: ${paper} ${initOrient === 'landscape' ? 'Ngang' : 'Dọc'}`;

    const buildPageRuleCss = (ornt) => {
      const pgNum = showPageNum
        ? '@top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; }'
        : '';
      return `@page { size: ${paper} ${ornt}; margin: ${marginCss}; ${pgNum} }${showPageNum ? ' @page :first { @top-center { content: none; } }' : ''}`;
    };

    const previewW = (ornt) => {
      if (paper === 'A5') return ornt === 'landscape' ? '210mm' : '148mm';
      return ornt === 'landscape' ? '297mm' : '210mm';
    };

    const hasCustomBar = /class="[^"]*\bno-print\b/.test(rawHtml);
    const barCss = `
      .nd-smart-sheet, .nd-smart-sheet * { box-sizing: border-box; }
      .nd-pr-bar { position: sticky; top: 0; z-index: 9999; max-width: ${previewW(initOrient)}; margin: 0 auto 12px; background: linear-gradient(135deg, #1e3a8a, #0369a1); color: #fff; padding: 8px 12px; border-radius: 9px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 12.5px; box-shadow: 0 3px 10px rgba(15,23,42,.22); }
      .nd-pr-bar .nd-pr-info { display: flex; flex-direction: column; gap: 2px; min-width: 190px; flex: 1 1 240px; }
      .nd-pr-bar .nd-pr-t { font-weight: 800; font-size: 13px; }
      .nd-pr-bar .nd-pr-h { font-size: 11.4px; opacity: .94; line-height: 1.3; }
      .nd-pr-bar .nd-pr-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .nd-pr-bar .nd-ogrp { display: inline-flex; background: rgba(255,255,255,.16); border: 1px solid rgba(255,255,255,.32); border-radius: 7px; padding: 2px; gap: 2px; }
      .nd-pr-bar .nd-obtn { border: none; background: transparent; color: #e0f2fe; font-weight: 700; font-size: 12px; padding: 4px 9px; border-radius: 5px; cursor: pointer; }
      .nd-pr-bar .nd-obtn.on { background: #fff; color: #1e3a8a; font-weight: 900; box-shadow: 0 1px 3px rgba(0,0,0,.18); }
      .nd-pr-bar .nd-fbtn { border: 1px solid rgba(255,255,255,.38); background: rgba(255,255,255,.14); color: #fff; font-weight: 700; font-size: 11.8px; padding: 5px 9px; border-radius: 7px; cursor: pointer; }
      .nd-pr-bar .nd-fbtn.on { background: #10b981; border-color: #6ee7b7; color: #fff; font-weight: 900; }
      .nd-pr-bar .nd-pbtn { border: none; border-radius: 7px; padding: 6px 12px; font-size: 12.5px; font-weight: 800; cursor: pointer; }
      .nd-pr-bar .nd-pbtn.pr { background: #facc15; color: #0f172a; }
      .nd-pr-bar .nd-pbtn.wd { background: #fff; color: #1d4ed8; }
      body.nd-smart-host { background: #cbd5e1 !important; padding: 12px !important; margin: 0 !important; }
      .nd-smart-sheet { width: ${previewW(initOrient)}; max-width: 100%; margin: 0 auto 16px; background: #fff; padding: ${marginCss}; box-shadow: 0 3px 16px rgba(15,23,42,.22); border-radius: 3px; }
      .nd-smart-sheet.is-wrap-only { padding: 0; background: transparent; box-shadow: none; }
      .nd-smart-sheet img, .nd-smart-sheet svg, .nd-smart-sheet canvas { max-width: 100%; height: auto; }
      /* Tự căn chỉnh chuẩn NĐ 30 khi đổi Dọc / Ngang */
      table.nd-fit-tbl { width: 100% !important; max-width: 100% !important; border-collapse: collapse; }
      table.nd-fit-tbl th, table.nd-fit-tbl td { white-space: normal !important; word-break: break-word; overflow-wrap: anywhere; }
      table.nd-fit-tbl col { width: auto !important; }
      table.nd-fit-tbl.nd-fit-tight th, table.nd-fit-tbl.nd-fit-tight td { padding: 1.8pt 2.2pt !important; line-height: 1.2 !important; }
      table.nd-fit-hdr { width: 100% !important; max-width: 100% !important; }
      table.nd-fit-hdr .nd-org-u, table.nd-fit-hdr .org-u, table.nd-fit-hdr .org-p { white-space: normal !important; }
      table.nd-fit-sig { width: 100% !important; max-width: 100% !important; page-break-inside: avoid; break-inside: avoid; }
      table.nd-fit-sig td { white-space: normal !important; word-break: break-word; }
      body.nd-orient-landscape .qr-grid { grid-template-columns: repeat(3, 1fr) !important; }
      body.nd-orient-portrait .qr-grid { grid-template-columns: repeat(2, 1fr) !important; }
      /* Căn chỉnh bảng chấm công / chấm trực (.pm-page) chuẩn NĐ 30 ở cả A4 Dọc và A4 Ngang */
      body.nd-smart-host .pm-page { width: ${previewW(initOrient)}; max-width: 100%; margin: 0 auto 14px; background: #fff; padding: ${marginCss}; box-shadow: 0 3px 16px rgba(15,23,42,.22); border-radius: 3px; }
      body.nd-orient-portrait .pm-head-nd { flex-wrap: wrap !important; row-gap: 2.5mm; }
      body.nd-orient-portrait .pm-head-nd .pm-nd-l { order: 1; width: 43% !important; }
      body.nd-orient-portrait .pm-head-nd .pm-nd-r { order: 2; width: 55% !important; }
      body.nd-orient-portrait .pm-head-nd .pm-title { order: 3; flex: 0 0 100% !important; width: 100% !important; margin-top: 1mm; }
      body.nd-orient-portrait .pm-head-nd .pm-nd-l .org-p, body.nd-orient-portrait table.pm-ctr td.org-u { white-space: normal !important; }
      body.nd-orient-portrait .pm-legend-grid { grid-template-columns: repeat(3, 1fr) !important; }
      body.nd-orient-portrait .pm-sign { gap: 2mm; }
      body.nd-orient-portrait .pm-sign > div { min-width: 0 !important; flex: 1 1 0; font-size: 8pt !important; }
      ${hasCustomBar ? '.no-print { display: none !important; }' : ''}
      @media print {
        .nd-pr-bar, .no-print { display: none !important; }
        body.nd-smart-host { background: #fff !important; padding: 0 !important; margin: 0 !important; }
        .nd-smart-sheet { width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
        .page, .a4-sheet, body.nd-smart-host .pm-page { width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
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
        <div class="nd-ogrp" role="group" aria-label="Hướng giấy in">
          <button type="button" class="nd-obtn${initOrient === 'portrait' ? ' on' : ''}" id="ndBtnPort">📄 ${paper} Dọc</button>
          <button type="button" class="nd-obtn${initOrient === 'landscape' ? ' on' : ''}" id="ndBtnLand">📄 ${paper} Ngang</button>
        </div>
        <button type="button" class="nd-fbtn${initFit1 ? ' on' : ''}" id="ndBtnFit1" title="Tự co vừa gọn trong 1 trang giấy khi cần">📐 Vừa 1 trang</button>
        ${cleanFileName ? `<button type="button" class="nd-pbtn wd" id="ndBtnDocx">📝 Tải Word (.docx)</button>` : ''}
        <button type="button" class="nd-pbtn pr" id="ndBtnDoPrint">🖨️ In ngay / Lưu PDF</button>
      </div>
    </div>`;

    const safeJs = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
    const marginLabel = marginCss === '20mm 15mm 20mm 30mm'
      ? 'Chuẩn NĐ 30 (Lề 20/15/20/30mm)'
      : ('Lề giấy: ' + marginCss);

    const ctrlScript = `<script>
      (function(){
        var curOrient = ${safeJs(initOrient)};
        var paper = ${safeJs(paper)};
        var marginCss = ${safeJs(marginCss)};
        var marginLbl = ${safeJs(marginLabel)};
        var baseHint = ${safeJs(autoBaseHint)};
        var showPg = ${safeJs(showPageNum)};
        var fitOnePage = ${safeJs(initFit1)};
        var HDR_RE = /\\b(nd-hdr|vb-nd-hdr|hdr)\\b/i;
        var SIG_RE = /\\b(nd-sig|sign|sign-tbl)\\b/i;
        var SKIP_TBL_RE = /\\b(nd-hdr|vb-nd-hdr|hdr|nd-ctr|pm-ctr|nd-sig|sign|sign-tbl|nd-qr-tbl)\\b/i;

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

        function resetAutoFit(){
          document.querySelectorAll('[data-nd-af]').forEach(function(el){
            el.style.removeProperty('font-size');
            el.style.removeProperty('zoom');
            el.style.removeProperty('width');
            el.style.removeProperty('table-layout');
            el.classList.remove('nd-fit-tbl', 'nd-fit-tight', 'nd-fit-hdr', 'nd-fit-sig');
            el.removeAttribute('data-nd-af');
          });
          document.querySelectorAll('.nd-smart-sheet, .page, .a4-sheet, .pm-page').forEach(function(el){
            el.style.removeProperty('zoom');
          });
        }

        function getSheetNodes(){
          var pages = Array.prototype.slice.call(document.querySelectorAll('.page, .a4-sheet, .pm-page'));
          if (pages.length) return pages;
          var sh = document.getElementById('ndSmartSheet');
          return sh ? [sh] : [document.body];
        }

        function autoFitLayout(isInit){
          resetAutoFit();
          var dm = dimsMm(curOrient);
          var mg = parseMarginsMm(marginCss);
          var availW = Math.max(220, Math.floor(mmToPx(dm.w - mg.l - mg.r)) - 2);
          var availH = Math.max(220, Math.floor(mmToPx(dm.h - mg.t - mg.b)) - 2);
          var sheets = getSheetNodes();
          var minTblPt = null, scaledPct = 100, didFit1 = false;

          sheets.forEach(function(sheet){
            var cs = window.getComputedStyle ? window.getComputedStyle(sheet) : null;
            var padX = cs ? ((parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)) : 0;
            var sheetAvailW = (sheet.clientWidth && (sheet.clientWidth - padX) > 200)
              ? Math.min(availW, Math.floor(sheet.clientWidth - padX) - 1)
              : availW;

            // 1) Căn chỉnh Quốc hiệu - Tiêu ngữ chuẩn NĐ 30 không tràn lề
            sheet.querySelectorAll('table').forEach(function(tbl){
              if (tbl.parentElement && tbl.parentElement.closest('table')) return;
              var cls = String(tbl.className || '');
              if (HDR_RE.test(cls)) {
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  tbl.classList.add('nd-fit-hdr');
                  tbl.setAttribute('data-nd-af', '1');
                  if (tbl.scrollWidth > sheetAvailW + 1) {
                    var rH = Math.max(0.68, Math.min(1, (sheetAvailW - 1) / tbl.scrollWidth));
                    tbl.style.zoom = rH.toFixed(4);
                  }
                }
                return;
              }
              if (SIG_RE.test(cls)) {
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  tbl.classList.add('nd-fit-sig');
                  tbl.setAttribute('data-nd-af', '1');
                  var sSteps = [12, 11, 10, 9.5, 9];
                  for (var si = 0; si < sSteps.length && tbl.scrollWidth > sheetAvailW + 1; si++) {
                    tbl.style.fontSize = sSteps[si] + 'pt';
                  }
                  if (tbl.scrollWidth > sheetAvailW + 1) {
                    var rS = Math.max(0.68, Math.min(1, (sheetAvailW - 1) / tbl.scrollWidth));
                    tbl.style.zoom = rS.toFixed(4);
                  }
                }
                return;
              }
              if (SKIP_TBL_RE.test(cls)) return;
              // 2) Căn chỉnh bảng dữ liệu vừa khít chiều ngang trang in (giữ nguyên cỡ chữ 13pt của văn bản hành chính)
              if (tbl.scrollWidth > sheetAvailW + 1) {
                tbl.classList.add('nd-fit-tbl');
                tbl.setAttribute('data-nd-af', '1');
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  var steps = [11, 10.5, 10, 9.5, 9, 8.5, 8, 7.5, 7];
                  for (var k = 0; k < steps.length && tbl.scrollWidth > sheetAvailW + 1; k++) {
                    if (steps[k] <= 9) tbl.classList.add('nd-fit-tight');
                    tbl.style.fontSize = steps[k] + 'pt';
                    minTblPt = (minTblPt === null) ? steps[k] : Math.min(minTblPt, steps[k]);
                  }
                }
                if (tbl.scrollWidth > sheetAvailW + 1) {
                  var ratio = Math.max(0.42, Math.min(1, (sheetAvailW - 2) / tbl.scrollWidth));
                  tbl.style.zoom = ratio.toFixed(4);
                  scaledPct = Math.min(scaledPct, Math.round(ratio * 100));
                }
              }
            });

            // 3) Tùy chọn nén gọn vừa 1 trang giấy (bật mặc định cho bảng chấm công/chấm trực, tùy chọn cho văn bản)
            if (fitOnePage) {
              var padY = cs ? ((parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0)) : 0;
              var innerH = Math.max(0, sheet.scrollHeight - padY);
              var innerW = Math.max(0, sheet.scrollWidth - padX);
              var rW = innerW > sheetAvailW + 2 ? ((sheetAvailW - 2) / innerW) : 1;
              var rH = innerH > availH + 2 ? ((availH - 4) / innerH) : 1;
              var r1 = Math.min(rW, rH);
              if (r1 < 0.995) {
                r1 = Math.max(0.50, r1);
                sheet.style.zoom = r1.toFixed(4);
                scaledPct = Math.min(scaledPct, Math.round(r1 * 100));
                didFit1 = true;
              }
            }
          });

          var ht = document.getElementById('ndPrHint');
          if (ht) {
            var fitNote = didFit1
              ? ('✅ Đã căn vừa 1 trang (' + scaledPct + '%)')
              : (scaledPct < 100
                ? ('✅ Tự căn vừa trang (' + (minTblPt ? (minTblPt + 'pt · ') : '') + scaledPct + '%)')
                : (minTblPt
                  ? ('✅ Tự căn bảng vừa trang (' + minTblPt + 'pt)')
                  : '✅ Vừa khít trang'));
            var prefix = isInit ? baseHint : ('Đang chọn: ' + paper + ' ' + (curOrient === 'landscape' ? 'Ngang' : 'Dọc'));
            ht.textContent = prefix + ' · ' + marginLbl + ' · ' + fitNote;
          }
        }

        function applyOrient(ornt, isInit){
          curOrient = ornt === 'landscape' ? 'landscape' : 'portrait';
          var pgNum = showPg ? '@top-center { content: counter(page); font-family: "Times New Roman", Times, serif; font-size: 13pt; font-weight: normal; font-style: normal; color: #000; vertical-align: bottom; padding-bottom: 6pt; }' : '';
          var st = document.getElementById('ndDynPageStyle');
          if (st) st.textContent = '@page { size: ' + paper + ' ' + curOrient + '; margin: ' + marginCss + '; ' + pgNum + ' }' + (showPg ? ' @page :first { @top-center { content: none; } }' : '');
          var dm = dimsMm(curOrient);
          var w = dm.w + 'mm';
          var bar = document.getElementById('ndPrBar'); if (bar) bar.style.maxWidth = w;
          var sh = document.getElementById('ndSmartSheet'); if (sh) sh.style.width = w;
          document.querySelectorAll('.page, .a4-sheet, .pm-page').forEach(function(el){ el.style.width = w; });
          document.body.classList.remove('nd-orient-portrait', 'nd-orient-landscape');
          document.body.classList.add('nd-orient-' + curOrient);
          var bp = document.getElementById('ndBtnPort'), bl = document.getElementById('ndBtnLand'), bf1 = document.getElementById('ndBtnFit1');
          if (bp) bp.classList.toggle('on', curOrient === 'portrait');
          if (bl) bl.classList.toggle('on', curOrient === 'landscape');
          if (bf1) bf1.classList.toggle('on', !!fitOnePage);
          autoFitLayout(isInit);
        }

        window.__ndSetOrient = function(ornt){ applyOrient(ornt, false); };
        var bp = document.getElementById('ndBtnPort'), bl = document.getElementById('ndBtnLand'), bf1 = document.getElementById('ndBtnFit1'), bpr = document.getElementById('ndBtnDoPrint'), bwd = document.getElementById('ndBtnDocx');
        if (bp) bp.onclick = function(){ applyOrient('portrait', false); };
        if (bl) bl.onclick = function(){ applyOrient('landscape', false); };
        if (bf1) bf1.onclick = function(){ fitOnePage = !fitOnePage; bf1.classList.toggle('on', fitOnePage); autoFitLayout(false); };
        if (bpr) bpr.onclick = function(){ autoFitLayout(false); window.focus(); window.print(); };
        window.addEventListener('beforeprint', function(){ try { autoFitLayout(false); } catch(e) {} });
        if (bwd) bwd.onclick = function(){
          try {
            if (window.opener && typeof window.opener.downloadHtmlAsDocx === 'function') {
              var clone = document.documentElement.cloneNode(true);
              ['#ndPrBar', '#ndSmartBarStyle', '#ndDynPageStyle'].forEach(function(sel){ var el = clone.querySelector(sel); if (el) el.remove(); });
              clone.querySelectorAll('script').forEach(function(s){ s.remove(); });
              clone.querySelectorAll('[data-nd-af]').forEach(function(el){
                el.style.removeProperty('zoom');
                el.classList.remove('nd-fit-tbl', 'nd-fit-tight', 'nd-fit-hdr', 'nd-fit-sig');
                el.removeAttribute('data-nd-af');
              });
              clone.querySelectorAll('.nd-smart-sheet, .page, .a4-sheet, .pm-page').forEach(function(el){
                el.style.removeProperty('zoom');
                el.style.removeProperty('width');
              });
              if (clone.body) clone.body.classList.remove('nd-smart-host', 'nd-orient-portrait', 'nd-orient-landscape');
              window.opener.downloadHtmlAsDocx('<!DOCTYPE html>' + clone.outerHTML, ${safeJs(cleanFileName || 'VanBan_ND30')}, { landscape: curOrient === 'landscape', paper: paper, pageNumbers: showPg });
            } else { alert('Không kết nối được trình xuất .docx từ trang chính.'); }
          } catch(e) { alert('Lỗi xuất Word: ' + (e && e.message || e)); }
        };
        applyOrient(curOrient, true);
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(function(){ autoFitLayout(true); }).catch(function(){});
        }
        setTimeout(function(){ autoFitLayout(true); }, 180);
      })();
    <\/script>`;

    let finalHtml;
    const headInject = `<style id="ndSmartBarStyle">${barCss}</style><style id="ndDynPageStyle">${buildPageRuleCss(initOrient)}</style></head>`;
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

    const winW = initOrient === 'landscape' ? 1220 : 980;
    const win = o.preWin && !o.preWin.closed ? o.preWin : window.open('', '_blank', `width=${winW},height=820`);
    if (win && !win.closed) {
      win.document.open();
      win.document.write(finalHtml);
      win.document.close();
      try { win.focus(); } catch (e) {}
      return { ok: true, orient: initOrient, detected: det };
    }
    // Popup bị chặn -> in trực tiếp qua iframe ẩn với tự căn chỉnh đúng hướng giấy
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
    }, 420);
    return { ok: true, orient: initOrient, detected: det, viaIframe: true };
  }

  window.htmlToDocxBlob = htmlToDocxBlob;
  window.downloadHtmlAsDocx = downloadHtmlAsDocx;
  window.ndDetectBestOrient = ndDetectBestOrient;
  window.ndOpenSmartPrint = ndOpenSmartPrint;
})();
