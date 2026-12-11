import type { CustomerSource, CustomerStatus } from '../../api/types.ts';

/** Pipeline stages in pipeline order, with display labels. */
export const STATUS_LABELS: Record<CustomerStatus, string> = {
  NEW_LEAD: 'New lead',
  CONTACTED: 'Contacted',
  INTERESTED: 'Interested',
  PROPOSAL_SENT: 'Proposal sent',
  WON: 'Won',
  LOST: 'Lost',
};
export const STATUSES = Object.keys(STATUS_LABELS) as CustomerStatus[];

/**
 * Stage colours, from early (cool) to late (warm, then green for won). They help scanning
 * a list or a chart; the text label always carries the meaning.
 */
export const STATUS_STYLES: Record<CustomerStatus, string> = {
  NEW_LEAD: 'bg-sky-50 text-sky-800',
  CONTACTED: 'bg-indigo-50 text-indigo-700',
  INTERESTED: 'bg-violet-50 text-violet-700',
  PROPOSAL_SENT: 'bg-amber-50 text-amber-800',
  WON: 'bg-emerald-50 text-emerald-700',
  LOST: 'bg-surface-muted text-fg-muted',
};

/** The stage's dot / bar colour (a background class). */
export const STATUS_DOT: Record<CustomerStatus, string> = {
  NEW_LEAD: 'bg-sky-500',
  CONTACTED: 'bg-indigo-500',
  INTERESTED: 'bg-violet-500',
  PROPOSAL_SENT: 'bg-amber-500',
  WON: 'bg-emerald-500',
  LOST: 'bg-stone-400',
};

export const SOURCE_LABELS: Record<CustomerSource, string> = {
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  INSTAGRAM: 'Instagram',
  EMAIL: 'Email',
  PHONE: 'Phone',
  WALK_IN: 'Walk-in',
  OTHER: 'Other',
};
export const SOURCES = Object.keys(SOURCE_LABELS) as CustomerSource[];

export const isStatus = (value: unknown): value is CustomerStatus =>
  typeof value === 'string' && value in STATUS_LABELS;
export const isSource = (value: unknown): value is CustomerSource =>
  typeof value === 'string' && value in SOURCE_LABELS;
