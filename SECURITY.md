# Security Policy

atCreators is a static site maintained by Polilla Doméstica Creative Studios (PDCS). Every page is
HTML, CSS and JavaScript served by GitHub Pages; there is no server-side application, database or user
account.

## Reporting a vulnerability

Write to <pdcstudios.team@gmail.com> with the subject **Security report**. Do not open a public issue
and do not post details anywhere else before we have had a chance to fix the problem.

Please include:

- what the problem is and which page or tool it affects;
- the steps to reproduce it, or a minimal example;
- the impact you believe it has;
- the browser and version you used;
- how you would like to be credited, or if you prefer to stay anonymous.

If you need to send something sensitive, say so in your first message and we will agree on a channel.
Never send real credentials, private keys or personal data belonging to someone else.

## What we consider in scope

- Injection of scripts, styles, frames or event handlers into a Partner page, including bypasses of
  the Content Security Policy those pages declare.
- Unsafe handling of links, URL schemes, credentials embedded in URLs, or attributes such as
  `srcset` and `srcdoc`.
- The Builder mishandling untrusted input: project JSON, pasted data, image files or archives that
  cause script execution, unexpected writes, or a package that is not what it claims to be.
- Exposure of data that should not be public, including tokens, local paths or private information.
- Weaknesses in the rules the directory applies to a Partner page, or a way to make the directory
  display content that was never reviewed.
- Supply-chain issues in what the published site loads. The site ships no third-party JavaScript and
  no runtime dependencies.

## What we do not treat as a vulnerability

- Images that stop loading because an external host expired its link. That is a content problem; tell
  us and we will replace the image.
- The behaviour, availability or security of third-party sites we link to, including YouTube,
  Instagram, X, GitHub or any image host.
- Missing HTTP headers that GitHub Pages does not let us set.
- Reports produced only by an automated scanner, without a demonstrated impact.
- Volumetric attacks or rate limiting: there is no origin server of ours to protect.
- Social engineering of PDCS staff or Partners.

## What happens after a report

We aim to acknowledge your message within 7 days, confirm whether we can reproduce the problem, and
tell you when a fix is published. Timelines depend on severity and on how much has to change.

We do not run a paid bounty program, and we cannot offer compensation. We will credit you in the fix
if you want, and we will not pursue legal action for research carried out in good faith under this
policy.

## Rules for testing

- Only test against your own profile, a profile you own, or a copy running locally.
- Do not access, modify or delete data that is not yours.
- Do not degrade the service for other people, and do not publish details before a fix is available.
- Stop as soon as you have enough evidence to demonstrate the problem.

## Supported versions

There are no released versions. Only the site currently deployed at
<https://2912itsmatthias.github.io/atCreators/> is supported.
