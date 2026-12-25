// Local preview. The account switcher simulates separate signed-in users.
const portfolioKey = frontDesk?"grow-booking-v1":pilot?"grow-conversion-v1":"grow-portfolio-v2";
const agency = () => $("role").value === "Agency";
const modes = ["Services", "Retail", "Dental clinic", "Other"];
const grants = ["No access", "Reports", "Campaign proposals"];
const prefixes = ["Local enquiries", "Seasonal offers", "New customers"];
let portfolio,
  clientIndex = 0,
  locationIndex = 0,
  agencyClient = 0;
const business = () => portfolio.clients[clientIndex];
const branch = () => business().locations[locationIndex];
function makeLocation(name, record, grant = "No access") {
  return {
    name,
    grant,
    record,
    proposal: null,
    events: [],
    original: structuredClone(record),
  };
}
function demoRecord(names, retail = false) {
  const record = structuredClone(seed);
  record.people.forEach((p, i) => {
    if (names) p.name = names[i];
    if (retail) {
      p.thread = [
        [
          "WhatsApp · Is the blue collection available?",
          "AI · I’ll check stock with the team.",
        ],
        ["Website · Can you ship to my area?"],
        ["Phone · Please confirm delivery charges."],
        ["WhatsApp · Order quote requested."],
        ["Phone · Order confirmed."],
        ["Website · Please send a quote."],
        ["Phone · Customer declined the offer."],
      ][i];
      delete p.time;
      delete p.result;
      p.task = i === 4 || i === 6 ? "" : "Check stock and reply";
      if (i === 4) {
        p.sale = 2400;
        p.closed = pilot?"Order recorded":"Sale recorded";
      }
      if (i === 6) p.closed = "Offer declined";
    }
  });
  return record;
}
function loadPortfolio() {
  try {
    portfolio = JSON.parse(localStorage.getItem(portfolioKey));
  } catch {}
  if (!portfolio) {
    const east = demoRecord([
      "Sam R.",
      "Neel P.",
      "Ana C.",
      "Kiran R.",
      "Mani P.",
      "Rina B.",
      "Ajay S.",
    ]);
    east.people[3].result = "Attended";
    east.open = "10:00";
    east.close = "20:00";
    portfolio = {
      clients: [
        {
          name: "Brightline Services",
          type: "Services",
          locations: [
            makeLocation("Salt Lake", demoRecord(), "Campaign proposals"),
            makeLocation("New Town", east, "Reports"),
          ],
        },
        {
          name: "Luma Home",
          type: "Retail",
          locations: [
            makeLocation(
              "Online store",
              demoRecord(
                [
                  "Isha J.",
                  "Ben M.",
                  "Leo S.",
                  "Tina A.",
                  "Roy C.",
                  "Jaya D.",
                  "Rohit K.",
                ],
                true,
              ),
              "Reports",
            ),
          ],
        },
        {
          name: "Kolkata Dental",
          type: "Dental clinic",
          locations: [makeLocation("Park Street", data)],
        },
      ],
    };
  }
  if(frontDesk){
    const sites=portfolio.clients[0].locations;
    if(sites.length===1)sites.push(makeLocation("New Town",demoRecord(["Sam R.","Neel P.","Ana C.","Kiran R.","Mani P.","Rina B.","Ajay S."])));
    for(const site of sites.slice(0,2)){
      for(const record of [site.record,site.original]){
        const mira=record.people[0]?.thread[0]==="WhatsApp · Could I visit after work?" ? record.people[0] : null;
        if(site===sites[0]&&mira)mira.businessCustomerId??="sample-mira";
        if(site===sites[1]&&!record.people.some(p=>p.businessCustomerId==="sample-mira"))
          record.people.push({name:"Mira D.",businessCustomerId:"sample-mira",source:"Website",lang:"Bengali",chat:true,thread:["Customer · Do you have evening appointments here?"]});
      }
    }
  }
  clientIndex = pilot?1:portfolio.client || 0;
  locationIndex = portfolio.location || 0;
  data = branch().record;
}
function persistPortfolio() {
  const stored=JSON.parse(localStorage.getItem(portfolioKey)||"null");
  if((stored?.revision||0)!==(portfolio.revision||0)){
    alert("This preview changed in another tab. Your change was not saved. Reloading the current records.");
    editing=false; location.reload();return;
  }
  portfolio.revision=(portfolio.revision||0)+1;
  branch().record = data;
  portfolio.client = clientIndex;
  portfolio.location = locationIndex;
  localStorage.setItem(portfolioKey, JSON.stringify(portfolio));
}
function switchLocation(c, l) {
  if (!owner() || !mayLeave()) {
    syncContext();
    return;
  }
  editing = false;
  clientIndex = c;
  locationIndex = l;
  data = branch().record;
  current =
    selectedAgent =
    selectedRoute =
    calendarDay =
    profile =
    member =
    campaign =
    reviewId =
      0;
  incident = 1;
  preview = null;
  queueFilter = calendarFilter = "All";
  searchTerm = "";
  showingDetail = false;
  originPage = page = "Today";
  save("Viewing " + business().name + " · " + branch().name);
  window.scrollTo(0, 0);
}
function optionList(items, activeIndex) {
  return items
    .map(
      (x, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === activeIndex ? "selected" : "") +
        ">" +
        enc(x.name) +
        "</option>",
    )
    .join("");
}
function syncContext() {
  $("context").innerHTML = agency()
    ? "<b>Studio North · Agency preview</b>"
    : owner()
      ? '<select aria-label="Sample business" onchange="switchLocation(+this.value,0)">' +
        optionList(portfolio.clients, clientIndex) +
        '</select><select aria-label="Active location" onchange="switchLocation(clientIndex,+this.value)">' +
        optionList(business().locations, locationIndex) +
        "</select>"
      : "<b>" + enc(business().name) + " · " + enc(branch().name) + "</b>";
  if(frontDesk)$("context").innerHTML="<b>"+enc(data.growth?.profile?.name||business().name)+"</b>"+(owner()?'<select aria-label="Active location" onchange="switchLocation(clientIndex,+this.value)">'+optionList(business().locations,locationIndex)+'</select>':"");
  if(pilot)$("context").innerHTML="<b>Luma Home · Store</b>";
  $("reset").hidden = !owner();
}
function totals(locations) {
  const rows = locations.flatMap((l) => l.record.people);
  const wins = rows.filter(won).length,
    orders = rows.filter((p) => p.sale).length;
  return {
    leads: rows.length,
    wins,
    orders,
    visits: wins - orders,
    sales: rows.reduce((s, p) => s + (p.sale || 0), 0),
    spend: locations.reduce(
      (s, l) =>
        s +
        (l.record.clinic
          ? l.record.clinic.spend.reduce((a, b) => a + b, 0)
          : l.record.fresh
            ? 0
            : 970),
      0,
    ),
  };
}
function summary(ls) {
  const t = totals(ls);
  return (
    '<div class="stats">' +
    tally("Enquiries", t.leads) +
    tally("Verified visits", t.visits) +
    tally("Orders · " + t.orders, money(t.sales)) +
    tally("Ad spend", money(t.spend)) +
    "</div>"
  );
}
function statsLine(l) {
  const t = totals([l]);
  return (
    "<b>" +
    enc(l.name) +
    "</b><br><small>" +
    t.leads +
    " enquiries · " +
    t.visits +
    " visits · " +
    t.orders +
    " sales · " +
    money(t.spend) +
    " spend</small>"
  );
}
function locationsView() {
  const b = business(),
    l = branch();
  const rows = b.locations
    .map((x, i) =>
      item(
        statsLine(x) +
          (x.proposal || x.request ? "<br>" + tag("Review request", true) : ""),
        i === locationIndex
          ? tag("Current")
          : button("Open location", "switchLocation(clientIndex," + i + ")"),
      ),
    )
    .join("");
  const settings =
    (l.request
      ? "<p>Studio North requests aggregate reports. Choose Reports and save to approve, or save No access to decline.</p>"
      : "") +
    '<form onsubmit="updateLocation(event)">' +
    field("Location name", "name", l.name) +
    pick("Studio North access", "grant", grants, l.grant) +
    '<p class="muted">Reports contain totals only. Campaign partners can also propose a campaign. Only an owner can apply it.</p>' +
    submit("Save location") +
    "</form>";
  const proposal = l.proposal
    ? '<section class="bubble"><b>' +
      enc(l.proposal.name) +
      "</b><p>" +
      money(l.proposal.budget) +
      " proposed Meta Ads daily target. Replaces the saved target without changing spend.</p>" +
      button("Approve proposal", "decide(true)", "primary") +
      " " +
      button("Decline", "decide(false)") +
      "</section>"
    : "";
  return (
    "<p>" +
    enc(b.name) +
    " · " +
    enc(b.type) +
    " · " +
    b.locations.length +
    " locations</p>" +
    summary(b.locations) +
    two(
      wrap(
        "All locations",
        rows +
          '<section><form onsubmit="addLocation(event)">' +
          field("New location", "name", "") +
          tick("Copy current opening hours and language", "copy", true) +
          submit("Add location") +
          "</form></section>",
      ),
      wrap(
        "Manage " + enc(l.name),
        proposal +
          settings +
          "<section>" +
          linkPage("Hours and preferences", "Settings") +
          linkPage("Location team", "Team") +
          "</section>" +
          activity(l),
      ),
    ) +
    "<section>" +
    wrap(
      "Create a sample business",
      '<form onsubmit="newClient(event)">' +
        field("Business name", "business", "") +
        field("First location", "site", "") +
        pick("Business type", "type", modes, "Other") +
        submit("Create business") +
        "</form>",
    ) +
    "</section>"
  );
}
function freshLocation(name, copy = false) {
  const record = structuredClone(seed);
  record.people = [];
  record.fresh = true;
  if (copy) for (const k of ["open", "close", "lang"]) record[k] = data[k];
  return makeLocation(name, record);
}
function readLabel(f, key) {
  return f.get(key).trim().slice(0, 55);
}
function duplicate(xs, name) {
  return xs.some((x) => x.name.toLowerCase() === name.toLowerCase());
}
function addLocation(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    name = readLabel(f, "name");
  if (duplicate(business().locations, name))
    return alert("Choose a different location name.");
  business().locations.push(freshLocation(name, f.has("copy")));
  editing = false;
  switchLocation(clientIndex, business().locations.length - 1);
}
function newClient(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    name = readLabel(f, "business");
  if (duplicate(portfolio.clients, name))
    return alert("Choose another business name.");
  const l = freshLocation(readLabel(f, "site"));
  if (agency()) {
    l.request = true;
    l.events.push("Studio North requested reports access.");
  }
  portfolio.clients.push({ name, type: modes[f.get("type")], locations: [l] });
  editing = false;
  if (agency()) {
    agencyClient = portfolio.clients.length - 1;
    save(
      "Request logged locally. Preview Owner and select this business to approve access in Locations.",
    );
  } else switchLocation(portfolio.clients.length - 1, 0);
}
function updateLocation(e) {
  e.preventDefault();
  const f = new FormData(e.target),
    l = branch(),
    name = readLabel(f, "name");
  if (
    duplicate(
      business().locations.filter((x) => x !== l),
      name,
    )
  )
    return alert("Location name already in use.");
  if (
    l.proposal &&
    grants[f.get("grant")] !== grants[2] &&
    !confirm("Changing access will discard the pending proposal. Continue?")
  )
    return;
  l.name = name;
  l.grant = grants[f.get("grant")];
  l.request = false;
  if (l.grant !== grants[2]) l.proposal = null;
  l.events.unshift("Owner saved access · " + l.grant);
  save("Location saved");
}
function activity(l) {
  return (
    "<section><h3>Activity</h3>" +
    (l.events
      .slice(0, 6)
      .map((t) => "<p>" + enc(t) + "</p>")
      .join("") || "<small>No changes yet.</small>") +
    "</section>"
  );
}
function decide(yes) {
  if (!mayLeave()) return;
  const l = branch();
  if (!l.proposal || l.grant !== grants[2]) return;
  if (yes) {
    clinic().budget[0] = l.proposal.budget;
    l.campaign = l.proposal.name;
  }
  l.events.unshift((yes ? "Approved" : "Declined") + " · " + l.proposal.name);
  l.proposal = null;
  save(
    yes ? "Campaign target saved. No ad was launched." : "Proposal declined",
  );
}
function agencyView() {
  const clients = portfolio.clients;
  const allowed = (b) => b.locations.filter((x) => x.grant !== grants[0]);
  const b = clients[agencyClient],
    ls = allowed(b);
  const list = clients
    .map((x, i) =>
      !x.locations.some(
        (l) => l.grant !== grants[0] || l.request || l.events.length,
      )
        ? ""
        : item(
            "<b>" +
              enc(x.name) +
              "</b><br><small>" +
              enc(x.type) +
              " · " +
              allowed(x).length +
              " shared locations</small>",
            button(
              i === agencyClient ? "Selected" : "View client",
              "selectClient(" + i + ")",
              i === agencyClient ? "primary" : "",
            ),
          ),
    )
    .join("");
  const details = ls
    .map((l) => {
      const i = b.locations.indexOf(l);
      return (
        '<section class="item">' +
        statsLine(l) +
        "<p>" +
        tag(l.grant) +
        "</p>" +
        (l.proposal
          ? "<p>Awaiting owner approval · " +
            enc(l.proposal.name) +
            " · " +
            money(l.proposal.budget) +
            "</p>"
          : l.grant === grants[2]
            ? '<form onsubmit="propose(event,' +
              i +
              ')">' +
              pick("Campaign template", "template", prefixes, prefixes[0]) +
              numberField(
                "Proposed Meta Ads daily target (₹)",
                "budget",
                1000,
              ) +
              submit("Submit for approval") +
              "</form>"
            : "") +
        activity(l) +
        "</section>"
      );
    })
    .join("");
  return (
    "<p>Studio North · Aggregate reporting for authorized locations only. Switch to Owner to manage access in Locations.</p>" +
    two(
      wrap(
        "Client portfolio",
        list +
          '<details><summary>Onboard a client</summary><form onsubmit="newClient(event)">' +
          field("Business name", "business", "") +
          field("First location", "site", "") +
          pick("Business type", "type", modes, "Other") +
          submit("Request reports access") +
          "</form></details>",
      ),
      wrap(
        enc(b.name),
        ls.length
          ? summary(ls) +
              button("Download client report", "downloadReport()") +
              details
          : "<p>" +
              (b.locations.some((l) => l.request)
                ? "Owner approval pending."
                : "No location access. Ask the owner to share reports.") +
              "</p>",
      ),
    )
  );
}
function selectClient(i) {
  if (!mayLeave()) return;
  editing = false;
  agencyClient = i;
  render();
  showPanel();
}
function propose(e, i) {
  e.preventDefault();
  const f = new FormData(e.target),
    l = portfolio.clients[agencyClient].locations[i];
  if (!agency() || l.grant !== grants[2]) return;
  l.proposal = {
    name: prefixes[f.get("template")],
    budget: Number(f.get("budget")),
  };
  l.events.unshift("Studio North proposed " + l.proposal.name);
  save("Proposal stored for owner review. No external message sent.");
}
function downloadReport() {
  const b = portfolio.clients[agencyClient];
  const records = b.locations
    .filter((l) => l.grant !== grants[0])
    .map((l) => ({ location: l.name, ...totals([l]) }));
  if (!agency() || !records.length) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            client: b.name,
            period: "16 December · fictional sample",
            currency: "INR",
            locations: records,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.download = "client-report.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function won(p) {
  return pilot?cash(p).state==="Paid":!!p.sale || p.result === "Attended";
}
function leadForm() {
  return (
    "<section>" +
    wrap(
      "New enquiry",
      '<form onsubmit="newLead(event)" oninput="if(event.target.name===\'name\') reviewMatch(this)">' +
        field("Fictional customer name", "name", "") + '<div class="matchReview"></div>' +
        pick(
          "Origin",
          "origin",
          ["Website", "Meta Ads", "Phone", "WhatsApp"],
          "Website",
        ) +
        field("Request", "request", "") +
        tick("WhatsApp reply permitted", "permission", false) +
        submit("Add enquiry") +
        "</form>",
    ) +
    "</section>"
  );
}
function newLead(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const name = readLabel(f, "name");
  if (!/^[\p{L}\p{M} .'-]+$/u.test(name))
    return alert("Use letters, spaces or initials for the fictional name.");
  const link=f.get("match");
  const target=link&&link!=="new"?people()[Number(link)]:null;
  if(target&&(!readable(target)||!f.get("proof")||target.name.toLowerCase()!==name.toLowerCase()))return;
  people().push({
    name:target?.name||name,
    contact:target?.contact??people().length,
    assignee:owner()?0:staffIndex(),
    permissions:[relOwner()+" · "+(target?"Linked via "+f.get("proof"):"Separate record")+" · "+(f.has("permission")?"WhatsApp reply allowed":"No WhatsApp permission")+" · Wed 16, 14:00 IST"],
    source: ["Website", "Meta Ads", "Phone", "WhatsApp"][f.get("origin")],
    lang: data.lang,
    task: "New enquiry",
    chat: f.has("permission"),
    thread: ["Customer · " + f.get("request")],
  });
  current = people().length - 1;
  if(target&&relationship(target).blocked)relationship(people()[current]).blocked=true;
  page = "Inbox";
  showingDetail = true;
  searchTerm = "";
  queueFilter = "All";
  save("Enquiry added");
}
function recordSale(e) {
  e.preventDefault();
  const p = people()[current];
  if (
    $("replyText")?.value &&
    !confirm("Discard unsent reply and record this sale?")
  )
    return;
  p.sale = Number(new FormData(e.target).get("amount"));
  p.closed = pilot?"Order recorded":"Sale recorded";
  p.claim = false;
  p.task = "";
  p.thread.push("Order confirmed · " + money(p.sale));
  save(pilot?"Order saved · Payment pending":"Sale recorded once for this enquiry");
}
function saleForm(p) {
  if(pilot && p.sale)return receiptLink(p);
  if (p.sale)
    return (
      "<p>Order value · " +
      money(p.sale) +
      "</p>" +
      button("Reverse sale", "reverseSale()")
    );
  return (
    '<form onsubmit="recordSale(event)"><label>Order value (₹)<input required type="number" name="amount" min="1" step="1"></label>' +
    submit(pilot?"Record order":"Record sale") +
    "</form>"
  );
}
function reverseSale() {
  if(pilot&&people()[current].proof?.length)return;
  if (!confirm("Reverse the recorded sale and reopen this enquiry?")) return;
  const p = people()[current];
  p.thread.push("Order reversed · " + money(p.sale));
  for (const r of relationship(p).work) if (r.linked) r.linked=false;
  delete p.sale;
  p.closed = "";
  p.task = "Review reopened enquiry";
  save("Order reversed");
}
loadPortfolio();
