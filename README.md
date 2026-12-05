# Brewing Recipes

A small, animated recipe guide for [The Brewing Project](https://modrinth.com/plugin/thebrewingproject).
Plain HTML / CSS / JS. No build step, no libraries.

## Put it online (GitHub Pages)
1. Push these files to a GitHub repo.
2. Repo **Settings → Pages → Deploy from a branch → `main` / root**.
3. Your site appears at `https://<you>.github.io/<repo>/`.

To test locally on Windows, double-click `start.bat` (it just opens `index.html` in your browser). Nothing else needs installing.

## Updating recipes
`recipes.js` is generated from the plugin's `.yml` files. After changing them:

```bash
pip install pyyaml
python tools/build_recipes.py path/to/recipes recipes.js
```

## Files
- `index.html` page structure
- `style.css` look + animations (respects "reduce motion")
- `script.js` filtering, search, Brew it animation
- `start.bat` opens the site locally for testing
- `assets/mc/` real Minecraft 26.3 textures (items, blocks, GUI, effects); `assets/icons.js` maps ingredients to icons
- `tools/build_assets.py` re-copies textures from a vanilla asset dump (github.com/InventivetalentDev/minecraft-assets, branch 26.3)
- `recipes.js` generated recipe data
- `tools/build_recipes.py` yml → recipes.js
