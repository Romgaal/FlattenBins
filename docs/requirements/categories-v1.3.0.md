# Requirements — Magic Folder v1.3.0 : re-architecture catégorisation (5 → 7 catégories)

> Mots de Romain (verbatim), captés avant compaction.

## Bug rapporté

> il y a des bugs quand je fais « Analyser et trier » : alors que j'ai coché absolument tous les rangements, j'ai des titres, des sous-titres, des calques de couleurs, des caches couleurs, des effets, ou des choses comme ça, qui se retrouvent dans « Séquences » alors qu'ils devraient être dans « Effets ». Enfin, il faudrait avoir un chutier média aussi dans la structure ; et dans « Médias », c'est justement tous les PNG, JPEG, etc. qu'on va pouvoir retrouver, ou les GIF par exemple. Dans les audios, on trouve tous les audios, ça c'est OK. Dans les rushs, que les rushs, et dans les séquences uniquement les séquences : là, pour le moment, ce n'est pas le cas. Il y a des problèmes entre « Séquences » et « Effets », et il manque le média.

## Précision multicam

> Multicam vers dossier multicam

## Décodage

- **SÉQUENCES** = uniquement les vraies séquences (`isSequence()` mais PAS multicam/merged).
- **MULTICAM** = nouveau chutier pour les clips multicam (`isMulticamClip()`).
- **EFFETS** = titres, sous-titres, caches couleur, calques d'effet, effets — tout ce que Premiere génère SANS fichier (mediaPath vide, pas de séquence).
- **MÉDIAS** = nouveau chutier : images/photos importées (PNG, JPEG, GIF, TIF, PSD, AI, SVG…).
- **AUDIOS** = OK déjà.
- **RUSHS** = uniquement les clips vidéo.
- **MANQUANTS** = offline.

## Décisions prises / par défaut

- `isMergedClip()` → RUSHS (clip synchronisé = footage utilisable). [à confirmer]
- MOGRT / AEP → EFFETS (templates/effets). PSD / AI / SVG → MÉDIAS. [par défaut]
- Multicam → MULTICAM (confirmé par Romain).

## Contraintes

- ExtendScript ES3, parsing regex manuel.
- Non-breaking : ID com.roro.flattenbins, clés localStorage flattenbins_ + magicfolder_scaffold conservés.
- Clés internes ASCII (MEDIAS, SEQUENCES, MULTICAM) ; noms affichés accentués (MÉDIAS, SÉQUENCES).
- Test runtime Premiere = à la charge de Romain (catégorisation réelle, isMulticamClip non testable ici).
- Note risque : `getColorLabel()` renvoie 0-15 (0 peut = Violet, pas "pas de label"). Hors scope ici (footgun 2 déjà livré), à surveiller.
