import { assignmentService } from "@/features/assignments";
import { WorkerInbox } from "@/features/assignments/worker-inbox";

export const dynamic = "force-dynamic";

export default async function WorkerInboxPage({ params }: { params: { workerId: string } }) {
  const inbox = await assignmentService.getWorkerInbox(params.workerId);

  return (
    <main className="bb-shell">
      <WorkerInbox initialInbox={inbox} />
    </main>
  );
}
