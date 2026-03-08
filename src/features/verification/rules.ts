import type { ArtifactType } from "@/domain";

import type { VerificationRuleSet } from "./types";

const DEFAULT_MARKDOWN_MINIMUM_CHARACTERS = 400;
const DEFAULT_URL_MINIMUM_CHARACTERS = 300;
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_URL_TIMEOUT_MS = 5_000;

function normalizePhrase(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[`*_>#:\-–—.,!?()[\]{}"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(values: string[]) {
  return [...new Set(values.filter((value) => value.length > 0))];
}

function tokenizeChecklistItem(item: string) {
  return normalizePhrase(item)
    .split(" ")
    .filter((token) => token.length >= 4 && !["with", "that", "this", "from", "into", "each", "should", "include", "write", "list", "explain", "recommend", "create", "define"].includes(token));
}

function deriveRequiredHeadings(expectedArtifactType: ArtifactType, checklist: string[]) {
  if (expectedArtifactType !== "markdown") {
    return [];
  }

  return ["overview", "checklist coverage", ...checklist.slice(0, 2).map((item) => tokenizeChecklistItem(item).slice(0, 2).join(" "))]
    .map((heading) => heading.trim())
    .filter((heading) => heading.length > 0);
}

function deriveRequiredKeywords(checklist: string[]) {
  return unique(
    checklist
      .flatMap((item) => tokenizeChecklistItem(item).slice(0, 2))
      .filter((token) => token.length >= 4),
  );
}

export function createVerificationRuleSet(input: {
  expectedArtifactType: ArtifactType;
  acceptanceChecklist: string[];
  maxAttempts?: number;
  markdownMinimumCharacters?: number;
  urlMinimumCharacters?: number;
  urlTimeoutMs?: number;
}): VerificationRuleSet {
  const requiredKeywords = deriveRequiredKeywords(input.acceptanceChecklist);

  return {
    expectedArtifactType: input.expectedArtifactType,
    acceptanceChecklist: [...input.acceptanceChecklist],
    maxAttempts: input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
    markdown: {
      minimumCharacters: input.markdownMinimumCharacters ?? DEFAULT_MARKDOWN_MINIMUM_CHARACTERS,
      requiredHeadings: deriveRequiredHeadings(input.expectedArtifactType, input.acceptanceChecklist),
      requiredKeywords,
    },
    url: {
      minimumCharacters: input.urlMinimumCharacters ?? DEFAULT_URL_MINIMUM_CHARACTERS,
      requiredKeywords,
      timeoutMs: input.urlTimeoutMs ?? DEFAULT_URL_TIMEOUT_MS,
    },
  };
}

export function normalizeForVerification(value: string) {
  return normalizePhrase(value);
}

export function deriveChecklistKeywords(checklistItem: string) {
  return unique(tokenizeChecklistItem(checklistItem).slice(0, 3));
}
