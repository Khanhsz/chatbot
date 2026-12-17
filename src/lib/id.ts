/** Id ngắn, ngẫu nhiên, hợp lệ trong đường dẫn và JSON: tiền tố + 10 ký tự base36. */
export function newId(prefix: string): string {
  const bytes = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  return `${prefix}-${n.toString(36).padStart(10, '0').slice(-10)}`;
}

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
