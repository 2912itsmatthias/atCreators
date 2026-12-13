"""Checks for the site-level pages that are not Partner profiles.

The 404 page is served by GitHub Pages at whatever URL failed, so its asset paths
only work because the page computes the site root at runtime. These tests keep
that contract, the translations and the mascot asset from drifting.
"""

import base64
import hashlib
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE_404 = ROOT / "404.html"
LANGUAGE_FILE = ROOT / "atcreators" / "site-language.js"
SPARK = ROOT / "atcreators" / "spark.webp"


def translation_keys(source: str, language: str) -> set[str]:
    """Collect the keys of one language block in site-language.js."""
    start = source.index(f"    {language}: {{")
    end = source.index("\n    }", start)
    block = source[start:end]
    return set(re.findall(r"^\s{6}([A-Za-z0-9_]+):", block, re.MULTILINE))


class NotFoundPageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = PAGE_404.read_text(encoding="utf-8")
        cls.language_source = LANGUAGE_FILE.read_text(encoding="utf-8")

    def test_page_exists(self) -> None:
        self.assertTrue(PAGE_404.is_file(), "404.html must live at the site root")

    def test_computes_site_root_before_any_asset(self) -> None:
        # A relative asset path breaks at /atCreators/atcreators/zorra, because the
        # browser resolves it against the failed URL, not against the site root.
        base_script = self.html.index("location.pathname")
        first_asset = self.html.index("<link rel=\"icon\"")
        self.assertLess(base_script, first_asset, "the base href must be written before assets are requested")
        self.assertIn("document.write('<base href=\"' + base + '\">')", self.html)
        # On a project page the repository name is the first path segment. It cannot
        # be found by searching for "atcreators": the repository is called
        # "atCreators", so the case differs and a deep-as-/atcreators search fails.
        self.assertIn("location.hostname", self.html, "the site root depends on the host")
        self.assertIn('segments[0]', self.html, "project pages use the first segment as the base")
        self.assertIn('location.protocol === "file:"', self.html, "local preview needs a relative base")

    def test_relative_assets_resolve_from_the_site_root(self) -> None:
        # Ignore the inline script: its document.write string is not a real asset.
        markup = re.sub(r"<script\b[^>]*>.*?</script>", "", self.html, flags=re.DOTALL)
        references = re.findall(r'(?:href|src)="([^"]+)"', markup)
        local = [value for value in references if not value.startswith(("http", "#", "mailto:"))]
        self.assertTrue(local, "the page must reference its own assets")
        for reference in local:
            with self.subTest(reference=reference):
                path = reference.split("#", 1)[0]
                self.assertFalse(path.startswith("/"), "use base-relative paths, not root-relative ones")
                self.assertTrue((ROOT / path).exists(), f"{reference} does not exist")

    def test_links_to_the_hub_and_the_directory(self) -> None:
        self.assertIn('href="atcreators/index.html#/hub"', self.html)
        self.assertIn('href="atcreators/index.html#/partners"', self.html)

    def test_uses_the_split_layout_with_the_mascot(self) -> None:
        self.assertIn('class="not-found"', self.html)
        self.assertIn('src="atcreators/spark-bust.webp"', self.html)
        self.assertIn("grid-template-columns", self.html)
        # The caption and the alternative text must name the character.
        self.assertIn("<figcaption", self.html)
        self.assertIn("Spark", self.html)
        self.assertIn('data-i18n-alt="sparkAlt"', self.html)

    def test_the_error_code_leads_the_message(self) -> None:
        self.assertIn('<p class="not-found-code">404</p>', self.html)
        # It has to read as a number, not as part of the sentence after it.
        code = self.html.index('class="not-found-code"')
        self.assertLess(code, self.html.index("<h1"), "404 comes before the heading")
        self.assertIn(".not-found-code {", self.html, "the code needs its own size")

    def test_the_page_fits_one_screen(self) -> None:
        # A 404 that scrolls hides its own notices, and the rights notice has to be
        # readable without looking for it. Nothing may be sized by its content.
        self.assertIn("max-height: min(58vh, 500px)", self.html)
        self.assertNotIn("object-fit", self.html, "scaling must not crop the artwork")
        self.assertNotIn("position: fixed", self.html, "a fixed footer would cover the page")
        # The help and rights block comes after the main message and before the script.
        # Look in the body only: the class names also appear in the stylesheet above.
        markup = self.html[self.html.index("<body") :]
        self.assertLess(markup.index("not-found-copy"), markup.index("not-found-help"))
        self.assertLess(markup.index("not-found-help"), markup.index("<script src="))

    def test_the_bust_is_a_separate_crop(self) -> None:
        # The full artwork stays as it is; the page uses a derivative file instead.
        self.assertIn('src="atcreators/spark-bust.webp"', self.html)
        self.assertNotIn('src="atcreators/spark.webp"', self.html)
        self.assertIn('width="689" height="605"', self.html, "declared size must match the file")

    def test_help_and_rights_sit_below_the_message(self) -> None:
        # Visible to whoever needs it, out of the way for everyone else.
        self.assertIn('class="container not-found-help"', self.html)
        self.assertIn("mailto:pdcstudios.team@gmail.com", self.html)
        self.assertIn('href="atcreators/terms.html"', self.html)
        self.assertIn('data-i18n="sparkRights"', self.html)
        self.assertIn("© 2026", self.html, "the year must match the notice in the example")
        rights = re.search(r'data-i18n="sparkRights"[^>]*>(.*?)</p>', self.html, re.DOTALL).group(1)
        self.assertIn("atCreators", rights)

    def test_figure_structure_is_valid(self) -> None:
        # figcaption must be a direct child of figure, otherwise browsers relocate it.
        figure = re.search(r"<figure[^>]*>(.*?)</figure>", self.html, re.DOTALL)
        self.assertIsNotNone(figure)
        self.assertNotIn("<div>", figure.group(1))

    def test_every_translation_key_exists_in_both_languages(self) -> None:
        english = translation_keys(self.language_source, "en")
        spanish = translation_keys(self.language_source, "es")
        self.assertEqual(english, spanish, "both language blocks must define the same keys")

        attributes = {
            "data-i18n": "textContent",
            "data-i18n-title": "title",
            "data-i18n-description": "description",
            "data-i18n-alt": "alt",
            "data-i18n-aria-label": "aria-label",
        }
        used = set()
        for attribute in attributes:
            used.update(re.findall(rf'{attribute}="([^"]+)"', self.html))

        self.assertTrue(used)
        for key in sorted(used):
            with self.subTest(key=key):
                self.assertIn(key, english, f"{key} is missing from the English dictionary")

    def test_default_copy_is_english(self) -> None:
        # The markup ships English text so the page reads correctly before JS runs.
        self.assertIn(">Page not found</h1>", self.html)
        self.assertIn("The link may be outdated or the page may have moved.", self.html)


class NestedNotFoundTests(unittest.TestCase):
    """atcreators/404.html is kept for a future site, but GitHub Pages ignores it.

    If it ever gains its own layout again, the two copies drift apart silently
    because only the root one is served. Until then it forwards to the real page.
    """

    def setUp(self) -> None:
        self.shim = (ROOT / "atcreators" / "404.html").read_text(encoding="utf-8")

    def test_forwards_to_the_root_page(self) -> None:
        self.assertIn('url=../404.html', self.shim)
        self.assertIn('location.replace("../404.html")', self.shim)
        self.assertIn('href="../404.html"', self.shim, "the fallback link must work without scripts")

    def test_does_not_duplicate_the_layout(self) -> None:
        self.assertNotIn("not-found-art", self.shim, "keep one designed page, not two")


class SparkAssetTests(unittest.TestCase):
    def test_asset_is_a_webp_with_transparency(self) -> None:
        self.assertTrue(SPARK.is_file(), "atcreators/spark.webp must exist")
        data = SPARK.read_bytes()
        self.assertEqual(data[8:12], b"WEBP", "the mascot must be a real WebP file")
        self.assertLess(len(data), 400 * 1024, "the mascot should stay small")

        try:
            from PIL import Image
        except ImportError:  # pragma: no cover - Pillow is a build dependency
            self.skipTest("Pillow is not installed")

        with Image.open(SPARK) as image:
            self.assertEqual(image.mode, "RGBA", "the mascot needs an alpha channel")
            self.assertEqual(image.getchannel("A").getextrema()[0], 0, "the background must be transparent")
            width, height = image.size
            # Official assets are published whole. This file keeps the full standing
            # pose at full resolution; anything narrower is a separate derivative.
            self.assertGreater(height, width, "the asset keeps the full body, so it is portrait")
            self.assertGreaterEqual(width, 640, "the asset keeps its full resolution")


class SparkBustTests(unittest.TestCase):
    """The 404 shows head and torso, taken from a copy, never from the original."""

    BUST = ROOT / "atcreators" / "spark-bust.webp"

    def test_derivative_exists_and_is_a_webp(self) -> None:
        self.assertTrue(self.BUST.is_file(), "atcreators/spark-bust.webp must exist")
        self.assertEqual(self.BUST.read_bytes()[8:12], b"WEBP")

    def test_derivative_is_a_bust_with_the_tail_in_view(self) -> None:
        try:
            from PIL import Image
        except ImportError:  # pragma: no cover - Pillow is a build dependency
            self.skipTest("Pillow is not installed")

        with Image.open(self.BUST) as image, Image.open(SPARK) as original:
            self.assertEqual(image.mode, "RGBA")
            self.assertEqual(image.getchannel("A").getextrema()[0], 0, "background must stay transparent")
            self.assertLess(image.height, original.height, "the derivative is shorter than the full pose")
            self.assertGreater(image.width, image.height, "head and torso read wider than tall")
            # The crop keeps the native resolution of the artwork; it is never enlarged.
            self.assertLessEqual(image.width, 720, "the crop is not upscaled past the source")
            # The bottom edge is dissolved in the alpha so no browser shows a hard cut.
            alpha = image.getchannel("A")
            last_row = alpha.crop((0, image.height - 1, image.width, image.height))
            self.assertEqual(last_row.getextrema()[1], 0, "the last row must be fully transparent")
            near_bottom = alpha.crop((0, image.height - 30, image.width, image.height - 29))
            self.assertLess(near_bottom.getextrema()[1], 120, "the fade must actually fade")

    def test_original_keeps_its_size(self) -> None:
        # A crop is a new file. If a change ever resizes this constant, the original
        # artwork was edited in place, which is what the project forbids.
        try:
            from PIL import Image
        except ImportError:  # pragma: no cover
            self.skipTest("Pillow is not installed")
        with Image.open(SPARK) as image:
            self.assertEqual(image.size, (640, 1026))


class SafetyNoticeTests(unittest.TestCase):
    """Two notices guard every profile, and they must not drift apart.

    The first-visit notice is generated by the Builder, so the published page
    and the template have to carry the same copy: editing one and not the other
    would make the wording depend on how a profile was published.
    """

    BUILDER = ROOT / "builder" / "builder.html"
    PROFILE = ROOT / "atcreators" / "partners" / "ItsMatthias" / "index.html"
    USAGE = ROOT / "atcreators" / "usage.html"
    TERMS = ROOT / "atcreators" / "terms.html"
    PRIVACY = ROOT / "atcreators" / "privacy.html"

    SPANISH_BODY = (
        "Si bien nosotros revisamos cada perfil para que los usuarios estén más seguros; no podemos "
        "garantizar que los contenidos sean aptos para todas las edades y que sean seguros en el 100% "
        "de las ocasiones."
    )

    @classmethod
    def setUpClass(cls) -> None:
        cls.builder = cls.BUILDER.read_text(encoding="utf-8")
        cls.profile = cls.PROFILE.read_text(encoding="utf-8")
        cls.usage = cls.USAGE.read_text(encoding="utf-8")

    def test_the_warning_keeps_the_approved_wording(self) -> None:
        self.assertIn("Ten cuidado con los botones o enlaces", self.builder)
        self.assertIn(self.SPANISH_BODY, self.builder)
        # An edit to the template that skips the published profile would show up
        # here instead of silently leaving one page with the old sentence.
        self.assertIn(self.SPANISH_BODY, self.profile)

    def test_the_notice_is_shared_by_the_whole_directory(self) -> None:
        for name, source in (("the Builder", self.builder), ("the published profile", self.profile)):
            with self.subTest(page=name):
                self.assertIn("atcreators_partner_notice_seen", source)

    def test_missing_storage_is_not_a_trap(self) -> None:
        # A visitor whose browser refuses storage should see the notice once at
        # most, never on every single profile.
        self.assertIn("catch (e) { return true; }", self.builder)

    def test_the_permanent_advisory_has_no_dismiss_control(self) -> None:
        match = re.search(r'<aside class="cp-advisory cp-advisory-level-3".*?</aside>', self.builder, re.DOTALL)
        self.assertIsNotNone(match, "the Builder must ship the level-3 advisory markup")
        self.assertNotIn("<button", match.group(0), "the advisory cannot be dismissed")
        self.assertNotIn("ac-safety-notice", match.group(0), "keep both notices separate")
        for attribute in ('data-notice-es="Contenido para adultos"', 'data-notice-en="Adult content"'):
            self.assertIn(attribute, match.group(0))

    def test_the_builder_asks_about_content_suitability_first(self) -> None:
        rating = self.builder.index('id="content-rating-panel"')
        slug = self.builder.index('id="inp-slug"')
        self.assertLess(rating, slug, "the question opens the identity panel")
        for value in ('value="1"', 'value="2"', 'value="3"'):
            self.assertIn(f'name="content-rating" {value}', self.builder)
        self.assertIn('id="inp-rating-confirm"', self.builder)
        self.assertIn("Confirmo que la clasificación seleccionada representa adecuadamente", self.builder)
        self.assertIn("soy responsable de mantenerla actualizada", self.builder)
        # The rating is about the site's usual content, not a single post.
        self.assertIn("no una publicación aislada", self.builder)

    def test_the_declared_levels_keep_their_approved_wording(self) -> None:
        for sentence in (
            "Mi contenido ES apto para la mayoría de los públicos",
            "Mi contenido PUEDE incluir material no apto para todo público",
            "Mi contenido INCLUYE material NO apto para MENORES DE EDAD",
        ):
            with self.subTest(sentence=sentence):
                self.assertIn(sentence, self.builder)

    def test_the_usage_page_explains_both_notices(self) -> None:
        self.assertTrue(self.USAGE.is_file(), "atcreators/usage.html must exist")
        self.assertIn('data-i18n="usageHeading"', self.usage)
        self.assertIn('data-i18n="usageNotices"', self.usage)
        self.assertIn('href="privacy.html"', self.usage)
        self.assertIn('href="terms.html"', self.usage)
        self.assertIn('href="mailto:pdcstudios.team@gmail.com"', self.usage)
        # It has to be reachable from the site footer, not only from a profile.
        index = (ROOT / "atcreators" / "index.html").read_text(encoding="utf-8")
        self.assertIn('href="usage.html"', index)

    def test_the_usage_page_illustrates_the_notices(self) -> None:
        figures = re.findall(r'<figure class="usage-figure">.*?</figure>', self.usage, re.DOTALL)
        self.assertEqual(len(figures), 2, "one figure per notice")

        images = re.findall(r"<img\b[^>]*data-i18n-src=[^>]*>", self.usage)
        self.assertEqual(len(images), 2)
        for tag in images:
            with self.subTest(image=tag[:50]):
                self.assertIn("data-i18n-alt=", tag)
                self.assertRegex(tag, r'\bwidth="\d+"')
                self.assertRegex(tag, r'\bheight="\d+"')

        # Phones get a tighter screenshot through <picture>, because a desktop
        # shot shrunk to a phone width is unreadable.
        sources = re.findall(r'<source\b[^>]*data-i18n-srcset=[^>]*>', self.usage)
        self.assertEqual(len(sources), 2)
        for tag in sources:
            self.assertIn('media="(max-width: 640px)"', tag)

        # Each language has its own screenshot, shipped as separate WebP files.
        for language in ("en", "es"):
            for kind in ("notice", "gate"):
                for suffix in ("", "-small"):
                    asset = ROOT / "atcreators" / f"usage-{kind}-{language}{suffix}.webp"
                    with self.subTest(asset=asset.name):
                        self.assertTrue(asset.is_file(), f"{asset.name} must exist")
                        self.assertEqual(asset.read_bytes()[8:12], b"WEBP")
                        self.assertLess(asset.stat().st_size, 200 * 1024)

    def test_the_usage_page_keys_exist_in_both_languages(self) -> None:
        language = (ROOT / "atcreators" / "site-language.js").read_text(encoding="utf-8")
        english = translation_keys(language, "en")
        spanish = translation_keys(language, "es")
        used = set()
        for attribute in ("data-i18n", "data-i18n-alt", "data-i18n-src", "data-i18n-srcset"):
            used.update(re.findall(rf'{attribute}="([^"]+)"', self.usage))
        self.assertIn("usageGateImage", used)
        self.assertIn("usageGateImageSmall", used)
        for key in sorted(used):
            with self.subTest(key=key):
                self.assertIn(key, english)
                self.assertIn(key, spanish)

    def test_the_published_profile_names_every_inline_script(self) -> None:
        # The gate is inline script: a hand edit without a new hash would be
        # blocked by the policy, and the page would silently lose the notice.
        csp = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', self.profile).group(1)
        scripts = re.findall(r"<script>([\s\S]*?)</script>", self.profile)
        self.assertEqual(len(scripts), 4)
        for source in scripts:
            digest = hashlib.sha256(source.encode("utf-8")).digest()
            self.assertIn("sha256-" + base64.b64encode(digest).decode(), csp)

    def test_terms_and_privacy_cover_the_notices(self) -> None:
        terms = self.TERMS.read_text(encoding="utf-8")
        privacy = self.PRIVACY.read_text(encoding="utf-8")
        self.assertIn('data-i18n="termsNoticesHeading"', terms)
        self.assertIn('data-i18n="termsNotices"', terms)
        self.assertIn('data-i18n="privacyNoticesHeading"', privacy)
        self.assertIn('data-i18n="privacyNotices"', privacy)
        for name, source in (("terms", terms), ("privacy", privacy), ("usage", self.usage)):
            with self.subTest(page=name):
                self.assertIn('href="usage.html"', source)


if __name__ == "__main__":
    unittest.main()
