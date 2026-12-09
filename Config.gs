/** Config.gs — ค่าคงที่และ Schema ของระบบ */
const TZ = 'Asia/Bangkok';
const SHEETS = {
  Settings:   ['Key','Value'],
  Members:    ['ID','CharacterName','Job','Level','Role','Party_GVG','Party_KVM','PIN_HASH','IsActive','CreatedAt','UpdatedAt'],
  Parties:    ['PartyID','PartyName','ActivityType','LeaderID','MaxMembers','SortOrder','IsActive','IsReserve'],
  Activities: ['ActivityID','ActivityName','ActivityType','ActivityDate','StartTime','EndTime','Description','Status'],
  Attendance: ['AttendanceID','ActivityID','MemberID','Status','Reason','UpdatedAt','UpdatedBy'],
  Logs:       ['LogID','ActivityID','MemberID','Action','OldValue','NewValue','Reason','Timestamp','Actor'],
  Admins:     ['AdminID','Username','PasswordHash','Role','IsActive']
};
// DISCORD_WEBHOOK เก็บใน Script Properties เท่านั้น (ไม่เก็บใน Sheet)
const DEFAULT_SETTINGS = {
  GUILD_NAME: 'NIGHT RAID', GUILD_LOGO: '', MAX_PARTY_SIZE: '5', ENABLE_PIN: 'TRUE',
  ENABLE_DISCORD: 'TRUE', DISCORD_NOTIFY_JOIN: 'FALSE', DEFAULT_ACTIVITY: 'GVG',
  SHOW_MEMBER_HISTORY: 'TRUE', AUTO_RESET_ENABLED: 'FALSE', ALLOW_MEMBER_RENAME: 'TRUE'
};
const PUBLIC_SETTING_KEYS = ['GUILD_NAME','GUILD_LOGO','MAX_PARTY_SIZE','ENABLE_PIN','DEFAULT_ACTIVITY','SHOW_MEMBER_HISTORY','ALLOW_MEMBER_RENAME'];
const LIMITS = { PIN_MAX_FAIL: 5, PIN_LOCK_SEC: 900, LOGIN_MAX_FAIL: 5, SESSION_SEC: 21600, HASH_ROUNDS: 150 };
const JOBS = ['Lord Knight','Paladin','High Wizard','Professor','Sniper','Assassin Cross','Stalker','High Priest','Champion','Whitesmith','Creator'];
const ROLES = ['Member','Leader','Officer'];
const ACT_TYPES = ['GVG','KVM','EVENT'];
