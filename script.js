/* Brewing Recipes - plain JS, no libraries. Data comes from recipes.js */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const title = s => String(s).replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const plural = (n, w) => `${n} ${w}${Number(n) === 1 ? "" : "s"}`;
  const byId = Object.fromEntries(RECIPES.map(r => [r.id, r]));

  const state = { cat: "all", sub: "all", q: "" };

  /* ---------- wavy title ---------- */
  const wave = $(".wave");
  wave.innerHTML = (() => {
    let i = 0;
    return wave.textContent.split(" ").map(word =>
      `<span class="w" aria-hidden="true">${[...word].map(ch => `<span style="--i:${i++}">${esc(ch)}</span>`).join("")}</span>`
    ).join(" ");
  })();

  /* ---------- floating background bubbles ---------- */
  if (!reduceMotion) {
    const layer = $("#bgBubbles");
    const spawn = () => {
      if (document.hidden) return;
      const b = document.createElement("span");
      const size = 8 * (1 + Math.floor(Math.random() * 4));
      b.className = "bubble";
      b.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;--sway:${(Math.random() * 60 - 30).toFixed(0)}px;animation-duration:${9 + Math.random() * 9}s`;
      layer.appendChild(b);
      b.addEventListener("animationend", () => b.remove());
    };
    for (let i = 0; i < 8; i++) setTimeout(spawn, i * 250);
    setInterval(spawn, 900);

    // click anywhere = little pop of bubbles
    document.addEventListener("pointerdown", e => {
      for (let i = 0; i < 6; i++) {
        const p = document.createElement("span");
        const s = 6 + Math.random() * 12;
        p.className = "pop-bubble";
        p.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${s}px;height:${s}px;--dx:${(Math.random() * 90 - 45).toFixed(0)}px;--dy:${(-20 - Math.random() * 60).toFixed(0)}px`;
        document.body.appendChild(p);
        p.addEventListener("animationend", () => p.remove());
      }
    });
  }

  /* ---------- tabs + sub chips ---------- */
  const tabsEl = $("#tabs"), pill = $("#tabPill"), subsWrap = $("#subsWrap"), subsEl = $("#subs");
  const tabList = [{ id: "all", label: "All drinks" }, ...CATEGORIES];
  tabList.forEach(t => {
    const b = document.createElement("button");
    b.className = "tab"; b.type = "button"; b.role = "tab"; b.dataset.id = t.id; b.textContent = t.label;
    b.addEventListener("click", () => { state.cat = t.id; state.sub = "all"; update(); });
    tabsEl.appendChild(b);
  });

  function movePill() {
    const active = $(`.tab[data-id="${state.cat}"]`);
    pill.style.width = active.offsetWidth + "px";
    pill.style.height = active.offsetHeight + "px";
    pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
  }
  addEventListener("resize", movePill);
  if (document.fonts) document.fonts.ready.then(movePill);

  function renderSubs() {
    const cat = CATEGORIES.find(c => c.id === state.cat);
    const subs = cat ? cat.subs : [];
    subsWrap.classList.toggle("open", subs.length > 0);
    if (!subs.length) return;
    const all = [{ id: "all", label: `All ${cat.label.toLowerCase()}` }, ...subs];
    subsEl.innerHTML = all.map((s, i) =>
      `<button class="chip" type="button" style="--i:${i}" data-sub="${s.id}" aria-pressed="${state.sub === s.id}">${esc(s.label)}</button>`).join("");
  }
  subsEl.addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    state.sub = b.dataset.sub;
    $$(".chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.sub === state.sub));
    renderGrid();
  });
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  $("#search").addEventListener("input", e => { state.q = e.target.value.trim().toLowerCase(); renderGrid(); });

  /* ---------- card pieces ---------- */
  // Real Minecraft textures: assets/bottle.png + assets/overlay.png (the overlay is tinted with the brew's hex color)
  // One SVG filter per colour does the same multiply-tint the game does. Filters live in a hidden <svg>.
  const DEFAULT_COLOR = "ffb84d";
  const MC = "assets/mc/";
  const filterSvg = document.createElement("div");
  filterSvg.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${
    [...new Set([...RECIPES.map(r => r.color), DEFAULT_COLOR])].map(c => `
    <filter id="tint-${c}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feFlood flood-color="#${c}" result="c"/>
      <feBlend in="SourceGraphic" in2="c" mode="multiply" result="m"/>
      <feComposite in="m" in2="SourceGraphic" operator="in"/>
    </filter>`).join("")}</defs></svg>`;
  document.body.appendChild(filterSvg.firstChild);

  const bottle = color => `
    <span class="bottle" aria-hidden="true">
      <img src="${MC}item/potion.png" alt="" width="16" height="16">
      <svg class="liq" viewBox="0 0 16 16"><image href="${MC}item/potion_overlay.png" width="16" height="16" filter="url(#tint-${color})"/></svg>
    </span>`;

  const drops = n => `<div class="diff" title="Difficulty ${n} out of 10"><span class="lbl">Difficulty</span>${
    Array.from({ length: 10 }, (_, i) => `<span class="drop ${i < n ? "on" : ""}" style="--d:${i}"></span>`).join("")}</div>`;

  const slotOf = (inner, n) => `<span class="islot">${inner}<span class="n">${n}</span></span>`;
  function ingredientChip(i) {
    const n = i.count > 1 ? i.count : "";
    if (i.brewery) {
      const rec = byId[i.key];
      const pot = slotOf(bottle(rec ? rec.color : DEFAULT_COLOR), n);
      const group = CATEGORIES.flatMap(c => c.subs.map(s => ({ cat: c.id, sub: s.id, label: s.label }))).find(s => s.sub === i.key);
      if (i.any && group) return `<button class="ing" type="button" data-group="${group.cat}/${group.sub}" title="See all ${esc(group.label)}">${pot}<span class="nm">Any ${esc(group.label)}</span></button>`;
      if (rec) return `<button class="ing" type="button" data-jump="${rec.id}" title="Jump to this recipe">${pot}<span class="nm">${esc(i.any ? "Any " + rec.name : rec.name)}</span></button>`;
      return `<span class="ing" title="Brewed with the plugin">${pot}<span class="nm">${esc(i.any ? "Any " : "")}${esc(i.label)}</span></span>`;
    }
    const src = ICONS[i.key] || `${MC}item/glass_bottle.png`;
    return `<span class="ing">${slotOf(`<img src="${src}" alt="" width="16" height="16">`, n)}<span class="nm">${esc(i.label)}</span></span>`;
  }

  const icon = p => `<img src="${MC}${p}.png" alt="" width="16" height="16">`;
  const planks = w => (w === "any" || !w) ? "block/barrel_side" : w === "copper" ? "block/copper_block" : `block/${w}_planks`;
  const STEP = {
    cook:    s => ({ ico: icon("item/cauldron"), t: "Cook",    meta: `${s.time ? plural(s.time, "minute") : "Until done"} in a ${s.cauldron || "water"} cauldron` }),
    mix:     s => ({ ico: icon("item/stick"), t: "Mix",     meta: `${s.time ? plural(s.time, "minute") : "A moment"} in a ${s.cauldron || "brew"} cauldron` }),
    distill: s => ({ ico: icon("item/brewing_stand"), t: "Distill", meta: `Run it through the distillery ${plural(s.runs || 1, "time")}` }),
    age:     s => ({ ico: icon(planks(s.barrel)), t: "Age",     meta: `${plural(s.years || 1, "game day")} (about ${(s.years || 1) * 20} min) in ${s.barrel === "any" ? "any barrel" : "a " + title(s.barrel) + " barrel"}` }),
  };
  const stepHTML = s => {
    const d = (STEP[s.type] || (() => ({ ico: icon("item/glass_bottle"), t: title(s.type), meta: "" })))(s);
    const ings = s.ingredients && s.ingredients.length ? `<div class="ings">${s.ingredients.map(ingredientChip).join("")}</div>` : "";
    return `<li class="step"><span class="dot" aria-hidden="true">${d.ico}</span><div><b>${d.t}</b><small>${d.meta}</small>${ings}</div></li>`;
  };

  function detailsHTML(r) {
    const parts = [];
    if (r.flavor) parts.push(`<h3>Flavor text</h3><p class="flavor">“${esc(r.flavor)}”</p>`);
    if (r.tiers.length) parts.push(`<h3>Quality names</h3><ul class="tiers">${r.tiers.map((n, i) => `<li><span class="st">${"★".repeat(i + 1)}</span>${esc(n)}</li>`).join("")}</ul>`);
    if (r.effects.length) parts.push(`<h3>Effects</h3><div class="eff">${r.effects.map(e => {
      const v = e.values.length === 2 ? `lvl ${e.values[0]} · ${e.values[1]}` : e.values.join(" ");
      const slug = e.name.toLowerCase().replace(/'/g, "").replace(/\s+/g, "_");
      const file = EFFECT_ICONS.includes(slug) ? slug : slug === "dolphins_grace" ? "dolphins_grace" : null;
      const img = file ? `<img src="${MC}mob_effect/${file}.png" alt="" width="18" height="18">` : "";
      return `<span>${img}${e.stars ? `<i>${"★".repeat(e.stars)}</i> ` : ""}${esc(e.name)}${v ? ` <small>${esc(v)}</small>` : ""}</span>`;
    }).join("")}</div>`);
    parts.push(`<h3>Brew color</h3><p class="flavor"><span class="sw" style="background:#${r.color}"></span>${r.colorName ? `${esc(r.colorName)} <small>(plugin color name, shown as approx. #${r.color})</small>` : "#" + r.color}</p>`);
    if (r.alcohol) parts.push(`<h3>Alcohol</h3><p class="flavor">${esc(r.alcohol.replace(/\//g, " / "))}</p>`);
    return parts.join("") || `<p class="flavor">No extra info for this one.</p>`;
  }

  function cardHTML(r, i) {
    return `
    <article class="card" id="r-${r.id}" data-id="${r.id}" style="--c:#${r.color};--i:${Math.min(i, 14)}">
      <div class="head">
        <span class="slot">${bottle(r.color)}</span>
        <div><h2>${esc(r.name)}</h2><span class="tag">${esc(r.sub === r.cat ? r.catLabel : r.subLabel)}</span></div>
      </div>
      ${drops(r.difficulty)}
      <ol class="steps">${r.steps.map(stepHTML).join("")}</ol>
      <div class="actions">
        <button class="btn brew" type="button" data-act="brew">Brew it</button>
        <button class="btn more" type="button" data-act="more" aria-expanded="false">Details</button>
      </div>
      <div class="details"><div><div class="pad">${detailsHTML(r)}</div></div></div>
    </article>`;
  }

  /* ---------- filtering + rendering ---------- */
  const grid = $("#grid"), empty = $("#empty"), count = $("#count");
  function matches(r) {
    if (state.cat !== "all" && r.cat !== state.cat) return false;
    if (state.sub !== "all" && r.sub !== state.sub) return false;
    if (!state.q) return true;
    const hay = [r.name, r.subLabel, r.catLabel, ...r.tiers, ...r.effects.map(e => e.name),
      ...r.steps.flatMap(s => (s.ingredients || []).map(i => i.label))].join(" ").toLowerCase();
    return state.q.split(/\s+/).every(w => hay.includes(w));
  }
  function renderGrid() {
    const list = RECIPES.filter(matches);
    grid.innerHTML = list.map(cardHTML).join("");
    empty.hidden = list.length > 0;
    count.textContent = `${list.length} ${list.length === 1 ? "recipe" : "recipes"}`;
  }
  function update() {
    $$(".tab").forEach(t => t.setAttribute("aria-selected", t.dataset.id === state.cat));
    movePill(); renderSubs(); renderGrid();
  }

  /* ---------- card actions (one listener for all cards) ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, reduceMotion ? 0 : ms));

  async function brew(card, btn) {
    btn.disabled = true; btn.textContent = "Brewing…";
    const steps = $$(".step", card);
    card.classList.remove("brewing"); void card.offsetWidth; card.classList.add("brewing");
    const list = $(".steps", card);
    list.style.setProperty("--prog", "0%");
    for (let i = 0; i < steps.length; i++) {
      steps.forEach(s => s.classList.remove("active"));
      steps[i].classList.add("active");
      list.style.setProperty("--prog", ((i + 1) / steps.length * 100) + "%");
      await sleep(900);
    }
    steps.forEach(s => s.classList.remove("active"));
    btn.textContent = "Done! Brew again?"; btn.disabled = false;
    setTimeout(() => card.classList.remove("brewing"), 100);
    setTimeout(() => list.style.setProperty("--prog", "0%"), 1500);
  }

  function jumpTo(id) {
    let card = $("#r-" + id);
    if (!card) { state.cat = "all"; state.sub = "all"; state.q = ""; $("#search").value = ""; update(); card = $("#r-" + id); }
    if (!card) return;
    card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
  }

  grid.addEventListener("click", e => {
    const card = e.target.closest(".card"); if (!card) return;
    const act = e.target.closest("[data-act]"), jump = e.target.closest("[data-jump]"), grp = e.target.closest("[data-group]");
    if (jump) return jumpTo(jump.dataset.jump);
    if (grp) {
      [state.cat, state.sub] = grp.dataset.group.split("/"); state.q = ""; $("#search").value = "";
      update(); return $("#tabs").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
    if (!act) return;
    if (act.dataset.act === "brew") brew(card, act);
    if (act.dataset.act === "more") {
      const det = $(".details", card), open = det.classList.toggle("open");
      act.setAttribute("aria-expanded", open); act.textContent = open ? "Hide details" : "Details";
      $(".pad", card).classList.toggle("open-anim", open);
    }
  });

  update();
})();
