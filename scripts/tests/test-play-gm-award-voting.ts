import assert from "node:assert/strict";

import {
  conductAwardVoting,
  GM_AWARD_BALLOT_POINTS,
  type GMAwardVotingInput,
} from "../../src/lib/play-gm/conductAwardVoting";

import type {
  GMAwardCandidate,
} from "../../src/lib/play-gm/awardsTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const input: GMAwardVotingInput = {
  season: 2027,
  league: "AL",
  awardType: "mvp",
  position: null,
  announcedDate: "2027-11-15",
  seed: "award-test",
};

function candidate(
  id: number,
  score: number,
  changes: Partial<GMAwardCandidate> = {}
): GMAwardCandidate {
  return {
    playerId: id,
    playerName: "Player " + id,
    teamId: 147,
    league: "AL",
    awardType: "mvp",
    position: null,
    score,
    eligible: true,
    eligibilityReason: "Qualified",
    statistics: {},
    ...changes,
  };
}

const candidates = Array.from(
  {length: 12},
  (_, i) => candidate(
    i + 1,
    i === 0 ? 200 : 100 - i * 5
  )
);

const snapshot = structuredClone(candidates);

const outcome = conductAwardVoting(
  candidates,
  input
);

assert.equal(outcome.ballots.length, 30);
pass("Thirty simulated voting ballots generated");

assert.ok(
  outcome.ballots.every(
    ballot => ballot.length === 10
  )
);
pass("MVP ballots contain ten candidates");

assert.ok(
  outcome.ballots.every(
    ballot =>
      new Set(ballot).size === ballot.length
  )
);
pass("No duplicate players within ballots");

assert.equal(
  outcome.votingResults.reduce(
    (sum, result) =>
      sum + result.firstPlaceVotes,
    0
  ),
  30
);
pass("First-place vote accounting reconciles");

assert.equal(
  outcome.votingResults.reduce(
    (sum, result) =>
      sum + result.totalPoints,
    0
  ),
  30 * GM_AWARD_BALLOT_POINTS.mvp.reduce(
    (sum, points) => sum + points,
    0
  )
);
pass("MVP ballot points reconcile");

assert.equal(outcome.awards.length, 1);
pass("Single MVP winner selected");

assert.equal(outcome.awards[0].winnerPlayerId, 1);
pass("Clearly superior candidate wins");

assert.equal(
  outcome.awards[0].winnerPlayerName,
  "Player 1"
);
pass("Winner identity preserved");

assert.equal(
  outcome.awards[0].winnerTeamId,
  147
);
pass("Winner team attribution preserved");

assert.equal(outcome.awards[0].season, 2027);
pass("Award season preserved");

assert.equal(
  outcome.awards[0].announcedDate,
  input.announcedDate
);
pass("Announcement date preserved");

assert.ok(
  outcome.votingResults.every(
    (result, i) =>
      result.rank === i + 1
  )
);
pass("Voting rankings assigned");

assert.ok(
  outcome.votingResults.every(
    (result, i) =>
      i === 0 ||
      outcome.votingResults[i - 1].totalPoints >=
        result.totalPoints
  )
);
pass("Voting results ordered by points");

assert.deepEqual(
  conductAwardVoting(candidates, input),
  outcome
);
pass("Seeded voting deterministic");

assert.deepEqual(
  conductAwardVoting(
    [...candidates].reverse(),
    input
  ),
  outcome
);
pass("Voting independent of input order");

const cyYoung = conductAwardVoting(
  candidates.map(row => ({
    ...row,
    awardType: "cy-young" as const,
  })),
  {
    ...input,
    awardType: "cy-young",
  }
);

assert.ok(
  cyYoung.ballots.every(
    ballot => ballot.length === 5
  )
);
pass("Cy Young ballots contain five candidates");

const rookie = conductAwardVoting(
  candidates.map(row => ({
    ...row,
    awardType: "rookie-of-the-year" as const,
  })),
  {
    ...input,
    awardType: "rookie-of-the-year",
  }
);

assert.ok(
  rookie.ballots.every(
    ballot => ballot.length === 3
  )
);
pass("Rookie award ballots contain three candidates");

const outfield = conductAwardVoting(
  candidates.map(row => ({
    ...row,
    awardType: "silver-slugger" as const,
    position: "OF" as const,
  })),
  {
    ...input,
    awardType: "silver-slugger",
    position: "OF",
  }
);

assert.equal(outfield.awards.length, 3);
pass("Three outfield Silver Slugger winners selected");

assert.equal(
  new Set(
    outfield.awards.map(
      award => award.winnerPlayerId
    )
  ).size,
  3
);
pass("Outfield winners are distinct");

assert.equal(
  new Set(
    outfield.awards.map(award => award.id)
  ).size,
  3
);
pass("Multiple award identifiers remain unique");

const goldGlove = conductAwardVoting(
  [
    candidate(1, 20, {
      awardType: "gold-glove",
      position: "SS",
    }),
    candidate(2, 50, {
      awardType: "gold-glove",
      position: "CF",
    }),
  ],
  {
    ...input,
    awardType: "gold-glove",
    position: "SS",
  }
);

assert.equal(
  goldGlove.awards[0].winnerPlayerId,
  1
);
pass("Defensive positions voted separately");

const filtered = conductAwardVoting(
  [
    candidate(1, 100),
    candidate(2, 500, {
      eligible: false,
    }),
    candidate(3, 500, {
      league: "NL",
    }),
    candidate(4, 500, {
      awardType: "cy-young",
    }),
  ],
  input
);

assert.equal(filtered.votingResults.length, 1);
assert.equal(filtered.awards[0].winnerPlayerId, 1);
pass("Ineligible and unrelated candidates excluded");

assert.deepEqual(
  conductAwardVoting([], input),
  {
    ballots: [],
    votingResults: [],
    awards: [],
  }
);
pass("Empty candidate pool produces no winner");

assert.equal(
  conductAwardVoting(
    [candidate(1, 100)],
    input
  ).votingResults[0].totalPoints,
  420
);
pass("Short candidate pools supported");

assert.equal(
  conductAwardVoting(
    candidates,
    {
      ...input,
      voterCount: 15,
    }
  ).ballots.length,
  15
);
pass("Configurable voter count supported");

assert.throws(() =>
  conductAwardVoting(
    [candidate(1, 100), candidate(1, 90)],
    input
  )
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  conductAwardVoting(
    [candidate(1, Infinity)],
    input
  )
);
pass("Invalid candidate scores rejected");

assert.throws(() =>
  conductAwardVoting(candidates, {
    ...input,
    voterCount: 0,
  })
);
pass("Invalid voter counts rejected");

assert.throws(() =>
  conductAwardVoting(candidates, {
    ...input,
    announcedDate: "2027-02-30",
  })
);
pass("Invalid announcement dates rejected");

assert.throws(() =>
  conductAwardVoting(candidates, {
    ...input,
    position: "SS",
  })
);
pass("Invalid positional award configuration rejected");

assert.deepEqual(candidates, snapshot);
pass("Original candidate inputs unchanged");

assert.equal(passed, 31);

console.log();
console.log("AWARD VOTING CHECKS: 31/31 PASS");
console.log("AWARD VOTING: PASS");
