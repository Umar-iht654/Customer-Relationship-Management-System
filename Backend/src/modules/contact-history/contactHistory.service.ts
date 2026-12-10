import { AppError } from '../../errors/AppError.js';
import { customerService } from '../customers/customer.service.js';
import {
  type ContactHistoryRecord,
  contactHistoryRepository,
} from './contactHistory.repository.js';
import type {
  CreateContactHistoryInput,
  TimelineQuery,
  UpdateContactHistoryInput,
} from './contactHistory.schemas.js';

const notFound = () => AppError.notFound('Contact history entry');

export const contactHistoryService = {
  /** The activity feed across customers, or one customer's timeline. */
  async list(userId: string, query: TimelineQuery) {
    const page = await contactHistoryRepository.list(
      userId,
      { customerId: query.customerId, types: query.type, from: query.from, to: query.to },
      { order: query.order, limit: query.limit, cursor: query.cursor },
    );
    return {
      items: page.items,
      meta: { limit: query.limit, hasMore: page.hasMore, nextCursor: page.nextCursor },
    };
  },

  /** One customer's timeline. 404 if the customer isn't the user's active customer. */
  async listForCustomer(
    userId: string,
    customerId: string,
    query: Omit<TimelineQuery, 'customerId'>,
  ) {
    await customerService.get(userId, customerId);
    return this.list(userId, { ...query, customerId });
  },

  async get(userId: string, id: string): Promise<ContactHistoryRecord> {
    const entry = await contactHistoryRepository.findVisible(userId, id);
    if (!entry) throw notFound();
    return entry;
  },

  async create(
    userId: string,
    customerId: string,
    input: CreateContactHistoryInput,
  ): Promise<ContactHistoryRecord> {
    // Only the user's own, active customers can have interactions recorded.
    await customerService.get(userId, customerId);
    return contactHistoryRepository.create(userId, customerId, {
      type: input.type,
      summary: input.summary,
      outcome: input.outcome ?? null,
      contactDate: input.contactDate ?? new Date(),
    });
  },

  async update(
    userId: string,
    id: string,
    input: UpdateContactHistoryInput,
  ): Promise<ContactHistoryRecord> {
    if (!(await contactHistoryRepository.update(userId, id, input))) throw notFound();
    return this.get(userId, id);
  },

  async remove(userId: string, id: string): Promise<void> {
    if (!(await contactHistoryRepository.softDelete(userId, id, new Date()))) throw notFound();
  },
};
