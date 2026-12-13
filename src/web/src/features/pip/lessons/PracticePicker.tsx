"use client";

import { useState } from "react";
import { examples, practiceSpec, type LessonType } from "./lessonSpec";
import Lesson from "./Lesson";
import styles from "./lesson.module.css";

export default function PracticePicker({
  reduced,
  narration,
  scout = true,
}: {
  reduced: boolean;
  narration: boolean;
  scout?: boolean;
}) {
  const [type, setType] = useState<LessonType>("addition");
  return (
    <div className={styles.picker}>
      <label>
        Practice with Pip
        <select value={type} onChange={(e) => setType(e.target.value as LessonType)}>
          {Object.entries(examples).map(([key, { name }]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Lesson spec={practiceSpec(type, scout)} reduced={reduced} narration={narration} practice />
    </div>
  );
}
