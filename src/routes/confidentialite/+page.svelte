<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, LEGAL_EDITOR, LEGAL_LOG_RETENTION, LEGAL_REGION, TERMS_REMOVAL_RETENTION, TERMS_UPDATED_LABEL, TERMS_VERSION } from '#lib/legal.js';
</script>

<Seo title="Politique de confidentialité — Dofight" description="Politique de confidentialité, services tiers, durées de conservation et droits des personnes pour Dofight." />
<article class="panel legal-panel">
	<h1><GameIcon name="shield" size={38} />Politique de confidentialité</h1>
	<p>
		Cette politique explique quelles données personnelles Dofight collecte, pourquoi, combien de temps, à qui elles sont confiées et quels droits tu as. Responsable du traitement : <strong>{LEGAL_EDITOR}</strong>. Tu peux écrire à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>. Version du {TERMS_UPDATED_LABEL}.
	</p>
	<h2>Données collectées</h2>
	<ul>
		<li>
			<strong>Compte</strong> : identifiant technique du compte et données d’autorisation transmises lors de la connexion via Discord ou Google OAuth (identifiant du fournisseur, pseudo et avatar). Supabase Auth reçoit aussi l’adresse e-mail associée au compte Discord ou Google pour l’authentification ; Dofight ne l’affiche pas et ne l’utilise pas dans ses fonctionnalités.
		</li>
		<li>
			<strong>Profil</strong> : avatar Discord ou Google, pseudo, date de création, bio et liens personnalisés (facultatifs). L’avatar, le pseudo, la date de création, la bio et les liens sont publics lorsque tu as au moins un combat publié ; tu peux suivre des auteurs et recevoir des notifications privées (nouveaux combats et modifications cruciales), visibles uniquement par toi. Tes filtres de bibliothèque
			enregistrés sont privés, visibles uniquement par toi.
		</li>
		<li>
			<strong>Publications</strong> : donjon, composition, niveaux, stuff, tours, durée, lien vidéo, description, succès, date de publication et statut de publication.
		</li>
		<li>
			<strong>Contributions et timecodes</strong> : conseils et ressources publiés sur les pages guides, timecodes proposés ou validés, filtres de bibliothèque enregistrés et captures d’écran jointes aux publications.
		</li>
		<li>
			<strong>Signalements</strong> : type et identifiant de la cible signalée (combat, record, capture, timecode, profil ou contribution de guide), libellé, motifs, message, statut de traitement et identifiant du compte qui a signalé (conservé tant que ce compte existe, puis anonymisé à sa suppression).
		</li>
		<li>
			<strong>Modération et sanctions</strong> : avertissements et suspensions (motif, date, durée, auteur de la décision, levée éventuelle et motif de levée), informations de traitement des demandes de retrait et journal des actions d’administration et de modération. Les profils de l’équipe de modération sont identifiés par leur identifiant de compte.
		</li>
		<li>
			<strong>Demandes de retrait sans compte</strong> : nom et adresse e-mail indiqués dans le formulaire <a class="muted-link" href="/retrait-contenu">Retrait de contenu</a>, lien ou libellé du contenu concerné, description de la demande, note interne de traitement et identifiant du membre de l’équipe qui l’a traitée.
		</li>
		<li><strong>Conditions générales</strong> : identifiant du compte, version des conditions acceptée et date d’acceptation.</li>
		<li>
			<strong>Soutien et publicités</strong> : sur la page <a class="muted-link" data-sveltekit-reload href="/soutenir">Soutenir</a>, ton choix d’afficher ou de masquer les publicités, sa version et sa date sont enregistrés uniquement dans le stockage local de ton navigateur et ne sont pas envoyés à Dofight.
		</li>
	</ul>
	<h2>Finalités et bases légales</h2>
	<ul>
		<li>Fournir la bibliothèque de combats, les comptes et les contributions : exécution du service demandé.</li>
		<li>Modérer les contenus, prévenir le spam, les abus et les liens dangereux : intérêt légitime à protéger le service et les utilisateurs.</li>
		<li>Traiter les signalements, les demandes de retrait et les réclamations relatives aux droits : intérêt légitime et obligations légales applicables.</li>
		<li>Conserver les journaux d’administration et de modération : intérêt légitime à la sécurité et à la traçabilité des décisions.</li>
		<li>Afficher des publicités sur la seule page Soutenir : ton consentement, recueilli séparément et révocable à tout moment.</li>
	</ul>
	<h2>Services tiers et sous-traitants</h2>
	<table>
		<thead>
			<tr><th scope="col">Service</th><th scope="col">Rôle et données</th><th scope="col">Quand</th></tr>
		</thead>
		<tbody>
			<tr>
				<td>Supabase Inc. ({LEGAL_REGION})</td>
				<td>Authentification, base de données, stockage privé des captures. Héberge les données du compte, du profil, les publications, signalements, sanctions, demandes de retrait et acceptations des CGU.</td>
				<td>Utilisation du service</td>
			</tr>
			<tr>
				<td>Vercel Inc. (États-Unis)</td>
				<td>Hébergement du site et journaux techniques nécessaires à la sécurité et au fonctionnement (adresse IP, requête, horodatage).</td>
				<td>Chaque visite</td>
			</tr>
			<tr>
				<td>Discord Inc. et Google LLC</td>
				<td>Connexion OAuth uniquement : identifiant, pseudo, avatar et adresse e-mail associée au compte Discord ou Google. Aucun mot de passe Dofight.</td>
				<td>À la connexion</td>
			</tr>
			<tr>
				<td>Dofindex</td>
				<td>Images du catalogue (monstres, classes, succès) chargées par ton navigateur depuis leurs URL publiques, comme toute image externe.</td>
				<td>Affichage des pages</td>
			</tr>
			<tr>
				<td>YouTube (Google) et Dailymotion</td>
				<td>
					Lecture des vidéos. Sur une fiche combat, le lecteur n’est chargé qu’après ton clic ; avant ce choix, aucune requête vers ces services n’est faite par le site. Le bouton « Vérifier la disponibilité » interroge l’API oEmbed publique côté serveur avec le seul identifiant public de la vidéo, sans transmettre tes données de visite. Ouvrir un lien direct ouvre le service tiers selon ses
					propres règles.
				</td>
				<td>Après ton clic ou ouverture d’un lien</td>
			</tr>
			<tr>
				<td>Google AdSense et sa plateforme de consentement certifiée</td>
				<td>Publicités uniquement sur la page Soutenir et uniquement après ton accord. Les partenaires peuvent recevoir des données techniques (adresse IP, agent utilisateur, page de provenance, identifiants d’appareil ou de navigateur) et déposer ou lire des cookies. Google peut afficher des publicités personnalisées ou non personnalisées et mesurer leur diffusion.</td>
				<td>Si tu affiches les publicités sur /soutenir</td>
			</tr>
			<tr>
				<td>Ko-fi</td>
				<td>Service externe de cagnotte accessible par un lien sur la page Soutenir. En ouvrant ce lien, Ko-fi peut recevoir des données techniques et déposer ses propres cookies ; Dofight ne reçoit aucune donnée bancaire ni aucun montant individuel.</td>
				<td>Si tu ouvres le lien de soutien</td>
			</tr>
			<tr>
				<td>Sauvegardes chiffrées</td>
				<td>Copies de la base et des captures dans un stockage indépendant à accès restreint, utilisées uniquement pour la restauration après incident.</td>
				<td>Automatique</td>
			</tr>
		</tbody>
	</table>
	<p>Les données ne sont pas vendues par Dofight. Les transferts hors de l’Espace économique européen (hébergement Vercel, authentification Discord ou Google, éventuels services publicitaires) reposent sur les garanties contractuelles et cadres applicables de ces prestataires. Les liens externes et contenus tiers restent soumis à leurs propres conditions.</p>
	<h2>Durées de conservation</h2>
	<ul>
		<li>
			Données du compte, profil, publications, contributions et acceptation des CGU : conservées jusqu’à la suppression du compte.<strong>Suppression du compte</strong> : le profil, les publications et les fichiers de captures de l’utilisateur sont effacés ; les signalements et timecodes qu’il a rédigés sur d’autres contenus sont anonymisés puis conservés pour la modération ; son historique de sanctions
			est supprimé avec le compte.
		</li>
		<li>Signalements : supprimés avec le combat concerné ou par un administrateur après traitement ; les signalements anonymisés restent conservés pour l’historique de modération.</li>
		<li>Sanctions : avertissements conservés <strong>12 mois</strong> ; suspensions conservées <strong>12 mois après leur fin ou leur levée</strong> (ou leur levée pour un bannissement définitif) ; les suspensions expirées sont retirées des contrôles d’accès immédiatement et purgées chaque jour.</li>
		<li>Demandes de retrait : {TERMS_REMOVAL_RETENTION} ; les coordonnées et le message sont retirés du journal d’audit.</li>
		<li>Journaux d’administration et de modération : <strong>{LEGAL_LOG_RETENTION}</strong>, avec purge automatique quotidienne.</li>
		<li>
			Copies de sauvegarde de la base et des fichiers de captures : chiffrées et conservées dans un stockage indépendant à accès restreint, copies quotidiennes pendant 30 jours et copies hebdomadaires pendant trois mois (environ 14 copies). Une donnée supprimée du service peut subsister dans ces copies jusqu’à l’expiration de la durée applicable ; elle n’est pas utilisée pour le service courant et
			n’est restaurée qu’en cas d’incident technique, après réapplication des suppressions intervenues depuis la copie.
		</li>
	</ul>
	<h2>Cookies et traceurs</h2>
	<p>Dofight utilise des cookies techniques strictement nécessaires à la connexion (état OAuth/PKCE, cookie court de retour et d’acceptation des CGU, session Supabase) et aucune mesure d’audience. Le lecteur vidéo n’est chargé qu’après ton clic ; avant cela, aucune requête n’est envoyée à YouTube ou Dailymotion. Aucune publicité n’est chargée sur les autres pages du site.</p>
	<p>
		Sur la seule page <a class="muted-link" data-sveltekit-reload href="/soutenir">Soutenir</a>, si tu cliques sur « Afficher les publicités », des contenus publicitaires tiers (iframe, bannière ou Google AdSense) peuvent être chargés et déposer leurs propres cookies ou traceurs ; Dofight initialise Consent Mode sur refus. Afficher les publicités ne donne pas automatiquement ton accord pour la
		personnalisation ou la mesure d’audience. Ton choix d’affichage, sa version et sa date sont mémorisés pendant 180 jours dans le stockage local du navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.
	</p>
	<p>
		Masquer les annonces arrête leur affichage sur Dofight. Ce choix ne supprime pas les cookies déjà enregistrés par les partenaires publicitaires. Si le message de consentement Google est disponible, tu peux revoir tes choix avec « Gérer mes préférences Google » dans la <a class="muted-link" data-sveltekit-reload href="/soutenir#publicites">rubrique Publicités</a>. Tu peux également
		<a class="muted-link" href="https://policies.google.com/technologies/partner-sites?hl=fr">consulter les explications de Google sur son utilisation des données</a>.
	</p>
	<h2>Tes droits</h2>
	<p>
		Le navigateur conserve ton choix de thème. Le brouillon de publication est lié à ton compte et expire après sept jours sans modification. Il est effacé à la déconnexion, au changement de compte, après publication ou avec « Abandonner le brouillon ». Les fichiers ne sont pas inclus. L’export JSON indique les chemins des captures. Ouvre chaque image depuis ton combat pour l’enregistrer avant de
		supprimer ton compte. Dès confirmation, les combats sont retirés. Si le nettoyage échoue, confirme à nouveau la suppression pour la terminer.
	</p>
	<p>
		Tu peux modifier ton pseudo, ta bio et tes liens depuis « Mon compte », consulter l’historique de tes avertissements et suspensions, exporter tes données au format JSON depuis « Mon compte » (lien « Exporter mes données (JSON) ») et supprimer définitivement ton compte Dofight depuis « Mon compte » (cette suppression ne supprime ni ton compte Discord ni ton compte Google). Pour contester une
		sanction de modération, demande le retrait d’un contenu sans compte via <a class="muted-link" href="/retrait-contenu">Retrait de contenu</a>, ou écris à l’adresse de contact pour toute demande (rectification, limitation, opposition, réclamation). Tu peux aussi saisir la CNIL en France (cnil.fr).
	</p>
	<h2>Sécurité</h2>
	<p>
		Les accès sont protégés par l’authentification Discord ou Google via Supabase Auth (OAuth 2.0 avec PKCE) ; aucun mot de passe Dofight n’est créé ni stocké. Les cookies de session sont HttpOnly et SameSite=Lax. Les règles de sécurité de la base limitent chaque utilisateur à ses propres données ; les modérateurs disposent d’un accès restreint aux signalements, sanctions et demandes de retrait ;
		les actions d’administration et de modération sont journalisées. Les demandes de retrait sont visibles uniquement de l’équipe de modération. Aucun système n’étant infaillible, signale tout incident via l’adresse de contact.
	</p>
	<h2>Mineurs</h2>
	<p>Le site ne cible pas spécifiquement les mineurs. Les personnes mineures doivent utiliser le service avec l’accord de leur représentant légal et ne pas publier de données personnelles.</p>
	<p>Dernière mise à jour : {TERMS_UPDATED_LABEL} (version {TERMS_VERSION}).</p>
</article>
