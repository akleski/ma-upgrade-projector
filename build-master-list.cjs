const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const catalog = require('./dataset/list.json');

const costSource = 'https://mecharena.infohubhq.in/mech_upgrade_costs.json';
const minimumStars = { common: 1, uncommon: 2, rare: 3, epic_a: 4, epic_b: 3, epic_c: 4, legendary: 1 };
const currencies = ['credits', 'acoins', 'blueprints'];
const weaponTypes = {
  assault: ['Autocannon', 'Plasma Cannon', 'Pulse Cannon', 'Fusion Cannon', 'Carbine', 'Viper', 'Overdriver', 'Oracle', 'Berserker', 'Reaver'],
  beam: ['Thermal Lance', 'Stasis Beam', 'Particle Beam', 'Graviton Beam', 'Burrow beam', 'Compound beam'],
  barrage: ['Nade Launcher', 'Cryo Launcher', 'Pod Gun', 'Bouncecritter'],
  guided: ['Javelin Rack', 'Helix Rack', 'Cryo Javelin', 'Disc Launcher', 'Savant', 'Strike Rocket', 'Gemini'],
  sniper: ['Longarm', 'Gauss Rifle', 'Quantum Gun', 'Railgun', 'EM Rifle', 'Tetra Rifle', 'Continuum', 'Quasher'],
  heavy_duty: ['Minigun', 'Chain Gun', 'Hellfire', 'Dreadshot', 'Suppressor', 'Versa'],
  missile: ['RPG', 'Missile Rack', 'Voltaic RPG', 'Disruptor', 'Storm Rack', 'Blast RPG', 'Hornet', 'Charge Rocket'],
  close_quarters: ['Shotgun', 'Fragment Gun', 'Ember Gun', 'Repeater', 'Howler', 'Revoker', 'Arc Torrent'],
  artillery: ['Rocket Mortar', 'Fuse Mortar']
};
const typeByFamily = new Map(Object.entries(weaponTypes).flatMap(([type, families]) =>
  families.map(family => [family.toLowerCase(), type])));
const rank = (stars, level) => `${stars}★ L${level}`;

function breakdown(table, key, startStars) {
  const steps = [];
  const totals = { credits: 0, acoins: 0, blueprints: 0 };
  for (let stars = startStars; stars <= 6; stars++) {
    for (let level = 1; level <= (stars === 6 ? 6 : 7); level++) {
      const from = rank(stars, level);
      const cost = table.get(from)?.[key];
      if (!cost || !currencies.every(currency => Number.isSafeInteger(cost[currency]) && cost[currency] >= 0)) {
        throw new Error(`Missing or invalid cost for ${key} at ${from}`);
      }
      if (!steps.length && currencies.every(currency => cost[currency] === 0)) continue;
      const row = { from, to: level === 7 ? rank(stars + 1, 1) : rank(stars, level + 1) };
      for (const currency of currencies) {
        row[currency] = cost[currency];
        row[`total_${currency}`] = totals[currency] += cost[currency];
      }
      steps.push(row);
    }
  }
  if (!steps.length) throw new Error(`No paid upgrades for ${key}`);
  return { from: steps[0].from, to: steps.at(-1).to, totals, steps };
}

async function main() {
  const response = await fetch(costSource, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Upgrade cost request failed (HTTP ${response.status})`);
  const table = new Map((await response.json()).map(row => [rank(row.star, row.level), row]));
  const schedules = new Map();
  const master = catalog.map(item => {
    if (!['mech', 'weapon'].includes(item.type) || !Object.hasOwn(minimumStars, item.rarity)) {
      throw new Error(`Unknown type or rarity for ${item.list}`);
    }
    const isWeapon = item.type === 'weapon';
    const key = isWeapon ? `${item.rarity}_weapon_${item.energy}` : `${item.rarity}_mech`;
    if (!schedules.has(key)) schedules.set(key, breakdown(table, key, minimumStars[item.rarity]));
    const family = item.list.replace(/ \d+$/, '').toLowerCase();
    return { ...item, weapon_type: isWeapon ? (typeByFamily.get(family) ?? null) : null, upgrade_to_max: schedules.get(key) };
  });
  // Keep each upgrade step on one line without changing the JSON structure.
  const json = JSON.stringify(master, null, 2).replace(/\{\n +"from": "[^"\n]+",\n +"to": "[^"\n]+",\n(?: +"(?:total_)?(?:credits|acoins|blueprints)": \d+,?\n){6} +\}/g,
    row => JSON.stringify(JSON.parse(row)));
  await writeFile(join(__dirname, 'dataset', 'master_list.json'), `${json}\n`, 'utf8');
  const unknown = master.filter(item => item.type === 'weapon' && item.weapon_type === null).length;
  console.log(`Wrote ${master.length} items using ${schedules.size} cost schedules (${unknown} weapon types unverified).`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
