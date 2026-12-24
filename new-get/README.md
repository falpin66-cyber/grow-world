# New Get

This folder controls the optional developer/admin item-grant command.
- Edit `config.json` through GitHub and commit changes.
- In-game use `/newget reload` to fetch the latest repository config.
- `/newget add <nativeItemId> <amount>` explicitly grants a selected native item to the local prototype inventory.
- Admin-only by default; grant amount is bounded by `maxGrantAmount`.
- Importing items.dat or using `/find` never adds blocks to inventory automatically.
- The browser never writes to GitHub and must never contain a GitHub access token.
