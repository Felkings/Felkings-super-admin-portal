import { expect, it } from "vitest";
import type { Company } from "@/api/companies";
import { actionsFor, missingFrom } from "./status";

it("offers only the actions a status allows", () => {
  expect(actionsFor("pending_review")).toEqual(["approve", "reject"]);
  expect(actionsFor("active")).toEqual(["suspend"]);
  expect(actionsFor("suspended")).toEqual(["reactivate"]);
  expect(actionsFor("invited")).toEqual([]);
  expect(actionsFor("rejected")).toEqual([]);
});

it("lists what a company hasn't provided", () => {
  const bare: Company = {
    id: "new",
    name: "New Coaches",
    status: "pending_review",
    statusReason: null,
    owner: { id: "o", name: "Owner", email: "owner@new.example" },
    documents: [{ type: "operating_licence", fileId: "f", state: "valid" }],
    counts: { buses: 0, crew: 0, upcomingTrips: 0 },
  };
  expect(missingFrom(bare)).toEqual(["legal name", "business registration", "registration number"]);
  const lost = [{ type: "operating_licence" as const, fileId: null, state: "valid" as const }];
  expect(missingFrom({ ...bare, documents: lost })).toContain("operating licence");
});
