import "fake-indexeddb/auto";
import { saveFranchise, getFranchise } from "../../src/lib/play-gm/franchiseStorage";
import { persistFreeAgentEligibilityRepair } from "../../src/lib/play-gm/persistFreeAgentEligibilityRepair";
import assert from "node:assert/strict";
import { repairFreeAgentEligibility } from "../../src/lib/play-gm/repairFreeAgentEligibility";
import { loadFreeAgentCandidates } from "../../src/lib/play-gm/loadFreeAgentCandidates";
import type { GMUniverse, GMPlayer } from "../../src/lib/play-gm/universeTypes";

const date = "2026-11-14";
const { candidates } = loadFreeAgentCandidates(2027, date);

const candidate = candidates.find(
  c => c.availability !== "reported-signed" &&
    c.evidence.some(e => e.type === "mlbpa-free-agent")
);

assert.ok(candidate, "No verified free agent found.");

const player: GMPlayer = {
  id: candidate.playerId,
  name: candidate.name,
  age: 30,
  position: "P",
  bats: "R",
  throws: "R",
  organizationId: null,
  rosterStatus: "free-agent",
  onFortyMan: false,
  onActiveRoster: false,
  salaryMillions: null,
  salaryType: "unknown",
  contractStatus: "Availability unresolved",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-14T15:00:00Z",
  startingDate: date,
  currentDate: date,
  season: 2027,
  teams: [],
  players: [player],
  transactions: [],
  freeAgentCandidates: [{
    ...candidate,
    availability: "unresolved",
    evidence: [],
  }],
};

const repaired = repairFreeAgentEligibility(
  universe, 2027, date
);

assert.equal(repaired.repairedCount, 1);
assert.equal(
  repaired.universe.freeAgentCandidates?.[0].availability,
  "available"
);
console.log("Verified free-agent eligibility repaired: PASS");

assert.equal(
  universe.freeAgentCandidates?.[0].availability,
  "unresolved"
);
console.log("Original universe unchanged: PASS");

assert.equal(
  repairFreeAgentEligibility(universe, 2027, "").repairedCount,
  0
);
console.log("Missing historical cutoff protected: PASS");

assert.equal(
  repairFreeAgentEligibility(
    { ...universe, season: 2028 }, 2027, date
  ).repairedCount,
  0
);
console.log("Future simulation season protected: PASS");

assert.equal(
  repairFreeAgentEligibility(
    {
      ...universe,
      players: [{ ...player, organizationId: 147 }],
    },
    2027,
    date
  ).repairedCount,
  0
);
console.log("Organizational ownership protected: PASS");

console.log("ELIGIBILITY REPAIR TESTS PASS");

const signedCandidate = loadFreeAgentCandidates(
  2027, "2026-11-28"
).candidates.find(c =>
  c.availability === "reported-signed" &&
  c.evidence.some(e => e.type === "mlbpa-free-agent") &&
  c.evidence.some(e =>
    e.type === "signing-report" &&
    e.date !== null &&
    e.date > date
  )
);

assert.ok(signedCandidate, "No historical signing test candidate found.");

const signingUniverse: GMUniverse = {
  ...universe,
  players: [{
    ...player,
    id: signedCandidate.playerId,
    name: signedCandidate.name,
  }],
  freeAgentCandidates: [{
    ...signedCandidate,
    availability: "unresolved",
    reportedSigningTeam: null,
    evidence: [],
  }],
};

const beforeSigning = repairFreeAgentEligibility(
  signingUniverse, 2027, date
);

assert.equal(
  beforeSigning.universe.freeAgentCandidates?.[0].availability,
  "available"
);
console.log("Future real-world signing excluded: PASS");

const afterSigning = repairFreeAgentEligibility(
  { ...signingUniverse, startingDate: "2026-11-28",
    currentDate: "2026-11-28" },
  2027, "2026-11-28"
);

assert.equal(
  afterSigning.universe.freeAgentCandidates?.[0].availability,
  "reported-signed"
);
console.log("Historical signing recognized: PASS");

console.log("HISTORICAL SIGNING TESTS PASS");


async function testPersistence() {
  const id = "isolated-eligibility-repair-test";

  const teams = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    name: `Test Team ${i + 1}`,
    abbreviation: `T${i + 1}`,
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: true,
  }));

  await saveFranchise({
    id,
    name: "Eligibility Repair Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: date,
    currentSeason: 2027,
    phase: "offseason",
    createdAt: universe.initializedAt,
    updatedAt: universe.initializedAt,
    universe: { ...universe, teams },
  });

  const result = await persistFreeAgentEligibilityRepair(id);
  assert.equal(result.repairedCount, 1);

  const saved = await getFranchise(id);

  assert.equal(
    saved?.universe?.freeAgentCandidates?.[0].availability,
    "available"
  );
  console.log("Eligibility correction persisted: PASS");

  assert.deepEqual(saved?.universe?.players, universe.players);
  assert.deepEqual(saved?.universe?.teams, teams);
  assert.deepEqual(saved?.universe?.transactions, universe.transactions);
  assert.equal(saved?.currentDate, date);
  console.log("Franchise state preserved: PASS");

  const repeated = await persistFreeAgentEligibilityRepair(id);
  assert.equal(repeated.repairedCount, 0);
  console.log("Duplicate repair prevented: PASS");

  console.log("PERSISTENT ELIGIBILITY REPAIR TESTS PASS");
}

testPersistence().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
