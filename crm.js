// Synthetic location records are append-only. IDs remain stable across reloads.
function initContacts() {
  people().forEach((p, i) => {
    p.contact ??= i;
    p.permissions ??= [];
  });
}
const related = (p) => people().filter((q) => q.contact === p.contact);
const contacts = () => people().filter((p, i) => p.contact === i);
const enquiryId = (p) => "E" + (people().indexOf(p) + 1);
const readable = (p) =>
  owner() || (can("reply") && p.assignee === staffIndex());
const contactName = (p) => p.name + " · " + enquiryId(p);
const hasRun = (p, play) =>
  related(p).some((q) =>
    relationship(q).work.some(
      (t) => t.play === play && ["Active", "Paused"].includes(t.state),
    ),
  );
function reviewMatch(form) {
  const raw = form.elements.name.value.trim().normalize().toLowerCase();
  const matches = contacts().filter(
    (p) => readable(p) && p.name.trim().normalize().toLowerCase() === raw,
  );
  form.querySelector(".matchReview").innerHTML = matches.length
    ? `<fieldset><legend>Possible existing customer</legend>
 <p>Check a second identifier before linking. A name alone can match several people.</p>
 <label>Identity decision<select name="match" required onchange="matchEvidence(this)"><option value="">Choose a record</option><option value="new">Keep separate</option>
 ${matches.map((p) => `<option value="${p.contact}">${enc(contactName(p))} · ${enc(p.source)}</option>`).join("")}</select></label><div class="matchProof"></div></fieldset>`
    : "";
}
function matchEvidence(input) {
  input.form.querySelector(".matchProof").innerHTML =
    input.value && input.value !== "new"
      ? '<label>Demo verification<select name="proof" required><option value="">Choose evidence</option><option>Verified account reference</option><option>Customer confirmed order reference</option></select></label>'
      : "";
}
function repeatEnquiry(i) {
  if (!can("reply") || !readable(people()[people()[i].contact]) || !go("Add"))
    return;
  const form = document.querySelector("#view form");
  form.elements.name.value = people()[i].name;
  reviewMatch(form);
  form.elements.match.value = String(people()[i].contact);
  matchEvidence(form.elements.match);
  form.elements.proof.focus();
}
function contactPanel(p, i) {
  const rows = related(p).filter(readable),
    sales = rows.filter((q) => q.sale);
  if (!readable(p)) return "";
  return `<section class="crmPanel"><h3>Enquiries and orders</h3>
 <p>${rows.length} visible · ${sales.length} orders · ${money(sales.reduce((n, q) => n + q.sale, 0))}</p>
 ${rows.map((q) => button(enquiryId(q) + " · " + enc(q.source) + " · " + (q.sale ? money(q.sale) : enc(taskState(q))) + (q === p ? " · Viewing" : ""), "pickPerson(" + people().indexOf(q) + ")", q === p ? "primary" : "relRecord")).join("")}
 ${button("New enquiry for customer", "repeatEnquiry(" + i + ")", "link")}
 <details><summary>Permissions and identity</summary>
 <p>WhatsApp reply · ${p.chat ? "Allowed on " + enquiryId(p) : "No permission"}</p>
 ${p.recoveryGrant?`<p>AI recovery · ${enc(p.recoveryGrant.source)} · ${enc(p.recoveryGrant.reason)} · ${related(p).some(q=>q.recoveryStop)?"Opted out":"Recorded"}</p>`:""}
 <p>Marketing and callbacks require separate evidence. No outreach is sent.</p>
 ${owner() && related(p).some((q) => q.chat) ? button("Withdraw replies", "withdrawReplies(" + i + ")") : ""}
 ${p.permissions.map((t) => "<p>" + enc(t) + "</p>").join("") || "<small>Sample intake record</small>"}
 </details></section>`;
}
function withdrawReplies(i) {
  if (
    !owner() ||
    !mayLeave() ||
    !confirm(
      people()[i].consentScope?"Withdraw this opt-in and return to Do not contact across all locations?":"Withdraw WhatsApp replies for all linked enquiries at this location?",
    )
  )
    return;
  if(people()[i].consentScope){
    requestBusinessStop(people()[i]);
    save("WhatsApp permission withdrawn across all locations");
    return;
  }
  for (const p of related(people()[i])) {
    p.chat = false;
    p.permissions.push("Owner withdrew replies · Wed 16 · 14:00 IST");
  }
  save("WhatsApp replies withdrawn");
  showPanel();
}
function evidencePanel(p) {
  const first = p.thread[0],
    last = p.thread.at(-1);
  const suggestion = p.closed
    ? "Review the recorded outcome"
    : p.task || "Check pending commitments";
  return `<p>Suggested next action · ${enc(suggestion)}</p>
 <details><summary>View supporting events</summary><p>#1 · ${enc(first)}</p>${p.thread.length > 1 ? "<p>#" + p.thread.length + " · " + enc(last) + "</p>" : ""}
 <small>Based on this enquiry and its status. Private notes excluded.</small></details>`;
}
function stopContact(p) {
  for (const q of related(p)) {
    const a = relationship(q);
    a.blocked = true;
    for (const t of a.work) {
      if (t.kind === 2 && t.state !== "Finished") t.state = "Stopped";
      if (t.journey !== undefined && !t.done) t.done = t.cancelled = true;
    }
  }
}
function segmentMembers(segment) {
  return contacts().filter((p) => {
    const rows = related(p);
    const orders = rows.filter((q) => q.sale).length;
    return segment === "Repeat buyers"
      ? orders >= 2
      : segment === "Buyers"
        ? orders > 0
        : segment === "Open enquiries"
          ? rows.some((q) => q.task)
          : true;
  });
}
function insights(segment = "All customers") {
  const members = segmentMembers(segment);
  const runs = members.flatMap((p) =>
    related(p).flatMap((q) => relationship(q).work.filter((r) => r.kind === 2)),
  );
  const buyers = members.filter((p) => related(p).some((q) => q.sale));
  const repeat = buyers.filter(
    (p) => related(p).filter((q) => q.sale).length >= 2,
  );
  return `<section class="crmPanel"><h3>Retention and journeys</h3><label>Segment<select onchange="this.closest('.crmPanel').outerHTML=insights(this.value)">${["All customers", "Open enquiries", "Buyers", "Repeat buyers"].map((s) => `<option ${s === segment ? "selected" : ""}>${s}</option>`).join("")}</select></label>
 <p>${members.length} customers · ${repeat.length} of ${buyers.length} buyers returned</p>
 <p>Repeat purchase rate · ${buyers.length ? Math.round((100 * repeat.length) / buyers.length) + "%" : "No orders yet"}</p>
 ${plays
   .map(([name], play) => {
     const cohort = runs.filter((r) => r.play === play);
     return (
       "<p><strong>" +
       name +
       "</strong><br>" +
       cohort.length +
       " enrolled · " +
       cohort.filter((r) => r.state === "Finished").length +
       " finished · " +
       cohort.filter((r) => r.state === "Stopped").length +
       " stopped</p>"
     );
   })
   .join("")}
 <small>All sample records here. Completion does not establish revenue impact.</small>
 <div class="relLinks">${members.map((p) => button(enc(p.name), "pickPerson(" + p.contact + ")", "link")).join("")}</div></section>`;
}
// Replaying the same demo tick cannot create a second pending step.
function runAutomation() {
  if (!owner() || !mayLeave()) return;
  let count = 0;
  for (const { p, r, j } of workRows(2)) {
    const a = relationship(p);
    if (
      !r.auto ||
      a.blocked ||
      r.state !== "Active" ||
      !plays[r.play][r.step] ||
      a.work.some((t) => t.journey === j && !t.done)
    )
      continue;
    if (p.claim || (p.sale && r.play === 0)) {
      r.state = "Paused";
      continue;
    }
    queueReview(a, r, j);
    count++;
  }
  save(count + " internal tasks created · no customer contact");
}
function queueReview(a, r, j) {
  a.work.push({
    kind: 0,
    by: r.by,
    title: plays[r.play][r.step++],
    day: 0,
    time: "16:00",
    journey: j,
  });
}
