"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
import ui from "../play/activities.module.css";

function Calculation({ top, operator, bottom, result }: {
  top: string; operator: string; bottom: string; result: string;
}) {
  return <div className={ui.calculation}>
    <span>{top}</span><span><b>{operator}</b>{bottom}</span><strong>{result}</strong>
  </div>;
}

export default function MathPlay(props: GameProps) {
  return (
    <Game<Options & { count?: number; change?: number; expression: string }> {...props}>
      {(board) => {
        const { count, change, expression } = board.config;
        const [a, op, b, nextOp, c] = expression.split(" ");
        const rightFirst = nextOp && ["×", "÷"].includes(nextOp) && ["+", "−"].includes(op);
        return (
          <div className={ui.mathBoard}>
            <div className={ui.sums} aria-hidden="true">
              <Calculation top={rightFirst ? b : a} operator={rightFirst ? nextOp : op}
                bottom={rightFirst ? c : b} result={nextOp ? "□" : "?"} />
              {nextOp && <Calculation top={rightFirst ? a : "□"} operator={rightFirst ? op : nextOp}
                bottom={rightFirst ? "□" : c} result="?" />}
            </div>
            <div>
              {count !== undefined && change !== undefined && count <= 20 && count + change <= 20 && (
                <div className={ui.coins} aria-hidden="true">
                  {Array.from({ length: count }, (_, i) => <i key={i} data-crossed={change < 0 && i >= count + change} />)}
                  {change > 0 && <><b>+</b>{Array.from({ length: change }, (_, i) => <i key={i} />)}</>}
                </div>
              )}
              <Choices {...board} />
            </div>
          </div>
        );
      }}
    </Game>
  );
}
