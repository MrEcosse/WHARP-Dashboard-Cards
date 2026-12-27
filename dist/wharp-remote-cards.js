/*
 * WHARP - Remote cards for Home Assistant dashboards
 * Build: 2026-12-27 10:38
 *
 * Seven dashboard cards, each one segment of a remote control. Put them next to each other,
 * one above the other or side by side, and they join into a single remote.
 *
 *   custom:wharp-head-card        Power, the running activity and a "key sent" light
 *   custom:wharp-dpad-card        Arrows round OK, with four corner keys
 *   custom:wharp-transport-card   Play, pause, skip and so on
 *   custom:wharp-volume-card      Volume, mute and channel
 *   custom:wharp-numpad-card      0 to 9 and two extra keys
 *   custom:wharp-keys-card        Any other WHARP keys (the four colours by default)
 *   custom:wharp-activity-card    The Activity Selector's options as keys
 * Segments join when they have the same finish.
 *
 * Every key is sent through the room's "WHARP - Send Key" script, so the Router handles it
 * exactly like a press on a physical remote. The cards never talk to equipment themselves.
 *
 * No build step and no dependencies: this file is the source.
 * https://github.com/MrEcosse/WHARP-Dashboard-Cards
 */

const VERSION = "0.1.1";

// ------------------------------------------------------------------------------- key names
// WHARP key name -> how it looks. Names are those in docs/key-names.md. Any other name still
// works: it shows as text.
const KEYS = {
  power: { icon: "mdi:power", name: "Power" },
  up: { icon: "mdi:chevron-up", name: "Up" },
  down: { icon: "mdi:chevron-down", name: "Down" },
  left: { icon: "mdi:chevron-left", name: "Left" },
  right: { icon: "mdi:chevron-right", name: "Right" },
  ok: { text: "OK", name: "OK" },
  back: { icon: "mdi:arrow-u-left-top", name: "Back" },
  home: { icon: "mdi:home", name: "Home" },
  menu: { icon: "mdi:menu", name: "Menu" },
  escape: { text: "Exit", name: "Exit" },
  play: { icon: "mdi:play", name: "Play" },
  pause: { icon: "mdi:pause", name: "Pause" },
  play_pause: { icon: "mdi:play-pause", name: "Play/pause" },
  stop: { icon: "mdi:stop", name: "Stop" },
  rewind: { icon: "mdi:rewind", name: "Rewind" },
  fast_forward: { icon: "mdi:fast-forward", name: "Fast forward" },
  previous: { icon: "mdi:skip-previous", name: "Previous" },
  next: { icon: "mdi:skip-next", name: "Next" },
  record: { icon: "mdi:record", name: "Record", color: "#e5484d" },
  eject: { icon: "mdi:eject", name: "Eject" },
  volume_up: { icon: "mdi:plus", name: "Volume up" },
  volume_down: { icon: "mdi:minus", name: "Volume down" },
  mute: { icon: "mdi:volume-mute", name: "Mute" },
  channel_up: { icon: "mdi:chevron-up", name: "Channel up" },
  channel_down: { icon: "mdi:chevron-down", name: "Channel down" },
  red: { bar: "#e5484d", name: "Red" },
  green: { bar: "#30a46c", name: "Green" },
  yellow: { bar: "#f5c518", name: "Yellow" },
  blue: { bar: "#3b82f6", name: "Blue" },
  guide: { icon: "mdi:television-guide", name: "Guide" },
  captions: { icon: "mdi:closed-caption-outline", name: "Subtitles" },
  search: { icon: "mdi:magnify", name: "Search" },
  voice: { icon: "mdi:microphone", name: "Voice" },
  browser: { icon: "mdi:web", name: "Browser" },
  mail: { icon: "mdi:email-outline", name: "Mail" },
  calculator: { icon: "mdi:calculator", name: "Calculator" },
  files: { icon: "mdi:folder-outline", name: "Files" },
  player: { icon: "mdi:music", name: "Media player" },
  zoom_in: { icon: "mdi:magnify-plus-outline", name: "Zoom in" },
  zoom_out: { icon: "mdi:magnify-minus-outline", name: "Zoom out" },
  backspace: { icon: "mdi:backspace-outline", name: "Backspace" },
  enter: { icon: "mdi:keyboard-return", name: "Enter" },
};
for (let i = 1; i <= 8; i++) KEYS[`activity_${i}`] = { text: `A${i}`, name: `Activity ${i}` };
for (let i = 0; i <= 9; i++) KEYS[i] = { text: String(i), name: String(i), digit: true };

const TRANSPORT_DEFAULT = ["previous", "play_pause", "next", "rewind", "stop", "fast_forward"];
const COLOUR_KEYS = ["red", "green", "yellow", "blue"];
const TRANSPORT_KEYS = ["previous", "rewind", "play", "pause", "play_pause", "stop", "fast_forward", "next", "record", "eject"];

// Volume hold-to-repeat, with the same timing as the WHARP receiver (wharp_remote.h), so a
// held key on screen feels like a held key on the remote.
const HOLD_DELAY = 500, HOLD_SLOWEST = 350, HOLD_FASTEST = 80, HOLD_RAMP = 3000;
// Presses allowed to be on their way at once while holding, so a slow connection cannot
// pile up volume steps that arrive after the finger has lifted.
const HOLD_IN_FLIGHT = 2;

const FINISHES = [
  { value: "graphite", label: "Graphite" },
  { value: "silver", label: "Silver" },
  { value: "carrot", label: "WHARP orange" },
  { value: "theme", label: "Match my dashboard theme" },
];

// --------------------------------------------------------------------- segments that touch
// Every segment on the page. Two segments of a remote join when their edges face each other
// across a normal dashboard gap. That is measured on screen, so it works the same in a
// sections view, in horizontal and vertical stacks, and in a grid card.
const segments = new Set();
const MAX_GAP = 14; // px; Home Assistant puts 8 between cards, 32 between sections
const MIN_OVERLAP = 24; // px of shared edge before two segments count as neighbours
let joinQueued = false;
let joinedAt = 0;

const scopeOf = (el) => {
  // Cards in a dialog (the card editor's preview) must not join cards behind it, and the card
  // picker's samples must not join at all.
  for (let n = el; n; n = n.assignedSlot || n.parentNode || n.host) {
    const tag = n.localName || "";
    if (tag.includes("card-picker")) return el;
    if (tag.includes("dialog")) return n;
  }
  return document;
};

const queueJoin = () => {
  if (joinQueued) return;
  joinQueued = true;
  requestAnimationFrame(() => {
    joinQueued = false;
    joinedAt = performance.now();
    joinSegments();
  });
};
window.addEventListener("resize", queueJoin);

function joinSegments() {
  const list = [];
  for (const el of segments) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) list.push({ el, r, scope: scopeOf(el), sides: {}, gap: 0 });
  }
  const covers = (s, x, y) => list.some((o) => o.scope === s.scope && o.el.joins && o.el.finish === s.el.finish &&
    x > o.r.left && x < o.r.right && y > o.r.top && y < o.r.bottom);

  for (const a of list) {
    const bridges = [];
    const n = { top: [], right: [], bottom: [], left: [] };
    for (const b of list) {
      if (a === b || a.scope !== b.scope || !a.el.joins || !b.el.joins || a.el.finish !== b.el.finish) continue;
      const v = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      const h = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const near = (g) => g > -2 && g <= MAX_GAP;
      if (v >= MIN_OVERLAP && near(b.r.left - a.r.right)) n.right.push([b, b.r.left - a.r.right]);
      else if (v >= MIN_OVERLAP && near(a.r.left - b.r.right)) n.left.push([b, a.r.left - b.r.right]);
      else if (h >= MIN_OVERLAP && near(b.r.top - a.r.bottom)) n.bottom.push([b, b.r.top - a.r.bottom]);
      else if (h >= MIN_OVERLAP && near(a.r.top - b.r.bottom)) n.top.push([b, a.r.top - b.r.bottom]);
    }
    // Each segment fills the gap to its right and below; its neighbours do the same.
    for (const [b, g] of n.right) {
      const t = Math.max(a.r.top, b.r.top), e = Math.min(a.r.bottom, b.r.bottom);
      bridges.push({ x: a.r.width, y: t - a.r.top, w: g, h: e - t, seam: "v" });
    }
    for (const [b, g] of n.bottom) {
      const l = Math.max(a.r.left, b.r.left), e = Math.min(a.r.right, b.r.right);
      bridges.push({ x: l - a.r.left, y: a.r.height, w: e - l, h: g, seam: "h" });
    }
    // A corner is square when a neighbour touches it, and the small hole where three or four
    // segments meet is filled.
    const touch = (side, at) => n[side].some(([b]) => (side === "top" || side === "bottom")
      ? at > b.r.left - 2 && at < b.r.right + 2 : at > b.r.top - 2 && at < b.r.bottom + 2);
    const square = {};
    for (const [corner, v, h] of [["tl", "top", "left"], ["tr", "top", "right"], ["br", "bottom", "right"], ["bl", "bottom", "left"]]) {
      const byV = touch(v, a.r[h]), byH = touch(h, a.r[v]);
      square[corner] = byV || byH;
      if (byV && byH) {
        const gx = n[h][0][1], gy = n[v][0][1];
        const right = h === "right", down = v === "bottom";
        if (covers(a, a.r[h] + (right ? gx + 3 : -gx - 3), a.r[v] + (down ? gy + 3 : -gy - 3)))
          bridges.push({ x: right ? a.r.width : -gx, y: down ? a.r.height : -gy, w: gx, h: gy });
      }
    }
    a.square = square;
    a.bridges = bridges;
  }
  for (const s of list) s.el.applyJoin(s.square, s.bridges);
}

// ---------------------------------------------------------------------------------- styles
const STYLE = `
:host { display: block; height: 100%; }
* { box-sizing: border-box; }
.wrap { position: relative; height: 100%; -webkit-tap-highlight-color: transparent;
  --body: #1c1e22; --key: #2e3137; --key-hi: rgba(255,255,255,.09); --key-lo: rgba(0,0,0,.45);
  --ink: #eceef1; --soft: #9aa0a9; --seam: rgba(0,0,0,.34); --lit: #fea419; --lit-ink: #1c1206; --bad: #e5484d;
  color: var(--ink); font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, system-ui, sans-serif)); }
.wrap.silver { --body: #cfd2d7; --key: #f2f3f5; --key-hi: #fff; --key-lo: rgba(40,46,56,.28);
  --ink: #24272c; --soft: #565c66; --seam: rgba(40,46,56,.16); --lit: #f8730f; --lit-ink: #1c1206; }
.wrap.carrot { --body: #f77a12; --key: #26201c; --key-hi: rgba(255,255,255,.12); --key-lo: rgba(110,40,0,.5);
  --ink: #fff3e2; --soft: #3c1a00; --seam: rgba(120,44,0,.26); --lit: #ffd56b; --lit-ink: #2a1400; }
.wrap.theme { --body: var(--ha-card-background, var(--card-background-color, #fff));
  --key: color-mix(in srgb, var(--primary-text-color, #212121) 9%, transparent); --key-hi: transparent; --key-lo: transparent;
  --ink: var(--primary-text-color, #212121); --soft: var(--secondary-text-color, #727272);
  --seam: var(--divider-color, rgba(0,0,0,.12)); --lit: var(--primary-color, #03a9f4); --lit-ink: var(--text-primary-color, #fff);
  --bad: var(--error-color, #db4437); }
.body { position: absolute; inset: 0; background: var(--body); border-radius: 24px; }
.bridge { position: absolute; background: var(--body); pointer-events: none; }
.bridge.h::after, .bridge.v::after { content: ""; position: absolute; background: var(--seam); }
.bridge.h::after { left: 14px; right: 14px; top: calc(50% - .5px); height: 1px; }
.bridge.v::after { top: 14px; bottom: 14px; left: calc(50% - .5px); width: 1px; }
.face { position: absolute; inset: 0; padding: 10px; }
button { font: inherit; color: inherit; border: 0; margin: 0; padding: 0; background: none; cursor: pointer;
  touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
button:focus { outline: none; }
.key { position: relative; display: flex; align-items: center; justify-content: center; min-width: 0; overflow: hidden;
  background: var(--key); border-radius: 14px; box-shadow: inset 0 1px 0 var(--key-hi), 0 1px 2px var(--key-lo);
  font-weight: 500; font-size: 15px; line-height: 1.15; transition: background-color .18s, color .18s, transform .06s; }
.key.round { border-radius: 50%; }
.key.digit { font-size: 21px; font-weight: 400; }
.key ha-icon { --mdc-icon-size: 24px; --ha-icon-size: 24px; display: flex; pointer-events: none; }
.key.small ha-icon { --mdc-icon-size: 20px; --ha-icon-size: 20px; }
.key .label { padding: 0 6px; text-align: center; overflow: hidden; pointer-events: none; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.key .bar { width: 46%; max-width: 38px; height: 6px; border-radius: 3px; pointer-events: none; }
.key:active { transform: scale(.95); }
.key.on { background: var(--lit); color: var(--lit-ink); }
.key.sent, .arrow.sent { background: var(--lit); color: var(--lit-ink); transition-duration: 0s; }
.key.failed, .arrow.failed { background: var(--bad); color: #fff; transition-duration: 0s; }
.key:focus-visible, .rocker button:focus-visible { box-shadow: inset 0 0 0 2px var(--lit); }
.arrow:focus-visible { color: var(--lit); }
.power { color: #ff6166; }
.silver .power { color: #cf2f35; }
.theme .power { color: var(--error-color, #db4437); }
.grid.names .key { font-size: inherit; }
.grid.names .label { padding: 0 4px; }
.grid { display: grid; width: 100%; height: 100%; justify-content: center; align-content: center; }
.message { display: flex; align-items: center; justify-content: center; height: 100%; text-align: center;
  font-size: 13px; line-height: 1.3; color: var(--soft); }

.head { display: flex; align-items: center; gap: 12px; height: 100%; padding: 0 4px; }
.head .key { flex: none; }
.head .screen { flex: 1; min-width: 0; line-height: 1.25; }
.head .room { font-size: 12px; color: var(--soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.head .now { font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.carrot .head .now { color: #2a1400; }
.led { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--soft); opacity: .45; transition: background-color .3s, opacity .3s; }
.led.on { background: #30c46c; opacity: 1; }
.led.sent { background: var(--lit); opacity: 1; transition-duration: 0s; }
.carrot .led.sent { background: #fff; }
.led.failed { background: var(--bad); opacity: 1; transition-duration: 0s; }

.pad { position: relative; width: 100%; height: 100%; }
.pad > * { position: absolute; }
.ring { border-radius: 50%; overflow: hidden; background: var(--key); box-shadow: inset 0 1px 0 var(--key-hi), 0 1px 3px var(--key-lo); }
.arrow { position: absolute; inset: 0; width: 100%; height: 100%; transition: background-color .18s, color .18s; }
.arrow ha-icon { position: absolute; --mdc-icon-size: 28px; --ha-icon-size: 28px; display: flex; pointer-events: none; }
.arrow.up { clip-path: polygon(0 0, 100% 0, 50% 50%); }
.arrow.right { clip-path: polygon(100% 0, 100% 100%, 50% 50%); }
.arrow.down { clip-path: polygon(0 100%, 100% 100%, 50% 50%); }
.arrow.left { clip-path: polygon(0 0, 0 100%, 50% 50%); }
.arrow.up ha-icon { top: 5%; left: calc(50% - 14px); }
.arrow.down ha-icon { bottom: 5%; left: calc(50% - 14px); }
.arrow.left ha-icon { left: 5%; top: calc(50% - 14px); }
.arrow.right ha-icon { right: 5%; top: calc(50% - 14px); }
.ring .key.ok { position: absolute; inset: 27%; border-radius: 50%; font-size: 17px; background: var(--key); box-shadow: 0 0 0 4px var(--body), inset 0 1px 0 var(--key-hi); }
.theme .ring .key.ok { background: var(--body); box-shadow: 0 0 0 2px var(--seam); }
.ring .key.ok.sent { background: var(--lit); }
.ring .key.ok.failed { background: var(--bad); }

.rockers { display: flex; justify-content: center; align-items: center; gap: 10px; height: 100%; }
.rocker { display: flex; flex-direction: column; flex: 1 1 0; min-width: 0; max-width: 72px; height: 100%; max-height: 190px; overflow: hidden;
  background: var(--key); border-radius: 22px; box-shadow: inset 0 1px 0 var(--key-hi), 0 1px 2px var(--key-lo); }
.rocker button { flex: 1; min-width: 0; min-height: 0; border-radius: 0; box-shadow: none; background: none; }
.rocker button:active { transform: none; }
.rocker button.sent { background: var(--lit); }
.rocker button.failed { background: var(--bad); }
.rocker span.tag { flex: none; align-self: center; font-size: 11px; font-weight: 500; letter-spacing: .03em; color: var(--ink); opacity: .72; }
.rockers.across .rocker { flex-direction: row-reverse; max-width: 190px; max-height: 60px; }
.rockers > .key { flex: 0 1 52px; min-width: 0; aspect-ratio: 1; }
.rockers.across > .key { flex: none; height: 100%; max-height: 52px; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

// ------------------------------------------------------------------------------ small tools
const make = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.append(e);
  return e;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keyList = (v) => (Array.isArray(v) ? v : [v]).filter((k) => k !== undefined && k !== null && k !== "");
const domainOf = (id) => String(id || "").split(".")[0];
const missing = (s) => !s || s.state === "unavailable" || s.state === "unknown";

// A Send Key script is known by its fields: it is the only WHARP script that takes both a key
// and a remote (a Device Mapper takes only a key).
const sendKeyScripts = (hass) => Object.entries(hass?.services?.script || {})
  .filter(([, s]) => s?.fields && "key" in s.fields && "remote" in s.fields)
  .map(([n]) => `script.${n}`).filter((id) => hass.states[id]).sort();

// The columns that give n keys the best shape in w x h.
const bestColumns = (n, w, h, gap, allowed, widest = 96) => {
  let best = 1, score = -1;
  for (const c of allowed || Array.from({ length: n }, (_, i) => i + 1)) {
    const rows = Math.ceil(n / c);
    const kw = Math.min(widest, (w - (c - 1) * gap) / c), kh = Math.min(60, (h - (rows - 1) * gap) / rows);
    if (kw <= 0 || kh <= 0) continue;
    // The short side matters most, then the area; an uneven last row costs a little.
    const s = Math.min(kw, kh * 1.25) * 100 + Math.min(kw * kh, 5760) / 50 - (n % c ? 700 : 0);
    if (s > score) { score = s; best = c; }
  }
  return best;
};

// -------------------------------------------------------------------------------- the base
class WharpSegment extends HTMLElement {
  static rows = 2;
  static minRows = 1;
  static minColumns = 3;
  static sendsKeys = true;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._resize = new ResizeObserver(() => { this._layout(); queueJoin(); });
  }

  // ---- Home Assistant's side
  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("WHARP: this card has no configuration");
    for (const [field, domains] of [["script", ["script"]], ["activity_entity", ["input_select", "select"]], ["media_player", ["media_player"]]]) {
      if (config[field] && !domains.includes(domainOf(config[field])))
        throw new Error(`WHARP: "${field}" must be ${domains.map((d) => `${d}.…`).join(" or ")}`);
    }
    if (config.finish && !FINISHES.some((f) => f.value === config.finish))
      throw new Error(`WHARP: "finish" must be one of ${FINISHES.map((f) => f.value).join(", ")}`);
    this._config = config;
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._update();
    // Something other than a WHARP card may have appeared between two segments.
    if (performance.now() - joinedAt > 1000) queueJoin();
  }
  get hass() { return this._hass; }

  // Home Assistant sets this to "grid" in a sections view, where the grid decides the height.
  // Anywhere else the card needs a height of its own.
  set layout(v) { this._viewLayout = v; this._height(); }
  get layout() { return this._viewLayout; }

  getCardSize() { return Math.ceil((this.constructor.rows * 64) / 50); }
  getGridOptions() {
    const c = this.constructor;
    return { columns: 6, rows: c.rows, min_columns: c.minColumns, min_rows: c.minRows };
  }

  connectedCallback() {
    segments.add(this);
    this._resize.observe(this);
    queueJoin();
  }
  disconnectedCallback() {
    segments.delete(this);
    this._resize.disconnect();
    this._holding = null;
    queueJoin();
  }

  get joins() { return !!this._config && this._config.join !== false; }
  get finish() { return this._config?.finish || "graphite"; }
  get demo() { return this._config?.demo === true; }

  // ---- drawing
  _height() {
    this.style.minHeight = this._viewLayout === "grid" ? "" : `${this.constructor.rows * 64 - 8}px`;
  }

  _build() {
    this._height();
    const root = this.shadowRoot;
    root.textContent = "";
    make("style", "", root).textContent = STYLE;
    this._wrap = make("div", `wrap ${this.finish}`, root);
    this._bridges = make("div", "", this._wrap);
    this._body = make("div", "body", this._wrap);
    this._face = make("div", "face", this._wrap);
    this._buttons = new Map();
    this._drawn = undefined;
    this._joined = undefined; // the new body starts round, so its joins must be applied again
    if (this.constructor.sendsKeys && !this._config.script && !this.demo) {
      make("div", "message", this._face).textContent = "Choose this room's Send Key script, or turn on Demo";
    } else {
      this._draw();
      this._layout();
      if (this._hass) this._update();
    }
    queueJoin();
  }
  _draw() {}
  _update() {}
  _layout() {}

  applyJoin(square, bridges) {
    if (!this._body) return;
    const now = JSON.stringify([square, bridges]);
    if (this._joined === now && this._bridges.childElementCount === bridges.length) return;
    this._joined = now;
    this._body.style.borderRadius = ["tl", "tr", "br", "bl"].map((c) => (square[c] ? "0" : "24px")).join(" ");
    this._bridges.textContent = "";
    for (const b of bridges) {
      const e = make("div", `bridge ${b.seam || ""}`, this._bridges);
      // Reach just under the segments on both sides, or a hairline shows on screens where the
      // gap does not land on whole pixels.
      const ox = b.seam === "h" ? 0 : 1.5, oy = b.seam === "v" ? 0 : 1.5;
      Object.assign(e.style, { left: `${b.x - ox}px`, top: `${b.y - oy}px`, width: `${b.w + 2 * ox}px`, height: `${b.h + 2 * oy}px` });
    }
  }

  // The room inside the segment.
  _room() { return { w: this.clientWidth - 20, h: this.clientHeight - 20 }; }

  // One key. `spec` is a WHARP key name, or { key, label, icon, color } for one of your own.
  _key(spec, parent, cls = "") {
    const own = typeof spec === "object" ? spec : { key: spec };
    const key = String(own.key ?? "");
    const look = KEYS[key] || {};
    const b = make("button", `key ${look.digit ? "digit" : ""} ${key === "power" ? "power" : ""} ${cls}`, parent);
    b.type = "button";
    const name = own.label || look.name || key;
    b.setAttribute("aria-label", name);
    b.title = name;
    const icon = own.icon || (own.label ? undefined : look.icon);
    const bar = !own.icon && !own.label && (own.color || look.bar);
    if (icon) this._icon(icon, b);
    else if (bar) make("span", "bar", b).style.background = bar;
    else make("span", "label", b).textContent = own.label || look.text || key;
    if (!bar && (own.color || look.color)) b.style.color = own.color || look.color;
    this._wire(b, key);
    return b;
  }
  _icon(icon, parent) {
    const i = make("ha-icon");
    i.setAttribute("icon", icon);
    i.icon = icon;
    parent.append(i);
    return i;
  }

  _wire(b, key) {
    if (!this._buttons.has(key)) this._buttons.set(key, []);
    this._buttons.get(key).push(b);
    let held = false;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (held) { held = false; return; } // the end of a hold, already sent
      this.press(key, b);
    });
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    if (key !== "volume_up" && key !== "volume_down") return;
    // Volume repeats while held, as it does on the remote. No other key does.
    const release = () => { this._holding = null; };
    b.addEventListener("pointerdown", async (e) => {
      if (e.button !== 0) return;
      held = false;
      const hold = (this._holding = {});
      await wait(HOLD_DELAY);
      if (this._holding !== hold) return;
      held = true;
      const since = performance.now();
      let inFlight = 0;
      while (this._holding === hold && this.isConnected) {
        if (inFlight < HOLD_IN_FLIGHT) {
          inFlight++;
          this.press(key, b).then((ok) => { inFlight--; if (!ok) release(); });
        }
        const ramp = Math.min(1, (performance.now() - since) / HOLD_RAMP);
        await wait(HOLD_SLOWEST - (HOLD_SLOWEST - HOLD_FASTEST) * ramp);
      }
    });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(t, release);
  }

  // ---- sending
  async press(key, button) {
    this._haptic("light");
    let ok = true, why = "";
    if (!this.demo) {
      const script = this._config.script;
      if (!this._hass?.states[script]) { ok = false; why = `${script} not found`; }
      else if (missing(this._hass.states[script])) { ok = false; why = `${script} is unavailable`; }
    }
    if (ok) this._flash(button, "sent");
    if (ok && !this.demo) {
      const data = { key };
      if (this._config.remote) data.remote = this._config.remote;
      try {
        await this._hass.callService("script", this._config.script.slice(7), data);
      } catch (err) {
        ok = false;
        why = err?.message || "not sent";
      }
    }
    if (!ok) { this._flash(button, "failed"); this._haptic("failure"); }
    // Tell the head segments, so the light blinks for a key on any segment of the same remote.
    for (const s of segments) s._heard?.(this, key, ok, why);
    return ok;
  }
  _flash(b, cls) {
    if (!b) return;
    b.classList.remove("sent", "failed");
    b.classList.add(cls);
    clearTimeout(b._timer);
    b._timer = setTimeout(() => b.classList.remove("sent", "failed"), cls === "failed" ? 900 : 160);
  }
  _haptic(type) {
    this.dispatchEvent(new CustomEvent("haptic", { detail: type, bubbles: true, composed: true }));
  }

  // A plain grid of keys that fills the segment.
  _fit(grid, n, allowed, order, widest = 96) {
    const { w, h } = this._room();
    if (w <= 0 || h <= 0 || !n) return;
    const gap = Math.min(w, h) < 90 ? 6 : 8;
    const c = bestColumns(n, w, h, gap, allowed, widest);
    const rows = Math.ceil(n / c);
    const kw = Math.min(widest, (w - (c - 1) * gap) / c), kh = Math.min(60, (h - (rows - 1) * gap) / rows);
    grid.style.gap = `${gap}px`;
    grid.style.gridTemplateColumns = `repeat(${c}, ${Math.floor(kw)}px)`;
    grid.style.gridAutoRows = `${Math.floor(kh)}px`;
    for (const k of grid.children) k.classList.toggle("small", Math.min(kw, kh) < 40);
    if (order) order(c);
  }

  // ---- the visual editor
  static getStubConfig(hass) {
    // Start with the script the other segments use, or the only Send Key script there is.
    const used = [...segments].map((s) => s._config).find((c) => c?.script);
    const all = sendKeyScripts(hass);
    const script = used?.script || (all.length === 1 ? all[0] : undefined);
    const stub = { ...(this.stub?.(hass) || {}) };
    stub.finish = used?.finish || "graphite";
    if (this.sendsKeys) {
      if (script) stub.script = script; else stub.demo = true;
    }
    return stub;
  }
  static getConfigForm() {
    const common = [];
    if (this.sendsKeys) common.push({ name: "script", selector: { entity: { filter: { domain: "script" } } } });
    return {
      schema: [
        ...common,
        ...(this.fields || []),
        { type: "expandable", name: "", title: "Look and testing", icon: "mdi:palette-outline", flatten: true, schema: [
          { name: "finish", default: "graphite", selector: { select: { mode: "dropdown", options: FINISHES } } },
          { name: "join", default: true, selector: { boolean: {} } },
          { name: "demo", default: false, selector: { boolean: {} } },
          ...(this.sendsKeys ? [{ name: "remote", selector: { text: {} } }] : []),
        ] },
      ],
      computeLabel: (s) => LABELS[s.name] ?? s.title ?? s.name,
      computeHelper: (s) => HELP[s.name],
    };
  }
}

const LABELS = {
  script: "Send Key script", activity_entity: "Activity Selector", media_player: "Media player (optional)",
  finish: "Finish", join: "Join the segments next to it", demo: "Demo", remote: "Remote name (optional)",
  name: "Room name", keys: "Keys", style: "Show", off_state: "Name of the Off option", hide: "Options to leave out",
  top_left: "Top left key", top_right: "Top right key", bottom_left: "Bottom left key", bottom_right: "Bottom right key",
  left_key: "Key left of 0", right_key: "Key right of 0",
};
const HELP = {
  script: "This room's script made from the WHARP - Send Key blueprint",
  demo: "The keys light up but nothing is sent",
  remote: "Only for a Send Key script with no Default remote name",
  media_player: "Lights the key for what this player is doing",
  keys: "WHARP key names, in the order to show them. You can type a name that is not in the list",
};
const keyOptions = (names) => names.map((k) => ({ value: k, label: KEYS[k].name }));
const oneKey = (name) => ({ name, selector: { select: { mode: "dropdown", custom_value: true, options: keyOptions(Object.keys(KEYS).filter((k) => !KEYS[k].digit)) } } });
const manyKeys = (names) => ({ name: "keys", selector: { select: { multiple: true, custom_value: true, reorder: true, options: keyOptions(names) } } });
const pickActivity = { name: "activity_entity", selector: { entity: { filter: { domain: ["input_select", "select"] } } } };
const pickPlayer = { name: "media_player", selector: { entity: { filter: { domain: "media_player" } } } };
const findSelector = (hass) => Object.keys(hass?.states || {}).find((id) => /^(input_)?select\..*(wharp|activit)/.test(id));

// ------------------------------------------------------------------------------- the cards
class WharpHead extends WharpSegment {
  static rows = 1;
  static minColumns = 4;
  static fields = [pickActivity, { name: "name", selector: { text: {} } }, { name: "off_state", default: "Off", selector: { text: {} } }];
  static stub(hass) { const a = findSelector(hass); return a ? { activity_entity: a } : {}; }

  _draw() {
    const head = make("div", "head", this._face);
    this._power = this._key("power", head, "round");
    const screen = make("div", "screen", head);
    this._roomName = make("div", "room", screen);
    this._now = make("div", "now", screen);
    this._led = make("div", "led", head);
    this._update();
  }
  _layout() {
    if (!this._power) return;
    const d = Math.max(30, Math.min(48, this.clientHeight - 16));
    this._power.style.width = this._power.style.height = `${d}px`;
  }
  _update() {
    if (!this._now) return;
    const c = this._config;
    this._roomName.textContent = c.name || "WHARP";
    const s = c.activity_entity && this._hass?.states[c.activity_entity];
    let text = "Ready", on = false;
    if (c.activity_entity) {
      if (missing(s)) text = this._hass ? "Activity unavailable" : "";
      else { text = s.state; on = s.state.toLowerCase() !== (c.off_state || "Off").toLowerCase(); }
    }
    this._led.classList.toggle("on", on);
    if (!this._showing) this._now.textContent = text;
    this._rest = text;
  }
  _heard(from, key, ok, why) {
    if (!this._now) return;
    // Only keys of this remote: the same script and the same remote name.
    const a = from._config, b = this._config;
    if ((a.script || "") !== (b.script || "") || (a.remote || "") !== (b.remote || "") || scopeOf(from) !== scopeOf(this)) return;
    this._now.textContent = ok ? (KEYS[key]?.name || key) : why;
    this._showing = true;
    this._flash(this._led, ok ? "sent" : "failed");
    clearTimeout(this._back);
    this._back = setTimeout(() => { this._showing = false; this._now.textContent = this._rest; }, ok ? 1200 : 4000);
  }
}

class WharpDpad extends WharpSegment {
  static rows = 4;
  static minRows = 2;
  static fields = [{ type: "grid", name: "", flatten: true, schema: ["top_left", "top_right", "bottom_left", "bottom_right"].map(oneKey) }];

  _draw() {
    const c = this._config;
    this._pad = make("div", "pad", this._face);
    this._ring = make("div", "ring", this._pad);
    for (const k of ["up", "right", "down", "left"]) {
      const b = make("button", `arrow ${k}`, this._ring);
      b.type = "button";
      b.setAttribute("aria-label", KEYS[k].name);
      this._icon(KEYS[k].icon, b);
      this._wire(b, k);
    }
    this._key("ok", this._ring, "ok");
    // Set a corner to "none" to leave it empty.
    this._corners = [["top_left", "back"], ["top_right", "home"], ["bottom_left", "menu"], ["bottom_right", "guide"]]
      .map(([f, d]) => [f, c[f] || d]).filter(([, k]) => k !== "none")
      .map(([f, k]) => [f, this._key(k, this._pad, "round")]);
  }
  _layout() {
    if (!this._pad) return;
    const { w, h } = this._room();
    if (w <= 0 || h <= 0) return;
    const s = Math.min(w, h);
    const bw = Math.min(w, h * 1.4), bh = Math.min(h, w * 1.4); // the corners stay near the ring
    const long = Math.max(bw, bh) / s;
    const corners = this._corners.length > 0;
    const d = s * (!corners ? 1 : long > 1.25 ? 0.93 : 0.84);
    // The largest corner key that clears the ring.
    let k = 52;
    while (k > 24 && Math.hypot((bw - k) / 2, (bh - k) / 2) < (d + k) / 2 + 5) k--;
    Object.assign(this._ring.style, { width: `${d}px`, height: `${d}px`, left: `${(w - d) / 2}px`, top: `${(h - d) / 2}px` });
    for (const [f, b] of this._corners) {
      Object.assign(b.style, { width: `${k}px`, height: `${k}px`,
        left: `${(w - bw) / 2 + (f.endsWith("right") ? bw - k : 0)}px`,
        top: `${(h - bh) / 2 + (f.startsWith("bottom") ? bh - k : 0)}px` });
      b.classList.toggle("small", k < 42);
    }
  }
}

class WharpTransport extends WharpSegment {
  static fields = [manyKeys(TRANSPORT_KEYS), pickPlayer];
  static stub() { return { keys: [...TRANSPORT_DEFAULT] }; }
  _draw() {
    const keys = keyList(this._config.keys ?? TRANSPORT_DEFAULT);
    this._grid = make("div", "grid", this._face);
    for (const k of keys) this._key(k, this._grid);
  }
  _layout() { if (this._grid) this._fit(this._grid, this._grid.childElementCount); }
  _update() {
    const s = this._config.media_player && this._hass?.states[this._config.media_player]?.state;
    const lit = (k, on) => this._buttons.get(k)?.forEach((b) => b.classList.toggle("on", !!on));
    lit("play", s === "playing");
    lit("play_pause", s === "playing");
    lit("pause", s === "paused");
  }
}

class WharpVolume extends WharpSegment {
  static rows = 3;
  static fields = [
    { name: "style", default: "both", selector: { select: { mode: "dropdown", options: [
      { value: "both", label: "Volume and channel" }, { value: "volume", label: "Volume" }, { value: "channel", label: "Channel" }] } } },
    pickPlayer,
  ];
  _draw() {
    const style = this._config.style || "both";
    if (!["both", "volume", "channel"].includes(style)) return;
    this._rockers = make("div", "rockers", this._face);
    const rocker = (up, tag, down) => {
      const r = make("div", "rocker", this._rockers);
      this._key(up, r);
      make("span", "tag", r).textContent = tag;
      this._key(down, r);
    };
    if (style !== "channel") rocker("volume_up", "VOL", "volume_down");
    if (style !== "channel") this._key("mute", this._rockers, "round");
    if (style !== "volume") rocker("channel_up", "CH", "channel_down");
  }
  _layout() {
    if (!this._rockers) return;
    const { w, h } = this._room();
    const across = h < 96;
    this._rockers.classList.toggle("across", across);
    // Across, the chevrons of a channel rocker still read as up and down.
    this._rockers.style.gap = w < 170 ? "6px" : "12px";
  }
  _update() {
    const s = this._config.media_player && this._hass?.states[this._config.media_player];
    this._buttons.get("mute")?.forEach((b) => b.classList.toggle("on", s?.attributes?.is_volume_muted === true));
  }
}

class WharpNumpad extends WharpSegment {
  static rows = 4;
  static minRows = 2;
  static fields = [{ type: "grid", name: "", flatten: true, schema: ["left_key", "right_key"].map(oneKey) }];
  _draw() {
    this._grid = make("div", "grid", this._face);
    this._digits = {};
    for (let i = 0; i <= 9; i++) this._digits[i] = this._key(String(i), this._grid);
    const extra = (f, d) => { const k = this._config[f] || d; return k === "none" ? null : this._key(k, this._grid); };
    this._left = extra("left_key", "captions");
    this._right = extra("right_key", "enter");
  }
  _layout() {
    if (!this._grid) return;
    // Like a telephone where it fits, otherwise in rows of four or six.
    this._fit(this._grid, 12, [3, 4, 6], (c) => {
      const rows = { 3: ["123", "456", "789", "L0R"], 4: ["123L", "4560", "789R"], 6: ["123456", "7890LR"] }[c];
      rows.forEach((row, y) => [...row].forEach((k, x) => {
        const b = k === "L" ? this._left : k === "R" ? this._right : this._digits[k];
        if (b) b.style.gridArea = `${y + 1} / ${x + 1}`;
      }));
    });
  }
}

class WharpKeys extends WharpSegment {
  static rows = 1;
  static fields = [manyKeys(Object.keys(KEYS).filter((k) => !KEYS[k].digit))];
  static stub() { return { keys: [...COLOUR_KEYS] }; }
  _draw() {
    this._grid = make("div", "grid", this._face);
    for (const k of keyList(this._config.keys ?? COLOUR_KEYS)) this._key(k, this._grid);
  }
  _layout() { if (this._grid) this._fit(this._grid, this._grid.childElementCount); }
}

class WharpActivity extends WharpSegment {
  static sendsKeys = false;
  static fields = [pickActivity, { name: "hide", selector: { select: { multiple: true, custom_value: true, options: ["Off"] } } }];
  static stub(hass) {
    const a = findSelector(hass);
    if (!a) return { demo: true };
    // A long list of activities starts at full width, so the names have room.
    const many = (hass.states[a].attributes.options || []).length > 6;
    return { activity_entity: a, ...(many ? { grid_options: { columns: 12, rows: 3 } } : {}) };
  }

  _draw() { this._drawn = undefined; this._grid = make("div", "grid names", this._face); this._update(); }
  _state() {
    if (this._config.activity_entity) return this._hass?.states[this._config.activity_entity];
    return this.demo ? { state: this._picked || "Watch TV", attributes: { options: ["Watch TV", "Blu-ray", "Music", "Off"] } } : undefined;
  }
  _update() {
    if (!this._grid) return;
    const s = this._state();
    const hide = keyList(this._config.hide).map(String);
    const options = (s?.attributes?.options || []).filter((o) => !hide.includes(o));
    const drawn = JSON.stringify(options);
    if (drawn !== this._drawn) {
      this._drawn = drawn;
      this._grid.textContent = "";
      this._options = new Map();
      if (!options.length) {
        make("div", "message", this._grid).textContent = this._config.activity_entity
          ? (this._hass ? `${this._config.activity_entity} has no options to show` : "") : "Choose the Activity Selector, or turn on Demo";
        this._grid.style.gridTemplateColumns = "1fr";
        return;
      }
      for (const o of options) {
        const b = make("button", "key", this._grid);
        b.type = "button";
        make("span", "label", b).textContent = o;
        b.addEventListener("click", () => this._pick(o, b));
        this._options.set(o, b);
      }
      this._layout();
    }
    this._options?.forEach((b, o) => {
      b.classList.toggle("on", s?.state === o);
      b.setAttribute("aria-pressed", String(s?.state === o));
    });
  }
  _layout() {
    if (!this._options?.size) return;
    // Activity names are words, so keep each key wide enough to read, unless that would make
    // the keys too flat.
    const n = this._options.size, { w, h } = this._room();
    let most = Math.max(1, Math.min(n, Math.floor((w + 8) / 82)));
    const flat = (c) => (h + 8) / Math.ceil(n / c) - 8 < 26;
    while (most < n && flat(most) && (w + 8) / (most + 1) - 8 >= 50) most++;
    this._fit(this._grid, n, Array.from({ length: most }, (_, i) => i + 1), null, 160);
    // The largest text at which every name fits its key, the same size on all of them.
    const labels = [...this._grid.querySelectorAll(".label")];
    const high = this._grid.firstElementChild.clientHeight;
    const fits = (size) => {
      this._grid.style.fontSize = `${size}px`;
      const lines = Math.max(1, Math.min(2, Math.floor(high / (size * 1.15))));
      for (const l of labels) { l.style.webkitLineClamp = lines; l.style.overflowWrap = "normal"; }
      return size * 1.15 <= high && labels.every((l) => l.scrollHeight <= l.clientHeight + 1 && l.scrollWidth <= l.clientWidth + 1);
    };
    if (![15, 14, 13, 12, 11, 10].some(fits)) for (const l of labels) l.style.overflowWrap = "anywhere";
  }

  // Sets the selector itself, as docs/software-remote.md advises: the Start and Off Activity
  // automations do the rest.
  async _pick(option, b) {
    this._haptic("light");
    if (this.demo) { this._picked = option; this._update(); return; }
    const id = this._config.activity_entity;
    this._flash(b, "sent");
    try {
      await this._hass.callService(domainOf(id), "select_option", { option }, { entity_id: id });
    } catch (err) {
      this._flash(b, "failed");
      this._haptic("failure");
    }
  }
}

// -------------------------------------------------------------------------------- register
const CARDS = [
  ["wharp-head-card", WharpHead, "WHARP Head", "Power, the running activity and a key-sent light."],
  ["wharp-dpad-card", WharpDpad, "WHARP D-pad", "Arrows round OK, with four corner keys."],
  ["wharp-transport-card", WharpTransport, "WHARP Transport", "Play, pause, skip and the other playback keys."],
  ["wharp-volume-card", WharpVolume, "WHARP Volume and channel", "Volume, mute and channel. Hold volume to repeat."],
  ["wharp-numpad-card", WharpNumpad, "WHARP Number pad", "0 to 9 and two keys of your choice."],
  ["wharp-keys-card", WharpKeys, "WHARP Keys", "Any other WHARP keys: colours, guide, activity keys."],
  ["wharp-activity-card", WharpActivity, "WHARP Activities", "The Activity Selector's options as keys."],
];
window.customCards = window.customCards || [];
for (const [type, cls, name, description] of CARDS) {
  if (customElements.get(type)) continue; // the file was added twice
  customElements.define(type, cls);
  window.customCards.push({ type, name, description, preview: true,
    documentationURL: "https://github.com/MrEcosse/WHARP-Dashboard-Cards" });
}
console.info(`%c WHARP remote cards %c ${VERSION} `, "background:#f77a12;color:#fff", "background:#1c1e22;color:#fff");
