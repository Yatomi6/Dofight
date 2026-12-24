import { describe, expect, it } from 'vitest';
import { avatarUrlFromUser, displayAvatarUrl, MAX_PROFILE_BIO, parseAvatarUrl, parseProfileLinks, readProfileForm, suggestedDisplayName } from '../../src/lib/profile.js';
import { notificationSummary, parseNotificationChanges } from '../../src/lib/follows.js';

function profileForm(values: { displayName?: string; bio?: string; labels?: string[]; urls?: string[] }) {
	const form = new FormData();
	form.append('displayName', values.displayName ?? 'Yatomi');
	form.append('bio', values.bio ?? '');
	for (const label of values.labels ?? []) form.append('linkLabel', label);
	for (const url of values.urls ?? []) form.append('linkUrl', url);
	return form;
}

describe('profil public : bio et liens', () => {
	it('accepte une bio et jusqu’à cinq liens http(s)', () => {
		const result = readProfileForm(
			profileForm({
				bio: '  Passionné de donjons.  ',
				labels: ['Chaîne', 'Guide', ''],
				urls: ['https://exemple.test/video', 'http://exemple.test/guide', '']
			})
		);
		expect(result.success).toBe(true);
		if (!result.success) return;
		expect(result.data.bio).toBe('Passionné de donjons.');
		expect(result.data.links).toEqual([
			{ label: 'Chaîne', url: 'https://exemple.test/video' },
			{ label: 'Guide', url: 'http://exemple.test/guide' }
		]);
	});

	it('refuse les URL dangereuses, les liens incomplets et trop nombreux', () => {
		expect(readProfileForm(profileForm({ labels: ['X'], urls: ['javascript:alert(1)'] })).success).toBe(false);
		expect(readProfileForm(profileForm({ labels: ['X'], urls: ['ftp://exemple.test'] })).success).toBe(false);
		expect(readProfileForm(profileForm({ labels: ['X'], urls: ['https://user:pass@exemple.test'] })).success).toBe(false);
		expect(readProfileForm(profileForm({ labels: ['Sans URL'], urls: [''] })).success).toBe(false);
		const labels = Array.from({ length: 6 }, (_, index) => `Lien ${index}`);
		const urls = Array.from({ length: 6 }, (_, index) => `https://exemple.test/${index}`);
		expect(readProfileForm(profileForm({ labels, urls })).success).toBe(false);
		expect(readProfileForm(profileForm({ bio: 'x'.repeat(MAX_PROFILE_BIO + 1) })).success).toBe(false);
		expect(readProfileForm(profileForm({ labels: ['A', 'B'], urls: ['https://exemple.test', 'https://exemple.test'] })).success).toBe(false);
		expect(readProfileForm(profileForm({ labels: ['A'], urls: ['https://exemple.test/a b'] })).success).toBe(false);
	});

	it('ignore les liens stockés invalides lors de l’affichage public', () => {
		expect(
			parseProfileLinks([
				{ label: 'Valide', url: 'https://exemple.test' },
				{ label: 'Invalide', url: 'javascript:alert(1)' },
				{ label: '', url: 'https://exemple.test/vide' },
				{ label: 'Doublon', url: 'https://EXEMPLE.test' }
			])
		).toEqual([{ label: 'Valide', url: 'https://exemple.test' }]);
		expect(parseProfileLinks('pas un tableau')).toEqual([]);
	});
});

describe('pseudo suggéré depuis le fournisseur', () => {
	it('préfère le nom complet et retire un éventuel discriminant', () => {
		expect(suggestedDisplayName({ user_metadata: { full_name: '  Yatomi  ' } })).toBe('Yatomi');
		expect(suggestedDisplayName({ user_metadata: { name: 'yatomi#0' } })).toBe('yatomi');
		expect(suggestedDisplayName({ user_metadata: { name: 'yatomi#1234' } })).toBe('yatomi');
	});

	it('retombe sur le nom d’utilisateur et ignore les valeurs trop courtes', () => {
		expect(suggestedDisplayName({ user_metadata: { full_name: ' ', preferred_username: 'joueur_1' } })).toBe('joueur_1');
		expect(suggestedDisplayName({ user_metadata: { full_name: 'a' } })).toBe('');
		expect(suggestedDisplayName(null)).toBe('');
	});

	it('borne le pseudo suggéré à 40 caractères', () => {
		expect(suggestedDisplayName({ user_metadata: { full_name: 'x'.repeat(60) } })).toHaveLength(40);
	});
});

describe('avatar du fournisseur des profils', () => {
	it('accepte les URL Discord et locales de test, refuse les autres schémas', () => {
		expect(parseAvatarUrl('https://cdn.discordapp.com/embed/avatars/1.png')).toBe('https://cdn.discordapp.com/embed/avatars/1.png');
		expect(parseAvatarUrl('http://127.0.0.1:54321/storage/v1/object/public/fight-screenshots/avatar-test.png')).toBeTruthy();
		expect(parseAvatarUrl('javascript:alert(1)')).toBeNull();
		expect(parseAvatarUrl('data:image/png;base64,AAAA')).toBeNull();
		expect(parseAvatarUrl('http://exemple.test/avatar.png')).toBeNull();
		expect(parseAvatarUrl('https://cdn.discordapp.com/avatar avec espace.png')).toBeNull();
		expect(parseAvatarUrl(42)).toBeNull();
	});

	it('prend avatar_url puis picture depuis les métadonnées Discord', () => {
		expect(avatarUrlFromUser({ user_metadata: { avatar_url: 'https://cdn.discordapp.com/avatars/1/a.png' } })).toBe('https://cdn.discordapp.com/avatars/1/a.png');
		expect(
			avatarUrlFromUser({
				user_metadata: { avatar_url: 'javascript:alert(1)', picture: 'https://cdn.discordapp.com/embed/avatars/2.png' }
			})
		).toBe('https://cdn.discordapp.com/embed/avatars/2.png');
		expect(avatarUrlFromUser({ user_metadata: { avatar_url: 'https://lh3.googleusercontent.com/a/photo.jpg' } })).toBe('https://lh3.googleusercontent.com/a/photo.jpg');
		expect(avatarUrlFromUser({ user_metadata: { avatar_url: '' } })).toBeNull();
		expect(avatarUrlFromUser(null)).toBeNull();
	});

	it('demande une taille raisonnable aux avatars Discord sans écraser un paramètre existant', () => {
		expect(displayAvatarUrl('https://cdn.discordapp.com/embed/avatars/0.png')).toBe('https://cdn.discordapp.com/embed/avatars/0.png?size=128');
		expect(displayAvatarUrl('https://cdn.discordapp.com/embed/avatars/0.png?size=64')).toBe('https://cdn.discordapp.com/embed/avatars/0.png?size=64');
		expect(displayAvatarUrl('http://127.0.0.1:54321/avatar.png')).toBe('http://127.0.0.1:54321/avatar.png');
		expect(displayAvatarUrl('javascript:alert(1)')).toBeNull();
		expect(displayAvatarUrl(null)).toBeNull();
	});
});

describe('notifications de suivi d’auteurs', () => {
	it('résume les données cruciales modifiées dans l’ordre et sans doublon', () => {
		expect(parseNotificationChanges(['video', 'turns', 'video', 'inconnu'])).toEqual(['turns', 'video']);
		expect(notificationSummary('fight_updated', ['video', 'turns'])).toBe('Données modifiées : tours, vidéo');
		expect(notificationSummary('new_fight', [])).toBe('Nouveau combat publié');
		expect(notificationSummary('fight_updated', [])).toBe('Combat modifié');
		expect(notificationSummary('fight_updated', ['screenshots', 'turns'])).toBe('Données modifiées : tours, captures');
		expect(notificationSummary('fight_updated', ['version', 'turns'])).toBe('Données modifiées : tours, version du jeu');
		expect(parseNotificationChanges(['version'])).toEqual(['version']);
	});
});
