// Local source fixtures only. No tokens, endpoints or provider requests.
const leadSources = () => (growth().sources ??= []);
const sourcePlatforms = ["Facebook", "Instagram", "LinkedIn", "Other"];
const sourceCampaigns = (s) =>
  growth().promos.flatMap((c, i) => (c.sourceId === s ? [[c, i]] : []));
function sourceHome() {
  return growthPair(
    wrap(
      "Lead sources",
      button("Add source", "connectSource()", "primary") +
        button("Set up webhook", "startWebhook()", "link") +
        (leadSources()
          .map(
            (
              s,
              j,
            ) => `<section class="growRow"><b>${enc(s.name)}</b> ${tag(s.active ? "Connected" : "Revoked", !s.active)}
 <small>${s.kind} · ${sourceCampaigns(j).length} campaigns · ${s.log.filter((l) => l.ok).length} enquiries</small>
 <small>${enc(s.log.at(-1)?.text || "Waiting for a test lead")}</small>
 ${button("Manage source", "manageLeadSource(" + j + ")", "link")}</section>`,
          )
          .join("") ||
          "<p>Already running ads? Keep your existing campaigns and choose where their leads go.</p>"),
    ),
    wrap(
      "Ways to receive leads",
      `<div class="growNote"><b>Facebook & Instagram</b><p>Preview read-only access to instant forms and spend.</p></div><p>LinkedIn, agencies and other tools can forward leads through an authenticated webhook. Native LinkedIn is planned.</p>
 ${button("Pages & forms", "go('Pages &amp; forms')", "link")}${button("Campaigns", "go('Campaigns')", "link")}<small>Browser demo · Fictional accounts, credentials and deliveries.</small>`,
    ),
  );
}
function connectSource() {
  if (!owner()) return;
  const d = artPanel("Connect existing campaign");
  fillTool(
    d,
    `<div class="growForm"><p>Keep managing your ads where you run them.</p>
 ${gButton("Facebook & Instagram", "startSource(this,'Meta')", "primary")}
 <small>Read-only demo · Lead forms and spend. No ad changes.</small>
 ${gButton("LinkedIn or agency webhook", "startSource(this,'Webhook')")}
 <small>Use one authenticated source for several campaign IDs. Ask your agency to forward form submissions.</small></div>`,
  );
}
function startSource(el, kind) {
  const d = el.closest("dialog"),
    meta = kind === "Meta";
  fillTool(
    d,
    `<form class="growForm">
 ${meta ? "" : "<b>1 of 3 · Name your source</b>"}
 ${gField(meta ? "Ad account · demo" : "Who sends these leads?", "name", meta ? "Main ad account" : "Marketing agency")}
 <p>${meta ? "Simulate access to campaign names, form responses and spend." : "Preview a private endpoint and a source-specific signing key. The sample key is never usable."}</p>
 <small>Only new enquiries at ${enc(branch().name)}. No historical outreach.</small>
 ${submit(meta ? "Authorize demo account" : "Prepare demo webhook")}</form>`,
  );
  d.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim();
    if (!owner() || !name) return;
    mapSource(d, { kind, name, active: true, version: 1, log: [] });
  };
}
const leadFixture = {
  full_name: "Asha Sen",
  mobile: "9000000001",
  message: "Can I book a consultation?",
  reply_allowed: false,
};
function mapSource(d, s, j = leadSources().length) {
  const meta = s.kind === "Meta";
  fillTool(
    d,
    `<form class="growForm">
 ${meta ? "" : "<b>2 of 3 · Route enquiries</b>" + webhookCard(j)}
 <small>${enc(s.name)} · ${enc(branch().name)}</small>
 ${
   meta
     ? gSelect(
         "Select a campaign",
         "ad",
         [
           ["FB-101", "Facebook · Weekend visits"],
           ["IG-202", "Instagram · Trial sessions"],
         ],
         "FB-101",
       )
     : gSelect(
         "Ad platform",
         "platform",
         optionsFor(sourcePlatforms),
         "LinkedIn",
       ) +
       gField("Campaign ID from your agency", "key", "LI-301") +
       gField("Campaign name", "title", "Corporate enquiries")
 }
 <div class="growNote"><b>Sample enquiry</b><p>Asha Sen · 9000000001</p>Can I book a consultation?</div>
 <details><summary>Review suggested field mapping</summary>
 ${["Name", "Phone", "Request"].map((label, k) => gSelect(label, label, optionsFor(["full_name", "mobile", "message"]), Object.keys(leadFixture)[k])).join("")}
 <small>reply_allowed must be true with recorded permission. Missing evidence routes to staff. AI recovery needs separate permission.</small></details>
 ${funnelPicker("Which funnel?", data.defaultFunnel, false)}
 ${gSelect("Who replies when permitted?", "route", optionsFor(agentChoices()))}
 <small>The selected version stays with each new enquiry. This demo lead has no contact permission and goes to the team inbox.</small>
 <p role="alert"></p>${submit("Connect campaign")}</form>`,
  );
  d.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!owner() || !s.active) return;
    const v = Object.fromEntries(new FormData(e.target)),
      key = (v.ad || v.key).trim(),
      platform = meta
        ? key === "FB-101"
          ? "Facebook"
          : "Instagram"
        : v.platform;
    const mapping = [v.Name, v.Phone, v.Request];
    const error = (t) =>
      (e.target.querySelector('[role="alert"]').textContent = t);
    if (new Set(mapping).size !== 3 || !/^\d{10}$/.test(leadFixture[v.Phone]))
      return error(
        "Review mapping. Choose three distinct fields and use mobile for Phone.",
      );
    if (
      !key ||
      growth().promos.some(
        (c) => c.external && c.platform === platform && c.key === key,
      )
    )
      return error("Use a unique campaign ID for this platform.");
    leadSources()[j] = s;
    growth().promos.push({
      external: true,
      sourceId: j,
      key,
      platform,
      mapping,
      route: v.route,
      title: meta
        ? key === "FB-101"
          ? "Weekend visits"
          : "Trial sessions"
        : v.title.trim(),
      channels: [],
      status: "External",
      funnelId: +v.funnel,
      cost: meta ? (key === "FB-101" ? 1200 : 800) : null,
      extras: null,
    });
    d.close();
    showPromo(growth().promos.length - 1);
    save("Campaign connected · demo only");
    if (d.guidedWebhook) testWebhook(growth().promos.length - 1);
  };
}
function manageLeadSource(j) {
  if (!owner()) return;
  const s = leadSources()[j],
    d = artPanel("Manage source");
  fillTool(
    d,
    `<div class="growForm"><b>${enc(s.name)} · ${s.active ? "Connected" : "Revoked"}</b>
 ${
   s.kind === "Webhook"
     ? `${s.active ? webhookCard(j) : ""}<div class="growNote"><b>Agency setup · preview</b>
 <small>Signing key v${s.version} · masked · Send a signed timestamp, event_id, campaign_id, full_name, mobile and message. No real credentials.</small></div>`
     : "Read-only Meta demo"
 }
 ${sourceCampaigns(j)
   .map(([c, i]) =>
     gButton(
       enc(c.title) + " · " + enc(c.key),
       "this.closest('dialog').close();showPromo(" + i + ")",
     ),
   )
   .join("")}
 ${s.active ? gButton("Map another campaign", "mapSource(this.closest('dialog'),leadSources()[" + j + "]," + j + ")", "primary") : ""}
 <details><summary>Connection controls</summary>
 ${s.active && s.kind === "Webhook" ? gButton("Rotate demo key", "changeSource(" + j + ",'rotate')") : ""}
 ${gButton(s.active ? "Revoke access" : "Reconnect demo", "changeSource(" + j + ",'toggle')")}</details>
 <b>Recent deliveries</b>${
   s.log
     .slice(-6)
     .reverse()
     .map((l) => "<small>" + enc(l.text) + "</small>")
     .join("") || "No deliveries yet"
 }</div>`,
  );
}
function changeSource(j, cmd) {
  if (!owner()) return;
  const s = leadSources()[j];
  if (
    !confirm(
      "Change access for all mapped campaigns? Existing leads stay in your inbox.",
    )
  )
    return;
  if (cmd === "toggle") s.active = !s.active;
  s.version++;
  document.querySelector("dialog[open]").close();
  save("Source access updated");
  manageLeadSource(j);
}
function externalDetail(i) {
  const c = growth().promos[i],
    s = leadSources()[c.sourceId],
    d = data.funnelDefs[c.funnelId];
  return growthPair(
    wrap(
      enc(c.title),
      `<div class="growNote"><b>${c.platform} · Externally managed</b><p>${enc(s.name)} · ${enc(c.key)} · ${s.active ? "Connected" : "Revoked"}</p>
 <small>${enc(funnelName(d))} → ${enc(stageName(d, d.keys.at(-1)))} · ${enc(c.route)} when permitted</small></div>
 ${s.active && s.kind === "Webhook" ? button("Test webhook delivery", "testWebhook(" + i + ")", "primary") : ""}
 <div class="relLinks">${button("Manage source", "manageLeadSource(" + c.sourceId + ")", "link")}${button("View funnel", "openFunnel(" + c.funnelId + "," + i + ")", "link")}</div>
 ${
   s.active
     ? `<form class="growForm" onsubmit="receiveDemo(event,${i},${s.version})">
 ${gSelect("Test lead delivery", "scenario", optionsFor(["New lead", "Verified WhatsApp reply permission", "Replay last lead", "Invalid authentication", "Unknown campaign", "Missing phone"]))}
 <small>Sample data only. Accepted leads enter the shared Inbox.</small>${submit("Run test")}</form>`
     : ""
 }
 <p role="status">${enc(s.log.at(-1)?.text || "")}</p>${button("All campaigns", "go('Campaigns')", "link")}`,
    ),
    wrap(
      "Campaign results",
      campaignMetrics(c, i) +
        `<form class="growForm" onsubmit="saveExternalCost(event,${i})">
 ${s.kind === "Meta" ? `<p>Demo spend sync · ${money(c.cost)}</p>` : '<label>Ad spend · ₹<input type="number" min="0" required name="cost" value="' + (c.cost ?? "") + '"></label>'}
 <label>Other costs including fulfilment · ₹<input type="number" min="0" name="extras" value="${c.extras ?? ""}"></label>
 ${submit("Save costs")}</form>${button("Compare platforms", "go('Performance')", "link")}`,
    ),
  );
}
function saveExternalCost(e, i) {
  e.preventDefault();
  if (!owner()) return;
  const c = growth().promos[i],
    a = e.target.elements;
  if (a.cost) c.cost = +a.cost.value;
  c.extras = a.extras.value === "" ? null : +a.extras.value;
  save("Campaign costs updated");
}
function receiveDemo(e, i, version, sample) {
  e?.preventDefault();
  if (!owner()) return;
  const c = growth().promos[i],
    s = leadSources()[c.sourceId],
    scenario = sample ? "New lead" : e.target.elements.scenario.value;
  const fail = (msg) => {
    s.log.push({ text: c.key + " · " + msg });
    save(msg);
  };
  if (
    !s.active ||
    version !== s.version ||
    scenario === "Invalid authentication"
  )
    return fail("Authentication rejected");
  const previous = s.log.findLast((l) => l.ok && l.i === i);
  const id =
    sample?.event_id ??
    (scenario === "Replay last lead" ? previous?.id : s.log.length + 1);
  if (!id) return fail("Run a new lead first");
  if (s.log.some((l) => l.ok && String(l.id) === String(id)))
    return fail("Duplicate ignored");
  const key = scenario === "Unknown campaign" ? null : c.key;
  const match = sourceCampaigns(c.sourceId).find(
    ([campaign]) => campaign.key === key && campaign.platform === c.platform,
  );
  if (!match) return fail("Unmapped campaign · review source");
  const record = {
    ...(sample || leadFixture),
    reply_allowed: scenario === "Verified WhatsApp reply permission",
  };
  if (scenario === "Missing phone") delete record.mobile;
  const [name, phone, request] = match[0].mapping.map((k) => record[k]);
  if (!phone) return fail("Missing phone · check field mapping");
  const allowed = record.reply_allowed === true;
  const route =
    allowed && agentChoices().includes(c.route) ? c.route : "Team inbox";
  s.log.push({ ok: true, i, id, text: c.key + " · Event " + id + " accepted" });
  acceptEnquiry(
    {
      name,
      originPhone: phone,
      requestText: request,
      lang: data.lang,
      source: c.platform,
      promo: i,
      funnelId: c.funnelId,
      assignee: 0,
      chat: allowed,
      permissions: [
        allowed
          ? "Demo form · WhatsApp reply only"
          : "No verified permission · staff review only",
      ],
      task: allowed
        ? "Review enquiry · " + route
        : "Review permission · Team inbox",
      thread: [
        c.platform + " · " + c.title + " · " + c.key,
        "Customer · " + request,
        "Source · " + s.name + " · Event " + id,
      ],
    },
    c.platform,
  );
}
function campaignMetrics(c, i, group) {
  const rows = group || [{ c, i }];
  const leads = people().filter((p) =>
    rows.some(
      (x) => p.promo === x.i && (x.k === undefined || x.k === p.promoChannel),
    ),
  );
  const net = charges()
    .filter((r) => leads.includes(people()[r.i]))
    .reduce((n, r) => n + r.paid - r.refund, 0);
  const known = rows.every((x) => x.c.cost != null),
    complete = known && rows.every((x) => x.c.extras != null);
  const spend = rows.reduce((n, x) => n + (x.c.cost || 0), 0),
    cost = spend + rows.reduce((n, x) => n + (x.c.extras || 0), 0);
  return `<div class="growRow"><b>${leads.length} ${leads.length === 1 ? "enquiry" : "enquiries"} · ${leads.filter((p) => p.time).length} booked</b>
 <small>${money(net)} net collected · ${known ? money(spend) + " spend" : "Spend missing"}</small>
 <strong>ROAS ${known && spend ? (net / spend).toFixed(2) + "×" : "—"} · ROI ${complete && cost ? (((net - cost) * 100) / cost).toFixed(1) + "%" : "—"}</strong></div>`;
}
function platformResults() {
  const platforms = new Map();
  growth().promos.forEach((c, i) => {
    for (const k of c.external ? [undefined] : c.channels) {
      const key = c.external ? c.platform : growthChannels[k];
      if (!platforms.has(key)) platforms.set(key, []);
      platforms.get(key).push({
        i,
        k,
        c: c.external ? c : { cost: c.spend[k] || 0, extras: null },
      });
    }
  });
  return wrap(
    "Cross-platform returns",
    `<small>All sample dates · INR · Original campaign</small><div class="platformGrid">
 ${[...platforms]
   .map(
     ([
       name,
       list,
     ]) => `<details open><summary>${enc(name)}</summary>${campaignMetrics(null, null, list)}
 ${list.map((x) => button(enc(campaignLabel(growth().promos[x.i])), "showPromo(" + x.i + ")", "link")).join("")}</details>`,
   )
   .join("")}
 </div><details><summary>How returns are calculated</summary><p>ROAS divides net collections after refunds by ad spend. Estimated cash ROI subtracts all recorded costs from net collections and divides by those costs. Enter other costs for every campaign in a platform to see ROI. Missing costs or a zero denominator show a dash. Unpaid bookings add no cash.</p></details>`,
  );
}

function campaignLabel(c) {
  return c.external ? c.title + " · " + c.key : c.title;
}

function startWebhook() {
  const d = artPanel("Collect leads by webhook");
  d.guidedWebhook = true;
  startSource(d.querySelector("button"), "Webhook");
}
function webhookAddress(j) {
  return (
    "https://demo.invalid/in/" +
    [clientIndex + 1, locationIndex + 1, j + 1].join("/")
  );
}
function webhookCard(j) {
  return `<div class="growNote webhookCard"><b>Webhook URL · POST</b>
 <p>Use this address in your form tool or give it to your agency.</p>
 <input readonly aria-label="Webhook URL" value="${webhookAddress(j)}" onclick="this.select()">
 ${gButton("Copy URL", "copyHook(this)", "link")}<small role="status"></small>
 <small>Preview only. This address cannot receive live data.</small></div>`;
}
async function copyHook(el) {
  const field = el.closest(".webhookCard,form").querySelector("input,textarea"),
    status = el.parentElement.querySelector("[role=status]");
  try {
    await navigator.clipboard.writeText(field.value);
    status.textContent = "Copied";
  } catch {
    field.focus();
    field.select();
    status.textContent = "Selected · use your device’s Copy command.";
  }
}
function testWebhook(i) {
  if (!owner()) return;
  const c = growth().promos[i],
    j = c.sourceId,
    s = leadSources()[j],
    version = s.version;
  if (!s.active) return;
  const d = artPanel("Test webhook delivery");
  const sample = {
    event_id: "sample-" + (s.log.length + 1),
    platform: c.platform,
    campaign_id: c.key,
    full_name: leadFixture.full_name,
    mobile: leadFixture.mobile,
    message: leadFixture.message,
  };
  fillTool(
    d,
    `<div class="growForm">
 <small>3 of 3 · Check delivery at ${enc(branch().name)}</small>
 ${webhookCard(j)}
 <details><summary>Instructions for your agency</summary><p>Send one JSON object per enquiry. Use the exact platform and campaign ID below. Reuse event_id only when retrying the same delivery.</p>
 <p>Signing key v${version} · masked. The sender signs the timestamp and raw body. Include the timestamp and signature in the request headers. This preview simulates authentication.</p></details>
 <form class="growForm">
 <div><b>${enc(c.title)} · ${enc(c.platform)}</b><p>Check where a sample enquiry will go before adding it to Inbox.</p></div>
 <details><summary>Edit sample and signature</summary><div class="growForm">
 <label>Sample enquiry · fictional data only<textarea rows="9" maxlength="3000" spellcheck="false" name="payload">${enc(JSON.stringify(sample, null, 2))}</textarea></label>
 <div>${gButton("Copy sample", "copyHook(this)", "link")}<small role="status"></small></div>
 ${gSelect("Simulate signature", "signature", optionsFor(["Valid", "Invalid"]))}
 </div></details>
 ${submit("Check delivery")}
 </form><div role="status" class="hookResult"></div></div>`,
  );
  const form = d.querySelector("form"),
    out = d.querySelector(".hookResult");
  form.oninput = () => out.replaceChildren();
  form.onsubmit = (e) => {
    e.preventDefault();
    const reject = (msg) => {
      out.textContent = msg;
      s.log.push({ text: c.key + " · Test · " + msg });
      persistPortfolio();
      out.scrollIntoView({ block: "nearest" });
    };
    if (
      !s.active ||
      version !== s.version ||
      form.elements.signature.value !== "Valid"
    )
      return reject(
        "Authentication rejected · check the signing key and timestamp.",
      );
    let x;
    try {
      x = JSON.parse(form.elements.payload.value);
    } catch {
      return reject("Check JSON syntax and try again.");
    }
    if (
      !x ||
      typeof x.event_id !== "string" ||
      !/^[a-zA-Z0-9_.-]{1,80}$/.test(x.event_id)
    )
      return reject(
        "Supply a short event_id using letters, digits, dots, underscores or hyphens.",
      );
    if (x.campaign_id !== c.key || x.platform !== c.platform)
      return reject(
        "Check platform and campaign ID. Expected " +
          c.platform +
          " · " +
          c.key,
      );
    if (s.log.some((l) => l.ok && String(l.id) === x.event_id))
      return reject("Duplicate ignored · this event is already in Inbox.");
    const [name, phone, request] = c.mapping.map((k) =>
      typeof x[k] === "string" ? x[k].trim() : "",
    );
    if (!/^\d{10}$/.test(phone))
      return reject("Use a 10-digit sample number in " + c.mapping[1] + ".");
    if (!name || !request || name.length > 80 || request.length > 500)
      return reject(
        "Include a name (up to 80 characters) and request (up to 500 characters).",
      );
    out.innerHTML = `<div class="growNote"><b>Ready for Inbox · ${enc(name)}</b><p>${enc(phone)} · ${enc(request)}</p><p>${enc(c.title)} → ${enc(funnelName(data.funnelDefs[c.funnelId]))} → Team inbox</p><small>No verified consent. Staff review only. No messages or calls.</small></div>${gButton("Add test lead to Inbox", "", "primary")}`;
    out.querySelector("button").onclick = () => {
      if (!owner() || !s.active || version !== s.version) return;
      d.close();
      receiveDemo(null, i, version, x);
    };
    out.scrollIntoView({ block: "nearest" });
  };
}
