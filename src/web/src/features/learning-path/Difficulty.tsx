"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import type {PathState} from "./model";

export default function Difficulty({child,path}:{child:string;path:PathState}) {
  const router = useRouter();
  const [message,setMessage] = useState("");
  async function adjust(kind:string) {
    try {
      const res = await fetch("/api/learning-path/"+child+"/actions",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({kind,run:path.run,revision:path.revision,actionId:crypto.randomUUID()})});
      setMessage(res.ok ? "Saved for the next lesson." : "The lesson changed. Check its latest progress and try again.");
      router.refresh();
    } catch {setMessage("Could not save. Check your connection.");}
  }
  return <details><summary>Adjust next lesson’s difficulty</summary>
    <button onClick={()=>adjust("next-easier")}>Two choices</button><button onClick={()=>adjust("next-harder")}>Three choices</button>
    <p role="status">{message}</p></details>;
}
