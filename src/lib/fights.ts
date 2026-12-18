import type { Fight } from './catalogue.js';

export const demoFights: Fight[] = [
	{ id: 'gardien-des-brumes', title: 'Gardien des brumes', kind: 'Donjon', level: 200, team: ['Pandawa', 'Crâ', 'Eniripsa', 'Iop'], turns: 8, is_demo: true, bosses: [], achievements: [], description: 'Exemple de composition à quatre personnages, axée sur le placement et les dégâts à distance.' },
	{ id: 'caverne-de-givre', title: 'Caverne de givre', kind: 'Donjon', level: 150, team: ['Féca', 'Sacrieur', 'Crâ'], turns: 12, is_demo: true, bosses: [], achievements: [], description: 'Exemple de combat privilégiant la protection de l’équipe et le contrôle de l’espace.' },
	{ id: 'epreuve-des-ruines', title: 'Épreuve des ruines', kind: 'Quête', level: 120, team: ['Huppermage'], turns: 6, is_demo: true, bosses: [], achievements: [], description: 'Exemple de stratégie en solo avec un personnage polyvalent.' },
	{ id: 'duel-des-cendres', title: 'Duel des cendres', kind: 'Défi', level: 200, team: ['Iop', 'Pandawa'], turns: 9, is_demo: true, bosses: [], achievements: [], description: 'Exemple de duo reposant sur le placement et les dégâts au corps à corps.' }
];
