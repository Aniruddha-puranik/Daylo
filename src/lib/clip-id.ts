/**
 * Stable short id for a narration line (32-bit FNV-1a, hex). The voice generator and the app both use it, so a
 * line's audio file is found from its text alone and editing a line naturally points it at a new file.
 */
export function clipId(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
