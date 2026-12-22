<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { RECORD_RULES_VERSION } from '#lib/legal.js';
</script>

<Seo title="Règles des records et des performances — Dofight" description="Règles de calcul des badges de donjon, des records de durée, de tours et de performance par classe sur Dofight." />
<article class="panel legal-panel">
	<h1><GameIcon name="crown" size={38} />Règles des records et des performances</h1>
	<p>
		Les badges affichés sur Dofight sont calculés automatiquement à partir des combats publiés. Ils récompensent une performance déclarée par son auteur : Dofight ne visionne pas les vidéos et ne vérifie pas les données en jeu. Un badge n’est donc pas un record officiel reconnu par Ankama. Règles en vigueur : version {RECORD_RULES_VERSION}.
	</p>
	<h2>Ce qui est comparé</h2>
	<ul>
		<li>Seuls les combats <strong>publiés</strong> et rattachés à un donjon du catalogue sont pris en compte. Les brouillons et les combats masqués ou en cours de suppression sont exclus.</li>
		<li>La performance est comparée pour un même donjon, une même version de jeu, un même niveau de donjon et le même mode (normal ou difficile) lorsque ces informations existent.</li>
		<li>La durée est exprimée en secondes, les tours en nombre de tours, l’ancienneté par la date de publication. L’identifiant du combat départage les égalités strictes.</li>
		<li>Les combats publiés avant l’ouverture de la fonctionnalité de badges sont comptabilisés de la même façon.</li>
	</ul>
	<h2>Badges décernés</h2>
	<ul>
		<li><strong>Meilleure durée</strong> : durée la plus courte du donjon (à nombre de tours égal, la durée la plus courte ; puis l’ancienneté ; puis l’identifiant).</li>
		<li><strong>Meilleur tour</strong> : plus petit nombre de tours (à durée égale, la durée la plus courte ; puis l’ancienneté).</li>
		<li><strong>Performance par classe</strong> : pour chaque classe de la composition, le meilleur donjon réalisé avec cette classe, selon le nombre de tours puis la durée.</li>
		<li><strong>Record solo</strong> : meilleure performance réalisée avec un seul participant, sans partenaire ni multi-compte.</li>
		<li><strong>Premier donjon</strong> : ancienneté de la première publication du donjon, sans critère de performance.</li>
	</ul>
	<p>Un même combat peut cumuler plusieurs badges. Un badge peut être perdu lorsqu’un autre combat publié fait mieux, lorsque le combat est supprimé ou masqué, ou lorsque son auteur supprime son compte. Le calcul est identique pour les pages donjon, les profils et le palmarès.</p>
	<h2>Contester un record ou signaler une performance invérifiable</h2>
	<ul>
		<li>Depuis une fiche combat (y compris sur ton propre combat), connecte-toi et utilise le formulaire de signalement en choisissant « Record contesté ou performance invérifiable », « Erreur dans les données » ou « Contenu obsolète, vidéo supprimée ou privée ».</li>
		<li>Un signalement unique par contenu et par compte est enregistré. La modération vérifie la vidéo, les données et la cohérence de la performance.</li>
		<li>Si le contenu est retiré ou masqué, le badge est recalculé automatiquement. Pour demander le retrait d’un contenu sans compte, utilise <a class="muted-link" href="/retrait-contenu">Retrait de contenu</a>.</li>
		<li>Une contestation abusive ou répétée peut elle-même être sanctionnée (voir les <a class="muted-link" href="/cgu">conditions générales</a>).</li>
	</ul>
	<h2>Vidéos et preuves</h2>
	<p>
		Une vidéo supprimée, privée ou sans rapport avec le combat peut être signalée. La vérification de disponibilité interroge uniquement les services YouTube et Dailymotion après ton clic. Une vidéo indisponible ne supprime pas automatiquement le combat : la modération peut masquer le contenu ou demander sa mise à jour. Les captures d’écran doivent être authentiques et ne pas exposer de données
		personnelles.
	</p>
	<p>Dernière mise à jour : décembre 2026 (version {RECORD_RULES_VERSION}).</p>
</article>
