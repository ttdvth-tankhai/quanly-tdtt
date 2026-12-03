/**
 * ==============================================================================
 * HỆ THỐNG QUẢN LÝ THỂ DỤC THỂ THAO
 * TRUNG TÂM DỊCH VỤ TỔNG HỢP - UBND PHƯỜNG TÂN KHAI
 * Backend Google Apps Script (REST API & Web App) - v4.4
 * ==============================================================================
 */

// ID Google Sheet của bạn trên Google Drive
const MY_SPREADSHEET_ID = '1UFPIHG-TzG5h0imx6o5-Irf3klK1fhQ226sTe34HPx8';
const DB_SHEET_NAME     = 'Database_TDTT';
const BACKUP_SHEET      = 'Backup_TDTT';
const DB_CELL           = 'A1';
const DB_META_CELL      = 'B1';
const CHUNK_SIZE        = 45000;
const MAX_BACKUPS       = 3;
const CURRENT_VERSION   = '4.5';

/**
 * ==============================================================================
 * HÀM CẤP QUYỀN KẾT NỐI INTERNET & TELEGRAM (CHẠY ĐÚNG 1 LẦN DUY NHẤT)
 * ==============================================================================
 */
function capQuyenTelegram() {
  var resp = UrlFetchApp.fetch('https://api.telegram.org');
  Logger.log('🎉 ĐÃ CẤP QUYỀN TELEGRAM THÀNH CÔNG! Mã: ' + resp.getResponseCode());
}

/**
 * ==============================================================================
 * HTTP GET HANDLER (Hỗ trợ gọi từ GitHub Pages lẫn mở trực tiếp Web App)
 * ==============================================================================
 */
function doGet(e) {
  // 1. Kiểm tra xem có tham số gọi API từ GitHub Pages không
  if (e && e.parameter && e.parameter.action) {
    var action = e.parameter.action;
    var result = {};

    try {
      if (action === 'getAppData' || action === 'load_all') {
        var data = getAppData();
        result = {
          success: true,
          status: 'success',
          data: data,
          timestamp: new Date().toISOString()
        };
      } else if (action === 'info') {
        result = {
          success: true,
          data: getStorageInfo(),
          timestamp: new Date().toISOString()
        };
      } else if (action === 'listBackups') {
        result = {
          success: true,
          data: listBackups(),
          timestamp: new Date().toISOString()
        };
      } else if (action === 'test') {
        var propsTest = PropertiesService.getScriptProperties();
        var dataTest = null;
        try { dataTest = getAppData(); } catch (eTest) {}
        var curBotTok = (propsTest.getProperty('BOT_TOKEN') || (dataTest && dataTest.telegramSettings && dataTest.telegramSettings.botToken) || '').replace(/\s+/g, '');
        var curGemKey = (propsTest.getProperty('GEMINI_API_KEY') || (dataTest && dataTest.telegramSettings && dataTest.telegramSettings.geminiApiKey) || '').trim();
        var rawModel = normalizeGeminiModeSetting(propsTest.getProperty('GEMINI_MODEL') || (dataTest && dataTest.telegramSettings && dataTest.telegramSettings.geminiModel) || 'auto');
        var lastLogRaw = propsTest.getProperty('LAST_WEBHOOK_LOG') || '';
        var lastLog = null;
        try { if (lastLogRaw) lastLog = JSON.parse(lastLogRaw); } catch (le) {}

        var verifyInfo = null;
        if (e.parameter.verify === '1') {
          verifyInfo = { tgBotOk: false, tgBotUsername: '', tgBotError: '', geminiOk: false, geminiError: '', workingGeminiModel: '', fastModels: [], proModels: [] };
          if (curBotTok) {
            try {
              var meResp = UrlFetchApp.fetch('https://api.telegram.org/bot' + encodeURIComponent(curBotTok) + '/getMe', { muteHttpExceptions: true });
              var meJson = JSON.parse(meResp.getContentText() || '{}');
              if (meJson.ok && meJson.result) {
                verifyInfo.tgBotOk = true;
                verifyInfo.tgBotUsername = meJson.result.username || '';
              } else {
                verifyInfo.tgBotError = 'HTTP ' + meResp.getResponseCode() + ': ' + (meJson.description || 'Invalid token');
              }
            } catch (meErr) {
              verifyInfo.tgBotError = meErr.toString();
            }
          } else {
            verifyInfo.tgBotError = 'Chưa có Bot Token trên Apps Script';
          }

          if (curGemKey) {
            try {
              var disc = discoverGeminiModels(curGemKey, true);
              verifyInfo.fastModels = (disc.fast || []).slice(0, 3);
              verifyInfo.proModels = (disc.pro || []).slice(0, 3);
              var testCandidates = [].concat(disc.fast || [], disc.pro || []);
              if (testCandidates.length === 0) {
                verifyInfo.geminiError = disc.error || 'Không tìm thấy model Gemini nào khả dụng cho API Key này.';
              } else {
                var lastVErr = '';
                for (var ti = 0; ti < Math.min(3, testCandidates.length); ti++) {
                  var probeM = testCandidates[ti];
                  var gmUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(probeM) + ':generateContent?key=' + encodeURIComponent(curGemKey);
                  var gmResp = UrlFetchApp.fetch(gmUrl, {
                    method: 'post',
                    contentType: 'application/json',
                    payload: JSON.stringify({ contents: [{ parts: [{ text: 'OK' }] }] }),
                    muteHttpExceptions: true
                  });
                  if (gmResp.getResponseCode() === 200) {
                    verifyInfo.geminiOk = true;
                    verifyInfo.workingGeminiModel = probeM;
                    break;
                  }
                  lastVErr = probeM + ' -> ' + extractGeminiErrorMessage(gmResp);
                }
                if (!verifyInfo.geminiOk) verifyInfo.geminiError = lastVErr || 'Lỗi kết nối Gemini';
              }
            } catch (gmErr) {
              verifyInfo.geminiError = gmErr.toString();
            }
          } else {
            verifyInfo.geminiError = 'Chưa có Gemini API Key trên Apps Script';
          }
        }

        result = {
          success: true,
          message: 'Kết nối Google Apps Script API Phường Tân Khai thành công!',
          spreadsheetId: MY_SPREADSHEET_ID,
          version: CURRENT_VERSION,
          hasBotToken: !!curBotTok,
          botTokenPrefix: curBotTok ? curBotTok.substring(0, 6) : '',
          hasGeminiKey: !!curGemKey,
          geminiModel: rawModel,
          lastWebhookLog: lastLog,
          verifyInfo: verifyInfo,
          timestamp: new Date().toISOString()
        };
      } else if (action === 'sendTelegram') {
        var token = e.parameter.botToken;
        var chat = e.parameter.chatId;
        var text = e.parameter.text || generateTelegramSummaryReport();
        var tgRes = sendTelegramMessage(token, chat, text);
        result = {
          success: true,
          message: 'Đã gửi báo cáo Telegram thành công!',
          telegramResponse: tgRes,
          timestamp: new Date().toISOString()
        };
      } else if (action === 'setupTelegramTrigger') {
        var sched = e.parameter.schedule || 'monthly_25';
        var trigRes = setupTelegramTrigger(sched);
        result = {
          success: true,
          message: trigRes.message,
          timestamp: new Date().toISOString()
        };
      } else if (action === 'saveTelegramToken') {
        var token = (e.parameter.botToken || '').replace(/\s+/g, '');
        var chat = (e.parameter.chatId || '').replace(/\s+/g, '');
        var geminiKey = (e.parameter.geminiKey || '').trim();
        var geminiModel = normalizeGeminiModeSetting(e.parameter.geminiModel || 'auto');
        var spSave = PropertiesService.getScriptProperties();
        if (token) spSave.setProperty('BOT_TOKEN', token);
        if (chat) spSave.setProperty('CHAT_ID', chat);
        if (geminiKey) spSave.setProperty('GEMINI_API_KEY', geminiKey);
        spSave.setProperty('GEMINI_MODEL', geminiModel);
        if (geminiKey || geminiModel) {
          try {
            spSave.deleteProperty('WORKING_GEMINI_MODEL');
            spSave.deleteProperty('DISCOVERED_GEMINI_MODELS_V1');
          } catch (eDel) {}
        }
        try {
          var appD = getAppData();
          if (appD) {
            if (!appD.telegramSettings) appD.telegramSettings = {};
            if (token) appD.telegramSettings.botToken = token;
            if (chat) appD.telegramSettings.chatId = chat;
            if (geminiKey) appD.telegramSettings.geminiApiKey = geminiKey;
            if (geminiModel) appD.telegramSettings.geminiModel = geminiModel;
            saveAppData(appD);
          }
        } catch (syncSheetErr) {}
        result = {
          success: true,
          version: CURRENT_VERSION,
          message: 'Đã lưu cấu hình Bot Token & Gemini vào Google Apps Script và Sheet thành công!',
          timestamp: new Date().toISOString()
        };
      } else if (action === 'setTelegramWebhook') {
        var webAppUrl = e.parameter.webAppUrl || ScriptApp.getService().getUrl();
        var spWh = PropertiesService.getScriptProperties();
        var dWh = null;
        try { dWh = getAppData(); } catch (eWh) {}
        var token = (e.parameter.botToken || '').replace(/\s+/g, '') || spWh.getProperty('BOT_TOKEN') || (dWh && dWh.telegramSettings && dWh.telegramSettings.botToken) || '';
        if (e.parameter.botToken) {
          spWh.setProperty('BOT_TOKEN', token);
        }
        var webhookRes = registerTelegramWebhook(token, webAppUrl);
        result = {
          success: true,
          message: 'Đã kích hoạt Webhook Telegram thành công!',
          webAppUrl: webAppUrl,
          telegramResponse: webhookRes,
          timestamp: new Date().toISOString()
        };
      } else {
        result = {
          success: false,
          error: 'Hành động không hợp lệ: ' + action
        };
      }
    } catch (err) {
      result = {
        success: false,
        error: err.toString()
      };
    }

    // Hỗ trợ JSONP nếu có callback
    if (e.parameter.callback) {
      return ContentService.createTextOutput(e.parameter.callback + '(' + JSON.stringify(result) + ')')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // 2. Nếu mở trực tiếp URL Web App (không truyền action), hiển thị giao diện HTML
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('UBND Phường Tân Khai - Quản lý TDTT')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      message: 'API Google Apps Script Phường Tân Khai đang hoạt động bình thường.',
      status: 'online',
      spreadsheetId: MY_SPREADSHEET_ID,
      version: CURRENT_VERSION
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * ==============================================================================
 * HTTP POST HANDLER (Nhận dữ liệu đồng bộ từ GitHub Pages lưu vào Google Sheet)
 * ==============================================================================
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Không nhận được dữ liệu (Empty payload)');
    }

    var contents = e.postData.contents;
    var body = JSON.parse(contents);

    // 1. Phân biệt Telegram Webhook (Nhận lệnh từ Telegram Bot)
    if (body.update_id || body.message || body.callback_query) {
      handleTelegramWebhook(body);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 2. Dữ liệu có thể được bọc trong field data hoặc gửi trực tiếp từ Web App
    var appData = body.data || body;
    var saveResult = saveAppData(appData);

    var response = {
      success: true,
      status: 'success',
      message: 'Đã đồng bộ thành công vào Google Sheet trên Google Drive!',
      saveResult: saveResult,
      timestamp: new Date().toISOString()
    };

    return ContentService.createTextOutput(JSON.stringify(response))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    var errorResponse = {
      success: false,
      status: 'error',
      error: 'Lỗi khi xử lý: ' + err.toString(),
      message: 'Lỗi khi xử lý: ' + err.toString(),
      timestamp: new Date().toISOString()
    };
    return ContentService.createTextOutput(JSON.stringify(errorResponse))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * ==============================================================================
 * QUẢN LÝ SPREADSHEET & SHEET LƯU TRỮ
 * ==============================================================================
 */
function getOrCreateDatabaseSheet() {
  var ss;
  try {
    ss = SpreadsheetApp.openById(MY_SPREADSHEET_ID);
  } catch (e) {
    throw new Error('Không thể mở Google Spreadsheet. Vui lòng kiểm tra lại ID (' + MY_SPREADSHEET_ID + ') và quyền truy cập: ' + e.toString());
  }

  var sheet = ss.getSheetByName(DB_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(DB_SHEET_NAME);
    sheet.getRange('A2').setValue('KHÔNG XÓA SHEET NÀY - Nơi lưu trữ dữ liệu hệ thống Quản lý TDTT Phường Tân Khai');
    sheet.getRange('A2').setFontColor('#ff0000').setFontWeight('bold');
    sheet.getRange('B2').setValue('Metadata (không xóa):');
    sheet.getRange('B2').setFontColor('#006948').setFontWeight('bold');
  }
  return sheet;
}

function getOrCreateBackupSheet() {
  var ss = SpreadsheetApp.openById(MY_SPREADSHEET_ID);
  var sheet = ss.getSheetByName(BACKUP_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(BACKUP_SHEET);
    sheet.getRange('A1').setValue('Thời gian');
    sheet.getRange('B1').setValue('Kích thước (bytes)');
    sheet.getRange('C1').setValue('Số Giải đấu');
    sheet.getRange('D1').setValue('Số CLB');
    sheet.getRange('E1').setValue('JSON (Bản sao lưu)');
    sheet.getRange('A1:E1').setFontWeight('bold').setBackground('#dbeafe');
    sheet.setColumnWidth(1, 160);
    sheet.setColumnWidth(2, 120);
    sheet.setColumnWidth(3, 100);
    sheet.setColumnWidth(4, 100);
    sheet.setColumnWidth(5, 400);
  }
  return sheet;
}

/**
 * ==============================================================================
 * ĐỌC DỮ LIỆU TỪ GOOGLE SHEET (Tự động nhận diện Chunked / Standard)
 * ==============================================================================
 */
function getAppData() {
  try {
    var sheet = getOrCreateDatabaseSheet();
    var metaRaw = sheet.getRange(DB_META_CELL).getValue();
    var a1Raw = sheet.getRange(DB_CELL).getValue();

    if ((!a1Raw || a1Raw.toString().trim() === '') && (!metaRaw || metaRaw.toString().trim() === '')) {
      return null;
    }

    // 1. Ưu tiên đọc metadata chunked (nếu dung lượng lớn)
    if (metaRaw && typeof metaRaw === 'string' && metaRaw.trim() !== '') {
      try {
        var meta = JSON.parse(metaRaw);
        if (meta && meta._chunked) {
          var count = meta.count || 0;
          var joined = '';
          for (var i = 1; i <= count; i++) {
            var chunk = sheet.getRange('A' + i).getValue();
            if (chunk) joined += chunk;
          }
          if (joined.trim() !== '') return JSON.parse(joined);
        }
      } catch (e) {
        // Fallback tiếp tục đọc ô A1 nếu metadata lỗi
      }
    }

    // 2. Đọc trực tiếp ô A1
    if (a1Raw && typeof a1Raw === 'string' && a1Raw.trim() !== '') {
      try {
        return JSON.parse(a1Raw);
      } catch (e) {
        // Ghép các chunk ở cột A nếu A1 chưa đủ
        var parts = [];
        var row = 1;
        while (row <= 100) {
          var v = sheet.getRange('A' + row).getValue();
          if (!v || String(v).trim() === '') break;
          parts.push(v);
          row++;
        }
        if (parts.length) {
          try { return JSON.parse(parts.join('')); } catch (e2) {}
        }
      }
    }

    return null;
  } catch (e) {
    Logger.log('Lỗi getAppData: ' + e.toString());
    throw new Error('Không thể đọc dữ liệu: ' + e.toString());
  }
}

/**
 * ==============================================================================
 * GHI DỮ LIỆU VÀO GOOGLE SHEET (Tự động Backup 3 bản + Chunking)
 * ==============================================================================
 */
function saveAppData(data) {
  try {
    if (!data || typeof data !== 'object') {
      throw new Error('Dữ liệu không hợp lệ');
    }

    var sheet = getOrCreateDatabaseSheet();
    var jsonStr = JSON.stringify(data);
    var size = jsonStr.length;

    // Đồng bộ cấu hình Telegram & Gemini mới nhất từ Web vào ScriptProperties
    try {
      if (data.telegramSettings) {
        var sp = PropertiesService.getScriptProperties();
        if (data.telegramSettings.botToken) sp.setProperty('BOT_TOKEN', String(data.telegramSettings.botToken).replace(/\s+/g, ''));
        if (data.telegramSettings.chatId) sp.setProperty('CHAT_ID', String(data.telegramSettings.chatId).replace(/\s+/g, ''));
        if (data.telegramSettings.geminiApiKey) sp.setProperty('GEMINI_API_KEY', String(data.telegramSettings.geminiApiKey).trim());
        if (data.telegramSettings.geminiModel) sp.setProperty('GEMINI_MODEL', String(data.telegramSettings.geminiModel).trim());
      }
    } catch (syncPropErr) {}

    // 1. Tự động sao lưu dữ liệu cũ vào sheet Backup_TDTT
    try {
      var oldData = getAppData();
      if (oldData && (oldData.activities || oldData.clubs || oldData.schedules || oldData.facilities)) {
        _saveBackup(oldData);
      }
    } catch (e) {
      Logger.log('Không thể sao lưu (bỏ qua): ' + e.toString());
    }

    // 2. Xóa vùng dữ liệu cũ (A1:A50, B1)
    sheet.getRange('A1:A50').clearContent();
    sheet.getRange(DB_META_CELL).clearContent();

    // 3. Ghi dữ liệu mới
    if (size <= CHUNK_SIZE) {
      sheet.getRange(DB_CELL).setValue(jsonStr);
      Logger.log('Đã lưu trực tiếp A1: ' + size + ' bytes');
    } else {
      var chunks = [];
      for (var i = 0; i < size; i += CHUNK_SIZE) {
        chunks.push(jsonStr.substring(i, i + CHUNK_SIZE));
      }
      for (var j = 0; j < chunks.length; j++) {
        sheet.getRange('A' + (j + 1)).setValue(chunks[j]);
      }
      var meta = {
        _chunked: true,
        count: chunks.length,
        totalSize: size,
        version: CURRENT_VERSION,
        updatedAt: new Date().toISOString()
      };
      sheet.getRange(DB_META_CELL).setValue(JSON.stringify(meta));
      Logger.log('Đã lưu dạng chunked: ' + chunks.length + ' chunks, tổng ' + size + ' bytes');
    }

    return {
      success: true,
      size: size,
      chunked: size > CHUNK_SIZE,
      version: CURRENT_VERSION,
      timestamp: new Date().toISOString()
    };
  } catch (e) {
    Logger.log('Lỗi saveAppData: ' + e.toString());
    throw new Error('Không thể lưu dữ liệu: ' + e.toString());
  }
}

/**
 * ==============================================================================
 * SAO LƯU (BACKUP) DỮ LIỆU
 * ==============================================================================
 */
function _saveBackup(data) {
  try {
    var sheet = getOrCreateBackupSheet();
    var jsonStr = JSON.stringify(data);
    var acts = (data.activities || []).length;
    var clubs = (data.clubs || []).length;

    // Chèn dòng mới ở dòng 2 (ngay sau tiêu đề)
    sheet.insertRowAfter(1);
    var r = sheet.getRange(2, 1, 1, 5);
    r.setValues([[
      new Date(),
      jsonStr.length,
      acts,
      clubs,
      jsonStr
    ]]);

    // Giữ lại đúng MAX_BACKUPS bản mới nhất
    var lastRow = sheet.getLastRow();
    if (lastRow > MAX_BACKUPS + 1) {
      sheet.deleteRows(MAX_BACKUPS + 2, lastRow - MAX_BACKUPS - 1);
    }
    Logger.log('Đã tạo bản sao lưu: ' + acts + ' giải đấu, ' + clubs + ' CLB');
  } catch (e) {
    Logger.log('Backup thất bại: ' + e.toString());
  }
}

/**
 * ==============================================================================
 * TIỆN ÍCH HỆ THỐNG & DANH SÁCH BACKUP
 * ==============================================================================
 */
function getDatabaseUrl() {
  var sheet = getOrCreateDatabaseSheet();
  return sheet.getParent().getUrl();
}

function getStorageInfo() {
  try {
    var data = getAppData();
    var jsonStr = data ? JSON.stringify(data) : '';
    var size = jsonStr.length;
    var sheet = getOrCreateDatabaseSheet();
    var metaRaw = sheet.getRange(DB_META_CELL).getValue();
    var chunked = false;
    var chunks = 1;
    if (metaRaw) {
      try {
        var m = JSON.parse(metaRaw);
        if (m && m._chunked) { chunked = true; chunks = m.count || 1; }
      } catch (e) {}
    }
    return {
      activities: data && data.activities ? data.activities.length : 0,
      clubs: data && data.clubs ? data.clubs.length : 0,
      schedules: data && data.schedules ? data.schedules.length : 0,
      facilities: data && data.facilities ? data.facilities.length : 0,
      reports: data && data.savedReports ? data.savedReports.length : 0,
      sizeBytes: size,
      sizeKB: (size / 1024).toFixed(2),
      chunked: chunked,
      chunks: chunks,
      usagePercent: ((size / 50000) * 100).toFixed(1) + '%',
      spreadsheetId: MY_SPREADSHEET_ID,
      url: getDatabaseUrl(),
      version: CURRENT_VERSION
    };
  } catch (e) {
    return { error: e.toString() };
  }
}

function listBackups() {
  try {
    var sheet = getOrCreateBackupSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];
    var rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
    var result = [];
    for (var i = 0; i < rows.length; i++) {
      result.push({
        row: i + 2,
        timestamp: rows[i][0],
        sizeBytes: rows[i][1],
        activities: rows[i][2],
        clubs: rows[i][3]
      });
    }
    return result;
  } catch (e) {
    return [];
  }
}

function restoreFromBackup(backupRow) {
  try {
    var sheet = getOrCreateBackupSheet();
    var row = backupRow || 2;
    var jsonStr = sheet.getRange(row, 5).getValue();
    if (!jsonStr) return { success: false, error: 'Không tìm thấy bản backup ở dòng ' + row };
    var data = JSON.parse(jsonStr);
    saveAppData(data);
    return { success: true, activities: (data.activities || []).length };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

/**
 * ==============================================================================
 * TỰ ĐỘNG GỬI BÁO CÁO QUA TELEGRAM BOT (Định kỳ hoặc theo yêu cầu)
 * ==============================================================================
 */
function getAlternateBotToken(excludeToken) {
  var spFallback = (PropertiesService.getScriptProperties().getProperty('BOT_TOKEN') || '').replace(/\s+/g, '');
  var sheetToken = '';
  try {
    var dd = getAppData();
    if (dd && dd.telegramSettings && dd.telegramSettings.botToken) {
      sheetToken = String(dd.telegramSettings.botToken).replace(/\s+/g, '');
    }
  } catch (eFb) {}
  if (spFallback && spFallback !== excludeToken) return spFallback;
  if (sheetToken && sheetToken !== excludeToken) return sheetToken;
  return '';
}

function stripUnsupportedTelegramHtml(htmlStr) {
  return String(htmlStr || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<[^>]+>/g, '');
}

function sendTelegramMessage(botToken, chatId, text) {
  if (!botToken || !chatId || !text) {
    throw new Error('Thiếu Bot Token, Chat ID hoặc Nội dung tin nhắn');
  }
  var cleanToken = String(botToken).replace(/\s+/g, '');
  var safeText = String(text);
  if (safeText.length > 4000) safeText = safeText.substring(0, 3980) + '\n...';

  var callSend = function(tok, msgText, useHtml) {
    var url = 'https://api.telegram.org/bot' + encodeURIComponent(tok) + '/sendMessage';
    var payload = { chat_id: chatId, text: msgText };
    if (useHtml) payload.parse_mode = 'HTML';
    return UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  };

  var response = callSend(cleanToken, safeText, true);
  var resCode = response.getResponseCode();
  var resText = response.getContentText();

  // Nếu lỗi 400 do thẻ HTML/ký tự < > & không hợp lệ trên Telegram HTML, tự gửi lại dạng plain text
  if (resCode === 400 && (resText.indexOf('parse entities') !== -1 || resText.indexOf('entity') !== -1 || resText.indexOf('tag') !== -1)) {
    response = callSend(cleanToken, stripUnsupportedTelegramHtml(safeText), false);
    resCode = response.getResponseCode();
    resText = response.getContentText();
  }

  if (resCode === 401) {
    var altToken = getAlternateBotToken(cleanToken);
    if (altToken) {
      response = callSend(altToken, safeText, true);
      resCode = response.getResponseCode();
      resText = response.getContentText();
      if (resCode === 400 && resText.indexOf('parse entities') !== -1) {
        response = callSend(altToken, stripUnsupportedTelegramHtml(safeText), false);
        resCode = response.getResponseCode();
        resText = response.getContentText();
      }
      if (resCode === 200) {
        try { PropertiesService.getScriptProperties().setProperty('BOT_TOKEN', altToken); } catch (eSp) {}
        return JSON.parse(resText);
      }
    }
  }

  if (resCode !== 200) {
    throw new Error('Lỗi gửi Telegram (HTTP ' + resCode + '): ' + resText);
  }
  return JSON.parse(resText);
}

function generateTelegramSummaryReport() {
  var data = getAppData();
  if (!data) return 'Không tìm thấy dữ liệu trên hệ thống.';
  var acts = data.activities || [];
  var clubs = data.clubs || [];
  
  // Sắp xếp giải mới nhất lên đầu
  acts.sort(function(a, b) {
    var pA = (a.date || '').split('/');
    var pB = (b.date || '').split('/');
    var dA = pA.length === 3 ? new Date(+pA[2], +pA[1]-1, +pA[0]).getTime() : 0;
    var dB = pB.length === 3 ? new Date(+pB[2], +pB[1]-1, +pB[0]).getTime() : 0;
    return dB - dA;
  });

  var totalParticipants = 0;
  var totalMedals = 0;
  var totalGold = 0, totalSilver = 0, totalBronze = 0;
  var totalBudget = 0;
  for (var i = 0; i < acts.length; i++) {
    totalParticipants += parseInt(acts[i].participants) || 0;
    totalMedals += parseInt(acts[i].totalMedals) || 0;
    totalGold += parseInt(acts[i].goldMedals) || 0;
    totalSilver += parseInt(acts[i].silverMedals) || 0;
    totalBronze += parseInt(acts[i].bronzeMedals) || 0;
    totalBudget += parseInt(acts[i].budgetTotal) || 0;
  }

  var latest = acts[0] || {};
  var today = new Date();
  var dateStr = String(today.getDate()).padStart(2, '0') + '/' + String(today.getMonth() + 1).padStart(2, '0') + '/' + today.getFullYear();

  var msg = '🏆 <b>HỆ THỐNG QUẢN LÝ TDTT - PHƯỜNG TÂN KHAI</b>\n';
  msg += '📍 <i>Trung tâm Dịch vụ tổng hợp</i>\n';
  msg += '📅 <i>Thời điểm báo cáo: ' + dateStr + '</i>\n';
  msg += '👤 <b>Người lập:</b> Cán bộ phụ trách TDTT\n';
  msg += '📤 <b>Nơi nhận:</b> Văn phòng Trung tâm Dịch vụ Tổng hợp\n\n';
  msg += '📊 <b>CHỈ SỐ TỔNG QUAN HIỆN TẠI:</b>\n';
  msg += '• Tổng giải đấu/hoạt động: <b>' + acts.length + '</b> giải\n';
  msg += '• Tổng lượt VĐV tham gia: <b>' + totalParticipants.toLocaleString('vi-VN') + '</b> lượt\n';
  msg += '• Tổng thành tích huy chương: <b>' + totalMedals + '</b> HC (' + totalGold + '🥇, ' + totalSilver + '🥈, ' + totalBronze + '🥉)\n';
  msg += '• Mạng lưới CLB cơ sở: <b>' + clubs.length + '</b> CLB\n';
  msg += '• Tổng kinh phí đã giải ngân: <b>' + totalBudget.toLocaleString('vi-VN') + ' đ</b>\n\n';

  if (latest && latest.title) {
    msg += '⭐ <b>GIẢI ĐẤU MỚI TỔ CHỨC GẦN ĐÂY NHẤT (#1):</b>\n';
    msg += '• <b>' + latest.title + '</b>\n';
    msg += '  - Mã: ' + latest.code + ' | Ngày: ' + latest.date + '\n';
    msg += '  - Quy mô: ' + (latest.participants || 0) + ' VĐV | Thành tích: ' + (latest.totalMedals || 0) + ' HC\n';
    if (latest.achievementNote) msg += '  - Điểm nhấn: ' + latest.achievementNote + '\n';
  }
  msg += '\n📌 <i>Kính báo cáo Văn phòng Trung tâm Dịch vụ Tổng hợp xem xét, theo dõi và tổng hợp.</i>';
  return msg;
}

function scheduledTelegramReportTrigger() {
  try {
    var data = getAppData();
    if (!data) return;

    var spTrigger = PropertiesService.getScriptProperties();
    var token = (spTrigger.getProperty('BOT_TOKEN') || (data.telegramSettings && data.telegramSettings.botToken) || (data.telegramConfig && data.telegramConfig.botToken) || '').replace(/\s+/g, '');
    var chat = (spTrigger.getProperty('CHAT_ID') || (data.telegramSettings && data.telegramSettings.chatId) || (data.telegramConfig && data.telegramConfig.chatId) || '6403485662').replace(/\s+/g, '');

    if (!token || !chat) {
      Logger.log('Missing Telegram Bot Token or Chat ID');
      return;
    }

    var schedules = data.telegramSchedules || [];
    var today = new Date();
    var curDay = today.getDate();

    // 1. Nhắc nhở ngắn gọn vào ngày 9 (trước BC Nhà nước) và ngày 29 (trước BC Chi bộ)
    if (curDay === 9 || curDay === 29) {
      var reminderText = (data.telegramSettings && data.telegramSettings.reminderMsg && data.telegramSettings.reminderMsg.trim()) 
        ? data.telegramSettings.reminderMsg.trim() 
        : 'Sếp ơi, ngày mai em làm báo cáo tháng, Sếp xem có gì cần bổ sung không ạ!';
      sendTelegramMessage(token, chat, reminderText);
      Logger.log('Sent reminder message on day: ' + curDay);
    }

    // 2. Chạy gửi báo cáo theo lịch cấu hình đã thiết lập (ngắn gọn, chuẩn mực)
    if (schedules.length > 0) {
      for (var s = 0; s < schedules.length; s++) {
        var sched = schedules[s];
        if (sched.enabled && (sched.dayOfMonth === curDay || sched.scheduleType === 'daily')) {
          var isParty = sched.mode === 'party';
          var repType = isParty ? 'Chi bộ' : 'công tác Thể dục Thể thao';
          var curM = today.getMonth() + 1;
          var curY = today.getFullYear();
          var timeTitle = 'tháng ' + curM + ' năm ' + curY;
          if (sched.period === 'quarter') {
            timeTitle = 'Quý ' + Math.floor((curM - 1) / 3 + 1) + ' năm ' + curY;
          } else if (sched.period === 'year') {
            timeTitle = 'năm ' + curY;
          }
          var msg = 'Em gửi sếp báo cáo ' + repType + ' ' + timeTitle + ' ạ!';
          sendTelegramMessage(token, chat, msg);
          Logger.log('Sent Telegram schedule: ' + sched.name);
        }
      }
    } else {
      var msg = 'Em gửi sếp báo cáo công tác Thể dục Thể thao tháng ' + (today.getMonth() + 1) + ' năm ' + today.getFullYear() + ' ạ!';
      sendTelegramMessage(token, chat, msg);
      Logger.log('Sent default Telegram report message.');
    }
  } catch (e) {
    Logger.log('Error in scheduledTelegramReportTrigger: ' + e.toString());
  }
}

function sendTelegramDocument(botToken, chatId, fileBlob, filename, caption) {
  if (!botToken || !chatId || !fileBlob) {
    throw new Error('Thiếu Bot Token, Chat ID hoặc fileBlob');
  }
  var cleanToken = String(botToken).replace(/\s+/g, '');
  var namedBlob = fileBlob.setName(filename);
  var callDoc = function(tok, capText, useHtml) {
    var url = 'https://api.telegram.org/bot' + encodeURIComponent(tok) + '/sendDocument';
    var payload = {
      chat_id: chatId,
      document: namedBlob,
      caption: capText || ''
    };
    if (useHtml) payload.parse_mode = 'HTML';
    return UrlFetchApp.fetch(url, {
      method: 'post',
      payload: payload,
      muteHttpExceptions: true
    });
  };
  var response = callDoc(cleanToken, caption, true);
  var code = response.getResponseCode();
  var text = response.getContentText();
  if (code === 400 && text.indexOf('parse entities') !== -1) {
    response = callDoc(cleanToken, stripUnsupportedTelegramHtml(caption), false);
    code = response.getResponseCode();
    text = response.getContentText();
  }
  if (code === 401) {
    var altToken = getAlternateBotToken(cleanToken);
    if (altToken) {
      response = callDoc(altToken, caption, true);
      code = response.getResponseCode();
      text = response.getContentText();
      if (code === 200) {
        try { PropertiesService.getScriptProperties().setProperty('BOT_TOKEN', altToken); } catch (eSp) {}
      }
    }
  }
  if (code !== 200) {
    throw new Error('Lỗi gửi file Telegram (HTTP ' + code + '): ' + text);
  }
  return JSON.parse(text);
}

function setupTelegramTrigger(scheduleType) {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'scheduledTelegramReportTrigger') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  if (!scheduleType || scheduleType === 'disabled') {
    return { success: true, message: 'Đã hủy lịch gửi báo cáo tự động.' };
  }

  if (scheduleType === 'weekly_monday') {
    ScriptApp.newTrigger('scheduledTelegramReportTrigger')
      .timeBased()
      .onWeekDay(ScriptApp.WeekDay.MONDAY)
      .atHour(8)
      .create();
  } else {
    // Mặc định chạy vào ngày 25 hàng tháng lúc 8h sáng
    ScriptApp.newTrigger('scheduledTelegramReportTrigger')
      .timeBased()
      .onMonthDay(25)
      .atHour(8)
      .create();
  }

  return { success: true, message: 'Đã kích hoạt lịch tự động gửi báo cáo Telegram (' + scheduleType + ').' };
}

/**
 * ==============================================================================
 * TRỢ LÝ ẢO TELEGRAM 2 CHIỀU (INTERACTIVE BOT - NHẬN LỆNH & THÊM GIẢI QUA TIN NHẮN)
 * ==============================================================================
 */

/**
 * Đăng ký Webhook Telegram liên kết với Google Apps Script Web App
 */
function registerTelegramWebhook(token, webAppUrl) {
  if (!token || !webAppUrl) {
    throw new Error('Thiếu Bot Token hoặc Web App URL');
  }
  var url = 'https://api.telegram.org/bot' + encodeURIComponent(token) + '/setWebhook?url=' + encodeURIComponent(webAppUrl);
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  return JSON.parse(resp.getContentText());
}

/**
 * Kiểm tra & đánh dấu update_id chống Telegram gửi lặp / spam webhook
 */
function markAndCheckDuplicateUpdate(updateId) {
  if (!updateId) return false;
  var key = 'tg_upd_' + String(updateId);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(4000);
    var cache = CacheService.getScriptCache();
    if (cache.get(key)) {
      return true;
    }
    var props = PropertiesService.getScriptProperties();
    var recentRaw = props.getProperty('TG_RECENT_UPDATES') || '[]';
    var recent = [];
    try { recent = JSON.parse(recentRaw); } catch (e) { recent = []; }
    if (recent.indexOf(updateId) !== -1) {
      cache.put(key, '1', 21600);
      return true;
    }
    cache.put(key, '1', 21600);
    recent.push(updateId);
    if (recent.length > 40) recent = recent.slice(recent.length - 40);
    props.setProperty('TG_RECENT_UPDATES', JSON.stringify(recent));
    return false;
  } catch (e) {
    return false;
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/**
 * Tải file từ Telegram (Ảnh, Voice Audio, PDF) sang Base64 để gửi cho Gemini Multimodal
 */
function downloadTelegramFileAsBase64(botToken, fileId) {
  try {
    var infoUrl = 'https://api.telegram.org/bot' + encodeURIComponent(botToken) + '/getFile?file_id=' + encodeURIComponent(fileId);
    var infoResp = UrlFetchApp.fetch(infoUrl, { muteHttpExceptions: true });
    var infoJson = JSON.parse(infoResp.getContentText());
    if (!infoJson.ok || !infoJson.result || !infoJson.result.file_path) return null;

    var fileUrl = 'https://api.telegram.org/file/bot' + encodeURIComponent(botToken) + '/' + infoJson.result.file_path;
    var fileResp = UrlFetchApp.fetch(fileUrl, { muteHttpExceptions: true });
    if (fileResp.getResponseCode() !== 200) return null;

    var blob = fileResp.getBlob();
    var bytes = blob.getBytes();
    if (bytes.length > 8 * 1024 * 1024) return null;
    return {
      base64: Utilities.base64Encode(bytes),
      mimeType: blob.getContentType() || 'application/octet-stream',
      filePath: infoJson.result.file_path
    };
  } catch (e) {
    Logger.log('downloadTelegramFileAsBase64 err: ' + e.toString());
    return null;
  }
}

function saveWebhookDebugLog(info) {
  try {
    info.at = new Date().toISOString();
    PropertiesService.getScriptProperties().setProperty('LAST_WEBHOOK_LOG', JSON.stringify(info));
  } catch (e) {}
}

/**
 * Xử lý sự kiện tin nhắn người dùng gửi tới Bot qua Webhook
 */
function handleTelegramWebhook(update) {
  var debugLog = { updateId: update && update.update_id, stage: 'start' };
  try {
    if (!update || !update.message) {
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // CHỐNG SPAM / GỬI LẶP TIN NHẮN: Khóa và ghi nhận update_id ngay lập tức trước khi xử lý
    if (markAndCheckDuplicateUpdate(update.update_id)) {
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    var msgObj = update.message;
    // Bỏ qua tin nhắn tồn đọng quá 5 phút bị Telegram tự gửi lại
    if (msgObj.date && (Math.floor(Date.now() / 1000) - msgObj.date > 300)) {
      debugLog.stage = 'skipped_stale_msg';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    var chatId = String(msgObj.chat.id);
    var rawText = (msgObj.text || msgObj.caption || '').trim();
    var lowerText = rawText.toLowerCase();

    var scriptProps = PropertiesService.getScriptProperties();
    var data = getAppData() || {};
    var token = String(scriptProps.getProperty('BOT_TOKEN') || (data.telegramSettings && data.telegramSettings.botToken) || '').replace(/\s+/g, '');
    var myChatId = String(scriptProps.getProperty('CHAT_ID') || (data.telegramSettings && data.telegramSettings.chatId) || '6403485662').replace(/\s+/g, '');
    debugLog.chatId = chatId;
    debugLog.myChatId = myChatId;
    debugLog.tokenPrefix = token ? String(token).substring(0, 6) : '';
    debugLog.textPreview = rawText.substring(0, 60);
    if (!token) {
      debugLog.stage = 'no_bot_token';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 1. Kiểm tra quyền hạn bảo mật (Tuyệt đối không hiển thị tên thật)
    if (chatId !== myChatId) {
      sendTelegramMessage(token, chatId, '⚠️ <b>TRUY CẬP BỊ TỪ CHỐI</b>\n\nXin lỗi, tôi là trợ lý nghiệp vụ độc quyền của <b>Bộ phận Thể dục Thể thao Phường Tân Khai</b>.');
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 1B. XỬ LÝ ẢNH CHỤP CÔNG VĂN / TIN NHẮN THOẠI (VOICE) / TÀI LIỆU PDF BẰNG GEMINI MULTIMODAL
    var geminiKey = String(scriptProps.getProperty('GEMINI_API_KEY') || (data.telegramSettings && data.telegramSettings.geminiApiKey) || '').trim();
    var hasMedia = !!(msgObj.photo || msgObj.voice || msgObj.audio || msgObj.document);
    if (hasMedia) {
      if (!geminiKey) {
        sendTelegramMessage(token, chatId, '📎 Em đã nhận được tệp/ảnh/thoại, nhưng Sếp chưa gắn <b>Gemini AI API Key</b> trong phần Cài đặt trên Web nên em chưa đọc được nội dung ạ.');
        return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
      }

      var fileId = null;
      var forcedMime = null;
      var mediaKind = 'image';
      if (msgObj.photo && msgObj.photo.length) {
        fileId = msgObj.photo[msgObj.photo.length - 1].file_id;
        forcedMime = 'image/jpeg';
        mediaKind = 'image';
      } else if (msgObj.voice) {
        fileId = msgObj.voice.file_id;
        forcedMime = 'audio/ogg';
        mediaKind = 'voice';
      } else if (msgObj.audio) {
        fileId = msgObj.audio.file_id;
        forcedMime = msgObj.audio.mime_type || 'audio/mpeg';
        mediaKind = 'voice';
      } else if (msgObj.document) {
        var docMime = msgObj.document.mime_type || '';
        if (docMime.indexOf('image/') === 0 || docMime === 'application/pdf') {
          fileId = msgObj.document.file_id;
          forcedMime = docMime;
          mediaKind = docMime === 'application/pdf' ? 'pdf' : 'image';
        }
      }

      if (fileId) {
        var mediaData = downloadTelegramFileAsBase64(token, fileId);
        if (!mediaData) {
          sendTelegramMessage(token, chatId, '⚠️ Em không tải được tệp/tin nhắn thoại này từ Telegram (hoặc dung lượng vượt quá 8MB). Sếp thử gửi lại nhé!');
          return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
        }
        if (forcedMime) mediaData.mimeType = forcedMime;
        mediaData.mediaKind = mediaKind;
        var aiMediaOk = handleGeminiAISecretary(rawText, data, token, chatId, geminiKey, mediaData);
        if (!aiMediaOk) {
          sendTelegramMessage(token, chatId, '⚠️ Gemini AI hiện chưa phân tích được tệp này. Sếp kiểm tra lại API Key hoặc gửi kèm ghi chú ngắn giúp em nhé.');
        }
        return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
      }
    }

    // 2. NHÓM LỆNH: YÊU CẦU MẪU ĐIỀN FORM THÊM GIẢI ĐẤU
    if (lowerText === '/themgiai' || lowerText === 'thêm giải' || lowerText === 'them giai' || lowerText === 'cập nhật giải' || lowerText === 'cap nhat giai' || lowerText === 'nhập giải' || lowerText === 'nhap giai') {
      var template = '📝 <b>MẪU CẬP NHẬT GIẢI ĐẤU MỚI</b>\n\n' +
                     'Sếp bấm giữ để <b>Sao chép (Copy)</b> mẫu bên dưới, sửa lại thông tin thực tế rồi gửi lại cho em nhé:\n\n' +
                     '<code>Tên giải: \n' +
                     'Ngày: 15/10/2026\n' +
                     'Bộ môn: Bóng đá\n' +
                     'Số VĐV: 60\n' +
                     'Địa điểm: Trung tâm DVTH Phường Tân Khai\n' +
                     'Huy chương: 1 vàng, 1 bạc, 2 đồng\n' +
                     'Kinh phí: 15.000.000\n' +
                     'Ghi chú: Đạt giải Nhất toàn đoàn</code>';
      sendTelegramMessage(token, chatId, template);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 3. NHÓM LỆNH: NHẬN DỮ LIỆU ĐIỀN FORM VỪA GỬI ĐỂ LƯU VÀO HỆ THỐNG
    if (lowerText.indexOf('tên giải:') !== -1 || lowerText.indexOf('ten giai:') !== -1 || (lowerText.indexOf('tên:') !== -1 && lowerText.indexOf('ngày:') !== -1)) {
      var addRes = parseAndAddNewActivity(rawText, data);
      if (addRes.success) {
        saveAppData(data);
        var act = addRes.activity;
        var reply = '✅ <b>ĐÃ THÊM GIẢI ĐẤU THÀNH CÔNG VÀO HỆ THỐNG!</b>\n\n' +
                    '🏆 <b>Tên giải:</b> ' + act.title + '\n' +
                    '🏷️ <b>Mã giải:</b> ' + act.code + ' (Vị trí #1 Mới nhất)\n' +
                    '📅 <b>Ngày tổ chức:</b> ' + act.date + '\n' +
                    '⚽ <b>Bộ môn:</b> ' + act.sport + '\n' +
                    '👥 <b>Quy mô:</b> ' + act.participants + ' VĐV | 📍 ' + act.location + '\n' +
                    '🥇 <b>Thành tích:</b> ' + formatMedalsClearTextGAS(act) + '\n' +
                    (act.achievementNote ? ('⭐ <b>Điểm nhấn:</b> ' + act.achievementNote + '\n') : '') +
                    '💰 <b>Kinh phí:</b> ' + (act.budgetTotal || 0).toLocaleString('vi-VN') + ' đ\n\n' +
                    '🌐 <i>Dữ liệu đã tự động đồng bộ lên Google Sheet & hệ thống web!</i>';
        sendTelegramMessage(token, chatId, reply);
      } else {
        sendTelegramMessage(token, chatId, '⚠️ <b>Lỗi khi thêm giải:</b> ' + addRes.error + '\n\nSếp hãy kiểm tra lại mẫu form hoặc gõ <b>Thêm giải</b> để lấy lại mẫu chuẩn nhé.');
      }
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 3B. NHÓM LỆNH: XÓA GIẢI ĐẤU
    if (lowerText.indexOf('xóa giải') === 0 || lowerText.indexOf('xoa giai') === 0 || lowerText.indexOf('/xoagiai') === 0) {
      var queryDel = rawText.replace(/^\/?(xóa|xoa)\s*(giải|giai)?\s*/i, '').trim();
      if (!queryDel) {
        sendTelegramMessage(token, chatId, '⚠️ Sếp hãy ghi kèm Mã giải hoặc Tên giải cần xóa.\nVí dụ: <code>Xóa giải T-28</code> hoặc <code>Xóa giải Dân vũ</code>');
        return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
      }
      var delRes = deleteActivityByQuery(queryDel, data);
      if (delRes.success) {
        saveAppData(data);
        sendTelegramMessage(token, chatId, '🗑️ <b>ĐÃ XÓA GIẢI ĐẤU KHỎI HỆ THỐNG!</b>\n\n• <b>' + delRes.deleted.code + '</b> - ' + delRes.deleted.title + ' (' + delRes.deleted.date + ')\n\n🌐 <i>Đã ghi nhận đồng bộ xóa sang Web & Google Drive.</i>');
      } else {
        sendTelegramMessage(token, chatId, '⚠️ ' + delRes.error);
      }
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 3C. NHÓM LỆNH: SỬA / CẬP NHẬT GIẢI ĐẤU
    if (lowerText.indexOf('sửa giải') === 0 || lowerText.indexOf('sua giai') === 0 || lowerText.indexOf('/suagiai') === 0) {
      var updRes = updateActivityFromCommand(rawText, data);
      if (updRes.success) {
        saveAppData(data);
        var uAct = updRes.activity;
        sendTelegramMessage(token, chatId, '✏️ <b>ĐÃ CẬP NHẬT THÔNG TIN GIẢI ĐẤU!</b>\n\n🏷️ <b>' + uAct.code + '</b> - ' + uAct.title + '\n📅 Ngày: ' + uAct.date + ' | 👥 VĐV: ' + uAct.participants + '\n🥇 Thành tích: ' + formatMedalsClearTextGAS(uAct) + (uAct.achievementNote ? ('\n⭐ Ghi chú: ' + uAct.achievementNote) : '') + '\n\n🌐 <i>Số liệu mới đã sẵn sàng để xuất báo cáo!</i>');
      } else {
        sendTelegramMessage(token, chatId, '⚠️ ' + updRes.error + '\n\nCú pháp mẫu: <code>Sửa giải T-29 | VĐV: 90 | Huy chương: 1 vàng | Ghi chú: Vô địch</code>');
      }
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 3D. NHÓM LỆNH: RÀ SOÁT & KIỂM TRA SAI SÓT DỮ LIỆU / BÁO CÁO
    if (lowerText.indexOf('rà soát') === 0 || lowerText.indexOf('ra soat') === 0 || lowerText.indexOf('kiểm tra báo cáo') === 0 || lowerText === '/rasoat' || lowerText === 'rà soát chưa') {
      var auditMsg = auditSystemDataAndReport(data, lowerText);
      sendTelegramMessage(token, chatId, auditMsg);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 4. NHÓM LỆNH: MENU HƯỚNG DẪN CHỈ KHI GÕ ĐÚNG LỆNH CHÀO/MENU (Tránh lặp spam)
    if (lowerText === '/start' || lowerText === '/help' || lowerText === 'menu' || lowerText === 'hướng dẫn' || lowerText === 'huong dan' || lowerText === 'hi' || lowerText === 'hello') {
      var helpMsg = '👋 <b>KÍNH CHÀO SẾP!</b>\n' +
                    '<i>Em là Trợ lý AI Gemini Quản lý TDTT Phường Tân Khai.</i>\n\n' +
                    'Sếp có thể nhắn chữ, <b>gửi ảnh công văn</b> hoặc <b>nhắn tin thoại (Voice)</b> cho em:\n\n' +
                    '1️⃣ <b>Thêm / Sửa / Xóa giải:</b> Nhắn tự nhiên hoặc <code>Thêm giải</code> · <code>Xóa giải T-28</code> · <code>Sửa giải T-29 | VĐV: 90</code>\n' +
                    '2️⃣ <b>Đọc ảnh công văn / Tin nhắn thoại:</b> Gửi thẳng ảnh điều lệ hoặc giữ mic nói để em tự tạo giải/tóm tắt\n' +
                    '3️⃣ <b>Rà soát & Xuất báo cáo:</b> <code>Rà soát báo cáo</code> · <code>Báo cáo chi bộ tháng 9</code> · <code>Báo cáo TDTT tháng 10</code>\n' +
                    '4️⃣ <b>Soạn văn bản:</b> <i>"Soạn tờ trình xin kinh phí giải bóng đá 20 triệu"</i> (gửi file Word)\n' +
                    '5️⃣ <b>KPI · Giải mới nhất · CLB · Hỏi đáp:</b> Gõ <code>KPI</code>, <code>Mới nhất</code>, <code>CLB</code> hoặc hỏi tự nhiên bất kỳ!';
      sendTelegramMessage(token, chatId, helpMsg);
      debugLog.stage = 'quick_menu_ok';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 4B. CÁC LỆNH TRA CỨU / XUẤT FILE NHANH TỨC THÌ (Chạy trực tiếp 0.2s, không tốn quota Gemini)
    if (lowerText === '/kpi' || lowerText === 'kpi' || lowerText === 'tiến độ' || lowerText === 'tien do' || lowerText === 'chỉ tiêu' || lowerText === 'chi tieu' || lowerText === 'chỉ tiêu năm') {
      sendTelegramMessage(token, chatId, generateKpiStatusMessage(data));
      debugLog.stage = 'quick_kpi_ok';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    if (lowerText === '/latest' || lowerText === 'mới nhất' || lowerText === 'moi nhat' || lowerText === 'giải mới nhất' || lowerText === 'giai moi nhat') {
      var actsQuick = data.activities || [];
      if (actsQuick.length === 0) {
        sendTelegramMessage(token, chatId, 'Hệ thống hiện chưa ghi nhận giải đấu nào.');
      } else {
        var topQ = actsQuick[0];
        var topQMsg = '⭐ <b>GIẢI ĐẤU MỚI TỔ CHỨC GẦN ĐÂY NHẤT (#1):</b>\n\n' +
                      '🏆 <b>' + topQ.title + '</b>\n' +
                      '🏷️ Mã giải: <b>' + topQ.code + '</b> | Ngày: <b>' + topQ.date + '</b>\n' +
                      '⚽ Bộ môn: ' + topQ.sport + ' | Cấp độ: ' + topQ.category + '\n' +
                      '👥 Quy mô: ' + (topQ.participants || 0) + ' VĐV | 📍 ' + topQ.location + '\n' +
                      '🥇 Thành tích: ' + formatMedalsClearTextGAS(topQ) + '\n' +
                      (topQ.achievementNote ? ('🎖️ Điểm nhấn: ' + topQ.achievementNote + '\n') : '') +
                      '💰 Kinh phí: ' + (topQ.budgetTotal || 0).toLocaleString('vi-VN') + ' đ\n\n' +
                      '📌 <i>Đang xếp ở vị trí số 1 trên hệ thống.</i>';
        sendTelegramMessage(token, chatId, topQMsg);
      }
      debugLog.stage = 'quick_latest_ok';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    if (lowerText === '/clb' || lowerText === 'clb' || lowerText === 'danh bạ' || lowerText === 'danh ba' || lowerText === 'danh bạ clb') {
      var clubsQ = data.clubs || [];
      var clbQMsg = '🤝 <b>MẠNG LƯỚI CÂU LẠC BỘ TDTT CƠ SỞ (' + clubsQ.length + ' CLB):</b>\n\n';
      for (var cq = 0; cq < clubsQ.length; cq++) {
        var clbQ = clubsQ[cq];
        clbQMsg += (cq + 1) + '. <b>' + clbQ.name + '</b> (' + (clbQ.membersCount || 0) + ' HV)\n' +
                  '   👤 Chủ nhiệm: ' + (clbQ.leader || clbQ.leaderName || 'Đang cập nhật') + ' - 📞 <code>' + (clbQ.phone || clbQ.leaderPhone || 'Chưa có SĐT') + '</code>\n';
      }
      sendTelegramMessage(token, chatId, clbQMsg);
      debugLog.stage = 'quick_clb_ok';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // Lệnh xuất báo cáo nhanh dạng trực tiếp (chỉ bắt câu lệnh xuất báo cáo rõ ràng, không chứa dấu ? hoặc từ phân tích/sửa)
    var isDirectExportReport = (lowerText.indexOf('?') === -1) &&
      (lowerText.indexOf('báo cáo') !== -1 || lowerText.indexOf('bao cao') !== -1) &&
      !/(sai|thiếu|nhận xét|phân tích|tóm tắt|sửa|xóa|vì sao|tại sao|có gì)/i.test(lowerText) &&
      /(tháng|thg|quý|quy|chi bộ|chi bo|tdtt|nhà nước)/i.test(lowerText);
    if (isDirectExportReport) {
      var isPartyQ = lowerText.indexOf('chi bộ') !== -1 || lowerText.indexOf('chi bo') !== -1 || lowerText.indexOf('chibo') !== -1;
      var curMQ = new Date().getMonth() + 1;
      var curYQ = new Date().getFullYear();
      var monthMatchQ = lowerText.match(/tháng\s*(\d+)/i) || lowerText.match(/thg\s*(\d+)/i) || lowerText.match(/\bt\s*(\d+)\b/i);
      if (monthMatchQ && monthMatchQ[1]) curMQ = parseInt(monthMatchQ[1], 10);
      var quarterMatchQ = lowerText.match(/quý\s*(\d+)/i) || lowerText.match(/quy\s*(\d+)/i) || lowerText.match(/\bq\s*(\d+)\b/i);
      var isQuarterQ = !!quarterMatchQ;
      var curQQ = isQuarterQ ? parseInt(quarterMatchQ[1], 10) : 1;
      var yearMatchQ = lowerText.match(/năm\s*(\d{4})/i);
      if (yearMatchQ && yearMatchQ[1]) curYQ = parseInt(yearMatchQ[1], 10);
      var repTypeQ = isPartyQ ? 'Chi bộ' : 'công tác Thể dục Thể thao';
      var timeTextQ = isQuarterQ ? ('Quý ' + curQQ + ' năm ' + curYQ) : ('tháng ' + curMQ + ' năm ' + curYQ);
      var wordBlobQ = generateReportWordBlob(data, isPartyQ, isQuarterQ ? 'quarter' : 'month', curMQ, curQQ, curYQ);
      var fileNameQ = 'BaoCao_' + (isPartyQ ? 'ChiBo' : 'TDTT') + '_' + (isQuarterQ ? ('Q' + curQQ) : ('T' + curMQ)) + '_' + curYQ + '_TanKhai.doc';
      sendTelegramDocument(token, chatId, wordBlobQ, fileNameQ, 'Em gửi Sếp báo cáo ' + repTypeQ + ' ' + timeTextQ + ' ạ!');
      debugLog.stage = 'quick_report_ok';
      saveWebhookDebugLog(debugLog);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 5. TRỢ LÝ AI GEMINI (Xử lý mọi câu tự nhiên: hỏi đáp thống kê, rà soát, thêm/sửa/xóa, CLB/CSVC/Kinh phí, soạn văn bản)
    if (geminiKey) {
      debugLog.stage = 'calling_gemini';
      var aiHandled = handleGeminiAISecretary(rawText, data, token, chatId, geminiKey, null, debugLog);
      if (aiHandled) {
        debugLog.stage = 'gemini_success';
        saveWebhookDebugLog(debugLog);
        return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
      }
      debugLog.stage = 'gemini_failed';
      saveWebhookDebugLog(debugLog);
      sendTelegramMessage(token, chatId, '⚠️ Kết nối tới Gemini AI chưa thành công (' + (debugLog.geminiError || 'Kiểm tra lại Gemini API Key / hạn mức') + '). Sếp gõ <code>menu</code> để dùng các lệnh nhanh nhé!');
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    // 6. FALLBACK NHANH KHI CHƯA GẮN GEMINI KEY
    if (lowerText.indexOf('báo cáo') !== -1 || lowerText.indexOf('bao cao') !== -1) {
      var isParty = lowerText.indexOf('chi bộ') !== -1 || lowerText.indexOf('chibo') !== -1;
      var curM = new Date().getMonth() + 1;
      var curY = new Date().getFullYear();
      var monthMatch = lowerText.match(/tháng\s*(\d+)/i) || lowerText.match(/thg\s*(\d+)/i) || lowerText.match(/t\s*(\d+)/i);
      if (monthMatch && monthMatch[1]) curM = parseInt(monthMatch[1]);
      var quarterMatch = lowerText.match(/quý\s*(\d+)/i) || lowerText.match(/quy\s*(\d+)/i) || lowerText.match(/q\s*(\d+)/i);
      var isQuarter = !!quarterMatch;
      var curQ = isQuarter ? parseInt(quarterMatch[1]) : 1;
      var repType = isParty ? 'Chi bộ' : 'công tác Thể dục Thể thao';
      var timeText = isQuarter ? ('Quý ' + curQ + ' năm ' + curY) : ('tháng ' + curM + ' năm ' + curY);
      var wordBlob = generateReportWordBlob(data, isParty, isQuarter ? 'quarter' : 'month', curM, curQ, curY);
      var fileName = 'BaoCao_' + (isParty ? 'ChiBo' : 'TDTT') + '_' + (isQuarter ? ('Q' + curQ) : ('T' + curM)) + '_' + curY + '_TanKhai.doc';
      sendTelegramDocument(token, chatId, wordBlob, fileName, 'Em gửi sếp báo cáo ' + repType + ' ' + timeText + ' ạ!');
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    if (lowerText === '/kpi' || lowerText === 'kpi' || lowerText.indexOf('tiến độ') !== -1 || lowerText.indexOf('chỉ tiêu') !== -1) {
      sendTelegramMessage(token, chatId, generateKpiStatusMessage(data));
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    if (lowerText.indexOf('mới nhất') !== -1 || lowerText.indexOf('moi nhat') !== -1 || lowerText === '/latest') {
      var acts = data.activities || [];
      if (acts.length === 0) {
        sendTelegramMessage(token, chatId, 'Hệ thống hiện chưa ghi nhận giải đấu nào.');
      } else {
        var top1 = acts[0];
        var top1Msg = '⭐ <b>GIẢI ĐẤU MỚI TỔ CHỨC GẦN ĐÂY NHẤT (#1):</b>\n\n' +
                      '🏆 <b>' + top1.title + '</b>\n' +
                      '🏷️ Mã giải: <b>' + top1.code + '</b> | Ngày: <b>' + top1.date + '</b>\n' +
                      '⚽ Bộ môn: ' + top1.sport + ' | Cấp độ: ' + top1.category + '\n' +
                      '👥 Quy mô: ' + (top1.participants || 0) + ' VĐV | 📍 ' + top1.location + '\n' +
                      '🥇 Thành tích: ' + formatMedalsClearTextGAS(top1) + '\n' +
                      (top1.achievementNote ? ('🎖️ Điểm nhấn: ' + top1.achievementNote + '\n') : '') +
                      '💰 Kinh phí: ' + (top1.budgetTotal || 0).toLocaleString('vi-VN') + ' đ\n\n' +
                      '📌 <i>Đang xếp ở vị trí số 1 trên hệ thống.</i>';
        sendTelegramMessage(token, chatId, top1Msg);
      }
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    if (lowerText.indexOf('clb') !== -1 || lowerText.indexOf('danh bạ') !== -1 || lowerText.indexOf('danh ba') !== -1) {
      var clubs = data.clubs || [];
      var clbMsg = '🤝 <b>MẠNG LƯỚI CÂU LẠC BỘ TDTT CƠ SỞ (' + clubs.length + ' CLB):</b>\n\n';
      for (var c = 0; c < clubs.length; c++) {
        var clb = clubs[c];
        clbMsg += (c + 1) + '. <b>' + clb.name + '</b> (' + (clb.membersCount || 0) + ' HV)\n' +
                  '   👤 Chủ nhiệm: ' + (clb.leader || clb.leaderName || 'Đang cập nhật') + ' - 📞 <code>' + (clb.phone || clb.leaderPhone || 'Chưa có SĐT') + '</code>\n';
      }
      sendTelegramMessage(token, chatId, clbMsg);
      return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
    }

    sendTelegramMessage(token, chatId, '💡 Sếp gắn <b>Gemini API Key</b> trong phần Cài đặt trên Web để em hiểu câu nói tự nhiên, đọc ảnh & nghe tin nhắn thoại nhé! Hoặc gõ <code>menu</code> để xem danh sách lệnh nhanh.');
    return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);

  } catch (err) {
    debugLog.stage = 'exception';
    debugLog.error = err.toString();
    saveWebhookDebugLog(debugLog);
    Logger.log('Error handleTelegramWebhook: ' + err.toString());
    return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
  }
}

/**
 * Phân tích chuỗi form nhập giải đấu từ tin nhắn của người dùng và lưu vào data
 */
function parseAndAddNewActivity(text, data) {
  var lines = text.split('\n');
  var fields = {};

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    var colonIdx = line.indexOf(':');
    if (colonIdx !== -1) {
      var key = line.substring(0, colonIdx).trim().toLowerCase();
      var val = line.substring(colonIdx + 1).trim();
      fields[key] = val;
    }
  }

  var title = fields['tên giải'] || fields['ten giai'] || fields['tên'] || fields['ten'];
  if (!title) {
    return { success: false, error: 'Chưa nhập Tên giải đấu.' };
  }

  // Chuẩn hóa Tên giải
  title = title.replace(/\s+/g, ' ').trim();
  title = title.split(' ').map(function(w) {
    return w ? (w.charAt(0).toUpperCase() + w.slice(1)) : '';
  }).join(' ');

  var date = fields['ngày'] || fields['ngay'] || '';
  if (!date) {
    var now = new Date();
    date = String(now.getDate()).padStart(2, '0') + '/' + String(now.getMonth() + 1).padStart(2, '0') + '/' + now.getFullYear();
  }

  var sport = fields['bộ môn'] || fields['bo mon'] || fields['môn'] || fields['mon'] || '';
  if (!sport) {
    var lowerTitle = title.toLowerCase();
    if (lowerTitle.indexOf('bóng đá') !== -1) sport = 'Bóng đá';
    else if (lowerTitle.indexOf('cầu lông') !== -1) sport = 'Cầu lông';
    else if (lowerTitle.indexOf('bóng chuyền') !== -1) sport = 'Bóng chuyền';
    else if (lowerTitle.indexOf('pickleball') !== -1) sport = 'Pickleball';
    else if (lowerTitle.indexOf('cờ tướng') !== -1 || lowerTitle.indexOf('cờ vua') !== -1) sport = 'Cờ tướng';
    else if (lowerTitle.indexOf('điền kinh') !== -1 || lowerTitle.indexOf('chạy') !== -1) sport = 'Điền kinh';
    else sport = 'Thể thao tổng hợp';
  }

  var participants = parseInt((fields['số vđv'] || fields['so vdv'] || fields['vđv'] || fields['vdv'] || '60').replace(/[^\d]/g, '')) || 60;
  var location = fields['địa điểm'] || fields['dia diem'] || 'Trung tâm Dịch vụ tổng hợp Phường Tân Khai';
  var note = fields['ghi chú'] || fields['ghi chu'] || fields['thành tích'] || fields['thanh tich'] || '';

  // Phân tích huy chương
  var medalsStr = (fields['huy chương'] || fields['huy chuong'] || '').toLowerCase();
  var gold = 0, silver = 0, bronze = 0;
  var goldM = medalsStr.match(/(\d+)\s*(?:vàng|vang|hcv)/i);
  if (goldM) gold = parseInt(goldM[1]) || 0;
  var silverM = medalsStr.match(/(\d+)\s*(?:bạc|bac|hcb)/i);
  if (silverM) silver = parseInt(silverM[1]) || 0;
  var bronzeM = medalsStr.match(/(\d+)\s*(?:đồng|dong|hcđ|hcd)/i);
  if (bronzeM) bronze = parseInt(bronzeM[1]) || 0;

  // Nếu người dùng chỉ gõ 1 số (vd: "3 huy chương" hoặc "3")
  if (gold === 0 && silver === 0 && bronze === 0) {
    var singleNum = parseInt(medalsStr.replace(/[^\d]/g, '')) || 0;
    if (singleNum > 0) gold = singleNum;
  }
  var totalMedals = gold + silver + bronze;

  // Kinh phí
  var budgetStr = (fields['kinh phí'] || fields['kinh phi'] || fields['tiền'] || '0').replace(/[^\d]/g, '');
  var budgetTotal = parseInt(budgetStr) || 0;
  var budgetWard = Math.round(budgetTotal * 0.7);
  var budgetPrize = budgetTotal - budgetWard;

  if (!data.activities) data.activities = [];
  var newCode = 'T-' + String(data.activities.length + 1).padStart(2, '0');

  var pDate = date.split('/');
  var year = pDate.length === 3 ? parseInt(pDate[2]) : new Date().getFullYear();
  var month = pDate.length === 3 ? parseInt(pDate[1]) : (new Date().getMonth() + 1);
  var quarter = Math.floor((month - 1) / 3) + 1;

  var item = {
    id: 'act-' + new Date().getTime(),
    code: newCode,
    title: title,
    sport: sport,
    category: 'Cấp phường',
    date: date,
    year: year,
    quarter: quarter,
    month: month,
    participants: participants,
    participantsUnit: 'VĐV',
    location: location,
    achievementNote: note,
    isReported: false,
    reportedInReport: null,
    status: 'Đã hoàn thành',
    goldMedals: gold,
    silverMedals: silver,
    bronzeMedals: bronze,
    totalMedals: totalMedals,
    budgetWard: budgetWard,
    budgetPrize: budgetPrize,
    budgetTotal: budgetTotal,
    budgetStatus: 'Đã quyết toán'
  };

  // Đưa lên đầu danh sách (Vị trí #1 Mới nhất)
  data.activities.unshift(item);

  return { success: true, activity: item };
}

/**
 * Định dạng huy chương rõ ràng, không dùng dấu ngoặc ()
 */
function formatMedalsClearTextGAS(act) {
  if (!act) return 'Chưa có huy chương';
  var g = parseInt(act.goldMedals) || 0;
  var s = parseInt(act.silverMedals) || 0;
  var b = parseInt(act.bronzeMedals) || 0;
  var total = parseInt(act.totalMedals) || (g + s + b);
  if (total <= 0) return 'Chưa có huy chương';
  var parts = [];
  if (g > 0) parts.push(g + ' Huy chương Vàng');
  if (s > 0) parts.push(s + ' Huy chương Bạc');
  if (b > 0) parts.push(b + ' Huy chương Đồng');
  return parts.length ? parts.join(', ') : (total + ' huy chương');
}

function parseDateVNGAS(str) {
  if (!str) return null;
  var m = String(str).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(parseInt(m[3]), parseInt(m[2]) - 1, parseInt(m[1]));
  var my = String(str).match(/(\d{1,2})\/(\d{4})/);
  if (my) return new Date(parseInt(my[2]), parseInt(my[1]) - 1, 15);
  return null;
}

/**
 * Xóa giải đấu theo Mã giải hoặc Tên giải và ghi nhận vào deletedActivityIds
 */
function deleteActivityByQuery(query, data) {
  var acts = data.activities || [];
  var q = String(query || '').toLowerCase().trim();
  var matches = acts.filter(function(a) {
    return (a.code && a.code.toLowerCase() === q) ||
           (a.id && a.id.toLowerCase() === q) ||
           (a.title && a.title.toLowerCase().indexOf(q) !== -1);
  });
  if (matches.length === 0) {
    return { success: false, error: 'Không tìm thấy giải đấu nào khớp với "' + query + '".' };
  }
  if (matches.length > 1) {
    var listTxt = matches.slice(0, 5).map(function(m) {
      return '• <b>' + m.code + '</b>: ' + m.title + ' (' + m.date + ')';
    }).join('\n');
    return { success: false, error: 'Có ' + matches.length + ' giải trùng từ khóa. Sếp vui lòng ghi rõ Mã giải cần xóa:\n\n' + listTxt };
  }
  var target = matches[0];
  data.activities = acts.filter(function(a) { return a.id !== target.id; });
  if (!data.deletedActivityIds) data.deletedActivityIds = [];
  if (target.id) data.deletedActivityIds.push(String(target.id));
  var cleanTitle = (target.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (cleanTitle) data.deletedActivityIds.push(cleanTitle + '_' + (target.date || '').trim());
  return { success: true, deleted: target };
}

/**
 * Cập nhật thông tin giải đấu qua tin nhắn (VD: "Sửa giải T-29 | VĐV: 90 | Huy chương: 1 vàng")
 */
function updateActivityFromCommand(rawText, data) {
  var body = rawText.replace(/^\/?(sửa|sua)\s*(giải|giai)?\s*/i, '').trim();
  var segments = body.split(/\||\n/);
  if (segments.length < 2) {
    return { success: false, error: 'Thiếu nội dung cần sửa (dùng dấu | hoặc xuống dòng để ngăn cách).' };
  }
  var query = segments[0].trim().toLowerCase();
  var acts = data.activities || [];
  var idx = -1;
  for (var i = 0; i < acts.length; i++) {
    if ((acts[i].code && acts[i].code.toLowerCase() === query) || (acts[i].title && acts[i].title.toLowerCase().indexOf(query) !== -1)) {
      idx = i;
      break;
    }
  }
  if (idx === -1) {
    return { success: false, error: 'Không tìm thấy giải đấu khớp với "' + segments[0].trim() + '".' };
  }
  var act = acts[idx];
  for (var j = 1; j < segments.length; j++) {
    var seg = segments[j].trim();
    var cIdx = seg.indexOf(':');
    if (cIdx === -1) continue;
    var k = seg.substring(0, cIdx).trim().toLowerCase();
    var v = seg.substring(cIdx + 1).trim();
    if (k === 'tên' || k === 'tên giải' || k === 'ten') act.title = v;
    else if (k === 'ngày' || k === 'ngay') {
      act.date = v;
      var d = parseDateVNGAS(v);
      if (d) { act.year = d.getFullYear(); act.month = d.getMonth() + 1; act.quarter = Math.floor((act.month - 1) / 3) + 1; }
    }
    else if (k === 'vđv' || k === 'vdv' || k === 'số vđv') act.participants = parseInt(v.replace(/[^\d]/g, '')) || act.participants;
    else if (k === 'địa điểm' || k === 'dia diem') act.location = v;
    else if (k === 'ghi chú' || k === 'ghi chu' || k === 'thành tích') act.achievementNote = v;
    else if (k === 'bộ môn' || k === 'bo mon') act.sport = v;
    else if (k === 'huy chương' || k === 'huy chuong') {
      var lv = v.toLowerCase();
      var gM = lv.match(/(\d+)\s*(?:vàng|vang|hcv)/i);
      var sM = lv.match(/(\d+)\s*(?:bạc|bac|hcb)/i);
      var bM = lv.match(/(\d+)\s*(?:đồng|dong|hcđ|hcd)/i);
      act.goldMedals = gM ? parseInt(gM[1]) : 0;
      act.silverMedals = sM ? parseInt(sM[1]) : 0;
      act.bronzeMedals = bM ? parseInt(bM[1]) : 0;
      act.totalMedals = act.goldMedals + act.silverMedals + act.bronzeMedals;
    }
  }
  acts[idx] = act;
  data.activities = acts;
  return { success: true, activity: act };
}

/**
 * Rà soát toàn diện sai sót dữ liệu & báo cáo
 */
function auditSystemDataAndReport(data, lowerText) {
  var acts = data.activities || [];
  var duplicates = [];
  var missingDate = [];
  var zeroParticipants = [];
  var seenTitles = {};

  for (var i = 0; i < acts.length; i++) {
    var a = acts[i];
    var cleanT = (a.title || '').toLowerCase().trim() + '_' + (a.date || '').trim();
    if (seenTitles[cleanT]) {
      duplicates.push((a.code || '') + ' - ' + a.title);
    } else {
      seenTitles[cleanT] = true;
    }
    if (!a.date || !parseDateVNGAS(a.date)) missingDate.push((a.code || '') + ' - ' + a.title);
    if (!a.participants || parseInt(a.participants) <= 0) zeroParticipants.push((a.code || '') + ' - ' + a.title);
  }

  var msg = '🔍 <b>KẾT QUẢ RÀ SOÁT DỮ LIỆU HỆ THỐNG TDTT</b>\n';
  msg += '• Tổng số giải hiện lưu trên Drive: <b>' + acts.length + '</b> giải\n\n';
  if (!duplicates.length && !missingDate.length && !zeroParticipants.length) {
    msg += '✅ <b>KHÔNG PHÁT HIỆN SAI SÓT!</b> Toàn bộ tên giải, ngày tổ chức và số lượng VĐV đều đầy đủ, không bị trùng lặp.';
  } else {
    if (duplicates.length) msg += '⚠️ <b>Giải có dấu hiệu trùng lặp (' + duplicates.length + '):</b>\n• ' + duplicates.join('\n• ') + '\n\n';
    if (missingDate.length) msg += '⚠️ <b>Giải thiếu/sai định dạng ngày (' + missingDate.length + '):</b>\n• ' + missingDate.join('\n• ') + '\n\n';
    if (zeroParticipants.length) msg += '⚠️ <b>Giải chưa có số VĐV (' + zeroParticipants.length + '):</b>\n• ' + zeroParticipants.join('\n• ') + '\n\n';
    msg += '💡 <i>Sếp có thể nhắn "Xóa giải [Mã]" hoặc "Sửa giải [Mã] | VĐV: ..." để em cập nhật ngay ạ!</i>';
  }
  return msg;
}

/**
 * Tạo file Word cho văn bản hành chính AI soạn thảo (Tờ trình, Kế hoạch, Điều lệ, Công văn)
 */
function buildDraftDocumentWordBlob(docTitle, docBodyHtml, recipient) {
  var today = new Date();
  var dateLine = 'Tân Khai, ngày ' + String(today.getDate()).padStart(2, '0') + ' tháng ' + String(today.getMonth() + 1).padStart(2, '0') + ' năm ' + today.getFullYear();
  var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
    '<head><meta charset="utf-8"><style>' +
    'body { font-family: "Times New Roman", Times, serif; font-size: 14pt; line-height: 1.6; color: #000; margin: 20mm; }' +
    'h1, h2, h3 { font-family: "Times New Roman", Times, serif; text-align: center; }' +
    'p { margin: 6px 0; text-align: justify; }' +
    '</style></head><body>' +
    '<table style="width:100%; border:none; margin-bottom: 18px;"><tr style="border:none;">' +
    '<td style="border:none; width:45%; text-align:center; vertical-align:top;"><b>TRUNG TÂM DỊCH VỤ TỔNG HỢP</b><br><b>BỘ PHẬN THỂ DỤC THỂ THAO</b><br>────────</td>' +
    '<td style="border:none; width:55%; text-align:center; vertical-align:top;"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><br>────────<br><i>' + dateLine + '</i></td>' +
    '</tr></table>' +
    '<h2 style="text-transform:uppercase; margin: 12px 0;">' + (docTitle || 'VĂN BẢN ĐỀ XUẤT CÔNG TÁC TDTT') + '</h2>' +
    (recipient ? ('<p><b>Kính gửi:</b> ' + recipient + '</p>') : '') +
    '<div>' + (docBodyHtml || '') + '</div>' +
    '<table style="width:100%; border:none; margin-top: 28px;"><tr style="border:none;">' +
    '<td style="border:none; width:50%;"></td>' +
    '<td style="border:none; width:50%; text-align:center;"><b>NGƯỜI LẬP VĂN BẢN</b><br><i>(Ký và ghi rõ họ tên)</i></td>' +
    '</tr></table></body></html>';
  return Utilities.newBlob(html, 'application/msword', 'VanBan_TDTT.doc');
}

/**
 * Tự động dò danh sách model Gemini hoạt động trên API Key và phân loại Nhanh (Flash) vs Chuyên sâu (Pro)
 */
function normalizeGeminiModeSetting(modeStr) {
  var m = String(modeStr || 'auto').trim();
  if (!m || m === 'gemini-3.8-flash' || m === 'gemini-2.5-flash' || m === 'gemini-2.5-pro' || m === 'gemini-3.1-pro-preview' || m === 'gemini-2.0-flash') {
    return 'auto';
  }
  return m;
}

function extractGeminiErrorMessage(att) {
  var code = att.getResponseCode();
  var txt = att.getContentText() || '';
  var msg = 'HTTP ' + code;
  try {
    var ej = JSON.parse(txt);
    if (ej && ej.error && ej.error.message) msg += ': ' + ej.error.message;
  } catch (pe) {}
  return msg;
}

function scoreGeminiModelId(id) {
  var lower = String(id || '').toLowerCase();
  var ver = 2.5;
  var vm = lower.match(/gemini-(\d+)(?:\.(\d+))?/);
  if (vm) {
    ver = parseFloat(vm[1] + '.' + (vm[2] || '0'));
  } else if (lower.indexOf('-latest') !== -1) {
    ver = 2.95;
  }
  if (lower.indexOf('-lite') !== -1) ver -= 0.02;
  if (lower.indexOf('preview') !== -1 || lower.indexOf('-exp') !== -1) ver -= 0.01;
  return ver;
}

function discoverGeminiModels(geminiKey, forceRefresh) {
  var sp = PropertiesService.getScriptProperties();
  var keyPrefix = String(geminiKey || '').substring(0, 10);
  if (!forceRefresh) {
    try {
      var rawCache = sp.getProperty('DISCOVERED_GEMINI_MODELS_V1');
      if (rawCache) {
        var cached = JSON.parse(rawCache);
        if (cached && cached.keyPrefix === keyPrefix && cached.at && (Date.now() - cached.at < 6 * 3600 * 1000) && ((cached.fast && cached.fast.length) || (cached.pro && cached.pro.length))) {
          return cached;
        }
      }
    } catch (eC) {}
  }

  var res = { keyPrefix: keyPrefix, at: Date.now(), fast: [], pro: [], error: '' };
  try {
    var listResp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(geminiKey), { muteHttpExceptions: true });
    if (listResp.getResponseCode() !== 200) {
      res.error = 'ListModels -> ' + extractGeminiErrorMessage(listResp);
      return res;
    }
    var listJson = JSON.parse(listResp.getContentText() || '{}');
    var rawModels = listJson.models || [];
    var fastList = [];
    var proList = [];
    for (var i = 0; i < rawModels.length; i++) {
      var m = rawModels[i];
      var methods = m.supportedGenerationMethods || [];
      if (methods.indexOf('generateContent') === -1) continue;
      var id = String(m.name || '').replace(/^models\//, '');
      var lower = id.toLowerCase();
      if (lower.indexOf('gemini-') !== 0) continue;
      if (/(tts|image|embedding|gemma|learnlm|robotics|veo|imagen|aqa|audio|live|computer-use|customtools)/i.test(lower)) continue;
      if (lower.indexOf('pro') !== -1) proList.push(id);
      else fastList.push(id);
    }
    var sortByScore = function(a, b) { return scoreGeminiModelId(b) - scoreGeminiModelId(a); };
    fastList.sort(sortByScore);
    proList.sort(sortByScore);
    res.fast = fastList;
    res.pro = proList;
    try { sp.setProperty('DISCOVERED_GEMINI_MODELS_V1', JSON.stringify(res)); } catch (eS) {}
  } catch (err) {
    res.error = 'ListModels exception: ' + err.toString();
  }
  return res;
}

function selectTierForPrompt(userText, hasMedia) {
  if (hasMedia) return 'pro';
  var txt = String(userText || '').trim();
  if (txt.length > 100) return 'pro';
  if (/(soạn|tờ trình|kế hoạch|điều lệ|công văn|nghị quyết|phân tích|đánh giá|chuyên sâu|đề xuất|chiến lược|tham mưu|so sánh|nhận xét|xu hướng|tổng hợp|rà soát|vì sao|tại sao|chi tiết|kiểm tra kỹ|dự báo)/i.test(txt)) {
    return 'pro';
  }
  return 'fast';
}

function pickOrderedGeminiModels(geminiKey, modeSetting, userText, hasMedia, forceRefresh) {
  var mode = normalizeGeminiModeSetting(modeSetting);
  var disc = discoverGeminiModels(geminiKey, forceRefresh);
  var fast = disc.fast || [];
  var pro = disc.pro || [];
  var tier = (mode === 'pro') ? 'pro' : ((mode === 'fast') ? 'fast' : selectTierForPrompt(userText, hasMedia));
  var ordered = (tier === 'pro' && pro.length > 0) ? pro.concat(fast) : fast.concat(pro);
  if (ordered.length === 0) {
    ordered = ['gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-pro-latest'];
  }
  return { tier: tier, candidates: ordered, fast: fast, pro: pro, discoverError: disc.error || '' };
}

/**
 * Tích hợp Gemini AI Thư ký riêng Toàn Diện (Text + Ảnh công văn + Voice Audio + PDF)
 * Quản lý Giải đấu, CLB, Lịch tập, CSVC, Kinh phí, Rà soát, Soạn văn bản, Hỏi đáp
 */
function handleGeminiAISecretary(userText, data, botToken, chatId, geminiKey, mediaData, debugLog) {
  try {
    var actsSummary = (data.activities || []).slice(0, 50).map(function(a) {
      return a.code + ' | ' + a.title + ' | Ngày: ' + a.date + ' | Môn: ' + (a.sport || '') + ' | Cấp: ' + (a.category || '') + ' | VĐV: ' + (a.participants || 0) + ' | HC: ' + (a.goldMedals || 0) + 'V/' + (a.silverMedals || 0) + 'B/' + (a.bronzeMedals || 0) + 'Đ | KP: ' + (a.budgetTotal || 0);
    }).join('\n');

    var clubsSummary = (data.clubs || []).map(function(c) {
      return (c.code || c.id) + ' | ' + c.name + ' | Môn: ' + c.sport + ' | Chủ nhiệm: ' + (c.leader || '') + ' (' + (c.phone || '') + ') | HV: ' + (c.membersCount || 0);
    }).join('\n');

    var facSummary = (data.facilities || []).map(function(f) {
      return f.id + ' | ' + f.name + ' | ' + f.location + ' | Tình trạng: ' + f.status + ' | Khai thác: ' + (f.usageRate || 0) + '%';
    }).join('\n');

    var budgetSummary = (data.budgetItems || []).map(function(b) {
      return (b.code || b.id) + ' | ' + b.title + ' | Dự toán: ' + (b.budgetEstimated || 0) + ' | Thực chi: ' + (b.budgetActual || 0) + ' | ' + (b.status || '');
    }).join('\n');

    var todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');

    var systemInstruction =
      'Bạn là Thư ký AI chuyên trách Thể dục Thể thao Phường Tân Khai. Ngày hôm nay: ' + todayStr + '.\n' +
      'QUY TẮC BẮT BUỘC:\n' +
      '1. TUYỆT ĐỐI KHÔNG BAO GIỜ viết hay nhắc tên thật của người dùng trong câu trả lời chat; chỉ xưng "em" và gọi người dùng là "Sếp".\n' +
      '2. Không bịa số liệu; tính toán chính xác dựa trên dữ liệu hệ thống bên dưới.\n' +
      '3. Nếu người dùng gửi ẢNH công văn / điều lệ / PDF hoặc TIN NHẮN THOẠI, hãy đọc/nghe kỹ để thực hiện đúng ý định (tạo giải, cập nhật, hoặc tóm tắt).\n' +
      '4. Trả về DUY NHẤT 1 JSON hợp lệ (không markdown):\n' +
      '{\n' +
      '  "action": "add_activity | update_activity | delete_activity | add_club | add_schedule | update_facility | add_budget | audit | export_report | draft_document | reply_only",\n' +
      '  "codeOrQuery": "",\n' +
      '  "newActivity": {"title":"","date":"dd/MM/yyyy","sport":"","category":"Cấp phường|Cấp thành phố|Hành chính","participants":60,"location":"Trung tâm Dịch vụ tổng hợp","goldMedals":0,"silverMedals":0,"bronzeMedals":0,"budgetTotal":0,"achievementNote":""},\n' +
      '  "updates": {},\n' +
      '  "newClub": {"name":"","sport":"","leader":"","phone":"","membersCount":20,"location":""},\n' +
      '  "newSchedule": {"clubName":"","sport":"","days":"","location":"","description":""},\n' +
      '  "facilityUpdate": {"query":"","status":"Hoạt động tốt|Bảo trì định kỳ|Cần nâng cấp","note":"","usageRate":80},\n' +
      '  "newBudget": {"title":"","budgetEstimated":0,"budgetActual":0,"source":"Ngân sách Phường","refDoc":"","status":"Dự toán mới","note":""},\n' +
      '  "isParty": false,\n' +
      '  "month": 0,\n' +
      '  "quarter": 0,\n' +
      '  "docDraft": {"title":"","recipient":"","htmlBody":""},\n' +
      '  "reply": "Câu trả lời ngắn gọn, rõ ràng bằng tiếng Việt (có thể dùng thẻ <b>, <i>)"\n' +
      '}\n\n' +
      '=== DỮ LIỆU GIẢI ĐẤU ===\n' + (actsSummary || '(Trống)') + '\n\n' +
      '=== CÂU LẠC BỘ ===\n' + (clubsSummary || '(Trống)') + '\n\n' +
      '=== CƠ SỞ VẬT CHẤT ===\n' + (facSummary || '(Trống)') + '\n\n' +
      '=== KINH PHÍ ===\n' + (budgetSummary || '(Trống)') + '\n\n' +
      'Yêu cầu của Sếp: ' + (userText || (mediaData && mediaData.mediaKind === 'voice' ? '[Hãy nghe tin nhắn thoại đính kèm và thực hiện yêu cầu]' : '[Hãy đọc ảnh/tài liệu đính kèm và trích xuất thông tin hoặc thêm giải nếu là công văn tổ chức giải]'));

    var parts = [{ text: systemInstruction }];
    if (mediaData && mediaData.base64 && mediaData.mimeType) {
      parts.push({
        inlineData: {
          mimeType: mediaData.mimeType,
          data: mediaData.base64
        }
      });
    }

    var spGem = PropertiesService.getScriptProperties();
    var preferredMode = normalizeGeminiModeSetting((data.telegramSettings && data.telegramSettings.geminiModel) || spGem.getProperty('GEMINI_MODEL') || 'auto');
    var plan = pickOrderedGeminiModels(geminiKey, preferredMode, userText, !!mediaData, false);
    if (debugLog) debugLog.tierUsed = plan.tier;

    var tried = {};
    var resp = null;
    var usedModel = '';
    var lastErrMsg = plan.discoverError || '';
    var startMs = Date.now();
    var didForceRefresh = false;

    var runGenerate = function(modelId, useJsonMode) {
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelId) + ':generateContent?key=' + encodeURIComponent(geminiKey);
      var genCfg = { temperature: 0.1 };
      if (useJsonMode) genCfg.responseMimeType = 'application/json';
      return UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          contents: [{ parts: parts }],
          generationConfig: genCfg
        }),
        muteHttpExceptions: true
      });
    };

    var queue = plan.candidates.slice(0, 6);
    for (var mi = 0; mi < queue.length; mi++) {
      if (Date.now() - startMs > 20000) {
        if (!lastErrMsg) lastErrMsg = 'Timeout quá 20s';
        break;
      }
      var mName = queue[mi];
      if (!mName || tried[mName]) continue;
      tried[mName] = true;

      var attempt = runGenerate(mName, true);
      if (attempt.getResponseCode() === 400) {
        var b400 = attempt.getContentText() || '';
        if (b400.indexOf('responseMimeType') !== -1 || b400.indexOf('JSON') !== -1) {
          attempt = runGenerate(mName, false);
        }
      }

      if (attempt.getResponseCode() === 200) {
        resp = attempt;
        usedModel = mName;
        break;
      }

      var code = attempt.getResponseCode();
      lastErrMsg = mName + ' -> ' + extractGeminiErrorMessage(attempt);

      // Nếu key sai / hết quyền thì dừng sớm ngay
      if (code === 401 || code === 403 || (code === 400 && lastErrMsg.indexOf('API key') !== -1)) {
        break;
      }

      // Nếu model trong cache bị 404 (Google vừa ngừng model), làm mới danh sách /v1beta/models và chạy ngay danh sách mới
      if (code === 404 && !didForceRefresh && (Date.now() - startMs <= 16000)) {
        didForceRefresh = true;
        var freshPlan = pickOrderedGeminiModels(geminiKey, preferredMode, userText, !!mediaData, true);
        if (freshPlan.candidates && freshPlan.candidates.length) {
          queue = freshPlan.candidates.slice(0, 6);
          mi = -1;
        }
      }
    }

    if (!resp || resp.getResponseCode() !== 200) {
      if (debugLog) debugLog.geminiError = lastErrMsg || 'No working model';
      Logger.log('Gemini failed: ' + lastErrMsg);
      return false;
    }

    if (usedModel) {
      try {
        spGem.setProperty('WORKING_GEMINI_MODEL', usedModel);
        if (debugLog) debugLog.usedModel = usedModel;
      } catch (eCache) {}
    }

    var json = JSON.parse(resp.getContentText());
    var cand0 = json.candidates && json.candidates[0];
    var candParts = cand0 && cand0.content && cand0.content.parts ? cand0.content.parts : [];
    var rawOut = candParts.map(function(p) { return p && p.text ? p.text : ''; }).join('').trim();
    if (!rawOut) {
      if (debugLog) debugLog.geminiError = 'Empty Gemini response (finishReason: ' + (cand0 && cand0.finishReason || 'unknown') + ')';
      return false;
    }

    var cmd = null;
    try {
      var cleaned = rawOut.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      cmd = JSON.parse(cleaned);
    } catch (parseErr1) {
      var firstBrace = rawOut.indexOf('{');
      var lastBrace = rawOut.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          cmd = JSON.parse(rawOut.substring(firstBrace, lastBrace + 1));
        } catch (parseErr2) {}
      }
    }
    if (Array.isArray(cmd)) cmd = cmd[0] || null;
    if (!cmd || typeof cmd !== 'object') {
      cmd = { action: 'reply_only', reply: rawOut };
    }

    var sanitizeChatReply = function(txt) {
      return String(txt || '').replace(/Trần Quốc Được|Anh Được|anh Được/gi, 'Sếp');
    };
    if (cmd.reply) cmd.reply = sanitizeChatReply(cmd.reply);

    if (cmd.action === 'kpi') {
      sendTelegramMessage(botToken, chatId, generateKpiStatusMessage(data));
      return true;
    }

    if (cmd.action === 'add_activity' && cmd.newActivity && cmd.newActivity.title) {
      var na = cmd.newActivity;
      var formText =
        'Tên giải: ' + na.title + '\n' +
        'Ngày: ' + (na.date || todayStr) + '\n' +
        'Bộ môn: ' + (na.sport || '') + '\n' +
        'Số VĐV: ' + (na.participants || 60) + '\n' +
        'Địa điểm: ' + (na.location || 'Trung tâm Dịch vụ tổng hợp') + '\n' +
        'Huy chương: ' + (na.goldMedals || 0) + ' vàng, ' + (na.silverMedals || 0) + ' bạc, ' + (na.bronzeMedals || 0) + ' đồng\n' +
        'Kinh phí: ' + (na.budgetTotal || 0) + '\n' +
        'Ghi chú: ' + (na.achievementNote || '');
      var addRes = parseAndAddNewActivity(formText, data);
      if (addRes.success) {
        if (na.category) addRes.activity.category = na.category;
        saveAppData(data);
        sendTelegramMessage(botToken, chatId, '✅ <b>ĐÃ THÊM GIẢI ĐẤU TỰ ĐỘNG!</b>\n\n🏆 <b>' + addRes.activity.code + '</b> - ' + addRes.activity.title + '\n📅 Ngày: ' + addRes.activity.date + ' | 👥 ' + addRes.activity.participants + ' VĐV\n🥇 Thành tích: ' + formatMedalsClearTextGAS(addRes.activity) + (cmd.reply ? ('\n\n💬 ' + cmd.reply) : ''));
        return true;
      }
    }

    if (cmd.action === 'delete_activity' && cmd.codeOrQuery) {
      var dRes = deleteActivityByQuery(cmd.codeOrQuery, data);
      if (dRes.success) {
        saveAppData(data);
        sendTelegramMessage(botToken, chatId, '✅ ' + (cmd.reply || ('Đã xóa giải ' + dRes.deleted.code + ' - ' + dRes.deleted.title + ' và đồng bộ lên Web!')));
      } else {
        sendTelegramMessage(botToken, chatId, '⚠️ ' + dRes.error);
      }
      return true;
    }

    if (cmd.action === 'update_activity' && cmd.codeOrQuery && cmd.updates) {
      var qUpd = String(cmd.codeOrQuery).toLowerCase().trim();
      var actsArr = data.activities || [];
      var targetAct = null;
      for (var ui = 0; ui < actsArr.length; ui++) {
        if ((actsArr[ui].code && actsArr[ui].code.toLowerCase() === qUpd) || (actsArr[ui].title && actsArr[ui].title.toLowerCase().indexOf(qUpd) !== -1)) {
          targetAct = actsArr[ui];
          break;
        }
      }
      if (!targetAct) {
        sendTelegramMessage(botToken, chatId, '⚠️ Không tìm thấy giải đấu "' + cmd.codeOrQuery + '" để cập nhật.');
        return true;
      }
      var allowedFields = ['title', 'date', 'sport', 'category', 'participants', 'location', 'achievementNote', 'goldMedals', 'silverMedals', 'bronzeMedals', 'budgetTotal'];
      for (var uf = 0; uf < allowedFields.length; uf++) {
        var fName = allowedFields[uf];
        if (cmd.updates[fName] !== undefined) targetAct[fName] = cmd.updates[fName];
      }
      targetAct.totalMedals = (parseInt(targetAct.goldMedals) || 0) + (parseInt(targetAct.silverMedals) || 0) + (parseInt(targetAct.bronzeMedals) || 0);
      saveAppData(data);
      sendTelegramMessage(botToken, chatId, '✏️ ' + (cmd.reply || ('Đã cập nhật giải ' + targetAct.code + ' - ' + targetAct.title + ' thành công!')));
      return true;
    }

    if (cmd.action === 'add_club' && cmd.newClub && cmd.newClub.name) {
      if (!data.clubs) data.clubs = [];
      var nc = cmd.newClub;
      var clubObj = {
        id: 'club-' + new Date().getTime(),
        code: 'CLB-' + String(data.clubs.length + 1).padStart(2, '0'),
        name: nc.name,
        sport: nc.sport || 'Thể thao tổng hợp',
        leader: nc.leader || 'Đang cập nhật',
        phone: nc.phone || '',
        membersCount: parseInt(nc.membersCount) || 20,
        location: nc.location || 'Phường Tân Khai',
        status: 'active',
        establishedYear: new Date().getFullYear()
      };
      data.clubs.unshift(clubObj);
      saveAppData(data);
      sendTelegramMessage(botToken, chatId, '🤝 <b>ĐÃ THÊM CLB MỚI:</b> ' + clubObj.name + ' (' + clubObj.membersCount + ' HV).\n' + (cmd.reply || ''));
      return true;
    }

    if (cmd.action === 'add_schedule' && cmd.newSchedule && cmd.newSchedule.clubName) {
      if (!data.schedules) data.schedules = [];
      var ns = cmd.newSchedule;
      var schedObj = {
        id: 'sched-' + new Date().getTime(),
        days: ns.days || 'Thứ 7 & Chủ nhật',
        clubName: ns.clubName,
        sport: ns.sport || 'Thể thao tổng hợp',
        location: ns.location || 'Trung tâm Dịch vụ tổng hợp',
        description: ns.description || 'Sinh hoạt tập luyện định kỳ'
      };
      data.schedules.unshift(schedObj);
      saveAppData(data);
      sendTelegramMessage(botToken, chatId, '📅 <b>ĐÃ THÊM LỊCH TẬP MỚI:</b> ' + schedObj.clubName + ' (' + schedObj.days + ').');
      return true;
    }

    if (cmd.action === 'update_facility' && cmd.facilityUpdate && cmd.facilityUpdate.query) {
      var facQ = String(cmd.facilityUpdate.query).toLowerCase();
      var facs = data.facilities || [];
      var fTarget = null;
      for (var fi = 0; fi < facs.length; fi++) {
        if ((facs[fi].name || '').toLowerCase().indexOf(facQ) !== -1 || (facs[fi].location || '').toLowerCase().indexOf(facQ) !== -1) {
          fTarget = facs[fi];
          break;
        }
      }
      if (!fTarget) {
        sendTelegramMessage(botToken, chatId, '⚠️ Không tìm thấy sân bãi phù hợp với "' + cmd.facilityUpdate.query + '".');
        return true;
      }
      if (cmd.facilityUpdate.status) fTarget.status = cmd.facilityUpdate.status;
      if (cmd.facilityUpdate.note) fTarget.note = cmd.facilityUpdate.note;
      if (cmd.facilityUpdate.usageRate !== undefined) fTarget.usageRate = cmd.facilityUpdate.usageRate;
      saveAppData(data);
      sendTelegramMessage(botToken, chatId, '🏟️ <b>ĐÃ CẬP NHẬT SÂN BÃI:</b> ' + fTarget.name + ' → <b>' + fTarget.status + '</b>.');
      return true;
    }

    if (cmd.action === 'add_budget' && cmd.newBudget && cmd.newBudget.title) {
      if (!data.budgetItems) data.budgetItems = [];
      var nb = cmd.newBudget;
      var bgtObj = {
        id: 'bgt-' + new Date().getTime(),
        code: 'KP-' + String(data.budgetItems.length + 1).padStart(2, '0'),
        title: nb.title,
        year: new Date().getFullYear(),
        source: nb.source || 'Ngân sách Phường',
        budgetEstimated: parseInt(nb.budgetEstimated) || 0,
        budgetActual: parseInt(nb.budgetActual) || 0,
        refDoc: nb.refDoc || 'Đề xuất mới',
        status: nb.status || 'Dự toán mới',
        note: nb.note || ''
      };
      data.budgetItems.unshift(bgtObj);
      saveAppData(data);
      sendTelegramMessage(botToken, chatId, '💰 <b>ĐÃ GHI NHẬN KHOẢN KINH PHÍ MỚI:</b> ' + bgtObj.code + ' - ' + bgtObj.title + ' (' + bgtObj.budgetEstimated.toLocaleString('vi-VN') + ' đ).');
      return true;
    }

    if (cmd.action === 'audit') {
      sendTelegramMessage(botToken, chatId, auditSystemDataAndReport(data, (userText || '').toLowerCase()));
      return true;
    }

    if (cmd.action === 'export_report') {
      var m = cmd.month || (new Date().getMonth() + 1);
      var q = cmd.quarter || 1;
      var pType = cmd.quarter ? 'quarter' : 'month';
      var blob = generateReportWordBlob(data, !!cmd.isParty, pType, m, q, new Date().getFullYear());
      var fname = 'BaoCao_' + (cmd.isParty ? 'ChiBo' : 'TDTT') + '_T' + m + '_TanKhai.doc';
      sendTelegramDocument(botToken, chatId, blob, fname, cmd.reply || 'Em gửi Sếp file báo cáo mới nhất ạ!');
      return true;
    }

    if (cmd.action === 'draft_document' && cmd.docDraft && cmd.docDraft.htmlBody) {
      var dBlob = buildDraftDocumentWordBlob(cmd.docDraft.title, cmd.docDraft.htmlBody, cmd.docDraft.recipient);
      sendTelegramDocument(botToken, chatId, dBlob, 'DuThao_VanBan_TDTT.doc', cmd.reply || 'Em đã soạn xong bản dự thảo Word gửi Sếp xem qua ạ!');
      return true;
    }

    var replyMsg = cmd.reply || cmd.message || cmd.text;
    if (replyMsg) {
      sendTelegramMessage(botToken, chatId, sanitizeChatReply(replyMsg));
      return true;
    }
    if (debugLog) debugLog.geminiError = 'No reply for action: ' + (cmd.action || 'empty');
  } catch (e) {
    if (debugLog) debugLog.geminiError = 'Exception: ' + e.toString();
    Logger.log('Gemini AI fallback: ' + e.toString());
  }
  return false;
}

/**
 * Tạo file Word Báo cáo chuẩn thể thức hành chính từ dữ liệu Google Sheet (không có bổ sung kỳ trước)
 */
function generateReportWordBlob(data, isParty, periodType, month, quarter, year) {
  var acts = data.activities || [];
  var filteredActs = [];
  var startDate, endDate;

  if (periodType === 'quarter') {
    var endMonth = quarter * 3;
    if (isParty) {
      startDate = new Date(year, (quarter - 1) * 3, 1, 0, 0, 0);
      endDate = new Date(year, endMonth, 0, 23, 59, 59);
    } else {
      var startM = endMonth - 3;
      var startY = year;
      if (startM < 1) { startM = 12; startY = year - 1; }
      startDate = new Date(startY, startM - 1, 10, 0, 0, 0);
      endDate = new Date(year, endMonth - 1, 10, 23, 59, 59);
    }
  } else {
    if (isParty) {
      startDate = new Date(year, month - 1, 1, 0, 0, 0);
      endDate = new Date(year, month, 0, 23, 59, 59);
    } else {
      var prevM = month - 1;
      var prevY = year;
      if (prevM < 1) { prevM = 12; prevY = year - 1; }
      startDate = new Date(prevY, prevM - 1, 10, 0, 0, 0);
      endDate = new Date(year, month - 1, 10, 23, 59, 59);
    }
  }

  filteredActs = acts.filter(function(a) {
    var d = parseDateVNGAS(a.date);
    return d && d >= startDate && d <= endDate;
  });

  var recipientText = isParty ? 'Chi bộ Trung tâm Dịch vụ Tổng hợp' : 'Văn phòng Trung tâm Dịch vụ Tổng hợp';
  var timeTitle = periodType === 'quarter' ? ('QUÝ ' + quarter + ' NĂM ' + year) : ('THÁNG ' + month + ' NĂM ' + year);

  var totalParticipants = 0, totalMedals = 0, totalGold = 0, totalSilver = 0, totalBronze = 0, totalBudget = 0;
  for (var i = 0; i < filteredActs.length; i++) {
    totalParticipants += parseInt(filteredActs[i].participants) || 0;
    totalMedals += parseInt(filteredActs[i].totalMedals) || 0;
    totalGold += parseInt(filteredActs[i].goldMedals) || 0;
    totalSilver += parseInt(filteredActs[i].silverMedals) || 0;
    totalBronze += parseInt(filteredActs[i].bronzeMedals) || 0;
    totalBudget += parseInt(filteredActs[i].budgetTotal) || 0;
  }

  var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
    '<head><meta charset="utf-8"><style>' +
    'body { font-family: "Times New Roman", Times, serif; font-size: 14pt; line-height: 1.6; color: #000; margin: 20mm; }' +
    'h1, h2, h3 { font-family: "Times New Roman", Times, serif; text-align: center; }' +
    'table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px; }' +
    'th, td { border: 1px solid #000; padding: 6px 8px; font-size: 13pt; text-align: left; }' +
    'th { background-color: #f2f2f2; text-align: center; font-weight: bold; }' +
    '</style></head><body>' +
    '<table style="border:none; margin-bottom: 20px;">' +
    '<tr style="border:none;">' +
    '<td style="border:none; width: 45%; text-align: center; vertical-align: top;">' +
    '<b>UBND PHƯỜNG TÂN KHAI</b><br><b>TRUNG TÂM DỊCH VỤ TỔNG HỢP</b><br>────────' +
    '</td>' +
    '<td style="border:none; width: 55%; text-align: center; vertical-align: top;">' +
    '<b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><br>────────' +
    '</td></tr></table>' +
    '<h2 style="margin-bottom: 4px;">KẾT QUẢ THỰC HIỆN NHIỆM VỤ CÔNG TÁC THỂ DỤC THỂ THAO ' + timeTitle + '</h2>' +
    '<p style="text-align: center; font-style: italic; margin-top: 0;">' + (isParty ? '(Phục vụ sinh hoạt Chi bộ định kỳ)' : '(Gửi Văn phòng Trung tâm DVTH)') + '</p>' +
    '<p><b>Kính gửi:</b> ' + recipientText + '</p>' +
    '<p>Họ và tên người báo cáo: <b>Trần Quốc Được</b><br>' +
    'Chức danh / Vị trí: ' + (isParty ? 'Đảng viên - Cán bộ phụ trách Thể dục Thể thao' : 'Cán bộ phụ trách Thể dục Thể thao') + '<br>' +
    'Lĩnh vực phụ trách: Thể dục thể thao và Thể dục thể thao thanh thiếu nhi.</p>' +
    '<p>Thực hiện nhiệm vụ chuyên môn được phân công, bộ phận Thể dục thể thao kính báo cáo kết quả tổ chức các hoạt động và phát triển phong trào TDTT ' + timeTitle.toLowerCase() + ' như sau:</p>' +
    '<p><b>I. CÔNG TÁC TỔ CHỨC CÁC HOẠT ĐỘNG THỂ DỤC THỂ THAO CẤP PHƯỜNG</b></p>';

  if (filteredActs.length === 0) {
    html += '<p><i>Trong kỳ báo cáo, không phát sinh giải đấu quy mô lớn. Duy trì các hoạt động tập luyện thể thao thường xuyên tại các CLB cơ sở.</i></p>';
  } else {
    for (var j = 0; j < filteredActs.length; j++) {
      var a = filteredActs[j];
      var mTxt = (parseInt(a.totalMedals) || 0) > 0 ? (', đạt ' + formatMedalsClearTextGAS(a)) : '';
      html += '<p>• <b>' + a.title + '</b>, ngày ' + a.date + ' tại ' + a.location + '. Quy mô: ' + a.participants + ' VĐV tham gia sôi nổi' + mTxt + '. ' +
        (a.achievementNote ? ('Kết quả: ' + a.achievementNote + '.') : '') +
        '</p>';
    }
  }

  html += '<p><b>II. ĐÁNH GIÁ CHUNG VÀ PHƯƠNG HƯỚNG KỲ TỚI</b></p>' +
    '<p>- Nhìn chung công tác TDTT trong kỳ đã bám sát kế hoạch đề ra, phong trào quần chúng tiếp tục lan tỏa sâu rộng, chất lượng chuyên môn tại các giải thi đấu được nâng lên rõ rệt.</p>' +
    '<p>- Thời gian tới, Bộ phận TDTT tiếp tục duy trì luyện tập, tổ chức các giải phong trào và quản lý khai thác hiệu quả cơ sở vật chất thể thao hiện có.</p>' +
    '<p style="font-style: italic;">Kính báo cáo ' + recipientText + ' xem xét, theo dõi và tổng hợp.</p>' +
    '<table style="border:none; margin-top: 30px;">' +
    '<tr style="border:none;">' +
    '<td style="border:none; width: 50%;"></td>' +
    '<td style="border:none; width: 50%; text-align: center;">' +
    '<i>Tân Khai, ngày ' + new Date().getDate() + ' tháng ' + (new Date().getMonth() + 1) + ' năm ' + new Date().getFullYear() + '</i><br>' +
    '<b>NGƯỜI LẬP BÁO CÁO</b><br><br><br><br>' +
    '<b>Trần Quốc Được</b>' +
    '</td></tr></table></body></html>';

  return Utilities.newBlob(html, 'application/msword', 'BaoCao.doc');
}

/**
 * Tạo tin nhắn báo cáo tiến độ KPI thi đua năm
 */
function generateKpiStatusMessage(data) {
  var acts = data.activities || [];
  var kpi = data.kpiTargets || { targetActivities: 20, targetParticipants: 1500, targetMedals: 30, targetClubs: 5 };
  var totalActs = acts.length;
  var totalParticipants = 0;
  var totalMedals = 0;
  for (var i = 0; i < acts.length; i++) {
    totalParticipants += parseInt(acts[i].participants) || 0;
    totalMedals += parseInt(acts[i].totalMedals) || 0;
  }
  var totalClubs = (data.clubs || []).length;

  var actPct = Math.round((totalActs / (kpi.targetActivities || 20)) * 100);
  var partPct = Math.round((totalParticipants / (kpi.targetParticipants || 1500)) * 100);
  var medalPct = Math.round((totalMedals / (kpi.targetMedals || 30)) * 100);
  var clubPct = Math.round((totalClubs / (kpi.targetClubs || 5)) * 100);
  var avgPct = Math.round((actPct + partPct + medalPct + clubPct) / 4);

  var msg = '📊 <b>TIẾN ĐỘ THỰC HIỆN CHỈ TIÊU THI ĐUA NĂM ' + new Date().getFullYear() + '</b>\n' +
    '⭐ Xếp loại: <b>' + (avgPct >= 100 ? 'XUẤT SẮC - VƯỢT CHỈ TIÊU' : 'ĐẠT KẾ HOẠCH') + ' (' + avgPct + '%)</b>\n\n' +
    '1. 🏆 <b>Giải đấu:</b> ' + totalActs + ' / ' + kpi.targetActivities + ' giải (' + actPct + '%)\n' +
    '2. 👥 <b>Lượt VĐV:</b> ' + totalParticipants.toLocaleString('vi-VN') + ' / ' + (kpi.targetParticipants || 1500).toLocaleString('vi-VN') + ' lượt (' + partPct + '%)\n' +
    '3. 🥇 <b>Huy chương:</b> ' + totalMedals + ' / ' + kpi.targetMedals + ' HC (' + medalPct + '%)\n' +
    '4. 🤝 <b>CLB duy trì:</b> ' + totalClubs + ' / ' + kpi.targetClubs + ' CLB (' + clubPct + '%)\n\n' +
    '📌 <i>Phong trào TDTT Phường Tân Khai đã hoàn thành và vượt mức toàn bộ các chỉ tiêu kế hoạch năm được giao.</i>';

  return msg;
}
