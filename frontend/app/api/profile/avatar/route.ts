import { fileResponse, readForm, route } from "@backend/middleware/api";
import { getProfile, removeAvatar, updateAvatar } from "@backend/modules/users/profile.service";
import { mimeForKey, readStoredFile } from "@backend/services/storage";
import { notFound } from "@backend/utils/errors";

export const GET = route("user", async ({ user }) => {
  const profile = await getProfile(user.id);
  const key = profile.profile?.avatarKey;
  if (!key) throw notFound("La foto");
  return fileResponse(await readStoredFile(key), mimeForKey(key));
});

export const POST = route("user", async ({ req, user }) => {
  const form = await readForm(req);
  await updateAvatar(user.id, form.get("file"));
  return { ok: true };
});

export const DELETE = route("user", async ({ user }) => {
  await removeAvatar(user.id);
  return { ok: true };
});
