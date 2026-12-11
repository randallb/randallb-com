import { marked } from 'npm:marked@16.4.2';
import { RbelRuntime } from './runtime.ts';
const [wasmPath, pagePath, outputPath, sourceUrl, collectionMode] = Deno.args;
const writing: { title: string; description: string; path: string; date: string }[] = collectionMode === "writing" ? JSON.parse(await new Response(Deno.stdin.readable).text()) : [];
if (!wasmPath || !pagePath || !outputPath || !sourceUrl) throw Error('Usage: generate.ts WASM PAGE OUTPUT SOURCE_URL');
const wasm = await Deno.readFile(wasmPath), source = await Deno.readTextFile(pagePath);
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Metadata is embedded in an RBel Markdown fence before the layout is run.
const escapeMetadata = (s: string) => escape(s).replaceAll('`', '&#96;');
const documentTokens = marked.lexer(source);
const recordTokens = documentTokens.filter(token => token.type === 'code' && (token.lang ?? '').split(/\s+/).includes('id=site-record'));
if (recordTokens.length > 1) throw Error('Only one site/page record is allowed');
if (recordTokens.length && documentTokens.some(token => token.type === 'code' && /(?:^|\s)id=site-(?:head|title)(?:\s|$)/.test(token.lang ?? ''))) throw Error('A site/page record cannot be combined with a custom head or title');
const legacyLayout = documentTokens.some(token => {
  if (token.type !== 'code') return false;
  const args = typeof token.lang === 'string' ? token.lang.split(/\s+/) : [];
  if (args[0] !== 'rbel' || args.includes('pending') || args.includes('string') || args.includes('type=string')) return false;
  return /^\s*\(def\s+site\/render(?=[\s(])/m.test(token.text);
});
// Keep surrounding Markdown together so lists, HTML and reference links render
// as one literate passage, while RBel blocks retain their individual behavior.
const grouped: typeof documentTokens = Object.assign([], {links: documentTokens.links});
let commentary: typeof documentTokens = Object.assign([], {links: documentTokens.links});
function flushCommentary() {
  if (!commentary.length) return;
  const html = marked.parser(commentary);
  if (html.trim()) grouped.push({type:'html', raw:commentary.map(t => t.raw).join(''), block:true, pre:false, text:`<details class="rbel-prose-block rbel-block-disclosure" data-rbel-literate-only hidden open><summary>Prose</summary><div>${html}</div></details>`});
  commentary = Object.assign([], {links: documentTokens.links});
}
for (const token of documentTokens) {
  if (token.type === 'code' && (token.lang ?? '').split(/\s+/)[0] === 'rbel') {
    flushCommentary();
    grouped.push(token);
  } else commentary.push(token);
}
flushCommentary();
const tokens = grouped.flatMap(token => {
  if (token.type !== 'code') return [token];
  const args: string[] = typeof token.lang === 'string' ? token.lang.split(/\s+/) : [];
  if (args[0] !== 'rbel') return [token];
  const string = args.some(a => a === 'string' || a === 'type=string');
  const example = args.some(a => a === 'example' || a.startsWith('example=') || a === 'type=example');
  const prose = args.includes('type=prose');
  const isPending = args.includes('pending');
  const binding = args.find(a => a.startsWith('bind='));
  const bound = Boolean(binding);
  const pageString = string && !bound && !isPending;
  const label = string ? 'String' : example ? 'Example' : prose ? 'Prose' : 'Code';
  const pending = args.includes('pending') ? ' · Pending' : '';
  let content: string;
  if (args.includes('runnable') && !isPending && example) {
    const [rawExpression, marker, ...expectedParts] = token.text.split(/^[ \t]*(~?=>)[ \t]*$/m);
    const expression = rawExpression.trim();
    const expected = expectedParts.join('\n').trim();
    if (!expression) throw Error('Runnable RBel block needs an expression');
    content = `<section class="rbel-runner" data-source="${escape(sourceUrl)}" aria-label="Runnable example"><div class="rbel-example-history" aria-live="polite"><pre class="rbel-example-command">${escape(expression)}</pre><pre class="rbel-result">${expected ? escape(`${marker} ${expected}`) : ''}</pre></div><div class="rbel-runner-entry"><span class="rbel-example-prompt" aria-hidden="true">rbel example&gt;</span><textarea aria-label="Example REPL input" rows="1" spellcheck="false"></textarea><button type="button" class="rbel-run" aria-label="Run example" title="Run example">↵</button><button type="button" class="rbel-stop" hidden disabled>Stop</button></div><p class="rbel-runner-hint">Enter to run · Shift+Enter for a new line</p></section>`;
  } else if ((string && !bound) || prose) {
    content = `<div class="rbel-block-content">${marked.parse(token.text, {async:false})}</div>`;
  } else {
    content = `<pre><code class="language-rbel" data-rbel-kind="${string ? 'string' : prose ? 'prose' : 'code'}">${escape(token.text)}\n</code></pre>`;
  }
  const showCode = args.includes('show=reading') && !string && !prose;
  const blockLabel = `${label}${binding ? ` · ${escape(binding.slice(5))}` : ''}${pending}`;
  const blockBody = `<details class="rbel-block-disclosure" open><summary>${blockLabel}</summary>${content}</details>`;
  const figure = `<figure class="rbel-block rbel-block-${label.toLowerCase()}"${((example && args.includes('runnable')) || showCode) && !isPending ? '' : ' data-rbel-literate-only hidden'}>${blockBody}</figure>`;
  const writingList = args.includes('id=site-writing-list') ? `<ul class="post-list">${writing.map(post => {
    const date = new Date(post.date);
    const displayDate = new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'long', day:'numeric', year:'numeric'}).format(date);
    return `<li><p class="article-meta"><time datetime="${escape(post.date.slice(0,10))}">${escape(displayDate)}</time></p><h2><a href="${escape(post.path)}">${escape(post.title)}</a></h2><p>${escape(post.description)}</p></li>`;
  }).join('')}</ul>` : '';
  if (args.includes('id=site-writing-list') && collectionMode !== 'writing') throw Error('Writing collection is not enabled');
  const visibleString = pageString ? `<details class="rbel-rendered-string rbel-block-disclosure" data-rbel-reading-content open><summary>String</summary><div>${marked.parse(token.text, {async:false})}</div></details>` : figure;
  return [{type:'html' as const, raw:token.raw, block:true, pre:false, text:visibleString + writingList}];
});
const rendered = marked.parser(tokens);
const content = `<nav class="rbel-views" aria-label="Document tools" hidden><button type="button" class="rbel-tools-toggle" aria-expanded="false" aria-controls="rbel-tools-menu">Page tools</button><div class="rbel-tools-menu" id="rbel-tools-menu" hidden><div class="rbel-menu-label">View</div><button type="button" data-rbel-view="reading" aria-pressed="true">Reading</button><button type="button" data-rbel-view="literate" aria-pressed="false">Literate</button><button type="button" data-rbel-view="source" aria-pressed="false">Source</button><button type="button" data-rbel-open-repl aria-controls="rbel-repl" aria-expanded="false">REPL</button></div></nav><noscript><p><a href="${escape(sourceUrl)}">View raw source</a></p></noscript><div data-rbel-panel="reading" data-rbel-mode="reading">${rendered}</div><section data-rbel-panel="source" hidden aria-label="Complete RBel source"><div class="rbel-source-heading"><span>Complete RBel source</span><a href="${escape(sourceUrl)}">Open raw source</a></div><pre class="rbel-source"><code class="rbel-source-code" data-source="${escape(sourceUrl)}">Loading source…</code></pre></section><aside class="rbel-repl" id="rbel-repl" aria-label="Page REPL" data-source="${escape(sourceUrl)}" hidden><header class="rbel-repl-heading"><h2>Page REPL</h2><div class="rbel-repl-controls"><button type="button" data-repl-stop hidden disabled>Stop</button><button type="button" data-repl-reset>Reset</button><button type="button" data-repl-close aria-label="Close REPL">Close</button></div></header><ol class="rbel-repl-history" aria-live="polite" aria-label="REPL history"></ol><form class="rbel-repl-form"><div class="rbel-repl-entry"><span class="rbel-repl-prompt" aria-hidden="true">rbel example&gt;</span><textarea id="rbel-repl-input" aria-label="REPL input" rows="1" spellcheck="false"></textarea><button type="submit" data-repl-run aria-label="Submit expression" title="Submit">↵</button></div><p class="rbel-repl-hint">Enter to submit · Shift+Enter for a new line</p><p class="rbel-repl-status" role="status"></p></form></aside>`;
const runtime = await RbelRuntime.create(wasm);
const readingHeadings = documentTokens.flatMap(token => {
  if (token.type !== 'code') return [];
  const args = (token.lang ?? '').split(/\s+/);
  if (args[0] !== 'rbel' || !(args.includes('string') || args.includes('type=string')) || args.includes('pending') || args.some((a: string) => a.startsWith('bind='))) return [];
  return marked.lexer(token.text);
});
const heading = readingHeadings.find(token => token.type === 'heading' && token.depth === 1) ?? documentTokens.find(token => token.type === 'heading' && token.depth === 1);
let title = escapeMetadata((heading && heading.type === 'heading' ? heading.text : 'RBel').replace(/[\r\n]+/g, ' '));
let pageHead = '';
if (recordTokens.length) {
  if (legacyLayout) throw Error('A site/page record requires the shared layout');
  const record = recordTokens[0];
  if (record.type !== 'code' || !(record.lang ?? '').split(/\s+/).includes('code') || !(record.lang ?? '').split(/\s+/).includes('rbel')) throw Error('The site/page record must be an RBel code block');
  const keys = ['title', 'description', 'path', 'feed', 'alternate', 'social-image', 'social-image-type', 'social-image-width', 'social-image-height', 'social-image-alt'];
  const fields = keys.map(key => `(site/record-value '${key})`).join(' separator ');
  const reader = `\`\`\`rbel code\n(def site/record-value (key) (let entry (get key site/page) (if entry (cadr entry) "")))\n(def site/record-text (separator) (apply append (list ${fields})))\n\`\`\``;
  const separator = `SITE_RECORD_${crypto.randomUUID()}_`;
  const value = runtime.evaluateDocumentsText([['record.rbel.md', record.raw], ['reader.rbel.md', reader]], 'site/record-text', separator);
  if (typeof value !== 'string') throw Error('Page record fields must be text');
  const parts = value.split(separator);
  if (parts.length !== keys.length) throw Error('Invalid page record');
  const [recordTitle, description, path, feed, alternate, image, imageType, imageWidth, imageHeight, imageAlt] = parts;
  if (!recordTitle.trim() || !description.trim() || !/^\/(?!\/)[A-Za-z0-9._~/-]*$/.test(path) || path.split('/').some(part => part === '.' || part === '..')) throw Error('Page record needs a title, description, and an absolute canonical path');
  if (feed && feed !== 'writing') throw Error('Unknown page feed');
  if (alternate && alternate !== 'project-index') throw Error('Unknown page alternate');
  if (image || imageType || imageWidth || imageHeight || imageAlt) {
    if (!/^\/(?!\/)[A-Za-z0-9._~/%?=&-]+$/.test(image) || image.split('?')[0].split('/').some(part => part === '.' || part === '..') || imageType !== 'image/png' || !/^[1-9][0-9]*$/.test(imageWidth) || !/^[1-9][0-9]*$/.test(imageHeight) || !imageAlt.trim()) throw Error('Invalid social image metadata');
  }
  title = escapeMetadata(recordTitle.replace(/[\r\n]+/g, ' '));
  pageHead = `<meta name="description" content="${escapeMetadata(description)}"><link rel="canonical" href="https://randallb.com${escapeMetadata(path)}">`;
  if (feed === 'writing') pageHead += '<link rel="alternate" href="/feed" title="Randall Bennett — Writing" type="application/rss+xml">';
  if (alternate === 'project-index') pageHead += '<link rel="alternate" type="application/json" title="Project index" href="/projects.json">';
  if (image) {
    const properties = [['og:title', recordTitle], ['og:type', 'website'], ['og:url', `https://randallb.com${path}`], ['og:description', description], ['og:site_name', 'randallb.com'], ['og:image', `https://randallb.com${image}`], ['og:image:type', imageType], ['og:image:width', imageWidth], ['og:image:height', imageHeight], ['og:image:alt', imageAlt]];
    pageHead += properties.map(([name, content]) => `<meta property="${name}" content="${escapeMetadata(content)}">`).join('');
  }
}
const fence = '`'.repeat(3);
const metadata = `${fence}rbel string bind=site/page-title\n${title}\n${fence}\n\n${fence}rbel string bind=site/title-suffix\n · Randall Bennett\n${fence}\n\n${fence}rbel string bind=site/page-head\n${pageHead}\n${fence}\n\n${fence}rbel string bind=site/nav-project\n\n${fence}\n\n${fence}rbel string bind=site/nav-writing\n\n${fence}\n\n${fence}rbel string bind=site/footer-content\n<span>Randall Bennett</span><span><a href="/projects">Projects</a> · <a href="/projects.json">Project data</a></span>\n${fence}\n`;
const layout = await Deno.readTextFile(new URL('./layout.rbel.md', import.meta.url));
// The shared layout inserts its argument exactly once. Keep large articles in
// the host: transferring them through the Wasm text bridge is very slow.
const slot = `RBEL_CONTENT_${crypto.randomUUID().replaceAll('-', '')}`;
let html = legacyLayout
  ? runtime.evaluateDocumentText('page.rbel.md', source, 'site/render', content)
  : runtime.evaluateDocumentsText([['metadata.rbel.md', metadata], ['page.rbel.md', source], ['layout.rbel.md', layout]], 'site/layout', slot);
if (typeof html !== 'string') throw Error('RBel layout must return text');
if (!legacyLayout) {
  if (html.split(slot).length !== 2) throw Error('Shared RBel layout must include its content exactly once');
  html = html.replace(slot, () => content);
}
if (typeof html !== 'string' || !/^<!doctype html>/i.test(html) || !/<\/head\s*>/i.test(html) || !/<\/body\s*>/i.test(html)) throw Error('RBel layout must produce a complete HTML page');
const withStyle = html.replace(/<\/head\s*>/i, '<link rel="stylesheet" href="/_rbel/style.css"></head>');
const output = withStyle.replace(/<\/body\s*>/i, '<script type="module" src="/_rbel/main.js"></script></body>');
await Deno.writeTextFile(outputPath, output);
