// The script the user pastes at script.google.com. URL and KEY are filled in when the bot sends it.
export const GS = String.raw`/**
 * Saidi and Gmail. This file holds a private key: don't share it.
 * 1. Paste all of this at script.google.com in a new project, and save.
 * 2. Choose "setup" at the top, press Run, and allow access.
 * It passes new inbox mail to your Saidi, and sends only what you approved with the Send button.
 */
const URL_ = '__URL__', KEY = '__KEY__';

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('since')) p.setProperty('since', String(Date.now()));
  GmailApp.getAliases(); // asks for the Gmail permission now
  saidi();
  ScriptApp.newTrigger('saidi').timeBased().everyMinutes(1).create();
}
function post(data) {
  const r = UrlFetchApp.fetch(URL_, { method: 'post', contentType: 'application/json', headers: { 'x-mail-key': KEY }, payload: JSON.stringify(data), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Saidi answered ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
const addr = s => { const m = String(s).match(/<([^<>]+)>\s*$/); return (m ? m[1] : String(s)).trim(); };

function saidi() {
  const now = new Date(), hour = Number(Utilities.formatDate(now, 'Africa/Nairobi', 'H'));
  if ((hour >= 23 || hour < 6) && now.getMinutes() % 5) return; // lighter at night
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const p = PropertiesService.getScriptProperties(), since = Number(p.getProperty('since')), seen = JSON.parse(p.getProperty('seen') || '[]');
    const me = Session.getEffectiveUser().getEmail().toLowerCase(), mails = [];
    GmailApp.search('in:inbox after:' + Math.floor(since / 1000 - 600), 0, 20).forEach(t => t.getMessages().forEach(m => {
      const at = m.getDate().getTime();
      if (at < since - 600000 || seen.indexOf(m.getId()) >= 0 || !m.isInInbox() || m.isDraft() || addr(m.getFrom()).toLowerCase() === me) return;
      mails.push({ id: m.getId(), thread: t.getId(), name: m.getFrom().replace(/\s*<[^<>]*>\s*$/, '').replace(/"/g, ''), to: addr(m.getReplyTo() || m.getFrom()), subject: m.getSubject(), body: m.getPlainBody().slice(0, 12000), files: m.getAttachments({ includeInlineImages: false }).map(a => a.getName()).join(', '), date: at });
    }));
    mails.sort((a, b) => a.date - b.date);
    const batch = mails.slice(0, 20), results = JSON.parse(p.getProperty('results') || '[]');
    const job = post({ mails: batch, results: results });
    p.deleteProperty('results');
    if (batch.length) { p.setProperty('seen', JSON.stringify(seen.concat(batch.map(m => m.id)).slice(-200))); p.setProperty('since', String(Math.max(since, batch[batch.length - 1].date))); }
    const out = [];
    job.ops.forEach(o => {
      try { act(o); out.push({ id: o.id, ok: true }); } catch (e) { out.push({ id: o.id, ok: false, error: String(e.message || e) }); }
      p.setProperty('results', JSON.stringify(out));
    });
    const read = [];
    job.read.forEach(id => { try { GmailApp.getMessageById(id).markRead(); } catch (e) {} read.push(id); });
    if (out.length || read.length) { post({ results: out, read: read, taking: false }); p.deleteProperty('results'); }
  } finally { lock.releaseLock(); }
}
function act(o) {
  if (o.kind === 'new') return GmailApp.sendEmail(o.to, o.subject, o.text);
  const m = GmailApp.getMessageById(o.msg);
  if (o.kind === 'reply') {
    if (addr(m.getReplyTo() || m.getFrom()).toLowerCase() !== o.to.toLowerCase()) throw new Error('the reply address changed');
    m.reply(o.text); m.markRead(); return;
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const head = ['---------- Forwarded message ---------', 'From: ' + m.getFrom(), 'Date: ' + m.getDate(), 'Subject: ' + m.getSubject(), 'To: ' + m.getTo()];
  GmailApp.sendEmail(o.to, 'Fwd: ' + m.getSubject(), (o.text ? o.text + '\n\n' : '') + head.join('\n') + '\n\n' + m.getPlainBody(), { htmlBody: (o.text ? esc(o.text).replace(/\n/g, '<br>') + '<br><br>' : '') + head.map(esc).join('<br>') + '<br><br>' + m.getBody(), attachments: m.getAttachments({ includeInlineImages: false }) });
  m.markRead();
}
`;
