// Game data: levels, themes, power-ups, obstacles.

export const THEMES = {
  athens:   { sky: ['#070b26', '#27306b'], walls: ['#3b2f4a', '#4a3a5c', '#2f3550', '#523f4f'], win: '#ffd27a', far: '#151a44', mid: '#1e2557', land: '#f3d9a0' },
  exarchia: { sky: ['#0d0720', '#40245e'], walls: ['#4a3b3b', '#3e3550', '#5a4040', '#36404f'], win: '#ffcf6b', far: '#1c1238', mid: '#291a4a', land: '#f1d7a8' },
  port:     { sky: ['#04111f', '#1b4a6b'], walls: ['#2e3d4f', '#3d4a5a', '#2a3644', '#45505e'], win: '#ffe08a', far: '#0c2236', mid: '#13304a', land: '#ffd48a' },
  thess:    { sky: ['#110828', '#4b2a6b'], walls: ['#4a3550', '#3a3a5c', '#5a4258', '#33304a'], win: '#ffd890', far: '#1e1240', mid: '#2b1b52', land: '#fff1cf' },
  patras:   { sky: ['#0a0f2a', '#3a2f6e'], walls: ['#463a52', '#3a4260', '#52415a', '#353b55'], win: '#ffd27a', far: '#171c48', mid: '#20265a', land: '#e9e4ff' },
  nafplio:  { sky: ['#0b0a24', '#3c2d5c'], walls: ['#6b4a3a', '#5a4436', '#7a5642', '#4e3d33'], win: '#ffcc66', far: '#1a1538', mid: '#271e48', land: '#f0cf98' },
  islands:  { sky: ['#061736', '#24508a'], walls: ['#e9eef5', '#dfe7f2', '#f4f4f4', '#d6e2f0'], win: '#ffc95e', far: '#0e2a55', mid: '#183c6e', land: '#ffffff', light: true },
  mountain: { sky: ['#08132e', '#3a5a8a'], walls: ['#5a4636', '#6b5442', '#4d3b2e', '#5e4a3a'], win: '#ffcf70', far: '#1c2d52', mid: '#26406b', land: '#e8f2ff' },
  crete:    { sky: ['#0a1030', '#2d4e7a'], walls: ['#c9a27a', '#b88f68', '#d6b48c', '#a8805c'], win: '#ffd27a', far: '#122248', mid: '#1b3360', land: '#fff0c8' },
  kolonaki: { sky: ['#090a26', '#3a2a5e'], walls: ['#433a55', '#3a3f5e', '#4f4060', '#35354f'], win: '#ffe39a', far: '#171640', mid: '#221f52', land: '#fff3d6' },
  syntagma: { sky: ['#14061f', '#5a1f3d'], walls: ['#4a2f45', '#3d2f50', '#553548', '#33294a'], win: '#ffd27a', far: '#24102e', mid: '#341a44', land: '#ffe2a8' },
};

// Progressive difficulty. Each level is fixed-seed so every player gets the same layout.
const BASE = [
  { key: 'koukaki',   theme: 'athens',   landmark: 'parthenon',  name: { el: 'Κουκάκι', en: 'Koukaki' },                  tag: { el: 'Η πρώτη βάρδια. Ζέσταμα!', en: 'First shift. Warm up!' } },
  { key: 'plaka',     theme: 'athens',   landmark: 'parthenon',  name: { el: 'Πλάκα', en: 'Plaka' },                      tag: { el: 'Κεραμίδια, κενά και τουρίστες.', en: 'Rooftops, gaps and tourists.' } },
  { key: 'exarchia',  theme: 'exarchia', landmark: 'lycabettus', name: { el: 'Εξάρχεια', en: 'Exarcheia' },                tag: { el: 'Τα περιστέρια δεν σέβονται κανέναν.', en: 'The pigeons respect no one.' } },
  { key: 'piraeus',   theme: 'port',     landmark: 'port',       name: { el: 'Πειραιάς', en: 'Piraeus' },                  tag: { el: 'Προσοχή στην πεθερά στο λιμάνι.', en: 'Mind the mother-in-law at the port.' } },
  { key: 'ladadika',  theme: 'thess',    landmark: 'whitetower', name: { el: 'Λαδάδικα, Θεσσαλονίκη', en: 'Ladadika, Thessaloniki' }, tag: { el: 'Μπουγάτσα αργότερα. Drones τώρα.', en: 'Bougatsa later. Drones now.' } },
  { key: 'patras',    theme: 'patras',   landmark: 'bridge',     name: { el: 'Πάτρα', en: 'Patras' },                      tag: { el: 'Πρόβα για το καρναβάλι.', en: 'Carnival rehearsal.' } },
  { key: 'nafplio',   theme: 'nafplio',  landmark: 'castle',     name: { el: 'Ναύπλιο', en: 'Nafplio' },                   tag: { el: 'Ρομαντικό… αν δεν είχες 1.000 δώρα.', en: 'Romantic… if not for 1,000 gifts.' } },
  { key: 'mykonos',   theme: 'islands',  landmark: 'windmill',   name: { el: 'Μύκονος', en: 'Mykonos' },                   tag: { el: 'Ό,τι γίνεται στη Μύκονο, μένει στη Μύκονο.', en: 'What happens in Mykonos stays in Mykonos.' } },
  { key: 'arachova',  theme: 'mountain', landmark: 'mountains',  name: { el: 'Αράχωβα', en: 'Arachova' },                  tag: { el: 'Après-ski με τσίπουρα.', en: 'Après-ski, tsipouro style.' } },
  { key: 'chania',    theme: 'crete',    landmark: 'lighthouse', name: { el: 'Χανιά', en: 'Chania' },                      tag: { el: 'Η ρακή κερνιέται. Δεν συζητιέται.', en: 'Raki is on the house. No arguments.' } },
  { key: 'kolonaki',  theme: 'kolonaki', landmark: 'lycabettus', name: { el: 'Κολωνάκι', en: 'Kolonaki' },                 tag: { el: 'Ακριβά δώρα, ακόμα πιο ακριβές καμινάδες.', en: 'Pricey gifts, pricier chimneys.' } },
  { key: 'syntagma',  theme: 'syntagma', landmark: 'tree',       name: { el: 'Σύνταγμα', en: 'Syntagma' },                 tag: { el: 'Η τελική βάρδια. Όλα ή τίποτα!', en: 'The final shift. All or nothing!' } },
];

const OBST_BY_LEVEL = [
  ['antenna', 'heater'],
  ['antenna', 'heater', 'cat'],
  ['antenna', 'heater', 'cat', 'dish'],
  ['antenna', 'heater', 'cat', 'dish'],
  ['antenna', 'heater', 'cat', 'dish', 'snowman'],
  ['antenna', 'heater', 'cat', 'dish', 'snowman'],
  ['antenna', 'heater', 'cat', 'dish', 'snowman'],
  ['antenna', 'cat', 'dish', 'snowman'],
  ['snowman', 'antenna', 'cat', 'heater'],
  ['antenna', 'heater', 'cat', 'dish'],
  ['antenna', 'heater', 'cat', 'dish', 'snowman'],
  ['antenna', 'heater', 'cat', 'dish', 'snowman'],
];

const GROUND_LEVELS = BASE.map((b, i) => {
  const speed = 330 + i * 22;
  return {
    ...b,
    index: i,
    theme: THEMES[b.theme],
    speed,
    length: 6500 + i * 900,
    gapChance: i === 0 ? 0.15 : Math.min(0.2 + i * 0.05, 0.72),
    gapMin: 70 + i * 6,
    gapMax: Math.min(120 + i * 16, speed * 0.6),
    heightVar: 30 + i * 6,
    obstacleDensity: 0.8 + i * 0.22,
    flyerDensity: i < 2 ? 0 : (i - 1) * 0.13,
    flyerTypes: i < 4 ? ['pigeon'] : i < 9 ? ['pigeon', 'drone'] : ['pigeon', 'drone', 'firework'],
    obstacleTypes: OBST_BY_LEVEL[i],
    trapChance: i < 3 ? 0 : 0.12 + i * 0.012,
    powerEvery: [1300, 1900],
  };
});

// ---------------------------------------------------------------------------
// Levels 13–18: "Air Shift" — Santa flies the sleigh. Unlocked after level 12.
export const SKY_THEMES = {
  airport:  { sky: ['#060a24', '#2a3a78'], ground: ['#2b2f52', '#343a62', '#252a4a'], win: '#ffd27a', far: '#141c46', cloud: 'rgba(170,185,235,0.16)', kind: 'city' },
  aegean:   { sky: ['#03122e', '#1d4f86'], ground: ['#eef2f8', '#e2e9f3', '#f6f6f6'], win: '#ffc95e', far: '#0b2a55', cloud: 'rgba(200,220,255,0.14)', kind: 'sea', sea: '#0a2c5a' },
  olympus:  { sky: ['#0a0c22', '#3b3f66'], ground: ['#4a3f3a', '#5a4b42', '#3e3532'], win: '#ffcf70', far: '#1d2140', cloud: 'rgba(120,125,160,0.32)', kind: 'mountain' },
  forest:   { sky: ['#070816', '#2c1f4a'], ground: ['#2a2238', '#33293f', '#231d30'], win: '#ffb84d', far: '#120f26', cloud: 'rgba(160,140,200,0.14)', kind: 'village' },
  orbit:    { sky: ['#000004', '#0b0d2a'], ground: [], win: '#9fe8ff', far: '#000', cloud: 'rgba(0,0,0,0)', kind: 'orbit' },
  final:    { sky: ['#12061e', '#4a1838'], ground: ['#3d2a48', '#46304f', '#33243f'], win: '#ffd27a', far: '#22102c', cloud: 'rgba(255,160,200,0.12)', kind: 'city' },
  // Endless Night (legends only): OneCode pink & navy over Athens
  night:    { sky: ['#05061a', '#3a0f3a'], ground: ['#1d2259', '#232a66', '#181c4a'], win: '#ff8fc0', far: '#14123a', cloud: 'rgba(204,54,117,0.13)', kind: 'city' },
};

const SKY_BASE = [
  { key: 'airport', theme: 'airport', name: { el: 'Προσέγγιση «Ελ. Βενιζέλος»', en: 'Athens Airport Approach' }, tag: { el: 'Ο πύργος ελέγχου δεν σε έχει στο ραντάρ.', en: 'The control tower has no idea who you are.' },
    hazards: { plane: 3, drone: 3, firework: 2, gull: 2 } },
  { key: 'aegean', theme: 'aegean', name: { el: 'Μελτέμι στο Αιγαίο', en: 'Meltemi over the Aegean' }, tag: { el: 'Κράτα το σκουφί σου. Και τους τάρανδους.', en: 'Hold on to your hat. And your reindeer.' },
    hazards: { gull: 4, heli: 3, canadair: 2, flamingo: 2, gust: 2 } },
  { key: 'olympus', theme: 'olympus', name: { el: 'Όλυμπος', en: 'Mount Olympus' }, tag: { el: 'Ο Δίας δεν πήρε δώρο πέρσι. Και θυμάται.', en: 'Zeus got no gift last year. He remembers.' },
    hazards: { lightning: 4, eagle: 3, glider: 2, gust: 2, gull: 1 } },
  { key: 'kalikantzaroi', theme: 'forest', name: { el: 'Η νύχτα των Καλικάντζαρων', en: 'Night of the Kallikantzaroi' }, tag: { el: 'Βγήκαν από τη γη και θέλουν τα δώρα σου.', en: 'Up from underground and after your gifts.' },
    hazards: { goblin: 4, souvlaki: 2, broom: 2, eagle: 1, firework: 1 } },
  { key: 'orbit', theme: 'orbit', name: { el: 'Χαμηλή τροχιά', en: 'Low Earth Orbit' }, tag: { el: 'Ο Ρούντολφ φοράει κράνος. Εσύ;', en: 'Rudolph is wearing a helmet. Are you?' },
    hazards: { satellite: 3, meteor: 4, ufo: 3, junk: 3 } },
  { key: 'boss', theme: 'final', name: { el: 'Το Ζέπελιν-Λογαριασμός', en: 'The Bill Zeppelin' }, tag: { el: 'Ο τελικός εχθρός: ο λογαριασμός του ρεύματος. Ρίξ’ του μελομακάρονα!', en: 'The final boss: the power bill. Pelt it with melomakarona!' },
    hazards: { missile: 4, plane: 2, drone: 3, firework: 2 }, boss: true },
];

const SKY_LEVELS = SKY_BASE.map((b, j) => {
  const i = 12 + j;
  return {
    ...b,
    index: i,
    flight: true,
    theme: SKY_THEMES[b.theme],
    speed: 300 + j * 14,
    length: b.boss ? 7600 : 9000 + j * 900,
    density: 2.0 + j * 0.3, // hazards per 1000px of route
    targetEvery: [720, 1150],
    powerEvery: [1250, 1800],
    trapChance: 0.14,
  };
});

export const LEVELS = [...GROUND_LEVELS, ...SKY_LEVELS];

// Endless Night: an endless Air Shift for those who finished levels 1–18.
// A fresh object every run (its speed grows wave by wave).
export function nightDef() {
  return {
    key: 'night',
    index: GROUND_LEVELS.length + SKY_LEVELS.length,
    flight: true,
    endless: true,
    theme: SKY_THEMES.night,
    name: { el: 'Ατέλειωτη Νύχτα', en: 'Endless Night' },
    tag: { el: 'Η βάρδια που δεν τελειώνει ποτέ.', en: 'The shift that never ends.' },
    speed: 310,
    length: Infinity,
    density: 1.8,
    targetEvery: [720, 1150],
    powerEvery: [1150, 1700],
    trapChance: 0.12,
  };
}
export const GROUND_COUNT = GROUND_LEVELS.length;

// dur: seconds (0 = instant, -1 = until used)
export const POWERUPS = {
  freddo:       { dur: 7,  weight: 10, good: true },
  tsipouro:     { dur: 6,  weight: 8,  good: true },
  melomakarono: { dur: 0,  weight: 6,  good: true },
  kourabies:    { dur: -1, weight: 9,  good: true },
  flouri:       { dur: 8,  weight: 7,  good: true },
  rakomelo:     { dur: 9,  weight: 9,  good: true },
  mrsclaus:     { dur: 4,  weight: 6,  good: true },
  mistletoe:    { dur: 6,  weight: 7,  good: true },
  ouzo:         { dur: 8,  weight: 8,  good: true },
  bonus:        { dur: 0,  weight: 6,  good: true },
  souvlaki:     { dur: 7,  weight: 7,  good: true },
  rudolph:      { dur: 7,  weight: 6,  good: true },
  champagne:    { dur: 4,  weight: 6,  good: true },
  // Air Shift only (levels 13–18)
  koulouri:     { dur: 8,  weight: 8,  good: true, air: true },
  vegglaiko:    { dur: 0,  weight: 6,  good: true, air: true },
  sano:         { dur: 0,  weight: 6,  good: true, air: true },
  meli:         { dur: 10, weight: 8,  good: true, air: true },
  pethera:      { dur: 5,  weight: 1,  good: false },
  logariasmos:  { dur: 0,  weight: 1,  good: false },
};

export const GOOD_POWERUPS = Object.keys(POWERUPS).filter((k) => POWERUPS[k].good);
// Rooftop levels keep their original list (and so their exact layouts).
export const GROUND_POWERUPS = GOOD_POWERUPS.filter((k) => !POWERUPS[k].air);
// Power-ups that make sense in the air.
export const AIR_POWERUPS = ['freddo', 'tsipouro', 'kourabies', 'flouri', 'mrsclaus', 'mistletoe', 'ouzo', 'bonus', 'rudolph', 'melomakarono', 'koulouri', 'vegglaiko', 'sano', 'meli'];
export const TRAPS = Object.keys(POWERUPS).filter((k) => !POWERUPS[k].good);

export const OBSTACLES = {
  antenna: { w: 26, h: 78 },
  heater:  { w: 72, h: 54 },
  dish:    { w: 38, h: 44 },
  cat:     { w: 34, h: 28 },
  snowman: { w: 36, h: 58 },
};

export const FLYERS = {
  pigeon:   { w: 30, h: 20, vx: 90 },
  drone:    { w: 38, h: 16, vx: 60 },
  firework: { w: 34, h: 12, vx: 190 },
};
