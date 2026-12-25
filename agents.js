// The directory and editor share the workspace shell. Drafts are scoped to a location.
let agentPage = "list",
  agentFilter = "All",
  guided = false;
const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
function claims(i = selectedAgent) {
  return config().claims?.[i] || [];
}
function changedAgent(i) {
  const s = config();
  return differs(s.live.agents[i], s.draft.agents[i]) || claims(i).length > 0;
}
function agentHome() {
  const s = config();
  if (agentPage === "create")
    return `<article class="kitPage">${button("← AI agents", "go('AI agents')", "link")}<h2>What should your agent do?</h2><p>Choose a starting point. You can change everything before publishing.</p><div class="kitGrid">${starterKits.map(([name, , notes], i) => button("<strong>" + name + "</strong><small>" + enc(notes) + "</small>", "newAgent(" + i + ")")).join("")}</div>${button("Start from scratch", "newAgent()", "link")}</article>`;
  if (agentPage === "edit") return studioView();
  const rows = s.draft.agents.map((a, i) => {
    const live = s.live.agents[i],
      dirty = changedAgent(i);
    const status = live?.enabled ? "Enabled" : live ? "Paused" : "Draft";
    const links = channels
      .filter(
        (c, n) => s.live.routes[n].agent === i && s.live.routes[n].enabled,
      )
      .map((c) => c.name);
    for (const line of data.lines || [])
      if (!line.main && line.agent === i && line.active) links.push(line.label);
    return {
      status,
      dirty,
      html: `<div class="agentRow"><button class="agentOpen" onclick="selectAgent(${i})"><span class="agentIcon">${enc((a.name || "?").slice(0, 1))}</span><span><strong>${enc(a.name || "Untitled agent")}</strong><small>${enc(a.role)} · ${enc(a.language)}</small><small>${enc(links.join(" · ") || "No connected channels")}</small></span></button><div>${tag(status, status !== "Enabled")}${dirty && live ? "<small>Draft changes</small>" : ""}</div><details><summary aria-label="Actions for ${enc(a.name)}">•••</summary><div>${button("Test agent", "selectAgent(" + i + "); openAgentDrawer('play')")}${button("Duplicate", "copyAgent(" + i + ")") + button(a.enabled ? "Pause in draft" : "Enable in draft", "toggleAgentDraft(" + i + ")")}${button("Review publishing", "selectAgent(" + i + "); openAgentDrawer('publish')")}</div></details></div>`,
    };
  });
  const match = (row, k) =>
    k === "All" || (k === "Drafts" ? row.dirty : row.status === k);
  return `<article class="agentHome"><div class="studioTop"><h2>${rows.length} agents · ${enc(branch().name)}</h2>${button("Create agent", "agentPage='create';render();window.scrollTo(0,0)", "primary")}</div><div class="agentTabs">${["All", "Enabled", "Drafts", "Paused"].map((k) => button(k + " " + rows.filter((r) => match(r, k)).length, "agentFilter='" + k + "';render()", agentFilter === k ? "primary" : "")).join("")}</div>${
    rows
      .filter((r) => match(r, agentFilter))
      .map((r) => r.html)
      .join("") || "<p>No agents in this view.</p>"
  }</article>`;
}
function uniqueName(base) {
  let name = base,
    n = 2;
  while (
    config().draft.agents.some(
      (a) => a.name.toLowerCase() === name.toLowerCase(),
    )
  )
    name = base + " " + n++;
  return name;
}
function copyAgent(i) {
  const a = structuredClone(config().draft.agents[i]);
  a.name = uniqueName(a.name + " copy");
  a.enabled = false;
  selectedAgent = config().draft.agents.push(a) - 1;
  agentPage = "edit";
  guided = false;
  draftSaved("Copied without channel assignments");
  studioSection(0);
}
function agentChannels() {
  const s = config();
  return channels
    .map((c, i) => {
      const r = s.live.routes[i],
        assigned = r.agent === selectedAgent;
      return item(
        c.name +
          "<br><small>" +
          enc(s.live.agents[r.agent].name) +
          (r.enabled ? "" : " · disconnected") +
          "</small>",
        assigned
          ? tag("Assigned")
          : button(
              claims().includes(i) ? "Undo assignment" : "Assign",
              "assignStudioRoute(" + i + ")",
            ),
      );
    })
    .join("");
}
function agentCandidate() {
  const s = config(),
    d = structuredClone(s.live);
  while (d.agents.length <= selectedAgent) d.agents.push(null);
  d.agents[selectedAgent] = structuredClone(s.draft.agents[selectedAgent]);
  for (const i of claims()) d.routes[i].agent = selectedAgent;
  return d;
}
function agentProblem(d) {
  const a = d.agents[selectedAgent];
  return (
    agentIssue(a) ||
    (a.topics.some((i) => !d.kb[i]?.approved)
      ? "Select only published answers under Knowledge access."
      : "") ||
    (d.agents.some(
      (b) =>
        b &&
        b !== a &&
        b.name.trim().toLowerCase() === a.name.trim().toLowerCase(),
    )
      ? "Choose a name different from other published agents."
      : "") ||
    studioIssue({ ...d, agents: [a] })
  );
}
function agentHistory() {
  const s = config(),
    version =
      s.agentVersions?.[selectedAgent] ||
      (s.live.agents[selectedAgent] ? 1 : 0);
  return `<h3>${version ? "Published version " + version : "Unpublished agent"}</h3><p>Only this agent’s settings will be restored to the draft. Review channels before publishing.</p>${s.previousAgents?.[selectedAgent] ? button("Load previous version", "loadAgent(true)") : ""}${version ? button("Discard agent changes", "loadAgent(false)") : ""}`;
}
function loadAgent(previous) {
  const s = config();
  if (
    !confirm(
      "Replace this agent’s draft and clear pending channel assignments?",
    )
  )
    return;
  s.draft.agents[selectedAgent] = structuredClone(
    (previous ? s.previousAgents : s.live.agents)[selectedAgent],
  );
  if (s.claims) delete s.claims[selectedAgent];
  draftSaved("Draft restored");
  studioSection(0);
}
function openAgentDrawer(mode) {
  const play = mode === "play",
    dialog = $(play ? "studioLab" : "agentPublish");
  const a = config().draft.agents[selectedAgent];
  dialog.querySelector("h2").textContent =
    (play ? "Test " : "Publish ") + (a.name || "untitled agent");
  if (!play) reviewAgent();
  dialog.showModal();
  dialog.scrollTop = 0;
  if (play) dialog.onclose = () => window.speechSynthesis?.cancel();
}
function reviewAgent() {
  const s = config(),
    d = agentCandidate(),
    a = d.agents[selectedAgent],
    old = s.live.agents[selectedAgent];
  const groups = [
    ["Name and role", "name", "role", "enabled"],
    ["Instructions", "notes", "prompt", "greeting"],
    [
      "Voice and languages",
      "language",
      "voice",
      "pace",
      "allowed",
      "mixed",
      "follow",
      "interrupt",
      "timing",
      "wait",
      "limit",
      "retries",
    ],
    ["Knowledge", "topics"],
    ["Actions and forms", "tools", "fields", "required"],
    ["Handoff", "handoff", "after", "fallback"],
  ];
  const changes = groups
    .filter(
      ([, ...keys]) =>
        !old ||
        keys.some((k) =>
          differs(a[k] ?? agentSettings(a)[k], old[k] ?? agentSettings(old)[k]),
        ),
    )
    .map((g) => g[0]);
  if (claims().length) changes.push("Channel assignments");
  const routes = d.routes
    .map((r, i) =>
      r.agent !== selectedAgent
        ? ""
        : item(
            channels[i].name +
              (claims().includes(i)
                ? " · replaces " +
                  enc(s.live.agents[s.live.routes[i].agent].name)
                : ""),
            tag(routeBlock(d, i) || "Ready", !!routeBlock(d, i)),
          ),
    )
    .join("");
  const lines = (data.lines || [])
    .filter((l) => !l.main && l.agent === selectedAgent)
    .map((l) => item(enc(l.label), tag(l.active ? "Active" : "Paused")))
    .join("");
  const issue = agentProblem(d);
  $("agentReview").innerHTML =
    `<small>${enc(branch().name)} · Simulation only</small><h3>Changes</h3><p>${changes.join(" · ") || "No pending changes"}</p><p>${a.enabled ? "Enabled" : "Paused · staff will handle enquiries"} · ${enc(a.language)} · ${enc(a.handoff)}</p><h3>Where this agent answers</h3>${routes || lines ? "" : "<p>No channels assigned. Connect one later.</p>"}${routes}${lines}${publicationWarning(d)}<p>Other agent drafts, shared answers and integration settings stay unchanged.</p>${issue ? '<p class="lineWarning">' + enc(issue) + "</p>" : changedAgent(selectedAgent) ? button("Run test", "testAgentRelease()") : ""}<div id="releaseResult" role="status"></div>`;
}
function testAgentRelease() {
  const d = agentCandidate(),
    a = d.agents[selectedAgent];
  if (agentProblem(d)) return reviewAgent();
  preview = { agent: selectedAgent, fingerprint: JSON.stringify(d) };
  const kb = a.topics.map((i) => d.kb[i]).find((k) => k?.approved);
  $("releaseResult").innerHTML =
    `<div class="bubble"><b>Sample enquiry · ${enc(a.name)}</b><p>${enc(resolveSample(agentSettings(a).greeting, a))}</p>${a.enabled && kb && agentSettings(a).tools.includes("Search knowledge") ? enc(kb.q) + "<br>" + enc(kb.a) : "Hand over to " + enc(a.handoff)}</div><label><input type="checkbox" id="reviewed"> I reviewed this test and the channel changes</label>${button("Publish agent", "publishAgent()", "primary")}<p id="reviewHint"></p>`;
}
function publishAgent() {
  const s = config(),
    d = agentCandidate(),
    i = selectedAgent;
  if (
    !owner() ||
    agentProblem(d) ||
    preview?.agent !== i ||
    preview.fingerprint !== JSON.stringify(d)
  )
    return reviewAgent();
  if (!$("reviewed")?.checked) {
    $("reviewHint").textContent = "Confirm your review before publishing.";
    return;
  }
  const old = s.live;
  (s.previousAgents ??= {})[i] = old.agents[i] || null;
  (s.agentVersions ??= {})[i] =
    (s.agentVersions[i] || (old.agents[i] ? 1 : 0)) + 1;
  for (const n of claims()) {
    if (s.draft.routes[n].agent === old.routes[n].agent)
      s.draft.routes[n].agent = i;
    if (s.previous) s.previous.routes[n].agent = i;
  }
  if (s.claims) delete s.claims[i];
  s.live = d;
  s.version = (s.version || 1) + 1;
  reconcileLines({ previous: old, live: d }, i);
  preview = null;
  guided = false;
  const paused = (data.lines || []).some(
    (l) =>
      !l.main &&
      l.agent === i &&
      l.result?.startsWith("Published version changed"),
  );
  $("agentPublish").close();
  save(
    d.agents[i].name +
      " published in this browser." +
      (paused
        ? " Open Phone numbers to test and reactivate paused lines."
        : ""),
  );
}

function toggleAgentDraft(i) {
  const a = config().draft.agents[i];
  a.enabled = !a.enabled;
  selectAgent(i);
  draftSaved("Review and publish to apply the change");
  openAgentDrawer("publish");
}
