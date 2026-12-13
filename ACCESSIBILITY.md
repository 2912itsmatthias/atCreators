# Accessibility

atCreators is a directory of creators. A page that only works for some people is not finished, so
accessibility is part of how the site is built, not a separate task.

This document describes what we aim for, what the site currently does, where it falls short, and how
to tell us about a barrier.

## Our target

We aim to meet **WCAG 2.2 level AA** across the hub, the Partner directory, the Partner profiles and
the Profile Builder.

This is a commitment, not a certification. The site has not been audited by an independent
accessibility specialist. Automated checks cover structure and interaction contracts; they cannot hear a
screen reader or judge whether a page feels comfortable. Where we know about a gap, it is listed below
instead of being left out.

## What the site does today

- **Structure.** Pages use landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page and a
  logical heading order.
- **Language.** The `lang` attribute follows the selected language, and switching language updates it.
  The partner-language badge is translated for the visitor, so it is read in their own language.
- **Keyboard.** Navigation, language selectors, profile links, the gate and Builder controls are native
  links and buttons, reachable and operable with the keyboard alone. The first Tab stop is a skip link
  that moves focus to the main content without changing the route. This applies to the hub, the
  directory pages and every generated Partner profile.
- **Dialogs and focus.** A level-3 profile opens behind a blocking notice that moves focus inside,
  makes the rest of the page inert, and returns focus to the main content when the visitor continues.
  The cookie popover and the tooltips close with Escape without moving focus.
- **Screen-reader structure.** Landmarks, one `h1` per page, labelled navigation groups, `aria-current`
  on the active legal link, accessible names on icon-only controls, and live regions for export and
  upload status give a screen reader a reliable outline. Decorative icons and screenshots of text are
  hidden or described; the notices themselves are real text, not images.
- **Custom colors.** The Builder ships a palette that meets AA and now measures the contrast of a
  custom palette against the page and card backgrounds. When body text, secondary text or links fall
  below 4.5:1, the appearance panel says so before the package is exported. The warning is advisory:
  the creator still decides, and PDCS can ask for a readable palette during review.
- **Hints and dialogs.** Important controls show a short description on hover and on keyboard focus.
  The description is announced through `aria-describedby`, can be dismissed with Escape without
  moving focus, and stays open while the pointer is over it. Cookie preferences open in a popover
  anchored to the button, with the banner as a fallback and for the first visit.
- **Focus.** Interactive elements show a visible focus ring; the site does not remove outlines. The
  sticky header and the pinned footer never cover the focused element or the section an in-page link
  points to, because scrolling reserves room for both bars.
- **Motion.** Animations, view transitions and smooth scrolling are disabled when the operating system
  requests reduced motion. Navigation falls back to a simple entrance when the browser cannot run a
  view transition, and the skip link, the gate and the notices never depend on animation to appear.
- **Contrast.** Body text, secondary text and links are checked against the dark background to stay
  above the AA contrast ratios.
- **Images and media.** Profile images carry alternative text, and a caption when the creator wrote one.
  Embedded videos use YouTube's own player, so captions and transcripts belong to the video. The
  Builder asks creators to prefer a captioned video or to add a transcript in a text block.
- **Status messages.** The Builder announces export progress and upload results through live regions,
  so a screen reader hears that something changed.
- **Fluid layout.** Containers use a maximum width with flexible wrapping instead of fixed widths, so
  content reflows on narrow screens and when text is enlarged. Reading pages are checked at 200% and
  400% browser zoom without horizontal scrolling; the Builder is the exception described below.
- **Contrast, measured.** Body text on the page background reaches 15.4:1, secondary text 8.0:1 and
  links 6.9:1 — all above the 4.5:1 that AA requires for normal text.

## Known limitations

- **Screen readers get a manual pass, not a test matrix.** Navigation, dialogs and the gate are read
  with NVDA or VoiceOver before a related release. We do not test every browser and assistive-technology
  combination, so a change can still sound wrong to a particular setup.
- **Partner content is creator-authored.** A profile may contain long paragraphs, images with short
  descriptions, or text in a language the page does not declare. PDCS reviews packages but does not
  rewrite a creator's words.
- **Third-party embeds.** YouTube videos are loaded from `youtube-nocookie.com`. Their player,
  captions and keyboard behaviour belong to YouTube, not to us. A video without captions is a barrier
  we cannot fix on our side; ask the creator for a captioned version or a transcript.
- **External images.** When an image could not be downloaded, the page loads it from the original host.
  If that host goes down, the image disappears and the alternative text is all that remains.
- **The Builder is desktop-first.** It works on tablets, but its editing layout is designed for a
  desktop screen and is not comfortable on a phone.
- **The Builder preview is a sandboxed frame.** Screen readers treat it as a separate document, and
  the preview is a visual aid rather than the page itself.
- **Automated checks cover contracts, not assistive technology.** The suites pin landmarks,
  translations, tooltip and popover contracts, focus targets and reduced-motion guards. They cannot hear
  a screen reader or judge whether an animation feels comfortable.
- **The Builder at extreme zoom.** The reading pages reflow at 200% and 400% zoom, but the Builder's
  two-pane editing layout is designed for a desktop screen and is not comfortable at that level.

## How we check

These are the checks we use when a release changes navigation, a dialog, the notices or a generated
profile:

- **Keyboard, on a real page.** Tab and Shift+Tab through the hub, the directory and a level-1, a
  level-2 and a level-3 profile. The first stop is the skip link, the gate only exposes its own
  controls, focus returns to the main content after continuing, and no control is reachable only by
  pointer.
- **Screen reader.** Read the same pages with NVDA on Windows or VoiceOver on macOS: landmarks, heading
  order, link names, live regions, the gate announcement and the focus change after it closes.
- **Contrast.** Check the default palette and any custom palette against the page and card backgrounds.
  The Builder reports a ratio below 4.5:1 for body text, secondary text or links; a custom palette that
  fails is sent back during review.
- **Zoom.** Read the hub, the legal pages and a profile at 200% and 400% browser zoom. Text reflows
  without horizontal scrolling and the sticky header and footer do not cover the focused element.
- **Motion.** Enable reduced motion in the operating system and confirm that navigation, notices and
  the gate appear without animation.
- **Captions and transcripts.** When a profile embeds a video, check that captions are available. If
  they are not, ask for a captioned version or a transcript in a text block.
- **Structure, automatically.** The Python and Node suites fail when landmarks, translation parity,
  focus targets, skip links, notice contracts or reduced-motion guards change unexpectedly.

## Reporting a barrier

Write to <pdcstudios.team@gmail.com> with the subject **Accessibility**, or open an issue with the
**Broken profile** template if it concerns a published page.

Useful details:

- the page or tool, and the address you were on;
- what you were trying to do;
- what happened instead, and what you expected;
- the browser, operating system and assistive technology you use, with versions;
- whether the problem blocks you completely or makes the task harder.

We aim to acknowledge a report within 7 days. If a barrier stops you from using the site, say so: that
moves to the front.

## For Partners

If you publish a profile, you help decide whether it works for everyone:

- write a meaningful alternative text for each image — describe what matters, not "image";
- do not put essential information only inside an image;
- keep link labels specific: "Watch the full build on YouTube" reads better than "click here";
- prefer captioned videos, or add a transcript as a text block when the video has no captions;
- avoid very long paragraphs without headings.

Every image block has a description field. If you leave it empty, the page falls back to a generic
description such as "Imagen del creador", which tells a screen reader nothing about your art.

## Changes to this document

This statement describes the current site. When something changes for the better, it is removed from
the limitations list; when we find a new gap, it is added.
