import { useLayoutEffect, useRef } from "react";
import sam from "./audio/sam.wav?inline";
import ava from "./audio/ava.wav?inline";
import intro from "./audio/intro.wav?inline";
import thanks from "./audio/thanks.wav?inline";
import styles from "./demo.module.css";

const clips = { sam, ava, intro, thanks };
function speak(audio: HTMLAudioElement) {
  audio.currentTime = 0;
  // Autoplay can be blocked. The same instructions and replay control remain available.
  void audio.play().catch(() => undefined);
}

export default function Narration({ clip }: { clip: keyof typeof clips }) {
  const ref = useRef<HTMLAudioElement>(null);
  useLayoutEffect(() => {
    const audio = ref.current!;
    speak(audio);
    return () => audio.pause();
  }, [clip]);
  return (
    <div>
      <audio ref={ref} src={clips[clip]} />
      <button className={styles.link} onClick={() => speak(ref.current!)}>Listen again</button>
    </div>
  );
}
