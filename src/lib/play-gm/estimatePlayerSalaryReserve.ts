export function estimatePlayerSalaryReserve(
  age: number | null
) {
  if (age === null || !Number.isFinite(age) || age <= 0) {
    return {
      reserveMillions: 5,
      category: "unknown-experience",
    };
  }

  if (age <= 24) {
    return {
      reserveMillions: 0.78,
      category: "young-player",
    };
  }

  if (age <= 27) {
    return {
      reserveMillions: 3,
      category: "developing-player",
    };
  }

  if (age <= 30) {
    return {
      reserveMillions: 8,
      category: "established-player",
    };
  }

  return {
    reserveMillions: 10,
    category: "veteran-player",
  };
}
