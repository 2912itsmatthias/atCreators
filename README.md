# atCreators

atCreators is a static website and Partner Page Builder by Polilla Doméstica Creative Studios. It provides a creator community hub, a directory of Partners, and a browser-based tool for building standalone Partner pages.

## Features

- Spanish and English interface for the Hub, Partner directory, and Builder.
- Partner directory generated from metadata in Partner pages.
- Browser-based Partner Page Builder with live preview, JSON project import/export, and standalone HTML export.
- Avatar, banner, and content-image uploads with image optimization and framing controls.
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
└── scripts/
    └── generate_partners_data.py
```

## Run locally

Serve the repository root with any static HTTP server. For example, with Python:

```bash
python -m http.server 8000
```

Then open:

- Hub and Partner directory: <http://localhost:8000/atcreators/>
- Partner Page Builder: <http://localhost:8000/builder/builder.html>

The Builder works on desktop screens. The exported `index.html` is intended to be placed in its Partner's directory under `atcreators/partners/`.

## Update the Partner directory

Each Partner page must include metadata in its `<head>` using these names:

```html
<meta name="atcreators-partner-slug" content="partner-slug">
<meta name="atcreators-partner-handle" content="@partner">
```

The slug must match the Partner's folder name. Optional metadata fields are `name`, `category`, `avatar`, and `banner`, using the same `atcreators-partner-` prefix.

After adding or updating a Partner page, run this from the repository root:

```bash
python scripts/generate_partners_data.py
```

This regenerates `atcreators/partners-data.js`; do not edit that generated file by hand.

## License and permissions

This repository is publicly viewable, but it is not open source and is not provided under an open-source license. All rights are reserved by Polilla Doméstica Creative Studios, subject to any rights held by the creators of Partner-submitted content. Only Polilla Doméstica Creative Studios is authorized to modify this project. See [LICENSE](./LICENSE) for the full terms.
