export const INTERNATIONAL_COUNTRY_WEIGHTS = [
  { country: "Dominican Republic", weight: 48 },
  { country: "Venezuela", weight: 28 },
  { country: "Cuba", weight: 5 },
  { country: "Mexico", weight: 4 },
  { country: "Colombia", weight: 3 },
  { country: "Panama", weight: 2 },
  { country: "Nicaragua", weight: 1.5 },
  { country: "Bahamas", weight: 1.5 },
  { country: "Brazil", weight: 1 },
  { country: "Curacao", weight: 1 },
  { country: "Aruba", weight: 0.5 },
  { country: "Taiwan", weight: 1.5 },
  { country: "South Korea", weight: 1 },
  { country: "Japan", weight: 1 },
  { country: "Australia", weight: 1 },
] as const;

const latinNames = {
  first: [
    "Adrian", "Alejandro", "Andres", "Angel",
    "Carlos", "Cristian", "Daniel", "David",
    "Diego", "Eduardo", "Emmanuel", "Gabriel",
    "Javier", "Jose", "Juan", "Luis",
    "Manuel", "Miguel", "Rafael", "Victor",
  ],
  last: [
    "Alvarez", "Castillo", "Cruz", "Diaz",
    "Fernandez", "Garcia", "Gomez", "Gonzalez",
    "Hernandez", "Jimenez", "Lopez", "Martinez",
    "Mendez", "Morales", "Perez", "Ramirez",
    "Reyes", "Rodriguez", "Sanchez", "Torres",
  ],
};

const countryNames: Record<
  string,
  { first: string[]; last: string[] }
> = {
  Japan: {
    first: ["Haruto", "Ren", "Yuto", "Sota", "Kaito", "Riku"],
    last: ["Sato", "Suzuki", "Tanaka", "Ito", "Watanabe", "Yamada"],
  },
  "South Korea": {
    first: ["Min-jun", "Ji-ho", "Seo-jun", "Hyun-woo", "Jun-ho"],
    last: ["Kim", "Lee", "Park", "Choi", "Jung", "Kang"],
  },
  Taiwan: {
    first: ["Wei", "Yu", "Chun", "Chih", "Cheng", "Hao"],
    last: ["Chen", "Lin", "Huang", "Chang", "Wang", "Liu"],
  },
  Australia: {
    first: ["Jack", "Liam", "Noah", "Oliver", "Lucas", "Thomas"],
    last: ["Smith", "Wilson", "Taylor", "Brown", "Martin", "Walker"],
  },
  Bahamas: {
    first: ["Joshua", "Isaiah", "Elijah", "Jordan", "Micah", "Caleb"],
    last: ["Johnson", "Rolle", "Ferguson", "Smith", "Davis", "Williams"],
  },
  Brazil: {
    first: ["Joao", "Pedro", "Lucas", "Rafael", "Matheus", "Gabriel"],
    last: ["Silva", "Santos", "Oliveira", "Souza", "Costa", "Pereira"],
  },
  Curacao: {
    first: ["Jayden", "Dylan", "Joshua", "Jair", "Giovanni", "Nathan"],
    last: ["Martina", "Rosario", "Jansen", "De Jong", "Maria", "Bacuna"],
  },
  Aruba: {
    first: ["Jayden", "Dylan", "Joshua", "Jair", "Giovanni", "Nathan"],
    last: ["Croes", "Geerman", "Tromp", "Maduro", "Kelly", "Jansen"],
  },
};

export function selectInternationalCountry(
  random: () => number
): string {
  const total = INTERNATIONAL_COUNTRY_WEIGHTS.reduce(
    (sum, entry) => sum + entry.weight,
    0
  );

  let draw = random() * total;

  for (const entry of INTERNATIONAL_COUNTRY_WEIGHTS) {
    draw -= entry.weight;

    if (draw < 0) return entry.country;
  }

  return INTERNATIONAL_COUNTRY_WEIGHTS[
    INTERNATIONAL_COUNTRY_WEIGHTS.length - 1
  ].country;
}

export function generateInternationalProspectName(
  country: string,
  random: () => number
): string {
  const names = countryNames[country] ?? latinNames;

  const first =
    names.first[Math.floor(random() * names.first.length)];

  const last =
    names.last[Math.floor(random() * names.last.length)];

  return first + " " + last;
}

export function generateInternationalBirthDate(
  signingYear: number,
  random: () => number
): string {
  if (
    !Number.isSafeInteger(signingYear) ||
    signingYear < 1901 ||
    signingYear > 9999
  ) {
    throw new Error("Invalid international signing year.");
  }

  const draw = random();

  const age =
    draw < 0.70 ? 16 :
    draw < 0.90 ? 17 :
    draw < 0.97 ? 18 :
    draw < 0.99 ? 19 : 20;

  const earliest = age === 16
    ? Date.UTC(signingYear - 17, 0, 16)
    : Date.UTC(signingYear - age - 1, 0, 16);

  const latest = age === 16
    ? Date.UTC(signingYear - 17, 8, 1)
    : Date.UTC(signingYear - age, 0, 15);

  const days = Math.floor(
    (latest - earliest) / 86400000
  ) + 1;

  const offset = Math.floor(random() * days);

  return new Date(
    earliest + offset * 86400000
  ).toISOString().slice(0, 10);
}
