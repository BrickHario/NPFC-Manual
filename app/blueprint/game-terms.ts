import type { LookupId } from "./game-lookups";

export type Term = {
  title: string;
  explanation: string;
  lookup?: LookupId;
};

export const TERMS: Record<string, Term | undefined> = {
  grade: {
    title: "Skill level",
    explanation:
      "One of ten original player skills. Each skill begins at level 0–5.",
    lookup: "skill-points",
  },
  points: {
    title: "Skill points",
    explanation:
      "The internal number behind a skill. Training changes this number; it can rise to 1,100.",
    lookup: "skill-points",
  },
  attributes: {
    title: "Visible attributes",
    explanation:
      "The seven categories shown for a player. They are calculated from ten internal skill-point values.",
    lookup: "attribute-groups",
  },
  attrlevel: {
    title: "Attribute level",
    explanation: "A 0–5 level determined by the attribute’s point total.",
    lookup: "attribute-thresholds",
  },
  group: {
    title: "Attribute group",
    explanation:
      "The internal skills that contribute to one of the seven displayed attributes.",
    lookup: "attribute-groups",
  },
  weight: {
    title: "Position weight",
    explanation:
      "A fixed multiplier that says how important a particular skill is for goalkeeper, defence, midfield or forward.",
    lookup: "position-weights",
  },
  positionscore: {
    title: "Position score",
    explanation:
      "The original player-position comparison score, calculated from all ten skill levels. Range: 0–6,400.",
    lookup: "position-weights",
  },
  rawprice: {
    title: "Stored price",
    explanation:
      "A player's original transfer price in the game's internal price units.",
  },
  displayprice: {
    title: "Displayed price",
    explanation:
      "The internal player price multiplied by ten, as used by the game/website.",
  },
  card: {
    title: "Training card",
    explanation:
      "One of 32 cards with fixed changes to skills and player-type potentials.",
  },
  combo: {
    title: "Special combination",
    explanation:
      "A specific pair or set of three cards with its own effect. A matching combo replaces the ordinary combined effect.",
  },
  rawskill: {
    title: "Raw card skill effect",
    explanation:
      "The signed skill value written in the chosen card or combo effect. It is not yet the final point gain.",
  },
  skilldelta: {
    title: "Prepared skill effect",
    explanation:
      "A raw training skill effect multiplied by three after the original clamping step.",
  },
  growth: {
    title: "Career growth percentage",
    explanation:
      "The percentage selected from a player's original development curves for the current career stage. For normal positive training, the scale is at least 20%.",
  },
  sumraw: {
    title: "Sum of raw skill effects",
    explanation:
      "Add the ten original skill-effect values from each ingredient card. Do not substitute the special combo's replacement effects.",
  },
  tiredness: {
    title: "Training fatigue",
    explanation:
      "The separate fatigue counter gained from training. A normal training action caps the counter at 1,000.",
    lookup: "training-fatigue-states",
  },
  pot: {
    title: "Type potential",
    explanation:
      "One of twelve internal tendencies that influence the visible player type. Stored values may reach 255; the type calculation uses at most 100.",
  },
  balance: {
    title: "Weighted type balance",
    explanation:
      "For positive and negative coefficients separately: multiply each capped potential by the absolute coefficient, add the results and divide by the sum of those coefficients. Multiply each average by scale / 100, truncate both to integers, subtract negative from positive, then clamp to -50...50.",
    lookup: "type-weights",
  },
  typex: {
    title: "Type chart X",
    explanation:
      "Horizontal chart position computed from the first weighted type balance.",
  },
  typey: {
    title: "Type chart Y",
    explanation:
      "Vertical chart position computed from the other three weighted balances.",
  },
  typeid: {
    title: "Player type",
    explanation:
      "The game reads a type ID (0–11) from a fixed 101×101 lookup grid using X and Y.",
    lookup: "type-names",
  },
  strength: {
    title: "Opponent strength",
    explanation: "One of nine original opponent strength tiers, numbered 0–8.",
    lookup: "budget-table-b",
  },
  budget: {
    title: "Opponent squad budget",
    explanation:
      "The original budget lookup for the team's strength tier. Displayed amounts are ten times the stored amount.",
    lookup: "budget-table-b",
  },
  line: {
    title: "Formation line",
    explanation:
      "The number of defenders, deeper midfielders, advanced midfielders or forwards in the team's original formation.",
  },
  crowd: {
    title: "Default crowd level",
    explanation:
      "A level 1–7 chosen from an opponent's strength tier for a normal match. Special matches can override it.",
    lookup: "stadium-crowd",
  },
  pressure: {
    title: "Crowd pressure factor",
    explanation:
      "A fixed table converts crowd level into a factor from 0–3. It is not a direct 0–3 reduction of every skill.",
    lookup: "pressure-factors",
  },
  shotgrade: {
    title: "Shooting skill level",
    explanation:
      "A level 0–5 used to choose an internal shooting lookup value.",
    lookup: "shot-accuracy",
  },
  accuracy: {
    title: "Base shot accuracy value",
    explanation:
      "A numeric parameter used in shooting calculations. It is not the percentage chance of scoring.",
    lookup: "shot-accuracy",
  },
  shotspeed: {
    title: "Base shot speed",
    explanation:
      "The original six-value shot-speed lookup. The numbers are internal game units.",
    lookup: "shot-power",
  },
  staminagrade: {
    title: "Stamina level",
    explanation:
      "The player's 0–5 stamina grade used to find the starting match reserve.",
    lookup: "stamina-reserve",
  },
  reserve: {
    title: "Stamina reserve",
    explanation:
      "The six-value stamina lookup multiplied by 240. Movement-speed penalties start after accumulated match fatigue exceeds this reserve.",
    lookup: "stamina-reserve",
  },
  matchfatigue: {
    title: "Match fatigue",
    explanation:
      "Fatigue accumulated during play, separate from fatigue caused by training.",
  },
  fatigueindex: {
    title: "Fatigue index",
    explanation:
      "A number from 0–64 used to read the match-speed multiplier table.",
    lookup: "fatigue-speed",
  },
  speed: {
    title: "Remaining movement speed",
    explanation:
      "A percentage read from the fatigue table. It falls toward 75% in the studied regular movement branch.",
    lookup: "fatigue-speed",
  },
  seed: {
    title: "Random state",
    explanation:
      "A 32-bit integer changed by the game's random-number routine. The initial value is not assumed here.",
  },
  random: {
    title: "Random choice",
    explanation:
      "The game rotates the updated random state by 16 bits and takes the remainder for the requested number of choices.",
  },
};
