import { RbelRuntime } from './runtime.ts';

const wasm = await Deno.readFile(Deno.env.get('RBEL_WASM') ?? new URL('./rbel.wasm', import.meta.url));
const source = '```rbel code\n(set sentinel 1)\n(def square (n) (* n n))\n```\n\n```rbel example\n(set sentinel 9)\n=>\n9\n```\n';

Deno.test('document REPL loads definitions without running examples and retains state', async () => {
  const runtime = await RbelRuntime.create(wasm);
  runtime.documentReplInit(source);
  const run = (input: string) => runtime.documentReplSubmit(input);
  for (const [input, expected] of [['sentinel', '=> 1'], ['(square 7)', '=> 49'], ["\'hello", '=> hello'], ['(list 1 2 3)', '=> (1 2 3)'], ['(set n 41)', '=> 41'], ['(+ n 1)', '=> 42']]) {
    const got = run(input).lines.join('\n');
    if (got !== expected) throw new Error(`${input}: ${got}`);
  }
  const incomplete = run('(list 1');
  if (incomplete.editing !== '(list 1' || !incomplete.lines.includes('Incomplete Bel form')) throw new Error('incomplete input lost');
  if (run('(list 1 2)').lines.join('\n') !== '=> (1 2)') throw new Error('incomplete input failed to resume');
  const stdout = run('(do (rbel/write-text "hello" rbel/stdout) (+ 1 2))').lines.join('\n');
  if (!stdout.includes('hello') || !stdout.includes('=> 3')) throw new Error('output or result missing');
  if (run('```').prompt !== 'rbel md> ') throw new Error('prose mode missing');
  if (run('```rbel string').prompt !== 'rbel string> ') throw new Error('string mode missing');
});
