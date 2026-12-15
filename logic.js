// Grainwise — Sections 3b, 5, 5b, 5c: published data, load logic, group geometry, statistics (pure, no UI)
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 3b — PUBLISHED DATA (entered by the user, stored per bullet)
   A line = bullet + cartridge + powder, with the manual's start and
   max charge, velocities, test COAL and source. No manufacturer data
   ships inside the app: each user enters the lines from their own
   current manual.
   ================================================================= */
const normName = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const lineBullet = r => byId('bullets', r.bulletId);
const linePowderName = r => (byId('powders', r.powderId) || {}).name || r.powderName || '';
const lineCartName = r => (byId('cartridges', r.cartridgeId) || {}).name || r.cartridge || '';
const lineWeight = r => (lineBullet(r) || {}).weight ?? r.bulletWeight ?? null;
function refTitle(r) { const b = lineBullet(r); return [lineCartName(r), b ? title('bullets', b) : (fmtQ('mass_gr', r.bulletWeight, 0) + ' ' + (r.bulletDesc || '')).trim(), linePowderName(r)].filter(Boolean).join(' · '); }
function refRange(r) { return (fmtQ('mass_gr', r.start, 1) || '?') + ' → ' + (fmtQ('mass_gr', r.max, 1) || '?') + (r.flag ? ' ' + r.flag : '') + (r.maxVel ? ' (' + fmtQ('vel', r.maxVel, 0) + ')' : ''); }
// Lines that fit a recipe. mode 'pub' = this recipe's bullet; 'bracket' = other bullets
function refOptionsFor(rec, mode) {
  const cart = byId('cartridges', rec.cartridgeId), pw = byId('powders', rec.powderId);
  let list = D.refloads.filter(r => !r.archived);
  if (rec.cartridgeId) list = list.filter(r => r.cartridgeId === rec.cartridgeId || (cart && normName(lineCartName(r)) === normName(cart.name)));
  if (rec.powderId) list = list.filter(r => r.powderId === rec.powderId || (pw && normName(linePowderName(r)) === normName(pw.name)));
  if (rec.bulletId && mode === 'pub') list = list.filter(r => r.bulletId === rec.bulletId);
  if (rec.bulletId && mode === 'bracket') list = list.filter(r => r.bulletId !== rec.bulletId);
  return list.sort((a, b) => ((lineWeight(a) || 0) - (lineWeight(b) || 0)) || refTitle(a).localeCompare(refTitle(b)));
}
const linesForBullet = bid => D.refloads.filter(r => r.bulletId === bid && !r.archived).sort((a, b) => refTitle(a).localeCompare(refTitle(b)));

/* =================================================================
   SECTION 5 — LOAD LOGIC (pure functions, no UI — testable)
   ================================================================= */
// Seating depth = case length + bullet length - COAL (all SI metres)
/* Load density (case fill). Powder volume = charge / bulk density. Compared with
   (a) the whole case's water capacity, and (b) the space left after the seated bullet,
   taken as a cylinder of bullet diameter x seating depth (ignores the boat tail, so the
   bullet's volume is slightly over-counted and the "after bullet" % reads a little high).
   Bulk densities: the powder record if entered, else the maker's published figure. */
const MFR_BULK = { 'vihtavuori|n530': 930, 'vihtavuori|n540': 940, 'vihtavuori|n550': 940, 'vihtavuori|n555': 900, 'vihtavuori|n560': 960, 'vihtavuori|n565': 960, 'vihtavuori|n568': 907, 'vihtavuori|n570': 960 };
const MFR_BULK_SRC = 'Vihtavuori N500 series published bulk density';
function bulkOf(po) {
  if (!po) return null;
  if (po.bulkDensity) return { v: po.bulkDensity, src: 'powder record' };
  const k = String(po.maker || '').toLowerCase().trim() + '|' + String(po.name || '').toLowerCase().replace(/\s+/g, '');
  return MFR_BULK[k] ? { v: MFR_BULK[k], src: MFR_BULK_SRC } : null;
}
function loadDensity(charge, bulk, cap, seat, dia) {
  if (!(charge > 0 && bulk > 0 && cap > 0)) return null;
  const pv = charge / bulk, intr = seat > 0 && dia > 0 ? Math.PI * (dia / 2) ** 2 * seat : null;
  return { total: pv / cap, net: intr != null && cap > intr ? pv / (cap - intr) : null };
}
// For a recipe-like object { charge, powderId, bulletId, cartridgeId, brassId, coal }
function densityFor(o) {
  const po = byId('powders', o.powderId), bu = byId('bullets', o.bulletId), ca = byId('cartridges', o.cartridgeId), br = byId('brass', o.brassId);
  const b = bulkOf(po), cap = (br && br.caseCap) || (ca && ca.caseCap), missing = [];
  if (!b) missing.push('powder bulk density'); if (!cap) missing.push('case capacity');
  if (!b || !cap || o.charge == null) return { missing };
  const seat = seatingDepth(ca && (ca.trimLen || ca.maxCaseLen), bu && bu.length, o.coal);
  if (seat == null) missing.push(bu && bu.length ? 'COAL' : 'bullet length');
  return Object.assign({ missing, bulk: b, cap, capSrc: br && br.caseCap ? 'brass lot (measured)' : 'cartridge' }, loadDensity(o.charge, b.v, cap, seat, bu && bu.diameter));
}
const pct = x => x == null ? '—' : Math.round(x * 100) + '%';
// ---- Fit: lands and magazine (v0.16) ----
// Jump to the lands = jam CBTO − loaded CBTO (positive = off the lands, negative = jammed in).
// Lands differ by bullet ogive, so each firearm + bullet pair has its own fit record. A fit taken
// with another bullet is never used silently; only an old single jam entry on the firearm is
// shown as a fallback, flagged.
// COAL from CBTO: COAL = CBTO + (dummy COAL − dummy CBTO). Bullet tips vary, so it is an estimate.
const FIT_NEAR_JAM = 0.015 * IN, FIT_MAG_TIGHT = 0.010 * IN, FIT_STALE_RDS = 250;
const fitOffset = f => f && f.dummyCOAL != null && f.dummyCBTO != null ? f.dummyCOAL - f.dummyCBTO : null;
function fitFor(fa, bulletId) {
  if (!fa) return null;
  const mine = fa.id && bulletId ? D.fits.filter(f => f.firearmId === fa.id && f.bulletId === bulletId && !f.archived && f.jamCBTO != null)
    .sort((a, b) => ((b.date || '') + (b.updated || '')).localeCompare((a.date || '') + (a.updated || '')))[0] : null;
  if (mine) return { jam: mine.jamCBTO, touch: mine.touchCBTO ?? null, offset: fitOffset(mine), date: mine.date || null, rounds: mine.rounds ?? null, other: false, fit: mine };
  if (fa.jamCBTO != null) return { jam: fa.jamCBTO, touch: null, offset: fa.jamCOAL != null ? fa.jamCOAL - fa.jamCBTO : null, date: fa.jamDate || null, rounds: fa.jamRounds ?? null, other: !!(fa.jamBulletId && bulletId && fa.jamBulletId !== bulletId), fit: null, legacy: true };
  return null;
}
function jumpOf(fa, bulletId, cbto) {
  const f = fitFor(fa, bulletId); if (!f || cbto == null) return null;
  return { jump: f.jam - cbto, other: f.other };
}
const jumpTxt = j => !j ? '' : (j.jump >= 0 ? fmtQf('len_in', j.jump) + ' jump' : fmtQf('len_in', -j.jump) + ' into the lands') + (j.other ? ' (jam measured with a different bullet)' : '');
// One loaded round (or planned step) against the lands and the magazine.
// coal: a measured COAL if you have one; otherwise it is estimated from CBTO with the fit's offset.
function fitCheck(fa, bulletId, cbto, coal) {
  const f = fitFor(fa, bulletId);
  const o = { fit: f, jump: null, offTouch: null, coal: coal ?? null, coalEst: false, mag: fa && fa.magCOAL != null ? fa.magCOAL : null, magRoom: null, flags: [] };
  if (f && cbto != null) { o.jump = f.jam - cbto; if (f.touch != null) o.offTouch = f.touch - cbto; }
  if (o.coal == null && f && f.offset != null && cbto != null) { o.coal = cbto + f.offset; o.coalEst = true; }
  if (o.mag != null && o.coal != null) o.magRoom = o.mag - o.coal;
  if (o.jump != null) {
    if (o.jump <= 1e-7) o.flags.push(['red', 'At or past jam — the bullet is pushed into the lands. Pressure rises.']);
    else if (o.offTouch != null && o.offTouch <= 1e-7) o.flags.push(['red', 'Past the touch point — the bullet starts in contact with the lands. Pressure rises.']);
    else if (o.jump < FIT_NEAR_JAM) o.flags.push(['amber', 'Within ' + fmtQf('len_in', FIT_NEAR_JAM) + ' of jam — close to touching the lands. Watch velocity and pressure signs.']);
  }
  if (o.magRoom != null) {
    if (o.magRoom < -1e-7) o.flags.push(['red', 'COAL ' + (o.coalEst ? '(estimated) ' : '') + 'is ' + fmtQf('len_in', -o.magRoom) + ' longer than the magazine limit — single-load only.']);
    else if (o.magRoom < FIT_MAG_TIGHT) o.flags.push(['amber', 'COAL ' + (o.coalEst ? '(estimated) ' : '') + 'is within ' + fmtQf('len_in', FIT_MAG_TIGHT) + ' of the magazine limit — tips vary; check a dummy round.']);
  }
  if (f && f.other) o.flags.push(['amber', 'Jam was measured with a different bullet — measure it with this one.']);
  o.level = o.flags.some(x => x[0] === 'red') ? 'red' : o.flags.length ? 'amber' : 'ok';
  return o;
}
// Short text for a card or table cell
function fitLine(o) {
  const p = [];
  if (o.jump != null) p.push(o.jump >= 0 ? fmtQf('len_in', o.jump) + ' off jam' : fmtQf('len_in', -o.jump) + ' into the lands');
  if (o.offTouch != null) p.push(o.offTouch >= 0 ? fmtQf('len_in', o.offTouch) + ' off touch' : 'past touch');
  if (o.coal != null) p.push('COAL ' + (o.coalEst ? '≈ ' : '') + fmtQf('len_in', o.coal));
  if (o.magRoom != null) p.push(o.magRoom < -1e-7 ? 'too long for magazine' : 'fits magazine (' + fmtQf('len_in', o.magRoom) + ' room)');
  return p.join(' · ');
}
const levelColor = l => l === 'red' ? 'var(--red)' : l === 'amber' ? 'var(--amber)' : 'var(--green)';
// One-line summary of a firearm's fit for a bullet (session and recipe headers)
function fitSummary(fa, bulletId) {
  if (!fa) return '';
  const f = fitFor(fa, bulletId), p = [];
  if (f) {
    p.push('Lands (jam): CBTO ' + fmtQ('len_in', f.jam) + (f.touch != null ? ' · touch ' + fmtQ('len_in', f.touch) : '') + (f.date ? ' · measured ' + f.date : '') + (f.rounds != null ? ' at ' + f.rounds + ' rds' : ''));
    if (f.offset == null) p.push('add a dummy round CBTO + COAL to the fit record to estimate COAL');
  }
  if (fa.magCOAL != null) p.push('magazine COAL ' + fmtQ('len_in', fa.magCOAL));
  return p.join(' · ');
}
function fitStale(fa, f) { return fa && f && fa.roundCount != null && f.rounds != null && fa.roundCount - f.rounds >= FIT_STALE_RDS ? fa.roundCount - f.rounds : 0; }
function seatingDepth(caseLen, bulletLen, coal) { if ([caseLen, bulletLen, coal].some(v => v == null)) return null; return caseLen + bulletLen - coal; }
// Charge vs published range: 'none' | 'below' | 'inrange' | 'over' | 'bad'
function chargeStatus(charge, start, max) {
  if (max == null) return 'none';
  if (start != null && start > max) return 'bad';
  if (charge == null) return 'none';
  if (charge > max + 1e-9) return 'over';
  if (start != null && charge < start - 1e-9) return 'below';
  return 'inrange';
}
// Pressure band colour (Phase 5 uses it): green < 90% MAP, amber 90–100%, red above MAP
function bandColor(lo, hi, map) { if (hi > map) return 'red'; if (hi >= 0.9 * map) return 'amber'; return 'green'; }
function recipeChecks(r) {
  const out = []; const cart = byId('cartridges', r.cartridgeId), fa = byId('firearms', r.firearmId), bul = byId('bullets', r.bulletId), br = byId('brass', r.brassId), pw = byId('powders', r.powderId);
  const ref = effRef(r), cs = chargeStatus(r.charge, ref.start, ref.max), lbl = ref.kind === 'bracketing' ? 'bracketing' : 'published';
  if (ref.max == null) out.push(['red', 'No published data entered. Enter the starting and maximum charge from a current manual for this exact bullet and powder.']);
  if (ref.kind === 'bracketing' && ref.max != null) out.push(['amber', 'No published data for this bullet — using bracketing data (' + [r.brLoLabel, r.brHiLabel].filter(Boolean).join(' / ') + '). The lower maximum is the ceiling. Bullet length and bearing surface can move pressure more than weight.']);
  if (cs === 'bad') out.push(['red', 'Starting charge is greater than the maximum — check what you entered.']);
  if (cs === 'over') out.push(['red', 'Charge is ABOVE your entered ' + lbl + ' maximum.']);
  if (r.id && typeof lowestStop === 'function') { const stp = lowestStop(r.id); if (stp && r.charge != null && r.charge >= stp.charge - 1e-9) out.push(['red', 'Charge is at or above ' + fmtQ('mass_gr', stp.charge, 1) + ', where you logged pressure signs (' + stp.signs.join(', ') + ').']); }
  if (cs === 'below') out.push(['amber', 'Charge is below the ' + lbl + ' starting charge.']);
  if (fa && cart && fa.cartridgeId !== cart.id) out.push(['red', 'Firearm is chambered for ' + refName('cartridges', fa.cartridgeId) + ', recipe cartridge is ' + cart.name + '.']);
  if (br && cart && br.cartridgeId !== cart.id) out.push(['red', 'Brass lot is ' + refName('cartridges', br.cartridgeId) + ', not ' + cart.name + '.']);
  if (bul && cart && bul.diameter && cart.grooveDia && Math.abs(bul.diameter - cart.grooveDia) > 0.0254e-3 * 1.5) out.push(['amber', 'Bullet diameter ' + fmtQ('len_in', bul.diameter) + ' differs from groove diameter ' + fmtQ('len_in', cart.grooveDia) + '.']);
  if (cart && cart.maxCOAL && r.coal && r.coal > cart.maxCOAL) out.push(['amber', 'COAL is longer than the cartridge max COAL — check magazine fit and jump/jam to the lands.']);
  if (fa && r.bulletId && (r.cbto != null || r.coal != null)) fitCheck(fa, r.bulletId, r.cbto, r.coal).flags.forEach(x => out.push([x[0], 'Fit: ' + x[1]]));
  if (r.pubCOAL && r.coal && r.coal < r.pubCOAL - 1e-6) out.push(['amber', 'COAL is shorter than the published test COAL — less case volume raises pressure.']);
  if (cart && !cart.verified) out.push(['amber', 'Cartridge specs (incl. MAP) are not marked verified.']);
  ['refLoadId', 'brLoRefId', 'brHiRefId'].forEach(k => { const rl = byId('refloads', r[k]); if (rl && rl.verify && (k === 'refLoadId') === (ref.kind === 'published')) out.push(['amber', 'Reference line "' + refTitle(rl) + '" is marked VERIFY — check it against the printed ' + String(rl.source).split(',')[0] + ' page before relying on it.']); });
  if (pw && (!pw.paramStatus || pw.paramStatus === 'none') && APP.build === 'public') out.push(['amber', 'Powder has no model parameters.']);
  return out;
}
function labelText(r) {
  const L = [];
  L.push((r.name || 'Load').toUpperCase());
  L.push(refName('cartridges', r.cartridgeId) + (r.firearmId ? '  |  ' + refName('firearms', r.firearmId) : ''));
  if (r.bulletId) L.push('Bullet: ' + refName('bullets', r.bulletId));
  if (r.powderId) L.push('Powder: ' + refName('powders', r.powderId) + (r.charge != null ? '  ' + fmtQ('mass_gr', r.charge, 1) : ''));
  if (r.primerId) L.push('Primer: ' + refName('primers', r.primerId));
  if (r.brassId) { const b = byId('brass', r.brassId); L.push('Brass: ' + (b ? b.headstamp + (b.firings != null ? ' (' + b.firings + '× fired)' : '') : '')); }
  const dims = []; if (r.coal) dims.push('COAL ' + fmtQ('len_in', r.coal)); if (r.cbto) dims.push('CBTO ' + fmtQ('len_in', r.cbto)); if (dims.length) L.push(dims.join('  '));
  L.push('Loaded: ' + today() + '   Status: ' + (r.status || 'test').toUpperCase());
  return L.join('\n');
}
function labelHTML(r) {
  const lines = labelText(r).split('\n').map((l, i) => i === 0 ? '<h1>' + esc(l) + '</h1>' : '<p>' + esc(l) + '</p>').join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Box label</title><style>@page{size:3.5in 2in;margin:.12in}body{font:10pt/1.3 Arial,sans-serif;margin:0}.l{border:1px solid #000;padding:.08in;width:3.25in}h1{font-size:12pt;margin:0 0 3pt}p{margin:0}button{margin-top:12px;font-size:14pt}@media print{button{display:none}}</style></head><body><div class="l">' + lines + '</div><button onclick="print()">Print</button></body></html>';
}

/* =================================================================
   SECTION 5b — GROUP GEOMETRY (pure functions, no UI — testable)
   Centre-to-centre (c-t-c) = largest distance between any two hole
   centres. Edge-to-edge = c-t-c + bullet diameter (the outside spread
   of the two farthest holes). Angular size uses true minutes of angle:
   MOA = atan(size / distance) in degrees × 60 (1 MOA ≈ 1.047 in at
   100 yd); MIL = atan(size / distance) × 1000.
   Mean radius = average distance of each hole from the group centre.
   Perspective correction: a planar homography fitted to 4 corners of
   a known square maps photo pixels onto the target plane (direct
   linear transform, Hartley & Zisserman, "Multiple View Geometry in
   Computer Vision", 2nd ed., ch. 4).
   ================================================================= */
function solveLinear(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  const h = solveLinear(A, b); return h ? [...h, 1] : null;
}
function applyH(h, p) { const [x, y] = p, w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }
// indices of the two points farthest apart (they set the centre-to-centre size)
function farthestPair(pts) { let best = -1, bi = 0, bj = 1; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d > best) { best = d; bi = i; bj = j; } } return [bi, bj]; }
function groupStats(pts, dia, dist) {
  const n = pts.length; let ctc = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) ctc = Math.max(ctc, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  const cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n;
  const mr = pts.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / n;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const ang = dist ? Math.atan(ctc / dist) : null;
  return { n, ctc, e2e: dia ? ctc + dia : null, mr, ev: Math.max(...ys) - Math.min(...ys), eh: Math.max(...xs) - Math.min(...xs),
    moa: ang != null ? ang * 180 / Math.PI * 60 : null, mil: ang != null ? ang * 1000 : null };
}

/* =================================================================
   SECTION 5c — STATISTICS + LADDER ANALYSIS (pure functions)
   SD is the sample standard deviation (n − 1). The confidence
   interval on SD uses the chi-square distribution of (n−1)s²/σ²
   for normally distributed velocities (NIST/SEMATECH e-Handbook of
   Statistical Methods, §7.2.3.1):
     σ_low  = s·√((n−1)/χ²(1−α/2, n−1))
     σ_high = s·√((n−1)/χ²(α/2,   n−1))
   χ² quantiles come from the regularized incomplete gamma function
   (series + continued fraction, Press et al., Numerical Recipes,
   §6.2), inverted by bisection.
   ================================================================= */
function lnGamma(z) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z, y = z, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015;
  for (let j = 0; j < 6; j++) s += c[j] / ++y;
  return -t + Math.log(2.5066282746310005 * s / x);
}
function gammaP(a, x) {
  if (x <= 0) return 0;
  const gln = lnGamma(a);
  if (x < a + 1) { let ap = a, sum = 1 / a, del = sum; for (let n = 0; n < 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; } return sum * Math.exp(-x + a * Math.log(x) - gln); }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
}
function chi2inv(p, k) {
  let lo = 0, hi = Math.max(10, k + 40 * Math.sqrt(2 * k) + 50);
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (gammaP(k / 2, mid / 2) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
function sdCI(sd, n, conf = 0.90) {
  if (!(n >= 2) || sd == null) return null; const a = 1 - conf, k = n - 1;
  return [sd * Math.sqrt(k / chi2inv(1 - a / 2, k)), sd * Math.sqrt(k / chi2inv(a / 2, k))];
}
// Velocity stats for one string (SI m/s). Excluded shots are left out.
function stringStats(st) {
  if (!st) return null;
  if (st.mode === 'summary') {
    const n = st.sumN || 0; if (!n || st.sumMean == null) return null;
    return { n, mean: st.sumMean, sd: st.sumSD ?? null, es: st.sumES ?? null, ci: st.sumSD != null ? sdCI(st.sumSD, n) : null, summary: true };
  }
  const v = (st.shots || []).filter(s => !s.ex && s.v != null).map(s => s.v); const n = v.length; if (!n) return null;
  const mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  return { n, mean, sd, es: Math.max(...v) - Math.min(...v), ci: sd != null ? sdCI(sd, n) : null, summary: false };
}
const SIGNS = ['Ejector swipe', 'Heavy bolt lift', 'Flattened primer', 'Cratered primer', 'Expanded primer pocket', 'Case head expansion', 'Other pressure sign'];
// Combine strings into one point per charge (0.01 gr bins)
function binStrings(strings) {
  const bins = new Map();
  strings.forEach(st => {
    if (st.charge == null) return; const key = Math.round(st.charge / GR * 100);
    const b = bins.get(key) || { charge: st.charge, parts: [], stop: false, signs: new Set(), vals: [], all: [], esSum: null };
    const ss = stringStats(st); if (ss) b.parts.push(ss);
    if (st.mode !== 'summary') (st.shots || []).forEach(x => { if (x.v == null) { if (x.miss) b.all.push({ v: null, ex: true, miss: true, n: x.n }); return; } b.all.push({ v: x.v, ex: !!x.ex, n: x.n }); if (!x.ex) b.vals.push(x.v); }); else if (st.sumES != null) b.esSum = Math.max(b.esSum || 0, st.sumES);
    if (st.signs && st.signs.length) { b.stop = true; st.signs.forEach(x => b.signs.add(x)); }
    bins.set(key, b);
  });
  return [...bins.values()].map(b => {
    const n = b.parts.reduce((a, p) => a + p.n, 0);
    const mean = n ? b.parts.reduce((a, p) => a + p.mean * p.n, 0) / n : null;
    // pooled SD: within-string variance plus between-string spread of means
    let sd = null; if (n > 1) { const ss = b.parts.reduce((a, p) => a + (p.sd != null ? p.sd ** 2 * (p.n - 1) : 0) + p.n * (p.mean - mean) ** 2, 0); sd = Math.sqrt(ss / (n - 1)); }
    const es = b.vals.length > 1 ? Math.max(...b.vals) - Math.min(...b.vals) : b.esSum;
    return { charge: b.charge, n, mean, sd, es, stop: b.stop, signs: [...b.signs], shots: b.all };
  }).sort((a, b) => a.charge - b.charge);
}
const recipeStrings = recipeId => D.sessions.filter(s => s.recipeId === recipeId && !s.archived).flatMap(s => s.strings || []);
const ladderPoints = recipeId => binStrings(recipeStrings(recipeId));
function linFit(pts) { const n = pts.length; if (n < 2) return null; const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n; let sxy = 0, sxx = 0; pts.forEach(p => { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) ** 2; }); return sxx ? { slope: sxy / sxx, icpt: my - sxy / sxx * mx } : null; }
// Flat spot = adjacent pair whose velocity gain per unit charge is under
// half the overall trend. Returns indices i meaning segment (i, i+1).
function flatSpots(pts) {
  const p = pts.filter(x => x.mean != null && !x.stop); const f = linFit(p.map(x => [x.charge, x.mean])); if (!f || f.slope <= 0 || p.length < 3) return [];
  const out = []; for (let i = 0; i < p.length - 1; i++) { const s = (p[i + 1].mean - p[i].mean) / (p[i + 1].charge - p[i].charge); if (s < 0.5 * f.slope) out.push([p[i].charge, p[i + 1].charge]); }
  return out;
}
function lowestStop(recipeId) { const s = ladderPoints(recipeId).filter(p => p.stop); return s.length ? s[0] : null; }
// Reference data for a recipe: exact published, or bracketing weights
function effRef(r) {
  if (r.refType === 'bracketing (nearest bullet weights)') {
    const mx = [r.brLoMax, r.brHiMax].filter(v => v != null), st = [r.brLoStart, r.brHiStart].filter(v => v != null);
    return { kind: 'bracketing', start: st.length ? Math.min(...st) : null, max: mx.length ? Math.min(...mx) : null };
  }
  return { kind: 'published', start: r.pubStart ?? null, max: r.pubMax ?? null };
}


/* --- Relative burn rate (v0.19.4) ---
   Rank order from the Hodgdon 'Relative Burn Rates From Fastest to Slowest' chart (rev. Feb 2024),
   1 = fastest, 176 = slowest. Only the order is kept here: the chart gives no burn-rate numbers, so it
   cannot feed the pressure model. Hodgdon labels it a rough guide; real behaviour changes with
   cartridge, bullet and conditions. Names are matched loosely (maker optional, 'RL-26' = 'Reloder 26'). */
const BURN_SRC = 'Hodgdon relative burn rate chart, rev. Feb 2024';
const BURN_CHART = [
  'Norma R1',
  'Vihtavuori N310',
  'Alliant EXTRA-LITE',
  'Accurate NITRO 100 NF',
  'Alliant e3',
  'Hodgdon PERFECT PATTERN',
  'Hodgdon TITEWAD',
  'Ramshot COMPETITION',
  'Alliant RED DOT',
  'Alliant PROMO',
  'Hodgdon CLAYS',
  'Alliant CLAY DOT',
  'Hodgdon HI-SKOR 700-X',
  'Alliant BULLSEYE',
  'Alliant SPORT PISTOL',
  'Hodgdon HIGH GUN',
  'Hodgdon TITEGROUP',
  'Alliant AMERICAN SELECT',
  'Accurate SOLO 1000',
  'Alliant GREEN DOT',
  'Ramshot TRUE BLUE',
  'Winchester WST',
  'Hodgdon TRAIL BOSS',
  'Winchester SUPER HANDICAP',
  'Hodgdon INTERNATIONAL',
  'Vihtavuori N320',
  'Accurate NO.2',
  'Ramshot ZIP',
  'Hodgdon HP-38',
  'Winchester 231',
  'Alliant 20/28',
  'Vihtavuori N32C - TIN STAR',
  'Winchester 244',
  'Alliant UNIQUE',
  'Hodgdon UNIVERSAL',
  'Alliant POWER PISTOL',
  'Vihtavuori N330',
  'Alliant HERCO',
  'Winchester WSF',
  'Vihtavuori N340',
  'Alliant BE-86',
  'Accurate NO. 5',
  'Hodgdon HS-6',
  'Winchester AUTOCOMP',
  'Hodgdon CFE PISTOL',
  'Ramshot SILHOUETTE',
  'Vihtavuori 3N37',
  'Vihtavuori N350',
  'Vihtavuori 3N38',
  'Winchester 572',
  'Alliant BLUE DOT',
  'Accurate NO. 7',
  'Alliant PRO REACH',
  'Hodgdon LONGSHOT',
  'Alliant 410',
  'Accurate TCM',
  'Alliant 2400',
  'Ramshot ENFORCER',
  'Vihtavuori N105',
  'Accurate NO. 9',
  'Accurate 4100',
  'Alliant STEEL',
  'Norma R123',
  'Vihtavuori N110',
  'Hodgdon LIL\' GUN',
  'Hodgdon H110',
  'Winchester 296',
  'Accurate #11 FS',
  'IMR 4227',
  'Alliant POWER PRO 300-MP',
  'Accurate 5744',
  'Accurate 1680',
  'Accurate LT-30',
  'Hodgdon CFE BLK',
  'Norma 200',
  'Accurate 2200',
  'Alliant RELODER 7',
  'Accurate LT-32',
  'IMR 4198',
  'Hodgdon H4198',
  'Vihtavuori N120',
  'Norma 201',
  'Alliant POWER PRO 1200-R',
  'Vihtavuori N130',
  'Hodgdon H322',
  'Accurate 2015BR',
  'Alliant RELODER 10X',
  'IMR 3031',
  'Vihtavuori N133',
  'Hodgdon BENCHMARK',
  'Hodgdon H335',
  'Ramshot X-TERMINATOR',
  'Accurate 2230',
  'Accurate 2460',
  'IMR 8208 XBR',
  'Alliant AR COMP',
  'Ramshot TAC',
  'Alliant POWER PRO VARMINT',
  'Hodgdon H4895',
  'Vihtavuori N530',
  'IMR 4895',
  'Vihtavuori N135',
  'Alliant RELODER 12',
  'Accurate 2495',
  'IMR 4166',
  'IMR 4064',
  'Norma 202',
  'Accurate 4064',
  'Accurate 2520',
  'Alliant RELODER 15',
  'Norma 203B',
  'Vihtavuori N140',
  'Hodgdon VARGET',
  'Winchester 748',
  'Winchester StaBALL Match',
  'Hodgdon BL-C(2)',
  'Vihtavuori N540',
  'Hodgdon CFE 223',
  'Alliant RELODER 15.5',
  'Alliant POWER PRO 2000-MR',
  'Hodgdon LEVEREVOLUTION',
  'Hodgdon H380',
  'Ramshot BIG GAME',
  'Vihtavuori N150',
  'Alliant POWER PRO 4000-MR',
  'Winchester 760',
  'Accurate 2700',
  'Norma URP',
  'Vihtavuori N550',
  'IMR 4350',
  'IMR 4451',
  'Alliant RELODER 16',
  'Hodgdon H4350',
  'Alliant RELODER 17',
  'Accurate 4350',
  'Norma 204',
  'Hodgdon HYBRID 100V',
  'Winchester StaBALL 6.5',
  'Hodgdon SUPERFORMANCE',
  'Alliant RELODER 19',
  'IMR 4831',
  'Ramshot HUNTER',
  'Vihtavuori N160',
  'Vihtavuori N555',
  'Norma 205',
  'Hodgdon H4831 & H4831SC',
  'Vihtavuori N560',
  'IMR 4955',
  'Norma MRP',
  'Alliant RELODER 22',
  'Norma MRP2',
  'Alliant RELODER 23',
  'Vihtavuori N165',
  'IMR 7828SC',
  'Alliant RELODER 25',
  'Vihtavuori N565',
  'Vihtavuori N170',
  'Accurate MAGPRO',
  'IMR 7977',
  'Alliant RELODER 26',
  'Hodgdon H1000',
  'Ramshot GRAND',
  'Ramshot MAGNUM',
  'Norma 217',
  'Hodgdon RETUMBO',
  'Winchester StaBALL HD',
  'IMR 8133',
  'Vihtavuori N568',
  'Ramshot LRT',
  'Vihtavuori N570',
  'Alliant RELODER 33',
  'Vihtavuori 24N41',
  'Hodgdon H50BMG',
  'Hodgdon US869',
  'Alliant RELODER 50',
  'Vihtavuori 20N29'
];
const BURN_MAKERS = ['Norma', 'Vihtavuori', 'Alliant', 'Accurate', 'Hodgdon', 'Ramshot', 'Winchester', 'IMR'];
function burnNorm(maker, name) {
  let m = String(maker || '').trim().toUpperCase(), n = String(name || '').trim().toUpperCase();
  // a maker word at the start of the name belongs to the maker ("IMR 4350", "Alliant Reloder 26")
  const hit = BURN_MAKERS.find(x => n.startsWith(x.toUpperCase() + ' ')); if (hit) { if (!m) m = hit.toUpperCase(); n = n.slice(hit.length + 1); }
  n = n.replace(/\bRE(LOADER|LODER)?\b\s*-?\s*(?=\d)|\bRL\s*-?\s*(?=\d)/g, 'RELODER ')   // RL-26, Re 26, Reloader 26 → Reloder 26
       .replace(/\bNO\.?\s*(?=\d)/g, '').replace(/#/g, '').replace(/\bSSC\b/g, 'SC')
       .replace(/[^A-Z0-9.]/g, '').replace(/\.(?!\d)/g, '');
  return { m: m.replace(/[^A-Z]/g, ''), n };
}
let _burnIdx = null;
function burnIndex() {
  if (_burnIdx) return _burnIdx;
  const byFull = new Map(), byName = new Map();
  BURN_CHART.forEach((e, i) => {
    const sp = e.indexOf(' '), maker = e.slice(0, sp);
    let names = [e.slice(sp + 1)];
    if (/ & /.test(names[0])) names = names[0].split(' & ');           // "H4831 & H4831SC"
    if (/ - /.test(names[0])) names = [names[0], names[0].split(' - ')[0]]; // "N32C - TIN STAR" → also N32C
    names.forEach(nm => { const k = burnNorm(maker, nm); byFull.set(k.m + '|' + k.n, i + 1); byName.set(k.n, byName.has(k.n) ? 0 : i + 1); });
  });
  return (_burnIdx = { byFull, byName });
}
// rank 1..176 for a powder record (or {maker, name}), null when it is not on the chart
function burnRankOf(p) {
  if (!p || !p.name) return null;
  const k = burnNorm(p.maker, p.name), x = burnIndex();
  return x.byFull.get(k.m + '|' + k.n) || x.byName.get(k.n) || null;
}
// neighbours on the chart, faster and slower, as [{rank, name}]
function burnNeighbours(rank, n = 2) {
  if (!rank) return [];
  const out = []; for (let r = Math.max(1, rank - n); r <= Math.min(BURN_CHART.length, rank + n); r++) out.push({ rank: r, name: burnLabel(BURN_CHART[r - 1]) });
  return out;
}
// chart names are in capitals: "Alliant RELODER 25" → "Alliant Reloder 25"
const BURN_KEEP = ['CFE', 'BLK', 'MRP', 'MRP2', 'URP', 'LRT', 'TAC', 'TCM', 'WST', 'WSF', 'HS', 'HP', 'BE', 'AR', 'NF', 'FS', 'XBR', 'SC', 'MR', 'MP', 'BR', 'HD', 'LT', 'US', 'IMR', 'BMG', 'BL', 'C'];
function burnLabel(e) { return e.replace(/\b([A-Z][A-Z']+)\b/g, w => BURN_KEEP.includes(w) || w.length < 3 ? w : w[0] + w.slice(1).toLowerCase()); }
function burnCardHTML(p) {
  const r = burnRankOf(p);
  const body = r ? '<div class="big">#' + r + ' <span class="muted small">of ' + BURN_CHART.length + ' (1 = fastest)</span></div>' +
      '<div class="small" style="margin:6px 0">' + burnNeighbours(r, 3).map(x => (x.rank === r ? '<b>' : '') + '#' + x.rank + ' ' + esc(x.name) + (x.rank === r ? '</b>' : '')).join('<br>') + '</div>'
    : '<p class="small" style="margin:4px 0">Not found on the chart under this maker and name. Check the spelling (e.g. "Reloder 26", "H4831SC").</p>';
  return '<div class="card" style="margin-bottom:10px"><div class="muted small">Relative burn rate</div>' + body + '<p class="muted small" style="margin:6px 0 0">' + esc(BURN_SRC) + '. Rank order only, a rough guide: burn behaviour changes with cartridge, bullet and conditions. Never swap powders by rank; use published data for the powder you load.</p></div>';
}
