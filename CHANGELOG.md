# Changelog — Magic Folder

Toutes les versions notables de Magic Folder (ex-FlattenBins) sont documentées ici.
Format : [version] — date | description

---

## [1.3.0] — 2026-06-22

### Catégorisation revue — 6 catégories

- **Fini le mélange SÉQUENCES / EFFETS.** Les éléments générés par Premiere sans fichier (titres, sous-titres, caches couleur, calques d'effet, barres & ton, vidéo noire…) atterrissaient dans SÉQUENCES. Ils vont désormais dans **EFFETS**. SÉQUENCES ne contient plus que de vraies séquences (détection via `isSequence()`).
- **Nouveau chutier MÉDIAS** — les images et graphismes importés (PNG, JPEG, GIF, TIF, PSD, AI, SVG…) ont leur propre chutier, séparé des effets.
- **Nouveau chutier MULTICAM** — les clips multicam (`isMulticamClip()`) sont rangés à part, plus mélangés aux séquences.
- **Plus de chutier MANQUANTS.** Les médias hors-ligne sont désormais rangés selon **leur type** (un .mp4 offline → RUSHS, un .wav → AUDIOS, un .png → MÉDIAS) : ils restent signalés hors-ligne par Premiere mais sont déjà au bon endroit.
- Les templates animés (MOGRT, AEP) vont dans EFFETS ; les merged clips dans RUSHS.
- Au tri, tous les chutiers cibles manquants sont créés automatiquement (chaque catégorie cochée a son chutier).
- **La version de l'extension est affichée** dans l'en-tête du panel (ex : `v1.3.0`).
- **Consolidation automatique des chutiers en double.** Premiere importe le chutier source quand on copie-colle entre projets → un projet accumule plusieurs chutiers « RUSHS », « AUDIOS »… Le tri garde désormais **toujours UN seul chutier par catégorie** (celui avec du contenu en priorité) et supprime les **doublons vides** — automatiquement, sans rien cocher. « Supprimer les bins vides » reste pour nettoyer EN PLUS les autres bins vides (sous-dossiers source résiduels). C'est la raison d'être historique de Magic Folder.

---

## [1.2.0] — 2026-06-22

### Sécurité — colmatage de 2 pièges destructifs

- **"Supprimer les bins vides" fonctionne enfin en cascade — et préserve ta structure.** L'option ne supprimait pas correctement les bins vides imbriqués : un chutier ne contenant que des chutiers vides restait en place. Désormais elle supprime **TOUS les bins vides**, des feuilles vers la racine (un chutier dont tous les sous-chutiers vides ont été supprimés devient vide à son tour, et est supprimé). Balayage multi-passes pour gérer les imbrications profondes. **Exception : les chutiers de structure de base sont conservés même vides** — les chutiers de "Créer la structure" (RUSHS, SONS, SÉQUENCES, MÉDIAS, CC, EFFETS…) et les chutiers de catégorie du tri. Root n'est jamais supprimé.
- **Nouvelle option "Préserver mes labels existants" (activée par défaut).** "Appliquer les couleurs" écrasait tes labels manuels (ex: rouge = à refaire). Désormais, par défaut, la couleur de catégorie n'est posée que sur les éléments **sans label**. Décoche l'option pour forcer la couleur de catégorie partout (ancien comportement).

> Note : la préservation lit le label via `getColorLabel()`. Sur une version de PP qui ne l'expose pas, l'option (si activée) s'abstient d'appliquer la couleur plutôt que de risquer d'écraser — comportement sûr par défaut.

---

## [1.1.0] — 2026-06-22

### Magic Folder — rename + structure de projet

**Nouveautés :**
- **Renommé "Magic Folder"** (ex-FlattenBins). L'ID interne de l'extension et les réglages enregistrés sont conservés — rien à réinstaller, aucun réglage perdu.
- **Créer la structure** : nouveau bouton 1-clic qui crée la structure de chutiers d'un nouveau projet. Défaut : `RUSHS · SONS · SÉQUENCES · MÉDIAS · CC · EFFETS`.
- **Éditeur de structure** : coche/décoche, renomme, ajoute ou supprime des chutiers. Le preset est mémorisé.
- Opération **idempotente** : relancer ne duplique jamais un chutier déjà présent (compté "déjà présent").
- Couleurs de label optionnelles appliquées aux chutiers créés.

**Note d'architecture :** la création de structure est **découplée** du tri auto. Le tri garde son cerveau 5-catégories (RUSHS/SÉQUENCES/AUDIOS/EFFETS/MANQUANTS) ; la structure crée des chutiers vides aux noms libres. Deux jobs : démarrer un projet vs ranger après tournage.

---

## [1.0.0] — 2025-01-01

### Première version publique

**Fonctionnalités :**
- Analyse du projet Premiere Pro : détecte et catégorise tous les éléments
- Tri automatique en 5 bins : RUSHS / SEQUENCES / AUDIOS / EFFETS / MANQUANTS
- Option **Ignorer les déjà triés** (`onlyUnsorted`) : ne déplace que ce qui n'est pas encore à sa place
- Option **Appliquer les couleurs** : labels couleur natifs PP par catégorie
- Option **Sauvegarder avant le tri** : sauvegarde automatique du projet avant toute modification
- Option **Supprimer les bins vides** : nettoie les bins vides après le tri
- Panel **Paramètres** : noms de bins personnalisables (jusqu'à 60 caractères)
- Machine à états UI (NO_PROJECT / IDLE / ANALYZING / READY / SAVING / SORTING / DONE / ERROR)
- Persistance des réglages en `localStorage`
- Thème sombre calqué sur l'interface Premiere Pro

**Catégorisation :**
- `RUSHS` : clips vidéo (mp4, mov, mxf, avi, r3d, braw, etc.) + clips caméra (DSCF_, IMG_, DJI_, GOPR, etc.)
- `SEQUENCES` : séquences du projet (ProjectItemType BIN contenant du timecode)
- `AUDIOS` : fichiers audio (mp3, wav, aiff, aac, etc.)
- `EFFETS` : images fixes et graphiques (png, jpg, psd, ai, mogrt, etc.)
- `MANQUANTS` : médias hors-ligne / liens cassés

**Couleurs :**
- RUSHS → Mango (8)
- SEQUENCES → Cerulean (5)
- AUDIOS → Forest (6)
- EFFETS → Lavender (4)
- MANQUANTS → Rose (7)

---

## À venir (roadmap)

- [ ] Prévisualisation des déplacements avant confirmation
- [ ] Undo / annuler le tri (snapshot avant tri)
- [ ] Support multi-projet (plusieurs projets ouverts)
- [ ] Export rapport de tri (txt/csv)
- [ ] Sous-bins automatiques par date/caméra pour les RUSHS
- [ ] Détection des doublons
