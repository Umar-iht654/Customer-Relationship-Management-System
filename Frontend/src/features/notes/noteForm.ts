/**
 * Note text rules, mirroring the API (Backend/src/modules/notes/note.schemas.ts): line
 * breaks are kept, Windows line endings become `\n`, the ends are trimmed, and the result
 * must be 1 to 10,000 characters. The API validates again; this just answers early.
 */
export const NOTE_MAX_LENGTH = 10_000;

/** Show the character count once the note gets this close to the limit. */
export const NOTE_COUNT_FROM = NOTE_MAX_LENGTH - 500;

export function normalizeNote(text: string): string {
  return text.replace(/\r\n?/g, '\n').trim();
}

/** An error to show, or undefined if the note can be saved. */
export function validateNote(text: string): string | undefined {
  const content = normalizeNote(text);
  if (!content) return 'Write something first';
  if (content.length > NOTE_MAX_LENGTH) {
    return `Keep it under ${NOTE_MAX_LENGTH.toLocaleString()} characters (${(
      content.length - NOTE_MAX_LENGTH
    ).toLocaleString()} over)`;
  }
  return undefined;
}

/** Whether an edit actually changes the note (the API treats an unchanged save as a no-op). */
export function isNoteChanged(original: string, text: string): boolean {
  return normalizeNote(text) !== original;
}
