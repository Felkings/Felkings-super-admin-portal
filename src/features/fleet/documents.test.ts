import { expect, it } from "vitest";
import { papers } from "./documents";

it("names the worst problem first", () => {
  const needed = ["insurance", "roadworthy"] as const;
  const check = (documents: Parameters<typeof papers>[0]) => papers(documents, [...needed]).label;
  expect(check([{ type: "insurance", state: "expired" }])).toBe("Insurance expired");
  expect(check([{ type: "insurance", state: "valid" }])).toBe("Roadworthy missing");
  expect(
    check([
      { type: "insurance", state: "valid" },
      { type: "roadworthy", state: "expiring" },
    ]),
  ).toBe("Roadworthy ends soon");
  expect(
    check([
      { type: "insurance", state: "valid" },
      { type: "roadworthy", state: "valid" },
    ]),
  ).toBe("All fine");
});
