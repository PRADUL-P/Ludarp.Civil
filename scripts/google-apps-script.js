/**
 * Google Apps Script for Ludarp Civil Tools Hub
 * 
 * FEATURES:
 * 1. Appends every new lead and download request to your Google Sheet in real-time.
 * 2. AUTOMATICALLY emails the user the verified download link & instructions
 *    directly from the admin's Gmail account (Pradul) the instant they submit!
 * 3. Sends an instant alert to the Admin's phone/email with 1-click WhatsApp button.
 * 
 * 1-MINUTE DEPLOYMENT INSTRUCTIONS:
 * 1. Open your Google Sheet (e.g. named "Ludarp Civil Leads").
 * 2. Click Extensions > Apps Script.
 * 3. Replace all code in Code.gs with this file's code.
 * 4. Click "Deploy" > "Manage deployments" (or "New deployment").
 *    - Type: Web app
 *    - Description: "Ludarp Leads & Auto-Mailer"
 *    - Execute as: "Me" (your Google account)
 *    - Who has access: "Anyone"
 * 5. Click "Deploy", grant permissions, and copy the Web App URL (ends in /exec).
 * 6. Paste the URL into the Admin portal on Ludarp Civil Hub!
 */

function doPost(e) {
  var ADMIN_SENDER_EMAIL = "ludarp.public@gmail.com";
  var ADMIN_WHATSAPP_NUMBER = "919497766902"; // +91 9497766902

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Parse incoming JSON payload
    var data = {};
    if (e && e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    }

    // 0. SYNC MASTER SHORTCUTS TAB (AutoCAD + Revit) IF REQUESTED
    if (data.action === "sync_shortcuts" && Array.isArray(data.shortcuts)) {
      var scSheet = ss.getSheetByName("Shortcuts Database") || ss.insertSheet("Shortcuts Database");
      scSheet.clear();
      var scHeaders = [
        "ID", "Software", "Shortcut Key", "Action", "Title",
        "Category", "Phase", "Difficulty", "Description", "Pro Tip"
      ];
      var rows = [scHeaders];
      for (var i = 0; i < data.shortcuts.length; i++) {
        var s = data.shortcuts[i] || {};
        rows.push([
          s.id || "",
          s.software || "AutoCAD",
          s.shortcut || s.keys || "",
          s.action || "",
          s.title || "",
          s.category || "",
          s.phase || "",
          s.difficulty || "",
          s.description || s.desc || "",
          s.proTip || ""
        ]);
      }
      scSheet.getRange(1, 1, rows.length, scHeaders.length).setValues(rows);
      var scHeaderRange = scSheet.getRange(1, 1, 1, scHeaders.length);
      scHeaderRange.setBackground("#0f172a");
      scHeaderRange.setFontColor("#38bdf8");
      scHeaderRange.setFontWeight("bold");
      scHeaderRange.setFontSize(10);
      scSheet.setFrozenRows(1);

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        syncedShortcuts: data.shortcuts.length
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // 0B. SYNC QUIZ PROFILE / ATTEMPT HISTORY ACROSS DEVICES
    if ((data.action === "sync_quiz_attempt" || data.action === "save_quiz_profile") && data.email) {
      var emailKey = String(data.email || "").trim().toLowerCase();
      var userNameQ = String(data.name || "Learner").trim();
      var nowStr = new Date().toLocaleString();

      // Append quiz attempt to "Quiz History" if attempt data present
      if (data.action === "sync_quiz_attempt" && data.attempt) {
        var qhSheet = ss.getSheetByName("Quiz History") || ss.insertSheet("Quiz History");
        if (qhSheet.getLastRow() === 0) {
          qhSheet.appendRow(["Timestamp", "User Name", "Email / Username", "Track", "Level", "Score", "Total XP"]);
          qhSheet.setFrozenRows(1);
        }
        qhSheet.appendRow([
          data.attempt.date || nowStr,
          userNameQ,
          emailKey,
          data.attempt.software || "Both",
          data.attempt.level || "Beginner",
          data.attempt.score || 0,
          data.profile && data.profile.totalXp ? data.profile.totalXp : (data.attempt.score || 0)
        ]);
      }

      // Upsert full profile snapshot into "Quiz Profiles"
      if (data.profile) {
        var qpSheet = ss.getSheetByName("Quiz Profiles") || ss.insertSheet("Quiz Profiles");
        if (qpSheet.getLastRow() === 0) {
          qpSheet.appendRow(["Updated At", "Email / Username", "Full Name", "PIN Hash", "Profile JSON"]);
          qpSheet.setFrozenRows(1);
        }
        var lastRow = qpSheet.getLastRow();
        var targetRow = -1;
        if (lastRow > 1) {
          var emailsCol = qpSheet.getRange(2, 2, lastRow - 1, 1).getValues();
          for (var r = 0; r < emailsCol.length; r++) {
            if (String(emailsCol[r][0] || "").trim().toLowerCase() === emailKey) {
              targetRow = r + 2;
              break;
            }
          }
        }
        var rowValues = [
          nowStr,
          emailKey,
          userNameQ,
          String(data.pinHash || data.profile.pinHash || ""),
          JSON.stringify(data.profile)
        ];
        if (targetRow !== -1) {
          qpSheet.getRange(targetRow, 1, 1, 5).setValues([rowValues]);
        } else {
          qpSheet.appendRow(rowValues);
        }
      }

      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        action: data.action
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var sheet = ss.getSheetByName("Leads") || ss.getActiveSheet();
    
    // Auto-create header row with styling if sheet is blank
    if (sheet.getLastRow() === 0) {
      var headers = [
        "Timestamp",
        "Full Name",
        "Email",
        "Phone / WhatsApp",
        "Organization / Role",
        "Tool Requested",
        "Delivery Method",
        "Email Auto-Sent",
        "WhatsApp Auto-Sent",
        "Download URL"
      ];
      sheet.appendRow(headers);
      
      // Style Header
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setBackground("#0f172a");
      headerRange.setFontColor("#38bdf8");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(10);
      sheet.setFrozenRows(1);
    }
    
    var userEmail = (data.email || "").trim();
    var userName = (data.name || "Colleague").trim();
    var toolTitle = data.toolTitle || data.toolId || "Civil Engineering Automation Tool";
    var downloadUrl = data.downloadUrl || "https://github.com/PRADUL-P";
    var toolUrl = data.toolUrl || "https://pradul-p.github.io/Ludarp.Civil/";
    var command = data.command || "See documentation";
    var phone = (data.phone || "").trim();
    var org = (data.org || "Independent").trim();
    var method = data.method || "Automated Link";
    
    var emailSentStatus = "No Email Provided";
    
    // 1. AUTOMATIC EMAIL FROM ADMIN (PRADUL) TO USER
    if (userEmail && userEmail !== "N/A" && userEmail.indexOf("@") !== -1) {
      try {
        var subject = "⚡ Download Link: " + toolTitle + " — Ludarp Civil";
        
        var htmlBody = '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0f172a; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #334155;">' +
          '<div style="background: linear-gradient(135deg, #0284c7, #0f172a); padding: 32px 24px; text-align: center; border-bottom: 1px solid #1e293b;">' +
            '<h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">LUDARP CIVIL</h1>' +
            '<p style="margin: 6px 0 0 0; color: #38bdf8; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">AEC &amp; Civil Automation Hub</p>' +
          '</div>' +
          '<div style="padding: 28px 24px;">' +
            '<p style="font-size: 16px; color: #e2e8f0; margin-top: 0;">Hello <strong>' + userName + '</strong>,</p>' +
            '<p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">' +
              'Thank you for requesting access to <strong>' + toolTitle + '</strong> from Ludarp Civil. Here is your verified direct download link and instructions:' +
            '</p>' +
            '<div style="background-color: #1e293b; border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 12px; padding: 22px; text-align: center; margin: 24px 0;">' +
              '<div style="font-size: 11px; color: #38bdf8; font-weight: bold; text-transform: uppercase; margin-bottom: 6px;">Verified File Access</div>' +
              '<div style="font-size: 17px; font-weight: bold; color: #ffffff; margin-bottom: 18px;">' + toolTitle + '</div>' +
              '<a href="' + downloadUrl + '" target="_blank" style="display: inline-block; background-color: #38bdf8; color: #0f172a; text-decoration: none; padding: 13px 30px; border-radius: 10px; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3);">' +
                '📥 Download File Now' +
              '</a>' +
            '</div>' +
            '<div style="background-color: #1e293b; border-radius: 10px; padding: 16px; margin-bottom: 24px;">' +
              '<p style="margin: 0 0 8px 0; font-size: 13px; color: #cbd5e1;"><strong>Command Trigger:</strong> <code style="background-color: #0f172a; color: #38bdf8; padding: 3px 8px; border-radius: 6px; font-family: monospace;">' + command + '</code></p>' +
              '<p style="margin: 0; font-size: 13px; color: #cbd5e1;"><strong>Tool Documentation &amp; Videos:</strong> <a href="' + toolUrl + '" target="_blank" style="color: #38bdf8; text-decoration: underline;">Open Tool Page on Hub</a></p>' +
            '</div>' +
            '<p style="font-size: 13px; color: #94a3b8; line-height: 1.6;">' +
              'If you need assistance or custom AEC automation routines for AutoCAD or Revit, feel free to reply directly to this email.' +
            '</p>' +
            '<div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #1e293b;">' +
              '<p style="margin: 0; font-size: 14px; font-weight: bold; color: #f1f5f9;">Pradul P</p>' +
              '<p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">Civil &amp; Structural Engineer • Creator of Ludarp Civil</p>' +
            '</div>' +
          '</div>' +
          '<div style="background-color: #0b1120; padding: 16px 24px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b;">' +
            '© Ludarp Civil • Open Source AEC Automation' +
          '</div>' +
        '</div>';
        
        var plainBody = "Hello " + userName + ",\n\n" +
          "Here is your verified download link for " + toolTitle + ":\n" +
          downloadUrl + "\n\n" +
          "Command: " + command + "\n" +
          "Documentation: " + toolUrl + "\n\n" +
          "Best regards,\nPradul P (Ludarp Civil)";
          
        try {
          GmailApp.sendEmail(userEmail, subject, plainBody, {
            htmlBody: htmlBody,
            name: "Pradul P | Ludarp Civil",
            from: ADMIN_SENDER_EMAIL,
            replyTo: ADMIN_SENDER_EMAIL
          });
        } catch (aliasErr) {
          // Fallback if script is deployed under another account without Send-As alias
          GmailApp.sendEmail(userEmail, subject, plainBody, {
            htmlBody: htmlBody,
            name: "Pradul P | Ludarp Civil",
            replyTo: ADMIN_SENDER_EMAIL
          });
        }
        
        emailSentStatus = "Sent from " + ADMIN_SENDER_EMAIL + " to " + userEmail;
      } catch (mailErr) {
        emailSentStatus = "Error: " + mailErr.toString();
      }
    }
    
    // 1B. OPTIONAL SERVER-SIDE WHATSAPP AUTO-SEND (Configure WHATSAPP_API_URL & WHATSAPP_API_TOKEN in Apps Script Project Settings -> Script Properties)
    var waSentStatus = "Manual / Client Link";
    var cleanPhone = (data.cleanPhone || phone.replace(/[^0-9]/g, '')).trim();
    if (cleanPhone.length === 10 && /^[6-9]/.test(cleanPhone)) {
      cleanPhone = "91" + cleanPhone;
    }
    var waText = data.whatsappMessage || ("Hello " + userName + "! Here is your verified download link for " + toolTitle + ": " + downloadUrl + "\nDocs: " + toolUrl + "\n- Ludarp Civil Tools");

    if (cleanPhone) {
      try {
        var props = PropertiesService.getScriptProperties();
        var waApiUrl = props.getProperty("WHATSAPP_API_URL");
        var waApiToken = props.getProperty("WHATSAPP_API_TOKEN");
        if (waApiUrl) {
          var payload = {
            token: waApiToken || "",
            from: ADMIN_WHATSAPP_NUMBER,
            to: "+" + cleanPhone,
            chatId: cleanPhone + "@c.us",
            phone: cleanPhone,
            body: waText,
            message: waText
          };
          var waResp = UrlFetchApp.fetch(waApiUrl, {
            method: "post",
            contentType: "application/json",
            headers: waApiToken ? { "Authorization": "Bearer " + waApiToken } : {},
            payload: JSON.stringify(payload),
            muteHttpExceptions: true
          });
          waSentStatus = "API Auto-Sent (" + waResp.getResponseCode() + ")";
        }
      } catch (waErr) {
        waSentStatus = "WA Error: " + waErr.toString();
      }
    } else {
      waSentStatus = "No Phone Provided";
    }

    // 2. AUTOMATIC PUSH ALERT TO ADMIN (PRADUL)
    try {
      var adminEmail = Session.getActiveUser().getEmail() || ADMIN_SENDER_EMAIL;
      if (adminEmail) {
        var cleanPhone = phone.replace(/[^0-9]/g, '');
        var waLink = cleanPhone ? ("https://wa.me/" + cleanPhone + "?text=" + encodeURIComponent("Hello " + userName + ", thank you for your interest in " + toolTitle + " from Ludarp Civil! Here is your download link: " + downloadUrl)) : "";
        
        var adminNoticeHtml = '<div style="font-family: sans-serif; padding: 20px; background: #0f172a; color: #fff; border-radius: 12px;">' +
          '<h2 style="color: #38bdf8; margin-top: 0;">⚡ New Download Request on Ludarp Civil!</h2>' +
          '<p><strong>Name:</strong> ' + userName + '</p>' +
          '<p><strong>Email:</strong> ' + userEmail + '</p>' +
          '<p><strong>Phone / WhatsApp:</strong> ' + phone + '</p>' +
          '<p><strong>Company/Role:</strong> ' + org + '</p>' +
          '<p><strong>Tool Requested:</strong> ' + toolTitle + '</p>' +
          '<p><strong>Delivery Method:</strong> ' + method + '</p>' +
          '<p><strong>Auto-Email to User:</strong> ' + emailSentStatus + '</p>' +
          (waLink ? '<p style="margin-top: 20px;"><a href="' + waLink + '" target="_blank" style="background: #22c55e; color: #fff; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">💬 Message ' + userName + ' on WhatsApp</a></p>' : '') +
        '</div>';
        
        GmailApp.sendEmail(adminEmail, "🔔 New Lead: " + userName + " requested " + toolTitle, "New lead: " + userName + " (" + phone + " / " + userEmail + ")", {
          htmlBody: adminNoticeHtml,
          name: "Ludarp Leads Alert"
        });
      }
    } catch (adminNoticeErr) {}
    
    // 3. APPEND ROW IN SPREADSHEET
    sheet.appendRow([
      data.timestamp ? new Date(data.timestamp).toLocaleString() : new Date().toLocaleString(),
      userName,
      userEmail,
      phone,
      org,
      toolTitle,
      method,
      emailSentStatus,
      waSentStatus,
      downloadUrl
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      emailSent: emailSentStatus,
      whatsappSent: waSentStatus
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var callback = params.callback ? String(params.callback).replace(/[^a-zA-Z0-9_$.]/g, "") : "";
  var action = params.action || "ping";
  var resultObj = {
    status: "online",
    service: "Ludarp Civil Leads, Shortcuts & Quiz Cloud Sync API",
    activeTime: new Date().toISOString()
  };

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (action === "get_quiz_profile" && params.email) {
      var targetEmail = String(params.email).trim().toLowerCase();
      var qpSheet = ss.getSheetByName("Quiz Profiles");
      resultObj = { status: "not_found" };
      if (qpSheet && qpSheet.getLastRow() > 1) {
        var rows = qpSheet.getRange(2, 1, qpSheet.getLastRow() - 1, 5).getValues();
        for (var i = 0; i < rows.length; i++) {
          if (String(rows[i][1] || "").trim().toLowerCase() === targetEmail) {
            resultObj = {
              status: "found",
              pinHash: String(rows[i][3] || ""),
              profile: JSON.parse(rows[i][4] || "{}")
            };
            break;
          }
        }
      }
    } else {
      var leadsSheet = ss.getSheetByName("Leads") || ss.getActiveSheet();
      var scSheet = ss.getSheetByName("Shortcuts Database");
      var qhSheet = ss.getSheetByName("Quiz History");
      resultObj.leadsCount = leadsSheet ? Math.max(0, leadsSheet.getLastRow() - 1) : 0;
      resultObj.shortcutsCount = scSheet ? Math.max(0, scSheet.getLastRow() - 1) : 0;
      resultObj.quizAttemptsCount = qhSheet ? Math.max(0, qhSheet.getLastRow() - 1) : 0;
    }
  } catch (err) {
    resultObj = { status: "error", message: err.toString() };
  }

  var jsonText = JSON.stringify(resultObj);
  if (callback) {
    return ContentService.createTextOutput(callback + "(" + jsonText + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonText).setMimeType(ContentService.MimeType.JSON);
}
