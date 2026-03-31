const nodemailer = require("nodemailer");
const { getAdminPhoneRecipients } = require("../config/appProfiles");

function smsProvider() {
  return String(process.env.SMS_PROVIDER || "demo").trim().toLowerCase();
}

function twilioConfigured() {
  return Boolean(
    smsProvider() === "twilio" &&
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_MESSAGING_SERVICE_SID)
  );
}

function smtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function buildCriticalSmsBody(violation) {
  return [
    "CloudShield critical alert detected.",
    `Resource: ${violation.resourceName}.`,
    `Policy: ${violation.policyName}.`,
    `Action: ${violation.action}.`,
    `Risk: ${violation.riskScore}.`
  ].join(" ");
}

async function sendTwilioSms({ recipient, body }) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const endpoint = `https://api.twilio.com/2010-4-01/Accounts/${accountSid}/Messages.json`;
  const payload = new URLSearchParams({
    To: recipient,
    Body: body
  });

  if (process.env.TWILIO_MESSAGING_SERVICE_SID) {
    payload.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID);
  } else {
    payload.set("From", process.env.TWILIO_FROM_NUMBER);
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: payload
  });
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "Twilio SMS request failed.");
    error.statusCode = response.status;
    error.details = data;
    throw error;
  }

  return {
    sid: data.sid,
    status: data.status,
    to: data.to
  };
}

async function sendNtfyNotification({ topic, body, title }) {
  const endpoint = `https://ntfy.sh/${topic}`;
  
  const response = await fetch(endpoint, {
    method: "POST",
    body,
    headers: {
      "Title": title,
      "Priority": "high",
      "Tags": "warning,shield"
    }
  });

  if (!response.ok) {
    throw new Error(`ntfy.sh request failed with status ${response.status}`);
  }

  return {
    provider: "ntfy",
    topic,
    status: "sent"
  };
}

async function sendEmailAlert({ violation }) {
  if (!smtpConfigured()) return null;

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "465"),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const body = buildCriticalSmsBody(violation);
    
    return await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: process.env.SMTP_USER, 
      subject: `🚨 CloudShield CRITICAL: ${violation.resourceName}`,
      text: body,
      html: `
        <div style="font-family: sans-serif; padding: 20px; border: 2px solid #ff4444; border-radius: 10px;">
          <h2 style="color: #ff4444;">Critical Security Alert</h2>
          <p><strong>Resource:</strong> ${violation.resourceName}</p>
          <p><strong>Policy:</strong> ${violation.policyName}</p>
          <p><strong>Action Taken:</strong> ${violation.action}</p>
          <p><strong>Severity:</strong> <span style="background: #ff4444; color: white; padding: 2px 6px; border-radius: 4px;">CRITICAL</span></p>
          <hr/>
          <p style="font-size: 12px; color: #666;">This is an automated alert from your CloudShield instance.</p>
        </div>
      `
    });
  } catch (error) {
    console.error("Email notification failed:", error.message);
    return null;
  }
}

async function sendCriticalAlertSms({ violation }) {
  const recipients = getAdminPhoneRecipients();
  const body = buildCriticalSmsBody(violation);
  const ntfyTopic = process.env.NTFY_TOPIC || `cloudshield_alerts_${Math.random().toString(36).substring(7)}`;

  const results = {
    channel: "sms",
    provider: "demo",
    mode: "demo",
    recipients,
    body
  };

  // Try email alert (if SMTP configured)
  if (smtpConfigured()) {
    await sendEmailAlert({ violation });
    results.email = "sent";
  }

  // Try ntfy.sh (as fallback)
  try {
    await sendNtfyNotification({
      topic: ntfyTopic,
      title: "CloudShield Critical Alert",
      body: body
    });
    results.ntfy = { topic: ntfyTopic, status: "delivered" };
  } catch (err) {}

  if (twilioConfigured()) {
    const deliveries = [];

    for (const recipient of recipients) {
      deliveries.push(await sendTwilioSms({ recipient, body }));
    }

    return {
      ...results,
      provider: "twilio",
      mode: "twilio",
      deliveries
    };
  }

  return results;
}

module.exports = {
  getAdminPhoneRecipients,
  twilioConfigured,
  sendCriticalAlertSms
};
