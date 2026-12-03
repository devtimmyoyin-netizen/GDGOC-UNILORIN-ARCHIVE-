# Branch rulesets

These are GitHub REST API payloads; storing them here does not activate protection. Apply each with `gh api -X POST repos/Opeoluwa-Muritala/GDGOC-UNILORIN-ARCHIVE-/rulesets --input .github/rulesets/<file>.json` when the token has ruleset administration access.

The `main` ruleset requires the `main-source` check, which fails unless a PR comes from this repository's `dev` branch. Add `lint`, `build`, and `tests` as required status checks on both rulesets after the stack-specific CI workflow exists. Both payloads have no bypass actors, so administrators are included.
