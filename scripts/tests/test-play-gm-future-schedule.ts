import assert from "node:assert/strict";

import {
  generateFutureSeasonSchedule,
} from "../../src/lib/play-gm/generateFutureSeasonSchedule";

import {
  MLB_POSTSEASON_DIVISIONS,
} from "../../src/lib/play-gm/postseasonLeagueAlignment";

let passed = 0;

function pass(message: string) {
  passed++;
  console.log(`${message}: PASS`);
}

const teamIds =
  MLB_POSTSEASON_DIVISIONS.flatMap(
    division => [...division.teamIds]
  );

const snapshot = [...teamIds];

const season = 2028;
const seed = "future-schedule-test";

const games = generateFutureSeasonSchedule(
  season,
  teamIds,
  seed
);

const regular = games.filter(
  game => game.gameType === "regular-season"
);

const spring = games.filter(
  game => game.gameType === "spring-training"
);

assert.equal(regular.length, 2430);

pass("Regular season contains exactly 2430 games");

assert.equal(spring.length, 450);

pass("Spring Training contains 450 games");

for (const teamId of teamIds) {
  const home = regular.filter(
    game => game.homeTeamId === teamId
  );

  const away = regular.filter(
    game => game.awayTeamId === teamId
  );

  assert.equal(home.length + away.length, 162);
  assert.equal(home.length, 81);
  assert.equal(away.length, 81);
}

pass("All thirty organizations receive 162 games");
pass("Every organization receives 81 home and 81 away games");

for (const teamId of teamIds) {
  assert.equal(
    spring.filter(
      game => game.homeTeamId === teamId
    ).length,
    15
  );

  assert.equal(
    spring.filter(
      game => game.awayTeamId === teamId
    ).length,
    15
  );
}

pass("Every organization receives thirty spring games");

assert.equal(
  new Set(games.map(game => game.id)).size,
  games.length
);

pass("All scheduled game identities are unique");

const occupied = new Set<string>();

for (const game of games) {
  assert.notEqual(
    game.homeTeamId,
    game.awayTeamId
  );

  for (const teamId of [
    game.homeTeamId,
    game.awayTeamId,
  ]) {
    const key = `${game.date}-${teamId}`;

    assert.ok(!occupied.has(key));

    occupied.add(key);
  }
}

pass("No organization plays itself");
pass("No organization is double-booked");

for (const teamId of teamIds) {
  const opponents = new Set(
    regular
      .filter(
        game =>
          game.homeTeamId === teamId ||
          game.awayTeamId === teamId
      )
      .map(
        game =>
          game.homeTeamId === teamId
            ? game.awayTeamId
            : game.homeTeamId
      )
  );

  assert.equal(opponents.size, 29);
}

pass("Every organization faces all twenty-nine opponents");

for (const teamId of teamIds) {
  for (const opponentId of teamIds) {
    if (teamId === opponentId) continue;

    const home = regular.filter(
      game =>
        game.homeTeamId === teamId &&
        game.awayTeamId === opponentId
    ).length;

    const away = regular.filter(
      game =>
        game.homeTeamId === opponentId &&
        game.awayTeamId === teamId
    ).length;

    assert.equal(home, away);
    assert.ok(home === 2 || home === 3);
  }
}

pass("Opponent matchups have balanced home and away dates");

assert.ok(
  spring[spring.length - 1].date <
    regular[0].date
);

pass("Spring Training finishes before Opening Day");

assert.equal(
  regular[0].date,
  "2028-03-25"
);

pass("Future Opening Day established");

assert.ok(
  regular[regular.length - 1].date <
    "2028-10-01"
);

pass("Regular season finishes before October");

const playingDates = [
  ...new Set(regular.map(game => game.date)),
];

assert.equal(playingDates.length, 162);

const calendarDays =
  (
    Date.parse(playingDates[161]) -
    Date.parse(playingDates[0])
  ) / 86400000 + 1;

assert.ok(calendarDays > 162);

pass("Regular-season rest days included");

assert.ok(
  games.every(
    game =>
      game.season === season &&
      game.date.startsWith("2028-") &&
      game.status === "scheduled" &&
      game.result === null &&
      game.source === "simulated"
  )
);

pass("New-season games begin without results");

assert.deepEqual(
  generateFutureSeasonSchedule(
    season,
    teamIds,
    seed
  ),
  games
);

pass("Future schedule generation is deterministic");

assert.deepEqual(
  generateFutureSeasonSchedule(
    season,
    [...teamIds].reverse(),
    seed
  ),
  games
);

pass("Schedule generation independent of input team ordering");

assert.notDeepEqual(
  generateFutureSeasonSchedule(
    season,
    teamIds,
    "another-franchise"
  ),
  games
);

pass("Independent franchises receive independent schedules");

const following = generateFutureSeasonSchedule(
  2029,
  teamIds,
  seed
);

assert.ok(
  following.every(
    game =>
      game.season === 2029 &&
      game.date.startsWith("2029-")
  )
);

pass("Subsequent championship seasons supported");

const previousIds = new Set(
  games.map(game => game.id)
);

assert.ok(
  following.every(
    game => !previousIds.has(game.id)
  )
);

pass("Game identities remain unique across seasons");

assert.throws(() =>
  generateFutureSeasonSchedule(
    season,
    teamIds.slice(1),
    seed
  )
);

assert.throws(() =>
  generateFutureSeasonSchedule(
    season,
    [...teamIds.slice(1), teamIds[1]],
    seed
  )
);

pass("Missing and duplicate organizations rejected");

assert.throws(() =>
  generateFutureSeasonSchedule(
    0,
    teamIds,
    seed
  )
);

assert.throws(() =>
  generateFutureSeasonSchedule(
    season,
    teamIds,
    ""
  )
);

pass("Invalid schedule inputs rejected");

assert.deepEqual(
  JSON.parse(JSON.stringify(games)),
  games
);

pass("Generated schedules survive save serialization");

assert.deepEqual(teamIds, snapshot);

pass("Original organization inputs remain unchanged");

console.log();
console.log("Season:", season);
console.log("Spring Training games:", spring.length);
console.log("Regular-season games:", regular.length);
console.log("Opening Day:", regular[0].date);
console.log(
  "Regular-season finale:",
  regular[regular.length - 1].date
);
console.log("Total scheduled games:", games.length);
console.log(`ALL ${passed} FUTURE SCHEDULE CHECKS PASSED`);
