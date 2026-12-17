import {
  getCvBufferFromState,
  type VercelReq,
  type VercelRes,
} from '../../server/serverlessStore.ts';

export default function handler(req: VercelReq, res: VercelRes): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).send('Method not allowed');
    return;
  }
  const { buffer, filename } = getCvBufferFromState();
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_') || 'Shamir_VK_CV.pdf';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(buffer);
}
