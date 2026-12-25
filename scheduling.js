// A business owns its catalogue and provider identities. A location owns physical assets.
const plan = () => business().scheduling;
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const stamp = (n) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
function initScheduling() {
  const b = business(),
    dental = b.type === "Dental clinic";
  b.scheduling ??= {
    services: [
      {
        name: dental ? "Dental consultation" : "Consultation",
        duration: 30,
        buffer: 0,
        price: 600,
        kind: "Room",
        enabled: true,
      },
      {
        name: dental ? "Orthodontics" : "Specialist session",
        duration: 60,
        buffer: 15,
        price: 1800,
        kind: "Equipment",
        enabled: true,
      },
    ],
    providers: [
      {
        name: dental ? "Dr Sen" : "Samira",
        skills: [0, 1],
        sites: [],
        start: "10:00",
        end: "18:00",
        leave: -1,
      },
    ],
    resources: [],
    local: [],
  };
  const s = plan();
  b.locations.forEach((l, i) => {
    if (s.local[i] === undefined) {
      if (!l.record.fresh) s.providers[0].sites.push(i);
      s.local[i] =
        s.providers.push({
          name:
            (dental ? "Dr " : "") +
            ["Roy", "Basu", "Das"][i % 3] +
            " · " +
            l.name,
          sites: [i],
          skills: [0],
          start: "09:00",
          end: "19:00",
          leave: -1,
        }) - 1;
      for (const kind of ["Room", "Equipment"])
        s.resources.push({
          name:
            kind === "Room" ? "Room 1" : dental ? "Dental chair" : "Studio kit",
          kind,
          site: i,
          enabled: true,
        });
    }
    for (const p of l.record.people)
      if (p.time && !p.booking)
        p.booking = {
          site: i,
          provider: s.local[i],
          asset: s.resources.findIndex(
            (r) => r.site === i && r.kind === "Room",
          ),
          service: 0,
          duration: 30,
          buffer: 0,
          price: 600,
        };
  });
}
function reservations(day) {
  return business().locations.flatMap((l, origin) =>
    l.record.people
      .filter((p) => p.time && (p.day || 0) === day)
      .map((p) => ({ p, origin, ...p.booking })),
  );
}
function siteDay(day) {
  return reservations(day).filter((x) => x.site === locationIndex);
}
function slotsFor(
  day,
  service = 0,
  site = locationIndex,
  preferred = -1,
  exclude = null,
) {
  const s = plan(),
    v = s.services[service],
    out = [],
    busy = reservations(day).concat(frontDesk?heldSlots(day):[]);
  if (!v?.enabled) return out;
  business().locations.forEach(({ record: l }, i) => {
    if (site !== -1 && site !== i) return;
    s.providers.forEach((a, j) => {
      if (
        (preferred !== -1 && preferred !== j) ||
        a.leave === day ||
        !a.skills.includes(service) ||
        !a.sites.includes(i)
      )
        return;
      const first = Math.max(minutes(l.open), minutes(a.start), day ? 0 : 870);
      const end = Math.min(minutes(l.close), minutes(a.end));
      for (
        let t = Math.ceil(first / 15) * 15;
        t + v.duration + v.buffer <= end;
        t += 15
      ) {
        const clashes = busy.filter(
          (x) =>
            x.p !== exclude && (!frontDesk || x.p.hold !== exclude) &&
            minutes(x.p.time) < t + v.duration + v.buffer &&
            minutes(x.p.time) + x.duration + x.buffer > t,
        );
        if (clashes.some((x) => x.provider === j)) continue;
        const asset =
          v.kind === "None"
            ? -1
            : s.resources.findIndex(
                (r, k) =>
                  r.site === i &&
                  r.enabled &&
                  r.kind === v.kind &&
                  !clashes.some((x) => x.asset === k),
              );
        if (asset === -1 && v.kind !== "None") continue;
        out.push({
          day,
          time: stamp(t),
          service,
          provider: j,
          site: i,
          asset,
          duration: v.duration,
          buffer: v.buffer,
          price: v.price,
        });
      }
    });
  });
  return out.sort(
    (a, b) =>
      a.time.localeCompare(b.time) ||
      a.site - b.site ||
      a.provider - b.provider,
  );
}
function bookingText(x) {
  if (x.description) return x.description;
  const s = plan();
  return [
    s.services[x.service].name,
    business().locations[x.site].name,
    s.providers[x.provider].name,
    s.resources[x.asset]?.name,
    x.duration + " min",
    money(x.price),
  ]
    .filter(Boolean)
    .join(" · ");
}
function menu(id, label, options, val, change = "") {
  return (
    "<label>" +
    label +
    ' <select id="' +
    id +
    '" onchange="' +
    change +
    '">' +
    options
      .map(
        ([i, t]) =>
          '<option value="' +
          i +
          '" ' +
          (i === val ? "selected" : "") +
          ">" +
          enc(t) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
const entries = (rows) => rows.map((r, i) => [i, r.name]);
function scheduleEditor(p) {
  const x = p.time ? p.booking : null,
    s = plan();
  return (
    '<section class="scheduler">' +
    (x
      ? "<p>Current booking · " + enc(when(p) + " · " + bookingText(x)) + "</p>"
      : "") +
    '<h3>Find a time</h3><small>AI scheduling preview · English transcript</small><label>Customer request<input type="text" id="intent" value="' +
    enc(s.services[x?.service ?? p.requestedService ?? 0]?.name||"") +
    '"></label>' +
    button("Suggest service", "suggestService()") +
    '<p id="reason" role="status"></p>' +
    menu(
      "svc",
      "Service",
      entries(s.services),
      x?.service ?? p.requestedService ?? 0,
      "refreshSlots()",
    ) +
    menu(
      "site",
      "Location",
      [[-1, "Any location"], ...entries(business().locations)],
      x?.site ?? locationIndex,
      "refreshSlots()",
    ) +
    menu(
      "preferred",
      "Provider",
      [[-1, "First available"], ...entries(s.providers)],
      x?.provider ?? -1,
      "refreshSlots()",
    ) +
    menu(
      "visitDay",
      "Visit day",
      week.map((d) => [d, d]),
      week[x ? p.day : calendarDay],
      "refreshSlots()",
    ) +
    '<div id="slots" aria-live="polite"></div></section>'
  );
}
function suggestService() {
  const q = $("intent").value.toLowerCase();
  const matches = entries(plan().services).filter(
    ([i, n]) => plan().services[i].enabled && q.includes(n.toLowerCase()),
  );
  if (matches.length !== 1) {
    $("reason").textContent =
      "Please clarify the service or ask staff. Choose manually below.";
    $("slots").innerHTML = "";
    return;
  }
  const provider = plan().providers.findIndex((x) =>
    q.includes(x.name.toLowerCase()),
  );
  const site = business().locations.findIndex((x) =>
    q.includes(x.name.toLowerCase()),
  );
  $("svc").value = matches[0][0];
  $("site").value = site;
  $("preferred").value = provider;
  $("reason").textContent =
    "Matched " +
    matches[0][1] +
    ". Checking availability for the selected day and preferences.";
  refreshSlots();
}
function choices() {
  return slotsFor(
    $("visitDay").selectedIndex,
    +$("svc").value,
    +$("site").value,
    +$("preferred").value,
    people()[current],
  );
}
function refreshSlots() {
  const list = choices(),
    p = people()[current];
  $("slots").innerHTML = list.length
    ? '<label>Available start times <select id="slot" onchange="showChoice()">' +
      list
        .map(
          (x) =>
            '<option value="' +
            x.time +
            '">' +
            x.time +
            " · " +
            enc(plan().providers[x.provider].name) +
            " · " +
            enc(business().locations[x.site].name) +
            "</option>",
        )
        .join("") +
      '</select></label><p id="offer" class="bubble"></p>' +
      button(
        p.time ? "Confirm reschedule" : frontDesk?"Reserve agreed slot":"Confirm agreed booking",
        "book()",
        "primary",
      )
    : "<p>No match. Check service status, provider eligibility, hours and resource availability. Try another day or hand off to staff.</p>";
  if (list.length) showChoice();
}
let offered = "";
function showChoice() {
  const x = choices()[$("slot").selectedIndex];
  if(!x)return;
  offered = JSON.stringify(x);
  $("offer").textContent =
    "Offer " +
    week[x.day] +
    " at " +
    x.time +
    " · " +
    bookingText(x) +
    " · " +
    x.buffer +
    " min buffer. Confirm only after customer acceptance.";
  if(frontDesk)showPolicy(x);
}
function schedulingView() {
  const s = plan(),
    sites = business().locations;
  const form = (type, i, x, body) =>
    '<details class="item"><summary>' +
    enc(x.name || "Add " + type) +
    "</summary><form onsubmit=\"saveSchedule(event,'" +
    type +
    "'," +
    i +
    ')">' +
    field("Name", "name", x.name || "") +
    body +
    submit("Save " + type) +
    "</form></details>";
  const many = (arr, make) =>
    arr.map((x, i) => make(x, i)).join("") + make({}, -1);
  const services = many(s.services, (x, i) =>
    form(
      "service",
      i,
      x,
      numberField("Price (₹)", "price", x.price ?? 0) +
        numberField("Duration in minutes", "duration", x.duration ?? 30) +
        numberField("Cleanup buffer in minutes", "buffer", x.buffer ?? 0) +
        pick(
          "Resource needed",
          "kind",
          ["Room", "Equipment", "None"],
          x.kind || "Room",
        ) +
        tick("Available for booking", "enabled", x.enabled ?? true),
    ),
  );
  const providers = many(s.providers, (x, i) =>
    form(
      "provider",
      i,
      x,
      "<h3>Qualified services</h3>" +
        s.services
          .map((v, k) => tick(v.name, "skill" + k, x.skills?.includes(k)))
          .join("") +
        "<h3>Locations</h3>" +
        sites
          .map((v, k) => tick(v.name, "site" + k, x.sites?.includes(k)))
          .join("") +
        '<label>Start <input type="time" required name="start" value="' +
        (x.start || "09:00") +
        '"></label><label>End <input type="time" required name="end" value="' +
        (x.end || "18:00") +
        '"></label>' +
        pick("Day off", "leave", ["None", ...week], week[x.leave] || "None"),
    ),
  );
  const assets = many(s.resources, (x, i) =>
    i >= 0 && x.site !== locationIndex
      ? ""
      : form(
          "resource",
          i,
          x,
          pick("Type", "kind", ["Room", "Equipment"], x.kind || "Room") +
            tick("In service", "enabled", x.enabled ?? true),
        ),
  );
  return (
    "<p>Services and providers belong to " +
    enc(business().name) +
    ". Manage physical resources at each location. Changes affect new offers and preserve existing reservations.</p>" +
    two(wrap("Service catalogue", services), wrap("Providers", providers)) +
    "<section>" +
    wrap("Resources · " + enc(branch().name), assets) +
    "</section>"
  );
}
function saveSchedule(e, type, i) {
  e.preventDefault();
  const f = new FormData(e.target),
    s = plan(),
    arr = s[type + "s"],
    x = { name: f.get("name").trim() };
  if (
    arr.some(
      (r, k) =>
        k !== i &&
        r.name.toLowerCase() === x.name.toLowerCase() &&
        (type !== "resource" || r.site === locationIndex),
    )
  )
    return alert("Choose a distinct name.");
  if (type === "provider") {
    x.skills = s.services.flatMap((v, k) => (f.has("skill" + k) ? [k] : []));
    x.sites = business().locations.flatMap((v, k) =>
      f.has("site" + k) ? [k] : [],
    );
    x.start = f.get("start");
    x.end = f.get("end");
    x.leave = Number(f.get("leave")) - 1;
    if (!x.skills.length || !x.sites.length || x.start >= x.end)
      return alert("Select a service, location and valid hours.");
  } else {
    x.kind = ["Room", "Equipment", "None"][f.get("kind")];
    x.enabled = f.has("enabled");
    if (type === "resource") x.site = locationIndex;
    else {
      for (const k of ["duration", "buffer", "price"]) x[k] = Number(f.get(k));
      if (!x.duration || x.duration + x.buffer > 1440)
        return alert(
          "Choose a positive duration and keep the total within a day.",
        );
    }
  }
  arr[i < 0 ? arr.length : i] = x;
  save("Saved " + type + ". Check availability in Inbox.");
}
function manageSource(site, index) {
  if (!owner()) return;
  switchLocation(clientIndex, site);
  go("Inbox", index);
}
