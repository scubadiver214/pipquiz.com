import { memo, useId, type AnimationEventHandler } from "react";
import { arm, type Gesture, type Hand } from "./pipRig";
import type { PipState } from "./pipState";
import styles from "./avatar.module.css";

const colors = {
  lacquer: ["#ffb8fa", "#bb6bd8", "#903bad", "#622783", "#411d63", "#271039"],
  wood: ["#fff0cd", "#f7d4b3", "#edb573", "#cd7322"],
  lead: ["#bb63ca", "#753491", "#4d185c"],
  rubber: ["#ffd1cc", "#f8a39d", "#ef7a78", "#de4740", "#ba0403"],
  dimple: ["#740507", "#b4201b", "#ea5c56"],
  silver: ["#88879d", "#dfddef", "#bbb8d4", "#88849f", "#4d4a70"],
  lip: ["#dfddf3", "#9392a9", "#585468", "#373349"],
  frame: ["#ffde62", "#ff961b", "#ff6814", "#f73307"],
  lens: ["#afa4d7", "#826cab", "#77669c", "#44355b"],
  sleeve: ["#f4ceff", "#ce92e7", "#8f46ab"],
  glove: ["white", "#fff", "#e9eaf4", "#aaafc4"],
};
type Paint = (name: keyof typeof colors) => string;
const ink = "#281530";
const Paints = memo(function Paints({ id }: { id: string }) {
  return (
    <defs>
      {Object.entries(colors).map(([name, stops]) => {
        const vertical = ["dimple", "frame", "sleeve", "glove", "lens"].includes(name);
        return (
          <linearGradient key={name} id={id + name} x2={vertical ? ".28" : "1"} y2={vertical ? "1" : ".08"}>
            {stops.map((color, i) => (
              <stop key={i} offset={i / (stops.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        );
      })}
    </defs>
  );
});

function Cap({ paint, lag }: { paint: Paint; lag: number }) {
  return (
    <>
      <g data-part="eraser" transform={`translate(0 ${lag})`}>
        <path d="M-83 -41V-76Q-82 -107 -48 -109Q8 -115 54 -106Q84 -101 84 -74V-36Z" fill={paint("rubber")} />
        <path
          d="M-79 -57V-76Q-79 -104 -47 -106Q5 -111 46 -105"
          stroke="#ffded4"
          fill="none"
          strokeWidth="4"
        />
        {[
          [-62, -72, 10],
          [-24, -88, 10],
          [6, -68, 5],
          [30, -94, 11],
          [45, -69, 10],
          [67, -71, 4],
        ].map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} fill={paint("dimple")} stroke="#70090f" strokeWidth="1.6" />
        ))}
      </g>
      <g data-part="ferrule">
        <path d="M-86 -41Q-8 -60 86 -42V2Q0 -17 -86 2Z" fill={paint("silver")} />
        {[-44, -8].map((y) => (
          <g key={y} transform={"translate(0 " + y + ")"}>
            <path d="M-88 6Q-94 -5 -84 -7Q0 -23 85 -7Q94 -5 88 6Q0 -11 -88 6Z" fill={paint("lip")} />
            <path d="M-85 -4Q-43 -14 14 -12" fill="none" stroke="#fff" opacity=".64" />
          </g>
        ))}
        {[-83, -48, 0, 48, 83].map((cx) => (
          <ellipse key={cx} cx={cx} cy={-31 + (cx * cx) / 850} rx="5.5" ry="7" fill={paint("lip")} />
        ))}
      </g>
    </>
  );
}

function Pencil({
  paint,
  bend: b,
  lag,
  highlight,
}: {
  paint: Paint;
  bend: number;
  lag: number;
  highlight: boolean;
}) {
  // Each facet shares both edges with its neighbours as the shaft flexes.
  const top = (u: number) => [250 + 16 * b + u * (88 - 4 * b * b), 150 + 9 * b * b + u * 28 * b];
  const base = (u: number) => [250 + 83 * u, 345 - 9 * b * b - 9 * u * b + 8 * (1 - u * u)];
  const edge = (u: number) => [
    250 - 15 * b + 86 * u,
    205 + u * 13 * b,
    250 - 29 * b + 85 * u,
    275 - 4 * u * b,
  ];
  const bevel = (u: number, v: number) => [
    "Q",
    250 + 41.5 * (u + v),
    base((u + v) / 2)[1] - 20 * (v - u),
    ...base(v),
  ];
  const cuts = [-1, -0.84, -0.28, 0.32, 0.82, 1];
  const cut = cuts.slice(1).flatMap((v, i) => bevel(cuts[i], v));
  const tip = 250 + 21 * b;
  const leadEdge = (side: Hand) => {
    const [x, y] = base(side);
    return [tip + (x - tip) * 0.31, 431 + (y - 431) * 0.31];
  };
  const [x1, y1, x2, y2] = edge(1);
  return (
    <>
      <g data-part="pencil-tip">
        <path fill={paint("wood")} d={["M", ...base(-1), ...cut, "L", tip, 431, "Z"].join(" ")} />
        <path
          fill={paint("lead")}
          d={["M", ...leadEdge(-1), "Q", tip - 6 * b, 388, ...leadEdge(1), "L", tip, 431, "Z"].join(" ")}
        />
        {highlight && <path data-part="tip-highlight" d={`M${tip - 9} 406 l5 12`} stroke="#c784da" />}
      </g>
      <g data-part="pencil-body">
        <path
          fill={paint("lacquer")}
          d={[
            "M",
            ...top(-1),
            "C",
            ...edge(-1),
            ...base(-1),
            ...cut,
            "C",
            x2,
            y2,
            x1,
            y1,
            ...top(1),
            "Q",
            250 + 16 * b,
            122,
            ...top(-1),
            "Z",
          ].join(" ")}
        />
        {cuts.slice(1, -1).map((u) => {
          const d = ["M", ...top(u), "C", ...edge(u), ...base(u)].join(" ");
          return (
            <g key={u} fill="none">
              <path d={d} stroke="#ffd5ff" opacity=".32" transform="translate(-2 0)" strokeWidth="4" />
              <path d={d} stroke="#301340" />
            </g>
          );
        })}
        <path
          d={["M", ...top(-0.96), "C", ...edge(-0.96), ...base(-0.96)].join(" ")}
          stroke="#fff"
          opacity=".6"
          strokeWidth="3"
          fill="none"
        />
      </g>
      <g transform={"translate(" + (250 + 16 * b) + " " + (150 + 9 * b * b) + ") rotate(" + 18 * b + ")"}>
        <Cap paint={paint} lag={lag} />
      </g>
    </>
  );
}

const mouths = {
  rest: "M-18 2Q0 13 18 2",
  closed: "M-16 4Q0 7 16 4",
  open: "M-16 1Q0 -5 16 1C18 26 -18 26 -16 1Z",
  wide: "M-24 -1Q0 4 24 -1C17 17 -17 17 -24 -1Z",
  round: "M-10 9a10 13 0 1 0 20 0a10 13 0 1 0 -20 0",
};
export type Mouth = keyof typeof mouths | "smile";
type Expression = { mouth?: Mouth; brow?: "left" | "right" | "both" };
function Face({
  paint,
  pose,
  mouth = "smile",
  brow,
}: Expression & { paint: Paint; pose: Gesture }) {
  const { look, bend: b } = pose;
  const temples = [
    "M",
    -85 + 13 * b,
    5,
    "Q",
    -86 + 13 * b,
    -5,
    -64,
    -4,
    "H",
    64,
    "Q",
    86 + 13 * b,
    -5,
    85 + 13 * b,
    5,
    "M",
    -13,
    2,
    "Q",
    0,
    -6,
    13,
    2,
  ].join(" ");
  return (
    <g transform={"translate(" + (250 - 14 * b) + " 183) rotate(" + 16 * b + ")"}>
      <path d={temples} stroke={ink} strokeWidth="11" fill="none" />
      <path d={temples} stroke={paint("frame")} strokeWidth="7" fill="none" />
      {([-1, 1] as const).map((s) => {
        const side = s === -1 ? "left" : "right";
        return (
          <g key={s} transform={"translate(" + s * 40 + " 0)"}>
            <circle cy="3" r="35" stroke="none" fill="#240a47" opacity=".55" />
            {/* Mirror the p around the lens to form the q, keeping each rim and stem continuous. */}
            <g data-part={"glasses-" + side} transform={`scale(${-s} 1)`}>
              <path
                data-part={s === -1 ? "letter-p" : "letter-q"}
                d="M-40 -20Q-40 -30 -32 -30Q-27 -30 -25 -25A35.36 35.36 0 1 1 -24 26V62C-24 73 -40 73 -40 62Z"
                fill={paint("frame")}
              />
              <path d="M-36 4V-19Q-36 -25 -32 -25M-36 54V61" stroke="#ffed89" strokeWidth="3" fill="none" />
            </g>
            <circle r="26" fill={paint("lens")} stroke="#722440" />
            <g data-part={"eye-" + side} stroke="none" transform={"scale(1 " + (1 - 0.92 * pose.blink) + ")"}>
              <ellipse data-part={"lid-" + side} rx="19" ry="22" fill="#e5f5ff" />
              <g transform={"translate(" + (look.x - 2 * s) + " " + look.y + ")"}>
                <g data-part={"pupil-" + side}>
                  <ellipse rx="11" ry="14" fill="#283145" />
                  <circle cx="-4" cy="-6" r="4.2" fill="#fff" />
                  <circle cx="4" cy="5" r="1.8" fill="#bfeeff" />
                </g>
              </g>
            </g>
            <path
              d="M-22 8L3 -23Q-5 -25 -10 -21L-24 -5Q-25 1 -22 8M-11 22L21 -16L24 -7L0 24Z"
              fill="white"
              opacity=".33"
              stroke="none"
            />
            <path
              data-part={"eyebrow-" + side}
              d={brow === side || brow === "both" ? "M-23 -30Q-11 -46 10 -36" : "M-22 -21Q-11 -34 5 -30"}
              stroke="#ffed89"
              fill="none"
              strokeWidth="3"
            />
          </g>
        );
      })}
      <g transform={"translate(0 " + (50 - 3 * b * b) + ") rotate(" + -10 * b + ")"}>
        <g data-part="mouth" data-mouth={mouth}>
          {mouth !== "smile" ? (
            <path
              d={mouths[mouth]}
              fill={mouth === "closed" || mouth === "rest" ? "none" : "#691027"}
              strokeWidth="4"
            />
          ) : (
            <>
              <path d="M-22 -4Q0 10 22 -4C18 31 -19 31 -22 -4Z" fill="#691027" />
              <path
                data-part="tongue"
                d="M-15 12Q-10 3 -2 10Q6 3 13 13Q0 27 -15 12Z"
                fill="#ff8a94"
                strokeWidth="1.4"
              />
              <path d="M-26 0Q-25 -7 -18 -7M-15 24Q-2 35 12 25" fill="none" />
            </>
          )}
        </g>
      </g>
    </g>
  );
}

function Arm({ side, pose, paint }: { side: Hand; pose: Gesture; paint: Paint }) {
  const { path, glove, thumb, reach } = arm(side, pose);
  return (
    <g data-part={side === 1 ? "right-arm" : "left-arm"}>
      <path d={path} fill="none" strokeWidth="33" />
      <path d={path} fill="none" stroke={paint("sleeve")} strokeWidth="29" />
      <path d={path} fill="none" stroke="white" opacity=".35" strokeWidth="4" transform="translate(0 -8)" />
      <g transform={glove} fill={paint("glove")}>
        <g data-part="mitten">
          <path
            data-part="index"
            d={[
              "M",
              15,
              -13,
              "Q",
              25,
              -17 - 4 * reach,
              27 + reach * 40,
              -14 - 3 * reach,
              "q",
              13,
              7,
              0,
              14,
              "L",
              19,
              -1,
              "Z",
            ].join(" ")}
          />
          <path d="M0 -15Q13 -23 27 -16Q37 -15 37 -7C46 -5 47 3 41 8Q45 16 37 19Q34 25 23 23Q10 24 0 15Z" />
          <path
            d="M37 -7Q25 -10 26 0M41 8Q27 3 28 13M37 19Q27 16 30 11"
            stroke="#565063"
            fill="none"
            strokeWidth="1.5"
          />
          <path
            data-part="thumb"
            d={[
              "M",
              4,
              -10,
              "C",
              9,
              -15,
              8 + 16 * thumb,
              -25 - 20 * thumb,
              16 + 14 * thumb,
              -22 - 19 * thumb,
              "C",
              27 + 19 * thumb,
              -20 - 13 * thumb,
              21 + 8 * thumb,
              -13 - 3 * thumb,
              19,
              -6,
              "Q",
              24,
              -3,
              23,
              3,
            ].join(" ")}
          />
          <ellipse rx="8" ry="20" />
        </g>
      </g>
    </g>
  );
}

type Props = Expression & {
  eraserLag?: number;
  pose: Gesture;
  state: PipState;
  reduced: boolean;
  onFinish?: AnimationEventHandler<SVGSVGElement>;
};
export default function PipArt({
  pose,
  state,
  reduced,
  mouth,
  brow,
  eraserLag = 0,
  onFinish,
}: Props) {
  const id = useId();
  const paint: Paint = (name) => "url(#" + id + name + ")";
  return (
    <svg
      className={styles.avatar}
      viewBox="26 0 448 448"
      aria-hidden="true"
      focusable="false"
      data-still={reduced}
      data-pip-state={state}
      onAnimationEnd={onFinish}
      stroke={ink}
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {state === "writing" && (
        <path
          className={styles.ink}
          pathLength="1"
          d="M123 434q21-16 42 0t42 0t42 0t42 0t42 0t42 0"
          fill="none"
          stroke="#7952db"
          strokeWidth="8"
        />
      )}
      <Paints id={id} />
      <g data-part="pip">
        <Arm side={-1} pose={pose} paint={paint} />
        <Arm side={1} pose={pose} paint={paint} />
        <Pencil paint={paint} bend={pose.bend} lag={eraserLag} highlight={!!mouth} />
        <Face paint={paint} pose={pose} mouth={mouth} brow={brow} />
      </g>
    </svg>
  );
}
