/** AttendanceService.gs — Attendance ผูกกับ ActivityID (Unique: ActivityID+MemberID) */
var STATUSES_ = ['JOIN', 'ABSENT', 'PENDING'];

function upsertAttendance_(activityId, memberId, status, reason, actor, requireOpen) {
  if (STATUSES_.indexOf(status) < 0) throw new AppError('สถานะไม่ถูกต้อง', 'VALID');
  reason = clean_(reason, 200);
  if (status === 'ABSENT' && !reason) throw new AppError('กรุณาระบุเหตุผลการลา', 'VALID');
  if (status !== 'ABSENT') reason = '';
  var result = withLock_(function () {
    var act = readAll_('Activities').filter(function (a) { return a.ActivityID === activityId; })[0];
    if (!act) throw new AppError('ไม่พบกิจกรรม', 'NOT_FOUND');
    if (requireOpen && act.Status !== 'OPEN') throw new AppError('กิจกรรมนี้ปิดแล้ว', 'CLOSED');
    var m = readAll_('Members').filter(function (x) { return x.ID === memberId; })[0];
    if (!m || !isTrue_(m.IsActive)) throw new AppError('ไม่พบสมาชิก หรือสมาชิกถูกปิดใช้งาน', 'NOT_FOUND');
    var all = readAll_('Attendance'), ex = all.filter(function (r) { return r.ActivityID === activityId && r.MemberID === memberId; })[0];
    var oldV = ex ? ex.Status + (ex.Reason ? ':' + ex.Reason : '') : 'PENDING', now = nowStr_();
    if (ex) updateObj_('Attendance', 'AttendanceID', ex.AttendanceID, { Status: status, Reason: reason, UpdatedAt: now, UpdatedBy: actor });
    else appendObjs_('Attendance', [{ AttendanceID: uid_('AT'), ActivityID: activityId, MemberID: memberId, Status: status, Reason: reason, UpdatedAt: now, UpdatedBy: actor }]);
    var changed = !ex || ex.Status !== status || String(ex.Reason) !== reason;
    if (changed) logEvent_(activityId, memberId, status, oldV, status + (reason ? ':' + reason : ''), reason, actor);
    return { rec: { memberId: memberId, status: status, reason: reason, updatedAt: now }, changed: changed, member: m, act: act };
  });
  if (result.changed) notifyDiscord_(result.act, result.member, status, reason); // นอก Lock และไม่ทำให้ล้มเหลว
  return result.rec;
}
function memberSetAttendance_(p) {
  var m = readAll_('Members').filter(function (x) { return x.ID === clean_(p.memberId, 20); })[0];
  if (!m || !isTrue_(m.IsActive)) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
  if (isTrue_(getSettings_().ENABLE_PIN)) verifyMemberPin_(m, p.pin);
  if (p.status !== 'JOIN' && p.status !== 'ABSENT') throw new AppError('สถานะไม่ถูกต้อง', 'VALID');
  return upsertAttendance_(clean_(p.activityId, 20), m.ID, p.status, p.reason, 'member:' + m.CharacterName, true);
}
function adminSetAttendance_(p, s) {
  return upsertAttendance_(clean_(p.activityId, 20), clean_(p.memberId, 20), p.status, p.reason, 'admin:' + s.username, false);
}
function getMemberHistory_(p) {
  var set = getSettings_();
  if (!isTrue_(set.SHOW_MEMBER_HISTORY)) throw new AppError('ปิดการแสดงประวัติ', 'FORBIDDEN');
  var m = readAll_('Members').filter(function (x) { return x.ID === clean_(p.memberId, 20); })[0];
  if (!m) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
  if (isTrue_(set.ENABLE_PIN)) verifyMemberPin_(m, p.pin);
  var acts = {}; readAll_('Activities').forEach(function (a) { acts[a.ActivityID] = a; });
  return readAll_('Logs').filter(function (l) { return l.MemberID === m.ID && (l.Action === 'ABSENT' || l.Action === 'JOIN'); })
    .reverse().slice(0, 20).map(function (l) {
      var a = acts[l.ActivityID]; return { activity: a ? a.ActivityName + ' (' + a.ActivityDate + ')' : '-', action: l.Action, reason: l.Reason, time: l.Timestamp };
    });
}
/** Reset: เปลี่ยนเป็น PENDING และเก็บค่าเดิมใน Logs (ไม่ลบประวัติ) */
function doReset_(activityId, actor) {
  return withLock_(function () {
    var s = sheet_('Attendance'), h = SHEETS.Attendance, last = s.getLastRow();
    if (last < 2) return 0;
    var rng = s.getRange(2, 1, last - 1, h.length), data = rng.getValues(), logs = [], now = nowStr_();
    var iA = h.indexOf('ActivityID'), iS = h.indexOf('Status'), iR = h.indexOf('Reason'), iU = h.indexOf('UpdatedAt'), iB = h.indexOf('UpdatedBy'), iM = h.indexOf('MemberID');
    data.forEach(function (r) {
      if (r[iA] === activityId && r[iS] !== 'PENDING') {
        logs.push({ LogID: uid_('L'), ActivityID: activityId, MemberID: r[iM], Action: 'RESET', OldValue: r[iS] + (r[iR] ? ':' + r[iR] : ''), NewValue: 'PENDING', Reason: r[iR], Timestamp: now, Actor: actor });
        r[iS] = 'PENDING'; r[iR] = ''; r[iU] = now; r[iB] = actor;
      }
    });
    if (logs.length) { rng.setValues(data); appendObjs_('Logs', logs); }
    else appendObjs_('Logs', [{ LogID: uid_('L'), ActivityID: activityId, MemberID: '', Action: 'RESET', OldValue: '', NewValue: 'PENDING', Reason: 'ไม่มีรายการต้อง Reset', Timestamp: now, Actor: actor }]);
    return logs.length;
  });
}
function resetAttendance_(p, s) {
  var id = clean_(p.activityId, 20);
  if (!findRow_('Activities', 'ActivityID', id)) throw new AppError('ไม่พบกิจกรรม', 'NOT_FOUND');
  return { reset: doReset_(id, 'admin:' + s.username) };
}
