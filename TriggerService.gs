/** TriggerService.gs — Reset อัตโนมัติ (Time-driven Trigger) */
function installResetTrigger(hour) {
  assertSetup_();
  removeResetTriggers();
  ScriptApp.newTrigger('autoResetAttendance').timeBased().atHour(hour == null ? 4 : hour).nearMinute(0).everyDays(1).inTimezone(TZ).create();
}
function removeResetTriggers() {
  assertSetup_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoResetAttendance') ScriptApp.deleteTrigger(t); });
}
/** รีเซ็ตกิจกรรม OPEN ของประเภท DEFAULT_ACTIVITY ที่วันที่ผ่านมาแล้ว (วันละครั้ง ต้องเปิด AUTO_RESET_ENABLED) */
function autoResetAttendance() {
  var set = getSettings_(), p = PropertiesService.getScriptProperties(), today = todayStr_();
  if (!isTrue_(set.AUTO_RESET_ENABLED) || p.getProperty('LAST_AUTO_RESET') === today) return;
  p.setProperty('LAST_AUTO_RESET', today);
  readAll_('Activities').filter(function (a) { return a.Status === 'OPEN' && a.ActivityType === set.DEFAULT_ACTIVITY && String(a.ActivityDate) < today; })
    .forEach(function (a) { doReset_(a.ActivityID, 'system:auto-reset'); });
}
