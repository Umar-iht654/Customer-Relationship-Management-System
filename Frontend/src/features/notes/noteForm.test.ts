import { describe, expect, it } from 'vitest';
import { isNoteChanged, NOTE_MAX_LENGTH, normalizeNote, validateNote } from './noteForm.ts';

describe('normalizeNote', () => {
  it('keeps inner line breaks and spacing, trims the ends, and unifies line endings', () => {
    expect(normalizeNote('  First line\r\n\r\n  indented\rlast \n\n')).toBe(
      'First line\n\n  indented\nlast',
    );
  });
});

describe('validateNote', () => {
  it('requires some text', () => {
    expect(validateNote('')).toBe('Write something first');
    expect(validateNote(' \n\t ')).toBe('Write something first');
    expect(validateNote('Hi')).toBeUndefined();
  });

  it('allows up to the limit, measured after trimming', () => {
    expect(validateNote('x'.repeat(NOTE_MAX_LENGTH))).toBeUndefined();
    expect(validateNote(`  ${'x'.repeat(NOTE_MAX_LENGTH)}  `)).toBeUndefined();
    expect(validateNote('x'.repeat(NOTE_MAX_LENGTH + 3))).toMatch(/3 over/);
  });
});

describe('isNoteChanged', () => {
  it('ignores differences the API would normalise away', () => {
    expect(isNoteChanged('Same', '  Same\n')).toBe(false);
    expect(isNoteChanged('Line 1\nLine 2', 'Line 1\r\nLine 2')).toBe(false);
    expect(isNoteChanged('Same', 'Different')).toBe(true);
  });
});
