"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  combineTrainingPots,
  getGroupedTrainingFatigue,
  getPlayerTrainingMatchActions,
  getTrainingGroups,
  resolveTrainingSelection,
} from "./training-types";
import type { SelectedTraining, TrainingEntry } from "./training-types";
import type { PlayerTypeSelection } from "./player-selection";
import {
  getSavedPlayerIds,
  removeSavedPlayerId,
  savePlayerIds,
} from "./player-selection";
import {
  readImportedPlayers,
  saveImportedPlayers,
  removeImportedPlayer,
  type ImportedSavePlayer,
} from "./save-parser";
import ImportSaveButton from "./ImportSaveButton";
import TypesChart from "./TypesChart";
import MovementChart from "./MovementChart";
import PlannerFormationView from "./PlannerFormationView";
import {
  readStoredPlannerFormation,
  savePlannerFormation,
  type PlannerFormation,
} from "./formation-save";
import { playerTypeRows } from "./player-type-data";
import {
  PLAYER_TYPE_COLORS,
  PLAYER_TYPE_NAMES,
  calculateAttributes,
  calculateWeeklyRecovery,
  type Language,
  type MatchActionLabel,
} from "../../lib/utils";
import {
  calculatePlayerPosition,
  calculateTrainingStep,
} from "./player-type-calculation";
import styles from "./TypesChart.module.css";
import { TypePlayers, type PlayerDisplay } from "./TypePlayers";
import LanguageSwitcher from "../LanguageSwitcher";
import TrainingSelectFilter from "./TrainingSelectFilter";
import { usePotentialCurves } from "./PotentialCurvesProvider";

const SKILL_VALUES = [0, 50, 150, 350, 600, 1000] as const;

const SKILL_GROUPS = [[0, 1], [2], [3], [4, 5, 6], [7], [8], [9]];

function getPotentialPercent(
  curve: number[] | null | undefined,
  trainingWeeks: number,
): number | undefined {
  const index = Math.max(0, Math.min(32, Math.floor(trainingWeeks / 12)));
  return curve?.[index];
}

function applySkillTraining(
  currentSkills: number[],
  rawChanges: number[],
  potentialPercent: number,
): number[] {
  const effectivePotential = Math.max(20, potentialPercent);

  const prepared = Array.from({ length: 10 }, (_, index) => {
    const raw = Math.trunc(rawChanges[index] ?? 0);
    return Math.max(-30, Math.min(30, raw)) * 3;
  });

  for (const group of SKILL_GROUPS) {
    let redistributed = 0;

    for (const index of group) {
      if (currentSkills[index] > 999 && prepared[index] > 0) {
        redistributed += prepared[index];
        prepared[index] = 0;
      }
    }

    if (redistributed > 0) {
      const share = Math.trunc(redistributed / group.length);

      for (const index of group) {
        prepared[index] += share;
      }
    }
  }

  return currentSkills.map((current, index) => {
    const change = prepared[index];

    const actualDelta =
      change > 0 ? Math.trunc((change * effectivePotential) / 100) : change;

    return Math.max(0, Math.min(1100, current + actualDelta));
  });
}

function applyExtraValues(
  current: [number, number],
  xtra_01: number,
  xtra_02: number,
): [number, number] {
  return [
    Math.max(
      0,
      Math.min(100, current[0] + Math.max(-30, Math.min(30, xtra_01)) * 2),
    ),
    Math.max(
      0,
      Math.min(100, current[1] + Math.max(-30, Math.min(30, xtra_02)) * 2),
    ),
  ];
}

const TRAINING_STORAGE_KEY = "npfc-player-training-orders-v1";
const POSITION_STORAGE_KEY = "npfc-player-type-positions-v1";
const MOVEMENT_POSITION_STORAGE_KEY = "npfc-player-movement-positions-v1";
const SELECTED_PLAYER_STORAGE_KEY = "npfc-selected-player-v1";

type Position = { x: number; y: number };
type TrainingOrders = Record<string, SelectedTraining[]>;
type PlayerEntry = PlayerTypeSelection | ImportedSavePlayer;
type MovementPlayerDisplay = PlayerDisplay & {
  initialExtraValues: [number, number];
  finalExtraValues: [number, number];
  movementPath: [number, number][];
  movementDataAvailable: boolean;
};

type PlayerTypesClientProps = {
  trainings: TrainingEntry[];
  initialLanguage: Language;
  initialPlayers: PlayerTypeSelection[];
  goalkeeperIds: number[];
  playerPositions: Partial<Record<number, number>>;
  matchActionLabels: readonly (readonly [number, MatchActionLabel])[];
};

function isImportedPlayer(player: PlayerEntry): player is ImportedSavePlayer {
  return "source" in player && player.source === "save";
}

function mergePlayers(
  marketplace: PlayerTypeSelection[],
  imported: ImportedSavePlayer[],
): PlayerEntry[] {
  const map = new Map<number, PlayerEntry>();

  for (const player of marketplace) {
    map.set(player.id, player);
  }

  for (const player of imported) {
    map.set(player.id, player);
  }

  return [...map.values()];
}

function clampCoordinate(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getPlayerTypeId(x: number, y: number): number {
  const row = playerTypeRows[clampCoordinate(y)];

  if (!row) return 0;

  for (let i = 0; i < row.length; i += 2) {
    if (x <= row[i]) return row[i + 1];
  }

  return 0;
}

function estimatePotsForPosition(targetX: number, targetY: number) {
  const baseline = Array<number>(12).fill(50);

  const score = (pots: number[]) => {
    const position = calculatePlayerPosition(pots);

    const positionError =
      (position.x - targetX) ** 2 + (position.y - targetY) ** 2;

    const potentialDifference = pots.reduce(
      (sum, value) => sum + (value - 50) ** 2,
      0,
    );

    return positionError * 10000 + potentialDifference / 12;
  };

  let bestPots = [...baseline];
  let bestScore = score(bestPots);

  for (let restart = 0; restart < 4; restart++) {
    let seed = (12345 + restart * 7919 + targetX * 101 + targetY * 307) >>> 0;

    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

      return seed / 4294967296;
    };

    const pots =
      restart === 0
        ? [...baseline]
        : baseline.map(() => [0, 25, 50, 75, 100][Math.floor(random() * 5)]);

    let currentScore = score(pots);

    for (const step of [50, 25, 12, 6, 3, 1]) {
      for (let pass = 0; pass < 5; pass++) {
        let changed = false;

        for (let i = 0; i < 12; i++) {
          const original = pots[i];
          let bestValue = original;
          let localBestScore = currentScore;

          for (const sign of [-1, 1]) {
            pots[i] = Math.max(0, Math.min(100, original + sign * step));

            const candidateScore = score(pots);

            if (candidateScore < localBestScore) {
              localBestScore = candidateScore;
              bestValue = pots[i];
            }
          }

          pots[i] = bestValue;

          if (localBestScore < currentScore) {
            currentScore = localBestScore;
            changed = true;
          }
        }

        if (!changed) break;
      }
    }

    if (currentScore < bestScore) {
      bestScore = currentScore;
      bestPots = [...pots];
    }
  }

  return bestPots;
}

function toSkillRow(values: number[]) {
  const row: Record<string, number> = {};

  for (let i = 0; i < 10; i++) {
    row[`skill_${String(i + 1).padStart(2, "0")}`] = Number(values[i] ?? 0);
  }

  return row;
}

function readTrainingOrders(): TrainingOrders {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(TRAINING_STORAGE_KEY) ?? "{}",
    );

    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }

    const result: TrainingOrders = {};

    for (const [key, entries] of Object.entries(value)) {
      if (!Array.isArray(entries)) continue;

      result[key] = entries.flatMap((entry, index) => {
        if (!entry || typeof entry !== "object") {
          return [];
        }

        const item = entry as Record<string, unknown>;

        if (
          (item.kind !== "card" && item.kind !== "combo") ||
          typeof item.id !== "number" ||
          !Number.isSafeInteger(item.id) ||
          item.id < 0
        ) {
          return [];
        }

        return [
          {
            kind: item.kind,
            id: item.id,
            ...(item.kind === "card" &&
            typeof item.groupId === "number" &&
            Number.isSafeInteger(item.groupId) &&
            item.groupId >= 0
              ? { groupId: item.groupId }
              : {}),
            instanceId:
              typeof item.instanceId === "number" &&
              Number.isSafeInteger(item.instanceId)
                ? item.instanceId
                : index,
          },
        ];
      });
    }

    return result;
  } catch {
    return {};
  }
}

function readPositions(
  storageKey = POSITION_STORAGE_KEY,
): Record<string, Position> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");

    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }

    const result: Record<string, Position> = {};

    for (const [key, position] of Object.entries(value)) {
      if (!position || typeof position !== "object") {
        continue;
      }

      const point = position as Record<string, unknown>;

      if (
        typeof point.x !== "number" ||
        typeof point.y !== "number" ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
      ) {
        continue;
      }

      result[key] = {
        x: clampCoordinate(point.x),
        y: clampCoordinate(point.y),
      };
    }

    return result;
  } catch {
    return {};
  }
}

export default function PlayerTypesClient({
  trainings,
  initialLanguage,
  initialPlayers,
  goalkeeperIds,
  playerPositions,
  matchActionLabels,
}: PlayerTypesClientProps) {
  const router = useRouter();
  const dbCurves = usePotentialCurves();
  const matchActionLookup = useMemo(
    () => new Map(matchActionLabels),
    [matchActionLabels],
  );

  const [players, setPlayers] = useState<PlayerEntry[]>(initialPlayers);

  const [positions, setPositions] = useState<Record<string, Position>>({});
  const [movementPositions, setMovementPositions] = useState<
    Record<string, Position>
  >({});

  const [selectedPlayerKey, setSelectedPlayerKey] = useState<string | null>(
    null,
  );
  const [scrollRequest, setScrollRequest] = useState<{ key: string } | null>(
    null,
  );

  useEffect(() => {
    if (!scrollRequest) return;

    const playerCard = Array.from(
      document.querySelectorAll<HTMLElement>("[data-player-key]"),
    ).find((element) => element.dataset.playerKey === scrollRequest.key);

    playerCard?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "nearest",
      inline: "center",
    });

    setScrollRequest(null);
  }, [scrollRequest]);

  const handleChartSelect = useCallback(
    (key: string | null) => {
      if (players.length === 0) return;

      setSelectedPlayerKey(key);
      setScrollRequest(key === null ? null : { key });
    },
    [players.length],
  );

  const [viewMode, setViewMode] = useState<"formation" | "types" | "movement">(
    "types",
  );
  const chartMode = viewMode === "movement" ? "movement" : "types";
  const [formation, setFormation] = useState<PlannerFormation | null>(null);

  const [trainingOrders, setTrainingOrders] = useState<TrainingOrders>({});

  const [storageLoaded, setStorageLoaded] = useState(false);

  const [requestedTrainingKey, setRequestedTrainingKey] = useState<
    string | null
  >(null);

  const language = initialLanguage;

  useEffect(() => {
    setPlayers(mergePlayers(initialPlayers, readImportedPlayers()));
  }, [initialPlayers]);

  useEffect(() => {
    setFormation(readStoredPlannerFormation());
    setTrainingOrders(readTrainingOrders());
    setPositions(readPositions());
    setMovementPositions(readPositions(MOVEMENT_POSITION_STORAGE_KEY));

    const savedSelection = localStorage.getItem(SELECTED_PLAYER_STORAGE_KEY);

    setSelectedPlayerKey(savedSelection || null);
    setStorageLoaded(true);
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;

    const params = new URLSearchParams(window.location.search);
    const kind = params.get("trainingKind");
    const id = Number(params.get("trainingId"));

    if (
      (kind === "card" || kind === "combo") &&
      params.has("trainingId") &&
      Number.isSafeInteger(id) &&
      id >= 0
    ) {
      setRequestedTrainingKey(`${kind}:${id}`);
    }
  }, [storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;

    localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(trainingOrders));
  }, [trainingOrders, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;

    localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(positions));
  }, [positions, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;

    localStorage.setItem(
      MOVEMENT_POSITION_STORAGE_KEY,
      JSON.stringify(movementPositions),
    );
  }, [movementPositions, storageLoaded]);

  useEffect(() => {
    const savedIds = getSavedPlayerIds();
    const currentIds = initialPlayers.map((player) => player.id);

    const combined = [...new Set([...savedIds, ...currentIds])];

    if (combined.length !== savedIds.length) {
      savePlayerIds(combined);
    }

    const legacyId = Number(localStorage.getItem("npfc-player-type-id"));

    if (
      savedIds.length === 0 &&
      initialPlayers.length === 0 &&
      Number.isSafeInteger(legacyId) &&
      legacyId > 0
    ) {
      savePlayerIds([legacyId]);
      router.refresh();
    }

    localStorage.removeItem("npfc-player-type-id");
  }, [initialPlayers, router]);

  const availablePlayerKeys = players
    .map((player) => String(player.id))
    .sort()
    .join(",");

  useEffect(() => {
    if (!storageLoaded) return;

    if (availablePlayerKeys === "") {
      setSelectedPlayerKey("dummy");
      return;
    }

    const available = availablePlayerKeys.split(",");

    setSelectedPlayerKey((current) => {
      if (available.length === 1) {
        return available[0];
      }

      return current !== null && available.includes(current) ? current : null;
    });
  }, [availablePlayerKeys, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;

    if (selectedPlayerKey === null) {
      localStorage.removeItem(SELECTED_PLAYER_STORAGE_KEY);
    } else {
      localStorage.setItem(SELECTED_PLAYER_STORAGE_KEY, selectedPlayerKey);
    }
  }, [selectedPlayerKey, storageLoaded]);

  const handleImport = useCallback(
    (
      imported: ImportedSavePlayer[],
      importedFormation: PlannerFormation | null,
    ) => {
      savePlannerFormation(importedFormation);
      setFormation(importedFormation);
      const saved = readImportedPlayers();

      const map = new Map<number, ImportedSavePlayer>();

      for (const player of saved) {
        map.set(player.id, player);
      }

      for (const player of imported) {
        map.set(player.id, player);
      }

      const updatedImported = [...map.values()];

      saveImportedPlayers(updatedImported);

      savePlayerIds([
        ...getSavedPlayerIds(),
        ...imported.map((player) => player.id),
      ]);

      setPlayers((current) => {
        const updated = new Map<number, PlayerEntry>();

        for (const player of current) {
          updated.set(player.id, player);
        }

        for (const player of imported) {
          updated.set(player.id, player);
        }

        return [...updated.values()];
      });
      router.refresh();
    },
    [router],
  );

  const handleRemovePlayer = useCallback(
    (id: number) => {
      removeSavedPlayerId(id);
      removeImportedPlayer(id);

      setPlayers((current) => current.filter((player) => player.id !== id));

      setSelectedPlayerKey((current) =>
        current === String(id) ? null : current,
      );

      if (window.location.search.includes("playerId=")) {
        router.replace("/training-planner");
      } else {
        router.refresh();
      }
    },
    [router],
  );

  const handleRemoveAllPlayers = useCallback(() => {
    savePlayerIds([]);
    saveImportedPlayers([]);
    savePlannerFormation(null);
    localStorage.removeItem(TRAINING_STORAGE_KEY);

    setFormation(null);
    setTrainingOrders({});
    setPlayers([]);
    setSelectedPlayerKey("dummy");
    setRequestedTrainingKey(null);

    if (window.location.search.includes("playerId=")) {
      router.replace("/training-planner");
    } else {
      router.refresh();
    }
  }, [router]);

  const handlePositionChange = useCallback(
    (id: number | null, axis: "x" | "y", value: number) => {
      const key = id === null ? "dummy" : String(id);

      const player = players.find((entry) => String(entry.id) === key);

      if (player && isImportedPlayer(player)) {
        return;
      }

      setPositions((current) => {
        const updated = {
          ...current,
          [key]: {
            x: current[key]?.x ?? 50,
            y: current[key]?.y ?? 50,
            [axis]: clampCoordinate(value),
          },
        };

        if (storageLoaded) {
          localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(updated));
        }

        return updated;
      });
    },
    [players, storageLoaded],
  );

  const handleMovementPositionChange = useCallback(
    (id: number | null, axis: "x" | "y", value: number) => {
      if (!storageLoaded || !Number.isFinite(value)) return;

      const key = id === null ? "dummy" : String(id);
      const player = players.find((entry) => String(entry.id) === key);

      if (player && isImportedPlayer(player)) return;

      setMovementPositions((current) => ({
        ...current,
        [key]: {
          x: current[key]?.x ?? 0,
          y: current[key]?.y ?? 0,
          [axis]: clampCoordinate(value),
        },
      }));
    },
    [players, storageLoaded],
  );

  const trainingCatalog = useMemo(
    () =>
      new Map(trainings.map((entry) => [`${entry.kind}:${entry.id}`, entry])),
    [trainings],
  );

  const displayPlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [
            {
              id: -1,
              name: "Dummy",
              imageUrl: "/Dummy.png",
              skills: Array<number>(10).fill(0),
              matchActions: [],
            },
          ],
    [players],
  );

  const activePlayerKey = players.length === 0 ? "dummy" : selectedPlayerKey;

  const isGoalkeeper =
    activePlayerKey !== null &&
    activePlayerKey !== "dummy" &&
    goalkeeperIds.includes(Number(activePlayerKey));

  const selectedTrainings = useMemo(
    () =>
      activePlayerKey === null
        ? []
        : resolveTrainingSelection(
            trainingOrders[activePlayerKey] ?? [],
            trainingCatalog,
            isGoalkeeper,
          ),
    [activePlayerKey, trainingOrders, trainingCatalog, isGoalkeeper],
  );

  const handleSelectionChange = useCallback(
    (items: SelectedTraining[]) => {
      if (activePlayerKey === null || !storageLoaded) {
        return;
      }

      setTrainingOrders((current) => {
        const updated = {
          ...current,
          [activePlayerKey]: resolveTrainingSelection(
            items,
            trainingCatalog,
            isGoalkeeper,
          ),
        };

        localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(updated));

        return updated;
      });
    },
    [activePlayerKey, storageLoaded, trainingCatalog, isGoalkeeper],
  );

  const playerViews = useMemo<MovementPlayerDisplay[]>(() => {
    return displayPlayers.map((player) => {
      const id = players.length === 0 ? null : player.id;
      const key = id === null ? "dummy" : String(id);

      const imported = isImportedPlayer(player);

      const initialSkillPoints = imported
        ? [...player.skillPoints]
        : Array.from({ length: 10 }, (_, index) => {
            const level = Number(player.skills[index] ?? 0);

            return SKILL_VALUES[level] ?? 0;
          });

      const startPots = imported
        ? [...player.typeWeights]
        : estimatePotsForPosition(
            positions[key]?.x ?? 50,
            positions[key]?.y ?? 50,
          );

      const startPosition = calculatePlayerPosition(startPots);

      const x = imported ? startPosition.x : positions[key]?.x ?? 50;

      const y = imported ? startPosition.y : positions[key]?.y ?? 50;

      const trainingsForPlayer = resolveTrainingSelection(
        trainingOrders[key] ?? [],
        trainingCatalog,
        id !== null && goalkeeperIds.includes(id),
      );
      const trainingGroups = getTrainingGroups(trainingsForPlayer);

      const curve =
        id === null
          ? dbCurves.dummy
          : dbCurves.players[id] ??
            (imported && player.potentialCurve?.length === 33
              ? player.potentialCurve
              : null);

      const developmentWeeks = imported ? player.developmentWeeks : 0;

      let finalSkillPoints = [...initialSkillPoints];
      const initialExtraValues: [number, number] = imported
        ? [...(player.extraValues ?? [0, 0])]
        : [movementPositions[key]?.x ?? 0, movementPositions[key]?.y ?? 0];
      let finalExtraValues: [number, number] = [...initialExtraValues];
      const movementPath: [number, number][] = [];
      let fatigue = Math.max(
        0,
        Math.min(1000, imported ? player.fatigue ?? 0 : 0),
      );
      let appliedTrainings = 0;

      for (const group of trainingGroups) {
        const entries = group.flatMap((item) => {
          const entry = trainingCatalog.get(`${item.kind}:${item.id}`);
          return entry ? [{ item, entry }] : [];
        });

        if (entries.length !== group.length) continue;

        const fatigueChange = getGroupedTrainingFatigue(
          entries.map(({ entry }) => entry),
        );

        if (appliedTrainings > 0 || fatigueChange === 0) {
          fatigue = Math.max(
            0,
            fatigue - calculateWeeklyRecovery(finalSkillPoints),
          );
        }

        fatigue = Math.max(0, Math.min(1000, fatigue + fatigueChange));
        appliedTrainings++;

        const combinedChanges = Array<number>(10).fill(0);
        for (const { item, entry } of entries) {
          const rawChanges = [...entry.skillChanges];
          const randomBonus = entry.random_01 ?? 0;

          if (item.kind === "card" && randomBonus !== 0) {
            const randomIndex =
              ((item.instanceId * 2654435761 + player.id * 1013904223) >>> 0) %
              9;

            rawChanges[randomIndex] =
              (rawChanges[randomIndex] ?? 0) + randomBonus;
          }

          rawChanges.forEach((change, index) => {
            combinedChanges[index] += change;
          });
        }

        const trainingWeeks = developmentWeeks + appliedTrainings - 1;
        const trainingPotentialPercent =
          getPotentialPercent(curve, trainingWeeks) ?? 100;

        finalSkillPoints = applySkillTraining(
          finalSkillPoints,
          combinedChanges,
          trainingPotentialPercent,
        );
        finalExtraValues = applyExtraValues(
          finalExtraValues,
          entries.reduce((sum, { entry }) => sum + (entry.xtra_01 ?? 0), 0),
          entries.reduce((sum, { entry }) => sum + (entry.xtra_02 ?? 0), 0),
        );
        movementPath.push([...finalExtraValues]);
      }

      const startAttributes = calculateAttributes(
        toSkillRow(initialSkillPoints),
        "points",
      );

      const finalAttributes = calculateAttributes(
        toSkillRow(finalSkillPoints),
        "points",
      );

      let currentPots = [...startPots];
      const path: ReturnType<typeof calculatePlayerPosition>[] = [];

      for (const group of trainingGroups) {
        const entries = group.flatMap((item) => {
          const entry = trainingCatalog.get(`${item.kind}:${item.id}`);
          return entry ? [entry] : [];
        });
        if (entries.length !== group.length) continue;

        const step = calculateTrainingStep(
          currentPots,
          combineTrainingPots(entries),
        );
        currentPots = step.nextPots;
        path.push(step.position);
      }

      const finalPosition =
        path.length > 0 ? path[path.length - 1] : startPosition;

      const finalTypeId = getPlayerTypeId(finalPosition.x, finalPosition.y);

      return {
        id,
        positionId: id === null ? null : playerPositions[id] ?? null,
        name: player.name,
        imageUrl: player.imageUrl,
        isImported: imported,
        matchActions: getPlayerTrainingMatchActions(
          id === null ? [] : player.matchActions ?? [],
          trainingsForPlayer,
          trainingCatalog,
        ),
        matchActionsNeedImport: imported && player.matchActions === undefined,
        fatigue,
        weeklyRecovery: calculateWeeklyRecovery(finalSkillPoints),
        potentialPercent: getPotentialPercent(
          curve,
          developmentWeeks + appliedTrainings,
        ),
        trainingCount: appliedTrainings,
        developmentWeeks: imported ? player.developmentWeeks : undefined,
        x,
        y,
        typeColor: PLAYER_TYPE_COLORS[getPlayerTypeId(x, y)],
        finalX: finalPosition.x,
        finalY: finalPosition.y,
        xOverflow: finalPosition.xOverflow,
        yOverflow: finalPosition.yOverflow,
        finalType: PLAYER_TYPE_NAMES[language][finalTypeId],
        finalTypeColor: PLAYER_TYPE_COLORS[finalTypeId],
        initialSkillPoints,
        finalSkillPoints,
        startAttributes,
        finalAttributes,
        initialExtraValues,
        finalExtraValues,
        movementPath,
        movementDataAvailable:
          !imported || player.extraValues !== undefined || appliedTrainings > 0,
        startPots,
        startPosition,
        path,
      };
    });
  }, [
    displayPlayers,
    players.length,
    positions,
    movementPositions,
    trainingOrders,
    trainingCatalog,
    language,
    dbCurves,
    goalkeeperIds,
    playerPositions,
  ]);

  const selectedPlayer = playerViews.find(
    (player) =>
      (player.id === null ? "dummy" : String(player.id)) === activePlayerKey,
  );

  const getPlayerType = useCallback(
    (x: number, y: number) =>
      PLAYER_TYPE_NAMES[language][getPlayerTypeId(x, y)],
    [language],
  );

  return (
    <main className={styles.pageContent} style={{ position: "relative" }}>
      <Suspense>
        <div
          style={{
            position: "absolute",
            top: 20,
            left: 20,
            zIndex: 10,
          }}
        >
          <ImportSaveButton onImport={handleImport} />
        </div>

        <div className={styles.languageDock}>
          <LanguageSwitcher />
        </div>

        <div className={styles.layout}>
          <h1 className={styles.heading}>Training Planner</h1>

          <TypePlayers
            players={playerViews}
            matchActionLookup={matchActionLookup}
            chartMode={chartMode}
            selectedPlayerKey={activePlayerKey}
            storageLoaded={storageLoaded}
            onSelectPlayer={(key) => {
              if (players.length === 0) return;

              setSelectedPlayerKey((current) => (current === key ? null : key));
            }}
            onRemovePlayer={handleRemovePlayer}
            onRemoveAllPlayers={handleRemoveAllPlayers}
            onPositionChange={handlePositionChange}
            onMovementPositionChange={handleMovementPositionChange}
            clampCoordinate={clampCoordinate}
            getPlayerType={getPlayerType}
          />

          <section
            className={`${styles.chartColumn} ${
              viewMode === "formation" ? styles.formationColumn : ""
            }`}
          >
            <div
              className={styles.chartSwitch}
              role="group"
              aria-label="Chart view"
            >
              {(
                [
                  ["formation", "Formation"],
                  ["types", "Player Types"],
                  ["movement", "Movement"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  className={`${styles.chartSwitchButton} ${
                    viewMode === mode ? styles.chartSwitchActive : ""
                  }`}
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                >
                  {label}
                </button>
              ))}
            </div>
            {viewMode === "formation" ? (
              <PlannerFormationView
                formation={formation}
                loaded={storageLoaded}
                language={language}
                selectedPlayerKey={activePlayerKey}
                selectableIds={players.map((player) => player.id)}
                onSelectPlayer={handleChartSelect}
              />
            ) : chartMode === "types" ? (
              <TypesChart
                players={playerViews.map((player) => ({
                  id: player.id,
                  name: player.name,
                  imageUrl: player.imageUrl,
                  startPosition: player.startPosition,
                  path: player.path,
                }))}
                selectedPlayerKey={activePlayerKey}
                language={language}
                onSelectPlayer={handleChartSelect}
              />
            ) : (
              <MovementChart
                players={playerViews
                  .filter((player) => player.movementDataAvailable)
                  .map((player) => ({
                    id: player.id,
                    name: player.name,
                    imageUrl: player.imageUrl,
                    startPosition: {
                      x: player.initialExtraValues[0],
                      y: player.initialExtraValues[1],
                    },
                    path: player.movementPath.map(([x, y]) => ({ x, y })),
                  }))}
                selectedPlayerKey={activePlayerKey}
                onSelectPlayer={handleChartSelect}
              />
            )}
          </section>

          <TrainingSelectFilter
            language={language}
            trainings={trainings}
            chartMode={chartMode}
            startExtraValues={selectedPlayer?.initialExtraValues ?? [0, 0]}
            selected={selectedTrainings}
            selectionScope={activePlayerKey}
            isGoalkeeper={isGoalkeeper}
            focusTrainingKey={requestedTrainingKey}
            selectedPlayerName={selectedPlayer?.name ?? null}
            hasSelectedPlayer={selectedPlayer !== undefined}
            onSelectionChange={handleSelectionChange}
            startPots={selectedPlayer?.startPots ?? Array<number>(12).fill(50)}
          />
        </div>
      </Suspense>
    </main>
  );
}
