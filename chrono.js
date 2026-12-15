// Grainwise — Chronograph file import (Athlon Rangecraft .xlsx, plus generic CSV)
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
    CHRONO IMPORT
    An .xlsx file is a zip of XML files. We read it without a library:
    find the zip's central directory, pull out the worksheet and the
    shared-strings table, inflate them with the browser's built-in
    DecompressionStream('deflate-raw'), and read the cells.
    The shot table is found by its header row ("SHOT #" + "SPEED (FPS)"
    in Rangecraft exports; "Velocity"/"Speed" in other chrono CSVs).
    Velocities are converted to SI (m/s) from the unit in the header.
   ================================================================= */
async function unzipEntries(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a valid .xlsx file');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    if (!want(name)) continue;
    const dataAt = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true), raw = u8.subarray(dataAt, dataAt + csize);
    if (method === 0) out[name] = new TextDecoder().decode(raw);
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open .xlsx files — export CSV instead');
      const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out[name] = await new Response(s).text();
    }
  }
  return out;
}
const xmlText = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// Rows of the first worksheet as arrays of strings/numbers
async function xlsxRows(buf) {
  const files = await unzipEntries(buf, n => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheetName = Object.keys(files).filter(n => n.startsWith('xl/worksheets/')).sort()[0];
  if (!sheetName) throw new Error('No worksheet found in the file');
  const shared = [];
  (files['xl/sharedStrings.xml'] || '').replace(/<si>([\s\S]*?)<\/si>/g, (m, si) => { shared.push(xmlText((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''))); return ''; });
  const rows = [];
  files[sheetName].replace(/<row[^>]*>([\s\S]*?)<\/row>/g, (m, inner) => {
    const row = [];
    inner.replace(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (mm, attrs, body) => {
      const ref = (attrs.match(/r="([A-Z]+)\d+"/) || [])[1] || '', type = (attrs.match(/t="(\w+)"/) || [])[1] || 'n';
      let col = 0; for (const ch of ref) col = col * 26 + ch.charCodeAt(0) - 64; col = Math.max(0, col - 1);
      const v = ((body || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1], is = ((body || '').match(/<is>([\s\S]*?)<\/is>/) || [])[1];
      row[col] = type === 's' ? shared[+v] : type === 'inlineStr' ? xmlText((is || '').replace(/<[^>]+>/g, '')) : type === 'str' ? xmlText(v || '') : v != null ? +v : null;
      return '';
    });
    rows.push(row); return '';
  });
  return rows;
}
function csvRows(text) {
  const sep = (text.split('\n').find(l => l.trim()) || '').split(';').length > (text.split('\n').find(l => l.trim()) || '').split(',').length ? ';' : ',';
  return text.split(/\r?\n/).map(l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => { const t = x.trim(); return t !== '' && !isNaN(+t) ? +t : t; }); });
}
// Find the shot table: { shots: [{ n, v (m/s), time }], meta: { date, unit } }
function parseChronoRows(rows) {
  const meta = {};
  rows.forEach(r => { const k = String(r[0] || '').trim().toLowerCase(); if (k === 'date' && r[1]) meta.date = String(r[1]); if (k === 'projectile weight' && r[1]) meta.weight = String(r[1]); });
  let hi = -1, cShot = -1, cV = -1, cT = -1, unit = 'fps';
  for (let i = 0; i < rows.length && hi < 0; i++) {
    const h = (rows[i] || []).map(x => String(x == null ? '' : x).toLowerCase());
    // a header row: at least two text cells, none numeric, one naming speed/velocity (skips summary lines like "Average velocity | 2870.6 FPS")
    const cells = (rows[i] || []).filter(x => x != null && x !== ''); if (cells.length < 2 || cells.some(x => typeof x === 'number' || /\d/.test(String(x).replace(/m\/s/i, '')) && !/#/.test(String(x)))) continue;
    const v = h.findIndex(x => /speed|velocity|vel\b/.test(x)); if (v < 0) continue;
    hi = i; cV = v; cShot = h.findIndex(x => /shot|#|^no\.?$/.test(x)); cT = h.findIndex(x => /time/.test(x));
    unit = /m\/s|mps/.test(h[v]) ? 'mps' : 'fps';
  }
  if (hi < 0) throw new Error('No shot table found (looked for a SPEED or VELOCITY column)');
  const shots = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] || [], raw = r[cV];
    if (raw == null || raw === '') { if (shots.length) break; else continue; }
    const v = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(',', '.'));
    if (!isFinite(v)) continue;
    shots.push({ n: cShot >= 0 && isFinite(+r[cShot]) ? +r[cShot] : shots.length + 1, v: unit === 'mps' ? v : v * 0.3048, time: cT >= 0 ? r[cT] || '' : '' });
  }
  if (!shots.length) throw new Error('The shot table is empty');
  meta.unit = unit; return { shots, meta };
}
async function readChronoFile(file) {
  const name = (file.name || '').toLowerCase();
  if (/\.xlsx$/.test(name)) return parseChronoRows(await xlsxRows(await file.arrayBuffer()));
  if (/\.(csv|txt)$/.test(name)) return parseChronoRows(csvRows(await file.text()));
  throw new Error('Use an .xlsx or .csv export from the chrono app');
}
// Put the imported velocities into the "paste in firing order" box, skipping fouler shots at the start.
function chronoFill() {
  const ci = S.chronoImport, ta = $('#pasteAll'), info = $('#chronoInfo'); if (!ci || !ta) return;
  const skip = Math.max(0, Math.min(ci.shots.length, +(($('#chronoSkip') || {}).value || 0) || 0));
  const use = ci.shots.slice(skip);
  ta.value = use.map(s => fmtN(fromSI('vel', s.v), 1).replace(/,/g, '')).join(' ');
  S.pasteFn = use.map(s => s.n);
  const plan = SE ? SE.rec.strings.filter(st => st.charge != null && st.mode !== 'summary').reduce((a, st) => a + (st.planned || 0), 0) : 0;
  if (info) info.innerHTML = esc(ci.name) + ': <b>' + ci.shots.length + ' shots</b>' + (ci.meta.date ? ' · ' + esc(ci.meta.date) : '') + (skip ? ' · first ' + skip + ' skipped (shot' + (skip > 1 ? 's 1–' + skip : ' 1') + ')' : '') +
    ' · <b>' + use.length + '</b> to share out' + (plan ? (use.length === plan ? ' <span style="color:var(--green)">= ' + plan + ' planned ✓</span>' : ' <span style="color:var(--amber)">but the cards plan ' + plan + '</span>') : '');
}
document.addEventListener('change', async e => {
  if (e.target.id === 'chronoFile') {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { const r = await readChronoFile(f); S.chronoImport = Object.assign({ name: f.name }, r); chronoFill(); toast('Read ' + r.shots.length + ' shots from ' + f.name); }
    catch (err) { S.chronoImport = null; toast('Could not read the file: ' + (err && err.message || err)); }
    e.target.value = '';
  }
});
document.addEventListener('input', e => { if (e.target.id === 'chronoSkip') chronoFill(); if (e.target.id === 'pasteAll' && document.activeElement === e.target) S.pasteFn = null; });
