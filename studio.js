// Local, synthetic agent authoring. No credentials, media capture or network calls.
const starterKits = [
  [
    "Receptionist",
    "Answer questions",
    "Welcome visitors. Answer from approved information and offer a person when uncertain.",
    ["Search knowledge", "Take a message"],
  ],
  [
    "Appointment assistant",
    "Schedule visits",
    "Ask about service, site and preferred time. Confirm the choice before booking.",
    ["Check availability", "Book appointment", "Reschedule", "Cancel booking"],
  ],
  [
    "Sales qualifier",
    "Sales enquiries",
    "Ask about the customer's needs and budget. Let staff confirm stock and pricing.",
    ["Collect form", "Create opportunity", "Create follow-up"],
  ],
  [
    "Customer support",
    "Answer questions",
    "Capture the issue and its impact. Transfer unresolved issues with context.",
    ["Search knowledge", "Collect form", "Take a message"],
  ],
  [
    "Requested callback",
    "Answer questions",
    "Confirm the requested purpose and stop if the customer declines.",
    ["Request callback", "Take a message"],
  ],
  [
    "Aftercare",
    "Answer questions",
    "Collect feedback about a completed order. Escalate concerns to staff.",
    ["Collect form", "Create follow-up"],
  ],
];
const abilities = [
  "Search knowledge",
  "Take a message",
  "Transfer to staff",
  "End call",
  "Request callback",
  "Collect form",
  "Create enquiry",
  "Create opportunity",
  "Create follow-up",
  "Check availability",
  "Book appointment",
  "Reschedule",
  "Cancel booking",
  "WhatsApp confirmation",
];
const tokens = [
  "business.name",
  "location.name",
  "agent.name",
  "customer.first_name",
  "service.name",
  "booking.reference",
];
const studioSections = [
  "Quick setup",
  "Instructions",
  "Voice & languages",
  "Knowledge access",
  "Tools & forms",
  "Handoff & hours",
  "Channels",
  "Versions",
];
const intakeFields = [
  "Name",
  "Service",
  "Preferred time",
  "Budget",
  "Issue",
  "Feedback",
];
const playCases = [
  "Business question",
  "Appointment",
  "Transfer failure",
  "Silence",
  "Voicemail",
  "Opt out",
  "Collect information",
  "Interruption",
];
function agentSettings(a) {
  return {
    allowed: [...langs],
    follow: true,
    mixed: true,
    interrupt: true,
    wait: 10,
    retries: 2,
    timing: "Balanced",
    limit: 10,
    after: "Take a message",
    fallback: "Create staff task",
    transfer: "Team",
    tools: [
      ...abilities.slice(0, 4),
      ...(a.role === roles[1]
        ? ["Check availability", "Book appointment"]
        : []),
    ],
    fields: ["Name", "Service"],
    required: ["Name"],
    prompt:
      "You are {{agent.name}} at {{business.name}}. Help customers at {{location.name}}. Ask before making changes.",
    greeting: "Welcome to {{business.name}}. How can I help?",
    ...a.studio,
  };
}
function agentIssue(a) {
  const x = agentSettings(a);
  if (
    !a.name.trim() ||
    !a.notes.trim() ||
    !x.greeting.trim() ||
    !x.prompt.trim()
  )
    return "Complete the name, instructions, greeting and prompt.";
  if (!x.allowed.includes(a.language))
    return "Enable the opening language under Voice & languages.";
  if (
    ![x.wait, x.retries, x.limit].every(Number.isInteger) ||
    x.wait < 5 ||
    x.wait > 30 ||
    x.retries < 0 ||
    x.retries > 3 ||
    x.limit < 1 ||
    x.limit > 30
  )
    return "Check silence, check-in and duration limits.";
  if (
    x.tools.some((t) => ["Book appointment", "Reschedule"].includes(t)) &&
    !x.tools.includes("Check availability")
  )
    return "Enable Check availability before booking or rescheduling.";
  if (x.tools.includes("Collect form") && !x.fields.length)
    return "Choose at least one form field.";
  const text = x.prompt + " " + x.greeting;
  for (const [, token] of text.matchAll(/\{\{(.*?)\}\}/g))
    if (!tokens.includes(token)) return "Unknown variable · " + token;
  for (const [, tool] of text.matchAll(/\[\[tool:(.*?)\]\]/g))
    if (!x.tools.includes(tool)) return "Enable or remove tool · " + tool;
  if (text.includes("[[form:intake]]") && !x.tools.includes("Collect form"))
    return "Enable Collect form for the intake prompt.";
  if (
    /[{}]|\[\[|\]\]/.test(
      text.replace(/\{\{.*?\}\}|\[\[(?:tool:.*?|form:intake)\]\]/g, ""),
    )
  )
    return "Check incomplete prompt references.";
  return "";
}
function studioIssue(d) {
  for (const a of d.agents) {
    if (
      d.agents.some(
        (b) =>
          a !== b &&
          a.name.trim().toLowerCase() === b.name.trim().toLowerCase(),
      )
    )
      return "Choose unique agent names.";
    const issue = agentIssue(a);
    if (issue) return a.name + " · " + issue;
    if (
      a.enabled &&
      agentSettings(a).tools.includes("Search knowledge") &&
      !a.topics.some((i) => d.kb[i]?.approved)
    )
      return (
        a.name + " · Assign an approved answer or disable Search knowledge."
      );
  }
  return "";
}
const textArea = (label, key, value) =>
  `<label>${label}<textarea name="${key}" rows="4" maxlength="3000">${enc(value)}</textarea></label>`;
const choice = (label, key, items, current) =>
  `<label>${label}<select name="${key}">${items.map((x) => `<option ${x === current ? "selected" : ""}>${enc(x)}</option>`).join("")}</select></label>`;
function studioView() {
  const s = config(),
    d = s.draft,
    a = d.agents[selectedAgent],
    x = agentSettings(a);
  const numeric = (label, name, val, min, max) =>
    `<label>${label}<input type="number" name="${name}" value="${val}" min="${min}" max="${max}"></label>`;
  const panels = [
    `<p>${guided ? "Give your agent a name and check its job. You can finish later from Drafts." : "Choose how customers will know this agent."}</p>
 <details><summary>Change template</summary><div class="kitGrid">${starterKits.map(([name], i) => button(name, "applyKit(" + i + ")")).join("")}</div></details>
 ${field("Display name", "name", a.name)}${pick("Job", "role", roles, a.role)}${tick("Enable agent", "enabled", a.enabled)}
 <small>Changes save automatically in this browser. Customers keep the published version until you publish again.</small>`,
    `${textArea("What should the assistant do?", "notes", a.notes)}${field("Opening greeting", "greeting", x.greeting)}
 <details id="advancedPrompt"><summary>Advanced instructions and variables</summary>${textArea("Advanced prompt", "prompt", x.prompt)}
 <label>Insert a reference<select id="insertToken"><optgroup label="Variables">${tokens.map((t) => "<option>{{" + t + "}}</option>").join("")}</optgroup><optgroup label="Tools">${abilities.map((t) => "<option>[[tool:" + t + "]]</option>").join("")}</optgroup><option>[[form:intake]]</option></select></label>
 <button type="button" onclick="insertReference()">Insert at cursor</button>
 <details><summary>Preview with fictional data</summary><p id="resolved"></p></details></details>`,
    `${pick("Opening language", "language", langs, a.language)}<p>Allowed languages for listening, replies and speech</p>
 ${langs.map((l, i) => tick(l, "lang" + i, x.allowed.includes(l))).join("")}${tick("Follow the customer’s language", "follow", x.follow)}${tick("Allow mixed languages", "mixed", x.mixed)}
 ${pick("Voice", "voice", voices, a.voice)}${pick("Speaking speed", "pace", speeds, a.pace)}
 <button type="button" onclick="listen(this.form)">Listen to greeting</button><p id="audio" role="status">Browser voice preview · Sarvam is simulated</p>
 <details><summary>Call behaviour</summary>${tick("Allow interruptions", "interrupt", x.interrupt)}${choice("Response timing", "timing", ["Patient", "Balanced", "Quick"], x.timing)}
 ${numeric("Silence before check-in · seconds", "wait", x.wait, 5, 30)}${numeric("Check-ins", "retries", x.retries, 0, 3)}${numeric("Maximum minutes", "limit", x.limit, 1, 30)}
 <p>End after unanswered checks. Hang up on voicemail. Recording off.</p></details>`,
    `<p>Choose answers this agent may use. To change what it can do, open Tools & forms. Your catalogue and calendar supply current availability.</p>${s.live.kb.map((k, i) => tick(k.q + (k.approved ? "" : " · review required"), "topic" + i, a.topics.includes(i))).join("")}${button("Manage knowledge", "go('Knowledge')", "link")}`,
    `<p><b>Do not contact · Always enabled</b><br>When a customer opts out, stop calls, WhatsApp messages and follow-ups across linked enquiries.</p><p>Choose what the agent can do. Changes to a booking always require customer confirmation.</p>${abilities.map((t, i) => tick(t, "tool" + i, x.tools.includes(t))).join("")}
 <h3>Intake form</h3><small>Skip verified answers already on file.</small>${intakeFields.map((t, i) => choice(t, "ask" + i, ["Skip", "Optional", "Required"], !x.fields.includes(t) ? "Skip" : x.required.includes(t) ? "Required" : "Optional")).join("")}`,
    `<p>Open ${enc(data.open)} – ${enc(data.close)} · ${enc(branch().name)}</p>${pick("Who should take over?", "handoff", handoffs, a.handoff)}
 ${choice("After hours", "after", ["Take a message", "Create staff task", "Offer requested callback"], x.after)}
 ${choice("If transfer fails", "fallback", ["Create staff task", "Take a message", "Offer requested callback"], x.fallback)}
 <p>A request for a person pauses AI. Include the summary and outstanding request. A missed call never grants callback permission.</p>`,
    `<p>Choose where this agent answers. Assigning a channel replaces its current agent when you publish.</p><div id="channelChoices">${agentChannels()}</div>
 <p>Meta and website forms continue through permitted WhatsApp replies.</p>${button("Phone numbers", "go('Phone numbers')", "link")}${button("Edit channel settings", "go('Integrations')", "link")}`,
    agentHistory(),
  ];
  return `<div class="studioTop agentBar">${button("← AI agents", "go('AI agents')", "link")}<div><b id="agentTitle">${enc(a.name)}</b> <small id="draftBadge"></small></div><div class="agentActions">${button("Test agent", "openAgentDrawer('play')")}${button("Publish", "openAgentDrawer('publish')", "primary")}</div></div>
 <div class="studioGrid" >
 <article id="studioMenu"><h2>${guided ? "Set up your agent" : "Configuration"}</h2>
 ${studioSections.map((name, i) => button(name, "studioSection(" + i + ")", "studioNav")).join("")}</article>
 <article id="studioEditor"><div class="studioTop"><h2 id="sectionName">Quick setup</h2></div>${guided ? '<progress id="guideProgress" aria-label="Setup progress" max="7" value="1"></progress>' : ""}
 <select class="smallStudio" id="studioSelect" aria-label="Editor section" onchange="studioSection(+this.value)">${studioSections.map((t, i) => `<option value="${i}">${t}</option>`).join("")}</select>
 <form id="agentDraft" novalidate onsubmit="event.preventDefault();storeAgent(true)">${panels.map((v, i) => `<div class="studioPart" ${i ? "hidden" : ""}>${v}</div>`).join("")}
 <div class="studioFoot"><div id="agentWarning" role="status"></div><div class="studioSteps"><button type="submit" class="link">Save agent draft</button><button type="button" class="primary" id="nextStep" onclick="advanceAgent()">Next · Instructions</button></div></div></form></article>
 </div>
 <dialog class="agentDrawer" id="studioLab" aria-labelledby="playTitle"><header><h2 id="playTitle">Playground</h2>${button("Close", "$('studioLab').close()")}</header><small>Scripted preview · no calls or messages sent</small>
 ${choice("Preview channel", "previewMode", ["WhatsApp", "Voice", "Website"], "WhatsApp")}${choice("Scenario", "scenario", playCases, playCases[0])}
 <div id="labOutput" aria-live="polite"></div>
 <form onsubmit="event.preventDefault();simulateAgent()"><label>Sample message<input id="sampleText" placeholder="Optional customer message" maxlength="500"></label><div class="row">${submit("Try scenario")}<button type="button" onclick="$('labOutput').replaceChildren();$('sampleText').value=''">Restart</button></div></form>
 <p>Replies follow the selected scenario. Voice timing is simulated.</p><button onclick="listen($('agentDraft'))">Listen to greeting</button><div id="playAudio" role="status"></div></dialog>
 <dialog class="agentDrawer" id="agentPublish" aria-labelledby="publishTitle"><header><h2 id="publishTitle">Publish</h2>${button("Close", "$('agentPublish').close()")}</header><div id="agentReview"></div></dialog>`;
}
function advanceAgent() {
  const n = Number($("studioSelect").value);
  if (n >= 6) openAgentDrawer("publish");
  else studioSection(n === 3 && !guided ? 5 : n + 1);
}
function studioSection(n) {
  $("nextStep").textContent =
    n >= 6
      ? "Review & test"
      : "Next · " + studioSections[n === 3 && !guided ? 5 : n + 1];
  $("studioEditor").scrollTop = 0;
  $("studioEditor").tabIndex = -1;
  $("studioEditor").focus({ preventScroll: true });
  if (innerWidth <= 780) window.scrollTo(0, 0);
  document
    .querySelectorAll(".studioPart")
    .forEach((e, i) => (e.hidden = i !== n));
  document
    .querySelectorAll(".studioNav")
    .forEach((e, i) => e.setAttribute("aria-pressed", i === n));
  $("studioSelect").value = n;
  if ($("guideProgress")) $("guideProgress").value = Math.min(7, n + 1);
  $("sectionName").textContent =
    (guided && n < 7 ? "Step " + (n + 1) + " of 7 · " : "") + studioSections[n];
}
function resolveSample(text, a) {
  const values = [
    business().name,
    branch().name,
    a.name,
    "Mira",
    "Consultation",
    "Unconfirmed",
  ];
  return text.replace(
    /\{\{(.*?)\}\}/g,
    (_, key) => values[tokens.indexOf(key)] ?? "Unknown",
  );
}
function updateStudio() {
  const d = config().draft,
    a = d.agents[selectedAgent];
  $("resolved").textContent = resolveSample(agentSettings(a).prompt, a);
  $("agentTitle").textContent = a.name;
  $("agentWarning").textContent = agentIssue(a);
  $("draftBadge").textContent = !changedAgent(selectedAgent)
    ? "Published"
    : "Unpublished · local draft";
}
function storeAgent(explicit = false) {
  const form = $("agentDraft"),
    f = new FormData(form),
    d = config().draft;
  const selected = (items, prefix) => items.filter((_, i) => f.has(prefix + i));
  const read = (k) => String(f.get(k) || "").trim();
  d.agents[selectedAgent] = {
    name: read("name"),
    notes: read("notes"),
    role: roles[f.get("role")],
    language: langs[f.get("language")],
    voice: voices[f.get("voice")],
    pace: speeds[f.get("pace")],
    handoff: handoffs[f.get("handoff")],
    enabled: f.has("enabled"),
    topics: config().live.kb.flatMap((_, i) => (f.has("topic" + i) ? [i] : [])),
    studio: {
      allowed: selected(langs, "lang"),
      tools: selected(abilities, "tool"),
      fields: intakeFields.filter((_, i) => f.get("ask" + i) !== "Skip"),
      required: intakeFields.filter((_, i) => f.get("ask" + i) === "Required"),
      ...Object.fromEntries(
        ["follow", "mixed", "interrupt"].map((k) => [k, f.has(k)]),
      ),
      ...Object.fromEntries(
        ["wait", "limit", "retries"].map((k) => [k, Number(f.get(k))]),
      ),
      ...Object.fromEntries(
        ["timing", "after", "fallback", "prompt", "greeting"].map((k) => [
          k,
          read(k),
        ]),
      ),
    },
  };
  preview = null;
  editing = false;
  $("releaseResult")?.replaceChildren();
  updateStudio();
  try {
    persistPortfolio();
    if (changedAgent(selectedAgent))
      $("draftBadge").textContent = explicit
        ? "Draft saved"
        : "Autosaved · unpublished";
  } catch {
    $("draftBadge").textContent = "Session only · storage unavailable";
  }
}
function applyKit(i, initial = false) {
  const [name, role, notes, tools] = starterKits[i];
  const a = config().draft.agents[selectedAgent];
  if (
    !initial &&
    !confirm(
      "Replace the instructions, actions and questions for " +
        a.name +
        " with the " +
        name +
        " template?",
    )
  )
    return;
  a.role = role;
  a.notes = notes;
  a.studio = {
    ...agentSettings(a),
    tools: [
      ...new Set([
        "Search knowledge",
        "End call",
        "Transfer to staff",
        ...tools,
      ]),
    ],
    prompt: "You are {{agent.name}} for {{business.name}}. " + notes,
    fields: [
      "Name",
      i === 2 ? "Budget" : i === 3 ? "Issue" : i === 5 ? "Feedback" : "Service",
    ],
    required: ["Name"],
  };
  const transcript = $("labOutput")?.innerHTML;
  draftSaved(name + " applied");
  if (transcript && !initial) $("labOutput").innerHTML = transcript;
  studioSection(0);
}
function insertReference() {
  const input = $("agentDraft").elements.prompt;
  input.setRangeText(
    $("insertToken").value,
    input.selectionStart,
    input.selectionEnd,
    "end",
  );
  storeAgent();
  input.focus();
}
function assignStudioRoute(i) {
  const current = claims();
  (config().claims ??= {})[selectedAgent] = current.includes(i)
    ? current.filter((n) => n !== i)
    : [...current, i];
  preview = null;
  updateStudio();
  try {
    persistPortfolio();
  } catch {
    $("draftBadge").textContent = "Session only · storage unavailable";
  }
  $("channelChoices").innerHTML = agentChannels();
}
function simulateAgent() {
  const a = config().draft.agents[selectedAgent],
    x = agentSettings(a),
    mode = document.querySelector("[name=previewMode]").value,
    scenario = document.querySelector("[name=scenario]").value;
  const kb = a.topics.map((i) => config().live.kb[i]).find((k) => k?.approved);
  const input = $("sampleText").value.trim();
  const handoff = "Staff review · " + a.handoff;
  const replies = [
    kb && x.tools.includes("Search knowledge") ? kb.a : handoff,
    x.tools.includes("Check availability")
      ? "Check availability → sample slot 16:00 · " +
        (x.tools.includes("Book appointment")
          ? "Await confirmation before booking"
          : "Booking disabled")
      : handoff,
    x.tools.includes("Transfer to staff")
      ? "Transfer failed → " + x.fallback
      : handoff,
    mode === "Voice"
      ? x.retries + " checks at " + x.wait + "s intervals → end call"
      : "Voice only",
    mode === "Voice" ? "Hang up without leaving a message" : "Voice only",
    "Do not contact · Cancel pending outreach · no send",
    x.tools.includes("Collect form")
      ? x.fields
          .map((t) => t + (x.required.includes(t) ? " *" : ""))
          .join(" · ")
      : "Form disabled",
    mode === "Voice"
      ? x.interrupt
        ? "Stop speaking and listen"
        : "Wait for turn"
      : "Voice only",
  ];
  $("labOutput").insertAdjacentHTML(
    "beforeend",
    '<div class="bubble">' +
      enc(
        agentIssue(a) ||
          [
            mode + " · " + a.language,
            resolveSample(x.greeting, a),
            input || scenario,
            /^(stop|unsubscribe|do not contact me)[.!]?$/i.test(input) ? replies[5] : replies[playCases.indexOf(scenario)],
          ].join("\n"),
      ) +
      "</div>",
  );
  $("sampleText").value = "";
  $("labOutput").lastElementChild.scrollIntoView({ block: "nearest" });
}

function reconcileLines(s, only) {
  for (const line of data.lines || []) {
    if (
      only !== undefined &&
      (line.main ? s.live.routes[0].agent : line.agent) !== only
    )
      continue;
    delete line.test;
    if (
      !line.main &&
      JSON.stringify(s.previous.agents[line.agent]) !==
        JSON.stringify(s.live.agents[line.agent])
    ) {
      line.active = false;
      line.result = "Published version changed · check assignment and retest.";
    } else line.result = "";
  }
}
function managedLines() {
  const s = config();
  return (data.lines ??= [
    {
      label: "Main · •• 2041",
      agent: s.live.routes[0].agent,
      main: true,
      active: true,
    },
  ]);
}
function lineBlock(line) {
  const s = config().live;
  const idx = line.main ? s.routes[0].agent : line.agent;
  if (!s.agents[idx]?.enabled)
    return line.main
      ? "Choose an enabled agent in Integrations."
      : "Choose an enabled agent above.";
  if (line.main && !s.routes[0].enabled)
    return "Connect the phone channel in Integrations.";
  if (clinic().incidents[0].error)
    return "Open Health to check the phone connection.";
  if (!data.voice) return "Voice is paused. Resume it before testing.";
  if (!(Number(data.cap) > voiceCost))
    return "Review the monthly voice budget in Settings.";
  return "";
}
function lineReady(line) {
  return !lineBlock(line);
}
function publicationWarning(draft) {
  const affected = (data.lines || []).filter(
    (l) =>
      !l.main &&
      l.active &&
      JSON.stringify(config().live.agents[l.agent]) !==
        JSON.stringify(draft.agents[l.agent]),
  );
  return affected.length
    ? '<p class="lineWarning">Publishing will pause ' +
        affected.map((l) => enc(l.label)).join(", ") +
        ". Open Phone numbers afterwards to test and reactivate. Rental continues.</p>"
    : "";
}
function numbersView() {
  const list = managedLines(),
    s = config().live;
  const available = [
    "Business · •• 7082",
    "Local · •• 5306",
    "Office · •• 9245",
  ].filter((n) => !list.some((l) => l.label === n));
  const rows = list
    .map((l, i) => {
      const agent = s.agents[l.main ? s.routes[0].agent : l.agent];
      const on = l.active && lineReady(l);
      const tested = lineReady(l) && l.test === lineStamp(l);
      return `<section class="lineCard" tabindex="-1"><div class="row"><b>${l.label}</b>${tag(on ? "Active" : l.active ? "Staff fallback" : tested ? "Ready to activate" : "Paused", !on)}</div><small>${enc(branch().name)} · ${enc(agent?.name || "No agent")} · ₹350/month</small>
 ${l.main ? "<p>Primary inbound route · publish changes in Integrations.</p>" + button("Edit primary route", "selectChannel(0)", "link") : `<label>Who answers calls?<select onchange="lineChange(${i},+this.value)">${s.agents.map((a, n) => (!a ? "" : `<option value="${n}" ${l.agent === n ? "selected" : ""} ${a.enabled ? "" : "disabled"}>${enc(a.name)}</option>`)).join("")}</select></label>`}
 ${l.active && !l.main ? "<small>Changing agents pauses calls until you test and activate again.</small>" : ""}
 ${!l.active ? "<small>Rental continues while paused. " + (tested ? "Test passed. Activate to start taking calls." : "Test who answers before activating.") + "</small>" : ""}
 <div class="relLinks">${button("Test inbound", "checkLine(" + i + ")", l.active || tested ? "link" : "primary")}${l.active ? button("Pause number", "toggleLine(" + i + ")") : tested ? button("Activate number", "toggleLine(" + i + ")", "primary") : ""}</div>
 ${!l.main && !l.active ? button("Release sample number", "releaseLine(" + i + ")", "link") : ""}
 <p role="status" id="lineTest${i}">${lineBlock(l) ? enc(lineBlock(l)) : l.result ? enc(l.result) : ""}</p></section>`;
    })
    .join("");
  return two(
    wrap(
      "Managed numbers",
      `<p>Vobiz · ${list.length} ${list.length === 1 ? "line" : "lines"} · ₹${350 * list.length}/month sample rental</p><small>Fictional inventory · no purchase or charge</small>${available.length && s.agents.some((a) => a?.enabled) ? button("Get a number", "$('orderLine').elements.line.focus()", "link orderShortcut") : ""}${rows}`,
    ),
    wrap(
      "Get a number",
      !s.agents.some((a) => a?.enabled)
        ? "Publish an enabled agent first. " +
            button("Open AI agents", "go('AI agents')")
        : available.length
          ? `<form id="orderLine" onsubmit="reserveLine(event)">
 <p>${enc(branch().name)} · Incoming calls and explicitly requested callbacks only.</p>
 ${choice("Available number", "line", available, available[0])}
 <label>Published agent<select name="target">${s.agents.map((a, i) => (!a ? "" : `<option value="${i}" ${a.enabled ? "" : "disabled"}>${enc(a.name)}</option>`)).join("")}</select></label>
 <p>Sample rental after adding this number · ₹${350 * (list.length + 1)}/month total, plus ₹2 per connected minute. The new number starts paused.</p>
 <label><input type="checkbox" required name="verified"> Simulate business verification</label>
 <label><input type="checkbox" required name="terms"> Review sample charges and assignment</label>
 ${submit("Simulate purchase")}</form>`
          : "All demo numbers assigned.",
    ),
  );
}
function reserveLine(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    label = f.get("line"),
    agent = Number(f.get("target"));
  if (
    !owner() ||
    !f.has("target") ||
    !config().live.agents[agent]?.enabled ||
    managedLines().some((l) => l.label === label)
  )
    return;
  if (
    !confirm(
      "Simulate adding " +
        label +
        " to " +
        branch().name +
        " for " +
        config().live.agents[agent].name +
        "? Adds ₹350/month plus usage in the demo. No real purchase.",
    )
  )
    return;
  managedLines().push({
    label,
    agent,
    active: false,
    result: "Verification simulated · test before activation",
  });
  save("Number added. Test the incoming route before activating.");
  focusLine(managedLines().length - 1);
}
function focusLine(i) {
  const card = document.querySelectorAll(".lineCard")[i];
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: "center" });
}
function lineChange(i, agent) {
  const l = managedLines()[i];
  if (!owner() || l.main) return;
  if (
    l.active &&
    !confirm(
      "Pause calls to " +
        l.label +
        " and switch to " +
        config().live.agents[agent].name +
        "? Test and activate again to resume.",
    )
  ) {
    document.querySelectorAll(".lineCard")[i].querySelector("select").value =
      l.agent;
    return;
  }
  l.agent = agent;
  l.active = false;
  delete l.test;
  l.result = "Assignment changed · retest required";
  save("New route paused until tested");
  focusLine(i);
}
function releaseLine(i) {
  const l = managedLines()[i];
  if (
    !owner() ||
    !l ||
    l.main ||
    l.active ||
    !confirm("Release " + l.label + " and remove its simulated rental?")
  )
    return;
  managedLines().splice(i, 1);
  save("Sample number released");
}
function lineStamp(l) {
  return JSON.stringify([
    l.main ? config().live.routes[0] : l.agent,
    config().live.agents[l.main ? config().live.routes[0].agent : l.agent],
  ]);
}
function checkLine(i) {
  const l = managedLines()[i],
    ok = lineReady(l);
  l.test = ok ? lineStamp(l) : null;
  l.result = ok
    ? "Test passed · " +
      config().live.agents[l.main ? config().live.routes[0].agent : l.agent]
        .name +
      " → " +
      branch().name
    : "Test blocked · " + lineBlock(l);
  const card = document.querySelectorAll(".lineCard")[i];
  const template = document.createElement("template");
  template.innerHTML = numbersView();
  card.replaceWith(template.content.querySelectorAll(".lineCard")[i]);
  focusLine(i);
}
function toggleLine(i) {
  const l = managedLines()[i];
  if (!l.active && (!lineReady(l) || l.test !== lineStamp(l))) {
    $("lineTest" + i).textContent = "Pass a fresh inbound test first.";
    return;
  }
  l.active = !l.active;
  delete l.test;
  l.result = l.active ? "Sample route active" : "Paused · test before resuming";
  save(l.result);
  focusLine(i);
}

function prepareCanvas() {
  const view = $("view");
  if ($("campaignForm")) {
    for (const btn of $("campaignForm").querySelectorAll("button[onclick]"))
      btn.type = "button";
    const approve = view.querySelector("[data-final-approve]");
    if (approve) approve.disabled = false;
  }
  if ($("agentDraft")) {
    for (const b of $("agentDraft").querySelectorAll("button[onclick]"))
      b.type = "button";
    $("studioMenu")
      .querySelector(".studioNav")
      .setAttribute("aria-pressed", "true");
    updateStudio();
  }
  const grid = view.querySelector(":scope > .grid");
  if (
    grid &&
    [
      "Customers",
      "Inbox",
      "Team",
      "Health",
      "Quality",
      "Phone numbers",
      "Campaigns",
      "Media library",
      "Settings",
      "Billing",
    ].includes(page) &&
    view.children.length === 1
  ) {
    grid.classList.add("paneGrid");
    for (const panel of grid.children) {
      panel.tabIndex = panel.tabIndex < 0 ? 0 : panel.tabIndex;
      const heading = panel.querySelector("h2");
      panel.setAttribute(
        "aria-label",
        heading?.textContent || "Customer context",
      );
    }
  }
  if ($("findCustomer")) {
    const directory = $("findCustomer").closest("article");
    const bar = document.createElement("div");
    bar.className = "directoryBar";
    directory.prepend(bar);
    bar.append(directory.querySelector("h2"), $("findCustomer"));
  }
  view.scrollTop = 0;
}
