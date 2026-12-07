"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import TeamStats from "./TeamStats";
import type { TeamStatsPlayer } from "./team-stats";
import {
  getAvailabilityLabel,
  isUnavailable,
  type PlayerAvailability,
} from "./player-availability";
import TypesChart from "@/app/training-planner/TypesChart";
import MovementChart from "@/app/training-planner/MovementChart";
import type { PlannerFormation } from "@/app/training-planner/formation-save";
import { readImportedTeam } from "./team-save-parser";
import { playerTypeRows } from "@/app/training-planner/player-type-data";
import { calculatePlayerPosition } from "@/app/training-planner/player-type-calculation";
import chartStyles from "@/app/training-planner/TypesChart.module.css";
import { getFormationName, type TeamFormationSlot } from "./team-formation";
import {
  getFieldImage,
  PLAYER_TYPE_NAMES,
  PLAYER_TYPE_COLORS,
  type Language,
} from "@/lib/utils";
import styles from "./match-manager-info.module.css";
import labels from "./FormationPlayers.module.css";
import forecastStyles from "./MatchForecast.module.css";

export type FormationPlayer = {
  slotId: number;
  playerId: number;
  name: string;
  shirtNumber: number | null;
  typeIndex: number | null;
  availability?: PlayerAvailability | null;
  positionId?: number | null;
  typeWeights?: number[] | null;
  extraValues?: [number, number] | null;
};

type Props = {
  language?: Language;
  slots: TeamFormationSlot[];
  stadiumId: number | null;
  players?: FormationPlayer[];
  benchPlayers?: FormationPlayer[];
  ownPlayers?: FormationPlayer[];
  opponentAbbr?: string;
  ownAbbr?: string;
  loadingNames?: boolean;
  typeProfileError?: string;
  opponentStats?: TeamStatsPlayer[];
  ownStats?: TeamStatsPlayer[];
};

type Position = "goalkeeper" | "defender" | "midfielder" | "forward";

function getPosition(slot: TeamFormationSlot): Position {
  if (slot.slot_id === 0) return "goalkeeper";
  if (slot.fieldY < 6) return "defender";
  if (slot.fieldY < 10) return "midfielder";
  return "forward";
}

const POSITION_CLASSES: Record<Position, string> = {
  goalkeeper: styles.formationGoalkeeper,
  defender: styles.formationDefender,
  midfielder: styles.formationMidfielder,
  forward: styles.formationForward,
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getColumn(fieldX: number) {
  return clamp(Math.round(fieldX), 1, 15);
}

function getOutfieldRow(fieldY: number) {
  return clamp(13 - Math.round(fieldY), 1, 10);
}

function getSlotStyle(slot: TeamFormationSlot) {
  const column = getColumn(slot.fieldX);
  const left = `${((column - 0.5) / 15) * 100}%`;

  if (slot.slot_id === 0) {
    return { left, top: "87.5%" };
  }

  const row = getOutfieldRow(slot.fieldY);

  return {
    left,
    top: `${4 + ((row - 0.5) / 10) * 74}%`,
  };
}

const BENCH_POSITIONS = [
  "goalkeeper",
  "defender",
  "midfielder",
  "forward",
] as const;

function PlayerMarker({
  language,
  player,
  position,
  loadingNames,
  selected,
  onSelect,
}: {
  language: Language;
  player: FormationPlayer;
  position?: Position;
  loadingNames: boolean;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const typeIndex = player.typeIndex;
  const unavailable = isUnavailable(player.availability);
  const availabilityLabel = getAvailabilityLabel(player.availability);
  const typeName =
    typeIndex != null && typeIndex >= 0 && typeIndex < 12
      ? PLAYER_TYPE_NAMES[language]?.[typeIndex] ??
        PLAYER_TYPE_NAMES.en[typeIndex]
      : undefined;
  const typeColor =
    typeIndex != null ? PLAYER_TYPE_COLORS[typeIndex] ?? "#ffffff" : "#ffffff";

  return (
    <button
      type="button"
      className={labels.marker}
      style={selected ? { zIndex: 5 } : undefined}
      disabled={loadingNames}
      aria-label={`Show ${player.name} in player list`}
      title={`${player.name} · #${player.shirtNumber ?? "—"} · ${
        typeName ?? "Unknown type"
      }${unavailable ? ` · ${availabilityLabel}` : ""}`}
      aria-pressed={selected}
      onClick={() => onSelect(String(player.playerId))}
    >
      <span className={labels.name}>{loadingNames ? "…" : player.name}</span>
      <span
        className={`${styles.formationCircle} ${
          position ? POSITION_CLASSES[position] : labels.unknownPosition
        } ${labels.number}`}
        style={{
          transform: selected
            ? "translate(-50%, -50%) scale(1.12)"
            : "translate(-50%, -50%)",
          boxShadow: selected ? "0 0 0 2px #fff" : undefined,
          transition:
            "transform var(--anim, 180ms ease), box-shadow var(--anim, 180ms ease)",
        }}
      >
        {player.shirtNumber ?? "—"}
      </span>
      {unavailable && (
        <span
          title={availabilityLabel}
          style={{
            position: "absolute",
            left: "calc(100% + 1px)",
            top: "50%",
            transform: "translateY(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            color: "#fff",
            fontSize: "clamp(8px, 1.7cqw, 12px)",
            lineHeight: 1,
            whiteSpace: "nowrap",
            textShadow: "1px 1px 0 #111, -1px -1px 0 #111",
            pointerEvents: "none",
          }}
        >
          <Image
            src="/blocked.png"
            width={20}
            height={20}
            unoptimized
            alt={availabilityLabel}
            style={{
              width: "3.4cqw",
              height: "3.4cqw",
              objectFit: "contain",
              imageRendering: "pixelated",
            }}
          />
          {player.availability?.injured && (
            <span>{player.availability.injuryWeeks}w</span>
          )}
        </span>
      )}
      <span className={labels.type} style={{ color: typeColor }}>
        {typeName ?? "—"}
      </span>
    </button>
  );
}

function getOpponentChartPlayers(players: FormationPlayer[]) {
  const unique = [
    ...new Map(players.map((player) => [player.playerId, player])).values(),
  ];

  return unique.flatMap((player) => {
    if (
      !player.typeWeights ||
      player.typeWeights.length !== 12 ||
      !player.typeWeights.every(Number.isFinite)
    )
      return [];

    const { x, y } = calculatePlayerPosition(player.typeWeights);
    const row = playerTypeRows[y];
    let calculatedType: number | undefined;
    for (let i = 0; row && i < row.length; i += 2) {
      if (x <= row[i]) {
        calculatedType = row[i + 1];
        break;
      }
    }

    return [
      {
        id: player.playerId,
        name: player.name,
        imageUrl: `/player-images/${String(player.playerId).padStart(
          4,
          "0",
        )}.png`,
        startPosition: { x, y },
        path: [],
        typeMismatch:
          player.typeIndex != null && calculatedType !== player.typeIndex,
      },
    ];
  });
}

function getOpponentMovementPlayers(players: FormationPlayer[]) {
  const unique = [
    ...new Map(players.map((player) => [player.playerId, player])).values(),
  ];

  return unique.flatMap((player) => {
    const values = player.extraValues;
    if (
      !values ||
      values.length !== 2 ||
      !values.every(
        (value) => Number.isFinite(value) && value >= 0 && value <= 100,
      )
    )
      return [];

    return [
      {
        id: player.playerId,
        name: player.name,
        imageUrl: `/player-images/${String(player.playerId).padStart(
          4,
          "0",
        )}.png`,
        startPosition: { x: values[0], y: values[1] },
        path: [],
      },
    ];
  });
}

export default function TeamFormation({
  language = "en",
  slots,
  stadiumId,
  players,
  benchPlayers,
  ownPlayers,
  opponentAbbr = "—",
  ownAbbr,
  loadingNames = false,
  typeProfileError = "",
  opponentStats = [],
  ownStats = [],
}: Props) {
  const [requestedChartMode, setChartMode] = useState<
    "formation" | "stats" | "types" | "movement"
  >("formation");
  const [selectedPlayerKey, setSelectedPlayerKey] = useState<string | null>(
    null,
  );
  const [selectedTeam, setSelectedTeam] = useState<"opponent" | "own">(
    "opponent",
  );
  const [switchRotation, setSwitchRotation] = useState(0);
  const hasImportedTeam = ownPlayers !== undefined;
  const chartMode = hasImportedTeam ? requestedChartMode : "formation";
  const showOwnTeam = hasImportedTeam && selectedTeam === "own";
  const chartLoading = !showOwnTeam && loadingNames;
  const [ownFormation, setOwnFormation] = useState<
    PlannerFormation | null | undefined
  >(undefined);

  useEffect(() => {
    setOwnFormation(
      ownPlayers === undefined
        ? undefined
        : readImportedTeam()?.ownFormation ?? null,
    );
  }, [ownPlayers]);

  const currentPlayers = useMemo(
    () =>
      showOwnTeam
        ? ownPlayers ?? []
        : [...(players ?? []), ...(benchPlayers ?? [])],
    [showOwnTeam, ownPlayers, players, benchPlayers],
  );

  const chartPlayers = useMemo(
    () =>
      chartMode === "types" && !chartLoading
        ? getOpponentChartPlayers(currentPlayers)
        : [],
    [chartMode, chartLoading, currentPlayers],
  );

  const movementPlayers = useMemo(
    () =>
      chartMode === "movement" && !chartLoading
        ? getOpponentMovementPlayers(currentPlayers)
        : [],
    [chartMode, chartLoading, currentPlayers],
  );
  const visibleChartPlayers =
    chartMode === "movement" ? movementPlayers : chartPlayers;
  const totalPlayers = new Set(currentPlayers.map((player) => player.playerId))
    .size;
  const missingCoordinates = totalPlayers - visibleChartPlayers.length;
  const hasTypeMismatch = chartPlayers.some((player) => player.typeMismatch);

  const activePlayerKey = visibleChartPlayers.some(
    (player) => String(player.id) === selectedPlayerKey,
  )
    ? selectedPlayerKey
    : null;

  function handleChartSelect(key: string | null) {
    setSelectedPlayerKey(key);
    if (key === null) return;

    document
      .getElementById(`saved-${showOwnTeam ? "own" : "opponent"}-player-${key}`)
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "nearest",
        inline: "center",
      });
  }

  const switchButtonStyle = hasImportedTeam
    ? {
        fontSize: "clamp(9px, 2.9cqw, 15px)",
        padding: "8px 2px",
        overflowWrap: "anywhere" as const,
      }
    : undefined;

  const formationSlots = showOwnTeam ? ownFormation?.slots ?? [] : slots;
  const formationPlayers: FormationPlayer[] = showOwnTeam
    ? (ownFormation?.players ?? []).map((player) => ({
        slotId: player.rank,
        playerId: player.id,
        name: player.name,
        shirtNumber: player.shirtNumber,
        typeIndex: player.typeIndex,
        availability: player.availability,
        positionId: player.positionId,
      }))
    : players ?? [];

  const bySlot = new Map(
    formationPlayers.map((player) => [player.slotId, player]),
  );

  const formationBench: (FormationPlayer | undefined)[] = showOwnTeam
    ? Array.from({ length: 14 }, (_, index) => bySlot.get(index + 11))
    : benchPlayers ?? [];

  const substituteCount = showOwnTeam
    ? 7
    : Math.min(
        7,
        (benchPlayers ?? []).filter(
          (player) => !isUnavailable(player.availability),
        ).length,
      );

  const reserveCount = Math.max(0, formationBench.length - substituteCount);
  const benchRowCount = Math.max(3, 1 + 2 * Math.ceil(reserveCount / 7));
  const fieldImage = getFieldImage(
    showOwnTeam ? ownFormation?.stadiumId ?? null : stadiumId,
  );
  const formationLoading = !showOwnTeam && loadingNames;

  return (
    <section
      className={styles.formationSection}
      style={{ alignSelf: hasImportedTeam ? "start" : "center" }}
      aria-label="Team Formation, Stats, Player Types and Movement"
    >
      {hasImportedTeam ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "stretch",
            justifyContent: "center",
            gap: 6,
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            boxSizing: "border-box",
            marginBottom: 14,
            containerType: "inline-size",
          }}
        >
          <div
            className={chartStyles.chartSwitch}
            style={{
              flex: "1 1 240px",
              minWidth: 0,
              maxWidth: "min(500px, 100%)",
              width: "100%",
              margin: 0,
              boxSizing: "border-box",
            }}
            role="group"
            aria-label="Team view"
          >
            <button
              type="button"
              className={`${chartStyles.chartSwitchButton} ${
                chartMode === "formation" ? chartStyles.chartSwitchActive : ""
              }`}
              style={switchButtonStyle}
              aria-pressed={chartMode === "formation"}
              onClick={() => setChartMode("formation")}
            >
              Formation
            </button>
            <button
              type="button"
              className={`${chartStyles.chartSwitchButton} ${
                chartMode === "stats" ? chartStyles.chartSwitchActive : ""
              }`}
              style={switchButtonStyle}
              aria-pressed={chartMode === "stats"}
              onClick={() => setChartMode("stats")}
            >
              Stats
            </button>
            <button
              type="button"
              className={`${chartStyles.chartSwitchButton} ${
                chartMode === "types" ? chartStyles.chartSwitchActive : ""
              }`}
              style={switchButtonStyle}
              aria-pressed={chartMode === "types"}
              onClick={() => setChartMode("types")}
            >
              Player Types
            </button>
            <button
              type="button"
              className={`${chartStyles.chartSwitchButton} ${
                chartMode === "movement" ? chartStyles.chartSwitchActive : ""
              }`}
              style={switchButtonStyle}
              aria-pressed={chartMode === "movement"}
              onClick={() => setChartMode("movement")}
            >
              Movement
            </button>
          </div>
          {hasImportedTeam && (
            <button
              type="button"
              className={`${forecastStyles.switchButton} ${forecastStyles.teamSwitchButton}`}
              title={`Switch to ${
                showOwnTeam ? opponentAbbr : ownAbbr ?? "own team"
              }`}
              aria-label={`Switch to ${
                showOwnTeam ? opponentAbbr : ownAbbr ?? "own team"
              }`}
              onClick={() => {
                setSelectedTeam(showOwnTeam ? "opponent" : "own");
                setSelectedPlayerKey(null);
                setSwitchRotation((rotation) => rotation + 180);
              }}
            >
              <span className={forecastStyles.teamSwitchLabel}>
                {showOwnTeam ? ownAbbr ?? "—" : opponentAbbr}
                <Image
                  src="/switch.png"
                  alt=""
                  width={42}
                  height={42}
                  unoptimized
                  style={{ transform: `rotate(${switchRotation}deg)` }}
                />
              </span>
            </button>
          )}
        </div>
      ) : (
        <h2 className={styles.formationHeading}>Formation</h2>
      )}

      {chartMode === "stats" ? (
        <TeamStats
          players={showOwnTeam ? ownStats : opponentStats}
          isOwnTeam={showOwnTeam}
          loading={chartLoading}
          imported={hasImportedTeam}
        />
      ) : chartMode !== "formation" ? (
        <>
          <div className={labels.chartContainer}>
            {chartMode === "types" ? (
              <TypesChart
                players={chartPlayers}
                selectedPlayerKey={activePlayerKey}
                language={language}
                showDescription={false}
                onSelectPlayer={handleChartSelect}
              />
            ) : (
              <MovementChart
                players={movementPlayers}
                selectedPlayerKey={activePlayerKey}
                onSelectPlayer={handleChartSelect}
              />
            )}
          </div>
          {chartLoading ? (
            <div className={labels.caption}>Loading opponent players…</div>
          ) : !showOwnTeam &&
            players === undefined &&
            benchPlayers === undefined ? (
            <div className={labels.caption}>
              Import a save to display{" "}
              {chartMode === "movement"
                ? "opponent movement"
                : "opponent player types"}
              .
            </div>
          ) : !showOwnTeam && typeProfileError ? (
            <div className={labels.caption} role="alert">
              Unable to load TeamPlayerTypes: {typeProfileError}
            </div>
          ) : visibleChartPlayers.length === 0 ? (
            <div className={labels.caption}>
              No {showOwnTeam ? "own team" : "opponent"}{" "}
              {chartMode === "movement" ? "movement" : "type"} coordinates
              available.
            </div>
          ) : (
            <>
              {missingCoordinates > 0 && (
                <div className={labels.caption}>
                  Missing {showOwnTeam ? "save" : "team profile"} coordinates
                  for {missingCoordinates} players.
                </div>
              )}
              {!showOwnTeam && chartMode === "types" && hasTypeMismatch && (
                <div className={labels.caption}>
                  Some saved types differ from their team template coordinates.
                </div>
              )}
            </>
          )}
        </>
      ) : showOwnTeam && ownFormation === undefined ? (
        <p className={styles.formationMissing}>Loading formation…</p>
      ) : formationSlots.length === 0 ? (
        <p className={styles.formationMissing}>
          {showOwnTeam
            ? "Import or re-import your save to display your formation."
            : "Formation not available."}
        </p>
      ) : (
        <>
          <div
            className={styles.formationPitch}
            style={{
              backgroundImage: `url("/field-images/${fieldImage}.png")`,
            }}
          >
            <div className={styles.formationGrid} />
            <div className={styles.formationField}>
              {formationSlots.map((slot) => {
                const position = getPosition(slot);
                const player = bySlot.get(slot.slot_id);

                return (
                  <div
                    key={slot.slot_id}
                    className={styles.formationSlot}
                    style={getSlotStyle(slot)}
                  >
                    {player ? (
                      <PlayerMarker
                        language={language}
                        player={player}
                        position={position}
                        loadingNames={formationLoading}
                        selected={selectedPlayerKey === String(player.playerId)}
                        onSelect={handleChartSelect}
                      />
                    ) : (
                      <span
                        className={`${styles.formationCircle} ${POSITION_CLASSES[position]}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {formationBench.length > 0 && (
            <div
              className={labels.benchSection}
              aria-label="Substitutes and reserves"
            >
              <div className={labels.benchPitch}>
                <div
                  className={labels.benchGrid}
                  style={{
                    gridTemplateRows: `repeat(${benchRowCount}, 5.73cqw)`,
                    backgroundImage: `
    repeating-linear-gradient(
      to right,
      rgba(40, 90, 40, 0.58) 0,
      rgba(40, 90, 40, 0.58) 1px,
      transparent 1px,
      transparent calc(100% / 15)
    ),
    repeating-linear-gradient(
      to bottom,
      rgba(40, 90, 40, 0.58) 0,
      rgba(40, 90, 40, 0.58) 1px,
      transparent 1px,
      transparent calc(100% / ${benchRowCount})
    ),
    linear-gradient(
      to bottom,
      transparent ${(2 / benchRowCount) * 100}%,
      rgba(160, 160, 160, 0.5) ${(2 / benchRowCount) * 100}%
    )
  `,
                  }}
                >
                  {formationBench.map((player, index) => (
                    <div
                      key={index}
                      className={labels.benchSlot}
                      style={{
                        gridColumn:
                          ((index < substituteCount
                            ? index
                            : index - substituteCount) %
                            7) *
                            2 +
                          2,
                        gridRow:
                          index < substituteCount
                            ? 1
                            : 3 + 2 * Math.floor((index - substituteCount) / 7),
                      }}
                    >
                      {player && (
                        <PlayerMarker
                          language={language}
                          player={player}
                          position={
                            player.positionId != null
                              ? BENCH_POSITIONS[player.positionId]
                              : undefined
                          }
                          loadingNames={formationLoading}
                          selected={
                            selectedPlayerKey === String(player.playerId)
                          }
                          onSelect={handleChartSelect}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className={styles.formationName}>
            {getFormationName(formationSlots)}
          </div>
        </>
      )}
    </section>
  );
}
