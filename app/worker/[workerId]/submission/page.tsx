import { submissionService } from "@/features/submissions";
import { SubmissionWorkspace } from "@/features/submissions/submission-workspace";

export const dynamic = "force-dynamic";

export default async function WorkerSubmissionPage({ params }: { params: { workerId: string } }) {
  const workspace = await submissionService.getWorkerSubmissionWorkspace(params.workerId);

  return (
    <main className="bb-shell">
      <SubmissionWorkspace initialWorkspace={workspace} />
    </main>
  );
}
