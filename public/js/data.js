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

export const LEVELS = BASE.map((b, i) => {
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
  pethera:      { dur: 5,  weight: 1,  good: false },
  logariasmos:  { dur: 0,  weight: 1,  good: false },
};

export const GOOD_POWERUPS = Object.keys(POWERUPS).filter((k) => POWERUPS[k].good);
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
