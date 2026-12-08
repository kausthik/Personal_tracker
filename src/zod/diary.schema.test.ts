// Run: node --test src/zod/diary.schema.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { saveDiarySchema } from "./diary.schema.ts";

test("only real calendar dates are accepted", () => {
  const ok = (date: unknown) => saveDiarySchema.safeParse({ date, content: "x" }).success;
  assert.equal(ok("2028-02-29"), true);
  for (const bad of ["2026-02-29", "2026-2-1", "", undefined, { $ne: null }]) assert.equal(ok(bad), false);
});

test("blank content becomes empty, which removes the entry", () => {
  assert.equal(saveDiarySchema.parse({ date: "2026-12-08", content: " \n " }).content, "");
});
