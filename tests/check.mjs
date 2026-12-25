// node tests/check.mjs
// Links and files exist, both languages are built the same, and nothing is loaded from other servers.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://chinmaya1910.github.io/Portfolio/';
const problems = [];
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
const pages = readdirSync(ROOT, { recursive: true }).filter((f) => f.endsWith('.html') && !f.startsWith('.git'));

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
const tags = (html) => html.match(/<[a-z][^>]*>/gi) || [];

/* the file behind an address, or null for other websites */
function fileFor(address, page) {
  const own = address.startsWith(SITE);
  if (!own && /^[a-z]+:/i.test(address)) return null;
  const [path, hash] = (own ? address.slice(SITE.length) : address).split('#');
  let file = !path && !own ? page : normalize(join(own ? '.' : dirname(page), decodeURI(path.split('?')[0])));
  if (existsSync(join(ROOT, file)) && statSync(join(ROOT, file)).isDirectory()) file = join(file, 'index.html');
  return { file, hash };
}

for (const page of pages) {
  const html = read(page);
  for (const tag of tags(html)) {
    const name = tag.match(/^<(\w+)/)[1].toLowerCase();
    const { href, src, property, content, rel = '' } = attributes(tag);
    const address = href ?? src ?? (property === 'og:image' ? content : undefined);
    if (address === undefined) continue;
    const loads = src !== undefined || (name === 'link' && !/canonical|alternate/.test(rel));
    const target = fileFor(address, page);
    if (!target) {
      if (loads) problems.push(`${page} loads ${address} from another server`);
    } else if (!existsSync(join(ROOT, target.file))) problems.push(`${page} points to ${address}, which does not exist`);
    else if (target.hash && target.file.endsWith('.html') && !read(target.file).includes(`id="${target.hash}"`)) {
      problems.push(`${page} points to ${address}, but there is no such place on that page`);
    }
  }
  if (html.includes('data-missing')) console.log(`To do before going live: ${page} still has a blank to fill in.`);
}

/* every page in German has the same elements in the same order as the English one */
const structure = (page) => {
  const main = read(page).match(/<main[\s\S]*<\/main>/)?.[0] || '';
  return tags(main).map((tag) => {
    const { class: classes = '', id = '' } = attributes(tag);
    return `${tag.match(/^<(\w+)/)[1]}.${classes}#${id}`;
  });
};
for (const german of pages.filter((page) => page.startsWith('de/'))) {
  const plain = (page) => structure(page).filter((item) => item !== 'span.#' && item !== 'i.#');
  const [a, b] = [plain(german.slice(3)), plain(german)];
  const i = a.findIndex((item, k) => item !== b[k]);
  if (i >= 0 || a.length !== b.length) problems.push(`${german} differs from the English page at ${a[i] ?? 'its end'}`);
}

/* the homepage asks for all its modules at once */
for (const page of ['index.html', 'de/index.html']) {
  for (const module of readdirSync(join(ROOT, 'assets/home'))) {
    if (!read(page).includes(`assets/home/${module}"`)) problems.push(`${page} does not load assets/home/${module}`);
  }
}

console.log(problems.length ? problems.join('\n') : `${pages.length} pages, no problems.`);
process.exitCode = problems.length ? 1 : 0;
