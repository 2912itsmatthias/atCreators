from __future__ import annotations

from base64 import b64encode
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

import scripts.generate_partners_data as generator


SAFE_SCRIPT = "document.documentElement.lang = 'es';"
SAFE_SCRIPT_HASH = "sha256-" + b64encode(sha256(SAFE_SCRIPT.encode()).digest()).decode()
TEST_TRUSTED_HASHES = {SAFE_SCRIPT_HASH}
PRODUCTION_TRUSTED_HASHES = set(generator.TRUSTED_INLINE_SCRIPT_HASHES)


def partner_html(
    body: str = "",
    script: str = SAFE_SCRIPT,
    extra_csp: str = "",
    avatar: str = "",
    csp_hash: str | None = None,
) -> str:
    script_hash = csp_hash or "sha256-" + b64encode(sha256(script.encode()).digest()).decode()
    csp = (
        "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; "
        "frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'none'; "
        f"script-src '{script_hash}'{extra_csp}"
    )
    return f"""<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="{csp}" />
<meta name="atcreators-partner-slug" content="sample" />
<meta name="atcreators-partner-handle" content="@sample" />
<meta name="atcreators-partner-avatar" content="{avatar}" />
</head><body>{body}<script>{script}</script></body></html>"""


def png_data_uri() -> str:
    image = Image.new("RGB", (4, 4), color=(30, 50, 70))
    data = BytesIO()
    image.save(data, format="PNG")
    return "data:image/png;base64," + b64encode(data.getvalue()).decode()


class GeneratePartnersDataTests(unittest.TestCase):
    def setUp(self) -> None:
        self.trusted_scripts = patch.object(
            generator,
            "TRUSTED_INLINE_SCRIPT_HASHES",
            TEST_TRUSTED_HASHES,
        )
        self.trusted_scripts.start()
        self.addCleanup(self.trusted_scripts.stop)

    def test_rejects_unapproved_inline_script(self) -> None:
        html = partner_html(script="alert('untrusted')", csp_hash=SAFE_SCRIPT_HASH)
        with self.assertRaisesRegex(ValueError, "unapproved inline script"):
            generator.validate_partner_html(Path("index.html"), html)

        with self.assertRaisesRegex(ValueError, "malformed or hidden script tag"):
            generator.validate_partner_html(
                Path("index.html"),
                partner_html(body="<!-- <script> -->"),
            )

    def test_rejects_event_handlers_and_untrusted_iframes(self) -> None:
        with self.assertRaisesRegex(ValueError, "inline event handlers"):
            generator.validate_partner_html(
                Path("index.html"),
                partner_html(body='<img src="x" onerror="alert(1)">'),
            )

    def test_rejects_external_resources_in_style_blocks_and_attributes(self) -> None:
        css_cases = (
            partner_html(body='<style>.x { background: url(https://evil.example/p.gif); }</style>'),
            partner_html(body='<div style="background: url(https://evil.example/p.gif)"></div>'),
            partner_html(body='<style>@import url(https://evil.example/x.css);</style>'),
        )
        for html in css_cases:
            with self.subTest(html=html):
                with self.assertRaisesRegex(
                    ValueError,
                    "CSS que carga recursos externos no está permitido",
                ):
                    generator.validate_partner_html(Path("index.html"), html)

    def test_current_itsmatthias_page_still_passes_validation(self) -> None:
        path = generator.PARTNERS_DIR / "ItsMatthias" / "index.html"
        html = path.read_text(encoding="utf-8")
        with patch.object(
            generator,
            "TRUSTED_INLINE_SCRIPT_HASHES",
            PRODUCTION_TRUSTED_HASHES,
        ):
            generator.validate_partner_html(path, html)

        with self.assertRaisesRegex(ValueError, "YouTube privacy-enhanced"):
            generator.validate_partner_html(
                Path("index.html"),
                partner_html(body='<iframe src="https://attacker.example/embed/video"></iframe>'),
            )
        with self.assertRaisesRegex(ValueError, "meta refresh redirects"):
            generator.validate_partner_html(
                Path("index.html"),
                partner_html(body='<meta http-equiv="refresh" content="0;url=https://attacker.example">'),
            )

    def test_review_summaries_stay_out_of_the_published_site(self) -> None:
        # summary.txt is written inside the {slug}/ folder for review only. If
        # one ever lands under atcreators/, GitHub Pages would serve it.
        published = generator.PROJECT_ROOT / "atcreators"
        offenders = [
            str(path.relative_to(generator.PROJECT_ROOT))
            for path in published.rglob("summary.txt")
        ]
        self.assertEqual(offenders, [], "review summaries must never be published")

    def test_current_partner_page_pins_the_footer_above_content(self) -> None:
        path = generator.PARTNERS_DIR / "ItsMatthias" / "index.html"
        html = path.read_text(encoding="utf-8")

        root = html.split("html {", 1)[1].split("}", 1)[0]
        body = html.split("\n    body {", 1)[1].split("}", 1)[0]
        self.assertIn("overscroll-behavior-y: none", root)
        self.assertIn("overscroll-behavior-y: none", body)

        footer = html.split(".ac-shell-footer {", 1)[1].split("}", 1)[0]
        self.assertIn("position: sticky", footer)
        self.assertIn("bottom: 0", footer)

        banner = html.split(".ac-shell-cookie-banner {", 1)[1].split("}", 1)[0]
        self.assertIn("var(--ac-shell-footer-h", banner)
        self.assertIn("syncFooterInset", html)
        self.assertIn('setProperty(\n        "--ac-shell-footer-h"', html)

        mobile = html.split("@media (max-width: 640px) {", 1)[1]
        self.assertIn(".ac-shell-footer-copy span", mobile)
        self.assertIn("display: none", mobile)

    def test_partner_tags_are_stable_ids_and_limited_to_six(self) -> None:
        path = Path("index.html")
        self.assertEqual(
            generator.parse_partner_tags(
                '["gaming","streamer","vtuber","variety","podcaster","reviewer"]',
                path,
            ),
            ["gaming", "streamer", "vtuber", "variety", "podcaster", "reviewer"],
        )
        with self.assertRaisesRegex(ValueError, "up to 6 tags"):
            generator.parse_partner_tags(
                '["gaming","streamer","vtuber","variety","podcaster","reviewer","artist"]',
                path,
            )
        with self.assertRaisesRegex(ValueError, "unsupported tag ID"):
            generator.parse_partner_tags('["freeform-category"]', path)
        with self.assertRaisesRegex(ValueError, "must not contain duplicates"):
            generator.parse_partner_tags('["gaming","gaming"]', path)

    def test_partner_tag_catalog_has_translations_for_every_allowed_id(self) -> None:
        catalog = generator.PROJECT_ROOT / "atcreators" / "partner-tags.js"
        entries = re.findall(
            r'\{ id: "([^"]+)", en: "([^"]+)", es: "([^"]+)" \}',
            catalog.read_text(encoding="utf-8"),
        )
        expected_english_labels = {
            "gaming": "Gamer",
            "streamer": "Streamer",
            "vtuber": "VTuber",
            "variety": "Variety…",
            "podcaster": "Podcaster",
            "reviewer": "Reviewer",
            "artist": "Artist",
            "illustrator": "Illustrator",
            "animator": "Animator",
            "2d-artist": "2D Artist",
            "3d-artist": "3D Artist",
            "pixel-artist": "Pixel Artist",
            "graphic-designer": "Graphic Designer",
            "photographer": "Photographer",
            "music": "Musician",
            "singer": "Singer",
            "composer": "Composer",
            "producer": "Producer",
            "dj": "DJ",
            "sound-designer": "Sound Designer",
            "voice-actor": "Voice Actor",
            "game-dev": "Game Dev",
            "programmer": "Programmer",
            "game-designer": "Game Designer",
            "level-designer": "Level Designer",
            "modder": "Modder",
            "technical-artist": "Technical Artist",
            "writer": "Writer",
            "author": "Author",
            "storyteller": "Storyteller",
            "poet": "Poet",
            "worldbuilder": "Worldbuilder",
            "translator": "Translator",
            "cosplayer": "Cosplayer",
            "crafter": "Crafter",
            "filmmaker": "Filmmaker",
            "video-editor": "Video Editor",
            "fashion-designer": "Fashion Designer",
            "educator": "Educator",
        }
        self.assertEqual(set(expected_english_labels), generator.PARTNER_TAG_IDS)
        self.assertEqual(
            {tag_id: english for tag_id, english, _ in entries},
            expected_english_labels,
        )
        self.assertTrue(all(english and spanish for _, english, spanish in entries))
        self.assertEqual(
            {tag_id for tag_id, english, spanish in entries if english == spanish},
            {"cosplayer", "worldbuilder"},
        )

    def test_builder_creator_languages_have_bilingual_names(self) -> None:
        builder = generator.PROJECT_ROOT / "builder" / "builder.html"
        source = builder.read_text(encoding="utf-8")
        catalog_source = source.split("const BUILDER_TRANSLATIONS", 1)[0]
        entries = re.findall(
            r'\{ id: "([a-z]{2})", en: "([^"]+)", es: "([^"]+)" \}',
            catalog_source,
        )
        expected_ids = {
            "en", "es", "pt", "fr", "de", "it", "ja", "ko", "zh", "ru",
            "ar", "hi", "nl", "pl", "tr", "sv", "uk", "id", "th", "vi",
            "el", "he", "no", "da", "fi", "cs", "ro", "hu", "bn", "ur",
        }
        self.assertEqual({language_id for language_id, _, _ in entries}, expected_ids)
        self.assertTrue(all(english and spanish for _, english, spanish in entries))

    def test_allows_only_youtube_privacy_enhanced_iframes(self) -> None:
        html = partner_html(
            body='<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk"></iframe>'
        )
        parsed = generator.validate_partner_html(Path("index.html"), html)
        self.assertEqual(parsed.metadata["slug"], "sample")

    def test_externalizes_embedded_images_to_webp_assets(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            partner_dir = Path(temp_dir) / "sample"
            partner_dir.mkdir()
            source = png_data_uri()
            index_file = partner_dir / "index.html"
            index_file.write_text(
                partner_html(
                    body=f'<img src="{source}" alt="Avatar">',
                    avatar=source,
                ),
                encoding="utf-8",
            )

            partner = generator.load_partner(partner_dir)

            self.assertEqual(partner["avatar"], "./partners/sample/avatar.webp")
            self.assertTrue((partner_dir / "avatar.webp").is_file())
            self.assertNotIn("data:image/", index_file.read_text(encoding="utf-8"))
            with Image.open(partner_dir / "avatar.webp") as image:
                self.assertEqual(image.format, "WEBP")

    def test_rejects_csp_that_allows_untrusted_sources(self) -> None:
        html = partner_html(extra_csp="; script-src 'unsafe-inline'")
        with self.assertRaisesRegex(ValueError, "duplicate Content Security Policy directive"):
            generator.validate_partner_html(Path("index.html"), html)

        html = partner_html().replace(
            f"script-src '{SAFE_SCRIPT_HASH}'",
            "script-src 'unsafe-inline'",
        )
        with self.assertRaisesRegex(ValueError, "only allow approved script hashes"):
            generator.validate_partner_html(Path("index.html"), html)

    def test_requires_csp_before_page_resources(self) -> None:
        html = partner_html().replace(
            '<meta http-equiv="Content-Security-Policy"',
            '<style>body { color: red; }</style><meta http-equiv="Content-Security-Policy"',
        )
        with self.assertRaisesRegex(ValueError, "must precede page resources"):
            generator.validate_partner_html(Path("index.html"), html)

    def test_normalizes_external_image_urls_before_using_them_in_css(self) -> None:
        normalized = generator.normalize_https_image_url(
            'https://images.example/avatar");body{color:red}',
            Path("index.html"),
            "avatar",
        )
        self.assertNotIn('"', normalized)
        self.assertIn("%22", normalized)
        with self.assertRaisesRegex(ValueError, "invalid external avatar image URL"):
            generator.normalize_https_image_url(
                "https://images.example/\nmalicious",
                Path("index.html"),
                "avatar",
            )


if __name__ == "__main__":
    unittest.main()
