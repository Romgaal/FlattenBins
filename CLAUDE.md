# CLAUDE.md — FlattenBins

> Fichier de mémoire pour IA. Si tu prends le relais sur ce projet, lis ceci en premier.

---

## Qui est RORO ?

RORO est un créateur de contenu français spécialisé dans les défis en rue et les challenges RPG.
Il produit ses vidéos seul, sur Premiere Pro, avec un flux de travail très dense :
- Tournage avec plusieurs caméras (Sony, DJI, GoPro)
- Montage Premiere Pro avec un projet par vidéo
- Post-prod After Effects pour les effets HUD RPG
- Export final via Remotion (React) pour les overlays animés

**Son stack principal :** After Effects (ExtendScript) + Premiere Pro (CEP panels + scripts) + Remotion (React/TypeScript)

---

## Pourquoi FlattenBins a été créé

Problème concret : après le tournage, le projet Premiere Pro contient des dizaines de fichiers en vrac dans des sous-bins imbriqués. RORO a une structure cible toujours identique :

```
PROJET/
├── RUSHS/       ← tous les clips caméra bruts
├── SEQUENCES/   ← les séquences de montage
├── AUDIOS/      ← musiques, sons, voix
├── EFFETS/      ← images fixes, PSD, MOGRT, logos
└── MANQUANTS/   ← médias hors-ligne / liens cassés
```

FlattenBins automatise ce rangement en un clic depuis un panel Premiere Pro.

**Ce projet est un side-project** — il est né d'un besoin pratique mais ne fait pas partie du core de l'activité.
Le cœur du travail de RORO (et de son développement technique) reste :
1. Les scripts After Effects (ExtendScript) — HUD RPG, animations
2. Les scripts / panels Premiere Pro — automatisation workflow
3. Remotion (React) — overlays vidéo animés
4. Le VPS et les automatisations N8N

---

## Architecture technique

### Type de projet
Extension Adobe CEP (Common Extensibility Platform) pour Premiere Pro.
CEP = panel HTML/CSS/JS embarqué dans l'application Adobe, communiquant avec ExtendScript via `evalScript()`.

### Fichiers clés

| Fichier | Rôle |
|---------|------|
| `extension/host/flatten.jsx` | **Cerveau** — ExtendScript (ES3) côté Premiere Pro. Parcourt le projet, catégorise, déplace, sauvegarde. Pas de JSON.parse/stringify natif → tout est fait manuellement. |
| `extension/js/main.js` | **UI Logic** — State machine + communication CEP↔ExtendScript via CSInterface.js |
| `extension/index.html` | Structure HTML du panel — deux vues (main + settings) |
| `extension/css/style.css` | Thème sombre Premiere Pro |
| `extension/CSXS/manifest.xml` | Manifest de l'extension Adobe |
| `version.json` | Fichier de version lu par le panel pour les notifs de MAJ |

### Contraintes ExtendScript importantes
- **Pas de JSON.parse / JSON.stringify** natif en ExtendScript (ES3)
- Passage de paramètres : JSON buildé manuellement en JS, parsé manuellement en JSX via regex
- **Pas de `for...in`** fiable sur les objets PP
- `ProjectItemType` : BIN=2, ROOT=4, CLIP=1 (avec fallback guards)
- Comparaison bins : `parent === bin` (référence) d'abord, `nodeId` en fallback
- `getMediaPath()` retourne `""` pour les médias hors-ligne → extension déduite de `item.name`

### State machine UI
```
NO_PROJECT → IDLE → ANALYZING → READY → SAVING → SORTING → DONE
                                   ↓                           ↓
                                 ERROR                       IDLE
```

### Logique de catégorisation (flatten.jsx)
1. Si `mediaPath === ""` et pas d'extension dans le nom → SEQUENCES
2. Si `mediaPath === ""` et extension dans le nom → MANQUANTS (offline)
3. Extensions audio (mp3, wav, aiff...) → AUDIOS
4. Extensions image/graphique (png, jpg, psd, ai, mogrt...) → EFFETS
5. Fallback `hasVideo()` → RUSHS / `hasAudio()` → AUDIOS
6. Non classé → reste en place

---

## Système de mise à jour

Le panel vérifie au démarrage :
```
https://raw.githubusercontent.com/Romgaal/FlattenBins/main/version.json
```

Si la version distante > version locale → affiche un badge ⬆️ dans le header.
Pour publier une mise à jour :
1. Modifier les fichiers dans `extension/`
2. Bumper la version dans `manifest.xml` ET `version.json`
3. Commit + push → la notif apparaît automatiquement dans tous les panels actifs
4. (Optionnel) Créer une Release GitHub pour distribuer un ZXP signé

---

## Ce qui n'est PAS dans ce repo

- Les scripts After Effects HUD (→ `/Users/romgal/after-effects-mcp/build/scripts/`)
- Les compositions Remotion (→ `/Users/romgal/Remotion/`)
- Les automations N8N (→ VPS)

---

## Roadmap connue

Voir CHANGELOG.md section "À venir".
Priorité 1 si reprise : **undo/snapshot avant tri** (l'opération est destructive, pas d'annulation native PP).

---

## Contact

GitHub : [@Romgaal](https://github.com/Romgaal)
