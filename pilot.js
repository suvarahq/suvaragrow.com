// The store preview uses synthetic transactions only. Orders and cash have separate state.
function pilotGroups() {
  const groups = [["Today", "Inbox", "Follow-ups", "Customers"]];
  if (owner())
    groups.push(
      ["Outcomes", "suvarabooks"],
      [
        "Team",
        "AI agents",
        "Knowledge",
        "Phone numbers",
        "Integrations",
        "Health",
      ],
    );
  return groups;
}
function pilotChrome() {
  if (!pilot) return;
  document.body.classList.add("pilot");
  const labels = ["Daily work", "Reconciliation", "Setup"];
  document
    .querySelectorAll("#nav .navGroup")
    .forEach((g, i) => (g.dataset.label = labels[i]));
  document
    .querySelectorAll("#destinations h3")
    .forEach((g, i) => (g.textContent = labels[i]));
  if (page === "Today" && owner())
    $("view")
      .querySelector(".cashStats")
      .insertAdjacentHTML(
        "afterend",
        '<button class="cashJump link" onclick="go(\'Outcomes\')">Review payments →</button>',
      );
  if (page === "Integrations" && owner())
    $("view").insertAdjacentHTML(
      "afterbegin",
      button("suvarabooks · Payment evidence", "go('suvarabooks')", "link"),
    );
}
function cash(p) {
  const rows = p.proof || [],
    paid = rows.reduce((s, r) => s + Math.max(0, r.amount), 0),
    returned = rows.reduce((s, r) => s - Math.min(0, r.amount), 0),
    net = paid - returned;
  const state = returned
    ? net
      ? "Partial refund"
      : "Refunded"
    : paid === p.sale
      ? "Paid"
      : paid
        ? "Deposit"
        : "Awaiting payment";
  return { paid, returned, net, state };
}
function receiptLink(p) {
  return (
    '<div class="cashLink"><b>' +
    money(p.sale) +
    " order · " +
    cash(p).state +
    "</b><br>" +
    (owner()
      ? button("Review payment", "go('Outcomes')", "primary")
      : "Owner reviews payments") +
    (!p.proof?.length ? button("Reverse order", "reverseSale()", "link") : "") +
    "</div>"
  );
}
function pilotView(html) {
  if (!["Today", "Outcomes", "suvarabooks"].includes(page)) return html;
  const orders = people().filter((p) => p.sale),
    open = people().filter((p) => p.task && readable(p)),
    due = workRows(0).filter((x) => bucket(x.r) < 2);
  const total = (key, rows = orders) =>
    rows.reduce((s, p) => s + cash(p)[key], 0);
  const paid = orders.filter((p) => cash(p).state === "Paid").length;
  const metrics = `<div class="cashStats"><div><small>Enquiries</small><strong>${people().length}</strong></div><div><small>Paid in full</small><strong>${paid} / ${orders.length}</strong></div><div><small>Net cash</small><strong>${money(total("net"))}</strong></div></div>`;
  const queue =
    open
      .map((p) =>
        item(
          "<b>" +
            enc(p.name) +
            "</b> · " +
            p.source +
            "<br><small>" +
            enc(p.task) +
            " · " +
            enc(memberNames[p.assignee]) +
            "</small>",
          button(
            p.claim ? "Resume" : "Review",
            "go('Inbox'," + people().indexOf(p) + ")",
            "link",
          ),
        ),
      )
      .join("") || "No enquiries waiting for you.";
  const status = data.books ? "Connected · sample data" : "Disconnected";
  const pending = orders.filter(
    (p) => cash(p).paid < p.sale && !cash(p).returned,
  );
  const summary = `<div class="cashLink"><b>${pending.length} ${pending.length === 1 ? "order" : "orders"} awaiting payment</b><p>suvarabooks · ${status}</p>${button(data.books ? "Review payments" : "Connect suvarabooks", data.books ? "go('Outcomes')" : "go('suvarabooks')", "primary")} ${button("See outcomes", "go('Outcomes')", "link")}</div>`;
  if (page === "Today")
    return (
      (owner() ? metrics : "") +
      '<div class="pilotGrid">' +
      wrap("Needs a reply · " + open.length, queue) +
      wrap(
        "Next steps",
        '<div class="row"><b>' +
          due.length +
          " follow-ups due</b>" +
          button("View tasks", "openWork(0)", "link") +
          "</div>" +
          (owner()
            ? summary
            : "Record an order in the conversation. The owner checks payment."),
      ) +
      "</div>"
    );
  if (!owner()) return "";
  if (page === "suvarabooks") return booksPanel();
  const bySource = [...new Set(people().map((p) => p.source))]
    .map((s) => {
      const group = people().filter((p) => p.source === s),
        sold = group.filter((p) => p.sale);
      return item(
        "<b>" +
          enc(s) +
          "</b><br><small>" +
          group.length +
          " enquiries · " +
          sold.length +
          " orders · " +
          sold.filter((p) => cash(p).state === "Paid").length +
          " paid</small>",
        money(total("net", sold)),
      );
    })
    .join("");
  return (
    metrics +
    '<div class="pilotGrid">' +
    wrap(
      "Verify orders",
      "<p>suvarabooks · " +
        status +
        " " +
        button(
          data.books ? "Manage connection" : "Connect sample",
          "go(\'suvarabooks\')",
          "link",
        ) +
        "</p>" +
        (orders.map(orderReview).join("") ||
          "Take over an enquiry in Inbox and record an order."),
    ) +
    wrap(
      "Where payments came from",
      item("Confirmed receipts", money(total("paid"))) +
        item("Refunds", money(total("returned"))) +
        bySource +
        "<small>First enquiry source · Net cash includes deposits and excludes refunds. These figures do not measure profit or incremental lift.</small>",
    ) +
    "</div>"
  );
}
function feed() {
  return (data.feed ||= []);
}
function booksPanel() {
  const unmatched = feed().filter((r) => !used(r.id));
  return (
    '<div class="pilotGrid">' +
    wrap(
      "suvarabooks",
      "<p>" +
        tag(data.books ? "Connected" : "Disconnected") +
        "</p><b>Luma Home · Store · INR</b><p>Read-only demo. Load fictional credits and refund debits for review. Transfers are excluded. No account access or ledger writes.</p>" +
        (data.books
          ? button("Refresh sample", "syncBooks()", "primary") +
            " " +
            button(
              "Disconnect",
              "data.books=false;save('Paused · confirmed matches retained')",
              "link",
            )
          : button("Connect sample account", "syncBooks()", "primary")) +
        "<p>" +
        button("Review payments", "go(\'Outcomes\')", "link") +
        "</p>",
    ) +
    wrap(
      "Unmatched transactions",
      data.books
        ? (unmatched
            .map((r) => item(enc(r.id) + " · " + enc(r.note), money(r.amount)))
            .join("") || "All transactions reviewed.") + manualForm()
        : "Connect to preview the transaction feed.",
    ) +
    "</div>"
  );
}
function manualForm() {
  return `<details><summary>Add a sample transaction</summary><form onsubmit="addReceipt(event)"><label>Unique reference<input name="ref" pattern="[A-Za-z0-9_-]{2,24}" required></label><label>Customer or order note<input name="note" maxlength="60" required></label><label>Amount in ₹<input name="value" type="number" min="1" max="10000000" required></label><label>Type<select name="kind"><option>Receipt</option><option>Refund</option></select></label>${submit("Add sample")}</form></details>`;
}
function syncBooks() {
  if (!owner()) return;
  data.books = true;
  for (const [id, note, amount] of [
    ["SB-101", "Roy C. · deposit", 600],
    ["SB-102", "Roy C. · balance", 1800],
    ["SB-103", "Roy C. · return", -400],
  ])
    if (!feed().some((r) => r.id === id)) feed().push({ id, note, amount });
  save("Sample refreshed · existing references skipped");
}
function addReceipt(e) {
  e.preventDefault();
  if (!owner() || !data.books) return;
  const f = new FormData(e.target),
    id = f.get("ref").toUpperCase();
  if (feed().some((r) => r.id === id)) return alert("Reference already exists");
  feed().push({
    id,
    note: f.get("note"),
    amount: Number(f.get("value")) * (f.get("kind") === "Refund" ? -1 : 1),
  });
  save("Sample added for review");
}
function used(id) {
  return people().some((p) => p.proof?.some((x) => x.id === id));
}
function eligible(p, r) {
  const c = cash(p);
  return (
    p.sale &&
    !used(r.id) &&
    (r.amount > 0
      ? !c.returned && c.paid + r.amount <= p.sale
      : -r.amount <= c.net)
  );
}
function orderReview(p) {
  const i = people().indexOf(p),
    c = cash(p),
    rows = feed().filter((r) => eligible(p, r));
  return `<section class="cashLink"><strong>${enc(contactName(p))} · ${money(p.sale)}</strong><p>${tag(c.state)} · ${money(c.net)} net</p>${(p.proof || []).map((r) => item(enc(r.id), money(r.amount))).join("")}
 ${data.books && rows.length ? `<form onsubmit="verifyReceipt(event,${i})"><label>Check payer and amount<select required name="receipt"><option value="">Select a transaction</option>${rows.map((r) => `<option value="${enc(r.id)}">${enc(r.id)} · ${enc(r.note)} · ${money(r.amount)}</option>`).join("")}</select></label>${submit("Confirm match")}</form>` : data.books ? "<small>No eligible unmatched amounts. Check the feed for exceptions.</small>" : ""}
 ${p.proof?.length ? button("Undo last match", "undoReceipt(" + i + ")", "link") : ""}${button("Conversation", "go('Inbox'," + i + ")", "link")}</section>`;
}
function verifyReceipt(e, i) {
  e.preventDefault();
  const p = people()[i],
    r = feed().find((x) => x.id === e.target.elements.receipt.value);
  if (!owner() || !data.books || !r || !eligible(p, r)) return;
  (p.proof ??= []).push({ ...r });
  p.thread.push("Owner matched " + r.id + " · " + money(r.amount));
  save("Match confirmed · " + cash(p).state);
}
function undoReceipt(i) {
  const p = people()[i];
  if (
    !owner() ||
    !p.proof?.length ||
    !confirm(
      "Remove the last match from Grow? The source transaction stays unchanged.",
    )
  )
    return;
  const r = p.proof.pop();
  p.thread.push("Owner removed match " + r.id);
  save("Match removed · totals updated");
}
