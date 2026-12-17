import nodemailer from 'nodemailer';
import { env } from '../config/env';

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const createTransporter = () => {
  if (!env.smtp.isConfigured) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
};

export const sendEmail = async (options: SendEmailOptions): Promise<void> => {
  const transporter = createTransporter();
  if (!transporter) {
    if (env.isProd) {
      console.error('[Email] SMTP is not configured in production. Email not sent.');
      return;
    }
    if (env.isDev) {
      console.info(`[Email Dev Fallback] To: ${options.to} | Subject: ${options.subject}\n${options.text}`);
    }
    return;
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });
};

export const sendVerificationEmail = async (email: string, name: string, token: string): Promise<void> => {
  const verifyUrl = `${env.appBaseUrl}/verify-email?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: 'Verify your WorkConnect email address',
    text: `Hi ${name},\n\nPlease verify your WorkConnect account by opening this link:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${name},</p><p>Please verify your WorkConnect account by clicking the link below:</p><p><a href="${verifyUrl}">Verify Email</a></p><p>This link expires in 24 hours.</p>`,
  });
};

export const sendPasswordResetEmail = async (email: string, name: string, token: string): Promise<void> => {
  const resetUrl = `${env.appBaseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: 'Reset your WorkConnect password',
    text: `Hi ${name},\n\nReset your WorkConnect password using this link:\n${resetUrl}\n\nThis link expires in 1 hour.`,
    html: `<p>Hi ${name},</p><p>Reset your WorkConnect password by clicking the link below:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 1 hour.</p>`,
  });
};
