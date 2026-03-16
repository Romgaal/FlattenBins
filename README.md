# FlattenBins

> Panel Premiere Pro pour ranger automatiquement les bins de ton projet en un clic.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Premiere Pro](https://img.shields.io/badge/Premiere%20Pro-2023--2025-9999FF)
![Platform](https://img.shields.io/badge/platform-Mac%20%7C%20Windows-lightgrey)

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

FlattenBins le transforme en ça :

```
PROJET/
├── RUSHS/       ← tous les clips caméra
├── SEQUENCES/   ← tes séquences de montage
├── AUDIOS/      ← musiques et sons
├── EFFETS/      ← images, logos, MOGRT
└── MANQUANTS/   ← médias hors-ligne à retrouver
```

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

Redémarre Premiere Pro → **Fenêtre > Extensions > Flatten Bins**

> [Guide d'installation complet →](docs/install.md)

---

## Utilisation

1. **Analyser** — clique sur "🔍 Analyser le projet" pour voir ce qui va être déplacé
2. **Vérifier** — les badges indiquent combien d'éléments vont être triés par catégorie
3. **Trier** — clique sur "▶ Confirmer et trier"

### Options

| Option | Description |
|--------|-------------|
| Sauvegarder avant le tri | Sauvegarde automatique du projet avant de déplacer quoi que ce soit |
| Ignorer les déjà triés | Ne touche que les éléments hors des bins cibles |
| Appliquer les couleurs | Attribue une couleur label par catégorie |
| Supprimer les bins vides | Nettoie les bins vides après le tri |

### Paramètres

Clique sur ⚙️ pour personnaliser les noms des 5 bins cibles.

---

## Catégorisation

| Catégorie | Types de fichiers |
|-----------|-------------------|
| **RUSHS** | mp4, mov, mxf, avi, r3d, braw, mts, m2ts... |
| **SEQUENCES** | Séquences Premiere Pro (ProjectItemType = sequence) |
| **AUDIOS** | mp3, wav, aiff, aac, flac, ogg... |
| **EFFETS** | png, jpg, psd, ai, eps, mogrt, gif, tiff... |
| **MANQUANTS** | Médias hors-ligne (lien cassé) |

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
