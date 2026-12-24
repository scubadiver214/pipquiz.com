import { ease, mix } from "../pipRig";
import type { Demonstration } from "./catalogMotion";
import type { Clock } from "./useLessonClock";

const ink = "#49347f";
const gold = "#ffd23f";
const blue = "#65c9e0";
const colors: Record<string, string> = { red: "#e05264", blue: "#63b8eb", green: "#58b982", yellow: gold };
const sides: Record<string, number> = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, octagon: 8 };

function Polygon({ name, x, y, r, rotate = 0 }: { name: string; x: number; y: number; r: number; rotate?: number }) {
  const n = sides[name] ?? 0;
  return n ? <polygon points={Array.from({ length: n }, (_, i) => {
    const a = 2 * Math.PI * i / n + rotate * Math.PI / 180;
    return [x + r * Math.sin(a), y - r * Math.cos(a)].join(",");
  }).join(" ")} fill={gold} stroke={ink} strokeWidth="2" /> :
    <circle cx={x} cy={y} r={r} fill={gold} stroke={ink} strokeWidth="2" />;
}

function Tokens({ values, mode, p }: { values: string[]; mode: Extract<Demonstration, { kind: "sequence" }>["mode"]; p: number }) {
  const row = values.slice(0, 12);
  const width = 280 / Math.max(1, row.length);
  const active = Math.min(row.length - 1, Math.floor(p * row.length));
  const known = row.filter((v) => v !== "?");
  const patternLength = known.findIndex((_, i) => i > 0 && known.every((value, j) => j < i || value === known[j % i]));
  const jump = Math.min(Math.max(0, known.length - 2), Math.floor(p * Math.max(1, known.length - 1)));
  return <g>
    {row.map((value, i) => {
      const x = 20 + width * (i + .5);
      const focus = mode === "reverse" ? row.length - 1 - active === i
        : mode === "pair" ? Math.floor(active / 2) === Math.floor(i / 2)
        : mode === "steps" ? i === jump || i === jump + 1
        : mode === "pattern" && patternLength > 0 ? i < known.length && i % patternLength === active % patternLength
        : active === i;
      return <g key={i}>
        <rect x={x - width / 2 + 2} y="55" width={width - 4} height="49" rx="6" fill={colors[value] ?? "white"} stroke={focus ? ink : "#c9bfe7"} strokeWidth={focus ? 4 : 1.5} />
        <text x={x} y="85" fontSize={Math.min(16, width / 2.4)}>{value === "left" ? "←" : value === "right" ? "→" : value}</text>
        {mode === "swap" && <text x={x} y="125" fontSize="22" opacity={focus || p === 1 ? 1 : .15}>{value === "left" ? "→" : "←"}</text>}
      </g>;
    })}
    {mode === "steps" && known.length >= 2 && <text x="160" y="138" fontSize="15">Jump: +{Number(known[jump+1])-Number(known[jump])}</text>}
    {mode === "pattern" && patternLength > 0 && <text x="160" y="138" fontSize="14">Look for a group of {patternLength}.</text>}
    {mode === "pair" && <text x="160" y="144" fontSize="13">Remember two at a time.</text>}
    {mode === "reverse" && <text x="160" y="144" fontSize="13">Start at the end.</text>}
  </g>;
}

function MathScene({ demo, p }: { demo: Extract<Demonstration, { kind: "math" }>; p: number }) {
  const { count: a, change: b, expression } = demo;
  if (a !== undefined && b !== undefined && a <= 20 && a + b <= 20) {
    const total = a + Math.max(0, b);
    const moved = b > 0 ? Math.min(b, 10 - a % 10) : 0;
    return <g>
      <text x="160" y="25" fontSize="21">{expression} = ?</text>
      {b > 0 && Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={10+i*30} y="42" width="30" height="30" rx="3" fill="white" stroke="#c9bfe7" />
      ))}
      {Array.from({ length: total }, (_, i) => {
        const extra = i >= a;
        const removed = b < 0 && i >= a + b;
        const homeX = 25 + (i % 10) * 30;
        const homeY = 57 + Math.floor(i / 10) * 32;
        const moves = extra && i < a + moved;
        const sourceX = 25 + ((i - a) % 10) * 30;
        const sourceY = 125 + Math.floor((i - a) / 10) * 30;
        const x = moves ? mix(sourceX, homeX, p) : extra ? sourceX : homeX;
        const y = moves ? mix(sourceY, homeY, p) : extra ? sourceY : homeY;
        return <g key={i} opacity={removed ? 1 - .8 * p : 1}>
          <circle cx={x} cy={y} r="11" fill={extra ? blue : gold} stroke={ink} strokeWidth="1.5" />
          {removed && <path d={`M${x-6} ${y-6}l12 12m-12 0 12 -12`} stroke={ink} strokeWidth="2" />}
        </g>;
      })}
      <text x="160" y="177" fontSize="14">{b < 0 ? "Count the coins left." : "Fill a ten. Count on."}</text>
    </g>;
  }
  if (a !== undefined && b !== undefined) {
    // Hundreds, tens and ones are visible separately. Regroup the second
    // amount without writing the live result.
    const negative = b < 0;
    const split = (n: number) => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
    const first = split(a);
    const second = split(Math.abs(b));
    return <g>
      <text x="160" y="23" fontSize="20">{expression} = ?</text>
      {["Hundreds", "Tens", "Ones"].map((label, i) => {
        const x = 60 + i * 100;
        return <g key={label}>
          <rect x={x-45} y="39" width="90" height="109" rx="9" fill={i === Math.min(2, Math.floor(p*3)) ? "#fff2b3" : "white"} stroke="#c9bfe7" />
          <text x={x} y="57" fontSize="13">{label}</text>
          <text x={x} y="86" fontSize="24">{first[i]}</text>
          <text x={x} y="115" fontSize="24">{negative ? "−" : "+"} {second[i]}</text>
          <path d={`M${x-30} 124h60`} stroke={ink} />
          <text x={x} y="141" fontSize="15">?</text>
        </g>;
      })}
      <text x="160" y="173" fontSize="13">Regroup ten ones as one ten.</text>
    </g>;
  }
  const parts = expression.split(" ");
  if (parts.length === 3 && parts[1] === "×") {
    const a = Number(parts[0]), b = Number(parts[2]);
    const half = Math.floor(b / 2);
    return <g>
      <text x="160" y="22" fontSize="20">{expression} = ?</text>
      {Array.from({ length: a }, (_, row) => Array.from({ length: b }, (_, col) => (
        <circle key={row*b+col} cx={40+col*(240/Math.max(1,b-1))} cy={40+row*(102/Math.max(1,a-1))} r="3.5" fill={col < half ? gold : blue} stroke={ink} opacity={col < half || p > .35 ? 1 : .2}/>
      )))}
      <text x="160" y="170" fontSize="16">{a} × {half} + {a} × {b-half} = ?</text>
    </g>;
  }
  if (parts.length === 3 && parts[1] === "÷") {
    const divisor = Number(parts[2]), total = Number(parts[0]);
    return <g>
      <text x="160" y="25" fontSize="20">{expression} = ?</text>
      <text x="160" y="50" fontSize="15">Share {total} equally.</text>
      {Array.from({ length: divisor }, (_, i) => {
        const x = 25+(i%6)*54, y = 75+Math.floor(i/6)*45;
        return <g key={i}><rect x={x-20} y={y-13} width="40" height="32" rx="5" fill={i < Math.ceil(p*divisor) ? gold : "white"} stroke={ink}/><text x={x} y={y+10} fontSize="17">?</text></g>;
      })}
      <text x="160" y="174" fontSize="14">{divisor} equal groups. How many in each?</text>
    </g>;
  }
  const first = parts.findIndex((part) => part === "×" || part === "÷");
  const operator = first >= 0 ? first : 1;
  return <g>
    <text x="160" y="38" fontSize="17">Look at one operation at a time.</text>
    {parts.map((part, i) => {
      const x = 20 + (i + .5) * 280 / parts.length;
      const active = i >= operator - 1 && i <= operator + 1;
      return <g key={i}>
        {active && <rect x={x - 24} y="62" width="48" height="48" rx="10" fill={gold} opacity={p} />}
        <text x={x} y="94" fontSize="20">{part}</text>
      </g>;
    })}
    <text x="160" y="136" fontSize="14">{first >= 0 ? "Multiply or divide first." : "Work with tens and ones."}</text>
    <text x="160" y="158" fontSize="14">Keep your result in mind.</text>
  </g>;
}

export default function CatalogScene({ demo, clock, reduced }: { demo: Demonstration; clock: Clock; reduced: boolean }) {
  const p = clock.beat === "practice" || clock.beat === "fold" ? 1 : reduced ? 0 : ease(clock.t, .2, Math.max(.8, (clock.clip?.duration ?? 3) - .3));
  let scene;
  switch (demo.kind) {
    case "math":
      scene = <MathScene demo={demo} p={p} />;
      break;
    case "sequence":
      scene = <Tokens values={demo.values} mode={demo.mode} p={p} />;
      break;
    case "shapes": {
      const row = demo.shapes;
      scene = <g>
        {row.map((shape, i) => {
          const single = row.length === 1;
          const columns = Math.min(5, row.length - Math.floor(i / 5) * 5);
          const x = 160 + (i % 5 - (columns - 1) / 2) * 62;
          const y = single ? 77 : 45 + Math.floor(i / 5) * 68;
          const rot = demo.mode === "rotate" ? demo.rotation * (1 - p) : 0;
          return <g key={i}>
            <Polygon name={shape} x={x} y={y} r={single ? 47 : 23} rotate={rot} />
            {demo.mode === "sides" && <text x={x} y={y + 35} fontSize="13">{i <= Math.floor(p * row.length) ? sides[shape] ?? 0 : "?"}</text>}
            {demo.mode === "repeat" && shape === row[Math.min(row.length - 1, Math.floor(p * row.length))] && <circle cx={x} cy={y} r="27" fill="none" stroke={ink} strokeDasharray="4 3" />}
          </g>;
        })}
        {demo.mode === "rotate" && <text x="160" y="145" fontSize="15">Turning keeps the same number of sides.</text>}
      </g>;
      break;
    }
    case "trace": {
      const points = [...demo.points, ...(demo.closed ? [demo.points[0]] : [])].map(([x,y]) => [60 + x * 2, 10 + y * 1.6]);
      const path = points.map(([x,y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
      scene = <g>
        <path d={path} stroke="#d4c9ef" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={path} stroke={ink} strokeWidth="4" fill="none" pathLength="1" strokeDasharray="1" strokeDashoffset={1-p} strokeLinecap="round" />
        <circle cx={points[0][0]} cy={points[0][1]} r="7" fill={gold} stroke={ink} />
      </g>;
      break;
    }
    case "maze":
      scene = <g>{Array.from({length: 9}, (_, i) => <rect key={i} x={85+i%3*50} y={15+Math.floor(i/3)*50} width="47" height="47" rx="5" fill={[1,4].includes(i) ? ink : "white"} stroke="#c9bfe7" />)}
        <text x="210" y="42" fontSize="23">★</text>
        <path d="M210 40V140H110V40" fill="none" stroke="#f2a20c" strokeWidth="5" pathLength="1" strokeDasharray="1" strokeDashoffset={1-p} />
        <text x="110" y="47" fontSize="20">⛵</text>
      </g>;
      break;
    case "focus":
      scene = <g>{Array.from({length: 9}, (_, i) => {
        const x = 95 + i%3*65, y = 35 + Math.floor(i/3)*50;
        return <g key={i}><rect x={x-25} y={y-20} width="50" height="40" rx="8" fill={Math.floor(p*9) === i ? gold : "white"} stroke="#c9bfe7" />
          <text x={x} y={y+7} fontSize="25">{i === 4 ? demo.compare && p > .5 ? "☆" : "★" : ["☀","☾","★"][i%3]}</text></g>;
      })}<text x="160" y="174" fontSize="14">Scan across, then down.</text></g>;
      break;
    case "signal":
      scene = <g>
        <circle cx="95" cy="80" r="38" fill={demo.mode === "wait" ? "#eb7080" : gold} stroke={ink} strokeWidth="3" />
        <text x="95" y="86" fontSize="19">{demo.mode === "wait" ? "Wait" : "star"}</text>
        <rect x="185" y="42" width="76" height="76" rx="14" fill={blue} stroke={ink} strokeWidth="3"/>
        <text x="223" y="86" fontSize="19">circle</text>
        {demo.mode !== "wait" && <rect x={demo.mode === "word" ? 65 : 52} y={demo.mode === "word" ? 65 : 37} width={demo.mode === "word" ? 60 : 86} height={demo.mode === "word" ? 28 : 86} rx="12" stroke={ink} fill="none" strokeDasharray="5 4" opacity={p} strokeWidth="3" />}
        <text x="160" y="154" fontSize="15">{demo.mode === "wait" ? "Hands still." : demo.mode === "word" ? "Read the word." : "Look at the shape."}</text>
      </g>;
      break;
    case "conversation":
      scene = <g>
        <circle cx="72" cy="85" r="31" fill={gold} stroke={ink} strokeWidth="2"/><circle cx="248" cy="85" r="31" fill={blue} stroke={ink} strokeWidth="2"/>
        {[72,248].map(x => <g key={x}><circle cx={x-9} cy="80" r="2.5"/><circle cx={x+9} cy="80" r="2.5"/><path d={`M${x-7} 93q7 8 14 0`} stroke={ink} fill="none" strokeWidth="2"/></g>)}
        <rect x="107" y="21" width="106" height="52" rx="12" fill="white" stroke={ink} opacity={p}/>
        <text x="160" y="43" fontSize="13" opacity={p}>{demo.story ? "What happened?" : "How might"}</text>
        <text x="160" y="60" fontSize="13" opacity={p}>{demo.story ? "Look for a clue." : "they feel?"}</text>
        <path d="M105 120H215" stroke={ink} strokeWidth="3" strokeDasharray="5 5" />
      </g>;
      break;
    case "tiles":
      scene = demo.operation === "rotate" ? <g>
        <rect x="58" y="40" width="75" height="75" rx="7" fill="white" stroke={ink} strokeWidth="2"/>
        <path d="M58 40H133V115Z" fill={gold} transform={`rotate(${90*p} 95.5 77.5)`}/>
        <rect x="185" y="40" width="75" height="75" rx="7" fill="white" stroke={ink} strokeWidth="2"/>
        <path d="M185 40H260V115Z" fill={gold} transform="rotate(90 222.5 77.5)"/>
        <text x="160" y="150" fontSize="14">Turn the corner to match.</text>
      </g> : <g>
        <text x="160" y="35" fontSize="16">A different example</text>
        {demo.operands.map((n,i) => <g key={i}><rect x={70+i*126} y="58" width="55" height="55" rx="9" fill={i ? blue : gold} stroke={ink} /><text x={97+i*126} y="92" fontSize="23">{n}</text></g>)}
        <text x="160" y="92" fontSize="27" opacity={p}>{demo.operation === "add" ? "+" : "×"}</text>
        <text x="160" y="149" fontSize="20">{demo.operands.join(demo.operation === "add" ? " + " : " × ")} = ?</text>
      </g>;
      break;
  }
  return <svg viewBox="0 0 320 185" role="img" aria-label={`Demonstration: ${demo.kind}. ${clock.clip?.text ?? "Try it yourself."}`} fill={ink} textAnchor="middle" fontFamily="inherit">{scene}</svg>;
}
