"use client";
export function ConfirmSubmit({message,children}:{message:string;children:React.ReactNode}){
  return <button type="submit" className="btn" onClick={event=>{if(!window.confirm(message))event.preventDefault();}}>{children}</button>;
}
