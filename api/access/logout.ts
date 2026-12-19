import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAccessLogout, sendJson } from '../_lib/accessCore.js';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(
      res,
      405,
      { error: 'Method Not Allowed' },
      { Allow: 'POST' }
    );
    return;
  }

  const result = handleAccessLogout(req.headers.authorization);
  sendJson(res, result.status, result.body);
}
