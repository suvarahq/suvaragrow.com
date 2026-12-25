// Local simulation. Use fixed provider fixtures and never request credentials.
const setupPages = ["AI agents", "Knowledge", "Integrations"];
const channels = [
  {
    name: "Phone",
    hint: "Route incoming calls and explicitly requested callbacks.",
    fields: {
      Carrier: ["Vobiz"],
      Number: ["Main · •• 2041"],
      Route: ["All incoming calls", "After 3 rings"],
    },
  },
  {
    name: "WhatsApp",
    hint: "Select a sender and an approved message template.",
    fields: {
      Account: ["Business account", "Team sandbox"],
      Sender: ["Business · •• 2041", "Reception · •• 7082"],
      Template: [
        "enquiry_reply_v1",
        "visit_confirmation_v1",
        "appointment_en_v2",
      ],
    },
  },
  {
    name: "Meta Ads",
    hint: "Match instant form submissions to one enquiry using the lead ID.",
    fields: {
      Page: ["Business account", "Team sandbox"],
      Form: ["Local enquiries", "Evening visits"],
      "Phone field": ["phone_number", "mobile"],
      "Permission field": ["whatsapp_opt_in", "Not collected"],
    },
  },
  {
    name: "Website",
    hint: "Choose the source and map fields. Only fictional submissions are used.",
    fields: {
      Site: ["business.example", "appointments.example"],
      Intake: ["Embedded form", "Form webhook"],
      "Phone field": ["mobile", "contact_phone"],
      "Permission field": ["contact_allowed", "Not collected"],
    },
  },
];
let selectedAgent = 0,
  selectedRoute = 0,
  preview = null;
function defaults() {
  const retail = business().type === "Retail";
  return {
    agents: [
      "Front desk",
      retail ? "Sales assistant" : "Booking assistant",
    ].map((name, i) => ({
      name,
      role: i
        ? retail
          ? "Sales enquiries"
          : "Schedule visits"
        : "Answer questions",
      language: langs.includes(data.lang) ? data.lang : "Bengali",
      voice: i ? "Voice B" : "Voice A",
      pace: "Normal",
      handoff: "Team",
      enabled: true,
      notes: retail
        ? "Ask for the item and quantity. Staff verify stock and confirm orders."
        : "Ask for a preferred time before offering a slot.",
      topics: [0, 1],
    })),
    kb: [
      {
        q: retail ? "How do I request an order?" : "What should I bring?",
        a: retail
          ? "Send the item and quantity. Our team will verify availability."
          : "Please bring your booking confirmation.",
        approved: true,
      },
      {
        q: "Where are you located?",
        a: "We are on the first floor of the sample building.",
        approved: true,
      },
    ],
    routes: channels.map((c, i) => ({
      agent: i > 1 ? 1 : 0,
      fields: Object.values(c.fields).map((a) => a[0]),
      enabled: true,
      permission: true,
    })),
  };
}
function config() {
  if (!data.setup) {
    let live = defaults();
    data.setup = { live, draft: structuredClone(live) };
  }
  for (const version of [
    data.setup.live,
    data.setup.draft,
    data.setup.previous,
  ]) {
    if (version) {
      version.routes[0].fields[0] = "Vobiz";
      version.routes[0].fields[1] = "Main · •• 2041";
    }
  }
  return data.setup;
}
const enc = (x) => escapeText(x).replaceAll('"', "&quot;");
const field = (label, id, value) =>
  "<label>" +
  label +
  '<input type="text" name="' +
  id +
  '" maxlength="140" required pattern=".*[^ ].*" value="' +
  enc(value) +
  '"></label>';
const pick = (label, id, values, value) =>
  "<label>" +
  label +
  ' <select name="' +
  id +
  '">' +
  values
    .map(
      (x, i) =>
        '<option value="' +
        i +
        '" ' +
        (x === value ? "selected" : "") +
        ">" +
        enc(x) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const tick = (label, id, value) =>
  '<label><input type="checkbox" name="' +
  id +
  '" ' +
  (value ? "checked" : "") +
  "> " +
  enc(label) +
  "</label>";
const submit = (text) => '<button class="primary">' + text + "</button>";
const langs = ["Bengali", "Hindi", "English"],
  voices = ["Voice A", "Voice B"],
  speeds = ["Slow", "Normal", "Fast"],
  roles = ["Answer questions", "Schedule visits", "Sales enquiries"],
  handoffs = ["Team", "Shift lead", "Reception"];
function selectAgent(i) {
  if (!mayLeave()) return;
  editing = false;
  selectedAgent = i;
  agentPage = "edit";
  guided = false;
  preview = null;
  render();
  studioSection(0);
}
function selectChannel(i) {
  if (!mayLeave()) return;
  editing = false;
  selectedRoute = i;
  go("Integrations");
  focusEditor();
}
function sharedDraft() {
  const s = config();
  return { ...s.draft, agents: s.live.agents };
}
function setupView() {
  if (page === "AI agents") return agentHome();
  const { live } = config(),
    d = sharedDraft(),
    r = d.routes[selectedRoute],
    c = channels[selectedRoute];
  const dirty = JSON.stringify(live) !== JSON.stringify(d);
  let body =
    '<div class="row">' +
    tag(dirty ? "Unpublished changes" : "Current sample configuration", dirty) +
    "<small>Owner sandbox · Fictional content only · No provider access</small></div>";
  body +=
    '<section class="row"><small>1 · Save edits　 2 · Test routing　 3 · Review and publish</small>' +
    button("Jump to test", "$('testTitle').focus()", "link") +
    "</section>";
  if (live && config().previous)
    body += button("Restore previous publication", "restorePrevious()", "link");
  if (page === "Knowledge") {
    body +=
      '<div class="grid">' +
      wrap(
        "Business answers",
        d.kb
          .map(
            (k, i) =>
              '<details class="item"><summary>' +
              enc(k.q) +
              " " +
              tag(k.approved ? "Approved" : "Needs review", !k.approved) +
              '</summary><form onsubmit="writeAnswer(event,' +
              i +
              ')">' +
              field("Question", "q", k.q) +
              field("Approved wording", "a", k.a) +
              submit("Save revision") +
              "</form>" +
              button(
                k.approved ? "Withdraw approval" : "Approve answer",
                "approve(" + i + ")",
              ) +
              "</details>",
          )
          .join(""),
      ) +
      wrap(
        "Add an answer",
        '<p>Save a draft, review the wording, then approve it. Assign the answer under AI agents.</p><form onsubmit="writeAnswer(event,-1)">' +
          field("Question", "q", "") +
          field("Answer", "a", "") +
          submit("Add draft") +
          "</form><section><small>Editing an answer resets its approval. Keep personal and sensitive details out of the knowledge base.</small></section>",
      ) +
      "</div>";
  }
  if (page === "Integrations") {
    const list = channels
      .map((x, i) =>
        item(
          "<b>" +
            x.name +
            "</b><br><small>" +
            enc(d.agents[d.routes[i].agent].name) +
            "</small><br>" +
            tag(
              d.routes[i].enabled ? "Connected in sample" : "Disconnected",
              !d.routes[i].enabled,
            ),
          button(
            i === selectedRoute ? "Selected" : "Configure",
            "selectChannel(" + i + ")",
            i === selectedRoute ? "primary" : "",
          ),
        ),
      )
      .join("");
    body +=
      '<div class="grid">' +
      wrap("Channel routing", list) +
      wrap(
        c.name + " setup",
        "<p>" +
          c.hint +
          (selectedRoute === 0
            ? button("Manage numbers", "go(\'Phone numbers\')", "link")
            : "") +
          '</p><form onsubmit="routeDraft(event)">' +
          Object.entries(c.fields)
            .map(([label, opts], i) =>
              opts.length === 1
                ? item(label, tag(enc(opts[0])))
                : pick(label, "f" + i, opts, r.fields[i]),
            )
            .join("") +
          '<label>Assigned agent<select name="agent">' +
          d.agents
            .map((a, n) =>
              a
                ? '<option value="' +
                  n +
                  '" ' +
                  (r.agent === n ? "selected" : "") +
                  ">" +
                  enc(a.name) +
                  "</option>"
                : "",
            )
            .join("") +
          "</select></label>" +
          tick("Connect in sandbox", "enabled", r.enabled) +
          submit("Save routing draft") +
          "</form><section><small>Use test accounts here. Permissions, number ownership and webhook verification require a live provider.</small></section>",
      ) +
      "</div>";
  }
  const test =
    '<section id="testTitle" tabindex="-1" class="testPanel">' +
    wrap(
      "Test before publishing",
      '<form onsubmit="testRoute(event)"><div class="row">' +
        pick(
          "Source",
          "source",
          channels.map((x) => x.name),
          c.name,
        ) +
        pick(
          "Sample enquiry",
          "question",
          [
            ...d.kb.map((k) => k.q),
            "Request an appointment",
            "Ask for specialist advice",
            "Request a quote",
          ],
          "",
        ) +
        tick("WhatsApp permission supplied", "consent", true) +
        submit("Run test") +
        '</div></form><div id="trace" role="status"></div><div class="row">' +
        button("Publish sample configuration", "publishSetup()", "primary") +
        button("Discard saved drafts", "discardSetup()") +
        "</div><small>Publishes shared answers and integration settings only. Agent drafts stay private.</small>",
    ) +
    "</section>";
  return body + test;
}
function draftSaved(msg) {
  preview = null;
  save(
    msg +
      (page === "AI agents"
        ? " · Draft saved"
        : " · Test the saved draft below."),
  );
  window.scrollTo(0, 0);
}
function newAgent(kit) {
  const s = config();
  selectedAgent = s.draft.agents.length;
  const a = {
    ...structuredClone(defaults().agents[0]),
    name: uniqueName(starterKits[kit]?.[0] || "New agent"),
    topics: s.live.kb.flatMap((k, i) => (k.approved ? [i] : [])),
  };
  if (kit === undefined) a.notes = "";
  s.draft.agents.push(a);
  agentPage = "edit";
  guided = true;
  if (kit !== undefined) applyKit(kit, true);
  else {
    draftSaved("New agent");
    studioSection(0);
  }
}
function listen(form) {
  const f = new FormData(form),
    i = Number(f.get("language")),
    s = window.speechSynthesis;
  const greeting = f.get("greeting")
    ? resolveSample(f.get("greeting"), config().draft.agents[selectedAgent])
    : [
        "নমস্কার, কীভাবে সাহায্য করতে পারি?",
        "नमस्ते, मैं कैसे मदद कर सकती हूँ?",
        "Welcome to " + business().name + ". How can I help?",
      ][i];
  ($("studioLab")?.open ? $("playAudio") : $("audio")).textContent = greeting;
  const v = s
    ?.getVoices()
    .filter((x) => x.lang.startsWith(["bn", "hi", "en"][i]));
  if (!v?.length) {
    ($("studioLab")?.open ? $("playAudio") : $("audio")).textContent +=
      " · No matching browser voice installed.";
    return;
  }
  s.cancel();
  const u = new SpeechSynthesisUtterance(greeting);
  u.voice = v[f.get("voice")] || v[0];
  u.pitch = f.get("voice") === "1" ? 0.85 : 1.1;
  u.rate = [0.8, 1, 1.2][f.get("pace")];
  s.speak(u);
}
function writeAnswer(e, i) {
  e.preventDefault();
  const f = new FormData(e.target),
    kb = config().draft.kb;
  kb[i < 0 ? kb.length : i] = { q: f.get("q"), a: f.get("a"), approved: false };
  draftSaved("Saved for review");
}
function approve(i) {
  if (!mayLeave()) return;
  let k = config().draft.kb[i];
  k.approved = !k.approved;
  draftSaved("Review status updated");
}
function routeDraft(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  config().draft.routes[selectedRoute] = {
    enabled: f.has("enabled"),
    agent: Number(f.get("agent")),
    fields: Object.values(channels[selectedRoute].fields).map((opts, i) =>
      opts.length === 1 ? opts[0] : opts[f.get("f" + i)],
    ),
  };
  draftSaved("Routing saved");
}
function testRoute(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    i = Number(f.get("source")),
    j = Number(f.get("question")),
    d = sharedDraft(),
    r = d.routes[i],
    a = d.agents[r.agent],
    k = d.kb[j];
  const blocked = routeBlock(d, i, f.has("consent"));
  const reason =
    blocked ||
    (!a.enabled
      ? "Agent paused"
      : j === d.kb.length + 1
        ? "Specialist request"
        : k &&
            (!k.approved ||
              !a.topics.includes(j) ||
              !agentSettings(a).tools.includes("Search knowledge"))
          ? "No approved answer assigned"
          : "");
  const quote = j === d.kb.length + 2;
  const answer = reason
    ? "No automated reply. " + reason + " → " + a.handoff
    : k
      ? k.a
      : quote
        ? a.role === "Sales enquiries"
          ? "Which item or service and quantity do you need? Our team will confirm the quote."
          : "Our sales team will help with your quote."
        : a.role === "Schedule visits"
          ? "Which day and time would work for your visit?"
          : "I can help with business information. Our team will handle scheduling.";
  const source = channels[i].name,
    question = e.target.elements.question.selectedOptions[0].text;
  const path = [
    source,
    ...r.fields.slice(0, 2),
    ...(i > 1 ? ["WhatsApp"] : []),
    ...(blocked
      ? []
      : [a.name, a.language, ...(i === 0 ? [a.voice, a.pace] : [])]),
  ];
  preview = {
    source,
    question,
    answer,
    path: path.join(" → "),
    handoff:
      reason ||
      (!k &&
        (quote ? a.role !== "Sales enquiries" : a.role !== "Schedule visits"))
        ? a.handoff
        : "",
    fingerprint: JSON.stringify(d),
  };
  $("trace").innerHTML =
    '<div class="bubble"><b>' +
    enc(preview.path) +
    "</b><p>" +
    enc(question) +
    "</p><p>" +
    enc(answer) +
    "</p><small>Scripted test · English transcript · No external action</small></div>" +
    checkRoutes(d);
}
function publishSetup() {
  const s = config();
  const issue = studioIssue({
    ...sharedDraft(),
    agents: s.live.agents.filter(Boolean),
  });
  if (issue) {
    $("trace").textContent = issue;
    return;
  }
  if (
    editing ||
    !preview ||
    preview.fingerprint !== JSON.stringify(sharedDraft())
  ) {
    $("trace").textContent = "Run a test against the saved draft first.";
    return;
  }
  if (!$("reviewed")?.checked) {
    $("reviewed")?.focus();
    $("reviewHint").textContent =
      "Review all four channel checks and confirm before publishing.";
    return;
  }
  s.version = (s.version || 1) + 1;
  s.previous = s.live;
  s.live = structuredClone(sharedDraft());
  reconcileLines(s);
  s.last = { ...preview };
  delete s.last.fingerprint;
  preview = null;
  save("Published in this browser. Open Today to review the test result.");
  window.scrollTo(0, 0);
}
function discardSetup() {
  if (
    !confirm("Discard unpublished answers and routing? Agent drafts are kept.")
  )
    return;
  config().draft = {
    ...structuredClone(config().live),
    agents: config().draft.agents,
  };
  selectedAgent = 0;
  selectedRoute = 0;
  preview = null;
  save("Drafts restored from the published configuration.");
}
function activeRoutes() {
  const s = config();
  return (
    "<section>" +
    wrap(
      "Published routing",
      channels
        .map((c, i) => {
          const r = s.live.routes[i],
            a = s.live.agents[r.agent];
          const on = !routeBlock(s.live, i);
          return item(
            c.name +
              (on ? "" : "<br><small>" + routeBlock(s.live, i) + "</small>"),
            tag(
              !r.enabled ? "Disconnected" : on ? enc(a.name) : "Staff only",
              !on,
            ),
          );
        })
        .join("") +
        (s.last
          ? '<div class="bubble"><small>Last sandbox test · excluded from reports</small><br>' +
            enc(s.last.path) +
            "<br>" +
            enc(s.last.answer) +
            "</div>"
          : ""),
    ) +
    "</section>"
  );
}
// A changed test case must not retain the previous preview.
$("view").addEventListener("input", (e) => {
  if (page === "AI agents" && !e.target.closest("#testTitle")) {
    editing = false;
    if (e.target.closest("#agentDraft") && e.target.id !== "insertToken")
      storeAgent();
    return;
  }
  if (!setupPages.includes(page) || e.target.id === "reviewed") return;
  preview = null;
  if (e.target.form?.elements.namedItem("source")) {
    $("trace").textContent = "";
    updateConsent();
  } else {
    $("trace").textContent = "Save the edited form before testing.";
    $("view")
      .querySelector("[name=source]")
      .form.querySelector("button").disabled = true;
  }
});
function routeBlock(d, i, permission = true) {
  const r = d.routes[i];
  if (!r.enabled) return "Source disconnected";
  if (clinic().incidents[i].error) return faults[i];
  if (i > 1 && clinic().incidents[1].error)
    return "WhatsApp delivery unavailable";
  if (i === 0 && data.lines?.[0]?.active === false)
    return "Primary number paused";
  if (i === 0 && (!data.voice || Number(data.cap) <= voiceCost))
    return "Voice paused or budget reached";
  if (i !== 0 && (!data.chat || !d.routes[1].enabled))
    return "WhatsApp unavailable";
  if (i > 1 && (!permission || r.fields.includes("Not collected")))
    return "No WhatsApp permission";
  if (!d.agents[r.agent].enabled) return "Agent paused";
  return "";
}
function effectiveStatus() {
  const { live, draft } = config(),
    phone = !routeBlock(live, 0),
    chat = !routeBlock(live, 1);
  const states = [phone, chat, phone && data.callback, chat && data.reminders];
  const dirty = JSON.stringify(live) !== JSON.stringify(draft);
  return (
    '<div class="statusStrip">' +
    states
      .map((on, i) =>
        tag(
          ["Voice", "WhatsApp", "Callbacks", "Reminders"][i] +
            (on ? " on" : " paused"),
          !on,
        ),
      )
      .join("") +
    (owner()
      ? button(
          dirty ? "Review draft" : "Manage channels",
          "go('Integrations')",
          "link",
        )
      : "") +
    "</div>"
  );
}
function checkRoutes(d) {
  const checks = channels
    .map((c, i) => {
      const r = d.routes[i],
        a = d.agents[r.agent],
        block = routeBlock(d, i);
      const approved = a.topics.filter((n) => d.kb[n]?.approved).length;
      const detail = block
        ? block + " · " + (r.enabled ? "staff only" : "no intake")
        : enc(a.name) + " · " + approved + " approved answers";
      return item(c.name, tag(detail, !!block || !approved));
    })
    .join("");
  return (
    "<h3>Who answers each channel?</h3><small>These checks assume permission on mapped forms. The conversation above uses your selected test case.</small>" +
    checks +
    publicationWarning(d) +
    '<label><input type="checkbox" id="reviewed"> I reviewed all four channels, including any staff-only or disconnected channels.</label><p role="status" id="reviewHint"></p>'
  );
}
function focusEditor() {
  if (page === "AI agents") {
    studioSection(0);
    return;
  }
  const form = document.querySelector("#view .grid form");
  if (form) {
    form.setAttribute("tabindex", "-1");
    form.focus();
    form.scrollIntoView({ block: "start" });
  }
}
function updateConsent() {
  const source = document.querySelector("[name=source]");
  if (source)
    document.querySelector("[name=consent]").parentElement.hidden =
      Number(source.value) < 2;
}
function restorePrevious() {
  const s = config();
  if (
    !confirm(
      "Restore previous answers and routing? Agent versions and drafts are kept.",
    )
  )
    return;
  const prev = s.previous;
  s.version = (s.version || 1) + 1;
  s.previous = s.live;
  s.live = { ...prev, agents: s.live.agents };
  reconcileLines(s);
  s.draft = { ...structuredClone(s.live), agents: s.draft.agents };
  delete s.last;
  selectedAgent = selectedRoute = 0;
  preview = null;
  save("Restored previous publication and routing.");
}
