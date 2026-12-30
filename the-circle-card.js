/**
 * The Circle Card – Custom Lovelace card for The Circle ESPHome component.
 *
 * Features:
 *   - Live SVG preview of 3 concentric LED rings
 *   - Profile selector with rename
 *   - Visual layer editor (13 primitive types)
 *   - Control layer editor (buzzer, lux_gate, mmwave_gate, ha_presence_gate)
 *   - Direct ESPHome service calls (no intermediate entities)
 *   - Reads the configuration through ESPHome action responses
 *
 * Config:
 *   type: custom:the-circle-card
 *   profiles_entity: sensor.the_circle_profiles_list
 *   device: the_circle   # ESPHome device name for service prefix
 *
 * Data flow (component v2.1+):
 *   profiles_entity only signals that something changed ({"active":1,"rev":12}).
 *   The JSON itself comes from the actions <device>_get_profiles and
 *   <device>_get_profile, because HA rejects states over 255 characters.
 *
 * Ref: HA custom card docs – https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card
 * Ref: The Circle spec – composable LED ring primitives
 */

const CARD_VERSION = '1.2.0';
console.info(`[the-circle-card] version ${CARD_VERSION}`);

// Escape text that goes into the HTML templates (names, entity ids).
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// ═══════════════════════════════════════════════════════════════════════════
// Constants
// ═══════════════════════════════════════════════════════════════════════════

const PRIM_TYPES = [
  'None','Dot','Arc','Trail','Solid','Gradient','Segment','Pulse',
  'Spin','Rainbow','Strobe','Sparkle','Comet','Threshold',
  'Buzzer','Lux Gate','mmWave Gate','HA Presence Gate'
];

const PRIM_PARAMS = {
  1:  [{n:'Angle',k:'p0',min:0,max:360,step:1},{n:'Spread',k:'p1',min:0,max:20,step:1}],
  2:  [{n:'Start°',k:'p0',min:0,max:360,step:1},{n:'End°',k:'p1',min:0,max:360,step:1}],
  3:  [{n:'Start°',k:'p0',min:0,max:360,step:1},{n:'End°',k:'p1',min:0,max:360,step:1},
       {n:'Mode (0=solid,1=grad)',k:'p2',min:0,max:1,step:1}],
  4:  [],
  5:  [{n:'Start°',k:'p0',min:0,max:360,step:1},{n:'End°',k:'p1',min:0,max:360,step:1}],
  6:  [{n:'Val 1',k:'p0',min:0,max:1000,step:1},{n:'Val 2',k:'p1',min:0,max:1000,step:1},
       {n:'Val 3',k:'p2',min:0,max:1000,step:1},{n:'Val 4',k:'p3',min:0,max:1000,step:1}],
  7:  [{n:'Speed (cpm)',k:'p0',min:1,max:120,step:1},{n:'Min bright',k:'p1',min:0,max:1,step:0.05},
       {n:'Max bright',k:'p2',min:0,max:1,step:0.05}],
  8:  [{n:'Spread',k:'p0',min:0,max:20,step:1},{n:'RPM',k:'p1',min:1,max:60,step:1},
       {n:'Dir (0=CW)',k:'p2',min:0,max:1,step:1}],
  9:  [{n:'RPM',k:'p0',min:1,max:30,step:1}],
  10: [{n:'Freq (Hz)',k:'p0',min:0.5,max:20,step:0.5},{n:'Duty',k:'p1',min:0.1,max:0.9,step:0.1}],
  11: [{n:'Density',k:'p0',min:0.01,max:0.5,step:0.01},{n:'Speed',k:'p1',min:1,max:30,step:1}],
  12: [{n:'RPM',k:'p0',min:1,max:30,step:1},{n:'Tail LEDs',k:'p1',min:5,max:60,step:1},
       {n:'Dir (0=CW)',k:'p2',min:0,max:1,step:1}],
  13: [{n:'Mode (0=solid,1=trail,2=dot)',k:'p0',min:0,max:2,step:1},{n:'Spread',k:'p1',min:0,max:10,step:1}],
  14: [{n:'Sound (0-5)',k:'p0',min:0,max:5,step:1}],
  15: [{n:'Lux threshold',k:'p0',min:10,max:2000,step:10}],
  16: [{n:'Max distance (cm)',k:'p0',min:50,max:800,step:10}],
  17: [],
};

const STRIP_NAMES = ['Inner Aura','Outer Aura','Inner Glow'];
const CTRL_NAMES = ['Buzzer','Lux Gate','mmWave Gate','HA Presence'];
const CTRL_TYPES = [14,15,16,17];
const SOUND_PRESETS = ['notify','alert','alarm','chime','success','error'];

// Ring radii for SVG preview (outer → inner)
const RING_R = [88, 70, 52];
const RING_W = 12;
const SVG_SIZE = 200;
const SVG_CX = 100, SVG_CY = 100;

// ═══════════════════════════════════════════════════════════════════════════
// SVG Ring Renderer
// ═══════════════════════════════════════════════════════════════════════════

class RingRenderer {
  /**
   * Render all visual layers of a profile into an SVG string.
   * @param {Object} profile  Parsed profile config from JSON sensor
   * @param {number[]} leds   LED counts per strip [263, 132, 111]
   * @param {number} now      Current time in ms (for animation)
   * @returns {string}        SVG content (inner elements, no <svg> wrapper)
   */
  static render(profile, leds, now) {
    let svg = '';
    // Background rings
    for (let s = 0; s < 3; s++) {
      if (leds[s] === 0) continue;  // strip not fitted
      svg += `<circle cx="${SVG_CX}" cy="${SVG_CY}" r="${RING_R[s]}" fill="none" stroke="#222244" stroke-width="${RING_W}" opacity="0.5"/>`;
    }
    if (!profile || !profile.s) return svg;
    // Render each strip's layers
    for (const strip of profile.s) {
      const si = strip.i;
      if (si < 0 || si >= 3) continue;
      const r = RING_R[si];
      if (leds[si] === 0) continue;
      const nl = leds[si] || 100;
      if (!strip.l) continue;
      for (const layer of strip.l) {
        svg += this.renderPrimitive(layer, r, nl, now);
      }
    }
    return svg;
  }

  static renderPrimitive(layer, r, numLeds, now) {
    const t = layer.t;
    const c = layer.c || [[255,255,255],[0,0,0],[0,0,0],[0,0,0]];
    const p = layer.p || [0,0,0,0,0,0,0,0];
    const int_ = (layer.int || 255) / 255;
    const col = (ci) => {
      const cc = c[ci] || [255,255,255];
      return `rgba(${cc[0]},${cc[1]},${cc[2]},${int_})`;
    };
    // Use ha_value if available for bound primitives
    const hv = layer.hv;
    const haAngle = (hv !== undefined && layer.eid) ?
      ((hv - (layer.vn||0)) / ((layer.vx||100) - (layer.vn||0))) * 360 : null;

    switch(t) {
      case 1: return this.svgDot(r, haAngle !== null ? haAngle : p[0], p[1], col(0));
      case 2: return this.svgArc(r, p[0], haAngle !== null ? p[0]+haAngle : p[1], col(0));
      case 3: {
        const tStart = p[0] || 0;
        const tEnd = haAngle !== null ? tStart + haAngle : (p[1] || 0);
        const tMode = p[2] || 0; // 0=solid, 1=gradient
        if (tMode === 1) return this.svgGradientArc(r, tStart, tEnd, c[0], c[1]||[0,0,0], int_);
        return this.svgArc(r, tStart, tEnd, col(0));
      }
      case 4: return this.svgCircle(r, col(0));
      case 5: return this.svgGradientArc(r, p[0], haAngle !== null ? p[0]+haAngle : p[1], c[0], c[1], int_);
      case 6: return this.svgSegments(r, p, c, int_);
      case 7: { // Pulse – render as semi-transparent circle
        const phase = (Math.sin(now/1000 * Math.PI * 2 * (p[0]||30)/60) + 1) / 2;
        const b = (p[1]||0.1) + phase * ((p[2]||1) - (p[1]||0.1));
        return this.svgCircle(r, `rgba(${c[0][0]},${c[0][1]},${c[0][2]},${b * int_})`);
      }
      case 8: { // Spin
        const angle = ((now/60000) * (p[1]||10) * 360) % 360;
        const a = p[2] ? 360 - angle : angle;
        return this.svgDot(r, a, p[0], col(0));
      }
      case 9: return this.svgRainbow(r, now, p[0]||5, int_);
      case 10: { // Strobe
        const period = 1000 / (p[0]||2);
        const on = (now % period) / period < (p[1]||0.5);
        return on ? this.svgCircle(r, col(0)) : '';
      }
      case 11: return this.svgSparkle(r, numLeds, p[0]||0.1, col(0), now, p[1]||10);
      case 12: return this.svgComet(r, now, p[0]||10, p[1]||20, p[2], c[0], int_, numLeds);
      case 13: { // Threshold
        const tc = layer.th;
        if (!tc || !tc.on) return '';
        const thc = tc.c || [[0,255,0],[255,255,0],[255,0,0]];
        const v = hv || 0;
        const ci = v < (tc.t1||33) ? 0 : v < (tc.t2||66) ? 1 : 2;
        const cc = `rgba(${thc[ci][0]},${thc[ci][1]},${thc[ci][2]},${int_})`;
        if (p[0] === 1) return this.svgArc(r, 0, haAngle||180, cc);
        if (p[0] === 2) return this.svgDot(r, haAngle||0, p[1], cc);
        return this.svgCircle(r, cc);
      }
      default: return '';
    }
  }

  // ── SVG drawing helpers ──────────────────────────────────────────────

  static svgDot(r, angle, spread, color) {
    const a = (angle - 90) * Math.PI / 180;
    const x = SVG_CX + r * Math.cos(a);
    const y = SVG_CY + r * Math.sin(a);
    const sz = RING_W/2 + (spread||0) * 1.5;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sz}" fill="${color}"/>`;
  }

  static svgArc(r, startDeg, endDeg, color) {
    if (Math.abs(endDeg - startDeg) < 0.5) return '';
    if (Math.abs(endDeg - startDeg) >= 359.5) return this.svgCircle(r, color);
    const s = (startDeg - 90) * Math.PI / 180;
    const e = (endDeg - 90) * Math.PI / 180;
    const x1 = SVG_CX + r * Math.cos(s), y1 = SVG_CY + r * Math.sin(s);
    const x2 = SVG_CX + r * Math.cos(e), y2 = SVG_CY + r * Math.sin(e);
    const large = (endDeg - startDeg) > 180 ? 1 : 0;
    return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${RING_W}" stroke-linecap="round"/>`;
  }

  static svgCircle(r, color) {
    return `<circle cx="${SVG_CX}" cy="${SVG_CY}" r="${r}" fill="none" stroke="${color}" stroke-width="${RING_W}"/>`;
  }

  static svgGradientArc(r, startDeg, endDeg, c1, c2, int_) {
    // Approximate gradient with 8 arc segments
    const steps = 8;
    const span = endDeg - startDeg;
    if (Math.abs(span) < 1) return '';
    let svg = '';
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const t2 = (i+1) / steps;
      const cr = Math.round(c1[0] + t * (c2[0]-c1[0]));
      const cg = Math.round(c1[1] + t * (c2[1]-c1[1]));
      const cb = Math.round(c1[2] + t * (c2[2]-c1[2]));
      svg += this.svgArc(r, startDeg + span*t, startDeg + span*t2, `rgba(${cr},${cg},${cb},${int_})`);
    }
    return svg;
  }

  static svgSegments(r, p, c, int_) {
    const vals = [p[0]||0, p[1]||0, p[2]||0, p[3]||0];
    const total = vals.reduce((a,b) => a+b, 0);
    if (total <= 0) return '';
    let svg = '', pos = 0;
    for (let i = 0; i < 4; i++) {
      if (vals[i] <= 0) continue;
      const span = vals[i] / total * 360;
      const cc = c[i] || [128,128,128];
      svg += this.svgArc(r, pos, pos + span - 1, `rgba(${cc[0]},${cc[1]},${cc[2]},${int_})`);
      pos += span;
    }
    return svg;
  }

  static svgRainbow(r, now, rpm, int_) {
    const offset = ((now/60000) * rpm * 360) % 360;
    const steps = 24;
    let svg = '';
    for (let i = 0; i < steps; i++) {
      const hue = (i / steps * 360 + offset) % 360;
      const [cr,cg,cb] = this.hsvToRgb(hue, 1, 1);
      const s = i / steps * 360, e = (i+1) / steps * 360;
      svg += this.svgArc(r, s, e, `rgba(${cr},${cg},${cb},${int_})`);
    }
    return svg;
  }

  static svgSparkle(r, numLeds, density, color, now, speed) {
    const seed = Math.floor(now * speed / 1000);
    let svg = '';
    for (let i = 0; i < numLeds; i++) {
      let h = (i * 2654435761 ^ seed * 2246822519) >>> 0;
      h = ((h ^ (h >> 16)) * 0x45d9f3b) >>> 0;
      if ((h & 0xFFFF) < density * 65535) {
        svg += this.svgDot(r, i * 360 / numLeds, 0, color);
      }
    }
    return svg;
  }

  static svgComet(r, now, rpm, tailLen, ccw, c, int_, numLeds) {
    const angle = ((now/60000) * rpm * 360) % 360;
    const a = ccw ? 360 - angle : angle;
    const ledAngle = 360 / numLeds;
    let svg = '';
    // Tail (fading)
    for (let t = tailLen; t > 0; t--) {
      const fade = 1 - t / (tailLen + 1);
      const ta = ccw ? a + t * ledAngle : a - t * ledAngle;
      svg += this.svgDot(r, ta, 0, `rgba(${c[0]},${c[1]},${c[2]},${fade * int_})`);
    }
    // Head
    svg += this.svgDot(r, a, 1, `rgba(${c[0]},${c[1]},${c[2]},${int_})`);
    return svg;
  }

  static hsvToRgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs((h/60) % 2 - 1)), m = v - c;
    let r=0, g=0, b=0;
    if (h<60){r=c;g=x;} else if(h<120){r=x;g=c;} else if(h<180){g=c;b=x;}
    else if(h<240){g=x;b=c;} else if(h<300){r=x;b=c;} else{r=c;b=x;}
    return [Math.round((r+m)*255), Math.round((g+m)*255), Math.round((b+m)*255)];
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// The Circle Card
// ═══════════════════════════════════════════════════════════════════════════

class TheCircleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this._config = {};
    this._hass = null;
    this._profiles = null;    // parsed profiles_list
    this._profileCfg = null;  // parsed profile_config (current editing)
    this._selProfile = 0;
    this._selStrip = 0;
    this._selLayer = -1;      // -1 = none selected
    this._selCtrl = -1;
    this._editData = {};      // local edit state for current layer
    this._animFrame = null;
    this._lastRender = 0;
    this._signal = null;      // last state seen on profiles_entity
    this._fetchTimer = null;
    this._error = null;       // shown in the card when reading fails
  }

  // ── HA Card lifecycle ──────────────────────────────────────────────

  setConfig(config) {
    if (!config.profiles_entity) throw new Error('profiles_entity required');
    this._config = {
      profiles_entity: config.profiles_entity,
      device: config.device || 'the_circle',
    };
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._render();

    // The entity changes with every profile change and at every reconnection:
    // read the data again only then, so a half-filled form is not redrawn.
    const signal = hass.states[this._config.profiles_entity]?.state;
    if (signal !== this._signal) {
      this._signal = signal;
      if (signal && signal !== 'unavailable') this._scheduleFetch();
    }
    this._updateLiveValues();
  }

  // Several changes in a row (a preset script) cause a single read.
  _scheduleFetch(delay = 300) {
    clearTimeout(this._fetchTimer);
    this._fetchTimer = setTimeout(() => this._fetch(), delay);
  }

  // Calls an action that answers with {data: "<json>"}.
  // Ref: https://esphome.io/components/api/ (api.respond)
  async _read(service, data) {
    const result = await this._hass.callService(
      'esphome', `${this._config.device}_${service}`, data, undefined, false, true);
    return JSON.parse(result.response.data);
  }

  async _fetch() {
    const wanted = this._selProfile;
    try {
      const profiles = await this._read('get_profiles', {});
      const cfg = await this._read('get_profile', {profile: wanted});
      if (wanted !== this._selProfile) return;  // another profile was selected meanwhile
      const same = !this._error &&
        JSON.stringify([profiles, cfg]) === JSON.stringify([this._profiles, this._profileCfg]);
      this._error = null;
      this._profiles = profiles;
      this._profileCfg = cfg;
      if (!same) this._render();
      this._updateLiveValues();
    } catch (err) {
      console.error('[the-circle-card] cannot read the profiles', err);
      this._error = err?.message || String(err);
      this._render();
    }
  }

  // Keep the preview moving: use the current HA states of the bound entities.
  _updateLiveValues() {
    for (const strip of this._profileCfg?.s || []) {
      for (const layer of strip.l || []) {
        const v = layer.eid ? parseFloat(this._hass.states[layer.eid]?.state) : NaN;
        if (!Number.isNaN(v)) layer.hv = v;
      }
    }
  }

  getCardSize() { return 8; }

  static getConfigElement() { return document.createElement('div'); }
  static getStubConfig() {
    return {
      profiles_entity: 'sensor.the_circle_profiles_list',
      device: 'the_circle',
    };
  }

  // ── Service call helper ────────────────────────────────────────────

  _callService(service, data) {
    if (!this._hass) return Promise.resolve();
    return this._hass.callService('esphome', `${this._config.device}_${service}`, data)
      .catch((err) => console.error(`[the-circle-card] ${service} failed`, err));
  }

  _requestProfileConfig() { this._scheduleFetch(0); }

  // ── Main render ────────────────────────────────────────────────────

  _render() {
    const root = this.shadowRoot;
    const profiles = this._profiles;
    const cfg = this._profileCfg;
    const leds = profiles ? profiles.leds : [263,132,111];

    root.innerHTML = `
      <style>${this._styles()}</style>
      <ha-card>
        <div class="card-content">
          ${this._renderPreview(cfg, leds)}
          ${this._renderProfileBar(profiles)}
          ${this._renderStripTabs()}
          ${this._renderLayers(cfg)}
          ${this._renderControlLayers(cfg)}
          ${this._renderActions()}
        </div>
      </ha-card>
    `;

    // Attach event listeners
    this._attachEvents(root);

    // Start animation loop for preview
    this._startAnimation();
  }

  // ── SVG Preview ────────────────────────────────────────────────────

  _renderPreview(cfg, leds) {
    const now = Date.now();
    const content = RingRenderer.render(cfg, leds, now);
    return `
      <div class="preview">
        <svg id="ring-svg" viewBox="0 0 ${SVG_SIZE} ${SVG_SIZE}" xmlns="http://www.w3.org/2000/svg">
          ${content}
        </svg>
      </div>`;
  }

  _startAnimation() {
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
    const animate = () => {
      const now = Date.now();
      if (now - this._lastRender > 50) { // 20fps for preview
        this._lastRender = now;
        const svg = this.shadowRoot.getElementById('ring-svg');
        if (svg && this._profileCfg) {
          const leds = this._profiles ? this._profiles.leds : [263,132,111];
          svg.innerHTML = RingRenderer.render(this._profileCfg, leds, now);
        }
      }
      this._animFrame = requestAnimationFrame(animate);
    };
    this._animFrame = requestAnimationFrame(animate);
  }

  connectedCallback() {
    if (this._hass) this._startAnimation();
  }

  disconnectedCallback() {
    clearTimeout(this._fetchTimer);
    this._signal = null;  // read again when the card is shown again
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
  }

  // ── Profile Bar ────────────────────────────────────────────────────

  _renderProfileBar(profiles) {
    if (this._error) return `<div class="section">Cannot read the profiles: ${esc(this._error)}</div>`;
    if (!profiles) return '<div class="section">Loading profiles...</div>';
    const active = profiles.active || 0;
    let html = '<div class="profile-bar">';
    for (let i = 0; i < profiles.count; i++) {
      const p = profiles.profiles[i];
      const name = p ? p.n : `P${i+1}`;
      const isActive = i === active;
      const isSel = i === this._selProfile;
      html += `<button class="profile-btn ${isSel ? 'selected' : ''} ${isActive ? 'active' : ''}"
                data-profile="${i}" title="${esc(name)}">
                ${esc(name.substring(0,8))}${isActive ? ' ●' : ''}
              </button>`;
    }
    html += '</div>';
    // Rename input for selected profile
    const selName = profiles.profiles[this._selProfile]?.n || '';
    html += `<div class="rename-row">
      <input type="text" id="profile-name" value="${esc(selName)}" maxlength="15" placeholder="Profile name"/>
      <button id="btn-rename" class="btn-sm">Rename</button>
      <button id="btn-activate" class="btn-sm btn-accent">${this._selProfile === active ? 'Active ✓' : 'Activate'}</button>
    </div>`;
    return html;
  }

  // ── Strip Tabs ─────────────────────────────────────────────────────

  _renderStripTabs() {
    let html = '<div class="strip-tabs">';
    for (let s = 0; s < 3; s++) {
      // A strip that is not fitted reports 0 LEDs
      if (this._profiles?.leds?.[s] === 0) continue;
      html += `<button class="strip-tab ${s === this._selStrip ? 'selected' : ''}"
                data-strip="${s}">${STRIP_NAMES[s]}</button>`;
    }
    html += '</div>';
    return html;
  }

  // ── Visual Layers ──────────────────────────────────────────────────

  _renderLayers(cfg) {
    let html = '<div class="section-title">Visual Layers</div><div class="layers">';
    for (let l = 0; l < 6; l++) {
      const layerData = this._findLayer(cfg, this._selStrip, l);
      const typeName = layerData ? PRIM_TYPES[layerData.t] || '?' : 'Empty';
      const isSel = l === this._selLayer;
      const color = layerData && layerData.c ? `rgb(${layerData.c[0].join(',')})` : '#444';
      html += `<div class="layer-row ${isSel ? 'selected' : ''}" data-layer="${l}">
        <span class="layer-dot" style="background:${color}"></span>
        <span class="layer-idx">${l+1}</span>
        <span class="layer-type">${typeName}</span>
        ${layerData && layerData.eid ? `<span class="layer-entity">${esc(layerData.eid.split('.').pop())}</span>` : ''}
      </div>`;
    }
    html += '</div>';
    // Layer editor
    if (this._selLayer >= 0) {
      html += this._renderLayerEditor();
    }
    return html;
  }

  _findLayer(cfg, strip, layer) {
    if (!cfg || !cfg.s) return null;
    const s = cfg.s.find(x => x.i === strip);
    if (!s || !s.l) return null;
    return s.l.find(x => x.i === layer) || null;
  }

  // ── Layer Editor ───────────────────────────────────────────────────

  _renderLayerEditor() {
    const layerData = this._findLayer(this._profileCfg, this._selStrip, this._selLayer);
    const currentType = this._editData.type ?? (layerData ? layerData.t : 0);
    const params = layerData ? layerData.p || [0,0,0,0,0,0,0,0] : [0,0,0,0,0,0,0,0];
    const colors = layerData ? layerData.c || [[255,255,255],[0,0,0],[0,0,0],[0,0,0]] : [[255,255,255],[0,0,0],[0,0,0],[0,0,0]];
    const intensity = layerData ? (layerData.int ?? 255) : 255;
    const entityId = layerData ? (layerData.eid || '') : '';
    const vmin = layerData ? (layerData.vn ?? 0) : 0;
    const vmax = layerData ? (layerData.vx ?? 100) : 100;

    let html = `<div class="editor">
      <div class="editor-title">Layer ${this._selLayer + 1} – ${STRIP_NAMES[this._selStrip]}</div>
      <div class="editor-row">
        <label>Type</label>
        <select id="prim-type">
          ${PRIM_TYPES.slice(0,14).map((n,i) => `<option value="${i}" ${i===currentType?'selected':''}>${n}</option>`).join('')}
        </select>
      </div>`;

    // Type-specific params
    const pdef = PRIM_PARAMS[currentType] || [];
    for (const pd of pdef) {
      const idx = parseInt(pd.k[1]);
      const val = this._editData[pd.k] ?? params[idx] ?? 0;
      html += `<div class="editor-row">
        <label>${pd.n}</label>
        <input type="range" min="${pd.min}" max="${pd.max}" step="${pd.step}" value="${val}"
               class="param-slider" data-key="${pd.k}"/>
        <span class="param-val">${val}</span>
      </div>`;
    }

    // Color
    const c0 = colors[0] || [255,255,255];
    html += `<div class="editor-row">
        <label>Color</label>
        <input type="color" id="color-pick" value="${this._rgbToHex(c0)}"/>
        <label>Int</label>
        <input type="range" id="intensity" min="0" max="255" step="1" value="${this._editData.int ?? intensity}"/>
        <span class="param-val">${this._editData.int ?? intensity}</span>
      </div>`;

    // Entity binding
    html += `<div class="editor-row">
        <label>Entity</label>
        <input type="text" id="entity-id" value="${esc(this._editData.eid ?? entityId)}" placeholder="sensor.xxx"/>
      </div>
      <div class="editor-row">
        <label>Min</label>
        <input type="number" id="val-min" value="${this._editData.vmin ?? vmin}" step="0.1" style="width:60px"/>
        <label>Max</label>
        <input type="number" id="val-max" value="${this._editData.vmax ?? vmax}" step="0.1" style="width:60px"/>
      </div>`;

    // Apply / Clear buttons
    html += `<div class="editor-actions">
        <button id="btn-apply" class="btn-accent">Apply</button>
        <button id="btn-clear" class="btn-danger">Clear</button>
      </div>
    </div>`;
    return html;
  }

  // ── Control Layers ─────────────────────────────────────────────────

  _renderControlLayers(cfg) {
    let html = '<div class="section-title">Control Layers</div><div class="layers">';
    for (let c = 0; c < 4; c++) {
      const isSel = c === this._selCtrl;
      const saved = this._findControl(cfg, c);
      html += `<div class="layer-row ctrl ${isSel ? 'selected' : ''}" data-ctrl="${c}">
        <span class="layer-dot" style="background:${c===0?'#ffaa00':c===1?'#ffee33':c===2?'#33ccff':'#33ff33'}"></span>
        <span class="layer-idx">C${c+1}</span>
        <span class="layer-type">${CTRL_NAMES[c]}${saved ? ' ✓' : ''}</span>
        ${saved?.eid ? `<span class="layer-entity">${esc(saved.eid.split('.').pop())}</span>` : ''}
      </div>`;
    }
    html += '</div>';
    if (this._selCtrl >= 0) {
      html += this._renderCtrlEditor();
    }
    return html;
  }

  _findControl(cfg, slot) {
    return cfg?.cl?.find((x) => x.i === slot) || null;
  }

  _renderCtrlEditor() {
    const ci = this._selCtrl;
    const saved = this._findControl(this._profileCfg, ci);
    const type = CTRL_TYPES[ci];
    const pdef = PRIM_PARAMS[type] || [];

    let html = `<div class="editor">
      <div class="editor-title">${CTRL_NAMES[ci]}</div>`;

    for (const pd of pdef) {
      const val = this._editData[pd.k] ?? saved?.p?.[parseInt(pd.k[1])] ?? pd.min;
      html += `<div class="editor-row">
        <label>${pd.n}</label>
        <input type="range" min="${pd.min}" max="${pd.max}" step="${pd.step}" value="${val}"
               class="param-slider" data-key="${pd.k}"/>
        <span class="param-val">${val}</span>
      </div>`;
    }

    // Entity binding (for buzzer and ha_presence_gate)
    if (type === 14 || type === 17) {
      html += `<div class="editor-row">
        <label>Entity</label>
        <input type="text" id="ctrl-entity-id" value="${esc(this._editData.eid ?? saved?.eid)}" placeholder="binary_sensor.xxx"/>
      </div>`;
    }

    html += `<div class="editor-actions">
        <button id="btn-ctrl-apply" class="btn-accent">Apply</button>
        <button id="btn-ctrl-clear" class="btn-danger">Clear</button>
      </div>
    </div>`;
    return html;
  }

  // ── Action Bar ─────────────────────────────────────────────────────

  _renderActions() {
    return `<div class="actions">
      <button id="btn-save" class="btn-accent">💾 Save to Flash</button>
      <button id="btn-reload" class="btn-sm">↻ Reload</button>
    </div>`;
  }

  // ── Event handlers ─────────────────────────────────────────────────

  _attachEvents(root) {
    // Profile buttons
    root.querySelectorAll('.profile-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._selProfile = parseInt(btn.dataset.profile);
        this._selLayer = -1;
        this._selCtrl = -1;
        this._editData = {};
        this._profileCfg = null;  // do not show the previous profile meanwhile
        this._requestProfileConfig();
        this._render();
      });
    });

    // Strip tabs
    root.querySelectorAll('.strip-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this._selStrip = parseInt(tab.dataset.strip);
        this._selLayer = -1;
        this._editData = {};
        this._render();
      });
    });

    // Layer rows
    root.querySelectorAll('.layer-row:not(.ctrl)').forEach(row => {
      row.addEventListener('click', () => {
        this._selLayer = parseInt(row.dataset.layer);
        this._selCtrl = -1;
        this._editData = {};
        this._render();
      });
    });

    // Control layer rows
    root.querySelectorAll('.layer-row.ctrl').forEach(row => {
      row.addEventListener('click', () => {
        this._selCtrl = parseInt(row.dataset.ctrl);
        this._selLayer = -1;
        this._editData = {};
        this._render();
      });
    });

    // Param sliders
    root.querySelectorAll('.param-slider').forEach(slider => {
      slider.addEventListener('input', () => {
        this._editData[slider.dataset.key] = parseFloat(slider.value);
        slider.nextElementSibling.textContent = slider.value;
      });
    });

    // Intensity slider
    const intSlider = root.getElementById('intensity');
    if (intSlider) {
      intSlider.addEventListener('input', () => {
        this._editData.int = parseInt(intSlider.value);
        intSlider.nextElementSibling.textContent = intSlider.value;
      });
    }

    // Type select
    const typeSelect = root.getElementById('prim-type');
    if (typeSelect) {
      typeSelect.addEventListener('change', () => {
        this._editData.type = parseInt(typeSelect.value);
        this._render();
      });
    }

    // Apply layer
    const btnApply = root.getElementById('btn-apply');
    if (btnApply) {
      btnApply.addEventListener('click', () => this._applyLayer());
    }

    // Clear layer
    const btnClear = root.getElementById('btn-clear');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        this._callService('clear_layer', {
          profile: this._selProfile,
          strip: this._selStrip,
          layer: this._selLayer,
        });
      });
    }

    // Apply control layer
    const btnCtrlApply = root.getElementById('btn-ctrl-apply');
    if (btnCtrlApply) {
      btnCtrlApply.addEventListener('click', () => this._applyCtrlLayer());
    }

    // Clear control layer
    const btnCtrlClear = root.getElementById('btn-ctrl-clear');
    if (btnCtrlClear) {
      btnCtrlClear.addEventListener('click', () => {
        this._callService('clear_control_layer', {
          profile: this._selProfile,
          slot: this._selCtrl,
        });
      });
    }

    // Rename
    const btnRename = root.getElementById('btn-rename');
    if (btnRename) {
      btnRename.addEventListener('click', () => {
        const name = root.getElementById('profile-name').value;
        this._callService('rename_profile', {profile: this._selProfile, name});
      });
    }

    // Activate
    const btnActivate = root.getElementById('btn-activate');
    if (btnActivate) {
      btnActivate.addEventListener('click', () => {
        this._callService('set_profile', {profile_index: this._selProfile});
      });
    }

    // Save
    const btnSave = root.getElementById('btn-save');
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        this._callService('save_profiles', {});
      });
    }

    // Reload
    const btnReload = root.getElementById('btn-reload');
    if (btnReload) {
      btnReload.addEventListener('click', () => {
        this._requestProfileConfig();
      });
    }
  }

  // ── Apply service calls ────────────────────────────────────────────

  async _applyLayer() {
    const root = this.shadowRoot;
    const at = {profile: this._selProfile, strip: this._selStrip, layer: this._selLayer};
    // Whatever was not touched in the editor keeps its saved value
    const saved = this._findLayer(this._profileCfg, at.strip, at.layer);
    const type = this._editData.type ?? saved?.t ?? 0;
    const param = (i) => this._editData[`p${i}`] ?? saved?.p?.[i] ?? 0;
    const [r, g, b] = this._hexToRgb(root.getElementById('color-pick')?.value || '#ffffff');

    await this._callService('configure_layer', {
      ...at,
      type: type,
      color_r: r,
      color_g: g,
      color_b: b,
      param0: param(0),
      param1: param(1),
      param2: param(2),
      param3: param(3),
      entity_id: root.getElementById('entity-id')?.value || '',
      value_min: parseFloat(root.getElementById('val-min')?.value || '0'),
      value_max: parseFloat(root.getElementById('val-max')?.value || '100'),
      intensity: this._editData.int ?? saved?.int ?? 255,
    });

    // configure_layer creates the layer from scratch: put back the other colours
    // and the threshold, which this editor does not show.
    if (!saved || type === 0) return;
    for (let i = 1; i < (saved.c?.length || 0); i++) {
      const [cr, cg, cb] = saved.c[i];
      if (cr || cg || cb) {
        await this._callService('set_layer_color', {...at, color_index: i, r: cr, g: cg, b: cb});
      }
    }
    if (saved.th?.on) {
      const [c0, c1, c2] = saved.th.c;
      await this._callService('set_threshold', {
        ...at, enabled: 1, threshold1: saved.th.t1, threshold2: saved.th.t2,
        r0: c0[0], g0: c0[1], b0: c0[2],
        r1: c1[0], g1: c1[1], b1: c1[2],
        r2: c2[0], g2: c2[1], b2: c2[2],
      });
    }
  }

  _applyCtrlLayer() {
    const root = this.shadowRoot;
    const type = CTRL_TYPES[this._selCtrl];
    const entityId = root.getElementById('ctrl-entity-id')?.value || '';

    this._callService('configure_control_layer', {
      profile: this._selProfile,
      slot: this._selCtrl,
      type: type,
      param0: this._editData.p0 ?? this._findControl(this._profileCfg, this._selCtrl)?.p?.[0] ?? 0,
      entity_id: entityId,
    });
  }

  // ── Color helpers ──────────────────────────────────────────────────

  _rgbToHex(c) {
    return '#' + [c[0],c[1],c[2]].map(v => v.toString(16).padStart(2,'0')).join('');
  }
  _hexToRgb(hex) {
    const m = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m ? [parseInt(m[1],16), parseInt(m[2],16), parseInt(m[3],16)] : [255,255,255];
  }

  // ── Styles ─────────────────────────────────────────────────────────

  _styles() {
    return `
      :host { display: block; }
      ha-card { padding: 16px; }
      .preview { text-align: center; margin-bottom: 12px; }
      .preview svg { width: 200px; height: 200px; background: #0a0a1a; border-radius: 50%; }
      .profile-bar { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 8px; }
      .profile-btn {
        padding: 4px 8px; border: 1px solid #444; border-radius: 4px;
        background: #1a1a2e; color: #ccc; font-size: 11px; cursor: pointer;
      }
      .profile-btn.selected { border-color: var(--primary-color, #03a9f4); color: #fff; }
      .profile-btn.active { background: #1a3a2e; }
      .rename-row { display: flex; gap: 6px; align-items: center; margin-bottom: 12px; }
      .rename-row input { flex: 1; padding: 4px 8px; background: #1a1a2e; border: 1px solid #444;
        color: #ccc; border-radius: 4px; font-size: 12px; }
      .strip-tabs { display: flex; gap: 4px; margin-bottom: 8px; }
      .strip-tab {
        flex: 1; padding: 6px; border: 1px solid #333; border-radius: 4px;
        background: #1a1a2e; color: #aaa; font-size: 12px; cursor: pointer; text-align: center;
      }
      .strip-tab.selected { border-color: var(--primary-color, #03a9f4); color: #fff; background: #162040; }
      .section-title { font-size: 12px; color: #888; margin: 10px 0 4px; text-transform: uppercase; letter-spacing: 1px; }
      .layers { display: flex; flex-direction: column; gap: 2px; margin-bottom: 8px; }
      .layer-row {
        display: flex; align-items: center; gap: 8px; padding: 6px 8px;
        background: #1a1a2e; border-radius: 4px; cursor: pointer; border: 1px solid transparent;
      }
      .layer-row:hover { background: #222244; }
      .layer-row.selected { border-color: var(--primary-color, #03a9f4); background: #162040; }
      .layer-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .layer-idx { font-size: 11px; color: #666; width: 20px; }
      .layer-type { font-size: 12px; color: #ccc; flex: 1; }
      .layer-entity { font-size: 10px; color: #666; }
      .editor {
        background: #12122a; border: 1px solid #333; border-radius: 6px;
        padding: 10px; margin-bottom: 8px;
      }
      .editor-title { font-size: 13px; color: #aaa; margin-bottom: 8px; font-weight: 500; }
      .editor-row {
        display: flex; align-items: center; gap: 6px; margin-bottom: 6px;
        flex-wrap: wrap;
      }
      .editor-row label { font-size: 11px; color: #888; min-width: 50px; }
      .editor-row select, .editor-row input[type="text"], .editor-row input[type="number"] {
        padding: 3px 6px; background: #1a1a2e; border: 1px solid #444;
        color: #ccc; border-radius: 3px; font-size: 12px;
      }
      .editor-row select { flex: 1; }
      .editor-row input[type="range"] { flex: 1; min-width: 80px; }
      .editor-row input[type="color"] { width: 36px; height: 24px; border: none; padding: 0; cursor: pointer; }
      .param-val { font-size: 11px; color: #888; min-width: 30px; text-align: right; }
      .editor-actions { display: flex; gap: 8px; margin-top: 8px; }
      .actions { display: flex; gap: 8px; margin-top: 12px; }
      button { cursor: pointer; }
      .btn-sm { padding: 4px 10px; border: 1px solid #555; border-radius: 4px;
        background: #1a1a2e; color: #ccc; font-size: 11px; }
      .btn-accent { padding: 6px 14px; border: none; border-radius: 4px;
        background: var(--primary-color, #03a9f4); color: #fff; font-size: 12px; }
      .btn-danger { padding: 6px 14px; border: none; border-radius: 4px;
        background: #c0392b; color: #fff; font-size: 12px; }
    `;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Registration
// ═══════════════════════════════════════════════════════════════════════════

customElements.define('the-circle-card', TheCircleCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'the-circle-card',
  name: 'The Circle',
  description: 'Visual profile editor for The Circle LED ring component',
});
