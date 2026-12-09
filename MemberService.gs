/** MemberService.gs */
function publicMember_(m) {
  return { id: m.ID, name: m.CharacterName, job: m.Job, level: toInt_(m.Level, 1), role: m.Role,
    partyGVG: m.Party_GVG, partyKVM: m.Party_KVM, active: isTrue_(m.IsActive), hasPin: !!m.PIN_HASH };
}
function validateMember_(p) {
  var name = clean_(p.name, 30), job = clean_(p.job, 30), level = toInt_(p.level, 0), role = clean_(p.role, 10) || 'Member';
  if (!name) throw new AppError('กรุณากรอกชื่อตัวละคร', 'VALID');
  if (JOBS.indexOf(job) < 0) throw new AppError('อาชีพไม่ถูกต้อง', 'VALID');
  if (level < 1 || level > 200) throw new AppError('Level ต้องอยู่ระหว่าง 1-200', 'VALID');
  if (ROLES.indexOf(role) < 0) throw new AppError('Role ไม่ถูกต้อง', 'VALID');
  var pin = p.pin == null ? '' : String(p.pin).trim();
  if (pin && !/^\d{4}$/.test(pin)) throw new AppError('PIN ต้องเป็นตัวเลข 4 หลัก', 'VALID');
  return { name: name, job: job, level: level, role: role, pin: pin };
}
function saveMember_(p, s) {
  var v = validateMember_(p);
  return withLock_(function () {
    var members = readAll_('Members');
    var dup = members.filter(function (m) { return String(m.CharacterName).toLowerCase() === v.name.toLowerCase() && m.ID !== p.id; })[0];
    if (dup) throw new AppError('มีชื่อตัวละครนี้แล้ว', 'DUP');
    var now = nowStr_();
    if (p.id) {
      var old = members.filter(function (m) { return m.ID === p.id; })[0];
      if (!old) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
      var patch = { CharacterName: v.name, Job: v.job, Level: v.level, Role: v.role, UpdatedAt: now };
      if (v.pin) patch.PIN_HASH = hashSecret_(v.pin);
      if (p.active !== undefined) patch.IsActive = p.active ? 'TRUE' : 'FALSE';
      updateObj_('Members', 'ID', p.id, patch);
      logEvent_('', p.id, 'MEMBER_UPDATE', old.CharacterName + '/' + old.Job + '/' + old.Level, v.name + '/' + v.job + '/' + v.level, v.pin ? 'เปลี่ยน PIN' : '', 'admin:' + s.username);
      return { id: p.id };
    }
    var id = uid_('M');
    appendObjs_('Members', [{ ID: id, CharacterName: v.name, Job: v.job, Level: v.level, Role: v.role, Party_GVG: '', Party_KVM: '',
      PIN_HASH: v.pin ? hashSecret_(v.pin) : '', IsActive: 'TRUE', CreatedAt: now, UpdatedAt: now }]);
    logEvent_('', id, 'MEMBER_CREATE', '', v.name, '', 'admin:' + s.username);
    return { id: id };
  });
}
function toggleMember_(p, s) {
  return withLock_(function () {
    var m = readAll_('Members').filter(function (x) { return x.ID === p.id; })[0];
    if (!m) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
    var nv = isTrue_(m.IsActive) ? 'FALSE' : 'TRUE';
    updateObj_('Members', 'ID', p.id, { IsActive: nv, UpdatedAt: nowStr_() });
    logEvent_('', p.id, 'MEMBER_UPDATE', 'IsActive=' + m.IsActive, 'IsActive=' + nv, '', 'admin:' + s.username);
    return true;
  });
}
function deleteMember_(p, s) {
  requireLeader_(s);
  return withLock_(function () {
    var m = readAll_('Members').filter(function (x) { return x.ID === p.id; })[0];
    if (!m) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
    readAll_('Parties').filter(function (x) { return x.LeaderID === p.id; }).forEach(function (x) { updateObj_('Parties', 'PartyID', x.PartyID, { LeaderID: '' }); });
    deleteObj_('Members', 'ID', p.id);
    logEvent_('', p.id, 'MEMBER_DELETE', m.CharacterName, '', '', 'admin:' + s.username);
    return true;
  });
}
function importMembers_(p, s) {
  requireLeader_(s);
  var rows = p.rows || [];
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw new AppError('ต้องมีข้อมูล 1-500 แถว', 'VALID');
  return withLock_(function () {
    var names = {}; readAll_('Members').forEach(function (m) { names[String(m.CharacterName).toLowerCase()] = 1; });
    var add = [], errors = [], now = nowStr_();
    rows.forEach(function (r, i) {
      try {
        var v = validateMember_({ name: r.CharacterName, job: r.Job, level: r.Level, role: r.Role, pin: r.PIN });
        if (names[v.name.toLowerCase()]) throw new AppError('ชื่อซ้ำ');
        names[v.name.toLowerCase()] = 1;
        add.push({ ID: uid_('M'), CharacterName: v.name, Job: v.job, Level: v.level, Role: v.role, Party_GVG: '', Party_KVM: '',
          PIN_HASH: v.pin ? hashSecret_(v.pin) : '', IsActive: 'TRUE', CreatedAt: now, UpdatedAt: now });
      } catch (e) { errors.push('แถว ' + (i + 1) + ': ' + (e.message || 'ผิดพลาด')); }
    });
    appendObjs_('Members', add);
    logEvent_('', '', 'MEMBER_IMPORT', '', String(add.length), errors.length + ' error', 'admin:' + s.username);
    return { added: add.length, errors: errors.slice(0, 20) };
  });
}

/** สมาชิกเปลี่ยนชื่อตัวเอง — ต้องเปิด PIN และกรอก PIN ถูกต้อง, จำกัด 3 ครั้ง/6 ชม., ตรวจชื่อซ้ำ, บันทึก Logs */
function memberRename_(p) {
  var set = getSettings_();
  if (!isTrue_(set.ALLOW_MEMBER_RENAME)) throw new AppError('Admin ปิดการเปลี่ยนชื่อด้วยตัวเอง', 'FORBIDDEN');
  if (!isTrue_(set.ENABLE_PIN)) throw new AppError('การเปลี่ยนชื่อต้องเปิดใช้ PIN', 'FORBIDDEN');
  var name = clean_(p.newName, 30);
  if (!name) throw new AppError('กรุณากรอกชื่อใหม่', 'VALID');
  var m = readAll_('Members').filter(function (x) { return x.ID === clean_(p.memberId, 20); })[0];
  if (!m || !isTrue_(m.IsActive)) throw new AppError('ไม่พบสมาชิก', 'NOT_FOUND');
  verifyMemberPin_(m, p.pin);
  var c = CacheService.getScriptCache(), key = 'rn:' + m.ID, n = toInt_(c.get(key));
  if (n >= 3) throw new AppError('เปลี่ยนชื่อได้ไม่เกิน 3 ครั้งใน 6 ชั่วโมง', 'LIMIT');
  if (name === m.CharacterName) throw new AppError('ชื่อใหม่ซ้ำกับชื่อเดิม', 'VALID');
  return withLock_(function () {
    var dup = readAll_('Members').filter(function (x) { return String(x.CharacterName).toLowerCase() === name.toLowerCase() && x.ID !== m.ID; })[0];
    if (dup) throw new AppError('มีชื่อตัวละครนี้แล้ว', 'DUP');
    updateObj_('Members', 'ID', m.ID, { CharacterName: name, UpdatedAt: nowStr_() });
    c.put(key, String(n + 1), 21600);
    logEvent_('', m.ID, 'MEMBER_RENAME', m.CharacterName, name, '', 'member:' + m.CharacterName);
    return { name: name };
  });
}
