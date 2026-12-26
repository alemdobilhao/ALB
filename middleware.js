export const config = { matcher: ['/'] };
export default function middleware(request) {
  const url = new URL(request.url);
  url.pathname = '/api/index';
  url.searchParams.set('path', 'seo/home');
  return Response.rewrite(url);
}
