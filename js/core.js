// Grainwise — Sections 1-3: utilities, units, data model
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 1 — UTILITIES
   ================================================================= */
const APP = { name: 'Grainwise', version: '0.25.1', schema: 1, build: 'public' }; // build: 'public' (all) or 'public' (no pressure model; set by tools/build_public.py)
const SAFETY = 'Model estimate. Not load data. Start from published manufacturer data and work up.';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const nowISO = () => new Date().toISOString();
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }; // local date, not UTC
const csvCell = v => { if (v == null) return ''; const s = String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const fmtDate = iso => { if (!iso) return 'never'; try { return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;

let toastTimer = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600); }

/* =================================================================
   SECTION 2 — UNITS (store SI, convert at display)
   Factors: NIST SP 811. 1 gr = 64.79891 mg exactly. 1 in = 25.4 mm.
   Case capacity "gr H2O" = volume of that mass of water taken at
   1.000 g/cm3 (the usual handloading convention): 1 gr H2O = 0.06479891 cm3.
   ================================================================= */
const GR = 6.479891e-5, IN = 0.0254, FT = 0.3048, PSI = 6894.757293168, INHG = 3386.389, LB = 0.45359237, GRH2O = 6.479891e-8;
const Q = {
  mass_gr: { imp: { u: 'gr', f: GR, dp: 1 }, met: { u: 'g', f: 1e-3, dp: 3 } },
  mass_lb: { imp: { u: 'lb', f: LB, dp: 2 }, met: { u: 'kg', f: 1, dp: 3 } },
  len_in:  { imp: { u: 'in', f: IN, dp: 3 }, met: { u: 'mm', f: 1e-3, dp: 2 } },
  len_bbl: { imp: { u: 'in', f: IN, dp: 1 }, met: { u: 'mm', f: 1e-3, dp: 0 } },
  twist:   { imp: { u: 'in/turn', f: IN, dp: 1 }, met: { u: 'mm/turn', f: 1e-3, dp: 0 } },
  vel:     { imp: { u: 'fps', f: FT, dp: 1 }, met: { u: 'm/s', f: 1, dp: 2 } },
  range:   { imp: { u: 'yd', f: 0.9144, dp: 0 }, met: { u: 'm', f: 1, dp: 0 } },
  alt:     { imp: { u: 'ft', f: FT, dp: 0 }, met: { u: 'm', f: 1, dp: 0 } },
  wind:    { imp: { u: 'mph', f: 0.44704, dp: 1 }, met: { u: 'm/s', f: 1, dp: 1 } },
  press:   { imp: { u: 'psi', f: PSI, dp: 0 }, met: { u: 'bar', f: 1e5, dp: 0 } },
  baro:    { imp: { u: 'inHg', f: INHG, dp: 2 }, met: { u: 'hPa', f: 100, dp: 1 } },
  cap:     { imp: { u: 'gr H₂O', f: GRH2O, dp: 1 }, met: { u: 'cm³', f: 1e-6, dp: 3 } },
  energy:  { imp: { u: 'ft·lb', f: 1.3558179483, dp: 0 }, met: { u: 'J', f: 1, dp: 0 } },
  drop:    { imp: { u: 'in', f: IN, dp: 1 }, met: { u: 'cm', f: 0.01, dp: 1 } },
  temp:    { imp: { u: '°F', dp: 0 }, met: { u: '°C', dp: 1 } }
};
let UNITS = 'imp';
function toSI(q, v, sys = UNITS) {
  v = num(v); if (v == null) return null;
  if (q === 'temp') return sys === 'imp' ? (v - 32) * 5 / 9 + 273.15 : v + 273.15;
  return v * Q[q][sys].f;
}
function fromSI(q, si, sys = UNITS) {
  if (si == null || isNaN(si)) return null;
  if (q === 'temp') return sys === 'imp' ? (si - 273.15) * 9 / 5 + 32 : si - 273.15;
  return si / Q[q][sys].f;
}
const unitOf = (q, sys = UNITS) => Q[q][sys].u;
// dp = decimals always shown; maxDp = extra decimals kept when the value has them (no rounding away what you entered)
function fmtN(v, dp, maxDp) { if (v == null || isNaN(v)) return ''; return Number(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: Math.max(dp, maxDp ?? dp) }); }
// dp override applies to imperial display only; metric uses its own precision
function fmtQ(q, si, dp) { const v = fromSI(q, si); if (v == null) return ''; const d = UNITS === 'imp' && dp != null ? dp : Q[q][UNITS].dp; return fmtN(v, d, Math.min(d + 2, 5)) + ' ' + unitOf(q); }
// Fixed precision for computed results (group sizes, seating depth)
function fmtQf(q, si, dp) { const v = fromSI(q, si); if (v == null) return ''; const d = UNITS === 'imp' && dp != null ? dp : Q[q][UNITS].dp; return fmtN(v, d, d) + ' ' + unitOf(q); }
function inputVal(q, si, dp) { const v = fromSI(q, si); if (v == null) return ''; return String(Number(v.toFixed((UNITS === 'imp' && dp != null ? dp : Q[q][UNITS].dp) + 3))); }

/* =================================================================
   SECTION 3 — DATA MODEL
   Field types: text, num (q = SI quantity, or unit = fixed label),
   int, select, ref (link by id), bool, date, area, h (section head).
   ================================================================= */
const SCHEMA = {
  cartridges: { label: 'Cartridges', one: 'cartridge', fields: [
    { k: 'name', l: 'Name', t: 'text', req: 1 },
    { k: 'kind', l: 'Type', t: 'select', opts: ['rifle', 'pistol'] },
    { k: 'caseCap', l: 'Case capacity (water, full case)', t: 'num', q: 'cap', dp: 2 },
    { k: 'boreDia', l: 'Bore diameter', t: 'num', q: 'len_in' },
    { k: 'grooveDia', l: 'Groove diameter', t: 'num', q: 'len_in' },
    { k: 'maxCaseLen', l: 'Max case length', t: 'num', q: 'len_in' },
    { k: 'trimLen', l: 'Trim-to length', t: 'num', q: 'len_in' },
    { k: 'maxCOAL', l: 'Max COAL', t: 'num', q: 'len_in' },
    { k: 'map', l: 'Max average pressure (MAP)', t: 'num', q: 'press' },
    { k: 'mapStd', l: 'MAP standard', t: 'select', opts: ['SAAMI', 'CIP', 'Other'] },
    { k: 'verified', l: 'I verified these specs against published SAAMI/CIP data', t: 'bool' },
    { k: 'source', l: 'Source of specs', t: 'text' },
    { t: 'h', l: 'Spec sheet — SAAMI / CIP drawing' },
    { k: 'specLink', l: 'Link (saami.org PDF, Google Drive…)', t: 'text' },
    { k: 'specPage', l: 'Page / drawing no.', t: 'text' },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  firearms: { label: 'Firearms', one: 'firearm', fields: [
    { k: 'name', l: 'Name', t: 'text', req: 1 },
    { k: 'kind', l: 'Type', t: 'select', opts: ['rifle', 'pistol'] },
    { k: 'cartridgeId', l: 'Cartridge', t: 'ref', ref: 'cartridges', req: 1 },
    { k: 'barrelLen', l: 'Barrel length', t: 'num', q: 'len_bbl' },
    { k: 'twist', l: 'Twist (one turn in)', t: 'num', q: 'twist' },
    { k: 'roundCount', l: 'Round count', t: 'int' },
    { k: 'chamberNotes', l: 'Chamber / freebore notes', t: 'area' },
    { k: 'scopeUnit', l: 'Scope reticle / turrets', t: 'select', opts: ['MIL', 'MOA'] },
    { t: 'h', l: 'Scope & zero (dope card)' },
    { k: 'sightHeight', l: 'Sight height (bore centre to scope centre)', t: 'num', q: 'len_in' },
    { k: 'zeroRange', l: 'Zero range', t: 'num', q: 'range' },
    { k: 'twistDir', l: 'Rifling twist direction', t: 'select', opts: ['right', 'left'] },
    { k: 'zeroDate', l: 'Zeroed on', t: 'date' },
    { k: 'zeroTemp', l: 'Air temperature when zeroed', t: 'num', q: 'temp' },
    { k: 'zeroPowderTemp', l: 'Powder temperature when zeroed', t: 'num', q: 'temp' },
    { k: 'zeroBaro', l: 'Station pressure when zeroed', t: 'num', q: 'baro' },
    { k: 'zeroRH', l: 'Humidity when zeroed', t: 'num', unit: '%' },
    { t: 'h', l: 'Magazine' },
    { k: 'magCOAL', l: 'Longest COAL that fits and feeds', t: 'num', q: 'len_in' },
    { k: 'magNotes', l: 'Magazine (make / model)', t: 'text' },
    { t: 'h', l: 'Chamber — reamer print' },
    { k: 'reamerLink', l: 'Link (reamer maker or Google Drive PDF)', t: 'text' },
    { k: 'reamerPage', l: 'Reamer / print no.', t: 'text' },
    // Lands (jam) now live in fit records, one per firearm + bullet (v0.16). Old jam* fields on a
    // firearm are still read as a fallback, but no longer edited here.
    { k: 'notes', l: 'Notes', t: 'area' }] },
  bullets: { label: 'Bullets', one: 'bullet', fields: [
    { k: 'maker', l: 'Maker', t: 'text', req: 1 },
    { k: 'model', l: 'Model', t: 'text', req: 1 },
    { k: 'weight', l: 'Weight', t: 'num', q: 'mass_gr', req: 1 },
    { k: 'diameter', l: 'Diameter', t: 'num', q: 'len_in' },
    { k: 'length', l: 'Length', t: 'num', q: 'len_in' },
    { k: 'bearing', l: 'Bearing surface', t: 'num', q: 'len_in' },
    { k: 'bcG1', l: 'BC (G1)', t: 'num', unit: '', dp: 3 },
    { k: 'bcG7', l: 'BC (G7)', t: 'num', unit: '', dp: 3 },
    { t: 'h', l: 'Inventory & cost' },
    { k: 'onHand', l: 'On hand', t: 'int' }, { k: 'lowAt', l: 'Warn when at or below', t: 'int' },
    { k: 'price', l: 'Price paid (incl. tax, shipping, hazmat)', t: 'num', unit: '$', dp: 2 }, { k: 'priceQty', l: 'For how many bullets', t: 'int' },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  powders: { label: 'Powders', one: 'powder', fields: [
    { k: 'maker', l: 'Maker', t: 'text' },
    { k: 'name', l: 'Name', t: 'text', req: 1 },
    { k: 'lot', l: 'Lot number', t: 'text' },
    { k: 'kind', l: 'Use', t: 'select', opts: ['rifle', 'pistol', 'both'] },
    { t: 'h', l: 'Inventory & cost' },
    { k: 'onHand', l: 'On hand', t: 'num', q: 'mass_lb' }, { k: 'lowAt', l: 'Warn when at or below', t: 'num', q: 'mass_lb' },
    { k: 'price', l: 'Price paid (incl. tax, shipping, hazmat)', t: 'num', unit: '$', dp: 2 }, { k: 'priceQty', l: 'Container size', t: 'num', q: 'mass_lb' },
    { t: 'h', l: 'Manufacturer published data' },
    { k: 'bulkDensity', l: 'Bulk density', t: 'num', unit: 'kg/m³ (= g/l)' },
    { k: 'mfrEnergy', l: 'Energy content (heat of explosion)', t: 'num', unit: 'J/kg' },
    { k: 'mfrSource', l: 'Source of published data', t: 'text' },
    { t: 'h', l: 'Model parameters — used by the pressure engine (Phase 4)' },
    { k: 'paramStatus', l: 'Parameter status', t: 'select', opts: ['none', 'unvalidated estimate', 'calibrated to my rifle', 'measured'] },
    { k: 'paramSource', l: 'Source of parameters', t: 'text' },
    { k: 'force', l: 'Propellant force (impetus)', t: 'num', unit: 'J/kg' },
    { k: 'covolume', l: 'Covolume', t: 'num', unit: 'm³/kg' },
    { k: 'gamma', l: 'Ratio of specific heats γ', t: 'num', unit: '' },
    { k: 'flameT', l: 'Flame temperature', t: 'num', unit: 'K' },
    { k: 'density', l: 'Solid density', t: 'num', unit: 'kg/m³' },
    { k: 'beta', l: 'Burn-rate coefficient β', t: 'num', unit: 'm/s/Pa^α' },
    { k: 'alpha', l: 'Pressure exponent α', t: 'num', unit: '' },
    { k: 'formFn', l: 'Grain form', t: 'select', opts: ['unknown', 'single-perf', 'seven-perf', 'ball', 'flake'] },
    { k: 'tempSens', l: 'Burn-rate temperature coefficient', t: 'num', unit: '%/K' },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  primers: { label: 'Primers', one: 'primer', fields: [
    { k: 'maker', l: 'Maker', t: 'text', req: 1 },
    { k: 'model', l: 'Model', t: 'text' },
    { k: 'type', l: 'Type', t: 'select', opts: ['Small Rifle', 'Small Rifle Magnum', 'Large Rifle', 'Large Rifle Magnum', 'Small Pistol', 'Small Pistol Magnum', 'Large Pistol', 'Large Pistol Magnum'] },
    { k: 'lot', l: 'Lot', t: 'text' },
    { t: 'h', l: 'Inventory & cost' },
    { k: 'onHand', l: 'On hand', t: 'int' }, { k: 'lowAt', l: 'Warn when at or below', t: 'int' },
    { k: 'price', l: 'Price paid (incl. tax, shipping, hazmat)', t: 'num', unit: '$', dp: 2 }, { k: 'priceQty', l: 'For how many primers', t: 'int' },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  brass: { label: 'Brass lots', one: 'brass lot', fields: [
    { k: 'headstamp', l: 'Headstamp / maker', t: 'text', req: 1 },
    { k: 'cartridgeId', l: 'Cartridge', t: 'ref', ref: 'cartridges', req: 1 },
    { k: 'count', l: 'Case count', t: 'int' },
    { k: 'caseCap', l: 'Measured case capacity (avg)', t: 'num', q: 'cap', dp: 2 },
    { k: 'firings', l: 'Firing the lot is on (cases being shot for the Nth time)', t: 'int' },
    { k: 'lowReady', l: 'Warn when ready or loaded cases at or below', t: 'int' },
    { k: 'lastTrim', l: 'Last trimmed', t: 'date' },
    { k: 'lastAnneal', l: 'Last annealed', t: 'date' },
    { k: 'price', l: 'Price paid for the lot (incl. tax, shipping)', t: 'num', unit: '$', dp: 2 }, { k: 'priceQty', l: 'Cases bought', t: 'int' },
    { k: 'reloads', l: 'Expected loadings per case (default 5)', t: 'int' },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  recipes: { label: 'Load recipes', one: 'recipe', fields: [
    { k: 'name', l: 'Recipe name', t: 'text', req: 1 },
    { k: 'status', l: 'Status', t: 'select', opts: ['test', 'approved', 'retired'] },
    { k: 'firearmId', l: 'Firearm', t: 'ref', ref: 'firearms' },
    { k: 'cartridgeId', l: 'Cartridge', t: 'ref', ref: 'cartridges', req: 1 },
    { k: 'bulletId', l: 'Bullet', t: 'ref', ref: 'bullets' },
    { k: 'powderId', l: 'Powder (lot)', t: 'ref', ref: 'powders' },
    { k: 'charge', l: 'Charge', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'primerId', l: 'Primer', t: 'ref', ref: 'primers' },
    { k: 'brassId', l: 'Brass lot', t: 'ref', ref: 'brass' },
    { k: 'coal', l: 'COAL', t: 'num', q: 'len_in' },
    { k: 'cbto', l: 'CBTO', t: 'num', q: 'len_in' },
    { t: 'h', l: 'Published data — copy from your manual' },
    { k: 'refType', l: 'Reference data type', t: 'select', opts: ['published for this bullet', 'bracketing (nearest bullet weights)'] },
    { k: 'refLoadId', l: 'Published data saved for this bullet', t: 'ref', ref: 'refloads' },
    { k: 'pubSource', l: 'Manual / source (edition, page)', t: 'text' },
    { k: 'pubStart', l: 'Published starting charge', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'pubMax', l: 'Published maximum charge', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'pubCOAL', l: 'Published test COAL', t: 'num', q: 'len_in' },
    { k: 'pubVel', l: 'Published velocity at max', t: 'num', q: 'vel' },
    { k: 'savePubLine', l: 'Also save this as published data for the bullet, to reuse in other recipes', t: 'bool' },
    { t: 'h', l: 'Bracketing data — only if this exact bullet has none' },
    { k: 'brLoRefId', l: 'Fill lighter bullet from saved published data', t: 'ref', ref: 'refloads' },
    { k: 'brLoLabel', l: 'Lighter bullet (e.g. 208 gr ELD-M)', t: 'text' },
    { k: 'brLoStart', l: 'Lighter: start', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'brLoMax', l: 'Lighter: max', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'brHiRefId', l: 'Fill heavier bullet from saved published data', t: 'ref', ref: 'refloads' },
    { k: 'brHiLabel', l: 'Heavier bullet (e.g. 212 gr ELD-X)', t: 'text' },
    { k: 'brHiStart', l: 'Heavier: start', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'brHiMax', l: 'Heavier: max', t: 'num', q: 'mass_gr', dp: 1 },
    { k: 'notes', l: 'Notes', t: 'area' }] },
  sessions: { label: 'Test sessions', one: 'session', hidden: true, fields: [
    { k: 'date', l: 'Date', t: 'date' }, { k: 'location', l: 'Location', t: 'text' }, { k: 'recipeId', l: 'Recipe', t: 'ref', ref: 'recipes' }, { k: 'firearmId', l: 'Firearm', t: 'ref', ref: 'firearms' },
    { k: 'powderId', l: 'Powder', t: 'ref', ref: 'powders' }, { k: 'bulletId', l: 'Bullet', t: 'ref', ref: 'bullets' },
    { k: 'airTemp', l: 'Air temperature', t: 'num', q: 'temp' }, { k: 'powderTemp', l: 'Powder temperature (start)', t: 'num', q: 'temp' }, { k: 'powderTempEnd', l: 'Powder temperature (end)', t: 'num', q: 'temp' }, { k: 'baro', l: 'Station pressure', t: 'num', q: 'baro' },
    { k: 'testType', l: 'Test type', t: 'text' }, { k: 'humidity', l: 'Humidity', t: 'num', unit: '%' }, { k: 'baroType', l: 'Pressure type', t: 'text' }, { k: 'altitude', l: 'Altitude', t: 'num', q: 'alt' },
    { k: 'windSpeed', l: 'Wind speed', t: 'num', q: 'wind' }, { k: 'windFrom', l: 'Wind from (o\'clock)', t: 'text' }, { k: 'notes', l: 'Notes', t: 'area' }] },
  groups: { label: 'Groups', one: 'group', hidden: true, fields: [
    { k: 'date', l: 'Date', t: 'date' }, { k: 'recipeId', l: 'Recipe', t: 'ref', ref: 'recipes' }, { k: 'distance', l: 'Distance', t: 'num', q: 'range' },
    { k: 'shots', l: 'Shots', t: 'int' }, { k: 'ctc', l: 'Centre-to-centre', t: 'num', q: 'len_in' }, { k: 'e2e', l: 'Edge-to-edge', t: 'num', q: 'len_in' },
    { k: 'moa', l: 'Size', t: 'num', unit: 'MOA', dp: 2 }, { k: 'mil', l: 'Size', t: 'num', unit: 'MIL', dp: 2 }, { k: 'mr', l: 'Mean radius', t: 'num', q: 'len_in' },
    { k: 'ev', l: 'Vertical spread', t: 'num', q: 'len_in' }, { k: 'eh', l: 'Horizontal spread', t: 'num', q: 'len_in' }, { k: 'bulletDia', l: 'Bullet diameter', t: 'num', q: 'len_in' },
    { k: 'method', l: 'Scale method', t: 'text' }, { k: 'notes', l: 'Notes', t: 'area' }] },
  // Photos: target photos for groups, and (v0.17) attached drawings: { ownerStore, ownerId, caption, kind: 'doc' }
  photos: { label: 'Photos', one: 'photo', hidden: true, noCsv: true, fields: [] },
  refloads: { label: 'Published data', one: 'published data line', hidden: true, fields: [
    { k: 'bulletId', l: 'Bullet', t: 'ref', ref: 'bullets', req: 1 },
    { k: 'cartridgeId', l: 'Cartridge', t: 'ref', ref: 'cartridges', req: 1 },
    { k: 'powderId', l: 'Powder', t: 'ref', ref: 'powders', req: 1 },
    { k: 'start', l: 'Starting charge', t: 'num', q: 'mass_gr', dp: 1 }, { k: 'startVel', l: 'Starting velocity', t: 'num', q: 'vel', dp: 0 },
    { k: 'max', l: 'Maximum charge', t: 'num', q: 'mass_gr', dp: 1, req: 1 }, { k: 'maxVel', l: 'Maximum velocity', t: 'num', q: 'vel', dp: 0 },
    { k: 'coal', l: 'Test COAL', t: 'num', q: 'len_in' }, { k: 'flag', l: 'Max load flag (C = compressed, F = case full)', t: 'select', opts: ['', 'C', 'F'] },
    { k: 'source', l: 'Source (manual, edition, page)', t: 'text', req: 1 },
    { t: 'h', l: 'Test conditions (optional)' },
    { k: 'barrel', l: 'Test barrel', t: 'num', q: 'len_bbl' }, { k: 'twist', l: 'Twist (one turn in)', t: 'num', q: 'twist' },
    { k: 'primer', l: 'Primer', t: 'text' }, { k: 'caseMaker', l: 'Case', t: 'text' },
    { k: 'verify', l: 'Not yet checked against the printed manual', t: 'bool' }, { k: 'notes', l: 'Notes', t: 'area' }] },
  // Fit record: how one bullet fits one rifle. Lands differ by bullet ogive, and move forward as the throat wears.
  fits: { label: 'Fit records', one: 'fit record', hidden: true, fields: [
    { k: 'firearmId', l: 'Firearm', t: 'ref', ref: 'firearms', req: 1 },
    { k: 'bulletId', l: 'Bullet', t: 'ref', ref: 'bullets', req: 1 },
    { t: 'h', l: 'Lands — measured with this bullet' },
    { k: 'jamCBTO', l: 'Jam CBTO', t: 'num', q: 'len_in', req: 1 },
    { k: 'touchCBTO', l: 'Touch CBTO (optional)', t: 'num', q: 'len_in' },
    { k: 'date', l: 'Measured on', t: 'date' },
    { k: 'rounds', l: 'Barrel round count when measured', t: 'int' },
    { t: 'h', l: 'Dummy round — converts CBTO to COAL' },
    { k: 'dummyCBTO', l: 'Dummy round CBTO', t: 'num', q: 'len_in' },
    { k: 'dummyCOAL', l: 'Dummy round COAL', t: 'num', q: 'len_in' },
    { k: 'notes', l: 'Notes (gauge, method)', t: 'area' }] }
};
const DATA_STORES = Object.keys(SCHEMA);
const STORES = [...DATA_STORES, 'meta'];
const LIB = ['cartridges', 'firearms', 'bullets', 'powders', 'primers', 'brass'];

const D = {}; STORES.forEach(s => D[s] = []);
const byId = (s, id) => id ? D[s].find(r => r.id === id) : null;
const refName = (s, id) => { const r = byId(s, id); return r ? title(s, r) : ''; };
function title(s, r) {
  switch (s) {
    case 'bullets': return [r.maker, r.model, r.weight != null ? fmtQ('mass_gr', r.weight, 0) : ''].filter(Boolean).join(' ');
    case 'powders': return [r.maker, r.name].filter(Boolean).join(' ') + (r.lot ? ' · lot ' + r.lot : '');
    case 'primers': return [r.maker, r.model, r.type ? '(' + r.type + ')' : ''].filter(Boolean).join(' ') + (r.lot ? ' · lot ' + r.lot : '');
    case 'brass': return (r.headstamp || 'Brass') + ' — ' + (refName('cartridges', r.cartridgeId) || '?');
    case 'sessions': return (r.date || '') + ' ' + refName('recipes', r.recipeId);
    case 'groups': return 'group ' + (r.date || '') + (r.ctc != null ? ' (' + fmtQf('len_in', r.ctc) + ')' : '');
    case 'photos': return 'photo';
    case 'refloads': return refTitle(r);
    case 'fits': return [refName('firearms', r.firearmId) || '?', refName('bullets', r.bulletId) || '?'].join(' · ');
    default: return r.name || '(unnamed)';
  }
}
function subtitle(s, r) {
  const p = [];
  if (s === 'cartridges') { if (r.map) p.push('MAP ' + fmtQ('press', r.map) + (r.mapStd ? ' ' + r.mapStd : '')); if (r.caseCap) p.push(fmtQ('cap', r.caseCap)); }
  if (s === 'firearms') { p.push(refName('cartridges', r.cartridgeId)); if (r.barrelLen) p.push(fmtQ('len_bbl', r.barrelLen) + ' bbl'); if (r.twist) p.push('1:' + fmtN(fromSI('twist', r.twist), Q.twist[UNITS].dp)); if (r.roundCount) p.push(r.roundCount + ' rds'); }
  if (s === 'bullets') { const nl = linesForBullet(r.id).length; if (nl) p.push(nl + ' published line' + (nl === 1 ? '' : 's')); if (r.diameter) p.push(fmtQ('len_in', r.diameter)); if (r.bcG1) p.push('G1 ' + r.bcG1); if (r.bcG7) p.push('G7 ' + r.bcG7); }
  if (s === 'powders') { const br = typeof burnRankOf === 'function' ? burnRankOf(r) : null; if (br) p.push('burn #' + br); if (r.kind) p.push(r.kind); p.push('model params: ' + (r.paramStatus || 'none')); }
  if (s === 'primers') { if (r.type) p.push(r.type); }
  if (s === 'refloads') { p.push(refRange(r)); p.push(r.source || ''); if (r.verify) p.push('VERIFY'); }
  if (s === 'fits') { if (r.jamCBTO != null) p.push('jam CBTO ' + fmtQ('len_in', r.jamCBTO)); if (r.touchCBTO != null) p.push('touch ' + fmtQ('len_in', r.touchCBTO)); const o = fitOffset(r); if (o != null) p.push('COAL = CBTO + ' + fmtQf('len_in', o)); if (r.date) p.push(r.date); if (r.rounds != null) p.push('at ' + r.rounds + ' rds'); }
  if (s === 'brass') { if (r.count != null) p.push(r.count + ' cases'); if (r.firings != null) p.push(r.firings + '× fired'); if (r.caseCap) p.push(fmtQ('cap', r.caseCap, 2)); }
  return p.filter(Boolean).join(' · ');
}
// Which records point at a given record (to block unsafe deletes)
function referencesTo(store, id) {
  const hits = [];
  DATA_STORES.forEach(s => SCHEMA[s].fields.forEach(f => { if (f.t === 'ref' && f.ref === store) D[s].forEach(r => { if (r[f.k] === id) hits.push(SCHEMA[s].one + ': ' + title(s, r)); }); }));
  return hits;
}

