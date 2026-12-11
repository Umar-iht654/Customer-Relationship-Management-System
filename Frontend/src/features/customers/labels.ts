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
