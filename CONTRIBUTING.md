# Contributing

Start with an issue that explains the behavior, a small example, and the expected
result. For a change to the review format, describe how existing exports should
behave before changing validation.

Run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build`. For interface
changes, install Chromium with `npx playwright install chromium` and run
`npm run test:e2e`. Check keyboard access and a narrow viewport as well.

Keep the domain model free of browser storage and React dependencies. A bug fix
should include a regression test that demonstrates its consequence. Use the PR
description to state what changed, how it was checked, and any remaining limits.

Do not upload private source code, credentials, or personal review material in
issues, screenshots, or test fixtures. Use a small synthetic example instead.
