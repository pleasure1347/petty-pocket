const hex = (n: number, length: number) => (n >>> 0).toString(16).padStart(8, '0').slice(-length);

/** A random UUID. `crypto.randomUUID` is missing on plain http pages, so this builds one from random bytes. */
export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const s = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

/**
 * The same UUID every time for the same text. Two devices that confirm the same bill while
 * offline create one row, not two.
 */
export function idFrom(text: string): string {
  const parts = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((seed) => {
    let h = seed;
    for (let i = 0; i < text.length; i++) {
      h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
      h ^= h >>> 15;
    }
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return h ^ (h >>> 13);
  }) as [number, number, number, number];
  const [a, b, c, d] = parts;
  return `${hex(a, 8)}-${hex(b >>> 16, 4)}-8${hex(b, 3)}-a${hex(c >>> 16, 3)}-${hex(c, 4)}${hex(d, 8)}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: unknown): value is string => typeof value === 'string' && UUID_RE.test(value);
