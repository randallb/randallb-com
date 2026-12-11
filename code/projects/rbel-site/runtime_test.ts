import { RbelRuntime } from './runtime.ts';
const path = Deno.env.get('RBEL_WASM');
if (!path) throw Error('Set RBEL_WASM to the built bridge');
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
