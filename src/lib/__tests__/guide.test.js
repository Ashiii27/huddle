import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Keeps docs/guide true: real snippets, every file listed, every function explained. */
const ROOT = process.cwd();
const read = (path) => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');
const filesIn = (folder) =>
  readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(ROOT.length + 1));

const chapters = filesIn('docs/guide').filter((path) => path.endsWith('.md'));
const guide = chapters.map(read).join('\n');
const sources = [...filesIn('src'), ...filesIn('supabase/migrations'), ...filesIn('supabase/tests'), ...filesIn('supabase/functions'), ...filesIn('.github/workflows')];

describe('docs/guide', () => {
  it('quotes the code as it is now', () => {
    const snippets = chapters.flatMap((chapter) =>
      [...read(chapter).matchAll(/<!-- from: (.+?) -->\n```\w+\n([\s\S]*?)\n```/g)].map(([, path, code]) => ({ chapter, path, code })),
    );
    expect(snippets.length).toBeGreaterThan(30);
    expect(snippets.filter(({ path, code }) => !read(path).includes(code)).map(({ chapter, path }) => `${chapter} quotes ${path}`)).toEqual([]);
  });

  it('lists every file', () => {
    const index = read('docs/guide/files.md');
    expect(sources.length).toBeGreaterThan(60);
    expect(sources.filter((path) => !index.includes(`\`${path}\``))).toEqual([]);
  });

  it('can answer every database call in the demo', () => {
    const app = filesIn('src').filter((path) => !path.includes('__tests__')).map(read).join('\n');
    const called = [...app.matchAll(/\.rpc\('(\w+)'/g)].map(([, name]) => name);
    const demo = read('src/lib/demo.ts');
    // These need a real account, and the demo says so.
    const refused = ['create_invite', 'preview_invite', 'redeem_invite'];
    expect(called.length).toBeGreaterThan(25);
    expect(called.filter((name) => !refused.includes(name) && !demo.includes(`    ${name}: (`))).toEqual([]);
  });

  it('mentions every function', () => {
    const names = sources
      .filter((path) => !path.includes('test'))
      .flatMap((path) => [...read(path).matchAll(/^(?:export )?(?:default )?(?:async )?function (\w+)|function public\.(\w+)/gm)])
      .map(([, inApp, inDatabase]) => inApp ?? inDatabase);
    expect(names.length).toBeGreaterThan(100);
    expect([...new Set(names)].filter((name) => !guide.includes(`\`${name}\``))).toEqual([]);
  });
});
