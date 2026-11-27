import nodemailer from "nodemailer";
import config, { isEmailConfigured } from "../core/config.js";

let transporter;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

const getTransporter = () => {
  if (!isEmailConfigured()) return null;
  if (!transporter) transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: { user: config.smtpUser, pass: config.smtpPassword },
  });
  return transporter;
};

export const sendNotificationEmail = async ({ to, title, body, inboxUrl }) => {
  const transport = getTransporter();
  if (!transport) return false;
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body || "");
  const safeUrl = escapeHtml(inboxUrl);
  await transport.sendMail({
    from: config.smtpFrom,
    to,
    subject: title,
    text: `${title}\n\n${body || ""}\n\nOpen inbox: ${inboxUrl}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto"><h2>${safeTitle}</h2><p>${safeBody}</p><p><a href="${safeUrl}">Open inbox</a></p></div>`,
  });
  return true;
};

export const emailNotificationsConfigured = isEmailConfigured;
