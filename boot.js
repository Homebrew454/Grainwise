// Grainwise — Section 9: events and boot
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 9 — EVENTS + BOOT
   ================================================================= */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  try {
    if (a === 'units') {
      // capture an open form in the OLD units first, then reopen it in the new ones
      let keep = null; if (S.edit && document.getElementById('frm')) { const { out } = collect(); keep = { s: S.edit.s, id: S.edit.id, out }; }
      const gKeep = GE && document.getElementById('gForm') ? (gReadForm(), GE) : null;
      const sKeep = SE && document.getElementById('seForm') ? SE : null;
      UNITS = b.dataset.v; await setMeta('units', UNITS); render();
      if (keep) openForm(keep.s, keep.id, keep.out);
      else if (gKeep) { GE = gKeep; gSheet(); }
      else if (sKeep) { SE = sKeep; seSheet(); }
      else if ($('#sheet').classList.contains('open')) closeSheet();
      return;
    }
    if (a === 'close') { closeSheet(); return; }
    if (a === 'sSameTemp') { if (SE && SE.rec.airTemp != null) { SE.rec.powderTempEnd = SE.rec.airTemp; const el = document.querySelector('[data-h=powderTempEnd]'); if (el) el.value = inputVal('temp', SE.rec.airTemp); } else toast('Enter the air temperature first'); return; }
    if (a === 'refNew') { const fa = D.firearms.find(f => !f.archived); openForm('refloads', null, { bulletId: b.dataset.bullet, cartridgeId: fa ? fa.cartridgeId : null, verify: false }); return; }
    if (a === 'docAdd') { let keep = null; if (S.edit && document.getElementById('frm')) { const { out } = collect(); keep = out; } S.docTarget = { s: b.dataset.s, id: b.dataset.id, keep }; $('#docFile').value = ''; $('#docFile').click(); return; }
    if (a === 'docOpen') { openDoc(b.dataset.id); return; }
    if (a === 'docBack') { closeSheet(); openForm(b.dataset.s, b.dataset.id); return; }
    if (a === 'docZoom') { const v = +b.dataset.v; const im = $('#docImg'), vw = $('#docView'); if (!im) return; if (!v) DOCZ = 0; else { if (!DOCZ) DOCZ = vw && im.naturalWidth ? Math.min(1, vw.clientWidth / im.naturalWidth) || 1 : 1; DOCZ = Math.min(4, Math.max(0.2, DOCZ * v)); } docZoom(); return; }
    if (a === 'docCapSave') { const p = byId('photos', b.dataset.id); if (p) { await put('photos', Object.assign({}, p, { caption: ($('#docCap').value || '').trim() || null })); toast('Caption saved'); openDoc(p.id); } return; }
    if (a === 'docDel') { const p = byId('photos', b.dataset.id); if (!p) return; const v = await ask('Delete image?', 'Delete <b>' + esc(p.caption || 'this drawing') + '</b> permanently? The link on the record is kept.', [{ l: 'Cancel', v: 'no', cls: 'pri' }, { l: 'Delete', v: 'yes', cls: 'danger' }]); if (v === 'yes') { await del('photos', p.id); toast('Deleted'); openForm(p.ownerStore, p.ownerId); } else openDoc(p.id); return; }
    if (a === 'fitNew') { const fa = byId('firearms', b.dataset.fa); const last = D.sessions.filter(x => x.firearmId === b.dataset.fa && sesBullet(x)).sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
      openForm('fits', null, { firearmId: b.dataset.fa, bulletId: last ? sesBullet(last) : null, date: today(), rounds: fa && fa.roundCount != null ? fa.roundCount : null }); return; }
    if (a === 'sGen') { planGenerate(); return; }
    if (a === 'sType') { S.sType = b.dataset.v; render(); return; }
    if (a === 'sNew') { closeSheet(); openSessionEditor(null, b.dataset.recipe || null); return; }
    if (a === 'sOpen') { openSession(b.dataset.id); return; }
    if (a === 'sEdit') { openSessionEditor(b.dataset.id); return; }
    if (a === 'sSave') { await seSave(); return; }
    if (a === 'sAddString') { const prev = SE.rec.strings[SE.rec.strings.length - 1]; const ns = newString(prev); SE.rec.strings.push(ns); $('#seStrings').insertAdjacentHTML('beforeend', seStringCard(ns)); seRefresh(ns.id); const el = document.querySelector('[data-st="' + ns.id + '"][data-f="charge"]'); if (el) el.focus(); return; }
    if (a === 'sDelString') {
      const st = SE.rec.strings.find(x => x.id === b.dataset.st); if (!st) return;
      const hasData = (st.shots || []).length || st.mode === 'summary' || (st.signs || []).length;
      if (hasData && b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Remove?'; setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.textContent = '✕'; } }, 3000); return; }
      SE.rec.strings = SE.rec.strings.filter(x => x.id !== st.id); const card = $('#st_' + st.id); if (card) card.remove();
      document.querySelectorAll('#seStrings .stn').forEach((el, i) => el.textContent = ({ seating: 'Step ', group: 'Group ' }[testTypeOf(SE.rec)] || 'Charge ') + (i + 1));
      if (!SE.rec.strings.length) { const ns = newString(); SE.rec.strings.push(ns); $('#seStrings').insertAdjacentHTML('beforeend', seStringCard(ns)); seRefresh(ns.id); }
      return;
    }
    if (a === 'sMode') { const st = SE.rec.strings.find(x => x.id === b.dataset.st); if (st) { st.mode = b.dataset.v; const card = $('#st_' + st.id); if (card) { card.outerHTML = seStringCard(st); seRefresh(st.id); } } return; }
    if (a === 'sMiss') { const st = SE.rec.strings.find(x => x.id === b.dataset.st); if (st) { seFlushPending(); st.shots.push({ v: null, ex: true, miss: true }); SE.rec.strings.forEach(x => seRefresh(x.id)); toast('Logged a round with no chronograph reading'); } return; }
    if (a === 'sAddShot') { const inp = document.querySelector('[data-shot="' + b.dataset.st + '"]'); if (inp) { const v = parseList(inp.value); if (v.length && seAddShots(b.dataset.st, v)) inp.value = ''; inp.focus(); } return; }
    if (a === 'sOrder') { S.pasteOrder = b.dataset.v; document.querySelectorAll('[data-act=sOrder]').forEach(x => x.classList.toggle('on', x.dataset.v === b.dataset.v)); const h = $('#orderHint'); if (h) h.textContent = orderHint(); return; }
    if (a === 'sPasteAll') {
      const ta = $('#pasteAll'); if (!ta || !SE) return;
      const vals = parseFired(ta.value); if (!vals.length) { toast('Paste the velocities first'); return; }
      const cards = SE.rec.strings.filter(st => st.charge != null && st.mode !== 'summary');
      const caps = cards.map(st => st.planned || 0);
      if (!cards.length || caps.some(c => !c)) { toast('Each charge card needs a planned shot count — make the cards with the test plan first'); return; }
      const [lo, hi] = UNITS === 'imp' ? [300, 5000] : [90, 1500];
      if (vals.some(v => v != null && (v < lo || v > hi))) { toast('A value is not a plausible velocity in ' + unitOf('vel') + ' — check the list'); return; }
      const out = distributeShots(vals, caps, S.pasteOrder === 'cons' ? 'cons' : 'rr');
      if (!out) { toast(vals.length + ' shots pasted but the cards plan ' + caps.reduce((a, c) => a + c, 0) + '. Add x for missed shots so the counts match.'); return; }
      if (cards.some(st => (st.shots || []).length) && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Cards already have shots — tap again to replace them'; return; }
      const fnMap = S.pasteFn && S.pasteFn.length === vals.length ? S.pasteFn : null; // keep the chrono file's own shot numbers
      cards.forEach((st, i) => { st.shots = out[i].map(x => { const fn = fnMap ? fnMap[x.fn - 1] : x.fn; return x.v == null ? { v: null, ex: true, miss: true, fn } : { v: toSI('vel', x.v), ex: false, fn }; }); });
      if (S.chronoImport) { SE.rec.chronoFile = S.chronoImport.name; S.chronoImport = null; } S.pasteFn = null;
      ta.value = ''; b.dataset.sure = ''; b.textContent = 'Share out to the cards';
      SE.rec.strings.forEach(x => seRefresh(x.id)); toast('Shared ' + vals.length + ' shots across ' + cards.length + ' cards (' + (S.pasteOrder === 'cons' ? 'consecutive' : 'round-robin') + ')'); return;
    }
    if (a === 'sPaste') { const ta = $('#paste_' + b.dataset.st); if (ta) { const n = seAddShots(b.dataset.st, parseList(ta.value)); if (n) { ta.value = ''; toast('Added ' + n + ' shots'); } } return; }
    if (a === 'sShotEx') { const st = SE.rec.strings.find(x => x.id === b.dataset.st); const sh = st && st.shots[+b.dataset.i]; if (sh && !sh.miss) { sh.ex = !sh.ex; seRefresh(st.id); } return; }
    if (a === 'sShotDel') { const st = SE.rec.strings.find(x => x.id === b.dataset.st); if (st) { st.shots.splice(+b.dataset.i, 1); SE.rec.strings.forEach(x => seRefresh(x.id)); } return; }
    if (a === 'sDelete') { const v = await ask('Delete session?', 'Delete this session and all its shots permanently?', [{ l: 'Cancel', v: 'no', cls: 'pri' }, { l: 'Delete', v: 'yes', cls: 'danger' }]); if (v === 'yes') { await del('sessions', b.dataset.id); toast('Deleted'); render(); } return; }
    if (a === 'shotsCsv') { await saveFile('grainwise-shots-' + today() + '.csv', shotsCSV()); return; }
    if (a === 'gNew') { closeSheet(); openGroupEditor(null, b.dataset.recipe || null); return; }
    if (a === 'gOpen') { openGroup(b.dataset.id); return; }
    if (a === 'gEdit') { openGroupEditor(b.dataset.id); return; }
    if (a === 'gSave') { await gSave(); return; }
    if (a === 'gShow') { if (GE && document.getElementById('gForm')) { GE.show = b.dataset.v; gUpdate(); } else { S.gShow = b.dataset.v; if (b.dataset.id) openGroup(b.dataset.id); } return; }
    if (a === 'gMethod') { gReadForm(); if (GE.method !== b.dataset.v) { GE.method = b.dataset.v; GE.mode = 'scale'; GE.sel = null; } gSheet(); return; }
    if (a === 'gMode') { GE.mode = b.dataset.v; gSheetChips(); return; }
    if (a === 'gUndo') { const k = GE.mode === 'holes' ? 'holes' : GE.method === 'corners' ? 'corners' : 'scalePts'; GE[k].pop(); GE.sel = null; gUpdate(); return; }
    if (a === 'gZoom') { const w = $('#gWrap'); gZoomAt(+b.dataset.v, w.clientWidth / 2, w.clientHeight / 2); gDraw(); return; }
    if (a === 'gFit') { gFit(); gDraw(); return; }
    if (a === 'gNudge') { if (!GE.sel) { toast('Tap a marker to select it'); return; } const m = GE[GE.sel[0]][GE.sel[1]]; if (!m) return; const [dx, dy] = b.dataset.v.split(',').map(Number), st = Math.max(0.25, 1 / GE.view.s); m[0] += dx * st; m[1] += dy * st; gUpdate(); return; }
    if (a === 'gDelete') {
      const g = byId('groups', b.dataset.id); if (!g) return;
      const v = await ask('Delete group?', 'Delete this group and its photo permanently?', [{ l: 'Cancel', v: 'no', cls: 'pri' }, { l: 'Delete', v: 'yes', cls: 'danger' }]);
      if (v === 'yes') { await del('groups', g.id); if (g.photoId && !D.groups.some(x => x.photoId === g.photoId)) await del('photos', g.photoId); toast('Deleted'); render(); }
      return;
    }
    if (a === 'askPick') { const r = S.askRes; S.askRes = null; closeSheet(); if (r) r(b.dataset.v); return; }
    if (a === 'lib') { S.lib = b.dataset.v; S.q = ''; render(); return; }
    if (a === 'libSort') { S.libSort = b.dataset.v; render(); return; }
    if (a === 'rStatus') { S.rStatus = b.dataset.v; render(); return; }
    if (a === 'dashGo') { // dashboard tiles: open the tab already filtered; a hash change so Back returns here
      if (b.dataset.v === 'recipes') S.rStatus = b.dataset.f; else S.lib = b.dataset.f;
      if (location.hash === '#' + b.dataset.v) route(); else location.hash = b.dataset.v; return; }
    if (a === 'new') { openForm(b.dataset.s); return; }
    if (a === 'edit') { openForm(b.dataset.s, b.dataset.id); return; }
    if (a === 'save') { await saveForm(); return; }
    if (a === 'dup') { const { s, rec } = S.edit; const c = JSON.parse(JSON.stringify(rec)); delete c.id; delete c.created; delete c.archived; const tk = s === 'bullets' ? 'model' : s === 'brass' ? 'headstamp' : s === 'primers' ? 'maker' : 'name'; if (c[tk]) c[tk] += ' (copy)'; if (s === 'recipes') c.status = 'test'; openForm(s, null, c); return; }
    if (a === 'dupRecipe') { const c = JSON.parse(JSON.stringify(byId('recipes', b.dataset.id))); delete c.id; delete c.created; delete c.archived; c.name += ' (copy)'; c.status = 'test'; openForm('recipes', null, c); return; }
    if (a === 'archive') { const { s, rec } = S.edit; const r = { ...byId(s, rec.id), archived: !rec.archived }; await put(s, r); closeSheet(); toast(r.archived ? 'Archived' : 'Restored'); render(); return; }
    if (a === 'delete') {
      const { s, rec } = S.edit; const refs = referencesTo(s, rec.id);
      if (refs.length) { await ask('Can\'t delete yet', 'Still used by:<br>' + refs.slice(0, 8).map(esc).join('<br>') + (refs.length > 8 ? '<br>…' : '') + '<br><br>Archive it instead, or change those records first.', [{ l: 'OK', v: 'ok', cls: 'pri' }]); return; }
      const v = await ask('Delete ' + SCHEMA[s].one + '?', 'Delete <b>' + esc(title(s, rec)) + '</b> permanently? Archive keeps it out of the way without losing history.', [{ l: 'Cancel', v: 'no', cls: 'pri' }, { l: 'Delete', v: 'yes', cls: 'danger' }]);
      if (v === 'yes') { for (const p of docsFor(s, rec.id)) await del('photos', p.id); await del(s, rec.id); toast('Deleted'); render(); }
      return;
    }
    if (a === 'openRecipe') { openRecipe(b.dataset.id); return; }
    if (a === 'labelFile') { const r = byId('recipes', b.dataset.id); await saveFile('label-' + (r.name || 'load').replace(/[^\w.-]+/g, '_') + '-' + today() + '.html', labelHTML(r)); return; }
    if (a === 'labelCopy') { try { await navigator.clipboard.writeText($('#lblText').textContent); toast('Label copied'); } catch (err) { toast('Copy blocked — select the text and copy'); } return; }
    if (a === 'copyBox') { const t = $('#copyBox'); try { await navigator.clipboard.writeText(t.value); toast('Copied'); if (/(grainwise|benchloader)-backup/.test($('#sheetIn h2').textContent)) { await setMeta('lastBackup', nowISO()); render(); } } catch (err) { t.select(); toast('Select all and copy manually'); } return; }
    if (a === 'export') { await exportJSON(); return; }
    if (a === 'driveBackup') { await driveBackup(b); return; }
    if (a === 'copyLocal') { await copyLocalIn(); return; }
    if (a === 'starter') { const n = await addStarter(); if (n) await setMeta('lastChange', nowISO()); toast(n ? 'Added ' + n + ' starter records' : 'All starter records already present'); render(); return; }
    if (a === 'import') { $('#importFile').value = ''; $('#importFile').click(); return; }
    if (a === 'csv') { const s = b.dataset.s; await saveFile('grainwise-' + s + '-' + today() + '.csv', tableCSV(s)); return; }
    if (a === 'selftest') { const res = selfTest(); const pass = res.filter(r => r.ok).length; $('#testOut').innerHTML = '<p><b>' + pass + ' / ' + res.length + ' passed</b></p><table>' + res.map(r => '<tr><td>' + (r.ok ? '<span class="tag ok">pass</span>' : '<span class="tag warn">FAIL</span>') + '</td><td>' + esc(r.n) + (r.err ? ' — ' + esc(r.err) : '') + '</td></tr>').join('') + '</table>'; return; }
  } catch (err) { console.error(err); toast('Something went wrong: ' + (err && err.message || err)); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'search') { S.q = e.target.value; const l = $('#list'); if (l) l.innerHTML = S.view === 'recipes' ? recipeList() : S.view === 'sessions' ? sessionList() : libList(); }
  if (S.edit && S.edit.s === 'recipes' && e.target.closest('#frm')) liveRecipeWarn();
  if (GE && e.target.closest('#gForm')) { gReadForm(); gUpdate(); }
  if (SE && e.target.closest('#seForm') && e.target.dataset.p) { planRead(); planFitRefresh(); return; }
  if (SE && e.target.closest('#seForm')) seInput(e.target);
});
function seInput(el) {
  const num = (raw, q) => { raw = String(raw).trim().replace(',', '.'); if (raw === '' || isNaN(+raw)) return null; return q ? toSI(q, +raw) : +raw; };
  if (el.dataset.h) { const k = el.dataset.h; SE.rec[k] = el.tagName === 'SELECT' || el.type === 'date' || k === 'location' || k === 'notes' ? el.value : num(el.value, el.dataset.q);
    if (k === 'recipeId') { const rc = byId('recipes', el.value); if (rc) ['firearmId', 'powderId', 'bulletId', 'brassId'].forEach(f => { if (rc[f] && !SE.rec[f]) { SE.rec[f] = rc[f]; const x = document.querySelector('[data-h=' + f + ']'); if (x) x.value = rc[f]; } }); seRefBox(); SE.rec.strings.forEach(st => seRefresh(st.id)); }
    if (k === 'recipeId' || k === 'powderId' || k === 'bulletId') seMixNote();
    if (k === 'recipeId' || k === 'firearmId' || k === 'brassId') seBrassNote();
    if (k === 'recipeId' || k === 'firearmId' || k === 'bulletId') { planFitRefresh(); SE.rec.strings.forEach(st => seRefresh(st.id)); }
    if (k === 'testType') { const b = $('#sePlan'); if (b) { b.innerHTML = planBox(); planFitRefresh(); } SE.rec.strings.forEach(st => { const card = $('#st_' + st.id); if (card) { card.outerHTML = seStringCard(st); seRefresh(st.id); } }); }
    return; }
  if (el.dataset.st && el.dataset.f) { const st = SE.rec.strings.find(x => x.id === el.dataset.st); if (!st) return; st[el.dataset.f] = el.dataset.f === 'notes' ? el.value : el.dataset.f === 'sumN' ? (num(el.value) != null ? Math.round(num(el.value)) : null) : num(el.value, el.dataset.q); seRefresh(st.id); }
}
document.addEventListener('focusout', e => {
  if (SE && e.target.dataset && e.target.dataset.shot) { const v = parseList(e.target.value); if (v.length && seAddShots(e.target.dataset.shot, v)) e.target.value = ''; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.shot && SE) { e.preventDefault(); const v = parseList(e.target.value); if (v.length && seAddShots(e.target.dataset.shot, v)) e.target.value = ''; }
});
document.addEventListener('change', e => {
  if (e.target.id === 'shotNumsT') { S.shotNums = e.target.checked; if (lastLadder) drawLadders(lastLadder.pts, lastLadder.opts); return; }
  if (SE && e.target.dataset && e.target.dataset.signsToggle) {
    const st = SE.rec.strings.find(x => x.id === e.target.dataset.signsToggle); if (!st) return;
    if (!e.target.checked && (st.signs || []).length) { e.target.checked = true; toast('Untick the individual signs first — logged signs are never cleared in one tap'); return; }
    st.signsOpen = e.target.checked; const box = $('#signs_' + st.id); if (box) box.hidden = !e.target.checked; return;
  }
  if (SE && e.target.dataset && e.target.dataset.sign) { const st = SE.rec.strings.find(x => x.id === e.target.dataset.st); if (st) { st.signs = st.signs || []; const sg = e.target.dataset.sign; st.signs = e.target.checked ? [...new Set([...st.signs, sg])] : st.signs.filter(x => x !== sg); seRefresh(st.id); } return; }
  if (SE && e.target.closest && e.target.closest('#seForm') && e.target.tagName === 'SELECT') { seInput(e.target); return; }
  if (e.target.id === 'gFile' && e.target.files && e.target.files[0] && GE) { gReadForm(); gLoadFile(e.target.files[0]); return; }
  if (GE && e.target.id === 'g_bulPick' && e.target.value) { const bl = byId('bullets', e.target.value); if (bl && bl.diameter) { GE.form.bulletDia = bl.diameter; const el = $('#g_bulletDia'); if (el) el.value = inputVal('len_in', bl.diameter); } e.target.value = ''; gUpdate(); return; }
  if (GE && e.target.id === 'g_kunit') { const old = GE.kUnit || 'in'; GE.kUnit = e.target.value; gReadForm(); gUpdate(); return; }
  if (GE && e.target.id === 'g_recipeId') { const rc = byId('recipes', e.target.value), bl = rc && byId('bullets', rc.bulletId); if (bl && bl.diameter) { GE.form.bulletDia = bl.diameter; const el = $('#g_bulletDia'); if (el) el.value = inputVal('len_in', bl.diameter); } gReadForm(); gUpdate(); }
  if (e.target.id === 'showArch') { S.showArch = e.target.checked; const l = $('#list'); if (l) l.innerHTML = S.view === 'recipes' ? recipeList() : S.view === 'sessions' ? sessionList() : libList(); }
  if (S.edit && S.edit.s === 'recipes' && e.target.dataset && e.target.dataset.refpick && e.target.value) {
    const rl = byId('refloads', e.target.value), setv = (k, val) => { const el = document.getElementById('f_' + k); if (el) el.value = val; };
    const F = k => SCHEMA.recipes.fields.find(f => f.k === k);
    if (rl) {
      const lbl = lineBullet(rl) ? title('bullets', lineBullet(rl)) : (fmtQ('mass_gr', rl.bulletWeight, 0) + ' ' + (rl.bulletDesc || ''));
      if (e.target.name === 'refLoadId') { setv('refType', 'published for this bullet'); setv('pubSource', rl.source + ' — ' + lbl + ', ' + linePowderName(rl) + (rl.verify ? ' (VERIFY against manual)' : '')); setv('pubStart', inputVal('mass_gr', rl.start, 1)); setv('pubMax', inputVal('mass_gr', rl.max, 1)); setv('pubCOAL', inputVal('len_in', rl.coal)); setv('pubVel', inputVal('vel', rl.maxVel, 0)); const sp = document.getElementById('f_savePubLine'); if (sp) sp.checked = false; }
      if (e.target.name === 'brLoRefId') { setv('refType', 'bracketing (nearest bullet weights)'); setv('brLoLabel', lbl + ' (' + String(rl.source).split(',')[0] + ')'); setv('brLoStart', inputVal('mass_gr', rl.start, 1)); setv('brLoMax', inputVal('mass_gr', rl.max, 1)); if (!$('#f_pubSource').value) setv('pubSource', rl.source); }
      if (e.target.name === 'brHiRefId') { setv('refType', 'bracketing (nearest bullet weights)'); setv('brHiLabel', lbl + ' (' + String(rl.source).split(',')[0] + ')'); setv('brHiStart', inputVal('mass_gr', rl.start, 1)); setv('brHiMax', inputVal('mass_gr', rl.max, 1)); if (!$('#f_pubSource').value) setv('pubSource', rl.source); }
      toast('Filled from ' + String(rl.source).split(',')[0]); liveRecipeWarn();
    }
  }
  if (S.edit && S.edit.s === 'recipes' && ['cartridgeId', 'powderId', 'firearmId', 'bulletId'].includes(e.target.name)) {
    setTimeout(() => {
      if (!S.edit) return; const { out } = collect();
      document.querySelectorAll('select[data-refpick]').forEach(sel => { const v = sel.value; sel.innerHTML = refOptionsHTML(out, v, sel.name === 'refLoadId' ? 'pub' : 'bracket'); sel.value = v; });
      const pub = document.getElementById('f_refLoadId'), opts = refOptionsFor(out, 'pub');
      if (pub && !pub.value && opts.length === 1 && !document.getElementById('f_pubMax').value) { pub.value = opts[0].id; pub.dispatchEvent(new Event('change', { bubbles: true })); }
    }, 0);
  }
  if (S.edit && S.edit.s === 'recipes' && e.target.name === 'firearmId') { const fa = byId('firearms', e.target.value); if (fa && fa.cartridgeId) $('#f_cartridgeId').value = fa.cartridgeId; liveRecipeWarn(); }
  if (S.edit && S.edit.s === 'recipes' && e.target.closest('#frm')) liveRecipeWarn();
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && !S.askRes && !GE && !SE) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').classList.contains('open') && !S.askRes && !GE && !SE) closeSheet(); });
$('#docFile').addEventListener('change', async e => {
  const file = e.target.files && e.target.files[0], t = S.docTarget; S.docTarget = null; if (!file || !t) return;
  try {
    toast('Attaching…'); const d = await docCompress(file);
    await put('photos', { id: uid(), kind: 'doc', ownerStore: t.s, ownerId: t.id, caption: (file.name || 'Drawing').replace(/\.[a-z0-9]+$/i, ''), data: d.data, w: d.w, h: d.h });
    toast('Attached — remember to export a backup'); openForm(t.s, t.id, t.keep ? Object.assign({}, byId(t.s, t.id), t.keep) : undefined); // unsaved edits stay in the form, not saved
  } catch (err) { console.error(err); toast('Could not read that image'); }
});
$('#importFile').addEventListener('change', async e => {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  try {
    const obj = JSON.parse(await file.text()); const v = validateBackup(obj);
    if (!v.ok) { await ask('Import failed', esc(v.msg), [{ l: 'OK', v: 'ok', cls: 'pri' }]); return; }
    const summary = DATA_STORES.map(s => esc(SCHEMA[s].label) + ': ' + v.counts[s]).join('<br>');
    const mode = await ask('Restore backup', 'From ' + esc(fmtDate(obj.exported)) + '<br>' + summary + (obj.photosLeftOut ? '<br><br><b>This backup has no target photos</b> (' + obj.photosLeftOut + ' left out); photos already on this device are kept.' : '') + '<br><br><b>Merge</b> adds and updates records by ID. <b>Replace</b> wipes this device first.', [{ l: 'Cancel', v: 'no' }, { l: 'Merge', v: 'merge', cls: 'pri' }, { l: 'Replace all', v: 'replace', cls: 'danger' }]);
    if (mode === 'no' || !mode) return;
    for (const s of DATA_STORES) {
      if (mode === 'replace' && !(s === 'photos' && obj.photosLeftOut)) await clearStore(s); // a no-photos Drive backup keeps this device's photos
      for (const r of (obj.stores[s] || [])) await put(s, r, true, true);
    }
    await setMeta('seeded', nowISO()); await setMeta('lastChange', nowISO()); await setMeta('lastBackup', nowISO());
    toast('Restored ' + (mode === 'replace' ? '(replaced)' : '(merged)')); render();
  } catch (err) { console.error(err); await ask('Import failed', 'Could not read that file: ' + esc(err.message || err), [{ l: 'OK', v: 'ok', cls: 'pri' }]); }
});
window.addEventListener('hashchange', route);
['input', 'change'].forEach(t => $('#sheet').addEventListener(t, () => { if (S.edit || SE || GE) SH.dirty = true; }));
window.addEventListener('popstate', () => {
  if (SH.ignore > 0) { SH.ignore--; return; }
  if (!$('#sheet').classList.contains('open')) return; // a tab change: hashchange handles it
  if (S.askRes) { const r = S.askRes; S.askRes = null; closeSheet(true); r(null); return; }
  if (SH.dirty && Date.now() - SH.warnAt > 4000) { SH.warnAt = Date.now(); try { history.pushState({ blSheet: 1 }, ''); } catch (e) {} toast('Unsaved changes: tap Save, or press Back again to discard'); return; }
  closeSheet(true);
});

// Web edition (GitHub Pages): register the offline cache so the app opens at the range without signal
try { if (!window.claude && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
(async function boot() {
  render();
  try { await initStorage(); } catch (e) { console.error(e); BK = 'memory'; storageOK = false; }
  if (BK !== 'cloud') { const u = getMeta('units'); if (u === 'imp' || u === 'met') UNITS = u; }
  route();
  safetyGate();
  if (BK === 'cloud') checkLocalLeftovers();
})();
