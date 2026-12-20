<script lang="ts">
	import GameIcon from './GameIcon.svelte';
	let { title, intro, scene }: { title: string; intro: string; scene: 'team' | 'support' | 'guide' } = $props();
</script>

<header class="project-heading">
	<div>
		<h1>{title}</h1>
		<p>{intro}</p>
	</div>
	<div class="game-scene" class:pasture={scene === 'support'} aria-hidden="true">
		{#if scene === 'support'}
			<GameIcon name="bouftou" size={86} /><GameIcon name="royal" size={132} /><GameIcon name="tofu" size={74} />
		{:else}
			<img src="/game/characters/Body_80.png" width="94" height="148" alt="" />
			{#if scene === 'team'}<GameIcon name="tofu" size={62} />{:else}<GameIcon name="blop" size={94} />{/if}
			<img src="/game/characters/Body_91.png" width="94" height="148" alt="" />
		{/if}
	</div>
</header>
