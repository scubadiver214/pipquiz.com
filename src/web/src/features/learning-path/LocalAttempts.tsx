"use client";
import { useSyncExternalStore } from "react";

const subscribe = (listener:()=>void) => {
  window.addEventListener("storage",listener);
  return () => window.removeEventListener("storage",listener);
};
export default function LocalAttempts({child}:{child:string}) {
  const conflicts = useSyncExternalStore(subscribe,()=>{
    try {
      return Object.keys(localStorage).filter(k=>k.startsWith("conflict:pq-path:"+child+":"))
        .map(k=>{
          const action=JSON.parse(localStorage.getItem(k)!);
          return "After revision "+action.revision+": "+action.kind+(action.choice==null ? "" : " (choice "+(action.choice+1)+")");
        }).join("\n");
    } catch {return "";}
  },()=>"");
  return conflicts ? <details><summary>Conflicting attempts on this device</summary>
    <p>Another visit had already changed the lesson. These attempts did not change the confirmed results.</p>
    <ul>{conflicts.split("\n").map((entry,i)=><li key={i}>{entry}</li>)}</ul></details> : null;
}
