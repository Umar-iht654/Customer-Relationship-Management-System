-- Sort customer names and companies linguistically ("Apple, banana, de Silva, Mango"),
-- the same way on every platform.
--
-- The database default collation comes from the OS: on Alpine (musl libc) "en_US.utf8"
-- silently sorts by byte value ("Apple, Mango, Zhang, banana"), while glibc-based servers
-- sort linguistically. An explicit ICU collation removes that dependency. Prisma can't
-- express column collations, so this is hand-written (and Prisma leaves it alone).
-- Changing a column's collation rebuilds the indexes on it, including the name-sort index.
ALTER TABLE "Customer"
  ALTER COLUMN "firstName" TYPE VARCHAR(100) COLLATE "und-x-icu",
  ALTER COLUMN "lastName" TYPE VARCHAR(100) COLLATE "und-x-icu",
  ALTER COLUMN "company" TYPE VARCHAR(150) COLLATE "und-x-icu";
