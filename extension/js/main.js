/**
 * Magic Folder — js/main.js
 * State machine + UI logic for the Premiere Pro CEP panel.
 * Two jobs: scaffold a new-project bin structure, and flatten/sort existing bins.
 * CSInterface.js is loaded in HTML before this file.
 * Note: localStorage keys keep the "flattenbins_" prefix for backward
 * compatibility (renaming them would wipe users' saved settings).
 */

// ---------------------------------------------------------------------------
// Version (doit correspondre à version.json à la racine du repo GitHub)
// ---------------------------------------------------------------------------
var CURRENT_VERSION = '1.3.0';
var UPDATE_CHECK_URL = 'https://raw.githubusercontent.com/Romgaal/FlattenBins/main/version.json';

// ---------------------------------------------------------------------------
// CSInterface instance
// ---------------------------------------------------------------------------
var cs = new CSInterface();

// ---------------------------------------------------------------------------
// Default settings
// ---------------------------------------------------------------------------
var DEFAULT_SETTINGS = {
    binNames: {
        RUSHS:     "RUSHS",
        SEQUENCES: "SÉQUENCES",
        AUDIOS:    "AUDIOS",
        MEDIAS:    "MÉDIAS",
        MULTICAM:  "MULTICAM",
        EFFETS:    "EFFETS"
    },
    colorLabels:    true,
    preserveLabels: true,
    autoSave:       true,
    deleteEmpty:    false,
    onlyUnsorted:   false
};

// ---------------------------------------------------------------------------
// Current settings (in-memory)
// ---------------------------------------------------------------------------
var settings = {
    binNames: {
        RUSHS:     "RUSHS",
        SEQUENCES: "SÉQUENCES",
        AUDIOS:    "AUDIOS",
        MEDIAS:    "MÉDIAS",
        MULTICAM:  "MULTICAM",
        EFFETS:    "EFFETS"
    },
    colorLabels:    true,
    preserveLabels: true,
    autoSave:       true,
    deleteEmpty:    false,
    onlyUnsorted:   false
};

// ---------------------------------------------------------------------------
// Scaffold (one-click "new project structure") — decoupled from the sort logic.
// Each entry: { name, on, color }. color = Premiere label index (-1 = none).
// ---------------------------------------------------------------------------
var DEFAULT_SCAFFOLD = [
    { name: 'RUSHS',     on: true, color: 8 }, // Mango
    { name: 'SONS',      on: true, color: 6 }, // Forest
    { name: 'SÉQUENCES', on: true, color: 5 }, // Cerulean
    { name: 'MÉDIAS',    on: true, color: 4 }, // Lavender
    { name: 'CC',        on: true, color: 7 }, // Rose
    { name: 'EFFETS',    on: true, color: 3 }  // Caribbean-ish (best effort)
];

// Working copy (deep-cloned from default at load, then overlaid from storage)
var scaffoldPreset = [];
var scaffoldColors = true;

function cloneScaffold(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) {
        out.push({ name: arr[i].name, on: arr[i].on, color: arr[i].color });
    }
    return out;
}

// ---------------------------------------------------------------------------
// State machine
// States: NO_PROJECT | IDLE | ANALYZING | READY | SAVING | SORTING | DONE | ERROR
// ---------------------------------------------------------------------------
var state       = 'IDLE';
var lastAnalysis = null;

/**
 * Transition to a new state and update the UI accordingly.
 * @param {string} s   - new state key
 * @param {string} msg - optional status message override
 */
function setState(s, msg) {
    state = s;

    var btnAnalyze = document.getElementById('btn-analyze');
    var btnExecute = document.getElementById('btn-execute');
    var statusMsg  = document.getElementById('status-msg');

    // Reset button-specific classes
    statusMsg.className = '';

    switch (s) {

        case 'NO_PROJECT':
            document.getElementById('proj-name').textContent = 'Aucun projet ouvert';
            document.getElementById('proj-stats').textContent = '';
            btnAnalyze.disabled = true;
            btnExecute.disabled = true;
            setStatus(msg || 'Ouvrez un projet dans Premiere Pro.', '');
            break;

        case 'IDLE':
            btnAnalyze.disabled = false;
            btnExecute.disabled = true;
            document.getElementById('analysis-results').classList.add('hidden');
            setStatus(msg || '', '');
            break;

        case 'ANALYZING':
            btnAnalyze.disabled = true;
            btnExecute.disabled = true;
            setStatus(msg || '&#x23F3; Analyse en cours...', 'running');
            break;

        case 'READY':
            btnAnalyze.disabled = false;
            btnExecute.disabled = false;
            // status set by caller with count info
            if (msg) { setStatus(msg, 'success'); }
            break;

        case 'SAVING':
            btnAnalyze.disabled = true;
            btnExecute.disabled = true;
            setStatus(msg || '&#x1F4BE; Sauvegarde...', 'running');
            break;

        case 'SORTING':
            btnAnalyze.disabled = true;
            btnExecute.disabled = true;
            setStatus(msg || '&#x23F3; Tri en cours...', 'running');
            break;

        case 'DONE':
            btnAnalyze.disabled = false;
            btnExecute.disabled = true;
            document.getElementById('analysis-results').classList.add('hidden');
            lastAnalysis = null;
            setStatus(msg || '&#x2705; Terminé !', 'success');
            break;

        case 'ERROR':
            btnAnalyze.disabled = false;
            btnExecute.disabled = true;
            setStatus(msg || 'Une erreur est survenue.', 'error');
            break;

        default:
            break;
    }
}

/**
 * Set the status message element text (supports HTML) and optional CSS class.
 */
function setStatus(html, cssClass) {
    var el = document.getElementById('status-msg');
    el.innerHTML = html;
    el.className = cssClass || '';
}

/**
 * Sync the header version label against the host script (flatten.jsx) version.
 * The CEP side (this JS) and the host ExtendScript reload independently, so the
 * host can be stale even when the panel shows the new version. If they differ,
 * warn the user to restart Premiere Pro.
 */
function syncHostVersion(data) {
    var verEl = document.getElementById('app-version');
    if (!verEl) { return; }
    var hostV = (data && data.jsxVersion) ? data.jsxVersion : null;
    if (hostV && hostV === CURRENT_VERSION) {
        verEl.textContent = 'v' + CURRENT_VERSION;
        verEl.title = 'À jour';
        verEl.style.color = '';
    } else {
        // hostV null = old host script (no jsxVersion field) → definitely stale
        verEl.textContent = 'v' + CURRENT_VERSION + ' ⚠ host ' + (hostV || 'ancien');
        verEl.title = 'Le script hôte n\'est pas à jour — redémarre Premiere Pro';
        verEl.style.color = '#f0a030';
    }
}

// ---------------------------------------------------------------------------
// Settings management
// ---------------------------------------------------------------------------

/**
 * Load settings from localStorage, falling back to defaults.
 */
function loadSettings() {
    try {
        var raw = localStorage.getItem('flattenbins_settings');
        if (!raw) { return; }
        var parsed = JSON.parse(raw);
        if (parsed.binNames) {
            if (parsed.binNames.RUSHS)     { settings.binNames.RUSHS     = parsed.binNames.RUSHS;     }
            if (parsed.binNames.SEQUENCES) { settings.binNames.SEQUENCES = parsed.binNames.SEQUENCES; }
            if (parsed.binNames.AUDIOS)    { settings.binNames.AUDIOS    = parsed.binNames.AUDIOS;    }
            if (parsed.binNames.MEDIAS)    { settings.binNames.MEDIAS    = parsed.binNames.MEDIAS;    }
            if (parsed.binNames.MULTICAM)  { settings.binNames.MULTICAM  = parsed.binNames.MULTICAM;  }
            if (parsed.binNames.EFFETS)    { settings.binNames.EFFETS    = parsed.binNames.EFFETS;    }
        }
        if (typeof parsed.colorLabels    === 'boolean') { settings.colorLabels    = parsed.colorLabels;    }
        if (typeof parsed.preserveLabels === 'boolean') { settings.preserveLabels = parsed.preserveLabels; }
        if (typeof parsed.autoSave       === 'boolean') { settings.autoSave       = parsed.autoSave;       }
        if (typeof parsed.deleteEmpty  === 'boolean') { settings.deleteEmpty  = parsed.deleteEmpty;  }
        if (typeof parsed.onlyUnsorted === 'boolean') { settings.onlyUnsorted = parsed.onlyUnsorted; }
    } catch (e) {
        // Corrupt storage — use defaults silently
    }
}

/**
 * Persist current settings object to localStorage.
 */
function saveSettings() {
    // First sync settings from UI
    readSettingsFromUI();
    try {
        localStorage.setItem('flattenbins_settings', JSON.stringify(settings));
    } catch (e) {}
}

/**
 * Apply a settings object to the UI controls.
 * @param {object} s - settings object (same shape as DEFAULT_SETTINGS)
 */
function applySettingsToUI(s) {
    // Main panel checkboxes
    document.getElementById('chk-save').checked         = (s.autoSave     !== false);
    document.getElementById('chk-only-unsorted').checked = (s.onlyUnsorted === true);
    document.getElementById('chk-colors').checked        = (s.colorLabels  !== false);
    document.getElementById('chk-preserve').checked      = (s.preserveLabels !== false);
    document.getElementById('chk-empty').checked         = (s.deleteEmpty  === true);

    // Settings panel bin name inputs
    document.getElementById('set-rushs').value     = s.binNames.RUSHS     || 'RUSHS';
    document.getElementById('set-sequences').value = s.binNames.SEQUENCES || 'SÉQUENCES';
    document.getElementById('set-audios').value    = s.binNames.AUDIOS    || 'AUDIOS';
    document.getElementById('set-medias').value    = s.binNames.MEDIAS    || 'MÉDIAS';
    document.getElementById('set-multicam').value  = s.binNames.MULTICAM  || 'MULTICAM';
    document.getElementById('set-effets').value    = s.binNames.EFFETS    || 'EFFETS';
}

/**
 * Read the current UI state into the settings object.
 * @returns {object} the updated settings object
 */
function readSettingsFromUI() {
    settings.autoSave     = document.getElementById('chk-save').checked;
    settings.onlyUnsorted = document.getElementById('chk-only-unsorted').checked;
    settings.colorLabels    = document.getElementById('chk-colors').checked;
    settings.preserveLabels = document.getElementById('chk-preserve').checked;
    settings.deleteEmpty    = document.getElementById('chk-empty').checked;

    // Bin names: trim and fall back to default if empty
    var rVal  = document.getElementById('set-rushs').value.trim();
    var sVal  = document.getElementById('set-sequences').value.trim();
    var aVal  = document.getElementById('set-audios').value.trim();
    var mdVal = document.getElementById('set-medias').value.trim();
    var mcVal = document.getElementById('set-multicam').value.trim();
    var eVal  = document.getElementById('set-effets').value.trim();

    settings.binNames.RUSHS     = rVal  || DEFAULT_SETTINGS.binNames.RUSHS;
    settings.binNames.SEQUENCES = sVal  || DEFAULT_SETTINGS.binNames.SEQUENCES;
    settings.binNames.AUDIOS    = aVal  || DEFAULT_SETTINGS.binNames.AUDIOS;
    settings.binNames.MEDIAS    = mdVal || DEFAULT_SETTINGS.binNames.MEDIAS;
    settings.binNames.MULTICAM  = mcVal || DEFAULT_SETTINGS.binNames.MULTICAM;
    settings.binNames.EFFETS    = eVal  || DEFAULT_SETTINGS.binNames.EFFETS;

    return settings;
}

// ---------------------------------------------------------------------------
// Settings panel controls
// ---------------------------------------------------------------------------

function openSettings() {
    document.body.classList.add('settings-open');
}

function closeSettings() {
    saveSettings();
    document.body.classList.remove('settings-open');
    // Reset so user can re-analyze with new bin names
    setState('IDLE', 'Paramètres sauvegardés. Analysez à nouveau.');
}

function resetSettings() {
    applySettingsToUI(DEFAULT_SETTINGS);
}

/**
 * Immediate validation on settings inputs: mark invalid if empty after trim.
 * @param {HTMLInputElement} input
 */
function validateSettingInput(input) {
    if (input.value.trim().length === 0) {
        input.classList.add('invalid');
    } else {
        input.classList.remove('invalid');
    }
}

// ---------------------------------------------------------------------------
// Scaffold preset management
// ---------------------------------------------------------------------------

/**
 * Load the scaffold preset from localStorage, falling back to the default.
 */
function loadScaffold() {
    scaffoldPreset = cloneScaffold(DEFAULT_SCAFFOLD);
    scaffoldColors = true;
    try {
        var raw = localStorage.getItem('magicfolder_scaffold');
        if (!raw) { return; }
        var parsed = JSON.parse(raw);
        if (parsed && parsed.bins && parsed.bins.length) {
            var out = [];
            for (var i = 0; i < parsed.bins.length; i++) {
                var b = parsed.bins[i];
                if (!b || typeof b.name !== 'string') { continue; }
                out.push({
                    name:  b.name,
                    on:    (b.on !== false),
                    color: (typeof b.color === 'number') ? b.color : -1
                });
            }
            if (out.length) { scaffoldPreset = out; }
        }
        if (typeof parsed.colors === 'boolean') { scaffoldColors = parsed.colors; }
    } catch (e) {
        // corrupt storage — keep defaults
    }
}

/**
 * Persist the current scaffold preset to localStorage.
 */
function saveScaffold() {
    try {
        localStorage.setItem('magicfolder_scaffold', JSON.stringify({
            bins:   scaffoldPreset,
            colors: scaffoldColors
        }));
    } catch (e) {}
}

/**
 * Sync the scaffoldPreset model from the editor DOM (names + checkboxes).
 */
function readScaffoldFromUI() {
    var rows = document.querySelectorAll('#scaffold-rows .scaffold-row');
    var out  = [];
    for (var i = 0; i < rows.length; i++) {
        var chk  = rows[i].querySelector('input[type="checkbox"]');
        var txt  = rows[i].querySelector('input[type="text"]');
        var idx  = parseInt(rows[i].getAttribute('data-idx'), 10);
        var prev = (!isNaN(idx) && scaffoldPreset[idx]) ? scaffoldPreset[idx] : null;
        out.push({
            name:  txt ? txt.value : '',
            on:    chk ? chk.checked : true,
            color: (prev && typeof prev.color === 'number') ? prev.color : -1
        });
    }
    scaffoldPreset = out;
    var colChk = document.getElementById('chk-scaffold-colors');
    if (colChk) { scaffoldColors = colChk.checked; }
}

/**
 * Render the editable scaffold rows into #scaffold-rows from the model.
 */
function renderScaffoldRows() {
    var container = document.getElementById('scaffold-rows');
    if (!container) { return; }
    container.innerHTML = '';

    for (var i = 0; i < scaffoldPreset.length; i++) {
        var b   = scaffoldPreset[i];
        var row = document.createElement('div');
        row.className = 'scaffold-row';
        row.setAttribute('data-idx', String(i));

        // include checkbox
        var lbl = document.createElement('label');
        lbl.className = 'sc-chk-wrap';
        var chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = (b.on !== false);
        var box = document.createElement('span');
        box.className = 'chk-box';
        lbl.appendChild(chk);
        lbl.appendChild(box);

        // editable name
        var txt = document.createElement('input');
        txt.type = 'text';
        txt.value = b.name || '';
        txt.maxLength = 60;
        txt.placeholder = 'Nom du chutier';

        // remove button
        var rm = document.createElement('button');
        rm.className = 'sc-remove';
        rm.title = 'Supprimer';
        rm.innerHTML = '&times;';
        (function(index) {
            rm.addEventListener('click', function() { removeScaffoldRow(index); });
        })(i);

        row.appendChild(lbl);
        row.appendChild(txt);
        row.appendChild(rm);
        container.appendChild(row);
    }

    var colChk = document.getElementById('chk-scaffold-colors');
    if (colChk) { colChk.checked = scaffoldColors; }
}

function addScaffoldRow() {
    readScaffoldFromUI();
    scaffoldPreset.push({ name: '', on: true, color: -1 });
    renderScaffoldRows();
    // focus the new row's text input
    var rows = document.querySelectorAll('#scaffold-rows .scaffold-row');
    if (rows.length) {
        var last = rows[rows.length - 1].querySelector('input[type="text"]');
        if (last) { last.focus(); }
    }
}

function removeScaffoldRow(index) {
    readScaffoldFromUI();
    if (index >= 0 && index < scaffoldPreset.length) {
        scaffoldPreset.splice(index, 1);
    }
    renderScaffoldRows();
}

function resetScaffold() {
    scaffoldPreset = cloneScaffold(DEFAULT_SCAFFOLD);
    scaffoldColors = true;
    renderScaffoldRows();
}

function openScaffold() {
    renderScaffoldRows();
    document.body.classList.add('scaffold-open');
}

function closeScaffold() {
    readScaffoldFromUI();
    saveScaffold();
    document.body.classList.remove('scaffold-open');
}

/**
 * Build the JSON string passed to the ExtendScript createBins() function.
 * Only includes checked rows with a non-empty trimmed name.
 */
function buildScaffoldJson() {
    function esc(v) {
        return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    }
    var out = '{"colorLabels":' + (scaffoldColors ? 'true' : 'false') + ',"bins":[';
    var first = true;
    for (var i = 0; i < scaffoldPreset.length; i++) {
        var b = scaffoldPreset[i];
        if (!b.on) { continue; }
        var nm = (b.name || '').replace(/^\s+|\s+$/g, '');
        if (!nm) { continue; }
        if (!first) { out += ','; }
        out += '{"name":"' + esc(nm) + '","color":' +
               (typeof b.color === 'number' ? b.color : -1) + '}';
        first = false;
    }
    out += ']}';
    return out;
}

/**
 * Run createBins on the host with the current scaffold preset.
 * @param {function} [onDone] - optional callback after success
 */
function runCreateBins(onDone) {
    var json = buildScaffoldJson();

    // Guard: at least one valid bin selected
    if (json.indexOf('"name"') === -1) {
        setStatus('&#x26A0; Aucun chutier sélectionné.', 'warning');
        return;
    }

    setStatus('&#x1FA84; Création de la structure...', 'running');

    var script = 'createBins("' + json.replace(/"/g, '\\"') + '")';
    cs.evalScript(script, function(res) {
        var data = parseResponse(res);
        if (!data) {
            setStatus('&#x274C; EvalScript error — projet ouvert ?', 'error');
            return;
        }
        if (data.error === 'no_project') {
            setState('NO_PROJECT');
            return;
        }
        if (data.error) {
            setStatus('&#x274C; Erreur : ' + data.error, 'error');
            return;
        }
        var created = data.created || 0;
        var existed = data.existed || 0;
        var errors  = data.errors  || 0;
        var msg = '&#x2705; ' + created + ' chutier(s) créé(s)';
        if (existed > 0) { msg += ', ' + existed + ' déjà présent(s)'; }
        if (errors  > 0) { msg += ' <span style="color:#f0a030">(' + errors + ' erreur(s))</span>'; }
        setStatus(msg, 'success');

        // refresh project stats after structure changes
        setTimeout(init, 300);
        if (typeof onDone === 'function') { onDone(); }
    });
}

/**
 * One-click create from the main view (uses the saved preset directly).
 */
function doCreateStructure() {
    runCreateBins();
}

/**
 * Create from the editor view: sync + persist the preset first, then create
 * and close the editor.
 */
function doCreateStructureFromEditor() {
    readScaffoldFromUI();
    saveScaffold();
    runCreateBins(function() {
        document.body.classList.remove('scaffold-open');
    });
}

// ---------------------------------------------------------------------------
// Build opts JSON string manually (no JSON.stringify — ExtendScript can't
// reliably parse JSON produced by different JS engines in some PP versions)
// ---------------------------------------------------------------------------

/**
 * Build the optsJson string to pass to ExtendScript functions.
 * @param {object} s - settings object
 * @returns {string} JSON string
 */
function buildOptsJson(s) {
    function esc(v) {
        return String(v)
            .replace(/\\/g, '\\\\')
            .replace(/"/g,  '\\"');
    }
    var bn = s.binNames;

    // Collect which categories the user has checked
    var catKeys = ['RUSHS', 'SEQUENCES', 'AUDIOS', 'MEDIAS', 'MULTICAM', 'EFFETS'];
    var included = [];
    for (var i = 0; i < catKeys.length; i++) {
        var chkEl = document.getElementById('chk-cat-' + catKeys[i].toLowerCase());
        // if the checkbox exists and is checked (and not disabled), include it
        if (!chkEl || chkEl.checked) {
            included.push(catKeys[i]);
        }
    }

    var out = '{';
    out += '"binNames":{';
    out += '"RUSHS":"'     + esc(bn.RUSHS)     + '",';
    out += '"SEQUENCES":"' + esc(bn.SEQUENCES) + '",';
    out += '"AUDIOS":"'    + esc(bn.AUDIOS)    + '",';
    out += '"MEDIAS":"'    + esc(bn.MEDIAS)    + '",';
    out += '"MULTICAM":"'  + esc(bn.MULTICAM)  + '",';
    out += '"EFFETS":"'    + esc(bn.EFFETS)    + '"';
    out += '},';
    out += '"includeCategories":[';
    for (var j = 0; j < included.length; j++) {
        if (j > 0) { out += ','; }
        out += '"' + included[j] + '"';
    }
    out += '],';
    // Structure bins to keep even when empty (from the scaffold preset):
    // "delete empty bins" must never remove the base structure the user set up.
    out += '"protectedBinNames":[';
    var firstP = true;
    for (var p = 0; p < scaffoldPreset.length; p++) {
        var pName = (scaffoldPreset[p].name || '').replace(/^\s+|\s+$/g, '');
        if (!pName) { continue; }
        if (!firstP) { out += ','; }
        out += '"' + esc(pName) + '"';
        firstP = false;
    }
    out += '],';
    out += '"colorLabels":'    + (s.colorLabels    ? 'true' : 'false') + ',';
    out += '"preserveLabels":' + (s.preserveLabels ? 'true' : 'false') + ',';
    out += '"deleteEmpty":'    + (s.deleteEmpty    ? 'true' : 'false') + ',';
    out += '"onlyUnsorted":'   + (s.onlyUnsorted   ? 'true' : 'false');
    out += '}';
    return out;
}

// ---------------------------------------------------------------------------
// Parse the JSON string returned by evalScript (main thread JS can use
// JSON.parse — only ExtendScript on the host side cannot).
// ---------------------------------------------------------------------------

function parseResponse(res) {
    if (!res || res === 'undefined' || res === 'null' || res === 'EvalScript error.') {
        return null;
    }
    try {
        // Some PP/CEP versions wrap the result — find first { and last }
        var clean = res.trim();
        if (clean.charAt(0) !== '{') {
            var start = clean.indexOf('{');
            var end   = clean.lastIndexOf('}');
            if (start !== -1 && end !== -1) {
                clean = clean.substring(start, end + 1);
            } else {
                return null;
            }
        }
        return JSON.parse(clean);
    } catch (e) {
        return null;
    }
}

// ---------------------------------------------------------------------------
// Update analysis results UI
// ---------------------------------------------------------------------------

var CATEGORIES = [
    { key: 'RUSHS',     idSuffix: 'rushs'     },
    { key: 'SEQUENCES', idSuffix: 'sequences' },
    { key: 'AUDIOS',    idSuffix: 'audios'    },
    { key: 'MEDIAS',    idSuffix: 'medias'    },
    { key: 'MULTICAM',  idSuffix: 'multicam'  },
    { key: 'EFFETS',    idSuffix: 'effets'    }
];

function updateAnalysisUI(data) {
    var resultsDiv = document.getElementById('analysis-results');
    resultsDiv.classList.remove('hidden');

    var allSorted = true;

    for (var i = 0; i < CATEGORIES.length; i++) {
        var cat    = CATEGORIES[i];
        var total  = (data.counts      && data.counts[cat.key])      ? data.counts[cat.key]      : 0;
        var toSort = (data.toSortCounts && data.toSortCounts[cat.key]) ? data.toSortCounts[cat.key] : 0;

        var row        = document.getElementById('row-'          + cat.idSuffix);
        var badgeTotal = document.getElementById('badge-total-'  + cat.idSuffix);
        var badgeSort  = document.getElementById('badge-sort-'   + cat.idSuffix);
        var catChk     = document.getElementById('chk-cat-'      + cat.idSuffix);

        badgeTotal.textContent = total;

        if (toSort > 0) {
            badgeSort.textContent = toSort + ' à trier';
            badgeSort.classList.remove('hidden');
            allSorted = false;
            // Enable and check the category checkbox
            if (catChk) { catChk.disabled = false; catChk.checked = true; }
        } else {
            badgeSort.classList.add('hidden');
            // Nothing to sort in this category — disable the checkbox
            if (catChk) { catChk.disabled = true; catChk.checked = false; }
        }

        // Mute the row if count is 0
        if (total === 0) {
            row.classList.add('muted');
        } else {
            row.classList.remove('muted');
        }
    }

    if (data.toSort === 0 || allSorted) {
        setState('READY', 'Tout est déjà trié &#x2705;');
        document.getElementById('btn-execute').disabled = true;
    } else {
        setState('READY', 'Prêt à trier <strong>' + data.toSort + '</strong> élément(s)');
    }
}

// ---------------------------------------------------------------------------
// init()
// Called on window load — quick scan to get project status.
// ---------------------------------------------------------------------------
function init() {
    readSettingsFromUI(); // sync settings from UI before scanning
    var optsJson = buildOptsJson(settings);
    var script   = 'scanProject("' + optsJson.replace(/"/g, '\\"') + '")';

    cs.evalScript(script, function(res) {
        var data = parseResponse(res);

        if (!data) {
            setState('NO_PROJECT');
            return;
        }
        if (data.error === 'no_project') {
            setState('NO_PROJECT');
            return;
        }
        if (data.error) {
            setState('ERROR', 'Erreur : ' + data.error);
            return;
        }

        document.getElementById('proj-name').textContent = data.projectName || 'Projet sans nom';
        document.getElementById('proj-stats').textContent =
            data.total + ' élément(s) au total';

        syncHostVersion(data);
        setState('IDLE');
    });
}

// ---------------------------------------------------------------------------
// doAnalyze()
// ---------------------------------------------------------------------------
function doAnalyze() {
    setState('ANALYZING');
    readSettingsFromUI();

    var optsJson = buildOptsJson(settings);
    var script   = 'scanProject("' + optsJson.replace(/"/g, '\\"') + '")';

    cs.evalScript(script, function(res) {
        var data = parseResponse(res);

        if (!data) {
            setState('ERROR', '&#x274C; EvalScript error — projet ouvert ?');
            return;
        }
        if (data.error === 'no_project') {
            setState('NO_PROJECT');
            return;
        }
        if (data.error) {
            setState('ERROR', '&#x274C; Erreur : ' + data.error);
            return;
        }

        // Update project header
        document.getElementById('proj-name').textContent = data.projectName || 'Projet sans nom';
        document.getElementById('proj-stats').textContent =
            data.total + ' élément(s) au total';

        syncHostVersion(data);
        lastAnalysis = data;
        updateAnalysisUI(data);
    });
}

// ---------------------------------------------------------------------------
// doExecute()
// Optionally saves, then runs executeSort.
// ---------------------------------------------------------------------------
function doExecute() {
    readSettingsFromUI();

    if (settings.autoSave) {
        setState('SAVING');
        cs.evalScript('saveProject()', function(res) {
            if (!res || res === 'EvalScript error.') {
                setState('ERROR', '&#x274C; Impossible de sauvegarder le projet.');
                return;
            }
            if (res.indexOf('error:') === 0) {
                setState('ERROR', '&#x274C; Sauvegarde échouée : ' + res.substring(6));
                return;
            }
            runSort();
        });
    } else {
        runSort();
    }
}

/**
 * Internal: actually call executeSort after optional save.
 */
function runSort() {
    setState('SORTING');
    var optsJson = buildOptsJson(settings);
    var script   = 'executeSort("' + optsJson.replace(/"/g, '\\"') + '")';

    cs.evalScript(script, function(res) {
        var data = parseResponse(res);

        if (!data) {
            setState('ERROR', '&#x274C; EvalScript error — projet ouvert ?');
            return;
        }
        if (data.error === 'no_project') {
            setState('NO_PROJECT');
            return;
        }
        if (data.error) {
            setState('ERROR', '&#x274C; Erreur : ' + data.error);
            return;
        }

        // Build summary message
        var moved   = data.moved   || 0;
        var deleted = data.deleted || 0;
        var errors  = data.errors  || 0;
        var summary = '&#x2705; Terminé ! ' + moved + ' élément(s) trié(s)';
        if (deleted > 0) { summary += ', ' + deleted + ' bin(s) vide(s) supprimé(s)'; }
        if (errors  > 0) { summary += ' <span style="color:#f0a030">(' + errors + ' erreur(s))</span>'; }

        setState('DONE', summary);
    });
}

// ---------------------------------------------------------------------------
// Auto-update check
// Fetches version.json from GitHub, shows a badge if a newer version exists.
// Fails silently (no network = no notification).
// ---------------------------------------------------------------------------

/**
 * Compare two semver strings. Returns true if remote > local.
 * Simple numeric comparison on major.minor.patch.
 */
function isNewerVersion(local, remote) {
    var l = local.split('.').map(Number);
    var r = remote.split('.').map(Number);
    for (var i = 0; i < 3; i++) {
        var li = l[i] || 0;
        var ri = r[i] || 0;
        if (ri > li) { return true; }
        if (ri < li) { return false; }
    }
    return false;
}

function checkForUpdate() {
    try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', UPDATE_CHECK_URL + '?t=' + Date.now(), true);
        xhr.timeout = 5000;
        xhr.onreadystatechange = function() {
            if (xhr.readyState !== 4) { return; }
            if (xhr.status !== 200)  { return; }
            try {
                var data = JSON.parse(xhr.responseText);
                if (data && data.version && isNewerVersion(CURRENT_VERSION, data.version)) {
                    showUpdateBadge(data.version, data.downloadUrl || 'https://github.com/Romgaal/FlattenBins/releases/latest');
                }
            } catch (e) {}
        };
        xhr.send();
    } catch (e) {}
}

function showUpdateBadge(newVersion, url) {
    var header = document.getElementById('header');
    if (!header || document.getElementById('update-badge')) { return; }

    var badge = document.createElement('a');
    badge.id        = 'update-badge';
    badge.href      = url;
    badge.target    = '_blank';
    badge.title     = 'Mise à jour disponible — v' + newVersion;
    badge.innerHTML = '&#x2B06;';
    badge.style.cssText = [
        'display:flex', 'align-items:center', 'justify-content:center',
        'width:24px', 'height:24px',
        'background:#f0a030', 'border-radius:4px',
        'color:#1c1c1c', 'font-size:13px',
        'text-decoration:none', 'margin-right:4px',
        'flex-shrink:0', 'cursor:pointer'
    ].join(';');

    // Insert before the gear button
    var gear = document.getElementById('btn-settings');
    header.insertBefore(badge, gear);
}

// ---------------------------------------------------------------------------
// Window load — bootstrap
// ---------------------------------------------------------------------------
window.addEventListener('load', function() {
    // Show the running version in the panel header
    var verEl = document.getElementById('app-version');
    if (verEl) { verEl.textContent = 'v' + CURRENT_VERSION; }

    loadSettings();
    applySettingsToUI(settings);
    loadScaffold();
    init();
    // Check for update after a short delay (non-blocking)
    setTimeout(checkForUpdate, 2000);

    // Make each cat-row clickable to toggle its category checkbox
    var catRows = document.querySelectorAll('.cat-row');
    for (var i = 0; i < catRows.length; i++) {
        catRows[i].addEventListener('click', (function(row) {
            return function(e) {
                // Don't double-fire if user clicked directly on the label/input
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'LABEL') { return; }
                var chk = row.querySelector('.cat-chk');
                if (chk && !chk.disabled) {
                    chk.checked = !chk.checked;
                }
            };
        })(catRows[i]));
    }
});
