export type Judge0Submission = {
  token: string;
  status: { id: number; description: string };
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
};

export interface Judge0Gateway {
  submitBatch(input: Array<{ sourceCode: string; languageId: number; stdin: string; expectedOutput: string }>): Promise<string[]>;
  getBatch(tokens: string[]): Promise<Judge0Submission[]>;
}

export class Judge0UnavailableError extends Error {
  constructor(message = "The code runner is temporarily unavailable. Please try again.") {
    super(message);
    this.name = "Judge0UnavailableError";
  }
}

const encode = (value: string) => Buffer.from(value, "utf8").toString("base64");
const decode = (value: string | null) => value === null ? null : Buffer.from(value, "base64").toString("utf8");

export class Judge0Client implements Judge0Gateway {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey?: string,
    private readonly apiHost?: string,
  ) {}

  private headers() {
    return {
      "content-type": "application/json",
      ...(this.apiKey ? { "x-rapidapi-key": this.apiKey } : {}),
      ...(this.apiHost ? { "x-rapidapi-host": this.apiHost } : {}),
    };
  }

  async submitBatch(input: Array<{ sourceCode: string; languageId: number; stdin: string; expectedOutput: string }>) {
    const response = await fetch(new URL("/submissions/batch?base64_encoded=true", this.baseUrl), {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ submissions: input.map((item) => ({
        source_code: encode(item.sourceCode),
        language_id: item.languageId,
        stdin: encode(item.stdin),
        expected_output: encode(item.expectedOutput),
      })) }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => { throw new Judge0UnavailableError(); });
    if (!response.ok) throw new Judge0UnavailableError();
    const payload = await response.json() as Array<{ token?: string }>;
    const tokens = payload.map((item) => item.token).filter((token): token is string => Boolean(token));
    if (tokens.length !== input.length) throw new Judge0UnavailableError();
    return tokens;
  }

  async getBatch(tokens: string[]) {
    const fields = "token,stdout,stderr,compile_output,message,status,time,memory";
    const path = `/submissions/batch?tokens=${encodeURIComponent(tokens.join(","))}&base64_encoded=true&fields=${fields}`;
    const response = await fetch(new URL(path, this.baseUrl), {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => { throw new Judge0UnavailableError(); });
    if (!response.ok) throw new Judge0UnavailableError();
    const payload = await response.json() as { submissions?: Judge0Submission[] };
    if (!payload.submissions) throw new Judge0UnavailableError();
    return payload.submissions.map((submission) => ({
      ...submission,
      stdout: decode(submission.stdout),
      stderr: decode(submission.stderr),
      compile_output: decode(submission.compile_output),
      message: decode(submission.message),
    }));
  }
}
