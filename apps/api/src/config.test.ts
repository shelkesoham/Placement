import { describe, expect, it } from "vitest";
import { readConfig } from "./config.js";

const required = {
  DATABASE_URL: "postgresql://user:password@example.com/database?sslmode=require",
  INTERNAL_API_KEY: "a-test-key-that-is-at-least-thirty-two-characters",
};

describe("API configuration", () => {
  it("uses the hosting platform PORT when API_PORT is absent", () => {
    expect(readConfig({ ...required, PORT: "10000" }).port).toBe(10000);
  });

  it("prefers the explicit API_PORT and keeps local defaults", () => {
    expect(readConfig({ ...required, PORT: "10000", API_PORT: "4100" }).port).toBe(4100);
    expect(readConfig(required).port).toBe(4000);
  });
});
