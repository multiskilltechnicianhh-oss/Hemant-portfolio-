const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");

menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

nav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

document.getElementById("year").textContent = new Date().getFullYear();

const socialStatus = document.getElementById("socialStatus");
document.querySelectorAll("[data-social]").forEach(link => {
  link.addEventListener("click", () => {
    const platform = link.dataset.social;
    socialStatus.textContent = `${platform} opened in a new tab. Complete the follow/subscribe action there; this website cannot verify your account's follow status.`;
  });
});


// Light/dark appearance preference
const themeToggle = document.getElementById("themeToggle");
const savedTheme = localStorage.getItem("hemant-portfolio-theme");
if (savedTheme === "light") document.body.classList.add("light-mode");
function updateThemeButton() {
  const light = document.body.classList.contains("light-mode");
  themeToggle.textContent = light ? "☾ Dark mode" : "☼ Light mode";
  themeToggle.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
}
updateThemeButton();
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  localStorage.setItem("hemant-portfolio-theme",
    document.body.classList.contains("light-mode") ? "light" : "dark");
  updateThemeButton();
});

// Owner sample uploads. IndexedDB keeps files in this browser/device only.
const ownerToggle = document.getElementById("ownerToggle");
const uploadPanel = document.getElementById("uploadPanel");
const uploadStatus = document.getElementById("uploadStatus");
const uploadedWork = document.getElementById("uploadedWork");
const DB_NAME = "HemantPortfolioSamples";
const STORE = "samples";
let sampleUrls = [];

ownerToggle.addEventListener("click", () => {
  const opening = uploadPanel.hidden;
  uploadPanel.hidden = !opening;
  ownerToggle.setAttribute("aria-expanded", String(opening));
});

function openSampleDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, {keyPath:"id", autoIncrement:true});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveSample(category, file) {
  const db = await openSampleDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add({category, name:file.name, type:file.type, file, addedAt:Date.now()});
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
async function loadSamples() {
  const db = await openSampleDB();
  const records = await new Promise((resolve,reject) => {
    const req = db.transaction(STORE,"readonly").objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  sampleUrls.forEach(URL.revokeObjectURL);
  sampleUrls = [];
  uploadedWork.replaceChildren();
  records.forEach(record => {
    const url = URL.createObjectURL(record.file);
    sampleUrls.push(url);
    const card = document.createElement("article");
    card.className = "uploaded-item";
    const title = document.createElement("strong");
    title.textContent = record.category;
    const name = document.createElement("p");
    name.className = "work-note";
    name.textContent = record.name;
    card.append(title);
    if (record.type.startsWith("image/")) {
      const media = document.createElement("img");
      media.src = url; media.alt = record.name; card.append(media);
    } else if (record.type.startsWith("video/")) {
      const media = document.createElement("video");
      media.src = url; media.controls = true; card.append(media);
    }
    card.append(name);
    const link = document.createElement("a");
    link.href = url; link.download = record.name; link.textContent = "Open / save sample ↗";
    card.append(link);
    uploadedWork.append(card);
  });
}
document.querySelectorAll("[data-upload]").forEach(input => {
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const category = input.dataset.upload;
    uploadStatus.textContent = `Saving ${file.name}…`;
    try {
      await saveSample(category, file);
      await loadSamples();
      uploadStatus.textContent = `${file.name} added under ${category}.`;
    } catch (error) {
      uploadStatus.textContent = "Could not save this file. Check available browser storage and try a smaller file.";
    }
    input.value = "";
  });
});
loadSamples().catch(() => {
  uploadStatus.textContent = "This browser does not support local sample storage.";
});
