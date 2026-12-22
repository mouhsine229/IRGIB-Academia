"use client";
import {useEffect,useState,type ReactNode} from "react";

function useRemaining(deadline:string,serverNow:string){
  const initial=Math.max(0,Date.parse(deadline)-Date.parse(serverNow));
  const [remaining,setRemaining]=useState(initial);
  useEffect(()=>{
    const anchor=performance.now();
    const tick=()=>setRemaining(Math.max(0,initial-(performance.now()-anchor)));
    const timer=window.setInterval(tick,250);
    return()=>window.clearInterval(timer);
  },[initial]);
  return remaining;
}
export function Countdown({deadline,serverNow}:{deadline:string;serverNow:string}){
  const seconds=Math.ceil(useRemaining(deadline,serverNow)/1000);
  return <div className={`badge ${seconds<=300?"amber":""}`} style={{fontVariantNumeric:"tabular-nums"}}>{seconds===0?"Temps écoulé":"Temps restant"} · {String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</div>;
}
export function TimedFormGroup({deadline,serverNow,children}:{deadline:string;serverNow:string;children:ReactNode}){
  const remaining=useRemaining(deadline,serverNow);
  return <><Countdown deadline={deadline} serverNow={serverNow}/><fieldset disabled={remaining<=0} style={{border:0,padding:0,margin:0,minWidth:0}}>{children}</fieldset></>;
}
