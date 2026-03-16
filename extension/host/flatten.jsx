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
var IMAGE_EXTS = [
    "jpg","jpeg","png","gif","tif","tiff","bmp","psd","ai","eps","svg","pdf",
    "mogrt","aep","exr","dpx","hdr","cr2","cr3","arw","nef","orf","raf"
];

// ---------------------------------------------------------------------------
// Color label indices (Premiere Pro)
// ---------------------------------------------------------------------------
var COLOR_RUSHS     = 8;  // Mango
var COLOR_SEQUENCES = 5;  // Cerulean
var COLOR_AUDIOS    = 6;  // Forest
var COLOR_EFFETS    = 4;  // Lavender
var COLOR_MANQUANTS = 7;  // Rose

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
 * Parse the nested "binNames":{...} sub-object from the optsJson string.
 * Returns an object with defaults filled in for missing keys.
 */
function parseBinNames(jsonStr) {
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
// Empty-bin deletion (recursive, bottom-up)
// ---------------------------------------------------------------------------

/**
 * Delete empty bins recursively.  Returns count of deleted bins.
 */
function deleteEmptyBins(parentItem) {
    var deleted  = 0;
    var children = parentItem.children;
    // Snapshot the list of child bins before we start deleting
    var bins = [];
    for (var i = 0; i < children.numItems; i++) {
        if (children[i].type === T_BIN) { bins.push(children[i]); }
    }
    for (var j = 0; j < bins.length; j++) {
        deleted += deleteEmptyBins(bins[j]);
        // Re-check after recursing: is this bin now empty?
        if (bins[j].children.numItems === 0) {
            try {
                bins[j].deleteBin();
                deleted++;
            } catch (e) {
                // Some PP versions use remove() instead
                try { bins[j].remove(); deleted++; } catch (e2) {}
            }
        }
    }
    return deleted;
}

// ---------------------------------------------------------------------------
// Color label helper
// ---------------------------------------------------------------------------
function applyColorLabel(item, labelIndex) {
    try { item.setColorLabel(labelIndex); } catch (e) {}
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

    var counts     = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
    var toSortCnts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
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
    out += '"projectName":"' + escapeStr(projectName) + '",';
    out += '"total":' + total + ',';
    out += '"toSort":' + toSort + ',';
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

    var deleteEmpty  = (opts["deleteEmpty"]  === true);
    var colorLabels  = (opts["colorLabels"]  !== false); // default true
    var onlyUnsorted = (opts["onlyUnsorted"] === true);

    // Snapshot all items before moving anything
    var allItems = [];
    try {
        collectAllItems(app.project.rootItem, allItems);
    } catch (e) {
        return '{"error":"' + escapeStr(String(e)) + '"}';
    }

    // Ensure target bins exist — only for included categories
    var targetBins = {};
    var catKeys    = ["RUSHS", "SEQUENCES", "AUDIOS", "EFFETS", "MANQUANTS"];
    for (var c = 0; c < catKeys.length; c++) {
        var key = catKeys[c];
        if (includeCategories && !inArray(key, includeCategories)) { continue; }
        var bin = getOrCreateBin(app.project, binNames[key]);
        if (bin) { targetBins[key] = bin; }
    }

    var resultCounts = { RUSHS: 0, SEQUENCES: 0, AUDIOS: 0, EFFETS: 0, MANQUANTS: 0 };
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

        // Apply color label to the item
        if (colorLabels) {
            if (cat === "RUSHS")     { applyColorLabel(item, COLOR_RUSHS);     }
            if (cat === "SEQUENCES") { applyColorLabel(item, COLOR_SEQUENCES); }
            if (cat === "AUDIOS")    { applyColorLabel(item, COLOR_AUDIOS);    }
            if (cat === "EFFETS")    { applyColorLabel(item, COLOR_EFFETS);    }
            if (cat === "MANQUANTS") { applyColorLabel(item, COLOR_MANQUANTS); }
        }
    }

    // Apply color labels to the target bins themselves
    if (colorLabels) {
        applyColorLabel(targetBins["RUSHS"],     COLOR_RUSHS);
        applyColorLabel(targetBins["SEQUENCES"], COLOR_SEQUENCES);
        applyColorLabel(targetBins["AUDIOS"],    COLOR_AUDIOS);
        applyColorLabel(targetBins["EFFETS"],    COLOR_EFFETS);
        applyColorLabel(targetBins["MANQUANTS"], COLOR_MANQUANTS);
    }

    // Optionally delete empty bins
    var deleted = 0;
    if (deleteEmpty) {
        try { deleted = deleteEmptyBins(app.project.rootItem); } catch (e) {}
    }

    var out = "{";
    out += '"ok":true,';
    out += '"counts":{';
    out += '"RUSHS":'     + resultCounts.RUSHS     + ',';
    out += '"SEQUENCES":' + resultCounts.SEQUENCES + ',';
    out += '"AUDIOS":'    + resultCounts.AUDIOS    + ',';
    out += '"EFFETS":'    + resultCounts.EFFETS    + ',';
    out += '"MANQUANTS":' + resultCounts.MANQUANTS;
    out += '},';
    out += '"moved":'   + movedTotal + ',';
    out += '"deleted":' + deleted   + ',';
    out += '"errors":'  + errCount;
    out += '}';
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
