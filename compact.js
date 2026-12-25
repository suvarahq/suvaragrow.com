// Keep one active editor, regardless of viewport size.
const workLayouts = ["List", "List", "Enrollments"];
const createLabels = ["New follow-up", "New opportunity", "Enroll customer"];
function workDialog(title, content) {
  return `<dialog class="workDialog" aria-label="${enc(title)}"><div class="drawerHead"><h2>${enc(title)}</h2><button type="button" onclick="dismissWork(this.closest('dialog'))">Close</button></div>${content}</dialog>`;
}
function dismissWork(dialog) {
  if (!mayLeave()) return;
  editing = false;
  dialog.close();
  if (dialog.querySelector("#createWork")) {
    dialog.querySelector("form").reset();
    enrollmentHint();
  }
  if (dialog.id === "recordDialog") dialog.remove();
}
function showWork(dialog) {
  dialog.oncancel = (e) => {
    e.preventDefault();
    dismissWork(dialog);
  };
  dialog.showModal();
  dialog.scrollTop = 0;
}
function openRecord(i, j) {
  const p = people()[i],
    r = relationship(p).work[j];
  if(!r.kind && frontDesk){
    const status=workState(r);
    return customerDrawer(i,"Task",status,status==="Overdue",dueLabel(r),workDetail({p,i,j,r},true),j);
  }
  const list = $("workList");
  list.insertAdjacentHTML(
    "beforeend",
    workDialog(
      ["Follow-up", "Opportunity", "Journey"][r.kind],
      workDetail({ p, i, j, r }),
    ),
  );
  const dialog = list.lastElementChild;
  dialog.id = "recordDialog";
  dialog.dataset.record = "work-" + i + "-" + j;
  showWork(dialog);
}
function workRow({ p, i, j, r }) {
  const state = workState(r);
  const task = relationship(p).work.find(
    (t) => !t.done && (t.journey === j || t.deal === j),
  );
  const count = r.kind === 2 ? r.step - 1 - Number(!!task) : 0;
  const metric = [
    r.kind === 0 ? dueLabel(r).replace(" · ", " ") : "",
    r.kind === 1 ? money(r.linked ? p.sale : r.value) : "",
    state === "Stopped" ? "Stopped" : count + " / 2 complete",
  ][r.kind];
  const urgent = state === "Overdue";
  const tone =
    urgent || state === "Lost"
      ? "red"
      : ["Paused", "Today", "Negotiating"].includes(state)
        ? "gold"
        : ["Active", "Won", "Completed", "Finished"].includes(state)
          ? "jade"
          : "iris";
  const multi = !r.kind && canWork(r) && !r.done && r.day < week.length - 1;
  const caption =
    r.kind === 2
      ? state === "Stopped"
        ? "Ended"
        : task
          ? dueLabel(task)
          : plays[r.play][r.step] || "Finished"
      : r.kind === 1
        ? task
          ? dueLabel(task)
          : r.linked
            ? "Verified"
            : "Estimate"
        : r.repeat
          ? "Daily"
          : "";
  return `<div class="record ${tone}" data-status="${state}">
 ${multi ? `<label class="recordCheck"><input type="checkbox" aria-label="Select ${enc(p.name)} · ${enc(r.title)}" data-i="${i}" data-j="${j}" onchange="batchLabel()"></label>` : ""}
 <button class="recordMain" id="work-${i}-${j}" onclick="openRecord(${i},${j})">
 <span class="identity"><span class="initials" aria-hidden="true">${enc(
   p.name
     .split(/\s+/)
     .slice(0, 2)
     .map((n) => n[0])
     .join(""),
 )}</span><b>${enc(p.name)}</b><span>${enc(r.title)}</span></span>
 <span class="responsible">${enc(r.by)} · ${enquiryId(p)}</span>
 <span class="measure">${enc(metric)}<small>${enc(caption)}</small></span>
 <span class="flag">${state}</span><span aria-hidden="true" class="dots">•••</span></button></div>`;
}
function setWorkLayout(k, layout) {
  workLayouts[k] = layout;
  render();
  document.querySelector(".modes [aria-pressed=true]")?.focus();
}
function workIndex(k, filters, rows, selected, options, form) {
  const mode = workLayouts[k];
  const layouts = [
    [],
    ["List", "Board"],
    ["Enrollments", "Overview", "Templates"],
  ][k];
  const board = mode === "Board",
    monitor = mode === "Enrollments" || mode === "List" || board;
  const add = can("reply") && people().some(p=>k===1||(!p.dnc&&!p.consentScope)) && (k===1 || (!people()[workPerson]?.dnc&&!people()[workPerson]?.consentScope));
  const tools = layouts
    .map(
      (l) =>
        `<button aria-pressed="${mode === l}" onclick="setWorkLayout(${k},'${l}')">${l}</button>`,
    )
    .join("");
  const newButton = add
    ? button(
        "+ " + createLabels[k],
        "showWork($('createWork').closest('dialog'))",
        "primary",
      )
    : "";
  const chips = ["All", ...filters]
    .map(
      (t) =>
        `<button aria-pressed="${workFilter === t}" onclick="filterWork('${t}')">${t} ${t === "All" ? rows.length : rows.filter((x) => workState(x.r) === t).length}</button>`,
    )
    .join("");
  const total = money(
    rows.reduce(
      (n, { r }) =>
        n + (["Lost", "Won"].includes(workState(r)) ? 0 : r.value || 0),
      0,
    ),
  );
  let body = selected.map(workRow).join("");
  if (board)
    body = filters
      .filter((t) => workFilter === "All" || workFilter === t)
      .map((t) => {
        const col = selected.filter((x) => workState(x.r) === t);
        return `<div class="lane" data-lane="${t}"><h3>${t} · ${col.length}</h3>${col.map(workRow).join("") || "<small>No opportunities</small>"}</div>`;
      })
      .join("");
  if (!monitor)
    body = plays
      .map(([name, ...steps], index) => {
        const sample = rows.filter((x) => x.r.play === index);
        return `<section class="journeyTile"><h3>${name}</h3>${mode === "Templates" ? "<ol>" + steps.map((t) => "<li>" + t + "</li>").join("") + "</ol>" + (add ? button("Enroll", "choosePlay(" + index + ")", "link") : "") : `<b>${sample.length} enrolled</b>${filters.map((f) => "<p>" + f + " · " + sample.filter((x) => x.r.state === f).length + "</p>").join("")}`}</section>`;
      })
      .join("");
  return `<article class="workIndex">
 <div class="workBar"><h2>${["Work queue", "Pipeline", "Journey monitor"][k]}</h2>${k === 1 ? `<strong>Open · ${total}</strong>` : ""}${newButton}</div>
 <div class="workBar">${tools ? '<div class="modes">' + tools + "</div>" : ""}${k === 2 && owner() && monitor ? button("Run automatic reviews", "runAutomation()", "link") : ""}</div>
 ${
   monitor
     ? `<div class="queryBar"><input type="search" placeholder="Search records" aria-label="Search records" oninput="searchRecords(this.value)"><select aria-label="Show customer" id="workScope" onchange="filterWork(this.value,true)"><option value="-1">Everyone</option>${options}</select></div>
 <div class="workFilters">${chips}</div>
 ${!k && can("reply") ? '<div class="batchTools"><button id="bulkSnooze" hidden onclick="snoozeTasks()">Snooze selected</button></div>' : ""}`
     : ""
 }
 <div id="workList" class="${board ? "board" : monitor ? "ledger" : "tiles"}">
 ${monitor && !board ? `<div class="recordLabels"><span>Customer · ${["Task", "Opportunity", "Journey"][k]}</span><span>Owner</span><span>${["Due · IST", "Value", "Progress"][k]}</span><span>Status</span></div>` : ""}
 ${body}<p id="workEmpty" role="status" ${selected.length || !monitor ? "hidden" : ""}>No matching records. Try another filter.</p></div>
 </article>${add ? workDialog(createLabels[k], "<p>" + ["Wed 16 Dec · 14:00 IST. Reminders are internal.", "Only a linked verified order counts as won.", "Choose manual review or queue one step per preview run. No outreach is sent."][k] + "</p>" + form) : ""}`;
}
function choosePlay(index) {
  const form = $("createWork");
  form.elements.play.value = index;
  enrollmentHint();
  showWork(form.closest("dialog"));
}
function searchRecords(value) {
  let count = 0;
  for (const row of document.querySelectorAll("#workList .record")) {
    row.hidden = !row.textContent
      .toLowerCase()
      .includes(value.toLowerCase().trim());
    if (!row.hidden) count++;
    else if (row.querySelector("input"))
      row.querySelector("input").checked = false;
  }
  for (const lane of document.querySelectorAll("#workList .lane")) {
    const visible = lane.querySelectorAll(".record:not([hidden])").length;
    lane.querySelector("h3").textContent = lane.dataset.lane + " · " + visible;
    lane.hidden = !!value.trim() && !visible;
  }
  $("workEmpty").hidden = !!count;
  batchLabel();
}
const pickedTasks = () => [
  ...document.querySelectorAll("#workList .record:not([hidden]) input:checked"),
];
function batchLabel() {
  if (!$("bulkSnooze")) return;
  const count = pickedTasks().length;
  $("bulkSnooze").hidden = !count;
  $("bulkSnooze").textContent = "Snooze +1 day (" + count + ")";
}
function snoozeTasks() {
  const checked = pickedTasks();
  if (
    !checked.length ||
    !confirm("Snooze " + checked.length + " selected follow-ups by one day?")
  )
    return;
  let changed = 0;
  for (const {
    dataset: { i, j },
  } of checked) {
    const a = relationship(people()[i]),
      r = a.work[j];
    if (r.kind || r.done || !canWork(r) || r.day >= week.length - 1) continue;
    r.day++;
    changed++;
    a.log.push(relOwner() + " snoozed " + r.title + " · " + dueLabel(r));
  }
  save(changed + " follow-ups snoozed");
}
document.addEventListener("keydown", (e) => {
  if (
    !e.target.matches(".recordMain") ||
    !["ArrowDown", "ArrowUp"].includes(e.key)
  )
    return;
  const visible = [
    ...document.querySelectorAll(".record:not([hidden]) .recordMain"),
  ];
  e.preventDefault();
  visible[
    visible.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1)
  ]?.focus();
});

// Keep secondary sections accessible without displaying every editor at once.
function compactSections() {
  const view = $("view");
  const fold = (root, label, children) => {
    if (!children.length) return;
    const d = document.createElement("details"),
      s = document.createElement("summary");
    d.className = "secondaryBlock";
    s.textContent = label;
    d.append(s);
    root.insertBefore(d, children[0]);
    d.append(...children);
  };
  const headings = {
    Today: ["Published routing"],
    Locations: ["Create a sample business"],
    Calendar: ["Schedule an open enquiry"],

    Billing: ["Voice spending limit"],
    Knowledge: ["Add an answer"],
  };
  for (const article of view.querySelectorAll("article")) {
    const h = article.querySelector(":scope>h2");
    if (!h || !headings[page]?.includes(h.textContent)) continue;
    const text = h.textContent;
    h.remove();
    fold(article, text, [...article.children]);
    article.classList.add("foldedPanel");
  }
  if (page === "Health" || page === "Team") {
    const title = [...view.querySelectorAll("h3")].find((n) =>
      /Event log|Assigned work/.test(n.textContent),
    );
    if (title) {
      const parent = title.parentElement;
      fold(
        parent,
        title.textContent,
        [...parent.children].slice([...parent.children].indexOf(title) + 1),
      );
      title.remove();
    }
  }
  if (
    [
      "Team",
      "Quality",
      "Campaigns",
      "AI agents",
      "Knowledge",
      "Integrations",
      "Locations",
      "Calendar",
      "Health",
      "Customers",
      "Agency",
      "Scheduling",
    ].includes(page)
  ) {
    for (const list of view.querySelectorAll("article")) {
      const controls = [
        ...list.querySelectorAll(
          ":scope > .item.row, :scope > div[data-customer] > .item.row",
        ),
      ];
      for (const row of controls) {
        const actions = row.querySelectorAll(":scope>button");
        if (actions.length !== 1 || row.querySelector("input,select,a,details"))
          continue;
        const action = actions[0];
        row.classList.add("actionRow");
        row.onclick = (e) => {
          if (!e.target.closest("button") && !getSelection().toString())
            action.click();
        };
      }
    }
  }
}
