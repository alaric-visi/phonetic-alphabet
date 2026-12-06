export type Route = 'convert' | 'learn' | 'quiz';
const ROUTES: readonly Route[] = ['convert', 'learn', 'quiz'];

export interface Location {
  route: Route;
  params: URLSearchParams;
}

/** Parse "#/convert?t=hello" → { route: 'convert', params: t=hello }. */
export function parseHash(hash: string): Location {
  const clean = hash.replace(/^#\/?/, '');
  const [path = '', query = ''] = clean.split('?');
  const route = (ROUTES as readonly string[]).includes(path) ? (path as Route) : 'convert';
  return { route, params: new URLSearchParams(query) };
}

export function buildHash(route: Route, params?: Record<string, string>): string {
  const q = params ? new URLSearchParams(params).toString() : '';
  return `#/${route}${q ? `?${q}` : ''}`;
}
