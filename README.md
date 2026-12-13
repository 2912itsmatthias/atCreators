# atCreators

Directory of creators and profile builder for atCreators by Polilla Doméstica Creative Studios.

atCreators is a static site: a community hub, a curated directory of Partner creators, and a
browser-based tool for building a Partner profile page. There is no backend, no account system and
no CMS. Pages are plain HTML, CSS and JavaScript served by GitHub Pages.

## What you will find

- **Hub** — who atCreators is, what it offers, and how to reach the studio.
- **Partners** — the creator directory. Each card shows the Partner handle, name, tags and a badge
  for the language that creator speaks.
- **Partner profiles** — a standalone page per Partner with an avatar, a banner and a free-form body
  of headings, paragraphs, lists, quotes, dividers, images, galleries, two-column rows, link buttons,
  social links and YouTube videos.
- **Profile Builder** — a tool that turns that content into a ready-to-review page package, with a
  live preview you can click to jump to a block, project import/export and a single ZIP download.
  The editing panel sits on the right so the page keeps the centre of the window.

The site and the Builder are available in Spanish and English. The language selector remembers the
choice, and the badge on a profile tells each visitor which language that creator speaks, translated
into the visitor's own language.

## Building a profile

The Builder is at <https://2912itsmatthias.github.io/atCreators/builder/builder.html> and is designed
for desktop screens.

1. Open the Builder and fill in the profile. **User / Folder** is the Partner slug: 1 to 64 letters,
   numbers, hyphens or underscores. Rebuilding a profile that is already published is expected — a
   Partner can export the same slug again.
2. Choose **Export ZIP** to download `{slug}.zip`. The archive has this layout:

   ```
   {slug}.zip
   ├─ project.json      the editable project, so the profile can be rebuilt later
   ├─ summary.txt       a human-readable outline for review
   └─ {slug}/
      ├─ index.html
      ├─ avatar.webp
      ├─ banner.webp
      └─ image-NN.webp
   ```

   An image used twice is stored once. `summary.txt` lists the content blocks, which images were
   saved locally, which ones kept an external URL, and why. Neither `project.json` nor `summary.txt`
   contains full URLs, access tokens or local paths. Only the `{slug}/` folder is published.
3. Send the ZIP to Polilla Doméstica Creative Studios for review. The Builder runs entirely in your
   browser: it never uploads anything, never writes to the repository and never publishes a page.

Publishing is controlled by Polilla Doméstica Creative Studios. A page appears in the directory only
after review.

### Content advisories

The first field in the identity panel asks whether the page could contain something that is not
suitable for all ages. Mark it **yes** whenever that is true: the exported page then opens behind a
blocking notice with two choices. **I know what I'm doing** reveals the profile and keeps a permanent
advisory above it; **Back to the Hub** leaves without showing the page. The blocking notice is
remembered for the tab session, so a reload does not ask again, and it never changes the content.

Independently of that choice, every profile shows a one-time notice about buttons and links. That
notice is shared across the directory, so it appears once per browser, and dismissing it never
hides the permanent advisory. Both are described in
[Use and safety](https://2912itsmatthias.github.io/atCreators/atcreators/usage.html).

## Images and external URLs

The Builder tries to download each image so that the package is self-contained. Those downloads run
from your browser with CORS, without cookies, credentials or any proxy. A host that does not allow
cross-origin reads cannot be used, and neither can an image that times out, returns the wrong bytes,
exceeds 3 MiB, brings the package over 10 MiB in total, or decodes to more than 40 million pixels.

In those cases the package keeps the original external URL instead of writing a broken local path,
and the export panel warns about it. The image still loads for visitors, but it depends on that host.
Prefer local images for anything that has to keep working.

## Official assets

The atCreators brand files (the favicon, the social card and Spark, the mascot) are published as they
are. They keep their full resolution and their full composition: the page scales them with CSS and
never trims, crops or re-encodes them. If a layout needs a different framing, change the display size
in CSS instead of editing the file, and keep the declared `width` and `height` in the markup equal to
the real dimensions so the page does not jump while it loads.

When a layout genuinely needs a tighter framing, add a **separate derivative file** and leave the
original alone. `atcreators/spark-bust.webp` is that case: it is a crop of the standing pose, used by
the not-found page to show the head and upper torso, while `atcreators/spark.webp` keeps the full body
at full size. Name the derivative after what it is, never overwrite the original, and do not enlarge a
crop past the resolution of the source.

## Languages

A profile page is written in one language. The page shell — navigation, footer and legal links — is
translated for each visitor, and the badge on the profile states which language the creator speaks.
Content translation is not automatic: a profile that needs a fully bilingual body has to carry both
versions in its own page script.

## Becoming a Partner

The directory is curated. Every profile is reviewed and published by Polilla Doméstica Creative
Studios, and there is no open sign-up: a creator who wants to join writes to
<pdcstudios.team@gmail.com> and PDCS decides whether the profile is accepted.

Applications are reviewed without regard to gender or country. With people under 18, PDCS keeps a
deliberate distance for its own policies and for the law of each region: a minor's application is
handled case by case, may require authorization from a parent or guardian, and is less likely to be
accepted, though it is not ruled out.

## Privacy

The site stores your language choice, your cookie preference and whether you already saw the profile
safety notice in your browser's local storage. No external analytics platform is loaded. The Builder
processes everything locally; when it downloads an image, that request comes from your browser and
the host can see your IP address and browser details. See
[Privacy](https://2912itsmatthias.github.io/atCreators/atcreators/privacy.html),
[Terms](https://2912itsmatthias.github.io/atCreators/atcreators/terms.html) and
[Use and safety](https://2912itsmatthias.github.io/atCreators/atcreators/usage.html) for the full
text.

Reports about the site's behaviour are welcome — see [SECURITY.md](./SECURITY.md) for vulnerabilities
and [CONTRIBUTING.md](./CONTRIBUTING.md) for everything else.

## License and permissions

This repository is publicly viewable, but it is not open source and is not provided under an
open-source license. All rights are reserved by Polilla Doméstica Creative Studios, subject to any
rights held by the creators of Partner-submitted content. Only Polilla Doméstica Creative Studios is
authorized to modify this project. See [LICENSE](./LICENSE) for the full terms.

Spark is the atCreators mascot and part of the project's brand identity, owned by Polilla Doméstica
Creative Studios. Do not use Spark, or a variation of it, outside the project, and do not present it
as another creator's character or as an author from outside atCreators. The same text appears on the
not-found page and in the [terms and conditions](./atcreators/terms.html).

## Contact

Polilla Doméstica Creative Studios — <pdcstudios.team@gmail.com>
