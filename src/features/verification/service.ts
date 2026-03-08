import type { VerificationResult, VerificationReason, VerifyMarkdownInput, VerifyUrlInput } from "./types";
import { deriveChecklistKeywords, normalizeForVerification } from "./rules";

function createResult(args: Omit<VerificationResult, "evaluatedAt"> & { evaluatedAt?: string }): VerificationResult {
  return {
    ...args,
    evaluatedAt: args.evaluatedAt ?? new Date().toISOString(),
  };
}

function containsHeading(content: string, heading: string) {
  const normalizedHeading = normalizeForVerification(heading);

  return content
    .split(/\r?\n/)
    .some((line) => line.trim().startsWith("#") && normalizeForVerification(line.replace(/^#+/, "")) === normalizedHeading);
}

function createChecklistReasons(content: string, checklist: string[]) {
  const normalizedContent = normalizeForVerification(content);

  return checklist.flatMap<VerificationReason>((item) => {
    const keywords = deriveChecklistKeywords(item);

    if (keywords.length === 0 || keywords.some((keyword) => normalizedContent.includes(keyword))) {
      return [];
    }

    return [
      {
        code: "missing_checklist_keyword",
        checklistItem: item,
        message: `Submission does not cover checklist item: ${item}`,
        severity: "rework",
        metadata: {
          requiredKeywords: keywords,
        },
      },
    ];
  });
}

export function verifyMarkdownSubmission(input: VerifyMarkdownInput): VerificationResult {
  if (input.artifactType !== input.rules.expectedArtifactType) {
    return createResult({
      status: "failed",
      payoutEligible: false,
      reasons: [
        {
          code: "artifact_type_mismatch",
          checklistItem: null,
          message: `Expected ${input.rules.expectedArtifactType} artifact but received ${input.artifactType}.`,
          severity: "blocking",
        },
      ],
      evaluatedAt: input.evaluatedAt,
    });
  }

  const reasons: VerificationReason[] = [];
  const normalizedContent = normalizeForVerification(input.content);

  if (input.content.trim().length < input.rules.markdown.minimumCharacters) {
    reasons.push({
      code: "content_too_short",
      checklistItem: null,
      message: `Markdown content must be at least ${input.rules.markdown.minimumCharacters} characters.`,
      severity: "blocking",
      metadata: {
        actualCharacters: input.content.trim().length,
        minimumCharacters: input.rules.markdown.minimumCharacters,
      },
    });
  }

  for (const heading of input.rules.markdown.requiredHeadings) {
    if (!containsHeading(input.content, heading)) {
      reasons.push({
        code: "missing_required_heading",
        checklistItem: null,
        message: `Markdown content must include heading: ${heading}.`,
        severity: "rework",
        metadata: { heading },
      });
    }
  }

  for (const keyword of input.rules.markdown.requiredKeywords) {
    if (!normalizedContent.includes(keyword)) {
      reasons.push({
        code: "missing_required_keyword",
        checklistItem: null,
        message: `Markdown content must mention keyword: ${keyword}.`,
        severity: "rework",
        metadata: { keyword },
      });
    }
  }

  reasons.push(...createChecklistReasons(input.content, input.rules.acceptanceChecklist));

  const blockingReasons = reasons.filter((reason) => reason.severity === "blocking");

  return createResult({
    status: blockingReasons.length > 0 ? "failed" : reasons.length > 0 ? "needs_rework" : "passed",
    payoutEligible: reasons.length === 0,
    reasons,
    evaluatedAt: input.evaluatedAt,
  });
}

async function defaultFetchUrlContent(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
    });
    const body = await response.text();

    return {
      reachable: response.ok,
      statusCode: response.status,
      body,
    };
  } catch {
    return {
      reachable: false,
      body: "",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyUrlSubmission(input: VerifyUrlInput): Promise<VerificationResult> {
  if (input.artifactType !== input.rules.expectedArtifactType) {
    return createResult({
      status: "failed",
      payoutEligible: false,
      reasons: [
        {
          code: "artifact_type_mismatch",
          checklistItem: null,
          message: `Expected ${input.rules.expectedArtifactType} artifact but received ${input.artifactType}.`,
          severity: "blocking",
        },
      ],
      evaluatedAt: input.evaluatedAt,
    });
  }

  const fetchUrlContent = input.fetchUrlContent ?? defaultFetchUrlContent;
  const fetched = await fetchUrlContent(input.url, input.rules.url.timeoutMs);

  if (!fetched.reachable) {
    return createResult({
      status: "failed",
      payoutEligible: false,
      reasons: [
        {
          code: "url_unreachable",
          checklistItem: null,
          message: "URL artifact is unreachable.",
          severity: "blocking",
          metadata: {
            url: input.url,
            statusCode: fetched.statusCode ?? null,
          },
        },
      ],
      evaluatedAt: input.evaluatedAt,
    });
  }

  const reasons: VerificationReason[] = [];
  const normalizedBody = normalizeForVerification(fetched.body);

  if (fetched.body.trim().length < input.rules.url.minimumCharacters) {
    reasons.push({
      code: "url_content_too_short",
      checklistItem: null,
      message: `URL content must be at least ${input.rules.url.minimumCharacters} characters.`,
      severity: "blocking",
      metadata: {
        actualCharacters: fetched.body.trim().length,
        minimumCharacters: input.rules.url.minimumCharacters,
        url: input.url,
      },
    });
  }

  for (const keyword of input.rules.url.requiredKeywords) {
    if (!normalizedBody.includes(keyword)) {
      reasons.push({
        code: "url_missing_required_keyword",
        checklistItem: null,
        message: `URL content must mention keyword: ${keyword}.`,
        severity: "rework",
        metadata: { keyword, url: input.url },
      });
    }
  }

  reasons.push(
    ...createChecklistReasons(fetched.body, input.rules.acceptanceChecklist).map((reason) => ({
      ...reason,
      code: "url_missing_checklist_keyword" as const,
      metadata: {
        ...reason.metadata,
        url: input.url,
      },
    })),
  );

  const blockingReasons = reasons.filter((reason) => reason.severity === "blocking");

  return createResult({
    status: blockingReasons.length > 0 ? "failed" : reasons.length > 0 ? "needs_rework" : "passed",
    payoutEligible: reasons.length === 0,
    reasons,
    evaluatedAt: input.evaluatedAt,
  });
}
