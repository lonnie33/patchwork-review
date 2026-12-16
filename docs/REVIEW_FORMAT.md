# Review format, version 1

Export JSON from the app to get a complete example. A review has these fields:

| Field              | Contract                                                             |
| ------------------ | -------------------------------------------------------------------- |
| `version`          | Exactly `1`; unknown versions are rejected                           |
| `title`, `summary` | Display text; title is required, at most 120 characters              |
| `files`            | 1–12 entries with unique `id`, `path`, `before`, and `after` strings |
| `checks`           | Up to 50 unique names with `before`, `after`, and `detail`           |
| `findings`         | Up to 100 unique IDs with file/side/line anchors                     |
| `decision`         | `pending`, `changes-requested`, or `approved`                        |
| `updatedAt`        | ISO 8601 UTC timestamp                                               |

Check states are `pass`, `fail`, `skipped`, and `missing`. A regression means a
previously passing check now fails. A fix means a previously failing check now
passes. These states describe supplied evidence, not tests run by Patchwork.

Findings contain `id`, `fileId`, `side` (`before` or `after`), a positive `line`,
`severity` (`blocker`, `major`, `minor`, or `note`), `message`, `resolved`, and
`outdated`. File and finding identifiers must be unique. Current anchors must
refer to an existing line; outdated anchors can retain their old line number.

Approval requires all supplied checks to pass and no unresolved major, blocker,
or outdated finding. A review with no supplied checks can be approved manually;
that does not imply any automated verification has occurred.

Editing a source side clears only that side's check statuses and marks findings
on that side of that file outdated. Evidence and findings on unchanged sides
remain current. Every source edit resets the decision to `pending`.
Shared diagnostic text is retained for reference; a `missing` status means that
side needs fresh results even when earlier diagnostic text is still present.

Unknown fields are rejected. Imports are validated before replacing the current
workspace, and replacement requires confirmation. Export the current workspace
first if you need to keep a separate copy.
