import { expect, test } from "vitest";
import { makeCube, makeManyCubes } from "./proc-meshes";

test("makeCube has lots of floats", () => {
  expect(makeCube().length).toBe(36 * 6);
});

test("makeManyCubes makes a bunch of cubes", () => {
  expect(makeManyCubes(2, () => 0.5).length).toBe(36 * 6 * 4);
});
