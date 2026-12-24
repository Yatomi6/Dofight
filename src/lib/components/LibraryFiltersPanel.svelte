<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { fightSortLabel } from '#lib/catalogue.js';
	import { SAVED_FILTER_LIMIT, SAVED_FILTER_NAME_MAX } from '#lib/savedFilters.js';

	let {
		data,
		searchInput,
		comboOptions,
		suggestionTotal,
		loadingSuggestions,
		open = $bindable(),
		activeIndex = $bindable(),
		selectedDungeon,
		dungeonAchievements,
		dungeonAchievementImages,
		currentAchievements,
		achievementHint,
		authorInput,
		compositionMode,
		versionFilter,
		sorts,
		addableSorts,
		activeSavedFilter,
		currentQuery,
		currentLibraryAction,
		failedFilterName,
		turnsMinInput,
		turnsMaxInput,
		durationMinInput,
		durationMaxInput,
		levelMinInput,
		levelMaxInput,
		handleSearch,
		selectSuggestion,
		prefetchSuggestion,
		clearDungeon,
		openSuggestions,
		handleKeydown,
		handleAuthorInput,
		toggleAchievement,
		setComposition,
		setVersion,
		sortOptionsFor,
		setSort,
		addSort,
		removeSort,
		applySavedFilter,
		resetFilters,
		handleBoundInput,
		clearMembers,
		toggleMember
	} = $props();
</script>

<div class="filter-panel library-filter-panel">
	<div class="filter-search-wrap">
		<SearchCombobox
			inputId="library-search"
			listId="library-suggestions"
			optionPrefix="library-option"
			label="Recherche"
			wrapperClass="filter-search"
			ariaLabel="Combats proposés"
			placeholder="Donjon / boss"
			maxlength={120}
			value={searchInput}
			options={comboOptions}
			total={suggestionTotal}
			loading={loadingSuggestions}
			{open}
			{activeIndex}
			emptyText="Aucun combat ne correspond à ta recherche."
			onsearch={handleSearch}
			onselect={(option) => selectSuggestion(option.title, option.id)}
			onoptionhover={(index) => {
				const option = comboOptions[index];
				if (option) prefetchSuggestion(option);
			}}
			onfocus={openSuggestions}
			onblur={() => {
				open = false;
				activeIndex = -1;
			}}
			onkeydown={handleKeydown}
		/>
		{#if selectedDungeon}
			<div class="selected-dungeon">
				<span class="sr-only">Donjon sélectionné : <strong>{selectedDungeon.title}</strong></span>
				<button type="button" class="filter-chip selected-dungeon-clear" onclick={clearDungeon} aria-label={`Retirer le donjon ${selectedDungeon.title}`}> × </button>
			</div>
		{/if}
	</div>
	<label class="filter-author">
		<span class="filter-label"><GameIcon name="feather" size={16} />Auteur</span>
		<input id="library-author" type="search" maxlength="80" value={authorInput} oninput={(event) => handleAuthorInput(event.currentTarget.value)} placeholder="Pseudo" />
	</label>
	<div class="filter-achievements" role="group" aria-label="Succès" aria-describedby="achievement-help">
		<span class="filter-label">Succès{currentAchievements.length > 0 ? ` (${currentAchievements.length})` : ''}</span>
		<p class="sr-only" id="achievement-help">{achievementHint}</p>
		{#if selectedDungeon && dungeonAchievements.length}
			<div class="filter-achievement-list">
				{#each dungeonAchievements as name (name)}
					{@const checked = currentAchievements.includes(name)}
					<label class="achievement-check">
						<input type="checkbox" {checked} onchange={() => toggleAchievement(name)} />{#if dungeonAchievementImages[name]}<img src={dungeonAchievementImages[name]} alt="" width="16" height="16" loading="lazy" use:hideOnError />{/if}<span class="achievement-check-label" title={name}>{name}</span>
					</label>
				{/each}
			</div>
		{:else}
			<span class="field-hint">{selectedDungeon ? 'Aucun succès' : 'Choisis un donjon'}</span>
		{/if}
	</div>
	<label class="filter-composition">
		<span class="filter-label">Composition</span>
		<select value={compositionMode} disabled={data.filters.members.length === 0} title="Partielle : contient les classes choisies. Exacte : mêmes classes et même nombre." onchange={(event) => setComposition(event.currentTarget.value)}>
			<option value="partielle">Partielle</option>
			<option value="exacte">Exacte</option>
		</select>
	</label>
	<label class="filter-version">
		<span class="filter-label"><GameIcon name="scroll" size={16} />Version</span>
		<select value={versionFilter} title="Versions utilisées par les combats de la bibliothèque" onchange={(event) => setVersion(event.currentTarget.value)}>
			<option value="">Toutes</option>
			{#each data.gameVersions as version (version)}<option value={version}>{version}</option>{/each}
		</select>
	</label>
	<label class="filter-sort-label">
		<span class="filter-label"><GameIcon name="compass" size={16} />Trier par</span>
		<select value={sorts[0]} title={fightSortLabel(sorts[0])} onchange={(event) => setSort(0, event.currentTarget.value)}>
			{#each sortOptionsFor(0) as option (option.value)}<option value={option.value}>{option.label}</option>{/each}
		</select>
	</label>
	{#if addableSorts.length > 0 || sorts.length > 1}
		<details class="filter-sort-add">
			<summary
				class="secondary"
				aria-label={sorts.length > 1 ? `Tris de la bibliothèque (${sorts.length})` : 'Ajouter un tri'}
				title={sorts.length > 1 ? 'Modifier les tris' : 'Ajouter un tri'}
				onkeydown={(event) => {
					if (event.key === 'Escape') {
						const details = event.currentTarget.parentElement;
						if (details instanceof HTMLDetailsElement && details.open) {
							details.open = false;
							event.currentTarget.focus();
						}
					}
				}}
			>
				{sorts.length > 1 ? '+' + (sorts.length - 1) : '+'}
			</summary>
			<div class="filter-sort-menu">
				{#each sorts.slice(1) as value, offset (value)}
					{@const index = offset + 1}
					<div class="filter-sort-extra">
						<label>
							Puis par
							<select {value} title={fightSortLabel(value)} aria-label={'Tri n° ' + (index + 1) + ' (Puis par)'} onchange={(event) => setSort(index, event.currentTarget.value)}>
								{#each sortOptionsFor(index) as option (option.value)}<option value={option.value}>
										{option.label}
									</option>{/each}
							</select>
						</label>
						<button type="button" class="secondary filter-sort-remove" aria-label={'Retirer le tri : ' + fightSortLabel(value)} title="Retirer ce tri" onclick={() => removeSort(index)}> × </button>
					</div>
				{/each}
				{#if sorts.length > 1 && addableSorts.length > 0}<div class="filter-sort-menu-sep" aria-hidden="true"></div>{/if}
				{#each addableSorts as option (option.value)}
					<button
						type="button"
						onclick={(event) => {
							addSort(option.value);
							event.currentTarget.closest('details')?.removeAttribute('open');
						}}
					>
						{option.label}
					</button>
				{/each}
			</div>
		</details>
	{/if}
	<div class="saved-filters" role="group" aria-labelledby="saved-filters-title">
		<h2 id="saved-filters-title" class="filter-label">
			<GameIcon name="book" size={17} />Mes filtres enregistrés {#if data.loggedIn}<span class="sample">
					{data.savedFilters.length}/{SAVED_FILTER_LIMIT}
				</span>{/if}
		</h2>
		<div class="saved-filters-controls">
			{#if data.savedFiltersUnavailable}
				<p class="field-hint">Tes filtres enregistrés sont momentanément indisponibles.</p>
			{/if}
			{#if data.loggedIn}
				<div class="saved-filter-picker">
					<select id="saved-filter-select" aria-label="Filtre enregistré" value={activeSavedFilter?.id ?? ''} title={activeSavedFilter ? activeSavedFilter.summary || activeSavedFilter.name : 'Choisir un filtre enregistré'} onchange={(event) => applySavedFilter(event.currentTarget.value)}>
						<option value="" disabled>
							{data.savedFilters.length ? 'Choisir un filtre…' : 'Aucun filtre enregistré'}
						</option>
						{#each data.savedFilters as saved (saved.id)}
							<option value={saved.id} title={saved.summary || saved.name}>{saved.name}</option>
						{/each}
					</select>
				</div>
				{#if activeSavedFilter}
					<form class="saved-filter-delete-form" method="POST" action={currentLibraryAction}>
						<input type="hidden" name="intent" value="delete" />
						<input type="hidden" name="id" value={activeSavedFilter.id} />
						<button class="secondary saved-filter-delete" type="submit" aria-label={`Supprimer le filtre enregistré ${activeSavedFilter.name}`} title="Supprimer ce filtre enregistré"> Supprimer </button>
					</form>
				{/if}
				{#if currentQuery}
					<form class="saved-filter-form" method="POST" action={currentLibraryAction}>
						<input type="hidden" name="intent" value="save" />
						<input type="hidden" name="query" value={currentQuery} />
						<label class="sr-only" for="saved-filter-name">Nom du filtre</label>
						<input id="saved-filter-name" name="name" value={failedFilterName} maxlength={SAVED_FILTER_NAME_MAX} required placeholder="Nom du filtre" />
						<button class="button" type="submit" aria-label="Enregistrer ce filtre" title="Enregistrer ce filtre"> Enregistrer </button>
					</form>
				{:else}
					<p class="field-hint">Règle des critères pour enregistrer un filtre.</p>
				{/if}
			{:else}
				<p class="field-hint">
					<a class="muted-link" href={'/connexion?next=' + encodeURIComponent(currentLibraryAction)}>Connecte-toi</a> pour créer et réappliquer tes filtres enregistrés en un clic.
				</p>
			{/if}
		</div>
	</div>
	<button class="secondary filter-reset" aria-label="Réinitialiser" title="Réinitialiser les filtres" onclick={resetFilters}> ↺ </button>
	<fieldset class="filter-ranges">
		<legend class="sr-only">Fourchettes</legend>
		<div class="filter-ranges-grid">
			<div class="filter-range">
				<span class="filter-label">Tours</span>
				<div class="range-inputs">
					<input type="number" min="1" max="1000" inputmode="numeric" value={turnsMinInput} oninput={(event) => handleBoundInput('turnsMin', event.currentTarget.value)} aria-label="Tours minimum" placeholder="min" />
					<span class="range-sep" aria-hidden="true">–</span>
					<input type="number" min="1" max="1000" inputmode="numeric" value={turnsMaxInput} oninput={(event) => handleBoundInput('turnsMax', event.currentTarget.value)} aria-label="Tours maximum" placeholder="max" />
				</div>
			</div>
			<div class="filter-range">
				<span class="filter-label"><GameIcon name="time" size={16} />Durée (min)</span>
				<div class="range-inputs">
					<input type="number" min="0" max="1440" inputmode="numeric" value={durationMinInput} oninput={(event) => handleBoundInput('durationMin', event.currentTarget.value)} aria-label="Durée minimum en minutes" placeholder="min" />
					<span class="range-sep" aria-hidden="true">–</span>
					<input type="number" min="0" max="1440" inputmode="numeric" value={durationMaxInput} oninput={(event) => handleBoundInput('durationMax', event.currentTarget.value)} aria-label="Durée maximum en minutes" placeholder="max" />
				</div>
			</div>
			<div class="filter-range">
				<span class="filter-label">Niveau</span>
				<div class="range-inputs">
					<input type="number" min="1" max="200" inputmode="numeric" value={levelMinInput} oninput={(event) => handleBoundInput('levelMin', event.currentTarget.value)} aria-label="Niveau minimum du donjon" placeholder="min" />
					<span class="range-sep" aria-hidden="true">–</span>
					<input type="number" min="1" max="200" inputmode="numeric" value={levelMaxInput} oninput={(event) => handleBoundInput('levelMax', event.currentTarget.value)} aria-label="Niveau maximum du donjon" placeholder="max" />
				</div>
			</div>
		</div>
	</fieldset>
	<div class="filter-classes" role="group" aria-label="Classes" aria-describedby="classes-help">
		<span class="filter-label">
			Classes{data.filters.members.length > 0 ? ` (${data.filters.members.length})` : ''}
		</span>
		<p class="sr-only" id="classes-help">Toutes les classes choisies doivent être présentes dans le combat. Choisis « Composition exacte » pour exclure les autres classes.</p>
		<div class="filter-chips">
			<button type="button" class="filter-chip" class:current={data.filters.members.length === 0} aria-pressed={data.filters.members.length === 0} onclick={clearMembers}> Toutes </button>
			{#each data.classes as option (option.id)}
				{@const active = data.filters.members.includes(option.name)}
				<button type="button" class="filter-chip" class:current={active} aria-pressed={active} onclick={() => toggleMember(option.name)}>
					{#if option.image}<img src={option.image} alt="" width="16" height="16" loading="lazy" use:hideOnError />{/if}{option.name}
				</button>
			{/each}
		</div>
	</div>
</div>
