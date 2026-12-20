<script lang="ts">
	import {
		formatActivityPoint, formatActivityTick, publicationRangeLabel,
		type PublicationActivityPoint, type PublicationRange
	} from '#lib/explore.js';

	let {
		points = [],
		range = '30d'
	}: { points?: PublicationActivityPoint[]; range?: PublicationRange } = $props();

	const width = 680;
	const height = 176;
	const margin = { top: 12, right: 14, bottom: 24, left: 34 };
	const plotWidth = width - margin.left - margin.right;
	const plotHeight = height - margin.top - margin.bottom;
	const baselineY = margin.top + plotHeight;

	let activeIndex = $state<number | null>(null);
	let total = $derived(points.reduce((sum, point) => sum + point.count, 0));
	let maxCount = $derived(Math.max(1, ...points.map((point) => point.count)));
	let average = $derived(points.length ? total / points.length : 0);
	let averageRounded = $derived(Math.round(average * 10) / 10);
	let lastPoint = $derived(points.length ? points[points.length - 1] : null);
	let activePoint = $derived(activeIndex !== null ? points[activeIndex] ?? null : null);
	let peak = $derived(points.reduce<PublicationActivityPoint | null>(
		(best, point) => (!best || point.count > best.count ? point : best),
		null
	));
	let yTicks = $derived(
		maxCount <= 2
			? [...new Set([0, maxCount])]
			: [...new Set([0, Math.max(1, Math.round(maxCount / 2)), maxCount])].sort((a, b) => a - b)
	);
	let xTickIndexes = $derived(
		points.length <= 1
			? [0]
			: [...new Set([0, 1, 2, 3, 4].map((step) => Math.round((step * (points.length - 1)) / 4)))]
	);
	let linePath = $derived(
		points.map((point, index) => `${index === 0 ? 'M' : 'L'}${xFor(index).toFixed(2)} ${yFor(point.count).toFixed(2)}`).join(' ')
	);
	let areaPath = $derived(
		linePath
			? `${linePath} L${xFor(points.length - 1).toFixed(2)} ${baselineY} L${xFor(0).toFixed(2)} ${baselineY} Z`
			: ''
	);
	let chartSummary = $derived(
		points.length
			? `Évolution des publications sur ${publicationRangeLabel(range)} : ${total} publication${total === 1 ? '' : 's'}, moyenne ${averageRounded} par ${range === '24h' ? 'heure' : 'jour'}${peak && peak.count > 0 ? `, maximum ${peak.count} le ${formatActivityPoint(peak.bucket_start, range)}` : ''}`
			: `Évolution des publications sur ${publicationRangeLabel(range)} : aucune publication`
	);

	function xFor(index: number) {
		if (points.length <= 1) return margin.left + plotWidth / 2;
		return margin.left + (index / (points.length - 1)) * plotWidth;
	}

	function yFor(value: number) {
		return margin.top + plotHeight - (value / maxCount) * plotHeight;
	}

	function indexFromPointer(event: PointerEvent) {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		if (!rect.width || !points.length) return null;
		const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
		return Math.round(ratio * (points.length - 1));
	}

	function handlePointer(event: PointerEvent) {
		activeIndex = indexFromPointer(event);
	}

	function handlePointerLeave(event: PointerEvent) {
		if (event.pointerType === 'mouse') activeIndex = null;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!points.length) return;
		const last = points.length - 1;
		if (event.key === 'ArrowRight') {
			activeIndex = Math.min(last, (activeIndex ?? -1) + 1);
			event.preventDefault();
		} else if (event.key === 'ArrowLeft') {
			activeIndex = Math.max(0, (activeIndex ?? points.length) - 1);
			event.preventDefault();
		} else if (event.key === 'Home') {
			activeIndex = 0;
			event.preventDefault();
		} else if (event.key === 'End') {
			activeIndex = last;
			event.preventDefault();
		} else if (event.key === 'Escape') {
			activeIndex = null;
		}
	}
</script>

<figure class="timeline-figure">
	<svg
		class="timeline-chart"
		viewBox={`0 0 ${width} ${height}`}
		role="img"
		aria-label={chartSummary}
	>
		<defs>
			<linearGradient id="timeline-area-gradient" x1="0" y1="0" x2="0" y2="1">
				<stop class="timeline-area-start" offset="0%" stop-opacity=".34" />
				<stop class="timeline-area-end" offset="100%" stop-opacity=".02" />
			</linearGradient>
		</defs>
		{#each yTicks as tick}
			{@const y = yFor(tick)}
			<line class="timeline-grid" x1={margin.left} x2={width - margin.right} y1={y} y2={y} />
			<text class="timeline-axis-label" x={margin.left - 7} y={y + 3}>{tick}</text>
		{/each}
		{#if points.length > 0}
			{#each xTickIndexes as index (index)}
				{@const x = xFor(index)}
				<line class="timeline-grid timeline-grid-vertical" x1={x} x2={x} y1={margin.top} y2={baselineY} />
				<text class="timeline-axis-label" x={x} y={height - 7} text-anchor={points.length <= 1 ? 'middle' : index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}>
					{formatActivityTick(points[index]?.bucket_start ?? '', range)}
				</text>
			{/each}
		{/if}
		{#if total > 0 && points.length > 0}
			<line class="timeline-average" x1={margin.left} x2={width - margin.right} y1={yFor(average)} y2={yFor(average)} />
			<path class="timeline-area" d={areaPath} />
			<path class="timeline-line" d={linePath} />
			{#if lastPoint}
				<circle class="timeline-last-dot" cx={xFor(points.length - 1)} cy={yFor(lastPoint.count)} r="3.4" />
			{/if}
			{#if activePoint && activeIndex !== null}
				<line class="timeline-guide" x1={xFor(activeIndex)} x2={xFor(activeIndex)} y1={margin.top} y2={baselineY} />
				<circle class="timeline-cursor-dot" cx={xFor(activeIndex)} cy={yFor(activePoint.count)} r="4" />
			{/if}
		{:else}
			<text class="timeline-empty" x={margin.left + plotWidth / 2} y={margin.top + plotHeight / 2} text-anchor="middle">Aucune publication</text>
		{/if}
	</svg>
	{#if total > 0 && points.length > 0}
		<button
			type="button"
			class="timeline-surface"
			disabled={points.length < 2}
			aria-label="Parcourir les valeurs du graphique avec les flèches gauche et droite"
			style:left={`${(margin.left / width) * 100}%`}
			style:right={`${(margin.right / width) * 100}%`}
			style:top={`${(margin.top / height) * 100}%`}
			style:bottom={`${(margin.bottom / height) * 100}%`}
			onpointermove={handlePointer}
			onpointerdown={handlePointer}
			onpointerleave={handlePointerLeave}
			onkeydown={handleKeydown}
			onfocus={() => { if (activeIndex === null && points.length) activeIndex = points.length - 1; }}
			onblur={() => { activeIndex = null; }}
		></button>
	{/if}
	{#if activePoint}
		<div class="timeline-readout" aria-live="polite">
			{formatActivityPoint(activePoint.bucket_start, range)} : {activePoint.count} publication{activePoint.count > 1 ? 's' : ''}
		</div>
	{/if}
</figure>
