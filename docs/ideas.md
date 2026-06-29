# Idées d'outils connexes — backlog (capturé 2026-06-22)

> Idées de Romain, gardées en tête. Hors scope Magic Folder immédiat, mais notées verbatim pour ne pas les perdre.

## Idée 1 — Relink / correspondance de fichiers (NAS / médias offline)

**Problème (mots de Romain) :** À chaque ouverture de projet, il passe ~10 min à remettre les correspondances de chaque fichier. Exemple concret : sur le NAS, il renomme un dossier d'**un seul caractère** (le chemin reste sinon identique) → **tous ses projets** perdent les liens et il doit refaire la correspondance à chaque fois. Le bouton "Localiser" et la recherche automatique de Premiere ne marchent **quasiment jamais**.

**Piste d'outil :** un relinker intelligent qui :
- détecte les médias offline d'un projet,
- propose un mapping ancien-chemin → nouveau-chemin basé sur la **similarité de chemin** (distance d'édition faible, ex: 1 caractère de différence sur un nom de dossier),
- applique le relink en masse sur le projet (voire sur plusieurs .prproj d'un coup),
- éventuellement scanne le NAS pour retrouver les fichiers par nom + taille + date même si le dossier a bougé.

Techno candidate : ExtendScript PP (`ProjectItem.changeMediaPath` / `canChangeMediaPath`) ou parsing direct du .prproj (XML gzippé).

## Idée 2 — Détection des rushs inutilisés (nettoyage disque)

**Problème (mots de Romain) :** Il importe tous ses rushs d'un dossier Finder, dérushe dans Premiere. Après le tri, il reste plein de rushs jamais utilisés qui pèsent 2/5/10 Go sur le disque. Il veut **identifier les rushs qui ont été un moment sur la timeline mais qui n'y sont plus** (donc volontairement écartés = erreurs / inutilisables), pour pouvoir les supprimer à 100% du projet ET du dossier Finder.

**Piste d'outil :** un analyseur qui croise :
- les items présents dans les chutiers du projet,
- leur usage réel dans les séquences/timelines (`ProjectItem` référencé ou non dans une séquence),
- et le dossier source Finder,

pour classer chaque rush en : **utilisé dans le montage** / **importé mais jamais sur timeline** / **a été sur timeline puis retiré**. Sortie : liste des candidats à la suppression disque (avec taille cumulée récupérable), action de suppression sécurisée (corbeille + rapport).

⚠️ Action destructive sur le disque → exige un mode aperçu + confirmation forte + corbeille (jamais rm direct).
