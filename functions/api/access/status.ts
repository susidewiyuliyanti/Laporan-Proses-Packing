import {
  handleEdgeStatus,
  jsonResponse,
  type PagesContext,
} from '../_lib/accessEdge';

export function onRequestGet(context: PagesContext): Promise<Response> {
  return handleEdgeStatus(context);
}

export function onRequest(): Response {
  return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'GET' });
}
