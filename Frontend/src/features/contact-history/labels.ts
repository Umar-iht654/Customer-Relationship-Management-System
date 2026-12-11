import { CalendarDays, CircleDot, type LucideIcon, Mail, MessageSquare, Phone } from 'lucide-react';
import type { ContactType } from '../../api/types.ts';

export const CONTACT_TYPES: Record<ContactType, { label: string; icon: LucideIcon }> = {
  CALL: { label: 'Call', icon: Phone },
  EMAIL: { label: 'Email', icon: Mail },
  MEETING: { label: 'Meeting', icon: CalendarDays },
  MESSAGE: { label: 'Message', icon: MessageSquare },
  OTHER: { label: 'Other', icon: CircleDot },
};

/** In the order they're offered (filters, the form). */
export const CONTACT_TYPE_KEYS = Object.keys(CONTACT_TYPES) as ContactType[];

export const isContactType = (value: unknown): value is ContactType =>
  typeof value === 'string' && value in CONTACT_TYPES;

/** "Call", "Meeting"... but "Interaction" for OTHER, which reads better in a sentence. */
export const contactTypeNoun = (type: ContactType) =>
  type === 'OTHER' ? 'Interaction' : CONTACT_TYPES[type].label;
