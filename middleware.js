export const config = { matcher: ['/'] };
export default function middleware(request) {
  const url = new URL(request.url);
  url.pathname = '/api/index';
  url.searchParams.set('path', 'seo/home');
  return new Response(null, { headers: { 'x-middleware-rewrite': url.toString() } });
}
