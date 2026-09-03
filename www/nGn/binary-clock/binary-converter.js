// binary-converter.js
// <binary-converter> — a self-contained text ↔ binary converter widget.
// Companion to <binary-clock>: same terminal face, same 8-bit space-separated
// dialect (see https://github.com/Professor-Codephreak/binarytotext).
// SWAP flips direction, COPY takes the result, SAVE downloads it as a
// timestamped .txt, OPEN (or drag-and-drop) imports a .txt into the input.
// Drag the frame to move, bottom-right grip to resize. Position, scale, and
// direction persist in localStorage per storage-key.
// Version: 1.1.0
// License: BANKON
'use strict';

(() => {
    if (typeof customElements === 'undefined' || customElements.get('binary-converter')) return;

    const MODES = ['text2bin', 'bin2text'];
    const MODE_LABELS = { text2bin: 'TXT→BIN', bin2text: 'BIN→TXT' };
    const MODE_TITLES = {
        text2bin: 'Converting text to binary — each character becomes one 8-bit byte. Click to convert binary back to text.',
        bin2text: 'Converting binary to text — space-separated 8-bit bytes become characters. Click to convert text to binary.'
    };
    const PLACEHOLDERS = {
        text2bin: 'type text here',
        bin2text: '01001000 01100101 01101100 01101100 01101111'
    };
    const EMPTY_OUT = { text2bin: 'binary appears here', bin2text: 'text appears here' };
    // What SAVE names the download: binary-YYYYMMDD-HHMMSS.txt / text-YYYYMMDD-HHMMSS.txt
    const FILE_STEM = { text2bin: 'binary', bin2text: 'text' };

    const DEFAULT_BASE = 20;
    const MIN_BASE = 12;
    const MAX_BASE = 48;
    const DRAG_THRESHOLD = 5;
    const MAX_FILE_BYTES = 1 << 20;   // 1 MiB: an OPENed file must fit a textarea comfortably
    const FEEDBACK_MS = 900;
    const VERSION = '1.1.0';
    const STORAGE_PREFIX = 'binary-converter:v1:';
    const FONT_LINK_ID = 'binary-clock-font-vt323'; // shared with <binary-clock>

    let autoIndex = 0;

    // DeltaVerse in-house: NO CDN. Upstream injects a Google Fonts <link> for VT323; this copy fetches
    // nothing (docs/CONVENTIONS.md, the clean-room policy). VT323 stays first in the stack for readers
    // who have it locally; everyone else gets the DeltaVerse mono chain.
    function ensureFontLoaded() { /* no-op: see above */ }

    // Colors follow the clock's custom properties so both widgets theme together.
    const STYLES = `
        * { box-sizing: border-box; margin: 0; padding: 0; }

        :host {
            --_c: var(--binary-clock-color, #00ff00);
            --_dim: var(--binary-clock-dim-color, #005000);
            --_bg: var(--binary-clock-bg, rgba(0, 20, 0, 0.9));
            --_glow: var(--_c);
            --_hi: #aaffaa;
            --_err: var(--binary-converter-error-color, #ffaa00);
            position: fixed;
            left: 0;
            top: 0;
            z-index: var(--binary-clock-z, 2147483000);
            display: block;
            width: max-content;
            font-size: var(--base-font-size, 20px);
            font-family: 'VT323', var(--dv-mono, ui-monospace, 'SF Mono', 'Fira Code', 'Cascadia Code'), 'Courier New', monospace;
            color: var(--_c);
            line-height: 1.4;
            cursor: grab;
            touch-action: none;
            user-select: none;
            -webkit-user-select: none;
        }
        :host(.light) {
            --_c: var(--binary-clock-color-light, #007700);
            --_dim: var(--binary-clock-dim-color-light, #77aa77);
            --_bg: var(--binary-clock-bg-light, rgba(240, 252, 240, 0.93));
            --_glow: rgba(0, 160, 0, 0.4);
            --_hi: #005500;
        }
        :host([hidden]) { display: none; }
        :host(.dragging) { cursor: grabbing; }

        .face {
            position: relative;
            padding: 0.6em 0.8em 0.8em;
            border: 0.069em solid var(--_c);
            background-color: var(--_bg);
            box-shadow: 0 0 0.52em var(--_glow);
            width: 17em;
            transition: box-shadow 0.25s ease-out, border-style 0.15s;
        }
        :host(.dragging) .face { box-shadow: 0 0 0.9em var(--_glow); }
        /* A file is being dragged over the widget: OPEN by drop. */
        :host(.drop) .face { border-style: dashed; box-shadow: 0 0 1.2em var(--_glow); }

        .head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.5em;
            padding-bottom: 0.4em;
            margin-bottom: 0.5em;
            border-bottom: 0.035em dashed var(--_dim);
        }
        .title {
            font-size: 0.8em;
            letter-spacing: 0.08em;
            text-shadow: 0 0 0.22em var(--_glow);
            white-space: nowrap;
        }
        .btns { display: flex; gap: 0.25em; }

        button {
            background-color: transparent;
            border: 0.058em solid var(--_c);
            color: var(--_c);
            text-shadow: 0 0 0.22em var(--_glow);
            padding: 0.12em 0.4em;
            font-family: inherit;
            font-size: 0.7em;
            cursor: pointer;
            transition: color 0.3s, border-color 0.3s, box-shadow 0.3s;
            border-radius: 0.174em;
            line-height: 1;
            white-space: nowrap;
        }
        button:hover { color: var(--_hi); border-color: var(--_hi); }
        button.active { box-shadow: 0 0 0.29em var(--_glow); }
        button:disabled { opacity: 0.45; cursor: default; }
        button:disabled:hover { color: var(--_c); border-color: var(--_c); }

        label {
            display: block;
            font-size: 0.7em;
            color: var(--_c);
            text-shadow: 0 0 0.22em var(--_glow);
            letter-spacing: 0.06em;
            margin-bottom: 0.15em;
        }

        textarea, .out {
            display: block;
            width: 100%;
            background: transparent;
            border: 0.058em solid var(--_dim);
            border-radius: 0.174em;
            color: var(--_c);
            font-family: inherit;
            font-size: 0.8em;
            line-height: 1.35;
            padding: 0.3em 0.4em;
            letter-spacing: 0.05em;
            /* Wrap between bytes where there are spaces; never split a byte
               unless a single run is wider than the box. */
            word-break: normal;
            overflow-wrap: anywhere;
            white-space: pre-wrap;
            overflow-y: auto;
            user-select: text;
            -webkit-user-select: text;
            scrollbar-width: thin;
            scrollbar-color: var(--_dim) transparent;
        }
        textarea {
            resize: vertical;
            height: 3.6em;
            min-height: 2.4em;
            max-height: 14em;
            cursor: text;
        }
        textarea:focus { outline: none; border-color: var(--_c); box-shadow: 0 0 0.29em var(--_glow); }
        textarea::placeholder { color: var(--_dim); }

        .out {
            min-height: 3.6em;
            max-height: 11em;
            margin-bottom: 0.1em;
            text-shadow: 0 0 0.2em var(--_glow);
            cursor: text;
        }
        .out.empty { color: var(--_dim); text-shadow: none; }
        .out.error { color: var(--_err); border-color: var(--_err); text-shadow: none; }

        .row { margin-bottom: 0.5em; }
        .foot { display: flex; align-items: center; justify-content: space-between; gap: 0.5em; }
        .count {
            font-size: 0.65em;
            color: var(--_dim);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            min-width: 0;
        }
        .foot .btns { flex-shrink: 0; }
        input[type="file"] { display: none; }

        .handle {
            position: absolute;
            width: 0.9em;
            height: 0.9em;
            opacity: 0;
            transition: opacity 0.25s;
            z-index: 6;
            right: -0.2em;
            bottom: -0.2em;
            cursor: nwse-resize;
            border-right: 0.07em solid var(--_c);
            border-bottom: 0.07em solid var(--_c);
        }
        :host(:hover) .handle, :host(.dragging) .handle { opacity: 0.75; }
        :host(:hover) .handle:hover { opacity: 1; }
        @media (pointer: coarse) {
            .handle { opacity: 0.3; width: 1.3em; height: 1.3em; }
        }
    `;

    const TEMPLATE = `
        <div class="face">
            <div class="head">
                <span class="title" id="title">TXT&#8594;BIN</span>
                <div class="btns">
                    <button id="swap-btn" title="Swap conversion direction">SWAP</button>
                    <button id="open-btn" title="Open a .txt file into the input (or drop one on the widget)">OPEN</button>
                    <button id="clear-btn" title="Clear">CLR</button>
                </div>
            </div>
            <div class="row">
                <label for="in" id="in-label">IN</label>
                <textarea id="in" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
            </div>
            <div class="row">
                <label for="out" id="out-label">OUT</label>
                <div class="out empty" id="out" role="status" aria-live="polite" aria-label="Conversion result" title="Click to select all"></div>
            </div>
            <div class="foot">
                <span class="count" id="count"></span>
                <div class="btns">
                    <button id="copy-btn" title="Copy the result to the clipboard">COPY</button>
                    <button id="save-btn" title="Download the result as a timestamped .txt file">SAVE</button>
                </div>
            </div>
            <input type="file" id="file-in" accept=".txt,.bin,.md,.csv,.log,text/plain" aria-hidden="true" tabindex="-1">
            <div class="handle" title="Drag to resize"></div>
        </div>
    `;

    let sharedSheet = null;
    try {
        sharedSheet = new CSSStyleSheet();
        sharedSheet.replaceSync(STYLES);
    } catch (e) {
        sharedSheet = null;
    }

    /** Text → space-separated 8-bit bytes (UTF-8, so non-ASCII works too). */
    function textToBinary(text) {
        const bytes = new TextEncoder().encode(text);
        const out = new Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) out[i] = bytes[i].toString(2).padStart(8, '0');
        return out.join(' ');
    }

    /**
     * Bytes → text. UTF-8 first (the dialect this widget writes); if the bytes
     * are not valid UTF-8 they are read one byte per character (Latin-1), which
     * is what the per-code-point Python CLIs in binarytotext produce for
     * U+0080–U+00FF — so `11101001` reads as `é` rather than a replacement mark.
     */
    function decodeBytes(bytes) {
        try {
            return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
        } catch (e) {
            let text = '';
            for (let i = 0; i < bytes.length; i += 4096) {
                text += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
            }
            return { text, encoding: 'latin1' };
        }
    }

    /**
     * Binary → text. Accepts 8-bit segments separated by any whitespace, longer
     * segments that are whole bytes (16, 24 … bits), an unbroken stream, and a
     * stream wrapped at arbitrary points (rows copied from a binary field)
     * provided the total is a whole number of bytes.
     * Returns {text, bytes, encoding, rejoined} or {error} naming the offending segment.
     */
    function binaryToText(input) {
        const s = String(input).trim();
        if (!s) return { text: '', bytes: 0, encoding: 'utf-8', rejoined: false };
        const tokens = s.split(/\s+/);
        for (const t of tokens) {
            if (!/^[01]+$/.test(t)) {
                return { error: `Error: invalid binary segment -> '${t}'. Only 0 and 1 are allowed.` };
            }
        }
        let words;
        let rejoined = false;
        if (tokens.every((t) => t.length % 8 === 0)) {
            words = tokens.flatMap((t) => t.match(/.{8}/g));
        } else {
            const all = tokens.join('');
            if (all.length % 8 !== 0) {
                if (tokens.length === 1) {
                    return { error: `Error: ${all.length} bits is not a whole number of 8-bit bytes.` };
                }
                const bad = tokens.find((t) => t.length % 8 !== 0);
                return { error: `Error: each segment must be 8 bits. Error at -> '${bad}' (${bad.length}). ${all.length} bits in total is not a whole number of bytes.` };
            }
            words = all.match(/.{8}/g); // a stream wrapped mid-byte: read it end to end
            rejoined = true;
        }
        const bytes = new Uint8Array(words.length);
        for (let i = 0; i < words.length; i++) bytes[i] = parseInt(words[i], 2);
        const decoded = decodeBytes(bytes);
        return { text: decoded.text, bytes: bytes.length, encoding: decoded.encoding, rejoined };
    }

    /** Local-time stamp for file names: YYYYMMDD-HHMMSS. */
    function timestamp(d = new Date()) {
        const p = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    }

    /** True when a file's content is nothing but bits and whitespace. */
    function looksBinary(text) {
        return /[01]/.test(text) && /^[01\s]+$/.test(text);
    }

    class BinaryConverterElement extends HTMLElement {
        static get version() { return VERSION; }
        static get observedAttributes() { return ['mode', 'theme']; }

        constructor() {
            super();
            const root = this.attachShadow({ mode: 'open' });
            root.innerHTML = TEMPLATE;
            if (sharedSheet) {
                root.adoptedStyleSheets = [sharedSheet];
            } else {
                const style = document.createElement('style');
                style.textContent = STYLES;
                root.prepend(style);
            }

            this._titleEl = root.getElementById('title');
            this._swapBtn = root.getElementById('swap-btn');
            this._openBtn = root.getElementById('open-btn');
            this._clearBtn = root.getElementById('clear-btn');
            this._copyBtn = root.getElementById('copy-btn');
            this._saveBtn = root.getElementById('save-btn');
            this._fileIn = root.getElementById('file-in');
            this._inEl = root.getElementById('in');
            this._outEl = root.getElementById('out');
            this._inLabel = root.getElementById('in-label');
            this._outLabel = root.getElementById('out-label');
            this._countEl = root.getElementById('count');
            this._handle = root.querySelector('.handle');

            this._mode = 'text2bin';
            this._theme = 'dark';
            this._base = DEFAULT_BASE;
            this._pos = { x: 0, y: 0 };
            this._pendingPos = null;
            this._autoPlaced = false;
            this._drag = null;
            this._saveTimer = null;
            this._initialized = false;
            this._result = '';         // the conversion result proper (never the placeholder)
            this._error = false;
            this._outPress = null;     // where a press on the output started, to tell click from drag-select
            this._dragDepth = 0;       // nested dragenter/dragleave bookkeeping for file drops

            this._onWindowResize = this._onWindowResize.bind(this);

            this._swapBtn.addEventListener('click', () => {
                this._setMode(this._mode === 'text2bin' ? 'bin2text' : 'text2bin');
            });
            this._openBtn.addEventListener('click', () => this._fileIn.click());
            this._fileIn.addEventListener('change', () => {
                const file = this._fileIn.files && this._fileIn.files[0];
                if (file) this._loadFile(file);
                this._fileIn.value = '';
            });
            this._clearBtn.addEventListener('click', () => {
                this._inEl.value = '';
                this._convert();
                this._inEl.focus();
            });
            this._copyBtn.addEventListener('click', () => this._copyResult());
            this._saveBtn.addEventListener('click', () => this._saveResult());
            this._inEl.addEventListener('input', () => this._convert());
            this._outEl.addEventListener('click', (e) => {
                // A plain click selects the whole result; a drag-select is left alone.
                const p = this._outPress;
                this._outPress = null;
                if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) >= DRAG_THRESHOLD) return;
                this._selectResult();
            });

            this.addEventListener('pointerdown', (e) => this._onPointerDown(e));
            this.addEventListener('pointermove', (e) => this._onPointerMove(e));
            this.addEventListener('pointerup', (e) => this._onPointerUp(e));
            this.addEventListener('pointercancel', (e) => this._onPointerUp(e));
            this.addEventListener('dragstart', (e) => e.preventDefault());
            // Drop a .txt anywhere on the widget to OPEN it.
            this.addEventListener('dragenter', (e) => this._onDragEnter(e));
            this.addEventListener('dragover', (e) => this._onDragOver(e));
            this.addEventListener('dragleave', (e) => this._onDragLeave(e));
            this.addEventListener('drop', (e) => this._onDrop(e));
        }

        // --- Lifecycle ---

        connectedCallback() {
            ensureFontLoaded();
            if (!this._initialized) {
                this._initialized = true;
                this._storageKey = this.getAttribute('storage-key') || `bcv${autoIndex++}`;
                this._restoreState();
                this._applyMode();
                this._applyTheme();
                this._convert();
                this._applyBase();
                this._placeInitially();
            }
            window.addEventListener('resize', this._onWindowResize);
        }

        disconnectedCallback() {
            window.removeEventListener('resize', this._onWindowResize);
            if (this._saveTimer) this._save();
        }

        attributeChangedCallback(name, oldValue, newValue) {
            if (!this._initialized || oldValue === newValue) return;
            if (name === 'mode') this._setMode(newValue, false);
            else if (name === 'theme') this._setTheme(newValue);
        }

        // --- Public API ---

        get mode() { return this._mode; }
        set mode(v) { this._setMode(String(v), false); }
        get theme() { return this._theme; }
        set theme(v) { this._setTheme(String(v)); }
        /** Current input text. */
        get value() { return this._inEl.value; }
        set value(v) { this._inEl.value = String(v ?? ''); this._convert(); }
        /** Current conversion result (empty string when the input is empty or invalid). */
        get result() { return this._error ? '' : this._result; }
        /** The error message currently shown, or null. */
        get error() { return this._error ? this._result : null; }
        /** File name SAVE would use right now, e.g. binary-20260828-002133.txt */
        get fileName() { return `${FILE_STEM[this._mode]}-${timestamp()}.txt`; }

        /** Convert without touching the widget: static-style helpers. */
        static toBinary(text) { return textToBinary(String(text)); }
        static toText(binary) { return binaryToText(binary); }

        /** Flip direction, feeding the current result back in (what SWAP does). */
        swap() { this._setMode(this._mode === 'text2bin' ? 'bin2text' : 'text2bin'); }
        /** Copy the result to the clipboard; resolves true on success. */
        copy() { return this._copyResult(); }
        /** Download the result as a timestamped .txt file. */
        save() { this._saveResult(); }
        /** Load a File/Blob (text) into the input, picking the direction from its content. */
        open(file) { return this._loadFile(file); }

        clearSavedState() {
            try { localStorage.removeItem(STORAGE_PREFIX + this._storageKey); } catch (e) { /* ignore */ }
        }

        // --- State ---

        _restoreState() {
            const saved = this._loadState();
            const mode = saved?.mode ?? this.getAttribute('mode');
            if (MODES.includes(mode)) this._mode = mode;
            const theme = saved?.theme ?? this.getAttribute('theme');
            if (theme === 'dark' || theme === 'light') this._theme = theme;
            const base = saved?.base ?? parseFloat(this.getAttribute('scale'));
            if (Number.isFinite(base)) this._base = Math.min(MAX_BASE, Math.max(MIN_BASE, base));
            const x = saved?.x ?? parseFloat(this.getAttribute('x'));
            const y = saved?.y ?? parseFloat(this.getAttribute('y'));
            if (Number.isFinite(x) && Number.isFinite(y)) this._pendingPos = { x, y };
        }

        _loadState() {
            if (this.hasAttribute('no-persist')) return null;
            try {
                const raw = localStorage.getItem(STORAGE_PREFIX + this._storageKey);
                if (!raw) return null;
                const state = JSON.parse(raw);
                return (state && state.v === 1) ? state : null;
            } catch (e) {
                return null;
            }
        }

        _save() {
            clearTimeout(this._saveTimer);
            this._saveTimer = null;
            if (this.hasAttribute('no-persist')) return;
            try {
                localStorage.setItem(STORAGE_PREFIX + this._storageKey, JSON.stringify({
                    v: 1,
                    x: Math.round(this._pos.x),
                    y: Math.round(this._pos.y),
                    base: Math.round(this._base * 100) / 100,
                    mode: this._mode,
                    theme: this._theme
                }));
            } catch (e) { /* storage full or unavailable */ }
        }

        _saveDebounced() {
            clearTimeout(this._saveTimer);
            this._saveTimer = setTimeout(() => this._save(), 200);
        }

        // --- Conversion ---

        /**
         * Switch direction. With `feed` (the SWAP button), the previous result
         * becomes the new input so a round trip is one click; the placeholder
         * and error text never are.
         */
        _setMode(mode, feed = true) {
            if (!MODES.includes(mode) || mode === this._mode) return;
            const prev = this.result;
            this._mode = mode;
            this._applyMode();
            if (feed && prev) this._inEl.value = prev;
            this._convert();
            this._save();
        }

        _applyMode() {
            this._titleEl.textContent = MODE_LABELS[this._mode];
            this._swapBtn.title = MODE_TITLES[this._mode];
            this._inEl.placeholder = PLACEHOLDERS[this._mode];
            const toBin = this._mode === 'text2bin';
            this._inLabel.textContent = toBin ? 'TEXT' : 'BINARY';
            this._outLabel.textContent = toBin ? 'BINARY' : 'TEXT';
            this._inEl.setAttribute('aria-label', toBin ? 'Text to convert' : 'Binary to convert');
        }

        _setTheme(theme) {
            if ((theme !== 'dark' && theme !== 'light') || theme === this._theme) return;
            this._theme = theme;
            this._applyTheme();
            this._save();
        }

        _applyTheme() {
            this.classList.toggle('light', this._theme === 'light');
        }

        _convert() {
            const input = this._inEl.value;
            this._error = false;
            if (!input.trim()) {
                this._result = '';
                this._outEl.textContent = EMPTY_OUT[this._mode];
                this._outEl.className = 'out empty';
                this._countEl.textContent = '';
                this._countEl.title = '';
            } else if (this._mode === 'text2bin') {
                const bin = textToBinary(input);
                const bytes = bin ? bin.split(' ').length : 0;
                const chars = [...input].length;
                this._showResult(bin, `${bytes} byte${bytes === 1 ? '' : 's'} · ${bytes * 8} bits · ${chars} char${chars === 1 ? '' : 's'}`);
            } else {
                const res = binaryToText(input);
                if (res.error) {
                    this._showError(res.error);
                } else {
                    const chars = [...res.text].length;
                    const notes = [`${chars} char${chars === 1 ? '' : 's'}`, `${res.bytes} byte${res.bytes === 1 ? '' : 's'}`];
                    if (res.encoding === 'latin1') notes.push('Latin-1');
                    if (res.rejoined) notes.push('rejoined at byte boundaries');
                    this._showResult(res.text, notes.join(' · '),
                        (res.encoding === 'latin1' ? 'Not valid UTF-8, so read one byte per character (Latin-1). ' : '')
                        + (res.rejoined ? 'Segments were not whole bytes, so the stream was read end to end.' : ''));
                }
            }
            this._copyBtn.disabled = this._saveBtn.disabled = !this.result;
            this._emitChange();
        }

        _showResult(text, count, countTitle = '') {
            this._result = text;
            this._outEl.textContent = text;
            this._outEl.className = 'out';
            this._countEl.textContent = count;
            this._countEl.title = countTitle;
        }

        _showError(message) {
            this._error = true;
            this._result = message;
            this._outEl.textContent = message;
            this._outEl.className = 'out error';
            this._countEl.textContent = '';
            this._countEl.title = '';
        }

        _flash(btn, label) {
            const prev = btn.dataset.label || btn.textContent;
            btn.dataset.label = prev;
            btn.textContent = label;
            btn.classList.add('active');
            clearTimeout(btn._flashTimer);
            btn._flashTimer = setTimeout(() => {
                btn.textContent = prev;
                btn.classList.remove('active');
            }, FEEDBACK_MS);
        }

        async _copyResult() {
            const text = this.result;
            if (!text) return false;
            let ok = false;
            try {
                await navigator.clipboard.writeText(text);
                ok = true;
            } catch (e) {
                ok = this._copyLegacy(text);
            }
            if (ok) {
                this._flash(this._copyBtn, 'OK');
            } else {
                // Clipboard blocked (insecure context, permissions): leave the
                // whole result selected so Ctrl+C / long-press finishes the job.
                this._selectResult();
                this._flash(this._copyBtn, 'SEL');
            }
            return ok;
        }

        _copyLegacy(text) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;';
                this.shadowRoot.appendChild(ta);
                ta.select();
                const ok = document.execCommand && document.execCommand('copy');
                ta.remove();
                return !!ok;
            } catch (e) {
                return false;
            }
        }

        _selectResult() {
            if (!this.result) return;
            try {
                const range = document.createRange();
                range.selectNodeContents(this._outEl);
                const sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(range);
            } catch (e) { /* selection unavailable */ }
        }

        /** Download the result as a .txt named by the moment it was saved. */
        _saveResult() {
            const text = this.result;
            if (!text) return;
            try {
                // Exactly the result, no trailing newline, so OPEN → SAVE → OPEN is byte-for-byte.
                const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = this.fileName;
                a.style.display = 'none';
                this.shadowRoot.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                this._flash(this._saveBtn, 'OK');
                this.dispatchEvent(new CustomEvent('binary-converter-save', {
                    bubbles: true, composed: true,
                    detail: { mode: this._mode, fileName: a.download, size: blob.size }
                }));
            } catch (e) {
                this._flash(this._saveBtn, 'ERR');
            }
        }

        /** Read a text file into the input; bits-only content switches to BIN→TXT. */
        async _loadFile(file) {
            if (!file || typeof file.text !== 'function') return false;
            if (file.size > MAX_FILE_BYTES) {
                this._showError(`Error: '${file.name || 'file'}' is ${Math.round(file.size / 1024)} KB; OPEN takes files up to ${MAX_FILE_BYTES / 1024} KB.`);
                this._copyBtn.disabled = this._saveBtn.disabled = true;
                return false;
            }
            let text;
            try {
                text = await file.text();
            } catch (e) {
                this._showError(`Error: could not read '${file.name || 'file'}'.`);
                this._copyBtn.disabled = this._saveBtn.disabled = true;
                return false;
            }
            const mode = looksBinary(text) ? 'bin2text' : 'text2bin';
            if (mode !== this._mode) this._setMode(mode, false);
            this._inEl.value = text;
            this._convert();
            this._flash(this._openBtn, 'OK');
            this.dispatchEvent(new CustomEvent('binary-converter-open', {
                bubbles: true, composed: true,
                detail: { mode: this._mode, fileName: file.name || '', size: file.size }
            }));
            return true;
        }

        _emitChange() {
            this.dispatchEvent(new CustomEvent('binary-converter-change', {
                bubbles: true,
                composed: true,
                detail: { mode: this._mode, value: this._inEl.value, result: this.result, error: this._error }
            }));
        }

        // --- File drop ---

        _hasFiles(e) {
            const types = e.dataTransfer && e.dataTransfer.types;
            return !!types && Array.prototype.includes.call(types, 'Files');
        }

        _onDragEnter(e) {
            if (!this._hasFiles(e)) return;
            e.preventDefault();
            this._dragDepth++;
            this.classList.add('drop');
        }

        _onDragOver(e) {
            if (!this._hasFiles(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        }

        _onDragLeave(e) {
            if (!this._hasFiles(e)) return;
            this._dragDepth = Math.max(0, this._dragDepth - 1);
            if (this._dragDepth === 0) this.classList.remove('drop');
        }

        _onDrop(e) {
            if (!this._hasFiles(e)) return;
            e.preventDefault();
            this._dragDepth = 0;
            this.classList.remove('drop');
            const file = e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) this._loadFile(file);
        }

        // --- Placement / drag / resize ---

        _placeInitially() {
            this.style.visibility = 'hidden';
            requestAnimationFrame(() => {
                if (!this.isConnected) { this.style.visibility = ''; return; }
                const rect = this.getBoundingClientRect();
                const pos = this._pendingPos || {
                    x: Math.max(0, window.innerWidth - rect.width - 40),
                    y: Math.max(0, window.innerHeight - rect.height - 60)
                };
                this._autoPlaced = !this._pendingPos;
                this._pendingPos = null;
                this._pos = this._clampPos(pos, rect);
                this._applyPos();
                this.style.visibility = '';
            });
        }

        _clampPos(pos, rect) {
            const r = rect || this.getBoundingClientRect();
            return {
                x: Math.max(0, Math.min(pos.x, window.innerWidth - r.width)),
                y: Math.max(0, Math.min(pos.y, window.innerHeight - r.height))
            };
        }

        _applyPos() {
            this.style.left = `${this._pos.x}px`;
            this.style.top = `${this._pos.y}px`;
        }

        _applyBase() {
            this.style.setProperty('--base-font-size', `${this._base}px`);
        }

        _onWindowResize() {
            this._pos = this._clampPos(this._pos);
            this._applyPos();
            this._saveDebounced();
        }

        _onPointerDown(e) {
            if (this._drag || e.button !== 0) return;
            const path = e.composedPath();
            // The text field and buttons keep their native behavior.
            if (path.some((n) => n.tagName === 'BUTTON' || n.tagName === 'TEXTAREA')) return;
            const onHandle = path.includes(this._handle);
            // Selecting the output text must not drag the widget.
            if (!onHandle && path.includes(this._outEl)) {
                this._outPress = { x: e.clientX, y: e.clientY };
                return;
            }

            const rect = this.getBoundingClientRect();
            this._drag = {
                mode: onHandle ? 'resize' : 'move',
                pointerId: e.pointerId,
                active: onHandle,
                startX: e.clientX,
                startY: e.clientY,
                startPos: { ...this._pos },
                startBase: this._base,
                centerX: rect.left + rect.width / 2,
                centerY: rect.top + rect.height / 2
            };
            if (this._drag.active) this.classList.add('dragging');
            this.setPointerCapture(e.pointerId);
            e.preventDefault();
        }

        _onPointerMove(e) {
            const d = this._drag;
            if (!d || e.pointerId !== d.pointerId) return;
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY;
            if (!d.active) {
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                d.active = true;
                this.classList.add('dragging');
            }
            if (d.mode === 'move') {
                this._pos = this._clampPos({ x: d.startPos.x + dx, y: d.startPos.y + dy });
                this._applyPos();
            } else {
                const startDiag = Math.hypot(d.startX - d.centerX, d.startY - d.centerY) || 1;
                const newDiag = Math.hypot(e.clientX - d.centerX, e.clientY - d.centerY);
                this._base = Math.min(MAX_BASE, Math.max(MIN_BASE, d.startBase * (newDiag / startDiag)));
                this._applyBase();
                this._pos = this._clampPos(this._pos);
                this._applyPos();
            }
            this._saveDebounced();
        }

        _onPointerUp(e) {
            const d = this._drag;
            if (!d || e.pointerId !== d.pointerId) return;
            const wasActive = d.active;
            this._drag = null;
            this.classList.remove('dragging');
            if (wasActive) this._save();
        }
    }

    customElements.define('binary-converter', BinaryConverterElement);
})();
