import type { ArtifactType } from "@/domain/statuses";

export const artifactTypeLabels: Record<ArtifactType, string> = {
  markdown: "Markdown brief",
  url: "Published URL",
};

export const pauseModeOptions = [
  {
    value: false,
    title: "Launch live",
    description: "BigBoss can start creating assignments as soon as later workflow tasks are enabled.",
  },
  {
    value: true,
    title: "Start paused",
    description: "Keep the company in review mode until the founder explicitly resumes activity.",
  },
] as const;
