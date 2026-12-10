/*
 * Accessible tooltips for the important controls of the site.
 *
 * A tooltip here is a short description, never the only name of a control: the
 * element keeps its own text or aria-label. It appears on hover and on keyboard
 * focus, can be dismissed with Escape without moving the pointer, stays visible
 * while the pointer is over the bubble, and is announced through
 * aria-describedby. Text can come from a key resolved by the page
 * (window.atCreatorsTooltipText) or from data-tooltip / data-tooltip-es /
 * data-tooltip-en attributes, so the Builder can reuse this file as it is.
 */
(function () {
  "use strict";

  var TOOLTIP_ID = "atcreators-tooltip";
  var SHOW_DELAY = 90;
  var HIDE_DELAY = 140;
  var SELECTOR =
    "[data-tooltip-key], [data-tooltip], [data-tooltip-es], [data-tooltip-en]";

  var tooltip = null;
  var activeTarget = null;
  var dismissedTarget = null;
  var describedBy = new WeakMap();
  var showTimer = 0;
  var hideTimer = 0;

  function ensureTooltip() {
    if (tooltip) return tooltip;

    tooltip = document.createElement("div");
    tooltip.id = TOOLTIP_ID;
    tooltip.className = "site-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.hidden = true;
    tooltip.addEventListener("pointerenter", cancelHide);
    tooltip.addEventListener("pointerleave", function () {
      scheduleHide(activeTarget);
    });
    document.body.appendChild(tooltip);

    injectStyles();
    return tooltip;
  }

  function injectStyles() {
    if (document.getElementById(TOOLTIP_ID + "-styles")) return;
    var style = document.createElement("style");
    style.id = TOOLTIP_ID + "-styles";
    style.textContent = [
      "#" + TOOLTIP_ID + "{position:fixed;z-index:9999;max-width:min(280px,calc(100vw - 24px));",
      "padding:.45rem .62rem;border:1px solid #2b3240;border-radius:7px;background:#0b0e13;",
      "color:#eef1f6;font:500 .78rem/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;",
      "box-shadow:0 12px 30px rgba(0,0,0,.45);pointer-events:auto;opacity:0;",
      "transform:translateY(2px);transition:opacity 120ms ease,transform 120ms ease}",
      "#" + TOOLTIP_ID + "[hidden]{display:none}",
      "#" + TOOLTIP_ID + ".is-visible{opacity:1;transform:none}",
      "#" + TOOLTIP_ID + "::before{content:'';position:absolute;left:var(--caret-x,50%);",
      "bottom:-5px;width:9px;height:9px;background:#0b0e13;transform:translateX(-50%) rotate(45deg);",
      "border-right:1px solid #2b3240;border-bottom:1px solid #2b3240}",
      "#" + TOOLTIP_ID + '[data-placement="bottom"]::before{top:-5px;bottom:auto;',
      "border:0;border-left:1px solid #2b3240;border-top:1px solid #2b3240}",
      "@media (prefers-reduced-motion:reduce){#" + TOOLTIP_ID + "{transition:none}}"
    ].join("");
    document.head.appendChild(style);
  }

  function currentLanguage() {
    return document.documentElement.lang === "es" ? "es" : "en";
  }

  function textFor(target) {
    var key = target.getAttribute("data-tooltip-key");
    if (key) {
      if (typeof window.atCreatorsTooltipText === "function") {
        var resolved = window.atCreatorsTooltipText(key);
        if (resolved) return resolved;
      }
      return "";
    }

    var language = currentLanguage();
    var other = language === "es" ? "en" : "es";
    return (
      target.getAttribute("data-tooltip-" + language) ||
      target.getAttribute("data-tooltip-" + other) ||
      target.getAttribute("data-tooltip") ||
      ""
    );
  }

  function position(target) {
    var rect = target.getBoundingClientRect();
    var box = tooltip.getBoundingClientRect();
    var gap = 9;
    var left = rect.left + rect.width / 2 - box.width / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - box.width - 8));

    var top = rect.top - box.height - gap;
    var placement = "top";
    if (top < 8) {
      top = rect.bottom + gap;
      placement = "bottom";
    }

    var caret = rect.left + rect.width / 2 - left;
    caret = Math.max(12, Math.min(caret, box.width - 12));

    tooltip.style.left = Math.round(left) + "px";
    tooltip.style.top = Math.round(top) + "px";
    tooltip.style.setProperty("--caret-x", Math.round(caret) + "px");
    tooltip.setAttribute("data-placement", placement);
  }

  function show(target) {
    if (!target || target === dismissedTarget) return;
    var text = textFor(target);
    if (!text) return;

    ensureTooltip();
    if (activeTarget && activeTarget !== target) hideNow();

    activeTarget = target;
    tooltip.textContent = text;
    tooltip.hidden = false;

    if (!describedBy.has(target)) {
      describedBy.set(target, target.getAttribute("aria-describedby") || "");
    }
    var original = describedBy.get(target);
    target.setAttribute(
      "aria-describedby",
      original ? original + " " + TOOLTIP_ID : TOOLTIP_ID
    );

    position(target);
    // Let the browser apply the initial opacity before transitioning in.
    void tooltip.offsetWidth;
    tooltip.classList.add("is-visible");
  }

  function hideNow() {
    window.clearTimeout(showTimer);
    window.clearTimeout(hideTimer);

    if (activeTarget) {
      var original = describedBy.get(activeTarget);
      if (original) {
        activeTarget.setAttribute("aria-describedby", original);
      } else {
        activeTarget.removeAttribute("aria-describedby");
      }
      describedBy.delete(activeTarget);
      activeTarget = null;
    }

    if (tooltip) {
      tooltip.classList.remove("is-visible");
      tooltip.hidden = true;
    }
  }

  function cancelHide() {
    window.clearTimeout(hideTimer);
  }

  function scheduleShow(target) {
    if (!target || target === dismissedTarget) return;
    cancelHide();
    window.clearTimeout(showTimer);
    showTimer = window.setTimeout(function () {
      show(target);
    }, SHOW_DELAY);
  }

  function scheduleHide(target) {
    window.clearTimeout(showTimer);
    if (!target || target !== activeTarget) return;
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hideNow, HIDE_DELAY);
  }

  function targetFrom(node) {
    if (!node || typeof node.closest !== "function") return null;
    return node.closest(SELECTOR);
  }

  document.addEventListener("pointerover", function (event) {
    var target = targetFrom(event.target);
    if (!target) return;
    if (event.relatedTarget && target.contains(event.relatedTarget)) return;
    scheduleShow(target);
  });

  document.addEventListener("pointerout", function (event) {
    var target = targetFrom(event.target);
    if (!target) return;
    if (event.relatedTarget && target.contains(event.relatedTarget)) return;
    if (event.relatedTarget === tooltip) {
      cancelHide();
      return;
    }
    scheduleHide(target);
    if (target === dismissedTarget) dismissedTarget = null;
  });

  document.addEventListener("focusin", function (event) {
    var target = targetFrom(event.target);
    if (!target) return;
    window.clearTimeout(showTimer);
    show(target);
  });

  document.addEventListener("focusout", function (event) {
    var target = targetFrom(event.target);
    if (!target) return;
    if (event.relatedTarget && target.contains(event.relatedTarget)) return;
    scheduleHide(target);
    if (target === dismissedTarget) dismissedTarget = null;
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !activeTarget) return;
    dismissedTarget = activeTarget;
    hideNow();
  });

  document.addEventListener("click", function (event) {
    // A click means the hint did its job; do not leave it floating over the
    // destination after the page under it changes.
    if (activeTarget) hideNow();
    if (targetFrom(event.target)) dismissedTarget = null;
  });

  window.addEventListener(
    "scroll",
    function () {
      // Keep the hint attached to its control instead of dismissing it: focusing
      // a control can scroll the page, and that should not hide the hint.
      if (activeTarget) position(activeTarget);
    },
    true
  );
  window.addEventListener("resize", function () {
    if (activeTarget) position(activeTarget);
  });

  window.AtCreatorsTooltips = {
    hide: hideNow,
    refresh: function () {
      if (!activeTarget) return;
      if (!activeTarget.isConnected) {
        hideNow();
        return;
      }
      var text = textFor(activeTarget);
      if (!text) {
        hideNow();
        return;
      }
      tooltip.textContent = text;
      position(activeTarget);
    }
  };

  // The Builder switches language without rebuilding the page; keep a visible
  // hint in the language the page just moved to.
  if (typeof MutationObserver === "function") {
    new MutationObserver(function () {
      if (activeTarget) window.AtCreatorsTooltips.refresh();
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"]
    });
  }
})();
