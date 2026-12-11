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

/** Badge tints per stage. They help scanning a list; the text label carries the meaning. */
export const STATUS_STYLES: Record<CustomerStatus, string> = {
  NEW_LEAD: 'bg-blue-50 text-blue-700 ring-blue-600/15',
  CONTACTED: 'bg-indigo-50 text-indigo-700 ring-indigo-600/15',
  INTERESTED: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  PROPOSAL_SENT: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  WON: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  LOST: 'bg-slate-100 text-slate-600 ring-slate-500/15',
};

/** The text colour alone (for icons beside a stage). */
export const STATUS_TEXT: Record<CustomerStatus, string> = {
  NEW_LEAD: 'text-blue-700',
  CONTACTED: 'text-indigo-700',
  INTERESTED: 'text-violet-700',
  PROPOSAL_SENT: 'text-amber-800',
  WON: 'text-emerald-700',
  LOST: 'text-slate-600',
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
