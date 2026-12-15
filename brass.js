// Grainwise — Brass management (Phase 6, decision 2026-12-05: option A, firing cycles)
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
    How a lot is tracked (built for "shoot the whole lot, pile the
    empties, prep them all together"):
      firings  = which firing the lot is on now (cases being shot for the Nth time)
      count    = cases in the lot (culls come off it)
      cyc      = { base, seen[] } — fired pile = base + rounds from linked
                 sessions not in seen. A recount or a prep cycle sets base
                 and marks every linked session as seen.
      prepLog  = dated prep cycles: steps done, trim length, culls,
                 capacity measured, and the lot as it was (for Undo).
    A session uses a lot when it names one, else its recipe's lot, else
    the only active lot for the rifle's cartridge (shown as assumed).
    Pure functions first (testable), then the card and its handlers.
   ================================================================= */
const BR_STEPS = [['deprime', 'Deprimed'], ['clean', 'Cleaned'], ['anneal', 'Annealed'], ['size', 'Sized'], ['trim', 'Trimmed'], ['chamfer', 'Chamfered / deburred'], ['pockets', 'Primer pockets']];

// The lot a session used, and whether that was assumed
function sesBrassInfo(s, lots) {
  lots = lots || D.brass;
  if (s.brassId) return { id: s.brassId, assumed: false };
  const rc = byId('recipes', s.recipeId); if (rc && rc.brassId) return { id: rc.brassId, assumed: false };
  const fa = byId('firearms', s.firearmId), cid = fa && fa.cartridgeId; if (!cid) return { id: null };
  const l = lots.filter(b => !b.archived && b.cartridgeId === cid);
  return l.length === 1 ? { id: l[0].id, assumed: true } : { id: null };
}
const sesBrass = s => sesBrassInfo(s).id;
// Cases fired in a session (every card's rounds, same rule as the inventory deduction)
const brRounds = s => (s.strings || []).reduce((a, st) => a + sessionRounds(st), 0);
function brLinked(lot, sessions, lots) { return sessions.filter(s => !s.archived && sesBrassInfo(s, lots).id === lot.id); }
// Pile and ready counts. sessions/lots passed in so it can be tested without the database.
function brState(lot, sessions, lots) {
  const c = lot.cyc || { base: 0, seen: [] }, seen = new Set(c.seen || []);
  const fresh = brLinked(lot, sessions, lots).filter(s => !seen.has(s.id));
  const pile = (c.base || 0) + fresh.reduce((a, s) => a + brRounds(s), 0);
  const count = lot.count ?? null;
  return { firing: lot.firings ?? null, count, pile, ready: count == null ? null : count - pile, tracked: !!lot.cyc, fresh, over: count != null && pile > count };
}
// Recount: what's actually on the bench now. Every linked session so far is counted into 'pile'.
function brRecount(lot, sessions, lots, o) {
  const out = Object.assign({}, lot);
  if (o.count != null) out.count = o.count;
  if (o.firing != null) out.firings = o.firing;
  out.cyc = { base: o.pile || 0, seen: brLinked(lot, sessions, lots).map(s => s.id), date: o.date || today() };
  return out;
}
// Prep cycle: the fired pile is prepped, the lot moves to the next firing, culls come off the count.
function brPrep(lot, sessions, lots, p) {
  const st = brState(lot, sessions, lots), before = { firings: lot.firings ?? null, count: lot.count ?? null, caseCap: lot.caseCap ?? null, cyc: lot.cyc || null, lastTrim: lot.lastTrim ?? null, lastAnneal: lot.lastAnneal ?? null };
  const entry = { id: uid(), date: p.date || today(), fromFiring: st.firing, prepped: st.pile, steps: p.steps || [], trimLen: p.trimLen ?? null, culled: p.culled || 0, cap: p.cap ?? null, notes: p.notes || '', before };
  const out = Object.assign({}, lot, { prepLog: (lot.prepLog || []).concat([entry]) });
  out.firings = (st.firing ?? 0) + 1;
  if (out.count != null) out.count = Math.max(0, out.count - entry.culled);
  if (entry.cap != null) out.caseCap = entry.cap;
  if (entry.steps.includes('trim')) out.lastTrim = entry.date;
  if (entry.steps.includes('anneal')) out.lastAnneal = entry.date;
  out.cyc = { base: 0, seen: brLinked(lot, sessions, lots).map(s => s.id), date: entry.date };
  return out;
}
function brUndoPrep(lot) {
  const log = lot.prepLog || [], last = log[log.length - 1]; if (!last) return lot;
  return Object.assign({}, lot, last.before, { prepLog: log.slice(0, -1) });
}

/* ---------- card on the brass lot sheet ---------- */
function brassCardHTML(lot) {
  if (!lot) return '';
  const st = brState(lot, D.sessions, D.brass), n = v => v == null ? '—' : fmtN(v, 0);
  const fresh = st.fresh.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const log = (lot.prepLog || []).slice().reverse();
  const assumedAny = fresh.some(s => sesBrassInfo(s).assumed);
  const caps = (lot.prepLog || []).filter(x => x.cap != null);
  const capFirst = (lot.prepLog || []).length ? (lot.prepLog[0].before || {}).caseCap : null;
  return '<div class="fsec" id="brCard">Firing cycle</div>' +
    (!st.tracked ? '<div class="banner amber small"><b>Not counted yet.</b> Do a recount so the fired pile starts from what’s really on your bench; until then every session that used this lot is counted as fired.</div>' : '') +
    (st.over ? '<div class="banner red small">The fired pile (' + st.pile + ') is more than the case count (' + n(st.count) + '). Recount.</div>' : '') +
    '<div class="cmp"><div><small>Firing</small><b>' + (st.firing == null ? '—' : esc(ordinal(st.firing))) + '</b></div><div><small>Fired, waiting for prep</small><b>' + n(st.pile) + '</b></div><div><small>Ready or loaded</small><b' + (lot.lowReady != null && st.ready != null && st.ready <= lot.lowReady ? ' style="color:var(--amber)"' : '') + '>' + n(st.ready) + '</b></div></div>' +
    '<p class="muted small" style="margin:6px 0">' + n(st.count) + ' cases in the lot' + (lot.cyc && lot.cyc.date ? ' · counted from ' + esc(lot.cyc.date) + (lot.cyc.base ? ' (' + lot.cyc.base + ' in the pile then)' : '') : '') + '.' + (fresh.length ? ' Sessions since: ' + fresh.map(s => esc(s.date || '?') + ' (' + brRounds(s) + ')').join(', ') + '.' : '') + (assumedAny ? ' Some sessions name no brass lot; this lot is assumed because it’s the only one for the cartridge.' : '') + '</p>' +
    '<details class="card" style="margin-top:6px"><summary><b>Log a prep cycle</b> <span class="muted small">(moves the lot to firing ' + ((st.firing ?? 0) + 1) + ')</span></summary>' +
    '<p class="small" style="margin:6px 0">Preps the fired pile (' + st.pile + ' cases). Save any edits above first.</p>' +
    '<div class="cg"><label class="cf"><span>Date</span><input id="brDate" type="date" value="' + esc(today()) + '"></label>' +
    '<label class="cf"><span>Cases culled<em>split, loose pocket…</em></span><input id="brCull" type="text" inputmode="numeric" value="0"></label>' +
    '<label class="cf"><span>Trimmed to<em>' + esc(unitOf('len_in')) + '</em></span><input id="brTrim" type="text" inputmode="decimal" value=""></label>' +
    '<label class="cf"><span>Capacity measured, avg<em>' + esc(unitOf('cap')) + '</em></span><input id="brCap" type="text" inputmode="decimal" value=""></label></div>' +
    '<div class="cg" style="margin:8px 0">' + BR_STEPS.map(([k, l]) => '<label class="cb"><input type="checkbox" data-brstep="' + k + '"> ' + esc(l) + '</label>').join('') + '</div>' +
    '<label class="f"><span>Notes</span><input id="brNotes" type="text" value=""></label>' +
    '<p class="muted small" style="margin:0 0 6px">A measured capacity becomes the lot’s capacity' + (APP.build === 'personal' ? ' and feeds the pressure model; recalibrate the rifle afterwards.' : ', used for load density.') + '</p>' +
    '<button class="pri" data-act="brPrep" data-id="' + esc(lot.id) + '">Save prep cycle</button></details>' +
    '<details class="card" style="margin-top:6px"><summary><b>Recount</b> <span class="muted small">(set what’s on the bench now)</span></summary>' +
    '<div class="cg" style="margin-top:6px"><label class="cf"><span>Cases in the lot</span><input id="brRcCount" type="text" inputmode="numeric" value="' + esc(lot.count ?? '') + '"></label>' +
    '<label class="cf"><span>In the fired pile now</span><input id="brRcPile" type="text" inputmode="numeric" value="' + esc(st.tracked ? st.pile : '') + '"></label>' +
    '<label class="cf"><span>Firing the lot is on</span><input id="brRcFiring" type="text" inputmode="numeric" value="' + esc(lot.firings ?? '') + '"></label></div>' +
    '<p class="muted small" style="margin:6px 0">Count every case you keep in this lot, loaded or empty, including any set aside (dummies, jam checks). Sessions already logged are taken as included in the pile you enter.</p>' +
    '<button class="pri" data-act="brRecount" data-id="' + esc(lot.id) + '">Save recount</button></details>' +
    (log.length ? '<div class="fsec">Prep history</div><div class="card" style="padding:4px 12px">' + log.map((x, i) => '<div class="item"><div><div class="t">' + esc(x.date) + ' · after firing ' + esc(x.fromFiring ?? '?') + '</div><div class="s">' + esc([x.prepped + ' prepped', x.culled ? x.culled + ' culled' : '', x.steps.map(k => (BR_STEPS.find(s => s[0] === k) || [0, k])[1].toLowerCase()).join(', '), x.trimLen != null ? 'trim ' + fmtQ('len_in', x.trimLen) : '', x.cap != null ? 'capacity ' + fmtQ('cap', x.cap, 2) : '', x.notes].filter(Boolean).join(' · ')) + '</div></div>' + (i === 0 ? '<button class="ghost" data-act="brUndo" data-id="' + esc(lot.id) + '">Undo</button>' : '') + '</div>').join('') + '</div>' : '') +
    (caps.length ? '<p class="small" style="margin:6px 0">Capacity: ' + (capFirst != null ? esc(fmtQ('cap', capFirst, 2)) + ' before tracking → ' : '') + caps.map(x => esc(fmtQ('cap', x.cap, 2)) + ' (' + esc(x.date) + ')').join(' → ') + '</p>' : '');
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// Dashboard: one line per tracked lot
function brDashCard() {
  const lots = D.brass.filter(b => !b.archived && (b.cyc || b.prepLog));
  if (!lots.length) return '';
  return '<div class="card"><h3>Brass</h3>' + lots.map(b => { const st = brState(b, D.sessions, D.brass), low = b.lowReady != null && st.ready != null && st.ready <= b.lowReady;
    return '<div class="item"><div><div class="t">' + esc(title('brass', b)) + (low ? ' <span class="tag warn">prep soon</span>' : '') + '</div><div class="s">' + (st.firing != null ? esc(ordinal(st.firing)) + ' firing · ' : '') + (st.ready != null ? st.ready + ' ready or loaded · ' : '') + st.pile + ' fired, waiting for prep</div></div><button data-act="edit" data-s="brass" data-id="' + esc(b.id) + '">Open</button></div>'; }).join('') + '</div>';
}
// Keep the open edit sheet in step after an action: reopen it on the saved record
function brReopen(id) { if (S.edit && S.edit.s === 'brass' && S.edit.id === id) { openForm('brass', id); setTimeout(() => { const c = $('#brCard'); if (c) c.scrollIntoView({ block: 'start' }); }, 50); } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="brPrep"],[data-act="brRecount"],[data-act="brUndo"]'); if (!b) return;
  const lot = byId('brass', b.dataset.id); if (!lot) return;
  const int = (id, dflt) => { const v = String(($('#' + id) || {}).value || '').trim(); if (v === '') return dflt; const n = +v; return Number.isInteger(n) && n >= 0 ? n : NaN; };
  const qv = (id, q) => { const v = String(($('#' + id) || {}).value || '').trim().replace(',', '.'); return v === '' ? null : isNaN(+v) || +v <= 0 ? NaN : toSI(q, +v); };
  (async () => {
    let out;
    if (b.dataset.act === 'brPrep') {
      const culled = int('brCull', 0), trimLen = qv('brTrim', 'len_in'), cap = qv('brCap', 'cap');
      if ([culled, trimLen, cap].some(v => Number.isNaN(v))) { toast('Check the numbers'); return; }
      const steps = [...document.querySelectorAll('[data-brstep]')].filter(x => x.checked).map(x => x.dataset.brstep);
      out = brPrep(lot, D.sessions, D.brass, { date: ($('#brDate') || {}).value || today(), culled, trimLen, cap, steps, notes: ($('#brNotes') || {}).value || '' });
      toast('Prep cycle saved: now on the ' + ordinal(out.firings) + ' firing');
    } else if (b.dataset.act === 'brRecount') {
      const count = int('brRcCount', null), pile = int('brRcPile', 0), firing = int('brRcFiring', null);
      if ([count, pile, firing].some(v => Number.isNaN(v))) { toast('Whole numbers only'); return; }
      if (count != null && pile > count) { toast('The pile can’t be more than the cases in the lot'); return; }
      out = brRecount(lot, D.sessions, D.brass, { count, pile, firing }); toast('Recount saved');
    } else { out = brUndoPrep(lot); toast('Last prep cycle undone'); }
    await put('brass', out); brReopen(lot.id);
  })().catch(err => { console.error(err); toast('Not saved: ' + (err.message || err)); });
});
