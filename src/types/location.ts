import { z } from "zod";

/** Belgian administrative division levels, ordered from broadest to narrowest. */
export type LocationCategory =
  | "Pays"
  | "Régions"
  | "Provinces"
  | "Arrondissements"
  | "Communes"
  | "Localités";

export interface LocationEntry {
  id: string;
  name: string;
  type: LocationCategory;
  parentId?: string;
  code?: string;
  level?: number;
  postalCode?: string;
}

export const LOCATION_CATEGORIES = [
  "Pays",
  "Régions",
  "Provinces",
  "Arrondissements",
  "Communes",
  "Localités",
] as const satisfies readonly LocationCategory[];

/** Display order used by the autocomplete groups. */
export const CATEGORIES_ORDER: LocationCategory[] = [...LOCATION_CATEGORIES];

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
