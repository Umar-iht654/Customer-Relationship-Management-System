import { AppError } from '../../errors/AppError.js';
import { customerService } from '../customers/customer.service.js';
import { userRepository } from '../users/user.repository.js';
import {
  type ReminderFilters,
  type ReminderRecord,
  reminderRepository,
} from './reminder.repository.js';
import type {
  CreateReminderInput,
  ReminderListQuery,
  ReminderView,
  UpdateReminderInput,
} from './reminder.schemas.js';

const notFound = () => AppError.notFound('Reminder');

/** "Now" and the end of today in the user's account time zone. */
async function clockFor(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized();
  const now = new Date();
  return { now, endOfToday: await reminderRepository.endOfToday(user.timezone, now) };
}

/** The filters and order behind each view. */
function viewFilters(
  view: ReminderView,
  { now, endOfToday }: { now: Date; endOfToday: Date },
): { filters: ReminderFilters; order: 'asc' | 'desc' } {
  switch (view) {
    case 'overdue':
      return { filters: { completed: false, dueBefore: now }, order: 'asc' };
    case 'today':
      return { filters: { completed: false, dueFrom: now, dueBefore: endOfToday }, order: 'asc' };
    case 'upcoming':
      return { filters: { completed: false, dueFrom: endOfToday }, order: 'asc' };
    case 'completed':
      return { filters: { completed: true }, order: 'desc' };
    case 'all':
      return { filters: {}, order: 'asc' };
    case 'open':
      return { filters: { completed: false }, order: 'asc' };
  }
}

export const reminderService = {
  /** Reminders across the user's customers, or one customer's (404 if not theirs). */
  async list(userId: string, query: ReminderListQuery) {
    if (query.customerId) await customerService.get(userId, query.customerId);
    const { filters, order } = viewFilters(query.view, await clockFor(userId));
    const page = await reminderRepository.list(
      userId,
      { ...filters, customerId: query.customerId },
      { order, limit: query.limit, cursor: query.cursor },
    );
    return {
      items: page.items,
      meta: { limit: query.limit, hasMore: page.hasMore, nextCursor: page.nextCursor },
    };
  },

  /** How many reminders are in each view (for tab badges and the navigation). */
  async counts(userId: string, customerId?: string) {
    if (customerId) await customerService.get(userId, customerId);
    const clock = await clockFor(userId);
    const count = (view: ReminderView) =>
      reminderRepository.count(userId, { ...viewFilters(view, clock).filters, customerId });
    const [overdue, today, upcoming, completed] = await Promise.all([
      count('overdue'),
      count('today'),
      count('upcoming'),
      count('completed'),
    ]);
    return { overdue, today, upcoming, open: overdue + today + upcoming, completed };
  },

  async get(userId: string, id: string): Promise<ReminderRecord> {
    const reminder = await reminderRepository.findVisible(userId, id);
    if (!reminder) throw notFound();
    return reminder;
  },

  async create(
    userId: string,
    customerId: string,
    input: CreateReminderInput,
  ): Promise<ReminderRecord> {
    // Only the user's own, active customers can have reminders.
    await customerService.get(userId, customerId);
    return reminderRepository.create(userId, customerId, input);
  },

  async update(userId: string, id: string, input: UpdateReminderInput): Promise<ReminderRecord> {
    if (!(await reminderRepository.update(userId, id, input))) throw notFound();
    return this.get(userId, id);
  },

  async remove(userId: string, id: string): Promise<void> {
    if (!(await reminderRepository.softDelete(userId, id, new Date()))) throw notFound();
  },
};
