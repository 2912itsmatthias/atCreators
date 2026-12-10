# Accessibility

atCreators is a directory of creators. A page that only works for some people is not finished, so
accessibility is part of how the site is built, not a separate task.

This document describes what we aim for, what the site currently does, where it falls short, and how
to tell us about a barrier.

## Our target

We aim to meet **WCAG 2.2 level AA** across the hub, the Partner directory, the Partner profiles and
the Profile Builder.

This is a commitment, not a certification. The site has not been audited by an independent
accessibility specialist, and we do not yet run automated accessibility tests in our process. Where
we know about a gap, it is listed below instead of being left out.

## What the site does today

- **Structure.** Pages use landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page and a
  logical heading order.
- **Language.** The `lang` attribute follows the selected language, and switching language updates it.
  The partner-language badge is translated for the visitor, so it is read in their own language.
- **Keyboard.** Navigation, language selectors, profile links and Builder controls are native links
  and buttons, reachable and operable with the keyboard alone. The first Tab stop is a skip link that
  moves focus to the main content without changing the route.
- **Hints and dialogs.** Important controls show a short description on hover and on keyboard focus.
  The description is announced through `aria-describedby`, can be dismissed with Escape without
  moving focus, and stays open while the pointer is over it. Cookie preferences open in a popover
  anchored to the button, with the banner as a fallback and for the first visit.
- **Focus.** Interactive elements show a visible focus ring; the site does not remove outlines. The
  sticky header and the pinned footer never cover the focused element or the section an in-page link
  points to, because scrolling reserves room for both bars.
- **Motion.** Animations, view transitions and smooth scrolling are disabled when the operating system
  requests reduced motion. Navigation falls back to a simple entrance when the browser cannot run a
  view transition.
- **Contrast.** Body text, secondary text and links are checked against the dark background to stay
  above the AA contrast ratios.
- **Images.** Profile images carry alternative text, and a caption when the creator wrote one.
- **Status messages.** The Builder announces export progress and upload results through live regions,
  so a screen reader hears that something changed.
- **Fluid layout.** Containers use a maximum width with flexible wrapping instead of fixed widths, so
  content reflows on narrow screens and when text is enlarged. Zoom beyond 200% has not been tested.
- **Contrast, measured.** Body text on the page background reaches 15.4:1, secondary text 8.0:1 and
  links 6.9:1 — all above the 4.5:1 that AA requires for normal text.

## Known limitations

- **No skip link.** Keyboard users cannot jump directly past the header to the main content; they tab
  through the navigation first.
- **Partner content is creator-authored.** A profile may contain long paragraphs, images with short
  descriptions, or text in a language the page does not declare. PDCS reviews packages but does not
  rewrite a creator's words.
- **Third-party embeds.** YouTube videos are loaded from `youtube-nocookie.com`. Their player,
  captions and keyboard behaviour belong to YouTube, not to us. A video without captions is a barrier
  we cannot fix on our side.
- **External images.** When an image could not be downloaded, the page loads it from the original host.
  If that host goes down, the image disappears and the alternative text is all that remains.
- **The Builder is desktop-first.** It works on tablets, but its editing layout is designed for a
  desktop screen and is not comfortable on a phone.
- **The Builder preview is a sandboxed frame.** Screen readers treat it as a separate document, and
  the preview is a visual aid rather than the page itself.
- **Automated checks cover structure, not assistive technology.** The suite pins landmarks,
  translations, tooltip and popover contracts, and reduced-motion guards. It cannot hear a screen
  reader or judge whether an animation feels comfortable, so those still depend on review.
- **Zoom above 200%.** The layout is fluid, but extreme zoom levels combined with the Builder panels
  have not been tested.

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
- prefer captioned videos;
- avoid very long paragraphs without headings.

Every image block has a description field. If you leave it empty, the page falls back to a generic
description such as "Imagen del creador", which tells a screen reader nothing about your art.

## Changes to this document

This statement describes the current site. When something changes for the better, it is removed from
the limitations list; when we find a new gap, it is added.
