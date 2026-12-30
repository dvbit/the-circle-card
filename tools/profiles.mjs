// Draws the profiles of tools/profiles.json, the examples of the README files.
// Used by make-animations.mjs.
//
// profiles.json: {examples, profiles, steps}, each a list of
//   {id, title, inner: [layers], outer: [layers], demo: {entity: how it moves}, points}
// points: how many the outer ring of the picture has, 88 if missing.
// A layer is written as for script.the_circle_load_profile:
//   {type, params, color | colors, entity, range, limits, limit_colors, brightness}
// An entity of `demo` is
//   a value               it does not change
//   [[time, value], ...]  time 0-1 of the loop; numbers move, states jump
//   {run: [from, to]}     a countdown that empties between those times

const LOOP_S = 4;                 // DEMO_MS of the card
const BLACK = [0, 0, 0];
const DEFAULT_LIMIT_COLORS = [[0, 255, 0], [255, 255, 0], [255, 0, 0]];

// Real speeds that do not fit in the loop would jump at its end: use the nearest that fits
const SPEED = {pulse: 0, spin: 1, rainbow: 0, comet: 0, wave: 1, rotate: 1};
const TURN = 60 / LOOP_S;

const toNumber = (v) => (typeof v === 'number' ? v
  : ({home: 1, on: 1, locked: 1, active: 1}[v] ?? (Number.isFinite(Number(v)) ? Number(v) : 0)));

/// Value of a demo entity at time t of the loop
function valueAt(demo, t) {
  if (!Array.isArray(demo)) return demo;
  let k = 0;
  while (k + 1 < demo.length && demo[k + 1][0] <= t) k++;
  const [t0, a] = demo[k], next = demo[k + 1];
  if (!next || typeof a !== 'number') return a;
  return a + (next[1] - a) * (t - t0) / (next[0] - t0);
}

function isOn([, condition = 0, limit = 0], value, first) {
  if (condition === 4) return value !== first;
  const v = toNumber(value);
  return [v >= 0.5, v < 0.5, v > limit, v < limit][condition];
}

/// The layers of a ring as LedEngine draws them, at time t (0-1) of the loop
export function layersAt(ring, demo, t, PRIMITIVES) {
  return ring.map((l, i) => {
    const type = PRIMITIVES.findIndex((p) => p.key === l.type);
    if (type < 1) throw new Error(`Unknown primitive: ${l.type}`);
    const p = [...(l.params || []), 0, 0, 0, 0].slice(0, 4);
    const s = SPEED[l.type];
    if (s !== undefined && p[s]) p[s] = Math.sign(p[s]) * Math.max(1, Math.round(Math.abs(p[s]) / TURN)) * TURN;
    const colors = l.colors || [l.color || [255, 255, 255]];
    const layer = {i, t: type, p, c: [0, 1, 2, 3].map((k) => colors[k] || BLACK), int: l.brightness ?? 255,
      vn: l.range?.[0] ?? 0, vx: l.range?.[1] ?? 100, valid: true};
    if (l.limits) layer.th = {on: 1, t1: l.limits[0], t2: l.limits[1], c: l.limit_colors || DEFAULT_LIMIT_COLORS};
    if (!l.entity) return layer;
    if (demo[l.entity] === undefined) throw new Error(`No demo value for ${l.entity}`);
    const value = valueAt(demo[l.entity], t);
    layer.eid = l.entity;
    if (value?.run) {
      const [from, to] = value.run;
      layer.left = t >= from && t < to ? 1 - (t - from) / (to - from) : 0;
    } else {
      layer.state = String(value);
      layer.hv = toNumber(value);
      if (l.type === 'when') layer.on = isOn(p, value, valueAt(demo[l.entity], 0));
    }
    return layer;
  });
}

const RINGS = [{key: 'inner', leds: 263, radius: 90}, {key: 'outer', leds: 133, radius: 71}];
const OFF = [38, 38, 74];
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
// A dim LED is easier to see than the same number on a screen, and never darker than one that is off
const onScreen = (c) => hex(c.map((v, k) => 255 - (255 - 255 * (v / 255) ** 0.7) * (255 - OFF[k]) / 255));

/**
 * One picture: the rings with their real number of LEDs. An animation shows one
 * point for every few LEDs, the brightest, to keep the file small.
 * @param {number} [still] time of a picture that does not move
 */
export function profileSvg({LedEngine, PRIMITIVES}, profile, {frames = 48, points = profile.points || 88, still} = {}) {
  const used = RINGS.filter(({key}) => profile[key]?.length);
  let content = '';
  for (const {key, leds, radius} of used) {
    const film = Array.from({length: still === undefined ? frames : 1}, (_, f) => {
      const t = still ?? f / frames;
      return LedEngine.render(layersAt(profile[key], profile.demo || {}, t, PRIMITIVES), leds, t * LOOP_S * 1000);
    });
    const count = Math.round(points * radius / 90);
    const size = +(radius * Math.PI / count * 0.82).toFixed(2);
    const brightest = (frame, d) => {
      let best = BLACK;
      for (let i = Math.floor(d * leds / count); i < Math.floor((d + 1) * leds / count); i++) {
        if (Math.max(...frame[i]) > Math.max(...best)) best = frame[i];
      }
      return best;
    };
    let dots = '';
    for (let d = 0; d < count; d++) {
      const a = (d / count * 360 - 90) * Math.PI / 180;
      const colors = film.map((frame) => onScreen(brightest(frame, d)));
      const keys = colors.map((c, f) => f).filter((f) => f === 0 || colors[f] !== colors[f - 1]);
      const fill = colors[0] === hex(OFF) ? '' : ` fill="${colors[0]}"`;
      const place = `cx="${(100 + radius * Math.cos(a)).toFixed(1)}" cy="${(100 + radius * Math.sin(a)).toFixed(1)}" r="${size}"${fill}`;
      dots += keys.length < 2 ? `<circle ${place}/>`
        : `<circle ${place}><animate attributeName="fill" dur="${LOOP_S}s" repeatCount="indefinite" calcMode="discrete" ` +
          `keyTimes="${keys.map((f) => +(f / frames).toFixed(3)).join(';')}" values="${keys.map((f) => colors[f]).join(';')}"/></circle>`;
    }
    content += `<g fill="${hex(OFF)}">${dots}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${profile.title}">` +
    `<rect width="200" height="200" rx="16" fill="#12122a"/>${content}</svg>`;
}
