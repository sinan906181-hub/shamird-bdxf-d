import { handleVercelAdminRequest } from '../server/serverlessHandlers.ts';
import type { VercelReq, VercelRes } from '../server/serverlessStore.ts';

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  await handleVercelAdminRequest(req, res);
}
