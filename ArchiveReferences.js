(function () {
    'use strict';

    const VERSION = '0.1.0';
    const AUTOSTART_PARAM = 'arquivarReferencias';
    const PLACEMENT_OPTION = 'userjs-archivereferences-placement';

    function documentationLinks(wiki, version = VERSION) {
        const pt = wiki === 'ptwiki';
        const meta = 'https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences';
        const guide = pt ? 'https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências' :
            wiki === 'enwiki' ? 'https://en.wikipedia.org/wiki/User:Heylenny/ArchiveReferences' : meta;
        return { guide, changelog: (pt ? guide : meta) + '/Changelog#' + encodeURIComponent(version) };
    }

    function shortcutPlacement(value) {
        return ['tools', 'tabs', 'both'].includes(value) ? value : 'tabs';
    }

    function archiveEditParams(skin, mobileView) {
        const params = { action: 'edit', venoautoload: '1', [AUTOSTART_PARAM]: '1' };
        if (skin === 'minerva' || mobileView) {
            params.useformat = 'desktop';
            params.useskin = 'vector-2022';
        }
        return params;
    }

    function placementTargets(exists) {
        return {
            tabs: ['p-views', 'p-cactions'].find(exists),
            tools: ['p-tb', 'p-navigation', 'p-personal'].find(exists)
        };
    }

    function shortcutPortlets(skin, preference, exists) {
        const targets = placementTargets(exists);
        const placement = shortcutPlacement(preference);
        const desired = placement === 'both' ? [targets.tabs, targets.tools] : [targets[placement]];
        const available = [...new Set(desired.filter(Boolean))];
        return available.length ? available : [targets.tools || targets.tabs].filter(Boolean);
    }

    function label(portuguese, english) {
        const language = typeof mw === 'undefined' ? 'pt' : mw.config.get('wgUserLanguage');
        return /^pt(?:-|$)/i.test(language) ? portuguese : english;
    }

    const URL_KEYS = ['url'];
    const EN_ACCESS_KEYS = ['access-date', 'accessdate'];
    const PT_ACCESS_KEYS = EN_ACCESS_KEYS.concat('acesso', 'acessodata', 'acesso-data',
        'accessodata', 'acessadoem', 'dataacesso', 'fechaacceso', 'consulta', 'acessdate');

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
        'data-arquivo',
        'dataarquivo'
    ];

    const CITATIONS = /^(?:citar (?:web|jornal|periódico|revista|livro|vídeo|episódio|relatório|mapa|tese|comunicado de imprensa)|cite (?:web|news|journal|book|magazine|report|conference|press release|video|episode|encyclopedia|thesis)|citation|citação)$/i;

    function localSchema(name, wiki) {
        const titles = ['título', 'titulo', 'title'];
        if (wiki === 'eswiki' && name === 'cita web') {
            return {
                url: URL_KEYS, title: titles,
                access: ['fechaacceso', 'fecha-acceso', ...EN_ACCESS_KEYS],
                archive: ['urlarchivo', 'archiveurl', 'archive-url'],
                date: ['fechaarchivo', 'archive-date', 'archivedate']
            };
        }
        if (!CITATIONS.test(name)) return null;
        const english = /^(?:cite |citation$)/.test(name);
        if (wiki && wiki !== 'ptwiki' && !(wiki === 'enwiki' && english)) return null;

        return {
            url: URL_KEYS, title: titles,
            access: wiki === 'ptwiki' ? PT_ACCESS_KEYS : EN_ACCESS_KEYS,
            archive: [english ? 'archive-url' : 'arquivourl'].concat(ARCHIVE_KEYS),
            date: [english ? 'archive-date' : 'arquivodata'].concat(DATE_KEYS),
            wayb: wiki === 'ptwiki' && name !== 'citação',
            legacy: true
        };
    }

    const PROTECTED = /<!--[\s\S]*?(?:-->|$)|<(nowiki|pre|source|syntaxhighlight|math|code|templatedata|score|gallery)\b(?:[^>"']|"[^"]*"|'[^']*')*?\/>|<(nowiki|pre|source|syntaxhighlight|math|code|templatedata|score|gallery)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?(?:<\/\2\s*>|$)|<\/?[a-z][\w:-]*(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gi;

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
        let position = 0;

        frame.pipes.forEach((pipe, index) => {
            const end = index + 1 < frame.pipes.length ? frame.pipes[index + 1] : frame.close;
            const segment = text.slice(pipe + 1, end);
            const equal = segment.indexOf('=');
            const rawKey = equal < 0 ? String(++position) : clean(segment.slice(0, equal));
            const raw = segment.slice(equal + 1);
            out.push({
                key: nameOf(rawKey),
                rawKey,
                start: pipe + equal + 2,
                end,
                raw,
                value: clean(raw)
            });
        });

        return out;
    }

    function schemaFromTemplateData(data) {
        if (!data || !data.params || data.notemplatedata || data.missing) {
            return null;
        }

        const groups = Object.entries(data.params).map(([key, definition]) => {
            const aliases = definition && Array.isArray(definition.aliases) ? definition.aliases : [];
            return [key, ...aliases];
        }).filter(names => names.every(name =>
            typeof name === 'string' && name.trim() === name && name && !/[|={}\[\]<>\r\n]/.test(name)
        ));
        const citoid = (data.maps && data.maps.citoid) || {};

        // Os nomes dos parâmetros distinguem maiúsculas e minúsculas.
        // Use o nome local exato mesmo quando o alias é que identifica o campo.
        function field(hints, mapped) {
            const matches = groups.filter(names =>
                names.includes(mapped) || names.some(name => hints.includes(name.toLowerCase()))
            );
            return matches.length === 1 ? matches[0] : [];
        }

        const url = field(URL_KEYS, citoid.url);
        const archive = field(ARCHIVE_KEYS);
        const date = field(DATE_KEYS.concat('fechaarchivo'));
        const access = field(PT_ACCESS_KEYS.concat('fecha-acceso'), citoid.accessDate);
        const title = field(['title', 'título', 'titulo'], citoid.title);
        if (!url.length || archive.some(key => url.includes(key)) ||
            date.some(key => url.includes(key) || archive.includes(key))) {
            return null;
        }
        const citation = typeof citoid.url === 'string' && url.includes(citoid.url);
        return { url, archive, date, access, title, citation };
    }

    async function loadTemplateSchemas(names, api, signal) {
        const result = new Map();
        const namespaces = typeof mw !== 'undefined' && mw.config.get('wgFormattedNamespaces');
        const aliases = typeof mw !== 'undefined' && mw.config.get('wgNamespaceIds');
        const prefix = (namespaces && namespaces[10]) || 'Template';
        const requested = new Map();
        for (const raw of new Set(names)) {
            let name = clean(raw).replace(/_/g, ' ');
            const colon = name.indexOf(':');
            if (colon !== -1) {
                const ns = name.slice(0, colon).trim().toLowerCase();
                if (ns !== 'template' && ns !== prefix.toLowerCase() &&
                    (!aliases || aliases[ns.replace(/ /g, '_')] !== 10)) {
                    continue;
                }
                name = name.slice(colon + 1).trim();
            }
            if (!name || name.length > 255 || /[|#{}\[\]<>\r\n]/.test(name)) {
                continue;
            }
            const title = prefix + ':' + name;
            if (!requested.has(title)) requested.set(title, []);
            requested.get(title).push(raw);
        }

        const titles = Array.from(requested.keys());
        let index = 0;
        while (index < titles.length && !(signal && signal.aborted)) {
            const batch = [];
            let length = 0;
            while (index < titles.length && batch.length < 20) {
                const encodedLength = new URLSearchParams({ t: titles[index] }).toString().length;
                if (batch.length && length + encodedLength > 3500) break;
                length += encodedLength;
                batch.push(titles[index++]);
            }

            let request;
            const abort = () => {
                if (request && typeof request.abort === 'function') request.abort();
            };
            try {
                request = api.get({
                    action: 'templatedata', formatversion: 2, redirects: 1,
                    titles: batch.join('|'), lang: 'en'
                }, { timeout: 8000 });
                if (signal) signal.addEventListener('abort', abort);
                const data = await request;
                const links = new Map();
                for (const link of (data.normalized || []).concat(data.redirects || [])) {
                    links.set(link.from, link.to);
                }
                const schemas = new Map();
                for (const page of Object.values(data.pages || {})) {
                    if (page.ns === 10) schemas.set(page.title, schemaFromTemplateData(page));
                }
                for (const title of batch) {
                    let resolved = title;
                    const visited = new Set();
                    while (links.has(resolved) && !visited.has(resolved)) {
                        visited.add(resolved);
                        resolved = links.get(resolved);
                    }
                    const schema = schemas.get(resolved);
                    if (schema) {
                        for (const raw of requested.get(title)) result.set(raw, schema);
                    }
                }
            } catch (_) {
                // A referência ainda pode receber um link comum sem TemplateData.
            } finally {
                if (signal) signal.removeEventListener('abort', abort);
            }
        }
        return result;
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
        if (typeof value !== 'string' || /[\s{}<>\[\]|]/.test(value)) return null;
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
            .replace(/^\/\//, 'https://')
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

    function existingArchive(value) {
        try {
            const url = value.replace(/^\/\//, 'https://').replace(/&amp;|&#0*38;|&#x0*26;/gi, '&');
            let capture = wayback(url);
            if (!capture) {
                const replay = /^https?:\/\/(?:www\.)?arquivo\.pt\/(?:wayback|noFrame\/replay)\/(\d{14})(?:[a-z]+_)?\/(https?:\/\/.+)$/i.exec(url);
                if (replay) capture = { url, timestamp: replay[1], date: dateFromTimestamp(replay[1]),
                    original: replay[2], provider: 'arquivo.pt' };
            }
            return capture && sourceURL(capture.original) ? capture : null;
        } catch (_) {
            return null;
        }
    }

    function matchesArchivedSource(capture, source) {
        if (sameResource(capture.original, source.url)) return true;
        // Percent-encoded unreserved characters still identify the same URL.
        // Keep encoded delimiters, especially %2F and %26, distinct.
        const normalize = value => encodeCaptureURL(value).replace(/%[\da-f]{2}/gi, escape => {
            const character = String.fromCharCode(parseInt(escape.slice(1), 16));
            return /[a-z\d._~-]/i.test(character) ? character : escape.toUpperCase();
        });
        return sameResource(normalize(capture.original), normalize(source.url));
    }

    function referenceRanges(text) {
        const ranges = [];
        const tags = new RegExp(PROTECTED.source, 'gi');
        let start = null;
        let match;

        while ((match = tags.exec(text))) {
            if (/^<ref(?=[\s/>])/i.test(match[0]) && !/\/\s*>$/.test(match[0])) {
                start = tags.lastIndex;
            } else if (start !== null && /^<\/ref\s*>$/i.test(match[0])) {
                ranges.push({ start, end: match.index });
                start = null;
            }
        }
        return ranges;
    }

    // Spaces keep offsets in the editor intact when ignoring non-source markup.
    function visibleReference(text, reference, excluded, linkRanges) {
        let cursor = reference.start;
        let visible = '';
        for (const frame of excluded) {
            if (frame.start < cursor || frame.end > reference.end) continue;
            visible += text.slice(cursor, frame.start) + ' '.repeat(frame.end - frame.start);
            cursor = frame.end;
        }
        visible = (visible + text.slice(cursor, reference.end)).replace(PROTECTED, match => ' '.repeat(match.length));
        if (linkRanges) {
            const links = /\[\[[\s\S]*?(?:\]\]|$)|\[(?:https?:)?\/\/[^\[\]\r\n]*/gi;
            let link;
            while ((link = links.exec(visible))) {
                linkRanges.push({start: reference.start + link.index, end: reference.start + links.lastIndex});
            }
        }
        return visible.replace(/\[\[[\s\S]*?(?:\]\]|$)/g, match => ' '.repeat(match.length));
    }

    function standaloneArchives(text, reference, excluded) {
        const markup = visibleReference(text, reference, excluded);
        const originals = [];
        let opaque = /\{\{\s*(?:wayback|webarchive|webcitation|webcite)\s*[|}]/i.test(markup);
        const links = /(?:https?:)?\/\/[^\s|<>\[\]{}]+/gi;
        let match;
        while ((match = links.exec(markup))) {
            const value = match[0].replace(/^\/\//, 'https://').replace(/&amp;|&#0*38;|&#x0*26;/gi, '&');
            let link;
            try {
                link = new URL(value);
            } catch (_) {
                continue;
            }
            if (/^(?:web\.)?archive\.org$/i.test(link.hostname) && /^\/web\//i.test(link.pathname)) {
                const capture = /^https?:\/\/(?:web\.)?archive\.org\/web\/\d+(?:[a-z]+_)?\/(https?:\/\/.+)$/i.exec(value);
                if (capture) originals.push(capture[1]);
                else opaque = true;
            } else if (/(?:^|\.)(?:archive\.(?:today|is|ph|fo|li|md|vn)|webcitation\.org|perma\.cc|arquivo\.pt|ghostarchive\.org|web\.archive-it\.org)$/i.test(link.hostname)) {
                opaque = true;
            }
        }
        return url => opaque || originals.some(original =>
            sameResource(original, url) || sameResource(original, encodeCaptureURL(url)) ||
            sameResource(trimBareURL(original), url)
        );
    }

    function templateFallbackSource(text, frame, schema) {
        const name = text.slice(frame.start + 2, frame.pipes[0] || frame.close).trim();
        if (!name || /[{}#]/.test(name) || /^(?:safe)?subst\s*:/i.test(name)) return null;
        const sources = new Map();
        const main = [];
        const archiveFields = ['wayb', 'wayback', 'fechaarchivo'].concat(ARCHIVE_KEYS, DATE_KEYS);
        const localArchiveFields = schema ? schema.archive.concat(schema.date, Array.isArray(schema.wayb) ? schema.wayb : []) : [];
        let position = 0;
        for (let i = 0; i < frame.pipes.length; i++) {
            const value = clean(text.slice(frame.pipes[i] + 1, frame.pipes[i + 1] || frame.close));
            // A positional URL may contain "=" in its query string.
            const named = /^([^=|{}\[\]<>]+?)\s*=([\s\S]*)$/.exec(value);
            const isNamed = named && !/^(?:https?:)?\/\//i.test(value);
            const rawKey = isNamed ? named[1].trim() : String(++position);
            const key = nameOf(rawKey);
            const field = isNamed ? named[2].trim() : value;
            const bracket = /^\[((?:https?:)?\/\/[^\s\[\]]+)(?:\s+[^\[\]]*)?\]$/i.exec(field);
            const source = sourceURL(bracket ? bracket[1] : field);
            if (field && (archiveFields.includes(key) || localArchiveFields.includes(rawKey))) return null;
            if (schema ? schema.url.includes(rawKey) : key === 'url') main.push(source);
            if (source && !/^(?:author|editor|publisher|translator|chapter-author|image|logo|website|site|auteur|autor|editorial)(?:[ _-]?(?:link|url))?\d*$/i.test(key)) {
                sources.set(source.url + source.fragment, source);
            }
        }
        if (main.length) return main.length === 1 ? main[0] : undefined;
        if (schema) return null;
        if (!sources.size) return null;
        const literalUrls = visibleReference(text, frame, []).match(/(?:https?:)?\/\/[^\s|<>\[\]{}]+/gi);
        if (sources.size > 1 || (literalUrls && new Set(literalUrls).size > 1)) return undefined;
        return sources.values().next().value;
    }

    function trimBareURL(value) {
        let trimmed = value.replace(/[.,;:!?'’»”。，、；：！？]+$/g, '');
        const opens = (trimmed.match(/\(/g) || []).length;
        let closes = (trimmed.match(/\)/g) || []).length;
        while (closes > opens && trimmed.endsWith(')')) {
            trimmed = trimmed.slice(0, -1);
            closes--;
        }
        return trimmed;
    }

    // Only pair adjacent plain links when the entire reference identifies one
    // source and one archive. Leave custom labels and commentary to the editor.
    function standaloneMismatch(text, reference, wiki, dateStyle) {
        const markup = text.slice(reference.start, reference.end);
        const separator = /[\s,;]+(?=\[(?:https?:)?\/\/(?:web\.archive\.org|(?:www\.)?arquivo\.pt)\/)/i.exec(markup);
        if (!separator) return null;
        const first = markup.slice(0, separator.index).trim();
        const bracketed = /^\[((?:https?:)?\/\/[^\s\[\]{}<>|]+)(?:\s+([^\[\]{}<>]+))?\]$/i.exec(first);
        const source = sourceURL(bracketed ? bracketed[1] : first);
        if (!source) return null;
        const offset = separator.index + separator[0].length;
        const archived = /^\[([^\s\]]+)(?:[ \t]+([^\[\]<>]*))?\]([^<>\[\]{}]*)$/i.exec(markup.slice(offset));
        if (!archived || /(?:https?:)?\/\//i.test(archived[2] || '') || /(?:https?:)?\/\//i.test(archived[3])) return null;
        const mismatch = existingArchive(archived[1]);
        if (!mismatch || matchesArchivedSource(mismatch, source)) return null;
        const labelText = archived[2] || '';
        const tail = archived[3].trim().replace(/[.,;]$/, '').trimEnd();
        const datedEnglish = labelText === 'Archived' && tail.startsWith('from the original on ') &&
            parseEnglishDate(tail.slice('from the original on '.length));
        const datedLabel = datedEnglish || (!tail && (labelText === archiveLinkLabel(mismatch.date, 'ptwiki') ||
            labelText === 'Wayback Machine (' + mismatch.date + ')'));
        const simpleLabel = !tail && /^(?:archived?|arquivo|arquivado|cópia arquivada|wayback machine)?$/i.test(labelText);
        const archiveStart = reference.start + offset;
        const bracketEnd = archiveStart + markup.slice(offset).indexOf(']') + 1;
        const archiveEnd = datedEnglish ? bracketEnd + archived[3].indexOf(tail) + tail.length : bracketEnd;
        return {
            source, title: (bracketed && bracketed[2]) || source.url, mismatch,
            sourceStart: reference.start + markup.indexOf(first), appendAt: archiveEnd,
            archiveStart, archiveUrlEnd: archiveStart + 1 + archived[1].length,
            rewriteLabel: Boolean(datedLabel), canReplace: Boolean(simpleLabel || datedLabel),
            inactive: [], wiki, dateStyle
        };
    }

    function fallbackReference(text, reference, frames, ownedFrames, schemas, wiki, dateStyle) {
        if (!frames.length) {
            const mismatch = standaloneMismatch(text, reference, wiki, dateStyle);
            if (mismatch) return { jobs: [mismatch], skipped: [] };
        }
        const jobs = [];
        const skipped = [];
        const seen = new Set();
        const archived = standaloneArchives(text, reference, []);
        const migrations = [];
        function add(source, sourceStart, appendAt, title, accessDate) {
            if (!source) return;
            const key = JSON.stringify([source.url + source.fragment, accessDate || '']);
            if (seen.has(key)) return;
            seen.add(key);
            if (archived(source.url)) {
                if (!migrations.some(job => sameResource(job.existing.original, source.url) ||
                    sameResource(job.existing.original, encodeCaptureURL(source.url)) ||
                    sameResource(trimBareURL(job.existing.original), source.url))) {
                    skipped.push({ title, reason: label('Arquivo existente preservado.', 'Existing archive preserved.') });
                }
            } else {
                jobs.push({ source, title, sourceStart, appendAt, inactive: [], wiki, dateStyle, accessDate });
            }
        }

        const linkRanges = [];
        const visible = visibleReference(text, reference, frames, linkRanges);
        // Unbalanced templates or template arguments can hide a link boundary.
        if (/\{\{|\}\}/.test(visible)) return { jobs, skipped };
        if (wiki === 'ptwiki' || wiki === 'enwiki') {
            const oldLinks = /\[(https?:\/\/web\.archive\.org\/web\/\d{14}(?:[a-z]+_)?\/https?:\/\/[^\s\[\]{}<>|]+)[ \t]+(Wayback Machine \(\d{4}-\d{2}-\d{2}\))\]/gi;
            let match;
            while ((match = oldLinks.exec(visible))) {
                const start = reference.start + match.index;
                const end = reference.start + oldLinks.lastIndex;
                // Do not edit comments, protected text, or template parameters.
                if (text.slice(start, end) !== match[0]) continue;
                let existing;
                try {
                    existing = wayback(match[1].replace(/&amp;|&#0*38;|&#x0*26;/gi, '&'));
                } catch (_) {
                    continue;
                }
                if (!existing) continue;
                const labelStart = end - 1 - match[2].length;
                const job = {
                    title: existing.original,
                    existing,
                    sourceStart: start,
                    appendAt: end,
                    inactive: [],
                    wiki,
                    relabel: {
                        start: labelStart,
                        end: end,
                        value: archiveLinkSuffix(existing.date, wiki, dateStyle)
                    }
                };
                migrations.push(job);
                jobs.push(job);
            }
        }
        let end = reference.start;
        for (const frame of frames) {
            if (frame.start < end) continue;
            end = frame.end;
            if (linkRanges.some(link => frame.start >= link.start && frame.start < link.end)) continue;
            if (ownedFrames.some(owned => owned.start >= frame.start && owned.start < end)) continue;
            const schema = schemas && schemas.get(frame.rawName);
            const source = templateFallbackSource(text, frame, schema);
            if (source) {
                const keys = schema ? (schema.access || []) : PT_ACCESS_KEYS;
                const fields = parameters(text, frame).filter(param => keys.includes(schema ? param.rawKey : param.key));
                add(source, frame.start, end, source.url + source.fragment, accessDateFrom(fields, wiki));
            } else if (source === undefined) {
                skipped.push({
                    title: clean(text.slice(frame.start + 2, frame.pipes[0] || frame.close)),
                    reason: label('Várias URLs sem fonte principal identificável.', 'Several URLs without an identifiable primary source.')
                });
            }
        }

        const links = /(?:https?:)?\/\/[^\s|<>\[\]{}]+/gi;
        let match;
        while ((match = links.exec(visible))) {
            let value = match[0];
            let position = reference.start + links.lastIndex;
            let title;
            const bracketed = visible[match.index - 1] === '[';
            if (value.startsWith('//') && match.index && /[\w/:]/.test(visible[match.index - 1])) continue;
            if (text[position] === '{' || text[position] === '[' || /^<(?!\/|br\b)/i.test(text.slice(position, position + 5))) continue;
            if (bracketed) {
                const labelEnd = /^(?:\s+([^\[\]\r\n]*))?\]/.exec(visible.slice(links.lastIndex));
                if (!labelEnd) continue;
                links.lastIndex += labelEnd[0].length;
                position = reference.start + links.lastIndex;
                title = labelEnd[1] && labelEnd[1].trim();
            } else {
                value = trimBareURL(value);
                position = reference.start + match.index + value.length;
            }
            add(sourceURL(value), reference.start + match.index - (bracketed ? 1 : 0), position, title || value);
        }
        return { jobs, skipped };
    }

    function encodeCaptureURL(url) {
        return url.replace(/[\s\[\]{}|<>"']/gu, character =>
            character === "'" ? '%27' : encodeURIComponent(character)
        );
    }

    function archiveLinkLabel(date, wiki) {
        if (wiki !== 'ptwiki') return 'Wayback Machine (' + date + ')';
        const [year, month, day] = date.split('-');
        return 'Cópia arquivada em ' + Number(day) + ' de ' + MONTHS_PT[Number(month) - 1] + ' de ' + year;
    }

    function englishDate(date) {
        const [year, month, day] = date.split('-');
        const months = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];
        return Number(day) + ' ' + months[Number(month) - 1] + ' ' + year;
    }

    function archiveDateDisplay(date, style) {
        if (style === 'dmy') return englishDate(date);
        if (style === 'mdy') {
            const [day, month, year] = englishDate(date).split(' ');
            return month + ' ' + day + ', ' + year;
        }
        return date;
    }

    function parseEnglishDate(value) {
        const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
        const monthNumber = name => months.findIndex(m => m === name.toLowerCase() ||
            m.slice(0, 3) === name.toLowerCase() || (m === 'september' && name.toLowerCase() === 'sept')) + 1;
        let y, m, d, match;
        if ((match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value))) {
            [, y, m, d] = match;
        } else if ((match = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(value))) {
            d = match[1]; m = monthNumber(match[2]); y = match[3];
        } else if ((match = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(value))) {
            m = monthNumber(match[1]); d = match[2]; y = match[3];
        } else return null;
        if (+y < 1000 || !+m || !+d) return null;
        const iso = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const day = new Date(iso + 'T00:00:00Z');
        return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === iso ? iso : null;
    }

    const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
        'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    function accessDateFrom(fields, wiki) {
        if (fields.length !== 1) return null;
        const value = fields[0].value.replace(/\s+/g, ' ').trim();
        const iso = parseEnglishDate(value);
        if (iso) return iso;
        let day, month, year;
        const named = /^(\d{1,2})(?:º)? (?:de )?([a-zç]+)\.? (?:de )?(\d{4})$/i.exec(value);
        if (named) {
            const name = named[2].toLowerCase();
            month = MONTHS_PT.findIndex((pt, i) => [pt, MONTHS_ES[i]].some(word =>
                name === word || name === word.slice(0, 3))) + 1;
            day = named[1];
            year = named[3];
        } else {
            const numeric = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/.exec(value);
            if (!numeric) return null;
            const first = Number(numeric[1]), second = Number(numeric[3]);
            if (wiki === 'ptwiki' || wiki === 'eswiki') {
                day = first;
                month = second;
            } else {
                if (first <= 12 && second <= 12 && first !== second) return null;
                day = Math.max(first, second);
                month = Math.min(first, second);
            }
            year = numeric[4];
        }
        return parseEnglishDate(year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0'));
    }

    function captureContext(accessDate, captureDate) {
        if (!accessDate) return '';
        const delta = (Date.parse(captureDate) - Date.parse(accessDate)) / 86400000;
        const access = label(' · acesso em ', ' · accessed ') + accessDate;
        if (delta === 0) return access + label(' · captura no mesmo dia', ' · captured the same day');
        const days = Math.abs(delta);
        const unit = days === 1 ? label(' dia', ' day') : label(' dias', ' days');
        return access + ' · ' + days + unit + (delta < 0 ? label(' antes', ' earlier') : label(' depois', ' later'));
    }

    function literalField(field) {
        return field && field.raw.trim() === field.value && !/[<>{}\[\]|]/.test(field.raw);
    }

    function replaceLiteral(field, value) {
        const leading = field.value ? /^\s*/.exec(field.raw)[0].length : 0;
        return { start: field.start + leading, end: field.start + leading + field.value.length, value };
    }

    // Publication dates can have a different convention. Only normalize to
    // ISO if it is already used for publication dates and no directive applies.
    function englishPublicationStyle(text, frames) {
        if (frames.some(frame => /^(?:use dmy dates|use mdy dates)$/.test(nameOf(frame.rawName)))) return null;
        return frames.some(frame => frame.native && parameters(text, frame).some(p =>
            p.key === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(p.value) && parseEnglishDate(p.value))) ? 'ymd' : null;
    }

    // Prefer existing access/archive date conventions; YMD is the fallback.
    function englishArchiveStyle(text, frames) {
        const styles = new Set();
        for (const frame of frames) {
            if (!frame.native) continue;
            for (const param of parameters(text, frame)) {
                if (!/^(?:access-date|accessdate|archive-date|archivedate)$/.test(param.key)) continue;
                const value = param.value;
                if (/^\d{4}-\d{2}-\d{2}$/.test(value)) styles.add('ymd');
                else if (/^\d{1,2} [A-Za-z]+ \d{4}$/.test(value)) styles.add('dmy');
                else if (/^[A-Za-z]+ \d{1,2}, \d{4}$/.test(value)) styles.add('mdy');
            }
        }
        const directive = frames.find(frame => /^(?:use dmy dates|use mdy dates)$/.test(nameOf(frame.rawName)));
        if (directive) {
            const setting = parameters(text, directive).find(param => param.key === 'cs1-dates');
            if (!setting || !setting.value || /^(?:l|ll|s|ss)$/.test(setting.value)) {
                return nameOf(directive.rawName) === 'use dmy dates' ? 'dmy' : 'mdy';
            }
            if (/^(?:ly|sy|y)$/.test(setting.value)) return 'ymd';
        }
        return styles.size === 1 ? styles.values().next().value : 'ymd';
    }

    function archiveLinkSuffix(date, wiki, dateStyle) {
        return wiki === 'enwiki'
            ? 'Archived] from the original on ' + archiveDateDisplay(date, dateStyle)
            : archiveLinkLabel(date, wiki) + ']';
    }

    function isDeadNotice(frame) {
        return /^(?:ligação inativa|ligação inactiva|dead link|deadlink)$/.test(nameOf(frame.rawName));
    }

    function fallbackPatch(job, snapshot) {
        const href = encodeCaptureURL(snapshot.url).replace(/&/g, '&amp;');
        return {
            start: job.appendAt,
            end: job.appendAt,
            value: ' [' + href + ' ' + archiveLinkSuffix(snapshot.date, job.wiki, job.dateStyle)
        };
    }

    function scanCitations(text, wiki) {
        const frames = templates(text);
        const references = referenceRanges(text).map(range => ({
            start: range.start, end: range.end, frames: []
        }));
        const names = new Set();
        let index = 0;
        for (const frame of frames) {
            while (index < references.length && references[index].end <= frame.start) index++;
            const ref = references[index];
            const inRef = ref && frame.start >= ref.start && frame.end <= ref.end;
            if (inRef) ref.frames.push(frame);
            frame.inRef = Boolean(inRef);
            frame.rawName = clean(text.slice(frame.start + 2, frame.pipes[0] || frame.close));
            frame.native = localSchema(nameOf(frame.rawName), wiki);
            if (!frame.native && frame.pipes.length && text.slice(frame.pipes[0], frame.close).includes('//') &&
                (inRef || parameters(text, frame).some(param => sourceURL(param.value)))) {
                names.add(frame.rawName);
            }
        }
        return { frames, references, names };
    }

    function inactiveNotices(text, frames, references, recognized) {
        const notices = new Map();
        const templateName = frame => nameOf(frame.rawName);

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
            const scope = topLevel(reference.frames);
            const citations = scope.filter(frame => recognized.has(frame.start));

            // Com várias citações no mesmo <ref>, o alcance do aviso é ambíguo.
            if (citations.length !== 1 || scope.some(frame =>
                frame !== citations[0] && !isDeadNotice(frame)
            ) || /https?:\/\//i.test(text.slice(reference.start, citations[0].start) +
                text.slice(citations[0].end, reference.end))) {
                continue;
            }

            scope.filter(isDeadNotice)
                .forEach(notice => add(citations[0], notice));
        }

        // Também aceita avisos imediatamente após citações em bibliografias,
        // fora de <ref>, sem alcançar avisos de outras entradas.
        let previous = null;

        for (const frame of topLevel(frames)) {
            if (frame.inRef) {
                previous = null;
                continue;
            }

            const name = templateName(frame);

            if (
                isDeadNotice(frame) && previous &&
                !clean(text.slice(previous.end, frame.start))
            ) {
                add(previous.citation, frame);
                previous.end = frame.end;
            } else {
                previous = recognized.has(frame.start)
                    ? { citation: frame, end: frame.end }
                    : null;
            }
        }

        return notices;
    }

    function plan(
        text, schemas = new Map(),
        wiki = typeof mw !== 'undefined' && mw.config.get('wgDBname'),
        scan = scanCitations(text, wiki)
    ) {
        const jobs = [];
        const skipped = [];
        const { frames, references } = scan;
        const dateStyle = wiki === 'enwiki' ? englishArchiveStyle(text, frames) : null;
        const publicationStyle = wiki === 'enwiki' ? englishPublicationStyle(text, frames) : null;
        const recognized = new Map();
        for (const frame of frames) {
            const schema = frame.native || schemas.get(frame.rawName);
            if (schema && schema.archive.length && schema.date.length &&
                (frame.inRef || frame.native || schema.citation)) {
                recognized.set(frame.start, schema);
            }
        }
        const notices = inactiveNotices(text, frames, references, recognized);
        const archiveChecks = new Map();
        const nativeSources = new Map();
        for (const reference of references) {
            reference.owned = reference.frames.filter(frame => recognized.has(frame.start));
            const hasArchive = standaloneArchives(text, reference, reference.owned);
            for (const frame of reference.owned) archiveChecks.set(frame.start, hasArchive);
        }

        let enclosingEnd = -1;

        for (const frame of frames) {
            const schema = recognized.get(frame.start);
            if (!schema || frame.start < enclosingEnd) {
                continue;
            }

            enclosingEnd = frame.end;

            const params = parameters(text, frame);
            const field = param => schema.legacy ? param.key : param.rawKey;
            const urls = params.filter(param => schema.url.includes(field(param)));
            const archives = params.filter(param => schema.archive.includes(field(param)));
            const wayb = params.filter(param => param.key === 'wayb' || (wiki === 'ptwiki' && param.key === 'wayback'));
            const dates = params.filter(param => schema.date.includes(field(param)));
            const accessFields = params.filter(param => (schema.access || EN_ACCESS_KEYS).includes(field(param)));
            const titleField = params.find(param => schema.title.includes(field(param)));
            const title = (titleField && titleField.value) || (urls[0] && urls[0].value) || frame.rawName;
            const source = urls.length === 1 && sourceURL(urls[0].value);
            if (source) nativeSources.set(frame.start, source.url + source.fragment);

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
            const hasArchive = archiveChecks.get(frame.start);

            const job = {
                frame,
                schema,
                archive,
                wayb: wayb[0],
                date,
                title,
                source,
                inactive: notices.get(frame.start) || [],
                wiki,
                dateStyle,
                publicationStyle,
                accessFields,
                accessDate: accessDateFrom(accessFields, wiki),
                publicationFields: params.filter(p => p.key === 'date'),
                statusFields: params.filter(param => /^(?:url-status|url status|urlstatus|dead-url|deadurl|urlmorta|ligação inativa|ligação inactiva|datali|li)$/.test(param.key)),
                statusKey: frame.native && wiki === 'enwiki' ? 'url-status' :
                    frame.native && wiki === 'ptwiki' && /^(?:citar (?:web|jornal|periódico|revista|livro|vídeo|episódio|relatório|mapa|tese|comunicado de imprensa)|cite (?:web|news|journal|book|magazine|report|conference|press release|video|episode|encyclopedia|thesis))$/.test(nameOf(frame.rawName)) ? 'urlmorta' : null
            };

            const existing = archive && archive.value && existingArchive(archive.value);
            if (existing && source && !matchesArchivedSource(existing, source)) {
                // A chapter or contribution may have a separate URL in this citation.
                const otherSource = params.some(p => {
                    if (p === urls[0] || p === archive) return false;
                    const candidate = sourceURL(p.value);
                    return candidate && matchesArchivedSource(existing, candidate);
                });
                if (otherSource) {
                    skipped.push({ title, reason: label('A captura corresponde a outro endereço da citação. Confira os campos de arquivo.', 'The capture matches another URL in this citation. Review the archive fields.') });
                } else {
                    const canReplace = literalField(urls[0]) && literalField(archive) &&
                        (!date || literalField(date));
                    jobs.push({ ...job, mismatch: existing, canReplace, inactive: [] });
                }
                continue;
            }
            if (source && hasArchive && hasArchive(source.url)) {
                skipped.push({ title, reason: label('Arquivo existente preservado.', 'Existing archive preserved.') });
                continue;
            }

            if (archive && archive.value) {
                const compact = compactWayback(text, job, urls[0]);
                if (compact) {
                    jobs.push({ ...job, existing: compact.existing, compact });
                    continue;
                }
                // Existing English CS1 archive: offer manual status and normalize
                // dates without requesting another snapshot.
                const statusFields = job.statusFields;
                if (wiki === 'enwiki' && job.statusKey === 'url-status' && source &&
                    date && date.value && !job.inactive.length) {
                    if (existing && !existing.provider && matchesArchivedSource(existing, source)) {
                        const checkStatus = !statusFields.length || (statusFields.length === 1 &&
                            statusFields[0].key === 'url-status' && !statusFields[0].value);
                        jobs.push({ ...job, existing, statusOnly: true, checkStatus });
                        continue;
                    }
                }
                if (!(date && date.value) || job.inactive.length) {
                    if (existing && !existing.provider && source && matchesArchivedSource(existing, source)) {
                        jobs.push({
                            ...job,
                            existing,
                            verifyExisting: Boolean(job.inactive.length)
                        });

                        continue;
                    }
                }

                skipped.push({
                    title,
                    reason: label('Arquivo existente preservado.', "Existing archive preserved.")
                });
            } else if (date && date.value) {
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

        for (const reference of references) {
            const fallback = fallbackReference(text, reference, reference.frames, reference.owned, schemas, wiki, dateStyle);
            const covered = new Set(reference.owned.map(frame => nativeSources.get(frame.start)));
            for (const job of fallback.jobs) {
                if (job.relabel || !covered.has(job.source.url + job.source.fragment)) jobs.push(job);
            }
            skipped.push(...fallback.skipped);
        }
        // Keep notices scoped to the source, and never add a second ambiguous notice.
        for (const job of jobs) {
            if (job.relabel || job.compact || job.mismatch) continue;
            const at = job.frame ? job.frame.end : job.appendAt;
            const ref = references.find(range => at > range.start && at <= range.end);
            const adjacent = frames.find(frame => isDeadNotice(frame) && frame.start >= at &&
                !clean(text.slice(at, frame.start)));
            const noticesInRef = ref ? ref.frames.filter(isDeadNotice) : [];
            job.hasDeadNotice = Boolean(job.inactive.length || adjacent || noticesInRef.length);
            job.canTagDead = !job.hasDeadNotice && (!job.frame ||
                !frames.some(frame => frame.start < job.frame.start && frame.end >= job.frame.end));
            if ((wiki === 'ptwiki' || wiki === 'enwiki') && job.appendAt !== undefined && adjacent && (!ref || adjacent.end <= ref.end)) {
                job.inactive = [{ start: adjacent.start, end: adjacent.end, value: '', rank: 2 }];
            }
        }
        jobs.sort((a, b) => Number(Boolean(b.relabel || b.compact)) - Number(Boolean(a.relabel || a.compact)) ||
            (a.frame ? a.frame.start : a.appendAt) - (b.frame ? b.frame.start : b.appendAt));
        return { jobs, skipped };
    }

    function deadNoticePatch(job, now = new Date()) {
        if (!job.canTagDead || knownDead(job) || (job.statusFields || []).some(field => field.value)) return [];
        const at = job.frame ? job.frame.end : job.appendAt;
        let value;
        if (job.wiki === 'ptwiki') {
            value = '{{Ligação inativa|{{subst:DATA}}}}';
        } else if (job.wiki === 'enwiki') {
            const date = englishDate(now.toISOString().slice(0, 10)).replace(/^\d+ /, '');
            value = '{{Dead link|date=' + date + '}}';
        } else {
            return [];
        }
        return [{ start: at, end: at, value: ' ' + value }];
    }

    // Portuguese CS1 reconstructs its archive URL using the literal source URL.
    // Never substitute a different scheme, query, fragment, path or replay mode.
    function matchingArchiveDate(value, iso) {
        const [year, month, day] = iso.split('-').map(Number);
        if (value === iso) return true;
        const numeric = /^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/.exec(value);
        if (numeric) return +numeric[1] === day && +numeric[3] === month && +numeric[4] === year;
        const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
            'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
        const long = /^(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})$/i.exec(value);
        return Boolean(long && +long[1] === day && months.indexOf(long[2].toLowerCase()) + 1 === month && +long[3] === year);
    }

    function utf8Bytes(value) {
        return encodeURIComponent(value).replace(/%[0-9A-F]{2}/gi, 'x').length;
    }

    function compactWayback(text, job, urlField) {
        if (job.wiki !== 'ptwiki' || !job.schema.wayb || !job.frame.native ||
            !job.archive || !job.archive.value || !job.date || !job.date.value || !urlField || !job.source) return null;
        // Stay within known, literal, comment-free parameters. Preserve any existing
        // notice for its normal verification path rather than claiming it was verified.
        if (job.inactive.length) return null;
        const fields = [job.archive, job.date].concat(job.wayb ? [job.wayb] : []);
        function segment(field) {
            const pipe = job.frame.pipes.filter(at => at < field.start).pop();
            if (pipe === undefined) return null;
            const raw = text.slice(pipe + 1, field.end);
            if (/[<>{}\[\]]/.test(raw)) return null;
            const eq = raw.indexOf('=');
            if (eq < 0 || raw.slice(0, eq).trim() !== field.rawKey || raw.slice(eq + 1).trim() !== field.value) return null;
            return { pipe, raw, end: field.end };
        }
        if (!segment(urlField) || !fields.every(segment)) return null;
        if (job.wayb && job.wayb.value) return null;
        const match = /^https?:\/\/web\.archive\.org\/web\/(\d{14})\/(https?:\/\/[^\s{}<>\[\]|]+)$/.exec(job.archive.value);
        if (!match || match[2] !== urlField.value) return null;
        let existing;
        try { existing = wayback(job.archive.value); } catch (_) { return null; }
        if (!existing || !matchingArchiveDate(job.date.value, existing.date)) return null;
        const archive = segment(job.archive);
        const spacing = /^(\s*)[^=]*?(\s*)=(\s*)/.exec(archive.raw);
        const tail = /\s*$/.exec(archive.raw)[0];
        const replacement = '|' + spacing[1] + 'wayb' + spacing[2] + '=' + spacing[3] + existing.timestamp + tail;
        const patches = [{ start: archive.pipe, end: archive.end, value: replacement }];
        for (const field of [job.date].concat(job.wayb ? [job.wayb] : [])) {
            const part = segment(field);
            // Keep the whitespace immediately before the next pipe or closing braces.
            // The preceding parameter already supplies the separator for this one.
            patches.push({ start: part.pipe, end: part.end, value: '' });
        }
        let bytesSaved;
        try {
            bytesSaved = patches.reduce((sum, patch) =>
                sum + utf8Bytes(text.slice(patch.start, patch.end)) - utf8Bytes(patch.value), 0);
        } catch (_) { return null; }
        if (bytesSaved <= 0) return null;
        return { existing, patches, bytesSaved };
    }

    function knownDead(job) {
        return job.hasDeadNotice || (job.statusFields || []).some(field =>
            /^(?:dead|unfit|usurped|yes|sim|true|1)$/i.test(field.value));
    }

    function patchesFor(text, job, snapshot, health, replaceMismatch = false) {
        if (job.mismatch && (!replaceMismatch || !job.canReplace || !snapshot ||
            !matchesArchivedSource(snapshot, job.source))) return [];
        if (!snapshot) {
            return health && health.state === 'dead' ? deadNoticePatch(job) : [];
        }
        if (job.relabel) return [job.relabel];
        if (job.compact) return job.compact.patches;
        if (job.mismatch && job.archiveStart !== undefined) {
            const href = encodeCaptureURL(snapshot.url).replace(/&/g, '&amp;');
            return job.rewriteLabel
                ? [{ start: job.archiveStart, end: job.appendAt, value: '[' + href + ' ' + archiveLinkSuffix(snapshot.date, job.wiki, job.dateStyle) }]
                : [{ start: job.archiveStart + 1, end: job.archiveUrlEnd, value: href }];
        }
        if (job.appendAt !== undefined) return [fallbackPatch(job, snapshot)].concat(job.inactive || []);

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

        const dateValue = job.wiki === 'enwiki' ? archiveDateDisplay(snapshot.date, job.dateStyle) : snapshot.date;
        if (job.mismatch) {
            const url = encodeCaptureURL(snapshot.url);
            patches.push(replaceLiteral(job.archive, /&amp;|&#0*38;|&#x0*26;/i.test(job.archive.raw)
                ? url.replace(/&/g, '&amp;') : url));
            if (job.date) patches.push(replaceLiteral(job.date, dateValue));
            else fill(null, job.schema.date[0], dateValue);
        } else if (!job.existing && job.schema.wayb) {
            fill(job.wayb, 'wayb', snapshot.timestamp);
        } else {
            if (!job.existing) {
                fill(
                    job.archive,
                    job.schema.archive[0],
                    snapshot.url
                );
            }

            if (!(job.date && job.date.value)) {
                fill(
                    job.date,
                    job.schema.date[0],
                    dateValue
                );
            }
        }

        if (!job.mismatch && job.wiki === 'enwiki' && job.statusKey === 'url-status') {
            const normalize = (fields, style, requiredDate) => {
                if (!style || fields.length !== 1 || !literalField(fields[0])) return;
                const field = fields[0];
                const iso = parseEnglishDate(field.value);
                if (!iso || (requiredDate && iso !== requiredDate)) return;
                const desired = archiveDateDisplay(iso, style);
                if (desired !== field.value) patches.push(replaceLiteral(field, desired));
            };
            if (job.date && job.date.value) normalize([job.date], job.dateStyle, snapshot.date);
            normalize(job.accessFields || [], job.dateStyle);
            normalize(job.publicationFields || [], job.publicationStyle);
        }

        if (!job.mismatch && job.statusKey && health && /^(?:live|dead)$/.test(health.state)) {
            const fields = job.statusFields || [];
            const value = job.statusKey === 'urlmorta'
                ? (health.state === 'dead' ? 'sim' : 'não') : health.state;
            if (!fields.length) fill(null, job.statusKey, value);
            else if (fields.length === 1 && fields[0].key === job.statusKey && !fields[0].value) {
                fill(fields[0], job.statusKey, value);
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

    function manualStatusInfo(citation) {
        const frame = templates(citation).find(f => f.start === 0 && f.end === citation.length);
        if (!frame) return null;
        const schema = localSchema(nameOf(citation.slice(2, frame.pipes[0] || frame.close)), 'enwiki');
        if (!schema) return null;
        const params = parameters(citation, frame);
        const urls = params.filter(p => schema.url.includes(p.key));
        const archives = params.filter(p => schema.archive.includes(p.key));
        const dates = params.filter(p => schema.date.includes(p.key));
        const fields = params.filter(p => /^(?:url-status|url status|urlstatus|dead-url|deadurl|urlmorta|ligação inativa|ligação inactiva|datali|li)$/.test(p.key));
        if (urls.length !== 1 || archives.length !== 1 || dates.length !== 1 ||
            !literalField(urls[0]) || !literalField(archives[0]) || !literalField(dates[0]) ||
            !dates[0].value || fields.length > 1) return null;
        const source = sourceURL(urls[0].value);
        let snapshot;
        try { snapshot = wayback(archives[0].value.replace(/&amp;|&#0*38;|&#x0*26;/gi, '&')); }
        catch (_) { return null; }
        if (!source || !snapshot || !sameResource(snapshot.original, source.url)) return null;
        const field = fields[0];
        if (field && (field.rawKey !== 'url-status' || !literalField(field) ||
            !/^(?:live|dead)?$/.test(field.value))) return null;
        return { frame, field, value: field ? field.value : '', original: source.url + source.fragment };
    }

    function manualStatusPatch(citation, choice) {
        const info = manualStatusInfo(citation);
        if (!info || !/^(?:live|dead)$/.test(choice) || info.value === choice) return null;
        if (info.field) return replaceLiteral(info.field, choice);
        let position = info.frame.close;
        while (position > 2 && /\s/.test(citation[position - 1])) position--;
        const line = /\n([\t ]*)\|/.exec(citation);
        const separator = line ? (citation.includes('\r\n') ? '\r\n' : '\n') + line[1] + '|' : ' |';
        return { start: position, end: position, value: separator + 'url-status=' + choice };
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

    function reviewRanges(text, job) {
        const source = job.frame || { start: job.sourceStart, end: job.appendAt };
        const parts = [{ start: source.start, end: source.end, main: true }, ...job.inactive]
            .sort((a, b) => a.start - b.start);
        const ranges = [];
        for (const part of parts) {
            const previous = ranges[ranges.length - 1];
            if (previous && !text.slice(previous.end, part.start).trim()) {
                previous.end = Math.max(previous.end, part.end);
                previous.main = previous.main || part.main;
            } else {
                ranges.push({ start: part.start, end: part.end, main: part.main });
            }
        }
        return ranges;
    }

    function reviewPositions(reviews, patches) {
        const offsets = new Set();
        for (const { ranges } of reviews) {
            for (const { start, end } of ranges) {
                offsets.add(start);
                offsets.add(end);
            }
        }
        // At a shared boundary the preceding source's appended archive is on its left.
        const ordered = patches.slice().sort((a, b) => a.end - b.end);
        const positions = new Map();
        let i = 0;
        let shift = 0;
        for (const offset of Array.from(offsets).sort((a, b) => a - b)) {
            while (i < ordered.length && ordered[i].end <= offset) {
                const patch = ordered[i++];
                shift += patch.value.length - (patch.end - patch.start);
            }
            positions.set(offset, offset + shift);
        }
        return positions;
    }

    function emptyTaskCounts() {
        return { archived: 0, tagged: 0, compacted: 0, updated: 0 };
    }

    function addTaskCounts(previous, next) {
        const counts = emptyTaskCounts();
        for (const key of Object.keys(counts)) counts[key] = previous[key] + next[key];
        return counts;
    }

    // A newly added capture and maintenance of an existing capture are different tasks.
    function summaryTask(job, snapshot, patches) {
        if (!patches.length) return null;
        if (!snapshot) return 'tagged';
        if (job.compact) return 'compacted';
        if (job.existing || job.relabel || job.statusOnly || job.mismatch) return 'updated';
        return 'archived';
    }

    function summarySnippet(counts, wiki) {
        if (typeof counts === 'number') counts = { ...emptyTaskCounts(), archived: counts };
        const pt = wiki === 'ptwiki';
        const tasks = [];
        const refs = n => n + (pt ? (n === 1 ? ' referência' : ' referências') :
            (n === 1 ? ' reference' : ' references'));
        if (counts.archived) tasks.push((pt ? 'arquivando ' : 'archiving ') + refs(counts.archived));
        if (counts.tagged) tasks.push(pt
            ? 'marcando ' + counts.tagged + (counts.tagged === 1 ? ' ligação como inativa' : ' ligações como inativas')
            : 'marking ' + counts.tagged + (counts.tagged === 1 ? ' link as dead' : ' links as dead'));
        if (pt && counts.compacted) tasks.push('convertendo ' + refs(counts.compacted) + ' para wayb');
        if (counts.updated) tasks.push((pt ? 'atualizando ' : 'updating ') + refs(counts.updated) +
            (pt ? (counts.updated === 1 ? ' já arquivada' : ' já arquivadas') :
                (counts.updated === 1 ? ' already archived' : ' already archived')));
        if (!tasks.length) return '';
        const joined = tasks.length === 1 ? tasks[0] :
            tasks.slice(0, -1).join(', ') + (pt ? ' e ' : ' and ') + tasks[tasks.length - 1];
        return joined[0].toUpperCase() + joined.slice(1) +
            (pt ? ' com o [[User:Heylenny/ArquivarReferências|script]] #ArquivarReferências' :
                ' with the [[' + (wiki === 'enwiki' ? '' : 'm:') + 'User:Heylenny/ArchiveReferences|script]] #ArchiveReferences') +
            ' (v' + VERSION;
    }

    function replaceSummarySnippet(current, previous, snippet) {
        if (previous && current.includes(previous)) {
            if (snippet) return current.replace(previous, () => snippet);
            if (current.includes('; ' + previous)) return current.replace('; ' + previous, '');
            if (current.includes(previous + '; ')) return current.replace(previous + '; ', '');
            return current.replace(previous, '').trim();
        }
        if (!snippet || current.includes(snippet)) return current;
        return (current.trim() ? current.trim() + '; ' : '') + snippet;
    }

    function editSummary(current, previous, counts, wiki = typeof mw === 'undefined' ? 'ptwiki' : mw.config.get('wgDBname')) {
        const snippet = summarySnippet(counts, wiki);
        return { value: replaceSummarySnippet(current, previous, snippet), snippet };
    }

    // Citoid reports metadata failures, not necessarily the origin's HTTP status.
    async function checkOriginal(url, signal, request = fetch, citationBase) {
        const unknown = { state: 'unknown' };
        let target;
        try { target = new URL(url); } catch (_) { return unknown; }
        // Do not probe IP literals, single-label hosts or local/private host suffixes.
        if (!/^https?:$/.test(target.protocol) || target.username || target.password ||
            !target.hostname.includes('.') || /^(?:\d+\.|\[)/.test(target.hostname) ||
            /(?:^|\.)(?:localhost|local|internal|test|invalid|onion|home|lan)\.?$/i.test(target.hostname)) return unknown;
        const controller = new AbortController();
        const abort = () => controller.abort();
        if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        if (signal) signal.addEventListener('abort', abort, { once: true });
        const timer = setTimeout(abort, 5000);
        try {
            const response = await request(url, {
                method: 'GET', mode: 'cors', redirect: 'follow',
                credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
            });
            if (response.body) response.body.cancel().catch(() => {});
            if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
            if (response.status === 404 || response.status === 410) return { state: 'dead', code: response.status };
            if (response.status === 200 && !response.redirected) return { state: 'live', code: 200 };
            return { state: 'unknown', code: response.status };
        } catch (_) {
            if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        } finally {
            clearTimeout(timer);
            if (signal) signal.removeEventListener('abort', abort);
        }
        if (!citationBase) return unknown;
        const second = new AbortController();
        const cancel = () => second.abort();
        if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        if (signal) signal.addEventListener('abort', cancel, { once: true });
        const timeout = setTimeout(cancel, 5000);
        try {
            const response = await request(citationBase + encodeURIComponent(url), {
                credentials: 'omit', referrerPolicy: 'no-referrer', signal: second.signal
            });
            if (response.body) response.body.cancel().catch(() => {});
            if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
            return { state: 'unknown', citoid: response.status };
        } catch (_) {
            if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
            return unknown;
        } finally {
            clearTimeout(timeout);
            if (signal) signal.removeEventListener('abort', cancel);
        }
    }

    function healthLabel(health) {
        if (!health) return '';
        if (health.state === 'dead') return label('URL original inativa (HTTP ', 'Original URL dead (HTTP ') + health.code + ')';
        if (health.state === 'live') return label('URL original acessível (HTTP ', 'Original URL reachable (HTTP ') + health.code + ')';
        if (health.citoid === 404) return label('Citoid 404: possível ligação inativa; confirmar manualmente.', 'Citoid 404: possible dead link; confirm manually.');
        return label('Estado da URL original indeterminado.', 'Original URL status unknown.');
    }

    async function lookup(url, signal, request = fetch, accessDate) {
        // Target midday UTC so a snapshot anywhere on the access day is preferred.
        const endpoint =
            'https://archive.org/wayback/available?url=' +
            encodeURIComponent(url) + (accessDate ? '&timestamp=' + accessDate.replace(/-/g, '') + '120000' : '');

        const controller = new AbortController();
        const abort = () => controller.abort();

        if (signal && signal.aborted) {
            abort();
        }

        if (signal) signal.addEventListener('abort', abort, {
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
            if (signal && signal.aborted) {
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
            if (signal) signal.removeEventListener('abort', abort);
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
            schemaFromTemplateData,
            loadTemplateSchemas,
            plan,
            patchesFor,
            applyPatches,
            editSummary,
            emptyTaskCounts,
            addTaskCounts,
            summaryTask,
            documentationLinks,
            shortcutPlacement,
            archiveEditParams,
            placementTargets,
            shortcutPortlets,
            parseEnglishDate,
            manualStatusInfo,
            manualStatusPatch,
            lookup,
            checkOriginal,
            deadNoticePatch,
            knownDead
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
        'jquery.textSelection',
        'user.options'
    ]).then(function () {
        let autoStartRequested =
            mw.util.getParamValue(AUTOSTART_PARAM) === '1';

        const skin = mw.config.get('skin') || mw.config.get('wgSkin');
        let placement = shortcutPlacement(mw.user.options.get(PLACEMENT_OPTION));

        const resultIcons = {
            success: '7/78/Codex_icon_check_color-success_%28v2.6%29.svg',
            warning: 'a/ac/Codex_icon_alert_color-warning_%28v2.6%29.svg',
            error: '4/46/Codex_icon_error_color-error_%28v2.6%29.svg'
        };
        let iconModules;

        let uiStylesLoaded = false;
        function ensureUiStyles() {
            if (uiStylesLoaded) return;
            uiStylesLoaded = true;
            // Use the official ResourceLoader CSS-only Codex components.
            // Native controls remain usable if a wiki does not provide the module.
            mw.loader.load('codex-styles');
            mw.util.addCSS(`
.ar-ui {
    --ar-bg: var(--background-color-base, #fff);
    --ar-fg: var(--color-base, #202122);
    --ar-subtle-bg: var(--background-color-interactive-subtle, #f8f9fa);
    --ar-border: var(--border-color-base, #a2a9b1);
    --ar-subtle-border: var(--border-color-subtle, #c8ccd1);
    --ar-muted: var(--color-subtle, #54595d);
    --ar-link: var(--color-progressive, #36c);
    --ar-gear-invert: 0;
    color: var(--ar-fg);
    background-color: var(--ar-bg);
    color-scheme: inherit;
    font-family: inherit;
    font-size: 0.875rem;
    line-height: 1.6;
    box-sizing: border-box;
}

html.skin-theme-clientpref-night .ar-ui {
    --ar-bg: #202122;
    --ar-fg: #eaecf0;
    --ar-subtle-bg: #27292d;
    --ar-border: #72777d;
    --ar-subtle-border: #54595d;
    --ar-muted: #a2a9b1;
    --ar-link: #88a3e8;
    --ar-gear-invert: 1;
    color-scheme: dark;
}
@media (prefers-color-scheme: dark) {
    html.skin-theme-clientpref-os .ar-ui {
        --ar-bg: #202122;
        --ar-fg: #eaecf0;
        --ar-subtle-bg: #27292d;
        --ar-border: #72777d;
        --ar-subtle-border: #54595d;
        --ar-muted: #a2a9b1;
        --ar-link: #88a3e8;
        --ar-gear-invert: 1;
        color-scheme: dark;
    }
}
.ar-fallback-actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0; }
#t-arquivar-referencias.ar-has-options {
    display: flex; align-items: baseline; flex-wrap: wrap; column-gap: .3em;
}
#t-arquivar-referencias.ar-has-options .ar-shortcut-main,
#t-arquivar-referencias.ar-has-options .ar-shortcut-options {
    display: inline-flex; width: auto; min-width: 0;
}
#t-arquivar-referencias.ar-has-options .ar-shortcut-main { padding-inline-end: 0; }
#t-arquivar-referencias.ar-has-options .ar-shortcut-options { padding-inline-start: 0; }
.ar-ui [hidden] { display: none !important; }
#lenny-wayback-panel {
    border: 1px solid var(--ar-border);
    border-radius: 2px;
    margin: 8px 0 12px;
    padding: 0;
}
.ar-header {
    display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
    padding: 12px 16px;
    background-color: var(--ar-subtle-bg);
    border-bottom: 1px solid var(--ar-subtle-border);
}
.ar-brand {
    display: inline-flex; justify-content: center; align-items: center;
    flex: 0 0 36px; width: 36px; height: 36px;
    background: #111; color: #ff4747; border-radius: 2px;
    font: bold 20px Georgia, serif; letter-spacing: -1px;
}
.ar-brand img { display: block; width: 36px; height: 36px; object-fit: contain; border-radius: 2px; }
.ar-title-group { flex: 1 1 150px; min-width: 0; }
.ar-ui .ar-title { display: block; font-weight: bold; font-size: 1rem; overflow-wrap: anywhere; }
.ar-ui .ar-version { display: inline-block; font-size: .8125rem; }
.ar-ui a { color: var(--ar-link); }
.ar-ui a:visited { color: var(--color-visited, #795cb2); }
.ar-ui a:hover { text-decoration: underline; }
.ar-ui a:focus-visible, .ar-ui summary:focus-visible { outline: 2px solid var(--border-color-progressive, #36c); outline-offset: 2px; }
.ar-body { padding: 12px 16px; }
.ar-actions, .ar-dialog-actions {
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
}
.ar-header-controls {
    display: flex; align-items: center; justify-content: flex-end;
    flex-wrap: wrap; gap: 12px; margin-inline-start: auto; min-width: 0; max-width: 100%;
}
.ar-header-controls .ar-actions { justify-content: flex-end; min-width: 0; }
.ar-header-controls .ar-actions:has(> :not([hidden])) { flex: 0 1 auto; }
.ar-header-controls .ar-actions:not(:has(> :not([hidden]))) { display: none; }
.ar-header-controls .ar-settings { flex: 0 0 auto; }
.ar-ui .cdx-button { font-family: inherit; }
.ar-ui .ar-icon { width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; flex: 0 0 20px; font-weight: bold; }
.ar-ui .ar-icon .oo-ui-iconElement-icon { width: 20px; height: 20px; min-width: 20px; min-height: 20px; }
.ar-ui .ar-icon-settings { color: var(--ar-fg); }
.ar-ui .ar-icon-settings .oo-ui-iconElement-icon { filter: brightness(0) invert(var(--ar-gear-invert)); }
.ar-ui .ar-icon img { display: block; width: 20px; height: 20px; object-fit: contain; }
.ar-ui .ar-settings { margin-inline-start: auto; }
.ar-status { display: block; margin: 0 0 8px; overflow-wrap: anywhere; }
.ar-progress {
    display: block; width: 100%; height: 8px; margin: 8px 0 12px;
    appearance: none; -webkit-appearance: none; border: 0; border-radius: 2px;
    background: var(--background-color-interactive, #eaecf0);
    accent-color: var(--background-color-progressive, #36c);
}
.ar-progress::-webkit-progress-bar { background: var(--background-color-interactive, #eaecf0); border-radius: 2px; }
.ar-progress::-webkit-progress-value { background: var(--background-color-progressive, #36c); border-radius: 2px; }
.ar-progress::-moz-progress-bar { background: var(--background-color-progressive, #36c); border-radius: 2px; }
.ar-results { margin-top: 12px; border-top: 1px solid var(--ar-subtle-border); padding-top: 8px; }
.ar-ui summary { cursor: pointer; color: var(--ar-link); font-weight: 600; overflow-wrap: anywhere; }
.ar-ui .ar-result-list {
    list-style: none; margin: 8px 0 0; padding: 0;
    max-height: 22rem; overflow: auto; overscroll-behavior: contain;
    border: 1px solid var(--ar-subtle-border);
    border-radius: 2px;
}
.ar-ui .ar-result {
    position: relative; margin: 0; padding: 10px 12px 10px 40px;
    padding-inline-start: 40px; padding-inline-end: 12px;
    overflow-wrap: anywhere; border-bottom: 1px solid var(--ar-subtle-border);
}
.ar-ui .ar-result:last-child { border-bottom: 0; }
.ar-ui .ar-result > .ar-icon { position: absolute; inset-inline-start: 12px; top: 12px; }
.ar-ui .ar-result[data-kind="success"] > .ar-icon { color: var(--color-success, #14866d); }
.ar-ui .ar-result[data-kind="warning"] > .ar-icon { color: var(--color-warning, #ac6600); }
.ar-ui .ar-result[data-kind="error"] > .ar-icon { color: var(--color-error, #d73333); }
.ar-ui .ar-result[data-kind="neutral"] { padding-inline-start: 12px; }
.ar-ui .archive-references-review, .ar-ui .archive-references-manual-status, .ar-ui .archive-references-replacement {
    display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 8px;
}
.ar-ui .archive-references-review > details { flex: 1 1 12rem; min-width: 0; }
.ar-ui .archive-references-review pre {
    white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; margin: 4px 0 8px; padding: 8px;
    background: var(--ar-subtle-bg);
    color: var(--ar-fg);
    border: 1px solid var(--ar-subtle-border);
}
#archivereferences-placement-dialog {
    width: 28rem; max-width: calc(100% - 2rem); max-height: calc(100% - 2rem);
    overflow: auto; padding: 0;
    background: var(--ar-bg);
    color: var(--ar-fg);
    border: 1px solid var(--ar-border); border-radius: 2px;
    box-shadow: 0 8px 24px rgba(0,0,0,.22);
}
#archivereferences-placement-dialog::backdrop { background: rgba(0,0,0,.45); }
#ar-settings-overlay {
    position: fixed; inset: 0; z-index: 100000;
    display: flex; align-items: center; justify-content: center;
    box-sizing: border-box; padding: 16px;
    background: rgba(255,255,255,.45);
}
#ar-settings-overlay #archivereferences-placement-dialog {
    position: static; margin: 0; max-width: 100%; max-height: 100%;
}
#ar-settings-overlay #archivereferences-placement-dialog:not([open]) { display: none; }
.ar-ui .ar-dialog-title {
    font: inherit; font-weight: bold; font-size: 1rem; margin: 0;
    padding: 0; border: 0; flex: 1; color: var(--ar-fg);
}
.ar-ui .ar-dialog-body { padding: 16px; color: var(--ar-fg); background-color: var(--ar-bg); }
.ar-ui .ar-dialog-actions { background-color: var(--ar-bg); }
.ar-ui .ar-dialog-body .cdx-label__label { color: var(--ar-fg); }
.ar-ui .ar-dialog-body fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.ar-ui .ar-dialog-body legend { font-weight: bold; padding: 0; margin-bottom: 8px; }
.ar-ui .ar-dialog-body .cdx-radio { margin-bottom: 8px; }
.ar-ui .ar-dialog-body .cdx-radio__wrapper { cursor: pointer; }
.ar-ui .ar-dialog-note { font-size: .875em; color: var(--ar-muted); }
.ar-ui .ar-dialog-feedback:empty { display: none; }
.ar-ui .ar-dialog-actions {
    justify-content: flex-end; padding: 12px 16px;
    border-top: 1px solid var(--ar-subtle-border);
}
@media (max-width: 480px) {
    .ar-header, .ar-body, .ar-dialog-actions { padding: 10px; }
    .ar-title-group { flex-basis: 120px; }
    .ar-panel-header .ar-header-controls { justify-content: flex-end; }
    .ar-header-controls .ar-actions { flex: 1 1 auto; }
    .ar-header-controls .ar-actions .cdx-button { white-space: normal; max-width: 100%; }
}
`);
        }

        function uiIcon(name) {
            const icon = document.createElement('span');
            icon.className = 'ar-icon ar-icon-' + name;
            icon.setAttribute('aria-hidden', 'true');
            const fallback = { settings: '⚙︎', success: '✓', warning: '!', error: '×' };
            icon.textContent = fallback[name];

            if (name !== 'settings') {
                const image = document.createElement('img');
                image.alt = '';
                image.width = 20;
                image.height = 20;
                image.addEventListener('load', () => icon.replaceChildren(image), { once: true });
                image.src = 'https://upload.wikimedia.org/wikipedia/commons/' + resultIcons[name];
                return icon;
            }

            if (!iconModules) {
                iconModules = mw.loader.using(['oojs-ui-core', 'oojs-ui.styles.icons-interactions']);
            }
            iconModules.then(() => {
                const widget = new OO.ui.IconWidget({ icon: 'settings' });
                icon.replaceChildren(widget.$element[0]);
            }).catch(() => {});
            return icon;
        }

        function uiButton(text, classes = '', type = 'button') {
            const button = document.createElement('button');
            button.type = type;
            button.className = ('cdx-button ' + classes).trim();
            button.textContent = text;
            return button;
        }

        function brandMark() {
            const mark = document.createElement('span');
            mark.className = 'ar-brand';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = 'AR';
            const image = document.createElement('img');
            image.src = 'https://upload.wikimedia.org/wikipedia/commons/1/17/ArchiveReferences_logo_%28AR%29.svg';
            image.alt = '';
            image.width = 36;
            image.height = 36;
            image.addEventListener('load', () => mark.replaceChildren(image), { once: true });
            return mark;
        }

        function newTabLink(url, text, className) {
            const link = document.createElement('a');
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = className;
            link.textContent = text;
            link.title = label('Abre numa nova guia', 'Opens in a new tab');
            return link;
        }

        function panelHeader(actions) {
            const header = document.createElement('div');
            header.className = 'ar-header ar-panel-header';
            const wiki = mw.config.get('wgDBname');
            const links = documentationLinks(wiki);
            const title = document.createElement('div');
            title.className = 'ar-title-group';
            title.append(newTabLink(links.guide, wiki === 'ptwiki' ? 'ArquivarReferências' : 'ArchiveReferences', 'ar-title'),
                newTabLink(links.changelog, 'v' + VERSION, 'ar-version'));
            const settings = uiButton('', 'cdx-button--icon-only cdx-button--weight-quiet ar-settings');
            settings.title = label('Configurações', 'Settings');
            settings.setAttribute('aria-label', settings.title);
            settings.append(uiIcon('settings'));
            settings.addEventListener('click', openPlacementSettings);
            const controls = document.createElement('div');
            controls.className = 'ar-header-controls';
            controls.append(actions, settings);
            header.append(brandMark(), title, controls);
            return header;
        }

        function shortcutLabel() {
            return mw.config.get('wgDBname') === 'ptwiki' ? 'Arquivar referências' : 'Archive references';
        }

        function optionsLabel() {
            return mw.config.get('wgDBname') === 'ptwiki' ? '(opções)' : '(options)';
        }

        function decorateMobileShortcut(entry, iconName, accessibleName) {
            if (skin !== 'minerva' || !entry) return;
            const link = entry.querySelector('a');
            if (!link) return;
            link.setAttribute('aria-label', accessibleName);
            const applyIcon = () => {
                const icon = link.querySelector('.minerva-icon, .mw-ui-icon');
                if (!icon) return false;
                icon.classList.add('minerva-icon--' + iconName);
                icon.setAttribute('aria-hidden', 'true');
                return true;
            };
            if (applyIcon()) return;
            if (entry.parentElement?.classList.contains('minerva__tab-container')) return;
            const observer = new MutationObserver(() => {
                if (applyIcon()) observer.disconnect();
            });
            observer.observe(link, { childList: true, subtree: true });
            mw.loader.using('skins.minerva.scripts').then(() => {
                if (applyIcon()) observer.disconnect();
            }).catch(() => {});
            setTimeout(() => observer.disconnect(), 10000);
        }

        function addArchiveTab() {
            if (
                mw.config.get('wgAction') !== 'view' ||
                mw.config.get('wgPageContentModel') !== 'wikitext' ||
                !(mw.config.get('wgArticleId') > 0) ||
                mw.config.get('wgNamespaceNumber') < 0 ||
                mw.config.get('wgIsProbablyEditable') === false
            ) return;

            const portlets = shortcutPortlets(skin, placement, id => Boolean(document.getElementById(id)));
            const ids = ['ca-arquivar-referencias', 't-arquivar-referencias'];
            const mobileView = Boolean(mw.config.get('wgMFMode')) ||
                document.body.classList.contains('mw-mobile-mode') ||
                document.documentElement.classList.contains('mw-mobile-mode');
            const url = mw.util.getUrl(mw.config.get('wgPageName'), archiveEditParams(skin, mobileView));
            const desiredIds = new Set();
            for (const portletId of portlets) {
                const id = portletId === placementTargets(id => Boolean(document.getElementById(id))).tabs ? ids[0] : ids[1];
                desiredIds.add(id);
                const portlet = document.getElementById(portletId);
                const old = document.getElementById(id);
                if (old && portlet.contains(old)) continue;
                if (old) old.remove();
                const historyTab = document.getElementById('ca-history');
                const nextNode = historyTab && portlet.contains(historyTab) ? historyTab : undefined;
                const entry = mw.util.addPortletLink(portletId, url,
                    shortcutLabel(), id,
                    label('Abrir o código-fonte e buscar capturas no Wayback', 'Open the source editor and search Wayback for captures'),
                    null, nextNode);
                if (!entry) desiredIds.delete(id);
                else decorateMobileShortcut(entry, 'link', shortcutLabel());
            }
            for (const id of ids) {
                const old = document.getElementById(id);
                if (old && !desiredIds.has(id)) old.remove();
            }
            const fallback = document.getElementById('ar-fallback-archive');
            if (!desiredIds.size) {
                if (!fallback) {
                    const link = document.createElement('a');
                    link.id = 'ar-fallback-archive';
                    link.href = url;
                    link.textContent = shortcutLabel();
                    fallbackActions()?.append(link);
                }
            } else if (fallback) fallback.remove();
        }

        function fallbackActions() {
            let row = document.getElementById('ar-fallback-actions');
            if (row) return row;
            const host = document.querySelector('#mw-content-text, #bodyContent, main, #content');
            if (!host) return null;
            ensureUiStyles();
            row = document.createElement('div');
            row.id = 'ar-fallback-actions';
            row.className = 'ar-fallback-actions';
            host.prepend(row);
            return row;
        }

        function addPlacementSettings() {
            const previous = document.getElementById('t-archivereferences-settings');
            if (previous) previous.remove();
            if (!mw.config.get('wgUserName')) return;

            const targets = placementTargets(id => Boolean(document.getElementById(id)));
            const target = skin === 'minerva'
                ? (document.getElementById('p-tb') ? 'p-tb' :
                    document.querySelector('.page-actions-overflow-list[id]')?.id)
                : targets.tools || targets.tabs;
            const toolsShortcut = document.getElementById('t-arquivar-referencias');
            const primary = toolsShortcut && toolsShortcut.querySelector('a');
            const tooltip = mw.config.get('wgDBname') === 'ptwiki' ?
                'Configurações do ArquivarReferências' : 'ArchiveReferences settings';
            const open = event => {
                event.preventDefault();
                openPlacementSettings();
            };

            if (target && primary &&
                document.getElementById(target)?.contains(toolsShortcut)) {
                ensureUiStyles();
                const options = document.createElement('a');
                options.id = 't-archivereferences-settings';
                options.href = '#';
                options.textContent = optionsLabel();
                options.title = tooltip;
                options.setAttribute('aria-label', tooltip);
                options.className = 'ar-shortcut-options';
                options.addEventListener('click', open);
                toolsShortcut.classList.add('ar-has-options');
                primary.classList.add('ar-shortcut-main');
                primary.after(options);
                return;
            }

            const title = shortcutLabel() + ' ' + optionsLabel();
            let entry = target && mw.util.addPortletLink(target, '#', title,
                't-archivereferences-settings', tooltip);
            if (!entry) {
                const row = fallbackActions();
                if (!row) return;
                entry = document.createElement('a');
                entry.id = 't-archivereferences-settings';
                entry.href = '#';
                entry.textContent = title;
                entry.title = tooltip;
                row.append(entry);
            }
            if (skin !== 'minerva' || target) {
                decorateMobileShortcut(entry, 'settings', tooltip);
            }
            entry.addEventListener('click', open);
        }

        function showSettingsDialog(dialog) {
            const rootFilter = getComputedStyle(document.documentElement).filter;
            const bodyFilter = getComputedStyle(document.body).filter;
            const hasInversion = value => /invert\(\s*(?:1(?:\.0+)?|100%)\s*\)/i.test(value);
            if (!hasInversion(rootFilter) && !hasInversion(bodyFilter)) {
                const host = document.querySelector('.mw-body, #content') || document.body;
                const container = host.closest('form') ? document.body : host;
                container.append(dialog);
                dialog.showModal();
                return;
            }

            const opener = document.activeElement;
            const overlay = document.createElement('div');
            overlay.id = 'ar-settings-overlay';
            const siblings = Array.from(document.body.children).filter(element => !element.inert);
            overlay.append(dialog);
            document.body.append(overlay);
            dialog.setAttribute('aria-modal', 'true');
            dialog.show();
            siblings.forEach(element => { element.inert = true; });

            dialog.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    const cancel = new Event('cancel', { cancelable: true });
                    if (dialog.dispatchEvent(cancel)) dialog.close();
                    return;
                }
                if (event.key !== 'Tab') return;
                const controls = Array.from(dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]'))
                    .filter(element => !element.matches(':disabled') && element.tabIndex >= 0 &&
                        element.getClientRects().length &&
                        (element.type !== 'radio' || element.checked));
                if (!controls.length) {
                    event.preventDefault();
                    return;
                }
                const first = controls[0];
                const last = controls[controls.length - 1];
                const active = document.activeElement;
                if (event.shiftKey && (active === first || !controls.includes(active))) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && (active === last || !controls.includes(active))) {
                    event.preventDefault();
                    first.focus();
                }
            });
            dialog.addEventListener('close', () => {
                siblings.forEach(element => { element.inert = false; });
                overlay.remove();
                if (opener && opener.isConnected) opener.focus();
            }, { once: true });
            const selected = dialog.querySelector('input:checked') || dialog.querySelector('button');
            if (selected) selected.focus();
        }

        function openPlacementSettings() {
            const existing = document.getElementById('archivereferences-placement-dialog');
            if (existing) return;
            ensureUiStyles();
            const dialog = document.createElement('dialog');
            dialog.id = 'archivereferences-placement-dialog';
            dialog.className = 'ar-ui';
            const title = document.createElement('h2');
            title.id = 'archivereferences-placement-title';
            title.className = 'ar-dialog-title';
            const links = documentationLinks(mw.config.get('wgDBname'));
            title.append(
                label('Configurações do ', ''),
                newTabLink(links.guide, label('ArquivarReferências', 'ArchiveReferences'), 'ar-dialog-guide'),
                label('', ' settings')
            );
            dialog.setAttribute('aria-labelledby', title.id);
            const header = document.createElement('div');
            header.className = 'ar-header';
            header.append(brandMark(), title);
            const form = document.createElement('form');
            const body = document.createElement('div');
            body.className = 'ar-dialog-body';
            const fieldset = document.createElement('fieldset');
            const legend = document.createElement('legend');
            legend.textContent = label('Localização do atalho', 'Shortcut location');
            fieldset.append(legend);
            for (const [value, name] of [
                ['tabs', label('Barra de abas (padrão)', 'Page action tabs (default)')],
                ['tools', label('Menu Ferramentas', 'Tools menu')],
                ['both', label('Menu Ferramentas e barra de abas', 'Tools menu and page action tabs')]
            ]) {
                const option = document.createElement('div');
                option.className = 'cdx-radio';
                const wrapper = document.createElement('div');
                wrapper.className = 'cdx-radio__wrapper';
                const input = document.createElement('input');
                input.type = 'radio';
                input.name = 'placement';
                input.id = 'ar-placement-' + value;
                input.className = 'cdx-radio__input';
                input.value = value;
                input.checked = placement === value;
                const icon = document.createElement('span');
                icon.className = 'cdx-radio__icon';
                icon.setAttribute('aria-hidden', 'true');
                const labelBox = document.createElement('div');
                labelBox.className = 'cdx-radio__label cdx-label';
                const optionLabel = document.createElement('label');
                optionLabel.className = 'cdx-label__label';
                optionLabel.htmlFor = input.id;
                optionLabel.textContent = name;
                labelBox.append(optionLabel);
                wrapper.append(input, icon, labelBox);
                option.append(wrapper);
                fieldset.append(option);
            }
            const note = document.createElement('p');
            note.textContent = label('A preferência é guardada na sua conta nesta wiki.',
                'The preference is saved to your account on this wiki.');
            note.className = 'ar-dialog-note';
            const feedback = document.createElement('p');
            feedback.className = 'ar-dialog-feedback';
            feedback.setAttribute('role', 'status');
            const buttons = document.createElement('div');
            buttons.className = 'ar-dialog-actions';
            const cancel = uiButton(label('Cancelar', 'Cancel'));
            const save = uiButton(label('Guardar preferências', 'Save preferences'),
                'cdx-button--action-progressive cdx-button--weight-primary', 'submit');
            let saving = false;
            cancel.addEventListener('click', () => { if (!saving) dialog.close(); });
            dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
            dialog.addEventListener('close', () => dialog.remove());
            form.addEventListener('submit', async event => {
                event.preventDefault();
                if (saving) return;
                const selected = form.querySelector('input[name="placement"]:checked');
                if (!selected) return;
                const next = shortcutPlacement(selected.value);
                saving = true;
                fieldset.disabled = save.disabled = cancel.disabled = true;
                feedback.textContent = label('A guardar…', 'Saving…');
                try {
                    await mw.loader.using('mediawiki.api');
                    const result = await new mw.Api().postWithToken('csrf', {
                        action: 'options', optionname: PLACEMENT_OPTION,
                        optionvalue: next, assert: 'user', formatversion: 2
                    });
                    if (!result || result.options !== 'success' || result.warnings) {
                        throw new Error('Preference not confirmed');
                    }
                    placement = next;
                    mw.user.options.set(PLACEMENT_OPTION, next);
                    addArchiveTab();
                    addPlacementSettings();
                    dialog.close();
                } catch (_) {
                    feedback.textContent = label('Não foi possível guardar a preferência. Tente novamente.',
                        'Could not save the preference. Please try again.');
                } finally {
                    saving = false;
                    fieldset.disabled = save.disabled = cancel.disabled = false;
                }
            });
            if (mw.config.get('wgUserName')) {
                const targets = placementTargets(id => Boolean(document.getElementById(id)));
                if (!targets.tabs || !targets.tools) {
                    note.textContent += ' ' + label(
                        'Quando o tema não possui um dos locais, o atalho aparece no local disponível.',
                        'If the skin lacks one of the locations, the shortcut appears in the available location.');
                }
                body.append(fieldset, note, feedback);
                buttons.append(cancel, save);
            } else {
                note.textContent = label('Inicie sessão para guardar as preferências.',
                    'Log in to save preferences.');
                body.append(note);
                cancel.textContent = label('Fechar', 'Close');
                buttons.append(cancel);
            }
            form.append(body, buttons);
            dialog.append(header, form);
            showSettingsDialog(dialog);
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

            ensureUiStyles();
            const panel = document.createElement('div');
            panel.id = 'lenny-wayback-panel';
            panel.className = 'ar-ui';

            const body = document.createElement('div');
            body.className = 'ar-body';
            const actions = document.createElement('div');
            actions.className = 'ar-actions';
            const start = uiButton(label('Arquivar referências', 'Archive references'),
                'cdx-button--action-progressive cdx-button--weight-primary');
            const cancel = uiButton(label('Cancelar', 'Cancel'));
            cancel.hidden = true;
            const undo = uiButton(label('Desfazer arquivamento', 'Undo archiving'));
            undo.hidden = true;
            actions.append(start, cancel, undo);

            const status = document.createElement('div');
            status.className = 'ar-status';
            status.setAttribute('role', 'status');
            const progress = document.createElement('progress');
            progress.className = 'ar-progress';
            progress.setAttribute('aria-label', label('Progresso da consulta', 'Search progress'));
            progress.hidden = true;

            status.textContent =
                label('Busca a captura mais próxima da data de acesso. Sem uma data reconhecida, busca a mais recente.',
                    'Finds the capture closest to the access date. Without a recognized date, it looks for the latest capture.');

            const details = document.createElement('details');

            details.hidden = true;
            details.className = 'ar-results';

            const summary = document.createElement('summary');

            summary.textContent =
                label('Ver resultados e abrir capturas', "View results and open captures");

            const list = document.createElement('ul');
            list.className = 'ar-result-list';

            details.append(summary, list);
            body.append(status, progress, details);
            panel.append(panelHeader(actions), body);

            const editor =
                textbox.closest('.wikiEditor-ui') ||
                textbox;

            editor.parentNode.insertBefore(panel, editor);

            const openedByShortcut = autoStartRequested;
            let running = false;
            let controller;
            let last = null;
            let taskCounts = emptyTaskCounts();
            let automaticSummary = '';

            let dialogSnippet = '';

            mw.hook('ve.preSaveProcess').add(function (process, target) {
                if (!panel.isConnected) return;
                const snippet = summarySnippet(taskCounts, mw.config.get('wgDBname'));
                if (snippet === dialogSnippet) return;
                const current = target.editSummaryValue ?? target.initialEditSummary ?? '';
                target.editSummaryValue = replaceSummarySnippet(current, dialogSnippet, snippet);
                dialogSnippet = snippet;
            });

            function commitDraft(before, after, runCounts) {
                const summaryField =
                    document.getElementById('wpSummary');

                const summaryBefore =
                    summaryField && summaryField.value;

                const countBefore = taskCounts;
                const automaticBefore = automaticSummary;

                write(after);

                taskCounts = addTaskCounts(taskCounts, runCounts);

                let summaryAfter;

                if (summaryField) {
                    const updated = editSummary(
                        summaryField.value,
                        automaticSummary,
                        taskCounts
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

            function report(title, message, url, linkText, kind = 'neutral') {
                const item = document.createElement('li');
                item.className = 'ar-result';
                item.dataset.kind = kind;
                if (kind !== 'neutral') item.append(uiIcon(kind));
                const heading = document.createElement('strong');
                heading.textContent = title;
                item.append(heading, document.createTextNode(' — ' + message));

                if (url) {
                    const link = document.createElement('a');

                    link.href = url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    link.textContent = linkText || label(' Abrir captura', " Open capture");

                    item.append(link);
                }

                list.append(item);
                details.hidden = false;
                return item;
            }

            function addReview(item, passages, appliedText) {
                const target = passages.find(part => part.main);
                const start = target.start;
                const afterText = target.after;
                const controls = document.createElement('div');
                controls.className = 'archive-references-review';
                const jump = uiButton(label('Ir para a referência', 'Go to reference'));
                jump.addEventListener('click', () => {
                    const current = read();
                    let at = start;
                    if (current !== appliedText) {
                        // After manual edits, only relocate a passage unique in both versions.
                        at = current.indexOf(afterText);
                        if (at < 0 || current.indexOf(afterText, at + 1) !== -1 ||
                            appliedText.indexOf(afterText) !== start || appliedText.indexOf(afterText, start + 1) !== -1) {
                            status.textContent = label(
                                'O rascunho mudou e não foi possível localizar esta referência com segurança. Consulte «Ver alteração».',
                                'The draft changed and this reference could not be located reliably. Open “View change”.'
                            );
                            return;
                        }
                    }
                    if (textbox.getClientRects().length) textbox.focus();
                    $box.textSelection('setSelection', { start: at, end: at + afterText.length });
                    if (document.activeElement === textbox) {
                        // Measure on a copy. The classic textSelection scroll helper rewrites
                        // the textarea value, which can clear the editor's native undo history.
                        const mirror = textbox.cloneNode(false);
                        mirror.removeAttribute('id');
                        mirror.removeAttribute('name');
                        mirror.setAttribute('aria-hidden', 'true');
                        mirror.tabIndex = -1;
                        const style = getComputedStyle(textbox);
                        mirror.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;' +
                            'pointer-events:none;box-sizing:border-box;border:0;overflow:hidden;min-height:0;height:0;';
                        mirror.style.width = textbox.clientWidth + 'px';
                        for (const property of ['font', 'lineHeight', 'letterSpacing', 'padding',
                            'tabSize', 'whiteSpace', 'overflowWrap', 'wordBreak']) {
                            mirror.style[property] = style[property];
                        }
                        mirror.value = current.slice(0, at) + '\u200b';
                        textbox.parentNode.appendChild(mirror);
                        const lineBottom = mirror.scrollHeight - parseFloat(style.paddingBottom || 0);
                        mirror.remove();
                        textbox.scrollTop = Math.max(0, lineBottom - textbox.clientHeight / 2);
                    } else {
                        $box.textSelection('scrollToCaretPosition');
                    }
                });

                const preview = document.createElement('details');
                const toggle = document.createElement('summary');
                toggle.textContent = label('Ver alteração', 'View change');
                preview.append(toggle);
                for (const [heading, field] of [
                    [label('Antes', 'Before'), 'before'],
                    [label('Depois', 'After'), 'after']
                ]) {
                    const caption = document.createElement('strong');
                    caption.textContent = heading;
                    preview.append(caption);
                    for (const part of passages) {
                        if (!part[field]) continue;
                        const snippet = document.createElement('pre');
                        snippet.textContent = part[field];
                        preview.append(snippet);
                    }
                }
                controls.append(jump, preview);
                item.append(controls);
            }

            function applyManualChange(row, session, replacement) {
                if (running || !row.item.isConnected || read() !== session.draft ||
                    session.draft.slice(row.start, row.end) !== row.citation ||
                    (session.committed && (!last || last.after !== session.draft))) {
                    start.hidden = false;
                    status.textContent = label('O rascunho mudou. Execute a busca novamente.',
                        'The draft changed. Run the search again.');
                    return false;
                }

                const before = session.draft;
                const after = before.slice(0, row.start) + replacement + before.slice(row.end);
                const previous = session.committed && last;
                const previousSnippet = automaticSummary;
                const extra = emptyTaskCounts();
                if (!row.counted) extra.updated = 1;
                commitDraft(before, after, extra);
                if (previous) {
                    // Keep the whole run undoable, including any edits to the user's summary.
                    last.summaryBefore = last.summaryBefore === previous.summaryAfter ? previous.summaryBefore :
                        replaceSummarySnippet(last.summaryBefore || '', previousSnippet, previous.automaticBefore);
                    last.before = previous.before;
                    last.countBefore = previous.countBefore;
                    last.automaticBefore = previous.automaticBefore;
                }
                session.committed = true;
                row.counted = true;
                const delta = replacement.length - row.citation.length;
                for (const other of session.rows) {
                    if (other !== row && other.start >= row.end) {
                        other.start += delta;
                        other.end += delta;
                    }
                }
                row.citation = replacement;
                row.end += delta;
                session.draft = after;
                const old = row.item.querySelector('.archive-references-review');
                if (old) old.remove();
                addReview(row.item, [{ main: true, start: row.start, before: row.baseline, after: replacement }], after);
                undo.hidden = false;
                return true;
            }

            function addReplacement(row, session) {
                const controls = document.createElement('div');
                controls.className = 'archive-references-replacement';
                const button = uiButton(label('Substituir captura', 'Replace capture'), 'cdx-button--action-progressive');
                button.addEventListener('click', () => {
                    if (button.disabled || !applyManualChange(row, session, row.replacement)) return;
                    button.disabled = true;
                    button.textContent = label('Captura substituída', 'Capture replaced');
                    status.textContent = label('Captura substituída no rascunho.', 'Capture replaced in the draft.');
                });
                controls.append(button);
                row.item.append(controls);
            }

            function addManualStatus(row, info, session) {
                const controls = document.createElement('div');
                controls.className = 'archive-references-manual-status';
                const original = document.createElement('a');
                original.href = info.original;
                original.target = '_blank';
                original.rel = 'noopener noreferrer';
                original.textContent = label('Abrir original', 'Open original');
                const select = document.createElement('select');
                select.className = 'cdx-select';
                select.setAttribute('aria-label', label('Estado da ligação original', 'Original URL status'));
                for (const [value, title] of [
                    ['', label('Não verificado (padrão: inativa)', 'Unverified (default: dead)')],
                    ['live', label('Ativa (live)', 'Live')],
                    ['dead', label('Inativa (dead)', 'Dead')]
                ]) {
                    const option = document.createElement('option');
                    option.value = value;
                    option.textContent = title;
                    if (!value) option.disabled = true;
                    select.append(option);
                }
                select.value = info.value;
                let selected = info.value;
                const feedback = document.createElement('span');
                select.addEventListener('change', () => {
                    const choice = select.value;
                    const patch = manualStatusPatch(row.citation, choice);
                    if (!patch || !applyManualChange(row, session, applyPatches(row.citation, [patch]))) {
                        select.value = selected;
                        return;
                    }
                    selected = choice;
                    feedback.textContent = ' |url-status=' + choice;
                });
                controls.append(original, ' — ', select, feedback);
                row.item.append(controls);
            }

            cancel.addEventListener('click', () => {
                if (controller) controller.abort();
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

                if (summaryField && (
                    summaryField.value === last.summaryAfter ||
                    (automaticSummary && summaryField.value.includes(automaticSummary))
                )) {
                    summaryField.value = summaryField.value === last.summaryAfter
                        ? last.summaryBefore
                        : replaceSummarySnippet(summaryField.value, automaticSummary, last.automaticBefore);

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

                taskCounts = last.countBefore;
                automaticSummary = last.automaticBefore;

                last = null;
                undo.hidden = true;
                start.hidden = false;
                progress.hidden = true;
                list.querySelectorAll('.archive-references-review, .archive-references-manual-status, .archive-references-replacement').forEach(controls => controls.remove());

                status.textContent =
                    label('Arquivamento desfeito no editor.', "Archiving undone in the editor.");
            });

            start.addEventListener('click', async function () {
                if (running) {
                    return;
                }

                running = true;
                const startHadFocus = document.activeElement === start;
                start.disabled = true;
                start.hidden = true;
                cancel.hidden = false;
                if (startHadFocus) cancel.focus();
                undo.hidden = true;
                progress.hidden = false;
                progress.removeAttribute('value');
                status.textContent = label('A preparar a consulta…', 'Preparing the search…');

                controller = new AbortController();

                list.replaceChildren();
                details.hidden = true;
                details.open = true;

                const before = read();
                const changes = [];
                const reviews = [];
                const manualRows = [];
                const mismatches = new Map();
                const cache = new Map();
                const healthCache = new Map();

                const runCounts = emptyTaskCounts();
                let changed = 0;
                let missing = 0;
                let tagged = 0;
                let compacted = 0;
                let savedBytes = 0;
                let errors = 0;
                let consecutiveErrors = 0;
                let done = 0;
                let stopped = false;
                let completed = false;

                try {
                    const wiki = mw.config.get('wgDBname');
                    const scan = scanCitations(before, wiki);
                    let schemas = new Map();
                    if (scan.names.size) {
                        status.textContent = label('Consultando os parâmetros locais…', 'Checking local citation parameters…');
                        try {
                            await mw.loader.using('mediawiki.api');
                            schemas = await loadTemplateSchemas(scan.names, new mw.Api(), controller.signal);
                        } catch (_) {
                            // As referências também podem receber links externos em wikitexto.
                        }
                    }
                    const { jobs, skipped } = plan(before, schemas, wiki, scan);
                    progress.max = Math.max(1, jobs.length);
                    progress.value = 0;
                    progress.hidden = jobs.length === 0;

                    skipped.forEach(row => {
                        report(row.title, row.reason);
                    });
                    for (const job of jobs) {
                        if (!job.mismatch) continue;
                        const item = report(job.title,
                            label('A referência cita ', 'The citation points to ') + job.source.url +
                            label('. A captura existente aponta para ', '. The existing capture points to ') + job.mismatch.original + '. ',
                            job.mismatch.url, label('Abrir captura existente', 'Open existing capture'), 'warning');
                        mismatches.set(job, item);
                        if (!job.canReplace) item.append(label(' Confira os campos manualmente.',
                            ' Review the archive fields manually.'));
                    }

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
                            const mismatchItem = mismatches.get(job);
                            if (mismatchItem && !job.canReplace) continue;
                            let snapshot = job.existing;

                            if (!snapshot || job.verifyExisting) {
                                const accessDate = job.existing ? null : job.accessDate;
                                const key = JSON.stringify([job.source.url, accessDate || '']);
                                if (!cache.has(key)) {
                                    if (cache.size) {
                                        await new Promise(resolve => {
                                            setTimeout(resolve, 400);
                                        });
                                    }

                                    const found = await lookup(
                                        job.source.url,
                                        controller.signal,
                                        fetch,
                                        accessDate
                                    );

                                    cache.set(key, found);
                                }

                                snapshot = cache.get(key);
                            }

                            consecutiveErrors = 0;
                            if (mismatchItem) {
                                if (!snapshot) {
                                    missing++;
                                    mismatchItem.append(label(' Nenhuma substituição encontrada.', ' No replacement found.'));
                                    continue;
                                }
                                const selected = { ...snapshot, url: snapshot.url.split('#')[0] + job.source.fragment };
                                mismatchItem.append(' ', newTabLink(selected.url,
                                    label('Abrir captura sugerida', 'Open suggested capture') + ' (' + selected.date + ')', ''),
                                    captureContext(job.accessDate, selected.date));
                                const patches = patchesFor(before, job, selected, null, true);
                                const range = reviewRanges(before, job).find(part => part.main);
                                if (patches.length && range && patches.every(p => p.start >= range.start && p.end <= range.end)) {
                                    const baseline = before.slice(range.start, range.end);
                                    const relative = patches.map(p => ({ ...p, start: p.start - range.start, end: p.end - range.start }));
                                    manualRows.push({ item: mismatchItem, start: range.start, end: range.end,
                                        baseline, replacement: applyPatches(baseline, relative) });
                                }
                                continue;
                            }
                            let health;
                            if (!job.relabel && !job.compact && (!job.statusOnly || job.checkStatus) && job.source && (wiki === 'ptwiki' || wiki === 'enwiki')) {
                                if (!healthCache.has(job.source.url)) {
                                    const citationBase = '/api/rest_v1/data/citation/mediawiki/';
                                    healthCache.set(job.source.url, await checkOriginal(job.source.url, controller.signal, fetch, citationBase));
                                }
                                health = healthCache.get(job.source.url);
                            }

                            if (!snapshot) {
                                missing++;

                                const dead = (health && health.state === 'dead') || knownDead(job);
                                const message = label('Sem captura disponível na API. ', 'No capture available from the API. ') + healthLabel(health);
                                if (dead) {
                                    const patches = patchesFor(before, job, null, health);
                                    const item = report(job.title, message + (patches.length
                                        ? label(' Aviso de ligação inativa adicionado.', ' Dead link notice added.')
                                        : label(' Não solicitar nova captura; conferir aviso existente ou estado manualmente.', ' Do not request a new capture; review existing notice or status.')), null, null, 'warning');
                                    if (patches.length) {
                                        changes.push(...patches);
                                        changed++;
                                        tagged++;
                                        runCounts[summaryTask(job, null, patches)]++;
                                        reviews.push({ item, ranges: reviewRanges(before, job) });
                                    }
                                } else {
                                    report(job.title, message + (health && health.state === 'unknown'
                                        ? label(' Confirme que a página está ativa antes de solicitar a captura.', ' Confirm the page is live before requesting a capture.') : ''),
                                        'https://web.archive.org/save?url=' + encodeURIComponent(job.source.url),
                                        label(' Solicitar captura no Wayback', ' Request a Wayback capture'), 'warning');
                                }

                                continue;
                            }

                            const selected = job.existing || {
                                ...snapshot,
                                url: snapshot.url + job.source.fragment
                            };

                            const patches = patchesFor(before, job, selected, health);
                            changes.push(...patches);

                            if (patches.length) {
                                changed++;
                                runCounts[summaryTask(job, selected, patches)]++;
                            }
                            if (job.compact && patches.length) {
                                compacted++;
                                savedBytes += job.compact.bytesSaved;
                            }

                            const item = report(
                                job.title,
                                (
                                    job.compact
                                        ? label('Convertido para wayb; ', 'Converted to wayb; ') + job.compact.bytesSaved + label(' bytes economizados; ', ' bytes saved; ')
                                        : job.relabel
                                        ? label('Texto do arquivo corrigido: ', 'Archive link label corrected: ')
                                        : job.statusOnly
                                        ? (patches.length ? label('Referência atualizada; captura preservada: ', 'Citation updated; capture preserved: ') : label('Captura preservada; nenhuma alteração: ', 'Capture preserved; no change: '))
                                        : job.existing
                                        ? (job.date && job.date.value
                                            ? label('Arquivo confirmado: ', "Archive confirmed: ")
                                            : label('Data completada: ', "Date added: "))
                                        : label('Arquivo encontrado: ', "Archive found: ")
                                ) + selected.date + (job.existing ? '' : captureContext(job.accessDate, selected.date)) +
                                (job.inactive.length
                                    ? label('; aviso de ligação inativa removido.', "; dead link notice removed.")
                                    : ''),
                                selected.url, null, 'success'
                            );
                            if (health) item.append(document.createTextNode(' — ' + healthLabel(health)));
                            if (patches.length) {
                                reviews.push({ item, ranges: reviewRanges(before, job) });
                            }
                            if (wiki === 'enwiki' && job.statusKey === 'url-status' && job.frame &&
                                (!job.hasDeadNotice || job.inactive.length)) {
                                manualRows.push({ item, start: job.frame.start, end: job.frame.end,
                                    baseline: before.slice(job.frame.start, job.frame.end),
                                    counted: Boolean(patches.length) });
                            }
                        } catch (error) {
                            if (controller.signal.aborted) {
                                throw error;
                            }

                            errors++;
                            consecutiveErrors++;

                            report(
                                job.title,
                                label('Falha na consulta: ', "Lookup failed: ") +
                                error.message, null, null, 'error'
                            );

                            if (consecutiveErrors >= 3) {
                                stopped = true;

                                report(
                                    label('Consulta interrompida', "Search stopped"),
                                    label('Três falhas consecutivas. ', "Three consecutive failures. ") +
                                    label('Tente novamente mais tarde; ', "Try again later. Unchecked references: ") +
                                    (jobs.length - done) +
                                    label(' referência(s) não consultada(s).', "."), null, null, 'warning'
                                );

                                break;
                            }
                        } finally {
                            if (!controller.signal.aborted) progress.value = done;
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

                        commitDraft(before, after, runCounts);

                        const positions = reviewPositions(reviews, changes);
                        for (const { item, ranges } of reviews) {
                            const passages = ranges.map(({ start, end, main }) => ({
                                main,
                                start: positions.get(start),
                                before: before.slice(start, end),
                                after: after.slice(positions.get(start), positions.get(end))
                            }));
                            addReview(item, passages, after);
                        }
                    }

                    if (manualRows.length) {
                        const applied = read();
                        const offsets = reviewPositions(manualRows.map(row => ({
                            ranges: [{ start: row.start, end: row.end }]
                        })), changes);
                        const session = { draft: applied, committed: Boolean(changes.length), rows: [] };
                        for (const row of manualRows) {
                            row.start = offsets.get(row.start);
                            row.end = offsets.get(row.end);
                            row.citation = applied.slice(row.start, row.end);
                            if (row.replacement !== undefined) {
                                if (row.citation === row.baseline) {
                                    session.rows.push(row);
                                    addReplacement(row, session);
                                }
                                continue;
                            }
                            const info = manualStatusInfo(row.citation);
                            if (!info) continue;
                            session.rows.push(row);
                            addManualStatus(row, info, session);
                        }
                    }

                    status.textContent =
                        changed +
                        label(' referência(s) atualizada(s); ', " reference(s) updated; ") +
                        missing +
                        label(' sem captura; ', " without captures; ") +
                        tagged + label(' marcada(s) como inativa(s); ', ' tagged as dead; ') +
                        (compacted ? compacted + label(' convertida(s) para wayb; ', ' converted to wayb; ') + savedBytes + label(' bytes economizados; ', ' bytes saved; ') : '') +
                        errors +
                        label(' falha(s).', " failure(s).") +
                        (mismatches.size ? label(' Capturas com outra URL de origem: ', ' Captures with a different original URL: ') + mismatches.size + '.' : '') +
                        (stopped ? label(' Consulta interrompida.', " Search stopped.") : '') +
                        label(' Confira as capturas e use «Mostrar alterações» antes de publicar.', " Review the captures and use “Show changes” before publishing.");
                    completed = !stopped && errors === 0;
                } catch (error) {
                    status.textContent =
                        controller.signal.aborted
                            ? label('Cancelado. Nenhuma alteração desta consulta foi inserida.', "Cancelled. No changes from this search were applied.")
                            : label('Não foi possível concluir: ', "Could not finish: ") + error.message;
                } finally {
                    running = false;
                    const cancelHadFocus = document.activeElement === cancel;
                    start.disabled = false;
                    start.hidden = openedByShortcut && completed;
                    cancel.hidden = true;
                    if (controller.signal.aborted) progress.hidden = true;
                    undo.hidden = !last;
                    if (cancelHadFocus) {
                        if (!start.hidden) start.focus();
                        else if (!undo.hidden) undo.focus();
                        else {
                            status.tabIndex = -1;
                            status.focus();
                        }
                    }
                }
            });

            autoStart(start);
        }

        jQuery(function () {
            addArchiveTab();
            addPlacementSettings();
            install();
        });

        mw.hook('wikipage.editform').add(install);
    });
}());
