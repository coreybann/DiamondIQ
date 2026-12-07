import assert from "node:assert/strict";
import {
  createRetainedSalaryObligation,
} from "../../src/lib/play-gm/createRetainedSalaryObligation";

const input = {
  teamId: 147,
  playerId: 100,
  sourceRecordId: "dfa-1",
  source: "outright-election" as const,
  season: 2027,
  createdDate: "2026-11-18",
  annualSalaryMillions: 10,
  retainedSalaryMillions: 10,
};

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const active = createRetainedSalaryObligation(input);

assert.equal(active.status, "active");
assert.equal(active.retainedSalaryMillions, 10);
pass("Full retained salary obligation created");

const partial = createRetainedSalaryObligation({
  ...input,
  retainedSalaryMillions: 4,
});

assert.equal(partial.retainedSalaryMillions, 4);
assert.equal(partial.status, "active");
pass("Partial retained salary supported");

const forfeited = createRetainedSalaryObligation({
  ...input,
  retainedSalaryMillions: 0,
});

assert.equal(forfeited.status, "resolved");
pass("Confirmed zero obligation recognized");

const unknown = createRetainedSalaryObligation({
  ...input,
  retainedSalaryMillions: null,
});

assert.equal(unknown.status, "requires-review");
assert.equal(unknown.retainedSalaryMillions, null);
pass("Unresolved salary obligation protected");

const unknownSalary = createRetainedSalaryObligation({
  ...input,
  annualSalaryMillions: null,
  retainedSalaryMillions: null,
});

assert.equal(unknownSalary.annualSalaryMillions, null);
assert.equal(unknownSalary.status, "requires-review");
pass("Unknown annual salary preserved");

assert.equal(active.teamId, 147);
assert.equal(active.playerId, 100);
assert.equal(active.sourceRecordId, "dfa-1");
pass("Original organization and transaction linked");

assert.notEqual(
  active.id,
  createRetainedSalaryObligation(input).id
);
pass("Unique obligation identifiers generated");

assert.throws(
  () => createRetainedSalaryObligation({
    ...input,
    retainedSalaryMillions: 11,
  }),
  /exceeds annual salary/
);
pass("Excessive retained salary rejected");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(
    () => createRetainedSalaryObligation({
      ...input,
      retainedSalaryMillions: amount,
    }),
    /Invalid retained salary amount/
  );
}
pass("Invalid financial amounts rejected");

assert.throws(
  () => createRetainedSalaryObligation({
    ...input,
    teamId: -1,
  }),
  /Invalid retained salary ownership/
);
pass("Invalid organization rejected");

assert.throws(
  () => createRetainedSalaryObligation({
    ...input,
    sourceRecordId: "",
  }),
  /Missing retained salary source record/
);
pass("Missing transaction reference rejected");

assert.throws(
  () => createRetainedSalaryObligation({
    ...input,
    createdDate: "2026-02-30",
  }),
  /Invalid retained salary date/
);
pass("Invalid obligation date rejected");

assert.throws(
  () => createRetainedSalaryObligation({
    ...input,
    season: 0,
  }),
  /Invalid retained salary season/
);
pass("Invalid obligation season rejected");

for (const source of ["release", "trade"] as const) {
  assert.equal(
    createRetainedSalaryObligation({
      ...input,
      source,
    }).source,
    source
  );
}
pass("Future release and trade obligations supported");

const before = structuredClone(input);

createRetainedSalaryObligation(input);

assert.deepEqual(input, before);
pass("Original financial information preserved");

console.log("\nRETAINED SALARY LEDGER TESTS: PASS");
