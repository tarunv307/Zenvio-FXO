/**
 * Zenvio FXO feedback receiver.
 * Create this script from Extensions > Apps Script inside the destination Google Sheet.
 * Deploy as a Web app, execute as you, and allow access to anyone.
 * Keep the generated secret private and configure the same value on the server.
 */
const SECRET = 'REPLACE_WITH_A_LONG_RANDOM_SECRET';

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!payload.secret || payload.secret !== SECRET) {
      return json({ ok: false, error: 'Unauthorized' });
    }

    const f = payload.feedback || {};
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(['Submitted At', 'Rating', 'Experience', 'Section', 'Recommend', 'Feedback', 'Email']);
        sheet.setFrozenRows(1);
      }
      sheet.appendRow([
        new Date(f.submittedAt || Date.now()),
        Number(f.rating) || '',
        String(f.experience || ''),
        String(f.section || ''),
        String(f.recommend || ''),
        String(f.message || ''),
        String(f.email || ''),
      ]);
    } finally {
      lock.releaseLock();
    }

    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: 'Could not save feedback' });
  }
}

function json(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
