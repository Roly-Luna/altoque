import { route } from "@backend/middleware/api";
import { getPlatformOverview } from "@backend/modules/admin/admin.service";

export const GET = route("admin", async ({ user }) => getPlatformOverview(user));
