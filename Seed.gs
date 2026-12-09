/** Seed.gs — ข้อมูลตัวอย่าง NIGHT RAID (รันได้เมื่อยังไม่มีสมาชิก และตั้ง ALLOW_SETUP=TRUE) */
function seedDemoData() {
  assertSetup_();
  if (readAll_('Members').length) throw new Error('มีข้อมูลสมาชิกอยู่แล้ว — ยกเลิกการ Seed');
  setSettings_({ GUILD_NAME: 'NIGHT RAID' });
  var names = ['Kaizer','Aurelia','Nyx','Mira','Falco','Shade','Rook','Gear','Sage','Vex','Pixel','Brand','Lumi','Zeta','Hawk','Gale','Titan','Ember','Frost','Orion','Luna','Blaze','Raven','Storm','Echo','Jinx','Onyx','Nova','Dusk','Kira','Rune','Zen'];
  var now = nowStr_(), members = [];
  names.forEach(function (n, i) {
    members.push({ ID: 'M' + ('000' + (i + 1)).slice(-3), CharacterName: n, Job: JOBS[i % JOBS.length], Level: 150 + (i * 7) % 40,
      Role: i === 0 ? 'Leader' : i < 3 ? 'Officer' : 'Member', Party_GVG: '', Party_KVM: '', PIN_HASH: hashSecret_('1234'), IsActive: 'TRUE', CreatedAt: now, UpdatedAt: now });
  });
  var parties = [], i;
  for (i = 1; i <= 6; i++) parties.push({ PartyID: 'P-G' + i, PartyName: 'Party ' + i, ActivityType: 'GVG', LeaderID: '', MaxMembers: 5, SortOrder: i, IsActive: 'TRUE', IsReserve: 'FALSE' });
  for (i = 1; i <= 4; i++) parties.push({ PartyID: 'P-K' + i, PartyName: 'KVM ' + i, ActivityType: 'KVM', LeaderID: '', MaxMembers: 5, SortOrder: 10 + i, IsActive: 'TRUE', IsReserve: 'FALSE' });
  members.forEach(function (m, k) {
    if (k < 30) { m.Party_GVG = 'P-G' + (Math.floor(k / 5) + 1); if (k % 5 === 0) parties[Math.floor(k / 5)].LeaderID = m.ID; }
    var j = (k * 7) % 32; // สลับลำดับให้ KVM ต่างจาก GVG
    if (j < 20) { m.Party_KVM = 'P-K' + (Math.floor(k / 8) + 1); }
  });
  // กัน KVM เกินจำนวน
  var cnt = {}; members.forEach(function (m) { if (m.Party_KVM) { cnt[m.Party_KVM] = (cnt[m.Party_KVM] || 0) + 1; if (cnt[m.Party_KVM] > 5) m.Party_KVM = ''; } });
  function day(d) { return Utilities.formatDate(new Date(Date.now() + d * 864e5), TZ, 'yyyy-MM-dd'); }
  var acts = [
    { ActivityID: 'ACT-G-NOW', ActivityName: 'GVG ประจำสัปดาห์', ActivityType: 'GVG', ActivityDate: day(2), StartTime: '19:30', EndTime: '21:00', Description: 'ศึกแย่งปราสาท', Status: 'OPEN' },
    { ActivityID: 'ACT-K-NOW', ActivityName: 'KVM ประจำสัปดาห์', ActivityType: 'KVM', ActivityDate: day(3), StartTime: '20:00', EndTime: '21:00', Description: '', Status: 'OPEN' },
    { ActivityID: 'ACT-G-OLD', ActivityName: 'GVG สัปดาห์ก่อน', ActivityType: 'GVG', ActivityDate: day(-5), StartTime: '19:30', EndTime: '21:00', Description: '', Status: 'CLOSED' }
  ];
  var reasons = ['ติดงาน', 'ติดธุระ', 'ไม่ว่าง', 'ไม่สามารถเข้าเกมได้'], att = [], logs = [];
  [['ACT-G-NOW', 0], ['ACT-K-NOW', 3], ['ACT-G-OLD', 5]].forEach(function (a) {
    members.forEach(function (m, k) {
      var s = (k + a[1]) % 7, st = s <= 3 ? 'JOIN' : s === 6 ? 'ABSENT' : 'PENDING';
      if (a[0] === 'ACT-G-OLD' && st === 'PENDING') st = 'JOIN';
      if (st === 'PENDING') return;
      var rs = st === 'ABSENT' ? reasons[k % 4] : '', ts = Utilities.formatDate(new Date(Date.now() - (k % 5) * 36e5 * 7), TZ, 'yyyy-MM-dd HH:mm:ss');
      att.push({ AttendanceID: uid_('AT'), ActivityID: a[0], MemberID: m.ID, Status: st, Reason: rs, UpdatedAt: ts, UpdatedBy: 'member:' + m.CharacterName });
      logs.push({ LogID: uid_('L'), ActivityID: a[0], MemberID: m.ID, Action: st, OldValue: 'PENDING', NewValue: st + (rs ? ':' + rs : ''), Reason: rs, Timestamp: ts, Actor: 'member:' + m.CharacterName });
    });
  });
  appendObjs_('Members', members); appendObjs_('Parties', parties); appendObjs_('Activities', acts);
  appendObjs_('Attendance', att); appendObjs_('Logs', logs);
  Logger.log('Seed เสร็จ: สมาชิก ' + members.length + ' คน, PIN ทดสอบ = 1234');
}
