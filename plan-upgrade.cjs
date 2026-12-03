const { parseArgs } = require('node:util');
const { writeFile } = require('node:fs/promises');
const { planUpgrade } = require('./lib/upgrade-plans.cjs');

const usage = `Usage:
  node plan-upgrade.cjs pilot "Name" <stars> <level> [--to-stars N --to-level N] [--acoins N] [--marks N]
  node plan-upgrade.cjs mod "Name" <level> [--to-level N] [--rarity epic|legendary] [--mech-rarity RARITY] [--basic-parts N] [--elite-parts N]
  Both: [--export new-file.md|new-file.html]  HTML opens in a browser for printing.`;

function integer(value, label) {
  const n = Number(value);
  if (!/^\d+$/.test(value ?? '') || !Number.isSafeInteger(n)) {
    throw new Error(`${label} must be a nonnegative whole number.`);
  }
  return n;
}

function render(plan, html) {
  const { name, rarity, mechRarity, from, to, totals, balances, shortfalls, steps, resources } = plan;
  const title = `${name} (${rarity}) upgrade plan`;
  const columns = Object.entries(resources);
  const summary = [['Resource', 'Needed', 'Owned', 'Shortfall'], ...columns.map(([key, label]) =>
    [label, totals[key], Object.hasOwn(shortfalls, key) ? balances[key] ?? 0 : '—', shortfalls[key] ?? '—'])];
  const breakdown = [['From', 'To', ...Object.values(resources)], ...steps.map(step =>
    [step.from, step.to, ...columns.map(([key]) => step.cost[key])])];
  const range = `${from} to ${to}.${mechRarity ? ` Totals for a ${mechRarity} mech.` : ''} Purchase cost not included.`;
  const stepHeading = `Upgrade steps${mechRarity && mechRarity !== 'legendary' ? ' (Legendary mech base costs)' : ''}`;
  if (!html) {
    const row = cells => `| ${cells.map(cell => String(cell).replaceAll('|', '\\|')).join(' | ')} |`;
    const table = ([header, ...rows]) => [row(header), row(header.map(() => '---')), ...rows.map(row)].join('\n');
    return `# ${title}\n\n${range}\n\n${table(summary)}\n\n## ${stepHeading}\n\n${steps.length ? table(breakdown) : 'No upgrades needed.'}\n`;
  }
  const escape = value => String(value).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
  const row = (cells, tag) => `<tr>${cells.map(cell => `<${tag}>${escape(cell)}</${tag}>`).join('')}</tr>`;
  const table = ([header, ...rows]) => `<table><thead>${row(header, 'th')}</thead><tbody>${rows.map(cells => row(cells, 'td')).join('')}</tbody></table>`;
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>${escape(title)}</title>
<style>body{font:16px system-ui;margin:2rem} table{border-collapse:collapse} th,td{border:1px solid #888;padding:.3rem .6rem} tr{break-inside:avoid} @media print{body{margin:0}}</style>
<h1>${escape(title)}</h1><p>${escape(range)}</p>${table(summary)}
<h2>${stepHeading}</h2>${steps.length ? table(breakdown) : '<p>No upgrades needed.</p>'}
</html>\n`;
}

async function main([kind, ...args]) {
  if (kind === '--help' || !kind) return console.log(usage);
  if (kind !== 'pilot' && kind !== 'mod') throw new Error(usage);
  const pilot = kind === 'pilot';
  const balanceOptions = pilot ? { acoins: 'acoins', marks: 'marks' } :
    { 'basic-parts': 'basic_mod_parts', 'elite-parts': 'elite_mod_parts' };
  const options = Object.fromEntries(['to-level', 'export', ...Object.keys(balanceOptions),
    ...(pilot ? ['to-stars'] : ['rarity', 'mech-rarity'])].map(key => [key, { type: 'string' }]));
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
  const [name, first, second] = positionals;
  if (!name?.trim() || positionals.length !== (pilot ? 3 : 2)) throw new Error(usage);
  const toLevel = values['to-level'];
  const toStars = values['to-stars'];
  if (pilot && (toLevel === undefined) !== (toStars === undefined)) {
    throw new Error('Specify both --to-stars and --to-level for a pilot target.');
  }
  const from = pilot ? { star: integer(first, 'Stars'), level: integer(second, 'Level') } : { level: integer(first, 'Level') };
  const to = toLevel === undefined ? undefined : { level: integer(toLevel, 'Target level'),
    ...(pilot ? { star: integer(toStars, 'Target stars') } : {}) };
  const balances = Object.fromEntries(Object.entries(balanceOptions).map(([flag, key]) =>
    [key, integer(values[flag] ?? '0', `--${flag}`)]));
  const catalog = require(`./dataset/${kind}s.json`);
  const plan = planUpgrade(kind, catalog, {
    name, rarity: values.rarity?.trim().toLowerCase(), mechRarity: values['mech-rarity']?.trim().toLowerCase(),
    from, to, balances
  });
  const output = values.export;
  if (!output) return process.stdout.write(render(plan, false));
  if (!/\.(md|html)$/i.test(output)) throw new Error('Export file must end in .md or .html.');
  await writeFile(output, render(plan, /\.html$/i.test(output)), { encoding: 'utf8', flag: 'wx' });
  console.log(`Saved ${output}`);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
