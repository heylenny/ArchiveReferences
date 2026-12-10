import { readFile } from 'node:fs/promises';

const dryRun = process.argv.includes('--dry-run');
const checkOnly = process.argv.includes('--check');
const render = process.argv.find(arg => arg.startsWith('--render='))?.slice(9);
const english = await readFile('CHANGELOG.md', 'utf8');
const portuguese = await readFile('docs/CHANGELOG.pt.wiki', 'utf8');

function toWikitext(line) {
    // Protect inline code before converting the Markdown used in the changelog.
    return line.split(/(`[^`]+`)/g).map(part => {
        if (part.startsWith('`') && part.endsWith('`')) {
            return '<code><nowiki>' + part.slice(1, -1) + '</nowiki></code>';
        }
        return part.replace(/\*\*(.+?)\*\*/g, "'''$1'''")
            .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '[$2 $1]');
    }).join('').replace(/^- /, '* ')
        .replace(/^## (\d+\.\d+\.\d+) — (.+)$/, '== <span id="$1"></span>$1 — $2 ==');
}

const pages = [
    { host: 'meta.wikimedia.org', title: 'User:Heylenny/ArchiveReferences/Changelog',
      text: english.replace(/^# Changelog\s*/, '').split('\n').map(toWikitext).join('\n') },
    { host: 'pt.wikipedia.org', title: 'User:Heylenny/ArquivarReferências/Changelog',
      text: portuguese }
];
const versions = pages.map(page => [...page.text.matchAll(/^== <span id="(\d+\.\d+\.\d+)"/gm)].map(match => match[1]));
if (!versions[0].length || JSON.stringify(versions[0]) !== JSON.stringify(versions[1])) {
    throw Error('Update both language files with the same release headings before publishing.');
}

if (checkOnly || render !== undefined) {
    if (checkOnly) {
        const script = await readFile('ArchiveReferences.js', 'utf8');
        const version = script.match(/^\s*const VERSION = '(\d+\.\d+\.\d+)';$/m)?.[1];
        if (version !== versions[0].at(-1)) throw Error('Script version does not match changelogs.');
        console.log('Changelogs match script v' + version + ': ' + versions[0].length + ' versions.');
    }
    if (render !== undefined) {
        if (!['en', 'pt'].includes(render)) throw Error('Use --render=en or --render=pt');
        console.log(pages[render === 'en' ? 0 : 1].text.trimEnd());
    }
    process.exit(0);
}

async function api(host, params, write = false) {
    const url = 'https://' + host + '/w/api.php';
    const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
    const headers = { 'User-Agent': 'ArchiveReferences-Changelog/1.0 (https://meta.wikimedia.org/wiki/User:Heylenny)' };
    if (!dryRun) headers.Authorization = 'Bearer ' + process.env.WIKIMEDIA_ACCESS_TOKEN;
    const response = await fetch(write ? url : url + '?' + body, {
        headers, method: write ? 'POST' : 'GET', body: write ? body : undefined, redirect: 'error'
    });
    if (!response.ok) throw Error(host + ' HTTP ' + response.status);
    const data = await response.json();
    if (data.error) throw Error(host + ' ' + data.error.code + ': ' + data.error.info);
    return data;
}
if (!dryRun && !process.env.WIKIMEDIA_ACCESS_TOKEN) throw Error('Missing WIKIMEDIA_ACCESS_TOKEN');
for (const { host, title, text } of pages) {
    const data = await api(host, { action: 'query', titles: title, prop: 'revisions',
        rvprop: 'ids|content', rvslots: 'main', ...(dryRun ? {} : { assert: 'user', meta: 'tokens' }) });
    const page = data.query.pages[0];
    const revision = page.revisions?.[0];
    if (!page.missing && !revision?.slots.main.content) throw Error('Cannot read ' + title);
    if (revision?.slots.main.content.trimEnd() === text.trimEnd()) {
        console.log(host, title, 'already current');
        continue;
    }
    if (dryRun) {
        console.log(host, title, page.missing ? 'would create' : 'would update', versions[0].length, 'versions');
        continue;
    }
    const result = await api(host, { action: 'edit', title, text: text.trimEnd(),
        token: data.query.tokens.csrftoken, assert: 'user', maxlag: '5',
        ...(page.missing ? { createonly: '1' } : { nocreate: '1', baserevid: String(revision.revid) }),
        summary: host === 'meta.wikimedia.org' ? 'Update changelog from GitHub' : 'Atualiza o histórico de versões a partir do GitHub' }, true);
    if (result.edit?.result !== 'Success') throw Error('Publication failed on ' + host);
    console.log(host, title, result.edit.newrevid);
}
