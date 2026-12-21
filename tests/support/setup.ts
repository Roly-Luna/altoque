import "dotenv/config";
import { afterAll, beforeEach } from "vitest";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_SECRET = "test_secret_test_secret_test_secret_123";
process.env.ALLOW_DEV_LOGIN = "false";
process.env.OWNER_EMAILS = "";
process.env.APP_URL = "http://localhost:3000";
// Nunca consultar DNI reales ni enviar correos desde las pruebas (los correos quedan en testOutbox()).
for (const name of ["SMTP_HOST", "MAIL_CAPTURE_URL", "ADAPTION_API_KEY"]) delete process.env[name];

const { query, closePool } = await import("@/server/db");

beforeEach(async () => {
  await query("TRUNCATE tournaments, registrations, events, organizers RESTART IDENTITY CASCADE");
  await query("UPDATE app_settings SET yape_phone = NULL, plin_phone = NULL");
});

afterAll(async () => {
  await closePool();
});
