// The publisher and submission events use only this location's browser fixtures.
let growthScreen = null;
const growth = () => (data.growth ??= { pages: [], promos: [], meta: false });
const growthChannels = [
  "Share link",
  "QR code",
  "WhatsApp",
  "Facebook",
  "Instagram",
];
const pageTypes = [
  "Business page",
  "Landing page",
  "Enquiry form",
  "Booking page",
];
const growGoals = [
  "Get bookings",
  "Get enquiries",
  "Request quotes",
  "Collect registrations",
];
const gButton = (title, cmd, css = "") =>
  `<button type="button" class="${css}" onclick="${cmd}">${title}</button>`;
function gField(label, key, value = "", required = true) {
  return `<label>${label}<input name="${key}" maxlength="100" value="${enc(value)}" ${required ? 'required pattern=".*[^ ].*"' : ""}></label>`;
}
function gSelect(label, key, items, selected) {
  return `<label>${label}<select ${key === "formId" ? "" : "required"} name="${key}">${items.map(([k, v]) => `<option value="${enc(k)}" ${String(k) === String(selected) ? "selected" : ""}>${enc(v)}</option>`).join("")}</select></label>`;
}
const optionsFor = (xs) => xs.map((x) => [x, x]);
const serviceList = () =>
  entries(plan().services).filter(([i]) => plan().services[i].enabled);
const growthPair = (a, b) =>
  '<div class="pilotGrid growthGrid">' + a + b + "</div>";
function growthMenu() {
  const d = artPanel("Create");
  fillTool(
    d,
    [
      "New enquiry",
      "New booking",
      "New campaign",
      "New page",
      "New form",
      "Payment requests",
    ]
      .map((name, i) =>
        gButton(
          name,
          "this.closest('dialog').close();" +
            [
              "tapTab('Add',true)",
              "go('Inbox')",
              "openPromo()",
              "openPageEditor(-1,1)",
              "openPageEditor(-1,2)",
              "go('Payments')",
            ][i],
          "newAction",
        ),
      )
      .join("") +
      "<p>Start a booking from an enquiry. Payment links are created after a slot is agreed.</p>",
  );
}
function growthView(html) {
  if (!owner()) return html;
  const g = growth();
  if (page === "Lead sources") return sourceHome();
  if (page === "Funnels") return funnelView();
  if (page === "Today")
    return (
      `<section class="launchBar"><div><strong>${g.profile ? enc(g.profile.name) : "Get your business online"}</strong><small>${g.pages.filter((p) => p.live).length} published · ${g.promos.filter((p) => p.status === "Running").length} running campaigns</small></div>${g.profile ? gButton("New campaign", "openPromo()", "primary") : gButton("Start setup", "go('Get started')", "primary")}</section>` +
      funnelStrip() +
      html
    );
  if (page === "Get started") return growthSetup();
  if (page === "Pages & forms")
    return growthScreen?.editor ? pageEditor() : pageIndex();
  if (page === "Campaigns")
    return growthScreen?.editor
      ? promoEditor()
      : growthScreen?.detail !== undefined
        ? g.promos[growthScreen.detail].external
          ? externalDetail(growthScreen.detail)
          : promoDetail(growthScreen.detail)
        : promoIndex();
  if (page === "Performance" && g.promos.length)
    return (
      platformResults() +
      html +
      wrap(
        "Campaign outcomes",
        g.promos
          .map((c, i) =>
            item(enc(campaignLabel(c)), gButton("View results", "showPromo(" + i + ")")),
          )
          .join(""),
      )
    );
  if (page === "Integrations")
    return wrap("Meta lead intake", metaControl()) + html;
  return html;
}
function growthSetup() {
  const g = growth(),
    p = g.profile || {
      name: business().name,
      place: branch().name,
      description: "",
      service: 0,
    };
  return growthPair(
    wrap(
      "1 · Tell us about your business",
      `<form class="growForm" onsubmit="saveProfile(event)">
 <label>What do you offer?<textarea required maxlength="320" name="description" placeholder="I run a salon in Salt Lake. We offer haircuts and facials.">${enc(p.description)}</textarea></label>
 ${gButton("Suggest setup", "suggestProfile(this.form)", "link")}<small role="status" id="suggestNote">AI preview · Review the suggestions before saving.</small>
 ${gField("Business name", "brand", p.name)}${gField("Area", "place", p.place)}
 ${gSelect("Featured service", "service", serviceList(), p.service)}
 ${gField("Welcome message", "intro", p.intro || "Ask us about our next opening.")}
 ${funnelPicker("Default funnel", data.defaultFunnel, false)}
 <small>A funnel tracks how enquiries reach a goal. Suggested templates are editable under Growth → Funnels.</small>
 ${submit("Save & prepare page")}</form>`,
    ),
    wrap(
      "Your launch checklist",
      `<div class="growNote">Start with one service and one way for customers to reach you. You can share a page without buying ads.</div>
 ${item("Business profile", tag(g.profile ? "Reviewed" : "To review", !g.profile))}
 ${item("2 · Prices and availability", button("Scheduling", "go('Scheduling')", "link"))}
 ${item("3 · Language and answers", button("Test assistant", "go('AI agents')", "link"))}
 ${item("Channels and payments", button("Integrations", "go('Integrations')", "link"))}
 ${item("4 · Publish and share", button("Pages & forms", "go('Pages & forms')", "link"))}
 ${item("5 · Attract customers", button("Campaigns", "go('Campaigns')", "link"))}<small>Sample catalogue · ${enc(data.open)}–${enc(data.close)} IST · ${enc(data.lang)}. Only publish details you have checked.</small>`,
    ),
  );
}
function suggestProfile(f) {
  const a = f.elements,
    q = a.description.value.trim();
  if (!q) return a.description.reportValidity();
  a.funnel.value = recommendTemplate(q);
  const found = serviceList().find(([, n]) =>
    q.toLowerCase().includes(n.toLowerCase()),
  );
  if (found) a.service.value = found[0];
  const name = q.match(/(?:called|named) +([^.,]+)/i),
    area = q.match(/ in ([^.,]+)/i);
  if (name) a.brand.value = name[1].split(" in ")[0];
  if (area) a.place.value = area[1];
  a.intro.value =
    "Welcome to " +
    a.brand.value +
    "! " +
    (/quote|estimate/i.test(q)
      ? "Tell us what you need for a quote."
      : "Request a time and we’ll check availability.");
  $("suggestNote").textContent = found
    ? "Matched " + found[1] + ". Check price and hours in Scheduling."
    : "Choose a sample service or add your own in Scheduling before publishing.";
}
function saveProfile(e) {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)),
    g = growth();
  data.defaultFunnel = Number(v.funnel);
  g.profile = { ...v, name: v.brand, service: +v.service };
  let i = g.pages.findIndex((x) => x.kind === pageTypes[0]);
  if (i === -1) i = g.pages.push({ kind: pageTypes[0] }) - 1;
  const p = g.pages[i];
  p.draft = {
    ...(p.draft || p.live),
    kind: p.kind,
    title: v.brand,
    summary: v.description + " " + v.intro,
    service: +v.service,
  };
  editing = false;
  openPageEditor(i);
  save("Profile saved · review your page before publishing");
}
function openPageEditor(i = -1, kind = 1) {
  if (!go("Pages & forms")) return;
  growthScreen = { editor: true, i, kind };
  render();
}
function pageIndex() {
  const g = growth();
  return growthPair(
    wrap(
      "Your pages",
      `<div class="relLinks">${button("New page", "openPageEditor()", "primary")}${button("New form", "openPageEditor(-1,2)")}</div>` +
        (g.pages
          .map((p, i) => {
            const x = p.draft || p.live;
            return `<section class="growRow"><b>${enc(x.title)}</b> ${tag(p.live ? (p.draft ? "Published · edits pending" : "Published") : "Draft", !p.live)}<small>${enc(x.kind)} · ${people().filter((a) => a.pageId === i).length} enquiries</small><div class="relLinks">${button("Edit", "openPageEditor(" + i + ")")}${p.live ? button("View & share", "sharePage(" + i + ")", "primary") + button("Unpublish", "unpublish(" + i + ")", "link") : ""}</div></section>`;
          })
          .join("") ||
          "<p>Prepare your business page or start with a single enquiry form.</p>"),
    ),
    wrap(
      "Choose a starting point",
      pageTypes
        .map((t, i) =>
          item(t, button("Create", "openPageEditor(-1," + i + ")", "link")),
        )
        .join("") + button("Set up my business", "go('Get started')", "link"),
    ),
  );
}
function pageEditor() {
  const { i, kind } = growthScreen,
    g = growth(),
    p = g.pages[i],
    x = p?.draft ||
      p?.live || {
        kind: pageTypes[kind],
        title: g.profile?.name || business().name,
        service: g.profile?.service || 0,
        summary: g.profile?.intro || "Tell us how we can help.",
      };
  const forms = g.pages.flatMap((a, j) =>
    j !== i && a.live?.kind === pageTypes[2] ? [[j, a.live.title]] : [],
  );
  return growthPair(
    wrap(
      "Page details",
      `<form class="growForm" id="publisher" oninput="pagePreview(this)" onsubmit="publishPage(event)">
 ${gSelect("Template", "kind", optionsFor(pageTypes), x.kind)}
 ${gField("Page title", "title", x.title)}
 <label>Introduction<textarea name="summary" required maxlength="500">${enc(x.summary)}</textarea></label>
 ${gSelect("Service", "service", serviceList(), x.service)}
 ${funnelPicker("Funnel for direct enquiries", x.funnel)}<small id="pageGoal" role="status"></small>
 ${gSelect("Form", "formId", [["", "Built-in enquiry form"], ...forms], x.formId ?? "")}
 <div id="questionAssist">${gButton("Suggest a question", "suggestQuestion(this.form)", "link")}</div>
 ${gField("Extra question (optional)", "question", x.question || "", false)}
 ${tick("Require answer", "mandatory", !!x.mandatory)}
 <details><summary>Optional photo or video</summary>${mediaOptions("media", x.media).replace("required ", "")}</details>
 <small>Every form asks for name, phone, request and separate WhatsApp permission. Publishing stays in this browser.</small>
 <div class="relLinks">${gButton("Back", "go('Pages &amp; forms')", "link")}<button value="draft">Save draft</button><button class="primary" value="publish">Publish page</button></div></form>`,
    ),
    wrap(
      "Customer preview",
      '<div id="publicPreview">' + pageFace(x) + "</div>",
    ),
  );
}
function suggestQuestion(f) {
  const a = f.elements;
  a.question.value = /quote|budget/i.test(a.summary.value)
    ? "What budget range are you considering?"
    : a.kind.value === "Booking page"
      ? "Which provider would you prefer?"
      : "When would you like us to contact you?";
  pagePreview(f);
}
function pageValues(f) {
  const x = Object.fromEntries(new FormData(f));
  x.service = +x.service;
  x.mandatory = !!x.mandatory;
  if (x.kind === pageTypes[2]) x.formId = "";
  return x;
}
function pagePreview(f) {
  const x = pageValues(f);
  const d = data.funnelDefs[resolveFunnel(null, x)];
  $("pageGoal").textContent =
    "Direct enquiries → " +
    funnelName(d) +
    " → " +
    stageName(d, d.keys.at(-1)) +
    ". Campaigns can choose a different funnel.";
  f.elements.formId.parentElement.hidden = x.kind === pageTypes[2];
  f.elements.question.parentElement.hidden = $("questionAssist").hidden =
    !!x.formId;
  f.elements.mandatory.parentElement.hidden = !!x.formId;
  $("publicPreview").innerHTML = pageFace(x);
  showMedia();
}
function publishPage(e) {
  e.preventDefault();
  const x = pageValues(e.target),
    g = growth(),
    publish = e.submitter?.value === "publish";
  let i = growthScreen.i;
  if (i < 0) i = g.pages.push({}) - 1;
  const p = g.pages[i];
  if (publish && p.live && pageInUse(i))
    return alert(
      "Pause linked campaigns and detach referenced forms before changing this published page.",
    );
  if (publish) {
    p.live = {
      ...x,
      publicName: g.profile?.name || business().name,
      publicPlace: g.profile?.place || branch().name,
    };
    delete p.draft;
    p.version = (p.version || 0) + 1;
  } else p.draft = x;
  growthScreen = null;
  save(publish ? "Published locally · ready to share" : "Draft saved");
}
function pageInUse(i) {
  return (
    growth().promos.some(
      (c) => c.pageId === i && ["Running", "Scheduled"].includes(c.status),
    ) || growth().pages.some((p) => p.live?.formId === String(i))
  );
}
function unpublish(i) {
  if (pageInUse(i))
    return alert(
      "Pause linked campaigns or remove this form from published pages first.",
    );
  const p = growth().pages[i];
  p.draft ??= p.live;
  delete p.live;
  save("Page unpublished");
}
function pageFace(x, live = false) {
  const v = plan().services[x.service],
    g = growth(),
    form = g.pages[x.formId]?.live || x;
  return `<div class="publicFace"><small>${enc(x.publicName || g.profile?.name || business().name)} · ${enc(x.publicPlace || g.profile?.place || branch().name)}</small><h2>${enc(x.title)}</h2><p>${enc(x.summary)}</p>${x.media ? mediaNode(x.media) : ""}<b>${enc(v?.name || "Choose service")} · ${money(v?.price || 0)}</b><small>${v?.duration || 0} min · ${enc(data.open)}–${enc(data.close)} IST</small></div>
 <fieldset class="growForm" ${live ? "" : "disabled"}>${gField("Your name", "visitor")}<label>Phone<input type="tel" pattern="[0-9]{10}" required name="phone" placeholder="10 fictional digits"></label>
 ${gField(x.kind === "Booking page" ? "Preferred time" : "How can we help?", "request")}
 ${form.question ? gField(form.question, "answer", "", form.mandatory) : ""}
 ${tick("I agree to WhatsApp replies about this request", "consent", false)}
 <details><summary>Optional AI follow-up</summary>
 <small>Choose one reminder about this request. WhatsApp also requires reply permission above.</small>
 ${gSelect(
   "If I need help",
   "reminder",
   [
     ["none", "No reminder"],
     ["chat", "WhatsApp if payment fails"],
     ["voice", "AI call if I miss my visit"],
   ],
   "none",
 )}</details>
 <button class="primary">${x.kind === "Booking page" ? "Request appointment" : "Send enquiry"}</button></fieldset>`;
}

function sharePage(i, cid = -1, ch = 0) {
  const g = growth(),
    c = g.promos[cid],
    x = g.pages[i]?.live;
  if (
    !x ||
    !plan().services[x.service]?.enabled ||
    (c &&
      (c.status !== "Running" ||
        !c.channels.includes(ch) ||
        c.publishedVersion !== g.pages[i].version))
  )
    return alert("Check the service, campaign and published page.");
  const url = `https://grow.example/b/${i + 1}?campaign=${cid + 1}&channel=${ch}`;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const d = artPanel(
    c ? c.title + " · " + growthChannels[ch] : "Customer view",
  );
  fillTool(
    d,
    `<details class="growShare"><summary>Share link, QR & embed</summary><p>Sample address · use this drawer to test locally. No public hosting.</p><input readonly aria-label="Sample link" value="${enc(url)}" onclick="this.select()">${qr.createImgTag(4, 16, "Sample QR code")}<textarea aria-label="Embed example" readonly>${enc('<iframe title="Enquiry" src="' + url + '"></iframe>')}</textarea></details>
 <small>Local preview · use fictional details only</small><form onsubmit="receiveLead(event,${i},${cid},${ch})">${pageFace(x, true)}</form>`,
  );
}
function receiveLead(e, i, cid, ch) {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)),
    g = growth(),
    c = g.promos[cid],
    x = g.pages[i]?.live;
  if (
    !owner() ||
    !x ||
    !plan().services[x.service]?.enabled ||
    (cid >= 0 &&
      (!c ||
        c.pageId !== i ||
        c.status !== "Running" ||
        !c.channels.includes(ch)))
  )
    return;
  const name = v.visitor.trim(),
    question = (g.pages[x.formId]?.live || x).question;
  if (!/^[\p{L}\p{M} .'-]+$/u.test(name))
    return alert("Use a fictional name with letters and spaces.");
  if (v.reminder === "chat" && !v.consent)
    return alert("Allow WhatsApp replies or choose another reminder option.");
  const duplicate = people().find(
    (a) =>
      a.originPhone === v.phone &&
      a.pageId === i &&
      a.promo === cid &&
      a.requestText === v.request &&
      a.extraAnswer === v.answer &&
      a.chat === !!v.consent &&
      (a.recoveryGrant?.channel || "none") === (v.reminder || "none") &&
      !a.closed &&
      !a.time,
  );
  if (duplicate) {
    e.target.closest("dialog").close();
    return go("Inbox", people().indexOf(duplicate));
  }
  const route =
      v.consent && agentChoices().includes(c?.route) ? c.route : "Team inbox",
    svc = plan().services[x.service];
  const thread = [
    "Customer · " + v.request,
    "Form · " + x.title + " · " + svc.name + " · " + v.phone,
  ];
  if (question) thread.push(question + " · " + (v.answer || "Skipped"));
  if (c) thread.push("Campaign · " + c.title + " · " + growthChannels[ch]);
  if (route !== "Team inbox" && v.consent)
    thread.push(
      "AI preview · " +
        route +
        " · We’ll check your request for " +
        svc.name +
        ".",
    );
  const lead = {
    name,
    source: ch === 2 ? "WhatsApp" : ch >= 3 ? "Meta Ads" : "Website",
    lang: data.lang,
    assignee: 0,
    task:
      (x.kind === "Booking page" || c?.goal === growGoals[0]
        ? "Check availability"
        : "Review enquiry") +
      " · " +
      route,
    thread,
    recoveryGrant: ["chat", "voice"].includes(v.reminder)
      ? {
          channel: v.reminder,
          source:
            v.reminder === "chat"
              ? "Form · WhatsApp payment help"
              : "Form · AI rebooking call",
          reason: v.reminder === "chat" ? "Payment failed" : "Missed visit",
          elapsed: 0,
        }
      : null,
    chat: !!v.consent,
    permissions: [
      "Form · " +
        (v.consent ? "WhatsApp reply allowed" : "No WhatsApp permission"),
    ],
    originPhone: v.phone,
    requestText: v.request,
    extraAnswer: v.answer,
    requestedService: x.service,
    pageId: i,
    pageVersion: g.pages[i].version,
    funnelId: resolveFunnel(c, x),
    promo: cid,
    promoChannel: ch,
  };
  e.target.closest("dialog").close();
  acceptEnquiry(lead, growthChannels[ch]);
}
function acceptEnquiry(lead, channel) {
  people().push(lead);
  current = people().length - 1;
  showingDetail = true;
  originPage = "Today";
  page = "Inbox";
  queueFilter = "All";
  searchTerm = "";
  save("Enquiry received · " + channel);
}
function metaControl() {
  return item(
    "Facebook & Instagram · " +
      (growth().meta ? "Demo connected" : "Not connected"),
    button(
      growth().meta ? "Disconnect Meta" : "Connect Meta demo",
      "switchMeta()",
    ),
  );
}
function switchMeta() {
  const g = growth();
  if (
    g.meta &&
    g.promos.some(
      (c) =>
        paidChannels(c).length && ["Running", "Scheduled"].includes(c.status),
    )
  )
    return alert("Pause active Meta campaigns first.");
  g.meta = !g.meta;
  save("Demo connection changed");
}
function openPromo(i = -1, media = "") {
  if (!go("Campaigns")) return;
  growthScreen = { editor: true, i, media };
  render();
}
function showPromo(i) {
  if (!go("Campaigns")) return;
  growthScreen = { detail: i };
  render();
}
const paidChannels = (c) => c.channels.filter((k) => k >= 3);
function promoIndex() {
  const g = growth();
  return growthPair(
    wrap(
      "Campaigns",
      button("Connect existing campaign", "connectSource()", "primary") +
        button("New campaign", "openPromo()") +
        '<label>Show campaigns<select onchange="filterPromos(this.value)">' +
        [
          "All",
          "External",
          "Draft",
          "Scheduled",
          "Running",
          "Paused",
          "Completed",
        ]
          .map((x) => "<option>" + x + "</option>")
          .join("") +
        '</select></label><p hidden id="noPromos">No campaigns in this view.</p>' +
        (g.promos
          .map(
            (c, i) =>
              `<div class="growRow" data-stage="${c.status}"><b>${enc(campaignLabel(c))}</b> ${tag(c.status)}<small>${c.external ? c.platform + " · " + (leadSources()[c.sourceId].active ? "Connected" : "Revoked") : c.channels.map((k) => growthChannels[k]).join(" · ")} · ${people().filter((p) => p.promo === i).length} enquiries</small>${button(c.status === "Draft" ? "Resume draft" : "View campaign", (c.status === "Draft" ? "openPromo" : "showPromo") + "(" + i + ")", "link")}</div>`,
          )
          .join("") ||
          "<p>Start with a share link or QR code. Add paid promotion when you’re ready.</p>"),
    ),
    wrap(
      "Acquisition channels",
      button("Manage lead sources", "go('Lead sources')", "link") +
        metaControl() +
        item("Organic links & QR", tag("Ready")) +
        button("Manage destinations", "go('Pages &amp; forms')", "link") +
        "<p>LinkedIn via webhook · Native LinkedIn and Google planned</p><small>Browser simulation only. No live ads or charges.</small>",
    ),
  );
}
function filterPromos(value) {
  const nodes = [...document.querySelectorAll("[data-stage]")];
  nodes.forEach(
    (el) => (el.hidden = value !== "All" && el.dataset.stage !== value),
  );
  $("noPromos").hidden = nodes.some((el) => !el.hidden);
}
function promoEditor() {
  const g = growth(),
    { i, media } = growthScreen,
    p = g.promos[i] || { channels: [0, 1], media };
  const pages = g.pages.flatMap((x, j) =>
    x.live ? [[j, x.live.kind + " · " + x.live.title]] : [],
  );
  if (!pages.length)
    return wrap(
      "Start with a destination",
      "<p>Publish a page or form to receive enquiries. You can start without an ad account.</p>" +
        button("Create destination", "openPageEditor()", "primary"),
    );
  return growthPair(
    wrap(
      "Plan your campaign",
      `<form class="growForm" id="promoForm" oninput="promoReadout(this)" onsubmit="savePromo(event)">
 <label>What would you like to achieve?<textarea name="brief" maxlength="300" placeholder="Fill weekend appointments for ₹3000">${enc(p.brief || "")}</textarea></label>${gButton("Suggest campaign", "suggestPromo(this.form)", "link")}
 ${gSelect("Goal", "goal", optionsFor(growGoals), p.goal)}${gField("Offer or campaign name", "title", p.title || "")}
 ${gField("Audience", "audience", p.audience || "People near " + (g.profile?.place || branch().name))}
 <fieldset><legend>Promotion</legend>${growthChannels.map((name, k) => `<label><input type="checkbox" name="channel" value="${k}" ${p.channels.includes(k) ? "checked" : ""}>${name}${k >= 3 ? " · Meta ad" : ""}</label>`).join("")}</fieldset>
 ${gSelect("Destination", "pageId", pages, p.pageId)}
 ${funnelPicker("Campaign funnel", p.funnel, true, "Use destination funnel")}<small id="campaignGoal" role="status"></small>
 ${gSelect("Who handles enquiries?", "route", optionsFor(agentChoices()), p.route)}
 <div id="paidOptions" ${paidChannels(p).length ? "" : "hidden"}>
 <p>${g.meta ? "Meta demo connected" : "Select Connect Meta demo to simulate account approval."}</p>
 ${!g.meta ? tick("Connect Meta demo", "connect", false) : ""}
 ${mediaOptions("media", p.media).replace("required ", "")}
 <label>Ad copy<textarea maxlength="400" name="copy">${enc(p.copy || "")}</textarea></label>
 <label>Total ad limit (₹)<input type="number" name="cap" min="1" max="1000000" value="${p.cap || 1000}"></label></div>
 ${gSelect("Start", "start", optionsFor(["On approval", "Next demo day"]), p.start)}
 <label>Duration in days<input name="days" type="number" required min="1" max="90" value="${p.days || 7}"></label>
 <div id="mobilePlan"></div><div class="relLinks"><button value="draft">Save draft</button><button value="review" class="primary">Review campaign</button></div></form>`,
    ),
    wrap(
      "Campaign summary",
      '<div id="promoSummary">Choose where to promote your offer. No budget required for organic channels.</div>',
    ),
  );
}
function promoValues(f) {
  const a = new FormData(f),
    v = Object.fromEntries(a);
  v.channels = a.getAll("channel").map(Number);
  v.pageId = +v.pageId;
  v.days = +v.days;
  v.cap = paidChannels(v).length ? +v.cap : 0;
  return v;
}
function suggestPromo(f) {
  const a = f.elements,
    q = a.brief.value.trim(),
    budget = q.match(/₹ *([0-9,]+)/);
  a.goal.selectedIndex = /quote/i.test(q)
    ? 2
    : /register/i.test(q)
      ? 3
      : /enquir/i.test(q)
        ? 1
        : 0;
  a.title.value = (q.split("₹")[0].trim() || a.goal.value).slice(0, 100);
  a.copy.value =
    a.title.value +
    " · " +
    (growth().profile?.name || business().name) +
    ". Send us your request today.";
  if (budget) {
    a.cap.value = Number(budget[1].replaceAll(",", ""));
    a.channel[3].checked = a.channel[4].checked = true;
  }
  promoReadout(f);
}
function promoLimit(c, index) {
  const n = paidChannels(c).length;
  return Math.floor(c.cap / n) + (index < c.cap % n ? 1 : 0);
}
function promoSummary(c) {
  const paid = paidChannels(c);
  return `<div class="growNote"><strong>${enc(c.title || c.goal)}</strong><p>Funnel · ${enc(funnelName(data.funnelDefs[resolveFunnel(c, growth().pages[c.pageId]?.live)]))}</p><p>${enc(c.goal)} · ${enc(c.audience)}</p>${c.channels.map((k) => growthChannels[k]).join(" · ") || "Choose a channel"}<p>${enc(c.destinationTitle || growth().pages[c.pageId]?.live?.title || "Unavailable")} → ${enc(c.route)}</p><b>${paid.length ? money(c.cap) + " total · " + paid.map((k, j) => growthChannels[k] + " " + money(promoLimit(c, j))).join(" · ") : "Organic · ₹0"}</b><small>${enc(c.start)} · ${c.days} days · Demo only</small></div>`;
}
function promoReadout(f) {
  const c = promoValues(f);
  const page = growth().pages[c.pageId].live;
  const d = data.funnelDefs[resolveFunnel(c, page)];
  const origin =
    c.funnel !== "inherit"
      ? "Campaign override"
      : data.funnelDefs[page.funnel]
        ? "From destination"
        : "From business default";
  $("campaignGoal").textContent =
    origin +
    " · " +
    funnelName(d) +
    " → " +
    stageName(d, d.keys.at(-1)) +
    ". Approval locks this choice." +
    (c.goal === growGoals[0] && d.template === 2
      ? " This measures replies. Choose Confirmed booking to count bookings."
      : "");
  $("paidOptions").hidden = !paidChannels(c).length;
  f.elements.cap.disabled = !paidChannels(c).length;
  $("promoSummary").innerHTML = promoSummary(c);
}
function savePromo(e) {
  e.preventDefault();
  const c = promoValues(e.target),
    g = growth(),
    paid = paidChannels(c);
  if (!c.channels.length) return alert("Choose at least one channel.");
  let i = growthScreen.i;
  const review = e.submitter?.value === "review";
  if (
    review &&
    paid.length &&
    (!(g.meta || c.connect) ||
      !hasUpload(c) ||
      !c.copy.trim() ||
      c.cap < paid.length)
  )
    return alert(
      "Connect Meta, select an uploaded file, enter ad copy and allow at least ₹1 per paid channel.",
    );
  if (i === -1) i = g.promos.length;
  g.promos[i] = {
    ...c,
    destinationTitle: g.pages[c.pageId].live.title,
    funnelId: resolveFunnel(c, g.pages[c.pageId].live),
    reviewedVersion: g.pages[c.pageId].version,
    status: "Draft",
    spend: {},
    elapsed: 0,
  };
  growthScreen = review ? { detail: i } : null;
  save(
    review ? "Review and approve the local simulation" : "Campaign draft saved",
  );
}
function changePromo(i, cmd) {
  const g = growth(),
    c = g.promos[i];
  if (!owner()) return;
  if (["Approve", "Resume", "Start"].includes(cmd)) {
    const x = g.pages[c.pageId]?.live;
    if (
      cmd === "Approve" &&
      (!x ||
        c.reviewedVersion !== g.pages[c.pageId].version ||
        resolveFunnel({ funnel: c.funnel }, x) !== resolveFunnel(c, x))
    )
      return alert(
        "The destination or funnel changed. Edit the draft and review both before approval.",
      );
    if (
      c.status === "Paused" &&
      g.pages[c.pageId]?.version !== c.publishedVersion
    )
      return alert(
        "This page changed. Finish the old campaign and review a new one.",
      );
    if (
      !x ||
      !plan().services[x.service]?.enabled ||
      !agentChoices().includes(c.route)
    )
      return alert("Review your published destination, service and agent.");
    if (paidChannels(c).length) {
      if (!g.meta && !c.connect)
        return alert("Reconnect the Meta demo from Campaigns.");
      if (
        !Number.isInteger(c.cap) ||
        c.cap < paidChannels(c).length ||
        !hasUpload(c) ||
        !c.copy.trim()
      )
        return alert("Check your ad upload and copy.");
      g.meta = true;
      delete c.connect;
    }
    c.publishedVersion = g.pages[c.pageId].version;
    c.status =
      cmd === "Approve" && c.start === "Next demo day"
        ? "Scheduled"
        : "Running";
  } else if (cmd === "Pause") c.status = "Paused";
  else if (cmd === "Finish") c.status = "Completed";
  else if (cmd === "Advance") {
    c.elapsed++;
    paidChannels(c).forEach((k, j) => {
      const cap = promoLimit(c, j);
      c.spend[k] = Math.floor((cap * c.elapsed) / c.days);
    });
    if (c.elapsed >= c.days) c.status = "Completed";
  }
  save("Campaign · " + c.status + " · no real spend");
}
function promoDetail(i) {
  const c = growth().promos[i],
    draft = c.status === "Draft",
    running = c.status === "Running";
  const act = (txt, cmd) =>
    button(
      txt,
      "changePromo(" + i + ",'" + cmd + "')",
      cmd === "Approve" ? "primary" : "",
    );
  const rows = people().filter((p) => p.promo === i);
  const report = c.channels.map((k) => {
    const leads = rows.filter((p) => p.promoChannel === k),
      payments = charges().filter((r) => leads.includes(people()[r.i]));
    const net = payments.reduce((s, r) => s + r.paid - r.refund, 0);
    return {
      k,
      leads: leads.length,
      booked: leads.filter((p) => p.time).length,
      visits: leads.filter((p) => p.result === "Attended").length,
      net,
      spend: c.spend[k] || 0,
    };
  });
  const total = (key) => report.reduce((s, r) => s + r[key], 0);
  return growthPair(
    wrap(
      enc(c.title),
      button("← Campaigns", "go('Campaigns')", "link") +
        tag(c.status) +
        promoSummary(c) +
        item(
          "Funnel · " +
            enc(
              data.funnelDefs[resolveFunnel(c, growth().pages[c.pageId]?.live)]
                .name,
            ),
          button(
            "View funnel",
            "openFunnel(" +
              resolveFunnel(c, growth().pages[c.pageId]?.live) +
              "," +
              i +
              ")",
            "link",
          ),
        ) +
        (draft && growth().pages[c.pageId]?.live
          ? "<details><summary>Preview destination</summary>" +
            pageFace(growth().pages[c.pageId].live) +
            "</details>"
          : "") +
        (paidChannels(c).length
          ? `<div class="publicFace">${mediaNode(c.media)}<p>${enc(c.copy)}</p></div>`
          : "") +
        '<div class="relLinks">' +
        (draft
          ? button("Edit draft", "openPromo(" + i + ")") +
            act("Approve campaign", "Approve")
          : running
            ? act("Pause", "Pause") + act("Simulate next day", "Advance")
            : c.status === "Scheduled"
              ? act("Start demo day", "Start")
              : c.status === "Paused"
                ? act("Resume", "Resume")
                : "") +
        (running || c.status === "Paused" ? act("Finish", "Finish") : "") +
        "</div>" +
        (running
          ? "<h3>Test lead intake</h3><small>Open a tracked customer view. Links, ads and forms stay in this browser.</small>" +
            c.channels
              .map((k) =>
                button(
                  growthChannels[k],
                  "sharePage(" + c.pageId + "," + i + "," + k + ")",
                  "link",
                ),
              )
              .join("")
          : ""),
    ),
    wrap(
      "Campaign outcomes",
      `<b>${money(total("spend"))} spent · ${money(total("net"))} net collected</b><p>${rows.length} enquiries → ${total("booked")} bookings → ${total("visits")} attended</p><small>${total("booked") ? money(total("spend") / total("booked")) + " per booking" : "No booking cost yet"} · ${c.elapsed} of ${c.days} sample days</small>` +
        report
          .map(
            (r) =>
              `<div class="growRow"><b>${growthChannels[r.k]} · ${money(r.net)} net</b><small>${money(r.spend)} spend · ${r.leads} enquiries · ${r.booked} bookings · ${r.visits} visits</small></div>`,
          )
          .join("") +
        '<div class="growNote">Suggested next step · ' +
        (rows.some((p) => p.task)
          ? "Review waiting enquiries before raising spend."
          : rows.length
            ? "Check attendance after each visit."
            : "Test your form and share a tracked link.") +
        "</div>" +
        rows
          .map((p) =>
            item(
              enc(p.name),
              button(
                "Open enquiry",
                "go('Inbox'," + people().indexOf(p) + ")",
                "link",
              ),
            ),
          )
          .join(""),
    ),
  );
}
