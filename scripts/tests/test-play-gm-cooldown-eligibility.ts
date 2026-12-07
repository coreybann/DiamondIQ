import assert from "node:assert/strict";
import type { GMContractOffer } from "../../src/lib/play-gm/contractOfferTypes";
import { evaluateAINegotiationCooldown } from "../../src/lib/play-gm/evaluateAINegotiationCooldown";

const offer: GMContractOffer = {
  id: "test-offer",
  playerId: 100,
  teamId: 147,
  years: 3,
  annualSalaryMillions: 20,
  totalValueMillions: 60,
  status: "pending",
  createdDate: "2026-12-01",
  resolvedDate: null,
};

const before = structuredClone(offer);

function dateAfter(days: number): string {
  const date = new Date(
    "2026-12-01T00:00:00.000Z"
  );

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

const initial = evaluateAINegotiationCooldown(
  offer,
  offer.createdDate
);

assert.equal(initial.canRevise, false);
assert.equal(initial.elapsedDays, 0);
assert.equal(
  initial.remainingDays,
  initial.cooldownDays
);

console.log("Immediate counteroffers prevented: PASS");

const early = evaluateAINegotiationCooldown(
  offer,
  dateAfter(initial.cooldownDays - 1)
);

assert.equal(early.canRevise, false);
assert.equal(early.remainingDays, 1);

console.log("Cooldown boundary enforced: PASS");

const eligible = evaluateAINegotiationCooldown(
  offer,
  dateAfter(initial.cooldownDays)
);

assert.equal(eligible.canRevise, true);
assert.equal(eligible.remainingDays, 0);

console.log("Counteroffers enabled after cooldown: PASS");

const revisedOffer: GMContractOffer = {
  ...offer,
  lastRevisedDate: dateAfter(10),
};

const revised = evaluateAINegotiationCooldown(
  revisedOffer,
  dateAfter(10)
);

assert.equal(revised.canRevise, false);
assert.equal(revised.elapsedDays, 0);
assert.equal(
  revised.remainingDays,
  initial.cooldownDays
);

console.log("Contract revisions restart cooldown: PASS");

assert.equal(
  evaluateAINegotiationCooldown(
    revisedOffer,
    dateAfter(10 + initial.cooldownDays)
  ).canRevise,
  true
);

console.log("Revised offers regain eligibility: PASS");

assert.equal(
  initial.lastActivityDate,
  offer.createdDate
);

console.log("Legacy contract offers supported: PASS");

for (const status of [
  "accepted",
  "rejected",
] as const) {
  const resolved = evaluateAINegotiationCooldown(
    {
      ...offer,
      status,
      resolvedDate: dateAfter(10),
    },
    dateAfter(20)
  );

  assert.equal(resolved.canRevise, false);
}

console.log("Resolved offers cannot be revised: PASS");

assert.throws(() =>
  evaluateAINegotiationCooldown(
    offer,
    "2026-11-30"
  )
);

assert.throws(() =>
  evaluateAINegotiationCooldown(
    {
      ...offer,
      lastRevisedDate: "2026-11-30",
    },
    dateAfter(10)
  )
);

assert.throws(() =>
  evaluateAINegotiationCooldown(
    revisedOffer,
    dateAfter(9)
  )
);

console.log("Invalid negotiation chronology rejected: PASS");

assert.deepEqual(offer, before);

console.log("Original contract offer unchanged: PASS");

console.log("AI COOLDOWN ELIGIBILITY TESTS: PASS");
