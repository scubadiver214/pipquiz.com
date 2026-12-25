import instructions from "./instructions.json";
import Speak from "./Speak";
import styles from "./play.module.css";

export default function GameInstructions({ activity, playerId }: { activity: string; playerId?: string }) {
  const text = instructions[activity as keyof typeof instructions];
  if (!text) return null;
  return <div className={styles.instructions}>
    <p>{text}</p>
    <Speak parts={[text]} playerId={playerId} />
  </div>;
}
