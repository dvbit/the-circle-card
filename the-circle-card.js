/**
 * The Circle Card – Custom Lovelace card for The Circle ESPHome component.
 *
 * Features:
 *   - Live preview of the LED rings, drawn with the same rules as the board
 *   - Profile selector with rename
 *   - Visual layer editor, up to 10 layers per ring
 *   - An animation and a short description for every primitive
 *   - Control layer editor (buzzer, lux, mmWave and HA presence gates, activation)
 *   - Texts in English, French, Italian, Spanish and German
 *
 * Config:
 *   type: custom:the-circle-card
 *   profiles_entity: sensor.the_circle_profiles_list
 *   device: the_circle   # ESPHome device name for the action prefix
 *
 * Data flow (component v2.1+; types 18-21 need v3.1, 22-25 v3.2, 26 v3.3):
 *   profiles_entity only signals that something changed ({"active":1,"rev":12}).
 *   The JSON itself comes from the actions <device>_get_profiles and
 *   <device>_get_profile, because HA rejects states over 255 characters.
 *
 * Ref: HA custom card docs – https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card
 * Ref: docs/SPEC.md in https://github.com/dvbit/the-circle
 */

const CARD_VERSION = '2.4';
console.info(`[the-circle-card] version ${CARD_VERSION}`);

// Escape text that goes into the HTML templates (names, entity ids).
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// ═══════════════════════════════════════════════════════════════════════════
// Primitives
// ═══════════════════════════════════════════════════════════════════════════

// Parameters: k = param0..3 of the action configure_layer, n = key of the text,
// d = value for a new layer, opts = keys of the texts of a fixed choice,
// field = a box for a number of any size instead of a slider,
// only = shown if this function of the parameters says so.
const angle = (k, n, d) => ({k, n, min: 0, max: 360, step: 1, d});
const direction = (k) => ({k, n: 'direction', d: 0, opts: ['clockwise', 'anticlockwise']});

/**
 * One entry per primitive type; the index is the type number of the component.
 *   key     name in the texts and in the image files
 *   params  see above
 *   colors  how many of the 4 colour slots it uses
 *   entity  the value of an entity can drive it; 'state' if it has no minimum and maximum
 *   usesEntity  if given, the entity is used only when this function of the parameters says so
 *   zonesText   key of the text of the box that turns on the thresholds, if not 'zones'
 *   thresholds  starting limits and colours, if not DEFAULT_ZONES
 *   compose it changes other layers and has no brightness of its own
 *   zones   the colour can follow the value (threshold modifier)
 */
const PRIMITIVES = [
  {key: 'none', params: [], colors: 0},
  {key: 'dot', params: [angle('p0', 'angle', 0), {k: 'p1', n: 'spread', min: 0, max: 20, step: 1, d: 2}],
   colors: 1, entity: true, zones: true},
  {key: 'arc', params: [angle('p0', 'start', 0), angle('p1', 'end', 90)], colors: 1, entity: true, zones: true},
  {key: 'trail', params: [angle('p0', 'start', 0), angle('p1', 'end', 180),
    {k: 'p2', n: 'fill', d: 0, opts: ['one_color', 'gradient_fill']}], colors: 2, entity: true, zones: true},
  {key: 'solid', params: [], colors: 1, entity: true, zones: true},
  {key: 'gradient', params: [angle('p0', 'start', 0), angle('p1', 'end', 360)], colors: 2, entity: true, zones: true},
  {key: 'segment', params: [1, 2, 3, 4].map((i) => ({k: `p${i - 1}`, n: `value${i}`, min: 0, max: 1000, step: 1, d: 25})),
   colors: 4, entity: true, zones: true},
  {key: 'pulse', params: [{k: 'p0', n: 'cpm', min: 1, max: 120, step: 1, d: 30},
    {k: 'p1', n: 'min_bright', min: 0, max: 1, step: 0.05, d: 0.1},
    {k: 'p2', n: 'max_bright', min: 0, max: 1, step: 0.05, d: 1}], colors: 1, entity: true, zones: true},
  {key: 'spin', params: [{k: 'p0', n: 'spread', min: 0, max: 20, step: 1, d: 2},
    {k: 'p1', n: 'rpm', min: 1, max: 60, step: 1, d: 10}, direction('p2')], colors: 1, entity: true, zones: true},
  {key: 'rainbow', params: [{k: 'p0', n: 'rpm', min: 1, max: 30, step: 1, d: 5}], colors: 0},
  {key: 'strobe', params: [{k: 'p0', n: 'hz', min: 0.5, max: 20, step: 0.5, d: 2},
    {k: 'p1', n: 'duty', min: 0.1, max: 0.9, step: 0.1, d: 0.5}], colors: 1, entity: true, zones: true},
  {key: 'sparkle', params: [{k: 'p0', n: 'density', min: 0.01, max: 0.5, step: 0.01, d: 0.1},
    {k: 'p1', n: 'changes', min: 1, max: 30, step: 1, d: 10}], colors: 1, entity: true, zones: true},
  {key: 'comet', params: [{k: 'p0', n: 'rpm', min: 1, max: 30, step: 1, d: 10},
    {k: 'p1', n: 'tail', min: 5, max: 60, step: 1, d: 20}, direction('p2')], colors: 1, entity: true, zones: true},
  {key: 'threshold', params: [{k: 'p0', n: 'show_as', d: 0, opts: ['whole_ring', 'trail', 'dot']},
    {k: 'p1', n: 'spread', min: 0, max: 10, step: 1, d: 0}], colors: 0, entity: true, zones: 'always'},
  // Control primitives: rules for the whole profile, one fixed slot each
  {key: 'buzzer', control: true, entity: true,
   params: [{k: 'p0', n: 'sound', d: 0, opts: ['notify', 'alert', 'alarm', 'chime', 'success', 'error']}]},
  {key: 'lux_gate', control: true, params: [{k: 'p0', n: 'max_lux', min: 10, max: 2000, step: 10, d: 500}]},
  {key: 'mmwave_gate', control: true, params: [{k: 'p0', n: 'max_cm', min: 50, max: 800, step: 10, d: 400}]},
  {key: 'ha_presence_gate', control: true, entity: true, params: []},
  // Composition primitives, since v3.1. Ref: docs/SPEC.md, "Release 3.1"
  {key: 'when', compose: true, entity: 'state', colors: 0, params: [
    {k: 'p0', n: 'layers_shown', min: 1, max: 9, step: 1, d: 1},
    {k: 'p1', n: 'condition', d: 0, opts: ['is_on', 'is_off', 'is_above', 'is_below', 'any_change']},
    {k: 'p2', n: 'limit', field: true, step: 'any', d: 0, only: (p) => p[1] === 2 || p[1] === 3},
    {k: 'p3', n: 'seconds', field: true, step: 'any', min: 0, max: 86400, d: 0}]},
  {key: 'mask', compose: true, entity: true, colors: 0, params: [angle('p0', 'start', 0), angle('p1', 'end', 360),
    {k: 'p2', n: 'mask_mode', d: 0, opts: ['keep_arc', 'hide_arc']}]},
  {key: 'rotate', compose: true, entity: true, colors: 0, params: [
    {k: 'p0', n: 'angle', min: -360, max: 360, step: 1, d: 0},
    {k: 'p1', n: 'rpm_signed', min: -60, max: 60, step: 1, d: 0}]},
  {key: 'ticks', colors: 2, params: [{k: 'p0', n: 'marks', min: 1, max: 60, step: 1, d: 12},
    {k: 'p1', n: 'large_every', min: 0, max: 60, step: 1, d: 3},
    {k: 'p2', n: 'normal_size', min: 0, max: 10, step: 1, d: 0},
    {k: 'p3', n: 'large_size', min: 0, max: 10, step: 1, d: 1}]},
  // Composition primitives, since v3.2. Ref: docs/SPEC.md, "Release 3.2"
  {key: 'repeat', compose: true, colors: 0, params: [{k: 'p0', n: 'copies', min: 2, max: 12, step: 1, d: 2},
    {k: 'p1', n: 'repeat_mode', d: 0, opts: ['whole_drawing', 'first_slice', 'mirrored_slice']}]},
  {key: 'wave', compose: true, entity: true, usesEntity: (p) => p[0] === 2, colors: 0, params: [
    {k: 'p0', n: 'wave_mode', d: 0, opts: ['breathe', 'blink', 'follow_entity']},
    {k: 'p1', n: 'cpm', min: 1, max: 300, step: 1, d: 30, only: (p) => p[0] !== 2},
    {k: 'p2', n: 'min_bright', min: 0, max: 1, step: 0.05, d: 0.1},
    {k: 'p3', n: 'max_bright', min: 0, max: 1, step: 0.05, d: 1}]},
  {key: 'countdown', entity: 'state', zones: true, zonesText: 'zones_left', colors: 1,
   thresholds: {t1: 20, t2: 50, c: [[255, 0, 0], [255, 255, 0], [0, 255, 0]]}, params: [
     {k: 'p0', n: 'duration', field: true, step: 'any', min: 1, max: 86400, d: 60},
     angle('p1', 'start', 0), direction('p2')]},
  {key: 'series', entity: 'state', zones: 'always', colors: 0, params: [
    {k: 'p0', n: 'sectors', min: 0, max: 48, step: 1, d: 0}, angle('p1', 'start', 0)]},
  // Rule, since v3.3; the trigger since v3.4. The board has two parameters: seconds, or -1 for
  // "when the sensor changes again", and the trigger. The editor shows three fields, see
  // _openDraft() and activationSeconds().
  {key: 'activate_profile', control: true, entity: true, params: [
    {k: 'p2', n: 'starts_when', d: 0, opts: ['turns_on', 'turns_off', 'on_or_off'], triggers: true},
    {k: 'p1', n: 'go_back', d: 0, opts: ['after_seconds', 'sensor_back'], only: (p) => p[2] !== ANY_CHANGE},
    {k: 'p0', n: 'stay_seconds', field: true, step: 'any', min: 0, max: 86400, d: 30, only: (p) => p[1] === 0 || p[2] === ANY_CHANGE}]},
];

const VISUAL_TYPES = PRIMITIVES.map((p, t) => t).filter((t) => t > 0 && !PRIMITIVES[t].control);
const CONTROL_TYPES = PRIMITIVES.map((p, t) => t).filter((t) => PRIMITIVES[t].control);
const LAST_TYPE_BEFORE_3_1 = 17;  // older components do not tell which types they have
const WHEN = 18;
const COUNTDOWN = 24;
const ACTIVATE = 26;
const ANY_CHANGE = 2;  // trigger of the activation rule without a way back: only the time counts

/// The seconds for the board from the fields of an activation rule
const activationSeconds = ([seconds, goBack, trigger]) => (goBack === 1 && trigger !== ANY_CHANGE ? -1 : Math.min(86400, Math.max(0, seconds)));
const DEFAULT_COLORS = [[255, 255, 255], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const DEFAULT_ZONES = {t1: 33, t2: 66, c: [[0, 255, 0], [255, 255, 0], [255, 0, 0]]};

const STRIP_NAMES = ['Inner Aura', 'Outer Aura', 'Inner Glow'];
const RING_R = [88, 70, 52];  // radius of each strip in the preview
const RING_W = 9;
const SVG_SIZE = 200;

// ═══════════════════════════════════════════════════════════════════════════
// Texts
// ═══════════════════════════════════════════════════════════════════════════

const TEXTS = {
  en: {
    none: "Empty",
    dot: "Dot",
    arc: "Arc",
    trail: "Trail",
    solid: "Solid",
    gradient: "Gradient",
    segment: "Segments",
    pulse: "Pulse",
    spin: "Spin",
    rainbow: "Rainbow",
    strobe: "Strobe",
    sparkle: "Sparkle",
    comet: "Comet",
    threshold: "Threshold",
    buzzer: "Buzzer",
    lux_gate: "Light rule",
    mmwave_gate: "Radar rule",
    activate_profile: "Activate profile",
    activate_profile_d: "Shows this profile when a sensor turns on, turns off or changes, whatever profile is shown. Then it can go back to the previous one.",
    starts_when: "Starts when the sensor",
    turns_on: "Turns on",
    turns_off: "Turns off",
    on_or_off: "Changes",
    go_back: "Go back",
    after_seconds: "After a time",
    sensor_back: "When the sensor changes again",
    stay_seconds: "Seconds (0 = it stays)",
    ha_presence_gate: "Presence rule",
    dot_d: "A point at an angle, fixed or set by an entity. Good for clock hands.",
    arc_d: "A lit arc between two angles. An entity can set its length.",
    trail_d: "A progress bar around the ring, in one colour or shaded.",
    solid_d: "The whole ring in one colour. Good as a background.",
    gradient_d: "A shade from one colour to another along an arc.",
    segment_d: "Up to four parts in proportion to their values.",
    pulse_d: "The whole ring fades in and out.",
    spin_d: "A point that keeps going round.",
    rainbow_d: "All the colours, turning around the ring.",
    strobe_d: "The whole ring flashes. Good for alarms.",
    sparkle_d: "Random points that light up and go out.",
    comet_d: "A point that goes round with a fading tail.",
    threshold_d: "The colour depends on the value of an entity: low, middle or high.",
    buzzer_d: "Plays a sound when an entity turns on.",
    lux_gate_d: "Shows the profile only when the room is dark enough.",
    mmwave_gate_d: "Shows the profile only when someone is near.",
    ha_presence_gate_d: "Shows the profile only while a Home Assistant entity says someone is there.",
    angle: "Angle°",
    spread: "LEDs on each side",
    start: "Start°",
    end: "End°",
    fill: "Fill",
    one_color: "One colour",
    gradient_fill: "Shaded",
    value1: "Value 1",
    value2: "Value 2",
    value3: "Value 3",
    value4: "Value 4",
    cpm: "Cycles per minute",
    min_bright: "Lowest brightness",
    max_bright: "Highest brightness",
    rpm: "Turns per minute",
    direction: "Direction",
    clockwise: "Clockwise",
    anticlockwise: "Anticlockwise",
    hz: "Flashes per second",
    duty: "Share of time on",
    density: "Share of LEDs lit",
    changes: "Changes per second",
    tail: "Tail (LEDs)",
    show_as: "Show as",
    whole_ring: "Whole ring",
    sound: "Sound",
    notify: "Notification",
    alert: "Alert",
    alarm: "Alarm",
    chime: "Chime",
    success: "Success",
    error: "Error",
    max_lux: "Show below (lux)",
    max_cm: "Within (cm)",
    color: "Colour",
    brightness: "Brightness",
    entity: "Entity",
    from: "From",
    to: "to",
    zones: "Colour by value",
    below: "Below",
    above: "Above",
    layer: "Layer",
    layers: "Layers",
    layers_hint: "The last layer covers the others.",
    rules: "Rules for the profile",
    choose: "Choose a primitive",
    change: "Change",
    cancel: "Cancel",
    apply: "Apply",
    clear: "Clear",
    save: "Save to the board",
    reload: "Reload",
    rename: "Rename",
    activate: "Activate",
    active: "Active",
    profile_name: "Profile name",
    loading: "Loading profiles…",
    no_entity: "This entity does not exist. Set profiles_entity to the Profiles List sensor of your board",
    read_error: "Cannot read the profiles",
    action_error: "The board did not accept the change",
    card_description: "Visual profile editor for The Circle LED rings",
    when: "When",
    mask: "Mask",
    rotate: "Rotate",
    ticks: "Ticks",
    when_d: "Shows the next layers only while a condition is true, or for some seconds. Good for a doorbell over the clock.",
    mask_d: "Keeps an arc of the layers below and turns off the rest. An entity can set its length.",
    rotate_d: "Turns all the layers below, by a fixed angle or without stopping.",
    ticks_d: "Evenly spaced marks, like a clock face. If the second colour is black, larger marks use the first.",
    layers_shown: "Next layers controlled (empty ones count)",
    condition: "Condition",
    is_on: "On",
    is_off: "Off",
    is_above: "Above",
    is_below: "Below",
    any_change: "Any change (doorbell, event)",
    limit: "Limit",
    seconds: "Seconds (0 = while true; 10 for any change)",
    mask_mode: "Arc",
    keep_arc: "Keep it, turn off the rest",
    hide_arc: "Turn it off, keep the rest",
    rpm_signed: "Turns per minute (negative = anticlockwise)",
    marks: "Marks",
    large_every: "A larger mark every (0 = none)",
    normal_size: "Normal marks: extra LEDs on each side",
    large_size: "Larger marks: extra LEDs on each side",
    repeat: "Repeat",
    wave: "Wave",
    countdown: "Countdown",
    series: "Series",
    repeat_d: "Repeats the layers below around the ring. One comet becomes three.",
    wave_d: "Makes all the layers below breathe, blink or follow the value of an entity.",
    countdown_d: "A ring that empties over a set time. The entity starts it when it turns on and cancels it when it turns off.",
    series_d: "Sectors coloured from a list of numbers in one entity, such as the energy prices of the day.",
    copies: "Copies",
    repeat_mode: "What to repeat",
    whole_drawing: "The whole drawing, turned",
    first_slice: "The first slice",
    mirrored_slice: "The first slice, mirrored",
    wave_mode: "Mode",
    breathe: "Breathe",
    blink: "Blink",
    follow_entity: "Follow the entity",
    duration: "Seconds",
    zones_left: "Colour by percentage left",
    sectors: "Sectors (0 = as many as the values)",
  },
  it: {
    none: "Vuoto",
    dot: "Punto",
    arc: "Arco",
    trail: "Scia",
    solid: "Tinta unita",
    gradient: "Sfumatura",
    segment: "Segmenti",
    pulse: "Respiro",
    spin: "Rotazione",
    rainbow: "Arcobaleno",
    strobe: "Lampeggio",
    sparkle: "Scintille",
    comet: "Cometa",
    threshold: "Soglie",
    buzzer: "Cicalino",
    lux_gate: "Regola luce",
    mmwave_gate: "Regola radar",
    activate_profile: "Attiva profilo",
    activate_profile_d: "Mostra questo profilo quando un sensore si accende, si spegne o cambia, qualunque sia quello in mostra. Poi può tornare al precedente.",
    starts_when: "Parte quando il sensore",
    turns_on: "Si accende",
    turns_off: "Si spegne",
    on_or_off: "Cambia",
    go_back: "Ritorno",
    after_seconds: "Dopo un tempo",
    sensor_back: "Quando il sensore cambia di nuovo",
    stay_seconds: "Secondi (0 = resta)",
    ha_presence_gate: "Regola presenza",
    dot_d: "Un punto a un angolo, fisso o dato da un'entità. Ideale per le lancette.",
    arc_d: "Un arco acceso tra due angoli. Un'entità può dare la lunghezza.",
    trail_d: "Una barra di avanzamento sull'anello, in tinta unita o sfumata.",
    solid_d: "Tutto l'anello di un colore. Ideale come sfondo.",
    gradient_d: "Una sfumatura da un colore all'altro lungo un arco.",
    segment_d: "Fino a quattro parti proporzionali ai valori.",
    pulse_d: "Tutto l'anello si accende e si spegne piano.",
    spin_d: "Un punto che gira di continuo.",
    rainbow_d: "Tutti i colori che girano sull'anello.",
    strobe_d: "Tutto l'anello lampeggia. Ideale per gli allarmi.",
    sparkle_d: "Punti casuali che si accendono e si spengono.",
    comet_d: "Un punto che gira con una coda che sfuma.",
    threshold_d: "Il colore dipende dal valore di un'entità: basso, medio o alto.",
    buzzer_d: "Suona quando un'entità si accende.",
    lux_gate_d: "Mostra il profilo solo se la stanza è abbastanza buia.",
    mmwave_gate_d: "Mostra il profilo solo se c'è qualcuno vicino.",
    ha_presence_gate_d: "Mostra il profilo solo se un'entità di Home Assistant segnala una presenza.",
    angle: "Angolo°",
    spread: "LED per lato",
    start: "Inizio°",
    end: "Fine°",
    fill: "Riempimento",
    one_color: "Un colore",
    gradient_fill: "Sfumato",
    value1: "Valore 1",
    value2: "Valore 2",
    value3: "Valore 3",
    value4: "Valore 4",
    cpm: "Cicli al minuto",
    min_bright: "Luminosità minima",
    max_bright: "Luminosità massima",
    rpm: "Giri al minuto",
    direction: "Verso",
    clockwise: "Orario",
    anticlockwise: "Antiorario",
    hz: "Lampeggi al secondo",
    duty: "Quota di tempo acceso",
    density: "Quota di LED accesi",
    changes: "Cambi al secondo",
    tail: "Coda (LED)",
    show_as: "Mostra come",
    whole_ring: "Tutto l'anello",
    sound: "Suono",
    notify: "Notifica",
    alert: "Avviso",
    alarm: "Allarme",
    chime: "Campanello",
    success: "Riuscito",
    error: "Errore",
    max_lux: "Mostra sotto (lux)",
    max_cm: "Entro (cm)",
    color: "Colore",
    brightness: "Luminosità",
    entity: "Entità",
    from: "Da",
    to: "a",
    zones: "Colore in base al valore",
    below: "Sotto",
    above: "Oltre",
    layer: "Livello",
    layers: "Livelli",
    layers_hint: "L'ultimo livello copre gli altri.",
    rules: "Regole del profilo",
    choose: "Scegli una primitiva",
    change: "Cambia",
    cancel: "Annulla",
    apply: "Applica",
    clear: "Svuota",
    save: "Salva sulla scheda",
    reload: "Ricarica",
    rename: "Rinomina",
    activate: "Attiva",
    active: "Attivo",
    profile_name: "Nome del profilo",
    loading: "Carico i profili…",
    no_entity: "Questa entità non esiste. Imposta profiles_entity sul sensore Profiles List della tua scheda",
    read_error: "Impossibile leggere i profili",
    action_error: "La scheda non ha accettato la modifica",
    card_description: "Editor visuale dei profili per gli anelli LED The Circle",
    when: "Quando",
    mask: "Maschera",
    rotate: "Ruota",
    ticks: "Tacche",
    when_d: "Mostra i livelli successivi solo se una condizione è vera, o per alcuni secondi. Ideale per un campanello sopra l'orologio.",
    mask_d: "Lascia un arco dei livelli sotto e spegne il resto. Un'entità può dare la lunghezza.",
    rotate_d: "Ruota tutti i livelli sotto, di un angolo fisso o di continuo.",
    ticks_d: "Tacche a distanza uguale, come un quadrante. Se il secondo colore è nero, le tacche grandi usano il primo.",
    layers_shown: "Livelli successivi controllati (contano anche i vuoti)",
    condition: "Condizione",
    is_on: "Acceso",
    is_off: "Spento",
    is_above: "Sopra",
    is_below: "Sotto",
    any_change: "Ogni cambiamento (campanello, evento)",
    limit: "Limite",
    seconds: "Secondi (0 = finché è vera; 10 per ogni cambiamento)",
    mask_mode: "Arco",
    keep_arc: "Tieni l'arco, spegni il resto",
    hide_arc: "Spegni l'arco, tieni il resto",
    rpm_signed: "Giri al minuto (negativo = antiorario)",
    marks: "Tacche",
    large_every: "Una tacca grande ogni (0 = nessuna)",
    normal_size: "Tacche normali: LED in più per lato",
    large_size: "Tacche grandi: LED in più per lato",
    repeat: "Ripeti",
    wave: "Onda",
    countdown: "Conto alla rovescia",
    series: "Serie",
    repeat_d: "Ripete i livelli sotto lungo l'anello. Una cometa diventa tre.",
    wave_d: "Fa respirare o lampeggiare tutti i livelli sotto, o ne lega la luminosità a un'entità.",
    countdown_d: "Un anello che si svuota in un tempo dato. L'entità lo avvia quando si accende e lo annulla quando si spegne.",
    series_d: "Settori colorati da un elenco di numeri in un'entità, come i prezzi dell'energia della giornata.",
    copies: "Copie",
    repeat_mode: "Cosa ripetere",
    whole_drawing: "Tutto il disegno, ruotato",
    first_slice: "Il primo spicchio",
    mirrored_slice: "Il primo spicchio, a specchio",
    wave_mode: "Modo",
    breathe: "Respira",
    blink: "Lampeggia",
    follow_entity: "Segui l'entità",
    duration: "Secondi",
    zones_left: "Colore in base alla percentuale rimasta",
    sectors: "Settori (0 = quanti i valori)",
  },
  fr: {
    none: "Vide",
    dot: "Point",
    arc: "Arc",
    trail: "Traînée",
    solid: "Uni",
    gradient: "Dégradé",
    segment: "Segments",
    pulse: "Pulsation",
    spin: "Rotation",
    rainbow: "Arc-en-ciel",
    strobe: "Clignotement",
    sparkle: "Étincelles",
    comet: "Comète",
    threshold: "Seuils",
    buzzer: "Buzzer",
    lux_gate: "Règle de lumière",
    mmwave_gate: "Règle radar",
    activate_profile: "Activer le profil",
    activate_profile_d: "Affiche ce profil quand un capteur s'active, se désactive ou change, quel que soit le profil affiché. Peut ensuite revenir au précédent.",
    starts_when: "Démarre quand le capteur",
    turns_on: "S'active",
    turns_off: "Se désactive",
    on_or_off: "Change",
    go_back: "Retour",
    after_seconds: "Après un temps",
    sensor_back: "Quand le capteur change à nouveau",
    stay_seconds: "Secondes (0 = il reste)",
    ha_presence_gate: "Règle de présence",
    dot_d: "Un point à un angle fixe ou donné par une entité. Idéal pour les aiguilles.",
    arc_d: "Un arc allumé entre deux angles. Une entité peut fixer sa longueur.",
    trail_d: "Une barre de progression autour de l'anneau, unie ou dégradée.",
    solid_d: "Tout l'anneau d'une couleur. Idéal comme fond.",
    gradient_d: "Un dégradé d'une couleur à l'autre le long d'un arc.",
    segment_d: "Jusqu'à quatre parts proportionnelles aux valeurs.",
    pulse_d: "Tout l'anneau s'allume et s'éteint en douceur.",
    spin_d: "Un point qui tourne sans arrêt.",
    rainbow_d: "Toutes les couleurs qui tournent sur l'anneau.",
    strobe_d: "Tout l'anneau clignote. Idéal pour les alarmes.",
    sparkle_d: "Des points au hasard s'allument et s'éteignent.",
    comet_d: "Un point qui tourne avec une queue qui s'estompe.",
    threshold_d: "La couleur dépend de la valeur d'une entité : basse, moyenne ou haute.",
    buzzer_d: "Émet un son quand une entité s'active.",
    lux_gate_d: "Affiche le profil seulement si la pièce est assez sombre.",
    mmwave_gate_d: "Affiche le profil seulement si quelqu'un est proche.",
    ha_presence_gate_d: "Affiche le profil seulement si une entité Home Assistant signale une présence.",
    angle: "Angle°",
    spread: "LED de chaque côté",
    start: "Début°",
    end: "Fin°",
    fill: "Remplissage",
    one_color: "Une couleur",
    gradient_fill: "Dégradé",
    value1: "Valeur 1",
    value2: "Valeur 2",
    value3: "Valeur 3",
    value4: "Valeur 4",
    cpm: "Cycles par minute",
    min_bright: "Luminosité minimale",
    max_bright: "Luminosité maximale",
    rpm: "Tours par minute",
    direction: "Sens",
    clockwise: "Horaire",
    anticlockwise: "Antihoraire",
    hz: "Éclats par seconde",
    duty: "Part du temps allumé",
    density: "Part de LED allumées",
    changes: "Changements par seconde",
    tail: "Queue (LED)",
    show_as: "Afficher comme",
    whole_ring: "Tout l'anneau",
    sound: "Son",
    notify: "Notification",
    alert: "Alerte",
    alarm: "Alarme",
    chime: "Carillon",
    success: "Réussite",
    error: "Erreur",
    max_lux: "Afficher sous (lux)",
    max_cm: "À moins de (cm)",
    color: "Couleur",
    brightness: "Luminosité",
    entity: "Entité",
    from: "De",
    to: "à",
    zones: "Couleur selon la valeur",
    below: "Sous",
    above: "Au-dessus",
    layer: "Calque",
    layers: "Calques",
    layers_hint: "Le dernier calque couvre les autres.",
    rules: "Règles du profil",
    choose: "Choisir une primitive",
    change: "Changer",
    cancel: "Annuler",
    apply: "Appliquer",
    clear: "Vider",
    save: "Enregistrer sur la carte",
    reload: "Recharger",
    rename: "Renommer",
    activate: "Activer",
    active: "Actif",
    profile_name: "Nom du profil",
    loading: "Chargement des profils…",
    no_entity: "Cette entité n'existe pas. Indiquez dans profiles_entity le capteur Profiles List de votre carte",
    read_error: "Impossible de lire les profils",
    action_error: "La carte n'a pas accepté la modification",
    card_description: "Éditeur visuel de profils pour les anneaux LED The Circle",
    when: "Quand",
    mask: "Masque",
    rotate: "Tourner",
    ticks: "Graduations",
    when_d: "Affiche les calques suivants seulement si une condition est vraie, ou pendant quelques secondes. Idéal pour une sonnette sur l'horloge.",
    mask_d: "Garde un arc des calques du dessous et éteint le reste. Une entité peut fixer sa longueur.",
    rotate_d: "Fait tourner tous les calques du dessous, d'un angle fixe ou sans arrêt.",
    ticks_d: "Des repères réguliers, comme un cadran. Si la deuxième couleur est noire, les grands repères prennent la première.",
    layers_shown: "Calques suivants contrôlés (vides compris)",
    condition: "Condition",
    is_on: "Activé",
    is_off: "Désactivé",
    is_above: "Au-dessus de",
    is_below: "En dessous de",
    any_change: "Tout changement (sonnette, événement)",
    limit: "Limite",
    seconds: "Secondes (0 = tant que c'est vrai ; 10 pour tout changement)",
    mask_mode: "Arc",
    keep_arc: "Garder l'arc, éteindre le reste",
    hide_arc: "Éteindre l'arc, garder le reste",
    rpm_signed: "Tours par minute (négatif = antihoraire)",
    marks: "Repères",
    large_every: "Un grand repère tous les (0 = aucun)",
    normal_size: "Repères normaux : LED en plus de chaque côté",
    large_size: "Grands repères : LED en plus de chaque côté",
    repeat: "Répéter",
    wave: "Onde",
    countdown: "Compte à rebours",
    series: "Série",
    repeat_d: "Répète les calques du dessous autour de l'anneau. Une comète en devient trois.",
    wave_d: "Fait respirer ou clignoter tous les calques du dessous, ou lie leur luminosité à une entité.",
    countdown_d: "Un anneau qui se vide en un temps donné. L'entité le lance en s'activant et l'annule en se désactivant.",
    series_d: "Des secteurs colorés selon une liste de nombres dans une entité, comme les prix de l'énergie du jour.",
    copies: "Copies",
    repeat_mode: "Que répéter",
    whole_drawing: "Tout le dessin, tourné",
    first_slice: "La première part",
    mirrored_slice: "La première part, en miroir",
    wave_mode: "Mode",
    breathe: "Respirer",
    blink: "Clignoter",
    follow_entity: "Suivre l'entité",
    duration: "Secondes",
    zones_left: "Couleur selon le pourcentage restant",
    sectors: "Secteurs (0 = autant que de valeurs)",
  },
  es: {
    none: "Vacía",
    dot: "Punto",
    arc: "Arco",
    trail: "Estela",
    solid: "Color liso",
    gradient: "Degradado",
    segment: "Segmentos",
    pulse: "Pulso",
    spin: "Giro",
    rainbow: "Arcoíris",
    strobe: "Parpadeo",
    sparkle: "Destellos",
    comet: "Cometa",
    threshold: "Umbrales",
    buzzer: "Zumbador",
    lux_gate: "Regla de luz",
    mmwave_gate: "Regla de radar",
    activate_profile: "Activar el perfil",
    activate_profile_d: "Muestra este perfil cuando un sensor se activa, se desactiva o cambia, sea cual sea el que se ve. Luego puede volver al anterior.",
    starts_when: "Empieza cuando el sensor",
    turns_on: "Se activa",
    turns_off: "Se desactiva",
    on_or_off: "Cambia",
    go_back: "Volver",
    after_seconds: "Después de un tiempo",
    sensor_back: "Cuando el sensor vuelve a cambiar",
    stay_seconds: "Segundos (0 = se queda)",
    ha_presence_gate: "Regla de presencia",
    dot_d: "Un punto en un ángulo fijo o dado por una entidad. Ideal para las agujas.",
    arc_d: "Un arco encendido entre dos ángulos. Una entidad puede fijar su longitud.",
    trail_d: "Una barra de progreso en el anillo, lisa o degradada.",
    solid_d: "Todo el anillo de un color. Ideal como fondo.",
    gradient_d: "Un degradado de un color a otro a lo largo de un arco.",
    segment_d: "Hasta cuatro partes proporcionales a sus valores.",
    pulse_d: "Todo el anillo se enciende y se apaga suavemente.",
    spin_d: "Un punto que gira sin parar.",
    rainbow_d: "Todos los colores girando en el anillo.",
    strobe_d: "Todo el anillo parpadea. Ideal para alarmas.",
    sparkle_d: "Puntos al azar que se encienden y se apagan.",
    comet_d: "Un punto que gira con una cola que se desvanece.",
    threshold_d: "El color depende del valor de una entidad: bajo, medio o alto.",
    buzzer_d: "Suena cuando una entidad se activa.",
    lux_gate_d: "Muestra el perfil solo si la habitación está bastante oscura.",
    mmwave_gate_d: "Muestra el perfil solo si hay alguien cerca.",
    ha_presence_gate_d: "Muestra el perfil solo si una entidad de Home Assistant indica presencia.",
    angle: "Ángulo°",
    spread: "LED por lado",
    start: "Inicio°",
    end: "Fin°",
    fill: "Relleno",
    one_color: "Un color",
    gradient_fill: "Degradado",
    value1: "Valor 1",
    value2: "Valor 2",
    value3: "Valor 3",
    value4: "Valor 4",
    cpm: "Ciclos por minuto",
    min_bright: "Brillo mínimo",
    max_bright: "Brillo máximo",
    rpm: "Vueltas por minuto",
    direction: "Sentido",
    clockwise: "Horario",
    anticlockwise: "Antihorario",
    hz: "Destellos por segundo",
    duty: "Parte del tiempo encendido",
    density: "Parte de LED encendidos",
    changes: "Cambios por segundo",
    tail: "Cola (LED)",
    show_as: "Mostrar como",
    whole_ring: "Todo el anillo",
    sound: "Sonido",
    notify: "Notificación",
    alert: "Aviso",
    alarm: "Alarma",
    chime: "Timbre",
    success: "Éxito",
    error: "Error",
    max_lux: "Mostrar por debajo de (lux)",
    max_cm: "A menos de (cm)",
    color: "Color",
    brightness: "Brillo",
    entity: "Entidad",
    from: "Desde",
    to: "hasta",
    zones: "Color según el valor",
    below: "Por debajo de",
    above: "Por encima",
    layer: "Capa",
    layers: "Capas",
    layers_hint: "La última capa cubre las demás.",
    rules: "Reglas del perfil",
    choose: "Elige una primitiva",
    change: "Cambiar",
    cancel: "Cancelar",
    apply: "Aplicar",
    clear: "Vaciar",
    save: "Guardar en la placa",
    reload: "Recargar",
    rename: "Renombrar",
    activate: "Activar",
    active: "Activo",
    profile_name: "Nombre del perfil",
    loading: "Cargando perfiles…",
    no_entity: "Esta entidad no existe. Indica en profiles_entity el sensor Profiles List de tu placa",
    read_error: "No se pueden leer los perfiles",
    action_error: "La placa no aceptó el cambio",
    card_description: "Editor visual de perfiles para los anillos LED The Circle",
    when: "Cuando",
    mask: "Máscara",
    rotate: "Girar",
    ticks: "Marcas",
    when_d: "Muestra las capas siguientes solo si se cumple una condición, o durante unos segundos. Ideal para un timbre sobre el reloj.",
    mask_d: "Deja un arco de las capas de abajo y apaga el resto. Una entidad puede fijar su longitud.",
    rotate_d: "Gira todas las capas de abajo, un ángulo fijo o sin parar.",
    ticks_d: "Marcas a la misma distancia, como una esfera. Si el segundo color es negro, las marcas grandes usan el primero.",
    layers_shown: "Capas siguientes controladas (cuentan las vacías)",
    condition: "Condición",
    is_on: "Encendido",
    is_off: "Apagado",
    is_above: "Por encima de",
    is_below: "Por debajo de",
    any_change: "Cualquier cambio (timbre, evento)",
    limit: "Límite",
    seconds: "Segundos (0 = mientras se cumpla; 10 para cualquier cambio)",
    mask_mode: "Arco",
    keep_arc: "Dejar el arco, apagar el resto",
    hide_arc: "Apagar el arco, dejar el resto",
    rpm_signed: "Vueltas por minuto (negativo = antihorario)",
    marks: "Marcas",
    large_every: "Una marca grande cada (0 = ninguna)",
    normal_size: "Marcas normales: LED extra por lado",
    large_size: "Marcas grandes: LED extra por lado",
    repeat: "Repetir",
    wave: "Onda",
    countdown: "Cuenta atrás",
    series: "Serie",
    repeat_d: "Repite las capas de abajo alrededor del anillo. Un cometa se convierte en tres.",
    wave_d: "Hace respirar o parpadear todas las capas de abajo, o vincula su brillo a una entidad.",
    countdown_d: "Un anillo que se vacía en un tiempo dado. La entidad lo inicia al encenderse y lo cancela al apagarse.",
    series_d: "Sectores coloreados según una lista de números en una entidad, como los precios de la energía del día.",
    copies: "Copias",
    repeat_mode: "Qué repetir",
    whole_drawing: "Todo el dibujo, girado",
    first_slice: "La primera porción",
    mirrored_slice: "La primera porción, en espejo",
    wave_mode: "Modo",
    breathe: "Respirar",
    blink: "Parpadear",
    follow_entity: "Seguir la entidad",
    duration: "Segundos",
    zones_left: "Color según el porcentaje restante",
    sectors: "Sectores (0 = tantos como valores)",
  },
  de: {
    none: "Leer",
    dot: "Punkt",
    arc: "Bogen",
    trail: "Spur",
    solid: "Einfarbig",
    gradient: "Verlauf",
    segment: "Segmente",
    pulse: "Pulsieren",
    spin: "Kreisen",
    rainbow: "Regenbogen",
    strobe: "Blinken",
    sparkle: "Funkeln",
    comet: "Komet",
    threshold: "Schwellen",
    buzzer: "Summer",
    lux_gate: "Lichtregel",
    mmwave_gate: "Radarregel",
    activate_profile: "Profil aktivieren",
    activate_profile_d: "Zeigt dieses Profil, wenn ein Sensor einschaltet, ausschaltet oder sich ändert, egal welches gerade läuft. Danach kann das vorherige zurückkommen.",
    starts_when: "Startet, wenn der Sensor",
    turns_on: "Einschaltet",
    turns_off: "Ausschaltet",
    on_or_off: "Sich ändert",
    go_back: "Zurück",
    after_seconds: "Nach einer Zeit",
    sensor_back: "Wenn der Sensor sich wieder ändert",
    stay_seconds: "Sekunden (0 = bleibt)",
    ha_presence_gate: "Anwesenheitsregel",
    dot_d: "Ein Punkt an einem festen oder von einer Entität bestimmten Winkel. Ideal für Uhrzeiger.",
    arc_d: "Ein leuchtender Bogen zwischen zwei Winkeln. Eine Entität kann die Länge bestimmen.",
    trail_d: "Ein Fortschrittsbalken auf dem Ring, einfarbig oder mit Verlauf.",
    solid_d: "Der ganze Ring in einer Farbe. Ideal als Hintergrund.",
    gradient_d: "Ein Farbverlauf entlang eines Bogens.",
    segment_d: "Bis zu vier Teile im Verhältnis ihrer Werte.",
    pulse_d: "Der ganze Ring wird sanft heller und dunkler.",
    spin_d: "Ein Punkt, der ständig kreist.",
    rainbow_d: "Alle Farben, die über den Ring wandern.",
    strobe_d: "Der ganze Ring blinkt. Ideal für Alarme.",
    sparkle_d: "Zufällige Punkte, die aufleuchten und erlöschen.",
    comet_d: "Ein kreisender Punkt mit verblassendem Schweif.",
    threshold_d: "Die Farbe hängt vom Wert einer Entität ab: niedrig, mittel oder hoch.",
    buzzer_d: "Spielt einen Ton, wenn eine Entität angeht.",
    lux_gate_d: "Zeigt das Profil nur, wenn der Raum dunkel genug ist.",
    mmwave_gate_d: "Zeigt das Profil nur, wenn jemand in der Nähe ist.",
    ha_presence_gate_d: "Zeigt das Profil nur, wenn eine Home-Assistant-Entität Anwesenheit meldet.",
    angle: "Winkel°",
    spread: "LEDs je Seite",
    start: "Start°",
    end: "Ende°",
    fill: "Füllung",
    one_color: "Eine Farbe",
    gradient_fill: "Verlauf",
    value1: "Wert 1",
    value2: "Wert 2",
    value3: "Wert 3",
    value4: "Wert 4",
    cpm: "Zyklen pro Minute",
    min_bright: "Geringste Helligkeit",
    max_bright: "Höchste Helligkeit",
    rpm: "Umdrehungen pro Minute",
    direction: "Richtung",
    clockwise: "Im Uhrzeigersinn",
    anticlockwise: "Gegen den Uhrzeigersinn",
    hz: "Blitze pro Sekunde",
    duty: "Anteil eingeschaltet",
    density: "Anteil leuchtender LEDs",
    changes: "Wechsel pro Sekunde",
    tail: "Schweif (LEDs)",
    show_as: "Anzeigen als",
    whole_ring: "Ganzer Ring",
    sound: "Ton",
    notify: "Hinweis",
    alert: "Warnung",
    alarm: "Alarm",
    chime: "Glocke",
    success: "Erfolg",
    error: "Fehler",
    max_lux: "Anzeigen unter (Lux)",
    max_cm: "Innerhalb (cm)",
    color: "Farbe",
    brightness: "Helligkeit",
    entity: "Entität",
    from: "Von",
    to: "bis",
    zones: "Farbe nach Wert",
    below: "Unter",
    above: "Darüber",
    layer: "Ebene",
    layers: "Ebenen",
    layers_hint: "Die letzte Ebene verdeckt die anderen.",
    rules: "Regeln des Profils",
    choose: "Primitive wählen",
    change: "Ändern",
    cancel: "Abbrechen",
    apply: "Anwenden",
    clear: "Leeren",
    save: "Auf dem Board speichern",
    reload: "Neu laden",
    rename: "Umbenennen",
    activate: "Aktivieren",
    active: "Aktiv",
    profile_name: "Profilname",
    loading: "Profile werden geladen…",
    no_entity: "Diese Entität gibt es nicht. Trage bei profiles_entity den Sensor Profiles List deines Boards ein",
    read_error: "Profile können nicht gelesen werden",
    action_error: "Das Board hat die Änderung nicht angenommen",
    card_description: "Visueller Profil-Editor für die LED-Ringe The Circle",
    when: "Wenn",
    mask: "Maske",
    rotate: "Drehen",
    ticks: "Striche",
    when_d: "Zeigt die nächsten Ebenen nur, solange eine Bedingung gilt, oder für einige Sekunden. Ideal für eine Türklingel über der Uhr.",
    mask_d: "Behält einen Bogen der unteren Ebenen und schaltet den Rest aus. Eine Entität kann die Länge bestimmen.",
    rotate_d: "Dreht alle unteren Ebenen, um einen festen Winkel oder ständig.",
    ticks_d: "Striche in gleichem Abstand, wie ein Zifferblatt. Ist die zweite Farbe schwarz, nehmen große Striche die erste.",
    layers_shown: "Gesteuerte nächste Ebenen (leere zählen mit)",
    condition: "Bedingung",
    is_on: "An",
    is_off: "Aus",
    is_above: "Über",
    is_below: "Unter",
    any_change: "Jede Änderung (Klingel, Ereignis)",
    limit: "Grenzwert",
    seconds: "Sekunden (0 = solange wahr; 10 bei jeder Änderung)",
    mask_mode: "Bogen",
    keep_arc: "Behalten, Rest ausschalten",
    hide_arc: "Ausschalten, Rest behalten",
    rpm_signed: "Umdrehungen pro Minute (negativ = gegen den Uhrzeigersinn)",
    marks: "Striche",
    large_every: "Großer Strich alle (0 = keiner)",
    normal_size: "Normale Striche: zusätzliche LEDs je Seite",
    large_size: "Große Striche: zusätzliche LEDs je Seite",
    repeat: "Wiederholen",
    wave: "Welle",
    countdown: "Countdown",
    series: "Reihe",
    repeat_d: "Wiederholt die unteren Ebenen auf dem Ring. Aus einem Kometen werden drei.",
    wave_d: "Lässt alle unteren Ebenen atmen oder blinken oder bindet ihre Helligkeit an eine Entität.",
    countdown_d: "Ein Ring, der sich in einer festen Zeit leert. Die Entität startet ihn beim Einschalten und bricht ihn beim Ausschalten ab.",
    series_d: "Sektoren, gefärbt nach einer Zahlenliste in einer Entität, etwa den Strompreisen des Tages.",
    copies: "Kopien",
    repeat_mode: "Was wiederholen",
    whole_drawing: "Die ganze Zeichnung, gedreht",
    first_slice: "Das erste Stück",
    mirrored_slice: "Das erste Stück, gespiegelt",
    wave_mode: "Modus",
    breathe: "Atmen",
    blink: "Blinken",
    follow_entity: "Der Entität folgen",
    duration: "Sekunden",
    zones_left: "Farbe nach verbleibendem Prozentsatz",
    sectors: "Sektoren (0 = so viele wie Werte)",
  },
};

/// Text in the language of the user; English if the language or the text is missing.
const text = (lang, key) =>
  (TEXTS[String(lang || 'en').slice(0, 2)] || TEXTS.en)[key] ?? TEXTS.en[key] ?? key;

// ═══════════════════════════════════════════════════════════════════════════
// LED engine: the same rules as components/the_circle/primitive.h
// ═══════════════════════════════════════════════════════════════════════════

const LedEngine = {
  /**
   * Colours of one ring.
   * @param {Object[]} layers  Layers as in the profile JSON (t, c, p, int, eid, hv, vn, vx, th),
   *                           with valid = false if the entity has no valid value and,
   *                           for a When, on = true while it shows its layers,
   *                           for a Countdown, left = 1 → 0 while it runs,
   *                           for a Series, state = the list of numbers
   * @param {number} n         Number of LEDs
   * @param {number} now       Time in ms, for the animated primitives
   * @returns {number[][]}     One [r,g,b] per LED
   */
  render(layers, n, now) {
    const leds = Array.from({length: n}, () => [0, 0, 0]);
    // Painter's algorithm: the last layer wins, whatever order the JSON has
    let skipTo = -1;
    for (const layer of [...(layers || [])].sort((a, b) => a.i - b.i)) {
      if (layer.i <= skipTo) continue;  // hidden by a When
      if (layer.t === WHEN && !layer.on) skipTo = layer.i + (layer.p?.[0] ?? 1);
      this.draw[PRIMITIVES[layer.t]?.key]?.(leds, this.view(layer, n), n, now);
    }
    return leds;
  },

  led: (deg, n) => Math.floor(((deg % 360) + 360) % 360 * n / 360) % n,

  // LEDs from the first to the last of a clockwise arc
  span(start, end, n) {
    if (end - start >= 360) return n - 1;
    const span = this.led(end, n) - this.led(start, n);
    return span >= 0 ? span : span + n;
  },

  // What a primitive needs to draw: parameters, mapped value, final colours
  view(layer, n) {
    const p = layer.p || [];
    const value = Number(layer.hv) || 0;
    const min = layer.vn ?? 0, max = layer.vx ?? 100;
    const mapped = max === min ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)));
    const dim = (c) => (c || [0, 0, 0]).map((v) => Math.floor(v * (layer.int ?? 255) / 255));
    const th = layer.th || {};
    const zoneOf = (v) => dim((th.c || DEFAULT_ZONES.c)[v < (th.t1 ?? 33) ? 0 : v < (th.t2 ?? 66) ? 1 : 2]);
    const zoneColor = zoneOf(value);
    return {
      p: (i, fallback = 0) => p[i] ?? fallback,
      raw: value,
      bound: !!layer.eid,
      angle: mapped * 360,
      fraction: layer.valid === false ? 0 : mapped,  // types 18+: nothing without a valid value
      zoneColor,
      zoneOf,
      zones: !!th.on,
      left: layer.left || 0,
      values: layer.valid === false ? [] : seriesValues(layer.state),
      hasColor: (i) => !!layer.c?.[i]?.some((x) => x > 0),
      plain: (i) => dim((layer.c || DEFAULT_COLORS)[i]),
      color: (i = 0) => (th.on && layer.eid ? zoneColor : dim((layer.c || DEFAULT_COLORS)[i])),
      int: (layer.int ?? 255) / 255,
      led: (deg) => this.led(deg, n),
      span: (a, b) => this.span(a, b, n),
    };
  },

  // Turns per minute → angle, clockwise or not
  turn: (now, rpm, ccw) => {
    const a = (now / 60000 * rpm * 360) % 360;
    return ccw ? 360 - a : a;
  },

  point(leds, center, spread, color, n) {
    for (let d = -spread; d <= spread; d++) leds[(((center + d) % n) + n) % n] = color;
  },

  draw: {
    dot(leds, v, n) {
      LedEngine.point(leds, v.led(v.bound ? v.angle : v.p(0)), Math.trunc(v.p(1)), v.color(), n);
    },
    arc(leds, v, n) {
      const start = v.led(v.p(0)), span = v.span(v.p(0), v.bound ? v.p(0) + v.angle : v.p(1));
      for (let i = 0; i <= span; i++) leds[(start + i) % n] = v.color();
    },
    trail(leds, v, n) {
      if (v.p(2) >= 1) return LedEngine.draw.gradient(leds, v, n);
      if (v.span(v.p(0), v.bound ? v.p(0) + v.angle : v.p(1)) > 0) LedEngine.draw.arc(leds, v, n);
    },
    solid(leds, v) { leds.fill(v.color()); },
    gradient(leds, v, n) {
      const start = v.led(v.p(0)), span = v.span(v.p(0), v.bound ? v.p(0) + v.angle : v.p(1));
      const a = v.color(0), b = v.plain(1);
      for (let i = 0; span > 0 && i <= span; i++) {
        leds[(start + i) % n] = a.map((x, k) => Math.trunc(x + i / span * (b[k] - x)));
      }
    },
    segment(leds, v, n) {
      const values = [0, 1, 2, 3].map((i) => (i === 0 && v.bound ? v.raw : v.p(i)));
      const total = values.reduce((a, b) => a + b, 0);
      if (total <= 0) return;
      let pos = 0;
      values.forEach((value, i) => {
        const count = Math.trunc(value * n / total);
        for (let k = 0; k < count && pos < n; k++) leds[pos++] = v.color(i);
      });
    },
    pulse(leds, v, n, now) {
      const period = 60000 / (v.p(0) > 0 ? v.p(0) : 30);
      const wave = 0.5 + 0.5 * Math.sin(now % period / period * 2 * Math.PI);
      const level = v.p(1) + (v.p(2) - v.p(1)) * wave;
      leds.fill(v.color().map((x) => Math.trunc(x * level)));
    },
    spin(leds, v, n, now) {
      const a = LedEngine.turn(now, v.p(1) > 0 ? v.p(1) : 10, v.p(2) !== 0);
      LedEngine.point(leds, v.led(a), Math.trunc(v.p(0)), v.color(), n);
    },
    rainbow(leds, v, n, now) {
      const offset = LedEngine.turn(now, v.p(0) > 0 ? v.p(0) : 5, false);
      for (let i = 0; i < n; i++) leds[i] = LedEngine.hue((i * 360 / n + offset) % 360, v.int);
    },
    strobe(leds, v, n, now) {
      const period = 1000 / (v.p(0) > 0 ? v.p(0) : 2);
      const duty = v.p(1) > 0 && v.p(1) <= 1 ? v.p(1) : 0.5;
      if (now % period / period < duty) leds.fill(v.color());
    },
    sparkle(leds, v, n, now) {
      const limit = Math.trunc(Math.min(1, v.p(0)) * 65535);
      const seed = Math.trunc(now * (v.p(1) > 0 ? v.p(1) : 10) / 1000);
      for (let i = 0; i < n; i++) {
        let h = Math.imul(i, 2654435761) ^ Math.imul(seed, 2246822519);
        h ^= h >>> 16;
        h = Math.imul(h, 0x45d9f3b);
        h ^= h >>> 16;
        if ((h & 0xFFFF) < limit) leds[i] = v.color();
      }
    },
    comet(leds, v, n, now) {
      const ccw = v.p(2) !== 0;
      const head = v.led(LedEngine.turn(now, v.p(0) > 0 ? v.p(0) : 10, ccw));
      const tail = Math.max(1, Math.trunc(v.p(1)));
      leds[head] = v.color();
      for (let t = 1; t <= tail; t++) {
        const i = (((ccw ? head + t : head - t) % n) + n) % n;
        leds[i] = v.color().map((x) => Math.trunc(x * (1 - t / (tail + 1))));
      }
    },
    threshold(leds, v, n) {
      if (!v.bound) return;
      const mode = Math.trunc(v.p(0));
      if (mode === 1) leds.fill(v.zoneColor, 0, v.led(v.angle) + 1);
      else if (mode === 2) LedEngine.point(leds, v.led(v.angle), Math.trunc(v.p(1)), v.zoneColor, n);
      else leds.fill(v.zoneColor);
    },
    mask(leds, v, n) {
      let length = v.bound ? v.fraction * 360 : v.p(1, 360) - v.p(0);
      if (length < 0) length += 360;
      const count = Math.min(n, Math.floor(length * n / 360 + 0.5)), first = v.led(v.p(0));
      for (let i = 0; i < n; i++) {
        if ((i < count) === (v.p(2) === 1)) leds[(first + i) % n] = [0, 0, 0];
      }
    },
    rotate(leds, v, n, now) {
      let turns = v.p(0) / 360 + (v.bound ? v.fraction : 0);
      if (v.p(1)) turns += (now % (60000 / Math.abs(v.p(1)))) / (60000 / v.p(1));
      const shift = ((Math.floor(turns * n + 0.5) % n) + n) % n;
      leds.unshift(...leds.splice(n - shift, shift));
    },
    ticks(leds, v, n) {
      const marks = Math.max(1, Math.trunc(v.p(0, 12))), every = Math.trunc(v.p(1));
      const second = v.plain(1), large = v.hasColor(1) ? second : v.plain(0);
      // Larger marks last, so that a normal one never covers them
      for (const isLarge of [false, true]) {
        for (let m = 0; m < marks; m++) {
          if ((every > 0 && m % every === 0) !== isLarge) continue;
          LedEngine.point(leds, Math.floor(m * n / marks), Math.trunc(v.p(isLarge ? 3 : 2)),
            isLarge ? large : v.plain(0), n);
        }
      }
    },
    repeat(leds, v, n) {
      const copies = Math.max(1, Math.trunc(v.p(0, 2))), mode = Math.trunc(v.p(1)), below = [...leds];
      const start = (k) => Math.floor(k * n / copies);
      if (mode === 0) {
        // Where the copies meet, the original wins, then the first copy
        for (let i = 0; i < n; i++) {
          for (let k = 0; k < copies; k++) {
            const c = below[(i - start(k) + n) % n];
            if (c.some((x) => x > 0)) { leds[i] = c; break; }
          }
        }
        return;
      }
      for (let k = 1; k < copies; k++) {
        const length = start(k + 1) - start(k);
        for (let i = 0; i < length; i++) {
          const from = mode === 2 && k % 2 ? length - 1 - i : i;
          leds[start(k) + i] = below[Math.min(from, Math.max(1, start(1)) - 1)];
        }
      }
    },
    wave(leds, v, n, now) {
      const mode = Math.trunc(v.p(0)), period = 60000 / Math.max(1, v.p(1, 30));
      const phase = now % period / period;
      const wave = mode === 2 ? (v.bound ? v.fraction : 0)
        : mode === 1 ? (phase < 0.5 ? 1 : 0) : 0.5 + 0.5 * Math.sin(phase * 2 * Math.PI);
      const level = v.p(2) + (v.p(3) - v.p(2)) * wave;
      leds.forEach((c, i) => { leds[i] = c.map((x) => Math.trunc(x * level)); });
    },
    countdown(leds, v, n) {
      if (v.left <= 0) return;
      const color = v.zones ? v.zoneOf(v.left * 100) : v.plain(0);
      const start = v.led(v.p(1)), lit = Math.min(n, Math.ceil(v.left * n));
      // Clockwise, the LEDs left are the last ones before the start
      for (let i = 0; i < lit; i++) leds[(start + (v.p(2) >= 1 ? i : n - 1 - i)) % n] = color;
    },
    series(leds, v, n) {
      const sectors = v.p(0) > 0 ? Math.trunc(v.p(0)) : v.values.length, start = v.led(v.p(1));
      v.values.slice(0, sectors).forEach((value, s) => {
        if (value === null) return;  // missing: as drawn below
        for (let i = Math.floor(s * n / sectors); i < Math.floor((s + 1) * n / sectors); i++) {
          leds[(start + i) % n] = v.zoneOf(value);
        }
      });
    },
  },

  hue(h, value) {
    const x = 1 - Math.abs((h / 60) % 2 - 1);
    const rgb = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h / 60) % 6];
    return rgb.map((c) => Math.trunc(c * value * 255));
  },
};

// States of Home Assistant as numbers: the same table as map_string_state() of the component
const STATE_VALUES = {
  home: 1, on: 1, true: 1, locked: 1, open: 1, armed_away: 1, heat: 1,
  opening: 0.5, closing: 0.5, armed_home: 0.5, triggered: 2, cool: 2, auto: 3,
};

/// {value, valid} of a state, as parse_state_() of the component
function stateValue(state) {
  if (state === undefined || state === 'unavailable' || state === 'unknown') return {value: -1, valid: false};
  const number = state.trim() === '' ? NaN : Number(state);
  return {value: Number.isFinite(number) ? number : STATE_VALUES[state] ?? 0, valid: true};
}

/// The numbers of a Series, at most 48, with null for the missing or unreadable ones.
function seriesValues(state) {
  if (state === undefined) return [];
  return state.split(',').slice(0, 48).map((item) => {
    const text = item.replace(/^[ [\]]+|[ [\]]+$/g, '');
    return text === '' || !Number.isFinite(Number(text)) ? null : Number(text);
  });
}

/**
 * Part of a Countdown that is left, 1 → 0; 0 if it is not running. The board
 * starts it when the entity turns on, and Home Assistant knows when that was.
 */
function countdownLeft(layer, stateObject, now) {
  const on = stateObject && (stateValue(stateObject.state).value >= 0.5 || stateObject.state === 'active');
  if (!on) return 0;
  const elapsed = Math.max(0, now - Date.parse(stateObject.last_changed));
  return Math.max(0, 1 - elapsed / ((layer.p?.[0] || 60) * 1000));
}

/**
 * Follows the entity of one When layer: the same rules as WhenPrimitive of the
 * component. The card sees the states only while it is open, so a time that
 * started earlier is not shown.
 */
class WhenWatch {
  update(layer, state, now) {
    const {value, valid} = stateValue(state);
    const [, condition = 0, limit = 0, given = 0] = layer.p || [];
    this.seconds = given > 0 ? given : condition === 4 ? 10 : 0;
    this.valid = valid;
    if (!valid) return;
    const met = [value >= 0.5, value < 0.5, value > limit, value < limit, false][condition];
    const triggered = condition === 4 ? state !== this.state : met && !this.met;
    // The first value never starts a timed alert
    if (this.state !== undefined && triggered) this.started = now;
    this.state = state;
    this.met = met;
  }

  isOn(now) {
    return this.seconds > 0 ? now - (this.started ?? -Infinity) < this.seconds * 1000 : !!(this.valid && this.met);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Demonstrations: a looping SVG for each primitive
// The card shows them where a primitive is chosen; tools/make-animations.mjs
// writes the same drawings to images/ for the README files.
// ═══════════════════════════════════════════════════════════════════════════

const DEMO_MS = 4000;      // length of the loop
const DEMO_FRAMES = 48;    // 12 per second
const DEMO_LEDS = 48;
const DEMO_OFF = '#26264a';

// 0 → 1 → 0 over the loop, resting at the top
const swell = (t) => Math.min(1, 1.25 * (1 - Math.abs(2 * t - 1)));
const bound = {eid: 'demo'};
const CLOCK = [{t: 1, c: [[255, 60, 60]], p: [300, 2]}, {t: 1, c: [[60, 220, 120]], p: [60, 1]}];

// Prices of a day, hour by hour
const DEMO_PRICES = '.12,.11,.1,.1,.11,.14,.19,.26,.28,.22,.17,.14,.12,.11,.12,.14,.2,.27,.31,.3,.26,.21,.17,.13';

// Layers of each demonstration at time t (0–1 of the loop)
const DEMOS = {
  dot: (t) => [{t: 1, c: [[255, 170, 0]], p: [0, 1], ...bound, hv: t * 100}],
  arc: (t) => [{t: 2, c: [[0, 200, 255]], p: [300, 0], ...bound, hv: 8 + 50 * swell(t)}],
  trail: (t) => [{t: 3, c: [[0, 220, 90], [255, 40, 40]], p: [0, 0, 1], ...bound, hv: 100 * swell(t)}],
  solid: () => [{t: 4, c: [[150, 60, 255]], p: []}],
  gradient: (t) => [{t: 5, c: [[255, 60, 0], [0, 90, 255]], p: [180, 0], ...bound, hv: 30 + 69 * swell(t)}],
  segment: (t) => [{t: 6, c: [[255, 70, 70], [255, 200, 0], [0, 200, 120], [0, 130, 255]],
    p: [10 + 60 * swell(t), 25, 20, 15]}],
  pulse: () => [{t: 7, c: [[0, 200, 160]], p: [30, 0.08, 1]}],
  spin: () => [{t: 8, c: [[255, 220, 0]], p: [2, 15, 0]}],
  rainbow: () => [{t: 9, p: [15]}],
  strobe: () => [{t: 10, c: [[255, 40, 40]], p: [1, 0.5]}],
  sparkle: () => [{t: 11, c: [[200, 220, 255]], p: [0.18, 6]}],
  comet: () => [{t: 12, c: [[0, 255, 200]], p: [15, 14, 0]}],
  threshold: (t) => [{t: 13, p: [1], ...bound, hv: 99 * swell(t), th: {on: 1}}],
  // Rules: the profile (here a clock) and what decides whether it shows
  buzzer: () => CLOCK,
  lux_gate: (t) => (t >= 0.5 ? CLOCK : []),
  mmwave_gate: (t) => (t >= 0.3 && t < 0.8 ? CLOCK : []),
  ha_presence_gate: (t) => (t >= 0.5 ? CLOCK : []),
  activate_profile: (t) => (t < 0.3 || t >= 0.8 ? CLOCK
    : [{t: 3, c: [[255, 120, 0]], p: [0, 360 * (1 - (t - 0.3) / 0.5)]}, {t: 21, c: [[255, 255, 255]], p: [9, 0, 0, 0]}]),
  // Composition: the lower layers and what the primitive makes of them
  when: (t) => [...CLOCK, {t: 18, p: [1, 4], on: t >= 0.4 && t < 0.8}, {t: 10, c: [[255, 40, 40]], p: [2.5, 0.5]}],
  mask: (t) => [{t: 9, p: [15]}, {t: 19, p: [], ...bound, hv: 100 * swell(t)}],
  rotate: () => [{t: 5, c: [[0, 60, 160], [0, 220, 255]], p: [300, 0]}, {t: 1, c: [[255, 200, 0]], p: [180, 1]},
    {t: 20, p: [0, 15]}],
  ticks: (t) => [{t: 21, c: [[150, 160, 220], [255, 200, 0]], p: [[4, 0, 0, 0], [8, 2, 0, 1], [12, 3, 0, 1]][Math.floor(t * 3)]}],
  repeat: (t) => [{t: 12, c: [[0, 255, 200]], p: [15, 9, 0]}, {t: 22, p: [t < 0.5 ? 2 : 3]}],
  wave: () => [{t: 5, c: [[255, 60, 0], [120, 0, 255]], p: [0, 360]}, {t: 23, p: [0, 30, 0.08, 1]}],
  countdown: (t) => [{t: 24, p: [60], left: 1 - t, th: {on: 1, ...PRIMITIVES[24].thresholds}}],
  series: (t) => [{t: 25, p: [], state: DEMO_PRICES, th: {on: 1, t1: 0.15, t2: 0.25, c: DEFAULT_ZONES.c}, int: 170},
    {t: 1, c: [[255, 255, 255]], p: [Math.floor(t * 24) * 15 + 7.5, 0]}],
};

// A part of the drawing shown only from a to b of the loop. Without movement
// (live = false) it is there or not, as in the middle of the loop.
const during = (a, b, live, attributes, content) => {
  if (!live) return a <= 0.5 && 0.5 < b ? `<g ${attributes}>${content}</g>` : '';
  const times = [0, a, b].filter((x, i) => i === 0 || (x > 0 && x < 1));
  const values = times.map((x) => (x >= a && x < b ? 'inline' : 'none'));
  return `<g ${attributes} display="${values[0]}">${content}<animate attributeName="display" dur="${DEMO_MS}ms" ` +
    `repeatCount="indefinite" calcMode="discrete" keyTimes="${times.join(';')}" values="${values.join(';')}"/></g>`;
};

const person = (x, y, animation = '') =>
  `<g fill="#cfd3ff"><circle cx="${x}" cy="${y - 13}" r="7"/><path d="M${x - 12} ${y + 16}v-8a12 12 0 0 1 24 0v8z"/>${animation}</g>`;

const animate = (attribute, times, values, transform) =>
  `<animate${transform ? 'Transform' : ''} attributeName="${attribute}"${transform ? ` type="${transform}"` : ''} ` +
  `dur="${DEMO_MS}ms" repeatCount="indefinite" keyTimes="${times.join(';')}" values="${values.join(';')}"/>`;

// A bell that starts to swing at time `from` of the loop
const DEMO_BELL = (live, from) =>
  `<g fill="#ffb020"><path d="M100 78c-11 0-17 8-17 19v10l-6 8h46l-6-8V97c0-11-6-19-17-19z"/><circle cx="100" cy="120" r="5"/>${
    live ? animate('transform', [0, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => +(from + i * 0.04).toFixed(2)), 1],
      [0, 0, 14, -14, 14, -14, 14, -14, 0, 0].map((a) => `${a} 100 80`), 'rotate') : ''}</g>`;

// Symbols in the middle of the rules
const DEMO_SYMBOLS = {
  buzzer: (live) =>
    DEMO_BELL(live, 0.5) +
    during(0.5, 0.8, live, 'fill="none" stroke="#ffb020" stroke-width="4" stroke-linecap="round"',
      '<path d="M70 84a22 22 0 0 0 0 26M130 84a22 22 0 0 1 0 26"/>'),
  lux_gate: (live) =>
    during(0, 0.5, live, 'stroke="#ffd34d" stroke-width="5" stroke-linecap="round"',
      '<circle cx="100" cy="100" r="12" fill="#ffd34d" stroke="none"/>' +
      '<path d="M100 72v6M100 122v6M72 100h6M122 100h6M80 80l4 4M116 116l4 4M80 120l4-4M116 84l4-4"/>') +
    during(0.5, 1, live, 'fill="#cfd3ff"', '<path d="M104 78a23 23 0 1 0 18 34a20 20 0 0 1-18-34z"/>'),
  mmwave_gate: (live) =>
    '<path d="M70 92a14 14 0 0 1 0 16M78 86a24 24 0 0 1 0 28" fill="none" stroke="#33ccff" stroke-width="4" stroke-linecap="round"/>' +
    person(108, 100, live ? animate('transform', [0, 0.3, 0.8, 1], ['24 0', '0 0', '0 0', '24 0'], 'translate') +
      animate('opacity', [0, 0.3, 0.8, 1], [0, 1, 1, 0]) : ''),
  ha_presence_gate: (live) =>
    '<path d="M100 62l38 32h-8v36H70V94h-8z" fill="none" stroke="#8f95d9" stroke-width="5" stroke-linejoin="round"/>' +
    during(0.5, 1, live, '', person(100, 110)),
};

// A switch that turns on, and off again
DEMO_SYMBOLS.activate_profile = (live) =>
  '<rect x="68" y="82" width="64" height="36" rx="18" fill="#4a4e78"/>' +
  during(0.3, 0.8, live, 'fill="#ffb020"', '<rect x="68" y="82" width="64" height="36" rx="18"/>') +
  `<circle cx="${live ? 86 : 114}" cy="100" r="13" fill="#fff">${
    live ? animate('cx', [0, 0.27, 0.31, 0.77, 0.81, 1], [86, 86, 114, 114, 86, 86]) : ''}</circle>`;

DEMO_SYMBOLS.when = (live) => DEMO_BELL(live, 0.4) +
  during(0.4, 0.6, live, 'fill="none" stroke="#ffb020" stroke-width="4" stroke-linecap="round"',
    '<path d="M70 84a22 22 0 0 0 0 26M130 84a22 22 0 0 1 0 26"/>');

const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * SVG circles for one ring, animated with SMIL (it also works in <img>).
 * @param {function(number): Object[]} layersAt  Layers at time t (0–1)
 */
function animatedRing(layersAt, {leds = DEMO_LEDS, radius = 80, size = 4.4, frames = DEMO_FRAMES} = {}) {
  const film = Array.from({length: frames}, (_, f) =>
    LedEngine.render(layersAt(f / frames).map((l, i) => ({i, ...l})), leds, f / frames * DEMO_MS));
  let svg = '';
  for (let i = 0; i < leds; i++) {
    const a = (i / leds * 360 - 90) * Math.PI / 180;
    const colors = film.map((frame) => (frame[i].some((v) => v > 0) ? hex(frame[i]) : DEMO_OFF));
    // Only the frames where the colour changes
    const keys = colors.map((c, f) => f).filter((f) => f === 0 || colors[f] !== colors[f - 1]);
    const animation = keys.length < 2 ? '' :
      `<animate attributeName="fill" dur="${DEMO_MS}ms" repeatCount="indefinite" calcMode="discrete" keyTimes="${
        keys.map((f) => +(f / frames).toFixed(4)).join(';')}" values="${keys.map((f) => colors[f]).join(';')}"/>`;
    svg += `<circle cx="${(100 + radius * Math.cos(a)).toFixed(1)}" cy="${(100 + radius * Math.sin(a)).toFixed(1)}" r="${size}" fill="${colors[0]}"${
      animation ? `>${animation}</circle>` : '/>'}`;
  }
  return svg;
}

const demoFrame = (content, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${esc(label)}">` +
  `<rect width="200" height="200" rx="16" fill="#12122a"/>${content}</svg>`;

/**
 * The demonstration of a primitive as a complete SVG document.
 * @param {boolean} live  false: a still picture, from the middle of the loop
 */
function demoSvg(type, live = true) {
  const {key} = PRIMITIVES[type];
  if (!DEMOS[key]) return '';
  const ring = live ? animatedRing(DEMOS[key]) : animatedRing(() => DEMOS[key](0.5), {frames: 1});
  return demoFrame(ring + (DEMO_SYMBOLS[key]?.(live) || ''), key);
}

/// A clock with a rainbow around it: what composing primitives means.
function heroSvg() {
  const clock = () => [
    {t: 1, c: [[255, 60, 60]], p: [305, 2]},
    {t: 1, c: [[60, 220, 120]], p: [60, 1]},
    {t: 12, c: [[90, 160, 255]], p: [15, 10, 0]},
  ];
  return demoFrame(animatedRing(() => [{t: 9, p: [15], int: 150}], {leds: 60, radius: 88, size: 3.6}) +
    animatedRing(clock, {leds: 60, radius: 72, size: 3.2}), 'The Circle');
}

// ═══════════════════════════════════════════════════════════════════════════
// The Circle Card
// ═══════════════════════════════════════════════════════════════════════════

class TheCircleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: 'open'});
    this._config = {};
    this._hass = null;
    this._profiles = null;    // answer of get_profiles
    this._profileCfg = null;  // answer of get_profile for the selected profile
    this._selProfile = 0;
    this._selStrip = 0;
    this._selLayer = -1;      // -1 = none selected
    this._selCtrl = -1;
    this._draft = null;       // what the open editor holds, see _openDraft()
    this._choosing = false;   // the gallery of primitives is open
    this._whens = {};         // a WhenWatch for each When layer shown, by "strip/layer"
    this._raw = null;         // text of the last data read, to notice changes
    this._images = {};        // demonstrations already drawn
    this._animFrame = null;
    this._lastRender = 0;
    this._signal = null;      // last state seen on profiles_entity
    this._fetchTimer = null;
    this._error = null;       // shown in the card when reading fails
    this._actionError = null; // shown in the card when an action fails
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
      // Without its entity the card would wait forever: say what is wrong.
      if (signal === undefined) {
        this._error = `${this._config.profiles_entity}. ${this._t('no_entity')}`;
        console.error(`[the-circle-card] ${this._error}`);
        this._render();
      }
    }
    this._updateLiveValues();
  }

  _t(key) { return text(this._hass?.language, key); }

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
      const raw = JSON.stringify([profiles, cfg]);
      const same = !this._error && raw === this._raw;
      this._error = null;
      this._raw = raw;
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
    if (!this._profileCfg) return;
    const whens = {};
    for (const strip of this._profileCfg.s || []) {
      for (const layer of strip.l || []) {
        const state = layer.eid ? this._hass.states[layer.eid]?.state : undefined;
        if (layer.t === WHEN) {
          // A When that was changed starts from scratch, as on the board
          const at = `${this._profileCfg.p}/${strip.i}/${layer.i}/${layer.eid}/${layer.p}`;
          whens[`${strip.i}/${layer.i}`] = this._whens[`${strip.i}/${layer.i}`]?.at === at
            ? this._whens[`${strip.i}/${layer.i}`] : Object.assign(new WhenWatch(), {at});
          if (layer.eid) whens[`${strip.i}/${layer.i}`].update(layer, state, Date.now());
        } else if (state !== undefined) {
          const {value, valid} = stateValue(state);
          layer.hv = value;
          layer.valid = valid;
          layer.state = state;  // the list of a Series
        }
      }
    }
    this._whens = whens;
  }

  /// A When shows its layers in the preview also while it, or one of them, is being edited.
  _isWhenOn(strip, layer, now) {
    const edited = strip === this._selStrip && this._selLayer >= layer.i &&
      this._selLayer <= layer.i + (layer.p?.[0] ?? 1);
    return edited || !!this._whens[`${strip}/${layer.i}`]?.isOn(now);
  }

  getCardSize() { return 8; }

  /// First configuration of a new card. Home Assistant puts the area in front of
  /// some entity IDs, so look for the sensor instead of assuming its name.
  static getStubConfig(hass) {
    const found = Object.keys(hass?.states || {}).find((id) => /^sensor\..*circle.*_profiles_list$/.test(id));
    return {
      profiles_entity: found || 'sensor.the_circle_profiles_list',
      device: 'the_circle',
    };
  }

  // ── Actions of the component ───────────────────────────────────────

  /// Returns false, and says so in the card, if the board refused the action.
  async _callService(service, data) {
    if (!this._hass) return false;
    try {
      await this._hass.callService('esphome', `${this._config.device}_${service}`, data);
      this._actionError = null;
      return true;
    } catch (err) {
      console.error(`[the-circle-card] ${service} failed`, err);
      this._actionError = err?.message || String(err);
      this._render();
      return false;
    }
  }

  // ── Main render ────────────────────────────────────────────────────

  _render() {
    const root = this.shadowRoot;
    const error = this._actionError
      ? `<div class="error">${this._t('action_error')}: ${esc(this._actionError)}</div>` : '';
    root.innerHTML = `
      <style>${this._styles()}</style>
      <ha-card>
        <div class="card-content">
          <div class="preview"><canvas id="rings" width="${SVG_SIZE * 2}" height="${SVG_SIZE * 2}"></canvas></div>
          ${this._renderProfileBar()}
          ${error}
          ${this._profiles ? this._renderStripTabs() + this._renderLayers() + this._renderControlLayers() : ''}
          <div class="actions">
            ${this._profiles ? `<button class="btn-accent" data-act="save">💾 ${this._t('save')}</button>` : ''}
            <button class="btn-sm" data-act="reload">↻ ${this._t('reload')}</button>
          </div>
        </div>
      </ha-card>
    `;
    this._attachEvents(root);
    this._startAnimation();
  }

  // ── Preview ────────────────────────────────────────────────────────

  _startAnimation() {
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
    const animate = () => {
      const now = Date.now();
      if (now - this._lastRender > 50) { // 20fps for preview
        this._lastRender = now;
        this._drawPreview(now);
      }
      this._animFrame = requestAnimationFrame(animate);
    };
    this._animFrame = requestAnimationFrame(animate);
  }

  _drawPreview(now) {
    const canvas = this.shadowRoot.getElementById('rings');
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, SVG_SIZE, SVG_SIZE);
    ctx.lineWidth = RING_W;
    const leds = this._profiles?.leds || [263, 133, 0];
    leds.forEach((n, s) => {
      if (!n) return;  // strip not fitted
      ctx.strokeStyle = '#1c1c38';
      ctx.beginPath();
      ctx.arc(100, 100, RING_R[s], 0, 2 * Math.PI);
      ctx.stroke();
      const layers = this._profileCfg?.s?.find((x) => x.i === s)?.l;
      if (!layers?.length) return;
      for (const layer of layers) {
        if (layer.t === WHEN) layer.on = this._isWhenOn(s, layer, now);
        if (layer.t === COUNTDOWN) {
          const edited = s === this._selStrip && layer.i === this._selLayer;
          // While it is edited and does not run, show how it looks
          layer.left = countdownLeft(layer, this._hass.states[layer.eid], now) || (edited ? 0.7 : 0);
        }
      }
      LedEngine.render(layers, n, now).forEach((c, i) => {
        if (!c[0] && !c[1] && !c[2]) return;
        const a = (i / n) * 2 * Math.PI - Math.PI / 2;
        ctx.strokeStyle = `rgb(${c.join(',')})`;
        ctx.beginPath();
        ctx.arc(100, 100, RING_R[s], a, a + (2 * Math.PI) / n + 0.004);
        ctx.stroke();
      });
    });
  }

  connectedCallback() {
    if (this._hass) this._startAnimation();
  }

  disconnectedCallback() {
    clearTimeout(this._fetchTimer);
    this._signal = null;  // read again when the card is shown again
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
  }

  // ── Demonstrations ─────────────────────────────────────────────────

  /// <img> with the looping drawing of a primitive, still if the device asks so.
  _demo(type) {
    const live = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this._images[type] ||= `data:image/svg+xml,${encodeURIComponent(demoSvg(type, live))}`;
    return `<img class="demo" alt="" src="${this._images[type]}"/>`;
  }

  // ── Profile Bar ────────────────────────────────────────────────────

  _renderProfileBar() {
    const profiles = this._profiles;
    if (this._error) return `<div class="error">${this._t('read_error')}: ${esc(this._error)}</div>`;
    if (!profiles) return `<div class="section">${this._t('loading')}</div>`;
    const active = profiles.active || 0;
    let html = '<div class="profile-bar">';
    for (let i = 0; i < profiles.count; i++) {
      const name = profiles.profiles[i]?.n || `P${i + 1}`;
      html += `<button class="profile-btn ${i === this._selProfile ? 'selected' : ''} ${i === active ? 'active' : ''}"
                data-profile="${i}" title="${esc(name)}">${esc(name)}${i === active ? ' ●' : ''}</button>`;
    }
    html += '</div>';
    // Rename input for selected profile
    html += `<div class="rename-row">
      <input type="text" id="profile-name" value="${esc(profiles.profiles[this._selProfile]?.n)}" maxlength="15"
             aria-label="${this._t('profile_name')}" placeholder="${this._t('profile_name')}"/>
      <button class="btn-sm" data-act="rename">${this._t('rename')}</button>
      <button class="btn-sm btn-accent" data-act="activate">${
        this._selProfile === active ? `${this._t('active')} ✓` : this._t('activate')}</button>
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
    return html + '</div>';
  }

  // ── Layers ─────────────────────────────────────────────────────────

  _findLayer(strip, layer) {
    return this._profileCfg?.s?.find((x) => x.i === strip)?.l?.find((x) => x.i === layer) || null;
  }

  _findControl(slot) {
    return this._profileCfg?.cl?.find((x) => x.i === slot) || null;
  }

  _row(attribute, index, label, type, layer, selected) {
    const {key, colors, zones} = PRIMITIVES[type] || PRIMITIVES[0];
    const c = colors && layer ? `rgb(${(layer.c?.[0] || DEFAULT_COLORS[1]).join(',')})`
      : layer && zones === 'always' ? 'linear-gradient(90deg,#0c0,#fc0,#f33)'
      : layer && key === 'rainbow' ? 'linear-gradient(90deg,#f33,#fc0,#0c0,#39f)' : '#444';
    return `<button class="layer-row ${selected ? 'selected' : ''}" ${attribute}="${index}">
      <span class="layer-dot" style="background:${c}"></span>
      <span class="layer-idx">${label}</span>
      <span class="layer-type">${this._t(key)}</span>
      ${layer?.eid ? `<span class="layer-entity">${esc(layer.eid.split('.').pop())}</span>` : ''}
    </button>`;
  }

  _renderLayers() {
    // Components before v3.0 do not tell the number: they have 6
    const count = this._profiles?.layers || 6;
    let html = `<div class="section-title">${this._t('layers')}</div>
      <div class="hint">${this._t('layers_hint')}</div><div class="layers">`;
    for (let l = 0; l < count; l++) {
      const layer = this._findLayer(this._selStrip, l);
      const selected = l === this._selLayer;
      html += this._row('data-layer', l, l + 1, layer?.t || 0, layer, selected);
      if (selected) html += this._renderLayerEditor();
    }
    return html + '</div>';
  }

  _renderControlLayers() {
    let html = `<div class="section-title">${this._t('rules')}</div><div class="layers">`;
    const known = this._profiles?.types ?? LAST_TYPE_BEFORE_3_1;
    CONTROL_TYPES.forEach((type, c) => {
      if (type > known) return;  // the board does not have this rule yet
      const saved = this._findControl(c);
      const selected = c === this._selCtrl;
      html += this._row('data-ctrl', c, saved ? '✓' : '', type, null, selected);
      if (selected) html += this._renderCtrlEditor();
    });
    return html + '</div>';
  }

  // ── Editor ─────────────────────────────────────────────────────────

  /**
   * Fill the editor with a saved layer, or with the defaults of a new type.
   * The draft has the form of a layer in the profile JSON.
   */
  _openDraft(saved, type) {
    const keep = saved?.t === type ? saved : null;
    const defaults = [0, 0, 0, 0];
    for (const param of PRIMITIVES[type]?.params || []) defaults[Number(param.k[1])] = param.d;
    this._draft = {
      t: type,
      p: keep ? [0, 1, 2, 3].map((i) => keep.p?.[i] ?? 0) : defaults,
      // Another type keeps the colours chosen, if the old one had any
      c: DEFAULT_COLORS.map((c, i) => [...((keep || PRIMITIVES[saved?.t]?.colors ? saved.c?.[i] : null) || c)]),
      int: saved?.int ?? 255,
      eid: saved?.eid || '',
      vn: saved?.vn ?? 0,
      vx: saved?.vx ?? 100,
      th: {on: 0, ...structuredClone(PRIMITIVES[type]?.thresholds || DEFAULT_ZONES),
        ...structuredClone((keep || !PRIMITIVES[type]?.thresholds ? saved?.th : null) || {})},
    };
    if (PRIMITIVES[type]?.zones === 'always') this._draft.th.on = 1;
    if (type === ACTIVATE && keep) {
      const [seconds, trigger] = this._draft.p;
      this._draft.p = [seconds < 0 ? 30 : seconds, seconds < 0 ? 1 : 0, trigger, 0];
    }
  }

  _renderHead(type, chooser) {
    const {key} = PRIMITIVES[type];
    return `<div class="head">${this._demo(type)}
      <div><div class="editor-title">${this._t(key)}</div><div class="hint">${this._t(`${key}_d`)}</div>
      ${chooser ? `<button class="btn-sm" data-act="choose">${this._t('change')}</button>` : ''}</div></div>`;
  }

  _renderParams(type) {
    // Components before 3.4 start the activation rule in one way only
    const shown = (param) => (param.only?.(this._draft.p) ?? true) && !(param.triggers && !this._profiles?.triggers);
    return PRIMITIVES[type].params.filter(shown).map((param) => {
      const value = this._draft.p[Number(param.k[1])];
      const name = this._t(param.n);
      if (param.opts) {
        return `<div class="editor-row"><label>${name}</label><select data-set="${param.k}" aria-label="${name}">${
          param.opts.map((o, i) => `<option value="${i}" ${i === Math.trunc(value) ? 'selected' : ''}>${this._t(o)}</option>`).join('')
        }</select></div>`;
      }
      if (param.field) return `<div class="editor-row"><label>${name}</label>${this._number(param.k, value, name)}</div>`;
      return this._slider(name, param.k, value, param);
    }).join('');
  }

  // A saved value outside the usual range widens the slider instead of changing
  _slider(name, set, value, {min, max, step}) {
    const shown = Number(Number(value).toFixed(2));
    return `<div class="editor-row"><label>${name}</label>
      <input type="range" min="${Math.min(min, shown)}" max="${Math.max(max, shown)}" step="${step}" value="${shown}"
             data-set="${set}" aria-label="${name}"/>
      <span class="param-val">${shown}</span></div>`;
  }

  _entityField() {
    const entities = Object.keys(this._hass?.states || {}).sort()
      .map((id) => `<option value="${esc(id)}"></option>`).join('');
    return `<div class="editor-row"><label>${this._t('entity')}</label>
      <input type="text" list="entities" data-set="eid" value="${esc(this._draft.eid)}" placeholder="sensor.xxx"
             aria-label="${this._t('entity')}"/><datalist id="entities">${entities}</datalist></div>`;
  }

  _number(set, value, label) {
    return `<input type="number" step="any" data-set="${set}" value="${esc(value)}" aria-label="${label}"/>`;
  }

  _colorInput(set, c, label) {
    return `<input type="color" data-set="${set}" value="${hex(c)}" aria-label="${label}"/>`;
  }

  _renderLayerEditor() {
    const {t: type, th} = this._draft;
    const {colors, entity, zones, compose} = PRIMITIVES[type];
    if (this._choosing || !type) return this._renderGallery();

    let html = `<div class="editor">${this._renderHead(type, true)}${this._renderParams(type)}`;
    if (colors) {
      // A trail in one colour does not use the second one
      const used = type === 3 && !this._draft.p[2] ? 1 : colors;
      html += `<div class="editor-row"><label>${this._t('color')}</label>${
        this._draft.c.slice(0, used).map((c, i) => this._colorInput(`c${i}`, c, `${this._t('color')} ${i + 1}`)).join('')}</div>`;
    }
    if (!compose) html += this._slider(this._t('brightness'), 'int', this._draft.int, {min: 0, max: 255, step: 1});
    const bindable = entity && (PRIMITIVES[type].usesEntity?.(this._draft.p) ?? true);
    if (bindable) html += this._entityField();
    if (bindable && entity !== 'state') {
      html += `<div class="editor-row"><label>${this._t('from')}</label>
        ${this._number('vn', this._draft.vn, this._t('from'))}<span class="hint">${this._t('to')}</span>
        ${this._number('vx', this._draft.vx, this._t('to'))}</div>`;
    }
    if (zones) {
      if (zones !== 'always') {
        html += `<div class="editor-row"><label><input type="checkbox" data-set="zones" ${th.on ? 'checked' : ''}/>
          ${this._t(PRIMITIVES[type].zonesText || 'zones')}</label></div>`;
      }
      if (th.on) {
        html += `<div class="editor-row">${this._colorInput('z0', th.c[0], this._t('below'))}
            <span class="hint">${this._t('below')}</span>${this._number('t1', th.t1, this._t('below'))}</div>
          <div class="editor-row">${this._colorInput('z1', th.c[1], this._t('below'))}
            <span class="hint">${this._t('below')}</span>${this._number('t2', th.t2, this._t('below'))}</div>
          <div class="editor-row">${this._colorInput('z2', th.c[2], this._t('above'))}
            <span class="hint">${this._t('above')}</span></div>`;
      }
    }
    return html + `<div class="editor-actions">
        <button class="btn-accent" data-act="apply">${this._t('apply')}</button>
        <button class="btn-danger" data-act="clear">${this._t('clear')}</button>
      </div></div>`;
  }

  /// All the visual primitives that the component on the board knows, each with its animation.
  _renderGallery() {
    return `<div class="editor"><div class="editor-title">${this._t('choose')}</div><div class="gallery">${
      VISUAL_TYPES.filter((t) => t <= (this._profiles?.types ?? LAST_TYPE_BEFORE_3_1)).map((t) => `<button class="tile ${t === this._draft.t ? 'selected' : ''}" data-type="${t}"
        title="${esc(this._t(`${PRIMITIVES[t].key}_d`))}">${this._demo(t)}<span>${this._t(PRIMITIVES[t].key)}</span></button>`).join('')
    }</div><div class="editor-actions"><button class="btn-sm" data-act="cancel">${this._t('cancel')}</button></div></div>`;
  }

  _renderCtrlEditor() {
    const type = CONTROL_TYPES[this._selCtrl];
    return `<div class="editor">${this._renderHead(type, false)}${this._renderParams(type)}
      ${PRIMITIVES[type].entity ? this._entityField() : ''}
      <div class="editor-actions">
        <button class="btn-accent" data-act="apply-ctrl">${this._t('apply')}</button>
        <button class="btn-danger" data-act="clear-ctrl">${this._t('clear')}</button>
      </div></div>`;
  }

  // ── Event handlers ─────────────────────────────────────────────────

  _attachEvents(root) {
    const onClick = (selector, handler) => root.querySelectorAll(selector).forEach((el) =>
      el.addEventListener('click', () => handler(el)));

    onClick('[data-profile]', (el) => {
      this._selProfile = Number(el.dataset.profile);
      this._closeEditor();
      this._profileCfg = null;  // do not show the previous profile meanwhile
      this._scheduleFetch(0);
      this._render();
    });
    onClick('[data-strip]', (el) => {
      this._selStrip = Number(el.dataset.strip);
      this._closeEditor();
      this._render();
    });
    onClick('[data-layer]', (el) => {
      const layer = Number(el.dataset.layer);
      const wasOpen = layer === this._selLayer;
      this._closeEditor();
      if (!wasOpen) {
        const saved = this._findLayer(this._selStrip, layer);
        this._selLayer = layer;
        this._openDraft(saved, saved?.t || 0);
      }
      this._render();
    });
    onClick('[data-ctrl]', (el) => {
      const slot = Number(el.dataset.ctrl);
      const wasOpen = slot === this._selCtrl;
      this._closeEditor();
      if (!wasOpen) {
        this._selCtrl = slot;
        this._openDraft(this._findControl(slot), CONTROL_TYPES[slot]);
      }
      this._render();
    });
    onClick('[data-type]', (el) => {
      this._choosing = false;
      this._openDraft(this._findLayer(this._selStrip, this._selLayer), Number(el.dataset.type));
      this._render();
    });
    onClick('[data-act]', (el) => this._act(el.dataset.act));

    root.querySelectorAll('[data-set]').forEach((el) =>
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => this._set(el)));
  }

  _closeEditor() {
    this._selLayer = -1;
    this._selCtrl = -1;
    this._draft = null;
    this._choosing = false;
  }

  /// A field of the editor changed: keep it in the draft.
  _set(el) {
    const d = this._draft, set = el.dataset.set;
    const number = Number(el.value) || 0;
    if (/^p\d$/.test(set)) d.p[Number(set[1])] = number;
    else if (/^c\d$/.test(set)) d.c[Number(set[1])] = this._hexToRgb(el.value);
    else if (/^z\d$/.test(set)) d.th.c[Number(set[1])] = this._hexToRgb(el.value);
    else if (set === 't1' || set === 't2') d.th[set] = number;
    else if (set === 'zones') d.th.on = el.checked ? 1 : 0;
    else if (set === 'eid') d.eid = el.value.trim();
    else d[set] = number;  // int, vn, vx
    if (el.type === 'range') el.nextElementSibling.textContent = el.value;
    // These show or hide other fields
    const {params, usesEntity} = PRIMITIVES[d.t];
    if (set === 'zones' || (d.t === 3 && set === 'p2') ||
      (el.tagName === 'SELECT' && (usesEntity || params.some((p) => p.only)))) this._render();
  }

  async _act(action) {
    const at = {profile: this._selProfile, strip: this._selStrip, layer: this._selLayer};
    switch (action) {
      case 'choose': this._choosing = true; return this._render();
      case 'cancel':
        this._choosing = false;
        if (!this._draft.t) this._closeEditor();
        return this._render();
      case 'apply': return this._applyLayer(at);
      case 'clear': this._closeEditor(); this._render(); return this._callService('clear_layer', at);
      case 'apply-ctrl': {
        const {t, p, eid} = this._draft;
        const seconds = activationSeconds(p);
        if (t === ACTIVATE && this._profiles?.triggers) {
          return this._callService('configure_activate_rule',
            {profile: at.profile, trigger: p[2], seconds, entity_id: eid});
        }
        return this._callService('configure_control_layer', {
          profile: at.profile, slot: this._selCtrl, type: t, param0: t === ACTIVATE ? seconds : p[0], entity_id: eid});
      }
      case 'clear-ctrl': {
        const slot = this._selCtrl;
        this._closeEditor();
        this._render();
        return this._callService('clear_control_layer', {profile: at.profile, slot});
      }
      case 'rename': return this._callService('rename_profile',
        {profile: at.profile, name: this.shadowRoot.getElementById('profile-name').value});
      case 'activate': return this._callService('set_profile', {profile_index: at.profile});
      case 'save': return this._callService('save_profiles', {});
      case 'reload': return this._scheduleFetch(0);
    }
  }

  async _applyLayer(at) {
    const d = structuredClone(this._draft);
    const {colors, entity, usesEntity, params} = PRIMITIVES[d.t];
    // A box accepts any number: keep it in the range
    for (const {k, field, min = -Infinity, max = Infinity} of params) {
      if (field) d.p[Number(k[1])] = Math.min(max, Math.max(min, d.p[Number(k[1])]));
    }
    const done = await this._callService('configure_layer', {
      ...at, type: d.t,
      color_r: d.c[0][0], color_g: d.c[0][1], color_b: d.c[0][2],
      param0: d.p[0], param1: d.p[1], param2: d.p[2], param3: d.p[3],
      entity_id: entity && (usesEntity?.(d.p) ?? true) ? d.eid : '', value_min: d.vn, value_max: d.vx, intensity: d.int,
    });
    if (!done) return;
    // configure_layer creates the layer from scratch, with one colour and no thresholds
    for (let i = 1; i < colors; i++) {
      const [r, g, b] = d.c[i];
      if (!await this._callService('set_layer_color', {...at, color_index: i, r, g, b})) return;
    }
    if (d.th.on) {
      const [c0, c1, c2] = d.th.c;
      await this._callService('set_threshold', {
        ...at, enabled: 1, threshold1: d.th.t1, threshold2: d.th.t2,
        r0: c0[0], g0: c0[1], b0: c0[2],
        r1: c1[0], g1: c1[1], b1: c1[2],
        r2: c2[0], g2: c2[1], b2: c2[2],
      });
    }
  }

  _hexToRgb(value) {
    const m = value.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m ? m.slice(1).map((x) => parseInt(x, 16)) : [255, 255, 255];
  }

  // ── Styles ─────────────────────────────────────────────────────────

  _styles() {
    return `
      :host { display: block; }
      ha-card { padding: 16px; }
      .preview { text-align: center; margin-bottom: 12px; }
      .preview canvas { width: 200px; height: 200px; background: #0a0a1a; border-radius: 50%; }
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
        display: flex; align-items: center; gap: 8px; padding: 6px 8px; width: 100%;
        font: inherit; text-align: left;
        background: #1a1a2e; border-radius: 4px; cursor: pointer; border: 1px solid transparent;
      }
      .layer-row:hover { background: #222244; }
      .layer-row.selected { border-color: var(--primary-color, #03a9f4); background: #162040; }
      .layer-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .layer-idx { font-size: 11px; color: #999; width: 20px; }
      .layer-type { font-size: 12px; color: #ccc; flex: 1; }
      .layer-entity { font-size: 11px; color: #999; }
      .editor {
        background: #12122a; border: 1px solid #333; border-radius: 6px;
        padding: 10px; margin-bottom: 8px;
      }
      .editor-title { font-size: 14px; color: #ddd; margin-bottom: 4px; font-weight: 500; }
      .hint { font-size: 12px; color: #999; }
      .section-title + .hint { margin-bottom: 6px; }
      .error { font-size: 12px; color: #ff8a80; margin: 6px 0; overflow-wrap: anywhere; }
      .head { display: flex; gap: 12px; align-items: center; margin-bottom: 10px; }
      .head .demo { width: 96px; height: 96px; flex-shrink: 0; }
      .head button { margin-top: 6px; }
      .demo { display: block; border-radius: 8px; }
      .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
      .tile { padding: 4px; background: #1a1a2e; border: 1px solid #333; border-radius: 8px;
        color: #ccc; font: inherit; font-size: 12px; }
      .tile .demo { width: 100%; }
      .tile span { display: block; padding: 4px 0 2px; overflow-wrap: anywhere; }
      .tile:hover, .tile.selected { border-color: var(--primary-color, #03a9f4); color: #fff; }
      button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
      .editor-row {
        display: flex; align-items: center; gap: 6px; margin-bottom: 6px;
        flex-wrap: wrap;
      }
      .editor-row label { font-size: 12px; color: #aaa; min-width: 90px; }
      .editor-row select, .editor-row input[type="text"], .editor-row input[type="number"] {
        padding: 3px 6px; background: #1a1a2e; border: 1px solid #444;
        color: #ccc; border-radius: 3px; font-size: 12px;
      }
      .editor-row select, .editor-row input[type="text"] { flex: 1; min-width: 0; }
      .editor-row input[type="number"] { width: 72px; }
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

// For tools/make-animations.mjs and the tests
TheCircleCard.drawing = {PRIMITIVES, TEXTS, DEMOS, LedEngine, WhenWatch, seriesValues, demoSvg, heroSvg};

customElements.define('the-circle-card', TheCircleCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'the-circle-card',
  name: 'The Circle',
  description: text(document.documentElement?.lang, 'card_description'),
  documentationURL: 'https://github.com/dvbit/the-circle-card',
});
