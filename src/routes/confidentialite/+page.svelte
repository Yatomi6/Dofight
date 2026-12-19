<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, LEGAL_EDITOR, LEGAL_LOG_RETENTION } from '#lib/legal.js';
</script>
<Seo title="Politique de confidentialité — Dofight" description="Politique de confidentialité et données personnelles de Dofight." />
<article class="panel legal-panel">
	<h1>Politique de confidentialité</h1>
	<p>Cette politique explique quelles données personnelles Dofight collecte, pourquoi, combien de temps et quels droits tu as. Responsable du traitement : <strong>{LEGAL_EDITOR}</strong>. Contact : <strong>{LEGAL_CONTACT}</strong>.</p>
	<h2>Données collectées</h2>
	<ul>
		<li><strong>Compte</strong> : adresse e-mail (stockée par Supabase Auth), mot de passe chiffré par Supabase Auth, identifiant technique du compte. Le mot de passe n’est jamais lisible par Dofight.</li>
		<li><strong>Profil</strong> : pseudo, date de création, bio et liens personnalisés (facultatifs). Le pseudo, la bio et les liens sont publics lorsque tu as au moins un combat publié ; tu peux suivre des auteurs et recevoir des notifications privées (nouveaux combats et modifications cruciales), visibles uniquement par toi et exportables. Tes filtres de bibliothèque enregistrés sont privés, visibles uniquement par toi et exportables.</li>
		<li><strong>Publications</strong> : donjon, composition, niveaux, stuff, tours, durée, lien vidéo, description, succès, date de publication et statut de publication.</li>
		<li><strong>Signalements</strong> : identifiant du combat signalé, motif, message et statut de traitement.</li>
		<li><strong>Modération</strong> : motifs de suspension et journal des actions d’administration.</li>
		<li><strong>Soutien et publicités</strong> : sur la page <a class="muted-link" href="/soutenir">/soutenir</a>, ton choix d’afficher ou de masquer les publicités, sa version et sa date sont enregistrés uniquement dans le stockage local de ton navigateur et ne sont pas envoyés à Dofight.</li>
	</ul>
	<h2>Finalités et bases légales</h2>
	<ul>
		<li>Fournir la bibliothèque de combats et les comptes : exécution du service demandé.</li>
		<li>Modérer les contenus, prévenir le spam et les abus : intérêt légitime à protéger le service et les utilisateurs.</li>
		<li>Conserver les journaux d’administration : intérêt légitime à la sécurité et à la traçabilité des actions.</li>
	</ul>
	<h2>Destinataires et sous-traitants</h2>
	<p>Les données sont traitées par Supabase Inc. (authentification et base de données) et Vercel Inc. (hébergement du site). Les prestataires d’e-mail transactionnel et de vidéo (Brevo, YouTube, Dailymotion) reçoivent uniquement les informations nécessaires à l’envoi des messages d’authentification ou à l’affichage des vidéos. Sur la seule page <a class="muted-link" href="/soutenir">/soutenir</a> et uniquement après ton accord, les partenaires publicitaires configurés par l’éditeur (par exemple Google AdSense le cas échéant) ainsi que les services de cagnotte externes peuvent recevoir des données techniques (adresse IP, agent utilisateur, page de provenance) lors du chargement d’une publicité ou de l’ouverture d’un lien. Les données ne sont pas vendues par Dofight.</p>
	<h2>Durées de conservation</h2>
	<p>Les données du compte et les publications sont conservées jusqu’à leur suppression par l’utilisateur ou leur suppression pour modération. La suppression du compte efface le profil, les publications et les signalements de l’utilisateur. Les journaux d’administration sont conservés <strong>{LEGAL_LOG_RETENTION}</strong>. Les entrées plus anciennes sont supprimées automatiquement chaque jour.</p>
	<h2>Cookies</h2>
	<p>Dofight utilise des cookies techniques strictement nécessaires à la connexion (session Supabase) et aucune mesure d’audience. Aucune publicité n’est chargée sur les autres pages du site. Sur la seule page <a class="muted-link" href="/soutenir">/soutenir</a>, si tu cliques sur « Afficher les publicités », des contenus publicitaires tiers (iframe, bannière ou Google AdSense) peuvent être chargés et déposer leurs propres cookies ou traceurs ; ton choix, sa version et sa date sont mémorisés dans le stockage local du navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.</p>
	<h2>Tes droits</h2>
	<p>Tu peux accéder à tes données et les exporter depuis « Mon compte » (bouton « Exporter mes données »), corriger ton pseudo ou ton adresse e-mail depuis « Mon compte », et supprimer définitivement ton compte depuis « Mon compte ». Pour toute autre demande (opposition, limitation), écris à l’adresse de contact. Tu peux aussi saisir la CNIL en France (cnil.fr).</p>
	<h2>Sécurité</h2>
	<p>Les accès sont protégés par mot de passe, les règles de sécurité de la base limitent chaque utilisateur à ses propres données, et les actions d’administration sont journalisées. Aucun système n’étant infaillible, signale tout incident via l’adresse de contact.</p>
	<h2>Mineurs</h2>
	<p>Le site ne cible pas spécifiquement les mineurs. Les personnes mineures doivent utiliser le service avec l’accord de leur représentant légal.</p>
	<p>Dernière mise à jour : décembre 2026.</p>
</article>
