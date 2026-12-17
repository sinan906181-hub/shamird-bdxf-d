import { FALLBACK_PORTFOLIO_DATA } from '../../src/data/fallbackPortfolio.ts';

interface VercelRequestLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  json: (data: unknown) => void;
}

export default function handler(req: VercelRequestLike, res: VercelResponseLike): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const rawSlug = req.query?.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
  const project = slug ? FALLBACK_PORTFOLIO_DATA.projects.find((p) => p.slug === slug) : null;
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  res.status(200).json({ project });
}
