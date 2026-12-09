/** Code.gs — Entry point: doGet + api() เป็นทางเข้าเดียวของ Frontend
 *  หมายเหตุความปลอดภัย: google.script.run เรียกได้เฉพาะฟังก์ชันที่ชื่อไม่ลงท้ายด้วย "_"
 *  ฟังก์ชัน Service ทั้งหมดจึงลงท้าย "_" และเข้าถึงได้ผ่าน api() ที่ตรวจสิทธิ์เท่านั้น */
function doGet(e) {
  var page = e && e.parameter && e.parameter.page === 'admin' ? 'Admin' : 'Index';
  return HtmlService.createTemplateFromFile(page).evaluate()
    .setTitle('ROX Guild Command Center')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function include_(f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }

function api(action, token, payload) {
  return handle_(function () {
    var p = payload && typeof payload === 'object' ? payload : {};
    var pub = {
      getInitialData: getInitialData_, memberSetAttendance: memberSetAttendance_,
      getMemberHistory: getMemberHistory_, memberRename: memberRename_, adminLogin: adminLogin_
    };
    var adm = {
      getAdminExtra: getAdminExtra_, getLogs: getLogs_, saveSettings: saveSettings_, saveAdmin: saveAdmin_, changePassword: changePassword_,
      saveMember: saveMember_, toggleMember: toggleMember_, deleteMember: deleteMember_, importMembers: importMembers_,
      saveParty: saveParty_, deleteParty: deleteParty_, moveMember: moveMember_,
      saveActivity: saveActivity_, adminSetAttendance: adminSetAttendance_, resetAttendance: resetAttendance_
    };
    if (action === 'adminLogout') return adminLogout_(token);
    if (Object.prototype.hasOwnProperty.call(pub, action)) return pub[action](p);
    if (Object.prototype.hasOwnProperty.call(adm, action)) return adm[action](p, requireAdmin_(token)); // ตรวจสิทธิ์ฝั่ง Backend ทุกครั้ง
    throw new AppError('ไม่พบคำสั่ง', 'BAD_ACTION');
  });
}
/** ข้อมูลเริ่มต้นแบบรวม (ไม่มี PIN_HASH / Webhook) */
function getInitialData_(p) {
  var set = getSettings_(), pubSet = {};
  PUBLIC_SETTING_KEYS.forEach(function (k) { pubSet[k] = set[k]; });
  var acts = readAll_('Activities').map(publicActivity_).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.start < b.start ? 1 : -1); });
  var id = clean_(p.activityId, 20), cur = acts.filter(function (a) { return a.id === id; })[0];
  if (!cur) {
    var today = todayStr_(), open = acts.filter(function (a) { return a.status === 'OPEN'; }).reverse();
    cur = open.filter(function (a) { return a.type === set.DEFAULT_ACTIVITY && a.date >= today; })[0] || open.filter(function (a) { return a.date >= today; })[0] || open[open.length - 1] || acts[0];
  }
  var att = cur ? readAll_('Attendance').filter(function (r) { return r.ActivityID === cur.id; })
    .map(function (r) { return { memberId: r.MemberID, status: r.Status, reason: r.Reason, updatedAt: r.UpdatedAt }; }) : [];
  return { settings: pubSet, activities: acts, activityId: cur ? cur.id : null, attendance: att,
    members: readAll_('Members').map(publicMember_),
    parties: readAll_('Parties').map(publicParty_).sort(function (a, b) { return a.sort - b.sort; }) };
}
