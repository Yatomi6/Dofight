import { siteUrl } from '#lib/server/site.js';
import type { RequestHandler } from './$types';

const body = ['User-agent: *', 'Allow: /', 'Disallow: /compte', 'Disallow: /administration', 'Disallow: /connexion', 'Disallow: /publier', 'Disallow: /auth/', 'Disallow: /api/', ''].join('\n');

export const GET: RequestHandler = () =>
	new Response(`${body}\nSitemap: ${siteUrl}/sitemap.xml\n`, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
