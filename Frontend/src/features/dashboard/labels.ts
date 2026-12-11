import { CalendarDays, CircleDot, type LucideIcon, Mail, MessageSquare, Phone } from 'lucide-react';
import type { ContactType } from '../../api/types.ts';

export const CONTACT_TYPES: Record<ContactType, { label: string; icon: LucideIcon }> = {
  CALL: { label: 'Call', icon: Phone },
  EMAIL: { label: 'Email', icon: Mail },
  MEETING: { label: 'Meeting', icon: CalendarDays },
  MESSAGE: { label: 'Message', icon: MessageSquare },
  OTHER: { label: 'Interaction', icon: CircleDot },
};
