import { dbScalar } from './setup.js';

/** Start every run from an empty test database. */
export default async function globalSetup(): Promise<void> {
  await dbScalar(
    'TRUNCATE TABLE "User", "Session", "RefreshToken", "Customer", "Note", "ContactHistory", "Reminder" CASCADE',
  );
}
