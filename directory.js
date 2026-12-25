// The inbox and directory keep their own searches and scroll positions behind one drawer.
function directoryView(inbox) {
  const rows = people()
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => inbox || p.contact === i);
  if (inbox) rows.sort((a, b) => Number(!!b.p.task) - Number(!!a.p.task));
  const tools = inbox
    ? queueControls()
    : (owner()
        ? button("Contact preferences", "manageConsent()", "link")
        : "") +
      '<input type="search" id="findCustomer" aria-label="Search customers" oninput="findCustomer(this.value)" placeholder="Name, language or source"><p hidden id="none">No customers match.</p>';
  return `<article class="peopleDirectory" id="${inbox ? "queue" : "directory"}" tabindex="-1"><h2>${inbox ? "All enquiries" : "Customer directory"}</h2>
 <div class="directoryTools">${tools}</div>
 ${rows
   .map(
     ({
       p,
       i,
     }) => `<div data-${inbox ? "person" : "customer"}="${i}"><div class="item row">
 <button class="directoryRow" aria-haspopup="dialog" aria-label="Open ${enc(p.name)}" onclick="openDirectory(${i})"><span class="initials">${enc(
   p.name
     .trim()
     .split(/\s+/)
     .slice(0, 2)
     .map((x) => x[0])
     .join("")
     .toUpperCase(),
 )}</span><span><b>${enc(inbox ? contactName(p) : p.name)}</b><small>${enc(p.lang)} · ${enc(p.source)}</small></span>
 <span class="directoryStatus">${enc(p.dnc ? "Do not contact" : inbox ? p.task || taskState(p) : related(p).length + " " + (related(p).length === 1 ? "enquiry" : "enquiries"))}</span><span aria-hidden="true">›</span></button></div></div>`,
   )
   .join("")}</article>`;
}
function directoryBooking(p, i) {
  if (!readable(p)) return "<p>Access restricted to assigned staff.</p>";
  if (liveHold(i)) return holdNotice(i);
  if (p.closed)
    return "<p>Reopen this enquiry in Conversation before booking.</p>";
  if (p.time) {
    const register = can("register")
      ? p.result
        ? button("Correct register", "mark('')")
        : button("Mark attended", "mark('Attended')", "primary") +
          button("No-show", "mark('No-show')")
      : "Register access required";
    return `<p><b>${enc(when(p))} IST</b></p><p>${enc(bookingText(p.booking))}</p>
 ${p.result || pending(p) ? register : can("book") ? `<details><summary>Reschedule</summary>${scheduleEditor(p)}</details>${button("Cancel appointment", "cancelVisit()", "link stopAction")}` : "Booking access required."}`;
  }
  if (!can("book")) return "<p>Booking access required.</p>";
  if (p.task && !p.claim)
    return `<p>Take over this enquiry to pause AI and agree on a time.</p>${button("Take over", "claim()", "primary")}`;
  return scheduleEditor(p);
}
function directoryContext(p, i) {
  if (!readable(p)) return "";
  return `${p.task ? `<p>${enc(p.task)}</p>` : ""}${assignment(p)}
 ${!liveHold(i) && p.task && !p.claim && can("reply") ? button("Take over", "claim()", "primary") : ""}
 ${!liveHold(i) && can("reply") ? taskActions(p) : ""}`;
}
function openDirectory(i) {
  if (!frontDesk || !["Inbox", "Customers"].includes(page) || !people()[i])
    return;
  const p = people()[i],
    inbox = page === "Inbox";
  if (!inbox && !mayLeave()) return;
  editing = false;
  current = i;
  if (!inbox) {
    profile = i;
    return showCustomer(i);
  }
  customerDrawer(
    i,
    "Booking",
    p.dnc ? "Do not contact" : taskState(p),
    pending(p),
    p.source + " · " + enquiryId(p),
    directoryBooking(p, i),
    undefined,
    true,
  );
}
function followupForm(p) {
  if (!readable(p) || !can("reply") || p.dnc || p.consentScope) return "";
  const team = owner()
    ? [
        "Owner",
        ...clinic()
          .team.filter((m) => m.reply && active(m))
          .map((m) => m.name),
      ]
    : [relOwner()];
  return `<details class="inlineFollow"><summary>Add follow-up</summary>
 <form class="drawerEdit" data-action="followup">
 ${gField("Next action", "title")}
 ${gSelect("Assigned to", "by", optionsFor(team), relOwner())}
 ${gSelect(
   "Due day",
   "day",
   week.map((v, k) => [k, v]),
   0,
 )}
 <label>Time · IST<input type="time" name="time" required value="16:00"></label>
 <small>Internal task only. No customer message will be sent.</small>
 ${submit("Schedule follow-up")}<small role="status"></small></form></details>`;
}
function directoryRefresh(d, p, i, msg) {
  const selected = d.querySelector("[aria-selected=true]")?.id;
  const previous = d.querySelector("#visit-pane-0");
  const hadSlots = !!previous.querySelector("#slots");
  previous.innerHTML =
    directoryBooking(p, i) +
    (p.dnc || d.matches(".customer360") ? "" : contactControl(i));
  if (previous.querySelector("#slots")) refreshSlots();
  const shortcut = d.querySelector(
    '.drawerShortcuts button[onclick*="visit-tab-0"]',
  );
  if (shortcut) shortcut.hidden = !!(p.time || liveHold(i) || p.closed);
  const ctx = d.querySelector("[data-context]");
  if (ctx) ctx.innerHTML = directoryContext(p, i);
  const thread = d.querySelector("[data-thread]");
  if (thread) {
    const query = thread.querySelector("input").value;
    thread.innerHTML = conversation(p, false);
    const field = thread.querySelector("input");
    field.value = query;
    searchHistory(field);
  }
  const facts = d.querySelector("[data-facts]");
  if (facts) facts.innerHTML = visitProfile(p, related(p).filter(readable));
  const status = d.querySelector(".workHead .pill");
  if (status && !d.matches(".customer360")) status.textContent = taskState(p);
  refreshCustomer(d, p);
  d.querySelector(".directoryFeedback").textContent = msg;
  if (!hadSlots && previous.querySelector("#slots") && p.claim)
    d.querySelector("#visit-tab-0")?.click();
  else if (selected)
    d.querySelector("#" + selected)?.focus({ preventScroll: true });
  previous.scrollTop = 0;
}
function closeDirectory(d) {
  const y = scrollY,
    list = document.querySelector(".peopleDirectory"),
    offset = list?.scrollTop;
  const target = page === "Inbox" ? "person" : "customer";
  const id = page === "Inbox" ? current : people()[current]?.contact;
  d.remove();
  if (!list || !list.isConnected) return;
  const checked = [...list.querySelectorAll(".batchPick:checked")].map(
    (x) => x.closest("[data-person]").dataset.person,
  );
  const batch = $("batch")?.open;
  render();
  if ($("batch")) {
    $("batch").open = batch;
    for (const index of checked) {
      const box = document.querySelector(
        '[data-person="' + index + '"] .batchPick',
      );
      if (box) box.checked = true;
    }
    countBatch();
  }
  document.querySelector(".peopleDirectory").scrollTop = offset;
  document
    .querySelector("[data-" + target + "='" + id + "'] button")
    ?.focus({ preventScroll: true });
  window.scrollTo(0, y);
}

function openInlineTask(button) {
  const d = button.closest("dialog,.customer360");
  d.querySelector("#visit-tab-2").click();
  const section = d.querySelector(".inlineFollow");
  section.open = true;
  section.querySelector("input").focus();
}

function fullCustomer(i) {
  if (!readable(people()[i]) || !go("Customers", i)) return;
  openDirectory(i);
}

function customerSummary(p, records) {
  const bookings = records.filter((q) => q.time);
  const value = charges()
    .filter((r) => records.includes(people()[r.i]))
    .reduce((n, r) => n + r.paid - r.refund, 0);
  return `<div class="customerStats"><div>Net payments<b>${money(value)}</b></div><div>Bookings<b>${bookings.length}</b></div><div>Attended<b>${bookings.filter((q) => q.result === "Attended").length}</b></div></div>
  <small>Lifetime payments at this location, after refunds</small>
  <div class="relBox"><strong>✦ AI brief · preview</strong><p>${enc(relationship(p).brief || p.thread.at(-1) || p.source)}</p>${funnelHint(people().indexOf(p))}${evidencePanel(p)}</div>
  <h3>Upcoming appointments</h3>${
    bookings
      .filter((q) => !q.result && !pending(q))
      .map(
        (q) =>
          "<p>" + enc(when(q)) + " · " + enc(bookingText(q.booking)) + "</p>",
      )
      .join("") || "<p>No upcoming appointments</p>"
  }`;
}

function showCustomer(i) {
  const p = people()[i],
    records = related(p).filter(readable);
  const list = $("directory");
  list
    .querySelectorAll("[data-customer]")
    .forEach((row) =>
      row
        .querySelector("button")
        .setAttribute(
          "aria-current",
          String(+row.dataset.customer === p.contact),
        ),
    );
  const host = $("customerCanvas");
  host.querySelector("dialog.customer360")?.remove();
  const d = document.createElement("dialog");
  d.className = "customer360 visitBody";
  d.setAttribute("aria-label", "Customer 360°");
  host.append(d);
  const actions = can("reply") && !p.dnc && !p.consentScope;
  const tabs = [
    [2, "Overview"],
    [1, "Conversations"],
    [0, "Bookings"],
    [3, "Activity"],
  ];
  d.innerHTML = `<div class="visitSummary"><div class="workHead"><b>Customer 360°</b>${button("Back to list", "leaveCustomer()", "link")}</div>
  <div class="customerIdentity"><span aria-hidden="true">${enc(list.querySelector("[aria-current=true] .initials")?.textContent || "")}</span><div><h3>${enc(p.name)}</h3><small>${enc(p.lang)} · ${enc(p.originPhone || p.email || p.source)}</small>
  </div>${contactControl(i)}</div></div>`;
  d.oncancel = (e) => {
    e.preventDefault();
    leaveCustomer();
  };
  d.onclick = (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      leaveCustomer();
  };
  d.showModal();
  if (!readable(p)) {
    d.insertAdjacentHTML(
      "beforeend",
      "<p>Access restricted to assigned staff.</p>",
    );
    return;
  }
  const content = [
    directoryBooking(p, i),
    `<div data-context>${directoryContext(p, i)}</div><div data-thread>${conversation(p, false)}</div>${inlineReply(p)}${records
      .filter((q) => q !== p)
      .map(
        (q) =>
          "<h3>" +
          enquiryId(q) +
          " · " +
          enc(q.source) +
          "</h3>" +
          historyCards(q),
      )
      .join("")}`,
    `${followupForm(p)}<div data-summary>${customerSummary(p, records)}</div>${inlineProfile(p, records)}`,
    customerActivity(records),
  ];
  d.insertAdjacentHTML(
    "beforeend",
    `<div role="tablist" aria-label="Customer views">${tabs.map(([k, label]) => `<button role="tab" id="visit-tab-${k}" aria-controls="visit-pane-${k}">${label}</button>`).join("")}</div>
  <div class="drawerShortcuts">${!drawerReplyBlock(p) ? button("Reply", "$('visit-tab-1').click();document.querySelector('.customer360 [name=message]')?.focus()", "link") : ""}${actions ? button("Add follow-up", "openInlineTask(this)", "link") : ""}${can("book") && !p.time && !liveHold(i) && !p.closed ? button("Book appointment", "$('visit-tab-0').click()", "link") : ""}${can("reply") && (owner() || related(p).every(readable)) ? button("Edit", "editCustomer()", "link") : ""}</div><small class="directoryFeedback" role="status"></small>
  ${tabs.map(([k]) => `<section class="visitPane" role="tabpanel" id="visit-pane-${k}" aria-labelledby="visit-tab-${k}">${content[k]}</section>`).join("")}`,
  );
  setupDrawerActions(d, p, i);
  visitTabs(d);
  $("visit-tab-2").click();
  if ($("slots")) refreshSlots();
}
function editCustomer() {
  $("visit-tab-2").click();
  const form = document.querySelector(".customer360 [data-action=profile]");
  if (form) {
    form.closest("details").open = true;
    form.elements.customer.focus();
  }
}
function leaveCustomer() {
  if (!mayLeave()) return;
  editing = false;
  const dialog = document.querySelector(".customer360");
  dialog.close();
  dialog.remove();
  $("directory").querySelector("[aria-current=true]")?.focus();
}

function customerActivity(records) {
  return records
    .map(
      (q) =>
        `<h3>${enquiryId(q)} · ${enc(q.source)}</h3><p>${growth().promos[q.promo] ? enc(campaignLabel(growth().promos[q.promo])) : "No linked campaign"}</p><p>${enc(when(q))} · ${enc(q.result || taskState(q))}</p>${funnelHint(people().indexOf(q))}${relationship(
          q,
        )
          .log.slice()
          .reverse()
          .map((t) => "<p>" + enc(t) + "</p>")
          .join("")}`,
    )
    .join("");
}
function refreshCustomer(d, p) {
  if (!d.matches(".customer360")) return;
  const records = related(p).filter(readable);
  d.querySelector("[data-summary]").innerHTML = customerSummary(p, records);
  d.querySelector("#visit-pane-3").innerHTML = customerActivity(records);
  d.querySelector(".visitSummary small").textContent =
    p.lang + " · " + (p.originPhone || p.email || p.source);
  const row = document.querySelector(
    '[data-customer="' + p.contact + '"] .directoryRow',
  );
  if (row) {
    row.querySelector("b").textContent = p.name;
    const initials = p.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
    row.querySelector(".initials").textContent = initials;
    d.querySelector(".customerIdentity [aria-hidden]").textContent = initials;
    row.querySelector("small").textContent =
      p.lang + " · " + people()[p.contact].source;
    row.setAttribute("aria-label", "Open " + p.name);
  }
}
