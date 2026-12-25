// Fictional provider events and a fixed sample clock, isolated from the other previews.
function deskGroups() {
  const groups = [["Today", "Inbox", "Calendar", "Customers", "Follow-ups"]];
  if (owner())
    groups.push(
      [
        "Get started",
        "Funnels",
        "Lead sources",
        "Pages & forms",
        "Campaigns",
        "Media library",
        "Performance",
      ],
      ["Scheduling", "Payments"],
      [
        "AI agents",
        "Knowledge",
        "Phone numbers",
        "Integrations",
        "Team",
        "Health",
        "Settings",
      ],
    );
  return groups;
}
function frontChrome() {
  document.body.classList.add("pilot");
  if ($("funnelEditor")) previewSteps($("funnelEditor"));
  if ($("publisher")) pagePreview($("publisher"));
  if ($("promoForm")) promoReadout($("promoForm"));
  const labels = ["Workspace", "Growth", "Bookings & payments", "Management"];
  document
    .querySelectorAll("#nav .navGroup")
    .forEach((g, i) => (g.dataset.label = labels[i]));
  document
    .querySelectorAll("#destinations h3")
    .forEach((g, i) => (g.textContent = labels[i]));
}
const charges = () => (data.charges ??= []);
const activeLink = (r) => ["Pending", "Failed"].includes(r.status);
const liveHold = (i) => charges().find((r) => r.i === i && activeLink(r));
const heldSlots = (day) =>
  charges()
    .filter((r) => activeLink(r) && r.slot.day === day)
    .map((r) => ({ ...r.slot, p: { time: r.slot.time, hold: r } }));
const paymentModes = [
  "Fixed advance",
  "Percentage advance",
  "Full payment",
  "Pay at location",
  "No payment required",
  "Staff-approved amount",
];
function terms(service) {
  const v = plan().services[service],
    t = data.terms?.[service] || {
      mode: v.price ? "Fixed advance" : "No payment required",
      amount: Math.min(500, v.price),
    };
  const due =
    t.mode === paymentModes[1]
      ? Math.round(v.price * t.amount) / 100
      : t.mode === paymentModes[2]
        ? v.price
        : t.mode === paymentModes[0]
          ? t.amount
          : 0;
  return { ...t, due, custom: t.mode === paymentModes[5] };
}
function policyPanel() {
  return wrap(
    "Booking payments",
    "<small>Set the amount required to confirm each service. Changes apply to new requests.</small>" +
      plan()
        .services.map((s, i) => {
          const t = terms(i);
          return `<details class="cashLink"><summary>${enc(s.name)} · ${t.mode} ${t.due ? money(t.due) : ""}</summary><form onsubmit="saveTerms(event,${i})"><b>Service price · ${money(s.price)}</b><label>Confirmation policy<select name="mode" onchange="policyInput(this)">${paymentModes.map((m) => `<option ${m === t.mode ? "selected" : ""}>${m}</option>`).join("")}</select></label><label ${paymentModes.indexOf(t.mode) > 1 ? "hidden" : ""}><span>${t.mode === paymentModes[1] ? "Percentage" : "Advance (₹)"}</span><input name="value" type="number" min="1" value="${t.amount || 1}" ${paymentModes.indexOf(t.mode) > 1 ? "disabled" : "required"}></label>${submit("Save policy")}</form></details>`;
        })
        .join(""),
  );
}
function policyInput(el) {
  const v = el.form.elements.value;
  v.disabled = v.parentNode.hidden = el.selectedIndex > 1;
  v.required = !v.disabled;
  v.parentNode.querySelector("span").textContent =
    el.selectedIndex === 1 ? "Percentage" : "Advance (₹)";
  v.value = el.selectedIndex === 1 ? 25 : 1;
}
function saveTerms(e, i) {
  e.preventDefault();
  if (!owner()) return;
  const f = e.target.elements,
    mode = f.mode.value,
    amount = +f.value.value,
    price = plan().services[i].price;
  if (
    (f.mode.selectedIndex === 1 && amount > 100) ||
    (f.mode.selectedIndex === 0 && amount > price) ||
    (!price && ![3, 4].includes(f.mode.selectedIndex))
  )
    return alert(
      "Choose a positive amount within the price or a percentage up to 100.",
    );
  (data.terms ??= {})[i] = { mode, amount };
  save("Payment policy saved");
}
function showPolicy(x) {
  const t = terms(x.service),
    p = people()[current],
    btn = $("slots").querySelector("button");
  if (p.time) {
    $("offer").textContent +=
      " · Keep the same service and price to transfer the booking.";
    return;
  }
  $("offer").textContent +=
    " · " + t.mode + (t.due ? " · " + money(t.due) + " due now" : "");
  if (t.custom)
    btn.insertAdjacentHTML(
      "beforebegin",
      '<label>Agreed advance (₹)<input id="customDue" type="number" min="1" max="' +
        x.price +
        '"></label>',
    );
  btn.textContent =
    t.custom || t.due ? "Hold & create payment link" : "Confirm agreed booking";
  if (t.due || t.custom)
    btn.insertAdjacentHTML(
      "beforebegin",
      "<p><small>20-minute sample hold · Razorpay checkout · Ask for consent before sharing.</small></p>",
    );
}
function visitLabel(i) {
  const p = people()[i];
  return liveHold(i)
    ? "Held · awaiting payment"
    : p.time
      ? "Confirmed · " + (p.result || "Attendance pending")
      : "No active booking";
}
function reserveVisit(slot, p) {
  if (!can("book") || liveHold(current)) return true;
  if (p.time) {
    if (p.booking.service !== slot.service || p.booking.price !== slot.price) {
      alert(
        "Use the original service and price, or cancel and review any refund first.",
      );
      return true;
    }
    const r = charges().find((x) => x.id === p.chargeId);
    if (r) {
      r.slot = slot;
      r.log.push("Moved to " + week[slot.day] + " · " + slot.time);
    }
    return false;
  }
  const t = terms(slot.service),
    amount = t.custom ? Number($("customDue")?.value) : t.due;
  if (
    (t.custom && (!owner() || !Number.isInteger(amount) || amount < 1)) ||
    amount > slot.price ||
    amount < 0
  ) {
    alert(
      "Owner approval and a valid advance within the service price are required.",
    );
    return true;
  }
  if (!amount) {
    delete p.chargeId;
    slot.policy = t.mode;
    return false;
  }
  if (data.gatewayOff) {
    alert("Ask the owner to enable Razorpay under Payments.");
    return true;
  }
  const r = {
    id: charges().length + 1,
    i: current,
    amount,
    slot,
    mode: t.mode,
    status: "Pending",
    paid: 0,
    refund: 0,
    log: ["Link created · 20-minute hold"],
  };
  charges().push(r);
  p.claim = false;
  p.task = "Payment pending";
  p.thread.push(
    "Slot held · " +
      week[slot.day] +
      " " +
      slot.time +
      " · " +
      money(amount) +
      " requested",
  );
  save("Slot held · share the sample payment link");
  return true;
}
function holdNotice(i) {
  const r = liveHold(i);
  return (
    '<div class="cashLink"><b>' +
    week[r.slot.day] +
    " · " +
    r.slot.time +
    " · " +
    money(r.amount) +
    "</b><p>Held for 20 minutes · " +
    r.status +
    "</p>" +
    chargeActions(r) +
    "</div>"
  );
}
function cancelCharge(i) {
  const p = people()[i],
    r = charges().find((x) => x.id === p.chargeId);
  if (r) {
    r.cancelled = true;
    r.log.push("Booking cancelled · review refund");
  }
  delete p.chargeId;
}
function linkAllowed(p) {
  return (
    !p.dnc && p.chat &&
    data.chat &&
    (!relationship(p).blocked || p.consentScope===consentChoices[1]) &&
    config().live.routes[1].enabled &&
    !clinic().incidents[1].error
  );
}
function chargeActions(r) {
  const act = (title, cmd, css = "") =>
    button(title, "paymentAction(" + r.id + ",'" + cmd + "')", css);
  const p = people()[r.i];
  const canShare = linkAllowed(p);
  let ui = "";
  if (activeLink(r)) {
    ui +=
      (canShare
        ? act(r.sent ? "Resend link" : "Send via WhatsApp", "send", "primary")
        : "<small>WhatsApp unavailable · share checkout in person.</small>") +
      act("Preview checkout", "preview", "link");
    if (owner())
      ui +=
        act("Simulate payment", "pay", "primary") +
        (r.status === "Pending"
          ? act("Simulate failure", "fail")
          : act("Retry", "retry")) +
        act("Expire hold", "expire") +
        act("Cancel request", "cancel");
  } else if (owner() && ["Expired", "Cancelled"].includes(r.status))
    ui += act("Simulate late payment", "pay");
  if (owner() && r.paid > r.refund) {
    if (r.requested)
      ui +=
        act("Approve refund " + money(r.requested), "approve", "primary") +
        act("Decline", "decline");
    else if (r.processing)
      ui +=
        act("Simulate refund processed", "processed", "primary") +
        act("Simulate refund failure", "refundFail");
    else ui += act("Request refund", "refund");
  }
  return '<div class="relLinks">' + ui + "</div>";
}
function paymentAction(id, cmd) {
  const r = charges().find((x) => x.id === id);
  if (
    !r ||
    (!document.querySelector(".directoryDrawer[open], .customer360") && !mayLeave()) ||
    (!owner() &&
      !(
        ["send", "preview"].includes(cmd) &&
        can("reply") &&
        readable(people()[r.i])
      ))
  )
    return;
  const p = people()[r.i],
    x = r.slot;
  let msg = "";
  if (cmd === "preview" && activeLink(r))
    return fillTool(
      artPanel("Razorpay · Checkout preview"),
      `<div class="cashLink"><b>${enc(business().name)} · #${id}</b><p>${enc(bookingText(x))}</p><p>${week[x.day]} · ${x.time} IST</p><h2>Due now · ${money(r.amount)}</h2><p>Remaining at visit · ${money(x.price - r.amount)}</p></div><p>Fictional hosted checkout. No bank details or funds required. A verified payment within the hold confirms your time.</p>${owner() ? button("Simulate successful checkout", "this.closest('dialog').close();paymentAction(" + id + ",'pay')", "primary") : ""}`,
    );
  if (cmd === "send" && activeLink(r) && linkAllowed(p)) {
    r.sent = true;
    msg = "WhatsApp · Simulated Razorpay link #" + id + " · " + money(r.amount);
    p.thread.push(msg);
  } else if (cmd === "fail" && r.status === "Pending") {
    r.status = "Failed";
    msg = "Attempt failed · hold still active";
  } else if (cmd === "retry" && r.status === "Failed") {
    r.status = "Pending";
    msg = "Existing link ready to retry";
  } else if (["expire", "cancel"].includes(cmd) && activeLink(r)) {
    r.status = cmd === "expire" ? "Expired" : "Cancelled";
    msg = r.status + " · slot released";
    p.task = "Offer another time";
    p.thread.push(msg);
  } else if (
    cmd === "pay" &&
    !r.paid &&
    (activeLink(r) || ["Expired", "Cancelled"].includes(r.status))
  ) {
    const valid = activeLink(r) && !p.time && slotsForHold(r);
    r.paid = r.amount;
    r.status = valid ? "Captured" : "Late payment";
    if (valid) {
      p.booking = x;
      p.time = x.time;
      p.day = calendarDay = x.day;
      p.task = "";
      p.claim = false;
      p.chargeId = id;
      msg = "Payment captured · booking confirmed for " + when(p);
    } else
      msg =
        "Payment received without an available hold · owner review required";
    p.thread.push(msg + " · " + money(r.paid));
  } else if (cmd === "refund" && r.paid && !r.requested && !r.processing) {
    const value = Number(
      prompt("Refund amount in rupees", String(r.paid - r.refund)),
    );
    if (!(
      value > 0 &&
      value <= r.paid - r.refund &&
      Number.isSafeInteger(Math.round(value * 100)) &&
      value === Math.round(value * 100) / 100
    ))
      return;
    r.requested = value;
    msg = "Refund requested · " + money(value);
  } else if (cmd === "approve" && r.requested) {
    r.processing = r.requested;
    r.requested = 0;
    msg = "Refund approved · awaiting provider";
  } else if (cmd === "decline" && r.requested) {
    r.requested = 0;
    msg = "Refund declined";
  } else if (cmd === "processed" && r.processing) {
    r.refund = Math.round((r.refund + r.processing) * 100) / 100;
    r.processing = 0;
    msg = "Refund processed · " + money(r.refund) + " total";
    p.thread.push(msg);
  } else if (cmd === "refundFail" && r.processing) {
    r.processing = 0;
    msg = "Refund failed · review and retry";
  } else return;
  r.log.push(msg);
  save(msg);
}
function slotsForHold(r) {
  const s = r.slot;
  const list = slotsFor(s.day, s.service, s.site, s.provider, r);
  return list.some(
    (x) =>
      x.time === s.time &&
      x.asset === s.asset &&
      x.price === s.price &&
      x.duration === s.duration &&
      x.buffer === s.buffer,
  );
}
function paymentRow(r) {
  const p = people()[r.i],
    s = r.slot;
  const state = r.processing
    ? "Refund processing"
    : r.requested
      ? "Approval needed"
      : r.refund === r.paid && r.paid
        ? "Refunded"
        : r.refund
          ? "Partial refund"
          : r.status;
  return `<section class="cashLink"><b>#${r.id} · ${enc(p.name)} · ${money(r.amount)}</b> ${tag(state, activeLink(r))}<p>${week[s.day]} · ${s.time} · ${enc(bookingText(s))}</p>
 <small>${r.cancelled ? "Booking cancelled" : r.status === "Late payment" ? (r.paid === r.refund ? "No booking · refunded" : "No booking · review refund") : activeLink(r) ? "20-minute hold · use Expire hold to advance the sample clock" : r.status === "Captured" ? "Booking confirmed" : "Hold released"} · Net ${money(r.paid - r.refund)}</small>
 ${chargeActions(r)}${button("Conversation", "go('Inbox'," + r.i + ")", "link")}
 <details><summary>History · ${r.log.length}</summary>${r.log.map((m) => "<p>" + enc(m) + "</p>").join("")}</details></section>`;
}
function frontView(html) {
  const rows = charges(),
    open = rows.filter(activeLink),
    booked = people().filter((p) => p.time),
    attended = booked.filter((p) => p.result === "Attended");
  const sum = (list, k) => list.reduce((s, r) => s + r[k], 0);
  const net = (list) => money(sum(list, "paid") - sum(list, "refund"));
  const metrics = `<div class="cashStats"><div><small>Enquiries</small><strong>${people().length}</strong></div><div><small>Confirmed</small><strong>${booked.length}</strong></div><div><small>Net cash</small><strong>${net(rows)}</strong></div></div>`;
  const queue = people()
    .map((p, i) =>
      p.task && !p.dnc && !liveHold(i) && readable(p)
        ? item(
            "<b>" +
              enc(p.name) +
              "</b> · " +
              enc(p.source) +
              "<br><small>" +
              enc(p.task) +
              "</small>",
            button("Review", "go('Inbox'," + i + ")", "link"),
          )
        : "",
    )
    .join("");
  const held = open
    .filter((r) => page !== "Calendar" || r.slot.day === calendarDay)
    .filter((r) => readable(people()[r.i]))
    .map((r) =>
      item(
        enc(people()[r.i].name) +
          " · " +
          week[r.slot.day] +
          " " +
          r.slot.time +
          " · " +
          money(r.amount),
        button("Review hold", "go('Inbox'," + r.i + ")", "link"),
      ),
    )
    .join("");
  if (page === "Today")
    return (
      (owner() ? metrics : "") +
      '<div class="pilotGrid">' +
      wrap("Enquiries & holds", held + queue || "All caught up.") +
      wrap(
        "Next steps",
        button("Open calendar", "go('Calendar')", "primary") +
          button("View follow-ups", "openWork(0)", "link") +
          (owner()
            ? '<div class="cashLink"><b>' +
              open.length +
              " pending · " +
              money(sum(open, "amount")) +
              "</b><p>Razorpay · Sample payments</p>" +
              button("Review payments", "go('Payments')", "primary") +
              "</div>"
            : ""),
      ) +
      "</div>"
    );
  if (page === "Calendar")
    return (held ? wrap("Payment holds", held) : "") + html;
  if (!owner()) return html;
  if (page === "Payments")
    return (
      metrics +
      '<div class="pilotGrid">' +
      wrap(
        "Payment requests",
        "<small>Fictional events · No money moves. Refunds do not cancel visits.</small>" +
          (rows.slice().reverse().map(paymentRow).join("") ||
            "<p>Take over an enquiry and reserve a slot to request an advance.</p>" +
              button("Open inbox", "go('Inbox')", "primary")),
      ) +
      wrap(
        "Razorpay · Demo",
        item(
          "Merchant account",
          tag(data.gatewayOff ? "Disconnected" : "Connected"),
        ) +
          item("Captured", money(sum(rows, "paid"))) +
          item(
            "Unbooked cash for review",
            net(rows.filter((r) => r.status === "Late payment" || r.cancelled)),
          ) +
          item("Processed refunds", money(sum(rows, "refund"))) +
          item("Pending links", money(sum(open, "amount"))) +
          button(
            data.gatewayOff ? "Connect demo" : "Disconnect demo",
            "toggleGateway()",
            "link",
          ) +
          button("Payment policies", "go('Scheduling')", "link") +
          "<p>Hosted checkout · settlement tracking outside this preview</p>",
      ) +
      "</div>"
    );
  if (page === "Scheduling") return policyPanel() + html;
  if (page === "Integrations")
    return (
      wrap(
        "Payments & accounting",
        item(
          "Razorpay · " + (data.gatewayOff ? "Disconnected" : "Sample account"),
          button("Manage", "go('Payments')"),
        ) +
          item(
            "suvarabooks · Optional",
            button(
              data.books ? "Disconnect preview" : "Connect preview",
              "data.books=!data.books;save('Accounting preview updated')",
              "link",
            ),
          ) +
          (data.books
            ? "<p>Read-only comparison preview · " +
              net(rows) +
              " net to reconcile. No ledger writes or live sync.</p>"
            : "<small>Bookings and payments work independently of accounting.</small>"),
      ) + html
    );
  if (page === "Performance")
    return (
      metrics +
      '<div class="pilotGrid">' +
      wrap(
        "Booking outcomes",
        item("Confirmed / enquiries", booked.length + " / " + people().length) +
          item("Attended", attended.length) +
          item(
            "No-shows",
            booked.filter((p) => p.result === "No-show").length,
          ) +
          item("Awaiting payment", open.length) +
          item("Refunded", money(sum(rows, "refund"))),
      ) +
      wrap(
        "Net collections by source",
        [...new Set(people().map((p) => p.source))]
          .map((s) =>
            item(enc(s), net(rows.filter((r) => people()[r.i].source === s))),
          )
          .join("") +
          "<small>Captured less processed refunds, including late payments. Excludes unrecorded balances and offline payments.</small>",
      ) +
      "</div>"
    );
  return html;
}
function toggleGateway() {
  if (!owner()) return;
  if (!data.gatewayOff && charges().some(activeLink))
    return alert("Resolve active links first.");
  data.gatewayOff = !data.gatewayOff;
  save("Demo connection updated");
}
