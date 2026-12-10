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

export type ContactHistoryEntry = Schemas['ContactHistoryEntry'];
