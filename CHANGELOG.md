# Changelog

Version history of [Archive References](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences). The release notes are maintained on [GitHub](https://github.com/heylenny/ArquivarReferencias/blob/main/CHANGELOG.md) and may be published manually on Wikimedia.

Dates indicate the first public revision of each version, in UTC. The history of the first four versions was reconstructed from public revisions of the script. Originally labeled 1.0.0 through 1.0.3, they appear here as 0.0.0 through 0.0.3, following the numbering adopted in version 0.0.4.

[Portuguese version history on Wikipedia](https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências/Changelog)

## 0.0.0 — 26 November 2026

- **Wayback lookup.** Find the latest available snapshot for supported English and Portuguese citation templates. Preserve existing archive URLs and fill in missing dates when the timestamp is available.
- **Citation checks.** Verify that the snapshot matches the cited URL. Skip ambiguous parameters and preserve comments and protected markup.
- **Editor panel.** Follow progress, open snapshots, cancel a search, or undo its changes. If the article text changes during a search, discard that run. Editors review and publish the changes themselves.

## 0.0.1 — 26 November 2026

- **Edit summary.** Add the number of updated citations and a link to the script. Preserve the editor’s own text and update the count on repeated runs.
- **Undo.** Restore the previous count and, if the editor has not modified it, the previous summary. Reformat the code for easier maintenance.

## 0.0.2 — 26 November 2026

- **Article shortcut.** Open the source editor and start the search from the article tabs or tools menu. Opening the source editor normally leaves the search under the editor’s control.
- **Documentation and tracking.** Revise the installation and usage instructions, update links after page renames, and standardize the Portuguese edit summary with the script link and `#ArquivarReferências`.

## 0.0.3 — 27 November 2026

- **Existing archives.** Preserve citations with a populated `wayb` parameter, including dynamic values. Empty and comment-only values still allow a lookup.
- **Parameter aliases.** Recognize `urlarquivo` and `urlarchivo` to avoid adding a second archive URL.

## 0.0.4 — 27 November 2026

- **Dead-link notices.** Remove a matching `{{Ligação inativa}}` notice when a capture is confirmed, including for citations that already have an archive URL and date. Keep the notice if the lookup fails, finds no capture, or its scope is ambiguous.
- **Markup handling.** Recognize notice parameters and variations in case, spacing, and underscores. Preserve notices inside comments, protected markup, and other templates’ parameters.
- **Results and undo.** Report notice removal, count the citation as updated, and restore the notice when the editor undoes the change.

## 0.0.5 — 29 November 2026

- **English and Portuguese interface.** Show buttons, progress, and results in the editor’s interface language, with English as the fallback.
- **English Wikipedia editor.** Open the classic source editor from the archive shortcut so the progress panel and snapshot links stay visible for that edit.
- **Edit summaries.** Include the script version and support the 2017 wikitext editor’s publish dialog. Use `#ArchiveReferences` and a Meta-Wiki script link on English Wikipedia, and `#ArquivarReferências` and the local documentation link on Portuguese Wikipedia.
- **`{{Citação em bloco}}` parameters.** On Portuguese Wikipedia, new captures use `wayb` instead of `arquivourl` and `arquivodata`. Other wikis keep the previous behavior.
- **Distribution.** Publish the shared script on Meta-Wiki and maintain its development history on GitHub. [Meta-Wiki documentation](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences)

## 0.0.6 — 3 December 2026

- **Local citation fields.** Read the wiki’s TemplateData to identify the source URL and archive fields, including parameter aliases and template redirects. On Spanish Wikipedia, `{{Cita web}}` uses `urlarchivo` and `fechaarchivo`.
- **Links inside references.** When a source in `<ref>` has an existing Wayback capture, the script can add a dated link beside a plain URL or a template whose archive fields it cannot identify. It skips templates with several possible source URLs when it cannot identify the cited one.
- **Edit summaries.** Link to the shared script on Meta-Wiki from wikis other than Portuguese Wikipedia. Portuguese Wikipedia keeps its local script link and hashtag.

## 0.0.7 — 5 December 2026

- **Go to reference** selects the updated citation in the source editor.
- **View change** shows the citation’s wikitext before and after archiving.

## 0.0.8 — 8 December 2026

- **Request a Wayback capture.** When no snapshot is available, offer a link to Wayback’s Save Page Now for the source URL. Opening the link is a manual action; the script does not request captures or edit pages automatically.
- **Portuguese archive link labels.** Use `Cópia arquivada em D de mês de AAAA` for standalone Wayback links on Portuguese Wikipedia. Update legacy `Wayback Machine (YYYY-MM-DD)` labels using the existing capture timestamp, without changing the archive URL or making another Wayback request. Other wikis retain their existing behavior.
- **English archive link labels.** Default to `Archived from the original on YYYY-MM-DD` for standalone Wayback links on English Wikipedia, including legacy labels, while respecting established access/archive date conventions and article date directives. Preserve already populated citation dates.
- **Original URL checks and dead links.** On Portuguese and English Wikipedia, check the original URL during archiving. Set supported, unfilled citation status fields when the HTTP response is conclusive. If no capture is available and the original returns HTTP 404 or 410, add the local dead-link notice where appropriate and do not offer a new capture. Treat Citoid metadata errors, blocked requests and ambiguous responses as inconclusive; preserve existing editor-supplied status and require review.
- **Existing English citations.** Check the original URL of already archived CS1 citations with a missing or empty `url-status`, without requesting another Wayback capture. Fill the status only when the original HTTP response is conclusive; preserve existing archive URLs, dates and editor-supplied status values.
