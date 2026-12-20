import { describe, expect, it } from 'vitest';
import { auditActionLabel, auditChangeSummary, auditChanges, auditRowLabel, auditTableLabel, formatAuditReference } from '../../src/lib/audit.js';

describe('journal d’audit lisible', () => {
	it('traduit les actions et tables connues', () => {
		expect(auditActionLabel('INSERT')).toBe('Création');
		expect(auditActionLabel('update')).toBe('Modification');
		expect(auditActionLabel('DELETE')).toBe('Suppression');
		expect(auditTableLabel('encounters')).toBe('Donjons');
		expect(auditTableLabel('support_entries')).toBe('Soutien');
		expect(auditTableLabel('table_inconnue')).toBe('table inconnue');
	});

	it('résume une modification avec des libellés et des valeurs lisibles', () => {
		const changes = auditChanges({
			old: { title: 'Ancienne grange', level: 40, active: false, updated_at: '2026-01-01' },
			new: { title: 'Grange du Tournesol Affamé', level: 40, active: true, updated_at: '2026-01-02' }
		});
		expect(changes).toEqual([
			{ field: 'title', label: 'Titre', before: 'Ancienne grange', after: 'Grange du Tournesol Affamé', text: 'Ancienne grange → Grange du Tournesol Affamé' },
			{ field: 'active', label: 'Actif', before: 'Non', after: 'Oui', text: 'Non → Oui' }
		]);
		expect(auditChangeSummary(changes)).toBe('2 champs concernés');
	});

	it('affiche les champs utiles d’une création ou suppression sans les champs techniques', () => {
		const inserted = auditChanges({
			old: null,
			new: { id: 'uuid', title: 'Ko-fi', kind: 'link', active: true, description: null, created_at: '2026-01-01' }
		});
		expect(inserted.map((change) => change.field)).toEqual(['title', 'kind', 'active']);
		expect(inserted.map((change) => change.text)).toEqual(['Ko-fi', 'link', 'Oui']);
		const deleted = auditChanges({ old: { name: 'Yatomi', image: 'https://api.dofindex.com/x.png' }, new: null });
		expect(deleted.map((change) => change.field)).toEqual(['name', 'image']);
		expect(deleted.map((change) => change.text)).toEqual(['Yatomi', 'https://api.dofindex.com/x.png']);
		expect(auditChangeSummary([])).toBe('Aucun détail');
		expect(auditChanges({ old: null, new: { updated_at: '2026-01-01' } })).toEqual([]);
	});

	it('raccourcit les identifiants techniques et tronque les longues valeurs', () => {
		expect(formatAuditReference('55555555-5555-4555-8555-555555555551')).toBe('Réf. 55555555');
		expect(formatAuditReference('grange-du-tournesol')).toBe('grange-du-tournesol');
		expect(formatAuditReference('x'.repeat(60))).toHaveLength(48);
		const [change] = auditChanges({ old: { description: 'a'.repeat(250) }, new: { description: 'b'.repeat(250) } });
		expect(change?.text).toContain('…');
		const [uuidChange] = auditChanges({
			old: { author_id: '55555555-5555-4555-8555-555555555551' },
			new: { author_id: '66666666-6666-4666-8666-666666666662' }
		});
		expect(uuidChange?.text).toBe('Réf. 55555555 → Réf. 66666666');
	});

	it('résout les références du journal avec les noms connus et un repli court', () => {
		const lookups = {
			users: new Map([['55555555-5555-4555-8555-555555555551', 'Yatomi']]),
			publications: new Map([['combat-1', 'Grange rapide']]),
			references: new Map([['encounters', new Map([['grange-du-tournesol', 'Grange du Tournesol Affamé']])]])
		};
		expect(auditRowLabel('profiles', '55555555-5555-4555-8555-555555555551', lookups)).toBe('Yatomi');
		expect(auditRowLabel('fights', 'combat-1', lookups)).toBe('Grange rapide');
		expect(auditRowLabel('encounters', 'grange-du-tournesol', lookups)).toBe('Grange du Tournesol Affamé');
		expect(auditRowLabel('encounters', 'inconnu', lookups)).toBe('inconnu');
		expect(auditRowLabel('fights', '', lookups)).toBe('');
	});
});
