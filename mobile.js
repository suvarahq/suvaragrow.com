const symbols = {
  Today: "M3 11 12 3l9 8v10h-6v-7H9v7H3Z",
  [pilot?"Follow-ups":"Calendar"]: "M4 5h16v16H4ZM8 3v5m8-5v5M4 10h16M8 15h2m4 0h2",
  Add: "M4 12h16M12 4v16",
  Inbox: "M3 5h18v13H9l-5 4v-4H3ZM8 10h8m-8 4h5",
  More: "M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z",
};
function drawDock(groups, count) {
  document.body.dataset.page = page;
  const dock = $("dock");
  dock.hidden = agency();
  if (agency()) {
    dock.replaceChildren();
    $("destinations").replaceChildren();
    return;
  }
  const active = ["Today", pilot?"Follow-ups":"Calendar", "Inbox", "Add"].includes(page)
    ? page
    : "More";
  dock.innerHTML = Object.entries(symbols)
    .map(
      ([name, path]) =>
        '<button data-tab="' +
        name +
        '" ' +
        (name === active ? 'aria-current="page" ' : "") +
        (name === "Add" && !can("reply") ? "disabled " : "") +
        "onclick=\"tapTab('" +
        name +
        '\')"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
        path +
        '"/></svg>' +
        name +
        (name === "Inbox" && count ? "<span>" + count + "</span>" : "") +
        "</button>",
    )
    .join("");
  $("destinations").innerHTML = groups
    .map(
      (g, i) =>
        "<h3>" +
        ["Daily work", "Scheduling and growth", "People and settings"][i] +
        "</h3><div>" +
        g
          .map((t) =>
            button(t, "openTab('" + t + "')", t === page ? "active" : ""),
          )
          .join("") +
        "</div>",
    )
    .join("");
}
function openTab(name) {
  $("sheet").close();
  go(name);
}
function tapTab(name,direct=false) {
  if(frontDesk&&owner()&&name==="Add"&&!direct&&!desktop.matches)return growthMenu();
  if (name === "More") {
    $("findPage").value = "";
    filterPages();
    $("sheet").showModal();
    $("sheet").scrollTop = 0;
    return;
  }
  if (name === "Add") {
    if (!can("reply") || !mayLeave()) return;
    addOrigin = { page, current, showingDetail, originPage, scroll: scrollY };
    editing = false;
    page = "Add";
    render();
    window.scrollTo(0, 0);
    document.querySelector("#view [name=name]").focus({ preventScroll: true });
    return;
  }
  go(name);
}
let addOrigin;
function cancelAdd() {
  if (!mayLeave()) return;
  editing = false;
  ({ page, current, showingDetail, originPage } = addOrigin);
  render();
  window.scrollTo(0, addOrigin.scroll);
}
function filterPages() {
  const term = $("findPage").value.trim().toLowerCase();
  let count = 0;
  for (const group of $("destinations").querySelectorAll("div")) {
    for (const b of group.children) {
      b.hidden = !b.textContent.toLowerCase().includes(term);
      if (!b.hidden) count++;
    }
    group.previousElementSibling.hidden = !group.querySelector(
      "button:not([hidden])",
    );
  }
  $("noPages").hidden = count !== 0;
}
const screenHints = {
  "Lead sources":"Connections & routing",
  Funnels:"Conversion & recovery",
  "Get started":"Business setup","Pages & forms":"Online presence", Payments:"Razorpay · Sample transactions", Outcomes:"Payment evidence", suvarabooks:"Read-only connection",
  Today: "Your day",
  Calendar: "Availability and bookings",
  Inbox: "Conversations",
  Customers: "Customer 360°",
  "Follow-ups": "Tasks and commitments",
  Opportunities: "Sales pipeline",
  Journeys: "Customer nurturing",
  Scheduling: "Services and capacity",
  Locations: "Business overview",
  Performance: "Outcomes by source",
  "Media library": "Local assets",
  Campaigns: "Marketing assistant",
  Quality: "Conversation reviews",
  Team: "Shifts and permissions",
  "AI agents": "Agent studio",
  "Phone numbers":"Managed Vobiz lines",
  Knowledge: "Approved answers",
  Integrations: "Channel routing",
  Health: "Connection diagnostics",
  Billing: "Usage and limits",
  Settings: "Location preferences",
  Agency: "Client portfolio",
  Add: "Capture a new enquiry",
};
function jumpTo(id) {
  const node = $(id);
  node.tabIndex = -1;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "start" });
}
function decorateView() {
  const view = $("view");
  for (const text of view.querySelectorAll(".scheduler")) {
    const sale = text.parentElement.querySelector("form:has([name=amount])");
    if (sale) {
      sale.insertAdjacentHTML("afterbegin", "<h3>Direct sale</h3>");
      text.insertAdjacentHTML(
        "beforebegin",
        '<div class="alternative">or schedule a visit</div>',
      );
    }
  }
  if (page === "Add")
    document
      .querySelector("#view form")
      .insertAdjacentHTML(
        "afterbegin",
        '<p class="muted">Use fictional details. Saving opens the new conversation in Inbox.</p>',
      );
  const head = $("title").parentElement;
  head.classList.add("pageHeading");
  head.querySelector("small").textContent =
    page === "Today" || page === "Calendar"
      ? "Wed 16 Dec · 2:00 pm IST · Demo"
      : screenHints[page] + " · Demo";

  const pair = view.querySelector(":scope > .grid");
  const parts = pair ? [...pair.children] : [];
  if (parts.length === 2 && !$("campaignForm") && !["Inbox", "Today"].includes(page)) {
    const [left, right] = parts;
    left.id = "firstPanel";
    right.id = "secondPanel";
    for (const [panel, target] of [
      [left, right],
      [right, left],
    ]) {
      const label = target.querySelector("h2")?.textContent;
      if (!label) continue;
      const b = document.createElement("button");
      b.className = "panelJump";
      b.textContent = (panel === left ? "↓ " : "↑ ") + label;
      b.onclick = () => jumpTo(target.id);
      panel.querySelector("h2").after(b);
    }
  }
  for (const [i, heading] of [
    ...view.querySelectorAll("article>h2"),
  ].entries()) {
    heading.classList.add("sectionHeading");
    heading.style.setProperty(
      "--tone",
      ["#5242bf", "#008471", "#cc6800", "#a43782"][i % 4],
    );
  }
  for (const node of view.querySelectorAll(".item.row")) {
    const title = node.querySelector("b");
    if (
      !title ||
      !node.querySelector("button") ||
      ![
        "Today",
        "Customers",
        "Team",
        "Inbox",
        "AI agents",
        "Integrations",
        "Locations",
        "Agency",
      ].includes(page)
    )
      continue;
    if (node.querySelector(".directoryRow")) continue;
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = title.textContent
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase();
    node.prepend(avatar);
  }
  for (const b of view.querySelectorAll("button")) {
    if (!["Selected", "Editing"].includes(b.textContent)) continue;
    b.classList.add("selectedAction");
  }
}
