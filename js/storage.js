// Grainwise — Section 4: storage (Claude db / IndexedDB)
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 4 — STORAGE
   Backend 'cloud'  : the Claude page database (synced across your
                      devices; only the artifact owner can read/write).
   Backend 'local'  : IndexedDB, used when this file is opened on its
                      own outside Claude.
   Backend 'memory' : nothing available — loudly warned.
   Every call is wrapped in try/catch. Writes update the in-memory
   cache first, then persist.
   ================================================================= */
let BK = 'connecting', cdb = null, idb = null, storageOK = true, syncState = 'loading';
function openDB() {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('benchloader', 2); // internal name kept from before the Grainwise rename: changing it would hide existing data
      rq.onupgradeneeded = () => { const d = rq.result; STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); }); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
      rq.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
}
function tx(db, store, mode, fn) {
  return new Promise((res, rej) => {
    try {
      const t = db.transaction(store, mode); const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    } catch (e) { rej(e); }
  });
}
function storageFail(e) {
  console.error('Storage error', e);
  const code = e && e.code;
  if (code === 'quota_exceeded') toast('Database is full: ' + (e.message || '') + ' — export, then delete old records');
  else if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled') { storageOK = false; toast('Synced storage lost — export a backup now'); }
  else { storageOK = false; toast('Storage error — export a backup now'); }
}
async function withRetry(fn) {
  try { return await fn(); }
  catch (e) { if (e && e.code === 'unavailable') { await new Promise(r => setTimeout(r, 400 + Math.random() * 800)); return await fn(); } throw e; }
}
async function initStorage() {
  let inClaude = false;
  try { inClaude = !!(window.claude && typeof window.claude.use === 'function'); } catch (e) { inClaude = false; }
  if (inClaude) { try { cdb = await window.claude.use('db'); } catch (e) { cdb = null; } }
  if (cdb) { BK = 'cloud'; subscribeAll(); return; }
  try { idb = await openDB(); } catch (e) { idb = null; }
  if (idb) {
    BK = 'local';
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    for (const s of STORES) { try { D[s] = (await tx(idb, s, 'readonly', st => st.getAll())) || []; } catch (e) { storageFail(e); D[s] = []; } }
    syncState = 'ok';
    if (!getMeta('seeded')) { await addStarter(); await setMeta('seeded', nowISO()); }
  } else { BK = 'memory'; storageOK = false; syncState = 'ok'; }
}
// Cloud: one live subscription per collection, opened once at boot.
const loadedStores = new Set(); let syncTimer = null;
function subscribeAll() {
  syncTimer = setTimeout(() => { if (loadedStores.size < STORES.length) { syncState = 'slow'; refresh(); } }, 10000);
  STORES.forEach(s => {
    try {
      cdb.collection(s).onSnapshot(snap => {
        D[s] = snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
        if (!snap.metadata.fromCache) loadedStores.add(s);
        if (loadedStores.size === STORES.length) { clearTimeout(syncTimer); syncState = 'ok'; }
        if (s === 'meta') { const u = getMeta('units'); if (u === 'imp' || u === 'met') UNITS = u; }
        refresh();
      }, err => { clearTimeout(syncTimer); syncState = 'error'; storageFail(err); refresh(); });
    } catch (e) { syncState = 'error'; storageFail(e); }
  });
}
async function persist(store, rec) {
  if (BK === 'cloud') await withRetry(() => cdb.collection(store).doc(rec.id).set(JSON.parse(JSON.stringify(rec))));
  else if (BK === 'local') await tx(idb, store, 'readwrite', st => st.put(rec));
}
async function unpersist(store, id) {
  if (BK === 'cloud') await withRetry(() => cdb.collection(store).doc(id).delete());
  else if (BK === 'local') await tx(idb, store, 'readwrite', st => st.delete(id));
}
async function put(store, rec, quiet, keepTime) {
  if (!keepTime || !rec.updated) rec.updated = nowISO(); if (!rec.created) rec.created = rec.updated;
  const i = D[store].findIndex(r => r.id === rec.id); if (i >= 0) D[store][i] = rec; else D[store].push(rec);
  try { await persist(store, rec); } catch (e) { storageFail(e); }
  if (!quiet && store !== 'meta') await setMeta('lastChange', nowISO());
}
async function del(store, id) {
  D[store] = D[store].filter(r => r.id !== id);
  try { await unpersist(store, id); } catch (e) { storageFail(e); }
  if (store !== 'meta') await setMeta('lastChange', nowISO());
}
async function clearStore(store) {
  const ids = D[store].map(r => r.id); D[store] = [];
  for (const id of ids) { try { await unpersist(store, id); } catch (e) { storageFail(e); } }
}
const getMeta = k => { const r = D.meta.find(m => m.id === k); return r ? r.value : null; };
async function setMeta(k, value) {
  const rec = { id: k, value }; const i = D.meta.findIndex(m => m.id === k); if (i >= 0) D.meta[i] = rec; else D.meta.push(rec);
  try { await persist('meta', rec); } catch (e) { storageFail(e); }
}
const needsBackup = () => { const c = getMeta('lastChange'), b = getMeta('lastBackup'); return !!c && (!b || c > b); };
// Local browser data left over from v0.1 (cloud mode only): count + copy in
let localLeft = 0;
// v0.1 auto-seeded starter cartridges/powders with created === updated; skip those so they don't duplicate
const isUserRecord = (s, r) => !(s === 'cartridges' || s === 'powders') || r.updated !== r.created;
async function checkLocalLeftovers() {
  try {
    if (typeof indexedDB === 'undefined') return;
    const ldb = await openDB(); if (!ldb) return; let n = 0;
    for (const s of DATA_STORES) { try { const a = (await tx(ldb, s, 'readonly', st => st.getAll())) || []; n += a.filter(r => isUserRecord(s, r)).length; } catch (e) {} }
    localLeft = n; ldb.close(); if (n) refresh();
  } catch (e) { localLeft = 0; }
}
async function copyLocalIn() {
  const ldb = await openDB(); if (!ldb) { toast('No local data found'); return; }
  let n = 0;
  for (const s of DATA_STORES) {
    let a = []; try { a = (await tx(ldb, s, 'readonly', st => st.getAll())) || []; } catch (e) {}
    for (const r of a) { if (isUserRecord(s, r) && !byId(s, r.id)) { await put(s, r, true, true); n++; } }
  }
  ldb.close(); localLeft = 0; await setMeta('lastChange', nowISO()); toast('Copied ' + n + ' records into synced storage'); render();
}

/* Starter data — names and specs for convenience only.
   Cartridge dimensions/MAP: approximate, UNVERIFIED — check SAAMI Z299 /
   CIP and measure your own brass. Powders: product NAMES ONLY (no
   model parameters); where Vihtavuori publishes bulk density and energy
   content, those are stored as manufacturer-published values. */
const START_CARTS = [
  ['6mm Creedmoor', 'rifle', 52.0, .237, .243, 1.920, 1.910, 2.800, 62000],
  ['6.5 Creedmoor', 'rifle', 52.5, .256, .264, 1.920, 1.910, 2.825, 62000],
  ['300 PRC', 'rifle', 95.0, .300, .308, 2.580, 2.570, 3.700, 65000],
  ['.308 Winchester', 'rifle', 56.0, .300, .308, 2.015, 2.005, 2.810, 62000],
  ['.223 Remington', 'rifle', 31.0, .219, .224, 1.760, 1.750, 2.260, 55000],
  ['9mm Luger', 'pistol', 13.0, .346, .355, .754, .744, 1.169, 35000],
  ['.45 Auto (ACP)', 'pistol', 25.0, .442, .451, .898, .888, 1.275, 21000],
  ['10mm Auto', 'pistol', 17.5, .393, .400, .992, .982, 1.260, 37500]
];
const XT = 'Hodgdon Extreme series (marketed by Hodgdon as temperature-stable).';
const EN = 'IMR Enduron series.';
const N1 = 'Vihtavuori N100 series — single-base rifle powder.';
const N3 = 'Vihtavuori N300 series — handgun/shotgun powder.';
const N5 = 'Vihtavuori N500 series — double-base (nitroglycerin) high-energy rifle powder.';
// [maker, name, use, note, bulk density g/l, energy content J/g]
const START_POWDERS = [
  ...[['H4198', XT], ['H322', XT], ['Benchmark', XT], ['H335'], ['BL-C(2)'], ['H4895', XT], ['Varget', XT], ['CFE 223'], ['CFE BLK'], ['H380'], ['H414'],
     ['LEVERevolution'], ['Superformance'], ['H4350', XT], ['H4831', XT], ['H4831SC', XT], ['Hybrid 100V'], ['H1000', XT], ['Retumbo', XT], ['H50BMG', XT], ['US 869']]
     .map(x => ['Hodgdon', x[0], 'rifle', x[1]]),
  ...[['Titegroup'], ['Clays'], ['International'], ['Universal'], ['HP-38'], ['CFE Pistol'], ['HS-6'], ['Longshot'], ['Lil\'Gun'], ['H110']].map(x => ['Hodgdon', x[0], 'pistol', x[1]]),
  ...[['IMR 4198'], ['IMR 4227'], ['IMR 3031'], ['IMR 4064'], ['IMR 4895'], ['IMR 4320'], ['IMR 8208 XBR'], ['IMR 4007 SSC'], ['IMR 4350'], ['IMR 4831'], ['IMR 7828'], ['IMR 7828 SSC'], ['IMR 8133'],
     ['IMR 4166', EN], ['IMR 4451', EN], ['IMR 4955', EN], ['IMR 7977', EN]].map(x => ['IMR', x[0], 'rifle', x[1]]),
  ...[['IMR Trail Boss'], ['IMR Target'], ['IMR Red'], ['IMR Green'], ['IMR Unequal'], ['IMR Blue'], ['IMR 700-X'], ['IMR PB'], ['IMR 800-X'], ['IMR SR 7625'], ['IMR SR 4756']].map(x => ['IMR', x[0], 'pistol', x[1]]),
  ...[['748'], ['760'], ['StaBALL 6.5'], ['StaBALL HD'], ['StaBALL Match']].map(x => ['Winchester', x[0], 'rifle', x[1]]),
  ...[['231'], ['244'], ['WSF'], ['AutoComp'], ['Super-Target'], ['296']].map(x => ['Winchester', x[0], 'pistol', x[1]]),
  ...['N110', 'N120', 'N130', 'N133', 'N135', 'N140', 'N150', 'N160', 'N165', 'N170', '24N41', '20N29'].map(n => ['Vihtavuori', n, 'rifle', N1]),
  ...[['N530', 930, 3950], ['N540', 940, 4000], ['N550', 940, 3900], ['N555', 900, 3700], ['N560', 960, 4000], ['N565', 960, 4000], ['N568', 907, 3850], ['N570', 960, 4000]].map(x => ['Vihtavuori', x[0], 'rifle', N5, x[1], x[2]]),
  ...[['N310', 560, 4100], ['N320', 550, 4100], ['N32C', 420, 3050], ['N330', 620, 4100], ['N340', 620, 4100], ['N350', 660, 4100], ['3N37', 720, 4100], ['3N38', 730, 4000], ['N105', 730, 3950]].map(x => ['Vihtavuori', x[0], 'pistol', N3, x[1], x[2]])
];
const slugId = (pre, s) => pre + '-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function starterRecords() {
  const t = '2026-11-27T00:00:00.000Z';
  const carts = START_CARTS.map(c => ({ id: slugId('st-c', c[0]), name: c[0], kind: c[1], caseCap: toSI('cap', c[2], 'imp'), boreDia: toSI('len_in', c[3], 'imp'), grooveDia: toSI('len_in', c[4], 'imp'),
    maxCaseLen: toSI('len_in', c[5], 'imp'), trimLen: toSI('len_in', c[6], 'imp'), maxCOAL: toSI('len_in', c[7], 'imp'), map: toSI('press', c[8], 'imp'), mapStd: 'SAAMI', verified: false,
    source: 'Starter value — approximate, UNVERIFIED. Check SAAMI Z299 drawings; case capacity varies by brand of brass.', created: t, updated: t }));
  const pw = START_POWDERS.map(p => {
    const r = { id: slugId('st-p', p[0] + ' ' + p[1]), maker: p[0], name: p[1], kind: p[2], paramStatus: 'none', formFn: 'unknown',
      notes: [p[3], 'Starter name only — no model parameters yet (Phase 4). Confirm the powder is current before buying.'].filter(Boolean).join(' '), created: t, updated: t };
    if (p[4]) { r.bulkDensity = p[4]; r.mfrEnergy = p[5] * 1000; r.mfrSource = 'Vihtavuori published series data (vihtavuori.com), retrieved 2026-11-27'; }
    return r;
  });
  return { cartridges: carts, powders: pw };
}
async function addStarter() {
  const st = starterRecords(); let n = 0;
  for (const s of ['cartridges', 'powders']) for (const r of st[s]) { if (!byId(s, r.id)) { await put(s, r, true, true); n++; } }
  return n;
}

