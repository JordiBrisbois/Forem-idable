import { z } from "zod";
import { searchQuerySchema } from "@/types/search.schemas";

export const searchHistoryEntrySchema = z.object({
  id: z.string().min(1),
  state: searchQuerySchema,
  createdAt: z.iso.datetime(),
});

export const searchHistoryArraySchema = z.array(searchHistoryEntrySchema);
