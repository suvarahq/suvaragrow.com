// The workspace clock is fixed at Wed 16 Dec, 14:00 IST.
const workPages = ["Follow-ups", "Opportunities", "Journeys"];
const plays = [
  [
    "Quote follow-up",
    "Check whether the quote reached the customer",
    "Review objections and agree next steps",
  ],
  [
    "Aftercare",
    "Check fulfilment and satisfaction",
    "Review feedback with the team",
  ],
  [
    "Reactivation",
    "Review previous interest",
    "Check permission for a new offer",
  ],
];
const stages = ["Qualified", "Quoted", "Negotiating", "Lost"];
const buckets = ["Overdue", "Today", "Upcoming", "Completed", "Cancelled"];
const relOwner = () => (owner() ? "Owner" : memberNames[staffIndex()]);
const canWork = (r) => can("reply") && (owner() || r.by === relOwner());
function relationship(p) {
  if (!p.relationship) {
    const i = people().indexOf(p);
    const sample =
      i < 2 &&
      !data.fresh &&
      !p.thread[0]?.startsWith("Customer ·") &&
      /^(Mira D\.|Arun S\.|Sam R\.|Neel P\.|Isha J\.|Ben M\.)$/.test(p.name);
    p.relationship = { work: [], log: [], blocked: false };
    if (sample) {
      const by = memberNames[i];
      p.relationship.work.push(
        {
          kind: 0,
          title: i ? "Check alternatives" : "Review customer request",
          day: 0,
          time: i ? "16:00" : "13:30",
          by,
        },
        {
          kind: 1,
          title:
            business().type === "Retail"
              ? "Home collection"
              : "Service package",
          value: i ? 2400 : 4800,
          state: stages[i],
          by,
        },
      );
      p.relationship.past =
        "Customer · Can I get more information?\nStaff · We shared the options you requested.";
      if (!i)
        p.relationship.work.push({
          kind: 2,
          title: plays[0][0],
          play: 0,
          step: 1,
          state: "Paused",
          by,
        });
    }
  }
  // Repair previews saved before final review tasks gated completion.
  for (const task of p.relationship.work) {
    if (task.journey !== undefined && !task.done) {
      const run = p.relationship.work[task.journey];
      if (run.state === "Finished") run.state = "Active";
    }
  }
  if(pilot||frontDesk)p.relationship.work=p.relationship.work.filter(r=>r.kind===0);
  return p.relationship;
}
function bucket(r) {
  return r.cancelled
    ? 4
    : r.done
      ? 3
      : r.day > 0
        ? 2
        : r.time < "14:00"
          ? 0
          : 1;
}
function workRows(kind) {
  return people()
    .flatMap((p, i) => relationship(p).work.map((r, j) => ({ p, i, j, r })))
    .filter((x) => x.r.kind === kind);
}
function dueLabel(r) {
  return week[r.day] + " · " + r.time + " IST";
}
function workState(r) {
  return r.cancelled
    ? "Cancelled"
    : r.kind === 0
      ? buckets[bucket(r)]
      : r.kind === 1 && r.linked && r.state !== "Lost"
        ? "Won"
        : r.state;
}
function context360(p, i) {
  const a = relationship(p),
    pending = a.work
      .filter((r) => !r.kind && !r.done)
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))[0];
  return `<section class="relHero"><small>CUSTOMER 360° · ${enc(p.lang)}</small>
 <h3>${enc(p.name)}</h3>${enc(p.source)} · ${when(p)}<p>${frontDesk?visitLabel(i):pilot?(p.sale?money(p.sale)+" order · "+cash(p).state:"No order recorded"):(p.sale ? money(p.sale) + " verified" : "No verified sale")+" · "+(p.result || "Attendance unknown")}</p>
 ${frontDesk?funnelHint(i):""}
 <strong>${pending ? "Next · " + enc(pending.title) : "No pending follow-up"}</strong>
 ${pending ? "<br>" + dueLabel(pending) + " · " + pending.by : ""}</section>
 <div class="relLinks">${(pilot||frontDesk?workPages.slice(0,1):workPages).map((name, k) => button(name + " (" + a.work.filter((r) => r.kind === k).length + ")", "openWork(" + k + "," + i + ")", "link")).join("")}</div>`;
}
function historyCards(p) {
  return p.thread
    .map((s, i) => {
      const parts = s.split(" · "),
        label = parts.length > 1 ? parts.shift() : "Team event",
        call = /voice|call|phone/i.test(label);
      return `<div class="relEvent ${call ? "voice" : /Staff|AI/.test(label) ? "outgoing" : "incoming"}"><small>${enc(label)}${label === "Staff" ? " · WhatsApp preview" : ""} · #${i + 1}</small>
 ${call ? "<details open><summary>Call summary</summary>" : ""}${enc(parts.join(" · "))}${call ? "</details>" : ""}</div>`;
    })
    .join("");
}
function searchHistory(input) {
  const query = input.value.trim().toLowerCase();
  const list = input.closest(".threadHistory");
  let matched = 0;
  for (const node of list.querySelectorAll(".relEvent,.pastThread")) {
    node.hidden = !node.textContent.toLowerCase().includes(query);
    if (!node.hidden) matched++;
    if (node.matches("details")) node.open = !!query && !node.hidden;
  }
  list.querySelector("[role=status]").textContent = query
    ? matched
      ? matched + " matching entries"
      : "No matching conversation entries"
    : "";
}
function conversation(p, includeNotes = true) {
  const a = relationship(p);
  return `<section class="threadHistory" id="threadHistory"><h3>Current enquiry</h3>
 <input type="search" aria-label="Search conversation history" placeholder="Find a message or call" oninput="searchHistory(this)">
 <small role="status"></small>${historyCards(p)}
 ${a.past ? `<details class="relPast pastThread"><summary>Earlier enquiry · Resolved</summary>${enc(a.past)}</details>` : ""}
 </section>${includeNotes ? `<details class="relPast"><summary>Private team notes (${p.notes.length})</summary>${p.notes.map(enc).join("<br>") || "No notes yet"}</details>` : ""}`;
}
function profileBody(p, i) {
  if (!readable(p))
    return "<p>Private record · an active assignment is required.</p>";
  const a = relationship(p);
  return (
    contactControl(i) + context360(p, i) +
    `<p>${p.chat ? "Staff WhatsApp replies allowed" : "No staff WhatsApp permission recorded"} · ${a.blocked ? "Nurturing stopped" : "No marketing permission assumed"}</p>` +
    contactPanel(p, i) +
    button("Open conversation", "go('Inbox'," + i + ")", "primary") +
    `<div class="relLinks profileJump">${button("History", "jumpTo('threadHistory')", "link")}${button("Notes (" + p.notes.length + ")", "jumpTo('profileNotes')", "link")}${button("Activity", "jumpTo('activity')", "link")}</div>
    <div class="relBox"><strong>✦ AI brief · preview</strong><p>${enc(a.brief || p.thread[0] + " · " + (p.closed || taskState(p)))}</p>
 ${evidencePanel(p)}<small>${a.brief ? "Team correction" : "Based on current status"} · Check the thread below</small>
 ${can("reply") ? `<details><summary>Correct brief</summary><form onsubmit="editBrief(event)"><label>Team correction<input name="brief" required maxlength="180" value="${enc(a.brief || "")}"></label><button>Update brief</button></form></details>` : ""}</div>
 <h3 id="activity">Relationship activity</h3><details class="relPast"><summary>Change history (${a.log.length})</summary>${a.log
   .slice()
   .reverse()
   .map((t) => '<p class="relLog">' + enc(t) + "</p>")
   .join("")}
 </details>${a.work.map((r, j) => button(enc(r.title) + " · " + workState(r), "linkedWork(" + r.kind + "," + i + "," + j + ")", "relRecord")).join("") || "<p>No relationship tasks yet.</p>"}
 ${conversation(p, false)}<h3 id="profileNotes">Internal notes</h3>` +
    p.notes.map((t) => '<p class="bubble">' + enc(t) + "</p>").join("") +
    (can("reply")
      ? '<form onsubmit="addNote(event)">' +
        field("Add a fictional staff note", "note", "") +
        submit("Save note") +
        "</form>"
      : "")
  );
}
function editBrief(e) {
  e.preventDefault();
  if (!can("reply")) return;
  const a = relationship(people()[profile]);
  a.brief = e.target.elements.brief.value.trim();
  a.log.push(relOwner() + " corrected the brief");
  save("Brief updated");
  showPanel();
}
let workFilter = "All",
  workPerson = -1;
function openWork(k, i = -1) {
  if (!go(workPages[k])) return false;
  workLayouts[k] = k === 2 ? "Enrollments" : "List";
  workPerson = i;
  workFilter = "All";
  render();
}
function filterWork(value, person = false) {
  if (!mayLeave()) {
    if (person) $("workScope").value = workPerson;
    return;
  }
  editing = false;
  const query = document.querySelector(".queryBar input").value;
  if (person) workPerson = Number(value);
  else workFilter = value;
  render();
  if (query) {
    document.querySelector(".queryBar input").value = query;
    searchRecords(query);
  }
  const active = person
    ? $("workScope")
    : document.querySelector(".workFilters [aria-pressed=true]");
  active.focus({ preventScroll: true });
  active.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function workAction(i, j, action) {
  const p = people()[i],
    a = relationship(p),
    r = a.work[j];
  if (!canWork(r) || !mayLeave() || (!r.kind && r.done) || ((p.dnc||p.consentScope) && ["Plan next step","Review step","Resume"].includes(action))) return;
  if (
    action === "Lost" &&
    !confirm("Mark this opportunity lost and cancel its pending follow-up?")
  )
    return;
  if (action === "End journey") {
    if (
      !confirm(
        "End " +
          r.title +
          " for " +
          p.name +
          " and cancel its pending review? Other journeys will continue.",
      )
    )
      return;
    r.state = "Stopped";
    for (const t of a.work)
      if (t.journey === j && !t.done) t.cancelled = t.done = true;
  } else if (action === "Plan next step") {
    a.work.push({
      kind: 0,
      by: r.by,
      title: "Follow up · " + r.title,
      deal: j,
      day: 1,
      time: "10:00",
    });
  } else if (action === "Tomorrow") {
    r.day = Math.min(week.length - 1, r.day + 1);
  } else if (action === "Complete") {
    r.done = true;
    r.outcome = $("result-" + i + "-" + j).value;
    if (r.repeat && r.day < week.length - 1 && r.outcome !== "Declined") {
      a.work.push({
        kind: 0,
        title: r.title,
        day: r.day + 1,
        time: r.time,
        repeat: true,
        by: r.by,
      });
    }
    const run = a.work[r.journey];
    if (run) {
      if (r.outcome === "Declined") run.state = "Stopped";
      else if (run.step === plays[run.play].length) run.state = "Finished";
      else if (r.outcome === "No response") run.state = "Paused";
    }
  } else if (action === "Link sale" && p.sale && !a.work.some((t) => t.linked))
    r.linked = true;
  else if (action === "Stop nurturing") {
    if (
      !confirm(
        "Stop all nurturing for " +
          p.name +
          " at this location? Pending journey tasks will be cancelled. Independent follow-ups will stay open.",
      )
    )
      return;
    stopContact(p);
  } else if (action === "Review step" && !a.blocked && r.state === "Active") {
    if (
      !plays[r.play][r.step] ||
      a.work.some((t) => t.journey === j && !t.done)
    )
      return;
    queueReview(a, r, j);
  } else if (action === "Resume" && !a.blocked) r.state = "Active";
  else if (action === "Pause") r.state = "Paused";
  else if (stages.includes(action)) r.state = action;
  else return;
  if (r.kind === 1 && ["Lost", "Link sale"].includes(action)) {
    for (const t of a.work)
      if (t.deal === j && !t.done) t.done = t.cancelled = true;
  }
  a.log.push(
    relOwner() +
      " · " +
      r.title +
      " · " +
      (r.outcome ||
        (action === "Tomorrow" ? "Snoozed to " + dueLabel(r) : action)),
  );
  save(
    action === "Review step"
      ? "Review task created. No message sent."
      : "Updated " + p.name,
  );
}
function workDetail({ p, i, j, r }, embedded=false) {
  const a = relationship(p),
    state = workState(r);
  const act = (label, action = label) =>
    button(label, `workAction(${i},${j},'${action}')`);
  let controls = "",
    detail = "";
  if (!r.kind) {
    detail =
      (r.repeat ? "Daily · " : "") +
      dueLabel(r) +
      (r.outcome ? " · " + enc(r.outcome) : "");
    if (!r.done)
      controls =
        `<label>Completion outcome<select id="result-${i}-${j}"><option>Task completed</option><option>Customer reached</option><option>No response</option><option>Declined</option></select></label>` +
        act("Complete") +
        (r.day < week.length - 1 ? act("Snooze +1 day", "Tomorrow") : "");
  } else if (r.kind === 1) {
    detail =
      money(r.value) +
      " estimated" +
      (state === "Won" ? " · " + money(p.sale) + " verified" : "");
    if (state !== "Won")
      controls =
        (!p.consentScope && !p.dnc && state !== "Lost" && !a.work.some((t) => t.deal === j && !t.done)
          ? act("Plan next step")
          : "") +
        `<label>Stage<select id="dealStage" onchange="this.nextElementSibling.disabled=this.value==='${state}'">${stages.map((s) => "<option " + (s === state ? "selected" : "") + ">" + s + "</option>").join("")}</select><button disabled onclick="workAction(${i},${j},this.previousElementSibling.value)">Update stage</button></label>` +
        (p.sale && !a.work.some((t) => t.linked) && state !== "Lost"
          ? act("Link sale")
          : "");
  } else {
    const pending = a.work.find((t) => t.journey === j && !t.done);
    const done = r.step - 1 - (pending ? 1 : 0);
    detail =
      state === "Stopped"
        ? "No further steps"
        : `<progress max="2" value="${done}" aria-label="Completed steps"></progress>
    ${done} of 2 complete · ${pending ? "Review due " + dueLabel(pending) : plays[r.play][r.step] || "All tasks complete"}`;
    if (!a.blocked && ["Paused", "Active"].includes(state)) {
      controls =
        (state === "Paused"
          ? act("Resume")
          : (pending
              ? "<small>Complete prior follow-up first</small>"
              : act("Review step")) + act("Pause")) +
        '<details class="endRun"><summary>Stop options</summary>' +
        act("End journey") +
        "<p>End only this journey, or stop all nurturing for this customer here.</p>" +
        act("Stop nurturing") +
        "</details>";
    }
  }
  const parent = r.journey ?? r.deal;
  const linked =
    parent !== undefined
      ? parent
      : a.work.findIndex((t) => !t.done && (t.journey === j || t.deal === j));
  const target = a.work[linked];
  const next = target
    ? button(
        parent !== undefined
          ? "View " + enc(target.title)
          : "Open task · " + enc(target.title),
        `linkedWork(${target.kind},${i},${linked})`,
        "link",
      )
    : "";
  const edit = !r.kind && !r.done && canWork(r) ? taskEditor(i, j, r) : "";
  if(embedded)return `<section class="taskBody"><h3>${enc(r.title)}</h3>
 <small>Assigned to ${enc(r.by)} · ${enquiryId(p)}${r.repeat?" · Daily":""}</small>
 ${r.outcome?"<p>"+enc(r.outcome)+"</p>":""}
 <div class="relLinks workControls">${canWork(r)?controls:"View only"}</div>${edit}</section>`;
  return `<section tabindex="-1" class="${r.kind ? 'relBox tone'+r.kind : 'taskBody'}">
 <div class="workHead">${button(enc(p.name), "pickPerson(" + i + ")", "link")}${tag(state, state === "Overdue")}</div>
 <h3>${enc(r.title)}</h3><small>Assigned to ${enc(r.by)} · ${enquiryId(p)}${r.auto ? " · Automatic review" : ""}</small><p>${detail}</p>
 <div class="relLinks">${next}${button("Conversation", "go('Inbox'," + i + ")", "link")}</div>
 <div class="relLinks workControls">${canWork(r) ? controls : "View only"}</div>${edit}${contactControl(i)}</section>`;
}
function linkedWork(kind, i, j) {
  if (
    openWork(kind, i) !== false &&
    page === workPages[kind] &&
    $("work-" + i + "-" + j)
  )
    openRecord(i, j);
}
function taskEditor(i, j, r) {
  const names = [
    ...new Set([
      r.by,
      "Owner",
      ...clinic()
        .team.filter((m) => m.reply && active(m))
        .map((m) => m.name),
    ]),
  ];
  return `<details><summary>${owner() ? "Reschedule or reassign" : "Reschedule"}</summary>
 <form onsubmit="reviseTask(event,${i},${j})">
 <label>Day<select name="newDay">${week.map((d, n) => `<option value="${n}" ${r.day === n ? "selected" : ""}>${d}</option>`).join("")}</select></label>
 <label>Time · IST<input name="newTime" type="time" required value="${r.time}"></label>
 ${owner() ? '<label>Assign to<select name="newOwner">' + names.map((n) => "<option>" + enc(n) + "</option>").join("") + "</select></label>" : ""}
 <button>Save task changes</button></form></details>`;
}
function reviseTask(e, i, j) {
  e.preventDefault();
  const a = relationship(people()[i]),
    r = a.work[j],
    f = new FormData(e.target);
  if (!canWork(r) || r.done) return;
  const day = Number(f.get("newDay")),
    time = f.get("newTime");
  if (!day && time < "14:00") return alert("Choose a future time.");
  r.day = day;
  r.time = time;
  if (owner()) r.by = f.get("newOwner");
  a.log.push(
    relOwner() + " updated " + r.title + " · " + r.by + " · " + dueLabel(r),
  );
  workFilter = "All";
  save("Follow-up updated");
  jumpTo("work-" + i + "-" + j);
}
function enrollmentHint() {
  const form = $("createWork");
  if (!form || !form.elements.play) return;
  const a = relationship(people()[Number(form.elements.person.value)]);
  const chosen = Number(form.elements.play.value);
  const existing = related(people()[Number(form.elements.person.value)])
    .flatMap((q) => relationship(q).work)
    .find((t) => t.play === chosen && ["Active", "Paused"].includes(t.state));
  $("steps").innerHTML = plays[chosen]
    .slice(1)
    .map((t) => "<li>" + t + "</li>")
    .join("");
  $("eligibility").textContent = a.blocked
    ? "Nurturing stopped for this customer at this location."
    : existing
      ? "Already enrolled · " +
        existing.state +
        ". Choose another journey or review the current one."
      : "Internal reviews only. No marketing permission assumed.";
  form.querySelector("button").disabled = !!(a.blocked || existing);
}
function addWork(e) {
  e.preventDefault();
  if (!can("reply")) return;
  const f = new FormData(e.target),
    i = Number(f.get("person")),
    p = people()[i],
    a = relationship(p),
    kind = workPages.indexOf(page);
  if((p.dnc||p.consentScope) && kind!==1)return alert("Do not contact · follow-ups and journeys are stopped.");
  const r = {
    kind,
    by: f.get("by") || relOwner(),
    title: String(f.get("title") || "").trim(),
  };
  if (kind !== 2 && !r.title) return;
  if (kind === 0 && Number(f.get("day")) === 0 && f.get("time") < "14:00") {
    alert("Choose 14:00 or later today, or select a future date.");
    return;
  }
  if (!kind)
    Object.assign(r, {
      repeat: f.has("repeat"),
      day: Number(f.get("day")),
      time: f.get("time"),
    });
  if (kind === 1)
    Object.assign(r, { value: Number(f.get("value")), state: stages[0] });
  if (kind === 2) {
    const play = Number(f.get("play"));
    if (a.blocked || hasRun(p, play)) {
      save("Nurturing stopped or journey already enrolled");
      return;
    }
    Object.assign(r, {
      auto: owner() && f.has("auto"),
      play,
      title: plays[play][0],
      step: 1,
      state: "Active",
    });
  }
  a.work.push(r);
  a.log.push(relOwner() + " added " + r.title);
  if (workPerson >= 0) workPerson = i;
  workFilter = "All";
  if (kind === 2) workLayouts[2] = "Enrollments";
  save("Added for " + p.name);
  jumpTo("work-" + i + "-" + (a.work.length - 1));
}
function workView(k) {
  const filters = [
    buckets,
    [...stages, "Won"],
    ["Active", "Paused", "Finished", "Stopped"],
  ][k];
  const rows = workRows(k).filter((x) => workPerson < 0 || x.i === workPerson);
  if (!k)
    rows.sort(
      (a, b) =>
        bucket(a.r) - bucket(b.r) ||
        a.r.day - b.r.day ||
        a.r.time.localeCompare(b.r.time),
    );
  const selected = rows.filter(
    (x) => workFilter === "All" || workState(x.r) === workFilter,
  );
  const customerOptions = (creating) => people()
    .map(
      (p, i) =>
        `<option value="${i}" ${creating && (p.dnc||p.consentScope) && k!==1?"disabled":i === workPerson ? "selected" : ""}>${enc(contactName(p))}${p.dnc?" · Do not contact":p.consentScope?" · Limited consent":""}</option>`,
    )
    .join("");
  const form = `<form id="createWork" onchange="enrollmentHint()" onsubmit="addWork(event)"><label>Customer<select name="person">${customerOptions(true)}</select></label>
 ${
   k === 2
     ? `<label>Journey<select name="play">${plays.map((p, i) => '<option value="' + i + '">' + p[0] + "</option>").join("")}</select></label><ol id="steps"></ol><p role="status" id="eligibility"></p>${owner() ? tick("Queue internal tasks on preview run", "auto", false) : ""}`
     : "<label>" +
       (k ? "Opportunity" : "Next action") +
       '<input name="title" required maxlength="90"></label>'
 }
 ${k === 0 ? `<label>Due day<select name="day">${week.map((d, i) => '<option value="' + i + '">' + d + "</option>").join("")}</select></label><label>Time · IST<input type="time" name="time" value="16:00" required></label>${tick("Repeat daily after completion through Tue 22", "repeat", false)}` : k === 1 ? '<label>Estimated value · ₹<input name="value" type="number" required min="1" max="999999999"></label>' : ""}
 ${
   owner()
     ? '<label>Assigned to<select name="by">' +
       [
         "Owner",
         ...clinic()
           .team.filter((m) => m.reply && active(m))
           .map((m) => m.name),
       ]
         .map((n) => "<option>" + n + "</option>")
         .join("") +
       "</select></label>"
     : ""
 }
 <button class="primary">${["Schedule follow-up", "Create opportunity", "Start journey"][k]}</button></form>`;
  return workIndex(k, filters, rows, selected, customerOptions(false), form);
}

function suggestReply() {
  const input = $("replyText");
  if (
    !input ||
    (input.value && !confirm("Replace the draft with a suggestion?"))
  )
    return;
  input.value =
    business().type === "Retail"
      ? "Thanks for reaching out. Which item would you like us to check?"
      : "Thanks for reaching out. Which day and time would work best for you?";
  input.focus();
  editing = true;
}
