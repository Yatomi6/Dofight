import type { Fight } from './catalogue.js';

const demoVideo = 'https://www.youtube.com/';
const demoDate = '2025-01-15T10:00:00.000Z';
const demoAuthor = { author_id: '00000000-0000-4000-8000-000000000001', author_name: 'Équipe Dofight' };

export const demoFights: Fight[] = [
	{
		id: 'gardien-des-brumes', encounter_id: 'gardien-des-brumes', title: 'Gardien des brumes', kind: 'Donjon', level: 200,
		team: ['Pandawa', 'Crâ', 'Eniripsa', 'Iop'],
		participants: [
			{ name: 'Pandawa', level: 200, stuff: null },
			{ name: 'Crâ', level: 200, stuff: null },
			{ name: 'Eniripsa', level: 200, stuff: null },
			{ name: 'Iop', level: 200, stuff: null }
		],
		turns: 8, duration_seconds: 240, video_url: demoVideo, is_demo: true,
		bosses: ['Gardien des brumes'], boss_details: [{ name: 'Gardien des brumes', image: null }],
		achievements: ['Vaincre le Gardien des brumes'],
		achievement_details: [{ id: 'demo-succes-gardien', name: 'Vaincre le Gardien des brumes', image: null }],
		...demoAuthor, created_at: demoDate,
		description: 'Exemple de composition à quatre personnages, axée sur le placement et les dégâts à distance.'
	},
	{
		id: 'caverne-de-givre', encounter_id: 'caverne-de-givre', title: 'Caverne de givre', kind: 'Donjon', level: 150,
		team: ['Féca', 'Sacrieur', 'Crâ'],
		participants: [
			{ name: 'Féca', level: 150, stuff: null },
			{ name: 'Sacrieur', level: 150, stuff: null },
			{ name: 'Crâ', level: 150, stuff: null }
		],
		turns: 12, duration_seconds: 360, video_url: demoVideo, is_demo: true,
		bosses: ['Givre-Mort'], boss_details: [{ name: 'Givre-Mort', image: null }],
		achievements: ['Briseur de glace'],
		achievement_details: [{ id: 'demo-succes-givre', name: 'Briseur de glace', image: null }],
		...demoAuthor, created_at: demoDate,
		description: 'Exemple de combat privilégiant la protection de l’équipe et le contrôle de l’espace.'
	},
	{
		id: 'epreuve-des-ruines', encounter_id: 'epreuve-des-ruines', title: 'Épreuve des ruines', kind: 'Quête', level: 120,
		team: ['Huppermage'], participants: [{ name: 'Huppermage', level: 120, stuff: null }],
		turns: 6, duration_seconds: 180, video_url: demoVideo, is_demo: true,
		bosses: [], boss_details: [], achievements: [], ...demoAuthor, created_at: demoDate,
		description: 'Exemple de stratégie en solo avec un personnage polyvalent.'
	},
	{
		id: 'duel-des-cendres', encounter_id: 'duel-des-cendres', title: 'Duel des cendres', kind: 'Défi', level: 200,
		team: ['Iop', 'Pandawa'], participants: [{ name: 'Iop', level: 200, stuff: null }, { name: 'Pandawa', level: 200, stuff: null }],
		turns: 9, duration_seconds: 300, video_url: demoVideo, is_demo: true,
		bosses: [], boss_details: [], achievements: [], ...demoAuthor, created_at: demoDate,
		description: 'Exemple de duo reposant sur le placement et les dégâts au corps à corps.'
	}
];
