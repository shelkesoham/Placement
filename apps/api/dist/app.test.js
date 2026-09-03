import { describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.js";
const internalApiKey = "test-internal-api-key-that-is-long-enough";
function createRepository() {
    return {
        checkHealth: vi.fn().mockResolvedValue(undefined),
        getOnboarding: vi.fn().mockResolvedValue({ roles: [], profile: null }),
        saveProfile: vi.fn().mockResolvedValue({ authUserId: "user-1" }),
        getDashboard: vi.fn().mockResolvedValue(null),
    };
}
describe("PlacementIQ API", () => {
    it("reports database health", async () => {
        const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), logger: false });
        const response = await app.inject({ method: "GET", url: "/health" });
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({ status: "ok", service: "placementiq-api" });
        await app.close();
    });
    it("rejects protected endpoints without the internal key", async () => {
        const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), logger: false });
        const response = await app.inject({ method: "GET", url: "/v1/onboarding", headers: { "x-user-id": "user-1" } });
        expect(response.statusCode).toBe(401);
        await app.close();
    });
    it("accepts authenticated server-to-server requests", async () => {
        const repository = createRepository();
        const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository, logger: false });
        const response = await app.inject({
            method: "GET",
            url: "/v1/onboarding",
            headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" },
        });
        expect(response.statusCode).toBe(200);
        expect(repository.getOnboarding).toHaveBeenCalledWith("user-1");
        await app.close();
    });
});
//# sourceMappingURL=app.test.js.map