import nodemailer from 'nodemailer';
import {
  cleanText,
  getServerlessState,
  getSmtpConfig,
  newServerlessId,
  parseJsonBody,
  saveServerlessState,
  type VercelReq,
  type VercelRes,
} from '../server/serverlessStore.ts';

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const bodyObj = await parseJsonBody(req);
  const website = cleanText(String(bodyObj.website ?? ''), 100);
  if (website) {
    res.status(200).json({ ok: true, message: 'Message received.' });
    return;
  }

  const name = cleanText(String(bodyObj.name ?? ''), 120);
  const email = cleanText(String(bodyObj.email ?? ''), 160).toLowerCase();
  const subject = cleanText(String(bodyObj.subject ?? ''), 180).replace(/[\r\n]+/g, ' ');
  const message = cleanText(String(bodyObj.message ?? ''), 4000);

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (subject.length < 2) {
    res.status(400).json({ error: 'Please enter a subject.' });
    return;
  }
  if (message.length < 10) {
    res.status(400).json({ error: 'Message must be at least 10 characters.' });
    return;
  }

  const state = getServerlessState();
  state.messages.unshift({
    id: newServerlessId('msg'),
    name,
    email,
    subject,
    message,
    isRead: false,
    createdAt: new Date().toISOString(),
    replies: [],
  });
  saveServerlessState(state);

  const smtp = getSmtpConfig();
  if (smtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        auth: { user: smtp.user, pass: smtp.pass },
      });
      await transporter.sendMail({
        from: smtp.from,
        to: state.settings.email,
        replyTo: email,
        subject: `[Portfolio Inquiry] ${subject}`,
        text: `New message from ${name} (${email}):\n\n${message}`,
      });
    } catch {
      // Do not fail public contact confirmation if optional SMTP notification errors
    }
  }

  res.status(201).json({ ok: true, message: 'Thank you. Your message has been sent to Shamir.' });
}
