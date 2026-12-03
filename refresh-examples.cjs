const { chromium } = require('playwright-core');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');

const origin = 'https://mecharena.infohubhq.in';

async function main() {
  const executablePath = process.env.CHROMIUM_EXECUTABLE;
  const browser = executablePath ? await chromium.launch({ executablePath }) :
    await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const main = page.getByRole('main');
    const open = async (path, search) => {
      const response = await page.goto(`${origin}/${path}`, { waitUntil: 'domcontentloaded' });
      if (!response?.ok()) throw new Error(`Could not open /${path}: HTTP ${response?.status() ?? 'unknown'}.`);
      const input = main.getByRole('textbox', { name: search });
      await input.waitFor();
      return input;
    };
    const save = async name => {
      const folder = join(__dirname, 'examples', name);
      await mkdir(folder, { recursive: true });
      await page.screenshot({ path: join(folder, 'snapshot.png'), fullPage: true, animations: 'disabled' });
      console.log(`Saved ${name} snapshot.`);
    };

    await open('', 'Search items');
    await save('empty');
    const mech = await open('', 'Search items');
    await mech.fill('Volti');
    await main.getByText('Volti', { exact: true }).click();
    await main.getByRole('radiogroup', { name: 'Current Star Level' }).getByRole('radio', { name: '4 stars' }).click();
    await main.getByRole('radiogroup', { name: 'Current Level' }).getByRole('radio', { name: 'Level 7' }).click();
    await main.getByRole('checkbox', { name: 'Upgrade to Max' }).check();
    await main.getByRole('checkbox', { name: 'My Resources' }).check();
    for (const [label, value] of [['My A-Coins', '5311'], ['My Blueprints', '17']]) {
      await main.locator('label').filter({ hasText: label }).locator('..').locator('input').fill(value);
    }
    await main.getByRole('button', { name: 'Calculate Upgrade Cost' }).click();
    await main.getByRole('heading', { name: 'Total Upgrade Cost', exact: true }).waitFor();
    await save('calc-volti');

    const pilot = await open('pilot-upgrade-calculator/', 'Search pilots');
    await pilot.fill('Archangel');
    await main.getByRole('button', { name: /Archangel/ }).click();
    await main.getByRole('button', { name: 'Calculate Upgrade Cost' }).click();
    await main.getByRole('heading', { name: 'Total Upgrade Cost', exact: true }).waitFor();
    await save('pilot-upgrade-calculator');

    const mod = await open('mod-calculator/', 'Search mods');
    await mod.fill('Perimeter ML');
    await main.getByRole('button', { name: /Perimeter ML.*epic/i }).click();
    await main.getByRole('button', { name: 'Calculate Mod Cost' }).click();
    await main.getByRole('heading', { name: 'Total Mod Parts Needed', exact: true }).waitFor();
    await save('mod-calculator');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
