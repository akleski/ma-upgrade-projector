const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { buildCatalog, planUpgrade } = require('./lib/upgrade-plans.cjs');
const pilots = require('./dataset/pilots.json');
const mods = require('./dataset/mods.json');

const pilot = options => planUpgrade('pilot', pilots, { name: 'Archangel', from: { star: 1, level: 7 }, ...options });
const mod = options => planUpgrade('mod', mods, { name: 'Perimeter ML', from: { level: 1 }, ...options });

test('pilot rank-up charges marks but does not include the next level', () => {
  const plan = pilot({ to: { star: 2, level: 1 }, balances: { marks: 40, acoins: 25 } });
  assert.deepEqual(plan.steps, [{ from: '1★ L7', to: '2★ L1', cost: { acoins: 0, marks: 100, xp: 0 } }]);
  assert.deepEqual(plan.shortfalls, { acoins: 0, marks: 60 });
});

test('pilot to max matches the live Archangel example', () => {
  assert.deepEqual(pilot({ from: { star: 1, level: 1 } }).totals, { acoins: 4030, marks: 13850, xp: 1478880 });
});

test('mod matches live base and epic-mech totals, rounding after summing', () => {
  assert.throws(() => mod({}), /Specify rarity/);
  assert.deepEqual(mod({ rarity: 'epic' }).totals, { basic_mod_parts: 410, elite_mod_parts: 475 });
  const plan = mod({ rarity: 'epic', mechRarity: 'epic', balances: { basic_mod_parts: 400, elite_mod_parts: 100 } });
  assert.deepEqual(plan.totals, { basic_mod_parts: 349, elite_mod_parts: 404 });
  assert.deepEqual(plan.shortfalls, { basic_mod_parts: 0, elite_mod_parts: 304 });
  assert.deepEqual(mod({ rarity: 'epic', from: { level: 2 }, to: { level: 3 } }).totals,
    { basic_mod_parts: 280, elite_mod_parts: 0 });
});

test('finished plans have no steps and reversed ranges are rejected', () => {
  assert.deepEqual(pilot({ from: { star: 6, level: 7 } }).steps, []);
  assert.throws(() => mod({ rarity: 'epic', from: { level: 4 }, to: { level: 3 } }), /Target must be/);
});

test('import rejects gaps instead of treating missing upgrades as free', () => {
  assert.throws(() => buildCatalog('mod', mods.items, []), /Missing or invalid mod cost/);
});

test('CLI exports a printable plan with the adjusted shortfall', () => {
  const folder = mkdtempSync(join(tmpdir(), 'upgrade-plan-'));
  try {
    const file = join(folder, 'plan.html');
    execFileSync(process.execPath, [join(__dirname, 'plan-upgrade.cjs'), 'mod', 'Perimeter ML', '1',
      '--rarity', 'epic', '--mech-rarity', 'epic', '--elite-parts', '100', '--export', file]);
    const html = readFileSync(file, 'utf8');
    assert.match(html, /<td>Elite Mod Parts<\/td><td>404<\/td><td>100<\/td><td>304<\/td>/);
    assert.match(html, /Upgrade steps \(Legendary mech base costs\)/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
