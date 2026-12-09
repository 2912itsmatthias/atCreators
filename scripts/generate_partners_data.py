"""Generate atcreators/partners-data.js from metadata in partners/*/index.html.

Run from the project root with: python scripts/generate_partners_data.py
"""

from __future__ import annotations

from base64 import b64decode, b64encode
from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote, urlsplit, urlunsplit
import warnings

from PIL import Image, UnidentifiedImageError


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PARTNERS_DIR = PROJECT_ROOT / "atcreators" / "partners"
OUTPUT_FILE = PROJECT_ROOT / "atcreators" / "partners-data.js"
META_PREFIX = "atcreators-partner-"
META_FIELDS = {"slug", "handle", "name", "tags", "avatar", "banner"}
PARTNER_TAG_IDS = {
    "gaming",
    "streamer",
    "vtuber",
    "variety",
    "podcaster",
    "reviewer",
    "artist",
    "illustrator",
    "animator",
    "2d-artist",
    "3d-artist",
    "pixel-artist",
    "graphic-designer",
    "photographer",
    "music",
    "singer",
    "composer",
    "producer",
    "dj",
    "sound-designer",
    "voice-actor",
    "game-dev",
    "programmer",
    "game-designer",
    "level-designer",
    "modder",
    "technical-artist",
    "writer",
    "author",
    "storyteller",
    "poet",
    "worldbuilder",
    "translator",
    "cosplayer",
    "crafter",
    "filmmaker",
    "video-editor",
    "fashion-designer",
    "educator",
}
MAX_PARTNER_TAGS = 6
SLUG_PATTERN = re.compile(r"[A-Za-z0-9_-]+\Z")
IMAGE_DATA_URI_PATTERN = re.compile(
    r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})",
    re.IGNORECASE,
)
CSS_ESCAPE_PATTERN = re.compile(r"\\([0-9a-fA-F]{1,6})(?:[ \t\r\n\f])?|\\([^\r\n\f])")
CSS_URL_START_PATTERN = re.compile(r"\burl\s*\(", re.IGNORECASE)
CSS_URL_PATTERN = re.compile(r"\burl\s*\(([^)]*)\)", re.IGNORECASE | re.DOTALL)
CSS_UNSAFE_RESOURCE_PATTERN = re.compile(
    r"@import\b|image-set\s*\(|\bsrc\s*\(",
    re.IGNORECASE,
)
MAX_EMBEDDED_IMAGE_BYTES = 6 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
TRUSTED_INLINE_SCRIPT_HASHES = {
    "sha256-nk90qpKLwv/e9FiGmpM4i8O52Eo2MvuuWCbYdm00kgQ=",
    "sha256-ZnUwAsAo+UYRt7aMf1KDsr8vjagRaes8egzMtw5rCFs=",
    "sha256-tgEOhbmNknc9nJsykP5V8NL302PWK0jC/OJO7BUPrsg=",
    "sha256-LDL/8AlYTQAbZ7Xg/94h3eholFSfsNfb4Wcn/zFS7Q8=",
    "sha256-mfuXq0cCuoi1BljuJbF/PCH6/lPM1BpVIiZuL8RWARc=",
    "sha256-GvRmtdqXjUBZsOf479GTwUV/vLtnXC6knIBQw5n2/LM=",
    "sha256-EfJUDvysn9UNw1dJRWBq6rNBPqopBzilU8CDdSVKszw=",
    "sha256-9Wf/rINIu9c+4eGABzBY4gWfHnOCwOvsfGrulDl1k2w=",
    "sha256-UY2hZ/FNDf36+UcpWa6zpel9DujTXaw0E8XOULKWrR0=",
    "sha256-3F2PabeQkLmDYLouzcUW7zXgQvXB+kHVjGX00L5UCw4=",
}


class PartnerHtmlParser(HTMLParser):
    def __init__(self, path: Path) -> None:
        super().__init__(convert_charrefs=True)
        self.path = path
        self.metadata: dict[str, str] = {}
        self.script_hashes: set[str] = set()
        self.script_count = 0
        self.iframe_count = 0
        self.csp: dict[str, list[str]] = {}
        self._script_parts: list[str] | None = None
        self._style_parts: list[str] | None = None
        self._in_head = False
        self._seen_resource = False
        self._csp_seen = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "head":
            self._in_head = True

        values = dict(attrs)
        if any(name.lower().startswith("on") for name, _ in attrs):
            raise ValueError(f"{self.path}: inline event handlers are not allowed")
        for name, value in attrs:
            if name.lower() == "style":
                self._validate_css(value or "")

        if tag.lower() == "meta":
            name = (values.get("name") or "").lower()
            if name.startswith(META_PREFIX):
                field = name.removeprefix(META_PREFIX)
                if field in META_FIELDS:
                    if field in self.metadata:
                        raise ValueError(f"{self.path}: duplicate metadata field '{field}'")
                    self.metadata[field] = values.get("content") or ""

            http_equiv = (values.get("http-equiv") or "").lower()
            if http_equiv == "refresh":
                raise ValueError(f"{self.path}: meta refresh redirects are not allowed")
            if http_equiv == "content-security-policy":
                if not self._in_head:
                    raise ValueError(f"{self.path}: Content-Security-Policy metadata must be in the head")
                if self._csp_seen:
                    raise ValueError(f"{self.path}: duplicate Content-Security-Policy metadata")
                if self._seen_resource:
                    raise ValueError(f"{self.path}: Content-Security-Policy metadata must precede page resources")
                self._csp_seen = True
                self.csp = parse_content_security_policy(values.get("content") or "", self.path)

        elif tag.lower() == "script":
            self._seen_resource = True
            self.script_count += 1
            if self._script_parts is not None:
                raise ValueError(f"{self.path}: nested script tags are not allowed")
            if attrs:
                raise ValueError(f"{self.path}: script tags with attributes are not allowed")
            self._script_parts = []

        elif tag.lower() == "iframe":
            self._seen_resource = True
            self.iframe_count += 1
            src = values.get("src") or ""
            parsed_url = urlsplit(src)
            if (
                parsed_url.scheme != "https"
                or parsed_url.hostname != "www.youtube-nocookie.com"
                or parsed_url.username
                or parsed_url.password
                or not re.fullmatch(r"/embed/[A-Za-z0-9_-]{11}", parsed_url.path)
                or parsed_url.query
                or parsed_url.fragment
                or "srcdoc" in values
            ):
                raise ValueError(f"{self.path}: only YouTube privacy-enhanced embeds are allowed")

        elif tag.lower() == "style":
            self._seen_resource = True
            if self._style_parts is not None:
                raise ValueError(f"{self.path}: nested style tags are not allowed")
            self._style_parts = []

        elif tag.lower() in {"link", "img"}:
            self._seen_resource = True

    def handle_data(self, data: str) -> None:
        if self._script_parts is not None:
            self._script_parts.append(data)
        if self._style_parts is not None:
            self._style_parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "head":
            self._in_head = False
            return
        if tag.lower() == "style":
            if self._style_parts is None:
                raise ValueError(f"{self.path}: unmatched closing style tag")
            self._validate_css("".join(self._style_parts))
            self._style_parts = None
            return
        if tag.lower() != "script":
            return
        if self._script_parts is None:
            raise ValueError(f"{self.path}: unmatched closing script tag")

        script = "".join(self._script_parts).encode("utf-8")
        script_hash = "sha256-" + b64encode(sha256(script).digest()).decode("ascii")
        if script_hash not in TRUSTED_INLINE_SCRIPT_HASHES:
            raise ValueError(f"{self.path}: unapproved inline script")
        self.script_hashes.add(script_hash)
        self._script_parts = None

    def _validate_css(self, css: str) -> None:
        error = f"{self.path}: CSS que carga recursos externos no está permitido"
        normalized_css = re.sub(r"/\*.*?\*/", "", css, flags=re.DOTALL)

        def decode_escape(match: re.Match[str]) -> str:
            code_point = match.group(1)
            if code_point is None:
                return match.group(2)
            value = int(code_point, 16)
            if value == 0 or value > 0x10FFFF or 0xD800 <= value <= 0xDFFF:
                return "\uFFFD"
            return chr(value)

        normalized_css = CSS_ESCAPE_PATTERN.sub(decode_escape, normalized_css)
        if CSS_UNSAFE_RESOURCE_PATTERN.search(normalized_css):
            raise ValueError(error)

        url_starts = list(CSS_URL_START_PATTERN.finditer(normalized_css))
        url_matches = list(CSS_URL_PATTERN.finditer(normalized_css))
        if len(url_starts) != len(url_matches):
            raise ValueError(error)

        for match in url_matches:
            value = match.group(1).strip()
            if len(value) >= 2 and value[0] in {"'", '"'} and value[-1] == value[0]:
                value = value[1:-1].strip()
            if re.fullmatch(r"\./[A-Za-z0-9_-]+\.webp", value, re.IGNORECASE):
                continue
            if value.lower().startswith("data:image/"):
                continue
            raise ValueError(error)


def parse_content_security_policy(value: str, path: Path) -> dict[str, list[str]]:
    directives: dict[str, list[str]] = {}
    for raw_directive in value.split(";"):
        parts = raw_directive.split()
        if not parts:
            continue
        name = parts[0].lower()
        if name in directives:
            raise ValueError(f"{path}: duplicate Content Security Policy directive '{name}'")
        directives[name] = parts[1:]

    required = {
        "default-src": ["'none'"],
        "img-src": ["'self'", "https:", "data:"],
        "style-src": ["'unsafe-inline'"],
        "frame-src": ["https://www.youtube-nocookie.com"],
        "base-uri": ["'none'"],
        "form-action": ["'none'"],
    }
    for name, sources in required.items():
        if directives.get(name) != sources:
            raise ValueError(f"{path}: Content Security Policy must set {name} to {' '.join(sources)}")

    if set(directives) - (set(required) | {"script-src"}):
        raise ValueError(f"{path}: Content Security Policy contains unsupported directives")

    script_sources = directives.get("script-src", [])
    if script_sources == ["'none'"] or not script_sources:
        return directives
    allowed_script_hashes = {
        source[1:-1]
        for source in script_sources
        if source.startswith("'") and source.endswith("'")
    }
    if (
        not script_sources
        or len(allowed_script_hashes) != len(script_sources)
        or not allowed_script_hashes.issubset(TRUSTED_INLINE_SCRIPT_HASHES)
    ):
        raise ValueError(f"{path}: Content Security Policy must only allow approved script hashes")
    return directives


def validate_partner_html(path: Path, html: str) -> PartnerHtmlParser:
    parser = PartnerHtmlParser(path)
    parser.feed(html)
    parser.close()

    if parser.script_count != len(re.findall(r"<\s*script\b", html, re.IGNORECASE)):
        raise ValueError(f"{path}: malformed or hidden script tag")
    if parser.iframe_count != len(re.findall(r"<\s*iframe\b", html, re.IGNORECASE)):
        raise ValueError(f"{path}: malformed or hidden iframe tag")
    if parser._style_parts is not None:
        parser._validate_css("".join(parser._style_parts))
        raise ValueError(f"{path}: unclosed style tag")
    if parser._script_parts is not None:
        raise ValueError(f"{path}: unclosed script tag")
    if not parser.csp:
        raise ValueError(f"{path}: missing required Content-Security-Policy metadata")
    script_sources = parser.csp.get("script-src", [])
    csp_script_hashes = {source[1:-1] for source in script_sources if source.startswith("'") and source.endswith("'")}
    if parser.script_hashes:
        if parser.script_hashes != csp_script_hashes:
            raise ValueError(f"{path}: Content-Security-Policy must authorize only its trusted inline script")
    elif script_sources and script_sources != ["'none'"]:
        raise ValueError(f"{path}: Content-Security-Policy must not authorize unused scripts")
    return parser


def decode_image(data_uri: str, path: Path) -> bytes:
    match = IMAGE_DATA_URI_PATTERN.fullmatch(data_uri)
    if not match:
        raise ValueError(f"{path}: unsupported embedded image format")

    if len(match.group(2)) > MAX_EMBEDDED_IMAGE_BYTES * 4 // 3 + 4:
        raise ValueError(f"{path}: embedded image exceeds the size limit")
    try:
        image_bytes = b64decode(match.group(2), validate=True)
    except ValueError as error:
        raise ValueError(f"{path}: invalid embedded image data") from error
    if len(image_bytes) > MAX_EMBEDDED_IMAGE_BYTES:
        raise ValueError(f"{path}: embedded image exceeds the size limit")

    expected_format = {"png": "PNG", "jpeg": "JPEG", "webp": "WEBP"}[match.group(1).lower()]
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(image_bytes)) as image:
                if image.format != expected_format:
                    raise ValueError(f"{path}: embedded image MIME type does not match its content")
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise ValueError(f"{path}: embedded image exceeds the pixel limit")
                image.load()
                has_alpha = "A" in image.getbands() or "transparency" in image.info
                converted = image.convert("RGBA" if has_alpha else "RGB")
                output = BytesIO()
                converted.save(output, format="WEBP", quality=85, method=6)
                return output.getvalue()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning, UnidentifiedImageError, OSError) as error:
        raise ValueError(f"{path}: embedded image could not be decoded safely") from error


def externalize_embedded_images(folder: Path, html: str, metadata: dict[str, str]) -> str:
    matches = list(IMAGE_DATA_URI_PATTERN.finditer(html))
    if not matches:
        return html

    image_sources = list(dict.fromkeys(match.group(0) for match in matches))
    source_to_name: dict[str, str] = {}
    for field in ("avatar", "banner"):
        source = metadata.get(field, "")
        if IMAGE_DATA_URI_PATTERN.fullmatch(source):
            source_to_name.setdefault(source, f"{field}.webp")

    next_image_number = 1
    for source in image_sources:
        if source not in source_to_name:
            source_to_name[source] = f"image-{next_image_number}.webp"
            next_image_number += 1

    total_bytes = 0
    image_assets: list[tuple[str, bytes]] = []
    for source, filename in source_to_name.items():
        image_bytes = decode_image(source, folder / filename)
        total_bytes += len(b64decode(IMAGE_DATA_URI_PATTERN.fullmatch(source).group(2)))
        if total_bytes > MAX_EMBEDDED_IMAGE_BYTES:
            raise ValueError(f"{folder / 'index.html'}: embedded images exceed the total size limit")
        image_assets.append((filename, image_bytes))

    for filename, image_bytes in image_assets:
        (folder / filename).write_bytes(image_bytes)

    return IMAGE_DATA_URI_PATTERN.sub(
        lambda match: f"./{source_to_name[match.group(0)]}",
        html,
    )


def normalize_https_image_url(value: str, path: Path, field: str) -> str:
    if any(ord(character) < 0x20 for character in value):
        raise ValueError(f"{path}: invalid external {field} image URL")

    try:
        parsed_url = urlsplit(value)
        hostname = parsed_url.hostname or ""
        port = parsed_url.port
    except ValueError as error:
        raise ValueError(f"{path}: invalid external {field} image URL") from error
    if (
        parsed_url.scheme.lower() != "https"
        or not re.fullmatch(r"[A-Za-z0-9.-]+", hostname)
        or parsed_url.username
        or parsed_url.password
    ):
        raise ValueError(f"{path}: invalid external {field} image URL")

    netloc = hostname.lower() + (f":{port}" if port else "")
    safe_url_characters = "/:@!$&'()*+,;=-._~%"
    safe_query_characters = safe_url_characters + "?"
    return urlunsplit(
        (
            "https",
            netloc,
            quote(parsed_url.path, safe=safe_url_characters),
            quote(parsed_url.query, safe=safe_query_characters),
            quote(parsed_url.fragment, safe=safe_query_characters),
        )
    )


def parse_partner_tags(value: str, path: Path) -> list[str]:
    if not value.strip():
        return []
    try:
        tags = json.loads(value)
    except json.JSONDecodeError as error:
        raise ValueError(f"{path}: partner tags must be a JSON array") from error
    if not isinstance(tags, list):
        raise ValueError(f"{path}: partner tags must be a JSON array")
    if len(tags) > MAX_PARTNER_TAGS:
        raise ValueError(f"{path}: partners may select up to {MAX_PARTNER_TAGS} tags")
    if any(not isinstance(tag, str) or tag not in PARTNER_TAG_IDS for tag in tags):
        raise ValueError(f"{path}: partner tags contain an unsupported tag ID")
    if len(set(tags)) != len(tags):
        raise ValueError(f"{path}: partner tags must not contain duplicates")
    return tags


def load_partner(folder: Path) -> dict[str, object]:
    index_file = folder / "index.html"
    html = index_file.read_text(encoding="utf-8-sig")
    parser = validate_partner_html(index_file, html)

    slug = folder.name
    if not SLUG_PATTERN.fullmatch(slug):
        raise ValueError(f"{index_file}: folder name '{slug}' is not a valid slug")

    metadata = parser.metadata
    missing = {"slug", "handle"} - metadata.keys()
    if missing:
        fields = ", ".join(sorted(missing))
        raise ValueError(f"{index_file}: missing required metadata: {fields}")
    if metadata["slug"] != slug:
        raise ValueError(
            f"{index_file}: metadata slug '{metadata['slug']}' does not match folder '{slug}'"
        )

    updated_html = externalize_embedded_images(folder, html, metadata)
    if updated_html != html:
        index_file.write_text(updated_html, encoding="utf-8")
        html = updated_html
        parser = validate_partner_html(index_file, html)
        metadata = parser.metadata

    def directory_image(field: str) -> str:
        value = metadata.get(field, "").strip()
        if not value:
            return ""
        if re.match(r"https://", value, re.IGNORECASE):
            return normalize_https_image_url(value, index_file, field)
        if not re.fullmatch(r"\./[A-Za-z0-9_-]+\.webp", value):
            raise ValueError(f"{index_file}: {field} must reference a local WebP asset or HTTPS URL")
        asset = folder / value[2:]
        if not asset.is_file():
            raise ValueError(f"{index_file}: missing {field} image asset '{value[2:]}'")
        return f"./partners/{slug}/{asset.name}"

    return {
        "slug": slug,
        "handle": metadata["handle"] or f"@{slug}",
        "name": metadata.get("name", ""),
        "tags": parse_partner_tags(metadata.get("tags", ""), index_file),
        "avatar": directory_image("avatar"),
        "banner": directory_image("banner"),
        "url": f"./partners/{slug}/index.html",
    }


def main() -> int:
    if not PARTNERS_DIR.is_dir():
        print(f"Partners directory not found: {PARTNERS_DIR}", file=sys.stderr)
        return 1

    try:
        partners = [
            load_partner(folder)
            for folder in sorted(PARTNERS_DIR.iterdir(), key=lambda item: item.name.casefold())
            if folder.is_dir() and (folder / "index.html").is_file()
        ]
    except (OSError, UnicodeError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1

    serialized = json.dumps(partners, ensure_ascii=False, indent=2)
    serialized = (
        serialized.replace("<", "\\u003c")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )
    OUTPUT_FILE.write_text(
        "/** Generated by scripts/generate_partners_data.py. Do not edit by hand. */\n"
        f"window.PARTNERS_DATA = {serialized};\n",
        encoding="utf-8",
    )
    print(f"Generated {OUTPUT_FILE} with {len(partners)} partner(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
