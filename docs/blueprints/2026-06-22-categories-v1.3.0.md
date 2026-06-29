# Magic Folder v1.3.0 — Catégorisation 5 → 7 catégories — Blueprint

**Objectif** : Séparer les éléments synthétiques (titres/caches/calques → EFFETS) des vraies séquences, ajouter un chutier MÉDIAS (images) et un chutier MULTICAM (clips multicam).

**Approche choisie** : Détection par l'API native (`isMulticamClip` / `isMergedClip` / `isSequence`, vérifiées dans le guide Adobe) en tête de `categorizeItem`, puis routage par extension avec une liste EFFECT_EXTS séparée pour mogrt/aep. Plumbing étendu de 5 → 7 clés partout.

**Approches rejetées** :
- *Heuristique sur le nom du chutier parent* (ex: déjà dans un bin "Effets") — fragile, dépend de l'état, casse au 2ᵉ tri.
- *Matching contre `app.project.sequences`* — fiable pour les séquences mais ne distingue pas multicam/merged et le mapping Sequence→ProjectItem est instable selon les versions. `isMulticamClip()` est direct et documenté.

**Fichiers impactés** :
1. `extension/host/flatten.jsx` — ext lists, couleurs, parseBinNames, categorizeItem, scanProject, executeSort
2. `extension/js/main.js` — settings (×2), loadSettings, applySettingsToUI, readSettingsFromUI, buildOptsJson, CATEGORIES, version
3. `extension/index.html` — 2 cat-rows + 2 setting-rows
4. `extension/CSXS/manifest.xml` — version ×2 + hauteur
5. `version.json` + `CHANGELOG.md`

**Taxonomie & couleurs** :

| Clé interne | Nom affiché | Couleur (index) | Détection |
|---|---|---|---|
| RUSHS | RUSHS | Mango 8 | ext vidéo / hasVideo / merged clip |
| SEQUENCES | SÉQUENCES | Cerulean 5 | isSequence (hors multicam/merged) |
| AUDIOS | AUDIOS | Forest 6 | ext audio / hasAudio |
| MEDIAS | MÉDIAS | Lavender 4 | ext image |
| MULTICAM | MULTICAM | Iris 1 | isMulticamClip |
| EFFETS | EFFETS | Caribbean 2 | mogrt/aep OU synthétique (mediaPath vide, pas séquence, pas d'ext média) |
| MANQUANTS | MANQUANTS | Rose 7 | mediaPath vide + nom a une ext média |

**Estimation** : 18 étapes.

---

## Étape 1 : flatten.jsx — Refondre les listes d'extensions

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

Remplacer (lignes ~21-31) :

```javascript
var VIDEO_EXTS = [
    "mp4","mov","avi","mxf","r3d","braw","m4v","mkv","mts","m2ts",
    "mpg","mpeg","wmv","3gp","dng","hevc"
];
var AUDIO_EXTS = [
    "mp3","wav","aiff","aif","aac","m4a","flac","ogg","wma","caf","ac3","opus"
];
var IMAGE_EXTS = [
    "jpg","jpeg","png","gif","tif","tiff","bmp","psd","ai","eps","svg","pdf",
    "mogrt","aep","exr","dpx","hdr","cr2","cr3","arw","nef","orf","raf"
];
```

Par :

```javascript
var VIDEO_EXTS = [
    "mp4","mov","avi","mxf","r3d","braw","m4v","mkv","mts","m2ts",
    "mpg","mpeg","wmv","3gp","dng","hevc"
];
var AUDIO_EXTS = [
    "mp3","wav","aiff","aif","aac","m4a","flac","ogg","wma","caf","ac3","opus"
];
// Imported still images / graphics → MEDIAS
var IMAGE_EXTS = [
    "jpg","jpeg","png","gif","tif","tiff","bmp","webp","heic","psd","ai","eps",
    "svg","pdf","exr","dpx","hdr","cr2","cr3","arw","nef","orf","raf"
];
// Imported effect / template files → EFFETS
var EFFECT_EXTS = [
    "mogrt","aep","prfpset"
];
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 2 : flatten.jsx — Couleurs (ajouter MEDIAS/MULTICAM, réassigner EFFETS)

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

Remplacer (lignes ~36-40) :

```javascript
var COLOR_RUSHS     = 8;  // Mango
var COLOR_SEQUENCES = 5;  // Cerulean
var COLOR_AUDIOS    = 6;  // Forest
var COLOR_EFFETS    = 4;  // Lavender
var COLOR_MANQUANTS = 7;  // Rose
```

Par :

```javascript
var COLOR_RUSHS     = 8;  // Mango
var COLOR_SEQUENCES = 5;  // Cerulean
var COLOR_AUDIOS    = 6;  // Forest
var COLOR_MEDIAS    = 4;  // Lavender
var COLOR_MULTICAM  = 1;  // Iris
var COLOR_EFFETS    = 2;  // Caribbean
var COLOR_MANQUANTS = 7;  // Rose
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 3 : flatten.jsx — parseBinNames (ajouter MEDIAS/MULTICAM)

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

Remplacer (lignes ~168-186) :

```javascript
    var defaults = {
        RUSHS:     "RUSHS",
        SEQUENCES: "SEQUENCES",
        AUDIOS:    "AUDIOS",
        EFFETS:    "EFFETS",
        MANQUANTS: "MANQUANTS"
    };
    if (!jsonStr) { return defaults; }
    var re = /"binNames"\s*:\s*\{([^}]*)\}/;
    var m  = re.exec(jsonStr);
    if (!m) { return defaults; }
    var inner  = "{" + m[1] + "}";
    var parsed = parseSimpleJson(inner);
    if (parsed["RUSHS"]     && parsed["RUSHS"].length     > 0) { defaults["RUSHS"]     = parsed["RUSHS"];     }
    if (parsed["SEQUENCES"] && parsed["SEQUENCES"].length > 0) { defaults["SEQUENCES"] = parsed["SEQUENCES"]; }
    if (parsed["AUDIOS"]    && parsed["AUDIOS"].length    > 0) { defaults["AUDIOS"]    = parsed["AUDIOS"];    }
    if (parsed["EFFETS"]    && parsed["EFFETS"].length    > 0) { defaults["EFFETS"]    = parsed["EFFETS"];    }
    if (parsed["MANQUANTS"] && parsed["MANQUANTS"].length > 0) { defaults["MANQUANTS"] = parsed["MANQUANTS"]; }
    return defaults;
```

Par :

```javascript
    var defaults = {
        RUSHS:     "RUSHS",
        SEQUENCES: "SEQUENCES",
        AUDIOS:    "AUDIOS",
        MEDIAS:    "MEDIAS",
        MULTICAM:  "MULTICAM",
        EFFETS:    "EFFETS",
        MANQUANTS: "MANQUANTS"
    };
    if (!jsonStr) { return defaults; }
    var re = /"binNames"\s*:\s*\{([^}]*)\}/;
    var m  = re.exec(jsonStr);
    if (!m) { return defaults; }
    var inner  = "{" + m[1] + "}";
    var parsed = parseSimpleJson(inner);
    if (parsed["RUSHS"]     && parsed["RUSHS"].length     > 0) { defaults["RUSHS"]     = parsed["RUSHS"];     }
    if (parsed["SEQUENCES"] && parsed["SEQUENCES"].length > 0) { defaults["SEQUENCES"] = parsed["SEQUENCES"]; }
    if (parsed["AUDIOS"]    && parsed["AUDIOS"].length    > 0) { defaults["AUDIOS"]    = parsed["AUDIOS"];    }
    if (parsed["MEDIAS"]    && parsed["MEDIAS"].length    > 0) { defaults["MEDIAS"]    = parsed["MEDIAS"];    }
    if (parsed["MULTICAM"]  && parsed["MULTICAM"].length  > 0) { defaults["MULTICAM"]  = parsed["MULTICAM"];  }
    if (parsed["EFFETS"]    && parsed["EFFETS"].length    > 0) { defaults["EFFETS"]    = parsed["EFFETS"];    }
    if (parsed["MANQUANTS"] && parsed["MANQUANTS"].length > 0) { defaults["MANQUANTS"] = parsed["MANQUANTS"]; }
    return defaults;
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 4 : flatten.jsx — Réécrire categorizeItem (le cœur)

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

Remplacer (lignes ~245-273) :

```javascript
/**
 * Return the category key for a ProjectItem, or null if it's a bin/root.
 * Categories: "RUSHS" | "SEQUENCES" | "AUDIOS" | "EFFETS" | "MANQUANTS"
 */
function categorizeItem(item) {
    if (item.type === T_BIN || item.type === T_ROOT) { return null; }

    var mediaPath = "";
    try { mediaPath = item.getMediaPath(); } catch (e) { mediaPath = ""; }

    // When path is empty, classify from item.name (offline or sequence)
    if (mediaPath === "") {
        var nameExt = getExtension(item.name || "");
        if (nameExt === "") { return "SEQUENCES"; }   // no extension → internal sequence
        return "MANQUANTS";                            // has extension but no path → offline
    }

    // Has a path → classify by extension
    var ext = getExtension(mediaPath);
    if (inArray(ext, AUDIO_EXTS)) { return "AUDIOS"; }
    if (inArray(ext, VIDEO_EXTS)) { return "RUSHS";  }
    if (inArray(ext, IMAGE_EXTS)) { return "EFFETS"; }

    // Fallback: Premiere media type flags
    try { if (item.hasVideo()) { return "RUSHS";  } } catch (e) {}
    try { if (item.hasAudio()) { return "AUDIOS"; } } catch (e) {}

    return "EFFETS";
}
```

Par :

```javascript
/**
 * Return the category key for a ProjectItem, or null if it's a bin/root.
 * Categories: "RUSHS" | "SEQUENCES" | "AUDIOS" | "MEDIAS" | "MULTICAM"
 *             | "EFFETS" | "MANQUANTS"
 */
function categorizeItem(item) {
    if (item.type === T_BIN || item.type === T_ROOT) { return null; }

    // Sequence-family detection. isSequence() is true for sequences, multicam
    // AND merged clips — so test the more specific ones first.
    try { if (item.isMulticamClip()) { return "MULTICAM"; } } catch (e) {}
    try { if (item.isMergedClip())   { return "RUSHS";    } } catch (e) {}
    try { if (item.isSequence())     { return "SEQUENCES"; } } catch (e) {}

    var mediaPath = "";
    try { mediaPath = item.getMediaPath(); } catch (e) { mediaPath = ""; }

    if (mediaPath === "") {
        // No file on disk and not a sequence-family item:
        //   name has a known media extension → offline media (was a real file)
        //   otherwise → synthetic Premiere item (title, color matte,
        //   adjustment layer, bars & tone, black/transparent video…)
        var nameExt = getExtension(item.name || "");
        if (nameExt !== "" &&
            (inArray(nameExt, AUDIO_EXTS) ||
             inArray(nameExt, VIDEO_EXTS) ||
             inArray(nameExt, IMAGE_EXTS))) {
            return "MANQUANTS";
        }
        return "EFFETS";
    }

    // Has a real path → classify by extension
    var ext = getExtension(mediaPath);
    if (inArray(ext, AUDIO_EXTS))  { return "AUDIOS"; }
    if (inArray(ext, VIDEO_EXTS))  { return "RUSHS";  }
    if (inArray(ext, EFFECT_EXTS)) { return "EFFETS"; }
    if (inArray(ext, IMAGE_EXTS))  { return "MEDIAS"; }

    // Fallback: Premiere media type flags
    try { if (item.hasVideo()) { return "RUSHS";  } } catch (e) {}
    try { if (item.hasAudio()) { return "AUDIOS"; } } catch (e) {}

    return "MEDIAS";
}
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 5 : flatten.jsx — scanProject : objets counts + JSON de sortie

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

5a — Remplacer (lignes ~407-408) :

```javascript
    var counts     = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
    var toSortCnts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
```

Par :

```javascript
    var counts     = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0, MANQUANTS: 0 };
    var toSortCnts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0, MANQUANTS: 0 };
```

5b — Remplacer le bloc JSON counts + toSortCounts (lignes ~439-452) :

```javascript
    out += '"counts":{';
    out += '"RUSHS":'     + counts.RUSHS     + ',';
    out += '"SEQUENCES":' + counts.SEQUENCES + ',';
    out += '"AUDIOS":'    + counts.AUDIOS    + ',';
    out += '"EFFETS":'    + counts.EFFETS    + ',';
    out += '"MANQUANTS":' + counts.MANQUANTS;
    out += '},';
    out += '"toSortCounts":{';
    out += '"RUSHS":'     + toSortCnts.RUSHS     + ',';
    out += '"SEQUENCES":' + toSortCnts.SEQUENCES + ',';
    out += '"AUDIOS":'    + toSortCnts.AUDIOS    + ',';
    out += '"EFFETS":'    + toSortCnts.EFFETS    + ',';
    out += '"MANQUANTS":' + toSortCnts.MANQUANTS;
    out += '}';
```

Par :

```javascript
    out += '"counts":{';
    out += '"RUSHS":'     + counts.RUSHS     + ',';
    out += '"SEQUENCES":' + counts.SEQUENCES + ',';
    out += '"AUDIOS":'    + counts.AUDIOS    + ',';
    out += '"MEDIAS":'    + counts.MEDIAS    + ',';
    out += '"MULTICAM":'  + counts.MULTICAM  + ',';
    out += '"EFFETS":'    + counts.EFFETS    + ',';
    out += '"MANQUANTS":' + counts.MANQUANTS;
    out += '},';
    out += '"toSortCounts":{';
    out += '"RUSHS":'     + toSortCnts.RUSHS     + ',';
    out += '"SEQUENCES":' + toSortCnts.SEQUENCES + ',';
    out += '"AUDIOS":'    + toSortCnts.AUDIOS    + ',';
    out += '"MEDIAS":'    + toSortCnts.MEDIAS    + ',';
    out += '"MULTICAM":'  + toSortCnts.MULTICAM  + ',';
    out += '"EFFETS":'    + toSortCnts.EFFETS    + ',';
    out += '"MANQUANTS":' + toSortCnts.MANQUANTS;
    out += '}';
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 6 : flatten.jsx — executeSort : catKeys + resultCounts

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

Remplacer (lignes ~492-502) :

```javascript
    var catKeys    = ["RUSHS", "SEQUENCES", "AUDIOS", "EFFETS", "MANQUANTS"];
    for (var c = 0; c < catKeys.length; c++) {
        var key = catKeys[c];
        if (includeCategories && !inArray(key, includeCategories)) { continue; }
        var bin = getOrCreateBin(app.project, binNames[key]);
        if (bin) { targetBins[key] = bin; }
    }

    var resultCounts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
```

Par :

```javascript
    var catKeys    = ["RUSHS", "SEQUENCES", "AUDIOS", "MEDIAS", "MULTICAM", "EFFETS", "MANQUANTS"];
    for (var c = 0; c < catKeys.length; c++) {
        var key = catKeys[c];
        if (includeCategories && !inArray(key, includeCategories)) { continue; }
        var bin = getOrCreateBin(app.project, binNames[key]);
        if (bin) { targetBins[key] = bin; }
    }

    var resultCounts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0, MANQUANTS: 0 };
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 7 : flatten.jsx — executeSort : couleur item + couleur bins cibles

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

7a — Remplacer le bloc couleur item (lignes ~525-532) :

```javascript
        if (colorLabels && shouldApplyColor(item, preserveLabels)) {
            if (cat === "RUSHS")     { applyColorLabel(item, COLOR_RUSHS);     }
            if (cat === "SEQUENCES") { applyColorLabel(item, COLOR_SEQUENCES); }
            if (cat === "AUDIOS")    { applyColorLabel(item, COLOR_AUDIOS);    }
            if (cat === "EFFETS")    { applyColorLabel(item, COLOR_EFFETS);    }
            if (cat === "MANQUANTS") { applyColorLabel(item, COLOR_MANQUANTS); }
        }
```

Par :

```javascript
        if (colorLabels && shouldApplyColor(item, preserveLabels)) {
            if (cat === "RUSHS")     { applyColorLabel(item, COLOR_RUSHS);     }
            if (cat === "SEQUENCES") { applyColorLabel(item, COLOR_SEQUENCES); }
            if (cat === "AUDIOS")    { applyColorLabel(item, COLOR_AUDIOS);    }
            if (cat === "MEDIAS")    { applyColorLabel(item, COLOR_MEDIAS);    }
            if (cat === "MULTICAM")  { applyColorLabel(item, COLOR_MULTICAM);  }
            if (cat === "EFFETS")    { applyColorLabel(item, COLOR_EFFETS);    }
            if (cat === "MANQUANTS") { applyColorLabel(item, COLOR_MANQUANTS); }
        }
```

7b — Remplacer le bloc couleur des bins cibles (lignes ~535-542) :

```javascript
    if (colorLabels) {
        if (targetBins["RUSHS"]     && shouldApplyColor(targetBins["RUSHS"],     preserveLabels)) { applyColorLabel(targetBins["RUSHS"],     COLOR_RUSHS);     }
        if (targetBins["SEQUENCES"] && shouldApplyColor(targetBins["SEQUENCES"], preserveLabels)) { applyColorLabel(targetBins["SEQUENCES"], COLOR_SEQUENCES); }
        if (targetBins["AUDIOS"]    && shouldApplyColor(targetBins["AUDIOS"],    preserveLabels)) { applyColorLabel(targetBins["AUDIOS"],    COLOR_AUDIOS);    }
        if (targetBins["EFFETS"]    && shouldApplyColor(targetBins["EFFETS"],    preserveLabels)) { applyColorLabel(targetBins["EFFETS"],    COLOR_EFFETS);    }
        if (targetBins["MANQUANTS"] && shouldApplyColor(targetBins["MANQUANTS"], preserveLabels)) { applyColorLabel(targetBins["MANQUANTS"], COLOR_MANQUANTS); }
    }
```

Par :

```javascript
    if (colorLabels) {
        if (targetBins["RUSHS"]     && shouldApplyColor(targetBins["RUSHS"],     preserveLabels)) { applyColorLabel(targetBins["RUSHS"],     COLOR_RUSHS);     }
        if (targetBins["SEQUENCES"] && shouldApplyColor(targetBins["SEQUENCES"], preserveLabels)) { applyColorLabel(targetBins["SEQUENCES"], COLOR_SEQUENCES); }
        if (targetBins["AUDIOS"]    && shouldApplyColor(targetBins["AUDIOS"],    preserveLabels)) { applyColorLabel(targetBins["AUDIOS"],    COLOR_AUDIOS);    }
        if (targetBins["MEDIAS"]    && shouldApplyColor(targetBins["MEDIAS"],    preserveLabels)) { applyColorLabel(targetBins["MEDIAS"],    COLOR_MEDIAS);    }
        if (targetBins["MULTICAM"]  && shouldApplyColor(targetBins["MULTICAM"],  preserveLabels)) { applyColorLabel(targetBins["MULTICAM"],  COLOR_MULTICAM);  }
        if (targetBins["EFFETS"]    && shouldApplyColor(targetBins["EFFETS"],    preserveLabels)) { applyColorLabel(targetBins["EFFETS"],    COLOR_EFFETS);    }
        if (targetBins["MANQUANTS"] && shouldApplyColor(targetBins["MANQUANTS"], preserveLabels)) { applyColorLabel(targetBins["MANQUANTS"], COLOR_MANQUANTS); }
    }
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo OK && rm /tmp/fc.js`
**Résultat attendu** : `OK`

---

## Étape 8 : flatten.jsx — executeSort : protectedNames bnKeys + JSON de sortie

**Fichier** : `extension/host/flatten.jsx` · **Action** : Modifier

8a — Remplacer (ligne ~549) :

```javascript
        var bnKeys = ["RUSHS", "SEQUENCES", "AUDIOS", "EFFETS", "MANQUANTS"];
```

Par :

```javascript
        var bnKeys = ["RUSHS", "SEQUENCES", "AUDIOS", "MEDIAS", "MULTICAM", "EFFETS", "MANQUANTS"];
```

8b — Remplacer le bloc JSON resultCounts de sortie (lignes ~566-572) :

```javascript
    out += '"counts":{';
    out += '"RUSHS":'     + resultCounts.RUSHS     + ',';
    out += '"SEQUENCES":' + resultCounts.SEQUENCES + ',';
    out += '"AUDIOS":'    + resultCounts.AUDIOS    + ',';
    out += '"EFFETS":'    + resultCounts.EFFETS    + ',';
    out += '"MANQUANTS":' + resultCounts.MANQUANTS;
    out += '},';
```

Par :

```javascript
    out += '"counts":{';
    out += '"RUSHS":'     + resultCounts.RUSHS     + ',';
    out += '"SEQUENCES":' + resultCounts.SEQUENCES + ',';
    out += '"AUDIOS":'    + resultCounts.AUDIOS    + ',';
    out += '"MEDIAS":'    + resultCounts.MEDIAS    + ',';
    out += '"MULTICAM":'  + resultCounts.MULTICAM  + ',';
    out += '"EFFETS":'    + resultCounts.EFFETS    + ',';
    out += '"MANQUANTS":' + resultCounts.MANQUANTS;
    out += '},';
```

**Vérification** : `cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo "FLATTEN OK" && rm /tmp/fc.js`
**Résultat attendu** : `FLATTEN OK`

---

## Étape 9 : main.js — version + binNames dans DEFAULT_SETTINGS et settings

**Fichier** : `extension/js/main.js` · **Action** : Modifier

9a — Version (~ligne 13) : `var CURRENT_VERSION = '1.2.0';` → `var CURRENT_VERSION = '1.3.0';`

9b — `DEFAULT_SETTINGS.binNames` (~lignes 25-31) :

```javascript
    binNames: {
        RUSHS:     "RUSHS",
        SEQUENCES: "SEQUENCES",
        AUDIOS:    "AUDIOS",
        EFFETS:    "EFFETS",
        MANQUANTS: "MANQUANTS"
    },
    colorLabels:    true,
```

→ (première occurrence, DEFAULT_SETTINGS)

```javascript
    binNames: {
        RUSHS:     "RUSHS",
        SEQUENCES: "SÉQUENCES",
        AUDIOS:    "AUDIOS",
        MEDIAS:    "MÉDIAS",
        MULTICAM:  "MULTICAM",
        EFFETS:    "EFFETS",
        MANQUANTS: "MANQUANTS"
    },
    colorLabels:    true,
```

9c — `settings.binNames` (deuxième occurrence, texte identique au 9b avant) : appliquer le MÊME remplacement.

**Vérification** : `node --check extension/js/main.js && echo OK && grep -c '"MÉDIAS"' extension/js/main.js`
**Résultat attendu** : `OK` puis `2`

---

## Étape 10 : main.js — loadSettings (binNames MEDIAS/MULTICAM)

**Fichier** : `extension/js/main.js` · **Action** : Modifier (~lignes 187-191)

Remplacer :

```javascript
            if (parsed.binNames.RUSHS)     { settings.binNames.RUSHS     = parsed.binNames.RUSHS;     }
            if (parsed.binNames.SEQUENCES) { settings.binNames.SEQUENCES = parsed.binNames.SEQUENCES; }
            if (parsed.binNames.AUDIOS)    { settings.binNames.AUDIOS    = parsed.binNames.AUDIOS;    }
            if (parsed.binNames.EFFETS)    { settings.binNames.EFFETS    = parsed.binNames.EFFETS;    }
            if (parsed.binNames.MANQUANTS) { settings.binNames.MANQUANTS = parsed.binNames.MANQUANTS; }
```

Par :

```javascript
            if (parsed.binNames.RUSHS)     { settings.binNames.RUSHS     = parsed.binNames.RUSHS;     }
            if (parsed.binNames.SEQUENCES) { settings.binNames.SEQUENCES = parsed.binNames.SEQUENCES; }
            if (parsed.binNames.AUDIOS)    { settings.binNames.AUDIOS    = parsed.binNames.AUDIOS;    }
            if (parsed.binNames.MEDIAS)    { settings.binNames.MEDIAS    = parsed.binNames.MEDIAS;    }
            if (parsed.binNames.MULTICAM)  { settings.binNames.MULTICAM  = parsed.binNames.MULTICAM;  }
            if (parsed.binNames.EFFETS)    { settings.binNames.EFFETS    = parsed.binNames.EFFETS;    }
            if (parsed.binNames.MANQUANTS) { settings.binNames.MANQUANTS = parsed.binNames.MANQUANTS; }
```

**Vérification** : `node --check extension/js/main.js && echo OK`
**Résultat attendu** : `OK`

---

## Étape 11 : main.js — applySettingsToUI (inputs set-medias/set-multicam)

**Fichier** : `extension/js/main.js` · **Action** : Modifier (~lignes 227-231)

Remplacer :

```javascript
    document.getElementById('set-rushs').value     = s.binNames.RUSHS     || 'RUSHS';
    document.getElementById('set-sequences').value = s.binNames.SEQUENCES || 'SEQUENCES';
    document.getElementById('set-audios').value    = s.binNames.AUDIOS    || 'AUDIOS';
    document.getElementById('set-effets').value    = s.binNames.EFFETS    || 'EFFETS';
    document.getElementById('set-manquants').value = s.binNames.MANQUANTS || 'MANQUANTS';
```

Par :

```javascript
    document.getElementById('set-rushs').value     = s.binNames.RUSHS     || 'RUSHS';
    document.getElementById('set-sequences').value = s.binNames.SEQUENCES || 'SÉQUENCES';
    document.getElementById('set-audios').value    = s.binNames.AUDIOS    || 'AUDIOS';
    document.getElementById('set-medias').value    = s.binNames.MEDIAS    || 'MÉDIAS';
    document.getElementById('set-multicam').value  = s.binNames.MULTICAM  || 'MULTICAM';
    document.getElementById('set-effets').value    = s.binNames.EFFETS    || 'EFFETS';
    document.getElementById('set-manquants').value = s.binNames.MANQUANTS || 'MANQUANTS';
```

**Vérification** : `node --check extension/js/main.js && echo OK`
**Résultat attendu** : `OK`

---

## Étape 12 : main.js — readSettingsFromUI (lire set-medias/set-multicam)

**Fichier** : `extension/js/main.js` · **Action** : Modifier (~lignes 246-256)

Remplacer :

```javascript
    var rVal = document.getElementById('set-rushs').value.trim();
    var sVal = document.getElementById('set-sequences').value.trim();
    var aVal = document.getElementById('set-audios').value.trim();
    var eVal = document.getElementById('set-effets').value.trim();
    var mVal = document.getElementById('set-manquants').value.trim();

    settings.binNames.RUSHS     = rVal || DEFAULT_SETTINGS.binNames.RUSHS;
    settings.binNames.SEQUENCES = sVal || DEFAULT_SETTINGS.binNames.SEQUENCES;
    settings.binNames.AUDIOS    = aVal || DEFAULT_SETTINGS.binNames.AUDIOS;
    settings.binNames.EFFETS    = eVal || DEFAULT_SETTINGS.binNames.EFFETS;
    settings.binNames.MANQUANTS = mVal || DEFAULT_SETTINGS.binNames.MANQUANTS;
```

Par :

```javascript
    var rVal  = document.getElementById('set-rushs').value.trim();
    var sVal  = document.getElementById('set-sequences').value.trim();
    var aVal  = document.getElementById('set-audios').value.trim();
    var mdVal = document.getElementById('set-medias').value.trim();
    var mcVal = document.getElementById('set-multicam').value.trim();
    var eVal  = document.getElementById('set-effets').value.trim();
    var mVal  = document.getElementById('set-manquants').value.trim();

    settings.binNames.RUSHS     = rVal  || DEFAULT_SETTINGS.binNames.RUSHS;
    settings.binNames.SEQUENCES = sVal  || DEFAULT_SETTINGS.binNames.SEQUENCES;
    settings.binNames.AUDIOS    = aVal  || DEFAULT_SETTINGS.binNames.AUDIOS;
    settings.binNames.MEDIAS    = mdVal || DEFAULT_SETTINGS.binNames.MEDIAS;
    settings.binNames.MULTICAM  = mcVal || DEFAULT_SETTINGS.binNames.MULTICAM;
    settings.binNames.EFFETS    = eVal  || DEFAULT_SETTINGS.binNames.EFFETS;
    settings.binNames.MANQUANTS = mVal  || DEFAULT_SETTINGS.binNames.MANQUANTS;
```

**Vérification** : `node --check extension/js/main.js && echo OK`
**Résultat attendu** : `OK`

---

## Étape 13 : main.js — buildOptsJson (catKeys + binNames JSON)

**Fichier** : `extension/js/main.js` · **Action** : Modifier

13a — catKeys (~ligne 553) :

```javascript
    var catKeys = ['RUSHS', 'SEQUENCES', 'AUDIOS', 'EFFETS', 'MANQUANTS'];
```

→

```javascript
    var catKeys = ['RUSHS', 'SEQUENCES', 'AUDIOS', 'MEDIAS', 'MULTICAM', 'EFFETS', 'MANQUANTS'];
```

13b — Bloc binNames du JSON (~lignes 564-570) :

```javascript
    out += '"binNames":{';
    out += '"RUSHS":"'     + esc(bn.RUSHS)     + '",';
    out += '"SEQUENCES":"' + esc(bn.SEQUENCES) + '",';
    out += '"AUDIOS":"'    + esc(bn.AUDIOS)    + '",';
    out += '"EFFETS":"'    + esc(bn.EFFETS)    + '",';
    out += '"MANQUANTS":"' + esc(bn.MANQUANTS) + '"';
    out += '},';
```

→

```javascript
    out += '"binNames":{';
    out += '"RUSHS":"'     + esc(bn.RUSHS)     + '",';
    out += '"SEQUENCES":"' + esc(bn.SEQUENCES) + '",';
    out += '"AUDIOS":"'    + esc(bn.AUDIOS)    + '",';
    out += '"MEDIAS":"'    + esc(bn.MEDIAS)    + '",';
    out += '"MULTICAM":"'  + esc(bn.MULTICAM)  + '",';
    out += '"EFFETS":"'    + esc(bn.EFFETS)    + '",';
    out += '"MANQUANTS":"' + esc(bn.MANQUANTS) + '"';
    out += '},';
```

**Vérification** : `node --check extension/js/main.js && echo OK`
**Résultat attendu** : `OK`

---

## Étape 14 : main.js — CATEGORIES (lignes de l'analyse)

**Fichier** : `extension/js/main.js` · **Action** : Modifier (~lignes 628-633)

Remplacer :

```javascript
var CATEGORIES = [
    { key: 'RUSHS',     idSuffix: 'rushs'     },
    { key: 'SEQUENCES', idSuffix: 'sequences' },
    { key: 'AUDIOS',    idSuffix: 'audios'    },
    { key: 'EFFETS',    idSuffix: 'effets'    },
    { key: 'MANQUANTS', idSuffix: 'manquants' }
];
```

Par :

```javascript
var CATEGORIES = [
    { key: 'RUSHS',     idSuffix: 'rushs'     },
    { key: 'SEQUENCES', idSuffix: 'sequences' },
    { key: 'AUDIOS',    idSuffix: 'audios'    },
    { key: 'MEDIAS',    idSuffix: 'medias'    },
    { key: 'MULTICAM',  idSuffix: 'multicam'  },
    { key: 'EFFETS',    idSuffix: 'effets'    },
    { key: 'MANQUANTS', idSuffix: 'manquants' }
];
```

**Vérification** : `node --check extension/js/main.js && echo "MAIN OK"`
**Résultat attendu** : `MAIN OK`

---

## Étape 15 : index.html — 2 nouvelles cat-rows (analyse)

**Fichier** : `extension/index.html` · **Action** : Modifier

Insérer les rows MÉDIAS + MULTICAM entre la row AUDIOS et la row EFFETS. Remplacer :

```html
        <div class="cat-row" id="row-effets">
            <label class="cat-chk-wrap"><input type="checkbox" class="cat-chk" id="chk-cat-effets" checked><span class="chk-box"></span></label>
            <span class="cat-icon">&#x1F5BC;</span>
            <span class="cat-name">EFFETS</span>
            <span class="spacer"></span>
            <span class="badge-total"  id="badge-total-effets">0</span>
            <span class="badge-tosort hidden" id="badge-sort-effets">0 à trier</span>
        </div>
```

Par :

```html
        <div class="cat-row" id="row-medias">
            <label class="cat-chk-wrap"><input type="checkbox" class="cat-chk" id="chk-cat-medias" checked><span class="chk-box"></span></label>
            <span class="cat-icon">&#x1F5BC;</span>
            <span class="cat-name">MÉDIAS</span>
            <span class="spacer"></span>
            <span class="badge-total"  id="badge-total-medias">0</span>
            <span class="badge-tosort hidden" id="badge-sort-medias">0 à trier</span>
        </div>

        <div class="cat-row" id="row-multicam">
            <label class="cat-chk-wrap"><input type="checkbox" class="cat-chk" id="chk-cat-multicam" checked><span class="chk-box"></span></label>
            <span class="cat-icon">&#x1F4F9;</span>
            <span class="cat-name">MULTICAM</span>
            <span class="spacer"></span>
            <span class="badge-total"  id="badge-total-multicam">0</span>
            <span class="badge-tosort hidden" id="badge-sort-multicam">0 à trier</span>
        </div>

        <div class="cat-row" id="row-effets">
            <label class="cat-chk-wrap"><input type="checkbox" class="cat-chk" id="chk-cat-effets" checked><span class="chk-box"></span></label>
            <span class="cat-icon">&#x2728;</span>
            <span class="cat-name">EFFETS</span>
            <span class="spacer"></span>
            <span class="badge-total"  id="badge-total-effets">0</span>
            <span class="badge-tosort hidden" id="badge-sort-effets">0 à trier</span>
        </div>
```

> Note : l'icône EFFETS passe de 🖼 (&#x1F5BC;) à ✨ (&#x2728;) — 🖼 est réaffectée à MÉDIAS.

**Vérification** : `grep -c 'chk-cat-medias\|chk-cat-multicam' extension/index.html`
**Résultat attendu** : `2`

---

## Étape 16 : index.html — 2 nouveaux setting-rows (réglages)

**Fichier** : `extension/index.html` · **Action** : Modifier

Insérer les réglages MÉDIAS + MULTICAM entre la row Audios et la row Effets. Remplacer :

```html
        <div class="setting-row">
            <span class="set-icon">&#x1F5BC;</span>
            <span class="set-cat-label">Effets</span>
            <input type="text" id="set-effets" value="EFFETS" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="EFFETS">
        </div>
```

Par :

```html
        <div class="setting-row">
            <span class="set-icon">&#x1F5BC;</span>
            <span class="set-cat-label">Médias</span>
            <input type="text" id="set-medias" value="MÉDIAS" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="MÉDIAS">
        </div>

        <div class="setting-row">
            <span class="set-icon">&#x1F4F9;</span>
            <span class="set-cat-label">Multicam</span>
            <input type="text" id="set-multicam" value="MULTICAM" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="MULTICAM">
        </div>

        <div class="setting-row">
            <span class="set-icon">&#x2728;</span>
            <span class="set-cat-label">Effets</span>
            <input type="text" id="set-effets" value="EFFETS" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="EFFETS">
        </div>
```

Aussi : mettre à jour la valeur par défaut de Séquences (accent). Remplacer :

```html
            <input type="text" id="set-sequences" value="SEQUENCES" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="SEQUENCES">
```

Par :

```html
            <input type="text" id="set-sequences" value="SÉQUENCES" maxlength="60"
                   oninput="validateSettingInput(this)" placeholder="SÉQUENCES">
```

**Vérification** : `grep -c 'set-medias\|set-multicam' extension/index.html`
**Résultat attendu** : `2`

---

## Étape 17 : manifest.xml — version 1.3.0 + hauteur 430 → 500

**Fichier** : `extension/CSXS/manifest.xml` · **Action** : Modifier

17a :
```xml
    ExtensionBundleVersion="1.2.0" ExtensionBundleName="Magic Folder">
    <ExtensionList>
        <Extension Id="com.roro.flattenbins.panel" Version="1.2.0"/>
```
→
```xml
    ExtensionBundleVersion="1.3.0" ExtensionBundleName="Magic Folder">
    <ExtensionList>
        <Extension Id="com.roro.flattenbins.panel" Version="1.3.0"/>
```

17b : `<Height>430</Height>` → `<Height>500</Height>`

**Vérification** : `xmllint --noout extension/CSXS/manifest.xml && echo OK && grep -c '1.3.0' extension/CSXS/manifest.xml`
**Résultat attendu** : `OK` puis `2`

---

## Étape 18 : version.json + CHANGELOG + vérification globale

**Fichier** : `version.json` · **Action** : Remplacer entièrement

```json
{
  "version": "1.3.0",
  "releaseDate": "2026-06-22",
  "name": "Magic Folder",
  "changelog": "Catégorisation revue : titres, sous-titres, caches couleur et calques d'effet vont enfin dans EFFETS (plus dans SÉQUENCES). Nouveau chutier MÉDIAS (images : PNG, JPEG, GIF…) et nouveau chutier MULTICAM (clips multicam).",
  "downloadUrl": "https://github.com/Romgaal/FlattenBins/releases/latest"
}
```

**Fichier** : `CHANGELOG.md` · **Action** : Insérer après l'en-tête, avant `## [1.2.0]`

```markdown
## [1.3.0] — 2026-06-22

### Catégorisation revue — 7 catégories

- **Fini le mélange SÉQUENCES / EFFETS.** Les éléments générés par Premiere sans fichier (titres, sous-titres, caches couleur, calques d'effet, barres & ton, vidéo noire…) atterrissaient dans SÉQUENCES. Ils vont désormais dans **EFFETS**. SÉQUENCES ne contient plus que de vraies séquences (détection via `isSequence()`).
- **Nouveau chutier MÉDIAS** — les images et graphismes importés (PNG, JPEG, GIF, TIF, PSD, AI, SVG…) ont leur propre chutier, séparé des effets.
- **Nouveau chutier MULTICAM** — les clips multicam (`isMulticamClip()`) sont rangés à part, plus mélangés aux séquences.
- Les templates animés (MOGRT, AEP) vont dans EFFETS ; les merged clips dans RUSHS.

---

```

**Vérification globale** :

```bash
cd /Users/romgal/FlattenBins
node --check extension/js/main.js && echo "main OK"
cp extension/host/flatten.jsx /tmp/fc.js && node --check /tmp/fc.js && echo "jsx OK" && rm /tmp/fc.js
xmllint --noout extension/CSXS/manifest.xml && echo "xml OK"
# Wiring 7 catégories
printf "flatten MEDIAS (>=8): ";   grep -c "MEDIAS" extension/host/flatten.jsx
printf "flatten MULTICAM (>=8): "; grep -c "MULTICAM" extension/host/flatten.jsx
printf "main MEDIAS (>=6): ";      grep -c "MEDIAS\|medias" extension/js/main.js
printf "html chk-cat (2): ";       grep -c "chk-cat-medias\|chk-cat-multicam" extension/index.html
printf "html set- (2): ";          grep -c "set-medias\|set-multicam" extension/index.html
printf "isMulticamClip présent: "; grep -c "isMulticamClip" extension/host/flatten.jsx
# Version
grep -rn "1.3.0" extension/CSXS/manifest.xml version.json | head
grep -n "CURRENT_VERSION" extension/js/main.js
```

**Rendu visuel** : Chrome headless iframe 260px avec stub CEP (les 7 lignes d'analyse doivent s'afficher, panel sans débordement, MÉDIAS et MULTICAM entre AUDIOS et EFFETS).

**Résultat attendu** : tous les `OK`, compteurs cohérents, screenshot propre.

---

## Notes de risque

- **`isMulticamClip()` / `isMergedClip()` / `isSequence()`** : documentés (guide Adobe ProjectItem), confiance HIGH. Tous en try/catch → fallback gracieux si une version de PP ne les expose pas (l'item retombe sur le routage par extension). **À tester par Romain dans PP** : multicam → MULTICAM, titres/caches → EFFETS, images → MÉDIAS.
- **Décisions par défaut** : merged clip → RUSHS ; mogrt/aep → EFFETS ; psd/ai/svg → MÉDIAS. Faciles à bouger (1 ligne) si Romain veut autrement.
- **getColorLabel()** (0-15, 0 = Violet) : footgun 2 déjà livré, hors scope ici — à surveiller si les couleurs se comportent mal.
- **Test runtime PP** obligatoire (recharger le panel). La vérif ici = syntaxe / structure / rendu, pas l'exécution ExtendScript.
