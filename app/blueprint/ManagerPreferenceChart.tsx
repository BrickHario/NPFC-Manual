import styles from "./blueprint.module.css";

type ChartType = "play-style" | "player-selection";

type ChartSeries = {
  name: string;
  color: string;
  calculate: (value: number) => number;
};

const COLORS = ["#4c94ff", "#59be70", "#f38b50", "#efc443"];

const CHARTS: Record<
  ChartType,
  {
    xLabel: string;
    yLabel: string;
    xMax: number;
    yMax: number;
    xStep: number;
    yStep: number;
    series: ChartSeries[];
  }
> = {
  "play-style": {
    xLabel: "Play Style",
    yLabel: "Profile weight",
    xMax: 100,
    yMax: 120,
    xStep: 10,
    yStep: 30,
    series: [0, 50, 80, 100].map((profile, index) => ({
      name: `Profile ${profile}`,
      color: COLORS[index],
      calculate: (value) => Math.max(0, 100 - 2 * Math.abs(value - profile)),
    })),
  },
  "player-selection": {
    xLabel: "Fatigue",
    yLabel: "Rating penalty",
    xMax: 1000,
    yMax: 4500,
    xStep: 200,
    yStep: 1500,
    series: [20, 50, 80, 100].map((selection, index) => ({
      name: `Selection ${selection}`,
      color: COLORS[index],
      calculate: (fatigue) => Math.floor((4 * fatigue * selection) / 100),
    })),
  },
};

export default function ManagerPreferenceChart({ type }: { type: ChartType }) {
  const chart = CHARTS[type];

  const width = 680;
  const height = 320;

  const left = 58;
  const right = 20;
  const top = 24;
  const bottom = 48;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const x = (value: number) => left + (value / chart.xMax) * plotWidth;

  const y = (value: number) =>
    top + plotHeight - (value / chart.yMax) * plotHeight;

  const xValues = Array.from(
    { length: chart.xMax / chart.xStep + 1 },
    (_, index) => index * chart.xStep,
  );

  const yValues = Array.from(
    { length: chart.yMax / chart.yStep + 1 },
    (_, index) => index * chart.yStep,
  );

  return (
    <figure className={styles.preferenceChart}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${chart.yLabel} by ${chart.xLabel}`}
        className={styles.chartSvg}
      >
        <text x={left} y={12} className={styles.chartAxisLabel}>
          {chart.yLabel}
        </text>

        {yValues.map((value) => (
          <g key={`y-${value}`}>
            <line
              x1={left}
              x2={width - right}
              y1={y(value)}
              y2={y(value)}
              className={styles.chartGridLine}
            />

            <text
              x={left - 12}
              y={y(value)}
              textAnchor="end"
              dominantBaseline="middle"
              className={styles.chartTick}
            >
              {value}
            </text>
          </g>
        ))}

        <line
          x1={left}
          x2={width - right}
          y1={y(0)}
          y2={y(0)}
          className={styles.chartAxis}
        />

        {xValues.map((value) => (
          <text
            key={`x-${value}`}
            x={x(value)}
            y={height - bottom + 20}
            textAnchor="middle"
            className={styles.chartTick}
          >
            {value}
          </text>
        ))}

        {chart.series.map((series) => (
          <g key={series.name}>
            <polyline
              points={xValues
                .map((value) => `${x(value)},${y(series.calculate(value))}`)
                .join(" ")}
              fill="none"
              stroke={series.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {xValues.map((value) => (
              <circle
                key={value}
                cx={x(value)}
                cy={y(series.calculate(value))}
                r={3.5}
                fill={series.color}
                className={styles.chartPoint}
              >
                <title>
                  {`${series.name}: ${chart.xLabel} ${value}, ${
                    chart.yLabel
                  } ${series.calculate(value)}`}
                </title>
              </circle>
            ))}
          </g>
        ))}

        <text
          x={left + plotWidth / 2}
          y={height - 5}
          textAnchor="middle"
          className={styles.chartAxisLabel}
        >
          {chart.xLabel}
        </text>
      </svg>

      <figcaption className={styles.chartLegend}>
        {chart.series.map((series) => (
          <span key={series.name}>
            <span
              className={styles.chartLegendDot}
              style={{ backgroundColor: series.color }}
            />
            {series.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
