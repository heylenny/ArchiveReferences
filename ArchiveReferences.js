(function () {
    'use strict';

    const VERSION = '0.0.5';
    const AUTOSTART_PARAM = 'arquivarReferencias';

    function label(portuguese, english) {
        const language = typeof mw === 'undefined' ? 'pt' : mw.config.get('wgUserLanguage');
        return /^pt(?:-|$)/i.test(language) ? portuguese : english;
    }

    const URL_KEYS = ['url'];

    const ARCHIVE_KEYS = [
        'arquivourl',
        'archive-url',
        'archiveurl',
        'arquivo-url',
        'url-arquivo',
        'urlarquivo',
        'urlarchivo'
    ];

    const DATE_KEYS = [
        'arquivodata',
        'archive-date',
        'archivedate',
        'arquivo-data',
        'data-arquivo'
    ];

    const CITATIONS = /^(?:citar (?:web|jornal|periódico|revista|livro|vídeo|episódio|relatório|mapa|tese|comunicado de imprensa)|cite (?:web|news|journal|book|magazine|report|conference|press release|video|episode|encyclopedia|thesis)|citation|citação)$/i;

    const PROTECTED = /<!--[\s\S]*?(?:-->|$)|<(nowiki|pre|source|syntaxhighlight|math|code|templatedata|score|gallery)\b[^>]*\/>|<(nowiki|pre|source|syntaxhighlight|math|code|templatedata|score|gallery)\b[^>]*>[\s\S]*?(?:<\/\2\s*>|$)|<[^>]*>/gi;

    const clean = value => value
        .replace(/<!--[\s\S]*?-->/g, '')
        .trim();

    const nameOf = value => clean(value)
        .replace(/_/g, ' ')
        .replace(/^(?:predefinição|template)\s*:\s*/i, '')
        .replace(/\s+/g, ' ')
        .toLowerCase();

    function templates(text) {
        const hidden = [];
        const ignore = new RegExp(PROTECTED.source, 'gi');

        let match;

        while ((match = ignore.exec(text))) {
            hidden.push([match.index, ignore.lastIndex]);
        }

        const stack = [];
        const result = [];

        let i = 0;
        let h = 0;
        let links = 0;

        while (i < text.length) {
            if (h < hidden.length && i >= hidden[h][0]) {
                i = hidden[h++][1];
                continue;
            }

            const two = text.slice(i, i + 2);
            const three = text.slice(i, i + 3);

            if (two === '[[') {
                links++;
                i += 2;
                continue;
            }

            if (two === ']]' && links) {
                links--;
                i += 2;
                continue;
            }

            if (three === '{{{' || two === '{{') {
                const width = three === '{{{' ? 3 : 2;

                stack.push({
                    start: i,
                    width,
                    links,
                    pipes: []
                });

                i += width;
                continue;
            }

            const frame = stack[stack.length - 1];

            if (
                frame &&
                text.slice(i, i + frame.width) === '}'.repeat(frame.width)
            ) {
                stack.pop();

                if (frame.width === 2) {
                    result.push({
                        ...frame,
                        close: i,
                        end: i + 2
                    });
                }

                i += frame.width;
                continue;
            }

            if (
                frame &&
                frame.width === 2 &&
                text[i] === '|' &&
                links === frame.links
            ) {
                frame.pipes.push(i);
            }

            i++;
        }

        return result.sort((a, b) => a.start - b.start);
    }

    function parameters(text, frame) {
        const out = [];

        frame.pipes.forEach((pipe, index) => {
            const end = frame.pipes[index + 1] ?? frame.close;
            const segment = text.slice(pipe + 1, end);
            const equal = segment.indexOf('=');

            if (equal < 0) {
                return;
            }

            out.push({
                key: nameOf(segment.slice(0, equal)),
                start: pipe + equal + 2,
                end,
                raw: segment.slice(equal + 1),
                value: clean(segment.slice(equal + 1))
            });
        });

        return out;
    }

    function dateFromTimestamp(timestamp) {
        if (!/^\d{14}$/.test(timestamp)) {
            throw new Error(label('Data de captura inválida.', "Invalid capture date."));
        }

        const iso =
            timestamp.slice(0, 4) + '-' +
            timestamp.slice(4, 6) + '-' +
            timestamp.slice(6, 8);

        const time =
            timestamp.slice(8, 10) + ':' +
            timestamp.slice(10, 12) + ':' +
            timestamp.slice(12, 14);

        const date = new Date(iso + 'T' + time + 'Z');

        if (
            !Number.isFinite(date.getTime()) ||
            date.toISOString().slice(0, 10) !== iso ||
            date.toISOString().slice(11, 19) !== time
        ) {
            throw new Error(label('Data de captura inválida.', "Invalid capture date."));
        }

        return iso;
    }

    function wayback(value) {
        const match = /^(https?):\/\/web\.archive\.org\/web\/(\d{14})(?:[a-z]+_)?\/(https?:\/\/.+)$/i.exec(value);

        if (!match) {
            return null;
        }

        return {
            url: value.replace(/^http:/i, 'https:'),
            timestamp: match[2],
            date: dateFromTimestamp(match[2]),
            original: match[3]
        };
    }

    function sourceURL(value) {
        const decoded = clean(value)
            .replace(/&amp;|&#0*38;|&#x0*26;/gi, '&');

        if (
            !/^https?:\/\//i.test(decoded) ||
            /[\s{}<>\[\]|]/.test(decoded)
        ) {
            return null;
        }

        try {
            const url = new URL(decoded);

            if (
                url.username ||
                url.password ||
                /^(?:web\.)?archive\.org$/i.test(url.hostname)
            ) {
                return null;
            }

            const fragment = url.hash;

            url.hash = '';

            return {
                url: url.href,
                fragment
            };
        } catch (_) {
            return null;
        }
    }

    function sameResource(a, b) {
        function key(value) {
            const url = new URL(value);

            return (
                url.hostname.replace(/^www\./, '') +
                (url.port ? ':' + url.port : '') +
                url.pathname +
                url.search
            );
        }

        try {
            return key(a) === key(b);
        } catch (_) {
            return false;
        }
    }

    function inactiveNotices(text, frames) {
        const notices = new Map();
        const references = [];
        const tags = new RegExp(PROTECTED.source, 'gi');
        let opening = null;
        let match;

        // A mesma máscara do leitor de predefinições protege comentários,
        // nowiki e outros blocos que podem conter exemplos de <ref>.
        while ((match = tags.exec(text))) {
            if (/^<ref\b/i.test(match[0]) && !/\/\s*>$/.test(match[0])) {
                opening = { start: tags.lastIndex };
            } else if (/^<\/ref\s*>$/i.test(match[0]) && opening) {
                references.push({ ...opening, end: match.index });
                opening = null;
            }
        }

        const templateName = frame => nameOf(text.slice(
            frame.start + 2,
            frame.pipes[0] ?? frame.close
        ));

        const topLevel = scope => {
            let end = -1;

            return scope.filter(frame => {
                if (frame.start < end) {
                    return false;
                }

                end = frame.end;
                return true;
            });
        };

        const add = (citation, notice) => {
            let start = notice.start;

            // Retira também o espaço que separava o aviso da citação,
            // preservando quebras de linha, comentários e o restante do texto.
            while (start > 0 && /[\t ]/.test(text[start - 1])) {
                start--;
            }

            const patches = notices.get(citation.start) || [];

            patches.push({ start, end: notice.end, value: '' });
            notices.set(citation.start, patches);
        };

        for (const reference of references) {
            const scope = topLevel(frames.filter(frame =>
                frame.start >= reference.start && frame.end <= reference.end
            ));
            const citations = scope.filter(frame => CITATIONS.test(templateName(frame)));

            // Com várias citações no mesmo <ref>, o alcance do aviso é ambíguo.
            if (citations.length !== 1) {
                continue;
            }

            scope.filter(frame => templateName(frame) === 'ligação inativa')
                .forEach(notice => add(citations[0], notice));
        }

        // Também aceita avisos imediatamente após citações em bibliografias,
        // fora de <ref>, sem alcançar avisos de outras entradas.
        let previous = null;

        for (const frame of topLevel(frames)) {
            if (references.some(reference =>
                frame.start >= reference.start && frame.end <= reference.end
            )) {
                previous = null;
                continue;
            }

            const name = templateName(frame);

            if (
                name === 'ligação inativa' && previous &&
                !clean(text.slice(previous.end, frame.start))
            ) {
                add(previous.citation, frame);
                previous.end = frame.end;
            } else {
                previous = CITATIONS.test(name)
                    ? { citation: frame, end: frame.end }
                    : null;
            }
        }

        return notices;
    }

    function plan(text) {
        const jobs = [];
        const skipped = [];
        const frames = templates(text);
        const notices = inactiveNotices(text, frames);

        let enclosingEnd = -1;

        for (const frame of frames) {
            const name = nameOf(
                text.slice(
                    frame.start + 2,
                    frame.pipes[0] ?? frame.close
                )
            );

            if (
                !CITATIONS.test(name) ||
                frame.start < enclosingEnd
            ) {
                continue;
            }

            enclosingEnd = frame.end;

            const params = parameters(text, frame);

            const urls = params.filter(
                param => URL_KEYS.includes(param.key)
            );

            const archives = params.filter(
                param => ARCHIVE_KEYS.includes(param.key)
            );

            const wayb = params.filter(param => param.key === 'wayb');
            const dates = params.filter(
                param => DATE_KEYS.includes(param.key)
            );

            const title =
                params.find(
                    param => ['título', 'titulo', 'title'].includes(param.key)
                )?.value ||
                urls[0]?.value ||
                name;

            // O parâmetro wayb já fornece o arquivo e a data à predefinição.
            // Preserva qualquer valor preenchido, inclusive valores dinâmicos.
            if (wayb.some(param => param.value)) {
                skipped.push({
                    title,
                    reason: label('Parâmetro wayb preenchido: referência preservada.', "Existing wayb parameter: citation preserved.")
                });

                continue;
            }

            if (
                wayb.length > 1 ||
                urls.length > 1 ||
                archives.length > 1 ||
                dates.length > 1
            ) {
                skipped.push({
                    title,
                    reason: label('Parâmetros de URL ou arquivo duplicados.', "Duplicate URL or archive parameters.")
                });

                continue;
            }

            const archive = archives[0];
            const date = dates[0];
            const source = urls[0] && sourceURL(urls[0].value);

            const job = {
                frame,
                name,
                archive,
                wayb: wayb[0],
                date,
                title,
                source,
                inactive: notices.get(frame.start) || []
            };

            if (archive?.value) {
                if (!date?.value || job.inactive.length) {
                    let existing;

                    try {
                        existing = wayback(archive.value);
                    } catch (_) {
                        // Preserva arquivos existentes com datas inválidas.
                    }

                    const verifyExisting = Boolean(
                        job.inactive.length && existing && source &&
                        sameResource(existing.original, source.url)
                    );

                    if (existing && (!job.inactive.length || verifyExisting)) {
                        jobs.push({
                            ...job,
                            existing,
                            verifyExisting
                        });

                        continue;
                    }
                }

                skipped.push({
                    title,
                    reason: label('Arquivo existente preservado.', "Existing archive preserved.")
                });
            } else if (date?.value) {
                skipped.push({
                    title,
                    reason: label('Data de arquivo sem URL: conferir manualmente.', "Archive date without a URL: check manually.")
                });
            } else if (source) {
                jobs.push(job);
            } else if (urls.length) {
                skipped.push({
                    title,
                    reason: label('URL já arquivada, dinâmica ou não reconhecida.', "Already archived, dynamic or unrecognized URL.")
                });
            }
        }

        return {
            jobs,
            skipped
        };
    }

    function patchesFor(text, job, snapshot) {
        if (!snapshot) {
            return [];
        }

        const patches = [];
        const additions = [];

        function fill(field, key, value) {
            if (field) {
                patches.push({
                    start: field.start,
                    end: field.start,
                    value,
                    rank: 0
                });
            } else {
                additions.push([key, value]);
            }
        }

        const english = /^(?:cite |citation$)/.test(job.name);

        const useWayb = !job.existing && job.name !== 'citação' &&
            typeof mw !== 'undefined' && mw.config.get('wgDBname') === 'ptwiki';

        if (useWayb) {
            fill(job.wayb, 'wayb', snapshot.timestamp);
        } else {
            if (!job.existing) {
                fill(
                    job.archive,
                    english ? 'archive-url' : 'arquivourl',
                    snapshot.url
                );
            }

            if (!job.date?.value) {
                fill(
                    job.date,
                    english ? 'archive-date' : 'arquivodata',
                    snapshot.date
                );
            }
        }

        if (additions.length) {
            let position = job.frame.close;

            while (
                position > job.frame.start &&
                /\s/.test(text[position - 1])
            ) {
                position--;
            }

            const body = text.slice(
                job.frame.start,
                job.frame.close
            );

            const line = /\n([\t ]*)\|/.exec(body);
            const newline = body.includes('\r\n') ? '\r\n' : '\n';

            const separator = line
                ? newline + line[1] + '|'
                : ' |';

            patches.push({
                start: position,
                end: position,
                rank: 1,
                value: additions.map(
                    ([key, value]) => separator + key + '=' + value
                ).join('')
            });
        }

        return patches.concat(job.inactive || []);
    }

    function applyPatches(text, patches) {
        return patches
            .slice()
            .sort(
                (a, b) =>
                    b.start - a.start ||
                    (b.rank || 0) - (a.rank || 0)
            )
            .reduce(
                (value, patch) =>
                    value.slice(0, patch.start) +
                    patch.value +
                    value.slice(patch.end),
                text
            );
    }

    function editSummary(current, previous, count) {
        const description = typeof mw !== 'undefined' && mw.config.get('wgDBname') === 'enwiki'
            ? 'Archiving ' + count + (count === 1 ? ' reference' : ' references') + ' with the [[m:User:Heylenny/ArchiveReferences.js|script]] #ArchiveReferences'
            :
            'Arquivando ' +
            count +
            (count === 1 ? ' referência' : ' referências') +
            ' com o [[User:Heylenny/ArquivarReferências|script]] #ArquivarReferências';

        const snippet = description + ') (v' + VERSION;
        const value =
            previous && current.includes(previous)
                ? current.replace(previous, snippet)
                : (current.trim() ? current.trim() + '; ' : '') + snippet;

        return {
            value,
            snippet
        };
    }

    async function lookup(url, signal, request = fetch) {
        const endpoint =
            'https://archive.org/wayback/available?url=' +
            encodeURIComponent(url);

        const controller = new AbortController();
        const abort = () => controller.abort();

        if (signal?.aborted) {
            abort();
        }

        signal?.addEventListener('abort', abort, {
            once: true
        });

        const timer = setTimeout(abort, 20000);

        try {
            const response = await request(endpoint, {
                signal: controller.signal,
                credentials: 'omit',
                referrerPolicy: 'no-referrer'
            });

            if (!response.ok) {
                throw new Error(
                    label('Wayback respondeu HTTP ', "Wayback returned HTTP ") + response.status + '.'
                );
            }

            const data = await response.json();

            if (
                !data ||
                typeof data !== 'object' ||
                !data.archived_snapshots ||
                typeof data.archived_snapshots !== 'object'
            ) {
                throw new Error(label('Resposta inesperada do Wayback.', "Unexpected Wayback response."));
            }

            const closest = data.archived_snapshots.closest;

            if (!closest) {
                return null;
            }

            if (
                closest.available !== true ||
                String(closest.status) !== '200'
            ) {
                return null;
            }

            const snapshot = wayback(closest.url || '');

            if (
                !snapshot ||
                snapshot.timestamp !== closest.timestamp
            ) {
                throw new Error(
                    label('URL e data de captura inconsistentes.', "Archive URL and date do not match.")
                );
            }

            if (!sameResource(snapshot.original, url)) {
                throw new Error(
                    label('A captura retornada aponta para outra URL; conferir manualmente.', "Capture points to another URL. Check manually.")
                );
            }

            return snapshot;
        } catch (error) {
            if (signal?.aborted) {
                throw new DOMException(label('Cancelado.', "Cancelled."), 'AbortError');
            }

            if (error.name === 'AbortError') {
                throw new Error(
                    label('O Wayback não respondeu em 20 segundos.', "Wayback timed out after 20 seconds.")
                );
            }

            throw error;
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', abort);
        }
    }

    if (
        typeof module === 'object' &&
        module.exports &&
        typeof window === 'undefined'
    ) {
        module.exports = {
            templates,
            parameters,
            dateFromTimestamp,
            wayback,
            sourceURL,
            sameResource,
            plan,
            patchesFor,
            applyPatches,
            editSummary,
            lookup
        };

        return;
    }

    if (
        typeof mw === 'undefined' ||
        window.LennyWaybackReferences
    ) {
        return;
    }

    window.LennyWaybackReferences = {
        version: VERSION
    };

    mw.loader.using([
        'mediawiki.util',
        'jquery.textSelection'
    ]).then(function () {
        let autoStartRequested =
            mw.util.getParamValue(AUTOSTART_PARAM) === '1';

        function addArchiveTab() {
            if (
                document.getElementById('ca-arquivar-referencias') ||
                mw.config.get('wgAction') !== 'view' ||
                mw.config.get('wgPageContentModel') !== 'wikitext' ||
                !(mw.config.get('wgArticleId') > 0) ||
                mw.config.get('wgNamespaceNumber') < 0 ||
                mw.config.get('wgIsProbablyEditable') === false
            ) {
                return;
            }

            const portletId = [
                'p-views',
                'p-cactions',
                'p-tb',
                'p-navigation'
            ].find(id => document.getElementById(id));

            const portlet = document.getElementById(portletId);

            if (!portlet) {
                return;
            }

            const url = mw.util.getUrl(
                mw.config.get('wgPageName'),
                {
                    action: 'edit',
                    venoautoload: '1',
                    [AUTOSTART_PARAM]: '1'
                }
            );

            const historyTab =
                document.getElementById('ca-history');

            const nextNode =
                historyTab && portlet.contains(historyTab)
                    ? historyTab
                    : undefined;

            mw.util.addPortletLink(
                portletId,
                url,
                label('Arquivar referências', "Archive references"),
                'ca-arquivar-referencias',
                label('Abrir o código-fonte e buscar capturas no Wayback', "Open the source editor and search Wayback for captures"),
                null,
                nextNode
            );
        }

        function autoStart(button) {
            if (!autoStartRequested) {
                return;
            }

            autoStartRequested = false;

            try {
                const url = new URL(window.location.href);

                url.searchParams.delete(AUTOSTART_PARAM);

                window.history.replaceState(
                    window.history.state,
                    '',
                    url.href
                );
            } catch (_) {
                // A busca pode continuar mesmo sem limpar o parâmetro da URL.
            }

            setTimeout(() => button.click(), 0);
        }

        function install() {
            const textbox =
                document.getElementById('wpTextbox1');

            if (
                !textbox ||
                document.getElementById('lenny-wayback-panel') ||
                mw.config.get('wgPageContentModel') !== 'wikitext'
            ) {
                return;
            }

            const $box = jQuery(textbox);

            const read = () =>
                $box.textSelection('getContents');

            const write = value => {
                $box.textSelection('setContents', value);

                textbox.dispatchEvent(
                    new Event('input', {
                        bubbles: true
                    })
                );
            };

            const panel = document.createElement('div');

            panel.id = 'lenny-wayback-panel';

            panel.style.cssText =
                'margin:8px 0;' +
                'padding:10px;' +
                'border:1px solid #a2a9b1;' +
                'border-radius:4px;' +
                'line-height:1.6';

            const start = document.createElement('button');

            start.type = 'button';
            start.textContent = label('Arquivar referências', "Archive references");

            const cancel = document.createElement('button');

            cancel.type = 'button';
            cancel.textContent = label('Cancelar', "Cancel");
            cancel.hidden = true;

            const undo = document.createElement('button');

            undo.type = 'button';
            undo.textContent = label('Desfazer arquivamento', "Undo archiving");
            undo.hidden = true;

            const status = document.createElement('span');

            status.setAttribute('role', 'status');
            status.style.marginLeft = '8px';

            status.textContent =
                label('Wayback: captura mais recente disponível. Revisar antes de publicar.', "Searches for the latest available capture. Review before publishing.");

            const details = document.createElement('details');

            details.hidden = true;

            const summary = document.createElement('summary');

            summary.textContent =
                label('Ver resultados e abrir capturas', "View results and open captures");

            const list = document.createElement('ul');

            details.append(summary, list);

            panel.append(
                start,
                ' ',
                cancel,
                ' ',
                undo,
                status,
                details
            );

            const editor =
                textbox.closest('.wikiEditor-ui') ||
                textbox;

            editor.parentNode.insertBefore(panel, editor);

            let running = false;
            let controller;
            let last = null;
            let archivedCount = 0;
            let automaticSummary = '';

            let dialogSnippet = '';
            let dialogCount = 0;

            mw.hook('ve.preSaveProcess').add(function (process, target) {
                if (!panel.isConnected || archivedCount === dialogCount) {
                    return;
                }

                const current = target.editSummaryValue || target.initialEditSummary || '';
                const snippet = archivedCount ? editSummary('', '', archivedCount).snippet : '';
                if (dialogSnippet && current.includes(dialogSnippet)) {
                    target.editSummaryValue = current.replace(dialogSnippet, snippet)
                        .replace(/; $/, '');
                } else if (snippet && !current.includes(snippet)) {
                    target.editSummaryValue = (current.trim() ? current.trim() + '; ' : '') + snippet;
                }
                dialogSnippet = snippet;
                dialogCount = archivedCount;
            });

            function report(title, message, url) {
                const item = document.createElement('li');

                item.append(
                    document.createTextNode(
                        title + ' — ' + message
                    )
                );

                if (url) {
                    const link = document.createElement('a');

                    link.href = url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    link.textContent = label(' Abrir captura', " Open capture");

                    item.append(link);
                }

                list.append(item);
                details.hidden = false;
            }

            cancel.addEventListener('click', () => {
                controller?.abort();
            });

            undo.addEventListener('click', () => {
                if (!last) {
                    return;
                }

                if (read() !== last.after) {
                    status.textContent =
                        label('Há outras edições depois do arquivamento. ', "Other edits followed archiving. ") +
                        label('Use o histórico de desfazer do editor para preservá-las.', "Use the editor’s undo history to preserve them.");

                    return;
                }

                write(last.before);

                const summaryField =
                    document.getElementById('wpSummary');

                if (
                    summaryField &&
                    summaryField.value === last.summaryAfter
                ) {
                    summaryField.value = last.summaryBefore;

                    summaryField.dispatchEvent(
                        new Event('input', {
                            bubbles: true
                        })
                    );

                    summaryField.dispatchEvent(
                        new Event('change', {
                            bubbles: true
                        })
                    );
                }

                archivedCount = last.countBefore;
                automaticSummary = last.automaticBefore;

                last = null;
                undo.hidden = true;

                status.textContent =
                    label('Arquivamento desfeito no editor.', "Archiving undone in the editor.");
            });

            start.addEventListener('click', async function () {
                if (running) {
                    return;
                }

                running = true;
                start.disabled = true;
                cancel.hidden = false;
                undo.hidden = true;

                controller = new AbortController();

                list.replaceChildren();
                details.hidden = true;

                const before = read();
                const changes = [];
                const cache = new Map();

                let changed = 0;
                let missing = 0;
                let errors = 0;
                let consecutiveErrors = 0;
                let done = 0;
                let stopped = false;

                try {
                    const { jobs, skipped } = plan(before);

                    skipped.forEach(row => {
                        report(row.title, row.reason);
                    });

                    for (const job of jobs) {
                        if (controller.signal.aborted) {
                            throw new DOMException(
                                label('Cancelado.', "Cancelled."),
                                'AbortError'
                            );
                        }

                        status.textContent =
                            label('Consultando ', "Checking ") +
                            (++done) +
                            '/' +
                            jobs.length +
                            '…';

                        try {
                            let snapshot = job.existing;

                            if (!snapshot || job.verifyExisting) {
                                if (!cache.has(job.source.url)) {
                                    if (cache.size) {
                                        await new Promise(resolve => {
                                            setTimeout(resolve, 400);
                                        });
                                    }

                                    const found = await lookup(
                                        job.source.url,
                                        controller.signal
                                    );

                                    cache.set(
                                        job.source.url,
                                        found
                                    );
                                }

                                snapshot = cache.get(
                                    job.source.url
                                );
                            }

                            consecutiveErrors = 0;

                            if (!snapshot) {
                                missing++;

                                report(
                                    job.title,
                                    label('Sem captura disponível na API.', "No capture available from the API.")
                                );

                                continue;
                            }

                            const selected = job.existing || {
                                ...snapshot,
                                url: snapshot.url + job.source.fragment
                            };

                            changes.push(
                                ...patchesFor(
                                    before,
                                    job,
                                    selected
                                )
                            );

                            changed++;

                            report(
                                job.title,
                                (
                                    job.existing
                                        ? (job.date?.value
                                            ? label('Arquivo confirmado: ', "Archive confirmed: ")
                                            : label('Data completada: ', "Date added: "))
                                        : label('Arquivo encontrado: ', "Archive found: ")
                                ) + selected.date +
                                (job.inactive.length
                                    ? label('; aviso de ligação inativa removido.', "; dead link notice removed.")
                                    : ''),
                                selected.url
                            );
                        } catch (error) {
                            if (controller.signal.aborted) {
                                throw error;
                            }

                            errors++;
                            consecutiveErrors++;

                            report(
                                job.title,
                                label('Falha na consulta: ', "Lookup failed: ") +
                                error.message
                            );

                            if (consecutiveErrors >= 3) {
                                stopped = true;

                                report(
                                    label('Consulta interrompida', "Search stopped"),
                                    label('Três falhas consecutivas. ', "Three consecutive failures. ") +
                                    label('Tente novamente mais tarde; ', "Try again later. Unchecked references: ") +
                                    (jobs.length - done) +
                                    label(' referência(s) não consultada(s).', ".")
                                );

                                break;
                            }
                        }
                    }

                    if (controller.signal.aborted) {
                        throw new DOMException(
                            label('Cancelado.', "Cancelled."),
                            'AbortError'
                        );
                    }

                    if (read() !== before) {
                        status.textContent =
                            label('O texto mudou durante a busca. ', "The text changed during the search. ") +
                            label('Nada foi inserido. ', "No changes were applied. ") +
                            label('Clique novamente para trabalhar sobre a versão atual.', "Run the search again on the current text.");

                        return;
                    }

                    if (changes.length) {
                        const after = applyPatches(
                            before,
                            changes
                        );

                        const summaryField =
                            document.getElementById('wpSummary');

                        const summaryBefore =
                            summaryField?.value;

                        const countBefore = archivedCount;
                        const automaticBefore = automaticSummary;

                        write(after);

                        archivedCount += changed;

                        let summaryAfter;

                        if (summaryField) {
                            const updated = editSummary(
                                summaryField.value,
                                automaticSummary,
                                archivedCount
                            );

                            summaryField.value = updated.value;
                            automaticSummary = updated.snippet;
                            summaryAfter = updated.value;

                            summaryField.dispatchEvent(
                                new Event('input', {
                                    bubbles: true
                                })
                            );

                            summaryField.dispatchEvent(
                                new Event('change', {
                                    bubbles: true
                                })
                            );
                        }

                        last = {
                            before,
                            after,
                            summaryBefore,
                            summaryAfter,
                            countBefore,
                            automaticBefore
                        };
                    }

                    status.textContent =
                        changed +
                        label(' referência(s) atualizada(s); ', " reference(s) updated; ") +
                        missing +
                        label(' sem captura; ', " without captures; ") +
                        errors +
                        label(' falha(s).', " failure(s).") +
                        (stopped ? label(' Consulta interrompida.', " Search stopped.") : '') +
                        label(' Confira as capturas e use «Mostrar alterações» antes de publicar.', " Review the captures and use “Show changes” before publishing.");
                } catch (error) {
                    status.textContent =
                        controller.signal.aborted
                            ? label('Cancelado. Nenhuma alteração desta consulta foi inserida.', "Cancelled. No changes from this search were applied.")
                            : label('Não foi possível concluir: ', "Could not finish: ") + error.message;
                } finally {
                    running = false;
                    start.disabled = false;
                    cancel.hidden = true;
                    undo.hidden = !last;
                }
            });

            autoStart(start);
        }

        jQuery(function () {
            addArchiveTab();
            install();
        });

        mw.hook('wikipage.editform').add(install);
    });
}());