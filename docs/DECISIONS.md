# Design decisions

## Local-first, without a backend

The smallest useful unit is one review with its supporting evidence. Keeping it
in the browser makes the live demo usable without an account or service keys.
JSON export makes that state portable and inspectable. The tradeoff is that
there is no team access control, server backup, or concurrent editing.

## Separate supplied evidence from review judgment

Check results are imported, not executed or authenticated. The interface says
this explicitly. An approved review cannot contain contradictory failed checks,
but the application cannot prove that a passing check actually ran.

## Invalidate stale decisions

Source editing clears the decision and makes after-check results missing. If the
base changes, before-check results become missing too. Findings on the changed
file retain their text and old anchor but are marked outdated. This avoids
silently carrying an approval or a line-specific comment onto different code.

## Bound work and keep rendering inert

Zod validates imports before state replacement. File count, source length,
finding count, and import bytes have explicit limits. jsdiff runs in a worker
with an edit/time budget; changing a file terminates its previous worker. Sources
and notes are rendered as React text nodes, without raw HTML or code execution.

## Fonts and interaction

Inter provides the interface text; JetBrains Mono provides stable code alignment.
Both are self-hosted Latin WOFF2 assets with system fallbacks and `font-display:
swap`. The app uses native dialogs for modal focus handling and explicit arrow
navigation for tabs. Code panes scroll independently rather than expanding the
whole page. Reduced-motion preferences are respected.

## Pages artifact compatibility

The initial deployment uploaded a Pages artifact with upload-pages-artifact v5,
but deploy-pages v5.0.1 could not find it through its artifact client even though
the REST API listed it. The deploy action currently depends on artifact client
2.x. Pin the Pages uploader to v4.0.0, which uses upload-artifact v4.6.2, to keep
the producer and consumer on the same supported artifact path. Revisit this pin
when the deployment action updates its artifact client. The application build
and browser tests are independent of this deployment compatibility choice.

## Known boundaries

This is a line-based comparison; it does not understand syntax or detect renamed
symbols. It does not verify CI provenance, execute patches, or sanitize a Git
working tree. Local storage is subject to browser quotas and access by users of
the same profile. Storage failures are shown explicitly and export remains
available.
