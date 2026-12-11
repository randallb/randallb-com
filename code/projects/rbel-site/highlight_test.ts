import { highlightCode, highlightSource } from './highlight.ts';
function expect(condition: boolean, message: string) { if (!condition) throw Error(message); }
Deno.test('classifies clear data and code without coloring quoted code as executable', () => {
  const input = `(def square (x) (* x x))\n(list 'if '(a (if 4 "hi")) 12 ; note\n value)`;
  const p = highlightCode(input);
  expect(p.map(x=>x.text).join('') === input, 'source changed');
  expect(p.some(x=>x.text==='def' && x.kind==='code'), 'definition not code');
  expect(p.filter(x=>x.text==='if').every(x=>x.kind==='data'), 'quoted if misclassified');
  expect(p.some(x=>x.text==='"hi"' && x.kind==='data'), 'string not data');
  expect(p.some(x=>x.text==='value' && x.kind==='neutral'), 'ambiguous name colored');
  expect(p.some(x=>x.text==='; note' && x.kind==='syntax'), 'comment not quiet');
});
Deno.test('keeps complete source and distinguishes RBel string blocks', () => {
  const source = '# Example\n\n```rbel string bind=message\nHello <world>\n```\n\n```rbel code\n(def say () "hello")\n```\n';
  const p = highlightSource(source);
  expect(p.map(x=>x.text).join('') === source, 'source changed');
  expect(p.some(x=>x.text.includes('Hello <world>') && x.kind==='data'), 'string body not data');
  expect(p.some(x=>x.text==='def' && x.kind==='code'), 'code fence not highlighted');
});

Deno.test('does not present parameters or quoted multiline forms as executable code', () => {
  const source = "```rbel code\n(fn (if) if)\n'(a\n (if 1 2 3))\n```\n";
  const parts = highlightSource(source);
  expect(parts.map(p => p.text).join('') === source, 'source changed');
  const words = parts.filter(p => p.text === 'if');
  expect(words.length === 3, 'missing if tokens');
  expect(words[0].kind === 'neutral' && words[1].kind === 'neutral', 'parameter or name was called code');
  expect(words[2].kind === 'data', 'multiline quoted form was not data');
});
