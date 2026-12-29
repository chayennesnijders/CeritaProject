import { describe, expect, it } from "vitest";
import { canAdminDelete } from "./account-delete";

const base = { self: "a", target: "b", roles: [], coach: false };
describe("canAdminDelete", () => {
  it("mag een gewoon lid verwijderen", () => expect(canAdminDelete(base)).toBeNull());
  it("nooit je eigen account", () =>
    expect(canAdminDelete({ ...base, target: "a" })).toMatch(/eigen account/));
  it("nooit het team", () => {
    for (const r of ["owner", "admin", "moderator"])
      expect(canAdminDelete({ ...base, roles: [r] })).toMatch(/team/);
  });
  it("nooit een coach", () => expect(canAdminDelete({ ...base, coach: true })).toMatch(/coach/));
});
