import { revalidatePath } from "next/cache";
import { ownerRoute, readJson } from "@/server/http";
import { updateSettings } from "@/server/plans";

export const PATCH = ownerRoute(async ({ req }) => {
  const result = await updateSettings(await readJson(req));
  // La portada y la ayuda muestran los días gratis: se rehacen en la próxima visita.
  revalidatePath("/");
  revalidatePath("/ayuda");
  return result;
});
