/*
 * atCreators — Partner package export helpers.
 *
 * This file is loaded by builder.html and is also required by the Node test
 * suite, so it must stay dependency-free and must not touch the DOM at load time.
 *
 * The exported package contains one folder named after the current profile slug
 * and nothing else, so PDCS can copy only that folder into
 * atcreators/partners/{slug}/.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ACExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SCHEMA_VERSION = 1;

  // These limits intentionally match scripts/generate_partners_data.py so an
  // exported folder always passes the partner generator after integration.
  var MAX_IMAGE_BYTES = 3 * 1024 * 1024;
  var MAX_TOTAL_IMAGE_BYTES = 10 * 1024 * 1024;
  var MAX_IMAGES = 12;
  var MAX_IMAGE_PIXELS = 40000000;
  var MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  var MAX_BLOCKS = 50;
  var IMAGE_TIMEOUT_MS = 20000;

  var MAX_FIELD_LENGTHS = {
    slug: 64,
    handle: 64,
    name: 120,
    heading: 200,
    paragraph: 5000,
    label: 120,
    meta: 120,
    alt: 200,
    url: 2048
  };

  var SLUG_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
  var RESERVED_SLUGS = { "index": true, "partners": true, "builder": true, "assets": true };

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
    return bytes + " B";
  }

  function normalizeSlug(value) {
    return String(value == null ? "" : value).replace(/[^A-Za-z0-9_-]/g, "");
  }

  function slugProblem(value) {
    var slug = String(value == null ? "" : value);
    if (!slug) return "empty";
    if (!SLUG_PATTERN.test(slug)) return "invalid";
    if (slug === "." || slug === "..") return "invalid";
    if (slug.charAt(0) === "-" || slug.charAt(0) === "_") return "invalid";
    if (RESERVED_SLUGS[slug.toLowerCase()]) return "reserved";
    return "";
  }

  function canonicalImageName(role, index) {
    if (role === "avatar") return "avatar.webp";
    if (role === "banner") return "banner.webp";
    var position = Number(index);
    if (!Number.isInteger(position) || position < 1) return "";
    return "image-" + String(position < 10 ? "0" + position : position) + ".webp";
  }

  function toBytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    if (typeof value === "string") return new TextEncoder().encode(value);
    throw new TypeError("Unsupported ZIP entry payload");
  }

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var index = 0; index < 256; index += 1) {
      var value = index;
      for (var bit = 0; bit < 8; bit += 1) {
        value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      }
      table[index] = value >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var index = 0; index < bytes.length; index += 1) {
      crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosTimestamp(date) {
    var moment = date instanceof Date ? date : new Date();
    var year = moment.getFullYear();
    if (year < 1980) year = 1980;
    return {
      time: ((moment.getHours() & 0x1f) << 11) | ((moment.getMinutes() & 0x3f) << 5) | ((moment.getSeconds() >> 1) & 0x1f),
      date: (((year - 1980) & 0x7f) << 9) | (((moment.getMonth() + 1) & 0x0f) << 5) | (moment.getDate() & 0x1f)
    };
  }

  /**
   * Build a stored (uncompressed) ZIP archive.
   * @param {Array<{name: string, data: string|Uint8Array|ArrayBuffer}>} files
   * @param {Date} [date]
   * @returns {Uint8Array}
   */
  function buildZip(files, date) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new Error("A ZIP package needs at least one file.");
    }
    var encoder = new TextEncoder();
    var stamp = dosTimestamp(date);
    var entries = files.map(function (file) {
      if (!file || typeof file.name !== "string" || !file.name) {
        throw new Error("Every ZIP entry needs a file name.");
      }
      var name = file.name;
      if (name.indexOf("\\") !== -1 || name.split("/").some(function (part) { return part === ".." || part === ""; })) {
        throw new Error("Unsafe ZIP entry name: " + name);
      }
      return { nameBytes: encoder.encode(name), data: toBytes(file.data) };
    });

    var localChunks = [];
    var centralChunks = [];
    var offset = 0;

    entries.forEach(function (entry) {
      var nameLength = entry.nameBytes.length;
      var checksum = crc32(entry.data);
      var local = new Uint8Array(30 + nameLength);
      var localView = new DataView(local.buffer);
      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 0x0800, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, stamp.time, true);
      localView.setUint16(12, stamp.date, true);
      localView.setUint32(14, checksum, true);
      localView.setUint32(18, entry.data.length, true);
      localView.setUint32(22, entry.data.length, true);
      localView.setUint16(26, nameLength, true);
      localView.setUint16(28, 0, true);
      local.set(entry.nameBytes, 30);
      localChunks.push(local, entry.data);

      var central = new Uint8Array(46 + nameLength);
      var centralView = new DataView(central.buffer);
      centralView.setUint32(0, 0x02014b50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 0x0800, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, stamp.time, true);
      centralView.setUint16(14, stamp.date, true);
      centralView.setUint32(16, checksum, true);
      centralView.setUint32(20, entry.data.length, true);
      centralView.setUint32(24, entry.data.length, true);
      centralView.setUint16(28, nameLength, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      central.set(entry.nameBytes, 46);
      centralChunks.push(central);

      offset += local.length + entry.data.length;
    });

    var centralSize = centralChunks.reduce(function (total, chunk) { return total + chunk.length; }, 0);
    var end = new Uint8Array(22);
    var endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, entries.length, true);
    endView.setUint16(10, entries.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, offset, true);
    endView.setUint16(20, 0, true);

    var total = offset + centralSize + end.length;
    var archive = new Uint8Array(total);
    var cursor = 0;
    localChunks.concat(centralChunks, [end]).forEach(function (chunk) {
      archive.set(chunk, cursor);
      cursor += chunk.length;
    });
    return archive;
  }

  function readAscii(bytes, start, length) {
    return String.fromCharCode.apply(null, Array.prototype.slice.call(bytes, start, start + length));
  }

  /** Minimal ZIP reader used by tests and by PDCS inspection scripts. */
  function readZip(archive) {
    var bytes = toBytes(archive);
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var entries = [];
    var cursor = 0;
    while (cursor + 30 <= bytes.length && view.getUint32(cursor, true) === 0x04034b50) {
      var flags = view.getUint16(cursor + 6, true);
      var size = view.getUint32(cursor + 18, true);
      var nameLength = view.getUint16(cursor + 26, true);
      var extraLength = view.getUint16(cursor + 28, true);
      var name = new TextDecoder().decode(bytes.subarray(cursor + 30, cursor + 30 + nameLength));
      var dataStart = cursor + 30 + nameLength + extraLength;
      entries.push({ name: name, data: bytes.slice(dataStart, dataStart + size), utf8: Boolean(flags & 0x0800) });
      cursor = dataStart + size;
    }
    return entries;
  }

  function sniffImageType(bytes) {
    if (!bytes || bytes.length < 12) return "";
    if (readAscii(bytes, 0, 4) === "RIFF" && readAscii(bytes, 8, 4) === "WEBP") return "image/webp";
    if (bytes[0] === 0x89 && readAscii(bytes, 1, 3) === "PNG") return "image/png";
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
    return "";
  }

  function ratingLabel(value) {
    if (value === 2) return "level 2 — sensitive audiences (highlighted banner)";
    if (value === 3) return "level 3 — adult content (blocking notice)";
    return "level 1 — general audiences (no notice)";
  }

  function buildSummary(details) {
    var rating = [1, 2, 3].indexOf(details.contentRating) === -1 ? 1 : details.contentRating;
    var lines = [
      "atCreators partner package — content summary",
      "",
      "slug: " + (details.slug || ""),
      "handle: " + (details.handle || ""),
      "name: " + (details.name || ""),
      "tags: " + ((details.tags || []).join(", ") || "none"),
      "language: " + (details.language || "not set"),
      "content rating: " + ratingLabel(rating),
      "creator confirmed the rating: " + (details.contentRatingConfirmed ? "yes" : "no"),
      "generated: " + (details.generatedAt || new Date().toISOString()),
      "",
      "content:"
    ];
    if (!details.content || details.content.length === 0) lines.push("  (no content blocks)");
    (details.content || []).forEach(function (item, index) {
      lines.push("  " + (index + 1) + ". " + item);
    });
    lines.push("", "files:");
    if (!details.files || details.files.length === 0) lines.push("  none");
    (details.files || []).forEach(function (file) {
      lines.push("  " + file.name + " (" + formatBytes(file.size || 0) + ")");
    });
    lines.push("", "localized images:");
    if (!details.localized || details.localized.length === 0) lines.push("  none");
    (details.localized || []).forEach(function (item) {
      lines.push("  " + item.filename);
    });
    lines.push("", "images kept as external URLs:");
    if (!details.external || details.external.length === 0) lines.push("  none");
    // Only the role, file name and public host are reported: full CDN URLs can
    // carry expiring tokens and must not end up in a review file.
    (details.external || []).forEach(function (item) {
      lines.push("  " + (item.role || "image") + (item.host ? " (" + item.host + ")" : ""));
    });
    lines.push("", "warnings:");
    if (!details.warnings || details.warnings.length === 0) lines.push("  none");
    (details.warnings || []).forEach(function (warning) {
      lines.push("  - " + warning);
    });
    lines.push("", "Only index.html and the images in the slug folder are published.");
    return lines.join("\n") + "\n";
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION,
    MAX_IMAGE_BYTES: MAX_IMAGE_BYTES,
    MAX_TOTAL_IMAGE_BYTES: MAX_TOTAL_IMAGE_BYTES,
    MAX_IMAGES: MAX_IMAGES,
    MAX_IMAGE_PIXELS: MAX_IMAGE_PIXELS,
    MAX_IMPORT_BYTES: MAX_IMPORT_BYTES,
    MAX_BLOCKS: MAX_BLOCKS,
    MAX_FIELD_LENGTHS: MAX_FIELD_LENGTHS,
    IMAGE_TIMEOUT_MS: IMAGE_TIMEOUT_MS,
    RESERVED_SLUGS: RESERVED_SLUGS,
    formatBytes: formatBytes,
    normalizeSlug: normalizeSlug,
    slugProblem: slugProblem,
    canonicalImageName: canonicalImageName,
    crc32: crc32,
    buildZip: buildZip,
    readZip: readZip,
    sniffImageType: sniffImageType,
    buildSummary: buildSummary
  };
});
