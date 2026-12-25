"use client";
import {useEffect,useRef} from "react";

export default function Visit({child,run,parent=false}:{child:string;run:string;parent?:boolean}) {
  const seen = useRef("");
  useEffect(()=>{
    const url="/api/learning-path/"+child+"/visits";
    function record(kind:string) {
      void fetch(url,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:crypto.randomUUID(),run,kind})}).catch(()=>{ /* Optional observation, not a checkpoint. */ });
    }
    if (seen.current!==run) {seen.current=run;record(parent ? "review" : "open");}
    if (parent) return;
    const exit=()=>record("exit");
    window.addEventListener("pagehide",exit);
    return ()=>window.removeEventListener("pagehide",exit);
  },[child,run,parent]);
  return null;
}
