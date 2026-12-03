const definitions = {
  pilot: {
    resources: { acoins: 'A-Coins', marks: 'Pilot Marks', xp: 'Pilot XP' },
    balances: ['acoins', 'marks'],
    length: 42,
    label: index => `${Math.floor(index / 7) + 1}★ L${index % 7 + 1}`,
    index: ({ star, level }) => Number.isInteger(star) && star >= 1 && star <= 6 &&
      Number.isInteger(level) && level >= 1 && level <= 7 ? (star - 1) * 7 + level - 1 : -1,
    name: item => item.name,
    key: item => item.rarity
  },
  mod: {
    resources: { basic_mod_parts: 'Basic Mod Parts', elite_mod_parts: 'Elite Mod Parts' },
    balances: ['basic_mod_parts', 'elite_mod_parts'],
    length: 6,
    label: index => `L${index + 1}`,
    index: ({ level }) => Number.isInteger(level) && level >= 1 && level <= 6 ? level - 1 : -1,
    name: item => item.mod_label.trim(),
    key: item => `${item.rarity}_${item.mod_name}`
  }
};

function buildCatalog(kind, items, rows) {
  const rules = definitions[kind];
  if (!Array.isArray(items) || !items.length || !Array.isArray(rows)) {
    throw new Error(`Invalid ${kind} catalog or cost table.`);
  }
  const indexed = new Map();
  for (const row of rows) {
    const index = rules.index(row);
    if (index < 0 || indexed.has(index)) throw new Error(`Invalid or duplicate ${kind} level.`);
    indexed.set(index, row);
  }
  const schedules = Object.fromEntries([...new Set(items.map(rules.key))].map(key => {
    const steps = Array.from({ length: rules.length - 1 }, (_, index) => {
      // Pilot rows are keyed by departure; mod rows by arrival.
      const row = indexed.get(kind === 'pilot' ? index : index + 1)?.[key];
      const resources = Object.keys(rules.resources);
      if (!row || resources.some(resource => !Number.isSafeInteger(row[resource]) || row[resource] < 0)) {
        throw new Error(`Missing or invalid ${kind} cost for ${key}: ${rules.label(index)} to ${rules.label(index + 1)}.`);
      }
      return Object.fromEntries(resources.map(resource => [resource, row[resource]]));
    });
    return [key, steps];
  }));
  return { items, schedules };
}

const mechCostPercent = { common: 50, uncommon: 60, rare: 70, epic: 85, legendary: 100 };

function planUpgrade(kind, catalog, { name, rarity, mechRarity = 'legendary', from, to, balances = {} }) {
  const rules = definitions[kind];
  const matches = catalog.items.filter(item => rules.name(item).toLowerCase() === name.trim().toLowerCase() &&
    (!rarity || item.rarity === rarity));
  if (!matches.length) throw new Error(`Unknown ${kind}: ${name}${rarity ? ` (${rarity})` : ''}.`);
  if (matches.length > 1) throw new Error(`Multiple ${kind}s named ${name}. Specify rarity.`);
  const item = matches[0];
  const start = rules.index(from);
  const end = to ? rules.index(to) : rules.length - 1;
  if (start < 0 || end < 0) throw new Error(`Invalid ${kind} level.`);
  if (end < start) throw new Error('Target must be at or above the current level.');

  const totals = Object.fromEntries(Object.keys(rules.resources).map(resource => [resource, 0]));
  const steps = catalog.schedules[rules.key(item)].slice(start, end).map((cost, offset) => {
    for (const resource of Object.keys(totals)) totals[resource] += cost[resource];
    return { from: rules.label(start + offset), to: rules.label(start + offset + 1), cost };
  });
  if (kind === 'mod') {
    if (!Object.hasOwn(mechCostPercent, mechRarity)) throw new Error(`Unknown mech rarity: ${mechRarity}.`);
    for (const resource of Object.keys(totals)) {
      totals[resource] = Math.ceil(totals[resource] * mechCostPercent[mechRarity] / 100);
    }
  }
  const shortfalls = Object.fromEntries(rules.balances.map(resource =>
    [resource, Math.max(0, totals[resource] - (balances[resource] ?? 0))]));
  return { name: rules.name(item), rarity: item.rarity, from: rules.label(start), to: rules.label(end),
    mechRarity: kind === 'mod' ? mechRarity : undefined, totals, balances, shortfalls, steps, resources: rules.resources };
}

module.exports = { buildCatalog, planUpgrade };
