/** DiscordService.gs — Webhook อยู่ใน Script Properties (DISCORD_WEBHOOK) ไม่ส่งไป Frontend */
function notifyDiscord_(act, member, status, reason) {
  try {
    var set = getSettings_();
    if (!isTrue_(set.ENABLE_DISCORD)) return;
    if (status === 'JOIN' && !isTrue_(set.DISCORD_NOTIFY_JOIN)) return;
    if (status === 'PENDING') return;
    var url = PropertiesService.getScriptProperties().getProperty('DISCORD_WEBHOOK');
    if (!url || url.indexOf('https://discord.com/api/webhooks/') !== 0) return;
    var key = 'dc:' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [act.ActivityID, member.ID, status, reason].join('|')));
    var c = CacheService.getScriptCache();
    if (c.get(key)) return; // กันแจ้งเตือนซ้ำ
    c.put(key, '1', 600);
    var party = '-', col = act.ActivityType === 'KVM' ? 'Party_KVM' : 'Party_GVG', pid = member[col];
    if (pid) { var pp = readAll_('Parties').filter(function (x) { return x.PartyID === pid; })[0]; if (pp) party = pp.PartyName; }
    var absent = status === 'ABSENT';
    var text = (absent ? '⚠️ **MEMBER ABSENCE NOTIFICATION**' : '✅ **MEMBER JOIN CONFIRMATION**') + '\n' +
      'Guild: ' + set.GUILD_NAME + '\nActivity: ' + act.ActivityName + ' (' + act.ActivityType + ')\nCharacter: ' + member.CharacterName +
      '\nJob: ' + member.Job + '\nParty: ' + party + (absent ? '\nReason: ' + reason : '') +
      '\nTime: ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }) });
  } catch (e) { console.error('Discord error: ' + e); }
}
