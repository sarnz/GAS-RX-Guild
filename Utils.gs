/** Utils.gs — ฟังก์ชันช่วยทั่วไป + Error Handler กลาง */
function AppError(message, code) { this.message = message; this.code = code || 'ERR'; }
AppError.prototype = Object.create(Error.prototype);

function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function uid_(prefix) { return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(); }
function isTrue_(v) { return String(v).toUpperCase() === 'TRUE'; }
function toInt_(v, d) { const n = parseInt(v, 10); return isNaN(n) ? (d || 0) : n; }
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max || 100); }
function bytesToHex_(b) { return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join(''); }
function constEq_(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
function dbg_(msg, obj) { Logger.log('[ROX] ' + msg + (obj ? ' ' + JSON.stringify(obj) : '')); }

function handle_(fn) {
  try { return { ok: true, data: fn() }; }
  catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message, code: e.code };
    console.error(e && e.stack ? e.stack : e);
    return { ok: false, error: 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่', code: 'INTERNAL' };
  }
}
function logEvent_(activityId, memberId, action, oldV, newV, reason, actor) {
  appendObjs_('Logs', [{ LogID: uid_('L'), ActivityID: activityId || '', MemberID: memberId || '', Action: action,
    OldValue: oldV == null ? '' : oldV, NewValue: newV == null ? '' : newV, Reason: reason || '', Timestamp: nowStr_(), Actor: actor || 'system' }]);
}
