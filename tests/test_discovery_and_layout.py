"""Discovery and layout contracts for the public site.

Covers the checks a search engine or a social network makes before a visitor
arrives (robots, sitemap, Open Graph) and the layout promises that keep the
contact and legal links reachable: a pinned footer, anchors that clear the
sticky header, and a skip link for keyboard users.
"""

import re
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "atcreators" / "index.html"
STYLES = ROOT / "atcreators" / "styles.css"
APP = ROOT / "atcreators" / "app.js"
COOKIES = ROOT / "atcreators" / "cookies.js"
ROBOTS = ROOT / "robots.txt"
SITEMAP = ROOT / "sitemap.xml"
OG_IMAGE = ROOT / "atcreators" / "social-card-og.png"
GITIGNORE = ROOT / ".gitignore"
SITE = "https://2912itsmatthias.github.io/atCreators"


def png_size(path: Path) -> tuple[int, int]:
    """Read width and height straight from the PNG header."""
    header = path.read_bytes()[:24]
    if header[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path.name} is not a PNG")
    width, height = struct.unpack(">II", header[16:24])
    return width, height


class CrawlingTests(unittest.TestCase):
    def test_robots_points_at_the_sitemap(self) -> None:
        text = ROBOTS.read_text(encoding="utf-8")
        self.assertIn("User-agent: *", text)
        self.assertIn("Allow: /", text)
        self.assertIn(f"Sitemap: {SITE}/sitemap.xml", text)

    def test_sitemap_lists_the_public_pages(self) -> None:
        text = SITEMAP.read_text(encoding="utf-8")
        for path in (
            "/atcreators/",
            "/atcreators/privacy.html",
            "/atcreators/terms.html",
            "/atcreators/usage.html",
            "/atcreators/partners/ItsMatthias/",
        ):
            with self.subTest(path=path):
                self.assertIn(f"<loc>{SITE}{path}</loc>", text)
        self.assertNotIn("<loc></loc>", text)

    def test_canonical_matches_the_sitemap_root(self) -> None:
        html = INDEX.read_text(encoding="utf-8")
        self.assertIn(f'<link rel="canonical" href="{SITE}/atcreators/" />', html)


class OpenGraphTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = INDEX.read_text(encoding="utf-8")

    def test_shared_image_exists_with_the_declared_size(self) -> None:
        self.assertTrue(OG_IMAGE.is_file(), "the Open Graph image is missing")
        self.assertEqual(png_size(OG_IMAGE), (1200, 630))

    def test_meta_points_at_the_1200_by_630_image(self) -> None:
        self.assertIn(
            f'<meta property="og:image" content="{SITE}/atcreators/social-card-og.png" />',
            self.html,
        )
        self.assertIn('<meta property="og:image:width" content="1200" />', self.html)
        self.assertIn('<meta property="og:image:height" content="630" />', self.html)
        self.assertIn('<meta property="og:image:type" content="image/png" />', self.html)
        self.assertIn('property="og:image:alt"', self.html)
        self.assertIn('name="twitter:image:alt"', self.html)

    def test_meta_speaks_the_language_of_the_document(self) -> None:
        # The page ships as English and switches to Spanish at runtime, so the
        # static metadata must be English too; a Spanish snippet under an
        # English document confuses crawlers and link previews.
        self.assertIn('<html lang="en">', self.html)
        description = re.search(
            r'<meta name="description" content="([^"]+)"', self.html
        ).group(1)
        og_title = re.search(
            r'<meta property="og:title" content="([^"]+)"', self.html
        ).group(1)
        og_description = re.search(
            r'<meta property="og:description" content="([^"]+)"', self.html
        ).group(1)
        self.assertTrue(description.startswith("atCreators is"))
        self.assertTrue(og_title.startswith("atCreators — A borderless"))
        self.assertTrue(og_description.startswith("Meet creators"))

    def test_no_stale_reference_to_the_oversized_card(self) -> None:
        self.assertNotIn("social-card.png", self.html)


class PinnedFooterTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.styles = STYLES.read_text(encoding="utf-8")
        cls.cookies = COOKIES.read_text(encoding="utf-8")

    def test_footer_sticks_to_the_bottom_of_the_viewport(self) -> None:
        footer = self.styles.split(".site-footer {", 1)[1].split("}", 1)[0]
        self.assertIn("position: sticky", footer)
        self.assertIn("bottom: 0", footer)

    def test_scrolling_reserves_room_for_both_bars(self) -> None:
        html = self.styles.split("html {", 1)[1].split("}", 1)[0]
        self.assertIn("scroll-padding-top", html)
        self.assertIn("scroll-padding-bottom", html)
        self.assertIn("scroll-margin-top", self.styles)

    def test_the_page_does_not_bounce_the_footer_off_screen(self) -> None:
        # Chrome on Windows and iOS bounce the document past its last pixel on
        # touch or touchpad input; a sticky footer rides that bounce and ends up
        # floating above the viewport edge. The root must opt out.
        html = self.styles.split("html {", 1)[1].split("}", 1)[0]
        body = self.styles.split("body {", 1)[1].split("}", 1)[0]
        self.assertIn("overscroll-behavior-y: none", html)
        self.assertIn("overscroll-behavior-y: none", body)

    def test_first_visit_notice_clears_the_footer(self) -> None:
        banner = self.styles.split(".cookie-banner {", 1)[1].split("}", 1)[0]
        self.assertIn("var(--footer-h", banner)
        self.assertIn("syncFooterInset", self.cookies)
        self.assertIn('setProperty("--footer-h"', self.cookies)

    def test_footer_stays_thin_on_phones(self) -> None:
        compact = self.styles.split('@media (max-width: 640px) {', 1)[1]
        self.assertIn(".footer-copy [data-i18n=\"footerBrand\"]", compact)
        self.assertIn("display: none", compact)


class SkipLinkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.html = INDEX.read_text(encoding="utf-8")
        cls.styles = STYLES.read_text(encoding="utf-8")
        cls.app = APP.read_text(encoding="utf-8")

    def test_skip_link_is_the_first_focusable_element(self) -> None:
        body = self.html.split("<body>", 1)[1]
        first = body.strip().splitlines()[0]
        self.assertIn('class="skip-link"', first)
        self.assertIn('href="#main-content"', first)
        self.assertIn('data-i18n="skipToContent"', first)

    def test_main_can_receive_focus(self) -> None:
        self.assertIn('id="main-content" tabindex="-1"', self.html)

    def test_skip_link_does_not_change_the_route(self) -> None:
        self.assertIn('document.querySelector(".skip-link")', self.app)
        self.assertIn('event.preventDefault()', self.app)
        self.assertIn('document.getElementById("main-content")', self.app)

    def test_skip_link_is_visible_on_focus_without_animation(self) -> None:
        rule = self.styles.split(".skip-link:focus,", 1)[1].split("}", 1)[0]
        self.assertIn("transform: none", rule)
        base = self.styles.split(".skip-link {", 1)[1].split("}", 1)[0]
        self.assertNotIn("transition", base)


class ImageDimensionTests(unittest.TestCase):
    def test_inline_images_declare_their_size(self) -> None:
        html = INDEX.read_text(encoding="utf-8")
        images = re.findall(r"<img\b[^>]*>", html)
        self.assertGreaterEqual(len(images), 3)
        for tag in images:
            with self.subTest(tag=tag[:60]):
                self.assertRegex(tag, r'\bwidth="\d+"')
                self.assertRegex(tag, r'\bheight="\d+"')


class LocalMaterialTests(unittest.TestCase):
    def test_ideas_folder_is_never_committed(self) -> None:
        ignored = GITIGNORE.read_text(encoding="utf-8")
        self.assertIn("ideas/", ignored)


if __name__ == "__main__":
    unittest.main()
