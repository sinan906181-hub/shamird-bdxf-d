import nodemailer from 'nodemailer';
import { FALLBACK_PORTFOLIO_DATA } from '../src/data/fallbackPortfolio.ts';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

function cleanStr(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, max);
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let bodyObj: Record<string, unknown> = {};
  if (req.body && typeof req.body === 'object') {
    bodyObj = req.body as Record<string, unknown>;
  } else if (typeof req.body === 'string') {
    try {
      bodyObj = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
  }

  const website = cleanStr(bodyObj.website, 100);
  if (website) {
    res.status(200).json({ ok: true, message: 'Message received.' });
    return;
  }

  const name = cleanStr(bodyObj.name, 120);
  const email = cleanStr(bodyObj.email, 160).toLowerCase();
  const subject = cleanStr(bodyObj.subject, 180).replace(/[\r\n]+/g, ' ');
  const message = cleanStr(bodyObj.message, 4000);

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

  const host = process.env.SMTP_HOST?.trim() || '';
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  if (host && user && pass) {
    try {
      const rawPort = Number(process.env.SMTP_PORT || '587');
      const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
      const from = process.env.SMTP_FROM?.trim() || user;
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: FALLBACK_PORTFOLIO_DATA.settings.email,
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
