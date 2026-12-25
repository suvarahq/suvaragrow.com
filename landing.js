const menu = document.querySelector("#menu"),
  links = document.querySelector("#links");
function toggle(open) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "×" : "☰";
}
menu.onclick = () => toggle(!links.classList.contains("open"));
links.onclick = () => toggle(false);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});
const video = document.querySelector("video"),
  list = document.querySelector("#playlist");
const entries = [
  ["flagship", "Enquiry to revenue", "1:30"],
  ["clinic-phone", "Clinic · Phone booking", "1:20"],
  ["clinic", "Clinic · WhatsApp booking", "1:18"],
  ["recovery", "Recover a lost booking", "1:00"],
  ["workspace", "Daily operations & setup", "3:36"],
];
// Blob URLs support captions even when opened directly from disk.
const captions = Object.fromEntries(
  Object.entries(demoCaptions).map(([name, text]) => [
    name,
    URL.createObjectURL(new Blob([text], { type: "text/vtt" })),
  ]),
);
video.querySelector("track").src = captions["suvaragrow-flagship"];
function play(index) {
  const [id, title] = entries[index],
    base = "suvaragrow-" + id;
  if (list.children[index].getAttribute("aria-pressed") !== "true") {
    video.pause();
    video.poster = "assets/landing/" + base + ".jpg";
    video.src = "videos/" + base + ".mp4";
    video.setAttribute("aria-label", title);
    video.querySelector("track").src = captions[base];
    video.load();
    Array.from(list.children).forEach((el, i) =>
      el.setAttribute("aria-pressed", i === index),
    );
  }
  video.scrollIntoView({ block: "center" });
  video.play().catch(() => video.focus());
}
entries.forEach(([, title, time], i) => {
  const button = document.createElement("button");
  button.innerHTML =
    '<span aria-hidden="true">▶</span>' + title + "<small>" + time + "</small>";
  button.setAttribute("aria-pressed", i === 0);
  button.onclick = () => play(i);
  list.append(button);
});
document.querySelector("#watch").onclick = () => play(0);
