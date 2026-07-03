const DEFAULT_SITES = ["google.com", "facebook.com"];
const STORAGE_KEY = "sites";

const siteList = document.querySelector("#siteList");
const template = document.querySelector("#siteItemTemplate");
const form = document.querySelector("#addSiteForm");
const input = document.querySelector("#siteInput");
const message = document.querySelector("#message");
const openAllButton = document.querySelector("#openAllButton");

let sites = [];

async function getStoredSites(area) {
  try {
    const result = await area.get(STORAGE_KEY);
    return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY] : null;
  } catch {
    return null;
  }
}

const storage = {
  async getSites() {
    const [syncSites, localSites] = await Promise.all([
      getStoredSites(chrome.storage.sync),
      getStoredSites(chrome.storage.local)
    ]);

    return syncSites ?? localSites ?? DEFAULT_SITES;
  },
  async setSites(nextSites) {
    await Promise.allSettled([
      chrome.storage.sync.set({ [STORAGE_KEY]: nextSites }),
      chrome.storage.local.set({ [STORAGE_KEY]: nextSites })
    ]);
  }
};

function normalizeSite(value) {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  try {
    const url = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    if (!url.hostname.includes(".")) {
      return null;
    }

    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function getDisplayName(url) {
  const parsed = new URL(url.includes("://") ? url : `https://${url}`);
  return parsed.pathname === "/" ? parsed.hostname : `${parsed.hostname}${parsed.pathname}`;
}

function setMessage(text) {
  message.textContent = text;
}

function renderSites() {
  siteList.replaceChildren();
  openAllButton.disabled = sites.length === 0;

  for (const site of sites) {
    const item = template.content.firstElementChild.cloneNode(true);
    item.querySelector(".site-host").textContent = getDisplayName(site);

    const removeButton = item.querySelector(".remove-site");
    removeButton.addEventListener("click", async () => {
      sites = sites.filter((savedSite) => savedSite !== site);
      await storage.setSites(sites);
      setMessage("Website removed.");
      renderSites();
    });

    siteList.append(item);
  }
}

async function loadSites() {
  sites = await storage.getSites();
  sites = sites.map(normalizeSite).filter(Boolean);
  await storage.setSites(sites);
  renderSites();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const normalizedSite = normalizeSite(input.value);

  if (!normalizedSite) {
    setMessage("Enter a valid website, like example.com.");
    return;
  }

  if (sites.includes(normalizedSite)) {
    setMessage("That website is already in the list.");
    return;
  }

  sites = [...sites, normalizedSite];
  await storage.setSites(sites);
  input.value = "";
  setMessage("Website added.");
  renderSites();
});

openAllButton.addEventListener("click", async () => {
  for (const site of sites) {
    await chrome.tabs.create({ url: site, active: false });
  }

  window.close();
});

loadSites();
