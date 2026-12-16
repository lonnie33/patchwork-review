# Patchwork Review

[![CI](https://github.com/lonnie33/patchwork-review/actions/workflows/ci.yml/badge.svg)](https://github.com/lonnie33/patchwork-review/actions/workflows/ci.yml)

A local workspace for reviewing code changes alongside their check results.
Compare files, leave findings on specific lines, record a decision, and export
the evidence behind it.

**[Open the live workspace](https://lonnie33.github.io/patchwork-review/)**

![Patchwork review workspace](docs/images/workspace-desktop.jpg)

[Narrow-screen preview](docs/images/workspace-mobile.jpg). These previews are
captured by the browser tests using the bundled example review.

## What it does

- Split and unified file diffs with independent old/new line numbers.
- Before-and-after check comparisons that distinguish regressions and fixes.
- Findings tied to a file, side, and line, with severity and resolution state.
- Finding filters for the current file, resolution status, and message or path search.
- Approval guards for failing or unverified checks and unresolved blocking findings.
- Source editing that invalidates previous decisions and marks old evidence stale.
- Validated JSON import, local persistence, and JSON or Markdown export, including check diagnostics.
- Keyboard-operated tabs and native dialogs, responsive layout, and self-hosted fonts.

The bundled review uses example check results. This application does not execute
code, run tests on your snippets, or verify the origin of supplied CI results.

## Run locally

Node.js 22.12 or later and npm are required.

```sh
git clone https://github.com/lonnie33/patchwork-review.git
cd patchwork-review
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/patchwork-review/`. Start with the example or use
**Edit sources** to compare your own snippets. Choose a line number to attach a
finding. The **Checks** tab compares results supplied in a review file, and
**Report** provides an exportable summary.

## Verification

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Domain tests cover line mapping, bounded imports, approval rules, stale evidence,
and report escaping. Browser tests exercise persistence, imports, decisions,
downloads, keyboard navigation, source rendering, responsive overflow, and
automated accessibility checks on desktop and mobile layouts.

CI validates Node.js 22 and 24, runs Chromium flows, and publishes successful main
builds to GitHub Pages. Automated accessibility checks complement manual checks;
they do not establish complete accessibility conformance.

## Architecture and decisions

The application uses React and TypeScript for the interface, Zod for the review
format, and [jsdiff](https://github.com/kpdecker/jsdiff) for line comparison.
Diff calculations run in a Web Worker so expensive inputs do not block typing
or navigation. A time/edit budget bounds each comparison.

The domain model is independent of React. A source change resets the review
decision, invalidates the relevant check evidence, and marks attached findings
outdated. Import validation rejects contradictory approved reviews, duplicate
identifiers, and dangling line anchors.

- [Review file format](docs/REVIEW_FORMAT.md)
- [Design decisions and boundaries](docs/DECISIONS.md)
- [Contribution guide](CONTRIBUTING.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## Storage and scope

Code and findings stay in the browser's local storage; there is no application
backend or analytics. Anyone with access to that browser profile may be able to
read them. Use JSON export for backups; clearing browser data or using private
browsing can remove local reviews. Local storage is not encrypted or a substitute
for access-controlled team storage.

This is a focused review workbench, not a Git hosting service. It does not import
Git repositories, run untrusted code, merge branches, or synchronize reviewers.
Source limits are 12 files and 50,000 characters per side, with a 2 MB import
budget. Larger comparisons should be split into smaller reviews.

MIT licensed. The original upstream licenses for dependencies and fonts remain
in effect.
