// Se ejecuta una vez al iniciar el servidor Next.js.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.NODE_ENV === "test") return;
  const { startMaintenanceLoop } = await import("@backend/services/maintenance");
  startMaintenanceLoop();
}
