export type LookupId =
  | "internal-skills"
  | "skill-points"
  | "attribute-groups"
  | "attribute-thresholds"
  | "position-weights"
  | "recovery"
  | "action-learning"
  | "training-fatigue-states"
  | "injury-duration"
  | "type-weights"
  | "type-names"
  | "budget-table-b"
  | "squad-size"
  | "stadium-crowd"
  | "pressure-factors"
  | "shot-accuracy"
  | "shot-power"
  | "stamina-reserve"
  | "fatigue-speed"
  | "sport-caravela"
  | "match-actions"
  | "manager-discipline"
  | "manager-substitution"
  | "offensive-orientation"
  | "away-penalty";

export type Lookup = {
  id: LookupId;
  title: string;
  columns: string[];
  rows: (string | number)[][];
  description: string;
  rowIcons?: string[];
  gradeColumn?: number;
};

export const SKILL_ICONS = {
  shooting: "/shoot-icon.png",
  speed: "/run-icon.png",
  stamina: "/stamina-icon.png",
  technique: "/technic-icon.png",
  toughness: "/strenght-icon.png",
  jumping: "/jump-icon.png",
  willpower: "/will-icon.png",
};

export const GRADE_ICONS = [
  { name: "E", icon: "/E-icon.png" },
  { name: "D", icon: "/D-icon.png" },
  { name: "C", icon: "/C-icon.png" },
  { name: "B", icon: "/B-icon.png" },
  { name: "A", icon: "/A-icon.png" },
  { name: "S", icon: "/S-icon.png" },
];

export const SKILLS = [
  {
    name: "Shooting accuracy",
    icon: "/shooting-accuracy.png",
    weights: [0, 2, 5, 12],
  },
  {
    name: "Shooting power",
    icon: "/shooting-power.png",
    weights: [10, 3, 4, 11],
  },
  {
    name: "Speed",
    icon: SKILL_ICONS.speed,
    weights: [10, 10, 7, 5],
  },
  {
    name: "Stamina",
    icon: SKILL_ICONS.stamina,
    weights: [0, 5, 15, 2],
  },
  {
    name: "Dribbling",
    icon: "/dribbling.png",
    weights: [8, 2, 10, 5],
  },
  {
    name: "Tackling",
    icon: "/tackling.png",
    weights: [7, 10, 6, 0],
  },
  {
    name: "Ball control",
    icon: "/ballcontrole.png",
    weights: [10, 2, 5, 8],
  },
  {
    name: "Strength",
    icon: SKILL_ICONS.toughness,
    weights: [1, 12, 5, 10],
  },
  {
    name: "Jump",
    icon: SKILL_ICONS.jumping,
    weights: [10, 10, 2, 3],
  },
  {
    name: "Willpower",
    icon: SKILL_ICONS.willpower,
    weights: [8, 8, 5, 8],
  },
];

const ATTRIBUTES = [
  { name: "Shooting", icon: SKILL_ICONS.shooting, skills: [1, 2] },
  { name: "Speed", icon: SKILL_ICONS.speed, skills: [3] },
  { name: "Stamina", icon: SKILL_ICONS.stamina, skills: [4] },
  { name: "Technique", icon: SKILL_ICONS.technique, skills: [5, 6, 7] },
  { name: "Toughness", icon: SKILL_ICONS.toughness, skills: [8] },
  { name: "Jumping", icon: SKILL_ICONS.jumping, skills: [9] },
  { name: "Willpower", icon: SKILL_ICONS.willpower, skills: [10] },
];

const ACTION_LEARNING_MULTIPLIERS = [8, 9, 10, 12, 14, 16];

function skillId(id: number) {
  return `skill_${String(id).padStart(2, "0")}`;
}

function attributeFormula(skills: number[]) {
  const expression = skills.map(skillId).join(" + ");

  return skills.length === 1
    ? expression
    : `(${expression}) / ${skills.length}`;
}

export const LOOKUPS: Lookup[] = [
  {
    id: "internal-skills",
    title: "Ten internal skills",
    columns: ["Skill", "ID"],
    rows: SKILLS.map(({ name }, index) => [name, skillId(index + 1)]),
    rowIcons: SKILLS.map(({ icon }) => icon),
    description: "",
  },
  {
    id: "skill-points",
    title: "Skill levels → points",
    columns: ["Skill level", "Starting points"],
    gradeColumn: 0,
    rows: [
      [0, 0],
      [1, 50],
      [2, 150],
      [3, 350],
      [4, 600],
      [5, 1000],
    ],
    description: "",
  },
  {
    id: "attribute-groups",
    title: "Attribute calculation",
    columns: ["Attribute", "Calculation"],
    rows: ATTRIBUTES.map(({ name, skills }) => [
      name,
      attributeFormula(skills),
    ]),
    rowIcons: ATTRIBUTES.map(({ icon }) => icon),
    description: "",
  },
  {
    id: "attribute-thresholds",
    title: "Visible attribute grade thresholds",
    columns: ["Level", "From", "To"],
    gradeColumn: 0,
    rows: [
      [0, 0, 49],
      [1, 50, 149],
      [2, 150, 349],
      [3, 350, 599],
      [4, 600, 999],
      [5, 1000, "≥1000"],
    ],
    description: "",
  },
  {
    id: "position-weights",
    title: "Position aptitude weights",
    columns: ["Skill", "GK", "Defence", "Midfield", "Forward"],
    rows: SKILLS.map(({ name, weights }) => [name, ...weights]),
    rowIcons: SKILLS.map(({ icon }) => icon),
    description: "Position weights for the ten original skill grades.",
  },
  {
    id: "recovery",
    title: "Recovery conversion table",
    columns: ["Level", "RecoveryRaw", "Recovery per week"],
    gradeColumn: 0,
    rows: [
      [0, "0–49", 70],
      [1, "50–149", 80],
      [2, "150–349", 92],
      [3, "350–599", 106],
      [4, "600–999", 116],
      [5, "≥1000", 122],
    ],
    description: "",
  },
  {
    id: "action-learning",
    title: "Action Learning multipliers",
    columns: ["Action Learning", "Multiplier", "Base XP %"],
    gradeColumn: 0,
    rows: ACTION_LEARNING_MULTIPLIERS.map((multiplier, level) => [
      level,
      multiplier,
      `${(multiplier / 16) * 100}%`,
    ]),
    description: "",
  },
  {
    id: "training-fatigue-states",
    title: "Training fatigue status",
    columns: ["Fatigue", "State"],
    rows: [
      ["0–399", 0],
      ["400–699", 1],
      ["700+", 2],
    ],
    description: "",
  },
  {
    id: "injury-duration",
    title: "Injury duration probabilities",
    columns: [
      "Injury duration",
      "Fatigue 0–399",
      "Fatigue 400–699",
      "Fatigue 700–1000",
    ],
    rows: [
      ["2 weeks", "50%", "20%", "10%"],
      ["3 weeks", "30%", "24%", "30%"],
      ["4 weeks", "20%", "30%", "20%"],
      ["5 weeks", "0%", "20%", "15%"],
      ["6 weeks", "0%", "3%", "10%"],
      ["8 weeks", "0%", "2%", "10%"],
      ["12 weeks", "0%", "1%", "5%"],
    ],
    description:
      "These probabilities determine the duration of an injury once an injury occurs.",
  },
  {
    id: "type-weights",
    title: "Player-type projection matrix",
    columns: ["Potential", "Balance 0", "Balance 1", "Balance 2", "Balance 3"],
    rows: [
      ["P01", -1, 0, 4, 0],
      ["P02", -1, 0, -3, 0],
      ["P03", -1, 0, -1, -1],
      ["P04", -1, 0, 1, 1],
      ["P05", -1, 0, 1, -1],
      ["P06", 1, -2, 0, 0],
      ["P07", 1, -3, 0, 0],
      ["P08", 1, 2, 0, 0],
      ["P09", 1, 0, 0, -2],
      ["P10", 1, 0, 0, 1],
      ["P11", 1, 2, 0, 0],
      ["P12", 1, 3, 0, 0],
    ],
    description: "",
  },
  {
    id: "type-names",
    title: "Player types — original names",
    columns: ["ID", "English", "German"],
    rows: [
      [0, "Balanced", "Allrounder"],
      [1, "Dynamo", "Antreiber"],
      [2, "Worker", "Arbeiter"],
      [3, "Maverick", "Solist"],
      [4, "Stopper", "Stopper"],
      [5, "Backup", "Absicherer"],
      [6, "Marker", "Bewacher"],
      [7, "Seeker", "Abfänger"],
      [8, "Explorer", "Zuspieler"],
      [9, "Sprinter", "Sprinter"],
      [10, "Creator", "Vorbereiter"],
      [11, "Chancer", "Schlitzohr"],
    ],
    description: "Original English and German game-localized names.",
  },
  {
    id: "budget-table-b",
    title: "Squad budget — B",
    columns: ["Strength", "Internal", "Displayed"],
    rows: [
      [0, 500, 5000],
      [1, 800, 8000],
      [2, 1200, 12000],
      [3, 2400, 24000],
      [4, 3600, 36000],
      [5, 4500, 45000],
      [6, 6000, 60000],
      [7, 9000, 90000],
      [8, 13000, 130000],
    ],
    description: "The budget lookup function uses Table B.",
  },
  {
    id: "squad-size",
    title: "Opponent squad size",
    columns: ["Opponent team group", "Squad size"],
    rows: [
      ["IDs 0–30, tier 0", 18],
      ["IDs 0–30, tier >0", 23],
      ["IDs 31–43", 22],
    ],
    description: "Special team 44 has different access paths.",
  },
  {
    id: "stadium-crowd",
    title: "Fallback stadium and default crowd",
    columns: ["Strength", "Default crowd"],
    rows: [
      [0, 1],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [5, 5],
      [6, 6],
      [7, 7],
      [8, 7],
    ],
    description:
      "Normal match defaults. Special matches can override the crowd.",
  },
  {
    id: "pressure-factors",
    title: "Crowd level → pressure factor",
    columns: ["Crowd level", "Factor"],
    rows: [
      [0, 0],
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 2],
      [5, 2],
      [6, 3],
      [7, 3],
    ],
    description: "",
  },
  {
    id: "shot-accuracy",
    title: "Base shot accuracy",
    columns: ["Skill level", "Base accuracy value"],
    gradeColumn: 0,
    rows: [
      [0, 30],
      [1, 45],
      [2, 55],
      [3, 70],
      [4, 80],
      [5, 90],
    ],
    description: "An internal shot value, not a success percentage.",
  },
  {
    id: "shot-power",
    title: "Base shot speed",
    columns: ["Skill level", "Base shot speed"],
    gradeColumn: 0,
    rows: [
      [0, 106],
      [1, 120],
      [2, 133],
      [3, 140],
      [4, 146],
      [5, 160],
    ],
    description: "An internal speed value, not a distance or a probability.",
  },
  {
    id: "stamina-reserve",
    title: "Match stamina reserves",
    columns: ["Skill level", "Base", "Reserve"],
    gradeColumn: 0,
    rows: [
      [0, 25, 6000],
      [1, 30, 7200],
      [2, 35, 8400],
      [3, 40, 9600],
      [4, 45, 10800],
      [5, 55, 13200],
    ],
    description: "",
  },
  {
    id: "fatigue-speed",
    title: "Match fatigue → speed multiplier",
    columns: ["Index", "Speed %"],
    rows: [
      [0, 100],
      [16, 98],
      [24, 93],
      [32, 85],
      [40, 79],
      [48, 76],
      [64, 75],
    ],
    description:
      "Selected checkpoints from the original 65-entry speed lookup.",
  },

  {
    id: "sport-caravela",
    title: "Opponent replacement by country",
    columns: ["Selected Country", "Replaced Team"],
    rows: [
      ["France", "Marianne FC"],
      ["Germany", "Sturm und Drang"],
      ["Italy", "Artisti del gol"],
      ["Netherlands", "Oranjedam"],
      ["Spain", "Cervantia FC"],
      ["United Kingdom", "Bulldog FC"],
    ],
    description: "",
  },

  {
    id: "match-actions",
    title: "Match Actions and their effects",
    columns: ["Combo", "Effect"],
    rows: [
      [
        "Banana Shot / FK Master / Free Kick Legend",
        "Enables curved shots and free kicks, with a 20% activation chance in suitable free-kick situations.",
      ],
      [
        "Step Over",
        "Enables a special step-over move during direct encounters that interrupts the opponent's movement.",
      ],
      [
        "Pivot Turn",
        "Unlocks the Pivot Turn ability flag, but its specific effect on the match engine has not been confirmed.",
      ],
      [
        "Captaincy",
        "Prioritises the player during captain selection with an internal selection bonus of 1000 points.",
      ],
      [
        "Offside Trap",
        "Unlocks the Offside Trap ability flag, but a separate offside calculation using this flag has not been confirmed.",
      ],
      [
        "Overhead Kick",
        "Enables an overhead kick under suitable conditions involving ball height, ball position and distance from goal.",
      ],
      [
        "Power Shot",
        "Increases the internal trajectory counter from 10 to 30 for certain shots.",
      ],
      [
        "Lob Shot",
        "Enables a special shot with an arcing trajectory under suitable conditions.",
      ],
      [
        "Super Long Shot",
        "Enables a direct shot in certain situations where another action would normally be selected.",
      ],
      [
        "Diving Header",
        "Enables a diving header with a conditional activation chance of 30%.",
      ],
      [
        "No-Look Pass",
        "Enables a no-look pass with a conditional activation chance of 30%.",
      ],
      [
        "Long Throw",
        "Prioritises the player during throw-in taker selection with an internal selection bonus of 100 points.",
      ],
      [
        "360° Turn",
        "Enables a special spinning move during direct encounters that temporarily locks the opponent into an action state.",
      ],
      [
        "Attacking Goalkeeper",
        "Allows the goalkeeper to leave their normal position and join the attack when trailing after the 80th minute.",
      ],
      [
        "Blind Plane / Rock-A-Bye / Samba Steps / Acrobatics / Golden Feet / Choo-Choo Train",
        "Unlocks the corresponding goal celebration for the player.",
      ],
    ],
    description: "",
  },

  {
    id: "manager-discipline",
    title: "Discipline effects",
    columns: [
      "Discipline",
      "Captain marking probability",
      "Earliest formation change",
    ],
    rows: [0, 20, 50, 80, 100].map((value) => [
      value,
      `${100 - value}%`,
      `${35 + Math.floor(value / 2)} min`,
    ]),
    description: "",
  },
  {
    id: "manager-substitution",
    title: "Substitution rating bonus",
    columns: ["Substitution", "Rating bonus"],
    rows: [0, 20, 50, 80, 100].map((value) => [
      value,
      `+${10 + Math.floor(value / 2)}`,
    ]),
    description: "",
  },

  {
    id: "offensive-orientation",
    title: "Orientation ranges",
    columns: ["Orientation", "Behaviour"],
    rows: [
      ["0–35", "Defensive"],
      ["36–64", "Situational"],
      ["65–100", "Offensive"],
    ],
    description: "",
  },
  {
    id: "away-penalty",
    title: "Penalty probabilities at maximum pressure factor",
    columns: ["Grade", "0", "-1", "-2", "-3"],
    gradeColumn: 0,
    rows: [
      [0, "18.2%", "18.2%", "18.2%", "45.5%"],
      [1, "25%", "25%", "25%", "25%"],
      [2, "30.3%", "30.3%", "30.3%", "9.1%"],
      [3, "40%", "40%", "20%", "0%"],
      [4, "55.6%", "44.4%", "0%", "0%"],
      [5, "100%", "0%", "0%", "0%"],
    ],
    description: "",
  },
];
