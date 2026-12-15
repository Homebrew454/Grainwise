// Grainwise — Dope tab (Phase 3): drop and wind card, maximum point-blank range, truing.
// The physics is in extbal.js (EB); this file only gathers inputs, calls EB and draws the card.
//
// Decisions (2026-12-05, Dan):
//  - Muzzle velocity comes from the latest chronograph average for the recipe's charge, optionally
//    corrected for powder temperature (fps per °F, entered once measured); a typed or trued MV overrides it.
//  - The zero is tied to the conditions it was set in (saved on the firearm). The bore angle is solved
//    in those conditions; today's card flies that same bore angle in today's air, as Kestrel/AB do.

const MOA_PER_MRAD = 3.437746771;
const rq = si => fmtN(fromSI('range', si), 0) + ' ' + unitOf('range'), vq = si => fmtN(fromSI('vel', si), 0) + ' ' + unitOf('vel');
const DP_DEF = () => ({ rid: '', airK: toSI('temp', 59, 'imp'), powderK: null, baro: toSI('baro', 29.92, 'imp'), baroType: 'station', altM: 0, rh: 50,
  windSpd: toSI('wind', 10, 'imp'), windClock: 3, angle: 0, cor: false, lat: null, az: null, spin: true,
  start: toSI('range', 100, 'imp'), end: toSI('range', 800, 'imp'), step: toSI('range', 50, 'imp'), unit: null, vital: toSI('len_in', 6, 'imp'), model: null,
  trueR: toSI('range', 500, 'imp'), trueObs: null });
function dpState() {
  if (!S.dope) { const saved = getMeta('dope'); S.dope = Object.assign(DP_DEF(), saved && typeof saved === 'object' ? saved : {}); }
  if (S.dope.rid && !byId('recipes', S.dope.rid)) S.dope.rid = '';
  return S.dope;
}
async function dpSave() { try { const o = Object.assign({}, S.dope); delete o.trueResult; await setMeta('dope', o); } catch (e) { console.error(e); } }
const dpRecipes = () => D.recipes.filter(r => !r.archived && r.firearmId && r.bulletId).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
const dpPer = rid => { const all = getMeta('dopeR') || {}; return all[rid] || {}; };
async function dpSetPer(rid, patch) { const all = Object.assign({}, getMeta('dopeR') || {}); all[rid] = Object.assign({}, all[rid] || {}, patch); for (const k of Object.keys(all[rid])) if (all[rid][k] == null) delete all[rid][k]; await setMeta('dopeR', all); }

// Latest chronograph average at the recipe's charge (same rifle, bullet and powder), with the powder temperature it was shot at
function mvFromChrono(rc) {
  if (!rc || rc.charge == null) return null;
  const tol = 0.02 * GR; let best = null;
  D.sessions.filter(s => !s.archived && s.firearmId === rc.firearmId && sesBullet(s) === rc.bulletId && sesPowder(s) === rc.powderId).forEach(s => {
    const vs = []; (s.strings || []).forEach(st => { if (st.charge != null && Math.abs(st.charge - rc.charge) <= tol && st.mode !== 'summary') (st.shots || []).forEach(x => { if (x.v != null && !x.ex) vs.push(x.v); }); });
    if (vs.length < 3) return;
    const tRef = s.powderTemp != null && s.powderTempEnd != null ? (s.powderTemp + s.powderTempEnd) / 2 : s.powderTemp ?? s.powderTempEnd ?? s.airTemp ?? null;
    const c = { mv: vs.reduce((a, b) => a + b, 0) / vs.length, n: vs.length, date: s.date || '', tRef, sid: s.id };
    if (!best || (c.date || '') > (best.date || '')) best = c;
  });
  return best;
}
// Muzzle velocity for a given powder temperature: override (typed / trued) or chrono, then the temperature correction
function dpMV(rc, powderK) {
  const per = dpPer(rc.id), ch = mvFromChrono(rc), sens = per.sens || 0;
  const base = per.mv ? { mv: per.mv.v, tRef: per.mv.tRef, src: per.mv.src || 'typed' } : ch ? { mv: ch.mv, tRef: ch.tRef, src: 'chrono', ch } : null;
  if (!base) return null;
  const adj = sens && base.tRef != null && powderK != null ? sens * (powderK - base.tRef) : 0;
  return Object.assign({ mvAt: base.mv + adj, adj, sens }, base);
}
const dpStation = d => d.baroType === 'sealevel' ? EB.stationFromSeaLevel(d.baro, d.altM || 0) : d.baro;

function dpCompute() {
  const d = dpState(), rc = byId('recipes', d.rid); if (!rc) return { err: 'Pick a recipe with a rifle and bullet.' };
  const fa = byId('firearms', rc.firearmId), bu = byId('bullets', rc.bulletId); if (!fa || !bu) return { err: 'The recipe needs a rifle and a bullet.' };
  const model = d.model && bu['bc' + d.model] ? d.model : bu.bcG7 ? 'G7' : bu.bcG1 ? 'G1' : null;
  if (!model) return { err: 'Enter a G1 or G7 BC on the bullet (' + title('bullets', bu) + ').' };
  const powderK = d.powderK ?? d.airK, mv = dpMV(rc, powderK);
  if (!mv) return { err: 'No muzzle velocity yet: no chronograph string of 3+ shots at ' + fmtQ('mass_gr', rc.charge) + ' for this rifle, bullet and powder. Type an MV below.' };
  const notes = [];
  const sightH = fa.sightHeight ?? (notes.push('Sight height not set on ' + fa.name + ': using 1.5 in.'), toSI('len_in', 1.5, 'imp'));
  const zeroR = fa.zeroRange ?? (notes.push('Zero range not set on ' + fa.name + ': using 100 yd.'), toSI('range', 100, 'imp'));
  const bullet = { massKg: bu.weight, diaM: bu.diameter, lenM: bu.length, twistM: fa.twist ? fa.twist * (fa.twistDir === 'left' ? -1 : 1) : null };
  if (d.spin && (!bu.length || !fa.twist)) notes.push('Spin drift off: needs bullet length and barrel twist.');
  const atm = EB.atmosphere({ tempK: d.airK, pressPa: dpStation(d), rh: d.rh });
  const base = { bc: bu['bc' + model], model, sightH, look: (d.angle || 0) * Math.PI / 180, bullet, spin: !!d.spin };
  // Zero: solved in the conditions saved on the firearm (else today's)
  const zc = fa.zeroTemp != null && fa.zeroBaro != null;
  if (!zc) notes.push('Zero conditions not saved on ' + fa.name + ': assuming it was zeroed in today’s conditions.');
  const atm0 = zc ? EB.atmosphere({ tempK: fa.zeroTemp, pressPa: fa.zeroBaro, rh: fa.zeroRH ?? 50 }) : atm;
  const mv0 = zc ? dpMV(rc, fa.zeroPowderTemp ?? fa.zeroTemp).mvAt : mv.mvAt;
  let elev;
  try { elev = EB.zeroAngle(Object.assign({}, base, { mv: mv0, atm: atm0, look: 0, wind: null, omega: null }), zeroR); } catch (e) { return { err: 'Could not solve the zero: ' + e.message }; }
  const cfg = Object.assign({}, base, { mv: mv.mvAt, atm, wind: EB.windVec(d.windSpd || 0, d.windClock || 3), omega: d.cor ? EB.omegaVec(d.lat, d.az) : null });
  if (d.cor && !cfg.omega) notes.push('Coriolis off: enter latitude and shot direction.');
  const end = Math.max(d.end, d.start), step = Math.max(d.step, toSI('range', 5, 'imp'));
  const res = EB.solve(Object.assign({}, cfg, { elev, step, maxR: end }));
  res.rows = res.rows.filter(r => r.r >= d.start - 1e-6);
  const zeroRow = EB.solve(Object.assign({}, cfg, { elev, wind: null, omega: null, spin: false, step: zeroR, maxR: zeroR })).rows[0];
  let mp = null, pb = null;
  try {
    const still = Object.assign({}, cfg, { wind: null, omega: null, maxR: Math.max(end, toSI('range', 800, 'imp')) });
    mp = EB.mpbr(still, d.vital); pb = EB.pointBlank(still, elev, d.vital);
    if (mp) mp.at100 = EB.solve(Object.assign({}, still, { elev: mp.elev, step: toSI('range', 100, 'imp'), maxR: toSI('range', 100, 'imp') })).rows[0].y;
  } catch (e) { console.error(e); }
  return { rc, fa, bu, model, mv, atm, cfg, elev, res, zeroR, zeroRow, zc, mp, pb, notes, sightH };
}

/* ---------- view ---------- */
function vDope() {
  const d = dpState(), rs = dpRecipes();
  if (!d.rid && rs.length) { d.rid = rs[0].id; }
  const rc = byId('recipes', d.rid), fa = rc ? byId('firearms', rc.firearmId) : null, bu = rc ? byId('bullets', rc.bulletId) : null;
  if (!d.unit) d.unit = fa && fa.scopeUnit === 'MOA' ? 'MOA' : 'MIL';
  const inp = (k, label, q, opt) => { const v = d[k]; const val = v == null ? '' : q ? fmtN(fromSI(q, v), (opt && opt.dp) ?? Q[q][UNITS].dp) : v;
    return '<label class="cf"><span>' + esc(label) + (q ? ' <em>' + esc(unitOf(q)) + '</em>' : opt && opt.u ? ' <em>' + esc(opt.u) + '</em>' : '') + '</span><input data-dp="' + k + '"' + (q ? ' data-q="' + q + '"' : '') + ' type="text" inputmode="decimal" autocomplete="off" value="' + esc(String(val).replace(/,/g, '')) + '"></label>'; };
  const sel = (k, label, opts) => '<label class="cf"><span>' + esc(label) + '</span><select data-dp="' + k + '">' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(d[k]) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  const per = rc ? dpPer(rc.id) : {}, ch = rc ? mvFromChrono(rc) : null;
  const mvCard = rc ? '<div class="card"><h3>Muzzle velocity</h3>' +
    (ch ? '<p class="small" style="margin:0 0 6px">Chronograph: <b>' + esc(vq(ch.mv)) + '</b> average of ' + ch.n + ' shots at ' + esc(fmtQ('mass_gr', rc.charge)) + ' on ' + esc(ch.date) + (ch.tRef != null ? ', powder ' + esc(fmtQ('temp', ch.tRef)) : '') + '.</p>' : '<p class="small" style="margin:0 0 6px">No chronograph string of 3+ shots at ' + esc(fmtQ('mass_gr', rc.charge)) + ' yet for this rifle, bullet and powder.</p>') +
    (per.mv ? '<p class="small" style="margin:0 0 6px"><b>Using ' + esc(per.mv.src === 'trued' ? 'trued' : 'typed') + ' MV ' + esc(vq(per.mv.v)) + '</b>' + (per.mv.note ? ' (' + esc(per.mv.note) + ')' : '') + ' <button class="ghost" data-act="dpClearMV" style="min-height:32px;padding:4px 10px">Use chronograph</button></p>' : '') +
    '<div class="cg"><label class="cf"><span>Override MV <em>' + esc(unitOf('vel')) + '</em></span><input id="dpMV" type="text" inputmode="decimal" autocomplete="off" placeholder="from chrono" value=""></label>' +
    '<label class="cf"><span>Powder temp sensitivity <em>' + (UNITS === 'imp' ? 'fps/°F' : 'm/s/°C') + '</em></span><input id="dpSens" type="text" inputmode="decimal" autocomplete="off" placeholder="0 = off" value="' + (per.sens ? esc(fmtN(UNITS === 'imp' ? per.sens / 0.3048 / 1.8 : per.sens, 2)) : '') + '"></label></div>' +
    '<p class="muted small" style="margin:6px 0 0">Measure it by chronographing the same load hot and cold. Until then leave it empty: the card uses the MV as measured.</p></div>' : '';
  const zeroCard = fa ? '<div class="card"><h3>Zero · ' + esc(fa.name) + '</h3><p class="small" style="margin:0 0 6px">' + esc([fa.sightHeight != null ? 'sight height ' + fmtQ('len_in', fa.sightHeight, 2) : 'sight height not set', fa.zeroRange != null ? 'zero ' + rq(fa.zeroRange) : 'zero range not set (100 yd used)', fa.twist ? 'twist 1:' + fmtN(fromSI('twist', fa.twist), 1) + ' ' + (fa.twistDir || 'right') : ''].join(' · ')) + '</p>' +
    '<p class="small" style="margin:0 0 8px">' + (fa.zeroTemp != null && fa.zeroBaro != null ? 'Zeroed ' + esc(fa.zeroDate || '') + ' at ' + esc(fmtQ('temp', fa.zeroTemp)) + ', ' + esc(fmtQ('baro', fa.zeroBaro)) + ' station' + (fa.zeroRH != null ? ', ' + fa.zeroRH + '% RH' : '') + (fa.zeroPowderTemp != null ? ', powder ' + esc(fmtQ('temp', fa.zeroPowderTemp)) : '') + '.' : '<b>Zero conditions not saved.</b> The card assumes you zeroed in today’s conditions.') + '</p>' +
    '<div class="row"><button data-act="dpSaveZero">Save today’s conditions as zero conditions</button><button class="ghost" data-act="edit" data-s="firearms" data-id="' + esc(fa.id) + '">Edit rifle</button></div></div>' : '';
  const models = bu ? ['G7', 'G1'].filter(m => bu['bc' + m]) : [];
  return '<div class="row" style="justify-content:space-between"><h2>Dope</h2></div>' +
    '<div class="banner amber small">Model estimate. Confirm your drops at distance before you shoot at game.</div>' +
    (rs.length ? '<div class="card"><label class="cf"><span>Recipe</span><select data-dp="rid">' + rs.map(r => '<option value="' + esc(r.id) + '"' + (r.id === d.rid ? ' selected' : '') + '>' + esc(r.name + ' · ' + refName('firearms', r.firearmId)) + '</option>').join('') + '</select></label>' +
      (bu ? '<p class="small" style="margin:8px 0 0">' + esc(title('bullets', bu)) + ' · ' + models.map(m => '<button class="chip ' + ((d.model || models[0]) === m ? 'on' : '') + '" data-act="dpModel" data-v="' + m + '">' + m + ' ' + bu['bc' + m] + '</button>').join(' ') + '</p>' : '') + '</div>'
      : '<div class="card"><p>Make a recipe with a rifle and a bullet first.</p></div>') +
    mvCard +
    '<div class="card"><h3>Conditions</h3><div class="cg">' + inp('airK', 'Air temp', 'temp') + inp('powderK', 'Powder temp (blank = air)', 'temp') + '</div>' +
    '<div class="cg" style="margin-top:8px">' + inp('baro', 'Pressure', 'baro') + sel('baroType', 'Pressure is', [['station', 'Station (absolute)'], ['sealevel', 'Sea-level (weather report)']]) + '</div>' +
    '<div class="cg" style="margin-top:8px">' + inp('altM', 'Altitude', 'alt') + inp('rh', 'Humidity', null, { u: '%' }) + '</div>' +
    '<div class="cg" style="margin-top:8px">' + inp('windSpd', 'Wind', 'wind') + sel('windClock', 'Wind from', [[12, '12 (head)'], [1, '1'], [2, '2'], [3, '3 (from right)'], [4, '4'], [5, '5'], [6, '6 (tail)'], [7, '7'], [8, '8'], [9, '9 (from left)'], [10, '10'], [11, '11']]) + '</div>' +
    '<div class="cg" style="margin-top:8px">' + inp('angle', 'Shot angle (up +, down −)', null, { u: '°' }) + sel('unit', 'Corrections in', [['MIL', 'MIL'], ['MOA', 'MOA']]) + '</div>' +
    '<details style="margin-top:8px"><summary class="small">Spin drift and Coriolis</summary>' +
    '<label class="cb" style="margin-top:6px"><input type="checkbox" data-dp="spin"' + (d.spin ? ' checked' : '') + '> Spin drift (Litz)</label>' +
    '<label class="cb"><input type="checkbox" data-dp="cor"' + (d.cor ? ' checked' : '') + '> Coriolis</label>' +
    '<div class="cg">' + inp('lat', 'Latitude', null, { u: '° N' }) + inp('az', 'Shot direction', null, { u: '° from N' }) + '</div></details></div>' +
    '<div class="card"><h3>Card</h3><div class="cg">' + inp('start', 'From', 'range') + inp('end', 'To', 'range') + inp('step', 'Step', 'range') + '</div></div>' +
    '<div id="dpOut">' + dpOutHTML() + '</div>' +
    zeroCard;
}
function dpOutHTML() {
  let R; try { R = dpCompute(); } catch (e) { console.error(e); return '<div class="banner red small">Could not compute: ' + esc(e.message || e) + '</div>'; }
  if (R.err) return '<div class="banner amber small">' + esc(R.err) + '</div>';
  const d = dpState(), moa = d.unit === 'MOA', k = moa ? MOA_PER_MRAD : 1, dp = 1;
  const corr = (mr, pos, neg) => Math.abs(mr * k) < 0.05 ? '0.0' : (mr > 0 ? pos : neg) + ' ' + fmtN(Math.abs(mr * k), dp);
  const mp = R.mp, inMP = r => mp && mp.mpbr != null && r.r >= (mp.nearR || 0) - 1e-6 && r.r <= mp.mpbr + 1e-6;
  const rows = R.res.rows.map(r => '<tr' + (r.mach < 1.2 ? ' style="color:var(--amber)"' : '') + '><td>' + fmtN(fromSI('range', r.r), 0) + '</td><td><b>' + corr(r.upMrad, 'U', 'D') + '</b></td><td><b>' + corr(r.rightMrad, 'R', 'L') + '</b></td>' +
    '<td>' + fmtN(fromSI('drop', r.y), 1) + '</td><td>' + fmtN(fromSI('drop', Math.abs(r.z)), 1) + (Math.abs(r.z) < 0.0005 ? '' : r.z > 0 ? ' R' : ' L') + '</td><td>' + fmtN(fromSI('vel', r.v), 0) + '</td><td>' + fmtN(fromSI('energy', r.e), 0) + '</td><td>' + fmtN(r.t, 3) + '</td></tr>').join('');
  const mvLine = 'MV ' + vq(R.mv.mvAt) + (R.mv.adj ? ' (' + (R.mv.adj > 0 ? '+' : '') + fmtN(fromSI('vel', R.mv.adj), 0) + ' for powder temp)' : '') + ' · ' + R.model + ' ' + R.cfg.bc + ' · air density ' + fmtN(R.atm.rho, 3) + ' kg/m³' + (R.res.sg ? ' · Sg ' + fmtN(R.res.sg, 2) : '');
  const sgWarn = R.res.sg != null && R.res.sg < 1.4 ? '<div class="banner amber small">Stability factor ' + fmtN(R.res.sg, 2) + ' is under 1.4: the BC may not be reached with this twist and these conditions.</div>' : '';
  const z100 = R.zeroRow && Math.abs(R.zeroRow.y) > 0.0025 ? '<p class="small" style="margin:4px 0 0">At your ' + esc(rq(R.zeroR)) + ' zero range today the bullet lands <b>' + fmtN(fromSI('drop', Math.abs(R.zeroRow.y)), 1) + ' ' + unitOf('drop') + (R.zeroRow.y > 0 ? ' high' : ' low') + '</b> (conditions differ from the zero day).</p>' : '';
  const vital = fmtN(fromSI('len_in', d.vital), UNITS === 'imp' ? 1 : 0);
  const mpCard = mp ? '<div class="card"><h3>Maximum point-blank range</h3>' +
    '<div class="cg"><label class="cf"><span>Vital zone <em>' + esc(unitOf('len_in')) + '</em></span><input data-dp="vital" data-q="len_in" type="text" inputmode="decimal" value="' + esc(vital) + '"></label><div></div></div>' +
    '<p class="small" style="margin:8px 0 4px">For a ' + esc(vital + ' ' + unitOf('len_in')) + ' vital zone, today’s conditions, no wind:</p>' +
    '<div class="big" style="font-size:22px">Hold dead-on to ' + (mp.mpbr != null ? rq(mp.mpbr) : '?') + '</div>' +
    '<p class="small" style="margin:6px 0 0">Zero at <b>' + esc(rq(mp.zeroR)) + '</b> (sight in <b>' + fmtN(fromSI('drop', mp.at100), 1) + ' ' + unitOf('drop') + ' ' + (mp.at100 >= 0 ? 'high' : 'low') + '</b> at ' + esc(rq(toSI('range', 100, 'imp'))) + '). Bullet rises to +' + fmtN(fromSI('drop', mp.apexH), 1) + ' ' + unitOf('drop') + ' at ' + esc(rq(mp.apexR)) + (mp.nearZero ? '; first crosses the line of sight at ' + esc(rq(mp.nearZero)) : '') + '.</p>' +
    (R.pb && R.pb.limit != null ? '<p class="small" style="margin:6px 0 0">With your current ' + esc(rq(R.zeroR)) + ' zero: dead-on hold works to <b>' + esc(rq(R.pb.limit)) + '</b>' + (R.pb.overHigh ? ' (and the bullet rises above the zone first, peaking at +' + fmtN(fromSI('drop', R.pb.apexH), 1) + ' ' + unitOf('drop') + ')' : '') + '.</p>' : '') +
    (mp.mpbr != null && R.res.rows.length ? '<p class="muted small" style="margin:6px 0 0">Ranges inside the MPBR band are marked ● in the card.</p>' : '') + '</div>' : '';
  const trueCard = '<div class="card"><h3>True the card</h3><p class="muted small" style="margin-top:0">Shoot at a known distance, dial until the group centres, then enter what you dialled. The app finds the muzzle velocity (or BC) that matches.</p>' +
    '<div class="cg"><label class="cf"><span>Distance <em>' + esc(unitOf('range')) + '</em></span><input data-dp="trueR" data-q="range" type="text" inputmode="decimal" value="' + esc(fmtN(fromSI('range', d.trueR), 0).replace(/,/g, '')) + '"></label>' +
    '<label class="cf"><span>Dialled up <em>' + esc(d.unit) + '</em></span><input id="dpTrueObs" type="text" inputmode="decimal" value="' + (d.trueObs != null ? esc(fmtN(d.trueObs * k, 2)) : '') + '"></label></div>' +
    '<div class="row" style="margin-top:8px"><button data-act="dpTrue" data-w="mv">Find MV</button><button class="ghost" data-act="dpTrue" data-w="bc">Find BC</button></div><div id="dpTrueOut">' + (d.trueResult || '') + '</div>' +
    '<p class="muted small" style="margin:6px 0 0">Use a distance of 500 yd or more where possible; at short range small errors in the dial reading swing the answer a lot. Truing MV is the usual first step; true BC only from a second, longer distance.</p></div>';
  return '<div class="card"><h3>Drop & wind · ' + esc(d.unit) + '</h3>' + sgWarn +
    '<p class="muted small" style="margin:0 0 6px">' + esc(mvLine) + '</p>' +
    '<div style="overflow-x:auto"><table class="dope"><thead><tr><th>' + esc(unitOf('range')) + '</th><th>Elev</th><th>Wind</th><th>Drop ' + esc(unitOf('drop')) + '</th><th>Drift ' + esc(unitOf('drop')) + '</th><th>' + esc(unitOf('vel')) + '</th><th>' + esc(unitOf('energy')) + '</th><th>TOF s</th></tr></thead><tbody>' +
    rows + '</tbody></table></div>' +
    '<p class="muted small" style="margin:6px 0 0">Elev: U = dial up. Wind: dial R/L into the wind for ' + esc(fmtQ('wind', d.windSpd)) + ' from ' + d.windClock + ' o’clock' + (d.spin && R.res.sg ? ', spin drift included' : '') + '. Amber rows: bullet below Mach 1.2 (transonic: less certain).</p>' +
    (R.notes.length ? '<p class="small" style="margin:6px 0 0;color:var(--amber)">' + R.notes.map(esc).join('<br>') + '</p>' : '') + z100 + '</div>' +
    mpCard + trueCard;
}
// mark MPBR rows after render (keeps the row template simple)
function dpMarkMP() {
  try { const R = dpCompute(); if (R.err || !R.mp || R.mp.mpbr == null) return;
    document.querySelectorAll('table.dope tbody tr').forEach((tr, i) => { const r = R.res.rows[i]; if (r && r.r >= (R.mp.nearR || 0) - 1e-6 && r.r <= R.mp.mpbr + 1e-6) { tr.firstChild.textContent = '● ' + tr.firstChild.textContent; } });
  } catch (e) {}
}
function dpRefresh() { const o = $('#dpOut'); if (o) { o.innerHTML = dpOutHTML(); dpMarkMP(); } }

/* ---------- events ---------- */
document.addEventListener('change', async e => {
  const t = e.target; if (!t || S.view !== 'dope') return;
  const d = dpState();
  if (t.dataset && t.dataset.dp) {
    const k = t.dataset.dp;
    if (t.type === 'checkbox') d[k] = t.checked;
    else if (t.tagName === 'SELECT') d[k] = k === 'windClock' ? +t.value : t.value;
    else { const raw = String(t.value).replace(/,/g, '').trim(); const v = raw === '' ? null : t.dataset.q ? toSI(t.dataset.q, raw) : num(raw);
      if (raw !== '' && v == null) { toast('Not a number'); return; }
      if (['airK', 'baro', 'start', 'end', 'step', 'vital', 'trueR'].includes(k) && v == null) { toast('This one is needed'); return; }
      d[k] = v; }
    if (k === 'rid') { d.model = null; d.unit = null; d.trueResult = ''; }
    await dpSave();
    if (k === 'rid' || k === 'unit') render(); else dpRefresh();
    return;
  }
  const rc = byId('recipes', d.rid); if (!rc) return;
  if (t.id === 'dpMV') { const v = toSI('vel', String(t.value).replace(/,/g, '')); if (v == null) return;
    await dpSetPer(rc.id, { mv: { v, tRef: d.powderK ?? d.airK, src: 'typed', note: 'typed ' + today() } }); render(); return; }
  if (t.id === 'dpSens') { const raw = String(t.value).trim(); const v = raw === '' ? null : num(raw); if (raw !== '' && v == null) { toast('Not a number'); return; }
    await dpSetPer(rc.id, { sens: v == null ? null : UNITS === 'imp' ? v * 0.3048 * 1.8 : v }); render(); return; }
  if (t.id === 'dpTrueObs') { const v = num(String(t.value).replace(/,/g, '')); d.trueObs = v == null ? null : v / (d.unit === 'MOA' ? MOA_PER_MRAD : 1); await dpSave(); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || S.view !== 'dope') return;
  const a = b.dataset.act, d = dpState(), rc = byId('recipes', d.rid);
  if (a === 'dpModel') { d.model = b.dataset.v; await dpSave(); render(); return; }
  if (a === 'dpClearMV' && rc) { await dpSetPer(rc.id, { mv: null }); render(); return; }
  if (a === 'dpSaveZero' && rc) {
    const fa = byId('firearms', rc.firearmId); if (!fa) return;
    await put('firearms', Object.assign({}, fa, { zeroDate: today(), zeroTemp: d.airK, zeroPowderTemp: d.powderK ?? d.airK, zeroBaro: dpStation(d), zeroRH: d.rh ?? 50 }));
    toast('Zero conditions saved on ' + fa.name); render(); return;
  }
  if (a === 'dpTrue' && rc) {
    const el = $('#dpTrueObs'); if (el) { const v = num(String(el.value).replace(/,/g, '')); d.trueObs = v == null ? null : v / (d.unit === 'MOA' ? MOA_PER_MRAD : 1); }
    if (d.trueObs == null) { toast('Enter what you dialled'); return; }
    const R = dpCompute(); if (R.err) { toast(R.err); return; }
    const which = b.dataset.w, k = d.unit === 'MOA' ? MOA_PER_MRAD : 1;
    try {
      const cfg = Object.assign({}, R.cfg, { elev: R.elev, wind: null, omega: null });
      const p = EB.trueParam(cfg, which, d.trueR, d.trueObs);
      const pred = EB.solve(Object.assign({}, cfg, { step: d.trueR, maxR: d.trueR })).rows[0].upMrad;
      d.trueResult = '<p class="small" style="margin:8px 0 0">Card said ' + fmtN(pred * k, 2) + ' ' + d.unit + ' at ' + rq(d.trueR) + '; you dialled ' + fmtN(d.trueObs * k, 2) + '. ' +
        (which === 'mv' ? 'Matching MV: <b>' + vq(p) + '</b> (card used ' + vq(R.mv.mvAt) + ').' + (Math.abs(p - R.mv.mvAt) > 0.04 * R.mv.mvAt ? ' That is more than 4% off your chronograph: check the dial reading, range and zero before using it.' : '') +
          ' <button data-act="dpUseMV" data-v="' + p + '" style="min-height:32px;padding:4px 10px">Use this MV</button>'
          : 'Matching ' + R.model + ' BC: <b>' + fmtN(p, 3) + '</b> (card used ' + R.cfg.bc + '). To use it, change the BC on the bullet.') + '</p>';
      await dpSave(); const o = $('#dpTrueOut'); if (o) o.innerHTML = d.trueResult;
    } catch (err) { toast(err.message || String(err)); }
    return;
  }
  if (a === 'dpUseMV' && rc) {
    // the trued MV belongs to today's powder temperature
    await dpSetPer(rc.id, { mv: { v: +b.dataset.v, tRef: d.powderK ?? d.airK, src: 'trued', note: 'trued at ' + rq(d.trueR) + ', ' + today() } });
    d.trueResult = ''; await dpSave(); render(); return;
  }
});
