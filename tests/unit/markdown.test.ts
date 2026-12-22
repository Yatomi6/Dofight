import { describe, expect, it } from 'vitest';
import { formatTimecode, parseMarkerTimecode, parseTimecode, renderMarkdown } from '../../src/lib/markdown.js';
import { legacyReportReason, reportReasonLabel, reportReasonValues } from '../../src/lib/reports.js';

describe('timecodes', () => {
	it('convertit mm:ss, hh:mm:ss et les secondes', () => {
		expect(parseTimecode('1:30')).toBe(90);
		expect(parseTimecode('01:02:03')).toBe(3723);
		expect(parseTimecode('1:60')).toBeNull();
		expect(parseTimecode('90')).toBeNull();
		expect(parseMarkerTimecode('90')).toBe(90);
		expect(parseMarkerTimecode('1:30')).toBe(90);
		expect(parseMarkerTimecode('abc')).toBeNull();
	});

	it('formate les timecodes', () => {
		expect(formatTimecode(90)).toBe('1:30');
		expect(formatTimecode(3723)).toBe('1:02:03');
		expect(formatTimecode(0)).toBe('0:00');
	});
});

describe('rendu Markdown complet et sûr', () => {
	it('échappe le HTML brut et rend les accents', () => {
		const html = renderMarkdown('<script>alert(1)</script> **gras** *italique*');
		expect(html).not.toContain('<script>');
		expect(html).toContain('&lt;script&gt;');
		expect(html).toContain('<strong>gras</strong>');
		expect(html).toContain('<em>italique</em>');
	});

	it('rend les six niveaux de titres avec une hiérarchie distincte et sans h1', () => {
		const html = renderMarkdown('# Titre 1\n\n## Titre 2\n\n### Titre 3\n\n#### Titre 4\n\n##### Titre 5\n\n###### Titre 6');
		expect(html).toContain('<h3 class="md-heading md-h1">Titre 1</h3>');
		expect(html).toContain('<h4 class="md-heading md-h2">Titre 2</h4>');
		expect(html).toContain('<h5 class="md-heading md-h3">Titre 3</h5>');
		expect(html).toContain('<h6 class="md-heading md-h4">Titre 4</h6>');
		expect(html).toContain('<h6 class="md-heading md-h5">Titre 5</h6>');
		expect(html).toContain('<h6 class="md-heading md-h6">Titre 6</h6>');
		expect(html).not.toContain('<h1');
	});

	it('rend listes imbriquées, tâches, citations, tableaux, code, liens, autoliens et images', () => {
		const source = ['- un', '  - imbriqué', '- deux', '', '1. premier', '2. second', '', '- [x] fait', '- [ ] à faire', '', '> citation', '', '| Col A | Col B |', '| --- | --- |', '| 1 | 2 |', '', '~~barré~~ et `code`', '', '```js', '<script>alert(1)</script>', '```', '', '[Dofus](https://www.dofus.com) et https://exemple.test', '', '![Logo](https://exemple.test/logo.png)'].join('\n');
		const html = renderMarkdown(source);
		expect(html).toMatch(/<ul>\s*<li>un\s*<ul>\s*<li>imbriqué<\/li>\s*<\/ul>\s*<\/li>\s*<li>deux<\/li>\s*<\/ul>/);
		expect(html).toContain('<ol>');
		expect(html).toContain('<li>second</li>');
		expect(html).toContain('<ul class="contains-task-list">');
		expect(html).toContain('checked="" disabled="" type="checkbox"');
		expect(html).toContain('<label><input class="task-list-item-checkbox" checked="" disabled="" type="checkbox"> fait</label>');
		expect(html).toContain('<blockquote>');
		expect(html).toContain('<div class="markdown-table-wrap"><table>');
		expect(html).toContain('<th>Col A</th>');
		expect(html).toContain('<td>1</td>');
		expect(html).toContain('<s>barré</s>');
		expect(html).toContain('<code>code</code>');
		expect(html).toContain('<pre><code class="language-js">&lt;script&gt;alert(1)&lt;/script&gt;');
		expect(html).toContain('<a href="https://www.dofus.com" target="_blank" rel="noopener noreferrer ugc nofollow">Dofus</a>');
		expect(html).toContain('<a href="https://exemple.test" target="_blank" rel="noopener noreferrer ugc nofollow">https://exemple.test</a>');
		expect(html).toContain('<a class="markdown-image-link" href="https://exemple.test/logo.png" target="_blank" rel="noopener noreferrer ugc nofollow">Logo ↗</a>');
	});

	it('affiche les images des hôtes autorisés et rend les autres comme des liens', () => {
		const allowed = renderMarkdown('![Logo](https://api.dofindex.com/logo.png) ![Capture](https://exemple.supabase.co/storage/v1/capture.webp) ![Local](/logo.png)');
		expect(allowed).toContain('<img src="https://api.dofindex.com/logo.png" alt="Logo" loading="lazy" decoding="async" referrerpolicy="no-referrer">');
		expect(allowed).toContain('<img src="https://exemple.supabase.co/storage/v1/capture.webp" alt="Capture" loading="lazy" decoding="async" referrerpolicy="no-referrer">');
		expect(allowed).toContain('<img src="/logo.png" alt="Local" loading="lazy" decoding="async" referrerpolicy="no-referrer">');
		const external = renderMarkdown('![Logo](https://exemple.test/logo.png)');
		expect(external).not.toContain('<img');
		expect(external).toContain('<a class="markdown-image-link" href="https://exemple.test/logo.png" target="_blank" rel="noopener noreferrer ugc nofollow">Logo ↗</a>');
	});

	it('refuse les liens dangereux et transforme les timecodes en boutons', () => {
		const html = renderMarkdown('[clic](javascript:alert(1)) [donnees](data:text/html,hi) [Boss](1:30) et 0:45\n\n`1:15` reste du code');
		expect(html).not.toContain('href="javascript');
		expect(html).not.toContain('href="data:');
		expect(html).toContain('data-timestamp="90"');
		expect(html).toContain('data-timestamp="45"');
		expect(html).toContain('<button type="button" class="timestamp-link" data-timestamp="90">Boss</button>');
		expect(html.match(/class="timestamp-link"/g)?.length).toBe(2);
		expect(html).toContain('<code>1:15</code>');
		expect(html).not.toContain('data-timestamp="75"');
		const labels = renderMarkdown('Avant [**Boss**](1:30) après [a\\]b](2:00)\n\n| 3:00 |\n| --- |\n| 4:00 |\n\n- [ ] voir 5:00');
		expect(labels).toContain('<p>Avant <button type="button" class="timestamp-link" data-timestamp="90"><strong>Boss</strong></button> après <button');
		expect(labels).toContain('<strong>Boss</strong>');
		expect(labels).toContain('data-timestamp="90">' + '<strong>Boss</strong></button>');
		expect(labels).toContain('data-timestamp="120">a]b</button>');
		expect(labels).toContain('data-timestamp="180">3:00</button>');
		expect(labels).toContain('data-timestamp="240">4:00</button>');
		expect(labels).toContain('data-timestamp="300">5:00</button>');
	});
});

describe('motifs de signalement', () => {
	it('expose les motifs et la compatibilité avec l’ancienne colonne', () => {
		expect(reportReasonValues).toContain('erreur_donnees');
		expect(reportReasonValues).toContain('hors_sujet');
		expect(reportReasonLabel('contenu_inapproprie')).toContain('inapproprié');
		expect(legacyReportReason('erreur_donnees')).toBe('erreur');
		expect(legacyReportReason('contenu_inapproprie')).toBe('insulte');
		expect(legacyReportReason('spam')).toBe('spam');
		expect(legacyReportReason('hors_sujet')).toBe('autre');
	});
});

it('montre le domaine effectif et neutralise les sous-domaines interdits', async () => {
	const { externalDomain } = await import('../../src/lib/externalLink.js');
	expect(externalDomain('https://x.interdit.test./', ['interdit.test'])).toBe('');
	expect(externalDomain('https://ok.test@interdit.test')).toBe('');
	expect(renderMarkdown('[texte](https://site.test/lien)')).toContain('</a> (site.test)');
});
