import nodemailer from 'nodemailer';
import { env } from './env.js';

let transporter = null;
let transporterOverride = null;

export function setMailerTransporterOverride(customTransporter = null) {
  transporterOverride = customTransporter;
}

export function resetMailerTransporter() {
  transporter = null;
}

export function isSmtpConfigured() {
  return Boolean(transporterOverride || env.smtp.host);
}

function getTransporter() {
  if (transporterOverride) return transporterOverride;
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporter;
}

function isNonRetryableSmtpError(err) {
  const code = String(err?.code || '').toUpperCase();
  const responseCode = Number(err?.responseCode || 0);
  if (code === 'EAUTH' || code === 'EENVELOPE') return true;
  if (responseCode >= 500 && responseCode < 600) return true;
  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Dispatches an outbound CRM email when SMTP credentials are configured.
 * Supports HTML + plain-text content and transient failure retries.
 * Safely degrades to CRM-logged mode when SMTP is not configured in local dev.
 */
export async function deliverOutboundEmail({
  to,
  subject,
  text,
  html,
  replyTo,
  from,
  maxAttempts = 3,
  retryDelayMs = 350,
}) {
  const client = getTransporter();
  if (!client) {
    return {
      delivered: false,
      mode: 'logged_only',
      attempts: 0,
      error: 'SMTP server is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS).',
    };
  }

  const attemptsLimit = Math.max(1, Math.min(5, Number(maxAttempts) || 1));
  let attemptsUsed = 0;
  let lastError = null;

  for (let attempt = 1; attempt <= attemptsLimit; attempt += 1) {
    attemptsUsed = attempt;
    try {
      const mailPayload = {
        from: from || env.smtp.from,
        to,
        subject,
        text,
      };
      if (html) mailPayload.html = html;
      if (replyTo) mailPayload.replyTo = replyTo;

      const info = await client.sendMail(mailPayload);
      return {
        delivered: true,
        mode: 'smtp',
        attempts: attemptsUsed,
        messageId: info?.messageId || '',
      };
    } catch (err) {
      lastError = err;
      if (attempt >= attemptsLimit || isNonRetryableSmtpError(err)) {
        break;
      }
      const delay = Math.max(0, Number(retryDelayMs) || 0) * attempt;
      if (delay > 0) {
        await sleep(delay);
      }
    }
  }

  return {
    delivered: false,
    mode: 'smtp_fallback',
    attempts: attemptsUsed,
    error: lastError?.message || 'SMTP delivery failed.',
  };
}
