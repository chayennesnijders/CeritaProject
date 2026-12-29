import { describe, expect, it } from "vitest";
import { isStuck } from "./unstick";

describe("isStuck", () => {
  it("geeft de pagina terug als er niets meer open staat", () => {
    expect(isStuck("none", 0)).toBe(true);
  });
  it("laat een open venster met rust", () => {
    expect(isStuck("none", 1)).toBe(false);
    expect(isStuck("", 0)).toBe(false);
  });
});
