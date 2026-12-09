import { z } from "zod";
import { LOCATION_CATEGORIES } from "@/types/location";

export const locationCategorySchema = z.enum(LOCATION_CATEGORIES);

export const locationEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: locationCategorySchema,
  parentId: z.string().optional(),
  code: z.string().optional(),
  level: z.number().optional(),
  postalCode: z.string().optional(),
});
