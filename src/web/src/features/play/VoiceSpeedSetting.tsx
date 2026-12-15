"use client";

import { useEffect, useState } from "react";
import Speak from "./Speak";
import { defaultSpeed, readSpeed, saveSpeed, speeds, voiceKey, type Speed } from "./voiceSpeed";
import styles from "./voiceSpeed.module.css";

export default function VoiceSpeedSetting({ playerId }: { playerId?: string }) {
  const [key, setKey] = useState<string | null>();
  const [speed, setSpeed] = useState<Speed>(defaultSpeed);
  const [temporary, setTemporary] = useState(false);

  useEffect(() => {
    let current = true;
    voiceKey(playerId).then(storageKey => {
      if (!current) return;
      setKey(storageKey);
      setSpeed(readSpeed(storageKey, playerId));
    });
    return () => { current = false; };
  }, [playerId]);

  return (
    <div className={styles.setting}>
      <div className={styles.controls}>
        <label>
          Voice speed
          <select value={speed} disabled={key === undefined} onChange={event => {
            const rate = speeds.find(value => String(value) === event.target.value);
            if (!rate || key === undefined) return;
            setSpeed(rate);
            setTemporary(!saveSpeed(key, playerId, rate));
          }}>
            {speeds.map(rate => <option key={rate} value={rate}>{rate}×{rate === defaultSpeed ? " (default)" : ""}</option>)}
          </select>
        </label>
        <Speak key={speed} parts={["Watch the flowers. Tap them in order."]} preview={speed} />
      </div>
      <small role="status">{temporary ? "Speed applies until you leave this page. Storage is unavailable." :
        "Applies to Speak across games for this player on this device."}</small>
    </div>
  );
}
