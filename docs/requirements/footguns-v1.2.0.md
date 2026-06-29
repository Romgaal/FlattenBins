# Requirements — Magic Folder v1.2.0 : colmatage des 2 footguns destructifs

> Mots exacts de Romain (verbatim, captés avant compaction).

## Footgun 1 — "Supprimer les bins vides" trop agressif

> deleteEmptyBins() dans host/flatten.jsx parcourt tout l'arbre et supprime TOUT bin vide, y compris les chutiers fraîchement créés par le scaffold (MÉDIAS, CC vides) et tout bin vide intentionnel créé par l'utilisateur. Objectif : ne supprimer QUE les bins vides parmi les catégories de tri / qu'on a touchés, jamais les bins utilisateur ni les chutiers scaffold.

## Footgun 2 — "Appliquer les couleurs" écrase les labels existants

> executeSort() applique applyColorLabel() sur chaque item déplacé sans vérifier s'il a déjà un label. Si l'utilisateur code ses clips en couleur (rouge=à refaire), c'est nuké. Objectif : ajouter une option "Préserver mes labels existants" (case à cocher) qui, si activée, n'applique la couleur que sur les items sans label.

## Contraintes

- ExtendScript ES3 (pas de JSON natif, parsing manuel par regex — voir parseSimpleJson existant)
- Édition en place dans /Users/romgal/FlattenBins/extension/
- Non-breaking : garder ID interne com.roro.flattenbins + clés localStorage flattenbins_
- Bumper la version (manifest ×2 + main.js + version.json), actuellement 1.1.0 → 1.2.0
- Mettre à jour CHANGELOG
- Vérif possible ici : node --check, xmllint, wiring grep, Chrome headless iframe 260px
- Test runtime Premiere Pro = à la charge de Romain (je ne peux pas lancer PP)
