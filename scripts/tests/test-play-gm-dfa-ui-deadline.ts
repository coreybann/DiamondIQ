import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  "src/app/play-gm/franchise/[id]/roster/page.tsx",
  "utf8"
);

assert.match(
  source,
  /const hasTime\s*=\s*deadline <= record\.resolutionDeadline;/
);

assert.doesNotMatch(
  source,
  /const hasTime\s*=\s*deadline < record\.resolutionDeadline;/
);

console.log("DFA UI deadline comparison: PASS");
