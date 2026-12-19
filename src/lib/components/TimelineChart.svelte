<script lang="ts">
	import { formatMonthLong, formatMonthShort, type TimelinePoint } from '#lib/explore.js';

	let { points = [] }: { points: TimelinePoint[] } = $props();

	const width = 720;
	const height = 250;
	const margin = { top: 22, right: 18, bottom: 46, left: 48 };
	const plotWidth = width - margin.left - margin.right;
	const plotHeight = height - margin.top - margin.bottom;

	let maxCount = $derived(Math.max(1, ...points.map((point) => point.count)));
	let total = $derived(points.reduce((sum, point) => sum + point.count, 0));
	let average = $derived(points.length ? Math.round((total / points.length) * 10) / 10 : 0);
	let bestPoint = $derived(points.reduce<TimelinePoint | null>((best, point) => (!best || point.count > best.count ? point : best), null));
	let step = $derived(points.length ? plotWidth / points.length : plotWidth);
	let barWidth = $derived(Math.max(4, Math.min(32, step * 0.62)));
	let labelEvery = $derived(points.length > 15 ? 3 : points.length > 9 ? 2 : 1);
	let middleTick = $derived(Math.max(1, Math.round(maxCount / 2)));
	let ticks = $derived([...new Set([0, middleTick, maxCount].filter((value) => value <= maxCount))].sort((a, b) => a - b));

	function yFor(value: number) {
		return margin.top + plotHeight - (value / maxCount) * plotHeight;
	}
</script>

<figure class="timeline-figure">
	<figcaption class="field-hint">
		{total} publication{total === 1 ? '' : 's'} sur la période · moyenne {average} par mois{#if bestPoint && bestPoint.count > 0} · meilleur mois : {formatMonthLong(bestPoint.month)} ({bestPoint.count}){/if}.
	</figcaption>
	<svg class="timeline-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Graphique d’évolution mensuelle des publications : ${total} publication${total === 1 ? '' : 's'} sur ${points.length} mois`}>
		<title>Évolution mensuelle des publications</title>
		{#each ticks as tick}
			{@const y = yFor(tick)}
			<line class="timeline-grid" x1={margin.left} x2={width - margin.right} y1={y} y2={y} />
			<text class="timeline-axis-label" x={margin.left - 8} y={y + 4} text-anchor="end">{tick}</text>
		{/each}
		<line class="timeline-axis" x1={margin.left} x2={width - margin.right} y1={margin.top + plotHeight} y2={margin.top + plotHeight} />
		{#each points as point, index (point.month)}
			{@const x = margin.left + index * step + (step - barWidth) / 2}
			{@const y = yFor(point.count)}
			{@const barHeight = margin.top + plotHeight - y}
			<rect class="timeline-bar" x={x} y={y} width={barWidth} height={Math.max(0, barHeight)} rx="4">
				<title>{formatMonthLong(point.month)} : {point.count} publication{point.count === 1 ? '' : 's'}</title>
			</rect>
			{#if index % labelEvery === 0 || index === points.length - 1}
				<text class="timeline-axis-label" x={x + barWidth / 2} y={height - 16} text-anchor="middle">{formatMonthShort(point.month)}</text>
			{/if}
		{/each}
		{#if total === 0}
			<text class="timeline-empty" x={margin.left + plotWidth / 2} y={margin.top + plotHeight / 2} text-anchor="middle">Aucune publication sur la période</text>
		{/if}
	</svg>
	<details class="timeline-data">
		<summary>Voir les données du graphique</summary>
		<div class="table-scroll">
			<table class="stats-table">
				<thead><tr><th scope="col">Mois</th><th scope="col">Publications</th></tr></thead>
				<tbody>
					{#each points as point (point.month)}
						<tr><td>{formatMonthLong(point.month)}</td><td>{point.count}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</figure>
