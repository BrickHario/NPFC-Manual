export type PlayerAvailability = {
  available: boolean;
  injured: boolean;
  injuryWeeks: number;
  injuryCategory: number;
  suspended: boolean;
  suspensionReason: "red-card" | "yellow-cards" | null;
  suspensionMatches: number;
  yellowCards: number;
};

export function readPlayerAvailability(
  view: DataView,
  playerId: number,
): PlayerAvailability | null {
  if (!Number.isInteger(playerId) || playerId < 0 || playerId >= 1016) {
    return null;
  }

  const base = 0x9710 + playerId * 0x24;
  if (base + 0x0e > view.byteLength) return null;

  const injuryByte = view.getUint8(base + 0x05);
  const injuryCategory = injuryByte >>> 4;
  const injuryWeeks = injuryByte & 0x0f;
  const injured = injuryCategory > 0;
  const cardRaw = view.getUint16(base + 0x0c, true);
  const cardStatus = (cardRaw >>> 6) & 0x0f;
  const suspended = cardStatus >= 3;

  return {
    available: !injured && !suspended,
    injured,
    injuryWeeks,
    injuryCategory,
    suspended,
    suspensionReason: !suspended ? null : cardStatus >= 10 ? "red-card" : "yellow-cards",
    suspensionMatches: suspended ? 1 : 0,
    yellowCards: cardStatus <= 3 ? cardStatus : 0,
  };
}

export function isUnavailable(availability?: PlayerAvailability | null): boolean {
  return availability?.available === false;
}

export function getAvailabilityLabel(availability?: PlayerAvailability | null): string {
  if (!availability) return "Availability unknown";
  const reasons: string[] = [];
  if (availability.injured) {
    const weeks = availability.injuryWeeks;
    reasons.push(`Injured (${weeks} ${weeks === 1 ? "week" : "weeks"})`);
  }
  if (availability.suspended) {
    reasons.push(availability.suspensionReason === "red-card"
      ? "Red card suspension"
      : availability.suspensionReason === "yellow-cards"
        ? "Yellow card suspension"
        : "Suspended");
  }
  return reasons.length ? reasons.join(" · ") : "Available";
}

export type TeamFormationSlot = {
  slot_id: number;
  fieldX: number;
  fieldY: number;
  tacticalLine: number;
};

export type FormationNameMode = "standard" | "detailed" | "compact";

export function decodeFormation(hex: string): TeamFormationSlot[] {
  if (!/^[0-9a-f]{32}$/i.test(hex)) {
    throw new Error("Invalid formation hex");
  }

  const bytes = Uint8Array.from(
    hex.match(/../g)!.map((value) => parseInt(value, 16)),
  );

  const lineCounts = [
    bytes[0] & 0x0f,
    bytes[0] >> 4,
    bytes[1] & 0x0f,
    bytes[1] >> 4,
  ];

  if (lineCounts.reduce((sum, count) => sum + count, 0) !== 10) {
    throw new Error("Invalid formation line counts");
  }

  const tacticalLines = lineCounts.flatMap((count, line) =>
    Array<number>(count).fill(line),
  );

  const view = new DataView(bytes.buffer);
  const slots: TeamFormationSlot[] = [
    { slot_id: 0, fieldX: 8, fieldY: 1, tacticalLine: -1 },
  ];

  for (let i = 0; i < 10; i++) {
    const group = Math.floor(i / 3);
    const part = i % 3;
    const offset = 2 + group * 4;

    let fieldX: number;
    let fieldY: number;

    if (part < 2) {
      const word = view.getUint16(offset + part * 2, true);
      fieldX = (word >> 10) & 31;
      fieldY = (word >> 5) & 31;
    } else {
      fieldX = bytes[offset] & 31;
      fieldY = bytes[offset + 2] & 31;
    }

    slots.push({
      slot_id: i + 1,
      fieldX,
      fieldY,
      tacticalLine: tacticalLines[i],
    });
  }

  return slots;
}

export function getFormationName(
  slots: TeamFormationSlot[],
  mode: FormationNameMode = "standard",
): string {
  const lines = [0, 0, 0, 0];

  for (const slot of slots) {
    if (slot.slot_id === 0) continue;

    if (slot.tacticalLine < 0 || slot.tacticalLine > 3) {
      throw new Error("Invalid tactical line");
    }

    lines[slot.tacticalLine]++;
  }

  if (lines.reduce((sum, count) => sum + count, 0) !== 10) {
    throw new Error("Incomplete formation");
  }

  const counts =
    mode === "compact" || (mode === "standard" && lines[3] >= 2)
      ? [lines[0], lines[1] + lines[2], lines[3]]
      : lines;

  return counts.filter((count) => count > 0).join("-");
}

type FormationSourcePlayer = {
  id: number;
  name: string;
  position: number;
  savedTypeIndex: number;
};

export type PlannerFormationPlayer = {
  id: number;
  name: string;
  rank: number;
  positionId: number | null;
  shirtNumber: number | null;
  typeIndex: number | null;
  availability: PlayerAvailability | null;
};

export type PlannerFormation = {
  stadiumId: number;
  slots: TeamFormationSlot[];
  players: PlannerFormationPlayer[];
};

const FORMATION_STORAGE_KEY = "npfc-training-planner-formation-v1";
const POSITION_GROUPS = [0, 1, 1, 2, 2, 2, 3] as const;
const STADIUM_BY_STRENGTH = [0, 0, 1, 26, 27, 27, 27, 27, 28] as const;

export function readPlannerFormation(
  view: DataView,
  players: readonly FormationSourcePlayer[],
): PlannerFormation | null {
  if (view.byteLength < 0x932) return null;

  const order = Array.from({ length: 25 }, (_, index) =>
    view.getUint8(0x89c + index),
  );

  if (new Set(order).size !== 25 || order.some((slot) => slot >= 25)) {
    return null;
  }

  const hex = Array.from({ length: 16 }, (_, index) =>
    view.getUint8(0x922 + index).toString(16).padStart(2, "0"),
  ).join("");

  let slots: TeamFormationSlot[];
  try {
    slots = decodeFormation(hex);
  } catch {
    return null;
  }

  const byId = new Map(players.map((player) => [player.id, player]));
  const roster: PlannerFormationPlayer[] = [];

  for (let rank = 0; rank < order.length; rank++) {
    const idOffset = 0xc6e + order[rank] * 0x98;
    if (idOffset + 2 > view.byteLength) return null;

    const id = view.getUint16(idOffset, true);
    const player = byId.get(id);
    if (!player) continue;

    const numberOffset = 0x9710 + id * 0x24;
    const number =
      numberOffset < view.byteLength
        ? (view.getUint8(numberOffset) & 0xfe) >>> 1
        : 0;

    roster.push({
      id,
      name: player.name,
      rank,
      positionId: POSITION_GROUPS[player.position] ?? null,
      shirtNumber: number > 0 && number <= 99 ? number : null,
      typeIndex:
        Number.isInteger(player.savedTypeIndex) &&
        player.savedTypeIndex >= 0 &&
        player.savedTypeIndex < 12
          ? player.savedTypeIndex
          : null,
      availability: readPlayerAvailability(view, id),
    });
  }

  const strength = Math.min(8, view.getUint8(0x858) & 0x0f);
  const savedStadiumId = view.getUint8(0x91a);

  return {
    stadiumId:
      savedStadiumId <= 29 ? savedStadiumId : STADIUM_BY_STRENGTH[strength],
    slots,
    players: roster,
  };
}

export function readStoredPlannerFormation(): PlannerFormation | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(FORMATION_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PlannerFormation;

    if (
      !value ||
      !Number.isInteger(value.stadiumId) ||
      value.stadiumId < 0 ||
      value.stadiumId > 29 ||
      !Array.isArray(value.slots) ||
      value.slots.length !== 11 ||
      !value.slots.every(
        (slot, index) =>
          slot &&
          slot.slot_id === index &&
          Number.isInteger(slot.fieldX) &&
          slot.fieldX >= 0 &&
          slot.fieldX <= 31 &&
          Number.isInteger(slot.fieldY) &&
          slot.fieldY >= 0 &&
          slot.fieldY <= 31 &&
          Number.isInteger(slot.tacticalLine) &&
          (index === 0
            ? slot.tacticalLine === -1
            : slot.tacticalLine >= 0 && slot.tacticalLine <= 3),
      ) ||
      !Array.isArray(value.players) ||
      !value.players.every(
        (player) =>
          player &&
          Number.isInteger(player.id) &&
          player.id >= 0 &&
          player.id < 1016 &&
          typeof player.name === "string" &&
          Number.isInteger(player.rank) &&
          player.rank >= 0 &&
          player.rank < 25,
      ) ||
      new Set(value.players.map((player) => player.rank)).size !== value.players.length
    ) {
      return null;
    }

    return value;
  } catch {
    return null;
  }
}

export function savePlannerFormation(formation: PlannerFormation | null) {
  if (formation === null) {
    localStorage.removeItem(FORMATION_STORAGE_KEY);
  } else {
    localStorage.setItem(FORMATION_STORAGE_KEY, JSON.stringify(formation));
  }
}
