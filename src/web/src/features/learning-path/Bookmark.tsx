"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState} from "react";
import {bookmark,type PathState} from "./model";

export default function Bookmark({child,path}:{child:string;path:PathState}) {
  const router=useRouter();
  const href="/play/learning-path?visit=return";
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  if (!path.paused) return <Link className="n-action" href={href}>{bookmark(path)}</Link>;
  async function resume() {
    setBusy(true);
    try {
      const action={run:path.run,revision:path.revision,actionId:crypto.randomUUID(),kind:"resume"};
      localStorage.setItem("pq-path:"+child+":"+action.actionId,JSON.stringify(action));
      router.push(href);
    } catch {setBusy(false);setError("Could not save the resume action. Please try again.");}
  }
  return <><button className="n-action" disabled={busy} onClick={resume}>{bookmark(path)}</button><p role="status">{error}</p></>;
}
