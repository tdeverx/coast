import { customType } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * Bun SQL serializes JSONB parameters and decodes JSONB results itself. Pass native
 * values through once; Drizzle's generic JSON.stringify codec would store JSON strings.
 * This is the database driver contract, including intentionally scalar JSON values.
 */
export const jsonb = customType<{ data: unknown; driverData: unknown }>({
  dataType: () => 'jsonb',
  // Without prepared statements a string can be parsed as a JSON document.
  // Give it an explicit text type so even JSON-looking strings stay strings.
  toDriver: (value) => {
    if (typeof value === 'string') return sql`to_jsonb(${value}::text)`;
    if (typeof value === 'boolean' || typeof value === 'number') return sql`to_jsonb(${value})`;
    return value;
  },
  fromDriver: (value) => value,
});
