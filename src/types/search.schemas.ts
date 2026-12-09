import { z } from "zod";
import { locationEntrySchema } from "@/types/location.schemas";
import { contractTypeSchema } from "@/lib/contractType.schema";
import { searchGoalSchema } from "@/types/preferences.schemas";

export const booleanModeSchema = z.enum(["AND", "OR"]);

export const searchQuerySchema = z.object({
  keywords: z.array(z.string().trim().min(1)).max(20),
  locations: z.array(locationEntrySchema).max(10),
  booleanMode: booleanModeSchema,
  goal: searchGoalSchema.default("job"),
  contractTypes: z.array(contractTypeSchema).max(9).default([]),
});
