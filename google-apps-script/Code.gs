/**
 * Family Financial Tracker — Google Apps Script Backend for Google Sheets
 *
 * วิธีตั้งค่าแบบรวดเร็ว (2 นาที ไม่ต้องใช้ Google Cloud Console):
 * 1. สร้าง Google Sheet เปล่า 1 ไฟล์ (เช่น ชื่อ "Family Financial Tracker")
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 3. ลบโค้ดเดิมออก แล้ววางโค้ดทั้งหมดในไฟล์นี้ลงไป กดบันทึก (Ctrl+S)
 * 4. กดปุ่ม ทำให้ใช้งานได้ (Deploy) -> การทำให้ใช้งานได้รายการใหม่ (New deployment)
 * 5. เลือกประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 6. กด Deploy แล้วคัดลอก Web app URL มาใส่ในไฟล์ .env.local ของโปรเจกต์ Next.js:
 *      GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec
 * 7. (ไม่บังคับ) หากต้องการเพิ่มรหัสลับป้องกันการเข้าถึง ให้ตั้งค่า SHARED_SECRET ด้านล่าง
 *    ให้ตรงกับ GOOGLE_APPS_SCRIPT_SECRET ใน .env.local
 */

var SHARED_SECRET = ''; // เว้นว่างไว้ได้ หรือตั้งรหัสลับให้ตรงกับ GOOGLE_APPS_SCRIPT_SECRET

var SHEET_NAMES = [
  'Members',
  'Assets',
  'Liabilities',
  'Income',
  'ActualExpenses',
  'Projections',
  'Categories',
  'Settings',
];

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function doGet(e) {
  try {
    if (SHARED_SECRET) {
      var provided = (e && e.parameter && e.parameter.secret) || '';
      if (provided !== SHARED_SECRET) {
        return jsonResponse({ error: 'Unauthorized: invalid secret' });
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheets = {};

    for (var i = 0; i < SHEET_NAMES.length; i++) {
      var name = SHEET_NAMES[i];
      var sheet = ss.getSheetByName(name);
      if (sheet && sheet.getLastRow() > 0 && sheet.getLastColumn() > 0) {
        sheets[name] = sheet.getDataRange().getValues();
      } else {
        sheets[name] = [];
      }
    }

    return jsonResponse({ ok: true, sheets: sheets });
  } catch (err) {
    return jsonResponse({ error: String(err) });
  }
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (SHARED_SECRET && payload.secret !== SHARED_SECRET) {
      return jsonResponse({ error: 'Unauthorized: invalid secret' });
    }

    var sheetsPayload = payload.sheets;
    if (!sheetsPayload) {
      return jsonResponse({ error: 'Missing sheets payload' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    for (var i = 0; i < SHEET_NAMES.length; i++) {
      var name = SHEET_NAMES[i];
      var rows = sheetsPayload[name];
      if (!rows || !rows.length) continue;

      var sheet = getOrCreateSheet(ss, name);
      sheet.clearContents();

      var numCols = rows[0].length;
      // Ensure rectangular 2D array
      var normalized = rows.map(function (row) {
        var copy = [];
        for (var c = 0; c < numCols; c++) {
          copy.push(row[c] === undefined || row[c] === null ? '' : row[c]);
        }
        return copy;
      });

      sheet.getRange(1, 1, normalized.length, numCols).setValues(normalized);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, numCols).setFontWeight('bold').setBackground('#f1f5f9');
    }

    return jsonResponse({ ok: true, updatedAt: new Date().toISOString() });
  } catch (err) {
    return jsonResponse({ error: String(err) });
  }
}
