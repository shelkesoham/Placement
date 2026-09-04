import { describe, expect, it } from "vitest";
import { buildApiHeaders } from "./request-headers";

describe("buildApiHeaders", () => {
  it("does not label a bodyless request as JSON", () => {
    const headers = buildApiHeaders("user-id", "test-internal-key", { method: "POST" });

    expect(headers.has("content-type")).toBe(false);
  });

  it("labels requests with a JSON body correctly", () => {
    const headers = buildApiHeaders("user-id", "test-internal-key", {
      method: "PUT",
      body: JSON.stringify({ optionId: "option-id" }),
    });

    expect(headers.get("content-type")).toBe("application/json");
  });
});
