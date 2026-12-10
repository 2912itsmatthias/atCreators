const STORAGE_LANG_KEY = "atcreators_lang";
const CONTACT_EMAIL = "pdcstudios.team@gmail.com";
const MISSING_CONTEXT_MESSAGES = {
  es: "Aún no hay información para mostrar. Espera un momento o avisa al equipo.",
  en: "We don't have any information to show yet. Please wait or notify the team."
};

const TRANSLATIONS = {
  es: {
    pageTitle: "atCreators — Polilla Doméstica Creative Studios",
    navMain: "Navegación principal",
    skipToContent: "Saltar al contenido",
    langSwitcher: "Selector de idioma",
    navHub: "Hub",
    navPartners: "Partners",
    navBuilder: "Builder",
    builderHint: "Abre el Builder para crear la página de tu perfil. No necesitas cuenta.",
    langEsHint: "Cambia el sitio a español.",
    langEnHint: "Cambia el sitio a inglés.",
    hubEyebrow: "Comunidad de creadores sin fronteras",
    hubTitle: "Hub",
    studioName: "Polilla Doméstica Creative Studios",
    hubIntro: "Conectamos creadores de todo el mundo para colaborar, crear proyectos y compartir ideas.",
    explorePartners: "Conoce a nuestros Partners",
    explorePartnersHint: "Abre el directorio con los perfiles publicados.",
    joinPartners: "Cómo sumarse",
    joinPartnersHint: "Te lleva a los pasos para postularte como Partner.",
    hubToc: "Apartados del Hub",
    tocWhatIs: "1. Qué es atCreators",
    tocPartnerMeaning: "2. Qué significa ser un @Partner",
    tocTeam: "3. Sobre el equipo",
    tocHowToJoin: "4. Cómo ser @Partner",
    tocSocial: "5. Redes sociales",
    tocContact: "6. Contacto directo",
    whatIsTitle: "1. Qué es atCreators",
    whatIsParagraphs: [
      "¡Te damos la bienvenida, partner! Somos Polilla Doméstica Creative Studios y llevamos dos años trabajando en este proyecto. ¿Te interesa atCreators?",
      "Somos atCreators, una comunidad sin fronteras. Buscamos trabajar con creadores de todo el mundo, sin importar su región, género o cantidad de seguidores o visitas. Nos enfocamos en encontrar personas con quienes colaborar cada día, proponer proyectos y organizar eventos sociales. No prometemos un «aumento de visitas» solo por unirte: no somos una agencia de streaming, y desde luego no mentimos.",
      "El futuro no parece brillante para nosotros ahora mismo. El algoritmo juega en nuestra contra, las plataformas se vuelven más hostiles y la saturación del mercado frena el talento independiente. Pero podemos cambiar eso.",
      "No pretendemos encajar en el sistema actual; buscamos construir un espacio alternativo donde pongamos nuestras propias reglas. Hoy somos un eslabón en la cadena, pero mañana seremos el puente que permita a miles de creadores, desarrolladores, músicos y artistas avanzar sin miedo y con total libertad."
    ],
    partnerMeaningTitle: "2. Qué significa ser un @Partner",
    partnerMeaningParagraphs: [
      "Si eres creador y te gustaría sumarte al equipo, puedes postularte hoy mismo: no hay restricciones por género ni por país. Con menores de edad tomamos distancia por nuestras políticas y por la legislación de cada región: una postulación de alguien menor de 18 años se evalúa caso por caso, puede requerir la autorización de un adulto responsable y tiene menos probabilidades de ser aceptada, aunque no está descartada.",
      "El Programa de Partners está pensado para quienes quieren ser parte integral del proyecto; no todo el mundo clasifica. El programa te permite aparecer en nuestro sitio web, participar en nuestros eventos y socializar con otros integrantes del programa."
    ],
    teamTitle: "3. Sobre el equipo",
    teamParagraphs: [
      "Somos Polilla Doméstica Creative Studios, un pequeño equipo de Uruguay donde desarrollamos todo tipo de cosas. No tenemos límites cerrados: si queremos, hacemos videojuegos, pero también hacemos casi cualquier otra cosa.",
      "El equipo está liderado actualmente por Mathias Nicolás (ItsMatthias), nuestro desarrollador principal y fuente de creatividad."
    ],
    howToJoinTitle: "4. Cómo ser @Partner",
    howToJoinParagraphs: [
      "Puedes enviarnos un correo electrónico rápidamente: solo tienes que rellenar los campos del enlace mailto."
    ],
    applyBtn: "Enviar solicitud por correo (pdcstudios.team@gmail.com)",
    applyHint: "Abre tu aplicación de correo con los datos ya escritos.",
    mailDraft: {
      subject: "Postulación Partner Program — atCreators",
      body: [
        "Hola equipo de Polilla Doméstica Creative Studios,",
        "",
        "Quiero postularme para ser @Partner en atCreators.",
        "",
        "Handle (@usuario):",
        "Nombre:",
        "Edad:",
        "Categoría o actividad:",
        "Enlaces y presentación:"
      ].join("\n")
    },
    socialTitle: "5. Redes sociales",
    contactTitle: "6. Contacto directo",
    contactLabel: "Correo oficial:",
    partnersTitle: "Partners",
    partnersSubtitle: "Directorio de creadores afiliados",
    viewPartnerSite: "Ver sitio",
    partnerProfileHint: "Abre el perfil completo de {handle}.",
    cookieHint: "Vuelve a abrir las opciones de cookies.",
    footerBrand: "atCreators — Polilla Doméstica Creative Studios",
    missingContext: MISSING_CONTEXT_MESSAGES.es
  },
  en: {
    pageTitle: "atCreators — Polilla Doméstica Creative Studios",
    navMain: "Main navigation",
    skipToContent: "Skip to content",
    langSwitcher: "Language switcher",
    navHub: "Hub",
    navPartners: "Partners",
    navBuilder: "Builder",
    builderHint: "Open the Builder to create your profile page. No account needed.",
    langEsHint: "Switch the site to Spanish.",
    langEnHint: "Switch the site to English.",
    hubEyebrow: "A borderless creator community",
    hubTitle: "Hub",
    studioName: "Polilla Doméstica Creative Studios",
    hubIntro: "We connect creators around the world to collaborate, build projects, and share ideas.",
    explorePartners: "Meet our Partners",
    explorePartnersHint: "Open the directory of published profiles.",
    joinPartners: "How to join",
    joinPartnersHint: "Takes you to the steps to apply as a Partner.",
    hubToc: "Hub sections",
    tocWhatIs: "1. What is atCreators",
    tocPartnerMeaning: "2. What does it mean to be an @Partner",
    tocTeam: "3. About the team",
    tocHowToJoin: "4. How to join as @Partner",
    tocSocial: "5. Social media",
    tocContact: "6. Direct contact",
    whatIsTitle: "1. What is atCreators",
    whatIsParagraphs: [
      "Welcome, partner! We're Polilla Doméstica Creative Studios, and we've been working on this project for the past two years. So, are you interested in atCreators?",
      "Well, we're atCreators, a borderless community. We plan to work with creators from all over the world, regardless of region, gender, or even the number of followers or views. We focus on finding people to work with every day, proposing projects, and hosting social events. We don't promise an \"increase in views\" just for joining us—we're not a streaming agency, and we're certainly not liars.",
      "The future doesn't look bright for us right now. The algorithm is working against us, platforms are becoming more hostile, and market saturation is stifling independent talent. But we can change that.",
      "We don't intend to fit into the current system; we intend to build an alternative space where we set the rules. Today we're a link in the chain, but tomorrow we'll be the bridge that allows thousands of creators, developers, musicians, and artists to move forward without fear and with complete freedom."
    ],
    partnerMeaningTitle: "2. What does it mean to be an @Partner",
    partnerMeaningParagraphs: [
      "If you're a creator and would like to join the team, you can apply today: there are no restrictions based on gender or country. With minors we keep our distance, because of our own policies and the law in each region: an application from someone under 18 is reviewed case by case, may require authorization from a parent or guardian, and is less likely to be accepted, though it is not ruled out.",
      "The Partner Program is for those who want to be an integral part of the project; not everyone qualifies. The program allows you to be featured on our website, participate in our events, and socialize with other members of the program."
    ],
    teamTitle: "3. About the team",
    teamParagraphs: [
      "We are Polilla Doméstica Creative Studios, a small team from Uruguay where we develop all sorts of things. We don't set strict limits—if we want to make games, we do, but we're also open to almost anything else.",
      "The team is currently led by Mathias Nicolás (ItsMatthias), our lead developer and source of creativity."
    ],
    howToJoinTitle: "4. How to join as @Partner",
    howToJoinParagraphs: [
      "You can quickly send us an email — just fill in the fields in the mailto link."
    ],
    applyBtn: "Send application via email (pdcstudios.team@gmail.com)",
    applyHint: "Opens your email app with the fields already filled in.",
    mailDraft: {
      subject: "Partner Program Application — atCreators",
      body: [
        "Hi Polilla Doméstica Creative Studios team,",
        "",
        "I would like to apply to become an @Partner in atCreators.",
        "",
        "Handle (@username):",
        "Name:",
        "Age:",
        "Category or activity:",
        "Links and introduction:"
      ].join("\n")
    },
    socialTitle: "5. Social media",
    contactTitle: "6. Direct contact",
    contactLabel: "Official email:",
    partnersTitle: "Partners",
    partnersSubtitle: "Affiliated creators directory",
    viewPartnerSite: "View site",
    partnerProfileHint: "Open {handle}'s full profile.",
    cookieHint: "Open the cookie options again.",
    footerBrand: "atCreators — Polilla Doméstica Creative Studios",
    missingContext: MISSING_CONTEXT_MESSAGES.en
  }
};

let currentLang = getInitialLanguage();

// tooltips.js asks the page for a key instead of duplicating the strings in the
// markup, so a language switch updates the hint without rebuilding the DOM.
window.atCreatorsTooltipText = function (key) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  return typeof dict[key] === "string" ? dict[key] : "";
};

const viewHub = document.getElementById("view-hub");
const viewPartners = document.getElementById("view-partners");
const partnersListEl = document.getElementById("partners-list");
const navLinks = document.querySelectorAll(".main-nav .nav-link");
const langButtons = document.querySelectorAll(".lang-btn");

// Storage can be unavailable (private mode, blocked cookies, hardened browsers)
// where merely touching localStorage throws. The site must keep working then.
function readStoredLanguage() {
  try {
    return localStorage.getItem(STORAGE_LANG_KEY);
  } catch (_) {
    return null;
  }
}

function storeLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  } catch (_) {
    // The chosen language still applies for this visit.
  }
}

function getInitialLanguage() {
  const saved = readStoredLanguage();
  if (saved === "es" || saved === "en") return saved;
  return "en";
}

function buildMailtoUrl(email, subject, body) {
  const params = new URLSearchParams({ subject, body });
  const query = params.toString().replace(/\+/g, "%20");
  return `mailto:${email}?${query}`;
}

function updateMailtoDraft(dict) {
  const mailtoLink = document.getElementById("mailto-apply-link");
  if (!mailtoLink || !dict.mailDraft) return;
  mailtoLink.href = buildMailtoUrl(
    CONTACT_EMAIL,
    dict.mailDraft.subject,
    dict.mailDraft.body
  );
}

function renderParagraphs(containerId, paragraphs) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = "";
  paragraphs.forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    container.appendChild(p);
  });
}

function applyLanguage(lang) {
  currentLang = lang === "en" ? "en" : "es";
  storeLanguage(currentLang);
  document.documentElement.lang = currentLang;

  const dict = TRANSLATIONS[currentLang];
  document.title = dict.pageTitle;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof dict[key] === "string") {
      el.textContent = dict[key];
    }
  });

  document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    const key = el.dataset.i18nAriaLabel;
    if (typeof dict[key] === "string") {
      el.setAttribute("aria-label", dict[key]);
    }
  });

  renderParagraphs("what-is-body", dict.whatIsParagraphs);
  renderParagraphs("partner-meaning-body", dict.partnerMeaningParagraphs);
  renderParagraphs("team-body", dict.teamParagraphs);
  renderParagraphs("how-to-join-body", dict.howToJoinParagraphs);
  updateMailtoDraft(dict);

  langButtons.forEach((btn) => {
    const isActive = btn.dataset.lang === currentLang;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });

  if (viewPartners.classList.contains("active")) {
    renderPartnersDirectory();
  }

  if (window.AtCreatorsTooltips) {
    window.AtCreatorsTooltips.refresh();
  }
}

function setActiveNav(routeName) {
  navLinks.forEach((link) => {
    const isMatch = link.dataset.route === routeName;
    link.classList.toggle("active", isMatch);
  });
}

function showView(activeView) {
  [viewHub, viewPartners].forEach((el) => {
    el.classList.toggle("active", el === activeView);
  });
}

function renderPartnersDirectory() {
  const dict = TRANSLATIONS[currentLang];
  const partnersData = Array.isArray(window.PARTNERS_DATA) ? window.PARTNERS_DATA : [];
  partnersListEl.innerHTML = "";

  if (partnersData.length === 0) {
    const emptyBox = document.createElement("div");
    emptyBox.className = "hub-card";

    const msg = document.createElement("p");
    msg.className = "missing-context";
    msg.textContent = dict.missingContext;

    emptyBox.appendChild(msg);
    partnersListEl.appendChild(emptyBox);
    return;
  }

  partnersData.forEach((partner) => {
    const card = document.createElement("article");
    card.className = "partner-card";
    card.setAttribute("role", "listitem");

    const cardLink = document.createElement("a");
    cardLink.className = "partner-card-link";
    cardLink.href = partner.url || `./partners/${encodeURIComponent(partner.slug)}/index.html`;

    const handle = partner.handle || `@${partner.slug}`;
    // The card already reads as a link; the hint explains where it goes.
    cardLink.dataset.tooltip = dict.partnerProfileHint.replace("{handle}", handle);

    const avatarBox = document.createElement("div");
    avatarBox.className = "partner-avatar-box";
    if (partner.avatar) {
      const img = document.createElement("img");
      img.src = partner.avatar;
      img.alt = partner.handle || partner.slug || "Partner";
      img.loading = "lazy";
      avatarBox.appendChild(img);
    } else {
      avatarBox.textContent = "@";
    }

    const infoBox = document.createElement("div");
    infoBox.className = "partner-info";

    if (partner.banner) {
      const bannerBg = document.createElement("div");
      bannerBg.className = "partner-banner-bg";
      bannerBg.style.backgroundImage = `url("${partner.banner}")`;
      infoBox.appendChild(bannerBg);
    }

    const handleEl = document.createElement("div");
    handleEl.className = "partner-handle";
    handleEl.textContent = partner.handle || `@${partner.slug}`;
    infoBox.appendChild(handleEl);

    const nameEl = document.createElement("div");
    nameEl.className = "partner-name";
    if (partner.name) {
      nameEl.textContent = partner.name;
    }
    infoBox.appendChild(nameEl);

    const tagsEl = document.createElement("div");
    tagsEl.className = "partner-tags";
    (Array.isArray(partner.tags) ? partner.tags : []).forEach((tagId) => {
      const tag = (window.PARTNER_TAGS || []).find((item) => item.id === tagId);
      if (!tag) return;
      const tagEl = document.createElement("span");
      tagEl.className = "partner-tag";
      tagEl.textContent = tag[currentLang];
      tagsEl.appendChild(tagEl);
    });
    if (tagsEl.childElementCount > 0) infoBox.appendChild(tagsEl);

    const actionBox = document.createElement("div");
    actionBox.className = "partner-action";

    const actionLabel = document.createElement("span");
    actionLabel.className = "partner-link";
    actionLabel.textContent = dict.viewPartnerSite;
    actionBox.appendChild(actionLabel);

    const actionArrow = document.createElement("span");
    actionArrow.className = "partner-action-arrow";
    actionArrow.setAttribute("aria-hidden", "true");
    actionArrow.textContent = "↗";
    actionBox.appendChild(actionArrow);

    cardLink.appendChild(avatarBox);
    cardLink.appendChild(infoBox);
    cardLink.appendChild(actionBox);
    card.appendChild(cardLink);
    partnersListEl.appendChild(card);
  });
}

function updateRouteView(routeName) {
  if (routeName === "/partners") {
    setActiveNav("/partners");
    renderPartnersDirectory();
    showView(viewPartners);
    return;
  }

  setActiveNav("/hub");
  showView(viewHub);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let hasResolvedRoute = false;

function canTransitionRoutes() {
  return (
    typeof document.startViewTransition === "function" && !reducedMotion.matches
  );
}

function resolveRoute() {
  const cleanPath = (window.location.hash || "#/hub").replace(/^#/, "");

  // In-page anchors (#sec-...) only scroll. They must not replay the page
  // animation or drop a curtain over the section being read.
  if (!cleanPath.startsWith("/")) {
    updateRouteView("/hub");
    return;
  }

  const routeName = cleanPath === "/partners" ? "/partners" : "/hub";
  const commit = () => updateRouteView(routeName);

  if (hasResolvedRoute && canTransitionRoutes()) {
    if (window.AtCreatorsTooltips) window.AtCreatorsTooltips.hide();
    // Keep the fallback animation for the first paint. From the first real
    // transition on, the API owns the change and view-enter must not replay.
    document.documentElement.classList.add("vt-capable");
    try {
      const transition = document.startViewTransition(commit);
      // `ready` rejects when a newer transition replaces this one, and
      // `finished` rejects when the document skips it. Both must be handled or
      // the console reports an unhandled promise rejection on rapid clicks.
      transition.ready.catch(function () {});
      transition.finished.catch(function () {});
      hasResolvedRoute = true;
      return;
    } catch (error) {
      // A transition can be refused while another one is running, or when the
      // document is hidden. The route still has to change.
      document.documentElement.classList.remove("vt-capable");
    }
  }

  commit();
  hasResolvedRoute = true;
}

const skipLink = document.querySelector(".skip-link");
if (skipLink) {
  // Move focus without touching the route: "#main-content" is not a route, and
  // letting the hash change would send a visitor on "Partners" back to the Hub.
  skipLink.addEventListener("click", (event) => {
    const main = document.getElementById("main-content");
    if (!main) return;
    event.preventDefault();
    main.focus();
  });
}

langButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    applyLanguage(btn.dataset.lang);
  });
});

window.addEventListener("hashchange", resolveRoute);
window.addEventListener("DOMContentLoaded", () => {
  applyLanguage(currentLang);
  resolveRoute();
});