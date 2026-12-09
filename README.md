# atCreators

atCreators is a static website and Partner Page Builder by Polilla Doméstica Creative Studios. It provides a creator community hub, a directory of Partners, and a browser-based tool for building standalone Partner pages.

## Features

- Spanish and English interface for the Hub, Partner directory, and Builder.
- Partner directory generated from metadata in Partner pages.
- Browser-based Partner Page Builder with live preview, JSON project import/export, and standalone HTML export.
- Searchable creator-language selection with badges translated to English or Spanish for each visitor.
- Avatar, banner, and content-image uploads with image optimization and framing controls.
- YouTube video embeds with a responsive player.
- No server-side application or third-party JavaScript dependencies.

## Project structure

```text
atcreators/
├── atcreators/
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   ├── partners-data.js        # Generated directory data
│   └── partners/
│       └── <partner-slug>/
│           └── index.html
├── builder/
│   ├── builder.html
│   └── builder-icon.svg
├── .github/
│   └── workflows/
│       └── pages.yml
├── index.html                 # Redirects the Pages site root to the Hub
├── requirements-build.txt     # Python dependency for image conversion
└── scripts/
    └── generate_partners_data.py
```

## GitHub Pages

The site is hosted with GitHub Pages and deployed automatically by GitHub Actions whenever changes are pushed to `main`. The repository root redirects to the Hub. After the first deployment finishes, open <https://2912itsmatthias.github.io/atCreators/>.

The Partner Page Builder is available at <https://2912itsmatthias.github.io/atCreators/builder/builder.html> and works on desktop screens. An exported Partner `index.html` is intended to be placed in that Partner's directory under `atcreators/partners/`.

## Update the Partner directory

Each Partner page must include metadata in its `<head>` using these names:

```html
<meta name="atcreators-partner-slug" content="partner-slug">
<meta name="atcreators-partner-handle" content="@partner">
```

The slug must match the Partner's folder name. Optional metadata fields are `name`, `tags`, `avatar`, and `banner`, using the same `atcreators-partner-` prefix. `tags` is a JSON array of up to six stable IDs from `atcreators/partner-tags.js` (for example `["game-dev","illustrator","variety"]`). The directory translates those tag IDs for each visitor's selected language.

Before running the generator locally, install the build dependency:

```bash
python -m pip install -r requirements-build.txt
```

Then validate and process Partner pages from the repository root:

```bash
python scripts/generate_partners_data.py
```

The generator rejects pages with unapproved scripts, inline event handlers, or non-YouTube iframes. It also checks the page's Content Security Policy, converts embedded images to WebP assets in the Partner folder, and regenerates `atcreators/partners-data.js`; do not edit that generated file by hand. GitHub Actions runs this validation and generation before deploying.

## Cambiar el script de las páginas de Partner

Si editás el script inline que exporta el Builder, recalculá su hash SHA-256 y actualizá el valor en la CSP de `buildExportHtml` en `builder/builder.html` y en `TRUSTED_INLINE_SCRIPT_HASHES` de `scripts/generate_partners_data.py`. El hash incluye el comentario y los espacios; si no coincide, el navegador bloqueará el script y el selector de idioma dejará de funcionar.

## License and permissions

This repository is publicly viewable, but it is not open source and is not provided under an open-source license. All rights are reserved by Polilla Doméstica Creative Studios, subject to any rights held by the creators of Partner-submitted content. Only Polilla Doméstica Creative Studios is authorized to modify this project. See [LICENSE](./LICENSE) for the full terms.
