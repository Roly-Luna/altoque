import { z } from "zod";
import { readJson, route } from "@backend/middleware/api";
import { generateRoundRobin } from "@backend/modules/matches/match.service";
import { parseInput } from "@backend/validators/parse";

const schema = z.object({ minutesBetween: z.number().int().min(5).max(180).default(25) });

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) => ({
  created: await generateRoundRobin(org, params.id, parseInput(schema, await readJson(req))),
}));
