"""Checks for the institutional policies published with the site.

The pages are static and share the site-language dictionary, so the tests focus
on three failure modes: a page that is not linked, a key that exists in only one
language, and a policy that silently loses a rule the program promised to keep.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "atcreators"
LANGUAGE_FILE = SITE / "site-language.js"
SITEMAP = ROOT / "sitemap.xml"

PAGES = {
    "policies.html": "policiesHeading",
    "conduct.html": "conductHeading",
    "moderation.html": "moderationHeading",
    "minors.html": "minorsHeading",
    "faq.html": "faqHeading",
    "maintenance.html": "maintenanceHeading",
    "changelog.html": "changelogHeading",
}


def translation_block(source: str, language: str) -> str:
    start = source.index(f"    {language}: {{")
    return source[start:source.index("\n    }", start)]


def translation_keys(source: str, language: str) -> set[str]:
    block = translation_block(source, language)
    return set(re.findall(r"^\s{6}([A-Za-z0-9_]+):", block, re.MULTILINE))


def translation_value(source: str, language: str, key: str) -> str:
    block = translation_block(source, language)
    match = re.search(rf'^\s{{6}}{re.escape(key)}: "((?:[^"\\]|\\.)*)"', block, re.MULTILINE)
    return match.group(1) if match else ""


class InstitutionalPageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.language = LANGUAGE_FILE.read_text(encoding="utf-8")
        cls.english = translation_keys(cls.language, "en")
        cls.spanish = translation_keys(cls.language, "es")

    def test_every_page_exists_and_uses_the_shared_layout(self) -> None:
        for filename, heading in PAGES.items():
            with self.subTest(page=filename):
                html = (SITE / filename).read_text(encoding="utf-8")
                self.assertIn('<html lang="en">', html)
                self.assertIn(f'<h1 data-i18n="{heading}">', html)
                self.assertEqual(html.count("<h1"), 1, "one h1 per page")
                self.assertIn('src="site-language.js"', html)
                self.assertIn('href="policies.html"', html, "the policy index stays one click away")
                self.assertIn('<meta name="description"', html)
                self.assertIn('rel="canonical"', html)
                self.assertIn('<main class="container main-content">', html)

    def test_every_used_key_exists_in_both_languages(self) -> None:
        attributes = ("data-i18n", "data-i18n-title", "data-i18n-description", "data-i18n-alt", "data-i18n-aria-label")
        for filename in PAGES:
            html = (SITE / filename).read_text(encoding="utf-8")
            used = set()
            for attribute in attributes:
                used.update(re.findall(rf'{attribute}="([^"]+)"', html))
            self.assertTrue(used, f"{filename} must be translated")
            for key in sorted(used):
                with self.subTest(page=filename, key=key):
                    self.assertIn(key, self.english)
                    self.assertIn(key, self.spanish)

    def test_the_policy_index_links_every_document(self) -> None:
        index = (SITE / "policies.html").read_text(encoding="utf-8")
        for filename in PAGES:
            if filename == "policies.html":
                continue
            with self.subTest(page=filename):
                self.assertIn(f'href="{filename}"', index)
        for filename in ("terms.html", "privacy.html", "usage.html"):
            with self.subTest(page=filename):
                self.assertIn(f'href="{filename}"', index)

    def test_the_sitemap_lists_the_institutional_pages(self) -> None:
        sitemap = SITEMAP.read_text(encoding="utf-8")
        for filename in PAGES:
            with self.subTest(page=filename):
                self.assertIn(
                    f"<loc>https://2912itsmatthias.github.io/atCreators/atcreators/{filename}</loc>",
                    sitemap,
                )

    def test_terms_keep_the_three_ratings_and_the_new_rules(self) -> None:
        terms = (SITE / "terms.html").read_text(encoding="utf-8")
        for key in ("termsNotices", "termsRatings", "termsIntegrity", "termsIdentity"):
            with self.subTest(key=key):
                self.assertIn(f'data-i18n="{key}"', terms)

        ratings = translation_value(self.language, "en", "termsRatings")
        self.assertIn("level 1", ratings)
        self.assertIn("level 2", ratings)
        self.assertIn("level 3", ratings)
        self.assertIn("confirmed", ratings)

        integrity = translation_value(self.language, "en", "termsIntegrity")
        self.assertIn("substantially modified site", integrity)
        self.assertIn("officially approved", integrity)
        # The words the user asked for, in both languages.
        self.assertIn("sustancialmente", translation_value(self.language, "es", "termsIntegrity"))

        identity = translation_value(self.language, "en", "termsIdentity")
        self.assertIn("PDCS logo", identity)
        self.assertIn("Partner badge", identity)

    def test_the_minors_policy_covers_each_required_rule(self) -> None:
        html = (SITE / "minors.html").read_text(encoding="utf-8")
        for key in (
            "minorsScope",
            "minorsMinimum",
            "minorsActivities",
            "minorsAuthorization",
            "minorsData",
            "minorsZeroTolerance",
            "minorsReporting",
            "minorsEnforcement",
        ):
            with self.subTest(key=key):
                self.assertIn(f'data-i18n="{key}"', html)

        for language in ("en", "es"):
            with self.subTest(language=language):
                minimum = translation_value(self.language, language, "minorsMinimum")
                self.assertIn("16", minimum)
                self.assertIn("18", minimum)
                tolerance = translation_value(self.language, language, "minorsZeroTolerance")
                self.assertTrue(
                    "zero tolerance" in tolerance.lower() or "tolerancia cero" in tolerance.lower()
                )
                reporting = translation_value(self.language, language, "minorsReporting")
                self.assertIn("pdcstudios.team@gmail.com", reporting)
                scope = translation_value(self.language, language, "minorsScope")
                self.assertTrue(
                    "different policies" in scope.lower() or "políticas diferentes" in scope.lower()
                )

    def test_the_accessibility_document_matches_the_site(self) -> None:
        document = (ROOT / "ACCESSIBILITY.md").read_text(encoding="utf-8")
        self.assertNotIn("No skip link", document, "the skip link exists on the hub and on profiles")
        self.assertNotIn("Zoom above 200%", document)
        lowered = document.lower()
        for phrase in ("400%", "nvda", "voiceover", "4.5:1", "captions", "transcripts", "custom palette"):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase.lower(), lowered)

    def test_the_builder_warns_about_custom_color_contrast(self) -> None:
        builder = (ROOT / "builder" / "builder.html").read_text(encoding="utf-8")
        self.assertIn('id="contrast-status"', builder)
        self.assertIn("function updateContrastWarning", builder)
        self.assertIn("function contrastRatio", builder)
        self.assertIn(">= 4.5", builder)
        self.assertIn("captioned video", builder, "the YouTube block asks for captions or a transcript")

    def test_the_hub_footer_links_the_policy_index(self) -> None:
        index = (SITE / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="policies.html"', index)
        self.assertIn('data-site-i18n="policiesLink"', index)


if __name__ == "__main__":
    unittest.main()
