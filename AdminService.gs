/** AdminService.gs */
function getAdminExtra_() {
  var logs = readAll_('Logs'), acts = readAll_('Activities').sort(function (a, b) { return String(b.ActivityDate) < String(a.ActivityDate) ? -1 : 1; }).slice(0, 8).reverse();
  var att = readAll_('Attendance');
  var stats = acts.map(function (a) {
    var r = att.filter(function (x) { return x.ActivityID === a.ActivityID; });
    return { id: a.ActivityID, name: a.ActivityName, date: a.ActivityDate,
      join: r.filter(function (x) { return x.Status === 'JOIN'; }).length, absent: r.filter(function (x) { return x.Status === 'ABSENT'; }).length };
  });
  var weeks = {}, now = new Date(todayStr_() + 'T00:00:00Z').getTime();
  for (var i = 5; i >= 0; i--) { var d = new Date(now - ((new Date(now).getUTCDay() + 6) % 7) * 864e5 - i * 7 * 864e5); weeks[d.toISOString().slice(0, 10)] = 0; }
  logs.forEach(function (l) {
    if (l.Action !== 'ABSENT') return;
    var t = new Date(String(l.Timestamp).slice(0, 10) + 'T00:00:00Z').getTime(), mon = new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    if (mon in weeks) weeks[mon]++;
  });
  var recent = logs.slice(-15).reverse().map(publicLog_);
  return { stats: stats, weekly: Object.keys(weeks).map(function (k) { return { week: k, count: weeks[k] }; }), recent: recent };
}
function publicLog_(l) { return { id: l.LogID, activityId: l.ActivityID, memberId: l.MemberID, action: l.Action, old: l.OldValue, nw: l.NewValue, reason: l.Reason, time: l.Timestamp, actor: l.Actor }; }
function getLogs_(p) {
  var lim = Math.min(toInt_(p.limit, 100), 500), aid = clean_(p.activityId, 20), act = clean_(p.action, 20), mid = clean_(p.memberId, 20);
  return readAll_('Logs').filter(function (l) { return (!aid || l.ActivityID === aid) && (!act || l.Action === act) && (!mid || l.MemberID === mid); })
    .reverse().slice(0, lim).map(publicLog_);
}
function saveSettings_(p, s) {
  requireLeader_(s);
  var v = p.settings || {}, out = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (v[k] === undefined) return;
    if (['ENABLE_PIN', 'ENABLE_DISCORD', 'DISCORD_NOTIFY_JOIN', 'SHOW_MEMBER_HISTORY', 'AUTO_RESET_ENABLED', 'ALLOW_MEMBER_RENAME'].indexOf(k) >= 0) out[k] = v[k] ? 'TRUE' : 'FALSE';
    else if (k === 'GUILD_NAME') { out[k] = clean_(v[k], 40); if (!out[k]) throw new AppError('ชื่อกิลด์ห้ามว่าง', 'VALID'); }
    else if (k === 'GUILD_LOGO') { var u = String(v[k] || '').trim(); if (u && !/^https:\/\/[^\s"'<>]+$/.test(u)) throw new AppError('URL โลโก้ต้องขึ้นต้น https://', 'VALID'); out[k] = u; }
    else if (k === 'MAX_PARTY_SIZE') { var n = toInt_(v[k], 5); if (n < 1 || n > 10) throw new AppError('ขนาด Party 1-10', 'VALID'); out[k] = String(n); }
    else if (k === 'DEFAULT_ACTIVITY') { if (['GVG', 'KVM'].indexOf(v[k]) < 0) throw new AppError('กิจกรรมเริ่มต้นไม่ถูกต้อง', 'VALID'); out[k] = v[k]; }
  });
  setSettings_(out);
  logEvent_('', '', 'SETTINGS', '', Object.keys(out).join(','), '', 'admin:' + s.username);
  return true;
}
function saveAdmin_(p, s) {
  requireLeader_(s);
  var u = clean_(p.username, 40), role = p.role === 'LEADER' ? 'LEADER' : 'OFFICER', pw = String(p.password || '');
  if (!/^[A-Za-z0-9_.-]{3,40}$/.test(u)) throw new AppError('Username ใช้ a-z 0-9 _ . - (3-40 ตัว)', 'VALID');
  if (pw.length < 8) throw new AppError('Password ต้องอย่างน้อย 8 ตัวอักษร', 'VALID');
  return withLock_(function () {
    if (readAll_('Admins').some(function (a) { return String(a.Username).toLowerCase() === u.toLowerCase(); })) throw new AppError('มี Username นี้แล้ว', 'DUP');
    appendObjs_('Admins', [{ AdminID: uid_('A'), Username: u, PasswordHash: hashSecret_(pw), Role: role, IsActive: 'TRUE' }]);
    logEvent_('', '', 'ADMIN_CREATE', '', u + '/' + role, '', 'admin:' + s.username);
    return true;
  });
}
function changePassword_(p, s) {
  var pw = String(p.newPassword || '');
  if (pw.length < 8) throw new AppError('Password ใหม่ต้องอย่างน้อย 8 ตัวอักษร', 'VALID');
  var a = readAll_('Admins').filter(function (x) { return x.AdminID === s.adminId; })[0];
  if (!a || !verifySecret_(p.oldPassword, a.PasswordHash)) throw new AppError('Password เดิมไม่ถูกต้อง', 'BAD_LOGIN');
  updateObj_('Admins', 'AdminID', s.adminId, { PasswordHash: hashSecret_(pw) });
  logEvent_('', '', 'ADMIN_PASSWORD', '', '', '', 'admin:' + s.username);
  return true;
}
