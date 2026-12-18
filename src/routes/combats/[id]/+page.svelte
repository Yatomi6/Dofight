<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>
<svelte:head><title>{data.fight.title} — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/combats">← Tous les combats</a><h1>{data.fight.title}</h1><p>{data.fight.kind}{data.fight.is_demo ? ' · Combat de démonstration' : ''}</p></div>
<div class="detail-grid"><article class="panel"><h2>Stratégie</h2><p>{data.fight.description}</p>{#if data.fight.bosses.length}<h2>Boss</h2><div class="team">{#each data.fight.bosses as boss}<span>{boss}</span>{/each}</div>{/if}{#if data.fight.achievements.length}<h2>Succès</h2><div class="team">{#each data.fight.achievements as achievement}<span>{achievement}</span>{/each}</div>{/if}<h2>Composition</h2><div class="team">{#each data.fight.team as member}<span>{member}</span>{/each}</div></article><aside class="panel"><h2>Informations</h2><dl><dt>Niveau</dt><dd>{data.fight.level}</dd><dt>Participants</dt><dd>{data.fight.team.length}</dd><dt>Durée</dt><dd>{data.fight.turns} tours</dd></dl></aside></div>
