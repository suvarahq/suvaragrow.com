// Desktop enhancements use the same records and permission checks as the phone layout.
const desktop = matchMedia("(min-width:781px)");
const glyphs = {
  "Lead sources":"M3 3v8h18V3ZM12 11v10m-5-5 5 5 5-5",
  Funnels:"M3 4h18l-7 8v7l-4 2v-9Z",
  ...symbols,
  "Phone numbers":"M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 3-5 1Q4 16 3 6Z",
  "Follow-ups": symbols.Calendar||symbols["Follow-ups"],
  "Get started":"M12 2v20M2 12h20M5 5l14 14M19 5 5 19","Pages & forms":"M5 3h14v18H5ZM8 8h8M8 13h5", Payments:"M3 5h18v14H3ZM3 10h18M6 15h4", Outcomes:"M3 3v18h18M6 14l4-4 4 3 7-9", suvarabooks:"M4 3h16v18H4ZM8 8h8M8 13h8",
  Opportunities: "M3 20h18M5 16l6-7 4 3 6-9M15 3h6v6",
  Journeys: "M4 5h12a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h12",
  Customers:
    "M16 21v-3a6 6 0 0 0-12 0v3M10 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 5q5 3 0 6M18 14q4 2 3 6",
  Scheduling: "M12 2a10 10 0 1 0 .01 0M12 6v6l4 2",
  Locations: "M12 22Q-4 6 12 2Q28 6 12 22M12 8a2 2 0 1 0 .01 0",
  Performance: "M3 3v18h18M7 15l5-6 4 3 5-7",
  "Media library": "M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8h1",
  Campaigns: "M3 9l17-6v16L3 13ZM6 14l2 7h4l-2-6",
  Quality: "M12 2l9 4v6q-1 6-9 10-8-4-9-10V6ZM8 11l3 3 5-5",
  Team: "M9 10a3 3 0 1 0 0-6 3 3 0 1 0 0 6M2 20q1-11 14 0ZM19 8v8m-4-4h8",
  "AI agents": "M12 2v4M3 6h18v14H3ZM8 11v2m8-2v2M9 16h6",
  Knowledge: "M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  Integrations: "M9 8l5-5q8-2 7 6l-5 5M8 10l-5 5q-2 8 6 6l5-5M8 16l8-8",
  Health: "M2 12h5l3-8 4 16 3-8h5",
  Billing: "M2 5h20v14H2ZM2 10h20M6 15h4",
  Settings: "M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8Zm5 10h4v6h-4Z",
  Agency: "M3 7h18v14H3ZM8 7V3h8v4M3 12h18m-10 0v2h2v-2",
};
function desktopChrome() {
  const nav = $("nav");
  const old = nav.scrollTop;
  nav.querySelectorAll(".navGroup").forEach((g, i) => {
    g.dataset.label = ["Workspace", "Growth", "Management"][i];
    for (const b of g.children) {
      const key = b.textContent.split(" (")[0];
      b.insertAdjacentHTML(
        "afterbegin",
        '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
          glyphs[key] +
          '"/></svg>',
      );
    }
  });
  if (agency()) {
    const clients = document.createElement("div");
    clients.className = "navGroup";
    clients.dataset.label = "Shared clients";
    portfolio.clients.forEach((b, i) => {
      if (!b.locations.some((l) => l.grant !== grants[0] || l.request)) return;
      const link = document.createElement("button");
      link.textContent = b.name;
      link.onclick = () => {
        selectClient(i);
        window.scrollTo(0, 0);
      };
      if (agencyClient === i) link.className = "active";
      clients.append(link);
    });
    nav.append(clients);
  }
  nav.scrollTop = old;
  $("deskTools").innerHTML = agency()
    ? ""
    : button("Find screen　⌘ / Ctrl K", "quickFind()") +
      (can("reply") && page !== "Add"
        ? button("＋ New enquiry", "tapTab('Add')", "primary")
        : "");
  $("deskTools").hidden = agency();
  if (desktop.matches)
    nav.querySelector(".active")?.scrollIntoView({ block: "nearest" });
}
function quickFind() {
  if (agency() || document.querySelector("dialog[open]")) return;
  tapTab("More");
  $("findPage").focus();
}
document.addEventListener("keydown", (e) => {
  if (!desktop.matches || agency()) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    quickFind();
  }
  if (e.key === "Enter" && e.target === $("findPage")) {
    e.preventDefault();
    $("destinations").querySelector("button:not([hidden])")?.click();
  }
});
function deskView() {
  desktopChrome();
  if (page === "Inbox" && $("queue")) {
    if (owner()) {
      $("matchCount").insertAdjacentHTML(
        "afterend",
        '<details id="batch" class="desk"><summary>Assign multiple tasks</summary><label>On-shift team member <select id="batchOwner">' +
          clinic()
            .team.map((m, i) =>
              active(m) && m.reply
                ? '<option value="' + i + '">' + m.name + "</option>"
                : "",
            )
            .join("") +
          '</select></label><button id="batchGo" class="primary" disabled onclick="assignBatch()">Assign selected</button></details>',
      );
      for (const row of document.querySelectorAll("[data-person]")) {
        const p = people()[row.dataset.person];
        if (p.task && !p.claim)
          row
            .querySelector(".item")
            .insertAdjacentHTML(
              "afterbegin",
              '<input type="checkbox" class="batchPick" onchange="countBatch()" aria-label="Select ' +
                enc(p.name) +
                '">',
            );
      }
    }
    $("detail")?.insertAdjacentHTML(
      "afterbegin",
      '<div class="desk stepper"><button onclick="stepRecord(-1)">← Previous</button><button onclick="stepRecord(1)">Next →</button></div>',
    );
  }
  if (page === "Calendar") {
    const a = $("calendarFilter").closest("article");
    a.insertAdjacentHTML(
      "beforeend",
      '<section class="desk"><h3>Provider workload · ' +
        week[calendarDay] +
        "</h3>" +
        plan()
          .providers.map((x, i) => {
            const slots = siteDay(calendarDay).filter((t) => t.provider === i);
            if (!x.sites.includes(locationIndex) && !slots.length) return "";
            return item(
              enc(x.name) +
                "<br><small>" +
                (x.leave === calendarDay
                  ? "Day off"
                  : x.start + " – " + x.end) +
                "</small>",
              slots
                .map((t) =>
                  frontDesk && people().includes(t.p)?button(t.p.time+" · "+enc(plan().services[t.service].name),"showVisit("+people().indexOf(t.p)+")","visitChip"):tag(t.p.time + " · " + enc(plan().services[t.service].name)),
                )
                .join(" ") || "<small>No reservations here</small>",
            );
          })
          .join("") +
        "</section>",
    );
  }
  if (!frontDesk && page === "Performance" && owner()) {
    $("view").insertAdjacentHTML(
      "beforeend",
      '<section class="desk">' +
        wrap(
          "Channel comparison",
          "<table><thead><tr><th>Source</th><th>Enquiries</th><th>Open tasks</th><th>Visits</th><th>Orders</th><th>Order value</th></tr></thead><tbody>" +
            ["Meta Ads", "Website", "WhatsApp", "Phone"]
              .map((s) => {
                const ps = people().filter((p) => p.source === s);
                return (
                  "<tr><th>" +
                  s +
                  "</th>" +
                  [
                    ps.length,
                    ps.filter((p) => p.task).length,
                    ps.filter((p) => p.result === "Attended").length,
                    ps.filter((p) => p.sale).length,
                    money(ps.reduce((v, p) => v + (p.sale || 0), 0)),
                  ]
                    .map((n) => "<td>" + n + "</td>")
                    .join("") +
                  "</tr>"
                );
              })
              .join("") +
            "</tbody></table>" +
            button("Download location report", "exportLocation()"),
        ) +
        "</section>",
    );
  }
  if (["Agency", "Locations", "Team", "Quality"].includes(page)) {
    const panel = $("firstPanel");
    if (panel)
      panel
        .querySelector("h2")
        .insertAdjacentHTML(
          "afterend",
          '<input type="search" class="desk" oninput="deskFilter(this)" aria-label="Filter list" placeholder="Filter list"><small role="status"></small>',
        );
  }
}
function deskFilter(input) {
  const rows = [
    ...input.parentElement.querySelectorAll(":scope > .item"),
  ].filter((row) => row.querySelector("button"));
  let n = 0;
  rows.forEach((row) => {
    row.hidden = !row.textContent
      .toLowerCase()
      .includes(input.value.trim().toLowerCase());
    if (!row.hidden) n++;
  });
  input.nextElementSibling.textContent = n + " matching rows";
}
function exportLocation() {
  const a = document.createElement("a");
  a.download = "location-report.csv";
  const lines = [...document.querySelectorAll("#view table tr")].map((row) =>
    [...row.cells]
      .map((c) => '"' + c.textContent.replaceAll('"', '""') + '"')
      .join(","),
  );
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const visibleRows = () => [
  ...document.querySelectorAll("[data-person]:not([hidden])"),
];
function stepRecord(delta) {
  const rows = visibleRows().map((r) => Number(r.dataset.person));
  if (!rows.length) return;
  const i = rows.indexOf(current);
  go("Inbox", rows[i < 0 ? 0 : (i + delta + rows.length) % rows.length]);
}
function picked() {
  return visibleRows().filter((r) => r.querySelector(".batchPick:checked"));
}
function countBatch() {
  if (!$("batchGo")) return;
  const n = picked().length;
  $("batchGo").textContent = "Assign selected (" + n + ")";
  $("batchGo").disabled = !n || !$("batchOwner").value;
}
function assignBatch() {
  if (!owner() || !mayLeave()) return;
  const n = Number($("batchOwner").value),
    m = clinic().team[n],
    rows = picked();
  if (!m || !active(m) || !m.reply || !rows.length) return;
  if (!confirm("Assign " + rows.length + " visible tasks to " + m.name + "?"))
    return;
  for (const r of rows) {
    const p = people()[r.dataset.person];
    if (!p.task || p.claim) continue;
    p.assignee = n;
    p.thread.push("Assigned to " + m.name);
  }
  save(rows.length + " tasks assigned to " + m.name);
}
