import { Prisma } from '../../generated/prisma/client.js';
import type { CustomerSource, CustomerStatus } from '../../generated/prisma/client.js';
import { escapeLikePattern } from '../../http/schemas.js';
import { prisma } from '../../lib/prisma.js';
import type { CustomerSortField } from './customer.schemas.js';

/** The customer fields returned by the API. */
export const customerSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  company: true,
  status: true,
  source: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.CustomerSelect;

export type CustomerRecord = Prisma.CustomerGetPayload<{ select: typeof customerSelect }>;

export interface CustomerFilters {
  search?: string | null | undefined;
  statuses?: CustomerStatus[] | undefined;
  sources?: CustomerSource[] | undefined;
  email?: string | undefined;
  deleted: boolean;
}

export interface CustomerPage {
  sort: CustomerSortField;
  order: 'asc' | 'desc';
  skip: number;
  take: number;
}

export type CustomerWriteData = Omit<
  Prisma.CustomerUncheckedCreateInput,
  'id' | 'userId' | 'createdAt' | 'updatedAt' | 'deletedAt'
>;

const SEARCH_FIELDS = ['firstName', 'lastName', 'company', 'email', 'phone'] as const;
const MAX_SEARCH_TERMS = 5;

/** Each word must appear in at least one searchable field. */
function searchWhere(search: string): Prisma.CustomerWhereInput[] {
  return search
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_TERMS)
    .map((term) => ({
      OR: SEARCH_FIELDS.map((field) => ({
        [field]: { contains: escapeLikePattern(term), mode: 'insensitive' as const },
      })),
    }));
}

function listWhere(userId: string, filters: CustomerFilters): Prisma.CustomerWhereInput {
  return {
    userId,
    deletedAt: filters.deleted ? { not: null } : null,
    ...(filters.statuses && { status: { in: filters.statuses } }),
    ...(filters.sources && { source: { in: filters.sources } }),
    ...(filters.email && { email: filters.email }),
    ...(filters.search && { AND: searchWhere(filters.search) }),
  };
}

/**
 * Every ordering ends with `id`, so rows with equal sort values keep a stable
 * order and pages never overlap or skip rows. The name ordering matches the
 * (userId, lastName, firstName, id) index.
 */
function listOrderBy({ sort, order }: CustomerPage): Prisma.CustomerOrderByWithRelationInput[] {
  switch (sort) {
    case 'name':
      return [{ lastName: order }, { firstName: order }, { id: order }];
    case 'company':
      return [{ company: { sort: order, nulls: 'last' } }, { lastName: 'asc' }, { id: order }];
    case 'status':
      return [{ status: order }, { createdAt: 'desc' }, { id: 'desc' }];
    case 'createdAt':
    case 'updatedAt':
      return [{ [sort]: order }, { id: order }];
  }
}

/** Customer persistence. Every function is scoped to the owning user. */
export const customerRepository = {
  async list(userId: string, filters: CustomerFilters, page: CustomerPage) {
    const where = listWhere(userId, filters);
    const [items, total] = await prisma.$transaction([
      prisma.customer.findMany({
        where,
        select: customerSelect,
        orderBy: listOrderBy(page),
        skip: page.skip,
        take: page.take,
      }),
      prisma.customer.count({ where }),
    ]);
    return { items, total };
  },

  findActive(userId: string, id: string): Promise<CustomerRecord | null> {
    return prisma.customer.findFirst({
      where: { id, userId, deletedAt: null },
      select: customerSelect,
    });
  },

  create(userId: string, data: CustomerWriteData): Promise<CustomerRecord> {
    return prisma.customer.create({ data: { ...data, userId }, select: customerSelect });
  },

  /** Returns null if the customer doesn't exist, isn't the user's, or is deleted. */
  async update(
    userId: string,
    id: string,
    data: Partial<CustomerWriteData>,
  ): Promise<CustomerRecord | null> {
    try {
      return await prisma.customer.update({
        where: { id_userId: { id, userId }, deletedAt: null },
        data,
        select: customerSelect,
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') return null;
      throw err;
    }
  },

  /** Moves the customer to the trash. Returns false if there was nothing to delete. */
  async softDelete(userId: string, id: string, now: Date): Promise<boolean> {
    const result = await prisma.customer.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: now },
    });
    return result.count === 1;
  },

  /** Brings a customer back from the trash. Returns null if it isn't in the user's trash. */
  async restore(userId: string, id: string): Promise<CustomerRecord | null> {
    try {
      return await prisma.customer.update({
        where: { id_userId: { id, userId }, deletedAt: { not: null } },
        data: { deletedAt: null },
        select: customerSelect,
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') return null;
      throw err;
    }
  },

  /** Other active customers of this user with the given email (for duplicate warnings). */
  findActiveByEmail(userId: string, email: string, excludeId?: string) {
    return prisma.customer.findMany({
      where: {
        userId,
        email,
        deletedAt: null,
        ...(excludeId && { id: { not: excludeId } }),
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { createdAt: 'asc' },
      take: 5,
    });
  },
};
