// Grainwise — Section 7: UI views, forms, recipe detail
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 7 — UI VIEWS
   ================================================================= */
const S = { view: 'dashboard', lib: 'cartridges', q: '', showArch: false, rStatus: 'all' };
function safetyBanner() { return '<div class="banner safety">⚠ ' + esc(SAFETY) + '</div>'; }
function backupBanner() {
  if (BK === 'connecting') return '<div class="banner amber">Connecting to storage…</div>';
  if (BK === 'cloud' && syncState === 'loading') return '<div class="banner amber">Syncing your data…</div>';
  if (BK === 'cloud' && syncState === 'slow') return '<div class="banner amber"><b>Synced storage can\'t be reached yet.</b> What you see may be out of date, and changes may not save until it reconnects.</div>';
  if (!storageOK || BK === 'memory') return '<div class="banner red"><b>Storage is unavailable.</b> Anything you enter may be lost when this page closes. Export a backup before you leave. <div class="row" style="margin-top:8px"><button class="pri" data-act="export">Export backup</button></div></div>';
  if (needsBackup()) { const lb = getMeta('lastBackup'), drive = !!window.claude; // one tap; every option stays on Backup & data
    return '<div class="banner amber bk"><div class="row"><span class="small"><b>Not backed up</b> since ' + (lb ? esc(fmtDate(lb)) : 'you started') + '</span><button class="pri" data-act="' + (drive ? 'driveBackup' : 'export') + '">' + (drive ? 'Back up to Drive' : 'Back up') + '</button></div><div id="backupMsg"></div></div>'; }
  return '<div class="banner green bk small">Backed up ' + esc(fmtDate(getMeta('lastBackup'))) + '.</div>';
}
function vDashboard() {
  const act = D.recipes.filter(r => !r.archived && (r.status || 'test') === 'test');
  const appr = D.recipes.filter(r => !r.archived && r.status === 'approved');
  const noPub = D.recipes.filter(r => !r.archived && r.status !== 'retired' && effRef(r).max == null);
  const live = s => D[s].filter(r => !r.archived).length;
  return '<h2>Bench</h2>' + backupBanner() +
    '<div class="stats">' +
    '<button class="stat" data-act="dashGo" data-v="recipes" data-f="test"><b>' + act.length + '</b><span>test loads</span></button>' +
    '<button class="stat" data-act="dashGo" data-v="recipes" data-f="approved"><b>' + appr.length + '</b><span>approved loads</span></button>' +
    '<button class="stat" data-act="dashGo" data-v="library" data-f="firearms"><b>' + live('firearms') + '</b><span>firearms</span></button>' +
    '<button class="stat" data-act="dashGo" data-v="library" data-f="bullets"><b>' + (live('bullets') + live('powders') + live('primers') + live('brass')) + '</b><span>components</span></button></div>' +
    '<div class="qa"><button class="pri" data-act="sNew">+ New session</button><button data-act="gNew">Measure a group</button><a class="btn" href="#dope">Drop card</a><a class="btn" href="#range">Range checklist</a></div>' +
    nextUpCard(act) +
    '<div class="grid"><div class="card"><h3>Active test loads</h3>' +
    (act.length ? act.map(r => recipeItem(r)).join('') : '<p class="muted">No test loads yet. <button data-act="new" data-s="recipes">New recipe</button></p>') + '</div>' +
    '<div class="card"><h3>Recent sessions</h3>' + (D.sessions.length ? D.sessions.filter(x => !x.archived).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 4).map(sessionItem).join('') : '<p class="muted">No sessions yet. <button data-act="sNew">New session</button></p>') + '</div>' +
    '<div class="card"><h3>Recent groups</h3>' + (D.groups.length ? D.groups.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3).map(groupItem).join('') : '<p class="muted">No groups yet. <button data-act="gNew">Measure a group</button></p>') + '</div>' +
    (typeof brDashCard === 'function' ? brDashCard() : '') +
    '<div class="card"><h3>Low inventory</h3>' + (lowItems().length ? lowItems().map(([s, x]) => '<div class="item"><div><div class="t">' + esc(title(s, x)) + ' <span class="tag warn">low</span></div><div class="s">' + esc(invQty(s, x)) + ' on hand</div></div><div class="row" style="flex:none"><button data-act="invBuy" data-s="' + s + '" data-id="' + esc(x.id) + '">+ Buy</button></div></div>').join('') : '<p class="muted">Nothing low. Set on-hand amounts and warning levels on the <a href="#inventory">Inventory</a> tab.</p>') + '</div>' +
    '<div class="card"><h3>Needs published data</h3>' + (noPub.length ? noPub.map(r => recipeItem(r)).join('') : '<p class="muted">Every active recipe has published start/max entered.</p>') + '</div></div>';
}
// Next up: a session with planned shots still to fire, else the most recently changed test load
function nextUpCard(act) {
  const left = s => (s.strings || []).filter(st => st.mode !== 'summary').reduce((a, st) => a + Math.max(0, (st.planned || 0) - (st.shots || []).length), 0);
  const open = D.sessions.filter(s => !s.archived && left(s) > 0).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  if (open) return '<div class="card"><h3>Next up</h3><div class="item"><div><div class="t">' + esc(sessionTitle(open)) + '</div><div class="s">' + left(open) + ' planned shot' + (left(open) === 1 ? '' : 's') + ' still to fire' + (open.recipeId ? ' · ' + esc(refName('recipes', open.recipeId)) : '') + '</div></div><button class="pri" data-act="sEdit" data-id="' + esc(open.id) + '">Continue</button></div></div>';
  const r = act.slice().sort((a, b) => (b.updated || '').localeCompare(a.updated || ''))[0];
  if (r) return '<div class="card"><h3>Next up</h3><div class="item"><div><div class="t">' + esc(r.name) + '</div><div class="s">Latest test load' + (r.charge != null ? ' · ' + esc(fmtQ('mass_gr', r.charge, 1)) : '') + (r.cbto != null ? ' · CBTO ' + esc(fmtQ('len_in', r.cbto)) : '') + '</div></div><button class="pri" data-act="sNew" data-recipe="' + esc(r.id) + '">Start a session</button></div></div>';
  return '';
}
function recipeItem(r) {
  const ref = effRef(r), cs = chargeStatus(r.charge, ref.start, ref.max);
  const warn = cs === 'over' || cs === 'bad' ? '<span class="tag warn">over max</span>' : ref.max == null ? '<span class="tag warn">no published data</span>' : ref.kind === 'bracketing' ? '<span class="tag test">bracketing data</span>' : '';
  return '<div class="item"><div><div class="t">' + esc(r.name) + '</div><div class="s">' + esc([refName('cartridges', r.cartridgeId), r.powderId ? refName('powders', r.powderId) : '', r.charge != null ? fmtQ('mass_gr', r.charge, 1) : ''].filter(Boolean).join(' · ')) + '</div><div class="row" style="margin-top:4px"><span class="tag ' + esc(r.status || 'test') + '">' + esc(r.status || 'test') + '</span>' + warn + (r.archived ? '<span class="tag retired">archived</span>' : '') + '</div></div><button data-act="openRecipe" data-id="' + esc(r.id) + '">Open</button></div>';
}
function vRecipes() {
  const st = ['all', 'test', 'approved', 'retired'];
  return '<div class="row" style="justify-content:space-between"><h2>Load recipes</h2><button class="pri" data-act="new" data-s="recipes">+ New recipe</button></div>' + safetyBanner() +
    '<div class="chips">' + st.map(x => '<button class="chip ' + (S.rStatus === x ? 'on' : '') + '" data-act="rStatus" data-v="' + x + '">' + x + '</button>').join('') + '</div>' +
    '<input id="search" type="search" placeholder="Search recipes" value="' + esc(S.q) + '" aria-label="Search recipes">' +
    '<label class="cb"><input type="checkbox" id="showArch" ' + (S.showArch ? 'checked' : '') + '> Show archived</label>' +
    '<div class="card" id="list">' + recipeList() + '</div>';
}
function recipeList() {
  const q = S.q.toLowerCase();
  const rs = D.recipes.filter(r => (S.showArch || !r.archived) && (S.rStatus === 'all' || (r.status || 'test') === S.rStatus) && (!q || (title('recipes', r) + ' ' + refName('powders', r.powderId) + ' ' + refName('cartridges', r.cartridgeId) + ' ' + refName('bullets', r.bulletId)).toLowerCase().includes(q)))
    .sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  return rs.length ? rs.map(recipeItem).join('') : '<p class="muted">No recipes match.</p>';
}
function vLibrary() {
  return '<div class="row" style="justify-content:space-between"><h2>Components</h2><button class="pri" data-act="new" data-s="' + S.lib + '">+ Add ' + esc(SCHEMA[S.lib].one) + '</button></div>' +
    '<div class="chips">' + LIB.map(s => '<button class="chip ' + (S.lib === s ? 'on' : '') + '" data-act="lib" data-v="' + s + '">' + esc(SCHEMA[s].label) + ' <span class="muted">' + D[s].filter(r => !r.archived).length + '</span></button>').join('') + '</div>' +
    '<input id="search" type="search" placeholder="Search ' + esc(SCHEMA[S.lib].label.toLowerCase()) + '" value="' + esc(S.q) + '" aria-label="Search">' +
    '<label class="cb"><input type="checkbox" id="showArch" ' + (S.showArch ? 'checked' : '') + '> Show archived</label>' +
    (S.lib === 'cartridges' ? '<div class="banner amber small">Starter cartridges are approximate and marked unverified. Check each against SAAMI/CIP data and replace case capacity with your own measured brass.</div>' : '') +
    (S.lib === 'powders' ? '<div class="chips" style="margin-top:6px">' + [['az', 'A–Z'], ['burn', 'Fastest → slowest']].map(x => '<button class="chip ' + ((S.libSort || 'az') === x[0] ? 'on' : '') + '" data-act="libSort" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' : '') +
    (S.lib === 'powders' ? '<div class="banner amber small">Starter powders are names only. Model parameters (force, covolume, burn rate) come with the Phase 4 engine, each labelled with its source and status.</div>' : '') +
    '<div class="card" id="list">' + libList() + '</div>';
}
function libList() {
  const s = S.lib, q = S.q.toLowerCase();
  const rs = D[s].filter(r => (S.showArch || !r.archived) && (!q || (title(s, r) + ' ' + subtitle(s, r) + ' ' + (r.notes || '')).toLowerCase().includes(q))).sort((a, b) => title(s, a).localeCompare(title(s, b)));
  if (s === 'powders' && S.libSort === 'burn') rs.sort((a, b) => (burnRankOf(a) || 999) - (burnRankOf(b) || 999));
  if (!rs.length) return '<p class="muted">Nothing here yet.</p>' + ((s === 'cartridges' || s === 'powders') && !D[s].length && syncState === 'ok' ? '<button data-act="starter">Add starter cartridges &amp; powders</button>' : '');
  return rs.map(r => '<div class="item"><div><div class="t">' + esc(title(s, r)) + (s === 'cartridges' ? ' ' + (r.verified ? '<span class="tag ok">verified</span>' : '<span class="tag test">unverified</span>') : '') + (r.archived ? ' <span class="tag retired">archived</span>' : '') + '</div><div class="s">' + esc(subtitle(s, r)) + '</div></div>' +
    '<div class="row" style="flex:none"><button data-act="edit" data-s="' + s + '" data-id="' + esc(r.id) + '">Edit</button></div></div>').join('');
}
function vData() {
  return '<h2>Backup &amp; data</h2>' + backupBanner() +
    '<div class="grid"><div class="card"><h3>Back up</h3><p class="muted small">One JSON file with every record and photo. It is the only file Grainwise can restore from. Keep copies off this device.</p>' +
    '<div class="row">' + (window.claude ? '<button class="pri" data-act="driveBackup">Back up to Google Drive</button><button data-act="export">Save or share file…</button>' : '<button class="pri" data-act="export">Save or share backup…</button>') + '</div>' +
    '<p class="muted small" style="margin:8px 0 0"><b>Google Drive</b> saves a dated copy into a “Grainwise backups” folder. <b>Save or share</b> opens your phone\'s share sheet: iCloud Drive / Files, AirDrop, Messages, email, or the Drive app.' + (getMeta('lastDriveBackup') ? ' Last Drive backup: ' + esc(fmtDate(getMeta('lastDriveBackup'))) + '.' : '') + '</p>' +
    '<div id="backupMsg"></div>' +
    '<div class="row" style="margin-top:10px"><button data-act="import">Restore from JSON</button></div></div>' +
    '<div class="card"><h3>CSV per table</h3><p class="muted small">In your current display units (' + (UNITS === 'imp' ? 'imperial' : 'metric') + '), for spreadsheets.</p><div class="row">' + DATA_STORES.filter(s => !SCHEMA[s].noCsv).map(s => '<button data-act="csv" data-s="' + s + '">' + esc(SCHEMA[s].label) + '</button>').join('') + '<button class="pri" data-act="shotsCsv">Every shot (one row per shot)</button></div></div></div>' +
    '<div class="card"><h3>Storage</h3><p class="small"><b>' + ({ cloud: 'Synced — Claude page database', local: 'This browser only (IndexedDB)', memory: 'Unavailable — memory only', connecting: 'Connecting…' }[BK]) + '</b>' + (storageOK ? '' : ' <span class="tag warn">error</span>') + '<br>Records: ' + DATA_STORES.map(s => esc(SCHEMA[s].label) + ' ' + D[s].length).join(' · ') + '</p><p class="muted small">' + (BK === 'cloud' ? 'Your records sync between phone and desktop whenever you open Grainwise in Claude. Only you (the owner) can read or change them. Keep exporting JSON backups anyway.' : 'Data lives in this browser on this device only. Open Grainwise inside Claude to sync between devices.') + '</p>' +
    (BK === 'cloud' && localLeft ? '<div class="banner amber small">Found ' + localLeft + ' record(s) entered in this browser before sync was turned on.<div class="row" style="margin-top:8px"><button class="pri" data-act="copyLocal">Copy them into synced storage</button></div></div>' : '') +
    '<div class="row"><button data-act="starter">Add any missing starter cartridges &amp; powders</button></div></div>' +
    '<details class="card"><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer">Developer: self-test</summary><p class="muted small">Known-answer checks for units and load logic. Physics tests are added with each engine.</p><button data-act="selftest">Run self-test</button><div id="testOut" class="scroll" style="margin-top:10px"></div></details>' +
    '<p class="muted small">Grainwise v' + APP.version + (APP.build === 'personal' ? ' · personal build' : '') + '</p>';
}

/* --- Sheets: forms and recipe detail --- */
/* Phone Back button: an open sheet (record page, form, editor, dialog) owns one history entry, so Back
   closes it instead of leaving the app; tabs are #hash links and already step back through history.
   Back on a form or editor with unsaved edits warns once; a second Back within 4 s discards. */
const SH = { ignore: 0, dirty: false, warnAt: 0 };
const shState = () => { try { return !!(history.state && history.state.blSheet); } catch (e) { return false; } };
function openSheet(html) { $('#sheetIn').innerHTML = html; $('#sheet').classList.add('open'); $('#sheetIn').scrollTop = 0;
  if (!shState()) { try { history.pushState({ blSheet: 1 }, ''); } catch (e) {} } }
function closeSheet(fromBack) {
  SH.dirty = false;
  // Closed from the app (X, Save, Delete): drop the sheet's history entry, unless another sheet opened straight after
  if (fromBack !== true) setTimeout(() => { if (!$('#sheet').classList.contains('open') && shState()) { SH.ignore++; try { history.back(); } catch (e) { SH.ignore--; } } }, 0);
  $('#sheet').classList.remove('open'); $('#sheetIn').innerHTML = ''; S.edit = null; GE = null; SE = null; if (gRO) { gRO.disconnect(); gRO = null; } ladROs.forEach(o => o.disconnect()); ladROs = []; shotROs.forEach(o => o.disconnect()); shotROs = []; }
function ask(titleTxt, msg, buttons) {
  return new Promise(res => {
    S.askRes = res;
    openSheet('<h2>' + esc(titleTxt) + '</h2><p>' + msg + '</p><div class="row">' + buttons.map(b => '<button class="' + (b.cls || '') + '" data-act="askPick" data-v="' + esc(b.v) + '">' + esc(b.l) + '</button>').join('') + '</div>');
  });
}
function refOptionsHTML(rec, v, mode) {
  const list = refOptionsFor(rec, mode); const cur = v && !list.some(x => x.id === v) ? byId('refloads', v) : null;
  const none = mode === 'pub' ? (rec.bulletId && rec.powderId ? '— no published line for this bullet + powder yet —' : '— pick bullet and powder first —') : '— choose (' + list.length + ') —';
  return '<option value="">' + (list.length && mode === 'pub' ? '— choose (' + list.length + ') —' : list.length ? none : (mode === 'pub' ? none : '— none saved for this powder —')) + '</option>' + (cur ? [cur] : []).concat(list).map(o => '<option value="' + esc(o.id) + '" ' + (o.id === v ? 'selected' : '') + '>' + esc((mode === 'pub' ? '' : (lineBullet(o) ? title('bullets', lineBullet(o)) : fmtQ('mass_gr', o.bulletWeight, 0)) + ' · ') + linePowderName(o) + ' · ' + refRange(o) + (o.verify ? ' · VERIFY' : '') + ' · ' + String(o.source || '').split(',')[0]) + '</option>').join('');
}
function fieldHTML(s, f, r) {
  if (f.t === 'h') return '<div class="fsec">' + esc(f.l) + '</div>';
  const v = r[f.k], id = 'f_' + f.k, unit = f.q ? unitOf(f.q) : (f.unit || '');
  const lab = '<span>' + esc(f.l) + (f.req ? ' *' : '') + (unit ? '<em>' + esc(unit) + '</em>' : '') + '</span>';
  if (f.t === 'bool') return '<label class="cb"><input type="checkbox" id="' + id + '" name="' + f.k + '" ' + (v ? 'checked' : '') + '> ' + esc(f.l) + '</label>';
  if (f.t === 'area') return '<label class="f">' + lab + '<textarea id="' + id + '" name="' + f.k + '">' + esc(v) + '</textarea></label>';
  if (f.t === 'select') return '<label class="f">' + lab + '<select id="' + id + '" name="' + f.k + '">' + f.opts.map(o => '<option ' + (v === o ? 'selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label>';
  if (f.t === 'ref' && f.ref === 'refloads') {
    return '<label class="f">' + lab + '<select id="' + id + '" name="' + f.k + '" data-refpick="1">' + refOptionsHTML(r, v, f.k === 'refLoadId' ? 'pub' : 'bracket') + '</select></label>';
  }
  if (f.t === 'ref') {
    const opts = D[f.ref].filter(x => !x.archived || x.id === v).sort((a, b) => title(f.ref, a).localeCompare(title(f.ref, b)));
    return '<label class="f">' + lab + '<select id="' + id + '" name="' + f.k + '"><option value="">— none —</option>' + opts.map(o => '<option value="' + esc(o.id) + '" ' + (o.id === v ? 'selected' : '') + '>' + esc(title(f.ref, o)) + '</option>').join('') + '</select></label>';
  }
  if (f.t === 'num' || f.t === 'int') {
    const val = f.q ? inputVal(f.q, v, f.dp) : (v ?? '');
    return '<label class="f">' + lab + '<input id="' + id + '" name="' + f.k + '" type="text" inputmode="decimal" autocomplete="off" value="' + esc(val) + '"></label>';
  }
  if (f.t === 'date') return '<label class="f">' + lab + '<input id="' + id + '" name="' + f.k + '" type="date" value="' + esc(v) + '"></label>';
  return '<label class="f">' + lab + '<input id="' + id + '" name="' + f.k + '" type="text" autocomplete="off" value="' + esc(v) + '"></label>';
}
function openForm(s, id, dupFrom) {
  const keys = new Set(SCHEMA[s].fields.map(f => f.k));
  const base = dupFrom ? JSON.parse(JSON.stringify(dupFrom)) : id ? byId(s, id) : Object.fromEntries(Object.entries({ status: 'test', kind: 'rifle', paramStatus: 'none', formFn: 'unknown', refType: 'published for this bullet', savePubLine: true }).filter(([k]) => keys.has(k)));
  if (!id && !dupFrom && s === 'cartridges') base.mapStd = 'SAAMI';
  S.edit = { s, id: id || null, rec: base };
  const fs = SCHEMA[s].fields;
  let body = '';
  // pair short numeric fields into two columns
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i], g = fs[i + 1];
    if ((f.t === 'num' || f.t === 'int') && g && (g.t === 'num' || g.t === 'int')) { body += '<div class="two">' + fieldHTML(s, f, base) + fieldHTML(s, g, base) + '</div>'; i++; }
    else body += fieldHTML(s, f, base);
  }
  const head = '<div class="bar"><h2>' + (id ? 'Edit ' : 'New ') + esc(SCHEMA[s].one) + '</h2><button class="ghost" data-act="close">Cancel</button><button class="pri" data-act="save">Save</button></div>';
  const pre = s === 'recipes' ? safetyBanner() + '<div id="liveWarn"></div>' : s === 'powders' ? '<div class="banner amber small">Model parameters entered here must be labelled with their source and status. Starter or estimated values are never measured data.</div>' : '';
  const foot = '<div class="row" style="margin-top:16px">' + (id ? '<button data-act="dup">Duplicate</button><button data-act="archive">' + (base.archived ? 'Unarchive' : 'Archive') + '</button><button class="danger" data-act="delete">Delete</button>' : '') + '<span style="flex:1"></span><button class="pri" data-act="save">Save</button></div>';
  const extra = s === 'bullets' && id ? '<div class="fsec">Published data for this bullet</div><p class="muted small" style="margin-top:0">Start and max charges from your own current manual, one line per cartridge + powder. Recipes using this bullet fill from these. Save any bullet changes above first.</p>' +
    '<div class="card" style="padding:4px 12px">' + (linesForBullet(id).map(l => '<div class="item"><div><div class="t">' + esc(lineCartName(l) + ' · ' + linePowderName(l)) + (l.verify ? ' <span class="tag test">verify</span>' : '') + '</div><div class="s">' + esc(refRange(l) + (l.coal ? ' · COAL ' + fmtQ('len_in', l.coal) : '') + ' · ' + (l.source || '')) + '</div></div><button data-act="edit" data-s="refloads" data-id="' + esc(l.id) + '">Edit</button></div>').join('') || '<p class="muted small">None yet.</p>') + '</div>' +
    '<div class="row"><button class="pri" data-act="refNew" data-bullet="' + esc(id) + '">+ Add published data</button></div>' : '';
  const docExtra = (s === 'cartridges' || s === 'firearms') && id ? docsHTML(s, base) : '';
  const burnExtra = s === 'powders' && (base.name || id) ? burnCardHTML(base) : '';
  const fitExtra = s === 'firearms' && id ? firearmFitsHTML(byId('firearms', id)) : '';
  const brExtra = s === 'brass' && id && typeof brassCardHTML === 'function' ? brassCardHTML(byId('brass', id)) : '';
  const fitPre = s === 'fits' ? '<div class="banner amber small">Measure the lands with the bullet you will load: each ogive reaches the rifling at a different CBTO. Jam = bullet pushed into the lands; touch = it just meets them. Re-measure every few hundred rounds as the throat wears.</div>' : '';
  openSheet(head + pre + fitPre + burnExtra + '<form id="frm" novalidate>' + body + '</form>' + extra + docExtra + fitExtra + brExtra + foot);
  if (s === 'recipes') liveRecipeWarn();
}
/* --- Attached drawings (v0.17): SAAMI/CIP sheets on cartridges, reamer prints on firearms --- */
const isLink = v => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim());
const docsFor = (s, id) => D.photos.filter(p => p.kind === 'doc' && p.ownerStore === s && p.ownerId === id).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
function docLinkHTML(s, r) {
  const k = s === 'cartridges' ? 'specLink' : 'reamerLink', pg = s === 'cartridges' ? r.specPage : r.reamerPage, v = r[k];
  if (!v) return '';
  return '<p class="small linkline" style="margin:4px 0">' + (isLink(v) ? '<a href="' + esc(v.trim()) + '" target="_blank" rel="noopener" style="color:var(--blue)">Open ' + (s === 'cartridges' ? 'spec sheet' : 'reamer print') + '</a>' : esc(v)) + (pg ? ' · ' + esc(pg) : '') + (isLink(v) ? '<br><span class="muted">' + esc(v.trim()) + '</span>' : '') + '</p>';
}
function docThumbs(s, id) {
  return docsFor(s, id).map(p => '<button class="doc" data-act="docOpen" data-id="' + esc(p.id) + '">' + (photoSrc(p.id) ? '<img alt="" src="' + photoSrc(p.id) + '">' : '') + '<span>' + esc(p.caption || 'Drawing') + '</span></button>').join('');
}
function docsHTML(s, r) {
  const th = docThumbs(s, r.id);
  return '<div class="fsec">' + (s === 'cartridges' ? 'Spec sheet — attached' : 'Reamer print & chamber drawings — attached') + '</div>' + docLinkHTML(s, r) +
    '<p class="muted small" style="margin-top:0">Attach a photo or screenshot of the drawing page so it opens at the bench without signal. Images only; keep the full PDF as the link above.</p>' +
    (th ? '<div class="docs">' + th + '</div>' : '') + '<div class="row"><button data-act="docAdd" data-s="' + s + '" data-id="' + esc(r.id) + '">+ Attach image</button></div>';
}
// Drawings need fine lines legible: larger than target photos, same size cap per record
async function docCompress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url); let max = 2400, data = '', w = 0, h = 0;
    for (let tries = 0; tries < 8; tries++) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); w = Math.round(img.naturalWidth * k); h = Math.round(img.naturalHeight * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      let q = 0.85; do { data = cv.toDataURL('image/jpeg', q); q -= 0.1; } while (data.length > 230000 && q > 0.45);
      if (data.length <= 230000) break; max *= 0.85;
    }
    return { data, w, h };
  } finally { URL.revokeObjectURL(url); }
}
let DOCZ = 1;
function openDoc(pid) {
  const p = byId('photos', pid); if (!p) return; const owner = byId(p.ownerStore, p.ownerId);
  openSheet('<div class="bar"><h2>' + esc(p.caption || 'Drawing') + '</h2><button class="ghost" data-act="docBack" data-s="' + esc(p.ownerStore) + '" data-id="' + esc(p.ownerId) + '">Back</button></div>' +
    '<p class="muted small" style="margin-top:0">' + esc(owner ? title(p.ownerStore, owner) : '') + (p.w ? ' · ' + p.w + ' × ' + p.h + ' px' : '') + '</p>' +
    '<div class="row" style="margin-bottom:8px"><button data-act="docZoom" data-v="0.8">−</button><button data-act="docZoom" data-v="1.25">+</button><button data-act="docZoom" data-v="0">Fit</button></div>' +
    '<div class="docview" id="docView"><img id="docImg" alt="' + esc(p.caption || 'Drawing') + '" src="' + photoSrc(p.id) + '"></div>' +
    '<label class="f" style="margin-top:12px"><span>Caption</span><input id="docCap" type="text" value="' + esc(p.caption || '') + '"></label>' +
    '<div class="row"><button class="pri" data-act="docCapSave" data-id="' + esc(p.id) + '">Save caption</button><span style="flex:1"></span><button class="danger" data-act="docDel" data-id="' + esc(p.id) + '">Delete image</button></div>');
  DOCZ = 0; docZoom();
}
function docZoom() { const v = $('#docView'), im = $('#docImg'); if (!v || !im) return; const p = Math.max(0.25, DOCZ); if (!DOCZ) { im.style.width = '100%'; } else im.style.width = Math.round(p * 100) + '%'; }
function firearmFitsHTML(fa) {
  const fs = D.fits.filter(f => f.firearmId === fa.id).sort((a, b) => title('fits', a).localeCompare(title('fits', b)));
  return '<div class="fsec">Fit records — lands and magazine, one per bullet</div><p class="muted small" style="margin-top:0">Seating plans, session cards and recipes use these to show each round\'s jump to the lands, its COAL, and whether it fits the magazine. Save any firearm changes above first.</p>' +
    '<div class="card" style="padding:4px 12px">' + (fs.map(f => { const st = fitStale(fa, { rounds: f.rounds }); return '<div class="item"><div><div class="t">' + esc(refName('bullets', f.bulletId) || '?') + (f.archived ? ' <span class="tag retired">archived</span>' : '') + (st ? ' <span class="tag test">' + st + ' rds since measured</span>' : '') + '</div><div class="s">' + esc(subtitle('fits', f)) + '</div></div><button data-act="edit" data-s="fits" data-id="' + esc(f.id) + '">Edit</button></div>'; }).join('') || '<p class="muted small">None yet.</p>') +
    (fa.jamCBTO != null ? '<p class="small" style="color:var(--amber)">Older single jam entry on this firearm: CBTO ' + esc(fmtQ('len_in', fa.jamCBTO)) + (fa.jamBulletId ? ' (' + esc(refName('bullets', fa.jamBulletId)) + ')' : '') + '. Still used as a fallback, flagged; add a fit record to replace it.</p>' : '') + '</div>' +
    '<div class="row"><button class="pri" data-act="fitNew" data-fa="' + esc(fa.id) + '">+ Add fit record</button></div>';
}
function collect() {
  const { s, rec } = S.edit; const out = { ...rec }; const errs = [];
  SCHEMA[s].fields.forEach(f => {
    if (f.t === 'h') return;
    const el = document.getElementById('f_' + f.k); if (!el) return;
    if (f.t === 'bool') { out[f.k] = el.checked; return; }
    const raw = el.value.trim();
    if (f.t === 'num' || f.t === 'int') {
      if (raw === '') { out[f.k] = null; }
      else if (isNaN(+raw.replace(',', '.'))) { errs.push(f.l + ' must be a number'); }
      else { const n = +raw.replace(',', '.'); out[f.k] = f.q ? toSI(f.q, n) : f.t === 'int' ? Math.round(n) : n; if (n < 0) errs.push(f.l + ' cannot be negative'); }
    } else out[f.k] = raw === '' ? null : raw;
    if (f.req && (out[f.k] == null || out[f.k] === '')) errs.push(f.l + ' is required');
  });
  return { out, errs };
}
function liveRecipeWarn() {
  const box = document.getElementById('liveWarn'); if (!box || !S.edit) return;
  const { out } = collect(); box.innerHTML = recipeChecks(out).filter(c => c[0] === 'red').map(c => '<div class="banner red small">' + esc(c[1]) + '</div>').join('');
}
async function saveForm() {
  const { s, id } = S.edit; const { out, errs } = collect();
  if (errs.length) { toast(errs[0]); return; }
  if (!out.id) out.id = uid();
  if (s === 'recipes') {
    const cart = byId('cartridges', out.cartridgeId), bul = byId('bullets', out.bulletId);
    out.seatDepth = seatingDepth(cart && cart.trimLen, bul && bul.length, out.coal);
    const ref = effRef(out);
    if (chargeStatus(out.charge, ref.start, ref.max) === 'over') {
      const v = await ask('Charge above maximum', 'Your charge (' + esc(fmtQ('mass_gr', out.charge, 1)) + ') is above the ' + (ref.kind === 'bracketing' ? 'bracketing' : 'published') + ' maximum you entered (' + esc(fmtQ('mass_gr', ref.max, 1)) + '). Save it anyway as a record?', [{ l: 'Go back', v: 'no', cls: 'pri' }, { l: 'Save as entered', v: 'yes', cls: 'danger' }]);
      if (v !== 'yes') { openForm(s, id, out); return; }
    }
  }
  if (s === 'recipes') {
    const want = out.savePubLine; delete out.savePubLine;
    if (want && out.refType !== 'bracketing (nearest bullet weights)' && out.bulletId && out.powderId && out.cartridgeId && out.pubMax != null) {
      const dupe = D.refloads.find(r => r.bulletId === out.bulletId && r.powderId === out.powderId && r.cartridgeId === out.cartridgeId && Math.abs((r.max ?? 0) - out.pubMax) < 1e-9 && Math.abs((r.start ?? 0) - (out.pubStart ?? 0)) < 1e-9);
      if (dupe) out.refLoadId = dupe.id;
      else { const line = { id: uid(), bulletId: out.bulletId, cartridgeId: out.cartridgeId, powderId: out.powderId, start: out.pubStart ?? null, max: out.pubMax, maxVel: out.pubVel ?? null, coal: out.pubCOAL ?? null, source: out.pubSource || 'Entered from recipe ' + out.name, verify: false }; await put('refloads', line, true); out.refLoadId = line.id; }
    }
  }
  if (s === 'fits') {
    if (out.touchCBTO != null && out.jamCBTO != null && out.touchCBTO > out.jamCBTO + 1e-9) { toast('Touch CBTO should be shorter than (or equal to) jam CBTO — check the numbers'); return; }
    if ((out.dummyCBTO == null) !== (out.dummyCOAL == null)) { toast('Enter both the dummy round CBTO and its COAL, or neither'); return; }
    if (out.dummyCBTO != null && out.dummyCOAL <= out.dummyCBTO) { toast('Dummy COAL must be longer than its CBTO'); return; }
  }
  await put(s, out); closeSheet(); toast('Saved'); render();
  if (s === 'fits' && out.firearmId) { openForm('firearms', out.firearmId); return; }
  if (s === 'recipes') openRecipe(out.id);
  if (s === 'refloads' && out.bulletId) openForm('bullets', out.bulletId);
}
function openRecipe(id) {
  const r = byId('recipes', id); if (!r) return;
  const cart = byId('cartridges', r.cartridgeId), bul = byId('bullets', r.bulletId);
  const seat = seatingDepth(cart && cart.trimLen, bul && bul.length, r.coal);
  const checks = recipeChecks(r);
  const ref = effRef(r), cs = chargeStatus(r.charge, ref.start, ref.max), lp = ladderPoints(r.id), rSess = D.sessions.filter(x => x.recipeId === r.id && !x.archived).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const chargeCol = cs === 'over' || cs === 'bad' ? 'var(--red)' : cs === 'below' ? 'var(--amber)' : 'var(--ink)';
  const row = (k, v) => v ? '<tr><td class="muted">' + esc(k) + '</td><td>' + esc(v) + '</td></tr>' : '';
  openSheet('<div class="bar"><h2>' + esc(r.name) + '</h2><button class="ghost" data-act="close">Close</button><button class="pri" data-act="edit" data-s="recipes" data-id="' + esc(r.id) + '">Edit</button></div>' +
    '<div class="row" style="margin-bottom:10px"><span class="tag ' + esc(r.status || 'test') + '">' + esc(r.status || 'test') + '</span>' + (r.archived ? '<span class="tag retired">archived</span>' : '') + '<span class="muted small">' + esc(refName('cartridges', r.cartridgeId)) + (r.firearmId ? ' · ' + esc(refName('firearms', r.firearmId)) : '') + '</span></div>' +
    safetyBanner() +
    '<div class="card"><div class="muted small">Your charge</div><div class="big" style="color:' + chargeCol + '">' + (r.charge != null ? esc(fmtQ('mass_gr', r.charge, 1)) : '—') + '</div><div class="small">' + esc(refName('powders', r.powderId) || 'No powder selected') + '</div>' +
    (ref.kind === 'bracketing' ?
      '<div class="banner amber small"><b>No published data for this bullet — bracketing data.</b> Ceiling = the lower maximum.</div><div class="scroll"><table><thead><tr><th>Bracketing bullet</th><th class="n">Start</th><th class="n">Max</th></tr></thead><tbody>' +
      [[r.brLoLabel || 'Lighter', r.brLoStart, r.brLoMax], [r.brHiLabel || 'Heavier', r.brHiStart, r.brHiMax]].map(x => '<tr><td>' + esc(x[0]) + '</td><td class="n">' + esc(fmtQ('mass_gr', x[1], 1) || '—') + '</td><td class="n">' + esc(fmtQ('mass_gr', x[2], 1) || '—') + '</td></tr>').join('') + '</tbody></table></div><p class="small muted">Source: ' + esc(r.pubSource || '—') + '</p>'
      : '<div class="cmp"><div><small>Published start</small><b>' + (r.pubStart != null ? esc(fmtQ('mass_gr', r.pubStart, 1)) : '—') + '</b></div><div><small>Published max</small><b>' + (r.pubMax != null ? esc(fmtQ('mass_gr', r.pubMax, 1)) : '—') + '</b></div><div><small>Source</small><b style="font-size:16px;white-space:normal">' + esc(r.pubSource || '—') + '</b></div></div>') +
    (ref.max == null ? '<div class="banner red"><b>No published data entered.</b></div>' : '') + '</div>' +
    invRecipeCard(r) +
    ('<div class="card"><h3>Pressure</h3><div class="cmp"><div><small>Cartridge MAP</small><b>' + (cart && cart.map ? esc(fmtQ('press', cart.map)) : '—') + '</b></div><div><small>90% of MAP</small><b>' + (cart && cart.map ? esc(fmtQ('press', cart.map * 0.9)) : '—') + '</b></div></div><p class="muted small">This edition has no pressure model. Load from your published data and watch for pressure signs.</p></div>') +
    (checks.length ? '<div class="card"><h3>Checks</h3>' + checks.map(c => '<div class="banner ' + c[0] + ' small">' + esc(c[1]) + '</div>').join('') + '</div>' : '') +
    (lp.length ? ladderCard(lp, 'Load development — all sessions') : '') +
    '<div class="card"><h3>Sessions</h3>' + (rSess.map(sessionItem).join('') || '<p class="muted">No test sessions for this recipe yet.</p>') + '<div class="row" style="margin-top:8px"><button class="pri" data-act="sNew" data-recipe="' + esc(r.id) + '">+ New session</button></div></div>' +
    '<div class="card"><h3>Components &amp; dimensions</h3><table>' +
    row('Bullet', refName('bullets', r.bulletId)) + row('Primer', refName('primers', r.primerId)) + row('Brass', refName('brass', r.brassId)) +
    row('COAL', r.coal ? fmtQ('len_in', r.coal) : '') + row('CBTO', r.cbto ? fmtQ('len_in', r.cbto) : '') +
    (fa => { if (!fa || (r.cbto == null && r.coal == null)) return ''; const o = fitCheck(fa, r.bulletId, r.cbto, r.coal); return row('Fit', fitLine(o) + (o.fit && o.fit.other ? ' (jam measured with a different bullet)' : '')); })(byId('firearms', r.firearmId)) +
    row('Lands & magazine', fitSummary(byId('firearms', r.firearmId), r.bulletId)) +
    ((cart && (cart.specLink || docsFor('cartridges', cart.id).length)) || (r.firearmId && (fa => fa && (fa.reamerLink || docsFor('firearms', fa.id).length))(byId('firearms', r.firearmId))) ? '<tr><td class="muted">Drawings</td><td>' + (cart ? docLinkHTML('cartridges', cart) + (docThumbs('cartridges', cart.id) ? '<div class="docs">' + docThumbs('cartridges', cart.id) + '</div>' : '') : '') + ((fa => fa ? docLinkHTML('firearms', fa) + (docThumbs('firearms', fa.id) ? '<div class="docs">' + docThumbs('firearms', fa.id) + '</div>' : '') : '')(byId('firearms', r.firearmId))) + '</td></tr>' : '') +
    row('Seating depth', seat != null ? fmtQf('len_in', seat) + ' (trim length + bullet length − COAL)' : '') +
    (() => { const d = densityFor(r); return d.total != null ? row('Load density', pct(d.total) + ' of case' + (d.net != null ? ' · about ' + pct(d.net) + ' of the space left after the seated bullet' : '') + ' (bulk density ' + d.bulk.v + ' g/l from ' + d.bulk.src + '; capacity from ' + d.capSrc + ')' + (d.missing.length ? ' — add ' + d.missing.join(', ') + ' for the full figure' : '')) : r.charge != null ? row('Load density', 'needs ' + d.missing.join(' and ')) : ''; })() +
    row('Published COAL', r.pubCOAL ? fmtQ('len_in', r.pubCOAL) : '') + row('Published velocity', r.pubVel ? fmtQ('vel', r.pubVel) : '') +
    row('Notes', r.notes) + '</table></div>' +
    '<div class="card"><h3>Box label</h3><pre class="lbl" id="lblText">' + esc(labelText(r)) + '</pre><div class="row"><button class="pri" data-act="labelFile" data-id="' + esc(r.id) + '">Save printable label</button><button data-act="labelCopy">Copy label text</button></div></div>' +
    '<div class="card"><h3>Groups</h3>' + (D.groups.filter(g => g.recipeId === r.id).sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(groupItem).join('') || '<p class="muted">No groups measured for this recipe yet.</p>') + '<div class="row" style="margin-top:8px"><button data-act="gNew" data-recipe="' + esc(r.id) + '">+ Measure a group</button></div></div>' +
    '<div class="row"><button data-act="dupRecipe" data-id="' + esc(r.id) + '">Duplicate recipe</button></div>');
  if (lp.length) drawLadders(lp);
}

