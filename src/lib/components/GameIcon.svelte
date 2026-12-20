<script module lang="ts">
	import type { FightBadge } from '#lib/badges.js';
	export function badgeIcon(type: FightBadge['badge_type']): GameIconName {
		return type.includes('fastest') ? 'turquoise' : type.includes('lowest') ? 'emeraude' : 'ocre';
	}
	// Visuels DOFUS fournis par Dofindex. Voir docs/VISUELS.md pour les sources.
	const items = {
		sword: 6759,
		book: 24095,
		feather: 53005,
		crown: 16251,
		compass: 126014,
		kamas: 100056,
		search: 20003,
		pourpre: 23001,
		emeraude: 23002,
		turquoise: 23003,
		ebene: 23007,
		ivoire: 23011,
		ocre: 23012,
		key: 84226,
		iceKey: 84257,
		time: 15913,
		gift: 89042,
		scroll: 13003,
		shield: 82056,
		cup: 24623
	};
	const monsters = { tofu: 9, bouftou: 3, royal: 74, royalTofu: 204, sunflower: 445, blop: 649, minotoror: 67, mage: 10, oak: 147 };
	export type GameIconName = keyof typeof items | keyof typeof monsters;
	function iconPath(name: GameIconName) {
		if (name in items) return '/game/items/' + items[name as keyof typeof items] + '.png';
		return '/game/monsters/' + monsters[name as keyof typeof monsters] + '.png';
	}
</script>

<script lang="ts">
	let { name, size = 26 }: { name: GameIconName; size?: number } = $props();
</script>

<img class="game-icon" src={iconPath(name)} alt="" width={size} height={size} decoding="async" />
