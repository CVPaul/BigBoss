import { ZodError, z } from "zod";

export const createAssignmentSchema = z.object({
  taskId: z.string().trim().min(1, "Task id is required."),
  workerId: z.string().trim().min(1, "Worker id is required."),
});

export const assignmentDecisionSchema = z.object({
  workerId: z.string().trim().min(1, "Worker id is required."),
  decision: z.enum(["accept", "decline"]),
});

export function flattenAssignmentError(error: ZodError) {
  return error.issues.map((issue) => issue.message).join(" ");
}
