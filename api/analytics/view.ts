interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponseLike;
  end: () => void;
}

export default function handler(_req: VercelRequestLike, res: VercelResponseLike): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(204).end();
}
