import {
  handleEdgeClaim,
  jsonResponse,
  type PagesContext,
} from '../_lib/accessEdge';

export function onRequestPost(context: PagesContext): Response {
  return handleEdgeClaim(context);
}

export function onRequest(): Response {
  return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
}
