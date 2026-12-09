/** Database.gs — Google Sheets เป็น Database (Batch Read/Write + LockService + CacheService) */
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new AppError('ยังไม่ได้ตั้งค่า SPREADSHEET_ID — รัน initDatabase ก่อน', 'DB');
  return SpreadsheetApp.openById(id);
}
function sheet_(n) {
  var s = ss_().getSheetByName(n);
  if (!s) throw new AppError('ไม่พบชีต ' + n + ' — รัน initDatabase', 'DB');
  return s;
}
function readAll_(n) {
  var v = sheet_(n).getDataRange().getValues();
  if (v.length < 2) return [];
  var h = v[0], out = [];
  for (var r = 1; r < v.length; r++) {
    if (v[r][0] === '') continue;
    var o = {};
    for (var c = 0; c < h.length; c++) o[h[c]] = v[r][c];
    out.push(o);
  }
  return out;
}
function appendObjs_(n, objs) {
  if (!objs.length) return;
  var h = SHEETS[n], s = sheet_(n);
  var rows = objs.map(function (o) { return h.map(function (k) { return o[k] === undefined ? '' : o[k]; }); });
  s.getRange(s.getLastRow() + 1, 1, rows.length, h.length).setValues(rows);
}
function findRow_(n, col, val) {
  var s = sheet_(n), last = s.getLastRow();
  if (last < 2) return 0;
  var ci = SHEETS[n].indexOf(col) + 1;
  var vals = s.getRange(2, ci, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === String(val)) return i + 2;
  return 0;
}
function updateObj_(n, col, val, patch) {
  var row = findRow_(n, col, val);
  if (!row) throw new AppError('ไม่พบข้อมูลที่ต้องการแก้ไข', 'NOT_FOUND');
  var h = SHEETS[n], rng = sheet_(n).getRange(row, 1, 1, h.length), cur = rng.getValues()[0];
  h.forEach(function (k, i) { if (Object.prototype.hasOwnProperty.call(patch, k)) cur[i] = patch[k]; });
  rng.setValues([cur]);
}
function deleteObj_(n, col, val) { var row = findRow_(n, col, val); if (row) sheet_(n).deleteRow(row); }
function withLock_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

// ---- Settings (Cache 5 นาที) ----
function getSettings_() {
  var c = CacheService.getScriptCache(), hit = c.get('settings');
  if (hit) return JSON.parse(hit);
  var m = Object.assign({}, DEFAULT_SETTINGS);
  readAll_('Settings').forEach(function (r) { m[r.Key] = String(r.Value); });
  c.put('settings', JSON.stringify(m), 300);
  return m;
}
function setSettings_(obj) {
  withLock_(function () {
    Object.keys(obj).forEach(function (k) {
      if (!(k in DEFAULT_SETTINGS)) return;
      var v = String(obj[k]);
      if (findRow_('Settings', 'Key', k)) updateObj_('Settings', 'Key', k, { Value: v });
      else appendObjs_('Settings', [{ Key: k, Value: v }]);
    });
    CacheService.getScriptCache().remove('settings');
  });
}

// ---- Setup (รันจาก Editor เท่านั้น ต้องตั้ง ALLOW_SETUP=TRUE ใน Script Properties) ----
function assertSetup_() {
  if (PropertiesService.getScriptProperties().getProperty('ALLOW_SETUP') !== 'TRUE')
    throw new Error('ตั้ง Script Property ALLOW_SETUP=TRUE ก่อนรันฟังก์ชันนี้ (และลบออกหลังใช้งาน)');
}
function initDatabase() {
  assertSetup_();
  var p = PropertiesService.getScriptProperties(), ss;
  var id = p.getProperty('SPREADSHEET_ID');
  if (id) ss = SpreadsheetApp.openById(id);
  else { ss = SpreadsheetApp.create('ROX Guild Command Center DB'); p.setProperty('SPREADSHEET_ID', ss.getId()); }
  if (!p.getProperty('PEPPER')) p.setProperty('PEPPER', Utilities.getUuid() + Utilities.getUuid());
  Object.keys(SHEETS).forEach(function (n) {
    var s = ss.getSheetByName(n) || ss.insertSheet(n), h = SHEETS[n];
    s.getRange(1, 1, s.getMaxRows(), h.length).setNumberFormat('@'); // เก็บเป็นข้อความทั้งหมด
    s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#182235').setFontColor('#F8FAFC');
    s.setFrozenRows(1);
  });
  var def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  var cur = {}; readAll_('Settings').forEach(function (r) { cur[r.Key] = 1; });
  appendObjs_('Settings', Object.keys(DEFAULT_SETTINGS).filter(function (k) { return !cur[k]; }).map(function (k) { return { Key: k, Value: DEFAULT_SETTINGS[k] }; }));
  if (!readAll_('Admins').length) {
    var pw = p.getProperty('INIT_ADMIN_PASSWORD') || Utilities.getUuid().slice(0, 10);
    appendObjs_('Admins', [{ AdminID: uid_('A'), Username: 'admin', PasswordHash: hashSecret_(pw), Role: 'LEADER', IsActive: 'TRUE' }]);
    Logger.log('สร้าง Admin แรก: username=admin  password=' + pw + '  (เปลี่ยนทันทีหลัง Login)');
  }
  Logger.log('Spreadsheet: ' + ss.getUrl());
  return ss.getUrl();
}
