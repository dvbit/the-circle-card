// Writes the animations of the README files, with the drawing code of the card.
//   node tools/make-animations.mjs [folder]     (default: images)
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import vm from 'node:vm';
import {profileSvg} from './profiles.mjs';

export function loadCard() {
  // The card needs only these to load outside a browser
  let card;
  const window = {};
  vm.runInNewContext(readFileSync(fileURLToPath(new URL('../the-circle-card.js', import.meta.url)), 'utf8'), {
    window, console: {info() {}}, document: {}, HTMLElement: class {}, structuredClone,
    customElements: {define: (name, cls) => { card = cls; }},
  });
  return card.drawing;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2] || fileURLToPath(new URL('../images', import.meta.url));
  mkdirSync(folder, {recursive: true});
  const card = loadCard();
  const {PRIMITIVES, demoSvg, heroSvg} = card;
  // GitHub and HACS show a Markdown picture at its own size
  const write = (name, svg, size) => writeFileSync(join(folder, `${name}.svg`),
    svg.replace('<svg ', `<svg width="${size}" height="${size}" `));
  write('the-circle', heroSvg(), 260);
  PRIMITIVES.forEach(({key}, type) => {
    if (type) write(key, demoSvg(type), 120);
  });
  // The examples of the README files
  const lists = JSON.parse(readFileSync(new URL('./profiles.json', import.meta.url), 'utf8'));
  lists.steps.forEach((p) => write(`step-${p.id}`, profileSvg(card, p, {still: 0}), 150));
  lists.examples.forEach((p) => write(`example-${p.id}`, profileSvg(card, p), 150));
  lists.profiles.forEach((p) => write(`profile-${p.id}`, profileSvg(card, p), 260));
}
