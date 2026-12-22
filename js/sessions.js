// Grainwise — Section 7: test sessions, plans, ladder charts
// Loaded by index.html as a classic script; all files share one global scope.
/* --- Test sessions: manual entry (Phase 2) --- */
let SE = null, ladROs = [], shotROs = [];
const sesPowder = s => s.powderId || ((byId('recipes', s.recipeId) || {}).powderId) || null;
const sesBullet = s => s.bulletId || ((byId('recipes', s.recipeId) || {}).bulletId) || null;
function sessionTitle(s) { return (s.date || '') + ' · ' + (refName('recipes', s.recipeId) || refName('powders', sesPowder(s)) || 'No recipe'); }
function sessionItem(s) {
  const strs = s.strings || [], shots = strs.reduce((a, st) => a + ((stringStats(st) || {}).n || 0), 0), stop = strs.some(st => st.signs && st.signs.length);
  return '<div class="item"><div><div class="t">' + esc(sessionTitle(s)) + '</div><div class="s">' + esc([testTypeOf(s) !== 'general' ? TEST_TYPES[testTypeOf(s)] : '', s.recipeId ? refName('powders', sesPowder(s)) : '', refName('bullets', sesBullet(s)), (n => n + ' charge' + (n === 1 ? '' : 's'))(new Set(strs.filter(x => x.charge != null).map(x => Math.round(x.charge / GR * 100))).size), shots + ' shots', s.location, s.airTemp != null ? fmtQ('temp', s.airTemp) : ''].filter(Boolean).join(' · ')) + '</div>' + (stop ? '<div style="margin-top:4px"><span class="tag warn">pressure signs logged</span></div>' : '') + '</div><button data-act="sOpen" data-id="' + esc(s.id) + '">Open</button></div>';
}
function vSessions() {
  const chips = [['all', 'All'], ...Object.entries(TEST_TYPES)];
  return '<div class="row" style="justify-content:space-between"><h2>Test sessions</h2><button class="pri" data-act="sNew">+ New session</button></div>' +
    '<input id="search" type="search" placeholder="Search: date, powder, bullet, location, notes, charge…" value="' + esc(S.q) + '" aria-label="Search sessions">' +
    '<div class="chips" style="margin-top:8px">' + chips.map(([k, l]) => '<button class="chip ' + ((S.sType || 'all') === k ? 'on' : '') + '" data-act="sType" data-v="' + k + '">' + esc(l) + '</button>').join('') + '</div>' +
    '<div class="card" id="list">' + sessionList() + '</div>';
}
/* --- Session test types and plan generators --- */
const TEST_TYPES = { general: 'General', ladder: 'Charge ladder', ocw: 'OCW (optimal charge weight)', seating: 'Seating depth ladder', group: 'Group test' };
const testTypeOf = s => TEST_TYPES[s.testType] ? s.testType : 'general';
function planDefaults(type) {
  const r = SE.rec, rc = byId('recipes', r.recipeId) || {}, last = r.strings[r.strings.length - 1] || {};
  const p = Object.assign({}, r.plan || {});
  if (type === 'ladder') return Object.assign({ start: rc.charge ?? null, step: toSI('mass_gr', 0.3, 'imp'), count: 10, shots: 1, cbto: last.cbto ?? rc.cbto ?? null, coal: last.coal ?? rc.coal ?? null }, p.type === 'ladder' ? p : {});
  if (type === 'ocw') return Object.assign({ start: rc.charge ?? null, step: toSI('mass_gr', 0.4, 'imp'), count: 8, shots: 3, cbto: last.cbto ?? rc.cbto ?? null, coal: last.coal ?? rc.coal ?? null }, p.type === 'ocw' ? p : {});
  if (type === 'seating') return Object.assign({ charge: rc.charge ?? last.charge ?? null, start: last.cbto ?? rc.cbto ?? null, step: toSI('len_in', -0.005, 'imp'), count: 6, shots: 3 }, p.type === 'seating' ? p : {});
  if (type === 'group') return Object.assign({ charge: rc.charge ?? last.charge ?? null, cbto: last.cbto ?? rc.cbto ?? null, coal: last.coal ?? rc.coal ?? null, count: 3, shots: 5 }, p.type === 'group' ? p : {});
  return {};
}
function planBox() {
  const t = testTypeOf(SE.rec); if (t === 'general') return '';
  const p = planDefaults(t); SE.plan = Object.assign({ type: t }, p);
  const N = (k, label, q, unit) => seNumC('data-p="' + k + '"' + (q ? ' data-q="' + q + '"' : ''), label, q, p[k], unit);
  let body = '';
  if (t === 'ladder' || t === 'ocw') body = '<div class="cg3">' + N('start', 'Start charge', 'mass_gr') + N('step', 'Step', 'mass_gr') + N('count', 'Charges', null, 'rungs') + N('shots', 'Shots each', null, '') + N('cbto', 'CBTO', 'len_in') + N('coal', 'COAL', 'len_in') + '</div>';
  if (t === 'seating') body = '<div class="cg3">' + N('charge', 'Charge', 'mass_gr') + N('start', 'Start CBTO', 'len_in') + N('step', 'CBTO step (−= deeper)', 'len_in') + N('count', 'Steps', null, '') + N('shots', 'Shots each', null, '') + '</div>';
  if (t === 'group') body = '<div class="cg3">' + N('charge', 'Charge', 'mass_gr') + N('count', 'Groups', null, '') + N('shots', 'Shots per group', null, '') + N('cbto', 'CBTO', 'len_in') + N('coal', 'COAL', 'len_in') + '</div>';
  const hint = t === 'ocw' ? 'Fire round-robin: one shot of each charge in order, then repeat, so wind and barrel heat spread evenly. Enter each charge\'s group size on its card. Charges above your published or bracketing maximum, or at/above logged pressure signs, are left out.' : t === 'ladder' ? 'Charges above your published or bracketing maximum, or at/above a charge where you logged pressure signs, are left out.' :
    t === 'seating' ? 'Seating deeper (shorter CBTO) reduces case volume and raises pressure. Near a maximum charge, back the charge off first.' : 'Every group is fired at the same charge. Enter each group\'s centre-to-centre size on its card, or measure it in Groups.';
  return '<div class="card st"><div class="sthead"><b>' + esc(TEST_TYPES[t]) + ' plan</b><button class="pri" style="min-height:40px" data-act="sGen">Create cards</button></div>' + body + '<p class="muted small" style="margin:8px 0 0">' + esc(hint) + '</p><div id="planFit"></div><div id="planMsg"></div></div>';
}
// Seating steps exactly as the cards will be made (CBTO rounded to 0.0001 in)
function seatingSteps(p) { const n = Math.max(0, Math.min(40, Math.round(p.count || 0))); const out = []; if (p.start == null || !p.step) return out; for (let i = 0; i < n; i++) out.push(Math.round((p.start + i * p.step) / IN * 10000) / 10000 * IN); return out; }
// Live check of the plan against the firearm's fit record for this bullet: jump, COAL, magazine
function planFitHTML() {
  if (!SE || !SE.plan) return ''; const r = SE.rec, t = SE.plan.type, fa = byId('firearms', r.firearmId), bu = sesBullet(r);
  if (t !== 'seating' && t !== 'ladder' && t !== 'ocw' && t !== 'group') return '';
  if (!fa) return '<p class="muted small" style="margin:8px 0 0">Pick a firearm to check the plan against its lands and magazine.</p>';
  const f = fitFor(fa, bu), sum = fitSummary(fa, bu);
  const head = '<p class="small" style="margin:8px 0 4px">' + (sum ? esc(sum) : '<span class="muted">No fit record for ' + esc(refName('bullets', bu) || 'this bullet') + ' in ' + esc(fa.name) + '. Add one under Components → Firearms → ' + esc(fa.name) + ' to see jump to the lands and magazine fit.</span>') +
    (f && f.other ? ' <span style="color:var(--amber)">Jam measured with a different bullet.</span>' : '') + (fitStale(fa, f) ? ' <span style="color:var(--amber)">Measured ' + fitStale(fa, f) + ' rounds ago — re-measure.</span>' : '') + '</p>';
  if (!f && fa.magCOAL == null) return head;
  const steps = t === 'seating' ? seatingSteps(SE.plan).map(c => [c, null]) : [[SE.plan.cbto ?? null, SE.plan.coal ?? null]];
  if (!steps.length || steps.every(x => x[0] == null && x[1] == null)) return head;
  const rows = steps.map(([c, coal], i) => { const o = fitCheck(fa, bu, c, coal); return { i, c, o }; });
  const nRed = rows.filter(x => x.o.level === 'red').length, nAmb = rows.filter(x => x.o.level === 'amber').length;
  const cell = v => '<td class="n">' + v + '</td>';
  const tbl = '<div class="scroll"><table class="small"><thead><tr>' + (t === 'seating' ? '<th class="n">Step</th>' : '') + '<th class="n">CBTO</th><th class="n">Off jam</th><th class="n">COAL</th><th class="n">Magazine</th></tr></thead><tbody>' +
    rows.map(({ i, c, o }) => '<tr style="color:' + (o.level === 'ok' ? 'var(--ink)' : levelColor(o.level)) + '">' + (t === 'seating' ? cell(i + 1) : '') + cell(c != null ? esc(fmtQf('len_in', c)) : '—') + cell(o.jump != null ? esc((o.jump < 0 ? '−' : '') + fmtQf('len_in', Math.abs(o.jump))) : '—') +
      cell(o.coal != null ? (o.coalEst ? '≈ ' : '') + esc(fmtQf('len_in', o.coal)) : '—') + cell(o.magRoom == null ? '—' : o.magRoom < -1e-7 ? 'too long' : o.magRoom < FIT_MAG_TIGHT ? 'tight' : 'fits') + '</tr>').join('') + '</tbody></table></div>';
  const flags = [...new Set(rows.flatMap(x => x.o.flags.map(f => f[0] + '|' + f[1])))].map(k => { const [l, m] = k.split('|'); return '<div class="banner ' + l + ' small" style="margin:6px 0 0">' + esc(m) + '</div>'; }).join('');
  const verdict = nRed ? '<b style="color:var(--red)">' + nRed + ' step' + (nRed === 1 ? '' : 's') + ' red.</b> ' : nAmb ? '<b style="color:var(--amber)">' + nAmb + ' step' + (nAmb === 1 ? '' : 's') + ' amber.</b> ' : (rows.some(x => x.o.jump != null || x.o.magRoom != null) ? '<b style="color:var(--green)">All steps clear of the lands and fit the magazine.</b> ' : '');
  return head + tbl + '<p class="small" style="margin:6px 0 0">' + verdict + '<span class="muted">≈ = COAL estimated from CBTO with the dummy round; bullet tips vary, so check the longest step with a real dummy.</span></p>' + flags;
}
function planFitRefresh() { const el = $('#planFit'); if (el) el.innerHTML = planFitHTML(); }
function planRead() { document.querySelectorAll('#seForm [data-p]').forEach(el => { const raw = el.value.trim().replace(',', '.'); const v = raw === '' || isNaN(+raw) ? null : +raw; SE.plan[el.dataset.p] = el.dataset.q ? (v == null ? null : toSI(el.dataset.q, v)) : v; }); SE.rec.plan = Object.assign({}, SE.plan); }
// Pure: ladder rungs in SI, with the ones that must be left out and why
function ladderRungs(start, step, count, max, stopAt) {
  const keep = [], dropped = []; const n = Math.max(0, Math.min(40, Math.round(count || 0)));
  for (let i = 0; i < n; i++) {
    const c = Math.round((start + i * step) / GR * 100) / 100 * GR;
    if (max != null && c > max + 1e-9) dropped.push([c, 'above maximum']);
    else if (stopAt != null && c >= stopAt - 1e-9) dropped.push([c, 'at/above logged pressure signs']);
    else keep.push(c);
  }
  return { keep, dropped };
}
function planGenerate() {
  planRead(); const p = SE.plan, t = p.type, r = SE.rec, rc = byId('recipes', r.recipeId), msg = $('#planMsg');
  const ref = rc ? effRef(rc) : { max: null }, stop = rc ? lowestStop(rc.id) : null;
  const shots = Math.max(1, Math.round(p.shots || 1));
  const card = (o) => Object.assign(newString(), { mode: 'shots', planned: shots }, o);
  let cards = [], note = '', bad = false;
  if (t === 'ladder' || t === 'ocw') {
    if (p.start == null || !p.step || !p.count) { msg.innerHTML = '<div class="banner red small">Enter start charge, step and number of charges.</div>'; return; }
    const lr = ladderRungs(p.start, p.step, p.count, ref.max, stop ? stop.charge : null);
    cards = lr.keep.map(c => card({ charge: c, cbto: p.cbto ?? null, coal: p.coal ?? null }));
    if (lr.dropped.length) { note = lr.dropped.length + ' charge' + (lr.dropped.length === 1 ? '' : 's') + ' left out: ' + lr.dropped.map(d => fmtQ('mass_gr', d[0]) + ' (' + d[1] + ')').join(', ') + '.'; bad = true; }
    if (ref.max == null) { note += (note ? ' ' : '') + 'No published data on this recipe, so the ladder was not checked against a maximum.'; bad = true; }
    if (t === 'ocw' && cards.length) note += (note ? ' ' : '') + 'Firing order: charges 1 to ' + cards.length + ', then repeat ' + shots + ' times.';
  } else if (t === 'seating') {
    if (p.charge == null || p.start == null || !p.step || !p.count) { msg.innerHTML = '<div class="banner red small">Enter charge, start CBTO, step and number of steps.</div>'; return; }
    if (ref.max != null && p.charge > ref.max + 1e-9) { msg.innerHTML = '<div class="banner red small">That charge is above the maximum (' + esc(fmtQ('mass_gr', ref.max)) + '). Cards not created.</div>'; return; }
    const n = Math.max(0, Math.min(40, Math.round(p.count)));
    for (let i = 0; i < n; i++) cards.push(card({ charge: p.charge, cbto: Math.round((p.start + i * p.step) / IN * 10000) / 10000 * IN, coal: null }));
    if (p.step < 0) note = 'Deepest step: CBTO ' + fmtQ('len_in', cards[cards.length - 1].cbto) + '. Watch for pressure signs as seating goes deeper.';
    const fa = byId('firearms', r.firearmId), chk = cards.map(c => fitCheck(fa, sesBullet(r), c.cbto, null)), nr = chk.filter(o => o.level === 'red').length, na = chk.filter(o => o.level === 'amber').length;
    if (nr || na) { note += (note ? ' ' : '') + (nr ? nr + ' step' + (nr === 1 ? '' : 's') + ' red' : '') + (nr && na ? ', ' : '') + (na ? na + ' amber' : '') + ' on the lands/magazine check above.'; bad = true; }
  } else if (t === 'group') {
    if (p.charge == null || !p.count) { msg.innerHTML = '<div class="banner red small">Enter charge and number of groups.</div>'; return; }
    if (ref.max != null && p.charge > ref.max + 1e-9) { msg.innerHTML = '<div class="banner red small">That charge is above the maximum (' + esc(fmtQ('mass_gr', ref.max)) + '). Cards not created.</div>'; return; }
    const n = Math.max(0, Math.min(40, Math.round(p.count)));
    for (let i = 0; i < n; i++) cards.push(card({ charge: p.charge, cbto: p.cbto ?? null, coal: p.coal ?? null, notes: 'Group ' + (i + 1) }));
  }
  if (!cards.length) { msg.innerHTML = '<div class="banner red small">No cards created. ' + esc(note) + '</div>'; return; }
  // replace empty cards, keep any card that already has data
  const hasData = st => (st.shots || []).length || st.mode === 'summary' || (st.signs || []).length || st.groupSize != null;
  r.strings = r.strings.filter(hasData).concat(cards);
  seSheet(); const m = $('#planMsg');
  if (m) m.innerHTML = '<div class="banner ' + (bad ? 'amber' : 'green') + ' small">Created ' + cards.length + ' card' + (cards.length === 1 ? '' : 's') + '. ' + esc(note) + '</div>';
}
// Seating / group results table for one session
function testTable(s) {
  const t = testTypeOf(s); if (t !== 'seating' && t !== 'group' && t !== 'ocw') return '';
  const rows = (s.strings || []).map((st, i) => ({ i, st, ss: stringStats(st) || {} }));
  const gs = rows.filter(x => x.st.groupSize != null).map(x => x.st.groupSize);
  const best = gs.length ? Math.min(...gs) : null;
  const fa = byId('firearms', s.firearmId), bu = sesBullet(s), hasJam = t === 'seating' && !!fitFor(fa, bu);
  const head = t === 'seating' ? '<th class="n">CBTO</th>' + (hasJam ? '<th class="n">Jump</th>' : '') : t === 'ocw' ? '<th class="n">Charge</th>' : '<th>Group</th>';
  const tbl = '<div class="scroll"><table><thead><tr>' + head + '<th class="n">Group c-t-c</th><th class="n">n</th><th class="n">Avg</th><th class="n">SD</th><th>Signs</th></tr></thead><tbody>' +
    rows.map(x => '<tr><td' + (t !== 'group' ? ' class="n"' : '') + '>' + esc(t === 'seating' ? fmtQ('len_in', x.st.cbto) : t === 'ocw' ? fmtQ('mass_gr', x.st.charge, 1) : (x.st.notes || 'Group ' + (x.i + 1))) + '</td>' + (hasJam ? (o => '<td class="n" style="color:' + (o.level === 'ok' ? 'var(--ink)' : levelColor(o.level)) + '">' + (o.jump != null ? esc((o.jump < 0 ? '−' : '') + fmtQf('len_in', Math.abs(o.jump))) : '—') + '</td>')(fitCheck(fa, bu, x.st.cbto, x.st.coal)) : '') + '<td class="n">' + (x.st.groupSize != null ? (x.st.groupSize === best && gs.length > 1 ? '<b style="color:var(--green)">' + esc(fmtQf('len_in', x.st.groupSize)) + '</b>' : esc(fmtQf('len_in', x.st.groupSize))) : '—') + '</td><td class="n">' + (x.ss.n || 0) + '</td><td class="n">' + esc(x.ss.mean != null ? fmtQ('vel', x.ss.mean) : '—') + '</td><td class="n">' + esc(x.ss.sd != null ? fmtN(fromSI('vel', x.ss.sd), 1, 2) : '—') + '</td><td>' + ((x.st.signs || []).length ? '<span class="tag warn">STOP</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
  let sum = '';
  if (t === 'group' && gs.length) { const avg = gs.reduce((a, b) => a + b, 0) / gs.length; sum = '<p class="small" style="margin:8px 0 0">Average of ' + gs.length + ' groups: <b>' + esc(fmtQf('len_in', avg)) + '</b> · best ' + esc(fmtQf('len_in', best)) + ' · worst ' + esc(fmtQf('len_in', Math.max(...gs))) + '. Averages of several groups are far more telling than one small group.</p>'; }
  if (t === 'ocw' && gs.length > 1) sum = '<p class="small" style="margin:8px 0 0">For OCW, look for 2–3 neighbouring charges whose groups land in the same place and size, and whose velocities sit on a flat stretch of the chart. Pick the middle of that window, not the single smallest group.</p>';
  if (t === 'seating' && gs.length > 1) { const b = rows.find(x => x.st.groupSize === best); sum = '<p class="small" style="margin:8px 0 0">Smallest group at CBTO ' + esc(fmtQ('len_in', b.st.cbto)) + '. With 3-shot groups, confirm the best step and its neighbours with more shots before settling on it.</p>'; }
  return '<div class="card"><h3>' + esc(TEST_TYPES[t]) + ' results</h3>' + tbl + sum + '</div>';
}
function sessionSearchText(s) {
  return [s.date, s.location, TEST_TYPES[testTypeOf(s)], refName('recipes', s.recipeId), refName('firearms', s.firearmId), refName('powders', sesPowder(s)), refName('bullets', sesBullet(s)), s.notes,
    ...(s.strings || []).flatMap(st => [st.notes, st.charge != null ? fmtQ('mass_gr', st.charge) : '', (st.signs || []).join(' ')])].filter(Boolean).join(' ').toLowerCase();
}
function sessionList() {
  const q = S.q.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const ss = D.sessions.filter(s => (S.showArch || !s.archived) && (S.sType === 'all' || !S.sType || testTypeOf(s) === S.sType) && (!words.length || (t => words.every(w => t.includes(w)))(sessionSearchText(s))))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updated || '').localeCompare(a.updated || ''));
  return ss.length ? ss.map(sessionItem).join('') : '<p class="muted">' + (D.sessions.length ? 'No sessions match.' : 'No sessions yet.') + '</p>';
}

function newString(prev) { return { id: uid(), charge: null, cbto: prev ? prev.cbto ?? null : null, coal: prev ? prev.coal ?? null : null, mode: 'shots', shots: [], signs: [], notes: '' }; }
function openSessionEditor(id, recipeId) {
  const s = id ? byId('sessions', id) : null;
  const rc = byId('recipes', recipeId || (s && s.recipeId));
  SE = { id: id || null, rec: s ? clone(s) : { date: today(), recipeId: recipeId || '', firearmId: rc ? rc.firearmId || '' : '', powderId: rc ? rc.powderId || '' : '', bulletId: rc ? rc.bulletId || '' : '', baroType: 'station', altitude: null, windSpeed: null, windFrom: '', location: '', airTemp: null, powderTemp: null, powderTempEnd: null, baro: null, humidity: null, notes: '', strings: [newString()] } };
  if (!SE.rec.strings || !SE.rec.strings.length) SE.rec.strings = [newString()];
  seSheet();
}
function seNumC(attrs, label, q, v, unit) { return '<label class="cf"><span>' + esc(label) + '<em>' + esc(q ? unitOf(q) : unit || '') + '</em></span><input ' + attrs + ' type="text" inputmode="decimal" autocomplete="off" value="' + esc(q ? inputVal(q, v) : v ?? '') + '"></label>'; }
function seNum(attrs, label, q, v, unit) { return '<label class="f"><span>' + esc(label) + '<em>' + esc(q ? unitOf(q) : unit || '') + '</em></span><input ' + attrs + ' type="text" inputmode="decimal" autocomplete="off" value="' + esc(q ? inputVal(q, v) : v ?? '') + '"></label>'; }
function seSheet() {
  const r = SE.rec, recs = D.recipes.filter(x => !x.archived || x.id === r.recipeId), fas = D.firearms.filter(x => !x.archived || x.id === r.firearmId);
  const sel = (k, list, store) => '<select data-h="' + k + '"><option value="">— none —</option>' + list.map(o => '<option value="' + esc(o.id) + '" ' + (o.id === r[k] ? 'selected' : '') + '>' + esc(title(store, o)) + '</option>').join('') + '</select>';
  openSheet('<div class="bar"><h2>' + (SE.id ? 'Edit session' : 'New session') + '</h2><button class="ghost" data-act="close">Cancel</button><button class="pri" data-act="sSave">Save</button></div>' +
    '<form id="seForm" novalidate onsubmit="return false"><div id="seWarn"></div>' +
    '<div class="cg"><label class="cf"><span>Date</span><input data-h="date" type="date" value="' + esc(r.date) + '"></label><label class="cf"><span>Location</span><input data-h="location" type="text" value="' + esc(r.location) + '"></label></div>' +
    '<div class="cg" style="margin-top:8px"><label class="cf"><span>Recipe</span>' + sel('recipeId', recs, 'recipes') + '</label>' +
    '<label class="cf"><span>Firearm</span>' + sel('firearmId', fas, 'firearms') + '</label>' +
    '<label class="cf"><span>Powder &amp; lot</span>' + sel('powderId', D.powders.filter(x => !x.archived || x.id === r.powderId).sort((a, b) => title('powders', a).localeCompare(title('powders', b))), 'powders') + '</label>' +
    '<label class="cf"><span>Bullet</span>' + sel('bulletId', D.bullets.filter(x => !x.archived || x.id === r.bulletId).sort((a, b) => title('bullets', a).localeCompare(title('bullets', b))), 'bullets') + '</label>' +
    '<label class="cf"><span>Brass lot</span>' + sel('brassId', D.brass.filter(x => !x.archived || x.id === r.brassId), 'brass') + '</label><div id="seBrassNote" class="muted small" style="align-self:end"></div></div>' +
    '<div id="seMix"></div>' +
    '<label class="cf" style="margin-top:8px"><span>Test type</span><select data-h="testType">' + Object.entries(TEST_TYPES).map(([k, l]) => '<option value="' + k + '"' + (testTypeOf(r) === k ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' +
    '<div id="sePlan">' + planBox() + '</div>' +
    '<div class="card st" style="margin-top:10px"><div class="sthead"><b>Weather &amp; conditions</b><button class="ghost" style="min-height:38px;padding:0 10px;font-size:14px" data-act="sSameTemp">End = air</button></div>' +
    '<div class="cg">' + seNumC('data-h="airTemp" data-q="temp"', 'Air temp', 'temp', r.airTemp) + seNumC('data-h="powderTemp" data-q="temp"', 'Powder temp, start', 'temp', r.powderTemp) + seNumC('data-h="powderTempEnd" data-q="temp"', 'Powder temp, end', 'temp', r.powderTempEnd) +
    seNumC('data-h="baro" data-q="baro"', 'Pressure', 'baro', r.baro) +
    '<label class="cf"><span>Pressure type</span><select data-h="baroType"><option value="station"' + (r.baroType !== 'sealevel' ? ' selected' : '') + '>Station (absolute)</option><option value="sealevel"' + (r.baroType === 'sealevel' ? ' selected' : '') + '>Sea-level (weather report)</option></select></label>' +
    seNumC('data-h="humidity"', 'Humidity', null, r.humidity, '%') + seNumC('data-h="altitude" data-q="alt"', 'Altitude', 'alt', r.altitude) +
    seNumC('data-h="windSpeed" data-q="wind"', 'Wind', 'wind', r.windSpeed) +
    '<label class="cf"><span>Wind from<em>o\'clock</em></span><select data-h="windFrom"><option value="">—</option>' + [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(h => '<option value="' + h + '"' + (String(r.windFrom) === String(h) ? ' selected' : '') + '>' + h + ' o\'clock</option>').join('') + '</select></label></div>' +
    '<p class="muted small" style="margin:8px 0 0">Powder temperature matters most. Log a range: start = where the ammo was stored (e.g. the house), end = by the last shot (usually near air temp); the model will run across the whole range. Sessions at different powder temperatures are how the app will measure each powder\'s temperature sensitivity. A weather app\'s pressure is usually sea-level; pick that type so it can be corrected with altitude.</p></div>' +
    '<div id="seRef"></div>' +
    '<div id="seStrings">' + r.strings.map(seStringCard).join('') + '</div>' +
    '<div class="row" style="margin:6px 0 14px"><button data-act="sAddString">+ Add charge</button></div>' +
    '<details class="card"><summary><b>Import or paste all shots in the order fired</b> <span class="muted small">(chrono file or list)</span></summary>' +
    '<label class="f" style="margin-top:8px"><span>Chrono file (Rangecraft .xlsx, or .csv)</span><input id="chronoFile" type="file" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"></label>' +
    '<label class="f"><span>Skip the first … shot(s) (foulers / sighters)</span><input id="chronoSkip" type="text" inputmode="numeric" value="0" style="max-width:120px"></label>' +
    '<p class="small" id="chronoInfo" style="margin:0 0 6px"></p>' +
    '<p class="small muted" style="margin:6px 0">One velocity per shot, in firing order. Type <b>x</b> for a shot the chrono missed. The shots are shared out to the charge cards using each card\'s planned shots.</p>' +
    '<div class="seg" role="group" aria-label="Firing order" style="margin-bottom:6px"><button class="' + (S.pasteOrder !== 'cons' ? 'on' : '') + '" data-act="sOrder" data-v="rr">Round-robin</button><button class="' + (S.pasteOrder === 'cons' ? 'on' : '') + '" data-act="sOrder" data-v="cons">Consecutive</button></div>' +
    '<p class="small muted" id="orderHint" style="margin:0 0 6px">' + orderHint() + '</p>' +
    '<textarea id="pasteAll" placeholder="2875 2881 x 2869 …"></textarea><button data-act="sPasteAll" style="margin-top:6px">Share out to the cards</button></details>' +
    '<label class="f"><span>Session notes</span><textarea data-h="notes">' + esc(r.notes) + '</textarea></label></form>');
  seRefBox(); seMixNote(); seBrassNote(); planFitRefresh(); r.strings.forEach(st => seRefresh(st.id));
}
function seBrassNote() {
  const el = $('#seBrassNote'); if (!el || !SE || typeof sesBrassInfo !== 'function') return; const i = sesBrassInfo(SE.rec);
  el.textContent = SE.rec.brassId ? '' : i.id ? (i.assumed ? 'None picked: ' + refName('brass', i.id) + ' assumed (only lot for this cartridge)' : 'From the recipe: ' + refName('brass', i.id)) : 'No brass lot: these cases won\u2019t be counted';
}
function seMixNote() {
  const el = $('#seMix'); if (!el || !SE) return; const rc = byId('recipes', SE.rec.recipeId), n = [];
  if (rc && SE.rec.powderId && rc.powderId && SE.rec.powderId !== rc.powderId) n.push('Powder differs from the recipe (' + refName('powders', rc.powderId) + '). A different lot or powder can shift pressure; these shots still join this recipe\'s ladder.');
  if (rc && SE.rec.bulletId && rc.bulletId && SE.rec.bulletId !== rc.bulletId) n.push('Bullet differs from the recipe (' + refName('bullets', rc.bulletId) + ').');
  if (!SE.rec.recipeId) n.push('No recipe picked. The shots are saved, but they only appear on a recipe\'s ladder chart, and later in calibration, once the session is linked to a recipe.');
  el.innerHTML = n.map(t => '<div class="banner amber small">' + esc(t) + '</div>').join('');
}
function seRefBox() {
  const el = $('#seRef'); if (!el) return; const rc = byId('recipes', SE.rec.recipeId);
  if (!rc) { el.innerHTML = ''; return; }
  const ref = effRef(rc), stop = lowestStop(rc.id);
  el.innerHTML = '<div class="card small"><b>' + esc(rc.name) + '</b> — ' + esc(refName('powders', rc.powderId) || 'no powder') + '<br>' +
    (ref.max != null ? (ref.kind === 'bracketing' ? 'Bracketing data' : 'Published') + ': start ' + esc(fmtQ('mass_gr', ref.start, 1) || '—') + ' · max ' + esc(fmtQ('mass_gr', ref.max, 1)) : '<b style="color:var(--red)">No published data entered</b>') +
    (stop ? '<br><b style="color:var(--red)">Pressure signs previously logged at ' + esc(fmtQ('mass_gr', stop.charge, 1)) + '</b>' : '') + '</div>';
}
function seStringCard(st) {
  const i = SE.rec.strings.indexOf(st) + 1, id = st.id, signsOpen = !!(st.signsOpen || (st.signs && st.signs.length));
  const tt = testTypeOf(SE.rec), lab = tt === 'seating' ? 'Step ' : tt === 'group' ? 'Group ' : 'Charge ';
  return '<div class="card st" id="st_' + id + '"><div class="sthead"><b class="stn">' + lab + i + '</b><div class="row" style="gap:6px;flex-wrap:nowrap">' +
    '<div class="seg" role="group" aria-label="Entry mode"><button class="' + (st.mode !== 'summary' ? 'on' : '') + '" data-act="sMode" data-st="' + id + '" data-v="shots">Shots</button><button class="' + (st.mode === 'summary' ? 'on' : '') + '" data-act="sMode" data-st="' + id + '" data-v="summary">Summary</button></div>' +
    '<button class="ghost danger" style="min-height:38px;padding:0 10px" data-act="sDelString" data-st="' + id + '" aria-label="Remove this charge">✕</button></div></div>' +
    ((t => t === 'seating' || t === 'group' || t === 'ocw')(testTypeOf(SE.rec)) ? '<div class="cg" style="margin-bottom:8px">' + seNumC('data-st="' + id + '" data-f="groupSize" data-q="len_in"', 'Group c-t-c', 'len_in', st.groupSize) + '<div class="cf"><span>Planned</span><div style="min-height:44px;display:flex;align-items:center" class="small" id="plan_' + id + '"></div></div></div>' : '') +
    '<div class="cg3">' + seNumC('data-st="' + id + '" data-f="charge" data-q="mass_gr"', 'Charge', 'mass_gr', st.charge) + seNumC('data-st="' + id + '" data-f="cbto" data-q="len_in"', 'CBTO', 'len_in', st.cbto) + seNumC('data-st="' + id + '" data-f="coal" data-q="len_in"', 'COAL', 'len_in', st.coal) + '</div>' +
    (st.mode === 'summary' ?
      '<div class="cg" style="margin-top:8px">' + seNumC('data-st="' + id + '" data-f="sumN"', 'Shots', null, st.sumN, '') + seNumC('data-st="' + id + '" data-f="sumMean" data-q="vel"', 'Average', 'vel', st.sumMean) +
      seNumC('data-st="' + id + '" data-f="sumSD" data-q="vel"', 'SD', 'vel', st.sumSD) + seNumC('data-st="' + id + '" data-f="sumES" data-q="vel"', 'ES', 'vel', st.sumES) + '</div>'
      :
      '<div class="vrow"><input data-shot="' + id + '" type="text" inputmode="decimal" enterkeyhint="enter" autocomplete="off" placeholder="Velocity (' + esc(unitOf('vel')) + ')" aria-label="Velocity"><button class="pri" data-act="sAddShot" data-st="' + id + '">Add</button><button data-act="sMiss" data-st="' + id + '" title="Round fired but the chronograph missed it" style="flex:none;min-height:50px;padding:0 10px;font-size:14px">No<br>reading</button></div>' +
      '<div id="shots_' + id + '" class="shotrow"></div>' +
      '<details class="mini"><summary>Paste a list</summary><textarea id="paste_' + id + '" placeholder="2875 2881 2869 — spaces, commas or one per line"></textarea><button data-act="sPaste" data-st="' + id + '" style="margin-top:6px">Add these shots</button></details>') +
    '<div id="stat_' + id + '"></div>' +
    '<label class="cb sm"><input type="checkbox" data-signs-toggle="' + id + '" ' + (signsOpen ? 'checked' : '') + '> Pressure signs observed</label>' +
    '<div class="signs" id="signs_' + id + '"' + (signsOpen ? '' : ' hidden') + '>' + SIGNS.map(sg => '<label class="cb"><input type="checkbox" data-sign="' + esc(sg) + '" data-st="' + id + '" ' + ((st.signs || []).includes(sg) ? 'checked' : '') + '> ' + esc(sg) + '</label>').join('') + '</div>' +
    '<details class="mini"' + (st.notes ? ' open' : '') + '><summary>Note</summary><input data-st="' + id + '" data-f="notes" type="text" value="' + esc(st.notes) + '" aria-label="Note for this charge"></details></div>';
}
function seRefresh(id) {
  const st = SE.rec.strings.find(x => x.id === id); if (!st) return;
  const sh = $('#shots_' + id);
  if (sh) sh.innerHTML = (st.shots || []).map((s, i) => '<span class="shot' + (s.ex ? ' ex' : '') + '"><button data-act="sShotEx" data-st="' + id + '" data-i="' + i + '" title="Tap to exclude or include">' + (s.fn || shotBase(id) + i + 1) + ': ' + (s.miss ? 'no reading' : esc(fmtN(fromSI('vel', s.v), 0, 2))) + '</button><button data-act="sShotDel" data-st="' + id + '" data-i="' + i + '" aria-label="Delete shot ' + (i + 1) + '" style="color:var(--mute)">×</button></span>').join('') + ((st.shots || []).length ? '' : '<span class="muted small">Type a velocity, press Enter. Tap a shot to exclude it.</span>');
  const pl = $('#plan_' + id); if (pl) pl.textContent = st.planned ? ((st.shots || []).length + ' of ' + st.planned + ' shots') : '—';
  const ss = stringStats(st), el = $('#stat_' + id); if (!el) return;
  const rc = byId('recipes', SE.rec.recipeId), ref = rc ? effRef(rc) : null;
  const others = rc ? binStrings(D.sessions.filter(s => s.recipeId === rc.id && s.id !== SE.id && !s.archived).flatMap(s => s.strings || [])).filter(p => p.stop) : [];
  const warn = [];
  if (st.signs && st.signs.length) warn.push('<div class="banner red small"><b>STOP at this charge.</b> Pressure signs logged: ' + esc(st.signs.join(', ')) + '. This charge and anything above it is marked stop.</div>');
  if (ref && ref.max != null && st.charge != null && st.charge > ref.max + 1e-9) warn.push('<div class="banner red small">Above the ' + (ref.kind === 'bracketing' ? 'bracketing' : 'published') + ' maximum (' + esc(fmtQ('mass_gr', ref.max, 1)) + ').</div>');
  if (others.length && st.charge != null && st.charge >= others[0].charge - 1e-9) warn.push('<div class="banner red small">At or above ' + esc(fmtQ('mass_gr', others[0].charge, 1)) + ', where pressure signs were logged in an earlier session.</div>');
  const fa = byId('firearms', SE.rec.firearmId), fo = fa && (st.cbto != null || st.coal != null) ? fitCheck(fa, sesBullet(SE.rec), st.cbto, st.coal) : null;
  const fitHtml = fo && (fo.jump != null || fo.magRoom != null) ? '<div class="small" style="margin-top:6px;color:' + (fo.level === 'ok' ? 'var(--mute)' : levelColor(fo.level)) + '">' + esc(fitLine(fo)) + '</div>' + fo.flags.filter(f => f[0] === 'red').map(f => '<div class="banner red small" style="margin-top:6px">' + esc(f[1]) + '</div>').join('') : '';
  el.innerHTML = fitHtml + (st.planned && !pl && st.mode !== 'summary' ? '<div class="muted small" style="margin-top:6px">' + (st.shots || []).length + ' of ' + st.planned + ' planned shots</div>' : '') + (ss ? '<div class="statline"><span><b>' + ss.n + '</b> shots</span><span><b>' + esc(fmtN(fromSI('vel', ss.mean), Q.vel[UNITS].dp, Q.vel[UNITS].dp + 1)) + '</b> avg</span><span><b>' + (ss.es != null ? esc(fmtN(fromSI('vel', ss.es), 0, 2)) : '—') + '</b> ES</span><span><b>' + (ss.sd != null ? esc(fmtN(fromSI('vel', ss.sd), 1, 2)) : '—') + '</b> SD</span><span>' + esc(unitOf('vel')) + '</span></div>' +
    (ss.ci ? '<div class="muted small">90% range for true SD: ' + esc(fmtN(fromSI('vel', ss.ci[0]), 1)) + '–' + esc(fmtN(fromSI('vel', ss.ci[1]), 1)) + '</div>' : '') : '') + (warn.length ? '<div style="margin-top:8px">' + warn.join('') + '</div>' : '');
}
const orderHint = () => S.pasteOrder === 'cons' ? 'Consecutive: all shots of card 1, then all of card 2, and so on.' : 'Round-robin: one shot of each card in turn, then repeat.';
// Share a firing-order list out to charge cards. vals: numbers or null (missed). caps: shots per card.
// Returns per-card arrays of { v, fn } where fn is the shot's firing number, or null if the counts don't match.
function distributeShots(vals, caps, order) {
  const total = caps.reduce((a, b) => a + b, 0); if (total !== vals.length) return null;
  const out = caps.map(() => []); let k = 0;
  if (order === 'cons') caps.forEach((c, i) => { for (let r = 0; r < c; r++) { out[i].push({ v: vals[k], fn: k + 1 }); k++; } });
  else for (let r = 0; k < vals.length; r++) caps.forEach((c, i) => { if (r < c && k < vals.length) { out[i].push({ v: vals[k], fn: k + 1 }); k++; } });
  return out;
}
function parseFired(t) { return (t.match(/-?\d+(?:[.,]\d+)?|[xX?\-–](?![\d])/g) || []).map(x => /^[xX?\-–]$/.test(x) ? null : +x.replace(',', '.')); }
function shotBase(id) { let k = 0; for (const st of SE.rec.strings) { if (st.id === id) return k; k += emptyCard(st) ? 1 : (st.shots || []).length; } return k; }
function seAddShots(id, vals) {
  const st = SE.rec.strings.find(x => x.id === id); if (!st) return 0;
  const [lo, hi] = UNITS === 'imp' ? [300, 5000] : [90, 1500]; let n = 0, bad = 0;
  vals.forEach(v => { if (v >= lo && v <= hi) { st.shots.push({ v: toSI('vel', v), ex: false }); n++; } else bad++; });
  if (bad) toast(bad + ' value(s) ignored — not a plausible velocity in ' + unitOf('vel'));
  SE.rec.strings.forEach(x => seRefresh(x.id)); return n;
}
function parseList(t) { return (t.match(/-?\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.')); }
// A velocity typed but not yet added (no Enter / Add) is added, never dropped
function seFlushPending() { document.querySelectorAll('input[data-shot]').forEach(inp => { const v = parseList(inp.value); if (v.length && seAddShots(inp.dataset.shot, v)) inp.value = ''; }); }
async function seSave() {
  seFlushPending();
  const r = SE.rec;
  if (!r.date) { toast('Enter a date'); return; }
  const empty = r.strings.filter(st => st.charge != null && st.mode !== 'summary' && !(st.shots || []).length && !(st.signs || []).length && st.groupSize == null);
  if (empty.length && !SE.confirmEmpty) {
    SE.confirmEmpty = true; const w = $('#seWarn');
    if (w) { w.innerHTML = '<div class="banner red small"><b>' + empty.length + ' charge' + (empty.length === 1 ? ' has' : 's have') + ' no velocities</b> (' + esc(empty.map(st => fmtQ('mass_gr', st.charge)).join(', ')) + '). Type each velocity and press Enter or Add so it appears as a shot chip. Tap <b>Save</b> again to save without them.</div>'; $('#sheetIn').scrollTop = 0; }
    return;
  }
  const used = r.strings.filter(st => (st.shots && st.shots.length) || st.mode === 'summary' || (st.signs && st.signs.length));
  if (used.some(st => st.charge == null)) { toast('Every charge with shots needs a charge weight'); return; }
  r.strings = r.strings.filter(st => st.charge != null || (st.shots && st.shots.length));
  if (!r.id) r.id = SE.id || uid();
  r.strings.forEach(st => { delete st.signsOpen; });
  if (!r.testType) r.testType = 'general';
  await put('sessions', r);
  const id = r.id; closeSheet(); toast('Session saved — remember to export a backup'); render(); openSession(id);
}
// Same charge entered as several strings is combined into one point
// Shots are numbered in the order entered across the whole session (card by card), like your range notes
// A charge card with no shots at all still counts as one round fired (no velocity), so the numbers line up with your notes.
const emptyCard = st => st && st.mode !== 'summary' && st.charge != null && !(st.shots || []).length;
function numberShots(strings) {
  const all = (strings || []).flatMap(st => st.shots || []), byFire = all.length && all.every(x => x.fn);
  let k = 0;
  return (strings || []).map(st => Object.assign({}, st, { shots: emptyCard(st) ? [{ v: null, ex: true, miss: true, auto: true, n: byFire ? null : ++k }] : (st.shots || []).map(x => Object.assign({}, x, { n: byFire ? x.fn : ++k })) }));
}
// "1", "4–6", "1, 3"
function numList(ns) { ns = [...ns].sort((a, b) => a - b); const out = []; for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; out.push(j > i + 1 ? ns[i] + '–' + ns[j] : j === i + 1 ? ns[i] + ', ' + ns[j] : '' + ns[i]); i = j; } return out.join(', '); }
// Powder temperature range for a session [low, high] in K, or null (feeds the Phase 5 Monte Carlo)
const powderRange = s => { const t = [s.powderTemp, s.powderTempEnd].filter(x => x != null); return t.length ? [Math.min(...t), Math.max(...t)] : null; };
function sessionPoints(s) { return binStrings(numberShots(s.strings)); }
function ladderTable(pts) {
  return '<div class="scroll"><table><thead><tr><th class="n">#</th><th class="n">Charge</th><th class="n">n</th><th class="n">Avg</th><th class="n">SD</th><th class="n">ES</th><th>Signs</th></tr></thead><tbody>' +
    pts.map(p => { const ns = (p.shots || []).map(x => x.n).filter(Boolean), miss = (p.shots || []).filter(x => x.miss); return '<tr><td class="n"><b>' + (ns.length ? numList(ns) : '') + '</b></td><td class="n">' + esc(fmtQ('mass_gr', p.charge, 1)) + '</td><td class="n">' + p.n + (miss.length ? ' <span class="small" style="color:var(--red)">+' + miss.length + ' ?</span>' : '') + '</td><td class="n">' + esc(p.mean != null ? fmtQ('vel', p.mean) : '—') + '</td><td class="n">' + esc(p.sd != null ? fmtN(fromSI('vel', p.sd), 1, 2) : '—') + '</td><td class="n">' + esc(p.es != null ? fmtN(fromSI('vel', p.es), 0, 2) : '—') + '</td><td>' + (p.stop ? '<span class="tag warn">STOP</span> <span class="small">' + esc(p.signs.join(', ')) + '</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
}
function ladderCard(pts, titleTxt, opts) {
  opts = opts || {}; const totShots = pts.reduce((a, p) => a + (p.shots || []).length, 0);
  if (opts.nums && S.shotNums == null) S.shotNums = totShots <= 40;
  if (!pts.length) return '';
  const ok = pts.filter(p => p.mean != null && !p.stop), f = linFit(ok.map(p => [fromSI('mass_gr', p.charge), fromSI('vel', p.mean)]));
  const stop = pts.find(p => p.stop);
  return '<div class="card"><div class="sthead"><h3 style="margin:0">' + esc(titleTxt) + '</h3>' + (opts.nums && totShots ? '<label class="cb" style="margin:0;font-size:14px"><input type="checkbox" id="shotNumsT"' + (S.shotNums ? ' checked' : '') + '> Shot numbers</label>' : '') + '</div>' + (pts.filter(p => p.mean != null).length >= 2 ? '<div class="fig ladfig" style="min-height:300px"><svg role="img" aria-label="Velocity against charge weight"></svg></div>' : '') +
    '<p class="small" style="margin:8px 0">' + (f ? 'Trend: <b>' + esc(fmtN(f.slope, 0)) + ' ' + esc(unitOf('vel')) + ' per ' + esc(unitOf('mass_gr')) + '</b> (below first pressure sign). ' : '') + 'Blue dots are individual shots (hollow = excluded; red ? = round fired with no velocity, drawn at the speed of the shot before it; numbers = order fired in the session and match the # column below), rings are averages, bars are ±1 SD. Brass segments are flat spots: less than half the overall velocity gain per step.' + (stop ? ' <b style="color:var(--red)">First pressure signs at ' + esc(fmtQ('mass_gr', stop.charge, 1)) + '.</b>' : '') + '</p>' + ladderTable(pts) + '</div>';
}
let lastLadder = null;
function drawLadders(pts, opts) {
  opts = opts || {}; lastLadder = { pts, opts };
  ladROs.forEach(o => o.disconnect()); ladROs = [];
  document.querySelectorAll('.ladfig').forEach(fig => {
    const svg = fig.querySelector('svg'); if (!svg) return;
    const draw = () => { try { const W = fig.clientWidth || 600, H = fig.clientHeight || 300; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = ladderSVG(pts, W, H, { nums: !!(opts.nums && S.shotNums) }); } catch (e) { console.error(e); } };
    const ro = new ResizeObserver(draw); ro.observe(fig); ladROs.push(ro); draw();
  });
}
function ladderSVG(pts, W, H, o) {
  o = o || {};
  W = W || 600; H = H || 300; const P = pts.filter(p => p.mean != null), PA = pts.filter(p => p.charge != null); if (P.length < 2) return '';
  const small = W < 520, m = { l: small ? 46 : 58, r: 16, t: 24, b: small ? 34 : 40 };
  const X = P.map(p => fromSI('mass_gr', p.charge)), Y = P.map(p => fromSI('vel', p.mean)), E = P.map(p => p.sd != null ? fromSI('vel', p.sd) : 0);
  const XA = PA.map(p => fromSI('mass_gr', p.charge));
  let x0 = Math.min(...XA), x1 = Math.max(...XA); const xp = (x1 - x0) * 0.06 || 0.5; x0 -= xp; x1 += xp;
  // label every charge under the chart; tilt the labels when they would touch
  const minGap = Math.min(...XA.slice(1).map((x, i) => x - XA[i])) / (x1 - x0) * (W - m.l - m.r);
  const tilt = XA.length > 1 && minGap < (small ? 38 : 44); if (tilt) m.b = 58;
  const SV = P.flatMap(p => (p.shots || []).map(x => fromSI('vel', x.v)));
  let y0 = Math.min(...Y.map((y, i) => y - E[i]), ...SV), y1 = Math.max(...Y.map((y, i) => y + E[i]), ...SV); const yp = (y1 - y0) * 0.1 || 20; y0 -= yp; y1 += yp;
  const sx = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), sy = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
  const ticks = (a, b, n) => { const step = Math.pow(10, Math.floor(Math.log10((b - a) / n))); const k = [1, 2, 5, 10].find(f => (b - a) / (step * f) <= n) * step; const out = []; for (let v = Math.ceil(a / k) * k; v <= b + 1e-9; v += k) out.push(+v.toFixed(6)); return out; };
  const xd = UNITS === 'imp' ? 1 : 2;
  let s = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="none"/>';
  const firstStop = P.find(p => p.stop);
  if (firstStop) { const xs = sx(fromSI('mass_gr', firstStop.charge)); s += '<rect x="' + xs + '" y="' + m.t + '" width="' + Math.max(0, W - m.r - xs) + '" height="' + (H - m.t - m.b) + '" fill="var(--red)" opacity=".12"/>'; }
  ticks(y0, y1, small ? 4 : 6).forEach(v => { s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" stroke="var(--line)"/><text x="' + (m.l - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" font-size="12" fill="var(--mute)">' + fmtN(v, 0) + '</text>'; });
  XA.forEach((v, i) => { const x = sx(v), y = H - m.b; s += '<line x1="' + x + '" x2="' + x + '" y1="' + y + '" y2="' + (y + 5) + '" stroke="var(--mute)"/>';
    const lbl = fmtN(v, xd, xd + 1), col = PA[i].stop ? 'var(--red)' : PA[i].mean == null ? 'var(--mute)' : 'var(--ink)';
    s += tilt ? '<text transform="translate(' + (x + 4) + ',' + (y + 10) + ') rotate(-55)" text-anchor="end" font-size="11" fill="' + col + '">' + lbl + '</text>' : '<text x="' + x + '" y="' + (y + 18) + '" text-anchor="middle" font-size="12" fill="' + col + '">' + lbl + '</text>'; });
  s += '<text x="' + (W - m.r) + '" y="' + (H - 4) + '" text-anchor="end" font-size="12" fill="var(--mute)">charge (' + unitOf('mass_gr') + ')</text><text x="4" y="12" font-size="12" fill="var(--mute)">' + unitOf('vel') + '</text>';
  s += '<polyline fill="none" stroke="var(--mute)" stroke-width="1.5" points="' + P.map((p, i) => sx(X[i]) + ',' + sy(Y[i])).join(' ') + '"/>';
  flatSpots(P).forEach(([a, b]) => { const i = P.findIndex(p => p.charge === a), j = P.findIndex(p => p.charge === b); s += '<line x1="' + sx(X[i]) + '" y1="' + sy(Y[i]) + '" x2="' + sx(X[j]) + '" y2="' + sy(Y[j]) + '" stroke="var(--brass)" stroke-width="6" stroke-linecap="round" opacity=".85"/>'; });
  P.forEach((p, i) => {
    const cx = sx(X[i]), cy = sy(Y[i]);
    if (E[i]) s += '<line x1="' + cx + '" x2="' + cx + '" y1="' + sy(Y[i] - E[i]) + '" y2="' + sy(Y[i] + E[i]) + '" stroke="var(--ink)" opacity=".5"/>';
    s += p.stop ? '<path d="M' + (cx - 6) + ' ' + (cy - 6) + 'L' + (cx + 6) + ' ' + (cy + 6) + 'M' + (cx + 6) + ' ' + (cy - 6) + 'L' + (cx - 6) + ' ' + (cy + 6) + '" stroke="var(--red)" stroke-width="3"/>' : '<circle cx="' + cx + '" cy="' + cy + '" r="' + (p.n >= 5 ? 6.5 : 5.5) + '" style="fill:none;stroke:var(--ink);stroke-width:2.5"/>';
  });
  // every shot: filled = counted, hollow = excluded; spread sideways a little so they don't hide each other
  P.forEach((p, i) => {
    const sh = p.shots || [], n = sh.length, gap = Math.min(4, 16 / Math.max(1, n - 1));
    sh.forEach((x, k) => { const cx = sx(X[i]) + (n > 1 ? (k - (n - 1) / 2) * gap : 0), cy = sy(fromSI('vel', x.v));
      s += x.ex ? '<circle cx="' + cx + '" cy="' + cy + '" r="3.2" fill="none" stroke="var(--mute)" stroke-width="1.5"/>' : '<circle cx="' + cx + '" cy="' + cy + '" r="3.2" fill="var(--blue)" opacity=".8"/>';
      if (o.nums && x.n) { const left = n > 1 && k % 2 === 1, tx = cx + (left ? -10 : 10); s += '<text x="' + tx + '" y="' + (cy + 4) + '" text-anchor="' + (left ? 'end' : 'start') + '" font-size="11" font-weight="600" fill="var(--ink)">' + x.n + '</text>'; } });
  });
  // rounds with no velocity: a red "?" at the speed of the previous shot (by shot number), so it sits in line and keeps its number
  const real = PA.flatMap(p => (p.shots || []).filter(x => x.v != null && x.n)).sort((a, b) => a.n - b.n);
  const prevV = n => { let best = null; real.forEach(x => { if (x.n < n) best = x; }); return (best || real[0] || { v: null }).v; };
  PA.forEach(p => { const sh = p.shots || [], ms = sh.filter(x => x.miss), n = sh.length, gap = Math.min(4, 16 / Math.max(1, n - 1));
    ms.forEach(x => { const k = sh.indexOf(x), pv = prevV(x.n || 0); const cx = sx(fromSI('mass_gr', p.charge)) + (n > 1 ? (k - (n - 1) / 2) * gap : 0), cy = pv != null ? sy(fromSI('vel', pv)) : H - m.b - 9;
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="7" style="fill:var(--panel);stroke:var(--red);stroke-width:1.5"/><text x="' + cx + '" y="' + (cy + 4.5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="var(--red)">?</text>' + (o.nums && x.n ? '<text x="' + (cx + 10) + '" y="' + (cy + 4) + '" font-size="11" font-weight="600" fill="var(--red)">' + x.n + '</text>' : ''); }); });
  if (firstStop) { const xs = sx(fromSI('mass_gr', firstStop.charge)); s += '<text x="' + Math.min(xs + 4, W - m.r - 34) + '" y="' + (m.t + 14) + '" font-size="12" font-weight="600" fill="var(--red)">STOP</text>'; }
  return s.replace(/ (fill|stroke)="var\((--[a-zA-Z]+)\)"/g, ' style="$1:var($2)"');
}
// ---- Velocity by shot, in the order fired (v0.19.2) ----
// x = shot number for the whole session, y = velocity. Works for every test type, including seating
// and group tests where every card has the same charge. Shots of one card sit in a shaded band
// labelled with what changed (CBTO and jump, charge, or group name) and its group size.
// A round with no velocity is a red "?" at the speed of the shot before it, so the numbers stay in line.
function shotOrderData(s) {
  const t = testTypeOf(s), fa = byId('firearms', s.firearmId), bu = sesBullet(s);
  const cards = numberShots(s.strings).filter(st => st.mode !== 'summary' && (st.shots || []).length);
  const shots = [];
  cards.forEach((st, ci) => {
    const j = t === 'seating' && st.cbto != null ? jumpOf(fa, bu, st.cbto) : null;
    st.lbl = t === 'seating' ? (st.cbto != null ? fmtN(fromSI('len_in', st.cbto), UNITS === 'imp' ? 3 : 2) : '?') : t === 'group' ? (st.notes || 'G' + (ci + 1)) : (st.charge != null ? fmtN(fromSI('mass_gr', st.charge), UNITS === 'imp' ? 1 : 3, UNITS === 'imp' ? 2 : 3) : '?');
    st.sub = j ? (j.jump >= 0 ? fmtN(fromSI('len_in', j.jump), UNITS === 'imp' ? 3 : 2) + ' jump' : fmtN(fromSI('len_in', -j.jump), UNITS === 'imp' ? 3 : 2) + ' in') : '';
    st.ci = ci;
    (st.shots || []).forEach(x => { if (x.n != null) shots.push(Object.assign({}, x, { ci })); });
  });
  // shot numbers missing from a by-fire record are rounds the chrono missed
  const have = new Set(shots.map(x => x.n)), maxN = shots.reduce((a, x) => Math.max(a, x.n), 0);
  for (let n = 1; n <= maxN; n++) if (!have.has(n)) shots.push({ n, v: null, miss: true, ex: true, ci: null });
  shots.sort((a, b) => a.n - b.n);
  return { t, cards, shots };
}
// Every speed for each card, read-only, on the session page (no need to open Edit to review them)
function speedsCard(s) {
  const t = testTypeOf(s), fa = byId('firearms', s.firearmId), bu = sesBullet(s), cards = numberShots(s.strings);
  if (!cards.some(st => st.mode === 'summary' || (st.shots || []).some(x => x.v != null))) return '';
  const vtxt = v => esc(fmtN(fromSI('vel', v), 0, 2));
  const rows = cards.map((st, i) => {
    const j = t === 'seating' && st.cbto != null ? jumpOf(fa, bu, st.cbto) : null;
    const head = t === 'seating' ? 'CBTO ' + (st.cbto != null ? fmtQ('len_in', st.cbto) : '?') + (j ? ' · ' + (j.jump >= 0 ? fmtQ('len_in', j.jump) + ' jump' : fmtQ('len_in', -j.jump) + ' into lands') : '')
      : t === 'group' ? (st.notes || 'Group ' + (i + 1)) : (st.charge != null ? fmtQ('mass_gr', st.charge, 1) : 'Charge ?') + (st.cbto != null && t !== 'ocw' ? ' · CBTO ' + fmtQ('len_in', st.cbto) : '');
    const ss = stringStats(st), stop = (st.signs || []).length;
    const stat = ss ? '<span class="muted small">' + ss.n + ' shot' + (ss.n === 1 ? '' : 's') + ' · avg <b>' + esc(fmtN(fromSI('vel', ss.mean), 1)) + '</b>' + (ss.es != null && ss.n > 1 ? ' · ES ' + esc(fmtN(fromSI('vel', ss.es), 1)) : '') + (ss.sd != null && ss.n > 1 ? ' · SD ' + esc(fmtN(fromSI('vel', ss.sd), 1)) : '') + (st.groupSize != null ? ' · group ' + esc(fmtQf('len_in', st.groupSize)) : '') + '</span>' : '';
    const chips = st.mode === 'summary' ? '<span class="muted small">Summary only (no single speeds entered)</span>'
      : (st.shots || []).map(x => '<span class="shot' + (x.ex ? ' ex' : '') + '"><span class="sv">' + (x.n != null ? '<i>' + x.n + '</i> ' : '') + (x.miss ? 'no reading' : vtxt(x.v)) + '</span></span>').join('');
    return '<div class="spd"><div class="row" style="justify-content:space-between;align-items:baseline;gap:6px"><b>' + esc(head) + '</b>' + (stop ? '<span class="tag warn" title="' + esc(st.signs.join(', ')) + '">STOP</span>' : '') + '</div>' + stat + '<div class="shotrow">' + chips + '</div></div>';
  }).join('');
  return '<div class="card"><h3>Speeds by ' + (t === 'seating' ? 'seating depth' : t === 'group' ? 'group' : 'charge') + ' <span class="muted small">(' + esc(unitOf('vel')) + ')</span></h3>' + rows +
    '<p class="muted small" style="margin:6px 0 0">Small numbers are shot numbers in firing order. Struck-through shots are excluded from the statistics. Tap Edit to change any.</p></div>';
}
function shotOrderCard(s) {
  const d = shotOrderData(s); if (d.shots.filter(x => x.v != null).length < 2) return '';
  const what = d.t === 'seating' ? 'CBTO (' + unitOf('len_in') + ') and jump' : d.t === 'group' ? 'group' : 'charge (' + unitOf('mass_gr') + ')';
  return '<div class="card"><h3>Velocity by shot (order fired)</h3><div class="fig shotfig" style="min-height:320px"><svg role="img" aria-label="Velocity of each shot in the order fired"></svg></div>' +
    '<p class="small" style="margin:8px 0 0">Each dot is one shot, numbered in the order fired (hollow = excluded; red ? = round fired with no velocity, drawn at the speed of the shot before it). Shaded bands are the cards, labelled underneath by ' + esc(what) + '; the dashed line is the card average and the figure on top is its group size.</p></div>';
}
function drawShotOrder(s) {
  shotROs.forEach(o => o.disconnect()); shotROs = [];
  document.querySelectorAll('.shotfig').forEach(fig => {
    const svg = fig.querySelector('svg'); if (!svg) return;
    const draw = () => { try { const W = fig.clientWidth || 600, H = fig.clientHeight || 320; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = shotOrderSVG(shotOrderData(s), W, H); } catch (e) { console.error(e); } };
    const ro = new ResizeObserver(draw); ro.observe(fig); shotROs.push(ro); draw();
  });
}
function shotOrderSVG(d, W, H) {
  const sh = d.shots, real = sh.filter(x => x.v != null); if (real.length < 2) return '';
  const small = W < 520, sub = d.t === 'seating' && d.cards.some(c => c.sub), m = { l: small ? 44 : 56, r: 12, t: 30, b: sub ? 64 : 48 };
  const N = sh[sh.length - 1].n, x0 = 0.4, x1 = N + 0.6;
  const V = real.map(x => fromSI('vel', x.v)); let y0 = Math.min(...V), y1 = Math.max(...V); const yp = (y1 - y0) * 0.12 || 20; y0 -= yp; y1 += yp;
  const sx = n => m.l + (n - x0) / (x1 - x0) * (W - m.l - m.r), sy = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b), step = (W - m.l - m.r) / (x1 - x0);
  const ticks = (a, b, n) => { const st = Math.pow(10, Math.floor(Math.log10((b - a) / n))); const k = [1, 2, 5, 10].find(f => (b - a) / (st * f) <= n) * st; const out = []; for (let v = Math.ceil(a / k) * k; v <= b + 1e-9; v += k) out.push(+v.toFixed(6)); return out; };
  let s = '';
  // card bands (only where a card's shots are consecutive)
  d.cards.forEach(c => {
    const ns = (c.shots || []).map(x => x.n).filter(n => n != null); if (!ns.length) return;
    const a = Math.min(...ns), b = Math.max(...ns), contiguous = b - a + 1 === ns.length;
    const xa = sx(a - 0.5), xb = sx(b + 0.5), mid = (xa + xb) / 2, stop = (c.signs || []).length;
    if (contiguous) {
      s += '<rect x="' + xa + '" y="' + m.t + '" width="' + (xb - xa) + '" height="' + (H - m.t - m.b) + '" fill="' + (stop ? 'var(--red)' : 'var(--ink)') + '" opacity="' + (stop ? '.14' : c.ci % 2 ? '.03' : '.08') + '"/>';
      s += '<text x="' + mid + '" y="' + (H - m.b + 32) + '" text-anchor="middle" font-size="' + (small ? 10.5 : 12) + '" font-weight="600" fill="' + (stop ? 'var(--red)' : 'var(--ink)') + '">' + esc(c.lbl) + '</text>';
      if (c.sub) s += '<text x="' + mid + '" y="' + (H - m.b + 46) + '" text-anchor="middle" font-size="' + (small ? 9.5 : 11) + '" fill="var(--mute)">' + esc(small ? c.sub.replace(' jump', '') : c.sub) + '</text>';
      if (c.groupSize != null) s += '<text x="' + mid + '" y="' + (m.t - 8) + '" text-anchor="middle" font-size="' + (small ? 10 : 11.5) + '" font-weight="600" fill="var(--brass)">' + esc(fmtN(fromSI('len_in', c.groupSize), UNITS === 'imp' ? 2 : 1)) + (small ? '' : UNITS === 'imp' ? '"' : ' mm') + '</text>';
      if (stop) s += '<text x="' + mid + '" y="' + (m.t + 12) + '" text-anchor="middle" font-size="11" font-weight="700" fill="var(--red)">STOP</text>';
    }
    const vs = (c.shots || []).filter(x => x.v != null && !x.ex).map(x => fromSI('vel', x.v));
    if (vs.length) { const mu = vs.reduce((p, q) => p + q, 0) / vs.length; s += '<line x1="' + sx(a - 0.4) + '" x2="' + sx(b + 0.4) + '" y1="' + sy(mu) + '" y2="' + sy(mu) + '" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" opacity=".7"/>'; }
  });
  ticks(y0, y1, small ? 4 : 6).forEach(v => { s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" stroke="var(--line)"/><text x="' + (m.l - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end" font-size="12" fill="var(--mute)">' + fmtN(v, 0) + '</text>'; });
  // shot-number ticks: every shot when they fit, otherwise every 2nd / 5th
  const every = step >= 16 ? 1 : step >= 8 ? 2 : 5;
  for (let n = 1; n <= N; n++) { const x = sx(n); s += '<line x1="' + x + '" x2="' + x + '" y1="' + (H - m.b) + '" y2="' + (H - m.b + 4) + '" stroke="var(--mute)"/>'; if (n % every === 0 || n === 1) s += '<text x="' + x + '" y="' + (H - m.b + 16) + '" text-anchor="middle" font-size="11" fill="var(--mute)">' + n + '</text>'; }
  s += '<text x="4" y="12" font-size="12" fill="var(--mute)">' + unitOf('vel') + '</text><text x="' + (W - m.r) + '" y="12" text-anchor="end" font-size="12" fill="var(--mute)">shot # →</text>';
  // thin line joining the shots in order
  s += '<polyline fill="none" stroke="var(--blue)" stroke-width="1" opacity=".35" points="' + real.map(x => sx(x.n) + ',' + sy(fromSI('vel', x.v))).join(' ') + '"/>';
  const prevV = n => { let best = null; real.forEach(x => { if (x.n < n) best = x; }); return (best || real[0]).v; };
  sh.forEach(x => {
    const cx = sx(x.n);
    if (x.v == null) { const cy = sy(fromSI('vel', prevV(x.n))); s += '<circle cx="' + cx + '" cy="' + cy + '" r="7.5" style="fill:var(--panel);stroke:var(--red);stroke-width:1.5"/><text x="' + cx + '" y="' + (cy + 4.5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="var(--red)">?</text><text x="' + cx + '" y="' + (cy - 11) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--red)">' + x.n + '</text>'; return; }
    const cy = sy(fromSI('vel', x.v)), tip = '#' + x.n + ': ' + fmtN(fromSI('vel', x.v), 0) + ' ' + unitOf('vel') + (x.ex ? ' (excluded)' : '');
    s += '<g><title>' + esc(tip) + '</title>' + (x.ex ? '<circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="none" stroke="var(--mute)" stroke-width="1.8"/>' : '<circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="var(--blue)"/>') + '</g>';
    if (step >= 11) s += '<text x="' + cx + '" y="' + (cy - 9) + '" text-anchor="middle" font-size="' + (step >= 16 ? 11 : 9.5) + '" font-weight="600" fill="var(--ink)">' + x.n + '</text>';
  });
  return s.replace(/ (fill|stroke)="var\((--[a-zA-Z]+)\)"/g, ' style="$1:var($2)"');
}
// Load density range across the session's charge cards
function sessionDensityLine(s) {
  const fa = byId('firearms', s.firearmId), rc = byId('recipes', s.recipeId) || {};
  const ds = (s.strings || []).filter(st => st.charge != null).map(st => densityFor({ charge: st.charge, powderId: sesPowder(s), bulletId: sesBullet(s), cartridgeId: (fa && fa.cartridgeId) || rc.cartridgeId, brassId: sesBrass(s) || rc.brassId, coal: st.coal != null ? st.coal : rc.coal }));
  const ok = ds.filter(d => d.total != null); if (!ok.length) return ds.length && ds[0].missing.length ? '<p class="muted small" style="margin-top:-6px">Load density needs ' + esc(ds[0].missing.join(' and ')) + '.</p>' : '';
  const rng = k => { const v = ok.map(d => d[k]).filter(x => x != null); if (!v.length) return null; const lo = pct(Math.min(...v)), hi = pct(Math.max(...v)); return lo === hi ? lo : lo + '–' + hi; };
  const net = rng('net');
  return '<p class="small" style="margin-top:-6px">Load density: <b>' + rng('total') + '</b> of case' + (net ? ' · about <b>' + net + '</b> after the seated bullet' : ' <span class="muted">(add the bullet length for the figure after the seated bullet)</span>') + '</p>';
}
function openSession(id) {
  const s = byId('sessions', id); if (!s) return; const pts = sessionPoints(s);
  const cond = [s.location, s.airTemp != null ? 'air ' + fmtQ('temp', s.airTemp) : '', s.powderTemp != null || s.powderTempEnd != null ? 'powder ' + [s.powderTemp, s.powderTempEnd].filter(x => x != null).map(x => fmtQ('temp', x)).join(' → ') : '', s.baro != null ? fmtQ('baro', s.baro) + (s.baroType === 'sealevel' ? ' (sea-level)' : ' (station)') : '', s.humidity != null ? s.humidity + '% RH' : '', s.altitude != null ? fmtQ('alt', s.altitude) + ' alt' : '', s.windSpeed != null ? 'wind ' + fmtQ('wind', s.windSpeed) + (s.windFrom ? ' from ' + s.windFrom + ' o\'clock' : '') : ''].filter(Boolean).join(' · ');
  openSheet('<div class="bar"><h2>' + esc(sessionTitle(s)) + '</h2><button class="ghost" data-act="close">Close</button><button class="pri" data-act="sEdit" data-id="' + esc(s.id) + '">Edit</button></div>' +
    '<p class="muted small" style="margin-top:0">' + esc([refName('firearms', s.firearmId), refName('powders', sesPowder(s)), refName('bullets', sesBullet(s)), (i => i.id ? refName('brass', i.id) + (i.assumed ? ' (assumed)' : '') : '')(sesBrassInfo(s)), cond].filter(Boolean).join(' · ')) + '</p>' +
    sessionDensityLine(s) +
    (testTypeOf(s) === 'seating' ? (fa => { const sum = fitSummary(fa, sesBullet(s)), f = fitFor(fa, sesBullet(s)); return sum ? '<p class="small" style="margin-top:-6px">' + esc(sum) + (f && f.other ? ' <span style="color:var(--amber)">jam measured with a different bullet</span>' : '') + '</p>' : '<p class="muted small" style="margin-top:-6px">Add a fit record for this bullet to the firearm (Components → Firearms) to see each card\'s jump to the lands and magazine fit.</p>'; })(byId('firearms', s.firearmId)) : '') +
    testTable(s) +
    speedsCard(s) +
    (testTypeOf(s) === 'seating' || testTypeOf(s) === 'group' ? '' : ladderCard(pts, 'This session', { nums: true })) +
    shotOrderCard(s) +
    (s.notes ? '<div class="card">' + esc(s.notes) + '</div>' : '') +
    invSessionCard(s) +
    labelsCard(s) +
    '<div class="row">' + (s.recipeId ? '<button data-act="openRecipe" data-id="' + esc(s.recipeId) + '">Open recipe (all sessions)</button>' : '') + '<button class="danger" data-act="sDelete" data-id="' + esc(s.id) + '">Delete session</button></div>');
  if (testTypeOf(s) !== 'seating' && testTypeOf(s) !== 'group') drawLadders(pts, { nums: true });
  drawShotOrder(s);
}
function shotsCSV() {
  const head = ['session date', 'test type', 'group c-t-c (' + unitOf('len_in') + ')', 'location', 'recipe', 'firearm', 'powder', 'bullet', 'charge (' + unitOf('mass_gr') + ')', 'CBTO (' + unitOf('len_in') + ')', 'COAL (' + unitOf('len_in') + ')', 'shot #', 'velocity (' + unitOf('vel') + ')', 'excluded', 'summary n', 'summary avg', 'summary SD', 'summary ES', 'pressure signs', 'air temp (' + unitOf('temp') + ')', 'powder temp start (' + unitOf('temp') + ')', 'powder temp end (' + unitOf('temp') + ')', 'pressure (' + unitOf('baro') + ')', 'pressure type', 'humidity (%)', 'altitude (' + unitOf('alt') + ')', 'wind (' + unitOf('wind') + ')', 'wind from (o\'clock)', 'session id'];
  const rows = [head]; const dv = v => v == null ? '' : Number(fromSI('vel', v).toFixed(1));
  D.sessions.forEach(s => { (s.strings || []).forEach(st => {
    const base = [s.date, TEST_TYPES[testTypeOf(s)], st.groupSize != null ? Number(fromSI('len_in', st.groupSize).toFixed(4)) : '', s.location || '', refName('recipes', s.recipeId), refName('firearms', s.firearmId), refName('powders', sesPowder(s)), refName('bullets', sesBullet(s)), st.charge != null ? Number(fromSI('mass_gr', st.charge).toFixed(2)) : '', st.cbto != null ? Number(fromSI('len_in', st.cbto).toFixed(4)) : '', st.coal != null ? Number(fromSI('len_in', st.coal).toFixed(4)) : ''];
    const tail = [(st.signs || []).join('; '), s.airTemp != null ? Number(fromSI('temp', s.airTemp).toFixed(1)) : '', s.powderTemp != null ? Number(fromSI('temp', s.powderTemp).toFixed(1)) : '', s.powderTempEnd != null ? Number(fromSI('temp', s.powderTempEnd).toFixed(1)) : '', s.baro != null ? Number(fromSI('baro', s.baro).toFixed(2)) : '', s.baro != null ? (s.baroType === 'sealevel' ? 'sea-level' : 'station') : '', s.humidity ?? '', s.altitude != null ? Math.round(fromSI('alt', s.altitude)) : '', s.windSpeed != null ? Number(fromSI('wind', s.windSpeed).toFixed(1)) : '', s.windFrom || '', s.id];
    if (st.mode === 'summary') rows.push([...base, '', '', '', st.sumN ?? '', dv(st.sumMean), dv(st.sumSD), dv(st.sumES), ...tail]);
    else (st.shots || []).forEach((sh, i) => rows.push([...base, i + 1, dv(sh.v), sh.miss ? 'no reading' : sh.ex ? 'yes' : 'no', '', '', '', '', ...tail]));
  }); });
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}

function render() {
  try { document.documentElement.dataset.u = UNITS; } catch (e) {}
  $('#u-imp').classList.toggle('on', UNITS === 'imp'); $('#u-met').classList.toggle('on', UNITS === 'met');
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === S.view));
  $('#navdot').innerHTML = needsBackup() || !storageOK || BK === 'memory' ? '<span class="dot" title="Backup needed"></span>' : '';
  const v = { dashboard: vDashboard, recipes: vRecipes, sessions: vSessions, groups: vGroups, range: vRange, dope: vDope, inventory: vInventory, library: vLibrary, data: vData, help: vHelp }[S.view] || vDashboard;
  $('#main').innerHTML = v(); helpMark();
  if ($('#gate') && safetyAccepted()) { $('#gate').remove(); document.body.classList.remove('gated'); } // accepted on another device (synced)
  if (S.view === 'dope') dpMarkMP();
}
// Re-render after data arrives; don't steal focus from the search box
let refreshT = null;
function refresh() {
  clearTimeout(refreshT);
  refreshT = setTimeout(() => {
    const ae = document.activeElement;
    if (ae && ae.id === 'search') { const l = $('#list'); if (l) l.innerHTML = S.view === 'recipes' ? recipeList() : S.view === 'sessions' ? sessionList() : libList(); $('#navdot').innerHTML = needsBackup() ? '<span class="dot"></span>' : ''; }
    else render();
  }, 80);
}
function route() { const h = (location.hash || '').slice(1); const nv = ['dashboard', 'recipes', 'sessions', 'groups', 'range', 'dope', 'inventory', 'library', 'data', 'help'].includes(h) ? h : 'dashboard'; if (nv !== S.view) { S.view = nv; S.q = ''; } render(); }

