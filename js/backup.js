// Grainwise — Section 6: backup and export
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 6 — BACKUP / EXPORT
   ================================================================= */
const APP_NAMES = ['Grainwise', 'Benchloader']; // backups made before the 0.25.0 rename say Benchloader
function buildBackup() {
  const stores = {}; DATA_STORES.forEach(s => stores[s] = D[s]);
  return { app: APP.name, version: APP.version, schema: APP.schema, exported: nowISO(), units: 'SI', stores };
}
function validateBackup(o) {
  if (!o || typeof o !== 'object') return { ok: false, msg: 'Not a JSON object.' };
  if (!APP_NAMES.includes(o.app)) return { ok: false, msg: 'This file is not a Grainwise backup.' };
  if (!o.stores || typeof o.stores !== 'object') return { ok: false, msg: 'Backup has no data stores.' };
  if (o.schema > APP.schema) return { ok: false, msg: 'Backup is from a newer version of Grainwise.' };
  const counts = {};
  for (const s of DATA_STORES) {
    const a = o.stores[s]; if (a == null) { counts[s] = 0; continue; }
    if (!Array.isArray(a) || a.some(r => !r || typeof r.id !== 'string')) return { ok: false, msg: 'Store "' + s + '" is malformed.' };
    counts[s] = a.length;
  }
  return { ok: true, counts };
}
function tableCSV(s) {
  const fs = SCHEMA[s].fields.filter(f => f.t !== 'h'); const head = ['id'], rows = [];
  fs.forEach(f => { if (f.t === 'ref') head.push(f.l, f.k); else head.push(f.l + (f.q ? ' (' + unitOf(f.q) + ')' : f.unit ? ' (' + f.unit + ')' : '')); });
  head.push('archived', 'created', 'updated');
  D[s].forEach(r => {
    const row = [r.id];
    fs.forEach(f => {
      const v = r[f.k];
      if (f.t === 'ref') row.push(refName(f.ref, v), v || '');
      else if (f.q) { const d = fromSI(f.q, v); row.push(d == null ? '' : Number(d.toFixed((UNITS === 'imp' && f.dp != null ? f.dp : Q[f.q][UNITS].dp) + 1))); }
      else if (f.t === 'bool') row.push(v ? 'yes' : 'no');
      else row.push(v ?? '');
    });
    row.push(r.archived ? 'yes' : 'no', r.created || '', r.updated || '');
    rows.push(row);
  });
  return [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
}
// Downloads: Claude artifact capability → plain browser download → copy box
let dlP = null;
try { if (window.claude && typeof window.claude.use === 'function') dlP = window.claude.use('downloads').catch(() => null); } catch (e) { dlP = null; }
async function saveFile(name, text) {
  if (dlP) {
    const dl = await dlP;
    if (dl) {
      try { await dl.save({ filename: name, data: text }); toast('Saved ' + name); return true; }
      catch (e) { if (e && e.code === 'declined') { toast('Save cancelled'); return false; } if (e && e.code === 'rate_limited') { toast('Another save is open — try again'); return false; } }
    }
    showCopy(name, text); return false;
  }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('Downloaded ' + name); return true;
  } catch (e) { showCopy(name, text); return false; }
}
function showCopy(name, text) {
  openSheet('<div class="bar"><h2>Copy ' + esc(name) + '</h2><button data-act="close">Close</button></div><p class="muted">Saving files isn\'t available here. Copy this text and paste it into a file named <b>' + esc(name) + '</b> (Notes, Files, email to yourself).</p><textarea id="copyBox" style="min-height:260px" readonly>' + esc(text) + '</textarea><div class="row" style="margin-top:10px"><button class="pri" data-act="copyBox">Copy to clipboard</button></div>');
}
const backupName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return 'grainwise-backup-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json'; };
async function exportJSON() {
  const ok = await saveFile(backupName(), JSON.stringify(buildBackup(), null, 1));
  if (ok) { await setMeta('lastBackup', nowISO()); render(); }
}
/* Google Drive backup through the viewer's own Google Drive connector.
   Only create_file is declared: the first run makes a "Grainwise
   backups" folder and remembers its id; each backup is a new dated file. */
let mcpP = null;
try { if (window.claude && typeof window.claude.use === 'function') mcpP = window.claude.use('mcp').catch(() => null); } catch (e) { mcpP = null; }
const DRIVE = 'Google Drive';
function driveErr(e) {
  const c = e && e.code;
  if (c === 'server_not_connected' || c === 'server_not_found') return 'Google Drive isn\'t connected. Add it in claude.ai Settings → Connectors, then try again.';
  if (c === 'needs_reauth') return 'Google Drive needs reconnecting. Reconnect it in claude.ai Settings → Connectors.';
  if (c === 'approval_required' || c === 'not_in_manifest' || c === 'consent_required') return 'Grainwise needs your OK to use Google Drive. Tap the button again and choose Allow when Claude asks.';
  if (c === 'selection_required') return 'You have more than one Google Drive connector. Pick one when Claude asks, then try again.';
  if (c === 'blocked_by_policy') return 'Your organization\'s settings block this Google Drive action.';
  if (c === 'server_unavailable' || c === 'upstream_error') return 'Google Drive didn\'t answer. The file may or may not have been saved — check your backups folder in Drive before trying again.';
  return 'Google Drive refused the save' + (e && e.message ? ': ' + String(e.message).slice(0, 160) : '.');
}
const idOf = pl => pl && (pl.id || (pl.file && pl.file.id) || pl.fileId || null);
const linkOf = pl => { const u = pl && (pl.webViewLink || pl.alternateLink || (pl.file && pl.file.webViewLink)); return typeof u === 'string' && u.startsWith('https://') ? u : null; };
async function driveBackup(btn) {
  const mcp = mcpP ? await mcpP : null;
  if (!mcp) { showBackupMsg('red', 'Google Drive backup works when Grainwise is open inside Claude. Use Save or share instead.'); return; }
  // Sent as text: the connector's file-attachment route only takes Office/PDF types, not JSON (found 2026-12-06).
  // Compact JSON (no indents) keeps it small; restore reads either form.
  const full = buildBackup(), name = backupName();
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Saving to Drive…'; }
  const send = async (title, text, folder) => {
    const input = { title, contentMimeType: 'application/json', disableConversionToGoogleType: true, textContent: text };
    if (folder) input.parentId = folder;
    try { return await mcp.callTool(DRIVE, 'create_file', input); }
    catch (e) { // only a missing/deleted folder is worth retrying without it
      if (folder && e && e.code === 'tool_error' && /parent|not ?found|404|file ?id/i.test(String(e.message || ''))) { await setMeta('driveFolderId', null); delete input.parentId; return await mcp.callTool(DRIVE, 'create_file', input); }
      throw e;
    }
  };
  try {
    let folder = getMeta('driveFolderId');
    if (!folder) {
      const r = await mcp.callTool(DRIVE, 'create_file', { title: 'Grainwise backups', contentMimeType: 'application/vnd.google-apps.folder' });
      folder = idOf(r && r.payload); if (folder) await setMeta('driveFolderId', folder);
    }
    let r, title = name, note = '';
    try { r = await send(name, JSON.stringify(full), folder); }
    catch (e) {
      // Too big for one call (target photos are most of it): save everything except the photos instead
      const nPh = (full.stores.photos || []).length;
      if (!nPh || (e && /approval|consent|not_in_manifest|reauth|not_connected|not_found|policy/.test(String(e.code || '')))) throw e;
      const lite = Object.assign({}, full, { stores: Object.assign({}, full.stores, { photos: [] }), photosLeftOut: nPh });
      title = name.replace(/\.json$/, '') + '-no-photos.json';
      r = await send(title, JSON.stringify(lite), folder);
      note = ' Target photos (' + nPh + ') were too large to include: use Save or share for a copy with photos.';
    }
    await setMeta('lastBackup', nowISO()); await setMeta('lastDriveBackup', nowISO());
    const link = linkOf(r && r.payload);
    render(); showBackupMsg(note ? 'amber' : 'green', 'Saved to Google Drive' + (folder ? ' → your backups folder' : '') + ': ' + title + '.' + note, link);
  } catch (e) { console.error(e); showBackupMsg('red', driveErr(e)); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = label; } }
}
function showBackupMsg(kind, text, link) {
  const el = $('#backupMsg'); if (!el) { toast(text); return; }
  el.innerHTML = '<div class="banner ' + kind + ' small">' + esc(text) + (link ? ' <a href="' + esc(link) + '" target="_blank" rel="noopener">Open in Drive</a>' : '') + '</div>';
}

