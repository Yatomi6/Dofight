<script lang="ts">
	import book from '#lib/assets/quest-book.svg';
	import swords from '#lib/assets/combat-icon.svg';
	import logo from '#lib/assets/favicon.svg';
	let { title, intro }: { title: string; intro: string } = $props();
</script>

<header class="project-heading">
	<div>
		<h1>{title}</h1>
		<p>{intro}</p>
	</div>
	<svg viewBox="0 0 310 158" width="310" height="158" aria-hidden="true">
		{#each [0, 1, 2, 3, 4] as x (x)}
			{#each [0, 1, 2] as y (y)}
				<path d="M0 0l36 18-36 18-36-18Z" transform={`translate(${115 + 36 * (x - y)} ${7 + 18 * (x + y)})`} fill={(x + y) % 2 ? 'var(--surface)' : 'var(--surface-accent)'} stroke="var(--border-green)" />
			{/each}
		{/each}
		<path d="M79 79l36-18 36 18 36-18 36 18" fill="none" stroke="var(--green)" stroke-width="3" stroke-dasharray="4 4" />
		<image href={swords} x="55" y="46" width="48" height="48" />
		<image href={logo} x="164" y="22" width="46" height="46" />
		<image href={book} x="198" y="50" width="50" height="50" />
	</svg>
</header>
