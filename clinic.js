// The sample clock stays at Wednesday, 16 December, 14:00 IST.
const week = [
  "Wed 16",
  "Thu 17",
  "Fri 18",
  "Sat 19",
  "Sun 20",
  "Mon 21",
  "Tue 22",
];
let calendarDay = 0,
  profile = 0,
  reviewId = 0,
  member = 0,
  incident = 1,
  campaign = 0;
let fee = 999,
  voiceMinutes = 32,
  voiceCost = voiceMinutes * 10,
  textCost = 120;
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const extraPages = [
  "Customers",
  "Team",
  "Quality",
  "Campaigns",
  "Billing",
  "Health",
];
const memberNames = ["Anika", "Rohan", "Dia"];
function initClinic() {
  voiceMinutes = data.fresh ? 0 : 32;
  voiceCost = voiceMinutes * 10;
  textCost = data.fresh ? 0 : 120;
  data.clinic ??= {
    team: memberNames.map((name, i) => ({
      name,
      start: ["08:00", "12:00", "16:00"][i],
      end: ["16:00", "20:00", "21:00"][i],
      book: true,
      register: i !== 1,
      reply: true,
    })),
    reviews: {},
    spend: data.fresh ? [0, 0] : [650, 320],
    budget: [1200, 800],
    alert: 80,
    incidents: channels.map(() => ({
      error: false,
      log: ["Last check · 13:55 · sample connection ready"],
    })),
  };
  for (const [i, p] of people().entries()) {
    p.day ??= 0;
    p.assignee ??= i % 2;
    p.notes ??= [];
  }
}
const clinic = () => data.clinic;
const active = (m) => m.start <= "14:00" && m.end > "14:00";
const staffIndex = () => Math.max(0, $("role").selectedIndex - 1);
const can = (k) =>
  owner() ||
  (active(clinic().team[staffIndex()]) && clinic().team[staffIndex()][k]);
const when = (p) => (p.time ? week[p.day] + " · " + p.time : "No appointment");
const tally = (text, n) =>
  '<div class="card"><small>' + text + "</small><b>" + n + "</b></div>";
const linkPage = (label, target) =>
  button(label, "go('" + target + "')", "link");
const two = (left, right) => '<div class="grid">' + left + right + "</div>";
const selectItem = (name, idx, fn, chosen) =>
  button(
    chosen ? "Selected" : name,
    fn + "(" + idx + ")",
    chosen ? "primary" : "",
  );
function pickPerson(i) {
  if (!mayLeave()) return;
  editing = false;
  profile = i;
  go("Customers");
  if(frontDesk)return openDirectory(i);
  showPanel();
}
function showPanel() {
  const panel = document.querySelector("#view .grid article:last-child");
  if (panel && innerWidth < 781) panel.scrollIntoView();
}
function choose(type, i) {
  if (!mayLeave()) return;
  editing = false;
  if (type === "staff") member = i;
  if (type === "qa") reviewId = i;
  if (type === "health") incident = i;
  if (type === "ads") campaign = i;
  render();
  showPanel();
}
function customerView() {
  const p = people()[profile];
  const list = people()
    .map(
      (q, i) => q.contact!==i?"":
        '<div data-customer="' +
        i +
        '">' +
        item(
          "<b>" +
            q.name +
            "</b><br><small>" +
            q.lang +
            " · " +
            q.source + (q.dnc?" · Do not contact":"") +
            "</small>",
          selectItem("Profile", i, "pickPerson", p.contact === i),
        ) +
        "</div>",
    )
    .join("");
  return two(
    wrap(
      "Customer directory",
      (owner()?button("Contact preferences","manageConsent()","link"):"")+
      '<input type="search" id="findCustomer" aria-label="Search customers" oninput="findCustomer(this.value)" placeholder="Name, language or source">' +
        list +
        '<p hidden id="none">No customers match.</p>',
    ),
    wrap(p.name, profileBody(p,profile)),
  );
}
function findCustomer(term) {
  let count = 0;
  document.querySelectorAll("[data-customer]").forEach((row) => {
    row.hidden = !row.textContent
      .toLowerCase()
      .includes(term.trim().toLowerCase());
    if (!row.hidden) count++;
  });
  $("none").hidden = !!count;
}
function addNote(e) {
  e.preventDefault();
  people()[profile].notes.push(
    (owner() ? "Owner" : memberNames[staffIndex()]) +
      " · " +
      new FormData(e.target).get("note"),
  );
  save("Note saved to the customer profile");
}
function dayPicker() {
  return (
    '<div class="week">' +
    week
      .map(
        (day, i) =>
          '<button aria-pressed="' +
          (i === calendarDay) +
          '" onclick="chooseDay(' +
          i +
          ')">' +
          day.split(" ")[0] +
          "<strong>" +
          day.split(" ")[1] +
          "</strong><small>" +
          siteDay(i).length +
          " <span>booked</span></small></button>",
      )
      .join("") +
    "</div>"
  );
}
function chooseDay(i) {
  calendarDay = i;
  calendarFilter = "All";
  render();
}
function assignment(p) {
  if (!p.task) return "";
  const staff = clinic().team;
  return (
    "<p>Assigned to " +
    staff[p.assignee].name +
    " · " +
    (active(staff[p.assignee]) ? "On shift" : "Off shift") +
    "</p>" +
    (owner()
      ? '<details class="secondaryBlock"><summary>Reassign conversation</summary><label>Transfer to <select id="transfer">' +
        staff
          .map(
            (m, i) =>
              '<option value="' +
              i +
              '" ' +
              (!active(m) ? "disabled " : "") +
              (i === p.assignee ? "selected" : "") +
              ">" +
              m.name +
              (active(m) ? "" : " · off shift") +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        button("Assign", "assignTask()") + "</details>"
      : "")
  );
}
function assignTask() {
  if (!owner() || !mayLeave()) return;
  const p = people()[current],
    n = Number($("transfer").value);
  if (!active(clinic().team[n])) return;
  p.assignee = n;
  p.claim = false;
  p.thread.push("Assigned to " + memberNames[n]);
  save("Transferred to " + memberNames[n]);
}
function teamView() {
  const m = clinic().team[member];
  const staff = clinic()
    .team.map((s, i) =>
      item(
        "<b>" +
          s.name +
          "</b> · " +
          (active(s) ? "On shift" : "Off shift") +
          "<br><small>" +
          s.start +
          " – " +
          s.end +
          " · " +
          people().filter((p) => p.task && p.assignee === i).length +
          " open tasks</small>",
        selectItem("Edit shift", i, "choose.bind(null,'staff')", i === member),
      ),
    )
    .join("");
  return two(
    wrap(
      "Team · today",
      staff +
        '<p class="muted">Use the header to preview each staff member. Owners retain access. Staff can view the shared inbox. Off-shift staff cannot take over or update bookings.</p>',
    ),
    wrap(
      m.name + " · permissions",
      '<form onsubmit="saveTeam(event)"><label>Start <input type="time" required name="start" value="' +
        m.start +
        '"></label><label>End <input type="time" required name="end" value="' +
        m.end +
        '"></label>' +
        tick("Take over and reply", "reply", m.reply) +
        tick("Manage bookings", "book", m.book) +
        tick("Update attendance", "register", m.register) +
        submit("Save shift") +
        "</form><h3>Assigned work</h3>" +
        people()
          .map((p, i) =>
            p.task && p.assignee === member
              ? item(p.name, button("Review task", "go('Inbox'," + i + ")"))
              : "",
          )
          .join(""),
    ),
  );
}
function saveTeam(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    m = clinic().team[member];
  if (f.get("start") >= f.get("end"))
    return alert("Choose an end time after the start.");
  for (const k of ["start", "end"]) m[k] = f.get(k);
  for (const k of ["reply", "book", "register"]) m[k] = f.has(k);
  save(
    active(m)
      ? "Shift and permissions saved"
      : "Off shift. Review open assignments below.",
  );
}
function qualityView() {
  const reviews = clinic().reviews,
    items = people().map((_, i) => i),
    p = people()[reviewId],
    r = reviews[reviewId];
  const rated = Object.values(reviews);
  const list = items
    .map((i) =>
      item(
        people()[i].name +
          " · " +
          (i === 1 ? "Chat" : "Voice") +
          "<br>" +
          tag(
            reviews[i]
              ? reviews[i].score + "/5 · " + reviews[i].status
              : "Awaiting review",
            !reviews[i],
          ),
        selectItem("Inspect", i, "choose.bind(null,'qa')", reviewId === i),
      ),
    )
    .join("");
  return two(
    wrap(
      "Conversation review",
      item("Reviewed", rated.length + " / " + items.length) +
        item(
          "Average score",
          rated.length
            ? (
                rated.reduce((sum, x) => sum + x.score, 0) / rated.length
              ).toFixed(1) + " / 5"
            : "—",
        ) +
        item(
          "Needs coaching",
          rated.filter((x) => x.status === "Coach").length,
        ) +
        list,
    ),
    wrap(
      p.name + " · " + (reviewId === 1 ? "Booking assistant" : "Front desk"),
      p.thread.map((t) => '<p class="bubble">' + enc(t) + "</p>").join("") +
        '<form onsubmit="saveQA(event)"><label>Helpfulness ' +
        filterSelect(
          "rating",
          ["1", "2", "3", "4", "5"],
          String(r?.score || 3),
          "",
          "Helpfulness",
        ) +
        "</label>" +
        field("Review notes", "note", r?.note || "") +
        tick("Flag for coaching", "flag", r?.status === "Coach") +
        submit("Save review") +
        "</form>" +
        linkPage("Edit AI agents", "AI agents"),
    ),
  );
}
function saveQA(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  clinic().reviews[reviewId] = {
    score: Number($("rating").value),
    status: f.has("flag") ? "Coach" : "Reviewed",
    note: f.get("note"),
  };
  save("Quality review saved");
}
const numberField = (label, key, n) =>
  "<label>" +
  label +
  '<input type="number" required min="0" name="' +
  key +
  '" value="' +
  n +
  '"></label>';
function campaignView() {
  const c = clinic(),
    sources = ["Meta Ads", "Website"],
    i = campaign;
  const group = (j) => people().filter((p) => p.source === sources[j]);
  const matches = group(i),
    verified = matches.filter((p) => p.result === "Attended").length;
  const list = sources
    .map((s, j) =>
      item(
        "<b>" +
          s +
          "</b><br><small>" +
          money(c.spend[j]) +
          " spent · " +
          group(j).length +
          " enquiries</small>",
        selectItem("View", j, "choose.bind(null,'ads')", j === i),
      ),
    )
    .join("");
  return two(
    wrap(
      "Acquisition spend · 16 Dec",
      button("← Campaigns", "marketingOpen('list')", "link") + list +
        '<p class="muted">Sample allocation by first source. Direct calls and organic WhatsApp are excluded. A later channel switch retains the original source.</p>' +
        linkPage("All sources", "Performance"),
    ),
    wrap(
      sources[i] +
        " · " +
        (i ? "Web enquiries" : enc(branch().campaign || "Local enquiries")),
      tag(
        c.spend[i] >= c.budget[i] ? "Budget reached" : "Within budget",
        c.spend[i] >= c.budget[i],
      ) +
        item(
          "Cost per enquiry",
          matches.length ? money(c.spend[i] / matches.length) : "—",
        ) +
        item(
          "Booked including future visits",
          matches.filter((p) => p.time).length,
        ) +
        item("Verified visits", verified) +
        item(
          "Order value",
          money(matches.reduce((v, p) => v + (p.sale || 0), 0)),
        ) +
        item(
          "Spend per sale",
          matches.some((p) => p.sale)
            ? money(c.spend[i] / matches.filter((p) => p.sale).length)
            : "No sales yet",
        ) +
        item(
          "Spend per verified visit",
          verified ? money(c.spend[i] / verified) : "Awaiting attendance",
        ) +
        item(
          "Visit contribution less ad spend",
          money(verified * 1500 - c.spend[i]),
        ) +
        '<small>At ₹1,500 per verified visit, before operating costs. Incomplete cohort.</small><form onsubmit="saveCampaign(event)">' +
        numberField("Recorded spend (₹)", "spend", c.spend[i]) +
        numberField("Daily target (₹)", "budget", c.budget[i]) +
        submit("Update sample spend") +
        "</form>",
    ),
  );
}
function saveCampaign(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  for (const k of ["budget", "spend"]) clinic()[k][campaign] = Number(f.get(k));
  save("Sample spend updated. No advertising account changed.");
}
function billingView() {
  const percent = data.cap ? Math.round((100 * voiceCost) / data.cap) : 100;
  return two(
    wrap(
      "December · estimated bill",
      item("Starter · one location", money(fee)) +
        item(voiceMinutes + " voice minutes × ₹10", money(voiceCost)) +
        item(textCost * 2 + " AI messages × ₹0.50", money(textCost)) +
        item("<b>Estimated total</b>", money(fee + voiceCost + textCost)) +
        '<p class="muted">Illustrative usage through 16 Dec. Excludes taxes, staff costs and advertising.</p>' +
        (data.fresh
          ? "No prior invoice."
          : "<details><summary>November · paid · ₹1,349</summary>Starter ₹999 · 25 minutes ₹250 · 200 messages ₹100</details>"),
    ),
    wrap(
      "Voice spending limit",
      tag(
        voiceCost >= data.cap
          ? "Calls paused"
          : percent >= clinic().alert
            ? "Approaching cap"
            : "Within limit",
        percent >= clinic().alert,
      ) +
        "<p>" +
        money(voiceCost) +
        " of " +
        money(data.cap) +
        ' used</p><progress aria-label="Voice usage" value="' +
        Math.min(percent, 100) +
        '" max="100"></progress><form onsubmit="saveBilling(event)">' +
        numberField("Monthly voice limit (₹)", "limit", data.cap) +
        '<label>Warning threshold (%)<input name="threshold" type="number" min="1" max="100" required value="' +
        clinic().alert +
        '"></label>' +
        submit("Save budget") +
        "</form><small>At the limit, calls go to staff. WhatsApp stays available if connected.</small>",
    ),
  );
}
function saveBilling(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  data.cap = Number(f.get("limit"));
  clinic().alert = Number(f.get("threshold"));
  save("Voice limit updated across the workspace");
}
const faults = [
  "Carrier unreachable",
  "Sender access expired",
  "Form authorization expired",
  "Webhook delivery timed out",
];
const repairs = [
  "Reconnect carrier",
  "Renew sender access",
  "Reconnect lead form",
  "Retry webhook delivery",
];
function healthView() {
  const logs = clinic().incidents,
    issue = logs[incident],
    route = config().live.routes[incident];
  const rows = channels
    .map((c, i) =>
      item(
        c.name +
          "<br>" +
          tag(
            !config().live.routes[i].enabled
              ? "Disconnected"
              : logs[i].error
                ? "Delivery failed"
                : "Connected",
            logs[i].error || !config().live.routes[i].enabled,
          ),
        selectItem("Diagnose", i, "choose.bind(null,'health')", incident === i),
      ),
    )
    .join("");
  return two(
    wrap(
      "Connection health",
      rows +
        "<small>Connection checks are separate from agent and budget controls.</small>",
    ),
    wrap(
      channels[incident].name + " · diagnostics",
      !route.enabled
        ? "<p>Enable this source and publish the change first.</p>" +
            button("Configure source", "selectChannel(" + incident + ")")
        : "<p>" +
            enc(route.fields.slice(0, 2).join(" · ")) +
            "</p><p>" +
            (routeBlock(config().live, incident) ||
              "Ready for automated replies") +
            "</p>" +
            (issue.error
              ? "<p>" +
                faults[incident] +
                ". Automation is suspended. Review unresolved enquiries with staff before following up.</p>" +
                button(repairs[incident], "healthAction(false)", "primary")
              : button("Simulate failure", "healthAction(true)", "danger")) +
            " " +
            button("Run connection check", "healthAction(null)") +
            "<h3>Event log · newest first</h3>" +
            issue.log
              .map((t) => '<p class="bubble">' + enc(t) + "</p>")
              .join("") +
            "<small>Simulation only. Recovery does not resend messages or redial calls.</small>",
    ),
  );
}
function healthAction(error) {
  const issue = clinic().incidents[incident];
  if (error !== null) issue.error = error;
  const message = issue.error
    ? faults[incident]
    : error === false
      ? "Reconnected and verified"
      : "Connection check passed";
  issue.log.unshift("14:00 · " + message);
  save(message);
}
function alerts() {
  const list = [];
  const pendingPlans = plans().filter(p => p.pending).length;
  if (pendingPlans) list.push(button("Campaign approvals (" + pendingPlans + ")", "reviewPendingPlans()", "link"));
  if (clinic().incidents.some((x) => x.error))
    list.push(
      button("Investigate connection failure", "openFailure()", "link"),
    );
  if (voiceCost * 100 >= data.cap * clinic().alert)
    list.push(linkPage("Review voice spending", "Billing"));
  if (people().some((p) => p.task && !active(clinic().team[p.assignee])))
    list.push(linkPage("Review off-shift tasks", "Team"));
  return list.length
    ? '<section class="warnings">' + list.join("") + "</section>"
    : "";
}
function extraView() {
  return [
    customerView,
    teamView,
    qualityView,
    marketingView,
    billingView,
    healthView,
  ][extraPages.indexOf(page)]();
}
function calendarIntake() {
  const waiting = people().filter(
    (p) => p.task && (!p.claim || owner() || p.assignee === staffIndex()),
  );
  if (!can("book") || !can("reply") || !waiting.length) return "";
  return (
    "<section>" +
    wrap(
      "Schedule an open enquiry",
      '<label>Customer <select id="bookingPerson">' +
        waiting
          .map(
            (p) =>
              '<option value="' +
              people().indexOf(p) +
              '">' +
              p.name +
              " · " +
              p.source +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        button(
          "Open for " + week[calendarDay],
          "go('Inbox',Number($('bookingPerson').value))",
          "primary",
        ),
    ) +
    "</section>"
  );
}

function openFailure() {
  incident = Math.max(
    0,
    clinic().incidents.findIndex((x) => x.error),
  );
  go("Health");
  showPanel();
}
