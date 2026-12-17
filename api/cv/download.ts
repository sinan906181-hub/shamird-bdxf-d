import { buildDefaultCvPdfString } from '../../server/cvGenerator.ts';

interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  send: (body: string) => void;
}

export default function handler(req: VercelRequestLike, res: VercelResponseLike): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).send('Method not allowed');
    return;
  }
  const pdf = buildDefaultCvPdfString();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="Shamir_VK_CV.pdf"');
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  res.status(200).send(pdf);
}
