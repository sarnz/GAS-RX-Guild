/** Auth.gs — Hash+Salt, PIN limiter, Admin session (token ใน CacheService) */
function digest_(salt, secret) {
  var pepper = PropertiesService.getScriptProperties().getProperty('PEPPER') || '';
  var h = pepper + salt + secret;
  for (var i = 0; i < LIMITS.HASH_ROUNDS; i++) h = bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt));
  return h;
}
function hashSecret_(secret) { var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16); return salt + '$' + digest_(salt, String(secret)); }
function verifySecret_(secret, stored) {
  if (!stored || String(stored).indexOf('$') < 0) return false;
  var parts = String(stored).split('$');
  return constEq_(digest_(parts[0], String(secret)), parts[1]);
}
function checkLocked_(key) {
  var n = toInt_(CacheService.getScriptCache().get(key));
  return n;
}
function bumpFail_(key) {
  var c = CacheService.getScriptCache(); c.put(key, String(toInt_(c.get(key)) + 1), LIMITS.PIN_LOCK_SEC);
}
function verifyMemberPin_(member, pin) {
  var key = 'pin:' + member.ID;
  if (checkLocked_(key) >= LIMITS.PIN_MAX_FAIL) throw new AppError('กรอก PIN ผิดหลายครั้ง ถูกล็อกชั่วคราว 15 นาที', 'LOCKED');
  if (!member.PIN_HASH) throw new AppError('สมาชิกนี้ยังไม่มี PIN กรุณาติดต่อ Admin', 'NO_PIN');
  if (!/^\d{4}$/.test(String(pin || '')) || !verifySecret_(pin, member.PIN_HASH)) {
    bumpFail_(key); throw new AppError('PIN ไม่ถูกต้อง', 'BAD_PIN');
  }
  CacheService.getScriptCache().remove(key);
}
function adminLogin_(p) {
  var u = clean_(p.username, 40), pw = String(p.password || '');
  var key = 'lf:' + u.toLowerCase();
  if (checkLocked_(key) >= LIMITS.LOGIN_MAX_FAIL) throw new AppError('Login ผิดหลายครั้ง ถูกล็อกชั่วคราว 15 นาที', 'LOCKED');
  var a = readAll_('Admins').filter(function (x) { return String(x.Username).toLowerCase() === u.toLowerCase() && isTrue_(x.IsActive); })[0];
  if (!a || !verifySecret_(pw, a.PasswordHash)) { bumpFail_(key); throw new AppError('Username หรือ Password ไม่ถูกต้อง', 'BAD_LOGIN'); }
  CacheService.getScriptCache().remove(key);
  var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var sess = { adminId: a.AdminID, username: a.Username, role: a.Role };
  CacheService.getScriptCache().put('sess:' + token, JSON.stringify(sess), LIMITS.SESSION_SEC);
  return { token: token, username: a.Username, role: a.Role };
}
function requireAdmin_(token) {
  var raw = token ? CacheService.getScriptCache().get('sess:' + String(token)) : null;
  if (!raw) throw new AppError('Session หมดอายุ กรุณา Login ใหม่', 'AUTH');
  CacheService.getScriptCache().put('sess:' + token, raw, LIMITS.SESSION_SEC);
  return JSON.parse(raw);
}
function requireLeader_(s) { if (s.role !== 'LEADER') throw new AppError('ต้องเป็นหัวกิลด์ (LEADER) เท่านั้น', 'FORBIDDEN'); }
function adminLogout_(token) { CacheService.getScriptCache().remove('sess:' + token); return true; }
