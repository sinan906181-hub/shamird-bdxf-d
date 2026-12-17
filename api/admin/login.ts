import { handleAdminLoginEndpoint } from '../../server/serverlessHandlers.ts';
import type { VercelReq, VercelRes } from '../../server/serverlessStore.ts';

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  await handleAdminLoginEndpoint(req, res);
}
