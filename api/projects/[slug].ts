import {
  getPublicPortfolioSnapshot,
  type VercelReq,
  type VercelRes,
} from '../../server/serverlessStore.ts';

export default function handler(req: VercelReq, res: VercelRes): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const rawSlug = req.query?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
  const project = slug ? getPublicPortfolioSnapshot().projects.find((p) => p.slug === slug) : null;
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({ project });
}
