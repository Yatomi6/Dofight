import { listSitemapData } from '#lib/server/catalogue.js';
import { listSitemapGuides } from '#lib/server/explore.js';
import { siteUrl } from '#lib/server/site.js';
import type { RequestHandler } from './$types';

const staticPaths = ['/', '/combats', '/statistiques', '/guides', '/donjons', '/classes', '/succes', '/palmares', '/a-propos', '/guides/analyser-un-combat', '/soutenir', '/mentions-legales', '/confidentialite', '/cgu', '/regles-records', '/retrait-contenu'];

function escapeXml(value: string) {
	return value.replace(
		/[<>&'"]/g,
		(character) =>
			({
				'<': '&lt;',
				'>': '&gt;',
				'&': '&amp;',
				"'": '&apos;',
				'"': '&quot;'
			})[character] ?? character
	);
}

function urlEntry(path: string, lastmod?: string | null) {
	const modified = lastmod ? new Date(lastmod) : null;
	const lastmodTag = modified && !Number.isNaN(modified.getTime()) ? `<lastmod>${modified.toISOString()}</lastmod>` : '';
	return `<url><loc>${escapeXml(siteUrl + path)}</loc>${lastmodTag}</url>`;
}

export const GET: RequestHandler = async ({ locals }) => {
	const [{ fights, authors }, guides] = await Promise.all([listSitemapData(locals.supabase), listSitemapGuides(locals.supabase)]);
	const entries = [
		...staticPaths.map((path) => urlEntry(path)),
		...fights.map((fight) => urlEntry('/combats/' + fight.id, fight.lastmod)),
		...authors.map((author) => urlEntry('/auteurs/' + author.id, author.lastmod)),
		...guides.dungeons.map((id) => urlEntry('/donjons/' + encodeURIComponent(id))),
		...guides.classes.map((id) => urlEntry('/classes/' + encodeURIComponent(id))),
		...guides.achievements.map((id) => urlEntry('/succes/' + encodeURIComponent(id)))
	];
	const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
	return new Response(body, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
