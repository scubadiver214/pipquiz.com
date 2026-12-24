import { counters, progress } from "./tenFrame";
import type { Clock } from "./useLessonClock";

function Frame({ fill, left }: { fill: number; left: boolean }) {
  return (
    <svg
      viewBox="0 35 320 128"
      role="img"
      aria-label={
        fill === 1
          ? "Ten spaces filled. Three coins outside."
          : "Eight coins in ten spaces. Five coins outside."
      }
    >
      <rect x="10" y="59" width="200" height="80" rx="8" fill="white" stroke="#564498" strokeWidth="3" />
      <path d="M50 59v80 M90 59v80 M130 59v80 M170 59v80 M10 99h200" stroke="#7767a8" strokeWidth="2" />
      {left && (
        <path d="M222 81h86v76h-86z" stroke="#564498" fill="none" strokeWidth="2" strokeDasharray="5 3" />
      )}
      {counters(fill).map(({ x, y }, i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r="15" fill={i === 8 || i === 9 ? "#ff9855" : "#ffd23f"} stroke="#994e12" strokeWidth="2" />
          <circle r="11" stroke="#fff2be" strokeWidth="2" fill="none" />
          {i >= 8 && i < 10 && <path d="M-6 0H6 M0 -6V6" stroke="#6b3213" strokeWidth="3" />}
        </g>
      ))}
    </svg>
  );
}
export default function MakeTen({ clock, reduced }: { clock: Clock; reduced: boolean }) {
  const fill = progress(clock.beat, clock.t);
  if (reduced && clock.beat !== "look")
    return (
      <>
        <strong>Before</strong>
        <Frame fill={0} left={false} />
        <strong>After</strong>
        <Frame fill={1} left />
      </>
    );
  return <Frame fill={fill} left={["left", "ask", "fold"].includes(clock.beat)} />;
}
