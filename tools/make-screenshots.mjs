// Takes the screenshots of the README files, in English and Italian, with the
// example profiles of tools/profiles.json: no Home Assistant and no board.
//   node tools/make-screenshots.mjs [folder]     (default: images/screenshots)
// Needs Playwright with Chromium: https://playwright.dev/docs/library
import {mkdirSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {loadCard} from './make-animations.mjs';
import {layersAt} from './profiles.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const folder = process.argv[2] || path('../images/screenshots');
const {PRIMITIVES} = loadCard();
const {profiles} = JSON.parse(readFileSync(path('./profiles.json'), 'utf8'));

const NAMES = {
  en: ['Clock', 'Energy', 'Prices', 'Pomodoro', 'Family', 'Pasta', 'Wind', 'Temperature', 'Doorbell', 'Air'],
  it: ['Orologio', 'Energia', 'Prezzi', 'Pomodoro', 'Famiglia', 'Pasta', 'Vento', 'Temperatura', 'Campanello', 'Aria'],
};
const IDS = ['clock', 'energy', 'prices', 'pomodoro', 'presence', 'pasta', 'wind', 'temperature', 'doorbell', 'air'];
const [PRICES, PASTA, DOORBELL] = ['prices', 'pasta', 'doorbell'].map((id) => IDS.indexOf(id));
const WHITE = [[255, 255, 255]];
const RULES = {[DOORBELL]: [
  {i: 0, t: 14, c: WHITE, p: [2, 0, 0, 0], eid: 'binary_sensor.doorbell_ringing', vx: 1},
  {i: 4, t: 26, c: WHITE, p: [30, 0, 0, 0], eid: 'binary_sensor.doorbell_ringing', vx: 1}]};

// The states of the entities, at a moment of the animation where there is something to see
const MOMENT = 0.45;
const states = {'sensor.the_circle_profiles_list': {state: '1'}, 'binary_sensor.doorbell_ringing': {state: 'on'}};
/// A profile as the board sends it
const board = (index) => {
  const profile = profiles.find(({id}) => id === IDS[index]);
  const strip = (key, i) => ({i, l: layersAt(profile[key] || [], profile.demo || {}, MOMENT, PRIMITIVES).map((layer) => {
    if (layer.eid) states[layer.eid] = {state: layer.state ?? (layer.left ? 'on' : 'off')};
    return layer;
  })});
  return {p: index, s: [strip('inner', 0), strip('outer', 1)], cl: RULES[index] || []};
};
const data = IDS.map((id, i) => board(i));

mkdirSync(folder, {recursive: true});
const browser = await chromium.launch();
for (const language of ['en', 'it']) {
  /// Opens the card on a profile and takes the picture of the parts from `first` to `last`
  const shot = async (name, profile, steps, first = '#rings', last = '[data-act="save"]') => {
    const page = await browser.newPage({viewport: {width: 464, height: 1300}, deviceScaleFactor: 2});
    page.on('pageerror', (e) => { throw e; });
    await page.setContent('<style>body{margin:12px;background:#111;font-family:Roboto,"Liberation Sans",sans-serif;color:#e1e1e1}</style>');
    await page.addScriptTag({path: path('../the-circle-card.js')});
    await page.evaluate(({language, names, data, states, profile}) => {
      const list = {active: profile, count: 10, layers: 10, types: 26, triggers: 3, leds: [263, 133, 0],
        profiles: names.map((n, i) => ({i, n}))};
      const answer = (value) => ({response: {data: JSON.stringify(value)}});
      const card = document.createElement('the-circle-card');
      card.setConfig({profiles_entity: 'sensor.the_circle_profiles_list', device: 'the_circle'});
      card.hass = {language, states, callService: async (domain, service, {profile: p} = {}) =>
        answer(service.endsWith('get_profiles') ? list : data[p])};
      document.body.append(card);
    }, {language, names: NAMES[language], data, states, profile});
    await page.waitForTimeout(400);
    for (const step of [`[data-profile="${profile}"]`, ...steps]) {
      await page.locator(step).click();
      await page.waitForTimeout(150);
    }
    await page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.blur());
    await page.mouse.move(0, 0);
    await page.waitForTimeout(400);
    const from = await page.locator(first).first().boundingBox();
    const to = await page.locator(last).last().boundingBox();
    const margin = first === '#rings' ? 12 : 2;  // the rows are close to each other
    await page.screenshot({path: join(folder, `${name}-${language}.png`), fullPage: true, clip: {
      x: 0, width: 464, y: from.y - margin, height: to.y + to.height - from.y + 2 * margin}});
    await page.close();
  };
  await shot('card', PRICES, []);
  await shot('layer', PASTA, ['[data-layer="0"]'], '[data-layer="0"]', '[data-layer="1"]');
  await shot('primitives', PASTA, ['[data-layer="2"]'], '[data-layer="2"]', '[data-act="cancel"]');
  await shot('rule', DOORBELL, ['[data-ctrl="4"]'], '[data-ctrl="0"]');
}
await browser.close();
