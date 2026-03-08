import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { AssignmentState } from "@/features/assignments/types";

export interface AssignmentRepository {
  readonly filePath?: string;
  readState: () => Promise<AssignmentState>;
  writeState: (state: AssignmentState) => Promise<AssignmentState>;
  reset: () => Promise<AssignmentState>;
}

const defaultState: AssignmentState = {
  version: 1,
  assignments: [],
  auditEvents: [],
};

function resolveDefaultFilePath() {
  return path.join(process.cwd(), ".sisyphus", "tmp", "assignment-store.json");
}

function cloneState(state: AssignmentState): AssignmentState {
  return JSON.parse(JSON.stringify(state)) as AssignmentState;
}

export function createAssignmentRepository(filePath = resolveDefaultFilePath()): AssignmentRepository {
  async function readState(): Promise<AssignmentState> {
    try {
      const file = await readFile(filePath, "utf8");
      const parsed = JSON.parse(file) as AssignmentState;

      return {
        ...cloneState(defaultState),
        ...parsed,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return cloneState(defaultState);
      }

      throw error;
    }
  }

  async function writeState(state: AssignmentState) {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(state, null, 2), "utf8");

    return cloneState(state);
  }

  async function reset() {
    return writeState(cloneState(defaultState));
  }

  return {
    filePath,
    readState,
    writeState,
    reset,
  };
}

export const assignmentRepository = createAssignmentRepository();

export async function resetAssignmentFileStore() {
  return assignmentRepository.reset();
}
