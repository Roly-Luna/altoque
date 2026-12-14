// Tarea periódica dentro del mismo proceso de la app (sin servicios extra):
// libera reservas vencidas y ofrece cupos de la lista de espera.
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { runCapacityMaintenance } from "../modules/participants/registration.service";

const state = globalThis as unknown as { __altoqueMaintenance?: NodeJS.Timeout };

export function startMaintenanceLoop() {
  if (state.__altoqueMaintenance) return;
  const seconds = env().MAINTENANCE_INTERVAL_SECONDS;
  if (seconds <= 0) return;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runCapacityMaintenance();
    } catch (error) {
      logger.error("maintenance.failed", { error: error instanceof Error ? error : String(error) });
    } finally {
      running = false;
    }
  };
  state.__altoqueMaintenance = setInterval(tick, seconds * 1000);
  state.__altoqueMaintenance.unref?.();
  void tick();
  logger.info("maintenance.started", { intervalSeconds: seconds });
}
