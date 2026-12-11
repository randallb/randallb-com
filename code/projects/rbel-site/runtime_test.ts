import { RbelRuntime } from './runtime.ts';
const path = Deno.env.get('RBEL_WASM') ?? new URL('./rbel.wasm', import.meta.url);
const wasm = await Deno.readFile(path);
Deno.test('loads a literate document and evaluates its definitions', async () => {
  const runtime = await RbelRuntime.create(wasm);
  const source = 'Prose\n\n```rbel code\n(def square (n) (* n n))\n```\n';
  if (runtime.evaluateDocument('test.rbel.md', source, '(square 7)') !== 49) throw Error('wrong result');
  try { runtime.evaluateDocument('test.rbel.md', source, '(missing-function 2)'); throw Error('missing error'); }
  catch (error) { if (!String(error).includes('missing-function')) throw error; }
});
Deno.test('document receiver preserves raw multiline UTF-8 text', async () => {
  const runtime = await RbelRuntime.create(wasm);
  const source = '```rbel code\n(def identity-text (x) x)\n```\n';
  const text = 'one\ntwo "quoted" café 🚀\\';
  if (runtime.evaluateDocumentText('test.rbel.md', source, 'identity-text', text) !== text) throw Error('text changed');
});

Deno.test('loads multiple literate documents into the same rendering environment', async () => {
  const runtime = await RbelRuntime.create(wasm);
  const docs: [string,string][] = [
    ['page.rbel.md', '```rbel code\n(def greeting () "hello")\n```\n'],
    ['layout.rbel.md', '```rbel code\n(def surround (value) (append (greeting) value))\n```\n'],
  ];
  if (runtime.evaluateDocumentsText(docs, 'surround', ' world') !== 'hello world') throw Error('documents did not share definitions');
});

Deno.test('page session retains user definitions and reset starts fresh', async () => {
  const wasm = await Deno.readFile(new URL('./rbel.wasm', import.meta.url));
  const source = '```rbel code\n(def square (x) (* x x))\n```\n';
  const session = await RbelRuntime.create(wasm);
  session.startSession('page.rbel.md', source);
  if (session.evaluateSession('(square 7)') !== 49) throw Error('page definition missing');
  if (session.evaluateSession('(set n 13)') !== 13 || session.evaluateSession('n') !== 13) throw Error('session state missing');
  const fresh = await RbelRuntime.create(wasm);
  fresh.startSession('page.rbel.md', source);
  try { fresh.evaluateSession('n'); throw Error('reset retained state'); }
  catch (error) { if (!String(error).includes('unbound')) throw error; }
});
