import { z } from "zod";

export const planningGoalSchema = z.object({
  startupGoal: z
    .preprocess((value) => (typeof value === "string" ? value.trim() : value), z.string().min(1))
    .optional(),
});
