import { ownerRoute, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { setCompanyQr } from "@/server/plans";

export const POST = ownerRoute(async ({ req }) => {
  await setCompanyQr(await readImage((await readForm(req)).get("file"), 300_000, "la imagen del QR"));
  return { ok: true };
});

export const DELETE = ownerRoute(async () => {
  await setCompanyQr(null);
  return { ok: true };
});
