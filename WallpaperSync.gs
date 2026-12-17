/**
 * Wallpaper Sync — lets the Wallpapers home-screen app search Wallhaven (anime, games, movies, art)
 * and fetch Bing's daily pictures (phone-shaped 1080×1920 versions, several countries' picks).
 * Wallhaven's API does not answer requests made straight from a web page, so this script asks it
 * on the app's behalf and passes the answer back. Only safe-for-work, tall (phone-shaped) wallpapers
 * are ever requested, whatever the app sends.
 *
 * Setup (once):
 *  1. script.google.com → New project → name it "Wallpaper Sync" → paste this file as Code.gs → Save.
 *  2. Run  test  → allow access. The Execution log shows a few wallpapers it found.
 *  3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → Deploy.
 *     Copy the URL ending in /exec.
 *  4. Wallpapers app → ⚙︎ → paste it in "Wallpaper Sync address" → Save.
 *
 * Nothing private is involved: it only reads public wallpaper listings, and pictures in a Google Drive
 * folder that you have shared as "Anyone with the link" (see drive_ below).
 */

const ALLOWED = { q: 1, categories: 1, sorting: 1, topRange: 1, page: 1, seed: 1 };

// Deleting a Drive picture from the app (moves it to Google Drive's trash). Needs your private delete key.
function doPost(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.api !== 'trash') throw new Error('Unknown request');
    const key = PropertiesService.getScriptProperties().getProperty('DELETE_KEY');
    if (!key) throw new Error('Deleting is not set up: run showDeleteKey in the Wallpaper Sync script');
    if (String(b.key || '') !== key) throw new Error('The delete key is not right. Copy it again from the script (showDeleteKey).');
    return out_(trash_(b.id, b.folders));
  } catch (err) {
    return out_({ error: err.message });
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.api === 'ping') return out_({ ok: true, del: true });     // lets the app check which version is published
    if (p.api === 'bing') return out_(bing_());
    if (p.api === 'wiki') return out_(wiki_());
    if (p.api === 'alpha') return out_(alpha_(p));
    if (p.api === 'wpcom') return out_(wpcom_(p));
    if (p.api === 'da') return out_(da_(p));
    if (p.api === 'drive') return out_(drive_(p.folder, p.fresh === '1', p.max));
    return out_(wallhaven_(p));
  } catch (err) {
    return out_({ error: err.message });
  }
}

function wallhaven_(p) {
  const params = { purity: '100', ratios: 'portrait', atleast: '1080x1920' };   // fixed: safe-for-work, tall, sharp
  Object.keys(p).forEach(k => { if (ALLOWED[k]) params[k] = String(p[k]).slice(0, 80); });
  if (!/^[01]{3}$/.test(params.categories || '')) params.categories = '111';
  if (['relevance', 'random', 'date_added', 'views', 'favorites', 'toplist'].indexOf(params.sorting) < 0) params.sorting = 'relevance';
  const qs = Object.keys(params).sort().map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const url = 'https://wallhaven.cc/api/v1/search?' + qs;

  const cache = CacheService.getScriptCache(), key = 'wh_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, qs));
  if (params.sorting !== 'random') { const hit = cache.get(key); if (hit) return JSON.parse(hit); }

  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'WallpapersPersonalApp/1.0 (Apps Script)' } });
  if (r.getResponseCode() === 429) throw new Error('Wallhaven is busy, try again in a minute');
  if (r.getResponseCode() !== 200) throw new Error('Wallhaven replied ' + r.getResponseCode());
  const d = JSON.parse(r.getContentText());
  const res = {
    page: d.meta ? d.meta.current_page : 1, last: d.meta ? d.meta.last_page : 1, seed: d.meta ? d.meta.seed : null,
    data: (d.data || []).filter(w => w.purity === 'sfw').map(w => ({
      id: w.id, page: w.url, full: w.path, thumb: (w.thumbs && (w.thumbs.original || w.thumbs.large)) || w.path,
      res: w.resolution, colors: w.colors
    }))
  };
  const s = JSON.stringify(res);
  if (params.sorting !== 'random' && s.length < 90000) cache.put(key, s, 1800);
  return res;
}

// Bing's picture of the day: the last 8 days for several countries (each picks its own), without repeats.
const BING_MARKETS = ['en-US', 'en-GB', 'en-IN', 'en-CA', 'en-AU', 'ja-JP', 'de-DE', 'fr-FR', 'es-ES', 'it-IT', 'pt-BR', 'zh-CN'];
function bing_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('bing');
  if (hit) return JSON.parse(hit);
  const reqs = BING_MARKETS.map(m => ({ url: 'https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=' + m, muteHttpExceptions: true }));
  const seen = {}, data = [];
  UrlFetchApp.fetchAll(reqs).forEach(r => {
    if (r.getResponseCode() !== 200) return;
    let d; try { d = JSON.parse(r.getContentText()); } catch (e) { return; }
    (d.images || []).forEach(im => {
      const name = String(im.urlbase || '').replace(/^.*OHR\./, '').replace(/_[A-Z]{2}-[A-Z]{2}\d+$/, '');
      if (!im.urlbase || seen[name]) return;
      seen[name] = 1;
      data.push({ id: name, title: im.title || name, copyright: im.copyright || 'Bing',
        full: 'https://www.bing.com' + im.urlbase + '_1080x1920.jpg', thumb: 'https://www.bing.com' + im.urlbase + '_480x800.jpg',
        page: im.copyrightlink && /^https?:/.test(im.copyrightlink) ? im.copyrightlink : 'https://www.bing.com' });
    });
  });
  const res = { data: data };
  const s = JSON.stringify(res);
  if (data.length && s.length < 90000) cache.put('bing', s, 3 * 3600);
  return res;
}

// Wikimedia Commons "Featured pictures" (free licences). Wikimedia only serves thumbnails at its
// standard widths, so pictures are asked for at 330 px (grid) and 1920 px (wallpaper).
const UA = { 'User-Agent': 'WallpapersPersonalApp/1.0 (personal iPhone wallpaper app; Google Apps Script)' };
function wikiSize_(thumb, orig, w, origW) {
  if (origW && origW <= w) return orig;
  return thumb && /\/\d+px-/.test(thumb) ? thumb.replace(/\/\d+px-/, '/' + w + 'px-') : orig;
}
function wiki_() {
  const api = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers' +
    '&gcmtitle=' + encodeURIComponent('Category:Featured pictures on Wikimedia Commons') + '&gcmtype=file&gcmlimit=50' +
    '&gcmsort=timestamp&gcmdir=asc&prop=imageinfo&iiprop=url%7Csize%7Cuser&iiurlwidth=1920&gcmstart=';   // %7C stands for the bar sign, which Google refuses in addresses
  const reqs = [0, 1, 2, 3].map(() => {
    const y = 2008 + Math.floor(Math.random() * 17), m = 1 + Math.floor(Math.random() * 12);
    return { url: api + y + '-' + (m < 10 ? '0' : '') + m + '-01T00:00:00Z', muteHttpExceptions: true, headers: UA };
  });
  const tall = [], other = [], notes = [];
  UrlFetchApp.fetchAll(reqs).forEach(r => {
    if (r.getResponseCode() !== 200) { notes.push('HTTP ' + r.getResponseCode()); return; }
    let d; try { d = JSON.parse(r.getContentText()); } catch (e) { notes.push('not JSON'); return; }
    if (d.error) { notes.push(d.error.info || d.error.code); return; }
    Object.keys((d.query && d.query.pages) || {}).forEach(k => {
      const pg = d.query.pages[k], ii = pg.imageinfo && pg.imageinfo[0];
      if (!ii || !/\.(jpe?g|png)$/i.test(ii.url || '')) return;
      const it = { id: String(pg.pageid), author: ii.user || 'Wikimedia Commons', link: ii.descriptionurl,
        thumb: wikiSize_(ii.thumburl, ii.url, 330, ii.width), full: wikiSize_(ii.thumburl, ii.url, 1920, ii.width) };
      (ii.height >= ii.width ? tall : other).push(it);
    });
  });
  return { data: tall.length >= 10 ? tall : tall.concat(other), notes: notes };
}

// Alpha Coders (Wallpaper Abyss) official API, phone wallpapers only. Your personal key comes from the app.
// Results are kept for 30 minutes so the free key's 500 requests a day go a long way.
function alpha_(p) {
  const key = String(p.auth || '').trim();
  if (!key) throw new Error('Add your Alpha Coders key in the app (⚙︎)');
  const term = String(p.term || '').slice(0, 128), page = Math.max(1, Math.min(200, Number(p.page) || 1));
  let path, params = { content_type: 'mobile_wallpaper', page: page };
  if (p.mode === 'random') { path = '/random'; delete params.page; }
  else if (term) { path = '/search'; params.term = term; params.sort = 'highest_rated'; }
  else { path = '/contents'; params.sort = p.sort === 'newest' ? 'newest' : 'highest_rated'; }
  const qs = Object.keys(params).sort().map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const cacheKey = 'ac_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path + '?' + qs));
  const cache = CacheService.getScriptCache();
  if (path !== '/random') { const hit = cache.get(cacheKey); if (hit) return JSON.parse(hit); }
  const r = UrlFetchApp.fetch('https://api.alphacoders.com/4.0' + path + '?' + qs + '&auth=' + encodeURIComponent(key), { muteHttpExceptions: true });
  const code = r.getResponseCode();
  if (code === 429) throw new Error('Alpha Coders daily or per-minute limit reached, try later');
  if (code === 401 || code === 403) throw new Error('Alpha Coders did not accept the key');
  if (code !== 200) throw new Error('Alpha Coders replied ' + code);
  const d = JSON.parse(r.getContentText());
  if (d.error || d.success === false) throw new Error('Alpha Coders: ' + (d.error || d.message || 'error'));
  const items = d.contents || d.wallpapers || d.data || [];
  const res = { data: items.filter(w => w.src).map(w => ({
    id: String(w.content_id || w.id), name: w.name || w.alt_text || '', by: w.submitted_by && (w.submitted_by.username || w.submitted_by.name || w.submitted_by) || '',
    full: w.src, thumb: w.thumb_350 || w.thumb_800 || w.thumb || w.src, page: w.url_page || 'https://alphacoders.com',
    w: w.width, h: w.height })) };
  const s = JSON.stringify(res);
  if (path !== '/random' && s.length < 90000) cache.put(cacheKey, s, 1800);
  return res;
}

// Wallpapers.com official API: wallpapers for a keyword (only used if the app cannot reach it directly).
function wpcom_(p) {
  const slug = String(p.slug || 'iphone').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60) || 'iphone';
  const cache = CacheService.getScriptCache(), hit = cache.get('wpc_' + slug);
  if (hit) return JSON.parse(hit);
  const r = UrlFetchApp.fetch('https://wallpapers.com/api/v1/keyword/' + slug + '?limit=60', { muteHttpExceptions: true });
  if (r.getResponseCode() === 429) throw new Error('Wallpapers.com is busy, try again in a minute');
  if (r.getResponseCode() !== 200) return { raw: [] };
  const s = r.getContentText();
  if (s.length < 90000) cache.put('wpc_' + slug, JSON.stringify({ raw: JSON.parse(s) }), 1800);
  return { raw: JSON.parse(s) };
}

// DeviantArt official API (client credentials from your own free DeviantArt app).
// Only artwork whose artist allows downloads, never mature content.
function daToken_(cid, secret) {
  const cache = CacheService.getScriptCache(), k = 'da_tok_' + cid, hit = cache.get(k);
  if (hit) return hit;
  const r = UrlFetchApp.fetch('https://www.deviantart.com/oauth2/token', { method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'client_credentials', client_id: cid, client_secret: secret } });
  const d = JSON.parse(r.getContentText() || '{}');
  if (!d.access_token) throw new Error('DeviantArt did not accept the client id / secret');
  cache.put(k, d.access_token, Math.min(3000, (d.expires_in || 3600) - 300));
  return d.access_token;
}
function da_(p) {
  const cid = String(p.cid || '').trim(), secret = String(p.secret || '').trim();
  if (!cid || !secret) throw new Error('Add your DeviantArt client id and secret in the app (⚙︎)');
  const tag = String(p.tag || 'phonewallpaper').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 50) || 'phonewallpaper';
  const offset = Math.max(0, Math.min(5000, Number(p.offset) || 0));
  const cache = CacheService.getScriptCache(), ck = 'da_' + tag + '_' + offset, hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  const url = 'https://www.deviantart.com/api/v1/oauth2/browse/tags?tag=' + encodeURIComponent(tag) + '&offset=' + offset +
    '&limit=24&mature_content=false&access_token=' + encodeURIComponent(daToken_(cid, secret));
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (r.getResponseCode() === 429) throw new Error('DeviantArt is busy, try again in a minute');
  if (r.getResponseCode() === 401) { cache.remove('da_tok_' + cid); throw new Error('DeviantArt sign-in expired, tap ↻'); }
  if (r.getResponseCode() !== 200) throw new Error('DeviantArt replied ' + r.getResponseCode());
  const d = JSON.parse(r.getContentText());
  const res = { more: !!d.has_more, next: d.next_offset || null, data: (d.results || [])
    .filter(x => x && !x.is_mature && x.is_downloadable && x.content && x.content.src)
    .map(x => { const th = (x.thumbs || []).slice(-1)[0];
      return { id: x.deviationid, title: x.title || '', by: x.author && x.author.username || '', page: x.url,
        full: x.content.src, thumb: th ? th.src : x.content.src, w: x.content.width, h: x.content.height }; }) };
  const s = JSON.stringify(res);
  if (s.length < 90000) cache.put(ck, s, 1800);
  return res;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Run once from the editor to check it works.
function test() {
  const d = wallhaven_({ categories: '010', sorting: 'toplist', topRange: '1M' });
  Logger.log('Found ' + d.data.length + ' anime wallpapers. First: ' + (d.data[0] ? d.data[0].page : 'none'));
  const b = bing_();
  Logger.log('Found ' + b.data.length + ' Bing pictures. First: ' + (b.data[0] ? b.data[0].title : 'none'));
  const w = wiki_();
  Logger.log('Found ' + w.data.length + ' Wikimedia pictures.' + (w.notes.length ? ' Problems: ' + w.notes.join('; ') : '') +
    (w.data[0] ? ' First: ' + w.data[0].thumb : ''));
}


/**
 * Your own pictures from a Google Drive folder.
 * Because this web app is open to anyone who has its address, it only lists a folder you have shared
 * as "Anyone with the link" (Viewer), and only the pictures in it that are shared the same way.
 * Private folders and files are never listed. Subfolders (two levels down) are included.
 * After adding this, run  setupDrive  once: it allows Drive access and makes the script rebuild the
 * lists every 2 hours in the background, so the app gets them at once. Then publish a new version.
 */
const DRIVE_MAX = 400;                                      // pictures per folder unless the app asks for another number
const DRIVE_LIMIT = 1000;                                   // the most the app may ask for (Google keeps saved answers under 100 KB)
const DRIVE_COUNT_CAP = 2000;                               // pictures counted per folder at most
const DRIVE_KEEP = 21600;                                   // 6 hours, the longest Google keeps a saved answer
function driveMax_(m) { m = Math.round(Number(m) || DRIVE_MAX); return Math.max(50, Math.min(DRIVE_LIMIT, m)); }
function drive_(folderId, fresh, max) {
  const id = String(folderId || '').trim(), lim = driveMax_(max);
  if (!/^[\w-]{15,}$/.test(id)) throw new Error('That is not a Google Drive folder link');
  const cache = CacheService.getScriptCache(), key = 'gd_' + id + '_' + lim;
  if (!fresh) { const hit = cache.get(key); if (hit) { rememberFolder_(id, lim); return JSON.parse(hit); } }
  let folder;
  try { folder = DriveApp.getFolderById(id); } catch (e) { throw new Error('Folder not found in your Google Drive'); }
  let shared;
  try { const a = folder.getSharingAccess(); shared = a === DriveApp.Access.ANYONE_WITH_LINK || a === DriveApp.Access.ANYONE; }
  catch (e) { throw new Error('Google Drive did not answer, try again in a minute'); }       // a passing error, not "not shared"
  if (!shared) throw new Error('Share the folder first: in Google Drive → Share → General access → "Anyone with the link" (Viewer)');
  rememberFolder_(id, lim);
  // 1. every picture in the folder and 2 levels of subfolders (up to 2,000), newest first
  const all = [], t0 = Date.now();
  (function walk(f, depth) {
    const files = f.getFiles();
    while (files.hasNext() && all.length < DRIVE_COUNT_CAP && Date.now() - t0 < 200000) {
      const file = files.next();
      if (file.getMimeType().indexOf('image/') === 0) all.push({ file: file, t: file.getDateCreated().getTime() });
    }
    if (depth < 2) { const subs = f.getFolders(); while (subs.hasNext() && all.length < DRIVE_COUNT_CAP) walk(subs.next(), depth + 1); }
  })(folder, 0);
  all.sort((a, b) => b.t - a.t);
  // 2. the newest ones that are shared by link, up to the limit
  const out = [];
  for (let i = 0; i < all.length && out.length < lim && Date.now() - t0 < 280000; i++) {
    if (isPublic_(all[i].file)) out.push({ id: all[i].file.getId(), name: all[i].file.getName().replace(/\.[^.]+$/, '').slice(0, 40) });
  }
  const res = { folder: folder.getName(), total: all.length, capped: all.length >= DRIVE_COUNT_CAP, limit: lim, data: out };
  const str = JSON.stringify(res);
  if (str.length < 98000) cache.put(key, str, DRIVE_KEEP);
  return res;
}
function isPublic_(item) {
  try { const a = item.getSharingAccess(); return a === DriveApp.Access.ANYONE_WITH_LINK || a === DriveApp.Access.ANYONE; } catch (e) { return false; }
}
// Run once from the editor after pasting this version: it asks for Drive access and checks a folder.
// Put your folder link between the quotes first.
function testDrive() {
  const link = '';
  const m = link.match(/folders\/([\w-]+)/) || link.match(/^([\w-]{15,})$/);
  if (!m) { DriveApp.getRootFolder(); Logger.log('Drive access is allowed. To check a folder, paste its link in testDrive and run again.'); return; }
  const r = drive_(m[1], true);
  Logger.log('Folder "' + r.folder + '": ' + r.total + (r.capped ? '+' : '') + ' pictures, ' + r.data.length + ' shared by link and used (limit ' + r.limit + '). First: ' + (r.data[0] ? r.data[0].name : 'none'));
}

// Folders the app has asked for (shared ones only) with their limit, so the background job can keep their lists ready.
function savedFolders_() {
  const raw = JSON.parse(PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDERS') || '[]');
  return raw.map(x => typeof x === 'string' ? { id: x, max: DRIVE_MAX } : x);   // older versions kept only the id
}
function rememberFolder_(id, max) {
  const saved = savedFolders_();
  if (saved.some(x => x.id === id && x.max === max)) return;          // already known: nothing to write
  const list = saved.filter(x => x.id !== id);                        // the latest limit for a folder wins
  list.unshift({ id: id, max: max });
  PropertiesService.getScriptProperties().setProperty('DRIVE_FOLDERS', JSON.stringify(list.slice(0, 10)));
}
// Runs every 2 hours (set up by setupDrive): rebuilds each folder's list so the app never waits for it.
function refreshDriveLists() {
  const keep = [];
  savedFolders_().forEach(x => {
    try { drive_(x.id, true, x.max); keep.push(x); }
    catch (e) { Logger.log(x.id + ': ' + e.message); if (!/not found|Share the folder first/.test(e.message)) keep.push(x); }   // a passing error keeps it
  });
  PropertiesService.getScriptProperties().setProperty('DRIVE_FOLDERS', JSON.stringify(keep.slice(0, 10)));   // forget deleted or unshared folders
}
// Run once from the editor.
function setupDrive() {
  DriveApp.getRootFolder();                                   // asks for Drive access
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'refreshDriveLists').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('refreshDriveLists').timeBased().everyHours(2).create();
  refreshDriveLists();
  Logger.log('Done. Drive lists are rebuilt every 2 hours. Now Deploy → Manage deployments → Edit → New version → Deploy.');
}

/**
 * Deleting from the app. Only a picture inside one of your shared wallpaper folders (or their subfolders, 2 levels)
 * can be deleted, and it goes to Google Drive's trash, where you can restore it for 30 days.
 * Run showDeleteKey once: it makes your private key and shows it in the log. Paste it in the app (⚙︎ → Google Drive).
 */
function trash_(fileId, appFolders) {
  const id = String(fileId || '').trim();
  if (!/^[\w-]{15,}$/.test(id)) throw new Error('That is not a Google Drive picture');
  let file;
  try { file = DriveApp.getFileById(id); } catch (e) { throw new Error('Picture not found in your Google Drive (maybe already deleted)'); }
  if (file.isTrashed()) return { ok: true, already: true, folder: '' };
  if (file.getMimeType().indexOf('image/') !== 0) throw new Error('Only pictures can be deleted from the app');
  const folders = savedFolders_().map(x => x.id);
  (Array.isArray(appFolders) ? appFolders : []).slice(0, 10).forEach(fid => {       // the folders set in the app
    fid = String(fid || '');
    if (!/^[\w-]{15,}$/.test(fid) || folders.indexOf(fid) >= 0) return;
    try { if (isPublic_(DriveApp.getFolderById(fid))) folders.push(fid); } catch (e) {}
  });
  const inside = findFolder_(file, folders, 3);
  if (!inside) throw new Error('This picture is not in one of your wallpaper folders, so it was not deleted');
  file.setTrashed(true);
  // take it out of the saved lists, so it does not come back before the next rebuild
  const cache = CacheService.getScriptCache();
  savedFolders_().forEach(x => {
    const k = 'gd_' + x.id + '_' + x.max, hit = cache.get(k);
    if (!hit) return;
    const r = JSON.parse(hit), n = r.data.length;
    r.data = r.data.filter(f => f.id !== id);
    if (r.data.length !== n) { r.total = Math.max(0, (r.total || 1) - 1); cache.put(k, JSON.stringify(r), DRIVE_KEEP); }
  });
  return { ok: true, folder: inside };
}
// Which of the given folders holds the item (looking up to `depth` levels of parents), or ''.
function findFolder_(item, ids, depth) {
  const parents = item.getParents();
  while (parents.hasNext()) {
    const f = parents.next();
    if (ids.indexOf(f.getId()) >= 0) return f.getId();
    if (depth > 1) { const up = findFolder_(f, ids, depth - 1); if (up) return up; }
  }
  return '';
}
// Run once from the editor: makes your private delete key (or shows the one you have) in the Execution log.
function showDeleteKey() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('DELETE_KEY');
  if (!key) { key = Utilities.getUuid().replace(/-/g, ''); props.setProperty('DELETE_KEY', key); }
  Logger.log('Your delete key: ' + key + '\nPaste it in the Wallpapers app: ⚙︎ → Your own pictures from Google Drive → Delete key.\nThen Deploy → Manage deployments → Edit → New version → Deploy.');
}
// Run if the key was seen by someone else: makes a new one (the old one stops working).
function newDeleteKey() {
  PropertiesService.getScriptProperties().deleteProperty('DELETE_KEY');
  showDeleteKey();
}
