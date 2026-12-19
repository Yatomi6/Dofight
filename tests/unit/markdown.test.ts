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

describe('rendu Markdown sûr', () => {
	it('échappe le HTML brut et rend les accents', () => {
		const html = renderMarkdown('<script>alert(1)</script> **gras** *italique*');
		expect(html).not.toContain('<script>');
		expect(html).toContain('&lt;script&gt;');
		expect(html).toContain('<strong>gras</strong>');
		expect(html).toContain('<em>italique</em>');
	});

	it('rend titres, listes, citations, code et liens https', () => {
		const html = renderMarkdown('# Titre\n\n- un\n- deux\n\n1. premier\n\n> citation\n\n`code` et [Dofus](https://www.dofus.com)');
		expect(html).toContain('<h3>Titre</h3>');
		expect(html).toContain('<ul><li>un</li><li>deux</li></ul>');
		expect(html).toContain('<ol><li>premier</li></ol>');
		expect(html).toContain('<blockquote><p>citation</p></blockquote>');
		expect(html).toContain('<code>code</code>');
		expect(html).toContain('<a href="https://www.dofus.com" target="_blank" rel="noopener noreferrer">Dofus</a>');
	});

	it('refuse les liens javascript et transforme les timecodes en boutons', () => {
		const html = renderMarkdown('[clic](javascript:alert(1)) [Boss](1:30) et 0:45');
		expect(html).not.toContain('<a href="javascript');
		expect(html).toContain('data-timestamp="90"');
		expect(html).toContain('data-timestamp="45"');
		expect(html.match(/class="timestamp-link"/g)?.length).toBe(2);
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
