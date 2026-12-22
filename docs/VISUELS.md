# Visuels de DOFUS

Les graphismes de DOFUS appartiennent à Ankama. Dofight est un projet indépendant. Le registre des droits et des points à confirmer est tenu dans [DROITS.md](DROITS.md). Les fichiers de `static/game/` proviennent de [l’API Dofindex](https://api.dofindex.com/), consultée le 21 décembre 2026. La sélection fixe reste locale pour que le menu et les illustrations ne dépendent pas du service distant à chaque visite. Les visuels propres aux combats et aux guides continuent de suivre les données du catalogue.

## Origine des fichiers

Chaque fichier conserve son nom d’origine. Ajouter le nom du fichier au préfixe correspondant pour retrouver la source.

| Dossier dans `static/game/` | Préfixe de la source                             | Contenu                                                                       |
| --------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `items/`                    | `https://api.dofindex.com/images/items/2x/`      | 20 objets, dont les Dofus, les clés, la plume, la couronne et le sac de kamas |
| `monsters/`                 | `https://api.dofindex.com/images/monsters/2x/`   | 9 monstres, dont les Tofus et les Bouftous                                    |
| `characters/`               | `https://api.dofindex.com/images/characters/2x/` | Iop et Crâ                                                                    |
| `maps/`                     | `https://api.dofindex.com/render/map/`           | Cour du Bouftou Royal et antre du Blop Multicolore                            |

## Utilisation

- `src/lib/components/GameIcon.svelte` associe les noms aux identifiants. Le composant sert uniquement aux images décoratives accompagnées d’un texte visible ou d’un libellé accessible. La taille est réservée dès le rendu serveur.
- Les badges affichent leur libellé sans icône. Les liens Statistiques du menu et de l’accueil utilisent le graphique original `static/statistiques.svg`.
- `ProjectHeading.svelte` compose les scènes des pages À propos, Soutenir et du guide pratique. Les personnages de la page d’accueil restent issus des données du site.
- Contrôler les thèmes clair et sombre, le chargement des six icônes du menu et les captures Playwright après une modification. Les classes, boss et avatars du mock Supabase utilisent des images de test monochromes.
