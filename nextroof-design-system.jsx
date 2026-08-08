import { useState, useRef } from "react";

const T = {
  navy:"#0F2942",navyMid:"#113658",teal:"#0E7490",tealLight:"#14B8A6",tealLighter:"#2DD4BF",
  success:"#10B981",successSurface:"#F0FDF4",successText:"#065F46",
  warning:"#F59E0B",warningSurface:"#FFFBEB",warningText:"#92400E",
  danger:"#EF4444",dangerSurface:"#FEF2F2",dangerText:"#991B1B",
  info:"#3B82F6",infoSurface:"#EFF6FF",infoText:"#1D4ED8",
  purple:"#8B5CF6",purpleSurface:"#F5F3FF",purpleText:"#6D28D9",
  surface:"#FFFFFF",surfaceRaised:"#FAFBFC",surfaceMuted:"#F8FAFC",
  border:"#E2E8F0",borderStrong:"#CBD5E1",
  textPrimary:"#0F172A",textSecondary:"#334155",textMuted:"#64748B",textFaint:"#94A3B8",
};
const F='"DM Sans",system-ui,-apple-system,sans-serif';
const M='"DM Mono","Cascadia Code",monospace';

/* ─── SVG Icon System ──────────────────────────────────────────── */
function Ic({n,sz=20,c="currentColor",sw=2,style:st}) {
  const base={width:sz,height:sz,display:"inline-block",flexShrink:0,...st};
  const P={
    palette:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM7 14.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm2.5-5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm2.5 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
    btn:"M2 8h20M2 16h20M7 12h10",
    input:"M2 4h20v16H2zM6 10h12M6 14h8",
    badge:"M12 2l3 6.3L22 9.3l-5 4.9 1.2 6.9L12 17.8l-6.2 3.3L7 14.1 2 9.3l7-.99z",
    card:"M2 4h20v16H2zM2 10h20",
    tbl:"M2 3h20v18H2zM2 9h20M2 15h20M9 3v18",
    chat:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
    modal:"M3 3h18v18H3zM9 12h6M12 9v6",
    nav:"M3 6h18M3 12h18M3 18h18",
    dashboard:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    mobile:"M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01",
    platform:"M2 3h20v14H2zM8 21h8M12 17v4",
    home:"M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10",
    key:"M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.77-7.77zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
    users:"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
    wrench:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
    dollar:"M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
    sign:"M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z",
    sparkle:"M12 3l2.4 6.2L21 10l-4.8 4.7 1.4 6.6-5.6-3-5.6 3 1.4-6.6L3 10l6.6-.8z",
    shield:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
    search:"M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z",
    cmd:"M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z",
    globe:"M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z",
    rocket:"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09zM12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2zM9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5",
    trending:"M23 6L13.5 15.5 8.5 10.5 1 18M17 6h6v6",
    building:"M4 2h16a2 2 0 0 1 2 2v18H2V4a2 2 0 0 1 2-2zM9 22V12h6v10M9 7h1M14 7h1M9 12h1M14 12h1",
    hammer:"M15 12l-8.37 8.37a1 1 0 1 1-3-3L12 9M18 15l4-4M21.5 11.5l-1.91-1.91A2 2 0 0 1 19 8.17V7l-2.26-2.26a6 6 0 0 0-4.2-1.75L9 2.96l.92.82A6 6 0 0 1 12 8h2a2 2 0 0 1 1.41.59L17 10",
    chart:"M18 20V10M12 20V4M6 20v-6",
    file:"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
    wallet:"M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z",
    check:"M20 6L9 17l-5-5",
    xmark:"M18 6L6 18M6 6l12 12",
    alertTri:"M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01",
    info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 8h.01M12 12v4",
    eye:"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    bell:"M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0",
    train:"M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM2 11h20M12 3v8M8 17l-2 4M16 17l2 4",
    pin:"M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    trending2:"M3 17l4-8 4 5 3-3 4 6",
    loader:"M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83",
    avatar:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
    settings:"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
    send:"M22 2L11 13M22 2L15 22l-4-9-9-4z",
    camera:"M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    plus:"M12 5v14M5 12h14",
    link:"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    copy:"M8 17.929H6c-1.105 0-2-.912-2-2.036V5.036C4 3.91 4.895 3 6 3h8c1.105 0 2 .911 2 2.036v1.866m-6 .17h8c1.105 0 2 .91 2 2.035v10.857C20 21.09 19.105 22 18 22h-8c-1.105 0-2-.911-2-2.036V9.107c0-1.124.895-2.036 2-2.036z",
    skel:"M2 5h20v3H2zM2 11h14v3H2zM2 17h17v3H2z",
    empty:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 12h8",
    zap:"M13 2L3 14h9l-1 8 10-12h-9z",
  };
  if(n==="nr_logo") return (
    <svg width={sz} height={sz} viewBox="0 0 48 48" fill="none" style={base}>
      <defs>
        <linearGradient id={`lg-bg-${sz}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#0B1F33"/><stop offset="100%" stopColor="#0C3B52"/></linearGradient>
        <linearGradient id={`lg-r-${sz}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2DD4BF"/><stop offset="100%" stopColor="#0891B2"/></linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill={`url(#lg-bg-${sz})`}/>
      <rect x="8" y="22" width="32" height="20" rx="3" fill="white" opacity="0.12"/>
      <path d="M24 8 L42 24 H6 Z" fill={`url(#lg-r-${sz})`}/>
      <rect x="19" y="32" width="10" height="10" rx="5" fill="white" opacity="0.9"/>
      <rect x="9" y="26" width="8" height="6" rx="2" fill="white" opacity="0.45"/>
      <rect x="31" y="26" width="8" height="6" rx="2" fill="white" opacity="0.45"/>
    </svg>
  );
  const d=P[n]; if(!d) return null;
  return (<svg style={base} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>);
}

/* ─── Nav ────────────────────────────────────────────────────────── */
const SECTIONS=[
  {id:"tokens",label:"Tokens",ic:"palette"},{id:"buttons",label:"Buttons",ic:"btn"},
  {id:"inputs",label:"Inputs",ic:"input"},{id:"badges",label:"Badges",ic:"badge"},
  {id:"cards",label:"Cards",ic:"card"},{id:"table",label:"Table",ic:"tbl"},
  {id:"loading",label:"Loading",ic:"skel"},{id:"modals",label:"Modals",ic:"modal"},
  {id:"navigation",label:"Navigation",ic:"nav"},{id:"dashboard",label:"Dashboard",ic:"dashboard"},
  {id:"mobile",label:"Mobile",ic:"mobile"},{id:"platform",label:"Platform",ic:"platform"},
];

/* ─── Primitives ─────────────────────────────────────────────────── */
function Swatch({name,hex,desc}){
  const [cp,setCp]=useState(false);
  return(
    <div onClick={()=>{navigator.clipboard?.writeText(hex);setCp(true);setTimeout(()=>setCp(false),1200);}} style={{cursor:"pointer",fontFamily:F}}>
      <div style={{width:"100%",height:52,borderRadius:10,background:hex,border:`1px solid ${T.border}`,marginBottom:6}}/>
      <div style={{fontSize:12,fontWeight:600,color:T.textPrimary,marginBottom:2}}>{name}</div>
      <div style={{fontSize:11,color:cp?T.teal:T.textFaint,fontFamily:M}}>{cp?"Copied!":hex}</div>
      {desc&&<div style={{fontSize:10,color:T.textMuted,marginTop:2}}>{desc}</div>}
    </div>
  );
}

function SH({title,desc}){return(
  <div style={{marginBottom:24,paddingBottom:16,borderBottom:`1px solid ${T.border}`}}>
    <h2 style={{fontSize:22,fontWeight:700,color:T.navy,letterSpacing:-.4,margin:0,fontFamily:F}}>{title}</h2>
    {desc&&<p style={{fontSize:14,color:T.textMuted,margin:"6px 0 0",fontFamily:F,lineHeight:1.5}}>{desc}</p>}
  </div>
);}

function Note({children}){return(
  <div style={{background:T.purpleSurface,border:`1px solid ${T.purple}22`,borderLeft:`3px solid ${T.purple}`,borderRadius:10,padding:"10px 14px",marginTop:16}}>
    <div style={{fontSize:10,fontWeight:700,color:T.purple,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:4,fontFamily:F}}>Design rationale</div>
    <div style={{fontSize:13,color:T.textSecondary,lineHeight:1.6,fontFamily:F}}>{children}</div>
  </div>
);}

function Btn({v="teal",s="md",loading,disabled,children,onClick,ic}){
  const [h,setH]=useState(false),[p,setP]=useState(false);
  const VS={teal:{bg:`linear-gradient(135deg,${T.teal},${T.tealLight})`,t:"#fff",sh:`0 1px 3px rgba(14,116,144,.3)`},navy:{bg:T.navy,t:"#fff",sh:`0 1px 2px rgba(15,41,66,.2)`},secondary:{bg:"#fff",t:T.textSecondary,sh:`0 1px 2px rgba(0,0,0,.05)`,b:`1.5px solid ${T.border}`},ghost:{bg:"transparent",t:T.textMuted,sh:"none"},danger:{bg:T.danger,t:"#fff",sh:"none"}};
  const SZ={sm:{h:34,px:12,fs:13,r:8},md:{h:44,px:16,fs:14,r:10},lg:{h:52,px:24,fs:16,r:14},xl:{h:56,px:32,fs:17,r:18}};
  const cv=VS[v]||VS.teal,cs=SZ[s]||SZ.md;
  return(<button onClick={onClick} disabled={disabled||loading} onMouseEnter={()=>setH(true)} onMouseLeave={()=>{setH(false);setP(false);}} onMouseDown={()=>setP(true)} onMouseUp={()=>setP(false)}
    style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,height:cs.h,paddingLeft:cs.px,paddingRight:cs.px,fontSize:cs.fs,fontWeight:600,borderRadius:cs.r,border:cv.b||"none",cursor:disabled?"not-allowed":"pointer",background:cv.bg,color:cv.t,fontFamily:F,boxShadow:h?`0 4px 12px rgba(14,116,144,.35)`:cv.sh,transform:p?"scale(.97)":h?"translateY(-0.5px)":"none",opacity:disabled?.5:1,transition:"all 150ms ease-out",minHeight:44,whiteSpace:"nowrap"}}>
    {loading?<div style={{width:14,height:14,border:`2px solid ${cv.t}`,borderTopColor:"transparent",borderRadius:"50%",animation:"spin .6s linear infinite"}}/>:<>{ic&&<Ic n={ic} sz={15} c={cv.t} sw={2}/>}{children}</>}
  </button>);
}

function Badge({color="slate",dot,caps,children}){
  const C={navy:{bg:`${T.navy}18`,t:T.navy},teal:{bg:`${T.teal}1e`,t:T.teal},green:{bg:T.successSurface,t:T.successText},amber:{bg:T.warningSurface,t:T.warningText},red:{bg:T.dangerSurface,t:T.dangerText},blue:{bg:T.infoSurface,t:T.infoText},slate:{bg:T.border,t:T.textMuted},purple:{bg:T.purpleSurface,t:T.purpleText}};
  const c=C[color]||C.slate;
  return(<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:caps?11:"0.6875rem",fontWeight:caps?700:600,padding:"3px 9px",borderRadius:99,background:c.bg,color:c.t,letterSpacing:caps?"0.08em":"0.02em",textTransform:caps?"uppercase":"none",fontFamily:F,whiteSpace:"nowrap"}}>
    {dot&&<span style={{width:5,height:5,borderRadius:"50%",background:"currentColor",display:"inline-block"}}/>}{children}
  </span>);
}

function Card({children,navy,p=20,hover,onClick}){
  const [h,setH]=useState(false);
  return(<div onClick={onClick} onMouseEnter={()=>hover&&setH(true)} onMouseLeave={()=>hover&&setH(false)}
    style={{background:navy?T.navy:"#fff",borderRadius:14,border:navy?"none":`1px solid ${h?"rgba(14,116,144,.3)":T.border}`,boxShadow:h?"0 0 0 1px rgba(14,116,144,.15),0 8px 24px rgba(14,116,144,.12)":"0 0 0 1px rgba(15,41,66,.05),0 2px 8px rgba(15,41,66,.06)",transform:hover&&h?"translateY(-1px)":"none",transition:"all 200ms ease",padding:p,color:navy?"#fff":T.textPrimary,cursor:hover?"pointer":"default"}}>
    {children}
  </div>);
}

function Input2({label,ph,error,hint,type="text",value,onChange}){
  const [foc,setFoc]=useState(false);
  return(<div style={{display:"flex",flexDirection:"column",gap:6,fontFamily:F}}>
    {label&&<label style={{fontSize:13,fontWeight:600,color:T.textSecondary,letterSpacing:"0.01em"}}>{label}</label>}
    <input type={type} placeholder={ph} value={value} onChange={e=>onChange?.(e.target.value)} onFocus={()=>setFoc(true)} onBlur={()=>setFoc(false)}
      style={{fontSize:14,fontWeight:500,padding:"11px 14px",borderRadius:10,minHeight:48,outline:"none",fontFamily:F,border:`1.5px solid ${error?T.danger:foc?T.teal:T.border}`,background:"#fff",color:T.textPrimary,boxShadow:foc?`0 0 0 3px ${error?"rgba(239,68,68,.12)":"rgba(14,116,144,.12)"}`:"0 1px 2px rgba(0,0,0,.05)",transition:"all 150ms ease-out"}}/>
    {error&&<span style={{fontSize:12,color:T.danger,display:"flex",alignItems:"center",gap:4}}><Ic n="alertTri" sz={13} c={T.danger}/> {error}</span>}
    {hint&&!error&&<span style={{fontSize:12,color:T.textMuted}}>{hint}</span>}
  </div>);
}

function Skel({w="100%",h=16,r=8,circle}){
  return(<div aria-hidden="true" style={{width:circle?h:w,height:h,borderRadius:circle?"50%":r,background:`linear-gradient(90deg,${T.border} 25%,${T.surfaceMuted} 50%,${T.border} 75%)`,backgroundSize:"400% 100%",animation:"skWave 1.5s ease-in-out infinite"}}/>);
}

function Toast({type="success",message,onDismiss}){
  const TY={success:{b:T.success,bg:T.successSurface,t:T.successText,ic:"check"},error:{b:T.danger,bg:T.dangerSurface,t:T.dangerText,ic:"xmark"},warning:{b:T.warning,bg:T.warningSurface,t:T.warningText,ic:"alertTri"},info:{b:T.info,bg:T.infoSurface,t:T.infoText,ic:"info"}};
  const ty=TY[type];
  return(<div style={{display:"flex",alignItems:"flex-start",gap:12,background:"#fff",borderRadius:14,padding:"12px 16px",boxShadow:"0 12px 32px rgba(0,0,0,.18)",borderLeft:`3px solid ${ty.b}`,minWidth:280,maxWidth:360,animation:"fadeIn 200ms ease-out",fontFamily:F}}>
    <div style={{width:24,height:24,borderRadius:"50%",background:ty.bg,color:ty.t,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic n={ty.ic} sz={13} c={ty.t}/></div>
    <span style={{flex:1,fontSize:14,color:T.textPrimary,lineHeight:1.5}}>{message}</span>
    <button onClick={onDismiss} style={{background:"none",border:"none",cursor:"pointer",padding:2}}><Ic n="xmark" sz={14} c={T.textFaint}/></button>
  </div>);
}

/* ─── Section: Tokens ─────────────────────────────────────────── */
function TokensSection(){
  return(<div>
    <SH title="Design Tokens" desc="All tokens as RGB triplets for CSS opacity modulation. Click any swatch to copy."/>
    <h3 style={{fontSize:15,fontWeight:700,color:T.navy,marginBottom:12,fontFamily:F}}>Brand Colours</h3>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(110px,1fr))",gap:14,marginBottom:28}}>
      <Swatch name="navy" hex={T.navy} desc="Primary brand"/>
      <Swatch name="navy-mid" hex={T.navyMid} desc="Hover"/>
      <Swatch name="teal" hex={T.teal} desc="Action colour"/>
      <Swatch name="teal-light" hex={T.tealLight} desc="Gradient end"/>
      <Swatch name="teal-lighter" hex={T.tealLighter} desc="On dark"/>
    </div>
    <h3 style={{fontSize:15,fontWeight:700,color:T.navy,marginBottom:12,fontFamily:F}}>Semantic Colours</h3>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(110px,1fr))",gap:14,marginBottom:28}}>
      {[["success",T.success],["warning",T.warning],["danger",T.danger],["info",T.info],["purple",T.purple]].map(([n,h])=><Swatch key={n} name={n} hex={h}/>)}
    </div>
    <h3 style={{fontSize:15,fontWeight:700,color:T.navy,marginBottom:12,fontFamily:F}}>Neutral Scale</h3>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(110px,1fr))",gap:14,marginBottom:28}}>
      {[["text-primary",T.textPrimary],["text-secondary",T.textSecondary],["text-muted",T.textMuted],["text-faint",T.textFaint],["border",T.border],["border-strong",T.borderStrong],["surface-muted",T.surfaceMuted]].map(([n,h])=><Swatch key={n} name={n} hex={h}/>)}
    </div>
    <h3 style={{fontSize:15,fontWeight:700,color:T.navy,marginBottom:16,fontFamily:F}}>Typography Scale</h3>
    <Card>
      {[{tk:"display-1",sz:"48px/800",s:"nextroof"},{tk:"h1",sz:"28px/700",s:"Property Dashboard"},{tk:"h2",sz:"22px/700",s:"Your Pipeline"},{tk:"h3",sz:"18px/600",s:"Active Tenancies"},{tk:"h4",sz:"16px/600",s:"Maintenance Requests"},{tk:"body",sz:"14px/400",s:"Tenancy agreement is ready for your signature."},{tk:"body-sm",sz:"13px/400",s:"Last updated 14 Feb 2025 at 09:41"},{tk:"label-caps",sz:"11px/700 CAPS",s:"ACTIVE TENANCIES",caps:true},{tk:"mono",sz:"13px DM Mono",s:"T-2024-0847 · £1,850.00",mn:true}].map(({tk,sz,s,caps,mn})=>(
        <div key={tk} style={{display:"flex",alignItems:"baseline",gap:16,padding:"10px 0",borderBottom:`1px solid ${T.border}`,fontFamily:F}}>
          <div style={{width:100,flexShrink:0}}><span style={{fontSize:11,fontWeight:700,color:T.purple,fontFamily:M}}>{tk}</span><div style={{fontSize:10,color:T.textFaint,marginTop:2}}>{sz}</div></div>
          <div style={{fontFamily:mn?M:F,textTransform:caps?"uppercase":"none",letterSpacing:caps?"0.08em":"normal",color:T.textPrimary,flex:1}}>{s}</div>
        </div>
      ))}
    </Card>
    <Note>CSS tokens use RGB triplets enabling <code style={{fontFamily:M}}>rgb(var(--nr-teal) / 0.12)</code> without alpha token pairs. iOS surfaces map to <code style={{fontFamily:M}}>Color(.systemBackground)</code> for automatic dark mode. Dark mode ready: all tokens in <code style={{fontFamily:M}}>:root</code>, overridable with <code style={{fontFamily:M}}>[data-theme="dark"]</code>.</Note>
  </div>);
}

/* ─── Section: Buttons ─────────────────────────────────────────── */
function ButtonsSection(){
  const [loading,setLoading]=useState(false);
  return(<div>
    <SH title="Button System" desc="5 variants × 4 sizes × 6 states. WCAG 44px minimum touch target. Loading spinner replaces label — no layout shift."/>
    {[{label:"Variants",items:[["Primary","navy"],["Teal CTA","teal"],["Secondary","secondary"],["Ghost","ghost"],["Destructive","danger"]]},{label:"Sizes (teal)",items:[["Small","teal","sm"],["Default","teal","md"],["Large","teal","lg"],["XL","teal","xl"]]}].map(({label,items})=>(
      <div key={label} style={{marginBottom:20}}>
        <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>{label}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}>{items.map(([lbl,v,s])=><Btn key={lbl} v={v} s={s||"md"}>{lbl}</Btn>)}</div>
      </div>
    ))}
    <div style={{marginBottom:20}}>
      <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>States & Icons</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}>
        <Btn v="teal" ic="home">With icon</Btn>
        <Btn v="teal" loading={loading} onClick={()=>{setLoading(true);setTimeout(()=>setLoading(false),2000);}}>{loading?"Loading…":"Click to load"}</Btn>
        <Btn v="teal" disabled>Disabled</Btn>
        <Btn v="secondary" disabled>Disabled</Btn>
        <Btn v="navy" ic="plus">New listing</Btn>
        <Btn v="danger" ic="xmark">Delete</Btn>
      </div>
    </div>
    <Note>Press: <code style={{fontFamily:M}}>scale(0.97)</code> — restrained for enterprise context. Hover: <code style={{fontFamily:M}}>translateY(-0.5px)</code>. Shadow shift from neutral to teal-tinted communicates interactivity. React Native: <code style={{fontFamily:M}}>withSpring({"{ damping:20, stiffness:300 }"})</code> — critically damped, runs UI thread 120fps via reanimated.</Note>
  </div>);
}

/* ─── Section: Inputs ──────────────────────────────────────────── */
function InputsSection(){
  const [val,setVal]=useState("");
  return(<div>
    <SH title="Input System" desc="Labels always above — never placeholder-only. Validation fires on blur. Triple-channel error: border + icon + text."/>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,marginBottom:20}}>
      <Input2 label="Email address" ph="you@agency.com" hint="We'll never share your email." value={val} onChange={setVal}/>
      <Input2 label="Monthly rent (£)" ph="1850" hint="Enter amount in GBP" type="number"/>
      <Input2 label="Property address" ph="14 Kensington Gardens" error="This address is already registered."/>
      <Input2 label="Reference number" ph="REF-2025-001" hint="Found on your tenancy agreement"/>
    </div>
    <div>
      <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Select Menu</div>
      <select style={{fontSize:14,fontWeight:500,padding:"11px 40px 11px 14px",borderRadius:10,minHeight:48,outline:"none",fontFamily:F,border:`1.5px solid ${T.border}`,background:`#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 14px center`,color:T.textPrimary,width:"100%",maxWidth:360,appearance:"none",cursor:"pointer"}}>
        <option>All tenancy types</option><option>Assured Shorthold (AST)</option><option>Periodic tenancy</option><option>Company let</option>
      </select>
    </div>
    <Note><code style={{fontFamily:M}}>font-size: 16px !important</code> on mobile inputs — prevents iOS Safari viewport zoom on focus. <code style={{fontFamily:M}}>aria-describedby</code> links error messages to their input field so screen readers announce the error when the user focuses the field, not only when they visually scan the page.</Note>
  </div>);
}

/* ─── Section: Badges ──────────────────────────────────────────── */
function BadgesSection(){
  return(<div>
    <SH title="Badge & Tag System" desc="Status communication. Colour is never the sole indicator — always paired with text. Eight semantic colour variants."/>
    {[{label:"Standard",rows:[["navy","navy"],["teal","teal"],["green","green"],["amber","amber"],["red","red"],["blue","blue"],["slate","slate"],["purple","purple"]]},{label:"With dot indicator",rows:[["Active","green",true],["Pending","amber",true],["Overdue","red",true],["In progress","blue",true]]},{label:"Caps variant (labels only)",rows:[["AI-powered","purple",false,true],["Due soon","amber",false,true],["New","blue",false,true],["Verified","green",false,true]]}].map(({label,rows})=>(
      <div key={label} style={{marginBottom:20}}>
        <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>{label}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{rows.map(([t,c,d,caps])=><Badge key={t} color={c} dot={d} caps={caps}>{t}</Badge>)}</div>
      </div>
    ))}
    <Card>
      <div style={{fontSize:11,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:12}}>IN CONTEXT — TENANCY LIST</div>
      {[{addr:"14 Kensington Gardens",st:"active",c:"green"},{addr:"27 Victoria Crescent",st:"ending soon",c:"amber"},{addr:"8 Ocean View Rise",st:"overdue",c:"red"},{addr:"52 Maple Avenue",st:"archived",c:"slate"}].map(r=>(
        <div key={r.addr} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
          <span style={{fontSize:14,color:T.textPrimary,fontFamily:F}}>{r.addr}</span>
          <Badge color={r.c}>{r.st}</Badge>
        </div>
      ))}
    </Card>
  </div>);
}

/* ─── Section: Cards ───────────────────────────────────────────── */
function CardsSection(){
  return(<div>
    <SH title="Card System" desc="4 variants. Level 1 shadow default. Hover: teal-tinted Level 2 shadow + translateY(-1px). Shadow tint shifts from navy to teal on hover — reinforces teal = interactive."/>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
      {[{lbl:"Standard",child:<>
        <div style={{fontSize:14,fontWeight:600,color:T.textPrimary,fontFamily:F,marginBottom:4}}>Active Tenancy</div>
        <div style={{fontSize:12,color:T.textMuted,fontFamily:F}}>14 Kensington Gardens, London</div>
        <div style={{fontSize:24,fontWeight:800,color:T.navy,fontFamily:F,margin:"10px 0 4px",letterSpacing:-.4}}>£1,850<span style={{fontSize:13,fontWeight:500,color:T.textMuted}}>/mo</span></div>
        <Badge color="green" dot>Active</Badge>
      </>},{lbl:"Hoverable (try it)",hover:true,child:<>
        <div style={{fontSize:14,fontWeight:600,color:T.textPrimary,fontFamily:F,marginBottom:4}}>CRM Lead</div>
        <div style={{fontSize:12,color:T.textMuted,fontFamily:F}}>James Whitfield — Hot lead</div>
        <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}><Badge color="red">Score: 87</Badge><Badge color="amber" dot>Viewing requested</Badge></div>
      </>},{lbl:"Navy surface",navy:true,child:<>
        <div style={{fontSize:10,fontWeight:700,color:T.tealLighter,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8,fontFamily:F}}>Kiki AI Insight</div>
        <div style={{fontSize:13,color:"rgba(255,255,255,.7)",fontFamily:F,lineHeight:1.6,marginBottom:12}}>3 leads showing arrears risk. Action before month end.</div>
        <Btn v="teal" s="sm" ic="sparkle">View analysis</Btn>
      </>},{lbl:"Stat card",child:<>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div><div style={{fontSize:28,fontWeight:800,color:T.teal,fontFamily:M,letterSpacing:-1,lineHeight:1}}>£12,450</div><div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginTop:4}}>Commission MTD</div></div>
          <div style={{width:40,height:40,borderRadius:12,background:T.successSurface,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n="trending2" sz={20} c={T.success}/></div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:4,marginTop:8}}><Ic n="trending" sz={12} c={T.success}/><span style={{fontSize:12,fontWeight:700,color:T.success,fontFamily:F}}>↑ 18.3% vs last month</span></div>
      </>}].map(({lbl,child,navy,hover})=>(
        <div key={lbl}>
          <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>{lbl}</div>
          <Card navy={navy} hover={hover}>{child}</Card>
        </div>
      ))}
    </div>
  </div>);
}

/* ─── Section: Table ───────────────────────────────────────────── */
function TableSection(){
  const DATA=[{id:"1",addr:"14 Kensington Gardens",city:"London",rent:"£1,850",st:"active",c:"green"},{id:"2",addr:"27 Victoria Crescent",city:"Manchester",rent:"£1,200",st:"ending",c:"amber"},{id:"3",addr:"8 Ocean View Rise",city:"Brighton",rent:"£950",st:"overdue",c:"red"},{id:"4",addr:"52 Maple Avenue",city:"Bristol",rent:"£1,100",st:"active",c:"green"}];
  return(<div>
    <SH title="Data Table" desc="Sortable headers. Numeric columns: DM Mono + right-aligned + tabular-nums. Row actions appear on hover only. Skeleton rows at exact dimensions."/>
    <div style={{overflow:"hidden",borderRadius:14,border:`1px solid ${T.border}`,background:"#fff",marginBottom:16}}>
      <table style={{width:"100%",borderCollapse:"collapse",fontSize:14,fontFamily:F}}>
        <thead><tr>
          {["Property","Tenant","Monthly Rent","Status",""].map((h,i)=>(
            <th key={h} scope="col" style={{padding:"10px 16px",textAlign:i===2?"right":i===3?"center":"left",fontSize:10,fontWeight:700,letterSpacing:"0.06em",textTransform:"uppercase",color:T.textMuted,background:T.surfaceRaised,borderBottom:`1px solid ${T.border}`,whiteSpace:"nowrap"}}>
              {i===2?<span style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:4}}>{h}<Ic n="chart" sz={11} c={T.teal}/></span>:h}
            </th>
          ))}
        </tr></thead>
        <tbody>
          {DATA.map((row,ri)=>{
            const [hov,setHov]=useState(false);
            return(<tr key={row.id} onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} style={{background:hov?T.surfaceMuted:"#fff",transition:"background 100ms",cursor:"pointer"}}>
              <td style={{padding:"14px 16px",borderBottom:ri<DATA.length-1?`1px solid rgba(226,232,240,.6)`:"none"}}><div style={{fontWeight:600,color:T.textPrimary}}>{row.addr}</div><div style={{fontSize:12,color:T.textMuted}}>{row.city}</div></td>
              <td style={{padding:"14px 16px",borderBottom:ri<DATA.length-1?`1px solid rgba(226,232,240,.6)`:"none",color:T.textSecondary}}>J. Whitfield</td>
              <td style={{padding:"14px 16px",borderBottom:ri<DATA.length-1?`1px solid rgba(226,232,240,.6)`:"none",textAlign:"right",fontFamily:M,fontWeight:600,color:T.textPrimary,fontVariantNumeric:"tabular-nums"}}>{row.rent}/mo</td>
              <td style={{padding:"14px 16px",borderBottom:ri<DATA.length-1?`1px solid rgba(226,232,240,.6)`:"none",textAlign:"center"}}><Badge color={row.c}>{row.st}</Badge></td>
              <td style={{padding:"14px 16px",borderBottom:ri<DATA.length-1?`1px solid rgba(226,232,240,.6)`:"none",textAlign:"right",opacity:hov?1:0,transition:"opacity 150ms"}}>
                <Btn v="ghost" s="sm" ic="eye">View</Btn>
              </td>
            </tr>);
          })}
        </tbody>
      </table>
    </div>
    <Note><code style={{fontFamily:M}}>aria-sort</code> on <code style={{fontFamily:M}}>&lt;th&gt;</code> — WCAG 4.1.2 requires state on the semantic element, not the sort button within it. Financial data: <code style={{fontFamily:M}}>DM Mono</code> + <code style={{fontFamily:M}}>font-variant-numeric: tabular-nums</code>. Row actions hidden by default, revealed on hover — eliminates visual noise in dense tables.</Note>
  </div>);
}

/* ─── Section: Loading ─────────────────────────────────────────── */
function LoadingSection(){
  return(<div>
    <SH title="Loading States" desc="Three tiers: skeleton → inline spinner → page progress bar. Full-page blocking spinners are forbidden."/>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20}}>
      <div>
        <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Property Card Skeleton</div>
        <Card><Skel h={160} r={10} w="100%"/><div style={{padding:"14px 0 0",display:"flex",flexDirection:"column",gap:8}}><Skel h={22} w="45%"/><Skel h={16} w="75%"/><Skel h={14} w="55%"/><div style={{display:"flex",gap:12,marginTop:4}}><Skel h={14} w={60}/><Skel h={14} w={60}/></div></div></Card>
      </div>
      <div>
        <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Stat Card Skeletons</div>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>{[1,2,3].map(i=><Card key={i} p={14}><div style={{display:"flex",justifyContent:"space-between"}}><div style={{flex:1,display:"flex",flexDirection:"column",gap:8}}><Skel h={28} w="50%"/><Skel h={14} w="70%"/></div><Skel h={36} w={36} circle/></div></Card>)}</div>
      </div>
    </div>
    <div>
      <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Table Row Skeletons</div>
      <div style={{overflow:"hidden",borderRadius:14,border:`1px solid ${T.border}`,background:"#fff"}}>
        <table style={{width:"100%",borderCollapse:"collapse"}}><tbody>{[1,2,3,4].map(i=><tr key={i}>{[1,2,3,4,5].map((j,ji)=><td key={j} style={{padding:"14px 16px",borderBottom:`1px solid rgba(226,232,240,.6)`}} aria-hidden="true"><Skel h={14} w={ji===0?"70%":ji===2?"60px":"55%"}/></td>)}</tr>)}</tbody></table>
      </div>
    </div>
    <Note>Wave animation over pulse — wave communicates "content incoming", pulse communicates "maybe empty". Skeleton dimensions mirror real content exactly — eliminates CLS when data loads. All skeletons are <code style={{fontFamily:M}}>aria-hidden="true"</code>; loading state communicated via <code style={{fontFamily:M}}>aria-busy="true"</code> on the parent container.</Note>
  </div>);
}

/* ─── Section: Modals ──────────────────────────────────────────── */
function ModalsSection(){
  const [open,setOpen]=useState(false);
  const [toasts,setToasts]=useState([]);
  const tid=useRef(0);
  const addT=(type)=>{const msgs={success:"Tenancy agreement signed.",error:"Payment failed — please retry.",warning:"Rent due in 3 days.",info:"New lead assigned."};const id=++tid.current;setToasts(p=>[...p,{id,type,msg:msgs[type]}]);setTimeout(()=>setToasts(p=>p.filter(t=>t.id!==id)),4000);};
  return(<div>
    <SH title="Modals & Toasts" desc="Modals portal to document.body. Bottom sheets on mobile. Focus trap active. Toasts: 4s success, 8s error with progress bar."/>
    <div style={{marginBottom:24}}>
      <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Toast specimens</div>
      <div style={{display:"flex",flexDirection:"column",gap:10}}>{[["success","Tenancy agreement signed successfully."],["error","Payment failed — please try again."],["warning","Rent payment due in 3 days."],["info","New lead assigned to your pipeline."]].map(([t,m])=><Toast key={t} type={t} message={m} onDismiss={()=>{}}/>)}</div>
    </div>
    <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>{["success","error","warning","info"].map(t=><Btn key={t} v="secondary" s="sm" onClick={()=>addT(t)}>Trigger {t}</Btn>)}</div>
    <Btn v="teal" onClick={()=>setOpen(true)} ic="modal">Open modal</Btn>
    {open&&(<div style={{position:"fixed",inset:0,zIndex:50,background:"rgba(0,0,0,.5)",backdropFilter:"blur(4px)",display:"flex",alignItems:"flex-end",justifyContent:"center",animation:"fadeIn 200ms ease"}} onClick={()=>setOpen(false)}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:"24px 24px 0 0",width:"100%",maxWidth:520,boxShadow:"0 20px 60px rgba(0,0,0,.15)",animation:"modalUp 300ms cubic-bezier(.34,1.56,.64,1)"}}>
        <div style={{width:36,height:4,background:T.borderStrong,borderRadius:99,margin:"12px auto"}}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 20px 16px",fontFamily:F}}>
          <h3 style={{fontSize:18,fontWeight:700,color:T.navy,margin:0}}>Confirm maintenance approval</h3>
          <button onClick={()=>setOpen(false)} style={{background:"none",border:"none",cursor:"pointer",padding:4}}><Ic n="xmark" sz={20} c={T.textMuted}/></button>
        </div>
        <div style={{padding:"0 20px 24px",fontFamily:F}}>
          <p style={{fontSize:14,color:T.textSecondary,lineHeight:1.6,marginBottom:16}}>You are about to approve a maintenance request for <strong>14 Kensington Gardens</strong>. The quoted amount of <strong style={{fontFamily:M}}>£340</strong> will be authorised from escrow.</p>
          <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
            <Btn v="secondary" onClick={()=>setOpen(false)}>Cancel</Btn>
            <Btn v="teal" onClick={()=>setOpen(false)}>Approve £340</Btn>
          </div>
        </div>
      </div>
    </div>)}
    <div style={{position:"fixed",top:16,right:16,zIndex:999,display:"flex",flexDirection:"column",gap:8}}>{toasts.map(t=><Toast key={t.id} type={t.type} message={t.msg} onDismiss={()=>setToasts(p=>p.filter(x=>x.id!==t.id))}/>)}</div>
    <Note>Modal uses <code style={{fontFamily:M}}>createPortal</code> to <code style={{fontFamily:M}}>document.body</code> — escapes stacking context in deep component trees. Mobile: bottom sheets with drag handle. Focus trap cycles Tab/Shift+Tab within modal. Esc always closes. <code style={{fontFamily:M}}>cubic-bezier(0.34, 1.56, 0.64, 1)</code> on entry — the only place overshoot is permitted, communicating physical mass.</Note>
  </div>);
}

/* ─── Section: Navigation ──────────────────────────────────────── */
function NavigationSection(){
  const [act,setAct]=useState("Properties");
  const NAV=[{l:"Dashboard",ic:"dashboard"},{l:"CRM",ic:"users"},{l:"Properties",ic:"home"},{l:"Tenancies",ic:"key"},{l:"Wallet",ic:"wallet"},{l:"Messages",ic:"chat"}];
  return(<div>
    <SH title="Navigation System" desc="Sidebar web, bottom tabs mobile. Items rendered per role — not hidden, not disabled, not rendered. Active: 2px teal left border + gradient wash."/>
    <div style={{display:"grid",gridTemplateColumns:"200px 1fr",gap:0,borderRadius:16,overflow:"hidden",border:`1px solid ${T.border}`,height:320,marginBottom:20}}>
      <div style={{background:T.navy,padding:"16px 8px",display:"flex",flexDirection:"column",gap:2}}>
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",marginBottom:10}}><Ic n="nr_logo" sz={28}/><span style={{fontSize:14,fontWeight:800,color:"#fff",fontFamily:F,letterSpacing:-.4}}>nextroof</span></div>
        <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,.25)",textTransform:"uppercase",letterSpacing:"0.12em",padding:"6px 10px 4px",fontFamily:F}}>WORKSPACE</div>
        {NAV.map(({l,ic})=>(
          <button key={l} onClick={()=>setAct(l)} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:8,cursor:"pointer",background:act===l?"linear-gradient(90deg,rgba(14,116,144,.2),transparent)":"transparent",color:act===l?T.tealLighter:"rgba(255,255,255,.55)",fontSize:13,fontWeight:500,border:"none",borderLeft:act===l?`2px solid ${T.teal}`:"2px solid transparent",width:"100%",textAlign:"left",transition:"all 150ms",fontFamily:F}}>
            <Ic n={ic} sz={15} c={act===l?T.tealLighter:"rgba(255,255,255,.5)"}/>
            {l}
          </button>
        ))}
      </div>
      <div style={{background:T.surfaceMuted,padding:20,display:"flex",flexDirection:"column",gap:12}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{fontFamily:F}}><div style={{fontSize:9,color:T.textFaint}}>Dashboard / {act}</div><div style={{fontSize:16,fontWeight:700,color:T.textPrimary,marginTop:2}}>{act}</div></div>
          <Btn v="teal" s="sm" ic="plus">Add listing</Btn>
        </div>
        <div style={{display:"flex",gap:8}}>{["All (24)","Published (18)","Draft (4)","Archived (2)"].map((t,i)=><div key={t} style={{padding:"6px 14px",borderRadius:8,fontSize:12,fontWeight:600,fontFamily:F,cursor:"pointer",background:i===0?"#fff":"transparent",color:i===0?T.teal:T.textMuted,borderBottom:i===0?`2px solid ${T.teal}`:"2px solid transparent"}}>{t}</div>)}</div>
        {[{addr:"14 Kensington Gardens",city:"London",rent:"£1,850",c:"green"},{addr:"27 Victoria Crescent",city:"Manchester",rent:"£1,200",c:"amber"}].map(r=>(
          <div key={r.addr} style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:"#fff",borderRadius:10,padding:"10px 14px",border:`1px solid ${T.border}`,fontFamily:F}}>
            <div><div style={{fontSize:13,fontWeight:600,color:T.textPrimary}}>{r.addr}</div><div style={{fontSize:11,color:T.textMuted}}>{r.city} · {r.rent}/mo</div></div>
            <Badge color={r.c}>{r.c==="green"?"Active":"Ending"}</Badge>
          </div>
        ))}
      </div>
    </div>
    <div>
      <div style={{fontSize:11,fontWeight:700,color:T.textMuted,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10,fontFamily:F}}>Mobile bottom navigation</div>
      <div style={{background:T.surfaceMuted,borderRadius:16,overflow:"hidden",maxWidth:390,border:`1px solid ${T.border}`}}>
        <div style={{height:180,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:13,color:T.textFaint,fontFamily:F}}>Screen content</span></div>
        <div style={{background:"rgba(255,255,255,.96)",backdropFilter:"blur(16px)",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"space-around",padding:"6px 0 10px"}}>
          {[["home","Home",false],["dashboard","Pipeline",false],["home","Properties",true],["wallet","Wallet",false],["avatar","Profile",false]].map(([ic,lbl,isAct])=>(
            <div key={lbl} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,position:"relative",cursor:"pointer"}}>
              {isAct&&<div style={{position:"absolute",top:-6,left:"50%",transform:"translateX(-50%)",width:18,height:2.5,borderRadius:99,background:T.teal}}/>}
              <Ic n={ic} sz={22} c={isAct?T.teal:T.textFaint}/>
              <span style={{fontSize:8,fontWeight:600,color:isAct?T.teal:T.textFaint,textTransform:"uppercase",letterSpacing:"0.04em",fontFamily:F}}>{lbl}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
    <Note>Active indicator: 2.5px top-border pill (teal, 18px wide, centred above icon). Not background fill — preserves icon legibility. Scales cleanly from 4–5 tabs. Sidebar active: 2px left border + gradient wash — the border reads from peripheral vision while scanning the sidebar.</Note>
  </div>);
}

/* ─── Section: Dashboard ───────────────────────────────────────── */
function DashboardSection(){
  return(<div>
    <SH title="Dashboard — Agent Role" desc="60-30-10 colour rule in practice. Kiki insight banner, stat cards with trend indicators, CRM pipeline strip, quick actions."/>
    <div style={{background:T.navy,borderRadius:"14px 14px 0 0",padding:"12px 20px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}><Ic n="nr_logo" sz={28}/><span style={{fontSize:14,fontWeight:800,color:"#fff",fontFamily:F,letterSpacing:-.4}}>nextroof</span></div>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <div style={{position:"relative",cursor:"pointer"}}><Ic n="bell" sz={20} c="rgba(255,255,255,.7)"/><div style={{position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:T.danger,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:9,fontWeight:700,color:"#fff"}}>3</span></div></div>
        <div style={{width:32,height:32,borderRadius:10,background:`linear-gradient(135deg,${T.teal},${T.navy})`,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n="avatar" sz={16} c="#fff"/></div>
      </div>
    </div>
    <div style={{background:T.surfaceMuted,borderRadius:"0 0 14px 14px",padding:20,border:`1px solid ${T.border}`,borderTop:"none"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:20,fontFamily:F}}>
        <div><div style={{fontSize:10,color:T.textFaint,marginBottom:4}}>Dashboard</div><div style={{fontSize:22,fontWeight:700,color:T.textPrimary,letterSpacing:-.4}}>Good morning, James</div></div>
        <div style={{display:"flex",gap:8}}><Btn v="secondary" s="sm" ic="settings">Filter</Btn><Btn v="teal" s="sm" ic="plus">New lead</Btn></div>
      </div>
      <div style={{background:`linear-gradient(135deg,${T.navy},${T.navyMid})`,borderRadius:14,padding:"12px 16px",marginBottom:16,display:"flex",gap:12,alignItems:"flex-start"}}>
        <Ic n="sparkle" sz={18} c={T.tealLighter}/>
        <div style={{flex:1,fontFamily:F}}>
          <div style={{fontSize:9,fontWeight:700,color:T.tealLighter,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:4}}>KIKI AI · 3 insights today</div>
          <div style={{fontSize:12,color:"rgba(255,255,255,.7)",lineHeight:1.5}}>3 leads not contacted in 48h — risk of going cold. Listing at 14 Kensington receives 40% above-average views.</div>
        </div>
        <button style={{background:"none",border:"none",color:T.tealLighter,cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:F,flexShrink:0}}>Review →</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:16}}>
        {[{v:"12",l:"Hot Leads",c:T.danger,ic:"users"},{v:"5",l:"Viewings Today",c:T.warning,ic:"key"},{v:"47",l:"Live Listings",c:T.teal,ic:"home"},{v:"£4,830",l:"Commission MTD",c:T.success,ic:"dollar"}].map(s=>(
          <Card key={s.l} p={14}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
              <div style={{fontSize:22,fontWeight:800,color:T.textPrimary,fontFamily:F,letterSpacing:-.5}}>{s.v}</div>
              <div style={{width:32,height:32,borderRadius:8,background:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n={s.ic} sz={15} c={s.c}/></div>
            </div>
            <div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginBottom:4}}>{s.l}</div>
            <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="trending" sz={11} c={s.c}/><span style={{fontSize:10,fontWeight:700,color:s.c,fontFamily:F}}>+3 this week</span></div>
          </Card>
        ))}
      </div>
      <div style={{display:"flex",gap:8}}>
        {[{ic:"home",label:"Add listing"},{ic:"users",label:"New lead"},{ic:"key",label:"Schedule viewing"},{ic:"sparkle",label:"Kiki AI"}].map(({ic,label})=>(
          <div key={label} style={{flex:1,background:"#fff",borderRadius:12,padding:"12px 10px",textAlign:"center",cursor:"pointer",border:`1px solid ${T.border}`,fontFamily:F,transition:"all 200ms"}}>
            <div style={{display:"flex",justifyContent:"center",marginBottom:6}}><Ic n={ic} sz={24} c={T.navy}/></div>
            <div style={{fontSize:11,fontWeight:600,color:T.textPrimary}}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  </div>);
}

/* ─── Section: Mobile ──────────────────────────────────────────── */
function MobileSection(){
  const Phone=({title,children})=>(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>
      <div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F}}>{title}</div>
      <div style={{width:260,borderRadius:30,overflow:"hidden",border:`8px solid ${T.navy}`,boxShadow:`0 24px 48px rgba(15,41,66,.3)`,display:"flex",flexDirection:"column",background:T.surfaceMuted,minHeight:480}}>
        <div style={{height:28,background:T.navy,display:"flex",alignItems:"flex-end",justifyContent:"center",paddingBottom:4}}><div style={{width:80,height:5,background:"rgba(255,255,255,.3)",borderRadius:99}}/></div>
        {children}
      </div>
    </div>
  );
  const BottomNav=({items})=>(
    <div style={{background:"rgba(255,255,255,.96)",backdropFilter:"blur(16px)",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"space-around",padding:"6px 0 14px"}}>
      {items.map(([ic,lbl,isAct])=>(
        <div key={lbl} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,position:"relative",cursor:"pointer"}}>
          {isAct&&<div style={{position:"absolute",top:-6,left:"50%",transform:"translateX(-50%)",width:18,height:2.5,borderRadius:99,background:T.teal}}/>}
          <Ic n={ic} sz={20} c={isAct?T.teal:T.textFaint}/>
          <span style={{fontSize:8,fontWeight:600,color:isAct?T.teal:T.textFaint,textTransform:"uppercase",letterSpacing:"0.04em",fontFamily:F}}>{lbl}</span>
        </div>
      ))}
    </div>
  );
  return(<div>
    <SH title="Mobile — iOS & Android" desc="Phone-frame previews. Safe area handling, top-border pill active indicator, frosted glass bottom nav."/>
    <div style={{display:"flex",gap:32,flexWrap:"wrap",justifyContent:"center"}}>
      <Phone title="Tenant — Rent paid">
        <div style={{display:"flex",flexDirection:"column",flex:1}}>
          <div style={{background:T.navy,padding:"28px 16px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div><div style={{fontSize:10,color:"rgba(255,255,255,.5)",fontFamily:F}}>Good morning,</div><div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:F}}>Emma</div></div>
            <Ic n="bell" sz={20} c="rgba(255,255,255,.6)"/>
          </div>
          <div style={{flex:1,background:T.surfaceMuted,padding:12}}>
            <div style={{background:T.successSurface,borderRadius:14,padding:14,border:`1.5px solid ${T.success}33`,marginBottom:10}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="check" sz={14} c={T.success}/><div style={{fontSize:9,fontWeight:700,color:T.successText,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>RENT PAID</div></div>
              <div style={{fontSize:24,fontWeight:800,color:T.successText,fontFamily:M,letterSpacing:-1,margin:"4px 0"}}>£1,850</div>
              <div style={{fontSize:10,color:T.successText,fontFamily:F}}>Paid 1 Feb 2025</div>
              <button style={{marginTop:8,width:"100%",height:34,borderRadius:10,background:"rgba(16,185,129,.15)",color:T.successText,border:`1px solid ${T.success}`,fontSize:12,fontWeight:600,fontFamily:F,cursor:"pointer"}}>View receipt</button>
            </div>
            <Card p={12}><div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="home" sz={13} c={T.textMuted}/><div style={{fontSize:11,fontWeight:600,color:T.textPrimary,fontFamily:F}}>Tenancy — Active</div></div><div style={{fontSize:10,color:T.textFaint,fontFamily:F}}>14 Kensington Gardens · Ends 31 Jan 2026</div></Card>
          </div>
          <BottomNav items={[["home","Home",true],["key","Tenancy",false],["dollar","Pay",false],["wrench","Fix",false],["file","Docs",false]]}/>
        </div>
      </Phone>
      <Phone title="Agent — Action-dense">
        <div style={{display:"flex",flexDirection:"column",flex:1}}>
          <div style={{background:T.navy,padding:"28px 14px 12px"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div><div style={{fontSize:10,color:"rgba(255,255,255,.5)",fontFamily:F}}>Good morning,</div><div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:F}}>James</div></div>
              <div style={{display:"flex",gap:10}}><Ic n="chat" sz={20} c="rgba(255,255,255,.6)"/><Ic n="bell" sz={20} c="rgba(255,255,255,.6)"/></div>
            </div>
          </div>
          <div style={{flex:1,background:T.surfaceMuted,overflowY:"auto",padding:10}}>
            <div style={{background:`linear-gradient(135deg,#1a3a5c,${T.teal})`,borderRadius:12,padding:12,marginBottom:8,display:"flex",gap:8,alignItems:"flex-start"}}>
              <Ic n="sparkle" sz={14} c={T.tealLighter}/>
              <div style={{flex:1,fontFamily:F}}><div style={{fontSize:9,fontWeight:700,color:T.tealLighter,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:3}}>KIKI AI</div><div style={{fontSize:11,color:"rgba(255,255,255,.75)",lineHeight:1.4}}>3 hot leads not contacted 48h. Call now.</div></div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
              {[{v:"12",l:"Hot Leads",c:T.danger,ic:"users"},{v:"5",l:"Viewings",c:T.warning,ic:"key"},{v:"47",l:"Listings",c:T.teal,ic:"home"},{v:"£4.8k",l:"Commission",c:T.success,ic:"dollar"}].map(s=>(
                <div key={s.l} style={{background:"#fff",borderRadius:10,padding:10,border:`1px solid ${T.border}`,borderTop:`3px solid ${s.c}`}}>
                  <div style={{fontSize:18,fontWeight:800,color:T.textPrimary,fontFamily:F,letterSpacing:-.4}}>{s.v}</div>
                  <div style={{fontSize:9,color:T.textMuted,fontFamily:F}}>{s.l}</div>
                </div>
              ))}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
              {[{ic:"home",l:"Add listing"},{ic:"users",l:"New lead"},{ic:"key",l:"Schedule"}].map(({ic,l})=>(
                <div key={l} style={{background:"#fff",borderRadius:10,padding:10,textAlign:"center",border:`1px solid ${T.border}`,cursor:"pointer"}}>
                  <div style={{display:"flex",justifyContent:"center",marginBottom:4}}><Ic n={ic} sz={20} c={T.navy}/></div>
                  <div style={{fontSize:9,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{l}</div>
                </div>
              ))}
            </div>
          </div>
          <BottomNav items={[["home","Home",true],["users","Pipeline",false],["building","Props",false],["key","Views",false],["avatar","Profile",false]]}/>
        </div>
      </Phone>
    </div>
    <Note>Bottom nav: 60dp + <code style={{fontFamily:M}}>safe-area-inset-bottom</code>. Visual height always 60dp; tappable area extends to screen edge for notched devices. Active: top-border pill (2.5px, teal, 18px wide centred above icon) — not background fill. Frosted glass: <code style={{fontFamily:M}}>backdrop-filter: blur(16px) saturate(1.8)</code>.</Note>
  </div>);
}

/* ─── Section: Platform ─────────────────────────────────────────── */
function PlatformSection(){
  return(<div>
    <SH title="Platform Implementation" desc="Token mapping for Web (CSS), iOS (SwiftUI), and Android (Jetpack Compose). Key implementation decisions with rationale."/>
    {[{p:"Web (Next.js + Tailwind)",ic:"platform",c:T.teal,items:[["Token format","RGB triplets: rgb(var(--nr-teal) / 0.12) without alpha token pairs."],["Touch targets","btn: min-height: 44px, min-width: 44px — WCAG mandatory."],["iOS zoom fix","font-size: 16px !important on inputs at mobile breakpoint."],["Focus ring","2px teal, offset 2px, 4px radius — never suppressed."],["Dark mode","All tokens in :root. [data-theme=dark] overrides. Zero component changes."],["Modal","createPortal to document.body — escapes all stacking contexts."]]},
      {p:"iOS (SwiftUI)",ic:"mobile",c:T.danger,items:[["Surfaces","Color(.systemBackground) — automatic dark mode, True Tone, Increase Contrast."],["Display font","SF Pro Rounded as DM Sans substitute — no custom font bundle overhead."],["Haptics","UIImpactFeedbackGenerator(.medium) on primary CTA only."],["Press animation","withSpring({ damping:20, stiffness:300 }) — critically damped, UI thread 120fps."],["Safe areas","useSafeAreaInsets() every screen. Bottom nav: 60pt + insets.bottom."],["Active indicator","Top-border pill 2.5pt — not background fill."]]},
      {p:"Android (Jetpack Compose)",ic:"mobile",c:T.success,items:[["Font","DM Sans bundled in res/font/ — no runtime dependency."],["Ripple","rememberRipple(color = NrColors.Teal) — brand identity within Material."],["Touch targets","48dp minimum — satisfies Android 48dp and iOS 44pt simultaneously."],["FAB","56dp × 56dp, 16dp radius, teal. 20dp from edges + WindowInsets."],["Haptics","HapticFeedbackConstants.CONFIRM on API 30+, VIRTUAL_KEY on older."],["Status bar","Transparent, content-appropriate icon tinting via WindowCompat."]]}
    ].map(({p,ic,c,items})=>(
      <div key={p} style={{marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}><Ic n={ic} sz={18} c={c}/><h3 style={{fontSize:15,fontWeight:700,color:T.navy,fontFamily:F,margin:0}}>{p}</h3></div>
        <Card>{items.map(([k,v],i)=>(
          <div key={k} style={{display:"grid",gridTemplateColumns:"180px 1fr",gap:12,padding:"10px 0",borderBottom:i<items.length-1?`1px solid ${T.border}`:"none",fontFamily:F}}>
            <div style={{fontSize:12,fontWeight:700,color:c,fontFamily:M}}>{k}</div>
            <div style={{fontSize:13,color:T.textSecondary,lineHeight:1.5}}>{v}</div>
          </div>
        ))}</Card>
      </div>
    ))}
  </div>);
}

/* ─── Root ──────────────────────────────────────────────────────── */
export default function DesignSystem(){
  const [active,setActive]=useState("tokens");
  const css=`
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap');
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes skWave{0%{background-position:200% 0}100%{background-position:-200% 0}}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes modalUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
    *{box-sizing:border-box}input,textarea{font-family:inherit}
    ::-webkit-scrollbar{width:5px;height:5px}::-webkit-scrollbar-thumb{background:${T.border};border-radius:99px}
    button:focus-visible{outline:2px solid ${T.teal};outline-offset:2px;border-radius:4px}
  `;
  const S={tokens:<TokensSection/>,buttons:<ButtonsSection/>,inputs:<InputsSection/>,badges:<BadgesSection/>,cards:<CardsSection/>,table:<TableSection/>,loading:<LoadingSection/>,modals:<ModalsSection/>,navigation:<NavigationSection/>,dashboard:<DashboardSection/>,mobile:<MobileSection/>,platform:<PlatformSection/>};
  return(<>
    <style>{css}</style>
    <div style={{display:"flex",height:"100vh",fontFamily:F,background:T.surfaceMuted,overflow:"hidden"}}>
      <div style={{width:220,background:T.navy,display:"flex",flexDirection:"column",padding:"16px 8px",flexShrink:0,overflowY:"auto"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",marginBottom:8}}><Ic n="nr_logo" sz={28}/><span style={{fontSize:14,fontWeight:800,color:"#fff",letterSpacing:-.4,fontFamily:F}}>nextroof</span></div>
        <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,.25)",textTransform:"uppercase",letterSpacing:"0.12em",padding:"8px 10px 4px",fontFamily:F}}>DESIGN SYSTEM</div>
        {SECTIONS.map(s=>(
          <button key={s.id} onClick={()=>setActive(s.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:8,cursor:"pointer",background:active===s.id?"linear-gradient(90deg,rgba(14,116,144,.2),transparent)":"transparent",color:active===s.id?T.tealLighter:"rgba(255,255,255,.55)",fontSize:13,fontWeight:500,border:"none",borderLeft:active===s.id?`2px solid ${T.teal}`:"2px solid transparent",width:"100%",textAlign:"left",transition:"all 150ms",fontFamily:F}}>
            <Ic n={s.ic} sz={15} c={active===s.id?T.tealLighter:"rgba(255,255,255,.5)"}/>
            {s.label}
          </button>
        ))}
        <div style={{marginTop:"auto",padding:"14px 10px 6px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <div style={{fontSize:10,color:"rgba(255,255,255,.25)",fontFamily:M}}>NDLS v1.0 · components</div>
          <div style={{fontSize:10,color:"rgba(255,255,255,.15)",fontFamily:F,marginTop:2}}>Part 1 of 2</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:28}}><div style={{maxWidth:900}}>{S[active]||null}</div></div>
    </div>
  </>);
}
