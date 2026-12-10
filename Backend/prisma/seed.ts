/**
 * Seeds a demo account with realistic CRM data for local development.
 * Re-runnable: the demo user (and, by cascade, all its data) is recreated each run.
 *
 *   npm run db:seed
 *   Login: demo@example.com / the password printed below
 */
import { env } from '../src/config/env.js';
import {
  ContactType,
  CustomerSource,
  CustomerStatus,
  type Prisma,
} from '../src/generated/prisma/client.js';
import { logger } from '../src/lib/logger.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

const DEMO_EMAIL = 'demo@example.com';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'DemoPassword123!';
const DAY_MS = 24 * 60 * 60 * 1000;

const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

const customers: Omit<Prisma.CustomerUncheckedCreateInput, 'userId'>[] = [
  {
    firstName: 'Amelia',
    lastName: 'Clarke',
    email: 'amelia@brightsmiles.co.uk',
    company: 'Bright Smiles Dental',
    status: CustomerStatus.WON,
    source: CustomerSource.REFERRAL,
  },
  {
    firstName: 'Oliver',
    lastName: 'Hughes',
    email: 'oliver@hughesfitness.com',
    phone: '+44 7700 900123',
    company: 'Hughes Fitness',
    status: CustomerStatus.PROPOSAL_SENT,
    source: CustomerSource.WEBSITE,
  },
  {
    firstName: 'Isla',
    lastName: 'Patel',
    email: 'isla.patel@gmail.com',
    status: CustomerStatus.INTERESTED,
    source: CustomerSource.INSTAGRAM,
  },
  {
    firstName: 'Noah',
    lastName: 'Williams',
    phone: '+44 7700 900456',
    company: 'Williams & Co Plumbing',
    status: CustomerStatus.CONTACTED,
    source: CustomerSource.PHONE,
  },
  {
    firstName: 'Ava',
    lastName: 'Thompson',
    email: 'ava@thompsonbakery.co.uk',
    company: 'Thompson Bakery',
    status: CustomerStatus.NEW_LEAD,
    source: CustomerSource.WALK_IN,
  },
  {
    firstName: 'Leo',
    lastName: 'Ahmed',
    email: 'leo.ahmed@outlook.com',
    status: CustomerStatus.NEW_LEAD,
    source: CustomerSource.EMAIL,
  },
  {
    firstName: 'Mia',
    lastName: 'Roberts',
    email: 'mia@robertsdesign.studio',
    company: 'Roberts Design Studio',
    status: CustomerStatus.LOST,
    source: CustomerSource.WEBSITE,
  },
  {
    firstName: 'Harry',
    lastName: 'Evans',
    email: 'harry@evanstutoring.com',
    company: 'Evans Tutoring',
    status: CustomerStatus.WON,
    source: CustomerSource.REFERRAL,
  },
  {
    firstName: 'Grace',
    lastName: 'Khan',
    phone: '+44 7700 900789',
    status: CustomerStatus.INTERESTED,
    source: CustomerSource.OTHER,
  },
  // Same email as Amelia: duplicates are allowed (the API will warn about them).
  {
    firstName: 'Amy',
    lastName: 'Clarke',
    email: 'amelia@brightsmiles.co.uk',
    company: 'Bright Smiles Dental',
    status: CustomerStatus.CONTACTED,
    source: CustomerSource.EMAIL,
  },
  // Soft-deleted: must never appear in API results.
  {
    firstName: 'Deleted',
    lastName: 'Customer',
    email: 'gone@example.com',
    status: CustomerStatus.LOST,
    source: CustomerSource.OTHER,
    deletedAt: daysFromNow(-3),
  },
];

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data in production');
  }

  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await prisma.user.create({
    data: {
      name: 'Demo User',
      businessName: 'Demo Consulting Ltd',
      email: DEMO_EMAIL,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      timezone: 'Europe/London',
    },
  });

  const createdCustomers = await prisma.customer.createManyAndReturn({
    data: customers.map((customer) => ({ ...customer, userId: user.id })),
    select: { id: true },
  });
  const ids = createdCustomers.map((customer) => customer.id);
  const customerAt = (index: number) => {
    const id = ids[index];
    if (!id) throw new Error(`No seeded customer at index ${index}`);
    return { userId: user.id, customerId: id };
  };

  await prisma.contactHistory.createMany({
    data: [
      {
        ...customerAt(0),
        type: ContactType.MEETING,
        summary: 'Kick-off meeting for website redesign',
        outcome: 'Signed contract',
        contactDate: daysFromNow(-20),
      },
      {
        ...customerAt(0),
        type: ContactType.EMAIL,
        summary: 'Sent onboarding pack',
        contactDate: daysFromNow(-18),
      },
      {
        ...customerAt(1),
        type: ContactType.CALL,
        summary: 'Discussed membership app requirements',
        outcome: 'Wants a proposal',
        contactDate: daysFromNow(-6),
      },
      {
        ...customerAt(1),
        type: ContactType.EMAIL,
        summary: 'Sent proposal v1',
        contactDate: daysFromNow(-2),
      },
      {
        ...customerAt(2),
        type: ContactType.MESSAGE,
        summary: 'Replied to Instagram DM about pricing',
        contactDate: daysFromNow(-4),
      },
      {
        ...customerAt(3),
        type: ContactType.CALL,
        summary: 'Intro call, left voicemail',
        outcome: 'No answer',
        contactDate: daysFromNow(-1),
      },
      {
        ...customerAt(6),
        type: ContactType.EMAIL,
        summary: 'Followed up on quote',
        outcome: 'Went with a competitor',
        contactDate: daysFromNow(-30),
      },
      {
        ...customerAt(7),
        type: ContactType.MEETING,
        summary: 'Quarterly review',
        outcome: 'Renewed for 12 months',
        contactDate: daysFromNow(-10),
      },
      {
        ...customerAt(8),
        type: ContactType.OTHER,
        summary: 'Met at local business networking event',
        contactDate: daysFromNow(-8),
      },
    ],
  });

  await prisma.reminder.createMany({
    data: [
      { ...customerAt(1), title: 'Chase proposal feedback', dueDate: daysFromNow(2) },
      { ...customerAt(2), title: 'Send portfolio examples', dueDate: daysFromNow(-1) }, // overdue
      { ...customerAt(3), title: 'Try calling again', dueDate: daysFromNow(0.2) },
      { ...customerAt(4), title: 'First contact', dueDate: daysFromNow(5) },
      {
        ...customerAt(0),
        title: 'Send onboarding pack',
        dueDate: daysFromNow(-18),
        completed: true,
      },
    ],
  });

  await prisma.note.createMany({
    data: [
      {
        ...customerAt(0),
        content: 'Prefers email contact. Invoices go to accounts@brightsmiles.co.uk.',
      },
      { ...customerAt(1), content: 'Budget around £8k. Decision maker is Oliver.' },
      { ...customerAt(2), content: 'Interested in a monthly retainer.' },
    ],
  });

  logger.info(
    `Seeded demo account ${DEMO_EMAIL} (password: ${DEMO_PASSWORD}) with ${ids.length} customers`,
  );
}

main()
  .catch((err: unknown) => {
    logger.error({ err }, 'Seeding failed');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
