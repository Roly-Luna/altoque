import { readJson, route } from "@backend/middleware/api";
import { getProfile, updateProfile } from "@backend/modules/users/profile.service";

export const GET = route("user", async ({ user }) => getProfile(user.id));

export const PATCH = route("user", async ({ req, user }) => updateProfile(user.id, await readJson(req)));
