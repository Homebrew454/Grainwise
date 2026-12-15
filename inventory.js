// Grainwise — Inventory and cost per round (Phase 2, module 9)
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
    INVENTORY — pure functions first (no UI, testable), then the view
    and its click handlers.

    Prices are stored as "price paid" + "for how many" on each component,
    so the number you type from a receipt is the number kept. Unit cost is
    price ÷ quantity. Powder quantities are stored in kg (SI) like every
    other mass, so powder unit cost is $ per kg internally and shown as
    $/lb and ¢/grain. Brass cost per round = case cost ÷ expected loadings.
   ================================================================= */
const INV_STORES = ['powders', 'bullets', 'primers', 'brass'];
const INV_LABEL = { powders: 'Powder', bullets: 'Bullets', primers: 'Primers', brass: 'Brass' };
const BRASS_RELOADS_DEFAULT = 5;
// $ per unit: per kg for powder, per piece for the rest; null if not priced
function unitCost(rec) { return rec && rec.price != null && rec.priceQty > 0 ? rec.price / rec.priceQty : null; }
// on-hand amount for a component (brass uses its case count)
const onHandOf = (store, rec) => store === 'brass' ? rec.count ?? null : rec.onHand ?? null;
// Cost of one loaded round. get(store, id) returns a record. Missing parts are listed, not guessed.
function costPerRound(rc, get) {
  const parts = [], missing = [];
  const add = (label, v) => { if (v == null || isNaN(v)) missing.push(label); else parts.push([label, v]); };
  const po = rc.powderId ? get('powders', rc.powderId) : null, bu = rc.bulletId ? get('bullets', rc.bulletId) : null;
  const pr = rc.primerId ? get('primers', rc.primerId) : null, br = rc.brassId ? get('brass', rc.brassId) : null;
  add('Powder', po && rc.charge != null && unitCost(po) != null ? rc.charge * unitCost(po) : null);
  add('Bullet', bu ? unitCost(bu) : null);
  add('Primer', pr ? unitCost(pr) : null);
  add('Brass', br && unitCost(br) != null ? unitCost(br) / Math.max(1, br.reloads || BRASS_RELOADS_DEFAULT) : null);
  return { total: parts.reduce((a, p) => a + p[1], 0), parts, missing };
}
// A purchase adds to on-hand stock and blends the price into a weighted average unit cost.
function applyPurchase(store, rec, qty, paid) {
  const have = Math.max(0, onHandOf(store, rec) || 0), u = unitCost(rec), out = {};
  const newHave = have + qty;
  if (paid != null && paid >= 0 && qty > 0) {
    const unit = u != null && have > 0 ? (u * have + paid) / newHave : paid / qty;
    out.priceQty = qty; out.price = unit * qty;
  }
  if (store === 'brass') out.count = newHave; else out.onHand = newHave;
  return out;
}
// What loading n rounds of a recipe uses: [[store, id, amount], ...] (powder in kg). Brass is reused, not used up.
function usageFor(rc, n) {
  const u = [];
  if (rc.powderId && rc.charge != null) u.push(['powders', rc.powderId, rc.charge * n]);
  if (rc.bulletId) u.push(['bullets', rc.bulletId, n]);
  if (rc.primerId) u.push(['primers', rc.primerId, n]);
  return u;
}
// Rounds loaded for each charge card of a test session: the planned count, or the shots logged if more.
// An empty card with a charge counts as one round fired, the same rule the chart uses.
function sessionRounds(st) {
  if (st.charge == null) return 0;
  const logged = st.mode === 'summary' ? st.sumN || 0 : (st.shots || []).length;
  return Math.max(st.planned || 0, logged, st.mode !== 'summary' ? 1 : 0);
}
// What a test session used: powder is summed card by card, since every card can have its own charge.
function usageForSession(s, powderId, bulletId, primerId) {
  let n = 0, kg = 0;
  (s.strings || []).forEach(st => { const k = sessionRounds(st); n += k; kg += k * (st.charge || 0); });
  const u = [];
  if (!n) return { n, use: u };
  if (powderId && kg) u.push(['powders', powderId, kg]);
  if (bulletId) u.push(['bullets', bulletId, n]);
  if (primerId) u.push(['primers', primerId, n]);
  return { n, kg, use: u };
}
const isLow = rec => rec.lowAt != null && rec.onHand != null && rec.onHand <= rec.lowAt;
function lowItems() { return ['powders', 'bullets', 'primers'].flatMap(s => D[s].filter(r => !r.archived && isLow(r)).map(r => [s, r])); }
const money = (v, dp) => v == null ? '—' : '$' + fmtN(v, dp ?? 2);

/* ---------- display helpers ---------- */
function invQty(store, rec) {
  const h = onHandOf(store, rec);
  if (h == null) return '—';
  return store === 'powders' ? fmtQ('mass_lb', h) : fmtN(h, 0) + (store === 'brass' ? ' cases' : '');
}
function invUnit(store, rec) {
  const u = unitCost(rec); if (u == null) return '<span class="muted">no price</span>';
  if (store === 'powders') return esc(money(u * LB)) + '/lb · ' + esc(fmtN(u * GR * 100, 2)) + '¢/gr';
  if (store === 'brass') return esc(money(u)) + '/case · ' + esc(money(u / Math.max(1, rec.reloads || BRASS_RELOADS_DEFAULT))) + '/loading';
  return esc(money(u, u < 1 ? 3 : 2)) + ' each';
}

/* ---------- view ---------- */
function vInventory() {
  const recs = D.recipes.filter(r => !r.archived && r.status !== 'retired');
  const g = (s, id) => byId(s, id);
  const costRows = recs.map(r => ({ r, c: costPerRound(r, g) })).filter(x => x.c.parts.length);
  const low = lowItems();
  return '<h2>Inventory</h2>' + backupBanner() +
    (low.length ? '<div class="banner amber"><b>Running low:</b> ' + low.map(([s, r]) => esc(title(s, r)) + ' (' + esc(invQty(s, r)) + ')').join(', ') + '</div>' : '') +
    '<div class="card"><h3>Cost per round</h3>' + (costRows.length ?
      '<div class="scroll"><table><thead><tr><th>Recipe</th><th class="n">Per round</th><th class="n">Per 20</th><th>Missing prices</th></tr></thead><tbody>' +
      costRows.map(x => '<tr><td><a href="#" data-act="openRecipe" data-id="' + esc(x.r.id) + '">' + esc(x.r.name) + '</a></td><td class="n">' + esc(money(x.c.total)) + '</td><td class="n">' + esc(money(x.c.total * 20)) + '</td><td class="small">' + (x.c.missing.length ? '<span style="color:var(--amber)">' + esc(x.c.missing.join(', ')) + '</span>' : '<span class="muted">—</span>') + '</td></tr>').join('') +
      '</tbody></table></div>' : '<p class="muted">Add prices to the components a recipe uses and its cost per round shows here.</p>') + '</div>' +
    '<div class="grid">' + INV_STORES.map(invCard).join('') + '</div>' +
    '<p class="muted small">Prices: enter what you paid, including tax, shipping and hazmat, and for how many. Purchases blend into a running average. Logging rounds on a recipe, or tapping Deduct on a test session, takes off powder, bullets and primers; use Count to correct a shelf count; brass is reused, so its cost is spread over the loadings you expect per case.</p>';
}
// Only components you track (on hand or price entered) are listed; the rest of the library sits in the picker
const invTracked = (s, r) => onHandOf(s, r) != null || r.price != null;
function invCard(s) {
  const all = D[s].filter(r => !r.archived).sort((a, b) => title(s, a).localeCompare(title(s, b)));
  const rows = all.filter(r => invTracked(s, r)), rest = all.filter(r => !invTracked(s, r));
  return '<div class="card"><h3>' + esc(INV_LABEL[s]) + '</h3>' + (rows.length ? rows.map(r =>
    '<div class="item"><div><div class="t">' + esc(title(s, r)) + (isLow(r) ? ' <span class="tag warn">low</span>' : '') + '</div><div class="s">' + esc(invQty(s, r)) + ' · ' + invUnit(s, r) + '</div></div>' +
    '<div class="row" style="flex:none;gap:6px"><button data-act="invBuy" data-s="' + s + '" data-id="' + esc(r.id) + '">+ Buy</button><button class="ghost" data-act="invSet" data-s="' + s + '" data-id="' + esc(r.id) + '">Count</button></div></div>').join('')
    : '<p class="muted">Nothing tracked yet.</p>') +
    (rest.length ? '<label class="cf" style="margin-top:8px"><span>Start tracking</span><select data-invpick="' + s + '"><option value="">Choose from your components…</option>' + rest.map(r => '<option value="' + esc(r.id) + '">' + esc(title(s, r)) + '</option>').join('') + '</select></label>' : '') +
    (all.length ? '' : '<p class="muted small">Add ' + esc(INV_LABEL[s].toLowerCase()) + ' under Components first.</p>') + '</div>';
}
function invBuySheet(s, id) {
  const r = byId(s, id); if (!r) return;
  const qLabel = s === 'powders' ? 'Amount bought' : s === 'brass' ? 'Cases bought' : 'Quantity bought';
  const qUnit = s === 'powders' ? unitOf('mass_lb') : '';
  openSheet('<div class="bar"><h2>Add purchase</h2><button class="ghost" data-act="close">Cancel</button><button class="pri" data-act="invBuySave" data-s="' + s + '" data-id="' + esc(id) + '">Save</button></div>' +
    '<p><b>' + esc(title(s, r)) + '</b><br><span class="muted small">On hand now: ' + esc(invQty(s, r)) + ' · ' + invUnit(s, r) + '</span></p>' +
    '<div class="cg"><label class="cf"><span>' + esc(qLabel) + '<em>' + esc(qUnit) + '</em></span><input id="invQty" type="text" inputmode="decimal" autocomplete="off"></label>' +
    '<label class="cf"><span>Total paid<em>$</em></span><input id="invPaid" type="text" inputmode="decimal" autocomplete="off"></label></div>' +
    '<p class="muted small">Include tax, shipping and hazmat in the total for a true cost. Leave the price blank to add stock without changing the cost.</p>');
}
function invSetSheet(s, id) {
  const r = byId(s, id); if (!r) return;
  const h = onHandOf(s, r), unit = s === 'powders' ? unitOf('mass_lb') : s === 'brass' ? 'cases' : '';
  openSheet('<div class="bar"><h2>Stock count</h2><button class="ghost" data-act="close">Cancel</button><button class="pri" data-act="invSetSave" data-s="' + s + '" data-id="' + esc(id) + '">Save</button></div>' +
    '<p><b>' + esc(title(s, r)) + '</b></p>' +
    '<div class="cg"><label class="cf"><span>On hand now<em>' + esc(unit) + '</em></span><input id="invHave" type="text" inputmode="decimal" autocomplete="off" value="' + esc(h == null ? '' : s === 'powders' ? inputVal('mass_lb', h) : h) + '"></label>' +
    (s !== 'brass' ? '<label class="cf"><span>Warn at or below<em>' + esc(unit) + '</em></span><input id="invLow" type="text" inputmode="decimal" autocomplete="off" value="' + esc(r.lowAt == null ? '' : s === 'powders' ? inputVal('mass_lb', r.lowAt) : r.lowAt) + '"></label>' : '') + '</div>' +
    '<p class="muted small">Use this when you count what\'s on the shelf. It sets the amount directly and leaves the price as it is. Use + Buy for new purchases.</p>' +
    '<div class="row" style="margin-top:8px"><button class="ghost" data-act="edit" data-s="' + s + '" data-id="' + esc(id) + '">Edit price and details…</button></div>');
}
// Session screen card: deduct what a ladder / OCW / seating / group test used.
// Powder, bullet and primer are picked here (defaulting to the session's), and anything already
// deducted from this session is subtracted, so a later "deduct the rest" never double-counts.
function invSessionCard(s) {
  const rc = byId('recipes', s.recipeId) || {}, log = (s.loadLog || []).slice().reverse();
  const po = s.invPowderId || sesPowder(s), bu = s.invBulletId || sesBullet(s), pr = s.primerId || rc.primerId || getMeta('lastPrimer') || '';
  const u = usageForSession(s, po, bu, pr);
  if (!u.n) return '';
  const doneN = (s.loadLog || []).reduce((a, x) => a + (x.n || 0), 0);
  const donePw = (s.loadLog || []).reduce((a, x) => a + ((x.use || []).filter(y => y[0] === 'powders').reduce((b, y) => b + y[2], 0)), 0);
  const leftN = Math.max(0, u.n - doneN), leftKg = Math.max(0, (u.kg || 0) - donePw);
  const sel = (id, store, cur, label) => { const all = D[store].filter(x => !x.archived || x.id === cur).sort((a, b) => title(store, a).localeCompare(title(store, b)));
    const opt = x => '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(title(store, x)) + (x.onHand != null ? ' (' + esc(invQty(store, x)) + ')' : '') + '</option>';
    const inv = all.filter(x => invTracked(store, x) || x.id === cur), rest = all.filter(x => !inv.includes(x));
    return '<label class="cf"><span>' + label + '</span><select id="' + id + '"><option value="">— none —</option>' + (inv.length ? '<optgroup label="In your inventory">' + inv.map(opt).join('') + '</optgroup>' : '') + (rest.length ? '<optgroup label="Other">' + rest.map(opt).join('') + '</optgroup>' : '') + '</select></label>'; };
  return '<div class="card"><h3>Inventory used by this test</h3>' +
    '<p class="small" style="margin:0 0 8px">This test: <b>' + u.n + ' rounds</b>' + (u.kg ? ' · <b>' + esc(fmtN(u.kg / GR, 1)) + ' gr</b> of powder (each card\'s own charge)' : '') +
    (doneN ? '<br>Already deducted: ' + doneN + ' rounds · ' + esc(fmtN(donePw / GR, 1)) + ' gr' + (leftN ? ' — <b>' + leftN + ' rounds · ' + esc(fmtN(leftKg / GR, 1)) + ' gr still to deduct</b>' : ' — all deducted') : '') + '</p>' +
    '<div class="cg">' + sel('invPowder', 'powders', po, 'Powder') + sel('invBullet', 'bullets', bu, 'Bullet') + sel('invPrimer', 'primers', pr, 'Primer') + '</div>' +
    (leftN ? '<div class="row" style="margin-top:8px"><button class="pri" data-act="invLoadS" data-id="' + esc(s.id) + '">' + (doneN ? 'Deduct the remaining ' + leftN + ' rounds' : 'Deduct ' + u.n + ' rounds from inventory') + '</button></div>' : '') +
    (log.length ? '<div class="small" style="margin-top:8px">' + log.map(x => '<div class="row" style="justify-content:space-between"><span>Deducted ' + esc(x.date) + ' · ' + esc(String(x.n)) + ' rounds</span><button class="ghost" style="min-height:34px" data-act="invUndo" data-s="sessions" data-id="' + esc(s.id) + '" data-log="' + esc(x.id) + '">Undo</button></div>').join('') + '</div>' : '') +
    '<p class="muted small" style="margin:8px 0 0">Counts each charge card\'s planned shots (or the shots logged, if more), including chrono misses. Brass is reused, so it isn\'t deducted.</p></div>';
}
// Recipe screen card: cost breakdown + log rounds loaded (with undo)
function invRecipeCard(r) {
  const c = costPerRound(r, (s, id) => byId(s, id)), log = (r.loadLog || []).slice(-5).reverse();
  return '<div class="card"><h3>Load a batch · cost &amp; inventory</h3>' +
    (c.parts.length ? '<div class="cmp"><div><small>Per round</small><b>' + esc(money(c.total)) + '</b></div><div><small>Per 20</small><b>' + esc(money(c.total * 20)) + '</b></div><div><small>Per 50</small><b>' + esc(money(c.total * 50)) + '</b></div></div>' +
      '<p class="small" style="margin:6px 0 0">' + c.parts.map(p => esc(p[0]) + ' ' + esc(money(p[1], 3))).join(' · ') + '</p>' : '') +
    (c.missing.length ? '<p class="small" style="color:var(--amber);margin:6px 0 0">No price yet for: ' + esc(c.missing.join(', ')) + '. Add it on the Inventory tab.</p>' : '') +
    '<div class="row" style="margin-top:10px;align-items:flex-end"><label class="cf" style="flex:1"><span>Cartridges loaded (this batch)</span><input id="invN" type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 21"></label><button class="pri" data-act="invLoad" data-id="' + esc(r.id) + '">Log &amp; deduct</button></div>' +
    (log.length ? '<div class="small" style="margin-top:8px">' + log.map(x => '<div class="row" style="justify-content:space-between"><span>' + esc(x.date) + ' · ' + esc(String(x.n)) + ' rounds</span><button class="ghost" style="min-height:34px" data-act="invUndo" data-id="' + esc(r.id) + '" data-log="' + esc(x.id) + '">Undo</button></div>').join('') + '</div>' : '') + '</div>';
}

/* ---------- handlers ---------- */
const invNum = id => { const el = document.getElementById(id); if (!el) return null; const t = el.value.trim().replace(',', '.'); return t === '' || isNaN(+t) ? null : +t; };
async function invChange(usage, sign) {
  const short = [];
  for (const [s, id, amt] of usage) {
    const rec = byId(s, id); if (!rec) continue;
    const nr = Object.assign({}, rec, { onHand: (rec.onHand || 0) + sign * amt });
    if (sign < 0 && (rec.onHand == null || nr.onHand < 0)) short.push(title(s, rec));
    await put(s, nr);
  }
  return short;
}
document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-invpick]'); if (el && el.value) invBuySheet(el.dataset.invpick, el.value); });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act^="inv"]'); if (!b) return;
  const a = b.dataset.act, s = b.dataset.s, id = b.dataset.id;
  try {
    if (a === 'invBuy') { invBuySheet(s, id); return; }
    if (a === 'invBuySave') {
      const rec = byId(s, id); let q = invNum('invQty'); const paid = invNum('invPaid');
      if (q == null || q <= 0) { toast('Enter the amount bought'); return; }
      if (s === 'powders') q = toSI('mass_lb', q);
      await put(s, Object.assign({}, rec, applyPurchase(s, rec, q, paid)));
      closeSheet(); toast('Purchase added'); render(); return;
    }
    if (a === 'invLoad') {
      const r = byId('recipes', id), n = Math.round(invNum('invN') || 0);
      if (!r || n <= 0) { toast('Enter how many rounds you loaded'); return; }
      const use = usageFor(r, n); if (!use.length) { toast('This recipe has no powder, bullet or primer selected'); return; }
      const short = await invChange(use, -1);
      const entry = { id: uid(), date: today(), n, use };
      await put('recipes', Object.assign({}, r, { loadLog: (r.loadLog || []).concat([entry]) }));
      toast('Logged ' + n + ' rounds' + (short.length ? ' — stock now below zero or not entered: ' + short.join(', ') : ''));
      openRecipe(id); return;
    }
    if (a === 'invLoadS') {
      const ses = byId('sessions', id); if (!ses) return;
      const v = k => (document.getElementById(k) || {}).value || '';
      const po = v('invPowder'), bu = v('invBullet'), pr = v('invPrimer');
      const u = usageForSession(ses, po, bu, pr);
      const doneN = (ses.loadLog || []).reduce((a, x) => a + (x.n || 0), 0), frac = u.n ? Math.max(0, u.n - doneN) / u.n : 0;
      const donePw = (ses.loadLog || []).reduce((a, x) => a + ((x.use || []).filter(y => y[0] === 'powders').reduce((b, y) => b + y[2], 0)), 0);
      const use = u.use.map(([st, rid, amt]) => st === 'powders' ? [st, rid, Math.max(0, (u.kg || 0) - donePw)] : [st, rid, Math.max(0, u.n - doneN)]).filter(x => x[2] > 0);
      if (!use.length || frac <= 0) { toast('Nothing left to deduct for this test'); return; }
      const short = await invChange(use, -1);
      if (pr) await setMeta('lastPrimer', pr);
      await put('sessions', Object.assign({}, ses, { primerId: pr || null, invPowderId: po || null, invBulletId: bu || null, loadLog: (ses.loadLog || []).concat([{ id: uid(), date: today(), n: u.n - doneN, use }]) }));
      toast('Deducted ' + (u.n - doneN) + ' rounds' + (short.length ? ' — stock now below zero or not entered: ' + short.join(', ') : ''));
      openSession(id); return;
    }
    if (a === 'invSet') { invSetSheet(s, id); return; }
    if (a === 'invSetSave') {
      const rec = byId(s, id); let h = invNum('invHave'), lo = invNum('invLow');
      if (s === 'powders') { h = h == null ? null : toSI('mass_lb', h); lo = lo == null ? null : toSI('mass_lb', lo); }
      const nr = Object.assign({}, rec); if (s === 'brass') nr.count = h == null ? null : Math.round(h); else { nr.onHand = h; nr.lowAt = lo; }
      await put(s, nr); closeSheet(); toast('Stock count saved'); render(); return;
    }
    if (a === 'invUndo') {
      const st = s === 'sessions' ? 'sessions' : 'recipes', r = byId(st, id), x = (r.loadLog || []).find(l => l.id === b.dataset.log); if (!x) return;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to undo'; return; }
      await invChange(x.use, +1);
      await put(st, Object.assign({}, r, { loadLog: r.loadLog.filter(l => l.id !== x.id) }));
      toast('Undone — stock restored'); s === 'sessions' ? openSession(id) : openRecipe(id); return;
    }
  } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
});
