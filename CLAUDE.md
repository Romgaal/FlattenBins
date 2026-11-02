# CLAUDE.md — Magic Folder (ex-FlattenBins)

> Fichier de mémoire pour IA. Si tu prends le relais sur ce projet, lis ceci en premier.

> **2026-06-22 — Renommé "Magic Folder" (v1.1.0).** Le nom affiché change (manifest BundleName + `<Menu>` + titre panel + emoji 🪄). **L'ID interne `com.roro.flattenbins` est conservé** (sinon : symlink CEP cassé, install à refaire, réglages localStorage perdus). De même les clés localStorage gardent le préfixe `flattenbins_`. Le repo GitHub et le dossier restent `FlattenBins` (le symlink y pointe — ne pas déplacer).

> **2026-11-02 — Dossier déplacé par Romain dans `~/CLAUDE/App Premiere Pro/FlattenBins/`** (hub des outils Premiere, à côté de `Relink/`). Le lien CEP `~/Library/Application Support/Adobe/CEP/extensions/com.roro.flattenbins` a été re-pointé sur `…/App Premiere Pro/FlattenBins/extension` le même jour. Tout nouveau déplacement casse le panneau tant que le lien n'est pas refait (`ln -sfn <dossier>/extension <lien>`).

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

## Pourquoi FlattenBins / Magic Folder a été créé

**La raison d'être historique (NE PAS L'OUBLIER)** : dans Premiere, quand tu copies un élément depuis la timeline d'un **projet A** et que tu le colles dans un **projet B**, Premiere **importe le chutier source d'origine**. Donc si le clip était dans un chutier « rush » dans A, B se retrouve avec **deux** chutiers « rush ». À force de copier-coller entre projets, un projet accumule des doublons de chutiers (« rush », « rush », « audio »…). Le besoin initial : **consolider tout ça en UN seul dossier par catégorie**. → C'est pour ça que la consolidation des doublons est **automatique** au tri (pas besoin de cocher « Supprimer les bins vides »).

Puis c'est allé plus loin : ranger le projet entier (catégoriser tous les éléments en vrac).

RORO a une structure cible :

```
PROJET/
├── RUSHS/       ← clips vidéo (+ merged clips + vidéo offline)
├── SÉQUENCES/   ← vraies séquences uniquement (isSequence)
├── AUDIOS/      ← musiques, sons, voix
├── MÉDIAS/      ← images / photos importées (png, jpg, gif, psd…)
├── MULTICAM/    ← clips multicam (isMulticamClip)
└── EFFETS/      ← titres, caches couleur, calques d'effet, mogrt/aep (synthétiques)
```

Magic Folder fait deux jobs **découplés** :
1. **Créer la structure** (`createBins`) — au démarrage d'un projet vide, crée des chutiers types en un clic. Défaut éditable, idempotent. Crée des chutiers vides aux noms libres — **indépendant** de la taxonomie de tri.
2. **Ranger** (`scanProject` + `executeSort`) — trie l'existant dans **6 catégories** : RUSHS / SEQUENCES / AUDIOS / MEDIAS / MULTICAM / EFFETS (clés internes ASCII, noms affichés accentués). Plus de MANQUANTS depuis v1.3.0 : l'offline est rangé selon son type. Le tri **consolide toujours** les chutiers en double (un seul par catégorie).

Le tri automatise ce rangement en un clic depuis un panel Premiere Pro.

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
| `extension/host/flatten.jsx` | **Cerveau** — ExtendScript (ES3) côté Premiere Pro. Fonctions publiques : `scanProject` (analyse), `executeSort` (tri/déplacement), `createBins` (scaffold structure), `saveProject`. Pas de JSON.parse/stringify natif → parsing manuel par regex. |
| `extension/js/main.js` | **UI Logic** — State machine + logique scaffold (preset éditable, persistance localStorage `magicfolder_scaffold`) + communication CEP↔ExtendScript via CSInterface.js |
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
