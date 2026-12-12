# Changelog

Version history of [Archive References](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences). The release notes are maintained on [GitHub](https://github.com/heylenny/ArchiveReferences/blob/main/CHANGELOG.md) and are currently synchronized manually on Wikimedia.

Release dates are given in UTC. The history of the first four versions was reconstructed from public revisions of the script. Originally labeled 1.0.0 through 1.0.3, they appear here as 0.0.0 through 0.0.3, following the numbering adopted in version 0.0.4.

[Portuguese version history on Wikipedia](https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências/Changelog)

## 0.0.0 — 26 November 2026

- **Wayback lookup**: Find the latest available snapshot for supported English and Portuguese citation templates. Preserve existing archive URLs and fill in missing dates when the timestamp is available.
- **Citation checks**: Verify that the snapshot matches the cited URL. Skip ambiguous parameters and preserve comments and protected markup.
- **Editor panel**: Follow progress, open snapshots, cancel a search, or undo its changes. If the article text changes during a search, discard that run. Editors review and publish the changes themselves.

## 0.0.1 — 26 November 2026

- **Edit summary**: Add the number of updated citations and a link to the script. Preserve the editor’s own text and update the count on repeated runs.
- **Undo**: Restore the previous count and, if the editor has not modified it, the previous summary. Reformat the code for easier maintenance.

## 0.0.2 — 26 November 2026

- **Article shortcut**: Open the source editor and start the search from the article tabs or tools menu. Opening the source editor normally leaves the search under the editor’s control.
- **Documentation and tracking**: Revise the installation and usage instructions, update links after page renames, and standardize the Portuguese edit summary with the script link and `#ArquivarReferências`.

## 0.0.3 — 27 November 2026

- **Existing archives**: Preserve citations with a populated `wayb` parameter, including dynamic values. Empty and comment-only values still allow a lookup.
- **Parameter aliases**: Recognize `urlarquivo` and `urlarchivo` to avoid adding a second archive URL.

## 0.0.4 — 27 November 2026

- **Dead-link notices**: Remove a matching `{{Ligação inativa}}` notice when a capture is confirmed, including for citations that already have an archive URL and date. Keep the notice if the lookup fails, finds no capture, or its scope is ambiguous.
- **Markup handling**: Recognize notice parameters and variations in case, spacing, and underscores. Preserve notices inside comments, protected markup, and other templates’ parameters.
- **Results and undo**: Report notice removal, count the citation as updated, and restore the notice when the editor undoes the change.

## 0.0.5 — 29 November 2026

- **English and Portuguese interface**: Show buttons, progress, and results in the editor’s interface language, with English as the fallback.
- **English Wikipedia editor**: Open the classic source editor from the archive shortcut so the progress panel and snapshot links stay visible for that edit.
- **Edit summaries**: Include the script version and support the 2017 wikitext editor’s publish dialog. Use `#ArchiveReferences` and a Meta-Wiki script link on English Wikipedia, and `#ArquivarReferências` and the local documentation link on Portuguese Wikipedia.
- **Citation template parameters**: On Portuguese Wikipedia, new captures in `{{Citação em bloco}}` use `wayb` instead of `arquivourl` and `arquivodata`. Other wikis keep the previous behavior.
- **Distribution**: Publish the shared script on Meta-Wiki and maintain its development history on GitHub. [Meta-Wiki documentation](https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences)

## 0.0.6 — 3 December 2026

- **Local citation fields**: Read the wiki’s TemplateData to identify the source URL and archive fields, including parameter aliases and template redirects. On Spanish Wikipedia, `{{Cita web}}` uses `urlarchivo` and `fechaarchivo`.
- **Links inside references**: When a source in `<ref>` has an existing Wayback capture, the script can add a dated link beside a plain URL or a template whose archive fields it cannot identify. It skips templates with several possible source URLs when it cannot identify the cited one.
- **Edit summaries**: Link to the shared script on Meta-Wiki from wikis other than Portuguese Wikipedia. Portuguese Wikipedia keeps its local script link and hashtag.

## 0.0.7 — 5 December 2026

- **Go to reference**: Select the updated citation in the source editor.
- **View change**: Show the citation’s wikitext before and after archiving.

## 0.0.8 — 8 December 2026

- **Request a Wayback capture**: When no snapshot is available, offer a link to manually request a capture through Wayback's Save Page Now, unless the original URL is known to be dead. The script does not request captures or publish edits automatically.
- **Standardized archive link labels**: Use "Cópia arquivada em 20 de fevereiro de 2026" on Portuguese Wikipedia and "Archived from the original on 2026-02-20" on English Wikipedia, respecting the article's established date conventions. Update legacy labels using the existing capture timestamp while preserving existing capture URLs. Other wikis retain their existing behavior.
- **Dead link detection**: On Portuguese and English Wikipedia, check original URL availability during archiving and populate the appropriate citation status parameters when the HTTP response is conclusive. If a URL is confirmed dead (HTTP 404 or 410) and no snapshot is available, add the local dead-link template where appropriate instead of offering a new capture request.
- **Existing archived citations**: On English Wikipedia, check the original URL status of previously archived citations with a missing or empty `url-status` parameter, without requesting another Wayback snapshot or modifying existing archive URLs and dates.
- **Preservation and safety**: Preserve existing editor-supplied parameters, prevent duplicate dead-link notices and flag inconclusive results, including Citoid metadata errors and blocked requests, for manual review.

## 0.0.9 — 10 December 2026

- **Compact existing Wayback citations**: On Portuguese Wikipedia, replace equivalent archive URL and archive date parameters with a single `wayb` timestamp in compatible citation templates, reducing wikitext size without requesting another capture. Require the archived target to match the original URL exactly and the archive date to match the timestamp. Preserve non-Wayback archives, ambiguous parameters, comments and editor-supplied status values.
- **Byte savings**: Report the number of compacted citations and UTF-8 bytes saved in the results panel, with the existing review and undo controls.
- **Task-specific edit summaries**: Generate edit summaries according to the operations actually applied: new archives, dead-link notices, conversion to `wayb` (Portuguese Wikipedia only) and maintenance of existing archives. Include only nonzero task counts, use singular and plural forms, preserve the script link, hashtag and version, and update accumulated counts when running again or using the script's undo control. On English Wikipedia, link directly to the local script documentation; wikis other than English and Portuguese Wikipedia retain the Meta-Wiki link.
- **Configurable Vector 2022 shortcut**: Place the archive shortcut in the native Tools menu by default, or let editors choose the page action tabs or both through ArchiveReferences settings, always accessible from Tools. Save the preference to the editor's account on the current wiki and apply it immediately without reloading. Respect the skin's pinning and collapse preferences, and keep the previous shortcut placement on other skins.
- **Manual URL status on English Wikipedia**: Offer an Open original link and Live/Dead selector in results for eligible CS1 citations with a matching Wayback capture, including previously archived citations. Add or update `url-status` only when the editor makes a selection or automatic verification is conclusive; preserve special statuses and ambiguous parameters. Manual changes remain part of the draft, edit summary and script undo transaction.
- **Citation date normalization on English Wikipedia**: Normalize complete, unambiguous access and archive dates in processed citations to the established article convention (ISO `YYYY-MM-DD` by default when no single convention is established). Normalize complete publication dates to ISO when that format is already used for publication dates and no date-style directive applies. Preserve conflicting archive dates, partial or ambiguous dates, and comments. Keep Portuguese Wikipedia and other wikis unchanged.

## 0.1.0 — 12 December 2026

- **Visual redesign**: Use Wikimedia's Codex CSS-only controls and skin design tokens for the source-editor panel, buttons, results and settings dialog. Add the AR logo, a progress bar, colored Codex result icons from Wikimedia Commons and a native OOUI settings gear with explicit light/dark contrast, responsive layout and light/dark theme integration.
- **Header links**: Open the script's documentation and the current version's changelog section in new tabs, using local documentation on Portuguese and English Wikipedia and Meta-Wiki elsewhere. English Wikipedia links to the English changelog on Meta-Wiki.
- **Settings shortcut**: Open the same placement settings dialog from the gear icon in the source-editor panel or the available skin portlet. All skins support the placement preference (page action tabs by default, Tools or both), with fallback links when a portlet is unavailable. The settings dialog follows the light or dark theme. After a successful search started via the article shortcut, hide the archive button; keep it available for retry after errors, cancellation or undo. Searches started manually in the editor retain the button. In the mobile view or Minerva, the archive shortcut requests the compatible classic source editor in Vector 2022; the native MobileFrontend editor is not yet integrated.
- **Access-date lookup**: Search the Wayback Machine for the capture closest to a citation’s access date and show how many days earlier or later it was taken. Use the latest available capture when the access date is missing or ambiguous.
- **Mismatched captures**: Check Wayback Machine and Arquivo.pt links already present in the citation. If an archive link identifies the original URL, flag it when that URL differs from the cited URL. The script searches only the Wayback Machine for captures. If it finds a capture of the cited URL, the editor can review it and choose **Replace capture**. The replacement updates the draft and edit summary and can be undone.
