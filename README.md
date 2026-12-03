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

## Master catalog

[dataset/master_list.json](dataset/master_list.json) is the only generated catalog. Regenerate it with:

```powershell
node .\build-master-list.cjs
```

The master catalog preserves every field in [dataset/list.json](dataset/list.json). `weapon_type` uses the [community wiki's family classifications](https://mecharena.wiki.gg/wiki/Weapons); `null` means either a mech or an unverified weapon family. `upgrade_to_max` includes the first paid starting rank, the target (6★ L7), base resource totals, and per-step costs and running totals. Leading all-zero rows are omitted. Purchase costs and resource balances are not included in the upgrade totals.

Schedules come from the [live calculator data](https://mecharena.infohubhq.in/mech_upgrade_costs.json) and use the stored energy, as the calculator does. In particular, Dreadshot 10 retains its original `energy: 8` and uses the energy-8 schedule.
