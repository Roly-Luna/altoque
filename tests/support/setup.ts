import "dotenv/config";
import { afterAll, beforeEach } from "vitest";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_SECRET = "test_secret_test_secret_test_secret_123";
process.env.ALLOW_DEV_LOGIN = "false";
process.env.ENFORCE_TRIAL = "false";

const { query, closePool } = await import("@/server/db");

beforeEach(async () => {
  await query("TRUNCATE tournaments, registrations, events, organizers RESTART IDENTITY CASCADE");
});

afterAll(async () => {
  await closePool();
});
