// Grainwise — printable aiming targets (MIL and MOA), sized for the distance
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   TARGETS (v0.18)
   A tiny vector-PDF writer (no library, works offline): Helvetica and
   Helvetica-Bold, WinAnsi text, rectangles and lines. Grid sizes are
   exact at 100 yd: 1 mil = 3.6 in; 1 MOA = 1.0472 in (true MOA,
   100 yd × tan 1′). Print at Actual size; each sheet carries an inch
   and a metric scale bar to check.
   The Range day card can fill each target's log panel from a test
   session: one target per card (step / charge), with CBTO, COAL
   (measured, or ~estimated from the fit record), shots and jump.
   ================================================================= */
const HELV_W = { F1: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], F2: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556] }; // widths, chars 32–255, per 1000 em
const TGT = {
  mil: { sq: 0.36, n: 6, light: 5, dark: 3, every: 1, bracket: 5, lbl: i => (i / 10).toFixed(1), unit: 'mil', title: '100-YARD MIL TARGET',
    head: '1 square = 0.1 mil = 0.36 in = 9.14 mm at 100 yd  ·  1 mil = 3.6 in = 9.14 cm', bar: { len: 3.6, ticks: 10, major: 5, txt: 'SCALE CHECK (inches): bar must measure 3.60 in (1 mil at 100 yd).' } },
  moa: { sq: 0.25 * 1.0472, n: 8, light: 7, dark: 4, every: 2, lbl: i => String(i / 4), unit: 'MOA', title: '100-YARD MOA TARGET',
    head: '1 square = 0.25 MOA = 0.262 in = 6.65 mm at 100 yd  ·  1 MOA = 1.047 in', bar: { len: 4 * 1.0472, ticks: 16, major: 4, txt: 'SCALE CHECK: bar must measure 4.19 in (4 MOA at 100 yd).' } }
};
// Text → WinAnsi-safe string (anything outside Latin-1 becomes a close ASCII stand-in or ?)
function pdfSafe(s) {
  return String(s ?? '').replace(/[–—−]/g, '-').replace(/≈/g, '~').replace(/…/g, '...').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/′/g, "'").replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
}
function pdfTextW(s, font, size) { const t = HELV_W[font]; let w = 0; for (const ch of pdfSafe(s)) { const c = ch.charCodeAt(0); w += t[c - 32] ?? 556; } return w * size / 1000; }
function pdfFit(s, font, size, maxW) { s = pdfSafe(s); if (pdfTextW(s, font, size) <= maxW) return s; while (s.length && pdfTextW(s + '...', font, size) > maxW) s = s.slice(0, -1); return s + '...'; }
// Minimal PDF builder: pages of content-stream operators
function pdfBuilder() {
  const pages = []; let ops = null; const f = n => (Math.round(n * 100) / 100).toString();
  const hex = h => { const v = parseInt(h.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255].map(x => f(x)).join(' '); };
  const P = {
    page() { ops = []; pages.push(ops); },
    fill(h) { ops.push(hex(h) + ' rg'); }, stroke(h) { ops.push(hex(h) + ' RG'); }, lw(w) { ops.push(f(w) + ' w'); },
    dash(on) { ops.push(on ? '[4 4] 0 d' : '[] 0 d'); },
    rect(x, y, w, h, mode) { ops.push(f(x) + ' ' + f(y) + ' ' + f(w) + ' ' + f(h) + ' re ' + (mode || 'f')); },
    line(x1, y1, x2, y2) { ops.push(f(x1) + ' ' + f(y1) + ' m ' + f(x2) + ' ' + f(y2) + ' l S'); },
    text(x, y, s, font, size, align) {
      s = pdfSafe(s); const w = pdfTextW(s, font, size); if (align === 'c') x -= w / 2; else if (align === 'r') x -= w;
      ops.push('BT /' + font + ' ' + f(size) + ' Tf ' + f(x) + ' ' + f(y) + ' Td (' + s.replace(/[\\()]/g, m => '\\' + m) + ') Tj ET');
    },
    bytes(titleTxt) {
      const objs = [], off = [];
      objs.push('<< /Type /Catalog /Pages 2 0 R >>');
      const kids = pages.map((_, i) => (5 + i * 2) + ' 0 R').join(' ');
      objs.push('<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>');
      objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      pages.forEach((p, i) => {
        const body = p.join('\n');
        objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>');
        objs.push('<< /Length ' + body.length + ' >>\nstream\n' + body + '\nendstream');
      });
      objs.push('<< /Title (' + pdfSafe(titleTxt).replace(/[\\()]/g, m => '\\' + m) + ') /Producer (Grainwise) >>');
      let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
      objs.forEach((o, i) => { off.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
      const xref = out.length;
      out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
      out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info ' + objs.length + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
      const b = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255; return b;
    }
  };
  return P;
}
const TG_INK = '#000000', TG_MUTE = '#555555', TG_GRID = '#8a8a8a', TG_LIGHT = '#c9c9c9', TG_DARK = '#3a3a3a', TG_RULE = '#9a9a9a';
// targets: [{ title, values: [..] }]; values line up with tgFields()
function tgFields() { return ['Date', 'Rifle', 'Recipe / load', 'Powder & charge (' + unitOf('mass_gr') + ')', 'CBTO (' + unitOf('len_in') + ')', 'COAL (' + unitOf('len_in') + ')', 'Test & step', 'Shots fired', 'Distance (yd)', 'Group c-t-c (' + unitOf('len_in') + ')', 'Notes', '']; }
// ---- Distance scaling (v0.19.3) ----
// Every part of the target is sized in angle, not inches: at d yards each square is sq × d/100 inches,
// so the white centre window, the black arms and the 0.5 mil bracket look the same in the scope at any
// distance. The grid keeps its angular size (±0.6 mil / ±2 MOA) and is cut at the edge of the paper
// when it no longer fits: whole squares only, counted from the centre.
const TG_MIN_YD = 25, TG_MAX_YD = 600;
const tgDist = d => { d = Math.round(+d); return d >= TG_MIN_YD && d <= TG_MAX_YD ? d : 100; };
// Layout for one target: half-size room in points → squares that fit, and the sizes of each part
function tgGeom(unit, dist, halfRoomPt) {
  const T = TGT[unit] || TGT.mil, k = tgDist(dist) / 100, IN = 72, SQ = T.sq * IN * k;
  const N = Math.max(1, Math.min(T.n, Math.floor(halfRoomPt / SQ + 1e-9)));
  return { T, k, SQ, N, g: N * SQ, light: Math.min(T.light, N), dark: Math.min(T.dark, Math.max(1, N - 1)),
    bracket: T.bracket && T.bracket <= N ? T.bracket : 0, t: 0.10 * IN * k, ext: 0.18 * IN * Math.min(k, 2), lwk: Math.min(2.5, Math.max(1, k)) };
}
const tgSqTxt = (unit, dist) => { const T = TGT[unit] || TGT.mil, k = tgDist(dist) / 100, inch = T.sq * k;
  return unit === 'moa' ? '1 square = 0.25 MOA = ' + inch.toFixed(3) + ' in at ' + tgDist(dist) + ' yd  ·  1 MOA = ' + (1.0472 * k).toFixed(2) + ' in'
    : '1 square = 0.1 mil = ' + inch.toFixed(2) + ' in = ' + (inch * 25.4).toFixed(1) + ' mm at ' + tgDist(dist) + ' yd  ·  1 mil = ' + (3.6 * k).toFixed(1) + ' in'; };
function tgDraw(P, cx, cy, G) {
  const { T, SQ, N, g, t, ext, lwk } = G;
  P.fill('#ffffff'); P.rect(cx - g, cy - g, 2 * g, 2 * g);
  P.fill(TG_LIGHT); P.rect(cx - G.light * SQ, cy - G.light * SQ, 2 * G.light * SQ, 2 * G.light * SQ);
  P.fill(TG_DARK); P.rect(cx - G.dark * SQ, cy - G.dark * SQ, 2 * G.dark * SQ, 2 * G.dark * SQ);
  P.fill('#ffffff'); P.rect(cx - SQ, cy - SQ, 2 * SQ, 2 * SQ);
  P.stroke(TG_GRID); P.lw(0.5 * lwk);
  for (let i = -N; i <= N; i++) { P.line(cx + i * SQ, cy - g, cx + i * SQ, cy + g); P.line(cx - g, cy + i * SQ, cx + g, cy + i * SQ); }
  P.stroke(TG_RULE); P.lw(0.35 * lwk); P.line(cx, cy - SQ, cx, cy + SQ); P.line(cx - SQ, cy, cx + SQ, cy);
  P.fill(TG_INK);
  [[cx - t / 2, cy + SQ, t, g - SQ + ext], [cx - t / 2, cy - g - ext, t, g - SQ + ext], [cx + SQ, cy - t / 2, g - SQ + ext, t], [cx - g - ext, cy - t / 2, g - SQ + ext, t]].forEach(r => P.rect(...r));
  // Bracketing frame (MIL): black square at ±0.5 mil, and a 0.1 mil white gap in each arm centred on 0.5 mil,
  // so the reticle's 0.5 mil hash marks sit centred in white windows like the crosshair does in the middle.
  if (G.bracket) { const b = G.bracket * SQ, e = 0.5 * lwk;
    P.stroke(TG_INK); P.lw(0.9 * lwk); P.rect(cx - b, cy - b, 2 * b, 2 * b, 'S');
    P.fill('#ffffff'); // gaps drawn last so no line crosses them
    [[cx - t / 2 - e, cy + b - SQ / 2, t + 2 * e, SQ], [cx - t / 2 - e, cy - b - SQ / 2, t + 2 * e, SQ], [cx + b - SQ / 2, cy - t / 2 - e, SQ, t + 2 * e], [cx - b - SQ / 2, cy - t / 2 - e, SQ, t + 2 * e]].forEach(r => P.rect(...r));
  }
  P.stroke(TG_MUTE); P.lw(0.8); P.rect(cx - g, cy - g, 2 * g, 2 * g, 'S');
  P.fill(TG_MUTE);
  for (let i = 1; i <= N; i++) { if (i % T.every) continue; const s = T.lbl(i);
    for (const sg of [-1, 1]) { const x = cx + sg * i * SQ, y = cy + sg * i * SQ - 2.3; // label sits on its grid line
      P.text(x, cy + g + 4, s, 'F1', 6.5, 'c'); P.text(x, cy - g - 10, s, 'F1', 6.5, 'c'); P.text(cx - g - 4, y, s, 'F1', 6.5, 'r'); P.text(cx + g + 4, y, s, 'F1', 6.5); } }
  P.text(cx - g - 6, cy + g + 13, T.unit, 'F2', 7, 'r');
}
// Log panel: fields[from..to) in one column of width colW
function tgPanel(P, x, top, tg, colW, rowH, from, to, withTitle) {
  const IN = 72, fields = tgFields(), vals = tg.values || [];
  if (withTitle) { P.fill(TG_INK); P.text(x, top - 18, pdfFit(tg.title, 'F2', 20, colW), 'F2', 20); }
  let y = top - (withTitle ? 46 : 18); const valX = Math.min(1.32 * IN, colW * 0.45);
  for (let i = from; i < to; i++) { const lab = fields[i];
    P.fill(TG_MUTE); if (lab) P.text(x, y + 3, lab, 'F1', 8.5);
    P.stroke(TG_RULE); P.lw(0.6); P.line(x, y, x + colW, y);
    const v = vals[i]; P.fill(TG_INK);
    if (v && lab === 'Notes') { /* notes go on the open line below */ }
    else if (v) P.text(x + valX, y + 3, pdfFit(v, 'F2', 9.5, colW - valX - 2), 'F2', 9.5);
    if (!lab && vals[i - 1]) P.text(x, y + 3, pdfFit(vals[i - 1], 'F2', 9.5, colW - 2), 'F2', 9.5);
    y -= rowH;
  }
}
function tgScaleBars(P, unit, bx, by, metricX, metricY, inchTxtBelow) {
  const T = TGT[unit] || TGT.mil, IN = 72, BL = T.bar.len * IN, SQ0 = T.sq * IN, CM = IN / 2.54;
  P.fill(TG_INK); P.rect(bx, by, BL, 0.07 * IN);
  for (let k = 0; k <= T.bar.ticks; k++) { const maj = k % T.bar.major === 0; P.rect(bx + k * SQ0 - 0.4, by - (maj ? 0.06 : 0.03) * IN, 0.8, (maj ? 0.06 : 0.03) * IN); }
  if (inchTxtBelow) { P.text(bx, by - 0.06 * IN - 10, T.bar.txt, 'F2', 7.5); }
  else { P.text(bx + BL + 6, by, T.bar.txt, 'F2', 8); P.fill(TG_MUTE); P.text(bx + BL + 6, by - 10, 'If not, reprint at Actual size / 100%, not Fit to page.', 'F1', 8); }
  P.fill(TG_INK); P.stroke(TG_INK); P.rect(metricX, metricY, 6 * CM, 0.05 * IN);
  for (let k = 0; k <= 60; k++) { const h = (k % 10 === 0 ? 0.13 : k % 5 === 0 ? 0.09 : 0.05) * IN; P.lw(k % 10 === 0 ? 0.7 : 0.4); P.line(metricX + k * CM / 10, metricY, metricX + k * CM / 10, metricY - h); }
  for (let k = 0; k <= 6; k++) P.text(metricX + k * CM, metricY - 0.13 * IN - 7, String(k), 'F1', 6.5, 'c');
  P.text(metricX + 6 * CM + 4, metricY - 0.13 * IN - 7, 'cm', 'F1', 6.5);
  P.text(metricX, metricY + 0.12 * IN, 'SCALE CHECK (metric): must measure 6.0 cm', 'F2', 8);
}
// opts: { dist: yards (default 100), per: 1 or 2 targets per sheet (2 only when the target fits: ≤ 100 yd) }
function tgPerSheet(dist, per) { return tgDist(dist) <= 100 && +per !== 1 ? 2 : 1; }
function buildTargetPDF(unit, targets, opts) {
  opts = opts || {}; const dist = tgDist(opts.dist ?? 100), per = tgPerSheet(dist, opts.per ?? 2);
  const T = TGT[unit] || TGT.mil, IN = 72, W = 612, H = 792;
  const P = pdfBuilder(), list = targets.length ? targets : [{ title: 'Target A' }, { title: 'Target B' }].slice(0, per);
  const title = (dist + '-YARD ' + (unit === 'moa' ? 'MOA' : 'MIL') + ' TARGET'), head = tgSqTxt(unit, dist), sheets = Math.ceil(list.length / per);
  const aim = 'Aim: center the crosshair in the white window, aligned with the black arms. Set parallax at ' + dist + ' yd. Circle holes in the dark box before photos.';
  for (let p = 0; p < list.length; p += per) {
    P.page();
    P.fill(TG_INK); P.text(0.45 * IN, H - 0.45 * IN, 'GRAINWISE  ·  ' + title, 'F2', 11);
    P.fill(TG_MUTE); P.text(W - 0.45 * IN, H - 0.45 * IN, head, 'F1', 8.5, 'r');
    if (per === 2) {
      // Two per sheet (the original 100-yard layout), each target scaled to the distance
      const G = tgGeom(unit, dist, TGT[unit === 'moa' ? 'moa' : 'mil'].n * T.sq * IN), cx = 0.55 * IN + T.n * T.sq * IN + 0.05 * IN, px = 5.35 * IN;
      tgScaleBars(P, unit, 0.45 * IN, H - 0.70 * IN, px, 0.70 * IN, false);
      [H - 0.98 * IN, H / 2 - 0.42 * IN].forEach((top, k) => {
        const tg = list[p + k] || { title: 'Target ' + (k ? 'B' : 'A') };
        tgDraw(P, cx, top - 0.12 * IN - T.n * T.sq * IN, G); tgPanel(P, px, top + 0.05 * IN, tg, 2.75 * IN, 0.29 * IN, 0, 12, true);
      });
      P.stroke('#b0b0b0'); P.lw(0.6); P.dash(true); P.line(0.45 * IN, H / 2 - 0.2 * IN, W - 0.45 * IN, H / 2 - 0.2 * IN); P.dash(false);
    } else {
      // One per sheet: the target as large as the page allows, log panel in two columns underneath.
      // Budget (pt): header and scale bars down to 696; grid labels need 14 above and 24 below; panel 30–150.
      const bars = H - 0.80 * IN, gridTop = H - 96, gridBottom = 172, half = (gridTop - gridBottom) / 2;
      tgScaleBars(P, unit, 0.45 * IN, bars, 4.45 * IN, bars, true);
      const G = tgGeom(unit, dist, half), cy = gridTop - half;
      tgDraw(P, W / 2, cy, G);
      if (G.N < T.n) { P.fill(TG_MUTE); P.text(W / 2, cy - G.g - (G.ext > 14 ? G.ext + 10 : 24), 'Grid shown to ±' + T.lbl(G.N) + ' ' + T.unit + ' (cut to fit the page at ' + dist + ' yd)', 'F1', 7.5, 'c'); }
      const tg = list[p] || { title: 'Target A' }, colW = 3.45 * IN, panelTop = 150;
      P.fill(TG_INK); P.text(0.45 * IN, panelTop - 16, pdfFit(tg.title, 'F2', 18, 7 * IN), 'F2', 18);
      tgPanel(P, 0.45 * IN, panelTop - 20, tg, colW, 16, 0, 6, false);
      tgPanel(P, 0.45 * IN + colW + 0.25 * IN, panelTop - 20, tg, colW, 16, 6, 12, false);
    }
    P.fill(TG_MUTE); P.text(0.45 * IN, 0.28 * IN, pdfFit(aim, 'F1', 8, 6.3 * IN), 'F1', 8);
    P.text(W - 0.45 * IN, 0.28 * IN, 'Sheet ' + (p / per + 1) + ' of ' + sheets, 'F1', 8, 'r');
  }
  return P.bytes('Grainwise ' + title.toLowerCase());
}
/* --- From a session: one target per card --- */
const TG_SHORT = { general: 'String', ladder: 'Ladder', ocw: 'OCW', seating: 'Seating', group: 'Group' };
function targetsFromSession(s, dist) {
  const fa = byId('firearms', s.firearmId), rc = byId('recipes', s.recipeId), bu = sesBullet(s), pw = byId('powders', sesPowder(s)), t = testTypeOf(s);
  const cards = (s.strings || []).filter(st => st.charge != null || st.cbto != null);
  const lab = { seating: 'Step', ocw: 'Charge', ladder: 'Charge', group: 'Group', general: 'String' }[t];
  const n = (q, si, dp) => si == null ? '' : fmtN(fromSI(q, si), UNITS === 'imp' ? dp : Q[q][UNITS].dp, UNITS === 'imp' ? dp : Q[q][UNITS].dp);
  return cards.map((st, i) => {
    const o = fa ? fitCheck(fa, bu, st.cbto, st.coal) : null;
    const coal = st.coal != null ? n('len_in', st.coal, 3) : o && o.coal != null ? '~' + n('len_in', o.coal, 3) + ' (est.)' : '';
    const notes = [o && o.jump != null ? (o.jump >= 0 ? n('len_in', o.jump, 3) + ' ' + unitOf('len_in') + ' off jam' : 'INTO the lands') : '', o && o.magRoom != null && o.magRoom < -1e-7 ? 'too long for magazine' : ''].filter(Boolean).join(' · ');
    return { title: lab + ' ' + (i + 1) + (cards.length > 1 ? ' of ' + cards.length : ''), values: [s.date || '', fa ? fa.name : '', rc ? rc.name : refName('bullets', bu),
      [pw ? pw.name : '', n('mass_gr', st.charge, 1)].filter(Boolean).join(' '), n('len_in', st.cbto, 3), coal, TG_SHORT[t] + ' · ' + (i + 1) + ' of ' + cards.length,
      st.planned ? String(st.planned) : '', String(tgDist(dist ?? 100)), '', notes, ''] };
  });
}
/* --- Range day card --- */
function tgSessions() {
  const td = today();
  const ss = D.sessions.filter(s => !s.archived && (s.strings || []).some(st => st.charge != null || st.cbto != null));
  const up = ss.filter(s => (s.date || '') >= td).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const past = ss.filter(s => (s.date || '') < td).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return { up, past };
}
function tgDefaults() {
  if (!S.tg) { const { up } = tgSessions(); S.tg = { ses: up[0] ? up[0].id : '', unit: null, sheets: 2, dist: tgDist(getMeta('tgDist') || 100), per: +(getMeta('tgPer') || 2) }; }
  if (S.tg.dist == null) S.tg.dist = 100; if (S.tg.per == null) S.tg.per = 2;
  if (S.tg.ses && !byId('sessions', S.tg.ses)) S.tg.ses = '';
  const s = byId('sessions', S.tg.ses), fa = s && byId('firearms', s.firearmId);
  const unit = S.tg.unit || (fa && fa.scopeUnit === 'MOA' ? 'moa' : fa && fa.scopeUnit === 'MIL' ? 'mil' : getMeta('tgUnit') || 'mil');
  return { s, unit };
}
function tgCard() {
  const { up, past } = tgSessions(), { s, unit } = tgDefaults(), dist = tgDist(S.tg.dist), per = tgPerSheet(dist, S.tg.per);
  const opt = x => '<option value="' + esc(x.id) + '"' + (S.tg.ses === x.id ? ' selected' : '') + '>' + esc((x.date || '') + ' · ' + TEST_TYPES[testTypeOf(x)] + ' · ' + (x.strings || []).filter(st => st.charge != null || st.cbto != null).length + ' cards' + (x.recipeId ? ' · ' + refName('recipes', x.recipeId) : '')) + '</option>';
  const n = s ? targetsFromSession(s, dist).length : 0, sh = Math.ceil(n / per);
  const info = (s ? n + ' target' + (n === 1 ? '' : 's') + ' on ' + sh + ' sheet' + (sh === 1 ? '' : 's') + '. Each log panel is filled from its card: charge, CBTO, COAL (measured, or ~estimated from the fit record), planned shots and jump to the lands.' : 'Blank log panels to fill in by hand.') +
    ' ' + tgSqTxt(unit, dist).split('  ·  ')[0] + '.' + (dist > 100 ? ' One target per sheet, sized so it looks the same in the scope as the 100-yard target does at 100 yards.' : '');
  return '<div class="card"><h3>Targets</h3><p class="muted small" style="margin-top:0">Aiming targets sized for the distance, saved as a PDF. Print at <b>Actual size / 100%</b> and check the scale bars before shooting.</p>' +
    '<div class="cg"><label class="cf"><span>Reticle</span><select id="tgUnit"><option value="mil"' + (unit === 'mil' ? ' selected' : '') + '>MIL (mrad)</option><option value="moa"' + (unit === 'moa' ? ' selected' : '') + '>MOA</option></select></label>' +
    '<label class="cf"><span>Distance (yd)</span><input id="tgDist" type="text" inputmode="numeric" autocomplete="off" value="' + esc(dist) + '"></label></div>' +
    '<div class="row" style="margin-top:6px;gap:6px">' + [100, 200, 300].map(d => '<button class="chip' + (d === dist ? ' on' : '') + '" data-act="tgD" data-d="' + d + '" style="min-width:64px;min-height:40px">' + d + ' yd</button>').join('') + '</div>' +
    '<div class="cg" style="margin-top:8px"><label class="cf"><span>Targets per sheet</span><select id="tgPer"' + (dist > 100 ? ' disabled' : '') + '><option value="2"' + (per === 2 ? ' selected' : '') + '>2 per sheet</option><option value="1"' + (per === 1 ? ' selected' : '') + '>1 per sheet</option></select></label>' +
    '<label class="cf"><span>Fill in from</span><select id="tgSes"><option value="">Blank — fill in by hand</option>' +
    (up.length ? '<optgroup label="Today and upcoming">' + up.map(opt).join('') + '</optgroup>' : '') + (past.length ? '<optgroup label="Earlier sessions">' + past.map(opt).join('') + '</optgroup>' : '') + '</select></label></div>' +
    (s ? '' : '<div class="cg" style="margin-top:8px"><label class="cf"><span>Sheets</span><input id="tgSheets" type="text" inputmode="numeric" value="' + esc(S.tg.sheets) + '"></label></div>') +
    '<p class="small" id="tgInfo" style="margin:8px 0">' + esc(info) + '</p><div class="row"><button class="pri" data-act="tgSave">Save targets PDF</button></div></div>';
}
async function saveBinary(name, bytes) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  if (dlP) {
    const dl = await dlP;
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); toast('Saved ' + name); return true; }
      catch (e) { const c = e && e.code; toast(c === 'declined' ? 'Save cancelled' : c === 'rate_limited' ? 'Another save is open — try again' : c === 'host_unavailable' ? 'This app can\'t save files — open Grainwise in a browser or on a computer' : 'Could not save the PDF (' + (c || e) + ')'); return false; }
    }
    toast('Saving files isn\'t available here'); return false;
  }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('Downloaded ' + name); return true; }
  catch (e) { toast('Could not save the PDF'); return false; }
}
document.addEventListener('change', async e => {
  if (!e.target || !S.tg) return;
  if (e.target.id === 'tgSes') { S.tg.ses = e.target.value; S.tg.unit = null; render(); return; }
  if (e.target.id === 'tgUnit') { S.tg.unit = e.target.value; try { await setMeta('tgUnit', e.target.value); } catch (err) {} return; }
  if (e.target.id === 'tgSheets') { const v = Math.round(+e.target.value); S.tg.sheets = v >= 1 && v <= 20 ? v : 2; }
  if (e.target.id === 'tgDist') { const v = Math.round(+e.target.value); if (!(v >= TG_MIN_YD && v <= TG_MAX_YD)) toast('Distance must be ' + TG_MIN_YD + '–' + TG_MAX_YD + ' yd'); else { S.tg.dist = v; try { await setMeta('tgDist', v); } catch (err) {} } render(); return; }
  if (e.target.id === 'tgPer') { S.tg.per = +e.target.value; try { await setMeta('tgPer', S.tg.per); } catch (err) {} render(); return; }
});
document.addEventListener('click', async e => {
  const bd = e.target.closest('[data-act="tgD"]');
  if (bd && S.tg) { S.tg.dist = tgDist(bd.dataset.d); try { await setMeta('tgDist', S.tg.dist); } catch (err) {} render(); return; }
  const b = e.target.closest('[data-act="tgSave"]'); if (!b) return;
  try {
    const { s } = tgDefaults(), unit = ($('#tgUnit') || {}).value || 'mil';
    const de = $('#tgDist'); if (de) { const v = Math.round(+de.value); if (v >= TG_MIN_YD && v <= TG_MAX_YD) S.tg.dist = v; }
    const dist = tgDist(S.tg.dist), per = tgPerSheet(dist, S.tg.per);
    if (!s) { const el = $('#tgSheets'); const v = el ? Math.round(+el.value) : S.tg.sheets; S.tg.sheets = v >= 1 && v <= 20 ? v : 2; }
    const list = s ? targetsFromSession(s, dist) : Array.from({ length: S.tg.sheets * per }, (_, i) => ({ title: 'Target ' + String.fromCharCode(65 + (i % 26)) }));
    const name = 'grainwise-targets-' + unit + '-' + dist + 'yd-' + (s ? (s.date || today()) + '-' + testTypeOf(s) : 'blank') + '.pdf';
    await saveBinary(name, buildTargetPDF(unit, list, { dist, per }));
  } catch (err) { console.error(err); toast('Could not make the PDF: ' + (err && err.message || err)); }
});

/* --- Box labels for a test session (v0.20.0) ---
   One label per card (charge or seating step) so every box or bag of test rounds says exactly what is in it.
   Sheets: Avery 5160 (30 per sheet, 1 x 2-5/8 in), Avery 5163 (10 per sheet, 2 x 4 in), or plain paper with
   cut lines (10 per sheet). 'Start at label' skips used labels on a part sheet. Optional loading checklist page. */
const LB_STOCK = {
  a5160: { name: 'Avery 5160 / 8160 · 30 per sheet (1 × 2⅝ in)', cols: 3, rows: 10, w: 2.625, h: 1, left: 0.1875, top: 0.5, dx: 2.75, dy: 1, cut: false },
  a5163: { name: 'Avery 5163 / 8163 · 10 per sheet (2 × 4 in)', cols: 2, rows: 5, w: 4, h: 2, left: 0.15625, top: 0.5, dx: 4.1875, dy: 2, cut: false },
  plain: { name: 'Plain paper · 10 per sheet with cut lines', cols: 2, rows: 5, w: 4, h: 2, left: 0.15625, top: 0.5, dx: 4.1875, dy: 2, cut: true }
};
const lbStock = k => LB_STOCK[k] ? k : 'a5160';
// [{ head, big, lines: [..], rounds, step }] from a session's cards
function labelsFromSession(s) {
  const fa = byId('firearms', s.firearmId), rc = byId('recipes', s.recipeId), bu = byId('bullets', sesBullet(s)), pw = byId('powders', sesPowder(s)), pr = byId('primers', s.primerId || (rc || {}).primerId), t = testTypeOf(s);
  const cards = (s.strings || []).filter(st => st.charge != null || st.cbto != null);
  const n = (q, si, dp) => si == null ? '' : fmtN(fromSI(q, si), UNITS === 'imp' ? dp : Q[q][UNITS].dp, UNITS === 'imp' ? dp : Q[q][UNITS].dp);
  const gr = unitOf('mass_gr'), li = unitOf('len_in');
  const bul = bu ? [bu.maker, bu.weight != null ? n('mass_gr', bu.weight, 0) + ' ' + gr : '', bu.model].filter(Boolean).join(' ') : '';
  return cards.map((st, i) => {
    const o = fa ? fitCheck(fa, bu ? bu.id : null, st.cbto, st.coal) : null;
    const coal = st.coal != null ? n('len_in', st.coal, 3) : o && o.coal != null ? '~' + n('len_in', o.coal, 3) : '';
    const jump = o && o.jump != null ? (o.jump >= 0 ? n('len_in', o.jump, 3) + ' off jam' : 'INTO LANDS') : '';
    return {
      head: (TG_SHORT[t] || 'Test') + ' ' + (i + 1) + '/' + cards.length + (s.date ? ' · ' + s.date : ''),
      big: [st.charge != null ? n('mass_gr', st.charge, 1) + ' ' + gr : '', pw ? pw.name : ''].filter(Boolean).join(' '),
      lines: [
        [st.cbto != null ? 'CBTO ' + n('len_in', st.cbto, 3) : '', coal ? 'COAL ' + coal : '', jump].filter(Boolean).join(' · '),
        [fa ? fa.name : '', bul].filter(Boolean).join(' · '),
        [pw && pw.lot ? 'lot ' + pw.lot : '', pr ? [pr.maker, pr.model].filter(Boolean).join(' ') : ''].filter(Boolean).join(' · ')
      ].filter(Boolean),
      rounds: st.planned || null, step: i + 1, charge: st.charge, cbto: st.cbto
    };
  });
}
function buildLabelsPDF(labels, opts) {
  opts = opts || {}; const K = LB_STOCK[lbStock(opts.stock)], IN = 72, H = 792, per = K.cols * K.rows;
  const copies = Math.max(1, Math.min(10, Math.round(+opts.copies || 1))), start = Math.max(1, Math.min(per, Math.round(+opts.start || 1)));
  const list = []; labels.forEach(l => { for (let c = 0; c < copies; c++) list.push(Object.assign({ copy: copies > 1 ? (c + 1) + '/' + copies : '' }, l)); });
  const P = pdfBuilder(), small = K.h < 1.5, pad = (small ? 0.09 : 0.16) * IN;
  let slot = start - 1; P.page();
  list.forEach(l => {
    if (slot >= per) { P.page(); slot = 0; }
    const c = slot % K.cols, r = Math.floor(slot / K.cols), x = (K.left + c * K.dx) * IN, yTop = H - (K.top + r * K.dy) * IN, w = K.w * IN, h = K.h * IN;
    if (K.cut) { P.stroke('#b0b0b0'); P.lw(0.5); P.dash(true); P.rect(x, yTop - h, w, h, 'S'); P.dash(false); }
    const iw = w - 2 * pad; let y = yTop - pad - (small ? 7 : 10);
    P.fill(TG_MUTE); P.text(x + pad, y, pdfFit(l.head, 'F1', small ? 6.5 : 9, iw * 0.7), 'F1', small ? 6.5 : 9);
    const rt = [l.rounds ? l.rounds + ' rds' : '', l.copy].filter(Boolean).join(' · '); if (rt) P.text(x + w - pad, y, rt, 'F2', small ? 6.5 : 9, 'r');
    y -= small ? 13 : 24; P.fill(TG_INK); P.text(x + pad, y, pdfFit(l.big, 'F2', small ? 12 : 22, iw), 'F2', small ? 12 : 22);
    const fs = small ? 6.3 : 9.5, lh = small ? 7.6 : 12.5; y -= small ? 9.5 : 17;
    l.lines.slice(0, small ? 3 : 4).forEach(s => { P.fill(TG_INK); P.text(x + pad, y, pdfFit(s, 'F1', fs, iw), 'F1', fs); y -= lh; });
    if (!small) { P.fill(TG_MUTE); P.text(x + pad, yTop - h + pad, 'Loaded ________  Fired ________', 'F1', 8.5); }
    slot++;
  });
  if (opts.sheet && labels.length) {
    // Loading checklist: one row per card, tick as you go
    P.page(); const L = 0.6 * IN, cols = [['#', 0], ['Charge', 0.35], ['CBTO', 1.35], ['Rounds', 2.25], ['Charged', 3.0], ['Seated', 3.85], ['CBTO checked', 4.7], ['Boxed', 5.85]];
    P.fill(TG_INK); P.text(L, H - 0.7 * IN, pdfFit(opts.title || 'Loading checklist', 'F2', 14, 7.2 * IN), 'F2', 14);
    P.fill(TG_MUTE); P.text(L, H - 0.95 * IN, pdfFit(opts.sub || '', 'F1', 9, 7.2 * IN), 'F1', 9);
    let y = H - 1.4 * IN; cols.forEach(([t, cx]) => { P.fill(TG_MUTE); P.text(L + cx * IN, y, t, 'F2', 9); });
    P.stroke(TG_RULE); P.lw(0.8); P.line(L, y - 5, L + 7.3 * IN, y - 5); y -= 26;
    labels.forEach(l => {
      if (y < 0.8 * IN) { P.page(); y = H - 0.8 * IN; }
      const n = (q, si, dp) => si == null ? '' : fmtN(fromSI(q, si), UNITS === 'imp' ? dp : Q[q][UNITS].dp, UNITS === 'imp' ? dp : Q[q][UNITS].dp);
      P.fill(TG_INK); P.text(L, y, String(l.step), 'F2', 11); P.text(L + 0.35 * IN, y, l.charge != null ? n('mass_gr', l.charge, 1) : '', 'F2', 11);
      P.text(L + 1.35 * IN, y, l.cbto != null ? n('len_in', l.cbto, 3) : '', 'F1', 11); P.text(L + 2.25 * IN, y, l.rounds ? String(l.rounds * copies) : '', 'F1', 11);
      P.stroke(TG_INK); P.lw(0.8); [3.0, 3.85, 4.7, 5.85].forEach(cx => P.rect(L + cx * IN, y - 2, 11, 11, 'S'));
      P.stroke(TG_RULE); P.lw(0.4); P.line(L, y - 9, L + 7.3 * IN, y - 9); y -= 26;
    });
    P.fill(TG_MUTE); P.text(L, Math.max(0.5 * IN, y - 6), 'Check each charge on the scale and each CBTO with the comparator before boxing. Rounds per card x copies.', 'F1', 8.5);
  }
  return P.bytes('Grainwise labels');
}
function labelsCard(s) {
  const ls = labelsFromSession(s); if (!ls.length) return '';
  const st = lbStock(getMeta('lbStock')), per = LB_STOCK[st].cols * LB_STOCK[st].rows;
  return '<div class="card"><h3>Box labels</h3><p class="muted small" style="margin-top:0">One label per ' + (testTypeOf(s) === 'seating' ? 'seating step' : 'card') + ' (' + ls.length + '): test and step, charge and powder, CBTO / COAL / jump, rifle, bullet, powder lot and primer. Print at <b>Actual size / 100%</b>.</p>' +
    '<label class="cf"><span>Label sheet</span><select id="lbStock">' + Object.keys(LB_STOCK).map(k => '<option value="' + k + '"' + (k === st ? ' selected' : '') + '>' + esc(LB_STOCK[k].name) + '</option>').join('') + '</select></label>' +
    '<div class="cg" style="margin-top:8px"><label class="cf"><span>Start at label (1–' + per + ')</span><input id="lbStart" type="text" inputmode="numeric" value="1"></label>' +
    '<label class="cf"><span>Copies of each</span><input id="lbCopies" type="text" inputmode="numeric" value="1"></label></div>' +
    '<label class="cb" style="margin-top:8px"><input type="checkbox" id="lbSheet" checked> Add a loading checklist page</label>' +
    '<div class="row" style="margin-top:8px"><button class="pri" data-act="lbSave" data-id="' + esc(s.id) + '">Save labels PDF</button></div></div>';
}
document.addEventListener('change', async e => {
  if (e.target && e.target.id === 'lbStock') { try { await setMeta('lbStock', e.target.value); } catch (err) {} const st = $('#lbStart'); if (st) st.closest('label').querySelector('span').textContent = 'Start at label (1–' + (LB_STOCK[lbStock(e.target.value)].cols * LB_STOCK[lbStock(e.target.value)].rows) + ')'; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act="lbSave"]'); if (!b) return;
  try {
    const s = byId('sessions', b.dataset.id); if (!s) return;
    const stock = lbStock(($('#lbStock') || {}).value), per = LB_STOCK[stock].cols * LB_STOCK[stock].rows;
    const start = Math.round(+(($('#lbStart') || {}).value || 1)), copies = Math.round(+(($('#lbCopies') || {}).value || 1));
    if (!(start >= 1 && start <= per)) { toast('Start at label must be 1–' + per); return; }
    if (!(copies >= 1 && copies <= 10)) { toast('Copies must be 1–10'); return; }
    const fa = byId('firearms', s.firearmId);
    const bytes = buildLabelsPDF(labelsFromSession(s), { stock, start, copies, sheet: !!($('#lbSheet') || {}).checked,
      title: 'Loading checklist · ' + TEST_TYPES[testTypeOf(s)] + (s.date ? ' · ' + s.date : ''), sub: [fa ? fa.name : '', refName('bullets', sesBullet(s)), refName('powders', sesPowder(s))].filter(Boolean).join(' · ') });
    await saveBinary('grainwise-labels-' + (s.date || today()) + '-' + testTypeOf(s) + '.pdf', bytes);
  } catch (err) { console.error(err); toast('Could not make the labels: ' + (err && err.message || err)); }
});
