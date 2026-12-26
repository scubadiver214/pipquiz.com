"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./support.module.css";

const types={question:"Ask a question",ticket:"Open a support ticket",bug:"Report a bug",feature:"Suggest a feature",other:"Other"};
type Row={id:string;subject:string;reference:number;status:string;type:string;topic:string;preview:string;activity:string;resolved:string|null;cursor:string;unread:boolean};
type Message={seq:number;staff:boolean;kind:string;body:string;at:string;name:string};
type Detail={thread:Row & {version:number;seen:number;assignee:string|null;contactEmail?:string|null};history:Message[];notes?:{body:string;at:string}[];mail?:{id:string;state:string;attempts:number}[];review?:{id:string;body:string;sender:string;staffSender:boolean}[]};
const date=(s:string)=>new Date(s).toLocaleString();
async function get<T>(url:string):Promise<T>{
  const r=await fetch(url,{cache:"no-store"});
  if(!r.ok) throw new Error(r.status===404?"Conversation not found.":"Could not load support. Please try again.");
  return r.json();
}
export default function Inbox({account,email,selected,staff=false}:{account:string;email:string;selected?:string;staff?:boolean}){
  const router=useRouter();
  const api=staff?"/api/admin/support":"/api/support";
  const base=staff?"/admin/support":"/contact";
  const key="pq-support:"+account+":"+(staff?"staff":"parent");
  const [filters,setFilters]=useState({tab:"active",q:"",type:"",from:"",to:"",unread:"false"});
  const [ready,setReady]=useState(false);
  const [rows,setRows]=useState<Row[]>([]);
  const [counts,setCounts]=useState<{total:number;active:number;archive:number}|null>(null);
  const [detail,setDetail]=useState<Detail|null>(null);
  const [compose,setCompose]=useState(false),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[notice,setNotice]=useState("");
  const [body,setBody]=useState(""),[note,setNote]=useState(""),[subject,setSubject]=useState(""),[type,setType]=useState("question"),[topic,setTopic]=useState("Games");
  const [pages,setPages]=useState(1),[historyPages,setHistoryPages]=useState(1),[refresh,setRefresh]=useState(0);
  const sending=useRef(false),scrolled=useRef(false);
  const lastRequest=useRef<{signature:string;version:number;key:string}|null>(null);
  const draft=key+":"+(selected??"new");
  useEffect(()=>{
    const timer = window.setTimeout(() => {
    try{
      setPages(Math.max(1,Number(sessionStorage.getItem(key+":pages"))||1));
      const f=sessionStorage.getItem(key+":filters");if(f)setFilters(JSON.parse(f));
      const d=JSON.parse(sessionStorage.getItem(draft)??"null");
      if(d && d.until>Date.now()){setBody(d.body);setSubject(d.subject);setTopic(d.topic);setType(d.type);}
    }catch{/* Storage may be disabled. */}
    if(new URLSearchParams(location.search).get("new")==="1")setCompose(true);
    setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  },[key,draft]);
  useEffect(()=>{
    if(!ready)return;
    try{
      sessionStorage.setItem(key+":filters",JSON.stringify(filters));
      sessionStorage.setItem(draft,JSON.stringify({body,subject,type,topic,until:Date.now()+86400000}));
    }catch{}
  },[ready,key,draft,filters,body,subject,type,topic]);
  useEffect(()=>{
    const tick=()=>{if(!document.hidden)setRefresh(x=>x+1);};
    const timer=setInterval(tick,30000);window.addEventListener("focus",tick);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",tick);};
  },[]);
  useEffect(()=>{
    if(!ready)return;
    let current=true;
    async function load(){
      const query=new URLSearchParams(filters);
      if(!query.get("from"))query.delete("from");if(!query.get("to"))query.delete("to");
      let list:Row[]=[];
      for(let page=0;page<pages;page++){
        const part=await get<Row[]>(api+"/conversations?"+query);list=list.concat(part);
        if(part.length<50)break;
        query.set("before",part[49].cursor);query.set("last",part[49].id);
      }
      const badges=await get<{total:number;active:number;archive:number}>(api+"/unread-count");
      if(current){setRows(list);setCounts(badges);if(!selected && !scrolled.current){scrolled.current=true;try{const y=Number(sessionStorage.getItem(key+":scroll"));requestAnimationFrame(()=>window.scrollTo(0,y));}catch{}}}
    }
    load().catch(e=>{if(current)setError(e.message)});return ()=>{current=false;};
  },[api,ready,filters,pages,refresh,key,selected]);
  useEffect(()=>{
    if(!selected)return;
    let current=true;
    async function load(){
      const url=api+"/conversations/"+selected;
      const data=await get<Detail>(url);
      while(data.history.length%100===0 && data.history.length>0 && (data.history.length<historyPages*100 || (!scrolled.current && data.history.at(-1)!.seq<=data.thread.seen))){
        const part=await get<Detail>(url+"?after="+data.history.at(-1)!.seq);
        data.history.push(...part.history);if(part.history.length<100)break;
      }
      if(current)setDetail(data);
    }
    load().catch(e=>{if(current)setError(e.message)});return ()=>{current=false;};
  },[api,selected,historyPages,refresh]);
  useEffect(()=>{
    if(!detail || !selected)return;
    const first=detail.history.find(m=>m.seq>detail.thread.seen && m.staff!==staff && m.kind==="message");
    if(!scrolled.current){if(first)document.getElementById("msg-"+first.seq)?.scrollIntoView({block:"nearest"});scrolled.current=true;}
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).map(e=>Number((e.target as HTMLElement).dataset.seq));
      if(!visible.length || document.hidden)return;
      fetch(api+"/conversations/"+selected+"/read",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({seq:Math.max(...visible)})})
        .then(r=>{if(r.ok){window.dispatchEvent(new Event("support-read"));setRefresh(x=>x+1);}}).catch(()=>{});
      entries.filter(e=>e.isIntersecting).forEach(e=>observer.unobserve(e.target));
    });
    document.querySelectorAll("[data-seq]").forEach(el=>{if(Number((el as HTMLElement).dataset.seq)>detail.thread.seen)observer.observe(el);});
    return ()=>observer.disconnect();
  },[detail,api,selected,staff]);
  const link=useCallback((id:string)=>staff?"/admin/support?thread="+id:"/account/support/"+id,[staff]);
  async function send(action:string,extra:Record<string,unknown>={}){
    if(sending.current)return;
    sending.current=true;setBusy(true);setError("");setNotice("");
    const slot=draft+":retry";
    try{
      const data={action,version:detail?.thread.version??0,...extra};
      const signature=JSON.stringify({action,...extra});
      let retry=lastRequest.current;
      try { retry=JSON.parse(sessionStorage.getItem(slot)??"null")??retry; } catch { /* Memory still supports safe retry. */ }
      if(!retry || retry.signature!==signature)retry={signature,version:data.version,key:crypto.randomUUID()};
      lastRequest.current=retry;
      try {sessionStorage.setItem(slot,JSON.stringify(retry));}catch{}
      const r=await fetch(api+"/conversations"+(selected?"/"+selected:""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,version:retry.version,key:retry.key})});
      if(!r.ok){if(r.status===409){lastRequest.current=null;try{sessionStorage.removeItem(slot);}catch{}setRefresh(x=>x+1);}throw new Error(r.status===409?"Conversation changed. Review the latest history before trying again.":r.status===429?"Too many requests. Wait a moment and retry.":"Could not save. Your draft is still here.");}
      const result=await r.json();
      lastRequest.current=null;
      try{sessionStorage.removeItem(slot);}catch{}
      if(["create","reply","finish"].includes(action)){setBody("");try{sessionStorage.removeItem(draft);}catch{}}
      if(action==="note")setNote("");
      if(!selected){location.assign(link(result.id));return;}
      setNotice(action==="finish"||action==="resolve"?"Conversation resolved and moved to Archive":"Saved");
      setRefresh(x=>x+1);
    }catch(e){setError(e instanceof Error?e.message:"Could not save. Try again.");}
    finally{sending.current=false;setBusy(false);}
  }
  function rememberList(){try{sessionStorage.setItem(key+":scroll",String(window.scrollY));sessionStorage.setItem(key+":pages",String(pages));}catch{}}
  function filter(name:keyof typeof filters,value:string){setPages(1);setCompose(false);setFilters({...filters,[name]:value});}
  const options=Object.entries(types).map(([v,label])=><option key={v} value={v}>{label}</option>);
  const newForm=!staff && !selected && (compose || counts?.total===0);
  const t=detail?.thread;
  return <section className={styles.support}><h1>{staff?"Support queue":"Contact Support"}</h1>
    {error && <p role="alert">{error} <button onClick={()=>{setError("");setRefresh(x=>x+1);}}>Refresh</button></p>}
    {notice && <p role="status">{notice} {selected && <a href={link(selected)}>View conversation</a>}</p>}
    <div className={styles.grid}><aside className={selected?styles.desktop:""}>
    <nav aria-label="Support folders">{["active","archive"].map(tab=><button key={tab} aria-pressed={filters.tab===tab} onClick={()=>filter("tab",tab)}>{tab==="active"?"Active":"Archive"} ({counts?.[tab as "active"|"archive"]??0} unread)</button>)}
    {!staff && <button onClick={()=>selected?router.push("/contact?new=1"):setCompose(true)}>New conversation</button>}</nav>
    <label>Search subject or reference<input value={filters.q} onChange={e=>filter("q",e.target.value)}/></label>
    <label>Request type<select value={filters.type} onChange={e=>filter("type",e.target.value)}><option value="">All types</option>{options}</select></label>
    {(["from","to"] as const).map(k=><label key={k}>{k==="from"?"From date":"Through date"}<input type="date" value={filters[k]} onChange={e=>filter(k,e.target.value)}/></label>)}
    <label><input type="checkbox" checked={filters.unread==="true"} onChange={e=>filter("unread",String(e.target.checked))}/> Unread only</label>
    {rows.map(row=><a className={styles.row} key={row.id} onClick={rememberList} href={link(row.id)}><strong>{row.subject}</strong> · PQ-{row.reference}<br/>{row.type} · {row.status.replaceAll("_"," ")} {row.unread?"· Unread":""}<br/>{row.preview}<br/>{date(row.resolved??row.activity)}</a>)}
    {rows.length>=pages*50 && <button onClick={()=>setPages(p=>p+1)}>Load more conversations</button>}
    {!rows.length && counts && !newForm && <p>{filters.tab==="active" && !filters.q && !filters.type && !filters.from && !filters.to && filters.unread==="false"?"You're all caught up":"No matching conversations"} {filters.tab==="active" && <button onClick={()=>filter("tab","archive")}>View archive</button>}</p>}
    </aside><article>
    {newForm && <form onSubmit={e=>{e.preventDefault();send("create",{body,subject,type,topic});}}><h2>New conversation</h2><p>Contact email: {email}</p>
    <label>What do you need help with?<select value={type} onChange={e=>setType(e.target.value)}>{options}</select></label>
    <label>Topic<select value={topic} onChange={e=>setTopic(e.target.value)}>{["Games","Login","Learning progress","Other"].map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Subject<input required maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <label>First message<textarea required maxLength={2000} value={body} onChange={e=>setBody(e.target.value)}/></label><button disabled={busy}>Start conversation</button></form>}
    {selected && <a href={base}>Back to conversations</a>}
    {selected && !detail && !error && <p role="status">Loading conversation…</p>}
    {t && detail && <><h2>{t.subject}</h2><p>PQ-{t.reference} · {t.type} · {t.topic} · {t.status.replaceAll("_"," ")} {t.resolved && date(t.resolved)}</p>{staff && t.contactEmail && <p>Contact email: {t.contactEmail}</p>}
    {detail.history.map(m=><div key={m.seq} data-seq={m.seq} id={"msg-"+m.seq} className={styles.message}><strong>{m.staff?m.name:staff?m.name:"You"}</strong> · {date(m.at)}<p>{m.body}</p></div>)}
    {detail.history.length>0 && detail.history.at(-1)!.seq<t.version && <button onClick={()=>setHistoryPages(p=>p+1)}>Load more history</button>}
    <label>{t.resolved?"Reopen and reply":"Reply"}<textarea maxLength={2000} value={body} onChange={e=>setBody(e.target.value)}/></label>
    <button disabled={busy || !body.trim()} onClick={()=>send("reply",{body})}>{busy?"Saving…":t.resolved?"Reopen and reply":"Send reply"}</button>
    {!t.resolved && <button disabled={busy} onClick={()=>send("resolve")}>Mark resolved</button>}
    {staff && <fieldset disabled={busy}><legend>Staff controls</legend>
    {!t.resolved && <><button disabled={!body.trim()} onClick={()=>send("finish",{body})}>Send and resolve</button><button onClick={()=>send("investigate")}>Start investigation</button></>}
    <button onClick={()=>send("assign",{assignee:t.assignee===account?null:account})}>{t.assignee===account?"Release assignment":"Assign to me"}</button>
    <label>Reclassify<select value={t.type} onChange={e=>send("classify",{type:e.target.value})}>{options}</select></label>
    <h3>Internal notes</h3>{detail.notes?.map((n,i)=><p key={i}>{date(n.at)} · {n.body}</p>)}
    <label>Private note<textarea maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={!note.trim()} onClick={()=>send("note",{body:note})}>Save private note</button>
    <h3>Mailbox replies awaiting review</h3>{detail.review?.map(r=><div key={r.id}><p>{r.sender}: {r.body}</p><button onClick={()=>send("approve",{review:r.id})}>Publish as {r.staffSender?"support":"parent"} reply</button><button onClick={()=>send("dismiss",{review:r.id})}>Dismiss</button></div>)}
    <h3>Email delivery</h3>{detail.mail?.map((m,i)=><p key={i}>{m.state} · {m.attempts} attempts {["failed","unknown"].includes(m.state) && <button onClick={()=>{if(m.state!=="unknown" || window.confirm("Delivery was uncertain. Have you confirmed that the original email was not delivered?"))send("retry",{delivery:m.id});}}>Retry notification</button>}</p>)}</fieldset>}</>}
    </article></div></section>;
}
