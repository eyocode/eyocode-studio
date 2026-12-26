# Contributing to EYOCODE

Start with a small, reproducible issue. For a change to identifier packing, geometry, the database or URL handling, describe how existing printed artwork will keep working before implementing it.

1. Fork the project, clone your fork and create a topic branch with `git switch -c fix/short-description`.
2. Use Node 24, run `npm ci`, then `npm run dev`. Use example.org destinations.
3. Add a regression check. Keep sample data synthetic. Avoid committing database files, private URLs, traces and local configuration.
4. Run the README release checks. If touching core code, compare `npm run check:core` with the base branch and explain any remaining diagnostics.
5. Open a focused pull request. Include screenshots at desktop and mobile widths for visual changes. List any storage migration, new dependency and rollback implications.

## Geometry checklist

Keep a new renderer behind the registry until its identifier mapping is verified. Render a fixed identifier through every active style. Compare packed indices, corner markers, geometry tags and both backgrounds. Never change an existing tag assignment silently. Distinguish synthetic decoding from physical camera tests.

## Community

Be specific, constructive and respectful in reviews. Avoid personal attacks, harassment and sharing private information. Maintainers may remove harmful content or restrict access. Report conduct concerns privately to the repository owner through their GitHub profile.
