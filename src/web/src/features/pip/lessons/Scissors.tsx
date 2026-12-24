import { ease, type Point } from "../pipRig";
import { arc, cardRadius, endpoint, pivot, scissors, type Angle } from "./angles";
import track from "./angleCue.json";
import type { Clock, Lesson } from "./useLessonClock";

export const angleLesson: Lesson = {
  track,
  start: "rise",
  next: {
    help: "imagine",
    rise: "notice",
    notice: "imagine",
    imagine: "opening",
    opening: "stretch",
    stretch: "predict",
    repeat: "same",
    nod: "same",
    same: "open",
    open: "return",
    return: "fold",
    found: "tuck",
    A: "tuck",
    B: "tuck",
  },
};
export function Rays({ angle, equal, trace }: { angle: Angle; equal?: boolean; trace?: boolean }) {
  const p = { x: 32, y: 86 };
  const length = equal ? 68 : angle.length;
  const tip = endpoint(p, length, angle.degrees);
  return (
    <svg viewBox="0 0 148 110" aria-hidden="true" fill="none" strokeLinecap="round">
      <path d={`M${tip.x} ${tip.y}L32 86h${length}`} stroke="#483286" strokeWidth="6" />
      <path
        d={arc(p, cardRadius, angle.degrees)}
        stroke="#d64d15"
        strokeWidth="4"
        data-trace={trace || undefined}
        pathLength="1"
      />
      <circle cx="32" cy="86" r="5" fill="#30195c" />
    </svg>
  );
}

const { opening, stretch, open, imagine, return: handoff } = track.clips;
export function drawing(beat: string, t: number) {
  const before = ["imagine", "opening"].includes(beat);
  const extension = before
    ? 0
    : beat === "stretch"
      ? ease(t, stretch.markers.stretch, 1.27)
      : beat === "repeat"
        ? ease(t, 0.3, 2.52)
        : 1;
  const rotation =
    beat === "open" ? ease(t, open.markers.open, 1.69) : Number(["return", "fold"].includes(beat));
  return {
    extension,
    rotation,
    reveal: beat === "imagine" ? ease(t, imagine.markers.hinge, 1.2) : 1,
    trace: beat === "imagine" ? 0 : beat === "opening" ? ease(t, opening.markers.opening, 1.28) : 1,
    label: !before || (beat === "opening" && t >= opening.markers.angle),
    fade: beat === "return" ? ease(t, handoff.markers.fade, 1.7) : Number(beat === "fold"),
  };
}
function line(a: Point, b: Point) {
  return `M${a.x} ${a.y}L${b.x} ${b.y}`;
}

function Diagram({ extension, rotation, reveal, trace, label, fade }: ReturnType<typeof drawing>) {
  const { blades, degrees, radius } = scissors(extension, rotation);
  const mid = endpoint(pivot, radius, degrees / 2);
  const leader = { x: mid.x + 24, y: 145 };
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label={
        rotation > 0
          ? "A wider opening. The blades are the same length."
          : extension > 0
            ? "The same opening with longer blades."
            : "A small opening between two blades."
      }
      strokeLinecap="round"
      fill="none"
    >
      <g opacity={reveal}>
        {blades.map(({ direction, start, handle, tip, oldTip }, i) => (
          <g key={i}>
            <g opacity={1 - fade}>
              <path d={line(handle, start)} stroke="#463570" strokeWidth="11" />
              <g transform={`translate(${handle.x} ${handle.y}) rotate(${-direction})`}>
                <path d={`M0 0 L-19 ${i ? 11 : -11}`} stroke={i ? "#107568" : "#6336aa"} strokeWidth="12" />
                <ellipse
                  cx="-34"
                  cy={i ? 11 : -11}
                  rx="19"
                  ry="12"
                  stroke={i ? "#148478" : "#7248be"}
                  strokeWidth="10"
                />
              </g>
            </g>
            <path d={line(start, tip)} stroke="#3b3260" strokeWidth={18 - 12 * fade} />
            <path
              d={line(start, tip)}
              stroke={i ? "#c0d0ed" : "#a5b8de"}
              strokeWidth="14"
              opacity={1 - fade}
            />
            <path d={line(start, tip)} stroke="#fff" strokeWidth="2" opacity={0.78 * (1 - fade)} />
            {extension > 0 && !rotation && (
              <circle cx={oldTip.x} cy={oldTip.y} r="8" fill="#372061" opacity=".35" />
            )}
          </g>
        ))}
        <circle cx={pivot.x} cy={pivot.y} r="10" stroke="#3b3260" strokeWidth="3" fill="#ffc64d" />
        <path d="M157 121l6 -6" stroke="#583873" strokeWidth="3" />
        {trace > 0 && (
          <>
            <path d={arc(pivot, radius, degrees * trace)} stroke="white" strokeWidth="8" />
            <path d={arc(pivot, radius, degrees * trace)} stroke="#d64d15" strokeWidth="5" />
          </>
        )}
        {label && (
          <g>
            <path d={line(mid, leader)} stroke="#582e24" strokeWidth="2" />
            <text
              x={leader.x}
              y={leader.y + 14}
              fill="#281530"
              fontSize="18"
              fontWeight="bold"
              paintOrder="stroke"
              stroke="#fff"
              strokeWidth="6"
            >
              angle
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}

export default function Scissors({ clock: { beat, t }, reduced }: { clock: Clock; reduced: boolean }) {
  if (!reduced) return <Diagram {...drawing(beat, t)} />;
  if (beat === "imagine" || beat === "opening") return <Diagram {...drawing(beat, 3)} />;
  const sweep = ["open", "return", "fold"].includes(beat);
  return (
    <>
      <strong>Before</strong>
      <Diagram {...drawing(sweep ? "same" : "opening", 3)} />
      <strong>After</strong>
      <Diagram {...drawing(sweep ? "open" : "same", 3)} />
    </>
  );
}
