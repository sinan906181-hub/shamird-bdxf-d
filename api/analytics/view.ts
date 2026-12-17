import {
  getServerlessState,
  saveServerlessState,
  type VercelReq,
  type VercelRes,
} from '../../server/serverlessStore.ts';

export default function handler(_req: VercelReq, res: VercelRes): void {
  try {
    const state = getServerlessState();
    state.settings.pageViews = (state.settings.pageViews || 0) + 1;
    saveServerlessState(state);
  } catch {
    // Analytics must never fail page rendering
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(204).end();
}
