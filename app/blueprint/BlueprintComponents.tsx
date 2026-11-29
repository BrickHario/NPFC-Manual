import Image from "next/image";
import { Fragment, useEffect, type ReactNode } from "react";
import { LOOKUPS, SKILLS, GRADE_ICONS, type LookupId } from "./game-lookups";
import { TERMS, type Term } from "./game-terms";
import styles from "./blueprint.module.css";

function SkillIcon({ icon, name = "" }: { icon: string; name?: string }) {
  return (
    <Image
      src={icon}
      alt={name}
      title={name || undefined}
      width={24}
      height={24}
      unoptimized
      className={styles.skillIcon}
    />
  );
}

export function GradeIcon({ level }: { level: number }) {
  const grade = GRADE_ICONS[level];

  if (!grade) return <>{level}</>;

  return (
    <span className={styles.skillLabel}>
      <SkillIcon icon={grade.icon} name={`${grade.name} — Level ${level}`} />
    </span>
  );
}

export function GradeRange({ isD = false }: { isD?: boolean }) {
  return (
    <span className={styles.skillCalculation}>
      {!isD ? <GradeIcon level={0} /> : <GradeIcon level={1} />}
      <span>–</span>
      <GradeIcon level={5} />
    </span>
  );
}

function IconText({
  value,
  gradeRanges = false,
}: {
  value: string;
  gradeRanges?: boolean;
}) {
  const pattern = gradeRanges
    ? /\bskill[_ ](0?[1-9]|10)\b|\b0\s*(?:–|-|to)\s*5\b/gi
    : /\bskill[_ ](0?[1-9]|10)\b/gi;

  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0;
    const skillId = match[1];

    parts.push(value.slice(cursor, index));

    if (skillId) {
      const skill = SKILLS[Number(skillId) - 1];

      parts.push(
        skill ? (
          <span key={index} className={styles.skillLabel}>
            <SkillIcon
              icon={skill.icon}
              name={`${skill.name} — skill_${skillId.padStart(2, "0")}`}
            />
          </span>
        ) : (
          match[0]
        ),
      );
    } else {
      parts.push(<GradeRange key={index} />);
    }

    cursor = index + match[0].length;
  }

  parts.push(value.slice(cursor));

  return <>{parts}</>;
}

function SkillLabel({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className={styles.skillLabel}>
      <SkillIcon icon={icon} />
      {children}
    </span>
  );
}

export function Formula({
  children,
  onTerm,
}: {
  children: string;
  onTerm: (term: Term) => void;
}) {
  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const match of children.matchAll(/\[\[([a-z-]+)\|([^\]]+)\]\]/g)) {
    const [token, key, label] = match;
    const index = match.index ?? 0;
    const term = TERMS[key];

    parts.push(
      <IconText key={`text-${index}`} value={children.slice(cursor, index)} />,
    );

    parts.push(
      term ? (
        <button
          key={`term-${index}`}
          type="button"
          className={styles.term}
          onClick={() => onTerm(term)}
        >
          <IconText value={label} />
        </button>
      ) : (
        <IconText key={`label-${index}`} value={label} />
      ),
    );

    cursor = index + token.length;
  }

  parts.push(<IconText key="remaining" value={children.slice(cursor)} />);

  return (
    <div className={styles.formula} aria-label="Formula with clickable terms">
      {parts}
    </div>
  );
}

export function Lookup({
  id,
  spacious = false,
}: {
  id: LookupId;
  spacious?: boolean;
}) {
  const entry = LOOKUPS.find((lookup) => lookup.id === id);

  if (!entry) return null;

  function renderCell(
    cell: string | number,
    rowIndex: number,
    columnIndex: number,
  ) {
    if (id === "internal-skills" && columnIndex === 1) {
      return cell;
    }

    if (entry?.gradeColumn === columnIndex && typeof cell === "number") {
      return <GradeIcon level={cell} />;
    }

    const icon = entry?.rowIcons?.[rowIndex];

    const content = typeof cell === "string" ? <IconText value={cell} /> : cell;

    if (columnIndex === 0 && icon) {
      return <SkillLabel icon={icon}>{content}</SkillLabel>;
    }

    if (id === "attribute-groups" && columnIndex === 1) {
      return <span className={styles.skillCalculation}>{content}</span>;
    }

    return content;
  }

  return (
    <div
      className={
        spacious ? styles.lookup : `${styles.lookup} ${styles.lookupTight}`
      }
      id={`lookup-${id}`}
    >
      <div className={styles.lookupTitle}>{entry.title}</div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {entry.columns.map((column) => (
                <th key={column}>
                  <IconText value={column} />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {entry.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, columnIndex) => (
                  <td key={columnIndex}>
                    {renderCell(cell, rowIndex, columnIndex)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {entry.description && (
        <p className={styles.lookupNote}>
          <IconText value={entry.description} />
        </p>
      )}
    </div>
  );
}

export function LookupPair({ ids }: { ids: [LookupId, LookupId] }) {
  return (
    <div className={styles.twoTables}>
      {ids.map((id) => (
        <Lookup key={id} id={id} />
      ))}
    </div>
  );
}

export function Card({
  title,
  children,
  span = false,
}: {
  title: string;
  children: ReactNode;
  span?: boolean;
}) {
  return (
    <article className={span ? `${styles.card} ${styles.wide}` : styles.card}>
      <h3>
        <IconText value={title} />
      </h3>
      {children}
    </article>
  );
}

export function Section({
  id,
  index,
  title,
  children,
}: {
  id: string;
  index: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section} id={id}>
      <div className={styles.sectionHeading}>
        <h2>
          {index}. {title}
        </h2>
      </div>

      <div className={styles.cards}>{children}</div>
    </section>
  );
}

export function TermDialog({
  term,
  onClose,
}: {
  term: Term;
  onClose: () => void;
}) {
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", closeOnEscape);

    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const usesSkillGrades =
    term === TERMS.grade ||
    term === TERMS.attrlevel ||
    term === TERMS.shotgrade ||
    term === TERMS.staminagrade;

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={term.title}
      >
        <div className={styles.dialogHeading}>
          <h2>
            <IconText value={term.title} />
          </h2>

          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <p>
          <IconText value={term.explanation} gradeRanges={usesSkillGrades} />
        </p>

        {term.lookup && (
          <a
            href={`#lookup-${term.lookup}`}
            onClick={onClose}
            className={styles.dialogLink}
          >
            Find the lookup table on this page ↓
          </a>
        )}
      </section>
    </div>
  );
}
