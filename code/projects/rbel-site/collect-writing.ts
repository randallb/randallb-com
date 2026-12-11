import { marked } from 'npm:marked@16.4.2';
import { RbelRuntime } from './runtime.ts';
const [wasmPath] = Deno.args;
const paths: string[] = JSON.parse(await new Response(Deno.stdin.readable).text());
const runtime = await RbelRuntime.create(await Deno.readFile(wasmPath));
const keys = ['title', 'description', 'path', 'date', 'collection'];
const separator = `WRITING_RECORD_${crypto.randomUUID()}_`;
const fields = keys.map(key => `(site/record-value '${key})`).join(' separator ');
const reader = `\`\`\`rbel code\n(def site/record-value (key) (let entry (get key site/page) (if entry (cadr entry) "")))\n(def site/record-text (separator) (apply append (list ${fields})))\n\`\`\``;
const result = [];
for (const path of paths) {
  const source = await Deno.readTextFile(path);
  const tokens = marked.lexer(source);
  const records = tokens.filter(token => token.type === 'code' && (token.lang ?? '').split(/\s+/).includes('id=site-record'));
  if (!records.length) continue;
  if (records.length !== 1 || records[0].type !== 'code') throw Error(`Invalid page record: ${path}`);
  const value = runtime.evaluateDocumentsText([['record.rbel.md', records[0].raw], ['reader.rbel.md', reader]], 'site/record-text', separator);
  if (typeof value !== 'string') throw Error(`Invalid record fields: ${path}`);
  const parts = value.split(separator);
  if (parts.length !== keys.length) throw Error(`Invalid record fields: ${path}`);
  const [title, description, canonical, date, collection] = parts;
  if (collection !== 'writing') continue;
  if (!title.trim() || !description.trim() || !/^\/p\/[a-z0-9-]+$/.test(canonical) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date.replace('Z', '.000Z')) throw Error(`Invalid writing record: ${path}`);
  const bodies = tokens.filter(token => token.type === 'code' && (token.lang ?? '').split(/\s+/).includes('id=article-body'));
  if (bodies.length > 1) throw Error(`Only one article-body block is allowed: ${path}`);
  let body: string | null = null;
  if (bodies.length) {
    const block = bodies[0];
    if (block.type !== 'code') throw Error(`Invalid article-body: ${path}`);
    const args = (block.lang ?? '').split(/\s+/);
    if (args[0] !== 'rbel' || !(args.includes('string') || args.includes('type=string')) || args.includes('pending') || args.some((arg: string) => arg.startsWith('bind='))) throw Error(`Article body must be an active unbound string: ${path}`);
    body = marked.parse(block.text, {async:false});
  }
  result.push({file: path, title, description, path: canonical, date, body});
}
console.log(JSON.stringify(result));
