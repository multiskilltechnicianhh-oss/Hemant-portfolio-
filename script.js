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

// Owner sample uploads. Files are stored on the server so every visitor sees them.
const ownerToggle = document.getElementById("ownerToggle");
const uploadPanel = document.getElementById("uploadPanel");
const uploadStatus = document.getElementById("uploadStatus");
const uploadedWork = document.getElementById("uploadedWork");
const BACKEND_BASE =
  document.querySelector('meta[name="hh-backend-base"]')
    ?.content.trim().replace(/\/+$/, "");

if (!BACKEND_BASE) {
  throw new Error("Render backend URL is missing from index.html");
}

const API = `${BACKEND_BASE}/api/work-samples`;
let ownerPassword = sessionStorage.getItem("hemant-owner-password") || "";

ownerToggle.addEventListener("click", async () => {
  if (!uploadPanel.hidden) {
    uploadPanel.hidden = true;
    ownerToggle.setAttribute("aria-expanded", "false");
    return;
  }
  if (!ownerPassword) {
    const entered = prompt("Owner password");
    if (!entered) return;
    try {
      const res = await fetch(`${BACKEND_BASE}/api/owner/verify`, {method:"POST", headers:{"x-owner-password":encodeURIComponent(entered)}});
      if (!res.ok) throw new Error((await res.json()).error);
    } catch (error) {
      alert(error.message || "Could not reach the server.");
      return;
    }
    ownerPassword = entered;
    sessionStorage.setItem("hemant-owner-password", entered);
    loadSamples();
  }
  uploadPanel.hidden = false;
  ownerToggle.setAttribute("aria-expanded", "true");
});

async function ownerRequest(url, options) {
  const res = await fetch(url, {...options, headers:{"x-owner-password":encodeURIComponent(ownerPassword)}});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data;
}

async function loadSamples() {
  const res = await fetch(API, {cache:"no-store"});
  if (!res.ok) throw new Error("Load failed");
  const records = await res.json();
  uploadedWork.replaceChildren();
  records.forEach(record => {
    const url = `${API}/${record.id}/file`;
    const card = document.createElement("article");
    card.className = "uploaded-item";
    const title = document.createElement("strong");
    title.textContent = record.category;
    card.append(title);
    if (record.type.startsWith("image/") && record.type !== "image/svg+xml") {
      const media = document.createElement("img");
      media.src = url; media.alt = record.name; media.loading = "lazy"; card.append(media);
    } else if (record.type.startsWith("video/")) {
      const media = document.createElement("video");
      media.src = url; media.controls = true; media.preload = "metadata"; card.append(media);
    }
    const name = document.createElement("p");
    name.className = "work-note";
    name.textContent = record.name;
    const link = document.createElement("a");
    link.href = url; link.target = "_blank"; link.textContent = "Open / save sample ↗";
    card.append(name, link);
    if (ownerPassword) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-sample";
      remove.textContent = "✕";
      remove.setAttribute("aria-label", `Remove ${record.name}`);
      remove.addEventListener("click", async () => {
        if (!confirm(`Remove "${record.name}" from your portfolio?`)) return;
        try {
          await ownerRequest(`${API}/${record.id}`, {method:"DELETE"});
          await loadSamples();
          uploadStatus.textContent = `${record.name} removed.`;
        } catch (error) {
          alert(error.message);
        }
      });
      card.append(remove);
    }
    uploadedWork.append(card);
  });
}

document.querySelectorAll("[data-upload]").forEach(input => {
  input.addEventListener("change", async () => {
    const files = Array.from(input.files);
    if (!files.length) return;
    const category = input.dataset.upload;
    const failed = [];
    for (const [index, file] of files.entries()) {
      uploadStatus.textContent = `Uploading ${index + 1} of ${files.length}: ${file.name}…`;
      const form = new FormData();
      form.append("category", category);
      form.append("file", file);
      try {
        await ownerRequest(API, {method:"POST", body:form});
      } catch (error) {
        failed.push(`${file.name} (${error.message})`);
      }
    }
    input.value = "";
    await loadSamples().catch(() => {});
    uploadStatus.textContent = failed.length
      ? `${files.length - failed.length} uploaded. Failed: ${failed.join(", ")}`
      : `${files.length} file(s) added under ${category}.`;
  });
});
loadSamples().catch(() => {
  uploadStatus.textContent = "Could not load work samples. Please refresh.";
});

// Permission pop-up shown before the file manager opens
const permitDialog = document.getElementById("permitDialog");
let pendingInput = null;
document.querySelectorAll(".upload-btn").forEach(button => {
  button.addEventListener("click", () => {
    pendingInput = button.parentElement.querySelector("[data-upload]");
    document.getElementById("permitService").textContent = pendingInput.dataset.upload;
    if (localStorage.getItem("hemant-file-permission") === "yes") {
      pendingInput.click();
      return;
    }
    permitDialog.showModal();
  });
});
document.getElementById("permitAllow").addEventListener("click", () => {
  localStorage.setItem("hemant-file-permission", "yes");
  permitDialog.close();
  pendingInput.click();
});
document.getElementById("permitDeny").addEventListener("click", () => {
  permitDialog.close();
  uploadStatus.textContent = "Access not allowed. No file was opened.";
});
