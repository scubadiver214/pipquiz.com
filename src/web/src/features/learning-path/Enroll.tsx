"use client";
import { useState } from "react";
import { selectChild } from "../children/api";
import { leaveTo } from "../auth/leaveTo";

export default function Enroll({ id, name, enrolled, repeat, from }: { id: string; name: string; enrolled: boolean; repeat?:string; from?:string }) {
  const [goal,setGoal] = useState("look");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function handoff() {
    setBusy(true);
    try {
      if ((!enrolled || repeat) && !(await fetch("/api/learning-path/" + id + "/enroll" + (repeat ? "?repeat="+repeat+"&from="+from : "?goal="+goal), { method: "POST" })).ok)
        throw new Error();
      await selectChild(id);
      leaveTo("/play/learning-path");
    } catch {
      setError("Could not hand over the lesson. Please try again.");
      setBusy(false);
    }
  }
  return <>{!enrolled && <label>What would you like to work on together? <select value={goal} onChange={e=>setGoal(e.target.value)}><option value="look">Look carefully before choosing</option><option value="suggest">Help me choose</option></select></label>}
    <button className="n-action" disabled={busy} onClick={handoff}>
    {repeat ? (repeat==="all" ? "Repeat with fresh examples" : "Practice that step") : enrolled ? "Continue with " + name : "Start this path"}</button>{error && <p role="alert">{error}</p>}</>;
}
