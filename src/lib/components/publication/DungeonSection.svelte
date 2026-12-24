<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { DungeonDetails, DungeonOption } from '#lib/catalogue.js';

	type Props = {
		search: string;
		comboOptions: DungeonOption[];
		suggestionTotal: number;
		loadingSuggestions: boolean;
		open: boolean;
		activeIndex: number;
		loadingDungeon: boolean;
		suggestionsError: string;
		selectedDungeon?: DungeonDetails;
		onsearch: (value: string) => void;
		onselect: (entry: { id: string; title: string }) => void;
		onoptionhover: (index: number) => void;
		onfocus: () => void;
		onblur: () => void;
		onkeydown: (event: KeyboardEvent) => void;
		onclear: () => void;
	};

	let { search, comboOptions, suggestionTotal, loadingSuggestions, open, activeIndex, loadingDungeon, suggestionsError, selectedDungeon, onsearch, onselect, onoptionhover, onfocus, onblur, onkeydown, onclear }: Props = $props();
	const selected = $derived(selectedDungeon?.encounter);
	const selectedBosses = $derived(selectedDungeon?.bosses ?? []);
</script>

<section class="panel publish-form">
	<h2><GameIcon name="key" size={28} />Choisir le donjon</h2>
	<div class="encounter-filters">
		<SearchCombobox
			inputId="encounter-search"
			listId="encounter-suggestions"
			optionPrefix="encounter-option"
			label="Rechercher un donjon"
			showRequired
			ariaLabel="Donjons proposés"
			placeholder="Nom du donjon"
			maxlength={120}
			value={search}
			options={comboOptions}
			total={suggestionTotal}
			loading={loadingSuggestions}
			{open}
			{activeIndex}
			hint={loadingDungeon ? 'Chargement du donjon…' : suggestionsError}
			emptyText="Aucun donjon ne correspond à ta recherche."
			{onsearch}
			{onselect}
			{onoptionhover}
			{onfocus}
			{onblur}
			{onkeydown}
		/>
	</div>
	<input type="hidden" name="encounterId" value={selected?.id ?? ''} />

	{#if selected}
		<div class="selected-encounter">
			<div>
				<strong>{selected.title}</strong>
				<p>Niveau {selected.level}</p>
				{#each selectedBosses as boss (boss.name)}<span class="suggestion-boss selected-boss">
						{#if boss.image}<img src={boss.image} alt="" width="24" height="24" use:hideOnError />{/if}<span>
							{boss.name}
						</span>
					</span>{/each}
			</div>
			<button type="button" class="secondary" onclick={onclear}>Changer</button>
		</div>
	{/if}
</section>
