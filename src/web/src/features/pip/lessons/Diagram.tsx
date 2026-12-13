import { useState, type ReactNode } from "react";
import { Counters, type Frame } from "./Counters";
import { clockAngles, coinValues, equalShare, practiceAnswer, practiceChoices } from "./practice";
import { shapes, words } from "./lessonSpec";
import styles from "./lesson.module.css";

function repeat(count: number, render: (index: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => render(i));
}

function Groups({
  spec: {
    type,
    operands: [a, b],
  },
  step,
}: Frame) {
  return (
    <div className={styles.groups} data-array={type === "array"}>
      {repeat(step === 0 ? 1 : a, (group) => (
        <div key={group} className={styles.group} style={{ animationDelay: group * 110 + "ms" }}>
          {repeat(b, (i) => (
            <i key={i} role="img" aria-label="dot" />
          ))}
        </div>
      ))}
      {step > 0 && <strong>{Array(a).fill(b).join(" + ")} = ?</strong>}
    </div>
  );
}

function Sharing({ spec, step, final, practice }: Frame) {
  const [a, b] = spec.operands;
  const [sizes, setSizes] = useState<number[]>(Array(b).fill(0));
  const left = a - sizes.reduce((n, size) => n + size, 0);
  const [note, setNote] = useState("");
  function give(index: number) {
    const next = equalShare(sizes, index, a);
    setNote(next === sizes ? "Choose a basket with fewer apples." : "");
    setSizes(next);
  }
  return (
    <div>
      <div className={styles.row} aria-label="Apples to share">
        {repeat(left, (i) => (
          <span key={i} role="img" aria-label="apple">
            🍎
          </span>
        ))}
      </div>
      {step > 0 && (
        <div className={styles.baskets}>
          {sizes.map((size, index) => (
            <button
              key={index}
              type="button"
              disabled={!final || left === 0}
              aria-label={
                "Basket " + (index + 1) + ", " + size + (size === 1 ? " apple." : " apples.") + " Add one."
              }
              onClick={() => give(index)}
            >
              <span className={styles.row}>
                {repeat(size, (i) => (
                  <span key={i}>🍎</span>
                ))}
              </span>
              🧺
            </button>
          ))}
        </div>
      )}
      {final && <div role="status">{left ? note : "Each basket has an equal share!"}</div>}
      {!left && practice && <Answers choices={practiceChoices(spec)} answer={practiceAnswer(spec)} />}
    </div>
  );
}

function Clock({
  spec: {
    operands: [a, b],
  },
  step,
}: Frame) {
  const { hour, minute } = clockAngles(a, b);
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      className={styles.dial}
      aria-label={
        (b ? "Short hand between " + a + " and " + ((a % 12) + 1) : "Short hand at " + a) +
        (step ? ", long hand at " + (b / 5 || 12) : "")
      }
    >
      <circle cx="60" cy="60" r="58" fill="white" stroke="#5944a8" strokeWidth="3" />
      {repeat(12, (i) => (
        <text
          key={i}
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
          x={60 + 47 * Math.sin((i * Math.PI) / 6)}
          y={64 - 47 * Math.cos((i * Math.PI) / 6)}
        >
          {i || 12}
        </text>
      ))}
      <path
        d="M60 60 V34"
        stroke="#5944a8"
        strokeWidth="7"
        strokeLinecap="round"
        transform={"rotate(" + hour + " 60 60)"}
      />
      {step > 0 && (
        <path
          d="M60 60 V22"
          stroke="#d64d15"
          strokeWidth="4"
          strokeLinecap="round"
          transform={"rotate(" + minute + " 60 60)"}
        />
      )}
      <circle cx="60" cy="60" r="3" fill="#32155e" />
    </svg>
  );
}

function Pizza({
  spec: {
    operands: [a, b],
  },
  step,
}: Frame) {
  const angle = (Math.PI * 2) / b;
  const slice =
    "M60 60 V5 A55 55 0 0 1 " + (60 + 55 * Math.sin(angle)) + " " + (60 - 55 * Math.cos(angle)) + " Z";
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={Array.from({ length: b }, (_, i) => (step && i < a ? "cheese slice" : "plain slice")).join(
        ", ",
      )}
      className={styles.dial}
    >
      {repeat(b, (i) => (
        <path
          key={i}
          d={slice}
          stroke="#924e17"
          strokeWidth="2"
          fill={step && i < a ? "#ffcc34" : "#fffef6"}
          transform={"rotate(" + (360 * i) / b + " 60 60)"}
        >
          <title>{step && i < a ? "Cheese slice" : "Plain slice"}</title>
        </path>
      ))}
    </svg>
  );
}

function shape(index: number, key: number) {
  return (
    <span key={key} className={styles.shape} role="img" aria-label={shapes[index]}>
      {["●", "■", "▲", "★"][index]}
    </span>
  );
}

function Scene(frame: Frame) {
  const { spec, step, final } = frame;
  const { type, operands } = spec;
  const [a, b] = operands;
  switch (type) {
    case "counting":
    case "addition":
    case "subtraction":
    case "blocks":
      return <Counters {...frame} />;
    case "multiplication":
    case "array":
      return <Groups {...frame} />;
    case "division":
      return <Sharing {...frame} />;
    case "numberLine":
      return <Answers choices={repeatNumbers} answer={String(a + b)} start={a} enabled={final} />;
    case "tenFrame":
      return (
        <div className={styles.frame}>
          {repeat(10, (i) => (
            <i
              key={i}
              role="img"
              aria-label={i < a && (step > 0 || i < 5) ? "filled" : "empty"}
              data-filled={i < a && (step > 0 || i < 5)}
            />
          ))}
        </div>
      );
    case "fraction":
      return <Pizza {...frame} />;
    case "placeValue":
      return (
        <div className={styles.row}>
          {repeat(Math.floor(a / 10), (i) => (
            <i key={i} className={styles.ten} role="img" aria-label="ten" />
          ))}
          {step > 0 &&
            repeat(a % 10, (i) => <i key={i} className={styles.one} role="img" aria-label="one" />)}
        </div>
      );
    case "bond":
      return (
        <div className={styles.bond}>
          <b>?</b>
          <span>{a}</span>
          <span>{step ? b : "?"}</span>
        </div>
      );
    case "missing":
      return (
        <strong className={styles.equation}>
          {a} + ? = {a + b}
        </strong>
      );
    case "pattern":
      return (
        <div className={styles.row}>
          {(step ? [a, b, a, b, a] : [a, b]).map(shape)}
          {final && "?"}
        </div>
      );
    case "shape":
      return shape(a, 0);
    case "clock":
      return <Clock {...frame} />;
    case "money":
      return (
        <div className={styles.row}>
          {operands.map((count, index) =>
            repeat(count, (i) => (
              <span key={i} className={styles.token} data-object="coin">
                {coinValues[index]}¢
              </span>
            )),
          )}
        </div>
      );
    case "memory":
      return (
        <div className={styles.row}>
          {operands.map((n, i) => (final && i === 1 ? <b key={i}>?</b> : shape(n, i)))}
        </div>
      );
    case "sequence":
      return (
        <strong className={styles.equation}>
          {a} · {a + b}
          {step > 0 && " · " + (a + 2 * b)} · ?
        </strong>
      );
    case "spelling":
      return <strong className={styles.equation}>{final ? "_ _ _" : words[a]}</strong>;
    case "letter":
      return <strong className={styles.equation}>{String.fromCharCode(65 + a)}</strong>;
  }
}

const repeatNumbers = Array.from({ length: 11 }, (_, i) => String(i));

function Answers({
  choices,
  answer,
  start,
  enabled = true,
}: {
  choices: string[];
  answer: string;
  start?: number;
  enabled?: boolean;
}) {
  const [pick, setPick] = useState("");
  const correct = pick === answer;
  return (
    <div className={styles.answers}>
      <div className={start === undefined ? styles.controls : styles.numberLine}>
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => setPick(choice)}
            aria-pressed={pick === choice}
            aria-label={String(start) === choice ? "Start at " + choice : undefined}
            disabled={!enabled || correct}
            data-start={String(start) === choice}
          >
            {choice}
          </button>
        ))}
      </div>
      <div role="status">
        {pick && (correct ? "★ You figured it out!" : "Take another look. Want to try again?")}
      </div>
    </div>
  );
}

export default function Diagram(frame: Frame) {
  const { spec, practice, final } = frame;
  return (
    <>
      <Scene {...frame} />
      {final && practice && spec.type !== "division" && spec.type !== "numberLine" && (
        <Answers choices={practiceChoices(spec)} answer={practiceAnswer(spec)} />
      )}
    </>
  );
}
