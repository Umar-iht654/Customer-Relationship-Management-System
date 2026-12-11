import { AppError } from '../../errors/AppError.js';
import { customerService } from '../customers/customer.service.js';
import { type NoteRecord, noteRepository } from './note.repository.js';
import type { NoteInput, NoteListQuery } from './note.schemas.js';

const notFound = () => AppError.notFound('Note');

/** A note as the API returns it: `editedAt` is set once the content has been changed. */
export type NoteView = NoteRecord & { editedAt: Date | null };

const toView = (note: NoteRecord): NoteView => ({
  ...note,
  editedAt: note.updatedAt.getTime() > note.createdAt.getTime() ? note.updatedAt : null,
});

export const noteService = {
  /** One customer's notes, newest first. 404 if the customer isn't the user's active customer. */
  async listForCustomer(userId: string, customerId: string, query: NoteListQuery) {
    await customerService.get(userId, customerId);
    const page = await noteRepository.listForCustomer(userId, customerId, query);
    return {
      items: page.items.map(toView),
      meta: { limit: query.limit, hasMore: page.hasMore, nextCursor: page.nextCursor },
    };
  },

  async get(userId: string, id: string): Promise<NoteView> {
    const note = await noteRepository.findVisible(userId, id);
    if (!note) throw notFound();
    return toView(note);
  },

  async create(userId: string, customerId: string, input: NoteInput): Promise<NoteView> {
    // Only the user's own, active customers can have notes added.
    await customerService.get(userId, customerId);
    return toView(await noteRepository.create(userId, customerId, input.content, new Date()));
  },

  async update(userId: string, id: string, input: NoteInput): Promise<NoteView> {
    const current = await this.get(userId, id);
    // Saving without changing anything isn't an edit: don't mark the note as edited.
    if (current.content === input.content) return current;
    if (!(await noteRepository.update(userId, id, input.content))) throw notFound();
    return this.get(userId, id);
  },

  async remove(userId: string, id: string): Promise<void> {
    if (!(await noteRepository.softDelete(userId, id, new Date()))) throw notFound();
  },
};
