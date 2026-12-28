export interface CappedBody {
  bytes: Buffer;
  /** True when the body was longer than the cap and the remainder was discarded. */
  truncated: boolean;
}

/** Reads at most `maxBytes` from a response body, then cancels the rest of the transfer. */
export async function readCapped(response: Response, maxBytes: number): Promise<CappedBody> {
  if (!response.body) return { bytes: Buffer.alloc(0), truncated: false };

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let truncated = false;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      chunks.push(value);
      if (received > maxBytes) {
        truncated = true;
        break;
      }
    }
  } finally {
    if (truncated) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }

  const all = Buffer.concat(chunks);
  return { bytes: truncated ? all.subarray(0, maxBytes) : all, truncated };
}

/** Releases a response whose body we do not need. */
export async function discardBody(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}

/** Git's own heuristic: a NUL byte in the first 8 KB means binary. */
export function looksBinary(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.byteLength, 8000);
  for (let i = 0; i < limit; i++) if (bytes[i] === 0) return true;
  return false;
}
