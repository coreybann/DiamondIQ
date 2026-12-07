import assert from "node:assert/strict";

import {
  MLB_POSTSEASON_DIVISIONS,
  getPostseasonTeamDivision,
} from "../../src/lib/play-gm/postseasonLeagueAlignment";

import {
  evaluatePostseasonQualification,
  comparePostseasonRecords,
} from "../../src/lib/play-gm/evaluatePostseasonQualification";

function pass(label: string) {
  console.log(label + ": PASS");
}

const records = MLB_POSTSEASON_DIVISIONS.flatMap(
  (division, divisionIndex) =>
    division.teamIds.map((teamId, index) => {
      const wins =
        [101, 90, 81, 72, 61][index] +
        (divisionIndex % 2 === 0 ? 1 : -1);

      return {
        teamId,
        wins,
        losses: 162 - wins,
        runsScored: 850 - index * 50,
        runsAllowed: 650 + index * 25,
      };
    })
);

const snapshot = structuredClone(records);

assert.equal(MLB_POSTSEASON_DIVISIONS.length, 6);

assert.equal(
  new Set(
    MLB_POSTSEASON_DIVISIONS.flatMap(
      division => division.teamIds
    )
  ).size,
  30
);

pass("All 30 MLB organizations assigned to six divisions");

assert.equal(
  getPostseasonTeamDivision(147).name,
  "AL East"
);

assert.equal(
  getPostseasonTeamDivision(119).name,
  "NL West"
);

assert.equal(
  getPostseasonTeamDivision(121).league,
  "NL"
);

assert.equal(
  getPostseasonTeamDivision(117).league,
  "AL"
);

pass("MLB league and division alignment verified");

const result =
  evaluatePostseasonQualification(records);

assert.equal(result.divisionWinners.length, 6);

pass("Six division winners qualify");

assert.equal(result.wildCards.length, 6);

pass("Six Wild Card teams qualify");

assert.equal(result.qualifiers.length, 12);

assert.equal(
  new Set(
    result.qualifiers.map(team => team.teamId)
  ).size,
  12
);

pass("Twelve unique postseason organizations selected");

for (const league of ["AL", "NL"]) {
  assert.equal(
    result.qualifiers.filter(
      team => team.league === league
    ).length,
    6
  );

  assert.equal(
    result.divisionWinners.filter(
      team => team.league === league
    ).length,
    3
  );

  assert.equal(
    result.wildCards.filter(
      team => team.league === league
    ).length,
    3
  );
}

pass("Each league receives three division winners and three Wild Cards");

for (const division of MLB_POSTSEASON_DIVISIONS) {
  const winner = result.divisionWinners.find(
    team => team.divisionId === division.id
  )!;

  const expected = records
    .filter(record =>
      division.teamIds.includes(record.teamId)
    )
    .sort(comparePostseasonRecords)[0];

  assert.equal(winner.teamId, expected.teamId);
}

pass("Highest-ranked team wins each division");

const winnerIds = new Set(
  result.divisionWinners.map(team => team.teamId)
);

assert.ok(
  result.wildCards.every(
    team => !winnerIds.has(team.teamId)
  )
);

pass("Division winners cannot occupy Wild Card positions");

for (const league of ["AL", "NL"]) {
  const expected = records
    .filter(record =>
      !winnerIds.has(record.teamId) &&
      getPostseasonTeamDivision(
        record.teamId
      ).league === league
    )
    .sort(comparePostseasonRecords)
    .slice(0, 3)
    .map(record => record.teamId);

  assert.deepEqual(
    result.wildCards
      .filter(team => team.league === league)
      .map(team => team.teamId),
    expected
  );
}

pass("Best remaining teams receive Wild Card qualification");

assert.equal(
  result.eliminatedTeamIds.length,
  18
);

assert.ok(
  result.qualifiers.every(
    team =>
      !result.eliminatedTeamIds.includes(team.teamId)
  )
);

pass("Eighteen nonqualifying teams eliminated");

const tiedA = {
  ...records[0],
  wins: 90,
  losses: 72,
  runsScored: 800,
  runsAllowed: 700,
};

const tiedB = {
  ...records[1],
  wins: 90,
  losses: 72,
  runsScored: 780,
  runsAllowed: 700,
};

assert.ok(
  comparePostseasonRecords(tiedA, tiedB) < 0
);

assert.equal(
  result.tiebreakerSource,
  "provisional-run-differential"
);

pass("Provisional standings tiebreaker applied consistently");

assert.deepEqual(
  evaluatePostseasonQualification(
    [...records].reverse()
  ),
  result
);

pass("Qualification is deterministic regardless of input order");

assert.throws(() =>
  evaluatePostseasonQualification(
    records.slice(1)
  )
);

assert.throws(() =>
  evaluatePostseasonQualification([
    ...records.slice(1),
    records[1],
  ])
);

pass("Missing and duplicate organizations rejected");

assert.throws(() =>
  evaluatePostseasonQualification([
    {
      ...records[0],
      teamId: 999,
    },
    ...records.slice(1),
  ])
);

pass("Unknown MLB organizations rejected");

assert.throws(() =>
  evaluatePostseasonQualification([
    {
      ...records[0],
      wins: records[0].wins - 1,
    },
    ...records.slice(1),
  ])
);

pass("Incomplete regular-season standings rejected");

assert.throws(() =>
  evaluatePostseasonQualification([
    {
      ...records[0],
      runsScored: -1,
    },
    ...records.slice(1),
  ])
);

assert.throws(() =>
  evaluatePostseasonQualification([
    {
      ...records[0],
      wins: records[0].wins + 1,
      losses: records[0].losses - 1,
    },
    ...records.slice(1),
  ])
);

pass("Invalid and inconsistent standings rejected");

assert.deepEqual(records, snapshot);

pass("Original regular-season standings preserved");

console.log(
  "Division winners:",
  result.divisionWinners.length
);

console.log(
  "Wild Card qualifiers:",
  result.wildCards.length
);

console.log(
  "Eliminated teams:",
  result.eliminatedTeamIds.length
);

console.log("ALL 17 POSTSEASON QUALIFICATION CHECKS PASSED");
