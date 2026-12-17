import fs from 'node:fs';
import {
  getMediaFilePath,
  getPublicPortfolioSnapshot,
  type VercelReq,
  type VercelRes,
} from '../server/serverlessStore.ts';

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

export default function handler(req: VercelReq, res: VercelRes): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawMedia = req.query?.media;
  const mediaName = Array.isArray(rawMedia) ? rawMedia[0] : rawMedia;
  if (mediaName) {
    const filePath = getMediaFilePath(mediaName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const ext = mediaName.split('.').pop()?.toLowerCase() || '';
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.status(200).send(fs.readFileSync(filePath));
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json(getPublicPortfolioSnapshot());
}
