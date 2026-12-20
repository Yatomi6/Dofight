<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { hideOnError } from '#lib/actions.js';

	export type ComboOption = {
		id: string;
		title: string;
		level: number;
		bosses: { name: string; image: string | null }[];
	};
	type Props = {
		inputId: string;
		listId: string;
		optionPrefix: string;
		label: string;
		showRequired?: boolean;
		wrapperClass?: string;
		ariaLabel: string;
		placeholder: string;
		value: string;
		maxlength?: number;
		options: ComboOption[];
		total: number;
		loading: boolean;
		open: boolean;
		activeIndex: number;
		emptyText: string;
		hint?: string;
		onsearch: (value: string) => void;
		onselect: (option: ComboOption) => void;
		onoptionhover?: (index: number) => void;
		onfocus: () => void;
		onblur: () => void;
		onkeydown: (event: KeyboardEvent) => void;
	};

	let { inputId, listId, optionPrefix, label, showRequired = false, wrapperClass = '', ariaLabel, placeholder, value, maxlength, options, total, loading, open, activeIndex, emptyText, hint = '', onsearch, onselect, onoptionhover, onfocus, onblur, onkeydown }: Props = $props();
</script>

<div class="encounter-search {wrapperClass}">
	<label for={inputId}>
		{#if showRequired}<span class="label-text">
				{label} <span class="required" aria-hidden="true">*</span>
			</span>{:else}<span class="filter-label"><GameIcon name="search" size={16} />{label}</span>{/if}
	</label>
	<input id={inputId} type="search" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={open && activeIndex >= 0 ? optionPrefix + '-' + options[activeIndex]?.id : undefined} autocomplete="off" {placeholder} {value} {maxlength} oninput={(event) => onsearch(event.currentTarget.value)} {onfocus} {onblur} {onkeydown} />
	{#if hint}<p class="field-hint" role="status">{hint}</p>{/if}
	{#if open}
		<div class="encounter-suggestions">
			<div class="suggestion-count" role="status">
				{#if loading}Recherche…{:else}{total} résultat{total === 1 ? '' : 's'}{total > options.length ? ' · Affine ta recherche pour voir les autres' : ''}{/if}
			</div>
			<div id={listId} role="listbox" aria-label={ariaLabel}>
				{#each options as option, index (option.id)}
					<button type="button" role="option" id={optionPrefix + '-' + option.id} aria-selected={option.title === value.trim()} tabindex="-1" class:highlighted={index === activeIndex} onpointerdown={(event) => event.preventDefault()} onpointerenter={() => onoptionhover?.(index)} onclick={() => onselect(option)}>
						<span class="suggestion-main">
							<strong>{option.title}</strong>
							{#each option.bosses as boss (boss.name)}
								<span class="suggestion-boss">
									{#if boss.image}<img src={boss.image} alt="" width="24" height="24" loading="lazy" use:hideOnError />{/if}
									<small>{boss.name}</small>
								</span>
							{:else}<small>Donjon</small>{/each}
						</span>
						<span class="suggestion-level">Niv. {option.level}</span>
					</button>
				{:else}{#if !loading}<p class="empty-suggestion">{emptyText}</p>{/if}{/each}
			</div>
		</div>
	{/if}
</div>
