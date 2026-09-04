import { describe, expect, it } from "vitest";
import { selectQuestionIds, type QuestionCandidate } from "./assessment-selection.js";

describe("selectQuestionIds", () => {
  it("allocates nine questions using role skill weights", () => {
    const candidates: QuestionCandidate[] = [
      ...Array.from({ length: 4 }, (_, index) => ({ id: `p-${index}`, skillId: "programming", weight: 35 })),
      ...Array.from({ length: 4 }, (_, index) => ({ id: `d-${index}`, skillId: "dsa", weight: 40 })),
      ...Array.from({ length: 4 }, (_, index) => ({ id: `s-${index}`, skillId: "sql", weight: 25 })),
    ];

    const selected = selectQuestionIds(candidates, 9, () => 0.5);
    expect(selected.filter((id) => id.startsWith("p-")).length).toBe(3);
    expect(selected.filter((id) => id.startsWith("d-")).length).toBe(4);
    expect(selected.filter((id) => id.startsWith("s-")).length).toBe(2);
    expect(new Set(selected).size).toBe(9);
  });

  it("never requests more questions than are available", () => {
    const selected = selectQuestionIds([{ id: "one", skillId: "skill", weight: 100 }], 9);
    expect(selected).toEqual(["one"]);
  });
});
