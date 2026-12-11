# ArchiveReferences

A Wikipedia user script that helps editors add Wayback Machine archive links and dates to citations. The interface supports Portuguese and English.

**Current GitHub version: [v0.1.0](ArchiveReferences.js).**

## Installation and usage

See the user guides for installation instructions and examples:

- [Portuguese Wikipedia — ArquivarReferências](https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências)
- [English Wikipedia — ArchiveReferences](https://en.wikipedia.org/wiki/User:Heylenny/ArchiveReferences)
- [Meta-Wiki — ArchiveReferences](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences)

The script prepares changes for review in the source editor; it does not publish article edits or request Wayback captures automatically. In all skins, settings let editors choose page tabs (default), Tools or both, using the available portlets or a fallback link if necessary. In the mobile view or Minerva, the archive shortcut requests the classic source editor in Vector 2022 for that navigation; the native MobileFrontend editor is not yet integrated. The source-editor panel uses Wikimedia's Codex CSS-only controls and design tokens, with an AR logo, links to the local guide and version history in new tabs, a progress bar and a settings shortcut. On Portuguese Wikipedia, compatible existing Wayback citations can be compacted to `wayb`. On English Wikipedia, processed citations can have their dates normalized and eligible archived citations offer manual URL status selection.

## Source and history

[ArchiveReferences.js](ArchiveReferences.js) was imported from [Portuguese Wikipedia revision 73567429](https://pt.wikipedia.org/w/index.php?oldid=73567429), version 0.0.4. See the [original revision history and contributors](https://pt.wikipedia.org/w/index.php?curid=8027493&action=history).

Updates on Wikimedia and GitHub are currently synchronized manually. The publishing workflows are retained for explicit invocation only; ordinary commits do not publish to Wikimedia. See [manual synchronization instructions](docs/SYNC.md).

Release history: [English](CHANGELOG.md) · [Portuguese](docs/CHANGELOG.pt.wiki).

Run `node --test tests/archivereferences.test.cjs` and `node scripts/publish-changelog.mjs --check` for offline validation.

## Development

Created by [Lenny Maidana](https://meta.wikimedia.org/wiki/User:Heylenny) with assistance from Codex.

The idea for this script grew out of [WikiDemocracia](https://pt.wikipedia.org/wiki/Wikip%C3%A9dia:WikiDemocracia), a [Wikimedia Brasil](https://pt.wikipedia.org/wiki/Wikimedia_Brasil) initiative organized by [AHilsenbeck (WMB)](https://meta.wikimedia.org/wiki/User:AHilsenbeck_%28WMB%29), [EPorto (WMB)](https://meta.wikimedia.org/wiki/User:EPorto_%28WMB%29), and [CCosta (WMB)](https://meta.wikimedia.org/wiki/User:CCosta_%28WMB%29), with the participation of Wikimedians in Residence [Hellidy M.](https://meta.wikimedia.org/wiki/User:Hellidy_%28Democr%29) and [Victor L.](https://meta.wikimedia.org/wiki/User:Victor_%28Democr%29).

## License

Archive References is licensed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](LICENSE).

When sharing the script or an adaptation, credit Lenny Maidana (Heylenny) and the contributors listed in the [original revision history](https://pt.wikipedia.org/w/index.php?curid=8027493&action=history), link to the source and license, and indicate any changes. Share adaptations under CC BY-SA 4.0 or a license Creative Commons designates as compatible. The settings gear uses the native Wikimedia OOUI icon module. The colored result icons are loaded from [Wikimedia Commons (Codex icons)](https://commons.wikimedia.org/wiki/Wikimedia_Codex_icons), credited to Wikimedia Design & OOUI team and contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the [AR logo](https://commons.wikimedia.org/wiki/File:ArchiveReferences_logo_(AR).svg) is loaded from Wikimedia Commons and is in the public domain.
