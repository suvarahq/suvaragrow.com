// Illustrative destinations and placements. No provider credentials or network calls.
const adPlatforms = {
  Facebook: ["Meta", "Feed", "Stories", "Reels"],
  Instagram: ["Meta", "Stories", "Feed", "Reels"],
  LinkedIn: ["LinkedIn", "Sponsored feed", "Video feed"],
  "Google Search": ["Google Ads", "Search results"],
  "Google Display": ["Google Ads", "Responsive display"],
  YouTube: ["Google Ads", "In-stream", "Shorts"],
};
function initTargets(b) {
  if (b.targets) return;
  if (!b.stepVersion && b.step > 0) b.step++;
  b.stepVersion = 2;
  b.channel = b.channel.includes("WhatsApp")
    ? destinations[0]
    : destinations[1];
  b.targets = ["Facebook", "Instagram"].map((name) => ({
    name,
    placement: adPlatforms[name][1],
    share: 50,
  }));
}
function platformPicker(b) {
  return (
    "<p>Choose where ads run. Facebook and Instagram share Meta. All accounts are simulated.</p>" +
    Object.entries(adPlatforms)
      .map(
        ([name, [provider]]) =>
          `<label class="network"><input type="checkbox" data-network="${name}" ${b.targets.some((t) => t.name === name) ? "checked" : ""}> ${name}<small>${provider}</small></label>`,
      )
      .join("") +
    '<div id="networkSettings">' +
    targetSettings(b) +
    "</div>"
  );
}
function targetSettings(b) {
  return b.targets
    .map((t, i) => {
      const [provider, ...places] = adPlatforms[t.name];
      const select = (key, label, options) =>
        choice(label, "target-" + i + "-" + key, options, t[key] || options[0]);
      const text = (key, label) =>
        `<label>${label}<input maxlength="120" name="target-${i}-${key}" value="${enc(t[key] || "")}" placeholder="Use campaign default"></label>`;
      return `<details><summary>${t.name} · Customize</summary>${select("account", "Demo ad account", [provider + " · Business", provider + " · Agency"])}${select("placement", "Placement", places)}${text("audience", "Audience override")}${text("headline", "Headline override")}${select("route", "Enquiry destination", ["Use default", ...destinations])}${t.name === "Google Search" ? text("keywords", "Search terms (defaults to offer)") : ""}${t.name === "LinkedIn" ? text("roles", "Job titles") : ""}</details>`;
    })
    .join("");
}
// Largest remainders preserve the exact integer total, including a partial final day.
function splitAmount(amount, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  if (!total) return weights.map(() => 0);
  const parts = weights.map((w) => Math.floor((w * amount) / total));
  const left = amount - parts.reduce((a, b) => a + b, 0);
  weights
    .map((w, i) => ({ i, r: (w * amount) % total }))
    .sort((a, b) => b.r - a.r)
    .slice(0, left)
    .forEach(({ i }) => parts[i]++);
  return parts;
}
function equalShares(b) {
  const parts = splitAmount(
    100,
    b.targets.map(() => 1),
  );
  b.targets.forEach((t, i) => (t.share = parts[i]));
}
function allocation(b) {
  const remaining = Math.max(
    0,
    b.cap - campaignTotals(currentPlan().periods).spend,
  );
  const shares = b.targets.map((t) => t.share);
  const sum = shares.reduce((a, v) => a + v, 0);
  const amounts = splitAmount(remaining, shares);
  const valid =
    sum === 100 &&
    shares.every((s) => Number.isInteger(s) && s > 0) &&
    amounts.every((v) => v >= 1);
  return { sum, remaining, amounts, valid };
}
function budgetReadout(b) {
  const { sum, remaining, amounts, valid } = allocation(b);
  return (
    `<strong>${sum}% of ${money(remaining)} remaining</strong>` +
    (valid
      ? b.targets.map((t, i) => item(t.name, money(amounts[i]))).join("")
      : '<p class="lineWarning">Allocate 100% in whole percentages with at least ₹1 per platform.</p>')
  );
}
function budgetFields(b) {
  return (
    "<h3>Split remaining budget</h3><small>Changing platforms resets the split. Previous spend stays unchanged.</small>" +
    b.targets
      .map(
        (t, i) =>
          `<label class="network">${t.name} %<input type="number" min="1" max="100" required name="target-${i}-share" value="${t.share}"></label>`,
      )
      .join("") +
    button(
      "Split evenly",
      "equalShares(currentPlan().builder);campaignStep(5)",
      "link",
    ) +
    '<div id="budgetReadout" aria-live="polite">' +
    budgetReadout(b) +
    "</div>"
  );
}
function networkInput(node, b) {
  const name = node.dataset.network;
  if (name) {
    if (node.checked) b.targets.push({ name, placement: adPlatforms[name][1] });
    else b.targets = b.targets.filter((t) => t.name !== name);
    equalShares(b);
    $("networkSettings").innerHTML = targetSettings(b);
  } else if (node.name.startsWith("target-")) {
    const [, i, key] = node.name.split("-");
    b.targets[i][key] = key === "share" ? Number(node.value) : node.value;
  } else return false;
  if ($("briefSummary")) $("briefSummary").innerHTML = briefSummary(b);
  if ($("budgetReadout")) $("budgetReadout").innerHTML = budgetReadout(b);
  storeBuilder();
  return true;
}
function targetSummary(b, review = false) {
  const amounts = review ? allocation(b).amounts : [];
  return (b.targets || [])
    .map((t, i) => {
      const details = [
        t.account || adPlatforms[t.name][0] + " · Business",
        t.audience || b.audience,
        t.route && t.route !== "Use default" ? t.route : b.channel,
        t.keywords || (t.name === "Google Search" ? b.offer : ""),
        t.roles,
        t.headline,
      ].filter(Boolean);
      return `<div class="targetInfo"><b>${t.name} · ${enc(t.placement)} · ${t.share}% · ${money(amounts[i] ?? t.limit)}</b><small>${details.map(enc).join(" · ")}</small></div>`;
    })
    .join("");
}
function platformDay(p, spend) {
  const targets = p.targets || [{ name: "Unattributed", limit: p.cap }];
  const balances = targets.map(
    (t) =>
      t.limit -
      p.periods
        .filter((d) => d.version === p.version)
        .reduce(
          (v, d) =>
            v +
            (d.byPlatform?.find((r) => r.name === t.name)?.spend ??
              (p.targets ? 0 : d.spend)),
          0,
        ),
  );
  return splitAmount(spend, balances).map((amount, i) => {
    const leads = Math.floor(amount / (40 + i * 4)),
      wins = Math.floor(leads / [5, 14, 7][(p.periods.length + i) % 3]);
    return {
      name: targets[i].name,
      spend: amount,
      leads,
      wins,
      revenue: wins * 1000,
      cost: wins * 600,
      fees: leads * 5,
    };
  });
}
function platformReport(p) {
  const rows = p.periods.flatMap(
    (d) => d.byPlatform || [{ ...d, name: "Unattributed" }],
  );
  const names = new Set([
    ...(p.targets || []).map((t) => t.name),
    ...rows.map((r) => r.name),
  ]);
  return (
    "<h3>Return by platform</h3><small>All versions · first touch · each verified outcome counted once</small>" +
    Array.from(names, (name) => {
      const r = campaignTotals(rows.filter((row) => row.name === name));
      return `<div class="targetInfo"><strong>${enc(name)} · ${r.roi} ROI</strong><small>${money(r.spend)} ads · ${r.leads} enquiries · ${r.wins} verified</small><small>${money(r.revenue)} revenue · ${r.roas} ROAS · ${money(r.net)} net</small></div>`;
    }).join("")
  );
}
function platformPreviews(b, a) {
  if (!b.targets) return placements(a);
  return b.targets
    .map((t) => {
      const ad = { ...a, headline: t.headline || a.headline };
      return `<details open class="placements" data-place="${enc(t.placement)}"><summary>${t.name} · ${enc(t.placement)}</summary>${t.name === "Google Search" ? `<div class="targetInfo"><small>Sponsored · ${enc(a.kit.name)}</small><strong>${enc(ad.headline)}</strong><p>${enc(ad.caption)}</p></div><small>Text only · upload retained with campaign</small><div hidden>${mediaNode(a.media)}</div>` : uploadedPreview(ad)}</details>`;
    })
    .join("");
}
function draftPreviews(b, a) {
  return (
    (b.targets.some((t) => adPlatforms[t.name][0] === "Meta")
      ? placements(a)
      : "") +
    '<div id="targetPreview">' +
    platformPreviews(b, a) +
    "</div>"
  );
}
