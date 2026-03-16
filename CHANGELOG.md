# Changelog — FlattenBins

Toutes les versions notables de FlattenBins sont documentées ici.
Format : [version] — date | description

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
