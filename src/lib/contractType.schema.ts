import { z } from "zod";
import { CONTRACT_TYPES } from "@/lib/contractType";

export const contractTypeSchema = z.enum(CONTRACT_TYPES);
