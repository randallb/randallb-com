import { marked } from 'npm:marked@16.4.2';
import { RbelRuntime } from './runtime.ts';
const [wasmPath, pagePath, outputPath, sourceUrl] = Deno.args;
if (!wasmPath || !pagePath || !outputPath || !sourceUrl) throw Error('Usage: generate.ts WASM PAGE OUTPUT SOURCE_URL');
const wasm = await Deno.readFile(wasmPath), source = await Deno.readTextFile(pagePath);
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const documentTokens = marked.lexer(source);
const legacyLayout = documentTokens.some(token => {
  if (token.type !== 'code') return false;
  const args = typeof token.lang === 'string' ? token.lang.split(/\s+/) : [];
  if (args[0] !== 'rbel' || args.includes('pending') || args.includes('string') || args.includes('type=string')) return false;
  return /^\s*\(def\s+site\/render(?=[\s(])/m.test(token.text);
});
const tokens = documentTokens.flatMap(token => {
  if (token.type !== 'code') return [token];
  const args: string[] = typeof token.lang === 'string' ? token.lang.split(/\s+/) : [];
  if (args[0] !== 'rbel') return [token];
  if (args.includes('id=site-render') || args.includes('id=site-head') || args.includes('id=site-nav') || args.includes('id=site-title') || args.includes('id=site-title-suffix') || args.includes('id=site-footer')) return [];
  const string = args.some(a => a === 'string' || a === 'type=string');
  const example = args.some(a => a === 'example' || a.startsWith('example=') || a === 'type=example');
  const prose = args.includes('type=prose');
  const label = string ? 'String' : example ? 'Example' : prose ? 'Prose' : 'Code';
  const pending = args.includes('pending') ? ' · Pending' : '';
  let content: string;
  if (args.includes('runnable')) {
    const expression = token.text.split(/^\s*(?:=>|~=>)\s*$/m)[0].trim();
    if (!expression) throw Error('Runnable RBel block needs an expression');
    content = `<section class="rbel-runner" data-source="${escape(sourceUrl)}"><label>RBel expression<textarea spellcheck="false">${escape(expression)}</textarea></label><div><button type="button" class="rbel-run">Run</button> <button type="button" class="rbel-stop" disabled>Stop</button></div><pre class="rbel-result" aria-live="polite">Ready.</pre></section>`;
  } else {
    content = `<pre><code class="language-rbel" data-rbel-kind="${string ? 'string' : prose ? 'prose' : 'code'}">${escape(token.text)}\n</code></pre>`;
  }
  return [{type:'html' as const, raw:token.raw, block:true, pre:false, text:`<figure class="rbel-block rbel-block-${label.toLowerCase()}"><figcaption>${label}${pending}</figcaption>${content}</figure>`}];
});
const rendered = marked.parser(tokens);
const content = `<nav class="rbel-views" aria-label="Document view" hidden><button type="button" data-rbel-view="reading" aria-pressed="true">Reading</button><button type="button" data-rbel-view="source" aria-pressed="false">Source</button></nav><noscript><p><a href="${escape(sourceUrl)}">View raw source</a></p></noscript><div data-rbel-panel="reading">${rendered}</div><section data-rbel-panel="source" hidden aria-label="Complete RBel source"><div class="rbel-source-heading"><span>Complete RBel source</span><a href="${escape(sourceUrl)}">Open raw source</a></div><pre class="rbel-source"><code class="rbel-source-code" data-source="${escape(sourceUrl)}">Loading source…</code></pre></section>`;
const runtime = await RbelRuntime.create(wasm);
const heading = documentTokens.find(token => token.type === 'heading' && token.depth === 1);
const title = escape((heading && heading.type === 'heading' ? heading.text : 'RBel').replace(/[\r\n]+/g, ' ')).replaceAll('`', '&#96;');
const fence = '`'.repeat(3);
const metadata = `${fence}rbel string bind=site/page-title\n${title}\n${fence}\n\n${fence}rbel string bind=site/title-suffix\n · Randall Bennett\n${fence}\n\n${fence}rbel string bind=site/page-head\n\n${fence}\n\n${fence}rbel string bind=site/nav-project\n\n${fence}\n\n${fence}rbel string bind=site/nav-writing\n\n${fence}\n\n${fence}rbel string bind=site/footer-content\n<span>Randall Bennett</span><span><a href="/projects">Projects</a> · <a href="/projects.json">Project data</a></span>\n${fence}\n`;
const layout = await Deno.readTextFile(new URL('./layout.rbel.md', import.meta.url));
// The shared layout inserts its argument exactly once. Keep large articles in
// the host: transferring them through the Wasm text bridge is very slow.
const slot = `RBEL_CONTENT_${crypto.randomUUID().replaceAll('-', '')}`;
let html = legacyLayout
  ? runtime.evaluateDocumentText('page.rbel.md', source, 'site/render', content)
  : runtime.evaluateDocumentsText([['metadata.rbel.md', metadata], ['page.rbel.md', source], ['layout.rbel.md', layout]], 'site/layout', slot);
if (!legacyLayout) {
  if (html.split(slot).length !== 2) throw Error('Shared RBel layout must include its content exactly once');
  html = html.replace(slot, () => content);
}
if (typeof html !== 'string' || !/^<!doctype html>/i.test(html) || !/<\/head\s*>/i.test(html) || !/<\/body\s*>/i.test(html)) throw Error('RBel layout must produce a complete HTML page');
const withStyle = html.replace(/<\/head\s*>/i, '<link rel="stylesheet" href="/_rbel/style.css"></head>');
const output = withStyle.replace(/<\/body\s*>/i, '<script type="module" src="/_rbel/main.js"></script></body>');
await Deno.writeTextFile(outputPath, output);
