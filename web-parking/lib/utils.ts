export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | { [key: string]: boolean | null | undefined };

function toClassString(input: ClassValue): string {
  if (!input && input !== 0) return "";
  if (typeof input === "string" || typeof input === "number") {
    return String(input);
  }
  if (Array.isArray(input)) {
    const parts: string[] = [];
    for (const item of input) {
      const resolved = toClassString(item);
      if (resolved) parts.push(resolved);
    }
    return parts.join(" ");
  }
  if (typeof input === "object") {
    const parts: string[] = [];
    for (const [key, enabled] of Object.entries(input)) {
      if (enabled) parts.push(key);
    }
    return parts.join(" ");
  }
  return "";
}

/**
 * Merges conditional class names (strings, arrays, and `{ class: condition }` maps)
 * without external dependencies.
 */
export function cn(...inputs: ClassValue[]): string {
  const parts: string[] = [];
  for (const input of inputs) {
    const resolved = toClassString(input);
    if (resolved) parts.push(resolved);
  }
  return parts.join(" ");
}
