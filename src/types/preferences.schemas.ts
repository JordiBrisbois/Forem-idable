import { z } from "zod";
import { SEARCH_GOALS } from "@/types/preferences";

export const searchGoalSchema = z.enum(SEARCH_GOALS);
