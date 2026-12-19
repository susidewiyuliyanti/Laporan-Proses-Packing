import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAccessStatus, sendJson } from '../_lib/accessCore.js';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(
      res,
      405,
      { error: 'Method Not Allowed' },
      { Allow: 'GET' }
    );
    return;
  }

  const result = handleAccessStatus(req.headers.authorization);
  sendJson(res, result.status, result.body);
}
