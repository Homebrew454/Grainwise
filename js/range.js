// Grainwise — Range day checklist
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
    RANGE DAY CHECKLIST
    One editable list kept in the meta store (key 'rangeList'), so it is
    synced and included in backups. Tap an item to check it off; "New
    trip" clears the ticks and keeps the list. Items can be added,
    removed and grouped by category.
   ================================================================= */
const RANGE_DEFAULT = [
  ['Rifle', ['Rifle', 'Magazines (loaded count checked)', 'Suppressor', 'Bolt / action tools, Torx and Allen keys', 'Chamber flag', 'Cleaning rod or bore snake (stuck case, obstruction)']],
  ['Ammunition', ['Test ammunition, boxes labelled by charge', 'Printed load / test plan', 'Ammo box kept shaded (powder temperature)', 'Brass bag or catcher']],
  ['Shooting setup', ['Bag rests (front and rear)', 'Bipod', 'Shooting mat', 'Electronic level (charged)', 'Spotting scope']],
  ['Measuring', ['Chronograph (charged)', 'Chrono paired with phone before the first shot (don\'t sync mid-string)', 'Tripod', 'Phone charged + power bank (Grainwise)', 'IR thermometer (powder temperature)', 'Wind meter / weather meter', 'Rangefinder', 'Evidence ruler (group photos)', 'Spare batteries']],
  ['Targets', ['Targets', 'Target backers', 'Tape / stapler and staples', 'Marker (number each group)', 'Paper and pencil']],
  ['Safety and comfort', ['Hearing protection', 'Eye protection', 'First aid / trauma kit', 'Water and snacks', 'Gloves and hand warmers', 'Weather layers', 'Range card / gate key']]
];
const rangeSeed = () => RANGE_DEFAULT.flatMap(([cat, items]) => items.map(t => ({ id: uid(), cat, t, on: false })));
const rangeList = () => getMeta('rangeList') || null;
async function rangeSave(list) { await setMeta('rangeList', list); }

function vRange() {
  const list = rangeList();
  if (!list) return '<h2>Range day</h2>' + tgCard() + '<div class="card"><p>A packing checklist for range trips. It starts with a suggested list you can edit.</p><button class="pri" data-act="rgStart">Start my checklist</button></div>';
  const done = list.filter(x => x.on).length, cats = [...new Set(list.map(x => x.cat))];
  return '<h2>Range day</h2>' + tgCard() +
    '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b>' + done + ' of ' + list.length + ' packed</b><button data-act="rgReset">New trip (clear ticks)</button></div>' +
    '<div style="height:8px;background:var(--line);border-radius:4px;margin-top:10px;overflow:hidden"><div style="height:100%;width:' + (list.length ? Math.round(100 * done / list.length) : 0) + '%;background:var(--brass)"></div></div></div>' +
    cats.map(c => '<div class="card"><h3>' + esc(c) + '</h3>' + list.filter(x => x.cat === c).map(x =>
      '<div class="item rgItem"><label class="cb" style="flex:1;min-height:44px;align-items:center"><input type="checkbox" data-rg="' + esc(x.id) + '"' + (x.on ? ' checked' : '') + '> <span' + (x.on ? ' style="text-decoration:line-through;opacity:.6"' : '') + '>' + esc(x.t) + '</span></label>' +
      (S.rgEdit ? '<button class="ghost" style="flex:none;min-height:36px" data-act="rgDel" data-id="' + esc(x.id) + '">Remove</button>' : '') + '</div>').join('') + '</div>').join('') +
    '<div class="card"><h3>Add an item</h3><div class="cg"><label class="cf"><span>Item</span><input id="rgT" type="text" autocomplete="off"></label><label class="cf"><span>Group</span><select id="rgC">' + cats.map(c => '<option>' + esc(c) + '</option>').join('') + '</select></label></div>' +
    '<div class="row" style="margin-top:8px"><button class="pri" data-act="rgAdd">Add</button><button data-act="rgEditT">' + (S.rgEdit ? 'Done removing' : 'Remove items…') + '</button><button class="ghost" data-act="rgDefaults">Add missing suggested items</button></div></div>';
}
document.addEventListener('change', async e => {
  const cb = e.target.closest && e.target.closest('[data-rg]'); if (!cb) return;
  try {
    const list = (rangeList() || []).map(x => x.id === cb.dataset.rg ? Object.assign({}, x, { on: cb.checked }) : x);
    await rangeSave(list); render();
  } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act^="rg"]'); if (!b) return;
  const a = b.dataset.act;
  try {
    if (a === 'rgStart') { await rangeSave(rangeSeed()); render(); return; }
    if (a === 'rgReset') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to clear all ticks'; return; } await rangeSave((rangeList() || []).map(x => Object.assign({}, x, { on: false }))); toast('Ready for a new trip'); render(); return; }
    if (a === 'rgAdd') { const t = ($('#rgT').value || '').trim(); if (!t) { toast('Type an item first'); return; } await rangeSave((rangeList() || []).concat([{ id: uid(), cat: $('#rgC').value || 'Other', t, on: false }])); render(); return; }
    if (a === 'rgDel') { await rangeSave((rangeList() || []).filter(x => x.id !== b.dataset.id)); render(); return; }
    if (a === 'rgEditT') { S.rgEdit = !S.rgEdit; render(); return; }
    if (a === 'rgDefaults') { const list = rangeList() || [], have = new Set(list.map(x => x.t.toLowerCase())); const add = rangeSeed().filter(x => !have.has(x.t.toLowerCase())); await rangeSave(list.concat(add)); toast(add.length ? 'Added ' + add.length + ' suggested items' : 'You already have every suggested item'); render(); return; }
  } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
});
