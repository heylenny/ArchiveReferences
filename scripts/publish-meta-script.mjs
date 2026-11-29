import { readFile } from 'node:fs/promises';

const title = 'User:Heylenny/ArchiveReferences.js';
const endpoint = 'https://meta.wikimedia.org/w/api.php';
const text = await readFile(process.argv[2], 'utf8');
const commit = process.env.APPROVED_COMMIT;
const version = text.match(/^\s*const VERSION = '(\d+\.\d+\.\d+)';$/m)?.[1];
const dryRun = process.argv.includes('--dry-run');
if (!version || !/^[a-f0-9]{40}$/.test(commit ?? '')) throw Error('Invalid version or commit');
if (!dryRun && !process.env.WIKIMEDIA_SCRIPT_TOKEN) throw Error('Missing WIKIMEDIA_SCRIPT_TOKEN');

async function api(params, edit = false) {
    const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
    const headers = { 'User-Agent': 'ArchiveReferences-Publisher/1.0 (User:Heylenny on Meta)' };
    if (!dryRun) headers.Authorization = 'Bearer ' + process.env.WIKIMEDIA_SCRIPT_TOKEN;
    const response = await fetch(edit ? endpoint : endpoint + '?' + body, {
        method: edit ? 'POST' : 'GET', headers, body: edit ? body : undefined, redirect: 'error'
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const result = await response.json();
    if (result.error) throw Error(result.error.code + ': ' + result.error.info);
    return result;
}

const data = await api({ action: 'query', titles: title, prop: 'revisions', rvslots: 'main',
    rvprop: 'ids|content', ...(dryRun ? {} : { meta: 'tokens', assert: 'user' }) });
const revision = data.query.pages[0].revisions?.[0];
if (typeof revision?.slots.main.content !== 'string') throw Error('Cannot read current script');
if (revision.slots.main.content.trimEnd() === text.trimEnd()) {
    console.log('Already published:', version, commit);
} else if (dryRun) {
    console.log('Dry run:', title, 'version', version, 'base revision', revision.revid);
} else {
    const result = await api({ action: 'edit', title, text, assert: 'user', nocreate: '1',
        baserevid: String(revision.revid), maxlag: '5', token: data.query.tokens.csrftoken,
        summary: 'Publish v' + version + ' from https://github.com/heylenny/ArquivarReferencias/commit/' + commit }, true);
    if (result.edit?.result !== 'Success') throw Error('Publication failed');
    console.log('Published revision', result.edit.newrevid);
}
