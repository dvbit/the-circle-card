// Checks that the card draws what the component draws: 2600 single layers and
// 2500 stacks with the composition primitives (types 18-25), all random.
//   git clone https://github.com/dvbit/the-circle
//   g++ -std=gnu++20 -Ithe-circle/tests/stubs -Ithe-circle/components/the_circle tests/render.cpp -o /tmp/render
//   node tests/compare.mjs /tmp/render
import {execFileSync} from 'node:child_process';
import {loadCard} from '../tools/make-animations.mjs';

const {LedEngine, WhenWatch} = loadCard();

// Always the same random numbers
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(random() * list.length)];
const upTo = (max) => Math.floor(random() * max);

const PARAMS = {
  1: () => [pick([0, 359, random() * 360]), pick([0, 3, 20])],
  2: () => [upTo(360), upTo(360)],
  3: () => [upTo(360), upTo(360), pick([0, 1])],
  5: () => [upTo(360), upTo(360)],
  6: () => [upTo(90), upTo(90), upTo(90), upTo(90)],
  7: () => [30, 0.1, 1],
  8: () => [2, 12, pick([0, 1])],
  9: () => [5],
  10: () => [2, 0.5],
  11: () => [0.25, 10],
  12: () => [10, 20, pick([0, 1])],
  13: () => [pick([0, 1, 2]), 2],
  18: () => [1 + upTo(4), upTo(4), upTo(100), 0],
  19: () => [upTo(361), upTo(361), pick([0, 1])],
  20: () => [upTo(721) - 360, pick([0, 7, -13])],
  21: () => [1 + upTo(60), upTo(8), upTo(3), upTo(5)],
  22: () => [2 + upTo(11), upTo(3)],
  23: () => [upTo(3), 1 + upTo(300), pick([0, 0.1, 0.5]), pick([1, 0.7])],
  24: () => [600, upTo(361), pick([0, 1])],
  25: () => [pick([0, 2, 7, 24, 48]), upTo(361)],
};

function randomLayer(i, t) {
  const p = [...(PARAMS[t]?.() || []), 0, 0, 0, 0].slice(0, 4).map((x) => +x.toFixed(3));
  return {i, t, p, int: pick([255, 100, 0]), bound: pick([0, 1]), hv: pick([0, 100, -1, +(random() * 100).toFixed(2)]),
    vn: 0, vx: pick([100, 50]), on: t === 13 || t === 25 ? 1 : pick([0, 1])};
}

const cases = [];
for (let k = 0; k < 5100; k++) {
  const layers = k < 2600 ? [randomLayer(0, 1 + k % 13)]
    : Array.from({length: 10}, (_, i) => i).filter(() => random() < 0.6)
      .map((i) => randomLayer(i, random() < 0.5 ? 1 + upTo(13) : 18 + upTo(8)));
  if (layers.length) cases.push({now: upTo(600000), leds: pick([263, 133]), layers});
}

const input = cases.map(({now, leds, layers}) => [now, leds, layers.length, ...layers.flatMap((l) =>
  [l.i, l.t, ...l.p, l.int, l.bound, l.hv, l.vn, l.vx, l.on])].join(' ')).join('\n');
const output = execFileSync(process.argv[2], {input, maxBuffer: 1e9}).toString().trim().split('\n');

const COLORS = [[200, 100, 50], [10, 220, 90], [0, 0, 255], [90, 9, 99]];
let wrong = 0;
cases.forEach(({now, leds, layers}, k) => {
  const board = output[k].trim().split(' ').map((led) => led.split(',').map(Number));
  const card = LedEngine.render(layers.map((l) => {
    const layer = {...l, c: COLORS, eid: l.bound ? 'x' : undefined, valid: l.hv !== -1, th: {on: l.on}};
    // The same as in render.cpp: started 150 s ago, and this list
    if (l.t === 24 && l.bound) layer.left = l.hv === -1 ? 0 : 0.75;
    if (l.t === 25 && l.bound) layer.state = '[10, 40,,70,x,5,' + Array(60).fill(50).join(',') + ']';
    if (l.t === 18) {
      const watch = new WhenWatch();
      if (l.bound) watch.update(layer, l.hv === -1 ? 'unavailable' : String(l.hv), now);
      layer.on = watch.isOn(now);
    }
    return layer;
  }), leds, now);
  // Single precision on the board: a colour may differ by 2 and one LED may be the next one
  const different = card.filter((led, i) => led.some((v, j) => Math.abs(v - board[i][j]) > 2)).length;
  if (different > (layers.length > 1 ? 3 : 1)) {
    if (wrong++ < 5) console.log(`${different} LEDs differ:`, JSON.stringify(cases[k]));
  }
});
console.log(`${cases.length} cases, ${wrong} wrong`);
if (wrong) process.exit(1);
