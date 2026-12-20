// Gugu Sky Patrol — mission, aircraft and upgrade data.
// Six patrols over the ice kingdom, each with its own terrain, weather,
// time of day and palette; three aircraft; three upgrade tracks.
'use strict';

const MISSIONS = [
  {
    id: 1, name: 'Dawn Coast Patrol', sub: 'First light over Penguin Bay',
    terrain: 'Coast & runway', weather: 'Clear', time: 'Dawn',
    desc: 'Thread the golden rings, drop supply cargo on the green pads (C), splash drones, gather fish — then land on the ice runway.',
    rings: 5, drones: 3, fish: 6, cargo: 2, timeSec: 120, wind: 0, spires: 0.25,
    droneHp: 2, droneFire: 2.6, reward: 300, stars: [3500, 6000, 9000],
    pal: { skyTop: '#2b4a8f', skyMid: '#e88ca0', skyBot: '#ffd9a0', sun: '#fff3c4', sunY: 0.62,
           far: '#5a6fae', near: '#33477c', ground: '#5f9e57', ground2: '#1f6f96', line: '#eaf6ff', accent: '#ffb703' },
  },
  {
    id: 2, name: 'Pine Valley Run', sub: 'Low cloud through the pines',
    terrain: 'Pine valley', weather: 'Light snow', time: 'Morning',
    desc: 'The valley narrows and the snow starts. Keep the wings level between the pine ridges.',
    rings: 6, drones: 5, fish: 8, cargo: 2, timeSec: 130, wind: 2, spires: 0.45,
    droneHp: 2, droneFire: 2.3, reward: 450, stars: [4500, 7500, 11000],
    pal: { skyTop: '#3a7ca5', skyMid: '#9fd8e8', skyBot: '#e8f7ee', sun: '#ffffff', sunY: 0.3,
           far: '#4a7a6a', near: '#234d3a', ground: '#dcefe2', ground2: '#3d7a52', line: '#ffffff', accent: '#2ec4b6' },
  },
  {
    id: 3, name: 'Blizzard Pass', sub: 'Ice spires in a whiteout',
    terrain: 'Ice spires', weather: 'Blizzard', time: 'Midday storm',
    desc: 'Baron Blizzard seeded the pass with ice spires. Watch your altitude — the spires bite.',
    rings: 7, drones: 6, fish: 8, cargo: 3, timeSec: 140, wind: 6, spires: 0.9,
    droneHp: 3, droneFire: 2.0, reward: 650, stars: [5500, 9000, 13500],
    pal: { skyTop: '#5b7fa6', skyMid: '#a8c4de', skyBot: '#eef6fb', sun: '#f4faff', sunY: 0.22,
           far: '#7d9bbd', near: '#46617f', ground: '#eaf4fb', ground2: '#b9d6ea', line: '#ffffff', accent: '#4cc9f0' },
  },
  {
    id: 4, name: 'Aurora Dusk Strike', sub: 'Drones under the northern lights',
    terrain: 'Frozen fjord', weather: 'Aurora', time: 'Dusk',
    desc: 'A drone squadron hides in the aurora glow over the fjord. Light them up, patrol pilot.',
    rings: 7, drones: 8, fish: 10, cargo: 3, timeSec: 150, wind: 3, spires: 0.6,
    droneHp: 3, droneFire: 1.8, reward: 900, stars: [6500, 10500, 15500],
    pal: { skyTop: '#101b4d', skyMid: '#3b2a7a', skyBot: '#c65d8f', sun: '#ffd6e8', sunY: 0.78,
           far: '#2c3a6e', near: '#16224a', ground: '#3f74a8', ground2: '#163d5c', line: '#cfeaff', accent: '#80ffdb' },
  },
  {
    id: 5, name: 'Ember Ash Canyon', sub: 'Volcano run, ash in the intakes',
    terrain: 'Volcanic canyon', weather: 'Ashfall', time: 'Sunset',
    desc: 'The old volcano woke up. Fly the canyon, dodge the rock spires, and do not melt the scarf.',
    rings: 8, drones: 9, fish: 10, cargo: 3, timeSec: 150, wind: 5, spires: 1.0,
    droneHp: 4, droneFire: 1.6, reward: 1200, stars: [7500, 12000, 17500],
    pal: { skyTop: '#4a1f3d', skyMid: '#b03a48', skyBot: '#ff9e57', sun: '#ffe3b3', sunY: 0.66,
           far: '#6e3348', near: '#3d1f2e', ground: '#5c4033', ground2: '#8a3324', line: '#ffd9a0', accent: '#ffcf56' },
  },
  {
    id: 6, name: 'Galaxy Night Finale', sub: 'The crown route, under the stars',
    terrain: 'Starlit ice cap', weather: 'Clear night', time: 'Midnight',
    desc: 'Baron Blizzard\'s elite wing guards the Galaxy Crown. One perfect patrol ends the war.',
    rings: 9, drones: 11, fish: 12, cargo: 4, timeSec: 170, wind: 4, spires: 0.8,
    droneHp: 4, droneFire: 1.45, reward: 1800, stars: [9000, 14500, 21000],
    pal: { skyTop: '#050818', skyMid: '#141b4d', skyBot: '#3b2a7a', sun: '#f4f6ff', sunY: 0.2,
           far: '#1c2450', near: '#0d1230', ground: '#6f9cc4', ground2: '#1b2c5e', line: '#d8ecff', accent: '#c77dff' },
  },
];

const PLANES = [
  {
    id: 'cub', name: 'Gugu Cub', role: 'Royal trainer', price: 0,
    desc: 'Forgiving wings, big heart. Every patrol pilot starts here.',
    speed: 5, handling: 6, armor: 5, fire: 5,
    body: '#e63946', wing: '#f4f1de', trim: '#ffb703', canopy: '#a8dadc',
  },
  {
    id: 'icewing', name: 'Icewing Interceptor', role: 'Fjord interceptor', price: 800,
    desc: 'Twin frost jets and a sharper turn. Built for the aurora patrols.',
    speed: 8, handling: 8, armor: 6, fire: 7,
    body: '#1d6fb8', wing: '#dff3ff', trim: '#4cc9f0', canopy: '#caf0f8',
  },
  {
    id: 'galaxy', name: 'Galaxy Crown Jet', role: 'Crown flagship', price: 2000,
    desc: 'Holographic Galaxy livery, crown on the tail, thunder in the guns.',
    speed: 10, handling: 9, armor: 8, fire: 10,
    body: '#3b2a7a', wing: '#241547', trim: '#ffcf56', canopy: '#e0aaff',
  },
];

const UPGRADES = [
  { id: 'engine', name: 'Engine', icon: '🚀', max: 5,
    desc: 'Higher cruise speed and a longer boost tank.' },
  { id: 'armor', name: 'Armor', icon: '🛡️', max: 5,
    desc: '+12 hull per level. Spires and drones hurt less.' },
  { id: 'magnet', name: 'Fish Magnet', icon: '🧲', max: 5,
    desc: 'Wider fish pickup radius and richer fish score.' },
];

const upgradeCost = (level) => 150 + level * 150; // level = current level (0-based buy)
const SAVE_KEY = 'gugu-sky-patrol-v1';
