(function () {
  var storageKey = "atcreators_cookie_consent";
  var bannerId = "atcreators-cookie-banner";
  var popoverId = "atcreators-cookie-popover";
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

  var preferencesButton = document.getElementById("cookie-preferences");
  var popoverAnchor = null;

  // The footer is pinned to the bottom of the viewport, so the first-visit
  // notice has to sit above it instead of covering the contact and legal links.
  function syncFooterInset() {
    var footer = document.querySelector(".site-footer");
    if (!footer) return;
    var height = Math.round(footer.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--footer-h", height + "px");
  }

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

  function supportsPopover() {
    return (
      typeof HTMLElement !== "undefined" &&
      typeof HTMLElement.prototype.showPopover === "function"
    );
  }

  function isPopoverOpen(panel) {
    try {
      return panel.matches(":popover-open");
    } catch (_) {
      return false;
    }
  }

  function closeBanner() {
    var banner = document.getElementById(bannerId);
    if (banner) banner.remove();
  }

  function closePopover(restoreFocus) {
    var panel = document.getElementById(popoverId);
    if (!panel) return;
    var wasOpen = isPopoverOpen(panel);
    if (wasOpen) panel.hidePopover();
    if (wasOpen && restoreFocus && preferencesButton) {
      preferencesButton.focus({ preventScroll: true });
    }
    if (preferencesButton) preferencesButton.setAttribute("aria-expanded", "false");
  }

  function saveConsent(value) {
    setConsent(value);
    activateConsent(value);

    var panel = document.getElementById(popoverId);
    var fromPopover = Boolean(panel && isPopoverOpen(panel));
    closeBanner();
    closePopover(false);
    if (fromPopover && preferencesButton) {
      preferencesButton.focus({ preventScroll: true });
    }
  }

  function buildActions(dictionary) {
    var actions = document.createElement("div");
    actions.className = "cookie-banner-actions";

    [
      { value: "essential", label: dictionary.essential, className: "" },
      { value: "all", label: dictionary.accept, className: "cookie-accept" }
    ].forEach(function (choice) {
      var button = document.createElement("button");
      button.type = "button";
      button.dataset.cookieChoice = choice.value;
      if (choice.className) button.className = choice.className;
      button.textContent = choice.label;
      button.addEventListener("click", function () {
        saveConsent(choice.value);
      });
      actions.appendChild(button);
    });

    return actions;
  }

  function openBanner() {
    closeBanner();
    closePopover(false);
    syncFooterInset();

    var dictionary = messages[getLanguage()];
    var banner = document.createElement("aside");
    banner.id = bannerId;
    banner.className = "cookie-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", dictionary.label);

    var description = document.createElement("p");
    description.textContent = dictionary.description;
    banner.appendChild(description);
    banner.appendChild(buildActions(dictionary));
    document.body.appendChild(banner);
  }

  function ensurePopover() {
    var panel = document.getElementById(popoverId);
    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = popoverId;
    panel.className = "cookie-popover";
    panel.setAttribute("popover", "auto");
    panel.setAttribute("role", "dialog");
    panel.addEventListener("toggle", function (event) {
      if (preferencesButton) {
        preferencesButton.setAttribute(
          "aria-expanded",
          event.newState === "open" ? "true" : "false"
        );
      }
    });
    document.body.appendChild(panel);
    return panel;
  }

  function positionPopover(panel, anchor) {
    if (!anchor) return;
    var rect = anchor.getBoundingClientRect();
    var box = panel.getBoundingClientRect();
    var gap = 10;

    var left = rect.right - box.width;
    left = Math.max(12, Math.min(left, window.innerWidth - box.width - 12));

    var top = rect.top - box.height - gap;
    if (top < 12) top = rect.bottom + gap;
    if (top + box.height > window.innerHeight - 12) {
      top = Math.max(12, window.innerHeight - box.height - 12);
    }

    panel.style.left = Math.round(left) + "px";
    panel.style.top = Math.round(top) + "px";
  }

  // A popover anchored to the footer button instead of a banner that covers the
  // page. Escape and clicking outside close it for free; the banner stays as the
  // fallback and as the first-visit notice.
  function openPopover(anchor) {
    if (!supportsPopover()) {
      openBanner();
      return;
    }

    closeBanner();
    var dictionary = messages[getLanguage()];
    var panel = ensurePopover();
    popoverAnchor = anchor || preferencesButton;
    panel.setAttribute("aria-label", dictionary.label);

    while (panel.firstChild) panel.removeChild(panel.firstChild);
    var description = document.createElement("p");
    description.textContent = dictionary.description;
    panel.appendChild(description);
    panel.appendChild(buildActions(dictionary));

    if (!isPopoverOpen(panel)) panel.showPopover();
    positionPopover(panel, popoverAnchor);

    var firstChoice = panel.querySelector("[data-cookie-choice]");
    if (firstChoice) firstChoice.focus({ preventScroll: true });
  }

  var current = getConsent();
  if (current === "all" || current === "essential") {
    activateConsent(current);
  } else {
    openBanner();
  }
  syncFooterInset();

  if (preferencesButton) {
    if (supportsPopover()) ensurePopover();
    preferencesButton.setAttribute("aria-haspopup", "dialog");
    preferencesButton.setAttribute("aria-controls", popoverId);
    preferencesButton.setAttribute("aria-expanded", "false");
    preferencesButton.addEventListener("click", function () {
      if (supportsPopover()) openPopover(preferencesButton);
      else openBanner();
    });
  }

  // Closing with Escape returns the keyboard user to the button that opened the
  // dialog. Light dismiss (clicking elsewhere) leaves focus where the click went.
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var panel = document.getElementById(popoverId);
    if (!panel || !isPopoverOpen(panel)) return;
    event.preventDefault();
    closePopover(true);
  });

  window.addEventListener("atcreators:language", function () {
    syncFooterInset();
    if (document.getElementById(bannerId)) openBanner();
    var panel = document.getElementById(popoverId);
    if (panel && isPopoverOpen(panel)) {
      openPopover(popoverAnchor || preferencesButton);
    }
  });

  window.addEventListener("resize", function () {
    syncFooterInset();
    var panel = document.getElementById(popoverId);
    if (panel && isPopoverOpen(panel)) {
      positionPopover(panel, popoverAnchor || preferencesButton);
    }
  });

  window.addEventListener(
    "scroll",
    function () {
      var panel = document.getElementById(popoverId);
      if (panel && isPopoverOpen(panel)) {
        positionPopover(panel, popoverAnchor || preferencesButton);
      }
    },
    true
  );
})();
