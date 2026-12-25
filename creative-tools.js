// Temporary views use their own object URLs and leave the workspace form in place.
function artPanel(title, wide = false) {
  const dialog = document.createElement("dialog");
  dialog.className = "agentDrawer artTools" + (wide ? " wideTools" : "");
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<header><h2>${enc(title)}</h2><button type="button">Close</button></header><div class="toolBody"></div>`;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.urls = [];
  dialog.addEventListener("input", (e) => e.stopPropagation());
  dialog.onclose = () => {
    dialog.urls.forEach((url) => URL.revokeObjectURL(url));
    dialog.remove();
  };
  $("view").append(dialog);
  dialog.showModal();
  return dialog;
}
function fillTool(d, html) {
  d.urls.forEach((url) => URL.revokeObjectURL(url));
  d.urls = [];
  const root = d.querySelector(".toolBody");
  root.innerHTML = html;
  showMedia(root, d.urls);
}
function visualMedia(trigger, key) {
  const target = trigger.form.elements[key],
    d = artPanel(key === "logo" ? "Choose a logo" : "Choose media", true);
  d.classList.add("uploadSheet");
  const assets = artStore().media.filter((m) => key !== "logo" || !m.video);
  fillTool(
    d,
    `<label>Find media<input type="search" placeholder="File name"></label>
 <div class="mediaChoices">${assets.map((m) => `<div data-file="${enc(m.name)}">${mediaNode(m.id)}<button aria-pressed="${target.value === m.id}" data-pick="${m.id}" disabled>${enc(m.name)}</button></div>`).join("")}</div>
 <p class="noMatch" hidden>No files match. Try a shorter name.</p>
 ${key === "logo" ? '<button class="link" data-pick="">Use business name only</button>' : ""}${!assets.length ? "<p>No files available. Close this picker to upload a file.</p>" : ""}`,
  );
  d.querySelector("input").oninput = (e) => {
    const cards = [...d.querySelectorAll("[data-file]")];
    cards.forEach(
      (c) =>
        (c.hidden = !c.dataset.file
          .toLowerCase()
          .includes(e.target.value.trim().toLowerCase())),
    );
    d.querySelector(".noMatch").hidden = cards.some((c) => !c.hidden);
  };
  d.querySelectorAll(".mediaChoices img").forEach(
    (img) =>
      (img.onclick = () => img.parentElement.querySelector("button").click()),
  );
  d.querySelectorAll("[data-pick]").forEach(
    (b) =>
      (b.onclick = () => {
        target.value = b.dataset.pick;
        d.close();
        target.dispatchEvent(new Event("input", { bubbles: true }));
        target.dispatchEvent(new Event("change", { bubbles: true }));
      }),
  );
}
async function discoverBrand(trigger) {
  const form = trigger.form,
    fields = form.elements,
    store = artStore(),
    d = artPanel("Discover my brand");
  const image =
    store.media.find((m) => m.id === fields.logo.value) ||
    store.media.find((m) => !m.video && /logo|brand|mark/i.test(m.name)) ||
    store.media.find((m) => !m.video);
  const defaults = {
    name: business().name,
    tone:
      business().type === "Retail"
        ? "Bold"
        : business().type === "Dental clinic"
          ? "Professional"
          : "Friendly",
    language: ["English", "Hindi", "Bengali"].includes(data.lang)
      ? data.lang
      : "English",
  };
  let evidence = "Upload a logo for a colour suggestion.";
  fillTool(d, "<p>Checking your business profile and local images…</p>");
  if (image) {
    try {
      const bitmap = await createImageBitmap(await localMedia(image.id));
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, 32, 32);
      bitmap.close();
      const rgba = ctx.getImageData(0, 0, 32, 32).data,
        counts = [0, 0, 0, 0];
      for (let i = 0; i < rgba.length; i += 4) {
        const [r, g, b, a] = rgba.slice(i, i + 4);
        if (a < 100 || Math.max(r, g, b) - Math.min(r, g, b) < 28) continue;
        counts[g >= r && g >= b ? 1 : b >= r ? 0 : b > g ? 2 : 3]++;
      }
      defaults.logo = image.id;
      if (Math.max(...counts) > 0)
        defaults.palette = palettes[counts.indexOf(Math.max(...counts))];
      evidence =
        "Sampled " +
        image.name +
        (defaults.palette
          ? " for its strongest colour family."
          : ". No dominant colour detected.");
    } catch {
      evidence =
        "Could not read the image. Your existing logo and colours will stay in place.";
    }
  }
  if (!d.open) return;
  const labels = {
    name: "Business name",
    tone: "Tone",
    language: "Button language",
    logo: "Logo",
    palette: "Palette",
  };
  fillTool(
    d,
    `<p>Suggestions from your business profile, location language and local media.</p><small>${enc(evidence)}</small>
 ${Object.entries(defaults)
   .map(
     ([key, val]) =>
       `<label><input type="checkbox" value="${key}" checked> ${labels[key]} · ${enc(key === "logo" ? image.name : val)}</label>`,
   )
   .join("")}
 <div class="discoverySample"></div><button class="primary">Apply suggestions</button><p>Review the form and save when ready. Existing designs stay unchanged.</p>`,
  );
  const selected = () =>
    Object.fromEntries(
      [...d.querySelectorAll("input:checked")].map((el) => [
        el.value,
        defaults[el.value],
      ]),
    );
  function update() {
    const k = { ...Object.fromEntries(new FormData(form)), ...selected() };
    d.urls.forEach((url) => URL.revokeObjectURL(url));
    d.urls = [];
    const box = d.querySelector(".discoverySample");
    box.innerHTML = artPreview(makeArt("Your next offer", "", "Photo", 0, k));
    showMedia(box, d.urls);
  }
  d.onchange = update;
  update();
  d.querySelector(".primary").onclick = () => {
    for (const [key, value] of Object.entries(selected()))
      fields[key].value = value;
    d.close();
    fields.name.dispatchEvent(new Event("input", { bubbles: true }));
  };
}
function artChat() {
  const b = currentPlan().builder;
  const d = artPanel("Edit ad copy"),
    original = b.ads[b.active];
  let draft = structuredClone(original);
  const stack = [];
  fillTool(
    d,
    `<small>Simulated text edits only. Your uploaded file stays unchanged.</small>
 <div class="chatPreview"></div><div class="chatLog" role="log"></div>
 <div class="relLinks">${["Make it festive", "Shorten the caption", "Use a Bengali button", "Use a Hindi button"].map((t) => `<button>${t}</button>`).join("")}</div>
 <form><label>What would you like to change?<input required maxlength="170" placeholder="Set headline to Weekend offer"></label><button class="primary">Preview edit</button></form>
 <div class="relLinks"><button id="undoEdit" disabled>Undo</button><button class="primary" id="keepEdit" disabled>Use this copy</button></div>`,
  );
  const input = d.querySelector("input"),
    log = d.querySelector(".chatLog"),
    box = d.querySelector(".chatPreview");
  function paint() {
    d.urls.forEach((url) => URL.revokeObjectURL(url));
    d.urls = [];
    box.innerHTML = artPreview(draft);
    showMedia(box, d.urls);
    d.querySelector("#undoEdit").disabled = !stack.length;
    d.querySelector("#keepEdit").disabled = !differs(original, draft);
  }
  function ask(text) {
    text = text.trim();
    if (!text) return;
    const next = structuredClone(draft);
    const exact = text.match(
      /^(?:set |change )?(headline|caption|button|cta)(?: text)?(?: to |: *)(.+)$/i,
    );
    if (exact) {
      let key = exact[1].toLowerCase();
      if (key === "button") key = "cta";
      next[key] = exact[2].trim();
    } else {
      if (/festive|celebrat/i.test(text)) {
        next.caption =
          "Celebrate with us! " + next.headline + " · " + next.kit.name;
      }
      if (/short|concise/i.test(text)) next.caption = next.headline;

      const lang = ["Hindi", "Bengali", "English"].find((l) =>
        text.toLowerCase().includes(l.toLowerCase()),
      );
      if (lang) {
        next.kit.language = lang;
        next.cta = makeArt(
          next.headline,
          "",
          next.format,
          goals.indexOf(next.goal),
          next.kit,
        ).cta;
      }
    }
    const changes = [
      ["headline", "headline"],
      ["caption", "caption"],
      ["cta", "button"],
      ["kit", "language"],
    ]
      .filter(([k]) => differs(next[k], draft[k]))
      .map(([, v]) => v);
    const ok =
      changes.length &&
      next.headline.length <= 140 &&
      next.cta.length <= 140 &&
      next.caption.length <= 500;
    if (ok) {
      stack.push(draft);
      draft = next;
      paint();
    }
    log.insertAdjacentHTML(
      "beforeend",
      `<p><b>You</b> · ${enc(text)}</p><p>✦ ${ok ? "Updated " + changes.join(", ") + "." : "No change. Try “Set headline to …”, “Button: …”, a button language or a shorter phrase."}</p>`,
    );
    input.value = "";
    log.scrollTop = log.scrollHeight;
  }

  d.querySelector(".relLinks")
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => ask(b.textContent)));
  d.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    ask(input.value);
  };
  d.querySelector("#undoEdit").onclick = () => {
    draft = stack.pop();
    paint();
    log.insertAdjacentHTML("beforeend", "<p>Last change undone.</p>");
  };
  d.querySelector("#keepEdit").onclick = () => {
    if (!owner() || !differs(original, draft)) return;
    b.customised = true;
    b.ads[b.active] = draft;
    d.close();
    storeBuilder();
    render();
    window.scrollTo(0, 0);
  };
  paint();
}
function placements(a) {
  return `<div class="placements"><div class="relLinks">${["Feed", "Stories", "Reels"].map((name, i) => `<button type="button" aria-pressed="${!i}" onclick="setPlacement(this,'${name}')">${name}</button>`).join("")}</div>${uploadedPreview(a)}<small role="status">Feed · square crop preview</small></div>`;
}
function setPlacement(btn, name) {
  const box = btn.closest(".placements");
  box
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", b === btn));
  box.dataset.place = name;
  box.querySelector("[role=status]").textContent =
    name +
    (name === "Feed"
      ? " · square crop preview"
      : " · vertical crop preview. Check the edges and controls.");
}
function uploadedPreview(a) {
  if (!hasUpload(a))
    return "<p>Upload a photo or video to preview this ad.</p>";
  return `<div class="adFrame"><b>${enc(a.kit.name)}</b><div class="adWindow">${mediaNode(a.media)}</div><strong>${enc(a.headline)}</strong><span>${enc(a.cta)}</span><p>${enc(a.caption)}</p><small>${enc(a.kit.note)}</small></div>`;
}
function compareArt() {
  const p = currentPlan(),
    works = artStore().works,
    ids = campaignIds(p);
  if (ids.length < 2) return;
  const d = artPanel("Compare ads", true);
  const left = ids.at(-1);
  function draw(pair) {
    const options = pair
      .map(
        (id, n) =>
          `<label>Design ${n ? "B" : "A"}<select>${ids.map((i) => `<option value="${i}" ${i === id ? "selected" : ""} ${pair[1 - n] === i ? "disabled" : ""}>#${i + 1} · ${enc(works[i].headline)}</option>`).join("")}</select></label>`,
      )
      .join("");
    const columns = pair
      .map((id) => {
        const rows = [p].flatMap((p) => p.periods.filter((r) => r.art === id)),
          t = campaignTotals(rows);
        return `<div>${uploadedPreview(works[id])}<strong>${works[id].state}</strong>${rows.length ? item("Ad spend", money(t.spend)) + item("Verified", t.wins) + item("Revenue", money(t.revenue)) + item("ROAS", t.roas) + item("ROI", t.roi) : "<p>No results yet</p>"}</div>`;
      })
      .join("");
    fillTool(
      d,
      `<small>Simulated totals for this campaign. Different spend, dates and audiences affect results.</small><div class="artPair">${options}${columns}</div>`,
    );
    d.querySelectorAll("select").forEach(
      (s, n) =>
        (s.onchange = () => {
          pair[n] = +s.value;
          draw(pair);
        }),
    );
  }
  draw([
    left,
    ids.includes(works[left].parent)
      ? works[left].parent
      : ids.find((i) => i !== left),
  ]);
}
