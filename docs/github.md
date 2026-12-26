# Publish the standalone repository

Review LICENSE and third-party ownership before publication. Check Git identity and email visibility. Use a new empty GitHub repository named eyocode-studio. Leave the README, license and gitignore options unchecked. Start private for the initial backup and set visibility to public after review.

Run these commands from the standalone folder containing this README. Replace YOUR_ACCOUNT with the username or organization that owns the new repository.

```sh
git rev-parse --show-toplevel
git status -sb
git log -1 --oneline
git remote add origin https://github.com/YOUR_ACCOUNT/eyocode-studio.git
git push -u origin main
git fetch origin
git rev-parse HEAD origin/main
```

Confirm both commit IDs match. Use Git Credential Manager, a personal access token at the password prompt or a configured SSH key. Keep credentials out of URLs and shell history. If origin already exists, inspect it with git remote -v before proceeding.

In GitHub settings enable Issues, private vulnerability reporting, Dependabot alerts and Actions. Require the verify job for pull requests after it passes. Set the description to “A geometric link generator with four binary SVG styles, built with Next.js and UIkit.” Suggested topics include nextjs, typescript, svg, generative-art, sqlite and uikit. Use docs/studio.png for the social preview. Add the public site URL after HTTPS verification.

Review future changes with git diff, stage selected paths, commit and push. Keep the recovered archive privately backed up. Back up SQLite separately. GitHub Pages cannot host these server routes.
