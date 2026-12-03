const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { buildCatalog } = require('./lib/upgrade-plans.cjs');

const origin = 'https://mecharena.infohubhq.in/';
const sources = {
  pilot: ['pilot_list.json', 'pilot_upgrade_costs.json'],
  mod: ['mod_list.json', 'mod_cost.json']
};

async function fetchRows(file) {
  const response = await fetch(new URL(file, origin), { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}

async function main() {
  const catalogs = await Promise.all(Object.entries(sources).map(async ([kind, files]) => {
    const [items, costs] = await Promise.all(files.map(fetchRows));
    return [kind, buildCatalog(kind, items, costs)];
  }));
  for (const [kind, catalog] of catalogs) {
    await writeFile(join(__dirname, 'dataset', `${kind}s.json`), `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
    console.log(`Saved ${catalog.items.length} ${kind}s.`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
