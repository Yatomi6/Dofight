<script lang="ts">
	import AuthorLink from './AuthorLink.svelte';
	import FightVersion from './FightVersion.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { badgeGroupLabel, type DungeonBadgeFight, type DungeonBadges } from '#lib/badges.js';
	import { formatDuration } from '#lib/catalogue.js';

	let { badges }: { badges: DungeonBadges } = $props();

	type GeneralBadge = {
		id: 'fastest' | 'fastest_solo' | 'lowest_level_solo' | 'fewest_turns_solo' | 'fewest_turns_group';
		icon: 'speed' | 'solo' | 'level' | 'turns';
		title: string;
		subtitle: string;
		fight: DungeonBadgeFight | null;
		primary: (fight: DungeonBadgeFight) => string;
		secondary: (fight: DungeonBadgeFight) => string;
	};

	const generalBadges = $derived<GeneralBadge[]>([
		{
			id: 'fastest',
			icon: 'speed',
			title: 'Combat le plus rapide',
			subtitle: 'Toutes compositions',
			fight: badges.general.fastest,
			primary: (fight) => formatDuration(fight.duration_seconds),
			secondary: (fight) => `${fight.turns} tours · ${badgeGroupLabel(fight)}`
		},
		{
			id: 'fastest_solo',
			icon: 'solo',
			title: 'Combat le plus rapide en solo',
			subtitle: 'Un seul personnage',
			fight: badges.general.fastest_solo,
			primary: (fight) => formatDuration(fight.duration_seconds),
			secondary: (fight) => `${fight.turns} tours${fight.team[0] ? ` · ${fight.team[0]}` : ''}`
		},
		{
			id: 'lowest_level_solo',
			icon: 'level',
			title: 'Solo au niveau le plus bas',
			subtitle: 'Toutes classes',
			fight: badges.general.lowest_level_solo,
			primary: (fight) => `Niveau ${fight.min_level}`,
			secondary: (fight) => `${formatDuration(fight.duration_seconds)} · ${fight.turns} tours${fight.team[0] ? ` · ${fight.team[0]}` : ''}`
		},
		{
			id: 'fewest_turns_solo',
			icon: 'turns',
			title: 'Moins de tours en solo',
			subtitle: 'Un seul personnage',
			fight: badges.general.fewest_turns_solo,
			primary: (fight) => `${fight.turns} tours`,
			secondary: (fight) => `${formatDuration(fight.duration_seconds)}${fight.team[0] ? ` · ${fight.team[0]}` : ''}`
		},
		{
			id: 'fewest_turns_group',
			icon: 'turns',
			title: 'Moins de tours en groupe',
			subtitle: 'Deux personnages ou plus',
			fight: badges.general.fewest_turns_group,
			primary: (fight) => `${fight.turns} tours`,
			secondary: (fight) => `${formatDuration(fight.duration_seconds)} · ${badgeGroupLabel(fight)}`
		}
	]);
</script>

<section class="panel dungeon-badges" aria-labelledby="dungeon-badges-title">
	<div class="dungeon-badges-header">
		<div>
			<span class="eyebrow"><span class="dot"></span> Records du donjon</span>
			<h2 id="dungeon-badges-title">Badges du donjon</h2>
			<p class="field-hint">Calculés sur les combats publiés. Les records de vitesse départagent par durée, tours puis ancienneté ; les records de tours par tours, durée puis ancienneté ; le niveau le plus bas par niveau, tours puis ancienneté.</p>
		</div>
	</div>

	<div class="dungeon-badges-group">
		<h3>Badges généraux</h3>
		<div class="dungeon-badge-grid">
			{#each generalBadges as badge (badge.id)}
				<article class="dungeon-badge-card" class:empty={!badge.fight} data-badge={badge.id} data-badge-kind="general">
					<header class="dungeon-badge-head">
						<span class="dungeon-badge-medal" aria-hidden="true">
							{#if badge.icon === 'speed'}
								<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" fill="currentColor" /></svg>
							{:else if badge.icon === 'solo'}
								<svg viewBox="0 0 24 24">
									<circle cx="12" cy="7.5" r="3.5" fill="currentColor" /><path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5Z" fill="currentColor" />
								</svg>
							{:else if badge.icon === 'turns'}
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6" /><path d="M18 3v4h-4M6 21v-4h4" />
								</svg>
							{:else}
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M6 4h12M7 9l5 5 5-5M7 14l5 5 5-5" />
								</svg>
							{/if}
						</span>
						<div>
							<span class="dungeon-badge-kicker">Badge général</span>
							<h4>{badge.title}</h4>
							<p>{badge.subtitle}</p>
						</div>
					</header>
					{#if badge.fight}
						{@const fight = badge.fight}
						<div class="dungeon-badge-result">
							<strong>{badge.primary(fight)}</strong>
							<span>{badge.secondary(fight)}</span>
						</div>
						<footer class="dungeon-badge-footer">
							<span>
								Par <AuthorLink name={fight.author_name ?? 'Auteur inconnu'} avatarUrl={fight.author_avatar_url} href={fight.author_id ? '/auteurs/' + fight.author_id : null} size="xs" className={fight.author_id ? 'muted-link' : ''} /> · <FightVersion version={fight.game_version} />
							</span>
							<a class="muted-link" href={'/combats/' + fight.fight_id}>
								Voir le combat<span class="sr-only"> : {badge.title}</span>
							</a>
						</footer>
					{:else}
						<p class="field-hint">Aucun combat publié pour ce badge.</p>
					{/if}
				</article>
			{/each}
		</div>
	</div>

	<div class="dungeon-badges-group">
		<h3>Badges par classe</h3>
		<p class="field-hint">Pour chaque classe ayant au moins un combat publié en solo : le combat solo le plus rapide avec cette classe, le solo avec le personnage de plus bas niveau de cette classe et le combat solo avec le moins de tours de cette classe. Les combats en groupe ne donnent pas de badge par classe.</p>
		{#if badges.classes.length}
			<div class="dungeon-class-grid">
				{#each badges.classes as entry (entry.class_id)}
					<article class="dungeon-class-card" data-class={entry.class_id} data-badge-kind="class">
						<header class="dungeon-class-head">
							{#if entry.class_image}
								<img class="class-icon" src={entry.class_image} alt="" width="32" height="32" loading="lazy" use:hideOnError />
							{/if}
							<h4>{entry.class_name}</h4>
						</header>
						<div class="dungeon-class-records">
							{#if entry.fastest}
								{@const fastest = entry.fastest}
								<div class="dungeon-class-record">
									<span class="record-label">
										<svg viewBox="0 0 24 24" aria-hidden="true">
											<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" fill="currentColor" />
										</svg>
										Le plus rapide en solo
									</span>
									<strong>{formatDuration(fastest.duration_seconds)}</strong>
									<span>{fastest.turns} tours · {badgeGroupLabel(fastest)}</span>
									<span>
										Par <AuthorLink name={fastest.author_name ?? 'Auteur inconnu'} avatarUrl={fastest.author_avatar_url} href={fastest.author_id ? '/auteurs/' + fastest.author_id : null} size="xs" className={fastest.author_id ? 'muted-link' : ''} /> · <FightVersion version={fastest.game_version} />
									</span>
									<a class="muted-link" href={'/combats/' + fastest.fight_id}>
										Voir le combat<span class="sr-only"> : record de vitesse solo {entry.class_name}</span>
									</a>
								</div>
							{/if}
							{#if entry.lowest_level}
								{@const lowest = entry.lowest_level}
								<div class="dungeon-class-record">
									<span class="record-label">
										<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
											<path d="M6 4h12M7 9l5 5 5-5M7 14l5 5 5-5" />
										</svg>
										Niveau le plus bas en solo
									</span>
									<strong>Niveau {lowest.min_level}</strong>
									<span>{formatDuration(lowest.duration_seconds)} · {lowest.turns} tours</span>
									<span>
										Par <AuthorLink name={lowest.author_name ?? 'Auteur inconnu'} avatarUrl={lowest.author_avatar_url} href={lowest.author_id ? '/auteurs/' + lowest.author_id : null} size="xs" className={lowest.author_id ? 'muted-link' : ''} /> · <FightVersion version={lowest.game_version} />
									</span>
									<a class="muted-link" href={'/combats/' + lowest.fight_id}>
										Voir le combat<span class="sr-only"> : niveau le plus bas en solo {entry.class_name}</span>
									</a>
								</div>
							{/if}
							{#if entry.fewest_turns}
								{@const turns = entry.fewest_turns}
								<div class="dungeon-class-record">
									<span class="record-label">
										<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
											<path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6" /><path d="M18 3v4h-4M6 21v-4h4" />
										</svg>
										Moins de tours en solo
									</span>
									<strong>{turns.turns} tours</strong>
									<span>{formatDuration(turns.duration_seconds)} · {badgeGroupLabel(turns)}</span>
									<span>
										Par <AuthorLink name={turns.author_name ?? 'Auteur inconnu'} avatarUrl={turns.author_avatar_url} href={turns.author_id ? '/auteurs/' + turns.author_id : null} size="xs" className={turns.author_id ? 'muted-link' : ''} /> · <FightVersion version={turns.game_version} />
									</span>
									<a class="muted-link" href={'/combats/' + turns.fight_id}>
										Voir le combat<span class="sr-only"> : moins de tours en solo {entry.class_name}</span>
									</a>
								</div>
							{/if}
						</div>
					</article>
				{/each}
			</div>
		{:else}
			<p class="empty">Aucun badge par classe pour le moment.</p>
		{/if}
	</div>
</section>
