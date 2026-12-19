import {
  handleEdgeVerify,
  jsonResponse,
  type PagesContext,
} from '../_lib/accessEdge';

export function onRequestPost(context: PagesContext): Promise<Response> {
  return handleEdgeVerify(context);
}

export function onRequest(): Response {
  return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
}
