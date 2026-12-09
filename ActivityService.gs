/** ActivityService.gs */
function publicActivity_(a) {
  return { id: a.ActivityID, name: a.ActivityName, type: a.ActivityType, date: a.ActivityDate, start: a.StartTime, end: a.EndTime, desc: a.Description, status: a.Status };
}
function saveActivity_(p, s) {
  var name = clean_(p.name, 60), type = clean_(p.type, 5), date = clean_(p.date, 10), st = clean_(p.start, 5), en = clean_(p.end, 5);
  var status = clean_(p.status, 6) || 'OPEN', desc = clean_(p.desc, 300);
  if (!name) throw new AppError('กรุณากรอกชื่อกิจกรรม', 'VALID');
  if (ACT_TYPES.indexOf(type) < 0) throw new AppError('ประเภทกิจกรรมไม่ถูกต้อง', 'VALID');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError('วันที่ต้องเป็นรูปแบบ YYYY-MM-DD', 'VALID');
  if (!/^\d{2}:\d{2}$/.test(st) || !/^\d{2}:\d{2}$/.test(en)) throw new AppError('เวลาต้องเป็นรูปแบบ HH:mm', 'VALID');
  if (status !== 'OPEN' && status !== 'CLOSED') throw new AppError('สถานะไม่ถูกต้อง', 'VALID');
  return withLock_(function () {
    if (p.id) {
      if (!findRow_('Activities', 'ActivityID', p.id)) throw new AppError('ไม่พบกิจกรรม', 'NOT_FOUND');
      updateObj_('Activities', 'ActivityID', p.id, { ActivityName: name, ActivityType: type, ActivityDate: date, StartTime: st, EndTime: en, Description: desc, Status: status });
      logEvent_(p.id, '', 'ACTIVITY_EDIT', '', name + ' ' + status, '', 'admin:' + s.username);
      return { id: p.id };
    }
    var id = uid_('ACT');
    appendObjs_('Activities', [{ ActivityID: id, ActivityName: name, ActivityType: type, ActivityDate: date, StartTime: st, EndTime: en, Description: desc, Status: status }]);
    logEvent_(id, '', 'ACTIVITY_CREATE', '', name, '', 'admin:' + s.username);
    return { id: id };
  });
}
