// Funnel stages are projections. Only source workflows can change evidence.
let funnelUI = {};
const funnelStages = {
  enquiry: [
    "Enquiry received",
    "One record per enquiry, including repeat visits from the same customer.",
  ],
  slot: [
    "Time selected",
    "A current appointment or a recorded hold, including expired holds.",
  ],
  advance: [
    "Advance captured",
    "Only payment-required attempts are eligible. A late payment cannot confirm a booking.",
  ],
  booking: [
    "Booking confirmed",
    "A current reservation. Cancellations remove it from this count.",
  ],
  visit: [
    "Visit attended",
    "Attendance confirmed in the register. Future appointments are still waiting.",
  ],
  reply: [
    "Staff replied",
    "A recorded staff reply in Inbox. AI suggestions and internal notes do not count.",
  ],
};
const funnelTemplates = [
  {
    name: "Appointment to visit",
    keys: ["enquiry", "slot", "advance", "booking", "visit"],
  },
  {
    name: "Confirmed booking",
    keys: ["enquiry", "slot", "advance", "booking"],
  },
  { name: "Enquiry response", keys: ["enquiry", "reply"] },
];
function initFunnels() {
  data.funnelDefs ??= funnelTemplates.map((x, template) => ({
    ...x,
    template,
    labels: {},
    version: 1,
  }));
  data.defaultFunnel ??= 0;
  for (const p of people()) p.funnelId ??= data.defaultFunnel;
}
function resolveFunnel(c, x) {
  for (const v of [c?.funnelId, c?.funnel, x?.funnel, data.defaultFunnel])
    if (data.funnelDefs[v]) return Number(v);
  return 0;
}
function recommendTemplate(q) {
  return /attend|visit|show up/i.test(q)
    ? 0
    : /reply|respond|answer|quote|question|callback|support/i.test(q)
      ? 2
      : /confirm|reserv|registration|book/i.test(q)
        ? 1
        : /enquir/i.test(q)
          ? 2
          : 0;
}
function funnelName(d) {
  return d.name + " · v" + d.version;
}
function funnelPicker(
  label,
  chosen,
  inherit = true,
  placeholder = "Use business default",
) {
  const items = data.funnelDefs.map((d, i) => [i, funnelName(d)]);
  if (inherit) items.unshift(["inherit", placeholder]);
  return gSelect(
    label,
    "funnel",
    items,
    chosen ?? (inherit ? "inherit" : data.defaultFunnel),
  );
}
function stageName(d, k) {
  return d.labels[k] || funnelStages[k][0];
}
function funnelRecord(p, i) {
  const d = data.funnelDefs[p.funnelId],
    goal = d.keys.at(-1);
  const history = charges().filter((r) => r.i === i),
    last = history.at(-1),
    hold = liveHold(i);
  const linked = history.find((r) => r.id === p.chargeId);
  const needPay = p.time ? !!linked : !!last;
  const amount = history.reduce((s, r) => s + r.paid - r.refund, 0);
  const evidence = {
    enquiry: true,
    slot: !!(p.time || last || p.wasCancelled),
    advance: !!(linked || last)?.paid && (linked || last).status === "Captured",
    booking: !!p.time,
    visit: !!p.time && p.result === "Attended",
    reply: !!p.staffReply,
  };
  const success = evidence[goal];
  const overdue = relationship(p).work.some(
    (r) => r.kind === 0 && !r.recovery && bucket(r) === 0,
  );
  let status = "In progress",
    reason = "New request · review the conversation",
    action = "Review enquiry",
    attention = false;
  const flag = (state, why, next) => {
    status = state;
    reason = why;
    action = next;
    attention = true;
  };
  if (success) {
    status = "Converted";
    reason = stageName(d, goal);
    action = "";
  } else if (p.closed) {
    status = "Closed";
    reason = p.closed;
    action = "";
  } else if (goal !== "reply" && p.time) {
    if (p.result === "No-show")
      flag("Missed visit", "No-show in register", "Review rebooking");
    else if (pending(p))
      flag("Waiting for staff", "Attendance unrecorded", "Check attendance");
    else {
      status = "Upcoming";
      reason = when(p);
      action = "";
    }
  } else if (goal !== "reply" && hold) {
    if (hold.status === "Failed")
      flag(
        "Payment failed",
        "Failed payment attempt",
        "Review payment options",
      );
    else {
      status = "Waiting for customer";
      reason = "Live payment hold";
      action = "";
    }
  } else if (
    goal !== "reply" &&
    last?.status === "Late payment" &&
    last.paid > last.refund
  )
    flag(
      "Payment review",
      "Money received without a valid hold",
      "Reconcile late payment",
    );
  else if (goal !== "reply" && last?.status === "Expired")
    flag(
      "Hold expired",
      "Time released · check availability again",
      "Review alternative times",
    );
  else if (goal !== "reply" && (p.wasCancelled || last?.status === "Cancelled"))
    flag(
      "Cancelled",
      "Booking or request cancelled",
      "Check rescheduling preference",
    );
  else if (overdue)
    flag("Stalled", "Follow-up overdue", "Review overdue follow-up");
  else if (p.claim) {
    status = "Waiting for staff";
    reason = "Taken over by staff";
  } else if (p.task) reason = p.task;
  return {
    p,
    i,
    d,
    goal,
    evidence,
    success,
    status,
    reason,
    action,
    attention,
    needPay,
    amount,
  };
}
function funnelHint(i) {
  const r = funnelRecord(people()[i], i);
  if(r.p.dnc)return "<p>Do not contact · Internal records only</p>";
  return `<p><b>${enc(r.d.name)}</b> · ${enc(r.status)}<br><small>${enc(r.action || r.reason)} · ${recoveryTypes[r.status] ? "Review channel permissions" : "Internal review only"}</small></p>`;
}
function funnelRows(id, filter = "all") {
  return people().flatMap((p, i) =>
    p.funnelId === id &&
    (filter === "all" ||
      (filter === "direct" ? !(p.promo >= 0) : p.promo === Number(filter)))
      ? [funnelRecord(p, i)]
      : [],
  );
}
function openFunnel(
  id = data.defaultFunnel,
  campaign = "all",
  stage = "attention",
) {
  if (!owner() || !go("Funnels")) return;
  funnelUI = { id, filter: String(campaign), stage };
  render();
}
function funnelStrip() {
  const id = data.defaultFunnel,
    rows = funnelRows(id);
  return `<div class="fStrip"><div><b>${enc(funnelName(data.funnelDefs[id]))}</b><small>${rows.length} enquiries · ${rows.filter((r) => r.success).length} converted · ${rows.filter((r) => r.attention).length} need review</small></div>${button("View funnel", "openFunnel()", "link")}</div>`;
}
function showFunnelList(stage) {
  funnelUI.stage = stage;
  render();
  const list = $("funnelList");
  list.focus({ preventScroll: true });
  if (innerWidth < 900) list.scrollIntoView({ block: "start" });
}
function recoverFunnel(i) {
  if (!owner()) return;
  const p = people()[i],
    r = funnelRecord(p, i),
    a = relationship(p);
  if (p.dnc || p.consentScope || !r.attention || hasFunnelTask(r)) return;
  const dialog = artPanel("Review follow-up");
  const team = [
    "Owner",
    ...clinic()
      .team.filter((m) => m.reply && active(m))
      .map((m) => m.name),
  ];
  fillTool(
    dialog,
    `<form class="growForm">
  <div class="growNote"><strong>${enc(contactName(p))}</strong><p>${enc(r.reason)}</p>Internal task only. No call or message will be sent.</div>
  ${gField("What needs doing?", "title", r.action)}
  ${gSelect("Assigned to", "by", optionsFor(team), relOwner())}
  ${gSelect(
    "Due day",
    "day",
    week.map((x, j) => [j, x]),
    0,
  )}
  <label>Time · IST<input type="time" name="time" required min="14:01" value="16:00"></label>
  <small>Demo time · Wed 16, 2 pm IST</small>
  ${submit("Save follow-up")}</form>`,
  );
  const form = dialog.querySelector("form");
  form.elements.day.onchange = () =>
    (form.elements.time.min =
      form.elements.day.value === "0" ? "14:01" : "00:00");
  form.onsubmit = (e) => {
    e.preventDefault();
    dialog.close();
    if (
      !owner() ||
      p.dnc || p.consentScope || people()[i] !== p ||
      funnelRecord(p, i).status !== r.status ||
      hasFunnelTask(r)
    )
      return;
    const v = Object.fromEntries(new FormData(form));
    a.work.push({
      kind: 0,
      title: v.title.trim(),
      by: v.by,
      day: +v.day,
      time: v.time,
      recovery: r.status,
    });
    a.log.push(
      "Owner queued " + v.title.trim() + " · " + v.by + " · no outreach",
    );
    save("Internal follow-up created · no message sent");
    const task = $("review-" + i);
    task?.focus({ preventScroll: true });
    task?.scrollIntoView({ block: "nearest" });
  };
}
function hasFunnelTask(r) {
  return relationship(r.p).work.some(
    (t) =>
      !t.kind &&
      !t.done &&
      (t.recovery || (r.status === "Stalled" && bucket(t) === 0)),
  );
}
function closeResolvedReviews() {
  people().forEach((p, i) => {
    const a = p.relationship;
    if (!a) return;
    for (const t of a.work) {
      if (!t.recovery || t.done) continue;
      const r = funnelRecord(p, i);
      if (!r.attention || t.recovery !== r.status) {
        t.done = true;
        t.cancelled = true;
        a.log.push("Review retired · status changed to " + r.status);
      }
    }
  });
}
function funnelPerson(r) {
  const queued = hasFunnelTask(r);
  return `<section id="review-${r.i}" tabindex="-1" class="growRow"><b>${enc(contactName(r.p))}</b> ${tag(enc(r.status), r.attention)}
 <small>${enc(r.reason)} · ${enc(r.p.source)} · ${money(r.amount)} net</small>
 ${r.p.dnc?contactControl(r.i):r.attention ? `<p>${enc(r.action)} · ${recoveryTypes[r.status] ? "Review channel permissions" : "Internal review only"}</p>` : ""}
 ${r.p.dnc?"":recoveryActions(r)}
 <div class="relLinks">${button("Conversation", "go('Inbox'," + r.i + ")", "link")}
 ${queued ? button("View task", "openWork(0," + r.i + ")") : r.attention && !r.p.dnc && !r.p.consentScope ? button("Create follow-up", "recoverFunnel(" + r.i + ")", "primary") : ""}</div></section>`;
}
function funnelRate(n, d) {
  return d ? Math.round((1000 * n) / d) / 10 + "%" : "—";
}
function funnelView() {
  if (funnelUI.edit) return funnelEditor();
  const id = funnelUI.id ?? data.defaultFunnel,
    d = data.funnelDefs[id],
    filter = funnelUI.filter ?? "all",
    rows = funnelRows(id, filter),
    stage = funnelUI.stage ?? "attention";
  const lists = {
    attention: rows.filter((r) => r.attention),
    waiting: rows.filter((r) => !r.attention && !r.success && !r.p.closed),
    closed: rows.filter((r) => r.p.closed && !r.success),
  };
  let prev = rows;
  const bars = d.keys
    .map((k) => {
      const applicable = k === "advance" ? rows.filter((r) => r.needPay) : prev;
      const hit = applicable.filter((r) => r.evidence[k]);
      lists[k] = hit;
      lists[k + "-gap"] = applicable.filter((r) => !r.evidence[k]);
      if (k !== "advance") prev = hit;
      const gap = applicable.length - hit.length;
      if (k === "advance" && !applicable.length)
        return `<p class="fSkip">${enc(stageName(d, k))} · ${rows.filter((r) => r.evidence.slot).length} skipped · No advance required</p>`;
      return `<div class="fStage"><button aria-pressed="${stage === k}" onclick="showFunnelList('${k}')"><span>${enc(stageName(d, k))}</span><b>${hit.length} / ${applicable.length} · ${funnelRate(hit.length, applicable.length)}</b><span class="fTrack"><i style="width:${(100 * hit.length) / (applicable.length || 1)}%"></i></span></button>
 ${k === "advance" ? `<small>Conditional · ${lists.slot?.filter((r) => !r.needPay).length ?? rows.filter((r) => r.evidence.slot && !r.needPay).length} skipped</small>` : ""}
 ${gap ? button(gap + " yet to reach this step", "showFunnelList('" + k + "-gap')", "link") : ""}</div>`;
    })
    .join("");
  const matched = lists[stage] || [],
    key = stage.replace("-gap", ""),
    label =
      {
        attention: "Needs attention",
        waiting: "In progress",
        closed: "Closed",
      }[stage] ||
      stageName(d, key) + (key !== stage ? " · pending or closed" : "");
  const converted = rows.filter((r) => r.success).length;
  const channels = [
    ["all", "All enquiries"],
    ["direct", "No campaign"],
    ...growth().promos.flatMap((c, j) =>
      resolveFunnel(c, growth().pages[c.pageId]?.live) === id ||
      funnelRows(id, String(j)).length
        ? [[String(j), campaignLabel(c)]]
        : [],
    ),
  ];
  const filters =
    `<div class="fFilters">${funnelPicker(id === data.defaultFunnel ? "Funnel · Business default" : "Funnel version", id, false)}${gSelect("Campaign", "campaignFilter", channels, filter)}</div>`
      .replace(
        'name="funnel"',
        'name="funnel" onchange="openFunnel(+this.value)"',
      )
      .replace(
        'name="campaignFilter"',
        'name="campaignFilter" onchange="openFunnel(' + id + ',this.value)"',
      );
  const reasons = [...new Set(lists.attention.map((r) => r.reason))];
  return growthPair(
    wrap(
      "Conversion",
      filters +
        `<div class="relLinks">${button("Customize", "editFunnel(" + id + ")", "link")}${button("AI setup & templates", "editFunnel(" + id + ",true)", "link")}</div>
 ${id !== data.defaultFunnel ? button("Make default", "restoreDefault(" + id + ")", "link") : ""}
 ${/^\d+$/.test(filter) ? button("Back to campaign", "showPromo(" + filter + ")", "link") : ""}
 ${filter !== "all" ? button("Clear campaign filter", "openFunnel(" + id + ")", "link") : ""}
 <div id="fOverview" tabindex="-1" class="growNote"><strong>${funnelRate(converted, rows.length)} · ${enc(stageName(d, d.keys.at(-1)))}</strong><small>${converted} of ${rows.length} enquiries · ${money(rows.reduce((s, r) => s + r.amount, 0))} net collections</small></div>
 ${
   rows.length
     ? `<div class="relLinks">${button("Review blockers (" + lists.attention.length + ")", "showFunnelList('attention')", lists.attention.length ? "primary" : "link")}<small>${lists.waiting.length} still in progress</small></div>
 <small>Each rate shows who reached this step out of those eligible. Select a step to see names.</small>`
     : `<p>To start tracking, choose this funnel on a page or campaign, or make it your default. Earlier enquiries keep their original funnel.</p>${button("Pages & forms", "go('Pages &amp; forms')", "link")}${button("Campaigns", "go('Campaigns')", "link")}`
 }
 <details><summary>How to read this funnel</summary><p>Bars and rates use the previous required step. Advance is a separate check for payment-required attempts. Bookings can bypass it. Waiting does not mean lost.</p>${d.keys.map((k) => "<p><b>" + enc(stageName(d, k)) + "</b> · " + funnelStages[k][1] + "</p>").join("")}<p>One entry per enquiry · all sample dates. Refunds reduce cash, not past captures. Cancelled bookings and corrected attendance update the current result.</p></details>
 ${rows.length ? bars : ""}`,
    ),
    wrap(
      "Review & recover",
      `<section id="funnelList" tabindex="-1"><button class="link fReturn" onclick="document.getElementById('fOverview').focus();window.scrollTo(0,0)">↑ Back to stages</button>${recoveryOverview(id,rows)}<div class="relLinks">${Object.entries(
        {
          attention: "Review",
          waiting: "Waiting",
          closed: "Closed",
        },
      )
        .map(([k, v]) =>
          button(
            v + " (" + lists[k].length + ")",
            "showFunnelList('" + k + "')",
            stage === k ? "primary" : "",
          ),
        )
        .join("")}</div>
 ${stage === "attention" && reasons.length ? `<div class="growNote"><b>What needs attention</b><p>${reasons.length ? reasons.map((why) => lists.attention.filter((r) => r.reason === why).length + " · " + enc(why)).join("<br>") : "No recorded blockers. Wait for pending outcomes."}</p><small>Tasks stay internal. Review each AI message or call separately.</small></div>` : ""}
 <h3>${enc(label)} · ${matched.length}</h3>${matched.map(funnelPerson).join("") || "<p>No matching enquiries.</p>"}</section>`,
    ),
  );
}
function restoreDefault(id) {
  if (!owner() || !data.funnelDefs[id]) return;
  if (
    confirm(
      "Use " +
        funnelName(data.funnelDefs[id]) +
        " for new enquiries? Existing enquiries and approved campaigns stay unchanged.",
    )
  ) {
    data.defaultFunnel = id;
    save("Business default updated");
  }
}
function editFunnel(id, suggest = false) {
  const d = data.funnelDefs[id];
  funnelUI = { ...funnelUI, id, edit: true, suggest };
  render();
  window.scrollTo(0, 0);
}
function funnelEditor() {
  const id = funnelUI.id,
    d = data.funnelDefs[id],
    desc = growth().profile?.description || "",
    template = funnelUI.suggest ? recommendTemplate(desc) : d.template;
  return growthPair(
    wrap(
      "Set your goal",
      `<form id="funnelEditor" class="growForm" oninput="previewSteps(this)" onsubmit="publishFunnel(event)">
 <label>What should customers do?<textarea name="intent" maxlength="250" placeholder="I want customers to attend their appointment">${enc(desc)}</textarea></label>
 ${gButton("Suggest funnel", "suggestFunnel(this.form)", "link")}
 <small id="fReason" role="status">AI preview · choose a template or describe your goal. Check the proposed stages before publishing.</small>
 ${gSelect(
   "Template",
   "template",
   funnelTemplates.map((x, i) => [i, x.name]),
   template,
 ).replace("<select ", '<select onchange="loadFunnelTemplate(this.form)" ')}
 ${gField("Funnel name", "title", funnelUI.suggest ? funnelTemplates[template].name : d.name)}
 <div class="growNote" role="status" id="stepPreview"></div>
 <details><summary>Rename or hide steps</summary><div id="fStages">${funnelFields(funnelUI.suggest ? { ...funnelTemplates[template], template, labels: {} } : d)}</div></details>
 ${tick("Default for new enquiries", "makeDefault", id === data.defaultFunnel)}
 <small>Existing enquiries and approved campaigns keep their funnel. Pages using the business default follow your choice.</small>
 <div class="relLinks">${gButton("Cancel", "funnelUI.edit=false;render()", "link")}${submit("Publish new version")}</div></form>`,
    ),
    wrap(
      "What changes?",
      `<div class="growNote"><b>Measure one outcome at a time</b><p>Use attendance to check whether bookings become visits, or confirmation to measure the booking step alone. For customer questions, measure replies from staff.</p></div>
 <p>Rename steps or hide optional checkpoints. The order follows actual business events. Hiding the advance step leaves payment policies unchanged.</p>
 <p>Publishing starts a new cohort. Existing enquiries stay on their original version. Assign the new version to specific campaigns or pages, or make it your default.</p>
 <p>Confirmed bookings, payments and attendance come from their own records. You cannot mark a payment received here.</p>`,
    ),
  );
}
function funnelFields(d) {
  return funnelTemplates[d.template].keys
    .map(
      (k) =>
        `<div class="fField">${["slot", "advance"].includes(k) ? tick("Include " + funnelStages[k][0], "use_" + k, d.keys.includes(k)) : ""}${gField(funnelStages[k][0], "label_" + k, stageName(d, k))}<small>${funnelStages[k][1]}</small></div>`,
    )
    .join("");
}
function previewSteps(f) {
  f.querySelectorAll("details input").forEach(
    (input) => (input.oninvalid = () => (input.closest("details").open = true)),
  );
  const a = f.elements;
  const steps = funnelTemplates[a.template.value].keys
    .filter((k) => {
      const on = !a["use_" + k] || a["use_" + k].checked;
      a["label_" + k].disabled = !on;
      return on;
    })
    .map((k) => a["label_" + k].value.trim() || funnelStages[k][0]);
  $("stepPreview").innerHTML =
    `<strong>Goal · ${enc(steps.at(-1))}</strong><p>${enc(steps.join(" → "))}</p>`;
}
function loadFunnelTemplate(f) {
  const template = +f.elements.template.value,
    d = funnelTemplates[template];
  f.elements.title.value = d.name;
  $("fStages").innerHTML = funnelFields({ ...d, template, labels: {} });
  previewSteps(f);
}
function suggestFunnel(f) {
  const q = f.elements.intent.value;
  const k = recommendTemplate(q);
  f.elements.template.value = k;
  loadFunnelTemplate(f);
  $("fReason").textContent = [
    "Track appointments through the attendance register.",
    "Measure confirmation before the visit takes place.",
    "Measure staff responses to customer questions.",
  ][k];
}
function publishFunnel(e) {
  e.preventDefault();
  if (!owner()) return;
  const v = Object.fromEntries(new FormData(e.target)),
    template = +v.template;
  const keys = funnelTemplates[template].keys.filter(
    (k) => !["slot", "advance"].includes(k) || v["use_" + k],
  );
  const labels = Object.fromEntries(
    keys.map((k) => [k, v["label_" + k].trim()]),
  );
  if (
    new Set(Object.values(labels).map((s) => s.toLowerCase())).size !==
    keys.length
  )
    return alert("Choose a distinct label for each stage.");
  const version =
    1 + data.funnelDefs.filter((x) => x.template === template).length;
  const id =
    data.funnelDefs.push({
      template,
      version,
      name: v.title.trim(),
      keys,
      labels,
    }) - 1;
  if (v.makeDefault) data.defaultFunnel = id;
  funnelUI = { id };
  save("Version published · existing enquiries keep their original funnel");
  window.scrollTo(0, 0);
}
