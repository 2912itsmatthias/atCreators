(function () {
  var storageKey = "atcreators_cookie_consent";
  var bannerId = "atcreators-cookie-banner";
  var messages = {
    en: {
      label: "Cookie preferences",
      description: "We use local storage to remember your language and preferences. Optional analytics will only load if you consent.",
      essential: "Essential only",
      accept: "Accept"
    },
    es: {
      label: "Preferencias de cookies",
      description: "Usamos almacenamiento local para recordar el idioma y tus preferencias. Solo cargaremos analítica si aceptas las cookies opcionales.",
      essential: "Solo esenciales",
      accept: "Aceptar"
    }
  };

  function getLanguage() {
    return document.documentElement.lang === "es" ? "es" : "en";
  }

  function getConsent() {
    try {
      return localStorage.getItem(storageKey);
    } catch (_) {
      return null;
    }
  }

  function setConsent(value) {
    try {
      localStorage.setItem(storageKey, value);
    } catch (_) {}
  }

  function activateConsent(value) {
    document.documentElement.dataset.cookieConsent = value;
    window.dispatchEvent(new CustomEvent("atcreators:consent", { detail: { consent: value } }));
  }

  function closeBanner() {
    var banner = document.getElementById(bannerId);
    if (banner) banner.remove();
  }

  function saveConsent(value) {
    setConsent(value);
    activateConsent(value);
    closeBanner();
  }

  function openBanner() {
    closeBanner();
    var dictionary = messages[getLanguage()];
    var banner = document.createElement("aside");
    banner.id = bannerId;
    banner.className = "cookie-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", dictionary.label);
    banner.innerHTML =
      "<p>" + dictionary.description + "</p>" +
      '<div class="cookie-banner-actions">' +
      '<button type="button" data-cookie-choice="essential">' + dictionary.essential + "</button>" +
      '<button type="button" class="cookie-accept" data-cookie-choice="all">' + dictionary.accept + "</button>" +
      '</div>';
    banner.querySelectorAll("[data-cookie-choice]").forEach(function (button) {
      button.addEventListener("click", function () {
        saveConsent(button.dataset.cookieChoice);
      });
    });
    document.body.appendChild(banner);
  }

  var current = getConsent();
  if (current === "all" || current === "essential") {
    activateConsent(current);
  } else {
    openBanner();
  }

  var preferencesButton = document.getElementById("cookie-preferences");
  if (preferencesButton) {
    preferencesButton.addEventListener("click", openBanner);
  }

  window.addEventListener("atcreators:language", function () {
    if (document.getElementById(bannerId)) openBanner();
  });
})();
