export type Fight = {
	id: string;
	title: string;
	kind: 'Donjon' | 'Quête' | 'Défi';
	level: number;
	team: string[];
	turns: number;
	description: string;
};

export const fights: Fight[] = [
	{ id: 'gardien-des-brumes', title: 'Gardien des brumes', kind: 'Donjon', level: 200, team: ['Pandawa', 'Cra', 'Eniripsa', 'Iop'], turns: 8, description: 'Exemple de composition à quatre personnages, axée sur le placement et les dégâts à distance.' },
	{ id: 'caverne-de-givre', title: 'Caverne de givre', kind: 'Donjon', level: 150, team: ['Feca', 'Sacrieur', 'Cra'], turns: 12, description: 'Exemple de combat privilégiant la protection de l’équipe et le contrôle de l’espace.' },
	{ id: 'epreuve-des-ruines', title: 'Épreuve des ruines', kind: 'Quête', level: 120, team: ['Huppermage'], turns: 6, description: 'Exemple de stratégie en solo avec un personnage polyvalent.' },
	{ id: 'duel-des-cendres', title: 'Duel des cendres', kind: 'Défi', level: 200, team: ['Iop', 'Pandawa'], turns: 9, description: 'Exemple de duo reposant sur le placement et les dégâts au corps à corps.' }
];

export const classes = [...new Set(fights.flatMap((fight) => fight.team))].sort();
