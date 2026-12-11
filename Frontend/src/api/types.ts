/**
 * Readable names for the generated OpenAPI types. Import API types from here rather than
 * from schema.gen.ts, and add an alias when a feature needs a new one.
 */
import type { components, operations, paths } from './schema.gen.ts';

export type { components, operations, paths };
export type Schemas = components['schemas'];

/** Query-string parameters of a GET endpoint, e.g. `QueryParams<'/customers'>`. */
export type QueryParams<P extends keyof paths> = paths[P] extends {
  get: { parameters: { query?: infer Q } };
}
  ? NonNullable<Q>
  : never;

export type User = Schemas['User'];
export type AuthResult = Schemas['AuthResult'];
export type LoginRequest = Schemas['LoginRequest'];
export type RegisterRequest = Schemas['RegisterRequest'];
export type ErrorResponse = Schemas['ErrorResponse'];
export type PaginationMeta = Schemas['PaginationMeta'];
export type CursorMeta = Schemas['CursorMeta'];

export type Customer = Schemas['Customer'];
export type CustomerStatus = Customer['status'];
export type CustomerSource = Customer['source'];
export type CustomerListParams = QueryParams<'/customers'>;
export type CreateCustomerRequest = Schemas['CreateCustomerRequest'];
export type UpdateCustomerRequest = Schemas['UpdateCustomerRequest'];
export type DuplicateEmailWarning = Schemas['DuplicateEmailWarning'];

export type ContactHistoryEntry = Schemas['ContactHistoryEntry'];
export type ContactType = ContactHistoryEntry['type'];
export type CreateContactHistoryRequest = Schemas['CreateContactHistoryRequest'];
export type UpdateContactHistoryRequest = Schemas['UpdateContactHistoryRequest'];
export type TimelineParams = QueryParams<'/customers/{customerId}/contact-history'>;

export type Note = Schemas['Note'];
export type CreateNoteRequest = Schemas['CreateNoteRequest'];
export type UpdateNoteRequest = Schemas['UpdateNoteRequest'];

export type Reminder = Schemas['Reminder'];
export type ReminderCounts = Schemas['ReminderCounts'];
export type ReminderView = NonNullable<QueryParams<'/reminders'>['view']>;
export type CreateReminderRequest = Schemas['CreateReminderRequest'];
export type UpdateReminderRequest = Schemas['UpdateReminderRequest'];

export type Session = Schemas['Session'];
export type UpdateProfileRequest = Schemas['UpdateProfileRequest'];
export type ChangePasswordRequest = Schemas['ChangePasswordRequest'];

export type CustomerStats = Schemas['CustomerStats'];
export type ContactStats = Schemas['ContactStats'];
export type ActivityItem = Schemas['ActivityItem'];
export type TimeSeries = Schemas['TimeSeries'];
export type PeriodComparison = Schemas['PeriodComparison'];
export type DashboardPeriodKey = Schemas['DashboardPeriod']['key'];
export type Granularity = Schemas['DashboardPeriod']['granularity'];
