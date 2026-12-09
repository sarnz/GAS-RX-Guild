/** PartyService.gs */
function publicParty_(x) {
  return { id: x.PartyID, name: x.PartyName, type: x.ActivityType, leaderId: x.LeaderID, max: toInt_(x.MaxMembers, 5),
    sort: toInt_(x.SortOrder, 0), active: isTrue_(x.IsActive), reserve: isTrue_(x.IsReserve) };
}
function partyCol_(type) { return type === 'GVG' ? 'Party_GVG' : 'Party_KVM'; }
function saveParty_(p, s) {
  var name = clean_(p.name, 30), type = clean_(p.type, 3);
  if (!name) throw new AppError('กรุณากรอกชื่อ Party', 'VALID');
  if (type !== 'GVG' && type !== 'KVM') throw new AppError('ประเภท Party ไม่ถูกต้อง', 'VALID');
  var max = toInt_(p.max, 5); if (max < 1 || max > 10) throw new AppError('จำนวนสมาชิกสูงสุดต้อง 1-10', 'VALID');
  return withLock_(function () {
    var parties = readAll_('Parties');
    if (p.id) {
      var old = parties.filter(function (x) { return x.PartyID === p.id; })[0];
      if (!old) throw new AppError('ไม่พบ Party', 'NOT_FOUND');
      var col = partyCol_(old.ActivityType), members = readAll_('Members');
      var cnt = members.filter(function (m) { return m[col] === p.id; }).length;
      if (max < cnt) throw new AppError('ใน Party มีสมาชิก ' + cnt + ' คน มากกว่าค่าที่ตั้ง', 'VALID');
      var leader = clean_(p.leaderId, 20);
      if (leader && !members.some(function (m) { return m.ID === leader && m[col] === p.id; })) throw new AppError('หัวหน้าต้องเป็นสมาชิกใน Party นี้', 'VALID');
      updateObj_('Parties', 'PartyID', p.id, { PartyName: name, LeaderID: leader, MaxMembers: max, IsReserve: p.reserve ? 'TRUE' : 'FALSE' });
      logEvent_('', '', 'PARTY_EDIT', old.PartyName, name, old.ActivityType, 'admin:' + s.username);
      return { id: p.id };
    }
    var id = uid_('P'), sort = parties.reduce(function (a, x) { return Math.max(a, toInt_(x.SortOrder, 0)); }, 0) + 1;
    appendObjs_('Parties', [{ PartyID: id, PartyName: name, ActivityType: type, LeaderID: '', MaxMembers: max, SortOrder: sort, IsActive: 'TRUE', IsReserve: p.reserve ? 'TRUE' : 'FALSE' }]);
    logEvent_('', '', 'PARTY_CREATE', '', name, type, 'admin:' + s.username);
    return { id: id };
  });
}
function deleteParty_(p, s) {
  return withLock_(function () {
    var x = readAll_('Parties').filter(function (q) { return q.PartyID === p.id; })[0];
    if (!x) throw new AppError('ไม่พบ Party', 'NOT_FOUND');
    var col = partyCol_(x.ActivityType);
    readAll_('Members').filter(function (m) { return m[col] === p.id; }).forEach(function (m) { var pt = {}; pt[col] = ''; updateObj_('Members', 'ID', m.ID, pt); });
    deleteObj_('Parties', 'PartyID', p.id);
    logEvent_('', '', 'PARTY_DELETE', x.PartyName, '', x.ActivityType, 'admin:' + s.username);
    return true;
  });
}
/** ย้ายสมาชิก — GVG กับ KVM แยกคอลัมน์กัน จึงไม่กระทบกัน และสมาชิกอยู่ได้ Party เดียวต่อประเภท */
function moveMember_(p, s) {
  var type = clean_(p.activityType, 3), to = clean_(p.toPartyId, 20);
  if (type !== 'GVG' && type !== 'KVM') throw new AppError('ประเภทไม่ถูกต้อง', 'VALID');
  return withLock_(function () {
    var members = readAll_('Members'), m = members.filter(function (x) { return x.ID === p.memberId; })[0];
    if (!m) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
    var col = partyCol_(type), from = m[col] || '';
    if (from === to) return { changed: false };
    var parties = readAll_('Parties'), names = {};
    parties.forEach(function (x) { names[x.PartyID] = x.PartyName; });
    if (to) {
      var t = parties.filter(function (x) { return x.PartyID === to && x.ActivityType === type && isTrue_(x.IsActive); })[0];
      if (!t) throw new AppError('ไม่พบ Party ปลายทาง', 'NOT_FOUND');
      var cnt = members.filter(function (x) { return x[col] === to; }).length;
      if (cnt >= toInt_(t.MaxMembers, 5)) throw new AppError('Party ' + t.PartyName + ' เต็มแล้ว', 'FULL');
    }
    var pt = { UpdatedAt: nowStr_() }; pt[col] = to;
    updateObj_('Members', 'ID', m.ID, pt);
    if (from) { var fp = parties.filter(function (x) { return x.PartyID === from; })[0]; if (fp && fp.LeaderID === m.ID) updateObj_('Parties', 'PartyID', from, { LeaderID: '' }); }
    logEvent_('', m.ID, 'PARTY_CHANGE', type + ':' + (names[from] || '-'), type + ':' + (names[to] || '-'), m.CharacterName, 'admin:' + s.username);
    return { changed: true };
  });
}
