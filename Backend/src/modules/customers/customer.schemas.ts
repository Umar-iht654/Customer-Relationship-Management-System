import { z } from 'zod';
import { CustomerSource, CustomerStatus } from '../../generated/prisma/client.js';
import { emailSchema, emptyToNull } from '../../http/schemas.js';

// ---------------------------------------------------------------------------
// Fields (limits match the varchar sizes in schema.prisma)
// ---------------------------------------------------------------------------

const name = (example: string) => z.string().trim().min(1).max(100).meta({ example });

/** Optional text field: absent = unchanged/none, `null` or `""` = cleared. */
const optionalText = (max: number, example: string) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable()).optional().meta({ example });

const optionalEmail = z.preprocess(emptyToNull, emailSchema.nullable()).optional();

const optionalPhone = z
  .preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(50)
      .regex(
        /^[+\d\s().-]*\d{3}[+\d\s().-]*$/,
        'must be a phone number (digits, spaces, + - ( ) .)',
      )
      .nullable(),
  )
  .optional()
  .meta({ example: '+44 7700 900123' });

const statusSchema = z.enum(CustomerStatus).meta({ description: 'Pipeline stage' });
const sourceSchema = z.enum(CustomerSource).meta({ description: 'How the customer found you' });

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const createCustomerBodySchema = z
  .object({
    firstName: name('Jane'),
    lastName: name('Doe'),
    email: optionalEmail,
    phone: optionalPhone,
    company: optionalText(150, 'Doe Plumbing Ltd'),
    status: statusSchema.default('NEW_LEAD'),
    source: sourceSchema.default('OTHER'),
  })
  .meta({ id: 'CreateCustomerRequest' });

export type CreateCustomerInput = z.output<typeof createCustomerBodySchema>;

/** Partial update: send only the fields that change. `null` clears an optional field. */
export const updateCustomerBodySchema = z
  .object({
    firstName: name('Jane').optional(),
    lastName: name('Doe').optional(),
    email: optionalEmail,
    phone: optionalPhone,
    company: optionalText(150, 'Doe Plumbing Ltd'),
    status: statusSchema.optional(),
    source: sourceSchema.optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  })
  .meta({ id: 'UpdateCustomerRequest' });

export type UpdateCustomerInput = z.output<typeof updateCustomerBodySchema>;

export const CUSTOMER_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'name',
  'company',
  'status',
] as const;
export type CustomerSortField = (typeof CUSTOMER_SORT_FIELDS)[number];

/** Accepts `?status=A&status=B` and `?status=A,B`. */
function multiValue<T extends z.ZodType>(item: T, description: string) {
  return z
    .preprocess((value) => {
      if (value === undefined || value === '') return undefined;
      const values = (Array.isArray(value) ? value : [value]).flatMap((v) => String(v).split(','));
      return values.map((v) => v.trim()).filter(Boolean);
    }, z.array(item).min(1).optional())
    .meta({
      description: `${description}. Repeat the parameter or comma-separate values.`,
      override: { type: 'string' },
    });
}

export const listCustomersQuerySchema = z.object({
  q: z
    .preprocess(emptyToNull, z.string().trim().max(100).nullable())
    .optional()
    .meta({
      description:
        'Search name, company, email and phone (case-insensitive, contains). ' +
        'Several words must all match, e.g. `jane doe`.',
      override: { type: 'string' },
    }),
  status: multiValue(statusSchema, 'Only these pipeline stages'),
  source: multiValue(sourceSchema, 'Only these sources'),
  email: emailSchema.optional().meta({
    description: 'Exact email match, e.g. to check for duplicates before saving',
  }),
  deleted: z
    .stringbool()
    .default(false)
    .meta({ description: '`true` lists deleted customers (the trash) instead of active ones' }),
  sort: z.enum(CUSTOMER_SORT_FIELDS).default('createdAt'),
  order: z
    .enum(['asc', 'desc'])
    .optional()
    .meta({ description: 'Default: `desc` for dates, `asc` otherwise' }),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListCustomersQuery = z.output<typeof listCustomersQuerySchema>;

// ---------------------------------------------------------------------------
// Responses (documentation)
// ---------------------------------------------------------------------------

export const customerSchema = z
  .object({
    id: z.uuid(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.email().nullable(),
    phone: z.string().nullable(),
    company: z.string().nullable(),
    status: statusSchema,
    source: sourceSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable().meta({ description: 'Set when in the trash' }),
  })
  .meta({ id: 'Customer' });

export const duplicateEmailWarningSchema = z
  .object({
    code: z.literal('DUPLICATE_EMAIL'),
    message: z.string(),
    details: z.object({
      email: z.email(),
      customers: z.array(z.object({ id: z.uuid(), firstName: z.string(), lastName: z.string() })),
    }),
  })
  .meta({
    id: 'DuplicateEmailWarning',
    description: 'Saved anyway: other active customers already use this email',
  });

export const paginationMetaSchema = z
  .object({
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  })
  .meta({ id: 'PaginationMeta' });
