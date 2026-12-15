// Grainwise — Section 7: group photo measurement
// Loaded by index.html as a classic script; all files share one global scope.
/* --- Groups: photo-based group measurement (Phase 2 module) ---
   You mark the holes yourself (option A). The app does the maths:
   scale from 2 points or a 4-corner square (corrects camera angle). */
let GE = null, gRO = null;
const clone = o => JSON.parse(JSON.stringify(o));
function vGroups() {
  const gs = D.groups.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updated || '').localeCompare(a.updated || ''));
  return '<div class="row" style="justify-content:space-between"><h2>Groups</h2><button class="pri" data-act="gNew">+ Measure a group</button></div>' +
    '<p class="muted small">Photograph the target square-on with a known distance in the shot (a 1 in grid square, a ruler, or a target square of known size).</p>' +
    '<div class="card" id="list">' + (gs.length ? gs.map(groupItem).join('') : '<p class="muted">No groups yet.</p>') + '</div>';
}
function photoSrc(id) { const p = byId('photos', id); return p && typeof p.data === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(p.data) ? p.data : ''; }
function groupItem(g) {
  const src = photoSrc(g.photoId);
  return '<div class="item"><div class="row" style="flex-wrap:nowrap;gap:12px">' + (src ? '<img alt="" src="' + esc(src) + '" style="width:64px;height:64px;object-fit:cover;border-radius:8px;flex:none">' : '') +
    '<div><div class="t">' + esc(g.ctc != null ? fmtQf('len_in', g.ctc) + ' c-t-c' : 'Group') + (g.moa != null ? ' · ' + esc(fmtN(g.moa, 2)) + ' MOA' : '') + '</div><div class="s">' +
    esc([g.date, g.shots ? g.shots + ' shots' : '', g.distance ? fmtQ('range', g.distance) : '', refName('recipes', g.recipeId)].filter(Boolean).join(' · ')) + '</div></div></div>' +
    '<button data-act="gOpen" data-id="' + esc(g.id) + '">Open</button></div>';
}
// Group size in MOA / MIL for any linear size (true MOA, atan)
const gAng = (size, dist) => size != null && dist ? Math.atan(size / dist) : null;
const gAngTxt = (size, dist) => { const a = gAng(size, dist); return a == null ? '' : ' · ' + fmtN(a * 180 / Math.PI * 60, 2) + ' MOA · ' + fmtN(a * 1000, 2) + ' MIL'; };
function groupResultRows(st, g, show) {
  const r = (k, v, on) => '<tr' + (on ? ' style="color:var(--brass);font-weight:700"' : '') + '><td' + (on ? '' : ' class="muted"') + '>' + esc(k) + '</td><td class="n">' + esc(v) + '</td></tr>';
  const dist = g ? g.distance : GE && GE.form.distance;
  return r('Shots', String(st.n)) + r('Centre-to-centre', fmtQf('len_in', st.ctc) + gAngTxt(st.ctc, dist), show === 'ctc') +
    r('Edge-to-edge', st.e2e != null ? fmtQf('len_in', st.e2e) + gAngTxt(st.e2e, dist) : 'enter bullet diameter', show === 'e2e') +
    (st.moa == null ? r('Size in MOA', 'enter distance') : '') +
    r('Mean radius', fmtQf('len_in', st.mr) + gAngTxt(st.mr, dist), show === 'mr') + r('Vertical spread (c-t-c)', fmtQf('len_in', st.ev)) + r('Horizontal spread (c-t-c)', fmtQf('len_in', st.eh));
}
function gShowChips(cur, gid) {
  const c = (v, l) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-act="gShow" data-v="' + v + '"' + (gid ? ' data-id="' + esc(gid) + '"' : '') + '>' + l + '</button>';
  return '<div class="chips" style="margin:0 0 6px">' + c('ctc', 'C-t-c') + c('e2e', 'Edge-to-edge') + c('mr', 'Mean radius') + '</div>';
}
function gScaleNote() {
  const k = GE.form.known; if (!k) return '';
  const u = GE.kUnit || 'in';
  return '<p class="muted small" style="margin:6px 0 0">Scale: your two marks are ' + esc(String(+(k / KU[u]).toFixed(4))) + ' ' + u + ' apart. If the size looks wrong, check this matches the marks you tapped.</p>';
}
// What to draw on the photo for the chosen size, in image pixels. pts = hole centres (px), ppm = px per metre
function groupOverlayShapes(pts, ppm, dia, show) {
  if (!pts || pts.length < 2) return [];
  const [i, j] = farthestPair(pts), a = pts[i], b = pts[j], out = [];
  if (show === 'mr') {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const r = pts.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / pts.length;
    out.push({ t: 'circle', c: [cx, cy], r }, { t: 'cross', c: [cx, cy] });
  } else if (show === 'e2e' && ppm && dia) {
    const rr = dia / 2 * ppm, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    out.push({ t: 'line', a: [a[0] - ux * rr, a[1] - uy * rr], b: [b[0] + ux * rr, b[1] + uy * rr] }, { t: 'circle', c: a, r: rr }, { t: 'circle', c: b, r: rr });
  } else out.push({ t: 'line', a, b });
  return out;
}
function openGroup(id) {
  const g = byId('groups', id); if (!g) return;
  const src = photoSrc(g.photoId), ph = byId('photos', g.photoId);
  let overlay = '';
  if (src && ph && g.imgPts) {
    const w = ph.w, h = ph.h, rr = Math.max(w, h) / 120;
    const holes = (g.imgPts.holes || []).map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (g.ringPx || rr) + '" fill="none" stroke="#ffd84d" stroke-width="' + rr / 4 + '"/><text x="' + (p[0] + rr * 1.3) + '" y="' + (p[1] - rr * 1.3) + '" fill="#ffd84d" font-size="' + rr * 2.2 + '" font-family="sans-serif">' + (i + 1) + '</text>').join('');
    const show = S.gShow || 'ctc', hp = g.imgPts.holes || [], ppm = g.ringPx && g.bulletDia ? g.ringPx / (g.bulletDia / 2) : null;
    const pxpm = ppm || (g.imgPts.scale && g.imgPts.scale.length === 2 && g.known ? Math.hypot(g.imgPts.scale[0][0] - g.imgPts.scale[1][0], g.imgPts.scale[0][1] - g.imgPts.scale[1][1]) / g.known : null);
    const sw = rr / 3, col = '#4fc3ff';
    const shapes = groupOverlayShapes(hp, pxpm, g.bulletDia, show).map(o => o.t === 'line' ? '<line x1="' + o.a[0] + '" y1="' + o.a[1] + '" x2="' + o.b[0] + '" y2="' + o.b[1] + '" stroke="' + col + '" stroke-width="' + sw + '"/>' :
      o.t === 'circle' ? '<circle cx="' + o.c[0] + '" cy="' + o.c[1] + '" r="' + o.r + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-dasharray="' + sw * 3 + ' ' + sw * 2 + '"/>' :
      '<path d="M' + (o.c[0] - rr) + ' ' + o.c[1] + 'H' + (o.c[0] + rr) + 'M' + o.c[0] + ' ' + (o.c[1] - rr) + 'V' + (o.c[1] + rr) + '" stroke="' + col + '" stroke-width="' + sw + '"/>').join('');
    overlay = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="position:absolute;inset:0;width:100%;height:100%">' + holes + shapes + '</svg>';
  }
  const st = { n: g.shots, ctc: g.ctc, e2e: g.e2e, moa: g.moa, mil: g.mil, mr: g.mr, ev: g.ev, eh: g.eh };
  openSheet('<div class="bar"><h2>Group ' + esc(g.date || '') + '</h2><button class="ghost" data-act="close">Close</button><button class="pri" data-act="gEdit" data-id="' + esc(g.id) + '">Edit</button></div>' +
    (src ? '<div style="position:relative;border-radius:12px;overflow:hidden;margin-bottom:12px"><img alt="Target photo" src="' + esc(src) + '" style="width:100%;display:block">' + overlay + '</div>' : '') +
    '<div class="card">' + gShowChips(S.gShow || 'ctc', g.id) + '<table>' + groupResultRows(st, g, S.gShow || 'ctc') + '</table><p class="muted small" style="margin:8px 0 0">' + esc([g.distance ? 'at ' + fmtQ('range', g.distance) : '', g.bulletDia ? 'bullet ' + fmtQ('len_in', g.bulletDia) : '', g.method === 'corners' ? 'scale: 4-corner square (angle corrected)' : 'scale: 2 points', g.known ? 'marks ' + (+(g.known / KU[g.knownUnit || 'in']).toFixed(4)) + ' ' + (g.knownUnit || 'in') + ' apart' : ''].filter(Boolean).join(' · ')) + '</p></div>' +
    (g.recipeId ? '<div class="card"><b>Recipe:</b> ' + esc(refName('recipes', g.recipeId)) + ' <button data-act="openRecipe" data-id="' + esc(g.recipeId) + '">Open</button></div>' : '') +
    (g.notes ? '<div class="card">' + esc(g.notes) + '</div>' : '') +
    '<div class="row"><button class="danger" data-act="gDelete" data-id="' + esc(g.id) + '">Delete group</button></div>');
}
function openGroupEditor(id, recipeId) {
  const g = id ? byId('groups', id) : null;
  const ph = g ? byId('photos', g.photoId) : null;
  const rec = recipeId ? byId('recipes', recipeId) : g ? byId('recipes', g.recipeId) : null;
  const bul = rec ? byId('bullets', rec.bulletId) : null;
  GE = {
    id: id || null, photoId: g ? g.photoId : null, photoChanged: false, img: null, imgData: photoSrc(g && g.photoId) || null, w: ph ? ph.w : 0, h: ph ? ph.h : 0,
    method: g ? (g.method || 'scale2') : 'scale2', mode: g ? 'holes' : 'scale', kUnit: g ? g.knownUnit || 'in' : getMeta('lastKnownUnit') || 'in', show: 'ctc',
    scalePts: g && g.imgPts ? clone(g.imgPts.scale || []) : [], corners: g && g.imgPts ? clone(g.imgPts.corners || []) : [], holes: g && g.imgPts ? clone(g.imgPts.holes || []) : [],
    sel: null, drag: null, view: { s: 1, ox: 0, oy: 0 }, ptrs: new Map(),
    form: { date: g ? g.date : today(), recipeId: g ? g.recipeId || '' : recipeId || '', distance: g ? g.distance : toSI('range', 100, 'imp'), bulletDia: g ? g.bulletDia : (bul ? bul.diameter : null), known: g ? g.known : null, notes: g ? g.notes || '' : '' }
  };
  gSheet();
}
// Known scale distance has its own unit (rulers are often metric even when the app is in inches)
const KU = { in: 0.0254, mm: 0.001, cm: 0.01 };
function gKnownInput(label) {
  const u = GE.kUnit || 'in', v = GE.form.known;
  return '<label class="f"><span>' + esc(label) + '</span><span class="row" style="gap:6px;flex-wrap:nowrap"><input id="g_known" data-g="known" data-ku="1" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 4" style="flex:1" value="' + (v == null ? '' : esc(String(+(v / KU[u]).toFixed(4)))) + '">' +
    '<select id="g_kunit" data-g="kUnit" style="width:auto">' + Object.keys(KU).map(k => '<option' + (k === u ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></span></label>';
}
function gNumInput(k, label, q) { return '<label class="f"><span>' + esc(label) + '<em>' + esc(unitOf(q)) + '</em></span><input id="g_' + k + '" data-g="' + k + '" data-q="' + q + '" type="text" inputmode="decimal" autocomplete="off" value="' + esc(inputVal(q, GE.form[k])) + '"></label>'; }
function gSheet() {
  const f = GE.form, recs = D.recipes.filter(r => !r.archived || r.id === f.recipeId);
  const chip = (act, v, cur, l) => '<button class="chip ' + (cur === v ? 'on' : '') + '" data-act="' + act + '" data-v="' + v + '">' + l + '</button>';
  openSheet('<div class="bar"><h2>' + (GE.id ? 'Edit group' : 'Measure a group') + '</h2><button class="ghost" data-act="close">Cancel</button><button class="pri" data-act="gSave">Save</button></div>' +
    '<div class="row" style="margin-bottom:10px"><label class="btn pri" style="cursor:pointer">' + (GE.imgData ? 'Replace photo' : 'Choose photo') + '<input type="file" id="gFile" accept="image/*" hidden></label><span class="muted small">Square-on, good light, known distance in frame.</span></div>' +
    '<div class="chips">' + chip('gMethod', 'scale2', GE.method, 'Scale: 2 points') + chip('gMethod', 'corners', GE.method, 'Scale: 4-corner square') + '</div>' +
    '<div class="chips">' + chip('gMode', 'scale', GE.mode, GE.method === 'corners' ? '1 · Mark corners' : '1 · Mark scale') + chip('gMode', 'holes', GE.mode, '2 · Mark holes') + '</div>' +
    '<p class="small" id="gHint" style="margin:0 0 8px"></p>' +
    '<div id="gWrap" style="position:relative;height:min(60vh,560px);background:#000;border-radius:12px;overflow:hidden;touch-action:none"><canvas id="gCan" style="display:block;touch-action:none"></canvas></div>' +
    '<div class="row" style="margin:8px 0 4px"><button data-act="gUndo">Undo</button><button data-act="gZoom" data-v="1.5" aria-label="Zoom in">＋</button><button data-act="gZoom" data-v="0.667" aria-label="Zoom out">－</button><button data-act="gFit">Fit</button>' +
    '<span style="flex:1"></span><button data-act="gNudge" data-v="-1,0" aria-label="Nudge left">←</button><button data-act="gNudge" data-v="0,-1" aria-label="Nudge up">↑</button><button data-act="gNudge" data-v="0,1" aria-label="Nudge down">↓</button><button data-act="gNudge" data-v="1,0" aria-label="Nudge right">→</button></div>' +
    '<p class="muted small" style="margin:0 0 10px">Tap to place · drag a marker to adjust (a magnifier appears) · pinch or wheel to zoom · drag empty space to pan · arrows nudge the selected marker.</p>' +
    '<div class="card"><h3>Result</h3><div id="gRes" class="muted">Choose a photo to begin.</div></div>' +
    '<form id="gForm" novalidate>' +
    '<div class="two">' + gKnownInput(GE.method === 'corners' ? 'Square side length' : 'Distance between your 2 scale points') + gNumInput('distance', 'Distance to target', 'range') + '</div>' +
    '<div class="two"><div>' + gNumInput('bulletDia', 'Bullet diameter', 'len_in') + '<select id="g_bulPick" aria-label="Fill from a bullet" style="margin-top:4px"><option value="">Fill from a bullet…</option>' + D.bullets.filter(b => !b.archived && b.diameter).map(b => '<option value="' + esc(b.id) + '">' + esc(title('bullets', b)) + '</option>').join('') + '</select></div>' + '<label class="f"><span>Date</span><input id="g_date" data-g="date" type="date" value="' + esc(f.date) + '"></label></div>' +
    '<label class="f"><span>Recipe (optional)</span><select id="g_recipeId" data-g="recipeId"><option value="">— none —</option>' + recs.map(r => '<option value="' + esc(r.id) + '" ' + (r.id === f.recipeId ? 'selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select></label>' +
    '<label class="f"><span>Notes</span><textarea id="g_notes" data-g="notes">' + esc(f.notes) + '</textarea></label></form>');
  gBind();
  if (GE.imgData && !GE.img) loadImage(GE.imgData).then(img => { if (!GE) return; GE.img = img; GE.w = img.naturalWidth; GE.h = img.naturalHeight; gFit(); gUpdate(); }).catch(() => toast('Could not load the saved photo'));
  else { if (GE.img) gFit(); gUpdate(); }
}
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function gLoadFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    let max = 1600, data = '', w = 0, h = 0;
    for (let tries = 0; tries < 6; tries++) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); w = Math.round(img.naturalWidth * k); h = Math.round(img.naturalHeight * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h);
      let q = 0.85; do { data = cv.toDataURL('image/jpeg', q); q -= 0.1; } while (data.length > 230000 && q > 0.45);
      if (data.length <= 230000) break; max *= 0.8;
    }
    GE.imgData = data; GE.photoChanged = true; GE.img = await loadImage(data); GE.w = w; GE.h = h;
    GE.scalePts = []; GE.corners = []; GE.holes = []; GE.sel = null; GE.mode = 'scale';
    gSheet();
  } catch (e) { toast('Could not read that image'); }
  finally { URL.revokeObjectURL(url); }
}
// --- geometry from marks ---
function gPxPerM() {
  const k = GE.form.known; if (!k) return null;
  if (GE.method === 'scale2' && GE.scalePts.length === 2) { const [a, b] = GE.scalePts; return Math.hypot(a[0] - b[0], a[1] - b[1]) / k; }
  if (GE.method === 'corners' && GE.corners.length === 4) { let p = 0; for (let i = 0; i < 4; i++) { const a = GE.corners[i], b = GE.corners[(i + 1) % 4]; p += Math.hypot(a[0] - b[0], a[1] - b[1]); } return p / (4 * k); }
  return null;
}
function gRealPoints() {
  const k = GE.form.known; if (!k) return null;
  if (GE.method === 'scale2') { const ppm = gPxPerM(); return ppm ? GE.holes.map(p => [p[0] / ppm, p[1] / ppm]) : null; }
  if (GE.corners.length !== 4) return null;
  const H = homography(GE.corners, [[0, 0], [k, 0], [k, k], [0, k]]); return H ? GE.holes.map(p => applyH(H, p)) : null;
}
function gUpdate() {
  if (!GE) return;
  const hint = $('#gHint'), res = $('#gRes');
  if (hint) hint.textContent = !GE.img ? 'Choose a photo of your target.' :
    GE.mode === 'scale' ? (GE.method === 'corners' ? 'Tap the 4 corners of a square of known size in order: top-left, top-right, bottom-right, bottom-left (' + GE.corners.length + '/4).' : 'Tap two marks on your ruler a known distance apart, e.g. 0 and 4 cm (' + GE.scalePts.length + '/2). Then type that distance and pick its unit below the photo.') :
    'Tap the centre of each bullet hole (' + GE.holes.length + ' marked). Match the yellow ring to the hole edge.';
  if (res) {
    const pts = gRealPoints();
    if (!GE.img) res.innerHTML = '<span class="muted">Choose a photo to begin.</span>';
    else if (!GE.form.known && (GE.method === 'corners' ? GE.corners.length === 4 : GE.scalePts.length === 2)) res.innerHTML = '<span style="color:var(--amber)">Now type the distance between your scale marks (and its unit) below the photo.</span>';
    else if (!pts) res.innerHTML = '<span class="muted">Set the scale first (' + (GE.method === 'corners' ? '4 corners + side length' : '2 points + known distance') + ').</span>';
    else if (GE.holes.length < 2) res.innerHTML = '<span class="muted">Mark at least 2 holes.</span>';
    else { const st = groupStats(pts, GE.form.bulletDia, GE.form.distance); res.innerHTML = gShowChips(GE.show) + '<table>' + groupResultRows(st, null, GE.show) + '</table>' + gScaleNote(); }
  }
  gDraw();
}
// --- canvas view ---
function gFit() { const wrap = $('#gWrap'); if (!wrap || !GE.img) return; const W = wrap.clientWidth, H = wrap.clientHeight; const s = Math.min(W / GE.w, H / GE.h) || 1; GE.view = { s, ox: (W - GE.w * s) / 2, oy: (H - GE.h * s) / 2 }; }
function gZoomAt(f, cx, cy) { const v = GE.view; const ns = Math.min(40, Math.max(0.05, v.s * f)); const ix = (cx - v.ox) / v.s, iy = (cy - v.oy) / v.s; v.s = ns; v.ox = cx - ix * ns; v.oy = cy - iy * ns; }
function gAllMarks() { return [...GE.scalePts.map((p, i) => ['scalePts', i]), ...GE.corners.map((p, i) => ['corners', i]), ...GE.holes.map((p, i) => ['holes', i])]; }
function gDraw() {
  const c = $('#gCan'), wrap = $('#gWrap'); if (!c || !wrap || !GE) return;
  const dpr = window.devicePixelRatio || 1, W = wrap.clientWidth, H = wrap.clientHeight;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
  const x = c.getContext('2d'); if (!x) return; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (!GE.img) { x.fillStyle = '#aaa'; x.font = '16px Barlow, sans-serif'; x.textAlign = 'center'; x.fillText('Choose a photo of your target', W / 2, H / 2); return; }
  const v = GE.view, S2 = p => [p[0] * v.s + v.ox, p[1] * v.s + v.oy];
  x.save(); x.translate(v.ox, v.oy); x.scale(v.s, v.s); x.imageSmoothingQuality = 'high'; x.drawImage(GE.img, 0, 0); x.restore();
  const isSel = (k, i) => GE.sel && GE.sel[0] === k && GE.sel[1] === i;
  x.lineWidth = 2;
  if (GE.method === 'scale2' && GE.scalePts.length) {
    x.strokeStyle = '#4fc3ff'; x.fillStyle = '#4fc3ff';
    if (GE.scalePts.length === 2) { const [a, b] = GE.scalePts.map(S2); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
    GE.scalePts.forEach((p, i) => gCross(x, S2(p), isSel('scalePts', i) ? 14 : 10, '#4fc3ff'));
  }
  if (GE.method === 'corners' && GE.corners.length) {
    x.strokeStyle = '#5be08a'; x.beginPath(); GE.corners.map(S2).forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); if (GE.corners.length === 4) x.closePath(); x.stroke();
    GE.corners.forEach((p, i) => { const q = S2(p); gCross(x, q, isSel('corners', i) ? 14 : 10, '#5be08a'); x.fillStyle = '#5be08a'; x.font = '600 14px Barlow, sans-serif'; x.fillText(String(i + 1), q[0] + 10, q[1] - 10); });
  }
  const ppm = gPxPerM(), dia = GE.form.bulletDia, ringPx = ppm && dia ? dia / 2 * ppm : null;
  GE.holes.forEach((p, i) => {
    const q = S2(p), sel = isSel('holes', i);
    x.strokeStyle = sel ? '#ff5a3c' : '#ffd84d'; x.lineWidth = 2;
    x.beginPath(); x.arc(q[0], q[1], Math.max(5, (ringPx || 8) * v.s), 0, Math.PI * 2); x.stroke();
    gCross(x, q, 6, sel ? '#ff5a3c' : '#ffd84d');
    x.fillStyle = sel ? '#ff5a3c' : '#ffd84d'; x.font = '600 14px Barlow, sans-serif'; x.fillText(String(i + 1), q[0] + Math.max(8, (ringPx || 8) * v.s) + 2, q[1] - 6);
  });
  // size overlay for the chosen measure
  if (GE.holes.length >= 2 && ppm) {
    x.strokeStyle = '#4fc3ff'; x.lineWidth = 2;
    groupOverlayShapes(GE.holes, ppm, dia, GE.show).forEach(o => { x.beginPath();
      if (o.t === 'line') { const a = S2(o.a), b = S2(o.b); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.setLineDash([]); x.stroke(); }
      else if (o.t === 'circle') { const c2 = S2(o.c); x.setLineDash([6, 4]); x.arc(c2[0], c2[1], o.r * v.s, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
      else gCross(x, S2(o.c), 10, '#4fc3ff'); });
  }
  // magnifier while dragging
  if (GE.drag) {
    const p = GE[GE.drag[0]][GE.drag[1]]; if (!p) return;
    const L = Math.min(150, W * 0.4), mag = 4, half = L / (2 * v.s * mag), q = S2(p);
    const lx = q[0] < W / 2 && q[1] < H / 2 ? W - L - 10 : 10, ly = 10;
    x.save(); x.beginPath(); x.arc(lx + L / 2, ly + L / 2, L / 2, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#000'; x.fillRect(lx, ly, L, L);
    x.drawImage(GE.img, p[0] - half, p[1] - half, half * 2, half * 2, lx, ly, L, L);
    if (GE.drag[0] === 'holes' && ringPx) { x.strokeStyle = '#ffd84d'; x.beginPath(); x.arc(lx + L / 2, ly + L / 2, ringPx * v.s * mag, 0, Math.PI * 2); x.stroke(); }
    gCross(x, [lx + L / 2, ly + L / 2], 12, '#ff5a3c'); x.restore();
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(lx + L / 2, ly + L / 2, L / 2, 0, Math.PI * 2); x.stroke();
  }
}
function gCross(x, q, r, col) { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(q[0] - r, q[1]); x.lineTo(q[0] + r, q[1]); x.moveTo(q[0], q[1] - r); x.lineTo(q[0], q[1] + r); x.stroke(); }
function gBind() {
  const c = $('#gCan'), wrap = $('#gWrap'); if (!c) return;
  if (gRO) gRO.disconnect(); gRO = new ResizeObserver(() => { if (GE && GE.img && !GE.fitted) { gFit(); GE.fitted = true; } gDraw(); }); gRO.observe(wrap);
  const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hit = (sx, sy) => { let best = null, bd = 26; const v = GE.view; gAllMarks().forEach(([k, i]) => { const p = GE[k][i]; const d = Math.hypot(p[0] * v.s + v.ox - sx, p[1] * v.s + v.oy - sy); if (d < bd) { bd = d; best = [k, i]; } }); return best; };
  c.addEventListener('pointerdown', e => {
    if (!GE || !GE.img) return; e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (err) {}
    const p = pos(e); GE.ptrs.set(e.pointerId, p);
    if (GE.ptrs.size === 1) { GE.t0 = Date.now(); GE.start = p; GE.moved = false; GE.pinched = false; GE.drag = hit(p[0], p[1]); if (GE.drag) GE.sel = GE.drag; gDraw(); }
    else if (GE.ptrs.size === 2) { const [a, b] = [...GE.ptrs.values()]; GE.drag = null; GE.pinched = true; GE.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], v: { ...GE.view } }; }
  });
  c.addEventListener('pointermove', e => {
    if (!GE || !GE.ptrs.has(e.pointerId)) return; e.preventDefault();
    const p = pos(e), last = GE.ptrs.get(e.pointerId); GE.ptrs.set(e.pointerId, p);
    const v = GE.view;
    if (GE.ptrs.size >= 2 && GE.pinch) {
      const [a, b] = [...GE.ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], P = GE.pinch;
      const ns = Math.min(40, Math.max(0.05, P.v.s * d / P.d)); const ix = (P.m[0] - P.v.ox) / P.v.s, iy = (P.m[1] - P.v.oy) / P.v.s;
      GE.view = { s: ns, ox: m[0] - ix * ns, oy: m[1] - iy * ns }; gDraw(); return;
    }
    const dx = p[0] - last[0], dy = p[1] - last[1];
    if (Math.hypot(p[0] - GE.start[0], p[1] - GE.start[1]) > 6) GE.moved = true;
    if (GE.drag) { const m = GE[GE.drag[0]][GE.drag[1]]; m[0] = Math.min(GE.w, Math.max(0, m[0] + dx / v.s)); m[1] = Math.min(GE.h, Math.max(0, m[1] + dy / v.s)); gDraw(); }
    else if (GE.moved) { v.ox += dx; v.oy += dy; gDraw(); }
  });
  const end = e => {
    if (!GE || !GE.ptrs.has(e.pointerId)) return;
    const p = GE.ptrs.get(e.pointerId); GE.ptrs.delete(e.pointerId);
    if (GE.ptrs.size === 0) {
      if (!GE.moved && !GE.pinched && !GE.drag && Date.now() - GE.t0 < 600) gTap(p[0], p[1]);
      GE.drag = null; GE.pinch = null; gUpdate();
    } else if (GE.ptrs.size === 1) { GE.pinch = null; GE.start = [...GE.ptrs.values()][0]; GE.moved = true; }
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', e => { if (!GE || !GE.img) return; e.preventDefault(); const p = pos(e); gZoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p[0], p[1]); gDraw(); }, { passive: false });
}
function gTap(sx, sy) {
  const v = GE.view, ix = (sx - v.ox) / v.s, iy = (sy - v.oy) / v.s;
  if (ix < 0 || iy < 0 || ix > GE.w || iy > GE.h) return;
  if (GE.mode === 'scale') {
    const k = GE.method === 'corners' ? 'corners' : 'scalePts', max = GE.method === 'corners' ? 4 : 2;
    if (GE[k].length >= max) { toast('Scale already set — drag a marker to adjust, or Undo'); return; }
    GE[k].push([ix, iy]); GE.sel = [k, GE[k].length - 1];
    if (GE[k].length === max) { GE.mode = 'holes'; setTimeout(gSheetChips, 0); }
  } else { GE.holes.push([ix, iy]); GE.sel = ['holes', GE.holes.length - 1]; }
}
function gSheetChips() { document.querySelectorAll('[data-act=gMode]').forEach(b => b.classList.toggle('on', b.dataset.v === GE.mode)); gUpdate(); }
function gReadForm() {
  const ku = $('#g_kunit'); if (ku) GE.kUnit = ku.value;
  document.querySelectorAll('#gForm [data-g]').forEach(el => {
    const k = el.dataset.g;
    if (el.dataset.ku) { const raw = el.value.trim().replace(',', '.'); const u = ($('#g_kunit') || {}).value || GE.kUnit || 'in'; GE.form.known = raw === '' || isNaN(+raw) || +raw <= 0 ? null : +raw * KU[u]; return; }
    if (k === 'kUnit') { GE.kUnit = el.value; return; }
    if (el.dataset.q) { const raw = el.value.trim().replace(',', '.'); GE.form[k] = raw === '' || isNaN(+raw) ? null : toSI(el.dataset.q, +raw); }
    else GE.form[k] = el.value;
  });
}
async function gSave() {
  if (!GE.imgData) { toast('Choose a photo first'); return; }
  gReadForm();
  const pts = gRealPoints();
  if (!pts) { toast('Set the scale first'); return; }
  if (GE.holes.length < 2) { toast('Mark at least 2 holes'); return; }
  const st = groupStats(pts, GE.form.bulletDia, GE.form.distance);
  const old = GE.id ? byId('groups', GE.id) : null;
  const photoId = GE.photoId || uid();
  if (GE.photoChanged || !byId('photos', photoId)) await put('photos', { id: photoId, data: GE.imgData, w: GE.w, h: GE.h }, true);
  const ppm = gPxPerM();
  const rec = Object.assign({}, old || {}, {
    id: GE.id || uid(), date: GE.form.date || today(), recipeId: GE.form.recipeId || null, distance: GE.form.distance, bulletDia: GE.form.bulletDia, known: GE.form.known, knownUnit: GE.kUnit || 'in', notes: GE.form.notes || null,
    method: GE.method, imgPts: { scale: GE.scalePts, corners: GE.corners, holes: GE.holes }, ringPx: ppm && GE.form.bulletDia ? GE.form.bulletDia / 2 * ppm : null, photoId,
    shots: st.n, ctc: st.ctc, e2e: st.e2e, moa: st.moa, mil: st.mil, mr: st.mr, ev: st.ev, eh: st.eh
  });
  await put('groups', rec); try { await setMeta('lastKnownUnit', GE.kUnit || 'in'); } catch (e) {}
  const id = rec.id; closeSheet(); toast('Group saved'); render(); openGroup(id);
}

