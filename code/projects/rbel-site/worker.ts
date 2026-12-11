import { RbelRuntime } from './runtime.ts';
const scope = self as unknown as { onmessage: ((event: MessageEvent<{expression: string; sourceUrl: string}>) => void) | null; postMessage(message: unknown): void };
scope.onmessage = async (event: MessageEvent<{expression: string; sourceUrl: string}>) => {
  try {
    const [wasm, source] = await Promise.all([
      fetch(new URL('/_rbel/rbel.wasm', import.meta.url)).then(r => { if (!r.ok) throw Error('Unable to load RBel'); return r.arrayBuffer(); }),
      fetch(new URL(event.data.sourceUrl, import.meta.url)).then(r => { if (!r.ok) throw Error('Unable to load example'); return r.text(); }),
    ]);
    const runtime = await RbelRuntime.create(wasm);
    scope.postMessage({ result: runtime.evaluateDocument('page.rbel.md', source, event.data.expression) });
  } catch (error) { scope.postMessage({ error: error instanceof Error ? error.message : String(error) }); }
};
