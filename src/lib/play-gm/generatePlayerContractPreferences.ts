export function generatePlayerContractPreferences(
  playerId: number,
  age: number | null
) {
  if (!Number.isSafeInteger(playerId) || playerId <= 0) {
    throw new Error("Invalid player ID.");
  }

  if (
    age !== null &&
    (!Number.isFinite(age) || age <= 0)
  ) {
    throw new Error("Invalid player age.");
  }

  function variation(salt: number) {
    const seed = Math.imul(
      playerId ^ salt,
      2654435761
    ) >>> 0;

    return (seed % 1000) / 999;
  }

  const effectiveAge = age ?? 29;

  const raw = {
    guaranteedMoney: 30 + variation(11) * 20,
    annualSalary: 15 + variation(23) * 15,
    contractSecurity:
      10 + variation(37) * 15 +
      (effectiveAge >= 30 ? 8 : 0),
    playingTime:
      10 + variation(41) * 15 +
      (effectiveAge <= 27 ? 8 : 0),
    competitiveness:
      5 + variation(53) * 20 +
      (effectiveAge >= 32 ? 8 : 0),
    familiarity: 3 + variation(67) * 12,
  };

  const total = Object.values(raw).reduce(
    (sum, value) => sum + value,
    0
  );

  return {
    playerId,
    age,
    weights: {
      guaranteedMoney: raw.guaranteedMoney / total,
      annualSalary: raw.annualSalary / total,
      contractSecurity: raw.contractSecurity / total,
      playingTime: raw.playingTime / total,
      competitiveness: raw.competitiveness / total,
      familiarity: raw.familiarity / total,
    },
  };
}
