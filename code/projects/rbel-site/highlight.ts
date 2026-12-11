/** Visual classifications, preserving every character of the input. */
export type Part = { text: string; kind: 'data' | 'code' | 'syntax' | 'neutral' };
const forms = new Set(['def', 'fn', 'macro', 'if', 'let', 'do', 'set']);
const delimiter = (c: string) => !c || /[\s()\[\]{}'";,`]/u.test(c);

export function highlightCode(input: string): Part[] {
  const out: Part[] = [];
  const add = (text: string, kind: Part['kind']) => { if (text) out.push({ text, kind }); };
  let i = 0, quotedNext = false;
  const stack: { quoted: boolean; first: boolean }[] = [];
  while (i < input.length) {
    const start = i, ch = input[i], quoted = stack.some(frame => frame.quoted);
    if (/\s/u.test(ch)) { while (i < input.length && /\s/u.test(input[i])) i++; add(input.slice(start,i), 'neutral'); continue; }
    if (ch === ';') { while (i < input.length && input[i] !== '\n') i++; add(input.slice(start,i), 'syntax'); continue; }
    if (ch === '"') {
      i++; let closed = false;
      while (i < input.length) { if (input[i] === '\\') { i += Math.min(2,input.length-i); continue; } if (input[i++] === '"') { closed = true; break; } }
      add(input.slice(start,i), closed ? 'data' : 'neutral'); quotedNext = false;
      if (stack.length) stack[stack.length - 1].first = false;
      continue;
    }
    if (ch === "'") { i++; add(ch,'syntax'); quotedNext = true; continue; }
    if (ch === '(') {
      i++; add(ch,'syntax');
      if (stack.length) stack[stack.length - 1].first = false;
      stack.push({ quoted: quoted || quotedNext, first: true }); quotedNext = false; continue;
    }
    if (ch === ')') { i++; add(ch,'syntax'); stack.pop(); quotedNext = false; continue; }
    if ('[]{}'.includes(ch)) { i++; add(ch,'syntax'); quotedNext = false; continue; }
    if (ch === '\\') { i++; if (i<input.length) { i++; while (i<input.length && !delimiter(input[i])) i++; } add(input.slice(start,i),'data'); quotedNext = false; if(stack.length) stack[stack.length-1].first=false; continue; }
    if ('`,'.includes(ch)) { i++; add(ch,'syntax'); quotedNext = false; if(stack.length) stack[stack.length-1].first=false; continue; }
    while (i < input.length && !delimiter(input[i])) i++;
    if (i === start) { add(input[i++], 'neutral'); continue; }
    const token = input.slice(start,i);
    const isNumber = /^[+-]?(?:\d+(?:\/\d+)?|\d*\.\d+)$/u.test(token);
    const first = stack.length > 0 && stack[stack.length-1].first;
    const kind = quoted || quotedNext || isNumber ? 'data' : first && stack.length === 1 && forms.has(token) ? 'code' : 'neutral';
    add(token, kind); quotedNext = false; if(stack.length) stack[stack.length-1].first=false;
  }
  // Quasiquote and unquote require reader-aware analysis; avoid claiming code there.
  return /[`]/u.test(input) ? out.map(p => p.kind === 'code' ? {...p,kind:'neutral'} : p) : out;
}

/** Highlight source fences conservatively; leave other Markdown intact. */
export function highlightSource(input: string): Part[] {
  const parts: Part[] = []; let fence: {char: string; length: number; kind: 'code' | 'string' | 'other'} | undefined;
  let code = '';
  const flush = () => { if (code) { parts.push(...highlightCode(code)); code = ''; } };
  for (const line of input.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    if (fence) {
      const closing = line.match(/^ {0,3}(`+|~+)[ \t]*(?:\r?\n)?$/);
      if (closing && closing[1][0] === fence.char && closing[1].length >= fence.length) { flush(); parts.push({text:line,kind:'syntax'}); fence=undefined; }
      else if (fence.kind === 'code') code += line;
      else parts.push({text:line,kind:fence.kind === 'string' ? 'data' : 'neutral'});
    } else {
      const opening = line.match(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)(?:\r?\n)?$/);
      if (!opening) { parts.push({text:line,kind:'neutral'}); continue; }
      const args = opening[2].trim().split(/\s+/);
      const rbel = args[0] === 'rbel';
      const string = args.some(a => a === 'string' || a === 'type=string');
      fence = {char:opening[1][0],length:opening[1].length,kind:rbel ? string ? 'string':'code' : 'other'};
      parts.push({text:line,kind:'syntax'});
    }
  }
  flush();
  return parts;
}
