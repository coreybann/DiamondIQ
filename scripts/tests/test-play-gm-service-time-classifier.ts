import assert from "node:assert/strict";
import {
  classifyServiceTimeTransaction,
  type GMServiceTimeTransaction,
  type GMServiceTimeEvent,
} from "../../src/lib/play-gm/classifyServiceTimeTransaction";

const base: GMServiceTimeTransaction = {
  id: 1,
  date: "2026-05-04",
  effectiveDate: "2026-05-04",
  typeCode: "SE",
};

function check(
  label: string,
  input: Partial<GMServiceTimeTransaction>,
  expected: GMServiceTimeEvent,
  review = false
) {
  const transaction = { ...base, ...input };
  const before = structuredClone(transaction);

  const result =
    classifyServiceTimeTransaction(transaction);

  assert.equal(result.event, expected, label);
  assert.equal(result.requiresReview, review, label);
  assert.deepEqual(transaction, before);

  console.log(`${label}: PASS`);
}

check("MLB contract selection", {
  fromTeam: { id: 531 },
  toTeam: { id: 147 },
}, "enter-mlb");

check("MLB recall", {
  typeCode: "CU",
  fromTeam: { id: 531 },
  toTeam: { id: 147 },
}, "enter-mlb");

check("MLB option", {
  typeCode: "OPT",
  fromTeam: { id: 147 },
  toTeam: { id: 531 },
}, "leave-mlb");

check("MLB outright", {
  typeCode: "OUT",
  fromTeam: { id: 147 },
  toTeam: { id: 531 },
}, "leave-mlb");

check("MLB injured-list placement", {
  typeCode: "SC",
  toTeam: { id: 147 },
  description: "Placed on the 10-day injured list.",
}, "preserve-service");

check("MLB injured-list activation", {
  typeCode: "SC",
  toTeam: { id: 147 },
  description: "Activated from the 60-day injured list.",
}, "preserve-service");

check("Historical disabled-list placement", {
  typeCode: "SC",
  toTeam: { id: 147 },
  description: "Placed on the 15-day disabled list.",
}, "preserve-service");

check("Paternity leave", {
  typeCode: "SC",
  toTeam: { id: 119 },
  description: "Placed on the paternity list.",
}, "preserve-service");

check("Minor-league injury ignored", {
  typeCode: "SC",
  toTeam: { id: 531 },
  description: "Placed on the 7-day injured list.",
}, "ignore");

check("All-Star activation ignored", {
  typeCode: "SC",
  toTeam: { id: 159 },
  description: "Activated player.",
}, "ignore");

check("International activation ignored", {
  typeCode: "SC",
  toTeam: { id: 940 },
  description: "Activated player.",
}, "ignore");

check("MLB trade", {
  typeCode: "TR",
  fromTeam: { id: 111 },
  toTeam: { id: 119 },
}, "organization-change");

check("Ambiguous MLB status change", {
  typeCode: "SC",
  toTeam: { id: 147 },
  description: "Roster status changed.",
}, "requires-review", true);

check("Conflicting promotion dates", {
  typeCode: "SE",
  date: "2014-06-28",
  effectiveDate: "2014-07-19",
  toTeam: { id: 111 },
}, "enter-mlb", true);

check("Retroactive injured-list placement", {
  typeCode: "SC",
  date: "2026-06-05",
  effectiveDate: "2026-06-02",
  toTeam: { id: 147 },
  description: "Placed on the 10-day injured list.",
}, "preserve-service");

check("Unclassified MLB transaction", {
  typeCode: "UNKNOWN",
  toTeam: { id: 147 },
}, "requires-review", true);

check("Administrative number change ignored", {
  typeCode: "NUM",
  toTeam: { id: 147 },
  description: "Player changed uniform number.",
}, "ignore");

check("Explicit amateur signing ignored", {
  typeCode: "SGN",
  toTeam: { id: 147 },
  description: "Signed as an amateur free agent.",
}, "ignore");

check("Unspecified signing requires review", {
  typeCode: "SGN",
  toTeam: { id: 147 },
  description: "New York Yankees signed player.",
}, "requires-review", true);

check("Non-roster spring invitation ignored", {
  typeCode: "ASG",
  toTeam: { id: 147 },
  description: "Invited non-roster player to spring training.",
}, "ignore");

check("MLB rehabilitation assignment preserves service", {
  typeCode: "ASG",
  fromTeam: { id: 147 },
  toTeam: { id: 531 },
  description: "Sent player on a rehab assignment.",
}, "preserve-service");

check("Ambiguous assignment requires review", {
  typeCode: "ASG",
  toTeam: { id: 147 },
  description: "Player assigned to New York Yankees.",
}, "requires-review", true);

check("Declared free agency ends roster membership", {
  typeCode: "DFA",
  fromTeam: { id: 147 },
  description: "Player elected free agency.",
}, "leave-mlb");

check("Ambiguous DFA code requires review", {
  typeCode: "DFA",
  fromTeam: { id: 147 },
  description: "Player designated for assignment.",
}, "requires-review", true);

console.log("\nSERVICE TIME CLASSIFIER TESTS: PASS");
