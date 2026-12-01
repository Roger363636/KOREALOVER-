import { menu } from "./menu-data.js";
import { translations } from "./menu-translations.js?v=2";
import { initHeroGallery } from "./hero-gallery.js";

const browse = document.querySelector("#browse");
const filterBar = document.querySelector(".filter-bar");
const categories = document.querySelector(".categories");
const categoryButtons = categories.querySelectorAll("button[data-category]");
const menuContent = document.querySelector("#menu-content");
const search = document.querySelector("#menu-search");
const clearSearch = document.querySelector("#clear-search");
const resetFilters = document.querySelector("#reset-filters");
const emptyMessage = document.querySelector("#no-results");
const resultCount = document.querySelector("#result-count");
const cardTemplate = document.querySelector("#dish-template");
const legacyAnchors = { desserts: "dessert", nonCoffee: "noncoffee", specialty: "special" };
const language = document.querySelector("#menu-language");
const languageTrigger = language.querySelector("summary");
const currentFlag = languageTrigger.querySelector(".language-flag");
const currentLanguage = languageTrigger.querySelector(".language-current");
const languageOptions = language.querySelectorAll("[data-language]");
const defaultLanguage = document.documentElement.lang;
const languagePreference = "korea-lover-menu-language";
const localizeGallery = initHeroGallery(document.querySelector(".hero-gallery"));
const localizedElements = Array.from(document.querySelectorAll("[data-i18n]"), (element) => {
  const { i18n: key, i18nAttr: attribute } = element.dataset;
  const original = attribute ? element.getAttribute(attribute) : element.textContent;
  return { element, key, attribute, original };
});

const normalize = (value) => value.normalize("NFKD").toLowerCase().replace(/[\s\p{M}]+/gu, "");
let sections;
let messages;
let selected = "all";

function initialLanguage() {
  const linked = new URLSearchParams(window.location.search).get("lang");
  if (linked === defaultLanguage || Object.hasOwn(translations, linked)) return linked;

  try {
    const saved = localStorage.getItem(languagePreference);
    if (Object.hasOwn(translations, saved)) return saved;
  } catch {
    // Language switching also works when browser storage is disabled.
  }
  return defaultLanguage;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function appendNotes(container, notes) {
  for (const note of notes ?? []) {
    container.append(makeElement("p", "menu-note", note));
  }
}

function createCard([photo, name, korean, price, note], section, group) {
  const [displayName, displayNote] = messages?.dishes[photo] ?? [name, note];
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const image = card.querySelector("img");
  image.src = `assets/${photo}.webp`;
  card.querySelector(".dish-name").textContent = displayName;
  card.querySelector(".dish-korean").textContent = korean;
  card.querySelector(".dish-price").textContent = Array.isArray(price) ? price.join(" / ") : price;
  const details = card.querySelector(".dish-note");
  details.textContent = displayNote ?? "";
  details.hidden = !displayNote;

  const keywords = [[name, korean, group.title ?? section.title, note, price]];
  for (const translation of Object.values(translations)) {
    const localizedGroup = translation.groups[group.id] ?? translation.sections[section.id];
    keywords.push([...translation.dishes[photo], localizedGroup.title]);
  }
  return { card, keywords: keywords.map((terms) => normalize(terms.join(" "))) };
}

function createSection(section) {
  const localizedSection = messages?.sections[section.id] ?? section;
  const element = makeElement("section", `menu-section menu-section--${section.id}`);
  element.id = legacyAnchors[section.id] ?? section.id;
  element.setAttribute("aria-labelledby", `heading-${section.id}`);
  const heading = makeElement("header", "menu-section-head");
  const titleRow = makeElement("div", "menu-section-title");
  const title = makeElement("h3", "", localizedSection.title);
  title.id = `heading-${section.id}`;
  const korean = makeElement("span", "section-korean", section.korean);
  korean.lang = "ko";
  titleRow.append(title, korean);
  heading.append(titleRow);
  appendNotes(heading, localizedSection.notes);
  element.append(heading);

  const groups = (section.groups ?? [{ items: section.items }]).map((group) => {
    const container = makeElement("div", "menu-group");
    const cards = group.items.map((item) => createCard(item, section, group));
    const grid = makeElement("div", "menu-grid");
    if (group.title) {
      container.id = legacyAnchors[group.id] ?? group.id;
      const localizedGroup = messages?.groups[group.id] ?? group;
      container.append(makeElement("h4", "group-title", localizedGroup.title));
      appendNotes(container, localizedGroup.notes);
    }
    grid.append(...cards.map(({ card }) => card));
    container.append(grid);
    element.append(container);
    return { container, cards };
  });

  return { id: section.id, element, groups };
}

function render() {
  const normalizedQuery = normalize(search.value);
  let visibleCount = 0;
  for (const section of sections) {
    const inCategory = selected === "all" || selected === section.id;
    let sectionCount = 0;
    for (const group of section.groups) {
      let groupCount = 0;
      for (const item of group.cards) {
        const matches = inCategory && item.keywords.some((keywords) => keywords.includes(normalizedQuery));
        item.card.hidden = !matches;
        if (matches) groupCount += 1;
      }
      group.container.hidden = groupCount === 0;
      sectionCount += groupCount;
    }
    section.element.hidden = sectionCount === 0;
    visibleCount += sectionCount;
  }
  const categoryName = categories.querySelector('[aria-pressed="true"]').textContent;
  const count = messages?.count(visibleCount) ?? `${visibleCount} 項`;
  resultCount.textContent = `${categoryName} · ${count}`;
  emptyMessage.hidden = visibleCount > 0;
  clearSearch.hidden = search.value.length === 0;
}

function chooseCategory(category) {
  selected = category;
  for (const button of categoryButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.category === selected));
  }
  render();
}

function applyLanguage(locale) {
  messages = translations[locale];
  document.documentElement.lang = locale;

  for (const option of languageOptions) {
    const isCurrent = option.dataset.language === locale;
    option.setAttribute("aria-pressed", String(isCurrent));
    if (isCurrent) {
      currentFlag.src = option.querySelector("img").src;
      currentLanguage.lang = locale;
      currentLanguage.textContent = option.querySelector("span").textContent;
    }
  }

  for (const { element, key, attribute, original } of localizedElements) {
    const text = messages?.ui[key] ?? original;
    if (attribute) element.setAttribute(attribute, text);
    else element.textContent = text;
  }

  localizeGallery(messages);

  for (const section of menu) {
    const button = categories.querySelector(`[data-category="${section.id}"]`);
    button.textContent = messages?.sections[section.id].title ?? section.title;
  }

  sections = menu.map(createSection);
  menuContent.replaceChildren(...sections.map(({ element }) => element));
  render();
}

function resetSearch() {
  search.value = "";
  render();
  search.focus({ preventScroll: true });
}

categories.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;
  const wasPinned = filterBar.getBoundingClientRect().top <= 1;
  chooseCategory(button.dataset.category);
  if (wasPinned) browse.scrollIntoView({ block: "start", behavior: "instant" });
});

search.addEventListener("input", render);
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && search.value) {
    event.preventDefault();
    resetSearch();
  }
});
clearSearch.addEventListener("click", resetSearch);
resetFilters.addEventListener("click", () => {
  search.value = "";
  chooseCategory("all");
  categories.querySelector('[data-category="all"]').focus({ preventScroll: true });
});

language.addEventListener("click", (event) => {
  const option = event.target.closest("[data-language]");
  if (!option) return;

  const locale = option.dataset.language;
  if (locale !== document.documentElement.lang) {
    applyLanguage(locale);
    const link = new URL(window.location.href);
    if (link.searchParams.has("lang")) {
      link.searchParams.set("lang", locale);
      window.history.replaceState(window.history.state, "", link);
    }
    try {
      localStorage.setItem(languagePreference, locale);
    } catch {
      // The selected language remains active for this visit.
    }
  }
  language.open = false;
  languageTrigger.focus({ preventScroll: true });
});

language.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !language.open) return;
  event.preventDefault();
  language.open = false;
  languageTrigger.focus({ preventScroll: true });
});

language.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !language.contains(event.relatedTarget)) language.open = false;
});

document.addEventListener("pointerdown", (event) => {
  if (language.open && !language.contains(event.target)) language.open = false;
});

applyLanguage(initialLanguage());
language.hidden = false;

function scrollToOldMenuLink() {
  const anchor = document.getElementById(window.location.hash.slice(1));
  if (anchor?.id === "notice") {
    anchor.parentElement.open = true;
    anchor.scrollIntoView();
  } else if (anchor?.closest("#menu-content")) {
    const top = window.scrollY + anchor.getBoundingClientRect().top - filterBar.offsetHeight - 12;
    window.scrollTo(0, top);
  }
}

window.addEventListener("load", scrollToOldMenuLink, { once: true });
window.addEventListener("hashchange", scrollToOldMenuLink);
