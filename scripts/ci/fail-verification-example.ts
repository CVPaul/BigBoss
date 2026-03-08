import { readFile } from "node:fs/promises";
import path from "node:path";

async function main() {
  const fixturePath = path.join(process.cwd(), "tests", "fixtures", "broken-verification.json");
  const fixture = JSON.parse(await readFile(fixturePath, "utf8")) as {
    artifactType: "markdown";
    content: string;
    expectedStatus: "passed" | "failed" | "needs_rework";
  };
  const { createVerificationRuleSet, verifyMarkdownSubmission } = await import(
    "../../src/features/verification"
  );

  const rules = createVerificationRuleSet({
    expectedArtifactType: fixture.artifactType,
    acceptanceChecklist: [
      "Define the primary audience segment for the startup goal.",
      "List 3 high-intent content angles ranked by leverage.",
      "Recommend the one content angle BigBoss should prioritize this week.",
    ],
  });
  const result = verifyMarkdownSubmission({
    artifactType: fixture.artifactType,
    content: fixture.content,
    rules,
    evaluatedAt: "2026-03-07T12:00:00.000Z",
  });

  if (result.status !== fixture.expectedStatus) {
    throw new Error(
      `Intentional CI example failure: expected ${fixture.expectedStatus} but verification returned ${result.status}.`,
    );
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
