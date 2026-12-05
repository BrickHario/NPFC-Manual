"use client";

import Image from "next/image";
import {
  getFieldImage,
  PLAYER_TYPE_NAMES,
  PLAYER_TYPE_COLORS,
  type Language,
} from "../../lib/utils";
import {
  getAvailabilityLabel,
  getFormationName,
  type PlannerFormation,
  type PlannerFormationPlayer,
  type TeamFormationSlot,
} from "./formation-save";
import styles from "./PlannerFormationView.module.css";

type Props = {
  formation: PlannerFormation | null;
  loaded: boolean;
  language: Language;
  selectedPlayerKey: string | null;
  selectableIds: number[];
  onSelectPlayer: (key: string) => void;
};

const POSITION_COLORS = ["#9955dd", "#dd555c", "#e7c329", "#5581dd"];

function getSlotStyle(slot: TeamFormationSlot) {
  const column = Math.max(1, Math.min(15, Math.round(slot.fieldX)));
  const row = Math.max(1, Math.min(10, 13 - Math.round(slot.fieldY)));

  return {
    left: `${((column - 0.5) / 15) * 100}%`,
    top: slot.slot_id === 0 ? "87.5%" : `${4 + ((row - 0.5) / 10) * 74}%`,
  };
}

function getSlotPosition(slot: TeamFormationSlot) {
  if (slot.slot_id === 0) return 0;
  if (slot.fieldY < 6) return 1;
  if (slot.fieldY < 10) return 2;
  return 3;
}

function PlayerMarker({
  player,
  positionId,
  language,
  selected,
  selectable,
  onSelect,
}: {
  player: PlannerFormationPlayer;
  positionId: number | null;
  language: Language;
  selected: boolean;
  selectable: boolean;
  onSelect: () => void;
}) {
  const typeName =
    player.typeIndex === null
      ? "—"
      : PLAYER_TYPE_NAMES[language]?.[player.typeIndex] ??
        PLAYER_TYPE_NAMES.en[player.typeIndex] ??
        "—";
  const typeColor =
    player.typeIndex === null
      ? "#fff"
      : PLAYER_TYPE_COLORS[player.typeIndex] ?? "#fff";
  const status = getAvailabilityLabel(player.availability);
  const unavailable = player.availability?.available === false;

  return (
    <button
      type="button"
      className={`${styles.marker} ${selected ? styles.selected : ""}`}
      disabled={!selectable}
      aria-pressed={selected}
      aria-label={`${player.name}, ${status}`}
      title={`${player.name} · #${
        player.shirtNumber ?? "—"
      } · ${typeName} · ${status}${selectable ? "" : " · Not in planner"}`}
      onClick={onSelect}
    >
      <span className={styles.name}>{player.name}</span>
      <span className={styles.numberWrap}>
        <span
          className={styles.number}
          style={{
            backgroundColor:
              positionId === null
                ? "#777"
                : POSITION_COLORS[positionId] ?? "#777",
          }}
        >
          {player.shirtNumber ?? "—"}
        </span>
        {unavailable && (
          <span className={styles.blocked} title={status}>
            <Image
              src="/blocked.png"
              alt={status}
              width={20}
              height={20}
              unoptimized
            />
            {player.availability?.injured && (
              <span>{player.availability.injuryWeeks}w</span>
            )}
          </span>
        )}
      </span>
      <span className={styles.type} style={{ color: typeColor }}>
        {typeName}
      </span>
    </button>
  );
}

export default function PlannerFormationView({
  formation,
  loaded,
  language,
  selectedPlayerKey,
  selectableIds,
  onSelectPlayer,
}: Props) {
  if (!loaded || !formation) {
    return (
      <div className={styles.empty} role="status">
        {!loaded
          ? "Loading formation…"
          : "Import or re-import your save to display your formation."}
      </div>
    );
  }

  const byRank = new Map(
    formation.players.map((player) => [player.rank, player]),
  );
  const selectable = new Set(selectableIds);
  const formationName = getFormationName(formation.slots);

  const marker = (
    player: PlannerFormationPlayer,
    positionId: number | null,
  ) => (
    <PlayerMarker
      player={player}
      positionId={positionId}
      language={language}
      selected={selectedPlayerKey === String(player.id)}
      selectable={selectable.has(player.id)}
      onSelect={() => onSelectPlayer(String(player.id))}
    />
  );

  function renderBench(start: number, title: string) {
    const ranks = Array.from({ length: 7 }, (_, index) => start + index);

    return (
      <section className={styles.benchSection} aria-label={title}>
        <h3>{title}</h3>
        <div
          className={`${styles.benchGrid} ${
            start === 18 ? styles.reserveGrid : ""
          }`}
        >
          {ranks.map((rank) => {
            const player = byRank.get(rank);
            return (
              <div className={styles.benchSlot} key={rank}>
                {player ? (
                  marker(player, player.positionId)
                ) : (
                  <span
                    className={styles.emptyNumber}
                    aria-label={`Empty slot ${rank + 1}`}
                  >
                    —
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.formation} aria-label="Own saved team formation">
      <div
        className={styles.pitch}
        style={{
          backgroundImage: `url("/field-images/${getFieldImage(
            formation.stadiumId,
          )}.png")`,
        }}
      >
        <div className={styles.pitchGrid} />
        {formation.slots.map((slot) => {
          const player = byRank.get(slot.slot_id);
          const positionId = getSlotPosition(slot);
          return (
            <div
              className={styles.slot}
              key={slot.slot_id}
              style={getSlotStyle(slot)}
              data-edge={
                slot.fieldX <= 1
                  ? "left"
                  : slot.fieldX >= 15
                  ? "right"
                  : undefined
              }
            >
              {player ? (
                marker(player, positionId)
              ) : (
                <span
                  className={styles.emptyNumber}
                  style={{ backgroundColor: POSITION_COLORS[positionId] }}
                  aria-label={`Empty starter slot ${slot.slot_id + 1}`}
                >
                  —
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.formationName}>{formationName}</div>
      {renderBench(11, "Substitutes")}
      {renderBench(18, "Reserves")}
    </section>
  );
}
