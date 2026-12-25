// Location-specific mock library. Media bytes stay in browser storage.
const palettes = ["Indigo", "Lagoon", "Berry", "Sunset"];
let brandSettings = false,
  creativeURLs = [];
function openBrand() {
  if (!go("Settings")) return;
  brandSettings = true;
  render();
}
function artStore() {
  return (data.creatives ??= {
    kit: {
      name: business().name,
      palette: "Indigo",
      tone: "Friendly",
      language: "English",
      note: "",
      logo: "",
    },
    media: [],
    works: [],
  });
}
function mediaOptions(key, chosen, logo = false) {
  return (
    "<label>" +
    (logo ? "Logo" : "Photo or video") +
    '<select onchange="syncFormat(this)" ' +
    (logo ? "" : "required ") +
    'name="' +
    key +
    '"><option value="">' +
    (logo ? "Business name only" : "Choose an uploaded file") +
    "</option>" +
    artStore()
      .media.filter((m) => !logo || !m.video)
      .map(
        (m) =>
          `<option value="${m.id}" ${chosen === m.id ? "selected" : ""}>${enc(m.name)}</option>`,
      )
      .join("") +
    `</select></label><div class="relLinks"><button type="button" onclick="visualMedia(this,'${key}')">Browse library</button><button class="link" type="button" onclick="uploadHere(this,'${key}')">${logo ? "Upload a logo" : "Upload photo or video"}</button></div>`
  );
}
function hasUpload(a) {
  return !!a?.media && artStore().media.some((m) => m.id === a.media);
}
function syncFormat(select) {
  if (select.name !== "media") return;
  const name = artStore().media.find((m) => m.id === select.value)?.name;
  select.setCustomValidity(
    select.value && !name ? "Choose a file from your library." : "",
  );
}
function kitView() {
  const k = artStore().kit;
  return two(
    wrap(
      "Brand kit",
      button("← Settings", "go('Settings')", "link") +
        `<form class="artForm" oninput="previewKit(this)" onsubmit="saveKit(event)"><button type="button" class="primary" onclick="discoverBrand(this)">Discover my brand</button><small>Review suggestions from your profile and uploaded images.</small>${field("Business name", "name", k.name)}${mediaOptions("logo", k.logo, true)}${choice("Colour palette", "palette", palettes, k.palette)}${choice("Tone", "tone", ["Friendly", "Professional", "Bold"], k.tone)}${choice("Button language", "language", ["English", "Hindi", "Bengali"], k.language)}
 <label>Disclaimer (optional)<textarea name="note" maxlength="140">${enc(k.note)}</textarea></label>
 <small>Defaults apply to new versions. Approved designs stay unchanged.</small>${submit("Save brand kit")}</form>`,
    ),
    wrap(
      "Brand preview",
      '<div id="kitPreview">' +
        artPreview(makeArt("Your next offer")) +
        "</div>" +
        linkPage("Open campaigns", "Campaigns"),
    ),
  );
}
function previewKit(form) {
  const kit = Object.fromEntries(new FormData(form));
  const sample = makeArt("Your next offer", "", "Photo", 0, kit);
  const area = $("kitPreview");
  area.innerHTML = artPreview(sample);
  showMedia();
}
function saveKit(e) {
  e.preventDefault();
  if (!owner()) return;
  artStore().kit = Object.fromEntries(new FormData(e.target));
  save("Brand kit saved for " + branch().name);
}
function mediaNode(id) {
  const m = artStore().media.find((m) => m.id === id);
  if (!m) return "";
  return m.video
    ? `<video data-local="${id}" controls playsinline preload="metadata" aria-label="${enc(m.name)}"></video>`
    : `<img data-local="${id}" alt="${enc(m.name)}">`;
}
function uploadForm(logo = false) {
  return `<form class="artForm" onsubmit="putMedia(event)"><label>${logo ? "Choose a logo" : "Add a photo, logo or video"}<input type="file" name="file" accept="image/png,image/jpeg,image/webp${logo ? "" : ",video/mp4,video/webm"}" required></label><small>PNG, JPG, WebP${logo ? "" : ", MP4 or WebM"} · up to 20 MB. Stored in this browser only. Use sample material.</small><label><input type="checkbox" required name="rights"> I have permission to use this media in advertising.</label>${submit("Add to library")}<p id="uploadStatus" role="status"></p></form>`;
}
function uploadHere(btn, key) {
  const dialog = document.createElement("dialog"),
    before = editing;
  dialog.className = "agentDrawer uploadSheet";
  dialog.setAttribute("aria-label", "Upload media");
  dialog.innerHTML =
    '<header><h2>Add to library</h2><button onclick="this.parentElement.parentElement.close()">Cancel</button></header>' +
    uploadForm(key === "logo");
  dialog.targetField = btn.form.elements[key];
  dialog.onclose = () => {
    if (dialog.isConnected && !dialog.applied) editing = before;
    dialog.remove();
  };
  $("view").append(dialog);
  dialog.showModal();
}
function filterLibrary(value) {
  let count = 0;
  for (const card of document.querySelectorAll(".mediaGrid [data-file]")) {
    card.hidden = !card.dataset.file
      .toLowerCase()
      .includes(value.trim().toLowerCase());
    if (!card.hidden) count++;
  }
  $("assetEmpty").hidden = !!count;
}
function libraryView() {
  const st = artStore();
  return two(
    wrap(
      "Media library",
      uploadForm() + button("Manage brand kit", "openBrand()", "link"),
    ),
    wrap(
      "Your assets",
      (st.media.length
        ? '<label>Find a file<input type="search" oninput="filterLibrary(this.value)" placeholder="Search by file name"></label><p hidden id="assetEmpty">No matching files.</p>'
        : "") +
        '<div class="mediaGrid">' +
        (st.media
          .map(
            (m) =>
              `<div data-file="${enc(m.name)}">${mediaNode(m.id)}<b>${enc(m.name)}</b>${button("Use in campaign", "useMedia('" + m.id + "')", "link")}</div>`,
          )
          .join("") ||
          "<p>No uploads yet. Upload a photo or video to use in a campaign.</p>") +
        "</div>" +
        linkPage("Open campaigns", "Campaigns"),
    ),
  );
}
function localMedia(id, file) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("grow-local-media", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction("files", file ? "readwrite" : "readonly"),
        store = tx.objectStore("files");
      const op = file ? store.put(file, id) : store.get(id);
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
async function putMedia(e) {
  e.preventDefault();
  if (!owner()) return;
  const form = e.target,
    f = new FormData(form),
    file = f.get("file"),
    store = artStore(),
    id = crypto.randomUUID(),
    status = $("uploadStatus");
  const dialog = form.closest("dialog");
  if (
    (dialog?.targetField.name === "logo" && !file.type.startsWith("image/")) ||
    !f.has("rights") ||
    !file.size ||
    file.size > 20 * 1024 * 1024 ||
    !/^(image\/(png|jpeg|webp)|video\/(mp4|webm))$/.test(file.type)
  ) {
    status.textContent = "Choose a supported file up to 20 MB.";
    return;
  }
  form.querySelector("button").disabled = true;
  const search = document.querySelector(".grid input[type=search]");
  if (search && !dialog) search.disabled = true;
  try {
    try {
      status.textContent = "Checking file…";
      const src = URL.createObjectURL(file);
      try {
        const preview = document.createElement(
          file.type.startsWith("image/") ? "img" : "video",
        );
        await new Promise((resolve, reject) => {
          preview.onload = preview.onloadedmetadata = resolve;
          preview.onerror = reject;
          preview.src = src;
        });
      } catch {
        status.textContent =
          "This file could not be previewed. Try a different file.";
        form.querySelector("button").disabled = false;
        return;
      } finally {
        URL.revokeObjectURL(src);
      }
      if (
        !form.isConnected ||
        !owner() ||
        store !== artStore() ||
        (dialog && !dialog.open)
      )
        return;
      await localMedia(id, file);
      if (
        !form.isConnected ||
        !owner() ||
        artStore() !== store ||
        (dialog && !dialog.open)
      )
        return;
      store.media.unshift({
        id,
        name: file.name,
        video: file.type.startsWith("video/"),
      });
      if (dialog) {
        persistPortfolio();
        const field = dialog.targetField;
        field.add(new Option(file.name, id, true, true));
        field.value = id;
        dialog.applied = true;
        dialog.close();
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
        field.focus();
        return;
      }
      const query = document.querySelector(".grid input[type=search]")?.value;
      save("Added to this location’s library.");
      if (query) {
        document.querySelector(".grid input[type=search]").value = query;
        filterLibrary(query);
      } else showPanel();
    } catch {
      status.textContent = "Unable to store this file. Check browser storage.";
      form.querySelector("button").disabled = false;
    }
  } finally {
    if (search) search.disabled = false;
  }
}
function showMedia(root = $("view"), urls = creativeURLs) {
  if (root === $("view")) {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.length = 0;
  }
  document.querySelectorAll("#view select[name=media]").forEach(syncFormat);
  for (const el of root.querySelectorAll("[data-local]")) {
    const scope =
      el.closest("dialog") || el.closest("#finalAds") || el.closest("article");
    const controls = [...scope.querySelectorAll("[data-final-approve]")];
    function refresh() {
      const unavailable = (
        scope.querySelector(".campaignArt") || scope
      ).querySelector("[data-local]:not([data-ready])");
      for (const b of controls)
        b.disabled =
          !!unavailable ||
          b.hasAttribute("data-locked") ||
          !!scope.querySelector("[data-editing]");
    }
    refresh();
    const ready = () => {
      el.dataset.ready = "yes";
      const pick = el.closest("[data-file]")?.querySelector("[data-pick]");
      if (pick) pick.disabled = false;
      refresh();
    };
    if (el.tagName === "IMG") el.onload = ready;
    else el.onloadedmetadata = ready;
    const fail = () => {
      if (el.isConnected) {
        delete el.dataset.ready;
        el.hidden = true;
        el.insertAdjacentText(
          "afterend",
          "Media unavailable · choose another asset",
        );
        refresh();
      }
    };
    el.onerror = fail;
    localMedia(el.dataset.local)
      .then((file) => {
        if (!el.isConnected) return;
        if (!file) return fail();
        el.src = URL.createObjectURL(file);
        urls.push(el.src);
      })
      .catch(fail);
  }
}
function useMedia(id) {
  if(frontDesk)return openPromo(-1,id);
  if (go("Campaigns")) newCampaign(id);
}
function makeArt(
  offer,
  media = "",
  format = "Photo",
  kind = 0,
  kit = artStore().kit,
) {
  const k = structuredClone(kit);
  const labels = {
    English: ["Book now", "Shop now", "Get a quote"],
    Hindi: ["बुक करें", "अभी खरीदें", "कोटेशन लें"],
    Bengali: ["বুক করুন", "এখনই কিনুন", "দাম জানুন"],
  };
  const heading = {
    Friendly: "Discover",
    Professional: "Explore",
    Bold: "Don't miss",
  }[k.tone];
  return {
    kit: k,
    goal: goals[kind],
    media,
    format,
    headline: offer,
    caption: heading + " " + offer + " at " + k.name + ".",
    cta: labels[k.language][kind] || labels[k.language][0],
    state: "Draft",
  };
}
function artPreview(a) {
  if (a.media || artStore().works.includes(a)) return uploadedPreview(a);
  const k = a.kit;
  return `<div class="artPreview palette${palettes.indexOf(k.palette)}"><div class="artBrand">${mediaNode(k.logo)}${enc(k.name)}</div><strong>${enc(a.headline)}</strong><span>${enc(a.cta)}</span><small>${enc(k.note)}</small></div><p>${enc(a.caption)}</p>`;
}
