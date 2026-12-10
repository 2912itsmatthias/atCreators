"""Interaction checks: tooltips, the cookie popover and view transitions.

These do not try to reproduce a browser. They pin the contracts that make the
interactions safe: important controls describe themselves, hints can be dismissed
from the keyboard, the cookie options have a fallback, and navigation still works
when the View Transitions API is missing or motion is reduced.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "atcreators" / "index.html"
APP = ROOT / "atcreators" / "app.js"
STYLES = ROOT / "atcreators" / "styles.css"
TOOLTIPS = ROOT / "atcreators" / "tooltips.js"
COOKIES = ROOT / "atcreators" / "cookies.js"
BUILDER = ROOT / "builder" / "builder.html"


class TooltipMarkupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = INDEX.read_text(encoding="utf-8")
        cls.app = APP.read_text(encoding="utf-8")
        cls.tooltips = TOOLTIPS.read_text(encoding="utf-8")

    def test_important_controls_carry_a_hint(self) -> None:
        expected = {
            "explorePartnersHint": "hero action to the directory",
            "joinPartnersHint": "hero action to the application steps",
            "applyHint": "application mailto",
            "builderHint": "Builder navigation",
            "langEsHint": "Spanish language button",
            "langEnHint": "English language button",
            "cookieHint": "cookie preferences button",
        }
        for key, description in expected.items():
            with self.subTest(description=description):
                self.assertIn(f'data-tooltip-key="{key}"', self.html)

    def test_hints_are_defined_in_both_languages(self) -> None:
        for key in (
            "explorePartnersHint",
            "joinPartnersHint",
            "applyHint",
            "builderHint",
            "langEsHint",
            "langEnHint",
            "cookieHint",
            "partnerProfileHint",
        ):
            with self.subTest(key=key):
                occurrences = len(re.findall(rf"^\s+{key}:", self.app, re.MULTILINE))
                self.assertEqual(occurrences, 2, f"{key} needs a Spanish and an English string")

    def test_partner_cards_describe_their_destination(self) -> None:
        self.assertIn('partnerProfileHint.replace("{handle}", handle)', self.app)
        self.assertIn("cardLink.dataset.tooltip", self.app)

    def test_script_is_loaded_after_the_app(self) -> None:
        self.assertIn('<script src="tooltips.js"></script>', self.html)
        self.assertLess(self.html.index('<script src="app.js">'), self.html.index('<script src="tooltips.js">'))


class TooltipBehaviourTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.source = TOOLTIPS.read_text(encoding="utf-8")

    def test_bubble_is_a_tooltip_not_a_dialog(self) -> None:
        self.assertIn('setAttribute("role", "tooltip")', self.source)

    def test_it_is_announced_as_a_description(self) -> None:
        self.assertIn('setAttribute("aria-describedby"', self.source)
        self.assertIn('removeAttribute("aria-describedby")', self.source)
        self.assertIn("WeakMap", self.source, "existing descriptions must be restored")

    def test_it_opens_on_hover_and_on_keyboard_focus(self) -> None:
        self.assertIn('"pointerover"', self.source)
        self.assertIn('"focusin"', self.source)

    def test_escape_dismisses_without_moving_focus(self) -> None:
        self.assertIn('event.key !== "Escape"', self.source)
        self.assertIn("dismissedTarget", self.source)

    def test_pointer_can_move_onto_the_bubble(self) -> None:
        self.assertIn('tooltip.addEventListener("pointerenter", cancelHide)', self.source)
        self.assertIn("pointer-events:auto", self.source)

    def test_hint_follows_the_scroll_and_the_language(self) -> None:
        self.assertIn('"scroll",', self.source)
        self.assertIn("if (activeTarget) position(activeTarget);", self.source)
        self.assertIn("atCreatorsTooltipText", self.source)
        self.assertIn('document.documentElement.lang', self.source)

    def test_reduced_motion_removes_the_tooltip_transition(self) -> None:
        self.assertIn("prefers-reduced-motion:reduce", self.source)


class ViewTransitionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.app = APP.read_text(encoding="utf-8")
        cls.styles = STYLES.read_text(encoding="utf-8")

    def test_routes_use_the_view_transitions_api(self) -> None:
        self.assertIn("document.startViewTransition(commit)", self.app)
        self.assertIn("prefers-reduced-motion: reduce", self.app)

    def test_in_page_anchors_do_not_replay_the_curtain(self) -> None:
        self.assertIn('if (!cleanPath.startsWith("/"))', self.app)

    def test_there_is_a_fallback_without_the_api(self) -> None:
        # The try/catch commits the route even when a transition is refused.
        self.assertIn("} catch (error) {", self.app)
        self.assertIn("commit();", self.app)
        self.assertIn("reducedMotion.matches", self.app)
        self.assertIn("@keyframes view-enter", self.styles)

    def test_curtain_and_shared_title_are_defined(self) -> None:
        self.assertIn("@supports (view-transition-name: none)", self.styles)
        self.assertIn(".vt-capable .view.active", self.styles)
        self.assertIn('classList.add("vt-capable")', self.app)
        self.assertIn("view-transition-name: page-title", self.styles)
        self.assertIn("::view-transition-new(root)", self.styles)
        self.assertIn("clip-path: inset(100% 0 0 0)", self.styles)

    def test_reduced_motion_cancels_the_transition_pseudos(self) -> None:
        reduced = self.styles.split("@media (prefers-reduced-motion: reduce)", 1)[1]
        self.assertIn("::view-transition-new(*)", reduced)
        self.assertIn("animation: none !important", reduced)


class CookiePopoverTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.source = COOKIES.read_text(encoding="utf-8")
        cls.html = INDEX.read_text(encoding="utf-8")

    def test_preferences_open_in_a_popover(self) -> None:
        self.assertIn('panel.setAttribute("popover", "auto")', self.source)
        self.assertIn("panel.showPopover()", self.source)
        self.assertIn('"aria-expanded"', self.source)

    def test_it_falls_back_to_the_banner(self) -> None:
        self.assertIn("function supportsPopover()", self.source)
        self.assertIn("openBanner();", self.source)
        self.assertIn('banner.setAttribute("role", "dialog")', self.source)

    def test_footer_button_is_wired_for_assistive_technology(self) -> None:
        self.assertIn('setAttribute("aria-haspopup", "dialog")', self.source)
        self.assertIn('setAttribute("aria-controls", popoverId)', self.source)
        self.assertIn('id="cookie-preferences"', self.html)

    def test_popover_is_positioned_and_bilingual(self) -> None:
        self.assertIn("function positionPopover(", self.source)
        self.assertIn("atcreators:language", self.source)
        self.assertIn('window.addEventListener("resize"', self.source)


class BuilderTooltipTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.source = BUILDER.read_text(encoding="utf-8")

    def test_builder_uses_the_shared_tooltip_file(self) -> None:
        self.assertIn('<script src="../atcreators/tooltips.js"></script>', self.source)

    def test_export_buttons_explain_themselves_in_both_languages(self) -> None:
        export_zip = self.source[self.source.index('id="export-zip"') :]
        export_zip = export_zip[: export_zip.index(">")]
        self.assertIn("data-tooltip-es=", export_zip)
        self.assertIn("data-tooltip-en=", export_zip)

        save_json = self.source[self.source.index('id="export-json"') :]
        save_json = save_json[: save_json.index(">")]
        self.assertIn("data-tooltip-es=", save_json)
        self.assertIn("data-tooltip-en=", save_json)


if __name__ == "__main__":
    unittest.main()
