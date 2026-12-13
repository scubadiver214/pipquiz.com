import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import styles from "./focus.module.css";

const pictures = {
  star: ["★", "Filled star"], "star-dim": ["☆", "Hollow star"], moon: ["🌙", "Crescent moon"],
  sun: ["☀️", "Sun"], cloud: ["☁️", "Cloud"], fish: ["🐟", "Fish"], crab: ["🦀", "Crab"],
  coral: ["🪸", "Coral"], spiral: ["🐚", "Spiral shell"], leaf: ["🍃", "Leaf"],
  flower: ["🌸", "Flower"], butterfly: ["🦋", "Butterfly"], maple: ["🍁", "Maple leaf"],
  seedling: ["🌱", "Seedling"],
} as const;
export type Picture = keyof typeof pictures;

type Props = {
  cells: Picture[]; prompt: string; preview: boolean; busy: boolean; onPick: (index: number) => void;
};

export default function PictureGrid({ cells, preview, busy, onPick, prompt }: Props) {
  const columns = Math.sqrt(cells.length);
  const [tabStop, setTabStop] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function move(event: KeyboardEvent, index: number) {
    const column = index % columns;
    let next = index;
    switch (event.key) {
      case "ArrowLeft": if (column > 0) next--; break;
      case "ArrowRight": if (column < columns - 1) next++; break;
      case "ArrowUp": if (index >= columns) next -= columns; break;
      case "ArrowDown": if (index < cells.length - columns) next += columns; break;
      default: return;
    }
    event.preventDefault();
    buttons.current[next]?.focus();
  }

  return (
    <div className={styles.board} style={{ "--columns": columns } as CSSProperties}
      role={preview ? "table" : "grid"}
      aria-description={preview ? undefined : "Use the arrow keys to move and Enter or Space to choose."}
      aria-label={preview ? "Pictures to remember" : prompt}>
      {Array.from({ length: columns }, (_, row) => (
        <div role="row" className={styles.row} key={row}>
          {cells.slice(row * columns, (row + 1) * columns).map((picture, column) => {
            const index = row * columns + column;
            const [symbol, name] = pictures[picture];
            return <div key={column} role={preview ? "cell" : "gridcell"}>
              {preview ? <span className={styles.tile}>
                <span aria-hidden="true">{symbol}</span><span className={styles.srOnly}>{name}</span>
              </span> : <button className={styles.tile} ref={el => { buttons.current[index] = el; }}
                aria-label={`${name}, row ${row + 1}, column ${column + 1}`} aria-disabled={busy}
                tabIndex={index === tabStop ? 0 : -1} data-focus-entry={index === tabStop ? true : undefined}
                onFocus={() => setTabStop(index)} onKeyDown={e => move(e, index)}
                onClick={() => { if (!busy) onPick(index); }}>
                <span aria-hidden="true">{symbol}</span>
              </button>}
            </div>;
          })}
        </div>
      ))}
    </div>
  );
}
