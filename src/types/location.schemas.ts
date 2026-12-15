import { z } from "zod";
import { LOCATION_CATEGORIES } from "@/types/location";

export const locationCategorySchema = z.enum(LOCATION_CATEGORIES);

export const locationEntrySchema = z.object({
  id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  type: locationCategorySchema,
  parentId: z.string().trim().min(1).optional(),
  code: z.string().trim().min(1).max(10).optional(),
  level: z.number().int().optional(),
  postalCode: z.string().trim().min(1).max(10).optional(),
});

/** Search/alert payloads accept a location without an id for free-text places. */
export const searchLocationEntrySchema = locationEntrySchema.extend({
  id: z.string().trim().max(40).optional(),
});
