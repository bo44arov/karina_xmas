const { categories, gifts, replacedIds, replacedSinceV1 } = catalogue;
const storageKey = "karina-christmas-opened-v3";
const giftsById = new Map(gifts.map(gift => [gift.id, gift]));
// Start with a mix of Karina's interests, then spread each category across the grid.
const openingIds = [1, 81, 94, 68, 37, 65, 95, 33, 74, 57];
const openingGifts = openingIds.map(id => giftsById.get(id)).filter(Boolean);
const openingSet = new Set(openingIds);
const remaining = gifts.filter(gift => !openingSet.has(gift.id));
const spacedGifts = Object.keys(categories).flatMap(category => {
  const group = remaining.filter(gift => gift.category === category);
  return group.map((gift, index) => ({ gift, position: (index + 0.5) / group.length }));
});
spacedGifts.sort((left, right) => left.position - right.position);
const displayGifts = [...openingGifts, ...spacedGifts.map(entry => entry.gift)];
const displayNumbers = new Map(displayGifts.map((gift, index) => [gift.id, index + 1]));
const grid = document.querySelector("#gift-grid");
const filters = document.querySelector("#filters");
const randomButton = document.querySelector("#random-gift");
const progress = document.querySelector("#gift-progress");
const count = document.querySelector("#count-label");
const filterStatus = document.querySelector("#filter-status");
const dialog = document.querySelector("#gift-dialog");
const giftDate = document.querySelector("#gift-date");
const giftLink = document.querySelector("#gift-link");
const giftIndex = document.querySelector("#gift-index");
const giftTitle = document.querySelector("#gift-title");
const giftMeta = document.querySelector("#gift-meta");
const giftTerms = document.querySelector("#gift-terms");
const dateFormat = new Intl.DateTimeFormat("uk-UA", { dateStyle: "long", timeZone: "UTC" });
let activeCategory = "all";
let opened = new Set();
let focusBeforeOpen = null;

try {
  const current = localStorage.getItem(storageKey);
  const previous = current === null ? localStorage.getItem("karina-christmas-opened-v2") : null;
  const saved = JSON.parse(current ?? previous ?? localStorage.getItem("karina-christmas-opened-v1") ?? "[]");
  const replaced = new Set(current !== null ? [] : previous !== null ? replacedIds : replacedSinceV1);
  if (Array.isArray(saved)) {
    opened = new Set(saved.filter(id => giftsById.has(id) && !replaced.has(id)));
  }
} catch {
  // The gifts still work when browser storage is unavailable.
}

function updateProgress() {
  progress.value = opened.size;
  count.textContent = `Відкрито ${opened.size} зі ${gifts.length}`;
  randomButton.firstChild.textContent = opened.size === gifts.length
    ? "Переглянути подарунок "
    : "Відкрити подарунок ";
}

function updateTile(gift, tile) {
  const alreadyOpened = opened.has(gift.id);
  const number = displayNumbers.get(gift.id);
  tile.classList.toggle("is-open", alreadyOpened);
  tile.setAttribute("aria-label", alreadyOpened
    ? `Подарунок ${number}: ${gift.title}, відкрито`
    : `Відкрити подарунок ${number}`);
}

function reveal(gift, trigger) {
  const isNew = !opened.has(gift.id);
  if (isNew) {
    opened.add(gift.id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...opened]));
    } catch {
      // Progress remains available for the current page view.
    }
    updateProgress();
    const tile = grid.querySelector(`[data-gift="${gift.id}"]`);
    if (tile) updateTile(gift, tile);
  }

  giftIndex.textContent = `Подарунок №${displayNumbers.get(gift.id)} · ${categories[gift.category]}`;
  giftTitle.textContent = gift.title;
  giftMeta.textContent = [gift.type, gift.geo, gift.lang].join(" · ");
  giftTerms.textContent = gift.terms;
  giftLink.href = gift.url;
  giftDate.hidden = !gift.expiresOn;
  if (gift.expiresOn) {
    const end = new Date(`${gift.expiresOn}T00:00:00Z`);
    const today = new Date().toISOString().slice(0, 10);
    giftDate.textContent = gift.expiresOn < today
      ? `Заявлений термін минув ${dateFormat.format(end)}. Актуальну програму можна перевірити за посиланням.`
      : `Заявлений термін до ${dateFormat.format(end)}.`;
  }

  focusBeforeOpen = trigger;
  dialog.classList.toggle("fresh-reveal", isNew);
  dialog.showModal();
}

function renderGrid() {
  const shown = activeCategory === "all"
    ? displayGifts
    : displayGifts.filter(gift => gift.category === activeCategory);
  const items = shown.map(gift => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const number = document.createElement("span");
    button.type = "button";
    button.className = "gift-tile";
    button.dataset.gift = gift.id;
    const position = displayNumbers.get(gift.id) - 1;
    button.dataset.wrap = String((position + Math.floor(position / 6) * 2) % 6);
    number.className = "gift-number";
    number.textContent = String(position + 1).padStart(2, "0");
    button.append(number);
    updateTile(gift, button);
    button.addEventListener("click", () => reveal(gift, button));
    item.append(button);
    return item;
  });
  grid.replaceChildren(...items);
  filterStatus.textContent = `Показано подарунків: ${shown.length}`;
}

for (const [key, title] of [["all", "Усі"], ...Object.entries(categories)]) {
  const filter = document.createElement("button");
  filter.type = "button";
  filter.className = "filter";
  filter.textContent = title;
  filter.setAttribute("aria-pressed", String(key === activeCategory));
  filter.addEventListener("click", () => {
    if (activeCategory === key) return;
    filters.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    filter.setAttribute("aria-pressed", "true");
    activeCategory = key;
    renderGrid();
  });
  filters.append(filter);
}

randomButton.addEventListener("click", () => {
  const unopened = gifts.filter(gift => !opened.has(gift.id));
  const candidates = unopened.length ? unopened : gifts;
  reveal(candidates[Math.floor(Math.random() * candidates.length)], randomButton);
});

document.querySelector("#close-gift").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  focusBeforeOpen?.focus();
});

updateProgress();
renderGrid();
