// Local contact indices only identify records within one branch. A phone match
// propagates a stop, but cannot transfer a positive consent decision.
function contactGroups() {
  const groups = new Map();
  business().locations.forEach((loc, l) => {
    const records = (l === locationIndex ? data : loc.record).people;
    records.forEach((p, i) => {
      const root = records[p.contact ?? i] || p;
      root.contactRef ??= crypto.randomUUID();
      const id = root.businessCustomerId || root.contactRef;
      if (!groups.has(id))
        groups.set(id, {
          id,
          name: root.name,
          locations: new Set(),
          phones: new Set(),
          records: [],
        });
      const g = groups.get(id);
      g.locations.add(loc.name);
      g.records.push(p);
      const phone = String(p.originPhone || "")
        .replace(/\D/g, "")
        .replace(/^91(?=\d{10}$)/, "");
      if (phone) g.phones.add(phone);
    });
  });
  return [...groups.values()];
}
const contactLedger = () => (business().contactHistory ??= []);
function contactDecision(id) {
  return contactLedger().findLast((x) => x.id === id);
}
function logChoice(g, scope, source, reference = "", actor = relOwner()) {
  const entry = {
    id: g.id,
    scope,
    source,
    reference,
    actor,
    location: branch().name,
    time: "Wed 16 · 14:00 IST",
    phones: [...g.phones],
  };
  contactLedger().push(entry);
  const note = [entry.actor, scope, source, entry.location, entry.time].join(
    " · ",
  );
  for (const p of g.records) {
    (p.permissions ??= []).push(note);
    p.relationship?.log.push(note);
  }
}
const consentChoices = [
  "WhatsApp replies",
  "WhatsApp replies and payment help",
  "AI calls about missed visits",
];
function applyContactStops() {
  const groups = contactGroups();
  const phones = new Set();
  for (const g of groups) {
    let decision = contactDecision(g.id);
    if (!decision && g.records.some((p) => p.dnc)) {
      logChoice(g, "Do not contact", "Previous opt-out");
      decision = contactDecision(g.id);
    }
    if (decision?.scope === "Do not contact")
      for (const n of g.phones) phones.add(n);
  }
  // Include blocked destinations even when a branch is reset.
  for (const entry of contactLedger())
    if (entry === contactDecision(entry.id) && entry.scope === "Do not contact")
      for (const n of entry.phones) phones.add(n);
  let size;
  do {
    size = phones.size;
    for (const g of groups)
      if ([...g.phones].some((n) => phones.has(n)))
        for (const n of g.phones) phones.add(n);
  } while (size !== phones.size);
  for (const g of groups) {
    let decision = contactDecision(g.id);
    if (
      [...g.phones].some((n) => phones.has(n)) &&
      decision?.scope !== "Do not contact"
    ) {
      logChoice(g, "Do not contact", "Matching blocked phone");
      decision = contactDecision(g.id);
    }
    if (!decision) continue;
    for (const p of g.records) {
      const stopped = decision.scope === "Do not contact";
      const index = contactLedger().indexOf(decision);
      const a = people().includes(p) ? relationship(p) : p.relationship;
      if (stopped || p.consentRevision !== index) {
        p.consentRevision = index;
        p.dnc = stopped;
        p.consentScope = decision.scope;
        p.chat = !stopped && decision.scope !== consentChoices[2];
        p.recoveryStop = stopped || decision.scope === consentChoices[0];
        p.recoveryGrant = p.recoveryStop
          ? null
          : {
              channel: p.chat ? "chat" : "voice",
              reason: p.chat ? "Payment failed" : "Missed visit",
              source: "Verified opt-in · " + decision.source,
              elapsed: 0,
            };
      }
      if (!a) continue;
      // Re-entry never grants marketing or restarts old work.
      a.blocked = true;
      if (stopped) {
        for (const t of a.work) {
          if (t.kind === 0 && !t.done) {
            t.done = t.cancelled = true;
            t.outcome = "Do not contact";
          }
          if (t.kind === 2 && t.state !== "Finished") t.state = "Stopped";
        }
      }
    }
  }
}
function requestBusinessStop(p) {
  for (const g of contactGroups())
    if (g.records.includes(p))
      logChoice(g, "Do not contact", "Customer opt-out");
  applyContactStops();
}
function manageConsent() {
  if (!owner()) return;
  const d = artPanel("Contact preferences");
  const groups = contactGroups().filter((g) => contactDecision(g.id));
  fillTool(
    d,
    `<div class="growForm"><b>${enc(business().name)} · All locations</b>
 <label>Search customers<input type="search" placeholder="Name, phone or location"></label>
 ${gSelect("Show", "status", optionsFor(["Opted out", "Opted back in", "All decisions"]), "Opted out")}
 <div class="consentList" aria-live="polite"></div></div>`,
  );
  const list = d.querySelector(".consentList");
  const draw = () => {
    const query = d.querySelector("input").value.trim().toLowerCase(),
      filter = d.querySelector("select").selectedIndex;
    list.innerHTML =
      groups
        .map((g, i) => {
          const decision = contactDecision(g.id),
            blocked = decision.scope === "Do not contact";
          if (filter !== 2 && filter !== Number(!blocked)) return "";
          if (
            ![g.name, ...g.locations, ...g.phones]
              .join(" ")
              .toLowerCase()
              .includes(query)
          )
            return "";
          return `<section class="growRow"><b>${enc(g.name)}</b> ${tag(decision.scope, blocked)}
 <small>${enc([...g.locations].join(" · "))} ${[...g.phones].map((n) => "•••• " + n.slice(-4)).join(" ")}</small>
 <details><summary>Consent history</summary>${contactLedger()
   .filter((x) => x.id === g.id)
   .reverse()
   .map(
     (x) =>
       "<p>" +
       enc(
         [x.scope, x.source, x.reference, x.actor, x.location, x.time]
           .filter(Boolean)
           .join(" · "),
       ) +
       "</p>",
   )
   .join("")}</details>
 <button data-choice="${i}">${blocked ? "Record opt-in" : "Do not contact"}</button></section>`;
        })
        .join("") || "<p>No matching customers.</p>";
  };
  d.querySelector("input").oninput = draw;
  d.querySelector("select").onchange = draw;
  draw();
  list.onclick = (e) => {
    const g = groups[e.target.dataset.choice];
    if (!g || !owner()) return;
    if (contactDecision(g.id).scope === "Do not contact")
      return optInForm(d, g);
    if (
      !confirm(
        "Stop contact with " +
          g.name +
          " across all locations and cancel pending follow-ups?",
      )
    )
      return;
    requestBusinessStop(g.records[0]);
    d.close();
    save("Do not contact · All locations");
  };
}
function optInForm(d, g) {
  const prior = contactDecision(g.id);
  const matches = contactGroups().filter(
    (other) =>
      other.id !== g.id && [...other.phones].some((n) => g.phones.has(n)),
  );
  const verification = matches.length
    ? `<fieldset><legend>Shared phone · Check identity</legend>
 <p>${matches.map((x) => enc(x.name) + " · " + enc([...x.locations].join(", "))).join("<br>")}</p>
 ${tick("I verified that every profile above belongs to this same customer. Apply their request to these profiles too.", "same", false)}</fieldset>`
    : "";
  fillTool(
    d,
    `<form class="growForm"><b>${enc(g.name)} · All locations</b>
 ${matches.length ? "" : gButton("Preview customer opt-in", "", "link customerPreview")}
 <p>Only record a new request from the customer. Never contact them to ask for permission.</p>
 ${gSelect("How did the customer opt in?", "via", [["", "Choose evidence"], ...optionsFor(["Incoming message", "Inbound call", "Signed form in person"])], "")}
 ${gSelect("What did the customer allow?", "scope", [["", "Choose one permission"], ...optionsFor(consentChoices)], "")}
 ${gField("Evidence reference", "reference")}
 <small>Demo only · Use a fictional message, call or form ID.</small>
 ${tick("I verified the customer’s identity and their explicit request for this permission across all locations.", "verified", false)}
 ${verification}
 <small>Other outreach stays off. Cancelled tasks and journeys stay closed.</small>
 <p role="alert"></p>${submit("Confirm opt-in")}${gButton("Back", "this.closest('dialog').close();manageConsent()", "link")}</form>`,
  );
  const f = d.querySelector("form");
  const preview = f.querySelector(".customerPreview");
  if (preview) preview.onclick = () => customerOptIn(d, g, prior);
  f.elements.verified.required = true;
  if (matches.length) f.elements.same.required = true;
  f.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    if (
      !owner() ||
      contactDecision(g.id) !== prior ||
      !v.verified ||
      !v.via ||
      !v.reference.trim() ||
      !consentChoices.includes(v.scope)
    )
      return;
    const error = d.querySelector('[role="alert"]');
    if (contactLedger().some((x) => x.reference === v.reference.trim())) {
      error.textContent = "Use a new evidence reference for this request.";
      return;
    }
    if (matches.length && !v.same) return;
    const approved = [g, ...matches];
    const unresolved = contactGroups().some(
      (other) =>
        !approved.some((x) => x.id === other.id) &&
        [...other.phones].some((n) => approved.some((x) => x.phones.has(n))),
    );
    if (unresolved) {
      error.textContent =
        "More profiles share these numbers. Resolve the identity conflict before restoring contact.";
      return;
    }
    for (const customer of approved)
      logChoice(customer, v.scope, v.via, v.reference.trim());
    d.close();
    save("Opt-in recorded · " + v.scope + " only");
  };
}
function contactControl(i) {
  const p = people()[i];
  if (p.dnc)
    return '<span class="contactStop" role="status">Do not contact · All locations</span>';
  return (
    (p.consentScope
      ? `<small>Opted back in · ${enc(p.consentScope)} only</small>`
      : "") +
    (can("reply") && readable(p)
      ? gButton(
          "Do not contact",
          "recordContactStop(" + i + ")",
          "link stopAction",
        )
      : "")
  );
}
function recordContactStop(i) {
  const p = people()[i];
  if (!p || !can("reply") || !readable(p) || p.dnc) return;
  if (
    !confirm(
      "Mark " +
        p.name +
        " as Do not contact across every location of " +
        business().name +
        "? This stops WhatsApp and voice outreach, cancels open follow-ups and stops journeys for linked enquiries and matching phone numbers. Bookings and history stay intact.",
    )
  )
    return;
  requestBusinessStop(p);
  save("Do not contact recorded · pending follow-ups cancelled");
}
function calendarEntry(p, i) {
  const b = p.booking;
  return `<button class="visitRow" aria-haspopup="dialog" onclick="showVisit(${i})"><time>${enc(p.time)}</time><span><b>${enc(p.name)}</b><small>${enc(plan().services[b.service].name)} · ${enc(plan().providers[b.provider].name)} · ${b.duration} min</small></span>${tag(p.result || (pending(p) ? "Check register" : "Confirmed"), pending(p))}<span aria-hidden="true">›</span></button>`;
}
function visitProfile(p, records) {
  const tasks = records.flatMap((q) =>
    relationship(q)
      .work.filter((r) => !r.kind && !r.done)
      .map(
        (r) =>
          `<p><b>${enc(r.title)}</b><br><small>${enc(r.by)} · ${enc(dueLabel(r))}</small></p>`,
      ),
  );
  const notes = records.flatMap((q) =>
    q.notes.map((note) => `<p>${enc(note)}</p>`),
  );
  return `<dl>
 ${p.email ? `<dt>Email</dt><dd>${enc(p.email)}</dd>` : ""}
 <dt>Language</dt><dd>${enc(p.lang)}</dd>
 ${p.originPhone ? `<dt>Phone</dt><dd>${enc(p.originPhone)}</dd>` : ""}
 <dt>Enquiry</dt><dd>${enquiryId(p)} · ${enc(p.source)}</dd>
 <dt>WhatsApp</dt><dd>${p.dnc ? "Do not contact" : p.chat ? "Replies allowed" : "No reply permission"}</dd>
 <dt>Visits attended</dt><dd>${records.filter((q) => q.result === "Attended").length}</dd></dl>
 <h3>Open follow-ups</h3>${tasks.join("") || "<p>No pending follow-ups</p>"}
 <details class="teamNotes"><summary>Team notes (${notes.length})</summary>${notes.join("") || "No notes yet"}</details>
 <details><summary>Enquiry history (${records.length})</summary>${records.map((q) => `<p>${enquiryId(q)} · ${enc(q.source)}<br><small>${enc(when(q))} · ${enc(taskState(q))}</small></p>`).join("")}</details>
 <details><summary>Permission history</summary>${p.permissions.map((t) => `<p>${enc(t)}</p>`).join("") || "No changes recorded"}</details>`;
}

function visitTabs(d) {
  const tabs = [...d.querySelectorAll('[role="tab"]')];
  const panels = [...d.querySelectorAll('[role="tabpanel"]')];
  function activate(index) {
    tabs.forEach((tab, k) => {
      tab.tabIndex = k === index ? 0 : -1;
      tab.setAttribute("aria-selected", String(k === index));
      panels[k].hidden = k !== index;
    });
    tabs[index].focus({ preventScroll: true });
  }
  tabs.forEach((tab, k) => {
    tab.onclick = () => activate(k);
    tab.onkeydown = (e) => {
      const dest = {
        ArrowLeft: (k + tabs.length - 1) % tabs.length,
        ArrowRight: (k + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[e.key];
      if (dest === undefined) return;
      e.preventDefault();
      activate(dest);
    };
  });
}

function showVisit(i) {
  const p = people()[i];
  if (page !== "Calendar" || !p?.time) return;
  const b = p.booking,
    s = plan(),
    charge = charges().find((r) => r.id === p.chargeId);
  const status = p.result || (pending(p) ? "Check register" : "Confirmed");
  const actions =
    p.result || pending(p)
      ? can("register")
        ? p.result
          ? button("Correct register", "mark('')")
          : button("Mark attended", "mark('Attended')", "primary") +
            button("No-show", "mark('No-show')")
        : "Register access required"
      : can("book")
        ? `<details id="moveVisit"><summary>Reschedule</summary>${scheduleEditor(p)}</details>${button("Cancel appointment", "cancelVisit()", "link stopAction")}`
        : "Booking access required";
  const details = [
    ["Service", s.services[b.service].name],
    ["Provider", s.providers[b.provider].name],
    ["Location", business().locations[b.site].name],
    ["Resource", s.resources[b.asset]?.name],
    ["Price", money(b.price)],
    [
      "Advance",
      charge
        ? charge.status + " · " + money(charge.paid - charge.refund) + " net"
        : null,
    ],
    ["Source", p.source],
  ]
    .filter(([, v]) => v != null)
    .map(([k, v]) => `<dt>${k}</dt><dd>${enc(v)}</dd>`)
    .join("");
  current = i;
  customerDrawer(
    i,
    "Booking",
    status,
    pending(p),
    when(p) + " IST · " + b.duration + " min",
    `<dl>${details}</dl><div class="relLinks">${actions}</div>`,
  );
}
function customerDrawer(
  i,
  label,
  status,
  warn,
  subtitle,
  content,
  taskIndex,
  directory = false,
) {
  const p = people()[i];
  const records = related(p).filter(readable);
  const extra = records.filter((q) => q !== p);
  const sections = [[label, content]];
  const isTask = taskIndex !== undefined;
  if (readable(p)) {
    sections.push(
      [
        "Conversation",
        (directory ? `<div data-context>${directoryContext(p, i)}</div>` : "") +
          `<div data-thread>${conversation(p, false)}</div>` +
          extra
            .map(
              (q) =>
                `<details><summary>${enquiryId(q)} · ${enc(q.source)}</summary>${historyCards(q)}</details>`,
            )
            .join("") +
          inlineReply(p),
      ],
      ["Profile", followupForm(p) + inlineProfile(p, records)],
    );
  }
  const tabs =
    sections.length > 1
      ? `<div role="tablist" aria-label="${label} views">${sections.map(([title], k) => `<button type="button" role="tab" id="visit-tab-${k}" aria-controls="visit-pane-${k}" aria-selected="${k === 0}" tabindex="${k === 0 ? 0 : -1}">${title}</button>`).join("")}</div>`
      : "";
  const panels = sections
    .map(
      ([, content], k) =>
        `<section class="visitPane" tabindex="0" id="visit-pane-${k}" ${tabs ? `role="tabpanel" aria-labelledby="visit-tab-${k}"` : `aria-label="${label}"`} ${k ? "hidden" : ""}>${content}${p.dnc ? "" : contactControl(i)}</section>`,
    )
    .join("");
  const host = isTask ? $("workList") : $("view");
  host.insertAdjacentHTML(
    "beforeend",
    workDialog(
      directory
        ? page === "Inbox"
          ? "Enquiry"
          : "Customer"
        : isTask
          ? "Follow-up"
          : "Booking details",
      `<div class="visitBody"><div class="visitSummary"><div class="workHead"><h3>${enc(p.name)}</h3>${tag(status, warn)}</div><b>${enc(subtitle)}</b>${readable(p) ? button("View full Customer 360°", "fullCustomer(" + i + ")", "link") : ""}${p.dnc ? contactControl(i) : ""}</div>${tabs}${directory ? `<div class="drawerShortcuts">${readable(p) && can("reply") && !p.dnc && !p.consentScope ? gButton("Add follow-up", "openInlineTask(this)", "link") : ""}${readable(p) && can("book") && !p.time && !liveHold(i) && !p.closed ? gButton("Book appointment", "this.closest('dialog').querySelector('#visit-tab-0').click()", "link") : ""}</div><small class="directoryFeedback" role="status"></small>` : ""}${panels}</div>`,
    ),
  );
  const d = host.lastElementChild;
  if (isTask) {
    d.id = "recordDialog";
    d.dataset.record = "work-" + i + "-" + taskIndex;
  }
  d.classList.add("visitDrawer");
  setupDrawerActions(d, p, i);
  visitTabs(d);
  if (directory) {
    d.id = "detail";
    d.classList.add("directoryDrawer");
    d.dataset.page = page;
    d.onclose = () => closeDirectory(d);
  } else d.onclose = () => d.remove();
  showWork(d);
  if (directory)
    d.querySelector(
      page === "Inbox" ? "#visit-tab-1" : "#visit-tab-2",
    )?.click();
  if (d.querySelector("#moveVisit, #slots")) refreshSlots();
}

function customerOptIn(d, g, prior) {
  fillTool(
    d,
    `<form class="growForm">
 <small>Customer preview · Simulated verified sign-in</small>
 <b>${enc(g.name)} · ${enc(business().name)}</b>
 <p>You’ve opted out. You can stay opted out or choose one permission for all locations of this business.</p>
 <fieldset><legend>How may we contact you?</legend>
 ${["Reply to my WhatsApp messages", "Reply on WhatsApp and offer help if a payment fails", "Call me using an AI assistant if I miss a visit"].map((text, k) => `<label><input type="radio" required name="choice" value="${k}"> ${text}</label>`).join("")}
 </fieldset>
 ${tick("I agree to this contact across all locations. I can opt out again at any time.", "agree", false)}
 <small>No marketing. Past follow-ups stay cancelled.</small>
 ${submit("Opt back in")}${gButton("Stay opted out", "this.closest('dialog').close()", "link")}
 </form>`,
  );
  const f = d.querySelector("form");
  f.elements.agree.required = true;
  f.onsubmit = (e) => {
    e.preventDefault();
    if (
      !owner() ||
      !d.open ||
      contactDecision(g.id) !== prior ||
      !f.elements.agree.checked ||
      !f.elements.choice.value
    )
      return;
    const scope = consentChoices[Number(f.elements.choice.value)];
    if (!scope) return;
    logChoice(
      g,
      scope,
      "Customer form · simulated sign-in",
      crypto.randomUUID(),
      "Customer",
    );
    d.close();
    save("Permission saved · " + scope + " only");
  };
}
function drawerReplyBlock(p) {
  if (!readable(p) || !can("reply")) return "Reply access required.";
  if (p.dnc) return "Replies stopped · Do not contact";
  if (p.closed) return "This enquiry is closed.";
  if (!p.chat) return "No WhatsApp reply permission recorded.";
  if (
    !data.chat ||
    clinic().incidents[1].error ||
    !config().live.routes[1].enabled
  )
    return "WhatsApp is unavailable.";
  return "";
}
function inlineReply(p) {
  const block = drawerReplyBlock(p);
  if (block) return `<p class="muted">${enc(block)}</p>`;
  return `<form class="drawerEdit replyBox" data-action="reply">
 <label>WhatsApp reply · ${enquiryId(p)}<textarea required name="message" maxlength="180" rows="2" placeholder="Write a reply"></textarea></label>
 <small>${p.claim ? "Staff conversation" : "Replying pauses AI for this enquiry."} Demo only.</small>
 ${submit("Simulate reply")}<small role="status"></small></form>`;
}
function inlineProfile(p, records) {
  const editor =
    owner() || related(p).every(readable)
      ? `<details><summary>Edit customer details</summary>
 <form class="drawerEdit" data-action="profile">
 ${gField("Customer name", "customer", p.name)}
 ${gSelect("Preferred language", "language", optionsFor([...new Set([...langs, p.lang])]), p.lang)}
 <label>Email (optional)<input type="email" name="email" maxlength="120" value="${enc(p.email || "")}"></label>
 <small>Applies to linked enquiries at this location. Phone and permissions stay unchanged.</small>
 ${submit("Save details")}<small role="status"></small></form></details>`
      : "";
  return `${editor}
 <details><summary>Add team note</summary>
 <form class="drawerEdit" data-action="note"><label>Private note · ${enquiryId(p)}<textarea required rows="3" maxlength="500" name="note" placeholder="Visible to the team only"></textarea></label>
 ${submit("Save note")}<small role="status"></small></form></details>
 <div data-facts>${visitProfile(p, records)}</div>`;
}
function setupDrawerActions(d, p, i) {
  const dirty = new Set();
  d.hasDrafts = () => dirty.size > 0;
  d.addEventListener("input", (e) => {
    const form = e.target.form;
    if (!form) return;
    dirty.add(form);
    editing = true;
  });
  for (const form of d.querySelectorAll(".drawerEdit")) {
    const status = form.querySelector("[role=status]");
    form.oninput = () => (status.textContent = "");
    form.onsubmit = (e) => {
      e.preventDefault();
      if (
        (!d.open && !d.matches(".customer360")) ||
        p !== people()[i] ||
        !readable(p) ||
        !can("reply")
      )
        return;
      const values = Object.fromEntries(new FormData(form)),
        action = form.dataset.action;
      let message;
      if (action === "reply") {
        const reason = drawerReplyBlock(p);
        if (reason || !values.message.trim()) {
          status.textContent = reason || "Enter a message.";
          return;
        }
        p.claim = true;
        const ctx = d.querySelector("[data-context]");
        if (ctx) ctx.innerHTML = directoryContext(p, i);
        if (
          d.querySelector(".directoryFeedback") &&
          !d.querySelector("#slots") &&
          p.task &&
          !liveHold(i) &&
          !p.time
        ) {
          d.querySelector("#visit-pane-0").innerHTML =
            directoryBooking(p, i) +
            (d.matches(".customer360") ? "" : contactControl(i));
          if ($("slots")) refreshSlots();
        }
        p.staffReply = true;
        p.thread.push("Staff · " + values.message.trim());
        form.reset();
        const thread = d.querySelector("[data-thread]");
        const query = thread.querySelector("input").value;
        thread.innerHTML = conversation(p, false);
        const search = thread.querySelector("input");
        search.value = query;
        searchHistory(search);
        form.querySelector("small").textContent =
          "Staff conversation · Demo only.";
        message = "Reply added to the conversation.";
      } else if (action === "followup") {
        const by = values.by,
          day = +values.day,
          time = values.time,
          title = values.title.trim();
        if (p.dnc || p.consentScope) {
          status.textContent = "Follow-ups are stopped.";
          return;
        }
        if (!title || !week[day] || !time || (!day && time < "14:00")) {
          status.textContent = "Enter a task and choose a future time.";
          return;
        }
        if (!owner() && by !== relOwner()) return;
        const a = relationship(p);
        if (
          a.work.some(
            (t) =>
              !t.kind &&
              !t.done &&
              t.title === title &&
              t.day === day &&
              t.time === time,
          )
        ) {
          status.textContent = "This follow-up is already scheduled.";
          return;
        }
        const task = { kind: 0, title, by, day, time };
        a.work.push(task);
        a.log.push(relOwner() + " added " + title + " · " + dueLabel(task));
        form.reset();
        message = "Scheduled · " + dueLabel(task) + " · " + by;
      } else if (action === "note") {
        if (!values.note.trim()) {
          status.textContent = "Enter a note.";
          return;
        }
        p.notes.push(relOwner() + " · " + values.note.trim());
        form.reset();
        message = "Private note saved.";
      } else {
        const name = values.customer.trim();
        if (!/^[\p{L}\p{M} .'-]+$/u.test(name)) {
          status.textContent = "Use letters, spaces or initials.";
          return;
        }
        if (!owner() && !related(p).every(readable)) return;
        for (const record of related(p)) {
          record.name = name;
          record.lang = values.language;
          record.email = values.email.trim();
          relationship(record).log.push(
            relOwner() + " updated customer details",
          );
          const index = people().indexOf(record);
          const row = document.querySelector(
            '.visitRow[onclick="showVisit(' + index + ')"] b',
          );
          if (row) row.textContent = name;
          document
            .querySelectorAll('[id^="work-' + index + '-"] .identity b')
            .forEach((el) => (el.textContent = name));
          for (const option of document.querySelectorAll(
            '#workScope option[value="' +
              index +
              '"],#createWork [name=person] option[value="' +
              index +
              '"]',
          ))
            option.textContent = contactName(record);
        }
        d.querySelector(".visitSummary h3").textContent = name;
        message = "Customer details saved.";
      }
      if (action !== "reply") {
        const facts = d.querySelector("[data-facts]");
        const open =
          action === "note" || facts.querySelector(".teamNotes").open;
        facts.innerHTML = visitProfile(p, related(p).filter(readable));
        facts.querySelector(".teamNotes").open = open;
      }
      try {
        persistPortfolio();
      } catch {
        message += " Session only.";
      }
      refreshCustomer(d, p);
      dirty.delete(form);
      editing = dirty.size > 0;
      status.textContent = message;
      status.scrollIntoView({ block: "nearest" });
    };
  }
}
