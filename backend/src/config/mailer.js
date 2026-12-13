import nodemailer from 'nodemailer';
import { env } from './env.js';

let transporter = null;

function getTransporter() {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

/**
 * Dispatches an outbound CRM email when SMTP credentials are configured.
 * Safely degrades to CRM-logged mode when SMTP is not configured in local dev.
 */
export async function deliverOutboundEmail({ to, subject, text, replyTo }) {
  const client = getTransporter();
  if (!client) {
    return { delivered: false, mode: 'logged_only' };
  }
  try {
    const info = await client.sendMail({
      from: env.smtp.from,
      to,
      replyTo,
      subject,
      text,
    });
    return { delivered: true, mode: 'smtp', messageId: info.messageId };
  } catch (err) {
    return { delivered: false, mode: 'smtp_fallback', error: err.message };
  }
}
