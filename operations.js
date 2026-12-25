// Fixed clinic clock for the fictional sample day.
let showingDetail = false,
  editing = false,
  queueFilter = "All",
  searchTerm = "",
  originPage = "Inbox",
  calendarFilter = "All";
function mayLeave() {
  return !editing || confirm("Leave without saving your edits?");
}
window.addEventListener("beforeunload", (e) => {
  if (editing) {
    e.preventDefault();
    e.returnValue = "";
  }
});
$("view").addEventListener("input", (e) => {
  const form = e.target.form;
  if (form && !form.elements.namedItem("source")) editing = true;
});
function available(day = calendarDay) {
  return [
    ...new Set(
      plan().services.flatMap((v, i) => slotsFor(day, i).map((x) => x.time)),
    ),
  ];
}
function taskState(p) {
  return p.task
    ? p.claim
      ? "In progress"
      : "Needs attention"
    : p.closed || p.result || (pending(p) ? "Check register" : when(p));
}
function filterQueue() {
  searchTerm = $("search").value;
  queueFilter = $("queueFilter").value;
  let count = 0;
  document.querySelectorAll("[data-person]").forEach((row) => {
    const p = people()[row.dataset.person];
    const matches =
      queueFilter === "All" ||
      (queueFilter === "Needs attention" && p.task) ||
      (queueFilter === "Register checks" && pending(p)) ||
      (queueFilter === "Closed" && p.closed);
    row.hidden = !(
      matches &&
      [p.name, p.lang, p.source, p.task]
        .join(" ")
        .toLowerCase()
        .includes(searchTerm.trim().toLowerCase())
    );
    if (!row.hidden) count++;
  });
  countBatch();
  $("matchCount").textContent = count
    ? count + " matching records"
    : "No matches. Try another name or filter.";
}
function queueControls() {
  return (
    '<input id="search" type="search" placeholder="Name, source or language" aria-label="Search enquiries" oninput="filterQueue()" value="' +
    enc(searchTerm) +
    '">' +
    filterSelect(
      "queueFilter",
      ["All", "Needs attention", "Register checks", "Closed"],
      queueFilter,
      "filterQueue()",
      "Filter enquiries",
    ) +
    '<div class="muted" id="matchCount" role="status"></div>'
  );
}
function filterSelect(id, items, value, onchange, label) {
  return (
    '<select aria-label="' +
    label +
    '" id="' +
    id +
    '" onchange="' +
    onchange +
    '">' +
    items
      .map(
        (v) =>
          "<option " + (v === value ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select>"
  );
}
function finishTask(reopen) {
  if (!mayLeave()) return;
  const p = people()[current];
  p.claim = false;
  p.closed = reopen ? "" : $("resolution").value;
  p.task = reopen ? "Reopened · review requested" : "";
  p.thread.push("Team · " + (p.closed || p.task));
  save(
    reopen
      ? "Returned to the team"
      : pilot?"Closed without an order.":"Closed without a booking. You can reopen this enquiry.",
  );
}
function taskActions(p) {
  if (p.closed) return button("Reopen enquiry", "finishTask(true)");
  if (!p.task || !p.claim) return "";
  return (
    '<section class="item"><label>Close without '+(pilot?"an order ":"a visit ") +
    filterSelect(
      "resolution",
      ["Question answered", pilot?"Order declined":"Visit declined", "Duplicate request"],
      "",
      "",
      "Reason for closure",
    ) +
    "</label>" +
    button("Close enquiry", "finishTask(false)") +
    "</section>"
  );
}
function returnToQueue() {
  if (!mayLeave()) return;
  editing = false;
  showingDetail = false;
  originPage = "Inbox";
  render();
  $("queue").focus();
  $("queue").scrollIntoView({ block: "start" });
}
function openSection(next, i) {
  if (!mayLeave()) return false;
  growthScreen=null; funnelUI={};
  brandSettings=false; campaignSection="Overview";
  marketingTab = "list"; planIndex = 0;
  agentPage = "list"; agentFilter = "All"; guided = false;
  editing = false;
  if (page !== "Inbox") originPage = page;
  if (next !== "Inbox") {
    searchTerm = "";
    queueFilter = "All";
  }
  if (next !== "Calendar" && next !== "Inbox") calendarFilter = "All";
  showingDetail = next === "Inbox" && i !== undefined;
  preview = null;
  workPerson = -1;
  workFilter = "All";
  page = next;
  if (i !== undefined) current = i;
  render();
  if(frontDesk&&document.querySelector(".directoryDrawer[open]"))return true;
  if (showingDetail) {
    $("detail").focus();
    $("detail").scrollIntoView({ block: "start" });
  } else {
    window.scrollTo(0, 0);
    $("title").focus({ preventScroll: true });
  }
  return true;
}
function calendarView(scheduled, appointment) {
  const rows = scheduled.filter(
    (p) =>
      calendarFilter === "All" ||
      (calendarFilter === "Register checks"
        ? pending(p)
        : calendarFilter === "Upcoming"
          ? p.day > 0 || p.time >= "14:00"
          : p.result === calendarFilter),
  );
  return (
    "<section>" +
    dayPicker() +
    wrap(
      "Business calendar · " + data.open + " – " + data.close,
      filterSelect(
        "calendarFilter",
        ["All", "Register checks", "Upcoming", "Attended", "No-show"],
        calendarFilter,
        "calendarFilter=this.value;render()",
        "Filter appointments",
      ) +
        '<p class="muted">All services · ' +
        available().length +
        " open starts on " +
        week[calendarDay] +
        "</p>" +
        (rows.map(appointment).join("") || "No appointments in this view."),
    ) +
    "</section>"
  );
}
function openMetric(button) {
  calendarDay = 0;
  const label = button.querySelector("small").textContent;
  if (label === "Needs attention") {
    queueFilter = label;
    searchTerm = "";
    go("Inbox");
  } else {
    calendarFilter =
      label === "Register checks"
        ? label
        : label === "Verified visits"
          ? "Attended"
          : "All";
    go("Calendar");
  }
}
