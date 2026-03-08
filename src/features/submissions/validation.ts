import { ZodError, z } from "zod";

export const submissionInputSchema = z
  .object({
    assignmentId: z.string().trim().min(1, "Assignment id is required."),
    workerId: z.string().trim().min(1, "Worker id is required."),
    artifactType: z.enum(["markdown", "url"]),
    markdown: z.string().optional(),
    url: z.string().trim().url("URL artifact must be a valid URL.").optional(),
  })
  .superRefine((value, context) => {
    if (value.artifactType === "markdown" && (!value.markdown || value.markdown.trim().length === 0)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["markdown"],
        message: "Markdown artifact content is required.",
      });
    }

    if (value.artifactType === "url" && !value.url) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["url"],
        message: "URL artifact is required.",
      });
    }
  });

export function flattenSubmissionError(error: ZodError) {
  return error.issues.map((issue) => issue.message).join(" ");
}
