<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>
<svelte:head><title>{data.fight.title} — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/combats">← Tous les combats</a><h1>{data.fight.title}</h1><p>{data.fight.kind} · Combat de démonstration</p></div>
<div class="detail-grid"><article class="panel"><h2>Stratégie</h2><p>{data.fight.description}</p><h2>Composition</h2><div class="team">{#each data.fight.team as member}<span>{member}</span>{/each}</div></article><aside class="panel"><h2>Informations</h2><dl><dt>Niveau</dt><dd>{data.fight.level}</dd><dt>Participants</dt><dd>{data.fight.team.length}</dd><dt>Durée</dt><dd>{data.fight.turns} tours</dd></dl></aside></div>
