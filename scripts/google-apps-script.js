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

    // 0C. FEEDBACK, BUG REPORTS & TOOL REQUESTS
    if (data.action === "submit_feedback") {
      var fbSheet = ss.getSheetByName("Feedback") || ss.insertSheet("Feedback");
      if (fbSheet.getLastRow() === 0) {
        var fbHeaders = ["Timestamp", "Type", "Tool", "Name", "Contact", "Details"];
        fbSheet.appendRow(fbHeaders);
        var fbHeadRange = fbSheet.getRange(1, 1, 1, fbHeaders.length);
        fbHeadRange.setBackground("#0f172a");
        fbHeadRange.setFontColor("#38bdf8");
        fbHeadRange.setFontWeight("bold");
        fbSheet.setFrozenRows(1);
      }
      var fbType = String(data.feedbackType || "feedback").trim();
      var fbTool = String(data.toolTitle || "General / Website").trim();
      var fbName = String(data.name || "Visitor").trim();
      var fbContact = String(data.contact || "N/A").trim();
      var fbMsg = String(data.message || "").trim();
      fbSheet.appendRow([
        data.timestamp ? new Date(data.timestamp).toLocaleString() : new Date().toLocaleString(),
        fbType,
        fbTool,
        fbName,
        fbContact,
        fbMsg
      ]);
      try {
        var fbAdmin = Session.getActiveUser().getEmail() || ADMIN_SENDER_EMAIL;
        if (fbAdmin) {
          GmailApp.sendEmail(fbAdmin, "[Feedback: " + fbType + "] " + fbTool + " - " + fbName, "From: " + fbName + " (" + fbContact + ")\nTool: " + fbTool + "\nType: " + fbType + "\n\n" + fbMsg, {
            name: "Ludarp Feedback Alert"
          });
        }
      } catch (fbMailErr) {}
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        action: "submit_feedback"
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
        "Download URL",
        "1-Tap WhatsApp Reply"
      ];
      sheet.appendRow(headers);
      
      // Style Header
      var headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setBackground("#0f172a");
      headerRange.setFontColor("#38bdf8");
      headerRange.setFontWeight("bold");
      headerRange.setFontSize(10);
      sheet.getRange(1, 11).setFontColor("#22c55e");
      sheet.setFrozenRows(1);
    } else if (!String(sheet.getRange(1, 11).getValue() || "").trim()) {
      // Upgrade existing sheets that previously had Columns A-J only
      var colKHeader = sheet.getRange(1, 11);
      colKHeader.setValue("1-Tap WhatsApp Reply");
      colKHeader.setBackground("#0f172a");
      colKHeader.setFontColor("#22c55e");
      colKHeader.setFontWeight("bold");
      colKHeader.setFontSize(10);
    }
    
    var PUBLIC_HUB_BASE = "https://pradul-p.github.io/Ludarp.Civil/";
    var userEmail = (data.email || "").trim();
    var userName = (data.name || "Colleague").trim();
    var toolTitle = data.toolTitle || data.toolId || "Civil Engineering Automation Tool";
    var rawDlUrl = String(data.downloadUrl || "").trim();
    var downloadUrl;
    if (data.toolId && (!rawDlUrl || /\.(lsp)(\?|$)/i.test(rawDlUrl))) {
      downloadUrl = PUBLIC_HUB_BASE + "download.html?tool=" + encodeURIComponent(String(data.toolId).trim());
    } else if (!rawDlUrl) {
      downloadUrl = "https://github.com/PRADUL-P";
    } else {
      downloadUrl = /^https?:\/\//i.test(rawDlUrl) ? rawDlUrl : PUBLIC_HUB_BASE + rawDlUrl.replace(/^\/+/, "");
    }
    var rawToolUrl = String(data.toolUrl || "").trim();
    var toolUrl = !rawToolUrl ? PUBLIC_HUB_BASE : (/^https?:\/\//i.test(rawToolUrl) ? rawToolUrl : PUBLIC_HUB_BASE + rawToolUrl.replace(/^\/+/, ""));
    var command = data.command || "See documentation";
    var phone = (data.phone || "").trim();
    var org = (data.org || "Independent").trim();
    var method = data.method || "Instant Auto-Email";
    
    var emailSentStatus = "No Email Provided";
    
    // 1. AUTOMATIC EMAIL FROM ADMIN (PRADUL) TO USER
    if (userEmail && userEmail !== "N/A" && userEmail.indexOf("@") !== -1) {
      try {
        var subject = "Download Link: " + toolTitle + " - Ludarp Civil";
        var safeName = escapeHtml_(userName);
        var safeTitle = escapeHtml_(toolTitle);
        var safeCmd = escapeHtml_(command);
        
        var htmlBody = '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0f172a; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #334155;">' +
          '<div style="background: linear-gradient(135deg, #0284c7, #0f172a); padding: 32px 24px; text-align: center; border-bottom: 1px solid #1e293b;">' +
            '<h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">LUDARP CIVIL</h1>' +
            '<p style="margin: 6px 0 0 0; color: #38bdf8; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">AEC &amp; Civil Automation Hub</p>' +
          '</div>' +
          '<div style="padding: 28px 24px;">' +
            '<p style="font-size: 16px; color: #e2e8f0; margin-top: 0;">Hello <strong>' + safeName + '</strong>,</p>' +
            '<p style="font-size: 14px; color: #94a3b8; line-height: 1.6;">' +
              'Thank you for requesting access to <strong>' + safeTitle + '</strong> from Ludarp Civil. Here is your verified direct download link and instructions:' +
            '</p>' +
            '<div style="background-color: #1e293b; border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 12px; padding: 22px; text-align: center; margin: 24px 0;">' +
              '<div style="font-size: 11px; color: #38bdf8; font-weight: bold; text-transform: uppercase; margin-bottom: 6px;">Verified File Access</div>' +
              '<div style="font-size: 17px; font-weight: bold; color: #ffffff; margin-bottom: 18px;">' + safeTitle + '</div>' +
              '<a href="' + escapeHtml_(downloadUrl) + '" target="_blank" style="display: inline-block; background-color: #38bdf8; color: #0f172a; text-decoration: none; padding: 13px 30px; border-radius: 10px; font-weight: 800; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3);">' +
                '&darr; Download File Now' +
              '</a>' +
            '</div>' +
            '<div style="background-color: #1e293b; border-radius: 10px; padding: 16px; margin-bottom: 24px;">' +
              '<p style="margin: 0 0 8px 0; font-size: 13px; color: #cbd5e1;"><strong>Command Trigger:</strong> <code style="background-color: #0f172a; color: #38bdf8; padding: 3px 8px; border-radius: 6px; font-family: monospace;">' + safeCmd + '</code></p>' +
              '<p style="margin: 0; font-size: 13px; color: #cbd5e1;"><strong>Tool Documentation &amp; Videos:</strong> <a href="' + escapeHtml_(toolUrl) + '" target="_blank" style="color: #38bdf8; text-decoration: underline;">Open Tool Page on Hub</a></p>' +
            '</div>' +
            '<p style="font-size: 13px; color: #94a3b8; line-height: 1.6;">' +
              'If you need assistance or custom AEC automation routines for AutoCAD or Revit, feel free to reply directly to this email.' +
            '</p>' +
            '<div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #1e293b;">' +
              '<p style="margin: 0; font-size: 14px; font-weight: bold; color: #f1f5f9;">Pradul P</p>' +
              '<p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">Civil &amp; Structural Engineer &bull; Creator of Ludarp Civil</p>' +
            '</div>' +
          '</div>' +
          '<div style="background-color: #0b1120; padding: 16px 24px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b;">' +
            '&copy; Ludarp Civil &bull; Open Source AEC Automation' +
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
    
    // 1B. OPTIONAL SERVER-SIDE WHATSAPP AUTO-SEND & FREE 1-TAP WHATSAPP REPLY LINK
    var cleanPhone = normalizeWhatsAppPhone_(phone, data.cleanPhone);
    var waText = data.whatsappMessage || (
      "Hello " + userName + "!\n\n" +
      "Here is your verified download link for *" + toolTitle + "* (" + (data.version || "v2.0") + "):\n\n" +
      "*Download Link:*\n" + downloadUrl + "\n\n" +
      "*Tool Documentation & Web Hub:*\n" + toolUrl + "\n\n" +
      "Need help or custom civil tools? Feel free to reply directly to this message.\n- *Ludarp Civil Tools*"
    );
    var waLink = cleanPhone ? ("https://wa.me/" + cleanPhone + "?text=" + encodeURIComponent(waText)) : "";
    var waSentStatus = cleanPhone ? "Ready (1-Tap WA -> Col K)" : "No Phone Provided";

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
    }

    // 2. AUTOMATIC PUSH ALERT TO ADMIN (PRADUL) WITH 1-TAP PRE-FILLED WHATSAPP LINK
    try {
      var adminEmail = Session.getActiveUser().getEmail() || ADMIN_SENDER_EMAIL;
      if (adminEmail) {
        var hasValidUserEmail = userEmail && userEmail !== "N/A" && userEmail.indexOf("@") !== -1;
        var mailReplyUrl = hasValidUserEmail
          ? ("mailto:" + encodeURIComponent(userEmail) + "?subject=" + encodeURIComponent("Re: " + toolTitle + " - Ludarp Civil"))
          : "";

        var adminNoticeHtml = '<div style="font-family: sans-serif; padding: 20px; background: #0f172a; color: #fff; border-radius: 12px;">' +
          '<h2 style="color: #38bdf8; margin-top: 0;">New Download Request on Ludarp Civil</h2>' +
          '<p><strong>Name:</strong> ' + escapeHtml_(userName) + '</p>' +
          '<p><strong>Email:</strong> ' + escapeHtml_(userEmail || "N/A") + '</p>' +
          '<p><strong>Phone / WhatsApp:</strong> ' + escapeHtml_(phone || "N/A") + (cleanPhone ? ' (<code>+' + cleanPhone + '</code>)' : '') + '</p>' +
          '<p><strong>Company/Role:</strong> ' + escapeHtml_(org) + '</p>' +
          '<p><strong>Tool Requested:</strong> ' + escapeHtml_(toolTitle) + '</p>' +
          '<p><strong>Delivery Method:</strong> ' + escapeHtml_(method) + '</p>' +
          '<p><strong>Auto-Email to User:</strong> ' + escapeHtml_(emailSentStatus) + '</p>' +
          '<p><strong>WhatsApp Status:</strong> ' + escapeHtml_(waSentStatus) + '</p>' +
          '<div style="margin-top: 20px;">' +
            (waLink ? '<a href="' + waLink + '" target="_blank" style="background: #22c55e; color: #ffffff; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; margin-right: 10px; margin-bottom: 8px;">Send Download Link on WhatsApp (+' + cleanPhone + ')</a>' : '') +
            (mailReplyUrl ? '<a href="' + mailReplyUrl + '" style="background: #0284c7; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; margin-bottom: 8px;">Reply via Email</a>' : '') +
          '</div>' +
          (waLink ? '<p style="color: #94a3b8; font-size: 12px; margin-top: 8px;">Tap the green WhatsApp button on your phone or WhatsApp Web to send from +91 94977 66902 with the full download message pre-filled.</p>' : '') +
        '</div>';
        
        GmailApp.sendEmail(adminEmail, "[New Lead] " + userName + " requested " + toolTitle, "New lead: " + userName + " (" + phone + " / " + userEmail + ")" + (waLink ? "\n1-Tap WhatsApp: " + waLink : ""), {
          htmlBody: adminNoticeHtml,
          name: "Ludarp Leads Alert"
        });
      }
    } catch (adminNoticeErr) {}
    
    // 3. APPEND ROW IN SPREADSHEET (Col K adds clickable 1-Tap WhatsApp HYPERLINK)
    var waReplyCell = waLink
      ? '=HYPERLINK("' + waLink.replace(/"/g, "%22") + '", "Send WhatsApp (+' + cleanPhone + ')")'
      : "No Phone";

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
      downloadUrl,
      waReplyCell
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

function normalizeWhatsAppPhone_(rawPhone, preCleanPhone) {
  var clean = String(preCleanPhone || rawPhone || "").replace(/[^0-9]/g, "").trim();
  if (clean.length === 11 && clean.charAt(0) === "0") {
    clean = clean.substring(1);
  }
  if (clean.length === 10 && /^[6-9]/.test(clean)) {
    clean = "91" + clean;
  }
  return clean;
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
