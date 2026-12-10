"use client";

import Image from "next/image";
import matchStyles from "./match-manager-info.module.css";
import forecastStyles from "./MatchForecast.module.css";
import {
  getResultsForecast,
  getTeamForecastStrength,
  xpToForecastGrade,
  type MatchPlayer,
} from "./match-forecast";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode, ChangeEvent } from "react";
import {
  parseTeamSaveFiles,
  readImportedTeam,
  saveImportedTeam,
  removeImportedTeam,
  type ImportedTeam,
} from "./team-save-parser";
import styles from "./ImportTeamData.module.css";
import PlayersOnTeam, { type AssignedPlayer } from "./PlayersOnTeam";
import { LoadingSmall } from "@/app/Loading";
import { playerFootBits } from "./saved-player-metadata";
import TeamFormation from "./TeamFormation";
import { calculateAttributes, STADIUMS, type Language } from "@/lib/utils";
import {
  gradeScore,
  xpScore,
  type TeamExperienceGrades,
  type TeamStatsPlayer,
} from "./team-stats";
import {
  completeOwnForecastLineup,
  predictOpponentLineup,
  type OwnForecastCandidate,
} from "./predict-opponent-lineup";
import { isUnavailable } from "./player-availability";
import type { TeamFormationSlot } from "./team-formation";
import { savePlannerFormation } from "@/app/training-planner/formation-save";
import { ensureTeamPlayersImported } from "@/app/training-planner/import-player-lookup";

const POT_KEYS = [
  "pot_01",
  "pot_02",
  "pot_03",
  "pot_04",
  "pot_05",
  "pot_06",
  "pot_07",
  "pot_08",
  "pot_09",
  "pot_10",
  "pot_11",
  "pot_12",
] as const;

export type TeamPlayerTypeProfile = {
  team_id: number;
  slot_id: number;
  extra_01: number | null;
  extra_02: number | null;
} & Record<typeof POT_KEYS[number], number | null>;

type TeamImportContextValue = {
  team: ImportedTeam | null;
  storedTeam: ImportedTeam | null;
  loaded: boolean;
  ownHome: boolean;
  toggleHome: () => void;
  opponentMetadata: OpponentMetadata | null;
  importData: ImportData | null;
  setTeam: (team: ImportedTeam) => void;
  removeTeam: () => void;
};

const TeamImportContext = createContext<TeamImportContextValue | null>(null);

function useTeamImport() {
  const context = useContext(TeamImportContext);

  if (!context) {
    throw new Error("Team import components require TeamImportProvider");
  }

  return context;
}

export function TeamImportProvider({
  children,
  teamId,
}: {
  children: ReactNode;
  teamId: number;
}) {
  const [storedTeam, setTeamState] = useState<ImportedTeam | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [ownHome, setOwnHome] = useState(false);
  const roster = storedTeam?.opponents[teamId];
  const team =
    Array.isArray(roster) &&
    roster.length > 0 &&
    storedTeam?.opponentLineups[teamId]
      ? storedTeam
      : null;
  const opponentMetadata = useOpponentMetadata(team, teamId);
  const importData = useImportData(!!team, teamId);

  useEffect(() => {
    function restoreTeam() {
      const restored = readImportedTeam();
      setTeamState(restored);
      if (!restored) setOwnHome(false);
      setLoaded(true);
    }

    restoreTeam();

    window.addEventListener("storage", restoreTeam);
    window.addEventListener("pageshow", restoreTeam);

    return () => {
      window.removeEventListener("storage", restoreTeam);
      window.removeEventListener("pageshow", restoreTeam);
    };
  }, []);

  function setTeam(imported: ImportedTeam) {
    saveImportedTeam(imported);
    setTeamState(imported);
    setOwnHome(false);
  }

  function removeTeam() {
    removeImportedTeam();
    setTeamState(null);
    setOwnHome(false);
  }

  return (
    <TeamImportContext.Provider
      value={{
        team,
        storedTeam,
        loaded,
        ownHome: !!team && ownHome,
        toggleHome: () => setOwnHome((previous) => !previous),
        setTeam,
        removeTeam,
        opponentMetadata,
        importData,
      }}
    >
      {children}
    </TeamImportContext.Provider>
  );
}

export function ImportTeamHeader({
  title,
  abbr,
}: {
  title: string;
  abbr: string;
}) {
  const { storedTeam: team, loaded, setTeam, removeTeam } = useTeamImport();

  const inputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);

    if (files.length === 0) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const imported = await parseTeamSaveFiles(files);

      setTeam(imported);
      setSuccess(`${imported.name} imported`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Import failed");
    } finally {
      setBusy(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function handleButtonClick() {
    if (busy || !loaded) return;

    setError("");
    setSuccess("");

    if (!team) {
      inputRef.current?.click();
      return;
    }

    setBusy(true);

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 200));
      removeTeam();
    } catch {
      setError("Unable to remove imported data");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.header}>
      <h1 className={styles.title}>
        {title} ({abbr})
      </h1>

      <div className={styles.actions}>
        <input
          ref={inputRef}
          type="file"
          accept=".bin"
          multiple
          disabled={busy || !loaded}
          onChange={handleFiles}
          className={styles.fileInput}
          aria-label="Select NPFC save files"
        />

        {success && (
          <div role="status" className={`${styles.message} ${styles.success}`}>
            {success}
          </div>
        )}

        {error && (
          <div role="alert" className={`${styles.message} ${styles.error}`}>
            {error}
          </div>
        )}

        {loaded && !team && (
          <p className={styles.instructions}>
            Open Save Data Location and select <span>savedata*.bin</span>
          </p>
        )}

        <button
          type="button"
          disabled={busy || !loaded}
          onClick={handleButtonClick}
          title={
            team
              ? "Remove imported team data"
              : "Select savedata0.bin, savedata1.bin or savedata2.bin"
          }
          className={styles.importButton}
          aria-busy={busy || !loaded}
        >
          {busy || !loaded ? (
            <LoadingSmall />
          ) : team ? (
            "Remove imported data"
          ) : (
            "Import Team"
          )}
        </button>
      </div>
    </div>
  );
}

export function ImportedTeamMatchup({
  abbr,
  teamId,
  playerPreference,
}: {
  abbr?: string;
  teamId?: number;
  playerPreference?: number;
}) {
  const { team, loaded, ownHome, toggleHome, opponentMetadata } =
    useTeamImport();
  const [switchRotation, setSwitchRotation] = useState(0);

  if (!loaded || !team) return null;

  const opponentAbbr = abbr ?? "—";
  const home = ownHome ? team.abbreviation : opponentAbbr;
  const away = ownHome ? opponentAbbr : team.abbreviation;
  const result: ImportedForecastResult =
    teamId === undefined || playerPreference === undefined
      ? { forecast: null, message: "Match forecast data unavailable." }
      : getImportedMatchForecast(
          team,
          teamId,
          opponentMetadata,
          playerPreference,
          ownHome,
        );
  const forecast = result.forecast;

  return (
    <div className={styles.matchup}>
      <div className={forecastStyles.heading}>
        <h2
          className={styles.matchupTitle}
          title={`${home} (Home) - ${away} (Away)${
            result.details ? `\n${result.details}` : ""
          }`}
        >
          {home} - {away}
        </h2>
        <button
          type="button"
          className={forecastStyles.switchButton}
          onClick={() => {
            toggleHome();
            setSwitchRotation((rotation) => rotation + 180);
          }}
          title={`Switch home team to ${away}`}
          aria-label={`Switch home team to ${away}`}
        >
          <Image
            src="/switch.png"
            alt=""
            width={42}
            height={42}
            unoptimized
            style={{ transform: `rotate(${switchRotation}deg)` }}
          />
        </button>
      </div>
      <div
        className={forecastStyles.panel}
        aria-label="Match forecast"
        aria-live="polite"
      >
        {[
          { label: "Win", team: home, value: forecast?.team0Win },
          { label: "Draw", team: "Draw", value: forecast?.draw },
          { label: "Win", team: away, value: forecast?.team1Win },
        ].map((entry, index) => (
          <div
            className={forecastStyles.column}
            key={index}
            title={`${entry.team}: ${
              entry.value === undefined ? "Unavailable" : `${entry.value}%`
            }`}
          >
            <div className={forecastStyles.label}>{entry.label}</div>
            <div
              className={forecastStyles.value}
              aria-label={`${entry.team}: ${
                entry.value === undefined
                  ? "Unavailable"
                  : `${entry.value} percent`
              }`}
            >
              {entry.value ?? "—"}
            </div>
          </div>
        ))}
      </div>
      {result.message && (
        <p className={forecastStyles.message}>{result.message}</p>
      )}
    </div>
  );
}

export function ImportedMatchStadium({
  opponentStadiumId,
  opponentStadiumName,
  opponentCrowdLevel,
  opponentPressureFactor,
}: {
  opponentStadiumId: number | null;
  opponentStadiumName: string;
  opponentCrowdLevel: number;
  opponentPressureFactor: number;
}) {
  const { team, ownHome } = useTeamImport();
  const home = ownHome ? team?.homeStadium : undefined;
  const stadiumId = home?.stadiumId ?? opponentStadiumId;
  const stadium = stadiumId === null ? null : STADIUMS[stadiumId] ?? null;
  const stadiumName = home
    ? stadium?.name ?? `${team?.name ?? "Home"} Stadium`
    : stadium?.name ?? opponentStadiumName;
  const crowdLevel = home?.crowdLevel ?? opponentCrowdLevel;
  const pressureFactor = home?.crowdPressure ?? opponentPressureFactor;
  const maxCrowdLevel = 7;
  const crowdLabel = ["None", "Low", "Medium", "High"][pressureFactor];
  const crowdTone = [
    matchStyles.crowdNone,
    matchStyles.crowdLow,
    matchStyles.crowdMedium,
    matchStyles.crowdHigh,
  ][pressureFactor];

  return (
    <div className={matchStyles.stadium}>
      <div className={matchStyles.stadiumTitle}>
        {stadium ? stadiumName : "Stadium not available"}
      </div>

      {stadium && (
        <Image
          src={`/stadion-images/${stadium.model}.png`}
          alt={stadiumName}
          title={stadium.model}
          width={300}
          height={230}
          unoptimized
          className={matchStyles.stadiumImage}
        />
      )}

      <div className={matchStyles.crowdPressure}>
        <div className={matchStyles.crowdRow}>
          <span>Crowd Pressure:</span>

          <strong
            className={`${matchStyles.crowdValue} ${crowdTone}`}
            title={`Pressure Factor ${pressureFactor}`}
          >
            {crowdLabel}
          </strong>
        </div>

        <div className={matchStyles.crowdRow}>
          <span>Crowd Level:</span>

          <div
            className={matchStyles.crowdLevelIcons}
            title={`${crowdLevel}/${maxCrowdLevel}`}
            aria-label={`Crowd Level ${crowdLevel} of ${maxCrowdLevel}`}
          >
            {Array.from({ length: crowdLevel }).map((_, index) => (
              <Image
                key={index}
                src="/crowd.png"
                alt=""
                width={20}
                height={20}
                unoptimized
                aria-hidden="true"
                className={matchStyles.crowdLevelIcon}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ImportedTeamSkillBoost({ children }: { children: ReactNode }) {
  const { team, loaded } = useTeamImport();

  if (!loaded || team) return null;

  return <>{children}</>;
}

type ImportData = {
  typeProfiles: TeamPlayerTypeProfile[];
  typeProfileError: string;
  actionLearningById: Record<number, number | null>;
  actionLearningError: string;
};

const EMPTY_TYPE_PROFILES: TeamPlayerTypeProfile[] = [];

function useImportData(enabled: boolean, teamId: number) {
  const [result, setResult] = useState<{
    teamId: number;
    data: ImportData;
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(
          `/api/match-manager/import-data?team_id=${teamId}`,
          {
            signal: controller.signal,
            cache: "no-store",
          },
        );
        if (!response.ok) throw new Error("Unable to load imported team data");
        const data: ImportData = await response.json();
        if (!controller.signal.aborted) setResult({ teamId, data });
      } catch {
        if (!controller.signal.aborted) {
          setResult({
            teamId,
            data: {
              typeProfiles: [],
              typeProfileError: "Unable to load TeamPlayerTypes",
              actionLearningById: {},
              actionLearningError: "Unable to load Action Learning",
            },
          });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [enabled, teamId]);

  return enabled && result?.teamId === teamId ? result.data : null;
}

type OpponentMetadata = {
  key: string;
  players: AssignedPlayer[];
  error: string;
  matchActionError?: string;
};

function useOpponentMetadata(team: ImportedTeam | null, teamId: number) {
  const roster = team?.opponents[teamId];

  const [metadata, setMetadata] = useState<OpponentMetadata | null>(null);

  const key = roster
    ? `${teamId}:${roster.map((player) => player.id).join(",")}`
    : "";

  useEffect(() => {
    if (!key) return;

    const controller = new AbortController();

    const ids = key.split(":")[1].split(",").filter(Boolean).map(Number);

    const cacheKey = `npfc-opponent-metadata-v2:${key}`;

    async function loadMetadata() {
      if (ids.length === 0) {
        setMetadata({
          key,
          players: [],
          error: "",
        });
        return;
      }

      try {
        const cached = localStorage.getItem(cacheKey);

        if (cached) {
          const players: unknown = JSON.parse(cached);

          if (
            Array.isArray(players) &&
            players.every(
              (player) =>
                player &&
                (player.match_actions === null ||
                  Array.isArray(player.match_actions)),
            )
          ) {
            if (!controller.signal.aborted) {
              setMetadata({
                key,
                players: players as AssignedPlayer[],
                error: "",
              });
            }

            return;
          }
        }
      } catch {}

      try {
        const response = await fetch("/api/match-manager/players", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ids }),
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Player lookup failed");
        }

        if (!Array.isArray(result.players)) {
          throw new Error("Invalid player lookup response");
        }

        if (controller.signal.aborted) return;

        let players: AssignedPlayer[] = result.players;
        let matchActionError = "";

        const missingIds = ids.filter((id) => {
          const player = players.find((entry) => entry.id_player === id);
          return !!player && player.match_actions === undefined;
        });

        if (missingIds.length > 0) {
          try {
            const actionsResponse = await fetch(
              "/api/match-manager/match-actions",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: missingIds }),
                signal: controller.signal,
              },
            );
            const actionsResult = await actionsResponse.json();

            if (!actionsResponse.ok || !Array.isArray(actionsResult.players)) {
              throw new Error(
                actionsResult.error || "Match Actions lookup failed",
              );
            }

            const actionsById = new Map<number, number[] | null>(
              actionsResult.players.map(
                (entry: {
                  id_player: number;
                  match_actions: number[] | null;
                }) => [entry.id_player, entry.match_actions],
              ),
            );

            players = players.map((player) => ({
              ...player,
              match_actions:
                player.match_actions === undefined
                  ? actionsById.get(player.id_player) ?? null
                  : player.match_actions,
            }));
          } catch (error) {
            if (controller.signal.aborted) return;
            matchActionError =
              error instanceof Error
                ? error.message
                : "Match Actions lookup failed";
          }
        }

        if (controller.signal.aborted) return;

        setMetadata({
          key,
          players,
          error: "",
          matchActionError,
        });

        if (!matchActionError) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(players));
          } catch {}
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        setMetadata({
          key,
          players: [],
          error:
            error instanceof Error ? error.message : "Player lookup failed",
        });
      }
    }

    void loadMetadata();

    return () => controller.abort();
  }, [key]);

  return metadata?.key === key ? metadata : null;
}

function getOpponentPrediction(
  team: ImportedTeam | null,
  teamId: number,
  opponentMetadata: OpponentMetadata | null,
  playerPreference: number,
) {
  const lineup = team?.opponentLineups[teamId];
  const opponentRoster = team?.opponents[teamId] ?? [];
  const positionsById = new Map(
    opponentMetadata?.players.map((player) => [
      player.id_player,
      player.id_position,
    ]) ?? [],
  );
  const hasPositions = opponentRoster.every((player) => {
    if (isUnavailable(player.availability)) return true;
    const position = positionsById.get(player.id);
    return (
      position !== undefined &&
      Number.isInteger(position) &&
      position >= 0 &&
      position <= 3
    );
  });
  return lineup && opponentMetadata && !opponentMetadata.error && hasPositions
    ? predictOpponentLineup(
        opponentRoster,
        lineup,
        positionsById,
        playerPreference,
      )
    : null;
}

type ImportedForecastResult = {
  forecast: ReturnType<typeof getResultsForecast>;
  message: string;
  details?: string;
};

function getImportedMatchForecast(
  team: ImportedTeam,
  teamId: number,
  opponentMetadata: OpponentMetadata | null,
  playerPreference: number,
  ownHome: boolean,
): ImportedForecastResult {
  const unavailable = (message: string): ImportedForecastResult => ({
    forecast: null,
    message,
  });
  if (!opponentMetadata) return unavailable("Loading opponent players…");
  if (opponentMetadata.error)
    return unavailable("Opponent player data unavailable.");
  const ownRankBase = team.ownRankBase;
  const opponentRankBase = team.opponentRankBases?.[teamId];
  if (ownRankBase == null || opponentRankBase == null)
    return unavailable("League ranking unavailable. Import the latest save.");
  const prediction = getOpponentPrediction(
    team,
    teamId,
    opponentMetadata,
    playerPreference,
  );
  if (!prediction) return unavailable("Opponent lineup unavailable.");
  const opponentById = new Map(
    (team.opponents[teamId] ?? []).map((player) => [player.id, player]),
  );
  const opponentSlots: (MatchPlayer | null)[] = Array.from(
    { length: 18 },
    () => null,
  );
  for (const entry of [...prediction.starters, ...prediction.bench]) {
    const player = opponentById.get(entry.playerId);
    if (
      player &&
      !isUnavailable(player.availability) &&
      entry.lineupSlot >= 0 &&
      entry.lineupSlot < 18
    ) {
      opponentSlots[entry.lineupSlot] = { skills: player.skills };
    }
  }
  const savedByRank = new Map(
    team.players.flatMap((player) =>
      player.lineupRank !== null &&
      Number.isInteger(player.lineupRank) &&
      player.lineupRank >= 0 &&
      player.lineupRank < 25
        ? [[player.lineupRank, player] as const]
        : [],
    ),
  );

  const candidates: OwnForecastCandidate[] = [];
  const comparisonSlots: (MatchPlayer | null)[] = Array.from(
    { length: 18 },
    () => null,
  );
  const excludedPlayers: string[] = [];

  for (const [rank, player] of savedByRank) {
    const unavailablePlayer = isUnavailable(player.availability);

    if (rank < 18 && unavailablePlayer) {
      excludedPlayers.push(`${player.name} (slot ${rank + 1})`);
    }

    if (
      player.skillPoints.length !== 10 ||
      player.skillPoints.some((xp) => !Number.isFinite(xp) || xp < 0)
    ) {
      if (rank < 18 && !unavailablePlayer)
        return unavailable("Invalid saved skill data.");
      continue;
    }

    const skills = player.skillPoints.map(xpToForecastGrade);

    if (rank < 18) comparisonSlots[rank] = { skills };

    candidates.push({
      id: player.id,
      lineupRank: rank,
      positionId: getOwnPositionId(player.position),
      availability: player.availability,
      fatigue: player.fatigue ?? 0,
      skills,
    });
  }

  const formationSlots = new Map(
    (team.ownFormation?.slots ?? []).map((slot) => [slot.slot_id, slot]),
  );

  const requiredRoles = Array.from({ length: 18 }, (_, rank) => {
    const slot = rank < 11 ? formationSlots.get(rank) : undefined;
    if (slot) {
      if (slot.slot_id === 0) return 0;
      if (slot.fieldY < 6) return 1;
      if (slot.fieldY < 10) return 2;
      return 3;
    }

    const original = savedByRank.get(rank);
    return original ? getOwnPositionId(original.position) : null;
  });

  const completedLineup = completeOwnForecastLineup(candidates, requiredRoles);
  const ownSlots: (MatchPlayer | null)[] = completedLineup.map((player) =>
    player ? { skills: player.skills } : null,
  );

  if (ownSlots.slice(0, 11).some((player) => !player))
    return unavailable(
      "Your squad needs at least 11 available players with valid saved lineup data.",
    );

  const namesById = new Map(
    team.players.map((player) => [player.id, player.name]),
  );
  const replacements = completedLineup.flatMap((player, rank) => {
    const original = savedByRank.get(rank);
    if (!player || player.id === original?.id) return [];

    return [
      {
        rank,
        label: `${original?.name ?? `Empty slot ${rank + 1}`} → ${
          namesById.get(player.id) ?? `Player #${player.id}`
        }`,
      },
    ];
  });

  const starterReplacements = replacements.filter((entry) => entry.rank < 11);
  if (opponentSlots.slice(0, 11).some((player) => !player))
    return unavailable("Opponent lineup needs 11 available starters.");
  try {
    const ownStrength = getTeamForecastStrength(ownSlots);
    const opponentStrength = getTeamForecastStrength(opponentSlots);
    const homeSide = 0;
    const forecast = ownHome
      ? getResultsForecast(
          ownStrength,
          opponentStrength,
          ownRankBase,
          opponentRankBase,
          homeSide,
        )
      : getResultsForecast(
          opponentStrength,
          ownStrength,
          opponentRankBase,
          ownRankBase,
          homeSide,
        );
    const format = (result: ReturnType<typeof getResultsForecast>) =>
      result
        ? `${result.team0Win} / ${result.draw} / ${result.team1Win}`
        : "Unavailable";

    const details = [
      `Opponent: DEF ${opponentStrength.defense}, OFF ${opponentStrength.offense}, Rank Base ${opponentRankBase}`,
      `${team.abbreviation}: DEF ${ownStrength.defense}, OFF ${ownStrength.offense}, Rank Base ${ownRankBase}`,
      `Home advantage: ${ownHome ? team.abbreviation : "Opponent"}`,
      `Forecast: ${format(forecast)}`,
      `Excluded unavailable players: ${excludedPlayers.join(", ") || "None"}`,
      `Forecast lineup changes: ${
        replacements
          .map((entry) => `Slot ${entry.rank + 1}: ${entry.label}`)
          .join("; ") || "None"
      }`,
    ];

    if (comparisonSlots.slice(0, 11).every(Boolean)) {
      try {
        const comparisonStrength = getTeamForecastStrength(comparisonSlots);
        const comparison = ownHome
          ? getResultsForecast(
              comparisonStrength,
              opponentStrength,
              ownRankBase,
              opponentRankBase,
              homeSide,
            )
          : getResultsForecast(
              opponentStrength,
              comparisonStrength,
              opponentRankBase,
              ownRankBase,
              homeSide,
            );
        details.push(
          `Original saved lineup including unavailable players (diagnostic only): DEF ${comparisonStrength.defense}, OFF ${comparisonStrength.offense}`,
          `Comparison: ${format(comparison)}`,
        );
      } catch {}
    }

    return {
      forecast,
      message: !forecast
        ? "Match forecast unavailable."
        : starterReplacements.length > 0
        ? `Forecast replacements: ${starterReplacements
            .map((entry) => entry.label)
            .join("; ")}`
        : "",
      details: details.join("\n"),
    };
  } catch {
    return unavailable("Invalid match skill data.");
  }
}

const OWN_POSITION_GROUPS = [0, 1, 1, 2, 2, 2, 3] as const;

function getOwnPositionId(position: number): number | null {
  return Number.isInteger(position) &&
    position >= 0 &&
    position < OWN_POSITION_GROUPS.length
    ? OWN_POSITION_GROUPS[position]
    : null;
}

export function ImportedTeamFormation({
  language = "en",
  abbr,
  slots,
  stadiumId,
  teamId,
  playerPreference,
  experienceGrades,
}: {
  language?: Language;
  abbr: string;
  slots: TeamFormationSlot[];
  stadiumId: number | null;
  teamId: number;
  playerPreference: number;
  experienceGrades?: TeamExperienceGrades;
}) {
  const { team, opponentMetadata, ownHome, importData } = useTeamImport();
  const typeProfiles = importData?.typeProfiles ?? EMPTY_TYPE_PROFILES;
  const typeProfileError = importData?.typeProfileError ?? "";
  const lineup = team?.opponentLineups[teamId];
  const opponentRoster = team?.opponents[teamId] ?? [];
  const roster = new Map(opponentRoster.map((player) => [player.id, player]));
  const profileTeamId = team?.opponentSourceTeamIds?.[teamId] ?? teamId;
  const profilesBySlot = new Map(
    typeProfiles
      .filter((profile) => profile.team_id === profileTeamId)
      .map((profile) => [profile.slot_id, profile]),
  );
  const getTypeProfile = (rosterSlot: number): TeamPlayerTypeProfile | null => {
    if (!lineup) return null;
    const primaryRank = lineup.primaryOrder.slice(0, 24).indexOf(rosterSlot);
    const templateSlot = primaryRank === -1 ? 24 : primaryRank;
    return profilesBySlot.get(templateSlot) ?? null;
  };
  const getTypeWeights = (rosterSlot: number): number[] | null => {
    const profile = getTypeProfile(rosterSlot);
    if (!profile) return null;
    const weights = POT_KEYS.map((key) => profile[key]);
    return weights.every(
      (value): value is number =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 255,
    )
      ? weights
      : null;
  };
  const getExtraValues = (rosterSlot: number): [number, number] | null => {
    const profile = getTypeProfile(rosterSlot);
    if (!profile) return null;
    const x = profile.extra_01;
    const y = profile.extra_02;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      x > 100 ||
      y < 0 ||
      y > 100
    )
      return null;
    return [x, y];
  };
  const names = new Map(
    opponentMetadata?.players.map((player) => [
      player.id_player,
      player.name,
    ]) ?? [],
  );
  const positionsById = new Map(
    opponentMetadata?.players.map((player) => [
      player.id_player,
      player.id_position,
    ]) ?? [],
  );
  const prediction = getOpponentPrediction(
    team,
    teamId,
    opponentMetadata,
    playerPreference,
  );
  const starters = prediction
    ? prediction.starters
    : lineup?.starters.filter(
        (starter) => !isUnavailable(roster.get(starter.playerId)?.availability),
      );
  const players = starters?.map((starter) => {
    const player = roster.get(starter.playerId);
    return {
      slotId: starter.lineupSlot,
      playerId: starter.playerId,
      name: names.get(starter.playerId) ?? `Player #${starter.playerId}`,
      shirtNumber: player?.shirtNumber ?? null,
      typeIndex: player?.typeIndex ?? null,
      availability: player?.availability ?? null,
      typeWeights: player ? getTypeWeights(player.rosterSlot) : null,
      extraValues: player ? getExtraValues(player.rosterSlot) : null,
    };
  });

  const starterIds = new Set(
    starters?.map((starter) => starter.playerId) ?? [],
  );
  const benchOrder = new Map(
    (prediction?.bench ?? []).map((player, index) => [player.playerId, index]),
  );
  const primaryOrder = new Map<number, number>();
  lineup?.primaryOrder.forEach((slot, index) => {
    if (!primaryOrder.has(slot)) primaryOrder.set(slot, index);
  });
  const benchPlayers = starters
    ? opponentRoster
        .filter((player) => !starterIds.has(player.id))
        .sort(
          (a, b) =>
            Number(isUnavailable(a.availability)) -
              Number(isUnavailable(b.availability)) ||
            (benchOrder.get(a.id) ?? Infinity) -
              (benchOrder.get(b.id) ?? Infinity) ||
            (primaryOrder.get(a.rosterSlot) ?? Infinity) -
              (primaryOrder.get(b.rosterSlot) ?? Infinity) ||
            a.rosterSlot - b.rosterSlot,
        )
        .map((player, index) => ({
          slotId: index,
          playerId: player.id,
          name: names.get(player.id) ?? `Player #${player.id}`,
          shirtNumber: player.shirtNumber,
          typeIndex: player.typeIndex,
          availability: player.availability,
          typeWeights: getTypeWeights(player.rosterSlot),
          extraValues: getExtraValues(player.rosterSlot),
          positionId: positionsById.get(player.id) ?? null,
        }))
    : undefined;

  const ownPlayers = team?.players.map((player, index) => ({
    slotId: index,
    playerId: player.id,
    name: player.name,
    shirtNumber: player.shirtNumber,
    typeIndex: player.savedTypeIndex,
    availability: player.availability,
    positionId: getOwnPositionId(player.position),
    typeWeights: player.typeWeights,
    extraValues: player.extraValues ?? null,
  }));

  const subIds = new Set(
    (prediction?.bench ?? lineup?.bench ?? [])
      .filter(
        (starter) => !isUnavailable(roster.get(starter.playerId)?.availability),
      )
      .map((starter) => starter.playerId),
  );
  const effectiveExperience = lineup?.experienceOverride ?? experienceGrades;
  const skillScores = (
    values: number[],
    points: boolean,
  ): (number | null)[] => {
    if (
      values.length !== 10 ||
      !values.every(
        (value) =>
          Number.isInteger(value) && value >= 0 && (points || value <= 5),
      )
    ) {
      return Array<number | null>(7).fill(null);
    }
    const row = Object.fromEntries(
      values.map((value, index) => [
        `skill_${String(index + 1).padStart(2, "0")}`,
        value,
      ]),
    );
    const attributes = points
      ? calculateAttributes(row, "points")
      : calculateAttributes(row);
    return attributes
      .slice(0, 7)
      .map((attribute) =>
        points ? xpScore(attribute.value) : gradeScore(attribute.level),
      );
  };
  const opponentStats: TeamStatsPlayer[] = opponentRoster
    .filter((player) => !isUnavailable(player.availability))
    .map((player) => {
      const positionId = positionsById.get(player.id) ?? null;
      return {
        id: player.id,
        positionId,
        selection: !lineup
          ? null
          : starterIds.has(player.id)
          ? "lineup"
          : subIds.has(player.id)
          ? "sub"
          : "reserve",
        skillScores: skillScores(player.skills, false),
        positionScores: Array.from({ length: 4 }, (_, index) =>
          lineup?.positionExperienceDisabled
            ? 0
            : positionId === null
            ? null
            : index === positionId
            ? gradeScore(effectiveExperience?.position)
            : 0,
        ),
        actionScores: Array.from({ length: 5 }, (_, index) =>
          gradeScore(effectiveExperience?.actions[index]),
        ),
        movement: getExtraValues(player.rosterSlot),
      };
    });
  const ownStats: TeamStatsPlayer[] = (team?.players ?? [])
    .filter((player) => !isUnavailable(player.availability))
    .map((player) => {
      const rank = player.lineupRank;
      const xp = player.experience;
      return {
        id: player.id,
        positionId: getOwnPositionId(player.position),
        selection:
          rank == null || rank < 0
            ? null
            : rank < 11
            ? "lineup"
            : rank < 18
            ? "sub"
            : "reserve",
        skillScores: skillScores(player.skillPoints, true),
        positionScores: [
          xp?.positionXP.gk,
          xp?.positionXP.df,
          xp?.positionXP.mf,
          xp?.positionXP.fw,
        ].map(xpScore),
        actionScores: [
          xp?.actionXP.shooting,
          xp?.actionXP.longPassing,
          xp?.actionXP.throughPassing,
          xp?.actionXP.dribbling,
          xp?.actionXP.directPassing,
        ].map(xpScore),
        movement: player.extraValues ?? null,
      };
    });

  return (
    <TeamFormation
      key={team ? "imported" : "default"}
      opponentStats={opponentStats}
      ownStats={ownStats}
      language={language}
      slots={slots}
      stadiumId={ownHome ? team?.homeStadium.stadiumId ?? stadiumId : stadiumId}
      players={players}
      benchPlayers={benchPlayers}
      ownPlayers={ownPlayers}
      opponentAbbr={abbr}
      ownAbbr={team?.abbreviation}
      loadingNames={!!lineup && !opponentMetadata}
      typeProfileError={typeProfileError}
      loadingProfiles={!!team && !importData}
      ownFormation={team ? team.ownFormation ?? null : undefined}
    />
  );
}

function TrainingPlannerButton({ team }: { team: ImportedTeam }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function handleClick() {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError("");

    try {
      await ensureTeamPlayersImported(team.players);
      savePlannerFormation(team.ownFormation ?? null);
      window.location.assign("/training-planner");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to import players",
      );
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.trainingPlannerButton}
        onClick={handleClick}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? "Importing..." : "Training Planner"}
        {!busy && <span aria-hidden="true">▶</span>}
      </button>
      {error && (
        <span role="alert" className={styles.trainingPlannerError}>
          {error}
        </span>
      )}
    </>
  );
}

export function ImportedTeamPlayers({
  language = "en",
  title,
  abbr,
  teamId,
  playerPreference,
}: {
  language?: Language;
  title: string;
  abbr: string;
  teamId: number;
  playerPreference: number;
}) {
  const {
    team,
    loaded,
    ownHome,
    opponentMetadata: current,
    importData,
  } = useTeamImport();

  const roster = team?.opponents[teamId];

  if (!loaded || !team) return null;

  if (!importData) {
    return (
      <>
        <ImportedTeamMatchup
          abbr={abbr}
          teamId={teamId}
          playerPreference={playerPreference}
        />
        <LoadingSmall />
      </>
    );
  }

  const { actionLearningById, actionLearningError } = importData;
  const ownPlayers: AssignedPlayer[] = team.players.map((player) => ({
    id_player: player.id,
    action_learning: actionLearningById[player.id] ?? null,
    match_actions: player.matchActions,
    name: player.name,
    id_position: getOwnPositionId(player.position) ?? -1,
    fatigue: player.fatigue,
    shirtNumber: player.shirtNumber,
    typeIndex: player.savedTypeIndex,
    availability: player.availability,
    foot:
      playerFootBits[player.id] === "1"
        ? "L"
        : playerFootBits[player.id] === "0"
        ? "R"
        : null,
    experience: player.experience,
    price: null,
    team_id: null,
    Player_Skills: Object.fromEntries(
      player.skillPoints.map((value, index) => [
        `skill_${String(index + 1).padStart(2, "0")}`,
        value,
      ]),
    ),
  }));

  const lookup = new Map(
    current?.players.map((player) => [player.id_player, player]) ?? [],
  );

  const opponents: AssignedPlayer[] = (roster ?? []).map((player) => ({
    id_player: player.id,
    action_learning: actionLearningById[player.id] ?? null,
    match_actions: lookup.get(player.id)?.match_actions,
    name: lookup.get(player.id)?.name ?? `Player #${player.id}`,
    id_position: lookup.get(player.id)?.id_position ?? -1,
    fatigue: player.fatigue,
    shirtNumber: player.shirtNumber,
    typeIndex: player.typeIndex,
    availability: player.availability,
    foot: player.foot,
    price: lookup.get(player.id)?.price ?? null,
    team_id: teamId,
    Player_Skills: Object.fromEntries(
      player.skills.map((value, index) => [
        `skill_${String(index + 1).padStart(2, "0")}`,
        value,
      ]),
    ),
  }));

  return (
    <>
      <ImportedTeamMatchup
        abbr={abbr}
        teamId={teamId}
        playerPreference={playerPreference}
      />

      {actionLearningError && <p role="alert">{actionLearningError}</p>}

      {team.players.some((player) => !Array.isArray(player.matchActions)) && (
        <p role="status">Re-import save to display your Match Actions.</p>
      )}

      <PlayersOnTeam
        language={language}
        title={team.name}
        titleAction={<TrainingPlannerButton team={team} />}
        players={ownPlayers}
        teamBonuses={[]}
        positionOrder={ownHome ? "home" : "away"}
        imported
      />

      {!roster ? (
        <p>No saved roster for this team</p>
      ) : !current ? (
        <LoadingSmall />
      ) : (
        <>
          {current.error && <p role="alert">{current.error}</p>}
          {current.matchActionError && (
            <p role="alert">{current.matchActionError}</p>
          )}

          <PlayersOnTeam
            language={language}
            title={title}
            players={opponents}
            teamBonuses={[]}
            positionOrder={ownHome ? "away" : "home"}
            savedLevels
            emptyMessage="No players in saved roster"
          />
        </>
      )}
    </>
  );
}
