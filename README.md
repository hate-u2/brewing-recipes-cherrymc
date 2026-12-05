# Brewing Recipes

A small, animated recipe guide for [The Brewing Project](https://modrinth.com/plugin/thebrewingproject).
Plain HTML / CSS / JS. No build step, no libraries.

## Put it online (GitHub Pages)
1. Push these files to a GitHub repo.
2. Repo **Settings → Pages → Deploy from a branch → `main` / root**.
3. Your site appears at `https://<you>.github.io/<repo>/`.

You can also just double-click `index.html` to view it locally.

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
- `recipes.js` generated recipe data
- `tools/build_recipes.py` yml → recipes.js
