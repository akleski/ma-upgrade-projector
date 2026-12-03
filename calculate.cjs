const { chromium } = require('playwright-core');

const url = new URL('https://mecharena.infohubhq.in/');
const usage = 'Usage: node calculate.cjs "Item name" <stars> <level> <a-coins> <blueprints> [--detailed]';

function integer(value, name, min, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  if (!/^\d+$/.test(value ?? '') || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return String(number);
}

async function launchBrowser() {
  const executablePath = process.env.CHROMIUM_EXECUTABLE;
  if (executablePath) return chromium.launch({ executablePath, headless: true });

  const failures = [];
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      failures.push(`${channel}: ${error.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Could not start Chrome or Edge. Install one or set CHROMIUM_EXECUTABLE.\n${failures.join('\n')}`);
}

function markdownRow(cells) {
  return `| ${cells.map(cell => cell.replaceAll('|', '\\|').replace(/\s+/g, ' ').trim()).join(' | ')} |`;
}

async function run(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    return;
  }
  const [name, rawStars, rawLevel, rawCoins, rawBlueprints, mode] = args;
  const item = name?.trim();
  const detailed = mode === '--detailed';
  if (!item || args.length < 5 || args.length > 6 || (args.length === 6 && !detailed)) {
    throw new Error(usage);
  }
  const stars = integer(rawStars, 'Stars', 1, 6);
  const level = integer(rawLevel, 'Level', 1, 7);
  const coins = integer(rawCoins, 'A-Coins', 0);
  const blueprints = integer(rawBlueprints, 'Blueprints', 0);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15_000);
    page.setDefaultNavigationTimeout(30_000);
    await page.route('**/*', route => new URL(route.request().url()).origin === url.origin
      ? route.continue() : route.abort());
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    if (!response?.ok()) throw new Error(`Calculator request failed (HTTP ${response?.status() ?? 'unknown'}).`);

    await page.getByRole('textbox', { name: 'Search items' }).fill(item);
    const match = page.getByText(item, { exact: true });
    try {
      await match.click();
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
      throw new Error(`Could not select "${item}". Use the exact name shown in the calculator.`);
    }
    const star = page.getByRole('radiogroup', { name: 'Current Star Level' })
      .getByRole('radio', { name: stars === '1' ? '1 star' : `${stars} stars`, exact: true });
    if (await star.isDisabled()) throw new Error(`${stars}★ is not available for ${item}.`);
    await star.click();
    const currentLevel = page.getByRole('radiogroup', { name: 'Current Level' })
      .getByRole('radio', { name: `Level ${level}`, exact: true });
    await currentLevel.click();
    await page.getByRole('checkbox', { name: 'Upgrade to Max' }).check();
    await page.getByRole('checkbox', { name: 'My Resources' }).check();
    for (const [label, value] of [['My A-Coins', coins], ['My Blueprints', blueprints]]) {
      const input = page.locator('label').filter({ hasText: label }).locator('..').locator('input');
      await input.fill(value);
      if (await input.inputValue() !== value) throw new Error(`The calculator did not accept ${label}: ${value}.`);
    }
    if (!await star.isChecked() || !await currentLevel.isChecked()) {
      throw new Error('The calculator did not retain the requested star rank and level.');
    }
    await page.getByRole('button', { name: 'Calculate Upgrade Cost' }).click();
    const main = page.getByRole('main');
    const total = main.getByRole('heading', { name: 'Total Upgrade Cost', exact: true, level: 3 });
    await total.waitFor();
    const details = main.getByRole('button', { name: 'Show Detailed Breakdown', exact: true });
    await details.waitFor();
    const summary = (await main.innerText()).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const first = summary.indexOf('Total Upgrade Cost');
    const last = summary.indexOf('Show Detailed Breakdown', first + 1);
    if (first < 0 || last < 0) throw new Error('Could not read the calculator summary.');
    const output = summary.slice(first, last).filter(line => line !== 'Get Weekly Earning Details')
      .map(line => ['Total Upgrade Cost', 'Resource Analysis'].includes(line) ? `### ${line}` : line);

    if (detailed) {
      await details.click();
      const table = main.getByRole('table');
      await table.waitFor();
      const rows = await table.getByRole('row').evaluateAll(elements => elements.map(row =>
        Array.from(row.cells, cell => cell.innerText)));
      const [header, ...steps] = rows;
      if (!header?.length) throw new Error('The calculator did not return a breakdown header.');
      const footer = main.getByRole('heading', { name: 'Total Upgrade Cost', exact: true, level: 4 });
      const footerText = await footer.locator('..').innerText();
      output.push('', '### Detailed breakdown', '', markdownRow(header),
        markdownRow(header.map(() => '---')), ...steps.map(markdownRow), '',
        footerText.replace('Total Upgrade Cost', '#### Total Upgrade Cost'));
    }
    console.log(output.join('\n'));
  } finally {
    await browser.close();
  }
}

run(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
