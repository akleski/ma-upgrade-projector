# Mech Arena upgrade calculator script

Requires Node.js 22+, npm, an installed copy of Chrome or Microsoft Edge, and access to the [live calculator](https://mecharena.infohubhq.in/). No Python or separate Chromium download is needed.

Install dependencies once:

```powershell
npm.cmd ci
```

Run the example from the repository root:

```powershell
node .\calculate.cjs "Overdriver 16" 6 3 2497 62 --detailed
```

Arguments are the site's exact item name, current star rank, current level, available A-Coins, and available blueprints. Pass `0` for resources you don't have. The script selects **Upgrade to Max**. Omit `--detailed` for just the totals and resource analysis; include it for the per-level table as well. Output is Markdown; redirect it to a file with `> results.md` if needed.

Chrome is tried first, then Edge. To use a specific Chromium executable, set `CHROMIUM_EXECUTABLE` to its full path before running the script.

## Pilot and mod planners

These standalone commands use local catalogs and need neither a browser nor network access. By default, they print a Markdown plan up to the maximum level. Pass available resources to see what you still need; omitted balances count as zero.

```powershell
node .\plan-upgrade.cjs pilot Archangel 1 7 --to-stars 2 --to-level 1 --marks 40
node .\plan-upgrade.cjs mod "Perimeter ML" 2 --to-level 5 --rarity epic --mech-rarity rare --basic-parts 100 --elite-parts 25 --export .\mod-plan.html
```

Pilot plans list A-Coins, Pilot Marks, and XP. XP is shown separately because the site treats it as an alternative to spending A-Coins. For mods, use `--rarity` to distinguish variants with the same name. `--mech-rarity` adjusts totals and shortfalls for the host mech (defaults to legendary); the breakdown uses the site's legendary base costs. Plans exclude purchase costs.

Use `--export` with a new `.md` or `.html` file. Open the HTML and use your browser's Print or Save as PDF. Existing files are not overwritten.

## My Player Stats in VS Code Chat

Open this repository in VS Code. In Copilot Chat, attach a screenshot of your Mech Arena profile card and run `/mech-arena-stats`. You can also ask Chat to analyze your Mech Arena stats and let it pick up the [skill](.agents/skills/mech-arena-stats/SKILL.md).

Chat shows the extracted counts and saves dated snapshots for one player in `.mech-arena-stats/profile-history.json`, a Git-ignored file in this workspace. It stores stats and the screenshot upload date, not the image. Reply with corrections to update a saved snapshot, or ask for progress without attaching another screenshot. Delete the JSON file to reset history.

Once two comparable snapshots record additional battles, Chat reports the changes and projects cumulative stats after 100 more battles at the latest measured win and kill rates. This is an estimate, not a date prediction. No extension, leaderboard, or stats website is needed.

For offline use, select a locally hosted vision model **before** attaching the screenshot. The skill uses the current chat model; a cloud model such as `azure/OAI-Azure/gpt-6.2-sol` is not offline, even when selected in VS Code.

The replacement composite score is **win rate in percentage points + 100 × kills per battle** (e.g. 60% and 2.5 kills per battle score 310). It appears only from **2,000 battles** onward.

## Catalogs

| Catalog | Regenerate |
| --- | --- |
| [dataset/mechs-and-weapons.json](dataset/mechs-and-weapons.json) (formerly `master_list.json`) | `node .\build-mechs-and-weapons.cjs` |
| [dataset/pilots.json](dataset/pilots.json) and [dataset/mods.json](dataset/mods.json) | `node .\build-pilot-mod-data.cjs` |

The mech and weapon catalog preserves every field in [dataset/list.json](dataset/list.json). `weapon_type` uses the [community wiki's family classifications](https://mecharena.wiki.gg/wiki/Weapons); `null` means either a mech or an unverified weapon family. `upgrade_to_max` includes the first paid starting rank, the target (6★ L7), base resource totals, and per-step costs and running totals. Leading all-zero rows are omitted. Purchase costs and resource balances are not included in the upgrade totals.

Mech and weapon schedules come from the [live calculator data](https://mecharena.infohubhq.in/mech_upgrade_costs.json) and use the stored energy, as the calculator does. In particular, Dreadshot 10 retains its original `energy: 8` and uses the energy-8 schedule. The pilot and mod importer fetches the site's [pilot list](https://mecharena.infohubhq.in/pilot_list.json), [pilot costs](https://mecharena.infohubhq.in/pilot_upgrade_costs.json), [mod list](https://mecharena.infohubhq.in/mod_list.json), and [mod costs](https://mecharena.infohubhq.in/mod_cost.json).

## Live calculator snapshots

```powershell
node .\refresh-examples.cjs
```

This captures fresh local PNGs in `examples\empty`, `examples\calc-volti`, `examples\pilot-upgrade-calculator`, and `examples\mod-calculator`. They show the empty calculator, the existing Volti scenario, an Archangel plan, and an epic Perimeter ML plan. Screenshots are gitignored; the refresh command leaves older saved HTML untouched.

Run the planner tests with `npm.cmd test`.
