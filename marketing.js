// Local campaign scenarios. Sample cohorts never enter the customer register.
let marketingTab = "list",
  planIndex = 0;
const goals = ["Book appointments", "Sell products", "Request quotes"];
const destinations = ["WhatsApp", "Website form", "Lead form"];
function plans() {
  if (!data.marketing) {
    const retail = business().type === "Retail";
    const offer = retail ? "Weekend collection" : "Weekend consultation";
    data.marketing = data.fresh
      ? []
      : [
          {
            offer,
            goal: goals[retail ? 1 : 0],
            channel: destinations[0],
            audience: "Local customers near " + branch().name,
            copy: offer + " · Ask us about options today.",
            daily: 500,
            cap: 3500,
            status: "Running",
            targets: [
              { name: "Facebook", placement: "Feed", share: 60, limit: 2100 },
              {
                name: "Instagram",
                placement: "Stories",
                share: 40,
                limit: 1400,
              },
            ],
            periods: [
              {
                byPlatform: [
                  {
                    name: "Facebook",
                    spend: 288,
                    leads: 7,
                    wins: 1,
                    revenue: 1000,
                    cost: 600,
                    fees: 45,
                  },
                  {
                    name: "Instagram",
                    spend: 192,
                    leads: 5,
                    wins: 1,
                    revenue: 1000,
                    cost: 600,
                    fees: 35,
                  },
                ],
                spend: 480,
                leads: 12,
                wins: 2,
                revenue: 2000,
                cost: 1200,
                fees: 80,
                version: 1,
              },
            ],
            version: 1,
            log: ["Owner approved sample launch · ₹500/day · ₹3,500 total"],
          },
        ];
    if (data.marketing.length) suggestPlan(data.marketing[0]);
  }
  return data.marketing;
}
function campaignTotals(periods) {
  const t = { spend: 0, leads: 0, wins: 0, revenue: 0, cost: 0, fees: 0 };
  for (const p of periods) for (const k of Object.keys(t)) t[k] += p[k];
  const investment = t.spend + t.fees;
  return {
    ...t,
    investment,
    net: t.revenue - t.cost - investment,
    roi: investment
      ? Math.round((100 * (t.revenue - t.cost - investment)) / investment) + "%"
      : "—",
    roas: t.spend ? (t.revenue / t.spend).toFixed(2) + "×" : "—",
  };
}
function resultStrip(t) {
  return (
    '<div class="growthMetrics">' +
    [
      ["Ad spend", money(t.spend)],
      ["Revenue", money(t.revenue)],
      ["ROAS", t.roas],
      ["ROI", t.roi],
    ]
      .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
      .join("") +
    "</div>"
  );
}
function reviewPendingPlans() {
  const i = plans().findIndex((p) => p.pending);
  if (go("Campaigns") && i >= 0) marketingOpen("plans", i);
}
function marketingSummary() {
  const list = plans(),
    pending = list.filter((p) => p.pending).length;
  return (
    "<section>" +
    wrap(
      "Campaign returns · simulation",
      resultStrip(campaignTotals(list.flatMap((p) => p.periods))) +
        "<small>Sample results only · excluded from business totals</small>" +
        button(
          "Review campaigns (" + pending + " pending)",
          "reviewPendingPlans()",
          "link",
        ),
    ) +
    "</section>"
  );
}
function marketingOpen(tab, index = planIndex) {
  if (!owner() || !mayLeave()) return;
  editing = false;
  marketingTab = tab;
  planIndex = index;
  campaignSection = "Overview";
  render();
  window.scrollTo(0, 0);
}
function currentPlan() {
  return owner() && page === "Campaigns" ? plans()[planIndex] : null;
}
function marketingView() {
  if (marketingTab === "sources") return campaignView();
  if (marketingTab === "edit" && currentPlan()?.builder)
    return campaignEditor();
  if (marketingTab === "plans" && currentPlan())
    return campaignDetail(currentPlan());
  return wrap(
    "Campaigns at " + enc(branch().name),
    '<div class="relLinks">' +
      button("New campaign", "newCampaign()", "primary") +
      button("Source spend", "marketingOpen('sources')") +
      button("Media library", "go('Media library')", "link") +
      "</div><small>Simulation only · No ads, charges or messages.</small>" +
      (plans()
        .map(
          (p, i) =>
            `<button class="planRow" onclick="${!p.version && p.builder ? "marketingOpen('edit'," + i + ")" : "marketingOpen('plans'," + i + ")"}"><strong>${enc(p.builder?.offer || p.offer || "Untitled campaign")}</strong>${tag(p.builder ? "Draft saved" : p.pending ? "Review needed" : p.status, !!(p.builder || p.pending))}<small>${enc(p.channel)} · ${p.status} · ${campaignTotals(p.periods).roi} ROI</small></button>`,
        )
        .reverse()
        .join("") ||
        "<p>Start with a goal and add your own photo or video.</p>"),
  );
}
function planDetail(p) {
  const t = campaignTotals(p.periods),
    remaining = p.cap - t.spend;

  const versions = Array.from(new Set(p.periods.map((d) => d.version)))
    .map((v) => {
      const group = p.periods.filter((d) => d.version === v),
        r = campaignTotals(group);
      return item(
        "v" + v + " · " + group.length + " days · " + r.wins + " verified",
        money(r.spend) + " ads · " + r.roi + " ROI",
      );
    })
    .join("");
  const metrics = `<p>${tag(p.status)} · ${enc(p.goal)} · ${enc(p.channel)}</p><small>Audience · ${enc(p.audience)}</small>
 ${
   p.version
     ? resultStrip(t) +
       `<p>${t.leads} enquiries → ${t.wins} verified ${p.goal === goals[0] ? "visits" : "orders"} · ${money(remaining)} ad budget left</p>
 <progress max="${p.cap}" value="${t.spend}" aria-label="Ad budget used"></progress>
 ${platformReport(p)}<details><summary>How returns are calculated</summary>
 <p>Illustrative first-touch campaign attribution. Each outcome counts once. Bookings and quotes alone earn no revenue.</p>
 ${item("Delivery costs", money(t.cost))}${item("AI and messaging", money(t.fees))}${item("Net contribution", money(t.net))}${item("Cost per outcome", t.wins ? money(t.investment / t.wins) : "—")}
 <p>ROAS = revenue ÷ ad spend. ROI = net contribution ÷ (ads + AI and messaging). Fixed overhead excluded. These figures show attributed returns, not incremental lift.</p></details>
 <details><summary>Compare versions</summary>${versions}<small>Different days and audiences can affect results. A change in ROI alone cannot establish cause.</small></details>
 <details><summary>Daily results · ${p.periods.length} sample days</summary>${p.periods.map((d, i) => item("Day " + (i + 1) + " · v" + d.version + " · " + d.leads + " enquiries · " + d.wins + " verified", money(d.spend) + " ads · " + campaignTotals([d]).roi + " ROI")).join("")}</details>`
     : ""
 }`;
  return metrics;
}
function rejectPlan() {
  const p = currentPlan();
  if (!p?.pending) return;
  p.log.push(
    "Owner declined · " +
      p.pending.why +
      " · " +
      p.pending.copy +
      " · " +
      money(p.pending.daily) +
      "/day",
  );
  p.declined = p.pending;
  delete p.pending;
  save("Declined. No changes applied.");
  showPanel();
}
function revisePlan() {
  const p = currentPlan();
  if (!p?.declined) return;
  p.pending = p.declined;
  delete p.declined;
  save("Draft reopened.");
  showPanel();
}
function startScheduled() {
  const p = currentPlan();
  if (p?.status !== "Scheduled") return;
  p.status = "Running";
  p.log.push("Started on the next simulated day");
  save("Campaign started in this browser.");
}
function pausePlan() {
  const p = currentPlan();
  if (!p?.version || !mayLeave()) return;
  p.status = p.status === "Running" ? "Paused" : "Running";
  p.log.push("Owner · " + p.status);
  save("Campaign " + p.status.toLowerCase());
  showPanel();
}
function sampleDay() {
  const p = currentPlan();
  if (p?.pending || p?.status !== "Running" || !mayLeave()) return;
  const spend = Math.min(p.daily, p.cap - campaignTotals(p.periods).spend);
  if (spend <= 0) return;
  const byPlatform = platformDay(p, spend);
  const { leads, wins, revenue, cost, fees } = campaignTotals(byPlatform);
  const day = {
    byPlatform,
    spend,
    leads,
    wins,
    revenue,
    cost,
    fees,
    version: p.version,
    art: p.ads?.length ? p.ads[p.periods.length % p.ads.length] : p.art,
  };
  p.periods.push(day);
  if (campaignTotals(p.periods).spend >= p.cap || p.periods.length >= p.days) {
    p.status = "Completed";
    delete p.pending;
    delete p.builder;
    p.log.push("Stopped at the approved spend or duration limit.");
  } else if (!p.pending && !p.builder) suggestPlan(p);
  save("Simulated day " + p.periods.length + " · No real spend.");
  showPanel();
}
function suggestPlan(p) {
  const day = p.periods.at(-1),
    t = campaignTotals([day]),
    weak = t.net <= 0;
  const options = [
    ["Choose a convenient time", "Ask about our next opening"],
    ["Ask about availability", "Explore your options"],
    ["Tell us what you need", "Ask for a tailored estimate"],
  ][goals.indexOf(p.goal)];
  const cta = options.find((x) => !p.copy.includes(x)) || options[0];
  p.pending = {
    daily: weak ? Math.max(1, Math.floor(p.daily * 0.8)) : p.daily,
    copy: p.offer + " · " + cta + " at " + branch().name + ".",
    why:
      "Day " +
      p.periods.length +
      " · " +
      day.leads +
      " enquiries, " +
      day.wins +
      " verified, " +
      t.roi +
      " ROI. " +
      (weak
        ? "Reduce daily exposure by about 20% and test a clearer invitation."
        : "Keep the daily limit and test a new invitation.") +
      " One day is too little to predict uplift.",
  };
}

// The builder is a private working copy. Only final review replaces the active revision.
let campaignSection = "Overview";
let draftStorageOK = true;
const steps = [
  "Goal",
  "Platforms",
  "Audience",
  "Ads",
  "Conversations",
  "Budget",
  "Review",
];
function newCampaign(media = "") {
  if (!owner() || !mayLeave()) return;
  const p = {
    offer: "",
    goal: goals[business().type === "Retail" ? 1 : 0],
    audience: "Local customers near " + branch().name,
    channel: destinations[0],
    daily: 500,
    cap: 3500,
    status: "Draft",
    version: 0,
    periods: [],
    log: [],
  };
  planIndex = plans().push(p) - 1;
  beginCampaign(0, media);
}
function beginCampaign(step = 0, media = "") {
  const p = currentPlan();
  if (!p || p.status === "Completed") return;
  if (!p.builder) {
    const q = p.pending || {},
      indices = p.ads?.length ? p.ads : [q.art ?? p.art];
    const ads = indices.map((i) => {
      const old = artStore().works[i];
      const a = old
        ? structuredClone(old)
        : makeArt(p.offer, media, "Photo", goals.indexOf(p.goal));
      if (!hasUpload(a)) a.media = "";
      a.format = artStore().media.find((m) => m.id === a.media)?.video
        ? "Video"
        : "Photo";
      a.state = "Draft";
      a.parent = i ?? null;
      return a;
    });
    if (q.copy || (!p.ads && p.copy)) ads[0].caption = q.copy || p.copy;
    p.builder = {
      stepVersion: 2,
      targets: structuredClone(p.targets),
      customised: !!p.version || !!q.copy,
      offer: p.offer,
      goal: p.goal,
      channel: p.channel,
      audience: p.audience,
      ads,
      active: 0,
      step,
      agent: p.agent || "Team inbox",
      qualify: p.qualify || "Ask about needs",
      follow: p.follow || "Create a staff task",
      cap: p.cap,
      daily: q.daily ?? p.daily,
      start: p.start || "On approval",
      days: p.days ?? p.periods.length + 7,
    };
  }
  initTargets(p.builder);
  marketingTab = "edit";
  storeBuilder();
  render();
  window.scrollTo(0, 0);
}
function storeBuilder() {
  editing = false;
  try {
    persistPortfolio();
    draftStorageOK = true;
    if ($("draftState")) $("draftState").textContent = "Saved in this browser";
  } catch {
    draftStorageOK = false;
    if ($("draftState"))
      $("draftState").textContent = "Session only · storage full";
  }
}
function agentChoices() {
  return [
    "Team inbox",
    ...config()
      .live.agents.filter((a) => a?.enabled)
      .map((a) => a.name),
  ];
}
function builderInput(event) {
  event.stopPropagation();
  const b = currentPlan().builder,
    a = b.ads[b.active],
    { name, value } = event.target;
  if (networkInput(event.target, b)) return;
  if (!name || name === "confirmLaunch") return;
  if (b.step === 3) {
    b.customised = true;
    a[name] = value;
    if (name === "media") {
      a.format = artStore().media.find((m) => m.id === value)?.video
        ? "Video"
        : "Photo";
      $("liveAd").innerHTML = draftPreviews(b, a);
      showMedia();
    } else {
      const node = $("liveAd").querySelector(
        ".adFrame " + { headline: "strong", caption: "p", cta: "span" }[name],
      );
      if (node) node.textContent = value;
      if ($("targetPreview")) {
        $("targetPreview").innerHTML = platformPreviews(b, a);
        showMedia();
      }
    }
  } else {
    b[name] = ["days", "daily", "cap"].includes(name) ? Number(value) : value;
    if (b.step === 0 && !b.customised) {
      const initial = makeArt(
        b.offer,
        a.media,
        a.format,
        goals.indexOf(b.goal),
        a.kit,
      );
      Object.assign(a, initial);
    }
    if ($("budgetReadout")) $("budgetReadout").innerHTML = budgetReadout(b);
    const summary = $("briefSummary");
    if (summary) summary.innerHTML = briefSummary(b);
  }
  storeBuilder();
}
function briefSummary(b) {
  return (
    item("Offer", enc(b.offer || "To be decided")) +
    item("Goal", enc(b.goal)) +
    item("Audience", enc(b.audience)) +
    item(
      "Platforms",
      b.targets.map((t) => t.name).join(", ") || "Choose at least one",
    ) +
    item("Default destination", enc(b.channel)) +
    item("Replies", enc(b.agent)) +
    item("Daily maximum", money(b.daily)) +
    item("Total limit", money(b.cap)) +
    item("Start", enc(b.start)) +
    item("Duration", b.days + " days")
  );
}
function campaignStep(n) {
  const b = currentPlan().builder;
  b.step = n;
  storeBuilder();
  render();
  window.scrollTo(0, 0);
}
function switchAd(n) {
  const b = currentPlan().builder;
  if (n === -1) {
    if (b.ads.length === 1) return;
    b.ads.splice(b.active, 1);
    n = Math.max(0, b.active - 1);
  }
  if (n === b.ads.length) b.ads.push(structuredClone(b.ads[b.active]));
  b.active = n;
  b.customised = true;
  campaignStep(3);
}
function previewAd() {
  const d = artPanel("Placement preview");
  fillTool(
    d,
    draftPreviews(
      currentPlan().builder,
      currentPlan().builder.ads[currentPlan().builder.active],
    ),
  );
}
function adFields(b, a) {
  return `<div class="relLinks">${b.ads.map((_, i) => button("Ad " + (i + 1), "switchAd(" + i + ")", i === b.active ? "primary" : "")).join("")}
 ${button("+ Add variation", "switchAd(" + b.ads.length + ")", "link")}${b.ads.length > 1 ? button("Remove ad", "switchAd(-1)", "link") : ""}</div>
 ${mediaOptions("media", a.media)}
 ${field("Headline", "headline", a.headline)}
 <label>Ad text<textarea name="caption" required rows="3" maxlength="500">${enc(a.caption)}</textarea></label>
 ${field("Button text", "cta", a.cta)}
 <div class="relLinks">${button("Edit ad copy", "artChat()", "link")}${button("Preview placements", "previewAd()", "mobilePreview")}</div>
 <small>Brand · ${enc(a.kit.name)} · Uploaded files only</small>`;
}
function campaignEditor() {
  const p = currentPlan(),
    b = p.builder;
  initTargets(b);
  const n = b.step,
    a = b.ads[b.active];
  const num = (text, key, min, max) =>
    `<label>${text}<input type="number" name="${key}" required min="${min}" max="${max}" value="${b[key]}"></label>`;
  const spent = campaignTotals(p.periods).spend;
  const panels = [
    `<p>What would you like to promote at ${enc(branch().name)}?</p>${field("Product, service or offer", "offer", b.offer)}${choice("Goal", "goal", goals, b.goal)}<small>We’ll suggest a headline and button. You can edit both before launch.</small>`,
    n === 1 ? platformPicker(b) : "",
    field("Who should see this ad?", "audience", b.audience) +
      choice(
        "Where will enquiries come from?",
        "channel",
        destinations,
        b.channel,
      ),
    n === 3 ? adFields(b, a) : "",
    choice("Who replies?", "agent", agentChoices(), b.agent) +
      choice(
        "First question",
        "qualify",
        ["Ask about needs", "Ask about budget", "Ask about preferred time"],
        b.qualify,
      ) +
      choice(
        "Next step",
        "follow",
        [
          "Create a staff task",
          "Offer available appointments",
          "Prepare a quote",
        ],
        b.follow,
      ) +
      "<small>Only respond to incoming enquiries. Follow-up messages require permission.</small>",
    (p.version
      ? ""
      : choice(
          "Start",
          "start",
          ["On approval", "Next simulated day"],
          b.start,
        )) +
      num("Total ad limit (₹)", "cap", spent + 1, 1000000) +
      num("Daily maximum (₹)", "daily", 1, 1000000) +
      num("Campaign duration in days", "days", p.periods.length + 1, 365) +
      `<small>${money(spent)} already spent over ${p.periods.length} simulated days. Stops at the first limit reached.</small>` +
      (n === 5 ? budgetFields(b) : ""),
    `<p>Review ${b.ads.length === 1 ? "your ad" : b.ads.length + " ads"} and spending limits. No real charges or messages.</p><div class="phoneSummary">${briefSummary(b)}${item("First question", enc(b.qualify))}${item("Next step", enc(b.follow))}</div>
 ${p.version && b.cap > p.cap ? '<p class="lineWarning">Total limit increases from ' + money(p.cap) + " to " + money(b.cap) + ".</p>" : ""}
 ${n === 6 ? targetSummary(b, true) : ""}<div id="finalAds">${b.ads.map((x, i) => "<h3>Ad " + (i + 1) + "</h3>" + platformPreviews(b, x)).join("")}
 <label><input type="checkbox" required name="confirmLaunch"> I approve these ads, conversation settings and spending limits for this simulation.</label>
 <button class="primary" data-final-approve disabled>${p.version ? "Approve changes" : "Approve launch"}</button></div>`,
  ];
  const main = `<div class="campaignProgress"><small>Step ${n + 1} of 7 · <span id="draftState">${draftStorageOK ? "Saved in this browser" : "Session only · storage full"}</span></small><progress max="7" value="${n + 1}"></progress></div>
 <form id="campaignForm" oninput="builderInput(event)" onsubmit="advanceCampaign(event)" class="growthDetail">
 ${panels[n]}${n === 0 && !p.version ? button("Discard draft", "discardNewCampaign()", "link") : ""}<p role="status" id="campaignError"></p>
 <div class="campaignNav">${n ? button("Back", "campaignStep(" + (n - 1) + ")") : ""}${button("Save & exit", "marketingOpen('list')", "link")}${n < 6 ? submit("Continue") : ""}</div></form>`;
  const side =
    n === 3
      ? `<div id="liveAd">${draftPreviews(b, a)}</div>`
      : `<div id="briefSummary">${briefSummary(b)}${n === 6 ? item("First question", enc(b.qualify)) + item("Next step", enc(b.follow)) : ""}</div><p>Simulation only. No ads, charges or messages.</p>`;
  return two(
    wrap(steps[n], main),
    wrap(n === 3 ? "Live preview" : "Campaign summary", side),
  );
}
function advanceCampaign(e) {
  e.preventDefault();
  const p = currentPlan(),
    b = p.builder;
  if (!owner()) return;
  if (!b.targets.length) {
    campaignStep(1);
    $("campaignError").textContent = "Choose at least one platform.";
    return;
  }
  if (b.step >= 5 && !allocation(b).valid) {
    campaignStep(5);
    $("campaignError").textContent = "Check the platform split before review.";
    return;
  }
  if (b.step === 3 || b.step === 6) {
    if (
      b.targets.some(
        (t) => t.name === "YouTube" || t.placement === "Video feed",
      ) &&
      b.ads.some(
        (ad) => !artStore().media.find((m) => m.id === ad.media)?.video,
      )
    ) {
      campaignStep(3);
      $("campaignError").textContent =
        "Use a video for every ad or change the video placement under Platforms.";
      return;
    }
    const invalid = b.ads.findIndex(
      (a) =>
        !hasUpload(a) || ![a.headline, a.cta, a.caption].every((s) => s.trim()),
    );
    if (invalid >= 0) {
      b.active = invalid;
      campaignStep(3);
      $("campaignError").textContent =
        "Complete the upload and text for Ad " + (invalid + 1) + ".";
      return;
    }
  }
  if (
    b.step >= 5 &&
    (b.cap <= campaignTotals(p.periods).spend || b.days <= p.periods.length)
  ) {
    campaignStep(5);
    $("campaignError").textContent =
      "Review the limits against the latest campaign results.";
    return;
  }
  if (b.step >= 5 && b.daily > b.cap) {
    $("campaignError").textContent =
      "Daily spend cannot exceed the total limit.";
    return;
  }
  if (b.step < 6) {
    campaignStep(b.step + 1);
    return;
  }
  if (
    !e.target.elements.confirmLaunch.checked ||
    e.target.querySelector("[data-final-approve]").disabled
  )
    return;
  if (!agentChoices().includes(b.agent)) {
    b.agent = "Team inbox";
    campaignStep(4);
    $("campaignError").textContent =
      "Your agent is unavailable. Review who replies.";
    return;
  }
  const limits = allocation(b).amounts;
  b.targets.forEach((t, i) => (t.limit = limits[i]));
  const { ads, step, active, customised, ...values } = b;
  const ids = ads.map(
    (ad) =>
      artStore().works.push({ ...structuredClone(ad), state: "Approved" }) - 1,
  );
  Object.assign(p, values, {
    ads: ids,
    art: ids[0],
    copy: ads[0].caption,
    version: p.version + 1,
  });
  if (p.status === "Draft")
    p.status = b.start === "Next simulated day" ? "Scheduled" : "Running";
  (p.revisions ??= []).push({
    ...values,
    ads: ids,
    version: p.version,
    by: "Owner",
    at: new Date().toISOString(),
  });
  p.log.push(
    "Owner approved v" +
      p.version +
      " · " +
      ids.map((i) => "Ad #" + (i + 1)).join(", ") +
      " · " +
      money(p.daily) +
      "/day · " +
      money(p.cap) +
      " total · " +
      p.days +
      " days · " +
      p.targets.map((t) => t.name + " " + t.share + "%").join(", "),
  );
  delete p.builder;
  delete p.pending;
  delete p.declined;
  marketingTab = "plans";
  campaignSection = "Overview";
  save("Campaign approved in this browser.");
  window.scrollTo(0, 0);
}
function campaignIds(p) {
  return [
    ...new Set([
      ...p.periods.map((r) => r.art),
      ...(p.revisions || []).flatMap((r) => r.ads),
      ...(p.ads || [p.art]),
    ]),
  ].filter((id) => hasUpload(artStore().works[id]));
}
function discardNewCampaign() {
  const p = currentPlan();
  if (
    !p?.builder ||
    p.version ||
    !confirm(
      "Discard this draft campaign? Uploaded files will stay in the library.",
    )
  )
    return;
  plans().splice(planIndex, 1);
  marketingTab = "list";
  planIndex = 0;
  save("Draft removed.");
}
function discardCampaignDraft() {
  const p = currentPlan();
  if (!p?.builder || !confirm("Discard these unpublished edits?")) return;
  delete p.builder;
  save("Changes discarded. Approved settings are unchanged.");
}
function campaignDetail(p) {
  const tabs = ["Overview", "Ads", "Conversations", "Performance", "History"];
  const i = tabs.indexOf(campaignSection),
    ids = campaignIds(p),
    t = campaignTotals(p.periods);
  const actions =
    p.status === "Completed"
      ? ""
      : button(
          p.builder
            ? "Resume draft"
            : p.pending
              ? "Review changes"
              : "Edit campaign",
          "beginCampaign(" + (i === 1 ? 3 : i === 2 ? 4 : 0) + ")",
          "primary",
        );
  const proposal = p.pending
    ? `<div class="proposal"><strong>${p.version ? "Suggested update" : "Saved proposal"}</strong><p>${enc(p.pending.why)}</p><p>${enc(p.pending.copy)} · ${money(p.pending.daily)}/day</p>${!p.builder ? button("Decline", "rejectPlan()") : ""}</div>`
    : "";
  const overview =
    resultStrip(t) +
    item("Daily maximum", money(p.daily)) +
    item("Budget left", money(p.cap - t.spend)) +
    item(
      "Schedule",
      p.periods.length + " days used" + (p.days ? " of " + p.days : ""),
    ) +
    targetSummary(p) +
    proposal +
    (p.status === "Scheduled"
      ? button("Advance to start day", "startScheduled()", "primary")
      : p.version && p.status !== "Completed"
        ? '<div class="relLinks">' +
          (!p.pending && p.status === "Running"
            ? button("Simulate next day", "sampleDay()", "primary")
            : "") +
          button(
            p.status === "Paused" ? "Resume campaign" : "Pause campaign",
            "pausePlan()",
          ) +
          "</div>"
        : "") +
    (!p.version && p.declined ? button("Revise draft", "revisePlan()") : "");
  const ads =
    (ids.length > 1 ? button("Compare ads", "compareArt()", "primary") : "") +
    ((p.ads || [p.art])
      .filter((id) => ids.includes(id))
      .map(
        (id) =>
          "<h3>Ad #" +
          (id + 1) +
          "</h3>" +
          platformPreviews(p, artStore().works[id]),
      )
      .join("") ||
      "<p>No uploaded media for this older campaign. Add an upload when editing.</p>");
  const history =
    p.log
      .slice()
      .reverse()
      .map((entry) => "<p>" + enc(entry) + "</p>")
      .join("") || "No decisions yet.";
  const body = [
    overview,
    ads,
    item("Source", enc(p.channel)) +
      item("Replies", enc(p.agent || "Team inbox")) +
      item("First question", enc(p.qualify || "Ask about needs")) +
      item("Next step", enc(p.follow || "Create a staff task")),
    planDetail(p),
    history,
  ][i];
  return wrap(
    enc(p.offer || "Campaign"),
    button("← Campaigns", "marketingOpen('list')", "link") +
      tag(p.status) +
      actions +
      (p.builder
        ? button("Discard edits", "discardCampaignDraft()", "link")
        : "") +
      '<div class="relLinks">' +
      tabs
        .map((t) =>
          button(
            t,
            "campaignSection='" + t + "';render()",
            t === campaignSection ? "primary" : "",
          ),
        )
        .join("") +
      '</div><div class="growthDetail campaignBody">' +
      body +
      "</div>",
  );
}
