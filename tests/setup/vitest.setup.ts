import "@testing-library/jest-dom/vitest";

const testEnv = process.env as Record<string, string | undefined>;

testEnv.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/bigboss";
testEnv.STRIPE_SECRET_KEY ??= "sk_test_bootstrap";
testEnv.NODE_ENV ??= "test";

if (!("Request" in globalThis)) {
  class RequestShim {
    readonly url: string;
    readonly method: string;
    readonly headers: Record<string, string>;
    private readonly body: string | null;

    constructor(input: string | URL, init?: { body?: string; method?: string; headers?: Record<string, string> }) {
      this.url = String(input);
      this.method = init?.method ?? "GET";
      this.headers = init?.headers ?? {};
      this.body = init?.body ?? null;
    }

    async json() {
      return this.body ? JSON.parse(this.body) : null;
    }

    async text() {
      return this.body ?? "";
    }
  }

  (globalThis as typeof globalThis & { Request?: typeof Request }).Request = RequestShim as unknown as typeof Request;
}
