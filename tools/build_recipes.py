#!/usr/bin/env python3
"""
Turns TheBrewingProject recipe .yml files into recipes.js for the website.

Usage:  python tools/build_recipes.py path/to/recipes  recipes.js
Needs:  pip install pyyaml
"""
import re, sys, json
from pathlib import Path
import yaml

src = Path(sys.argv[1] if len(sys.argv) > 1 else "recipes")
out = Path(sys.argv[2] if len(sys.argv) > 2 else "recipes.js")

# folder/file -> (category id, sub id, sub label)
CATS = {
    "beers":   ("Beers", ["ale", "beer", "stout"]),
    "cider":   ("Cider", []),
    "cocktail": ("Cocktails", []),
    "liquor":  ("Liquor", ["absinthe", "aperitifs", "brandy", "gin", "liquor", "rum", "vodka", "whiskey"]),
    "mead":    ("Mead", []),
    "wine":    ("Wine", []),
    "non_alcoholic": ("Non-alcoholic", ["coffee", "juice", "tea", "non_alcoholic"]),
}
SUB_LABELS = {
    "ale": "Ale", "beer": "Beer", "stout": "Stout",
    "absinthe": "Absinthe", "aperitifs": "Apéritif", "brandy": "Brandy", "gin": "Gin",
    "liquor": "Other liquor", "rum": "Rum", "vodka": "Vodka", "whiskey": "Whiskey",
    "coffee": "Coffee", "juice": "Juice", "tea": "Tea", "non_alcoholic": "Other",
}
NAMED_COLORS = {
    "black": "1a1a1a", "green": "3fae3f", "lime": "9be83a", "orange": "ff9a1f",
    "bright_red": "ff3b3b", "dark_red": "8b1a1a", "white": "f4f4f4", "red": "d22b2b",
}

def strip_tags(s):
    return re.sub(r"<[^>]*>", "", str(s)).strip()

def get(d, key, default=None):
    """Handles both nested (potion-attributes: color:) and flat (potion-attributes.color:) keys."""
    if "." in key:
        a, b = key.split(".", 1)
        if isinstance(d.get(a), dict) and b in d[a]:
            return d[a][b]
    return d.get(key, default)

def color(c):
    """Returns (hex, named). `named` is the colour name when the yml used a word instead of a hex code."""
    c = str(c or "ffb84d").split("/")[-1].strip().lstrip("#")
    if c.lower() in NAMED_COLORS: return NAMED_COLORS[c.lower()], c.upper()
    return (c.lower() if re.fullmatch(r"[0-9a-fA-F]{6}", c) else "ffb84d"), None

def ingredient(raw):
    raw = str(raw).strip()
    count = 1
    if "/" in raw:
        raw, n = raw.rsplit("/", 1)
        try: count = int(n)
        except ValueError: pass
    tag = raw.startswith("#")
    raw = raw.lstrip("#")
    brewery = raw.startswith("brewery:")
    key = raw.split(":", 1)[-1].lower()
    return {"key": key, "label": key.replace("_", " ").title(),
            "count": count, "brewery": brewery, "any": tag}

def stars(s):
    m = re.match(r"^(\+*)(.*)$", str(s))
    return len(m.group(1)), m.group(2)

def effect(raw):
    n, body = stars(raw)
    parts = body.split("/")
    return {"stars": n, "name": parts[0].replace("_", " ").title(), "values": parts[1:]}

def step(s):
    t = s.get("type")
    d = {"type": t}
    if t == "cook":
        d.update(cauldron=s.get("cauldron-type", "water"), time=s.get("cook-time"),
                 ingredients=[ingredient(i) for i in s.get("ingredients", [])])
    elif t == "mix":
        d.update(cauldron=s.get("cauldron-type", "brew"), time=s.get("mix-time"),
                 ingredients=[ingredient(i) for i in s.get("ingredients", [])])
    elif t == "distill":
        d.update(runs=s.get("runs"))
    elif t == "age":
        d.update(years=s.get("age-years"), barrel=str(s.get("barrel-type", "any")))
    return d

recipes = []
for cat, (cat_label, subs) in CATS.items():
    files = [(sub, src / "alcoholic" / "beers" / f"{sub}.yml") for sub in subs] if cat == "beers" else \
            [(sub, src / ("non_alcoholic" if cat == "non_alcoholic" else "alcoholic") / ("liquor" if cat == "liquor" else "") / f"{sub}.yml") for sub in subs] if subs else \
            [(cat, src / "alcoholic" / f"{cat}.yml")]
    for sub, path in files:
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        for rid, r in (data.get("recipes") or {}).items():
            names = [strip_tags(n) for n in str(get(r, "potion-attributes.name", rid)).split("/")]
            lore = [str(l) for l in (get(r, "potion-attributes.lore", []) or [])]
            best = [l for l in lore if l.startswith("+++")] or lore
            flavor = " ".join(strip_tags(l.lstrip("+")) for l in best)
            alc = (r.get("modifiers") or {}).get("alcohol")
            hexcol, named = color(get(r, "potion-attributes.color"))
            recipes.append({
                "id": rid,
                "cat": cat, "catLabel": cat_label,
                "sub": sub, "subLabel": SUB_LABELS.get(sub, cat_label),
                "name": names[1] if len(names) == 3 else names[0],
                "tiers": names if len(names) == 3 else [],
                "difficulty": r.get("brew-difficulty", 1),
                "color": hexcol, "colorName": named,
                "flavor": flavor,
                "effects": [effect(e) for e in r.get("effects", [])],
                "alcohol": str(alc) if alc is not None else None,
                "steps": [step(s) for s in r.get("steps", [])],
            })

cats = [{"id": c, "label": l, "subs": [{"id": s, "label": SUB_LABELS[s]} for s in subs]} for c, (l, subs) in CATS.items()]
out.write_text("// Generated by tools/build_recipes.py - edit the .yml files and re-run, don't edit by hand!\n"
               f"const CATEGORIES = {json.dumps(cats, ensure_ascii=False, indent=1)};\n"
               f"const RECIPES = {json.dumps(recipes, ensure_ascii=False, indent=1)};\n", encoding="utf-8")
print(f"Wrote {len(recipes)} recipes to {out}")
