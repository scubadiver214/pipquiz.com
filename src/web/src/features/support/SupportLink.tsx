"use client";
import {useEffect,useState} from "react";
export default function SupportLink({ onNavigate }: { onNavigate?: () => void }){
  const [count,setCount]=useState<number|null>(null);
  useEffect(()=>{
    let active=true;
    async function update(){
      if(document.hidden)return;
      try{
        const r=await fetch("/api/support/unread-count",{cache:"no-store"});
        const data=r.ok?await r.json():null;
        if(active)setCount(data?Number(data.active)+Number(data.archive):null);
      }catch{}
    }
    update();const timer=setInterval(update,45000);
    window.addEventListener("focus",update);window.addEventListener("support-read",update);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("focus",update);window.removeEventListener("support-read",update);};
  },[]);
  return count===null?null:<a href="/contact" onClick={onNavigate}>Support{count>0?" ("+count+" unread)":""}</a>;
}
