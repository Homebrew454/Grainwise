// Grainwise — Help screen, first-launch safety screen, and the "?" links on each tab.
// Loaded by index.html as a classic script; all files share one global scope.

/* ---------- safety warning and disclaimer (project doc grainwise-readme-safety-and-disclaimer.md) ---------- */
const SAFETY_VER = 1; // raise when the wording changes materially, so everyone sees it again
const SAFETY_HTML =
  '<h3>⚠️ Safety warning</h3>' +
  '<p><b>Handloading ammunition is dangerous.</b> Mistakes in components, charge weights, seating depth, case prep or procedure can destroy a firearm and cause serious injury or death to you and anyone nearby.</p><ul>' +
  '<li><b>Grainwise is a record-keeping and analysis tool. It is not load data.</b> Nothing it displays is a recommendation to load or fire any combination of components.</li>' +
  '<li><b>Always use current published data</b> from the component manufacturers. Start at the published starting charge, work up in small steps, and stop at the first sign of excess pressure.</li>' +
  '<li><b>Calculations, charts, statistics and estimates can be wrong.</b> Input errors, software bugs, or differences between your rifle and components and the published test conditions can all cause errors.</li>' +
  '<li><b>The app does not verify data entered by you or anyone else</b>, including any published data you type in.</li>' +
  '<li><b>Never exceed published maximums.</b> Your firearm, lots and conditions may produce higher pressure than published data shows.</li>' +
  '<li>You are solely responsible for the ammunition you make and fire, and for following all applicable laws.</li></ul>' +
  '<h3>Disclaimer of warranty and limitation of liability</h3>' +
  '<p class="small">THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING PERSONAL INJURY, DEATH OR PROPERTY DAMAGE, WHETHER IN CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE, ITS OUTPUT, OR ANY AMMUNITION ASSEMBLED OR FIRED BY ANY USER. BY USING GRAINWISE YOU ACCEPT THESE TERMS. IF YOU DO NOT AGREE, DO NOT USE IT.</p>' +
  '<p class="muted small"><i>Product and company names mentioned are trademarks of their respective owners. Grainwise is not affiliated with or endorsed by any firearm, ammunition or component manufacturer.</i></p>';

function safetyAccepted() { const a = getMeta('safetyAccepted'); return !!(a && a.v >= SAFETY_VER); }
// Full-screen gate shown before the app can be used, until accepted on this device/account
function safetyGate() {
  if (safetyAccepted() || $('#gate')) return;
  const g = document.createElement('div'); g.id = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-label', 'Safety warning');
  g.innerHTML = '<div class="gin"><h2>Before you start</h2>' + SAFETY_HTML +
    '<label class="cb" style="margin:14px 0"><input type="checkbox" id="gateOk"> <b>I understand and accept</b> the safety warning and the disclaimer above.</label>' +
    '<button class="pri" id="gateGo" disabled style="width:100%">Continue to Grainwise</button>' +
    '<p class="muted small" style="margin-top:10px">You can read this again any time under Help → Safety and disclaimer.</p></div>';
  document.body.appendChild(g); document.body.classList.add('gated');
  $('#gateOk').addEventListener('change', e => { $('#gateGo').disabled = !e.target.checked; });
  $('#gateGo').addEventListener('click', async () => {
    try { await setMeta('safetyAccepted', { v: SAFETY_VER, at: nowISO() }); } catch (e) { console.error(e); }
    g.remove(); document.body.classList.remove('gated'); render();
  });
}

/* ---------- Help ---------- */
// [id, title, html]. Keep it practical: what each screen is for and the steps that aren't obvious.
const HELP = [
  ['start', 'Getting started', `
<p>Grainwise keeps your handloading records in one place: components, load recipes, range sessions, groups, brass and inventory, plus drop and wind cards for the field.</p>
<ol>
<li><b>Components:</b> add your rifle, then the bullet, powder (with lot number), primer and brass lot you load with. The starter cartridges are marked <i>unverified</i>: check them against the SAAMI/CIP drawing before relying on them.</li>
<li><b>Published data:</b> on the bullet's page, enter the start and max charges (and velocities) from your manual for each powder. Grainwise uses these to warn you and to keep test plans inside published limits.</li>
<li><b>Recipe:</b> combine rifle, components, charge and seating depth into a load recipe.</li>
<li><b>Session:</b> at the range, log each string of shots against the recipe, with conditions, velocities, groups and any pressure signs.</li>
<li><b>Back up</b> after every session (see Backup and data). Your records live in this browser.</li>
</ol>
<p><b>Units:</b> the Imperial / Metric switch at the top changes every screen. Values are stored the same way either way, so you can switch freely.</p>
<p><b>Back button:</b> closes the page or form you have open and returns to the tab underneath. If a form has unsaved changes, the first Back warns you; press Back again to discard them.</p>`],
  ['dashboard', 'Dashboard', `
<p>Your starting point. The four number tiles open their screens (test loads and approved loads open Recipes filtered to that status). The quick buttons start a session, measure a group, open your drop card or the range checklist.</p>
<p><b>Next up</b> shows a session that still has planned shots to fire (tap Continue), or your most recent test load (tap Start a session). Below that: active test loads, recent sessions and groups, brass status, low inventory, and recipes that still need published data.</p>`],
  ['components', 'Components', `
<p>One list per type: firearms, cartridges, bullets, powders, primers and brass lots. Use the chips to switch type, the search box to find a record, and <b>Duplicate</b> to start a similar one. <b>Archive</b> hides a record without losing the history that uses it; delete only works once nothing refers to it.</p>
<ul>
<li><b>Firearm:</b> barrel length, twist, sight height and zero range (used by the Dope tab). <b>Fit records</b> store, per bullet, the CBTO where the bullet touches the lands (jam/touch) and a dummy round's CBTO and COAL. From those, Grainwise works out COAL and jump for any CBTO you load, and warns when you're close to the lands or too long for the magazine.</li>
<li><b>Cartridge:</b> case capacity, trim length, max COAL and MAP. You can attach the SAAMI/CIP drawing or your reamer print as a picture.</li>
<li><b>Bullet:</b> weight, length, diameter and G1/G7 BC, plus <b>Published data for this bullet</b>: one line per cartridge and powder from your manual.</li>
<li><b>Powder:</b> keep one record per lot. Each shows its rank on Hodgdon's relative burn-rate chart (a rough ordering only).</li>
<li><b>Brass lot:</b> see Brass.</li>
</ul>`],
  ['recipes', 'Load recipes', `
<p>A recipe is one load: rifle, bullet, powder, primer, brass lot, charge and seating depth (CBTO and/or COAL), with a status of <b>test</b>, <b>approved</b> or <b>retired</b>.</p>
<ul>
<li>The recipe shows the <b>published start and max</b> next to your charge. If there's no published line for this exact bullet, it can use <b>bracketing</b> data from the nearest bullet weights and takes the lower max. A red <i>No published data entered</i> warning means you haven't entered any yet.</li>
<li>Warnings flag a charge above max, a charge at or above one where you logged pressure signs, and loads close to the lands or too long for the magazine.</li>
<li><b>Load density</b> shows how full the case is. <b>Cost per round</b> comes from what you paid (Inventory).</li>
<li><b>Load a batch:</b> enter how many rounds you loaded and tap Log &amp; deduct to take powder, bullets and primers off inventory (Undo is there if you make a mistake).</li>
<li><b>Box label</b> prints the recipe, date, lot and charge.</li>
</ul>`],
  ['sessions', 'Sessions and load development', `
<p>A session is one range trip with one rifle. Each <b>card</b> is a string of shots at one charge and seating depth.</p>
<ul>
<li><b>Test type:</b> General, Charge ladder, OCW, Seating depth or Group test. The plan (start, step, count, shots each) creates the cards for you. Ladder and OCW plans <b>leave out any charge above the published max</b> and any charge at or above one where you logged pressure signs.</li>
<li><b>Entering velocities:</b> type each speed and press Enter. <b>No reading</b> records a round the chronograph missed (it keeps its shot number but is left out of the statistics). Tap a shot to exclude it.</li>
<li><b>Paste in firing order:</b> paste every speed from the day in the order fired (x = miss), then choose <b>round-robin</b> (one shot per card in turn, as in an OCW) or <b>consecutive</b> (all of card 1, then card 2…).</li>
<li><b>Chronograph file:</b> import the Athlon Rangecraft .xlsx export or a CSV. Set how many <b>foulers</b> to skip first, then share the shots out round-robin or consecutive. You see a preview before anything is saved.</li>
<li><b>Pressure signs:</b> tick "Pressure signs observed" on a card and choose what you saw (ejector swipe, heavy bolt lift, flattened or cratered primer, expanded primer pocket, case head expansion). That charge is marked <b>STOP</b>, and later plans and recipes warn at or above it. Signs always override anything a calculation says.</li>
<li><b>Results:</b> the session page lists every speed for each card (with shot numbers), then the average, ES, SD and a 90 % range for the true SD (small samples are uncertain: 5 shots can't pin SD down well). Charts show velocity against charge with flat spots, and every shot in firing order. Seating and group tests show group size per card with the best highlighted.</li>
<li><b>Labels and targets:</b> from a session, print box labels for each card and targets filled in with each card's details.</li>
<li><b>Inventory:</b> the session can deduct the rounds you fired from inventory, once (it shows what was already deducted).</li>
</ul>`],
  ['groups', 'Groups', `
<p>Measure a group from a photo of the target.</p>
<ol>
<li>Take the photo square to the target, with something of known size in it (a grid square or ruler).</li>
<li><b>Set the scale:</b> tap two points a known distance apart and type the distance, or use the <b>4-corner square</b>, which also corrects for the camera being at an angle.</li>
<li><b>Tap each hole</b> at its centre. Pinch to zoom; drag a mark to adjust it (a magnifier appears); the ring shows the bullet's diameter so you can match it to the hole edge.</li>
</ol>
<p>Results: centre-to-centre, edge-to-edge, mean radius, and vertical and horizontal spread, in inches/mm and MOA/MIL. Link the group to a recipe to keep it with the load.</p>`],
  ['range', 'Range day', `
<p>A packing checklist you can edit and tick off; <b>New trip</b> clears the ticks.</p>
<p><b>Targets:</b> print MIL or MOA aiming targets sized for the distance (100, 200, 300 yd or any 25–600 yd), so the aiming box looks the same in the scope at every distance. Past 100 yd you get one target per sheet. Fill them in from a session to print each card's charge, CBTO and jump on its target. Print at 100 % (actual size) and check the scale bar with a ruler.</p>`],
  ['dope', 'Dope (drop and wind)', `
<ol>
<li>Pick the recipe. <b>Muzzle velocity</b> comes from your latest chronograph average at that charge (adjusted for powder temperature if you enter a sensitivity), or type your own.</li>
<li>Check the rifle's <b>sight height and zero</b>. The zero is saved with the conditions you zeroed in; the card shows how far your 100-yd impact moves on a different day.</li>
<li>Enter today's temperature, pressure (station or sea-level), humidity, wind speed and the clock direction it comes from (3 o'clock = from the right).</li>
</ol>
<p>The card gives elevation and wind in MIL or MOA, with drop, drift, velocity, energy and time of flight; amber rows are near the speed of sound, where predictions are less reliable.</p>
<p><b>MPBR</b> (maximum point-blank range) finds the zero that keeps the bullet within a vital zone you choose, and how far that holds. <b>Truing:</b> after shooting at a known long range, enter the elevation you actually needed; Grainwise fits the muzzle velocity (or BC) so the card matches your rifle.</p>`],
  ['inventory', 'Inventory and cost', `
<p>Powder, primers, bullets and brass on hand. <b>+ Buy</b> adds a purchase (and updates the average cost), <b>Count</b> sets what you actually have after a physical count. Set a low-stock level to get a warning on the dashboard. Loading a batch on a recipe, or deducting a session, takes components off automatically.</p>`],
  ['brass', 'Brass', `
<p>Built for the usual way of working: shoot the whole lot, keep the fired cases in a pile, then prep them all together.</p>
<ul>
<li>A lot shows the <b>firing</b> it's on, the <b>fired pile</b> (rounds from sessions that used the lot) and <b>ready or loaded</b> (cases in the lot minus the pile).</li>
<li><b>Recount</b> sets what's really on your bench: cases in the lot, how many are in the fired pile, and the firing number. Do one when you start tracking.</li>
<li><b>Log a prep cycle</b> when you prep the pile: the steps you did, trim length, cases culled and, if you measured it, the water capacity. It moves the lot to the next firing and empties the pile. Undo is available for the latest one.</li>
<li>Pick the brass lot on each session so its rounds are counted. If you have only one lot for that cartridge, it's assumed.</li>
</ul>`],
  ['data', 'Backup and data', `
<p><b>Your records live in this browser on this device.</b> Clearing browser data, or uninstalling, deletes them. Back up after every session.</p>
<ul>
<li><b>Save or share file:</b> saves one backup file with every record and photo. On a phone it opens the share sheet, so you can send it to Google Drive, iCloud, email and so on.</li>
<li><b>Restore:</b> pick a backup file. <b>Merge</b> adds and updates records; <b>Replace</b> wipes this device first, then restores. Use this to move to a new phone or computer.</li>
<li><b>CSV:</b> export any table, or every shot, to open in a spreadsheet.</li>
<li><b>Install:</b> in your browser's menu choose Install or Add to Home screen. Grainwise then opens like an app and works offline at the range.</li>
<li><b>Self-test</b> (at the bottom of Backup and data, under Developer): runs the built-in checks of the calculations. All should pass.</li>
</ul>`],
  ['safety', 'Safety and disclaimer', null]
];
const HELP_FOR = { dashboard: 'dashboard', recipes: 'recipes', sessions: 'sessions', groups: 'groups', range: 'range', dope: 'dope', inventory: 'inventory', library: 'components', data: 'data' };
let HELP_OPEN = null;
function vHelp() {
  const acc = getMeta('safetyAccepted');
  return '<h2>Help</h2><p class="muted small">Tap a topic. The <b>?</b> on each tab opens its topic here.</p>' +
    HELP.map(([id, t, h]) => '<details class="card help" id="help-' + id + '"' + (HELP_OPEN === id ? ' open' : '') + '><summary><b>' + esc(t) + '</b></summary><div class="hb">' +
      (id === 'safety' ? SAFETY_HTML + (acc ? '<p class="muted small">Accepted ' + esc(fmtDate(acc.at)) + '.</p>' : '') : h) + '</div></details>').join('') +
    '<p class="muted small">Grainwise v' + esc(APP.version) + '</p>';
}
function openHelp(id) {
  HELP_OPEN = id || null;
  if (location.hash !== '#help') location.hash = 'help'; else render();
  setTimeout(() => { const el = id && document.getElementById('help-' + id); if (el) { el.open = true; el.scrollIntoView({ block: 'start' }); } }, 60);
}
// "?" on each tab's heading
function helpMark() {
  const sec = HELP_FOR[S.view], h = $('#main h2'); if (!sec || !h || h.querySelector('.hlp')) return;
  h.insertAdjacentHTML('beforeend', ' <button class="hlp" data-act="help" data-v="' + sec + '" aria-label="Help for this screen">?</button>');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act="help"]'); if (b) { e.preventDefault(); e.stopPropagation(); openHelp(b.dataset.v); } }, true);
