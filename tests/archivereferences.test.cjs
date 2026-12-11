const test = require('node:test');
const assert = require('node:assert/strict');
const ar = require('../ArchiveReferences.js');

test('edit summary links to the local documentation on enwiki and ptwiki', () => {
    assert.equal(ar.editSummary('', '', 17, 'enwiki').value,
        'Archiving 17 references with the [[User:Heylenny/ArchiveReferences|script]] #ArchiveReferences (v0.1.0');
    assert.equal(ar.editSummary('', '', 1, 'ptwiki').value,
        'Arquivando 1 referência com o [[User:Heylenny/ArquivarReferências|script]] #ArquivarReferências (v0.1.0');
    assert.equal(ar.editSummary('', '', 1, 'eswiki').value,
        'Archiving 1 reference with the [[m:User:Heylenny/ArchiveReferences|script]] #ArchiveReferences (v0.1.0');
});

test('task summaries preserve user text and replace the previous snippet', () => {
    const first = ar.editSummary('Revisão', '', { archived: 1, compacted: 2 }, 'ptwiki');
    assert.match(first.value, /^Revisão; Arquivando 1 referência e convertendo 2 referências para wayb/);
    const second = ar.editSummary(first.value, first.snippet, { archived: 2 }, 'ptwiki');
    assert.equal(second.value, 'Revisão; ' + second.snippet);
    assert.equal(ar.editSummary(second.value, second.snippet, 0, 'ptwiki').value, 'Revisão');
});

test('recognizes valid ISO, DMY and MDY dates and rejects impossible dates', () => {
    for (const date of ['2023-11-15', '15 November 2023', 'November 15, 2023']) {
        assert.equal(ar.parseEnglishDate(date), '2023-11-15');
    }
    assert.equal(ar.parseEnglishDate('2024-02-29'), '2024-02-29');
    for (const date of ['2023-02-29', 'November 2023', '15/11/2023']) {
        assert.equal(ar.parseEnglishDate(date), null);
    }
});

test('shortcut placement across skins and missing portlets', () => {
    const all = () => true;
    assert.equal(ar.shortcutPlacement('invalid'), 'tabs');
    assert.equal(ar.shortcutPlacement(undefined), 'tabs');
    assert.equal(ar.shortcutPlacement('tools'), 'tools');
    assert.equal(ar.shortcutPlacement('both'), 'both');
    assert.deepEqual(ar.shortcutPortlets('vector-2022', undefined, all), ['p-views']);
    assert.deepEqual(ar.shortcutPortlets('vector-2022', 'both', all), ['p-views', 'p-tb']);
    assert.deepEqual(ar.shortcutPortlets('vector-2022', 'tools', all), ['p-tb']);
    assert.deepEqual(ar.shortcutPortlets('vector-2022', 'tabs', all), ['p-views']);
    assert.deepEqual(ar.shortcutPortlets('monobook', 'both', all), ['p-views', 'p-tb']);
    assert.deepEqual(ar.shortcutPortlets('monobook', 'tools', all), ['p-tb']);
    assert.deepEqual(ar.shortcutPortlets('monobook', 'tabs', all), ['p-views']);
    assert.deepEqual(ar.shortcutPortlets('timeless', 'both', p => ['p-cactions', 'p-tb'].includes(p)), ['p-cactions', 'p-tb']);
    assert.deepEqual(ar.shortcutPortlets('minerva', 'tabs', p => p === 'p-navigation'), ['p-navigation']);
    assert.deepEqual(ar.shortcutPortlets('minerva', 'both', () => false), []);
    assert.deepEqual(ar.shortcutPortlets('vector-2022', 'tools', p => p === 'p-views'), ['p-views']);
});

test('manual status preserves special statuses', () => {
    const citation = '{{cite web|url=https://example.org/a|archive-url=https://web.archive.org/web/20231115000000/https://example.org/a|archive-date=2023-11-15|url-status=live}}';
    const patch = ar.manualStatusPatch(citation, 'dead');
    assert.ok(patch);
    assert.equal(ar.applyPatches(citation, [patch]), citation.replace('url-status=live', 'url-status=dead'));
    assert.equal(ar.manualStatusPatch(citation.replace('url-status=live', 'url-status=usurped'), 'dead'), null);
});


test('dates Portuguese dead-link notices on publication and preserves English notices', () => {
    const job = { canTagDead: true, appendAt: 10, statusFields: [] };
    const now = new Date('2026-12-11T12:00:00Z');
    assert.deepEqual(ar.deadNoticePatch({ ...job, wiki: 'ptwiki' }, now),
        [{ start: 10, end: 10, value: ' {{Ligação inativa|{{subst:DATA}}}}' }]);
    assert.deepEqual(ar.deadNoticePatch({ ...job, wiki: 'enwiki' }, now),
        [{ start: 10, end: 10, value: ' {{Dead link|date=December 2026}}' }]);
    assert.deepEqual(ar.deadNoticePatch({ ...job, wiki: 'ptwiki', hasDeadNotice: true }, now), []);
});

test('header links point to local guides and the exact changelog version', () => {
    assert.deepEqual(ar.documentationLinks('ptwiki'), {
        guide: 'https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências',
        changelog: 'https://pt.wikipedia.org/wiki/Usuário:Heylenny/ArquivarReferências/Changelog#0.1.0'
    });
    assert.deepEqual(ar.documentationLinks('enwiki'), {
        guide: 'https://en.wikipedia.org/wiki/User:Heylenny/ArchiveReferences',
        changelog: 'https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences/Changelog#0.1.0'
    });
    assert.deepEqual(ar.documentationLinks('eswiki'), {
        guide: 'https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences',
        changelog: 'https://meta.wikimedia.org/wiki/User:Heylenny/ArchiveReferences/Changelog#0.1.0'
    });
    assert.ok(ar.documentationLinks('ptwiki', '0.1.1').changelog.endsWith('#0.1.1'));
});

test('mobile archive shortcut opens the compatible classic source editor', () => {
    const ordinary = { action: 'edit', venoautoload: '1', arquivarReferencias: '1' };
    assert.deepEqual(ar.archiveEditParams('vector-2022', false), ordinary);
    const mobile = { ...ordinary, useformat: 'desktop', useskin: 'vector-2022' };
    assert.deepEqual(ar.archiveEditParams('minerva', false), mobile);
    assert.deepEqual(ar.archiveEditParams('vector-2022', true), mobile);
});
