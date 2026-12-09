from __future__ import annotations

from base64 import b64encode
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

import scripts.generate_partners_data as generator


SAFE_SCRIPT = "document.documentElement.lang = 'es';"
SAFE_SCRIPT_HASH = "sha256-" + b64encode(sha256(SAFE_SCRIPT.encode()).digest()).decode()
CONFORMING_CSP = (
    "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; "
    "frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'none'; "
    f"script-src '{SAFE_SCRIPT_HASH}'"
)


def partner_html(body: str = "", csp: str = CONFORMING_CSP, avatar: str = "") -> str:
    return f"""<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="{csp}" />
<meta name="atcreators-partner-slug" content="sample" />
<meta name="atcreators-partner-handle" content="@sample" />
<meta name="atcreators-partner-avatar" content="{avatar}" />
</head><body>{body}<script>{SAFE_SCRIPT}</script></body></html>"""


def webp_bytes(width: int = 8, height: int = 8) -> bytes:
    image = Image.new("RGB", (width, height), color=(20, 40, 60))
    buffer = BytesIO()
    image.save(buffer, format="WEBP")
    return buffer.getvalue()


def png_data_uri(width: int = 4, height: int = 4) -> str:
    image = Image.new("RGB", (width, height), color=(30, 50, 70))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return "data:image/png;base64," + b64encode(buffer.getvalue()).decode()


class ParserHardeningTests(unittest.TestCase):
    def setUp(self) -> None:
        patcher = patch.object(generator, "TRUSTED_INLINE_SCRIPT_HASHES", {SAFE_SCRIPT_HASH})
        patcher.start()
        self.addCleanup(patcher.stop)

    def assert_rejected(self, html: str, message: str) -> None:
        with self.assertRaisesRegex(ValueError, message):
            generator.validate_partner_html(Path("index.html"), html)

    def test_duplicate_attributes_are_rejected(self) -> None:
        cases = {
            "duplicate href": '<a href="javascript:alert(1)" href="https://example.com">x</a>',
            "duplicate src": '<img src="javascript:alert(1)" src="https://example.com/a.png" alt="x">',
            "duplicate id": '<div id="a" id="b"></div>',
            "duplicate style": '<div style="color:red" style="background:url(https://evil.example/x)"></div>',
        }
        for label, body in cases.items():
            with self.subTest(case=label):
                self.assert_rejected(partner_html(body=body), "duplicate attribute")

    def test_duplicate_content_security_policy_attributes_are_rejected(self) -> None:
        # A browser keeps the first attribute; dict(attrs) keeps the last. Either
        # duplicate must be rejected before the CSP is interpreted.
        html = partner_html().replace(
            '<meta http-equiv="Content-Security-Policy" content="',
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'" content="',
        )
        self.assert_rejected(html, "duplicate attribute")

        html = partner_html().replace(
            '<meta http-equiv="Content-Security-Policy"',
            '<meta http-equiv="Content-Security-Policy" http-equiv="refresh"',
        )
        self.assert_rejected(html, "duplicate attribute")

    def test_duplicate_metadata_attributes_are_rejected(self) -> None:
        html = partner_html().replace(
            '<meta name="atcreators-partner-handle" content="@sample" />',
            '<meta name="atcreators-partner-handle" content="@sample" content="@attacker" />',
        )
        self.assert_rejected(html, "duplicate attribute")

    def test_unsafe_url_schemes_are_rejected(self) -> None:
        cases = {
            "javascript image": '<img src="javascript:alert(1)" alt="x">',
            "javascript link": '<a href="javascript:alert(document.cookie)">x</a>',
            "vbscript link": '<a href="vbscript:msgbox(1)">x</a>',
            "data html link": '<a href="data:text/html,<script>alert(1)</script>">x</a>',
            "tab obfuscated scheme": '<a href="java\tscript:alert(1)">x</a>',
            "newline obfuscated scheme": '<img src="java\nscript:alert(1)" alt="x">',
            "protocol relative": '<img src="//attacker.example/x.png" alt="x">',
            "backslash path": '<img src="..\\\\attacker.example\\\\x.png" alt="x">',
            "file scheme": '<a href="file:///etc/passwd">x</a>',
            "ftp scheme": '<a href="ftp://attacker.example/x">x</a>',
            "credentials in media url": '<img src="https://user:pass@attacker.example/x.png" alt="x">',
        }
        for label, body in cases.items():
            with self.subTest(case=label):
                self.assert_rejected(partner_html(body=body), "unsafe or unsupported URL")

    def test_safe_urls_are_accepted(self) -> None:
        body = (
            '<img src="./avatar.webp" alt="local">'
            '<img src="https://images.example/photo.webp?x=1&amp;y=2" alt="remote">'
            '<a href="https://example.com/profile">https</a>'
            '<a href="mailto:someone@example.com?subject=Hi">mail</a>'
            '<a href="../../index.html#/hub">relative</a>'
            '<a href="#section">anchor</a>'
        )
        parsed = generator.validate_partner_html(Path("index.html"), partner_html(body=body))
        self.assertEqual(parsed.local_images, ["./avatar.webp"])

    def test_unsupported_attributes_are_rejected(self) -> None:
        for body in (
            '<img src="https://example.com/a.png" srcset="https://attacker.example/b.png 2x" alt="x">',
            '<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk" srcdoc="<script>alert(1)</script>"></iframe>',
        ):
            with self.subTest(body=body):
                self.assert_rejected(partner_html(body=body), "not allowed")

    def test_malformed_csp_declarations_are_rejected(self) -> None:
        broken_csp = CONFORMING_CSP.replace("base-uri 'none'; ", "")
        self.assert_rejected(partner_html(csp=broken_csp), "must set base-uri")

        duplicate_directive = CONFORMING_CSP + "; img-src *"
        self.assert_rejected(partner_html(csp=duplicate_directive), "duplicate Content Security Policy directive")

        bad_hash = CONFORMING_CSP.replace(SAFE_SCRIPT_HASH, "sha256-not-a-real-hash")
        self.assert_rejected(partner_html(csp=bad_hash), "only allow approved script hashes")


class PartnerImageValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        patcher = patch.object(generator, "TRUSTED_INLINE_SCRIPT_HASHES", {SAFE_SCRIPT_HASH})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.partner_dir = Path(self.temp_dir.name) / "sample"
        self.partner_dir.mkdir()

    def write_page(self, body: str = "", avatar: str = "./avatar.webp") -> None:
        (self.partner_dir / "index.html").write_text(
            partner_html(body=body, avatar=avatar),
            encoding="utf-8",
        )

    def test_valid_webp_passes(self) -> None:
        self.write_page(body='<img src="./avatar.webp" alt="Avatar">')
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        partner = generator.load_partner(self.partner_dir)
        self.assertEqual(partner["avatar"], "./partners/sample/avatar.webp")

    def test_text_file_named_webp_is_rejected(self) -> None:
        self.write_page()
        (self.partner_dir / "avatar.webp").write_text("this is not an image", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "is not a valid WebP image"):
            generator.load_partner(self.partner_dir)

    def test_corrupted_webp_is_rejected(self) -> None:
        self.write_page()
        (self.partner_dir / "avatar.webp").write_bytes(b"RIFF\x10\x00\x00\x00WEBPVP8 " + b"\x00" * 32)
        with self.assertRaisesRegex(ValueError, "is not a valid WebP image"):
            generator.load_partner(self.partner_dir)

    def test_truncated_webp_is_rejected(self) -> None:
        data = webp_bytes(200, 200)
        self.write_page()
        (self.partner_dir / "avatar.webp").write_bytes(data[: len(data) // 2])
        with self.assertRaisesRegex(ValueError, "is not a valid WebP image"):
            generator.load_partner(self.partner_dir)

    def test_oversized_dimensions_are_rejected(self) -> None:
        self.write_page()
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes(40, 40))
        with patch.object(generator, "MAX_IMAGE_PIXELS", 100):
            with self.assertRaisesRegex(ValueError, "exceeds the pixel limit"):
                generator.load_partner(self.partner_dir)

    def test_per_image_and_aggregate_limits_are_enforced(self) -> None:
        self.write_page()
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        with patch.object(generator, "MAX_PARTNER_IMAGE_BYTES", 4):
            with self.assertRaisesRegex(ValueError, "exceeds the size limit"):
                generator.load_partner(self.partner_dir)

        with patch.object(generator, "MAX_PARTNER_TOTAL_IMAGE_BYTES", 4):
            with self.assertRaisesRegex(ValueError, "exceed the total size limit"):
                generator.load_partner(self.partner_dir)

    def test_missing_image_is_rejected(self) -> None:
        self.write_page()
        with self.assertRaisesRegex(ValueError, "missing image asset"):
            generator.load_partner(self.partner_dir)

    def test_png_named_webp_is_rejected(self) -> None:
        image = Image.new("RGB", (8, 8))
        buffer = BytesIO()
        image.save(buffer, format="PNG")
        self.write_page()
        (self.partner_dir / "avatar.webp").write_bytes(buffer.getvalue())
        with self.assertRaisesRegex(ValueError, "is not a valid WebP image"):
            generator.load_partner(self.partner_dir)

    def test_every_local_html_reference_is_validated(self) -> None:
        self.write_page(
            body='<img src="./avatar.webp" alt="Avatar"><img src="./image-01.webp" alt="Extra">'
        )
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        (self.partner_dir / "image-01.webp").write_text("not an image", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "image-01.webp"):
            generator.load_partner(self.partner_dir)

    def test_missing_reference_outside_metadata_is_rejected(self) -> None:
        self.write_page(body='<img src="./image-07.webp" alt="Missing">')
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        with self.assertRaisesRegex(ValueError, "missing image asset 'image-07.webp'"):
            generator.load_partner(self.partner_dir)

    def test_embedded_images_are_written_as_webp(self) -> None:
        source = png_data_uri()
        self.write_page(body=f'<img src="{source}" alt="Avatar">', avatar=source)
        partner = generator.load_partner(self.partner_dir)
        self.assertEqual(partner["avatar"], "./partners/sample/avatar.webp")
        with Image.open(self.partner_dir / "avatar.webp") as image:
            self.assertEqual(image.format, "WEBP")


class SymlinkConfinementTests(unittest.TestCase):
    """Symlink cases run in temporary directories and skip where the OS forbids symlinks."""

    def setUp(self) -> None:
        patcher = patch.object(generator, "TRUSTED_INLINE_SCRIPT_HASHES", {SAFE_SCRIPT_HASH})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.root = Path(self.temp_dir.name)
        self.partner_dir = self.root / "sample"
        self.partner_dir.mkdir()
        self.outside_file = self.root / "outside.txt"
        self.outside_file.write_text("original contents", encoding="utf-8")

    def make_symlink(self, link: Path, target: Path) -> None:
        try:
            os.symlink(target, link)
        except (OSError, NotImplementedError, AttributeError) as error:
            self.skipTest(f"symlinks are not available in this environment: {error}")

    def write_page(self, body: str = "", avatar: str = "./avatar.webp") -> None:
        (self.partner_dir / "index.html").write_text(
            partner_html(body=body, avatar=avatar),
            encoding="utf-8",
        )

    def test_symlinked_avatar_is_rejected_without_touching_the_target(self) -> None:
        self.write_page()
        self.make_symlink(self.partner_dir / "avatar.webp", self.outside_file)
        with self.assertRaisesRegex(ValueError, "symlinked image assets are not allowed"):
            generator.load_partner(self.partner_dir)
        self.assertEqual(self.outside_file.read_text(encoding="utf-8"), "original contents")

    def test_symlinked_banner_is_rejected(self) -> None:
        html = partner_html().replace(
            "</head>",
            '<meta name="atcreators-partner-banner" content="./banner.webp" /></head>',
        )
        (self.partner_dir / "index.html").write_text(html, encoding="utf-8")
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        self.make_symlink(self.partner_dir / "banner.webp", self.outside_file)
        with self.assertRaisesRegex(ValueError, "symlinked image assets are not allowed"):
            generator.load_partner(self.partner_dir)
        self.assertEqual(self.outside_file.read_text(encoding="utf-8"), "original contents")

    def test_symlinked_additional_image_is_rejected(self) -> None:
        self.write_page(body='<img src="./image-01.webp" alt="Extra">')
        (self.partner_dir / "avatar.webp").write_bytes(webp_bytes())
        self.make_symlink(self.partner_dir / "image-01.webp", self.outside_file)
        with self.assertRaisesRegex(ValueError, "symlinked image assets are not allowed"):
            generator.load_partner(self.partner_dir)

    def test_symlinked_partner_directory_is_rejected(self) -> None:
        real_dir = self.root / "real-partner"
        real_dir.mkdir()
        (real_dir / "index.html").write_text(partner_html(), encoding="utf-8")
        link_dir = self.root / "linked-partner"
        self.make_symlink(link_dir, real_dir)
        with self.assertRaisesRegex(ValueError, "symlinked partner directories"):
            generator.load_partner(link_dir)

    def test_symlinked_index_page_is_rejected(self) -> None:
        (self.partner_dir / "index.html").write_bytes(b"placeholder")
        os.remove(self.partner_dir / "index.html")
        target = self.root / "page.html"
        target.write_text(partner_html(), encoding="utf-8")
        self.make_symlink(self.partner_dir / "index.html", target)
        with self.assertRaisesRegex(ValueError, "symlinked partner pages"):
            generator.load_partner(self.partner_dir)

    def test_embedded_write_replaces_destination_instead_of_following_it(self) -> None:
        # Hard links do not need elevation on NTFS; os.replace must swap the
        # directory entry so the linked file outside the partner folder keeps its bytes.
        source = png_data_uri()
        self.write_page(body=f'<img src="{source}" alt="Avatar">', avatar=source)
        try:
            os.link(self.outside_file, self.partner_dir / "avatar.webp")
        except (OSError, NotImplementedError, AttributeError) as error:
            self.skipTest(f"hard links are not available in this environment: {error}")

        generator.load_partner(self.partner_dir)

        self.assertEqual(self.outside_file.read_text(encoding="utf-8"), "original contents")
        with Image.open(self.partner_dir / "avatar.webp") as image:
            self.assertEqual(image.format, "WEBP")


class SitemapTests(unittest.TestCase):
    def test_sitemap_lists_only_existing_partners(self) -> None:
        partners = [{"slug": "ItsMatthias"}, {"slug": "PolillaDomestica"}]
        sitemap = generator.render_sitemap(partners)
        self.assertIn(f"{generator.SITE_BASE_URL}/atcreators/", sitemap)
        self.assertIn(f"{generator.SITE_BASE_URL}/atcreators/partners/ItsMatthias/", sitemap)
        self.assertIn(f"{generator.SITE_BASE_URL}/atcreators/partners/PolillaDomestica/", sitemap)
        self.assertNotIn("draft", sitemap)
        self.assertTrue(sitemap.startswith('<?xml version="1.0" encoding="UTF-8"?>'))

    def test_committed_sitemap_matches_current_partners(self) -> None:
        partners = [
            generator.load_partner(folder)
            for folder in sorted(generator.PARTNERS_DIR.iterdir(), key=lambda item: item.name.casefold())
            if folder.is_dir() and (folder / "index.html").is_file()
        ]
        committed = (generator.PROJECT_ROOT / "sitemap.xml").read_text(encoding="utf-8")
        self.assertEqual(committed, generator.render_sitemap(partners))


if __name__ == "__main__":
    unittest.main()
