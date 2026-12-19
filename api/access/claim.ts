import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getClientKeyFromHeaders,
  handleAccessClaim,
  readJsonBody,
  sendJson,
} from '../_lib/accessCore.js';

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    sendJson(
      res,
      405,
      { error: 'Method Not Allowed' },
      { Allow: 'POST' }
    );
    return;
  }

  const body = await readJsonBody(req);
  if (!body) {
    sendJson(res, 400, { error: 'Payload JSON tidak valid.' });
    return;
  }

  const clientKey = getClientKeyFromHeaders(
    req.headers,
    req.socket?.remoteAddress
  );
  const result = handleAccessClaim(body.code, clientKey);
  sendJson(res, result.status, result.body);
}
