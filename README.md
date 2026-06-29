# Magic Folder

> Panel Premiere Pro qui structure et range ton projet en un clic.
> *(anciennement FlattenBins)*

![Version](https://img.shields.io/badge/version-1.3.0-blue)
![Premiere Pro](https://img.shields.io/badge/Premiere%20Pro-2023--2025-9999FF)
![Platform](https://img.shields.io/badge/platform-Mac%20%7C%20Windows-lightgrey)

Magic Folder fait deux choses :

1. **Créer la structure** — au démarrage d'un projet vide, crée tes chutiers types en un clic (`RUSHS · SONS · SÉQUENCES · MÉDIAS · CC · EFFETS`), personnalisables.
2. **Ranger** — après le tournage, analyse le projet et trie automatiquement les éléments en vrac dans les bons bins.

---

## Le problème

Après le tournage, ton projet Premiere Pro ressemble à ça :

```
PROJET/
├── Clip_DSCF0042.mp4
├── DJI_0023.mp4
├── Séquence 01
├── musique_fond.mp3
├── logo.png
├── DOSSIER TOURNAGE/
│   ├── DJI_0001.mp4
│   └── GOPR0012.mp4
└── (...)
```

Magic Folder le transforme en ça :

```
PROJET/
├── RUSHS/       ← clips vidéo (+ merged clips, vidéo offline)
├── SÉQUENCES/   ← vraies séquences uniquement
├── AUDIOS/      ← musiques, sons, voix
├── MÉDIAS/      ← images / photos (png, jpg, gif, psd…)
├── MULTICAM/    ← clips multicam
└── EFFETS/      ← titres, caches couleur, calques d'effet, mogrt/aep
```

> **Bonus** : Premiere importe le chutier source quand on copie-colle entre projets — un projet finit avec plusieurs chutiers « RUSHS », « AUDIOS »… Magic Folder les **consolide automatiquement** en un seul par catégorie. C'est sa raison d'être historique.

---

## Installation rapide

### Mac (mode debug)

```bash
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
```

Copie le dossier `extension/` vers :
```
~/Library/Application Support/Adobe/CEP/extensions/com.roro.flattenbins/
```

Redémarre Premiere Pro → **Fenêtre > Extensions > Magic Folder**

> [Guide d'installation complet →](docs/install.md)

---

## Utilisation

### Créer la structure (nouveau projet)

1. Ouvre un projet neuf
2. Clique sur **🪄 Créer la structure** → tes chutiers types sont créés instantanément
3. Pour personnaliser : **Modifier la structure** → coche/décoche, renomme, ajoute ou supprime des chutiers. Le preset est mémorisé.

L'opération est idempotente : relancer ne duplique jamais un chutier déjà présent.

### Ranger (après tournage)

1. **Analyser** — clique sur "🔍 Analyser le projet" pour voir ce qui va être déplacé
2. **Vérifier** — les badges indiquent combien d'éléments vont être triés par catégorie
3. **Trier** — clique sur "▶ Confirmer et trier"

### Options

| Option | Description |
|--------|-------------|
| Sauvegarder avant le tri | Sauvegarde automatique du projet avant de déplacer quoi que ce soit |
| Ignorer les déjà triés | Ne touche que les éléments hors des bins cibles |
| Appliquer les couleurs | Attribue une couleur label par catégorie |
| Préserver mes labels existants | N'écrase pas les labels que tu as posés à la main (activé par défaut) |
| Supprimer les bins vides | Nettoie en plus les autres bins vides (sous-dossiers source résiduels). La consolidation des chutiers en double, elle, est toujours automatique. |

### Paramètres

Clique sur ⚙️ pour personnaliser les noms des 6 bins cibles.

---

## Catégorisation

| Catégorie | Contenu |
|-----------|---------|
| **RUSHS** | clips vidéo (mp4, mov, mxf, avi, r3d, braw, mts…) + merged clips + vidéo offline |
| **SÉQUENCES** | vraies séquences uniquement (`isSequence()`) |
| **AUDIOS** | mp3, wav, aiff, aac, flac, ogg… (+ audio offline) |
| **MÉDIAS** | images / photos importées : png, jpg, gif, tif, psd, ai, eps, svg… |
| **MULTICAM** | clips multicam (`isMulticamClip()`) |
| **EFFETS** | éléments générés par Premiere sans fichier (titres, caches couleur, calques d'effet, barres & ton…) + templates mogrt/aep |

> Les médias **hors-ligne** sont rangés selon leur type (un .mp4 offline → RUSHS) : ils restent signalés hors-ligne par Premiere mais déjà au bon endroit. Plus de chutier « MANQUANTS » depuis la v1.3.0.

---

## Mise à jour

Le panel te notifie automatiquement quand une nouvelle version est disponible.
Voir [CHANGELOG.md](CHANGELOG.md) pour l'historique des versions.

---

## Contribuer / Signaler un bug

Ouvre une [Issue GitHub](https://github.com/Romgaal/FlattenBins/issues) avec :
- Ta version de Premiere Pro
- Le message d'erreur exact (status bar du panel)
- Le type de fichiers concernés

---

## Licence

Usage personnel / équipe. Pas de redistribution commerciale sans accord.
