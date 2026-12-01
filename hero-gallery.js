import { menu } from "./menu-data.js";

const galleryDishes = ["budae", "bibimbap", "royal-bulgogi", "seafood-tofu", "pork-soup"];
const dishes = menu.flatMap(({ items = [] }) => items);
const slideInterval = 6000;

export function initHeroGallery(gallery) {
  const frames = gallery.querySelector(".gallery-slides");
  const controls = gallery.querySelector(".gallery-controls");
  const playback = controls.querySelector(".gallery-playback");
  const dots = controls.querySelector(".gallery-dots");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const slides = galleryDishes.map((dish, index) => {
    const [photo, name, korean] = dishes.find(([id]) => id === dish);
    const figure = index === 0 ? frames.firstElementChild : document.createElement("figure");
    if (index > 0) {
      figure.className = "hero-photo";
      figure.hidden = true;

      const image = new Image(1000, 750);
      image.alt = "";
      image.decoding = "async";
      image.fetchPriority = "low";
      image.src = `assets/gallery-${photo}.webp`;

      const caption = document.createElement("figcaption");
      const title = document.createElement("span");
      title.className = "hero-dish";
      const koreanTitle = document.createElement("span");
      koreanTitle.lang = "ko";
      koreanTitle.textContent = korean;
      caption.append(title, koreanTitle);
      figure.append(image, caption);
      frames.append(figure);
    }

    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === 0));
    button.addEventListener("click", () => {
      setPlaying(false);
      showSlide(index);
    });
    dots.append(button);

    return { photo, name, figure, title: figure.querySelector(".hero-dish"), button };
  });

  let current = 0;
  let playing = !reducedMotion.matches;
  let hovering = false;
  let timer;
  let pauseLabel = "暫停輪播";
  let playLabel = "播放輪播";

  function showSlide(index) {
    if (index === current) return;
    slides[current].figure.hidden = true;
    slides[current].button.setAttribute("aria-pressed", "false");
    current = index;
    slides[current].figure.hidden = false;
    slides[current].button.setAttribute("aria-pressed", "true");
  }

  function schedule() {
    clearTimeout(timer);
    if (playing && !hovering && !document.hidden) {
      timer = setTimeout(() => {
        showSlide((current + 1) % slides.length);
        schedule();
      }, slideInterval);
    }
  }

  function updatePlayback() {
    const label = playing ? pauseLabel : playLabel;
    playback.setAttribute("aria-label", label);
    playback.title = label;
    playback.dataset.playing = String(playing);
    frames.setAttribute("aria-live", playing ? "off" : "polite");
  }

  function setPlaying(value) {
    playing = value;
    updatePlayback();
    schedule();
  }

  playback.addEventListener("click", () => setPlaying(!playing));
  gallery.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovering = true;
    schedule();
  });
  gallery.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    hovering = false;
    schedule();
  });
  gallery.addEventListener("focusin", (event) => {
    if (event.target.matches(":focus-visible") && !gallery.contains(event.relatedTarget)) setPlaying(false);
  });
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) setPlaying(false);
  });

  controls.hidden = false;
  gallery.classList.add("is-ready");
  schedule();

  return (messages) => {
    for (const { photo, name, title, button } of slides) {
      const label = messages?.dishes[photo][0] ?? name;
      title.textContent = label;
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    pauseLabel = messages?.ui.galleryPause ?? "暫停輪播";
    playLabel = messages?.ui.galleryPlay ?? "播放輪播";
    updatePlayback();
  };
}
