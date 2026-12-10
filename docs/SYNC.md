# Manual Wikimedia synchronization

GitHub contains the development source. Until publication access is resolved, review and publish changes manually using the same approved revision. Do not run a publishing workflow as part of validation.

1. Run `node --check ArchiveReferences.js`, `node --test tests/archivereferences.test.cjs` and `node scripts/publish-changelog.mjs --check`.
2. Compare the approved `ArchiveReferences.js` with [the shared Meta-Wiki script](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences.js). If different, review the diff and replace its source manually.
3. Compare [the Portuguese changelog](https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências/Changelog) with `docs/CHANGELOG.pt.wiki`. Preserve any newer wiki-only edits and reconcile them before publication.
4. Render the English changelog without contacting Wikimedia: `node scripts/publish-changelog.mjs --render=en`. Compare and update [the Meta-Wiki changelog](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences/Changelog), preserving newer wiki-only edits.
5. Review the [Portuguese](https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências), [English](https://en.wikipedia.org/wiki/User:Heylenny/ArchiveReferences) and [Meta-Wiki](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences) guides. Document the current version, shortcut settings, supported operations and manual review.

For a read-only remote comparison, use `node scripts/publish-changelog.mjs --dry-run`; for the script publisher, set APPROVED_COMMIT to the full approved SHA and run `node scripts/publish-meta-script.mjs ArchiveReferences.js --dry-run`. These commands require network access but do not edit pages. Publication workflows remain manual-dispatch only.

The validation workflow runs offline tests and changelog consistency checks; it cannot publish to Wikimedia and needs no Wikimedia credentials.
