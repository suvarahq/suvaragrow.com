// Browser-only previews. Permissions belong to one enquiry and reason.
const recoveryTypes = {
  Stalled: "Would you like help finding a convenient time?",
  "Missed visit": "Would you like to choose another appointment time?",
  "Payment failed": "Would you like help with the payment step?",
  "Hold expired": "Your time was released. Would you like to check new times?",
  Cancelled: "Would you like help rescheduling?",
};
const recoveryPolicy = (id) =>
  data.recoveryRules?.[id] ?? {
    mode: "Ask before each attempt",
    chat: true,
    voice: true,
    wait: 30,
    cap: 50,
    stages: Object.keys(recoveryTypes),
  };
const recoveryContacts = (p) =>
  people().filter(
    (q) =>
      q.contact === p.contact ||
      (p.originPhone && p.originPhone === q.originPhone),
  );
function recoveryCheck(r, ch) {
  const { p, status } = r,
    policy = recoveryPolicy(p.funnelId),
    voice = ch === "voice",
    index = voice ? 0 : 1,
    route = config().live.routes[index],
    agent = config().live.agents[route.agent];
  const cost = voice ? 5 : 1,
    grant = p.recoveryGrant;
  const spent = people().reduce(
    (n, q) => n + (q.recoveryAttempt?.cost || 0),
    0,
  );
  let block = "";
  if(p.dnc)block="Contact stopped";
  else if (!r.attention || !recoveryTypes[status]) block = "Staff review only";
  else if (
    recoveryContacts(p).some((q) => q.recoveryStop || (relationship(q).blocked && !q.consentScope))
  )
    block = "Contact stopped";
  else if (recoveryContacts(p).some((q) => q.claim)) block = "Staff took over";
  else if (recoveryContacts(p).some((q) => q.recoveryAttempt))
    block = "One attempt per customer today";
  else if (p.recoverySkip === status) block = "Skipped by owner";
  else if (!policy.stages.includes(status) || !policy[ch])
    block = "Disabled in recovery rules";
  else if (
    !grant ||
    grant.reason !== status ||
    grant.channel !== ch ||
    (!voice && !p.chat)
  )
    block = "No permission for this follow-up";
  else if (
    !route.enabled ||
    !agent?.enabled ||
    clinic().incidents[index].error ||
    (voice ? !data.voice || !data.callback : !linkAllowed(p))
  )
    block = "Channel or agent unavailable";
  else if (!(data.open <= "14:00" && data.close > "14:00"))
    block = "Outside business hours";
  else if (!(grant.elapsed >= policy.wait))
    block = "Waiting period still active";
  else if (spent + cost > policy.cap) block = "Daily spending limit reached";
  return { block, agent: agent?.name, cost, spent, policy };
}
function recoveryActions(r) {
  if (!r.attention || !recoveryTypes[r.status]) return "";
  return ["chat", "voice"]
    .map((ch) => {
      const { block } = recoveryCheck(r, ch),
        name = ch === "voice" ? "Voice" : "WhatsApp";
      return block
        ? `<small>${name} · ${block}</small>`
        : button(
            "Review " + name,
            "reviewRecovery(" + r.i + ",'" + ch + "')",
            "primary",
          );
    })
    .join("");
}
function recoveryOverview(id, rows) {
  const attempts = rows.filter((r) => r.p.recoveryAttempt);
  const ready = rows.filter((r) =>
    ["chat", "voice"].some((ch) => !recoveryCheck(r, ch).block),
  );
  return `<div class="growNote"><strong>AI follow-ups · ${ready.length} ready</strong>
 <small>${recoveryPolicy(id).mode} · Demo only</small>
 ${button("Recovery rules", "editRecovery(" + id + ")", "link")}
 ${attempts.length ? `<small>${attempts.length} simulated · ₹${attempts.reduce((n, r) => n + r.p.recoveryAttempt.cost, 0)} estimated · ${attempts.filter((r) => r.success).length} now at goal</small>` : ""}</div>`;
}
function editRecovery(id) {
  if (!owner()) return;
  const a = recoveryPolicy(id),
    d = artPanel("Recovery rules");
  fillTool(
    d,
    `<form class="growForm"><b>${enc(funnelName(data.funnelDefs[id]))}</b>
 ${gSelect("Owner approval", "mode", optionsFor(["Ask before each attempt", "Draft only"]), a.mode)}
 <fieldset><legend>When should AI help?</legend>${Object.keys(recoveryTypes)
   .map((k) => tick(k, k, a.stages.includes(k)))
   .join("")}</fieldset>
 <fieldset><legend>Allowed channels</legend>${tick("WhatsApp", "chat", a.chat)}${tick("Voice calls", "voice", a.voice)}</fieldset>
 <label>Wait after trigger (minutes)<input required name="wait" type="number" min="0" max="1440" value="${a.wait}"></label>
 <label>Stop when location spend reaches (₹ today)<input required type="number" name="cap" min="0" max="500" value="${a.cap}"></label>
 <small>Business hours ${enc(data.open)}–${enc(data.close)} IST · One attempt per customer today across both channels. Each requires separate permission. These rules apply to this version.</small>
 ${submit("Save rules")}</form>`,
  );
  d.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (!owner()) return;
    const v = new FormData(e.target);
    data.recoveryRules ??= {};
    data.recoveryRules[id] = {
      mode: v.get("mode"),
      wait: +v.get("wait"),
      cap: +v.get("cap"),
      chat: v.has("chat"),
      voice: v.has("voice"),
      stages: Object.keys(recoveryTypes).filter((k) => v.has(k)),
    };
    d.close();
    save("Recovery rules saved");
  };
}
function reviewRecovery(i, ch) {
  if (!owner()) return;
  const p = people()[i],
    r = funnelRecord(p, i),
    check = recoveryCheck(r, ch);
  if (check.block) return;
  const voice = ch === "voice",
    channel = voice ? "Voice" : "WhatsApp",
    d = artPanel("Review " + channel);
  const snapshot = () =>
    JSON.stringify([
      p.thread,
      p.lang,
      p.name,
      p.recoveryGrant,
      p.funnelId,
      p.contact,
      recoveryCheck(funnelRecord(p, i), ch),
    ]);
  const original = snapshot();
  const question = recoveryTypes[r.status];
  fillTool(
    d,
    `<form class="growForm">
 <div class="growNote"><strong>${enc(contactName(p))} · ${enc(r.status)}</strong><p>${enc(r.reason)}</p>
 <small>${channel} permission · ${enc(p.recoveryGrant.source)} · ${p.recoveryGrant.elapsed} min since trigger</small></div>
 <small>${enc(check.agent)} · ${voice ? "Vobiz · Main line" : "WhatsApp"} · ${enc(p.lang)} · ₹${check.cost} estimated</small>
 <label>${voice ? "AI call plan" : "AI message"} · English preview<textarea name="draft" maxlength="500" required>${enc(voice ? "Introduce yourself as the business AI assistant. Ask if now is convenient. " + question + " Offer staff help and stop if declined." : "Hi " + p.name.split(" ")[0] + "! " + question + " Reply STOP to opt out.")}</textarea></label>
 <small>Demo only. Nothing leaves this browser.</small>
 ${check.policy.mode === "Draft only" ? "<b>Draft only · Approval disabled</b>" : submit(voice ? "Approve & simulate call" : "Approve & simulate message")}
 ${gButton("Skip this follow-up", "", "link")}${gButton("Record customer opt-out", "", "link")}</form>`,
  );
  const f = d.querySelector("form");
  const finish = (action) => {
    if (!owner() || p !== people()[i] || !d.open) return;
    if (action === "stop") return recordContactStop(i);
    else if (action === "skip") p.recoverySkip = r.status;
    else {
      const draft = f.elements.draft.value.trim();
      if (!draft) return;
      if (snapshot() !== original || check.policy.mode === "Draft only") {
        d.close();
        save("Details changed · review again");
        return;
      }
      p.recoveryAttempt = {
        channel,
        cost: check.cost,
        agent: check.agent,
        reason: r.status,
        draft,
      };
      p.thread.push("Demo · " + channel + " follow-up approved · " + draft);
    }
    relationship(p).log.push(
      "Owner · " + channel + " · " + r.status + " · " + action,
    );
    d.close();
    save(
      action === "stop"
        ? "Recovery stopped"
        : action === "skip"
          ? "Follow-up skipped"
          : "Simulated only · no customer contacted",
    );
  };
  const [skip, stop] = f.querySelectorAll('button[type="button"]');
  skip.onclick = () => finish("skip");
  stop.onclick = () => finish("stop");
  f.onsubmit = (e) => {
    e.preventDefault();
    finish("approved preview");
  };
}
