/** Minimal, synchronous host for self-contained RBel evaluations. */
export class RbelRuntime {
  private constructor(private readonly instance: WebAssembly.Instance) {}

  static async create(bytes: BufferSource): Promise<RbelRuntime> {
    let memory: WebAssembly.Memory;
    const view = () => new DataView(memory.buffer);
    const wasi = new Proxy<Record<string, (...args: number[]) => number>>({}, {
      get(_target, name) {
        if (name === 'random_get') return (ptr: number, len: number) => {
          const target = new Uint8Array(memory.buffer, ptr, len);
          for (let i = 0; i < len; i += 65536) crypto.getRandomValues(target.subarray(i, i + 65536));
          return 0;
        };
        if (name === 'args_sizes_get' || name === 'environ_sizes_get') return (a: number, b: number) => {
          view().setUint32(a, 0, true); view().setUint32(b, 0, true); return 0;
        };
        if (name === 'args_get' || name === 'environ_get') return () => 0;
        if (name === 'clock_time_get') return (_id: number, _precision: bigint, out: number) => {
          view().setBigUint64(out, BigInt(Date.now()) * 1000000n, true); return 0;
        };
        if (name === 'proc_exit') return (code: number) => { throw new Error(`WASI exit ${code}`); };
        return () => 8;
      },
    });
    const result = await WebAssembly.instantiate(bytes, {
      wasi_snapshot_preview1: wasi,
      rbel_host: { call: () => -2147483648 },
    });
    memory = result.instance.exports.memory as WebAssembly.Memory;
    return new RbelRuntime(result.instance);
  }

  documentReplInit(source: string): {prompt: string; editing: string} {
    return this.documentReplCall('rbel_document_repl_init', source) as {prompt: string; editing: string};
  }

  documentReplSubmit(text: string): {action: string; prompt: string; editing: string; lines: string[]} {
    return this.documentReplCall('rbel_document_repl_submit', text) as {action: string; prompt: string; editing: string; lines: string[]};
  }

  private documentReplCall(name: 'rbel_document_repl_init' | 'rbel_document_repl_submit', value: string): unknown {
    const e = this.instance.exports as unknown as {
      memory: WebAssembly.Memory; rbel_alloc(n: number): number; rbel_free(p: number, n: number): void;
      rbel_document_repl_init(p: number, n: number, o: number, cap: number): number;
      rbel_document_repl_submit(p: number, n: number, o: number, cap: number): number;
    };
    const input = new TextEncoder().encode(value), capacity = 1024 * 1024;
    const ptr = e.rbel_alloc(input.length + capacity);
    try {
      new Uint8Array(e.memory.buffer, ptr, input.length).set(input);
      const length = e[name](ptr, input.length, ptr + input.length, capacity);
      if (length === -2147483648) throw new Error('RBel input or output exceeded its limit');
      const result = new TextDecoder('utf-8', {fatal:true}).decode(new Uint8Array(e.memory.buffer, ptr + input.length, Math.abs(length)));
      if (length < 0) throw new Error(result);
      return JSON.parse(result);
    } finally { e.rbel_free(ptr, input.length + capacity); }
  }

  startSession(name: string, source: string): void {
    const exports = this.instance.exports as unknown as { rbel_enable_reuse(): void };
    exports.rbel_enable_reuse();
    this.evaluateDocumentText(name, source, '(fn (x) x)', '');
  }

  evaluateSession(expression: string): unknown {
    const e = this.instance.exports as unknown as {
      memory: WebAssembly.Memory; rbel_alloc(n: number): number; rbel_free(p: number, n: number): void;
      rbel_eval(p: number, n: number, o: number, cap: number): number;
    };
    const input = new TextEncoder().encode(expression), capacity = 1024 * 1024;
    const ptr = e.rbel_alloc(input.length + capacity);
    try {
      new Uint8Array(e.memory.buffer, ptr, input.length).set(input);
      const length = e.rbel_eval(ptr, input.length, ptr + input.length, capacity);
      if (length === -2147483648) throw new Error('RBel input or output exceeded its limit');
      const output = new TextDecoder('utf-8', {fatal:true}).decode(new Uint8Array(e.memory.buffer, ptr + input.length, Math.abs(length)));
      if (length < 0) throw new Error(output);
      return JSON.parse(output);
    } finally { e.rbel_free(ptr, input.length + capacity); }
  }

  evaluateDocument(name: string, source: string, expression: string): unknown {
    return this.invoke([[name, source]], expression);
  }

  evaluateDocumentText(name: string, source: string, receiver: string, text: string): unknown {
    return this.invoke([[name, source]], receiver, text);
  }

  evaluateDocumentsText(documents: [string, string][], receiver: string, text: string): unknown {
    return this.invoke(documents, receiver, text);
  }

  private invoke(documents: [string, string][], expression: string, text?: string): unknown {
    const encoder = new TextEncoder();
    const field = (text: string) => {
      const bytes = encoder.encode(text), value = new Uint8Array(4 + bytes.length);
      new DataView(value.buffer).setUint32(0, bytes.length, true); value.set(bytes, 4); return value;
    };
    const fields = [...documents.flatMap(([name, source]) => [field(name), field(source)]), field(expression), ...(text === undefined ? [] : [encoder.encode(text)])];
    const size = 4 + fields.reduce((sum, item) => sum + item.length, 0);
    const data = new Uint8Array(size); new DataView(data.buffer).setUint32(0, documents.length, true);
    let offset = 4; for (const field of fields) { data.set(field, offset); offset += field.length; }
    const e = this.instance.exports as unknown as {
      memory: WebAssembly.Memory; rbel_alloc(n: number): number; rbel_free(p: number, n: number): void;
      rbel_eval_documents(p: number, n: number, o: number, cap: number): number;
      rbel_eval_documents_text(p: number, n: number, o: number, cap: number): number;
    };
    const capacity = 1024 * 1024, ptr = e.rbel_alloc(size + capacity);
    try {
      new Uint8Array(e.memory.buffer, ptr, size).set(data);
      const length = (text === undefined ? e.rbel_eval_documents : e.rbel_eval_documents_text)(ptr, size, ptr + size, capacity);
      if (length === -2147483648) throw new Error('RBel input or output exceeded its limit');
      const output = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(e.memory.buffer, ptr + size, Math.abs(length)));
      if (length < 0) throw new Error(output);
      return JSON.parse(output);
    } finally { e.rbel_free(ptr, size + capacity); }
  }
}
