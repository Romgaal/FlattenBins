// ============================================================
// FlattenBins — host/flatten.jsx
// ExtendScript for Premiere Pro CEP panel
// Exported functions:
//   scanProject(optsJson)  → JSON scan result (no mutations)
//   executeSort(optsJson)  → JSON sort result (moves items)
//   saveProject()          → "ok" or "error:..."
// ============================================================

// ---------------------------------------------------------------------------
// ProjectItemType fallback — some PP versions don't expose the enum
// ---------------------------------------------------------------------------
var T_BIN  = 2;
var T_ROOT = 4;
try { T_BIN  = ProjectItemType.BIN;  } catch (e) {}
try { T_ROOT = ProjectItemType.ROOT; } catch (e) {}

// ---------------------------------------------------------------------------
// Extension lists
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Color label indices (Premiere Pro)
// ---------------------------------------------------------------------------
var COLOR_RUSHS     = 8;  // Mango
var COLOR_SEQUENCES = 5;  // Cerulean
var COLOR_AUDIOS    = 6;  // Forest
var COLOR_MEDIAS    = 4;  // Lavender
var COLOR_MULTICAM  = 1;  // Iris
var COLOR_EFFETS    = 2;  // Caribbean

// ---------------------------------------------------------------------------
// Utility: escapeStr
// Escape a value for safe embedding inside a JSON string literal.
// ---------------------------------------------------------------------------
function escapeStr(s) {
    if (s === null || s === undefined) { return ""; }
    s = String(s);
    s = s.replace(/\\/g, "\\\\");
    s = s.replace(/"/g,  "\\\"");
    s = s.replace(/\n/g, "\\n");
    s = s.replace(/\r/g, "\\r");
    s = s.replace(/\t/g, "\\t");
    return s;
}

// ---------------------------------------------------------------------------
// Utility: inArray
// ---------------------------------------------------------------------------
function inArray(val, arr) {
    for (var i = 0; i < arr.length; i++) {
        if (arr[i] === val) { return true; }
    }
    return false;
}

// ---------------------------------------------------------------------------
// Utility: getExtension
// Returns lowercase file extension from a path string, or "" if none.
// ---------------------------------------------------------------------------
function getExtension(path) {
    if (!path) { return ""; }
    var parts = path.split(".");
    if (parts.length < 2) { return ""; }
    return parts[parts.length - 1].toLowerCase();
}

// ---------------------------------------------------------------------------
// JSON parsing helpers (no JSON.parse in ExtendScript)
// ---------------------------------------------------------------------------

/**
 * Parse a simple flat JSON object (string and boolean values only).
 * Sufficient for the top-level options we receive.
 */
function parseSimpleJson(jsonStr) {
    var result = {};
    if (!jsonStr) { return result; }
    // Strip outer braces
    var body = jsonStr.replace(/^\s*\{/, "").replace(/\}\s*$/, "");
    // Match "key": value  (string, boolean, number)
    var re = /"([^"]+)"\s*:\s*("(?:[^"\\]|\\.)*"|true|false|-?\d+(?:\.\d+)?)/g;
    var m;
    while ((m = re.exec(body)) !== null) {
        var key = m[1];
        var raw = m[2];
        if (raw === "true")         { result[key] = true; }
        else if (raw === "false")   { result[key] = false; }
        else if (/^-?\d/.test(raw)) { result[key] = parseFloat(raw); }
        else                        { result[key] = raw.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\"); }
    }
    return result;
}

/**
 * Parse the "includeCategories":[...] array from the optsJson string.
 * Returns an array of category keys, or null if the field is absent
 * (null = include all).
 */
function parseIncludeCategories(jsonStr) {
    if (!jsonStr) { return null; }
    var re = /"includeCategories"\s*:\s*\[([^\]]*)\]/;
    var m  = re.exec(jsonStr);
    if (!m) { return null; }
    var inner   = m[1];
    var result  = [];
    var itemRe  = /"([^"]+)"/g;
    var im;
    while ((im = itemRe.exec(inner)) !== null) {
        result.push(im[1]);
    }
    return (result.length > 0) ? result : null;
}

/**
 * Parse the "protectedBinNames":[...] array of strings from the optsJson.
 * Returns an array of LOWERCASED names (structure bins kept even when empty).
 */
function parseProtectedBinNames(jsonStr) {
    var result = [];
    if (!jsonStr) { return result; }
    var re = /"protectedBinNames"\s*:\s*\[([^\]]*)\]/;
    var m  = re.exec(jsonStr);
    if (!m) { return result; }
    var inner  = m[1];
    var itemRe = /"((?:[^"\\]|\\.)*)"/g;
    var im;
    while ((im = itemRe.exec(inner)) !== null) {
        var nm = im[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
        result.push(nm.toLowerCase());
    }
    return result;
}

/**
 * Parse a "bins":[{"name":...,"color":N}, ...] array from a JSON string.
 * Used by createBins(). Returns an array of {name, color} objects
 * (color = -1 when absent). Order of name-then-color is assumed.
 */
function parseBinsArray(jsonStr) {
    var result = [];
    if (!jsonStr) { return result; }
    var re = /"name"\s*:\s*"((?:[^"\\]|\\.)*)"\s*(?:,\s*"color"\s*:\s*(-?\d+))?/g;
    var m;
    while ((m = re.exec(jsonStr)) !== null) {
        var nm = m[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
        var col = (m[2] !== undefined && m[2] !== "") ? parseInt(m[2], 10) : -1;
        result.push({ name: nm, color: col });
    }
    return result;
}

/**
 * Parse the nested "binNames":{...} sub-object from the optsJson string.
 * Returns an object with defaults filled in for missing keys.
 */
function parseBinNames(jsonStr) {
    var defaults = {
        RUSHS:     "RUSHS",
        SEQUENCES: "SEQUENCES",
        AUDIOS:    "AUDIOS",
        MEDIAS:    "MEDIAS",
        MULTICAM:  "MULTICAM",
        EFFETS:    "EFFETS"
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
    return defaults;
}

// ---------------------------------------------------------------------------
// Bin utilities
// ---------------------------------------------------------------------------

/**
 * Search case-insensitively for a direct child bin of parent with given name.
 * Returns the ProjectItem or null.
 */
function findBinByName(parent, name) {
    var lname    = name.toLowerCase();
    var children = parent.children;
    for (var i = 0; i < children.numItems; i++) {
        var child = children[i];
        if (child.type === T_BIN && child.name.toLowerCase() === lname) {
            return child;
        }
    }
    return null;
}

/**
 * Return the root-level bin with the given name, creating it if absent.
 */
function getOrCreateBin(project, name) {
    var root     = project.rootItem;
    var existing = findBinByName(root, name);
    if (existing) { return existing; }
    root.createBin(name);
    // createBin() returns void in some PP versions — fetch it back
    return findBinByName(root, name);
}

/**
 * Check whether item is a descendant (at any depth) of bin.
 * Traverses the parent chain with a safety limit.
 */
function isDescendantOf(item, bin) {
    var current = item;
    var safety  = 0;
    while (current && safety < 60) {
        safety++;
        var parent = null;
        try { parent = current.parent; } catch (e) { break; }
        if (!parent) { break; }
        // Use reference equality first, fall back to nodeId comparison if available
        if (parent === bin) { return true; }
        try { if (parent.nodeId && bin.nodeId && parent.nodeId === bin.nodeId) { return true; } } catch (e) {}
        current = parent;
    }
    return false;
}

// ---------------------------------------------------------------------------
// Categorization
// ---------------------------------------------------------------------------

/**
 * Return the category key for a ProjectItem, or null if it's a bin/root.
 * Categories: "RUSHS" | "SEQUENCES" | "AUDIOS" | "MEDIAS" | "MULTICAM" | "EFFETS"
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
        // No file on disk and not a sequence-family item. Offline media still
        // carries its extension in the name → route it to its real category so
        // it lands in the right bin even while disconnected. Anything without a
        // media extension is a synthetic Premiere item → EFFETS (title, color
        // matte, adjustment layer, bars & tone, black/transparent video…).
        var nameExt = getExtension(item.name || "");
        if (inArray(nameExt, AUDIO_EXTS)) { return "AUDIOS"; }
        if (inArray(nameExt, VIDEO_EXTS)) { return "RUSHS";  }
        if (inArray(nameExt, IMAGE_EXTS)) { return "MEDIAS"; }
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

// ---------------------------------------------------------------------------
// Recursive item collector
// ---------------------------------------------------------------------------

/**
 * Collect all non-bin, non-root ProjectItems recursively from parentItem.
 */
function collectAllItems(parentItem, result) {
    var children = parentItem.children;
    for (var i = 0; i < children.numItems; i++) {
        var child = children[i];
        if (child.type === T_BIN) {
            collectAllItems(child, result);
        } else if (child.type !== T_ROOT) {
            result.push(child);
        }
    }
}

// ---------------------------------------------------------------------------
// Empty-bin cleanup — delete ALL empty bins, full leaves-up cascade
// ---------------------------------------------------------------------------

/**
 * Collect every bin (at any depth) below parentItem, parent BEFORE children.
 * Root itself is never included, so it can never be deleted.
 */
function collectAllBins(parentItem, result) {
    var children = parentItem.children;
    for (var i = 0; i < children.numItems; i++) {
        var c = children[i];
        if (c.type === T_BIN) {
            result.push(c);
            collectAllBins(c, result);
        }
    }
}

/**
 * True if a bin currently has zero children. Defaults to "empty" on error.
 */
function binIsEmpty(bin) {
    try { return (bin.children.numItems === 0); } catch (e) { return true; }
}

/**
 * Delete EVERY empty bin in the project, cascading from the leaves up:
 * a bin that contains only (now-deleted) empty bins becomes empty itself and
 * is removed on the next pass. Multi-pass re-scans the tree fresh each time
 * to dodge stale child-collection counts after a deletion. Never deletes root.
 *   protectedNames : LOWERCASED bin names to keep even when empty
 *                    (base structure: scaffold bins + sort target bins).
 *
 * Protection keeps ONE bin per protected name (a non-empty one if any, else
 * the first). Empty DUPLICATES of a protected name are ALWAYS removed — that is
 * the core purpose: Premiere's cross-project copy/paste imports the source bin,
 * so pasting into a project that already has a "rush" bin yields two of them.
 * Other empty bins (leftover source sub-bins) are removed only when
 * deleteOthers is true ("Supprimer les bins vides").
 * Returns the total count of deleted bins.
 */
function deleteAllEmptyBins(protectedNames, deleteOthers) {
    if (!protectedNames) { protectedNames = []; }
    var totalDeleted = 0;
    var pass = 0;
    while (pass < 100) {
        pass++;
        var bins = [];
        try { collectAllBins(app.project.rootItem, bins); } catch (e) { break; }

        // Designate one keeper INDEX per protected name (prefer a non-empty one).
        // Index (integer) comparison avoids unreliable object === on ExtendScript
        // ProjectItems — the rest of the code uses nodeId for the same reason.
        var keeperIdx       = {}; // name → index in bins of the keeper
        var keeperEmptyFlag = {}; // name → is current keeper empty
        var j, nmj;
        for (j = 0; j < bins.length; j++) {
            nmj = "";
            try { nmj = String(bins[j].name).toLowerCase(); } catch (e) { nmj = ""; }
            if (!nmj || !inArray(nmj, protectedNames)) { continue; }
            var ej = binIsEmpty(bins[j]);
            if (keeperIdx[nmj] === undefined) {
                keeperIdx[nmj] = j; keeperEmptyFlag[nmj] = ej;
            } else if (keeperEmptyFlag[nmj] && !ej) {
                keeperIdx[nmj] = j; keeperEmptyFlag[nmj] = ej; // upgrade to non-empty
            }
        }

        var deletedThisPass = 0;
        for (var i = 0; i < bins.length; i++) {
            var bin = bins[i];

            var nm = "";
            try { nm = String(bin.name).toLowerCase(); } catch (e) { nm = ""; }
            var isProtected = (nm && inArray(nm, protectedNames));

            // Never delete the designated keeper (by index), nor any non-empty bin.
            if (isProtected && keeperIdx[nm] === i) { continue; }
            if (!binIsEmpty(bin)) { continue; }
            // Empty + not a keeper: a protected-named DUPLICATE is always removed
            // (consolidation); a non-category leftover only when deleteOthers is on.
            if (!isProtected && !deleteOthers) { continue; }
            try {
                bin.deleteBin();
                deletedThisPass++; totalDeleted++;
            } catch (e) {
                try { bin.remove(); deletedThisPass++; totalDeleted++; } catch (e2) {}
            }
        }
        if (deletedThisPass === 0) { break; } // converged — nothing deletable left
    }
    return totalDeleted;
}

// ---------------------------------------------------------------------------
// Color label helpers
// ---------------------------------------------------------------------------
function applyColorLabel(item, labelIndex) {
    try { item.setColorLabel(labelIndex); } catch (e) {}
}

/**
 * Decide whether to (re)apply a color label to an item/bin.
 *   preserveLabels = false → always apply (legacy behaviour)
 *   preserveLabels = true  → apply ONLY if the item has no existing label.
 *     If the label can't be read (older PP without getColorLabel), do NOT
 *     apply — honour the user's "don't touch my labels" intent.
 */
function shouldApplyColor(item, preserveLabels) {
    if (!preserveLabels) { return true; }
    try {
        var c = item.getColorLabel();
        if (typeof c === "number") { return (c <= 0); }
        return false;
    } catch (e) {
        return false;
    }
}

// ---------------------------------------------------------------------------
// PUBLIC: scanProject(optsJson)
// Analyzes the project WITHOUT moving anything.
// Returns JSON with counts split between total and "to sort" per category.
// ---------------------------------------------------------------------------
function scanProject(optsJson) {
    // Guard: project must be open
    try {
        if (!app.project) { return '{"error":"no_project"}'; }
    } catch (e) {
        return '{"error":"no_project"}';
    }

    var binNames    = parseBinNames(optsJson || "{}");
    var projectName = "";
    try { projectName = app.project.name; } catch (e) {}

    // Collect all media items
    var allItems = [];
    try {
        collectAllItems(app.project.rootItem, allItems);
    } catch (e) {
        return '{"error":"' + escapeStr(String(e)) + '"}';
    }

    var total = allItems.length;

    var counts     = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0 };
    var toSortCnts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0 };
    var toSort     = 0;

    for (var i = 0; i < allItems.length; i++) {
        var item = allItems[i];
        var cat  = categorizeItem(item);
        if (!cat) { continue; }

        counts[cat]++;

        // Check if item is already inside the correct target bin
        var targetBinName = binNames[cat];
        var alreadySorted = false;
        if (targetBinName) {
            var targetBin = findBinByName(app.project.rootItem, targetBinName);
            if (targetBin && isDescendantOf(item, targetBin)) {
                alreadySorted = true;
            }
        }
        if (!alreadySorted) {
            toSortCnts[cat]++;
            toSort++;
        }
    }

    // Build output JSON manually
    var out = "{";
    out += '"ok":true,';
    out += '"jsxVersion":"1.3.0",';
    out += '"projectName":"' + escapeStr(projectName) + '",';
    out += '"total":' + total + ',';
    out += '"toSort":' + toSort + ',';
    out += '"counts":{';
    out += '"RUSHS":'     + counts.RUSHS     + ',';
    out += '"SEQUENCES":' + counts.SEQUENCES + ',';
    out += '"AUDIOS":'    + counts.AUDIOS    + ',';
    out += '"MEDIAS":'    + counts.MEDIAS    + ',';
    out += '"MULTICAM":'  + counts.MULTICAM  + ',';
    out += '"EFFETS":'    + counts.EFFETS;
    out += '},';
    out += '"toSortCounts":{';
    out += '"RUSHS":'     + toSortCnts.RUSHS     + ',';
    out += '"SEQUENCES":' + toSortCnts.SEQUENCES + ',';
    out += '"AUDIOS":'    + toSortCnts.AUDIOS    + ',';
    out += '"MEDIAS":'    + toSortCnts.MEDIAS    + ',';
    out += '"MULTICAM":'  + toSortCnts.MULTICAM  + ',';
    out += '"EFFETS":'    + toSortCnts.EFFETS;
    out += '}';
    out += '}';
    return out;
}

// ---------------------------------------------------------------------------
// PUBLIC: executeSort(optsJson)
// Moves items into their target bins.
// Options (parsed from JSON string):
//   binNames      {object}  custom bin name per category
//   deleteEmpty   {boolean} delete empty bins after sorting
//   colorLabels   {boolean} apply Premiere color labels
//   onlyUnsorted  {boolean} skip items already in their target bin
// ---------------------------------------------------------------------------
function executeSort(optsJson) {
    try {
        if (!app.project) { return '{"error":"no_project"}'; }
    } catch (e) {
        return '{"error":"no_project"}';
    }

    var opts               = parseSimpleJson(optsJson || "{}");
    var binNames           = parseBinNames(optsJson || "{}");
    var includeCategories  = parseIncludeCategories(optsJson || "{}"); // null = all

    var deleteEmpty    = (opts["deleteEmpty"]    === true);
    var colorLabels    = (opts["colorLabels"]    !== false); // default true
    var onlyUnsorted   = (opts["onlyUnsorted"]   === true);
    var preserveLabels = (opts["preserveLabels"] !== false); // default true

    // Snapshot all items before moving anything
    var allItems = [];
    try {
        collectAllItems(app.project.rootItem, allItems);
    } catch (e) {
        return '{"error":"' + escapeStr(String(e)) + '"}';
    }

    // Ensure target bins exist — only for included categories
    var targetBins = {};
    var catKeys    = ["RUSHS", "SEQUENCES", "AUDIOS", "MEDIAS", "MULTICAM", "EFFETS"];
    for (var c = 0; c < catKeys.length; c++) {
        var key = catKeys[c];
        if (includeCategories && !inArray(key, includeCategories)) { continue; }
        var bin = getOrCreateBin(app.project, binNames[key]);
        if (bin) { targetBins[key] = bin; }
    }

    var resultCounts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, MEDIAS: 0, MULTICAM: 0, EFFETS: 0 };
    var movedTotal   = 0;
    var errCount     = 0;

    for (var i = 0; i < allItems.length; i++) {
        var item = allItems[i];
        var cat  = categorizeItem(item);
        if (!cat) { continue; }

        var targetBin = targetBins[cat];
        if (!targetBin) { continue; }

        // If onlyUnsorted: skip items already inside the target bin
        if (onlyUnsorted && isDescendantOf(item, targetBin)) { continue; }

        // Move the item
        try {
            item.moveBin(targetBin);
            resultCounts[cat]++;
            movedTotal++;
        } catch (e) {
            errCount++;
            continue;
        }

        // Apply color label to the item (respecting preserveLabels)
        if (colorLabels && shouldApplyColor(item, preserveLabels)) {
            if (cat === "RUSHS")     { applyColorLabel(item, COLOR_RUSHS);     }
            if (cat === "SEQUENCES") { applyColorLabel(item, COLOR_SEQUENCES); }
            if (cat === "AUDIOS")    { applyColorLabel(item, COLOR_AUDIOS);    }
            if (cat === "MEDIAS")    { applyColorLabel(item, COLOR_MEDIAS);    }
            if (cat === "MULTICAM")  { applyColorLabel(item, COLOR_MULTICAM);  }
            if (cat === "EFFETS")    { applyColorLabel(item, COLOR_EFFETS);    }
        }
    }

    // Apply color labels to the target bins themselves (respecting preserveLabels)
    if (colorLabels) {
        if (targetBins["RUSHS"]     && shouldApplyColor(targetBins["RUSHS"],     preserveLabels)) { applyColorLabel(targetBins["RUSHS"],     COLOR_RUSHS);     }
        if (targetBins["SEQUENCES"] && shouldApplyColor(targetBins["SEQUENCES"], preserveLabels)) { applyColorLabel(targetBins["SEQUENCES"], COLOR_SEQUENCES); }
        if (targetBins["AUDIOS"]    && shouldApplyColor(targetBins["AUDIOS"],    preserveLabels)) { applyColorLabel(targetBins["AUDIOS"],    COLOR_AUDIOS);    }
        if (targetBins["MEDIAS"]    && shouldApplyColor(targetBins["MEDIAS"],    preserveLabels)) { applyColorLabel(targetBins["MEDIAS"],    COLOR_MEDIAS);    }
        if (targetBins["MULTICAM"]  && shouldApplyColor(targetBins["MULTICAM"],  preserveLabels)) { applyColorLabel(targetBins["MULTICAM"],  COLOR_MULTICAM);  }
        if (targetBins["EFFETS"]    && shouldApplyColor(targetBins["EFFETS"],    preserveLabels)) { applyColorLabel(targetBins["EFFETS"],    COLOR_EFFETS);    }
    }

    // Consolidate duplicate category bins into one — ALWAYS. (Premiere's
    // cross-project copy/paste imports the source bin, so a project can end up
    // with several "rush"/"audio"… bins; the core job is to keep just one each.)
    // If the user also ticked "delete empty bins", clear other empty bins too.
    var protectedNames = [];
    var bnKeys = ["RUSHS", "SEQUENCES", "AUDIOS", "MEDIAS", "MULTICAM", "EFFETS"];
    for (var pk = 0; pk < bnKeys.length; pk++) {
        var bnv = binNames[bnKeys[pk]];
        if (bnv) {
            var lc = String(bnv).toLowerCase();
            if (!inArray(lc, protectedNames)) { protectedNames.push(lc); }
        }
    }
    var scaffoldNames = parseProtectedBinNames(optsJson || "");
    for (var sn = 0; sn < scaffoldNames.length; sn++) {
        if (!inArray(scaffoldNames[sn], protectedNames)) { protectedNames.push(scaffoldNames[sn]); }
    }
    var deleted = 0;
    try { deleted = deleteAllEmptyBins(protectedNames, deleteEmpty); } catch (e) {}

    var out = "{";
    out += '"ok":true,';
    out += '"counts":{';
    out += '"RUSHS":'     + resultCounts.RUSHS     + ',';
    out += '"SEQUENCES":' + resultCounts.SEQUENCES + ',';
    out += '"AUDIOS":'    + resultCounts.AUDIOS    + ',';
    out += '"MEDIAS":'    + resultCounts.MEDIAS    + ',';
    out += '"MULTICAM":'  + resultCounts.MULTICAM  + ',';
    out += '"EFFETS":'    + resultCounts.EFFETS;
    out += '},';
    out += '"moved":'   + movedTotal + ',';
    out += '"deleted":' + deleted   + ',';
    out += '"errors":'  + errCount;
    out += '}';
    return out;
}

// ---------------------------------------------------------------------------
// PUBLIC: createBins(binsJson)
// Scaffolds a flat set of bins at the project root. Idempotent: a bin that
// already exists is left in place (counted as "existed", not recreated).
// Input JSON: {"colorLabels":true,"bins":[{"name":"RUSHS","color":8}, ...]}
// Returns: {"ok":true,"created":N,"existed":M,"errors":E}
// ---------------------------------------------------------------------------
function createBins(binsJson) {
    try {
        if (!app.project) { return '{"error":"no_project"}'; }
    } catch (e) {
        return '{"error":"no_project"}';
    }

    var opts      = parseSimpleJson(binsJson || "{}");
    var useColors = (opts["colorLabels"] !== false); // default true
    var bins      = parseBinsArray(binsJson || "");

    var created = 0;
    var existed = 0;
    var errs    = 0;

    for (var i = 0; i < bins.length; i++) {
        var nm = bins[i].name;
        if (!nm || nm.length === 0) { continue; }
        try {
            var before = findBinByName(app.project.rootItem, nm);
            var bin    = getOrCreateBin(app.project, nm);
            if (!bin) { errs++; continue; }
            if (before) { existed++; } else { created++; }
            if (useColors && bins[i].color >= 0) {
                applyColorLabel(bin, bins[i].color);
            }
        } catch (e) {
            errs++;
        }
    }

    var out = "{";
    out += '"ok":true,';
    out += '"created":' + created + ',';
    out += '"existed":' + existed + ',';
    out += '"errors":'  + errs;
    out += "}";
    return out;
}

// ---------------------------------------------------------------------------
// PUBLIC: saveProject()
// ---------------------------------------------------------------------------
function saveProject() {
    try {
        app.project.save();
        return "ok";
    } catch (e) {
        return "error:" + escapeStr(String(e));
    }
}
