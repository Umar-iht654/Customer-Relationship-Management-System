import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Kbd } from '../../components/ui/Kbd.tsx';
import { cn } from '../../lib/cn.ts';
import { MOD_KEY } from '../../lib/platform.ts';
import { NOTE_COUNT_FROM, NOTE_MAX_LENGTH, normalizeNote, validateNote } from './noteForm.ts';

interface NoteEditorProps {
  /** The accessible name of the text box. */
  label: string;
  initialValue?: string;
  placeholder?: string;
  submitLabel: string;
  pending: boolean;
  /** The error from the last save attempt, if it failed. */
  serverError?: unknown;
  /** Resolves when saved; the editor then clears itself (unless it's being closed). */
  onSubmit: (content: string) => Promise<unknown>;
  onCancel?: () => void;
  autoFocus?: boolean;
}

/**
 * A multiline note box: Enter adds a line, Ctrl/⌘+Enter saves, Escape cancels an edit.
 * The text is checked with the API's rules before sending.
 */
export function NoteEditor({
  label,
  initialValue = '',
  placeholder,
  submitLabel,
  pending,
  serverError,
  onSubmit,
  onCancel,
  autoFocus,
}: NoteEditorProps) {
  const [text, setText] = useState(initialValue);
  const [error, setError] = useState<string>();
  const errorId = useId();
  // Set synchronously, unlike the `pending` prop (which only updates on the next render),
  // so a second submit in the same moment is ignored.
  const saving = useRef(false);
  const length = normalizeNote(text).length;
  const message = error ?? (serverError ? getErrorMessage(serverError) : undefined);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const problem = validateNote(text);
    setError(problem);
    if (problem || pending || saving.current) return;
    saving.current = true;
    try {
      await onSubmit(normalizeNote(text));
      if (!onCancel) setText(''); // the composer starts afresh; an edit box closes instead
    } catch {
      // Shown from `serverError`; the text stays so nothing typed is lost.
    } finally {
      saving.current = false;
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    } else if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-2">
      <textarea
        aria-label={label}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? errorId : undefined}
        value={text}
        placeholder={placeholder}
        autoFocus={autoFocus}
        rows={3}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(undefined);
        }}
        onKeyDown={onKeyDown}
        className="block max-h-80 min-h-20 w-full resize-y rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm leading-relaxed text-fg shadow-xs transition-[border-color,box-shadow] [field-sizing:content] placeholder:text-fg-subtle hover:border-fg-faint focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none aria-invalid:border-danger"
      />
      {message && (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {message}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs text-fg-subtle">
          {length >= NOTE_COUNT_FROM ? (
            <span className={cn('tabular-nums', length > NOTE_MAX_LENGTH && 'text-danger')}>
              {length.toLocaleString()} / {NOTE_MAX_LENGTH.toLocaleString()}
            </span>
          ) : (
            <span className="hidden items-center gap-1 sm:flex">
              <Kbd>{MOD_KEY}</Kbd>
              <Kbd>↵</Kbd> to save
            </span>
          )}
        </span>
        <div className="flex gap-1.5">
          {onCancel && (
            <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={pending || (!onCancel && length === 0)}
          >
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
