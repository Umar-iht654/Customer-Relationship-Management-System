/**
 * The record/edit interaction form: values, validation and conversion to API requests.
 * Rules mirror the API's (Backend/src/modules/contact-history/contactHistory.schemas.ts).
 * Dates are entered as wall-clock time in the user's account time zone.
 */
import type {
  ContactHistoryEntry,
  ContactType,
  CreateContactHistoryRequest,
  UpdateContactHistoryRequest,
} from '../../api/types.ts';
import { fromZonedInput, toZonedInput } from '../../lib/timezone.ts';

export interface InteractionFormValues {
  type: ContactType;
  /** "YYYY-MM-DDTHH:mm" in the account time zone. */
  date: string;
  summary: string;
  outcome: string;
}
export type InteractionField = keyof InteractionFormValues;
export type InteractionErrors = Partial<Record<InteractionField, string>>;

export const INTERACTION_LIMITS = { summary: 2000, outcome: 1000 } as const;
/** The API allows a few minutes' clock skew; so do we. */
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;
const EARLIEST = Date.UTC(1900, 0, 1);

export function emptyInteraction(timeZone: string, now = new Date()): InteractionFormValues {
  return { type: 'CALL', date: toZonedInput(now, timeZone), summary: '', outcome: '' };
}

export function valuesFromEntry(
  entry: ContactHistoryEntry,
  timeZone: string,
): InteractionFormValues {
  return {
    type: entry.type,
    date: toZonedInput(entry.contactDate, timeZone),
    summary: entry.summary,
    outcome: entry.outcome ?? '',
  };
}

export function validateInteraction(
  values: InteractionFormValues,
  timeZone: string,
  now = new Date(),
): InteractionErrors {
  const errors: InteractionErrors = {};
  const summary = values.summary.trim();
  if (!summary) errors.summary = 'Describe what happened';
  else if (summary.length > INTERACTION_LIMITS.summary)
    errors.summary = `Keep the summary to ${INTERACTION_LIMITS.summary} characters or fewer`;

  if (values.outcome.trim().length > INTERACTION_LIMITS.outcome)
    errors.outcome = `Keep the outcome to ${INTERACTION_LIMITS.outcome} characters or fewer`;

  const date = fromZonedInput(values.date, timeZone);
  if (!date) errors.date = 'Enter the date and time it happened';
  else if (date.getTime() > now.getTime() + FUTURE_TOLERANCE_MS)
    errors.date = "Can't be in the future";
  else if (date.getTime() < EARLIEST) errors.date = 'Must be after 1900';

  return errors;
}

export function toCreateInteraction(
  values: InteractionFormValues,
  timeZone: string,
): CreateContactHistoryRequest {
  const outcome = values.outcome.trim();
  return {
    type: values.type,
    summary: values.summary.trim(),
    ...(outcome && { outcome }),
    contactDate: fromZonedInput(values.date, timeZone)!.toISOString(),
  };
}

/** Only the fields that changed (a cleared outcome is sent as null), or null if none did. */
export function toUpdateInteraction(
  values: InteractionFormValues,
  original: ContactHistoryEntry,
  timeZone: string,
): UpdateContactHistoryRequest | null {
  const changes: UpdateContactHistoryRequest = {};
  if (values.type !== original.type) changes.type = values.type;
  if (values.summary.trim() !== original.summary) changes.summary = values.summary.trim();
  const outcome = values.outcome.trim() || null;
  if (outcome !== original.outcome) changes.outcome = outcome;
  // Compared to the minute, as shown: re-saving doesn't drop the original's seconds.
  if (values.date !== toZonedInput(original.contactDate, timeZone)) {
    changes.contactDate = fromZonedInput(values.date, timeZone)!.toISOString();
  }
  return Object.keys(changes).length > 0 ? changes : null;
}
