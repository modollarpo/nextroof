import { useState, useRef, useEffect } from "react";

/* ── tokens ─────────────────────────────────────────────────── */
const T={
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

/* ── SVG icon library ──────────────────────────────────────── */
const PATHS={
  home:"M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10",
  key:"M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.77-7.77zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  users:"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  wrench:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  dollar:"M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  sign:"M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z",
  sparkle:"M12 3l2.4 6.2L21 10l-4.8 4.7 1.4 6.6-5.6-3-5.6 3 1.4-6.6L3 10l6.6-.8z",
  shield:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  search:"M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z",
  cmd:"M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 6 0 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 6 0V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z",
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
  chat:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  dashboard:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  settings:"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  avatar:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  plus:"M12 5v14M5 12h14",
  zap:"M13 2L3 14h9l-1 8 10-12h-9z",
  camera:"M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  send:"M22 2L11 13M22 2L15 22l-4-9-9-4z",
  pin:"M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  train:"M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM2 11h20M12 3v8M8 17l-2 4M16 17l2 4",
  bike:"M17.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM15 6a1 1 0 0 0-1-1h-1M5.5 17.5l5-9.5M12 11h5l2 6.5",
  trash:"M3 6h18M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2",
  link:"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  star:"M12 2l3.09 8.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z",
  nav:"M3 6h18M3 12h18M3 18h18",
  receipt:"M14 2H6a2 2 0 0 0-2 2v16l4-2 4 2 4-2 4 2V4a2 2 0 0 0-2-2zM8 13h8M8 9h8M8 17h5",
  cpu:"M9 3H7a2 2 0 0 0-2 2v2m4-4h6m-6 0V1M15 3h2a2 2 0 0 1 2 2v2m-4-4V1m4 18h2a2 2 0 0 0 2-2v-2m-4 4h-6m6 0v2M9 21H7a2 2 0 0 1-2-2v-2m4 4v2M3 9v6M21 9v6M9 9h6v6H9z",
  lock:"M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4",
  refresh:"M1 4v6h6M23 20v-6h-6M20.49 9a9 9 0 0 0-17.02.76M3.51 15a9 9 0 0 0 17.02-.76",
  trendDown:"M23 18L13.5 8.5 8.5 13.5 1 6M17 18h6v-6",
  barChart:"M12 20V10M18 20V4M6 20v-4",
  arrowRight:"M5 12h14M12 5l7 7-7 7",
  circleDot:"M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  user:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  mail:"M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6",
  phone:"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.24h3a2 2 0 0 1 2 1.72c.13.96.35 1.9.65 2.82a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.22-1.22a2 2 0 0 1 2.11-.45c.92.3 1.86.52 2.82.65a2 2 0 0 1 1.72 2.02z",
  edit:"M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
  checkCircle:"M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4L12 14.01l-3-3",
  xCircle:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM15 9l-6 6M9 9l6 6",
};

function Ic({n,sz=20,c="currentColor",sw=2,spin:sp}){
  if(n==="nr_logo") return(
    <svg width={sz} height={sz} viewBox="0 0 48 48" fill="none" style={{display:"inline-block",flexShrink:0}}>
      <defs>
        <linearGradient id={`nb${sz}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#0B1F33"/><stop offset="100%" stopColor="#0C3B52"/></linearGradient>
        <linearGradient id={`nr${sz}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2DD4BF"/><stop offset="100%" stopColor="#0891B2"/></linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#nb${sz})`}/>
      <rect width="48" height="48" rx="14" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
      <path d="M24 8 L8 26 L24 26 Z" fill={`url(#nr${sz})`} opacity="0.95"/>
      <path d="M24 8 L40 26 L24 26 Z" fill="#0E7490" opacity="0.80"/>
      <line x1="24" y1="8" x2="24" y2="26" stroke="rgba(45,212,191,0.35)" strokeWidth="0.75"/>
      <rect x="10" y="26" width="28" height="14" rx="2" fill="rgba(255,255,255,0.07)"/>
      <rect x="10" y="26" width="28" height="1" fill="rgba(255,255,255,0.15)"/>
      <rect x="17" y="29" width="3" height="9" rx="1" fill="rgba(255,255,255,0.85)"/>
      <rect x="28" y="29" width="3" height="9" rx="1" fill="rgba(255,255,255,0.85)"/>
      <line x1="17" y1="29" x2="31" y2="38" stroke="rgba(255,255,255,0.85)" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx="38" cy="10" r="4.5" fill="#0B1F33"/>
      <circle cx="38" cy="10" r="3.5" fill="#2DD4BF"/>
      <circle cx="38" cy="10" r="1.5" fill="rgba(255,255,255,0.9)"/>
    </svg>
  );
  const d=PATHS[n]; if(!d) return null;
  return(
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      style={{display:"inline-block",flexShrink:0,animation:sp?"spin 1.5s linear infinite":undefined}}>
      <path d={d}/>
    </svg>
  );
}

/* ── primitives ─────────────────────────────────────────────── */
function SH({title,desc}){return(
  <div style={{marginBottom:24,paddingBottom:16,borderBottom:`1px solid ${T.border}`}}>
    <h2 style={{fontSize:22,fontWeight:700,color:T.navy,letterSpacing:-.4,margin:0,fontFamily:F}}>{title}</h2>
    {desc&&<p style={{fontSize:14,color:T.textMuted,margin:"6px 0 0",fontFamily:F,lineHeight:1.5}}>{desc}</p>}
  </div>
);}

function Btn({v="teal",s="md",children,onClick,disabled,loading,ic,full}){
  const [h,setH]=useState(false),[p,setP]=useState(false);
  const VS={teal:{bg:`linear-gradient(135deg,${T.teal},${T.tealLight})`,t:"#fff",sh:`0 1px 3px rgba(14,116,144,.3)`},navy:{bg:T.navy,t:"#fff",sh:`0 1px 2px rgba(15,41,66,.2)`},secondary:{bg:"#fff",t:T.textSecondary,sh:`0 1px 2px rgba(0,0,0,.05)`,b:`1.5px solid ${T.border}`},ghost:{bg:"transparent",t:T.textMuted,sh:"none"},danger:{bg:T.danger,t:"#fff",sh:"none"},success:{bg:T.success,t:"#fff",sh:"none"}};
  const SZ={sm:{h:34,px:12,fs:13,r:8},md:{h:44,px:16,fs:14,r:10},lg:{h:52,px:24,fs:16,r:14}};
  const cv=VS[v]||VS.teal,cs=SZ[s]||SZ.md;
  return(
    <button onClick={onClick} disabled={disabled||loading}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>{setH(false);setP(false);}}
      onMouseDown={()=>setP(true)} onMouseUp={()=>setP(false)}
      style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,
        height:cs.h,paddingLeft:cs.px,paddingRight:cs.px,fontSize:cs.fs,fontWeight:600,
        borderRadius:cs.r,border:cv.b||"none",cursor:disabled?"not-allowed":"pointer",
        background:cv.bg,color:cv.t,fontFamily:F,width:full?"100%":"auto",
        boxShadow:h?`0 4px 12px rgba(14,116,144,.35)`:cv.sh,
        transform:p?"scale(.97)":h?"translateY(-0.5px)":"none",
        opacity:disabled?.5:1,transition:"all 150ms ease-out",minHeight:44,whiteSpace:"nowrap"}}>
      {loading?<div style={{width:14,height:14,border:`2px solid ${cv.t}`,borderTopColor:"transparent",borderRadius:"50%",animation:"spin .6s linear infinite"}}/>:
        <>{ic&&<Ic n={ic} sz={15} c={cv.t}/>}{children}</>}
    </button>
  );
}

function Bdg({color="slate",dot,children}){
  const C={navy:{bg:`${T.navy}18`,t:T.navy},teal:{bg:`${T.teal}1e`,t:T.teal},green:{bg:T.successSurface,t:T.successText},amber:{bg:T.warningSurface,t:T.warningText},red:{bg:T.dangerSurface,t:T.dangerText},blue:{bg:T.infoSurface,t:T.infoText},slate:{bg:T.border,t:T.textMuted},purple:{bg:T.purpleSurface,t:T.purpleText}};
  const c=C[color]||C.slate;
  return(<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:"0.6875rem",fontWeight:600,padding:"3px 9px",borderRadius:99,background:c.bg,color:c.t,letterSpacing:"0.02em",fontFamily:F,whiteSpace:"nowrap"}}>
    {dot&&<span style={{width:5,height:5,borderRadius:"50%",background:"currentColor",display:"inline-block"}}/>}{children}
  </span>);
}

function Crd({children,navy,p=20,hover,onClick}){
  const [h,setH]=useState(false);
  return(<div onClick={onClick} onMouseEnter={()=>hover&&setH(true)} onMouseLeave={()=>hover&&setH(false)}
    style={{background:navy?T.navy:"#fff",borderRadius:14,border:navy?"none":`1px solid ${h?"rgba(14,116,144,.3)":T.border}`,
      boxShadow:h?"0 0 0 1px rgba(14,116,144,.15),0 8px 24px rgba(14,116,144,.12)":"0 0 0 1px rgba(15,41,66,.05),0 2px 8px rgba(15,41,66,.06)",
      transform:hover&&h?"translateY(-1px)":"none",transition:"all 200ms ease",padding:p,
      color:navy?"#fff":T.textPrimary,cursor:hover?"pointer":"default"}}>
    {children}
  </div>);
}

function KikiCard({state="output",msg,proc}){
  return(
    <div style={{background:state==="output"?T.purpleSurface:state==="error"?T.dangerSurface:T.surfaceMuted,
      border:`1px solid ${state==="output"?`${T.purple}33`:state==="error"?T.danger+"33":T.border}`,
      borderLeft:`3px solid ${state==="output"?T.purple:state==="error"?T.danger:T.textFaint}`,
      borderRadius:12,padding:"10px 12px"}}>
      <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>
        <Ic n="sparkle" sz={13} c={state==="output"?T.purple:state==="error"?T.danger:T.textFaint} spin={state==="processing"}/>
        <span style={{fontSize:9,fontWeight:700,color:state==="output"?T.purple:state==="error"?T.danger:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>
          {state==="processing"?"Kiki is analysing...":state==="error"?"Analysis unavailable":"Kiki AI"}
        </span>
      </div>
      {state==="processing"&&<div style={{fontSize:12,color:T.textMuted,fontFamily:F,fontStyle:"italic"}}>{proc||"Analysing tenancy history..."}</div>}
      {state==="output"&&<div style={{fontSize:12,color:T.purpleText,lineHeight:1.6,fontFamily:F}}>{msg}</div>}
      {state==="error"&&<div style={{fontSize:12,color:T.dangerText,fontFamily:F}}>Not enough data for this analysis.</div>}
      {state==="output"&&<div style={{display:"flex",gap:8,marginTop:8,alignItems:"center"}}>
        <span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>Helpful?</span>
        {[["check","yes"],["xmark","no"]].map(([ic,lbl])=>(
          <button key={lbl} style={{background:"none",border:`1px solid ${T.border}`,borderRadius:6,padding:"2px 8px",cursor:"pointer",display:"flex",alignItems:"center",gap:3}}>
            <Ic n={ic} sz={11} c={T.textMuted}/>
          </button>
        ))}
      </div>}
    </div>
  );
}

function Phone({title,label,children}){
  return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
      {title&&<div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F}}>{title}</div>}
      {label&&<div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginBottom:2}}>{label}</div>}
      <div style={{width:256,borderRadius:30,overflow:"hidden",border:`8px solid ${T.navy}`,boxShadow:`0 24px 48px rgba(15,41,66,.3)`,display:"flex",flexDirection:"column",background:T.surfaceMuted,minHeight:490}}>
        <div style={{height:28,background:T.navy,display:"flex",alignItems:"flex-end",justifyContent:"center",paddingBottom:4}}>
          <div style={{width:80,height:5,background:"rgba(255,255,255,.3)",borderRadius:99}}/>
        </div>
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>{children}</div>
      </div>
    </div>
  );
}

function BottomNav({items}){
  return(
    <div style={{background:"rgba(255,255,255,.96)",backdropFilter:"blur(16px)",borderTop:`1px solid ${T.border}`,display:"flex",justifyContent:"space-around",padding:"6px 0 14px",flexShrink:0}}>
      {items.map(([ic,lbl,act])=>(
        <div key={lbl} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,position:"relative",cursor:"pointer"}}>
          {act&&<div style={{position:"absolute",top:-6,left:"50%",transform:"translateX(-50%)",width:18,height:2.5,borderRadius:99,background:T.teal}}/>}
          <Ic n={ic} sz={20} c={act?T.teal:T.textFaint}/>
          <span style={{fontSize:8,fontWeight:600,color:act?T.teal:T.textFaint,textTransform:"uppercase",letterSpacing:"0.04em",fontFamily:F}}>{lbl}</span>
        </div>
      ))}
    </div>
  );
}

/* ── SECTIONS ─────────────────────────────────────────────── */
const SECTIONS=[
  {id:"roles",     label:"Role Dashboards",  ic:"dashboard"},
  {id:"onboarding",label:"Onboarding",       ic:"rocket"},
  {id:"payment",   label:"Rent Payment",     ic:"dollar"},
  {id:"maintenance",label:"Maintenance",     ic:"wrench"},
  {id:"messaging", label:"Messaging",        ic:"chat"},
  {id:"crm",       label:"CRM Pipeline",    ic:"users"},
  {id:"esigning",  label:"E-Signing",        ic:"sign"},
  {id:"kiki",      label:"Kiki AI",          ic:"sparkle"},
  {id:"compliance",label:"Compliance",       ic:"shield"},
  {id:"search",    label:"Command Palette",  ic:"cmd"},
  {id:"multimarket",label:"Multi-Market",   ic:"globe"},
  {id:"mobile",    label:"Mobile Flows",     ic:"bell"},
];

/* ─────────────────────────────────────────────────────────── */
/* ROLE DASHBOARDS                                             */
/* ─────────────────────────────────────────────────────────── */
function RoleDashboards(){
  const [role,setRole]=useState("tenant");
  const ROLES=[{id:"tenant",label:"Tenant",ic:"key"},{id:"agent",label:"Agent",ic:"users"},{id:"landlord",label:"Landlord",ic:"home"},{id:"contractor",label:"Contractor",ic:"wrench"},{id:"developer",label:"Developer",ic:"building"},{id:"investor",label:"Investor",ic:"chart"},{id:"accountant",label:"Accountant",ic:"receipt"},{id:"admin",label:"Admin",ic:"shield"}];
  return(<div>
    <SH title="Role-Based Dashboards" desc="Same platform, ten distinct experiences. Each calibrated to the emotional register and primary task of the arriving user."/>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:24}}>
      {ROLES.map(r=>(
        <button key={r.id} onClick={()=>setRole(r.id)} style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:99,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${role===r.id?T.teal:T.border}`,background:role===r.id?`${T.teal}12`:"#fff",color:role===r.id?T.teal:T.textMuted,transition:"all 150ms"}}>
          <Ic n={r.ic} sz={14} c={role===r.id?T.teal:T.textMuted}/>{r.label}
        </button>
      ))}
    </div>
    {role==="tenant"&&<TenantDash/>}
    {role==="agent"&&<AgentDash/>}
    {role==="landlord"&&<LandlordDash/>}
    {role==="contractor"&&<ContractorDash/>}
    {role==="developer"&&<DeveloperDash/>}
    {role==="investor"&&<InvestorDash/>}
    {role==="accountant"&&<AccountantDash/>}
    {role==="admin"&&<AdminDash/>}
  </div>);
}

function TenantDash(){
  const [paid,setPaid]=useState(false);
  return(<div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:16}}>
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{borderRadius:14,border:`1.5px solid ${paid?T.success:T.warning}`,background:paid?T.successSurface:"#fff",padding:20,transition:"all 400ms"}}>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
          <Ic n={paid?"checkCircle":"clock"} sz={14} c={paid?T.success:T.warning}/>
          <span style={{fontSize:10,fontWeight:700,color:paid?T.successText:T.warningText,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>{paid?"RENT PAID":"RENT DUE"}</span>
        </div>
        <div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginBottom:4}}>14 Kensington Gardens, London</div>
        <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:4}}>
          <span style={{fontSize:32,fontWeight:800,color:paid?T.successText:T.textPrimary,fontFamily:M,letterSpacing:-1}}>£1,850</span>
          <span style={{fontSize:13,color:T.textMuted,fontFamily:F}}>/month</span>
        </div>
        <div style={{fontSize:13,fontFamily:F,color:paid?T.successText:T.warningText,marginBottom:14}}>
          {paid?"Paid 1 Feb 2025 · "+<span/>:"Due in 3 days · 1 Feb 2025"}
          {paid&&<span style={{fontFamily:M,fontSize:12}}> TXN-2025-0234</span>}
        </div>
        {paid
          ?<Btn v="secondary" full onClick={()=>setPaid(false)} ic="receipt">View receipt</Btn>
          :<Btn v="teal" s="lg" full onClick={()=>setPaid(true)} ic="dollar">Pay £1,850 now</Btn>}
      </div>
      <Crd>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div><div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="home" sz={14} c={T.textMuted}/><div style={{fontSize:14,fontWeight:600,color:T.textPrimary,fontFamily:F}}>14 Kensington Gardens</div></div><div style={{fontSize:12,color:T.textMuted,fontFamily:F}}>1 Feb 2025 – 31 Jan 2026</div></div>
          <Bdg color="green" dot>Active</Bdg>
        </div>
        <div style={{marginTop:12,paddingTop:12,borderTop:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:4,cursor:"pointer"}}>
          <Ic n="file" sz={13} c={T.teal}/><span style={{fontSize:13,fontWeight:600,color:T.teal,fontFamily:F}}>View tenancy agreement</span>
          <Ic n="arrowRight" sz={13} c={T.teal}/>
        </div>
      </Crd>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="chat" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>RECENT MESSAGES</span></div>
        {[{name:"Sarah Chen (Agent)",msg:"Your viewing has been confirmed...",time:"2h ago",unread:true},{name:"James Property Ltd",msg:"Maintenance update: Plumber scheduled...",time:"Yesterday",unread:false}].map(m=>(
          <div key={m.name} style={{display:"flex",gap:10,padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
            <div style={{width:36,height:36,borderRadius:10,background:`linear-gradient(135deg,${T.navy},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic n="user" sz={16} c="#fff"/></div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}><span style={{fontSize:13,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{m.name}</span><span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>{m.time}</span></div>
              <div style={{fontSize:12,color:T.textMuted,fontFamily:F,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{m.msg}</div>
            </div>
            {m.unread&&<div style={{width:8,height:8,borderRadius:"50%",background:T.teal,flexShrink:0,marginTop:4}}/>}
          </div>
        ))}
      </Crd>
    </div>
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="wrench" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>MAINTENANCE</span></div>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
          <div style={{width:44,height:44,borderRadius:12,background:T.warningSurface,border:`1px solid ${T.warning}33`,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n="alertTri" sz={22} c={T.warning}/></div>
          <div><div style={{fontSize:22,fontWeight:800,color:T.warningText,fontFamily:F}}>2</div><div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>open requests</div></div>
        </div>
        {[{cat:"Heating",s:"In progress",c:"amber"},{cat:"Plumbing",s:"Scheduled",c:"blue"}].map(r=>(
          <div key={r.cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderTop:`1px solid ${T.border}`}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}><Ic n="wrench" sz={12} c={T.textFaint}/><span style={{fontSize:12,color:T.textSecondary,fontFamily:F}}>{r.cat}</span></div>
            <Bdg color={r.c}>{r.s}</Bdg>
          </div>
        ))}
        <div style={{marginTop:10}}><Btn v="secondary" s="sm" full ic="plus">Report new issue</Btn></div>
      </Crd>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><Ic n="file" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>DOCUMENTS</span></div>
        {[{name:"Tenancy Agreement",c:"green"},{name:"Move-in Inventory",c:"green"},{name:"Deposit Receipt",c:"green"}].map(d=>(
          <div key={d.name} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`1px solid ${T.border}`}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}><Ic n="file" sz={12} c={T.textFaint}/><span style={{fontSize:12,color:T.textSecondary,fontFamily:F}}>{d.name}</span></div>
            <Bdg color={d.c}>Signed</Bdg>
          </div>
        ))}
      </Crd>
    </div>
  </div>);
}

function AgentDash(){
  return(<div style={{display:"flex",flexDirection:"column",gap:16}}>
    <div style={{background:`linear-gradient(135deg,${T.navy},${T.navyMid})`,borderRadius:14,padding:16}}>
      <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
        <Ic n="sparkle" sz={18} c={T.tealLighter}/>
        <div style={{flex:1}}>
          <div style={{fontSize:9,fontWeight:700,color:T.tealLighter,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:4}}>KIKI AI · 3 insights today</div>
          <div style={{fontSize:13,color:"rgba(255,255,255,.75)",fontFamily:F,lineHeight:1.5}}>3 leads not contacted in 48h — risk of going cold. Listing at 14 Kensington is 40% above average views.</div>
          <button style={{background:"none",border:"none",color:T.tealLighter,fontSize:12,fontWeight:700,fontFamily:F,cursor:"pointer",padding:"6px 0 0",display:"flex",alignItems:"center",gap:4}}>
            Review now <Ic n="arrowRight" sz={12} c={T.tealLighter}/>
          </button>
        </div>
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
      {[{v:"12",l:"Hot Leads",c:T.danger,ic:"users",t:"+3 today"},{v:"5",l:"Viewings Today",c:T.warning,ic:"key",t:"+1 vs yesterday"},{v:"47",l:"Live Listings",c:T.teal,ic:"home",t:"2 new this week"},{v:"£4,830",l:"Commission MTD",c:T.success,ic:"dollar",t:"↑ 18.3% vs target"}].map(s=>(
        <Crd key={s.l} p={14}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
            <div style={{fontSize:22,fontWeight:800,color:T.textPrimary,fontFamily:F,letterSpacing:-.5}}>{s.v}</div>
            <div style={{width:30,height:30,borderRadius:8,background:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n={s.ic} sz={14} c={s.c}/></div>
          </div>
          <div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginBottom:4}}>{s.l}</div>
          <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="trending" sz={10} c={s.c}/><span style={{fontSize:10,fontWeight:700,color:s.c,fontFamily:F}}>{s.t}</span></div>
        </Crd>
      ))}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:12}}>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="users" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>CRM PIPELINE HEALTH</span></div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {[{s:"New",n:8,c:"slate"},{s:"Contacted",n:14,c:"blue"},{s:"Qualified",n:9,c:"purple"},{s:"Proposal",n:5,c:"amber"},{s:"Negotiating",n:3,c:"teal"},{s:"Closed",n:12,c:"green"}].map(p=>(
            <div key={p.s} style={{flex:1,minWidth:70,background:T.surfaceMuted,borderRadius:10,padding:"10px 8px",textAlign:"center",cursor:"pointer",border:`1px solid ${T.border}`,transition:"all 150ms"}}>
              <div style={{fontSize:20,fontWeight:800,color:T.textPrimary,fontFamily:F,letterSpacing:-.5}}>{p.n}</div>
              <div style={{fontSize:10,color:T.textMuted,fontFamily:F,marginTop:2}}>{p.s}</div>
            </div>
          ))}
        </div>
      </Crd>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><Ic n="key" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>TODAY'S VIEWINGS</span></div>
        {[{t:"09:30",addr:"14 Kensington Gdns",lead:"J. Whitfield",s:"confirmed"},{t:"11:00",addr:"27 Victoria Cres",lead:"A. Okonkwo",s:"pending"},{t:"14:30",addr:"8 Ocean View Rise",lead:"M. Diallo",s:"confirmed"}].map(v=>(
          <div key={v.t} style={{display:"flex",gap:8,padding:"8px 0",borderBottom:`1px solid ${T.border}`}}>
            <div style={{width:3,alignSelf:"stretch",borderRadius:99,background:v.s==="confirmed"?T.teal:T.warning,flexShrink:0}}/>
            <div style={{flex:1}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:12,fontWeight:700,color:T.textPrimary,fontFamily:M}}>{v.t}</span>
                <Bdg color={v.s==="confirmed"?"teal":"amber"}>{v.s}</Bdg>
              </div>
              <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{v.addr}</div>
              <div style={{fontSize:11,color:T.textFaint,fontFamily:F}}>{v.lead}</div>
            </div>
          </div>
        ))}
      </Crd>
    </div>
  </div>);
}

function LandlordDash(){
  return(<div style={{display:"flex",flexDirection:"column",gap:16}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:12}}>
      {[{v:"£2.1M",l:"Portfolio Value",c:T.navy,urgent:false},{v:"£9,200",l:"Monthly Income",c:T.teal,urgent:false},{v:"£1,850",l:"Total Arrears",c:T.danger,urgent:true},{v:"5.8%",l:"Gross Yield",c:T.success,urgent:false},{v:"2",l:"Renewals Due",c:T.warning,urgent:false}].map(s=>(
        <div key={s.l} style={{background:"#fff",borderRadius:14,padding:14,border:`1.5px solid ${s.urgent?T.danger:T.border}`,boxShadow:s.urgent?`0 0 0 3px ${T.dangerSurface}`:"0 0 0 1px rgba(15,41,66,.05),0 2px 8px rgba(15,41,66,.06)"}}>
          <div style={{fontSize:22,fontWeight:800,color:s.urgent?T.danger:T.textPrimary,fontFamily:M,letterSpacing:-.5,marginBottom:2}}>{s.v}</div>
          <div style={{fontSize:11,color:s.urgent?T.dangerText:T.textMuted,fontFamily:F,marginBottom:s.urgent?6:0}}>{s.l}</div>
          {s.urgent&&<div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="alertTri" sz={11} c={T.danger}/><span style={{fontSize:10,fontWeight:700,color:T.dangerText,fontFamily:F}}>Immediate attention</span></div>}
        </div>
      ))}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 280px",gap:12}}>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:14}}><Ic n="receipt" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>RENT SCHEDULE — ALL PROPERTIES</span></div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6}}>
          {["Sep '24","Oct '24","Nov '24","Dec '24","Jan '25","Feb '25","Mar '25","Apr '25"].map((m,i)=>{
            const st=i<4?"paid":i===4?"overdue":i===5?"current":"upcoming";
            const cfg={paid:{bg:T.successSurface,b:T.success,t:T.successText,ic:"checkCircle"},overdue:{bg:T.dangerSurface,b:T.danger,t:T.dangerText,ic:"xCircle"},current:{bg:"#fff",b:T.teal,t:T.teal,ic:"clock"},upcoming:{bg:T.surfaceMuted,b:T.border,t:T.textFaint,ic:"clock"}};
            const c=cfg[st];
            return(<div key={m} style={{borderRadius:10,border:`1.5px solid ${c.b}`,background:c.bg,padding:"8px 6px",textAlign:"center"}}>
              <div style={{display:"flex",justifyContent:"center",marginBottom:2}}><Ic n={c.ic} sz={13} c={c.t}/></div>
              <div style={{fontSize:10,color:c.t,fontFamily:F}}>{m}</div>
            </div>);
          })}
        </div>
        <div style={{marginTop:10,display:"flex",gap:12}}>
          {[{b:T.success,l:"Paid"},{b:T.danger,l:"Overdue"},{b:T.teal,l:"Current"},{b:T.border,l:"Upcoming"}].map(lg=>(
            <div key={lg.l} style={{display:"flex",alignItems:"center",gap:4}}>
              <div style={{width:10,height:10,borderRadius:3,background:`${lg.b}18`,border:`1.5px solid ${lg.b}`}}/>
              <span style={{fontSize:10,color:T.textFaint,fontFamily:F}}>{lg.l}</span>
            </div>
          ))}
        </div>
      </Crd>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="alertTri" sz={14} c={T.danger}/><span style={{fontSize:10,fontWeight:700,color:T.dangerText,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>ARREARS — ACTION REQUIRED</span></div>
        <div style={{background:T.dangerSurface,borderRadius:10,padding:12,border:`1px solid ${T.danger}33`,marginBottom:12}}>
          <div style={{fontSize:13,fontWeight:700,color:T.danger,fontFamily:F}}>14 Kensington Gardens</div>
          <div style={{fontSize:11,color:T.dangerText,fontFamily:F,marginTop:2}}>J. Whitfield · 31 days overdue</div>
          <div style={{fontSize:16,fontWeight:800,color:T.danger,fontFamily:M,marginTop:4}}>£1,850</div>
        </div>
        <KikiCard state="output" msg="Risk band: High — 31 days overdue, no prior arrears history. Recommend formal notice within 7 days."/>
        <div style={{marginTop:10,display:"flex",gap:8}}>
          <Btn v="secondary" s="sm" full ic="mail">Message tenant</Btn>
          <Btn v="navy" s="sm" full ic="file">Send notice</Btn>
        </div>
      </Crd>
    </div>
  </div>);
}

function ContractorDash(){
  const [accepted,setAccepted]=useState(null);
  const JOBS=[{cat:"Plumbing",addr:"14 Kensington Gardens",dist:"0.8 mi",urg:"emergency",price:"£280",desc:"Burst pipe — water leak active"},{cat:"Heating",addr:"27 Victoria Crescent",dist:"2.1 mi",urg:"urgent",price:"£150",desc:"Boiler not firing — tenants without heat"},{cat:"Electrical",addr:"8 Ocean View Rise",dist:"4.3 mi",urg:"routine",price:"£95",desc:"Replace 3 light fittings"}];
  return(<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
    <div>
      <div style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:12}}>AVAILABLE JOBS — 3 matching your trades</div>
      {JOBS.map((j,i)=>{
        if(accepted===i) return null;
        const urgCfg={emergency:{c:"red",b:T.danger,ic:"alertTri"},urgent:{c:"amber",b:T.warning,ic:"clock"},routine:{c:"blue",b:T.info,ic:"checkCircle"}};
        const uc=urgCfg[j.urg];
        return(<div key={i} style={{background:"#fff",borderRadius:14,border:`1px solid ${T.border}`,borderLeft:`3px solid ${uc.b}`,padding:14,marginBottom:10}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:6}}>
            <div>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n={uc.ic} sz={13} c={uc.b}/><Bdg color={uc.c}>{j.urg.charAt(0).toUpperCase()+j.urg.slice(1)}</Bdg></div>
              <div style={{fontSize:13,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{j.addr}</div>
              <div style={{display:"flex",alignItems:"center",gap:4,marginTop:2}}><Ic n="wrench" sz={11} c={T.textFaint}/><span style={{fontSize:12,color:T.textMuted,fontFamily:F}}>{j.cat} · {j.dist} away</span></div>
            </div>
            <div style={{fontSize:18,fontWeight:800,color:T.textPrimary,fontFamily:M}}>{j.price}</div>
          </div>
          <div style={{fontSize:12,color:T.textSecondary,fontFamily:F,lineHeight:1.5,marginBottom:10}}>{j.desc}</div>
          <div style={{display:"flex",gap:8}}>
            <Btn v="teal" s="sm" full ic="check" onClick={()=>setAccepted(i)}>Accept job</Btn>
            <Btn v="ghost" s="sm" full ic="xmark">Decline</Btn>
          </div>
        </div>);
      })}
      {accepted!==null&&<div style={{background:T.successSurface,borderRadius:14,padding:20,border:`1px solid ${T.success}`,textAlign:"center"}}>
        <div style={{display:"flex",justifyContent:"center",marginBottom:8}}><Ic n="checkCircle" sz={40} c={T.success}/></div>
        <div style={{fontSize:15,fontWeight:700,color:T.successText,fontFamily:F}}>Job accepted</div>
        <div style={{fontSize:13,color:T.textMuted,fontFamily:F,marginTop:4}}>Agent notified. See My Work for details.</div>
        <div style={{marginTop:12}}><Btn v="success" s="sm" ic="arrowRight" onClick={()=>setAccepted(null)}>View my jobs</Btn></div>
      </div>}
    </div>
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:8}}>
        {[{v:"3",l:"Jobs this week",c:T.teal,ic:"wrench"},{v:"£525",l:"Earned MTD",c:T.success,ic:"dollar"},{v:"4.8",l:"Rating",c:T.warning,ic:"star"},{v:"11",l:"Completed total",c:T.navy,ic:"checkCircle"}].map(s=>(
          <Crd key={s.l} p={12}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div style={{fontSize:22,fontWeight:800,color:s.c,fontFamily:M,letterSpacing:-.4}}>{s.v}</div>
              <Ic n={s.ic} sz={16} c={s.c}/>
            </div>
            <div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginTop:2}}>{s.l}</div>
          </Crd>
        ))}
      </div>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><Ic n="zap" sz={14} c={T.teal}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>ACTIVE JOB — IN PROGRESS</span></div>
        <div style={{background:T.surfaceMuted,borderRadius:10,padding:12,marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}><Ic n="pin" sz={12} c={T.textMuted}/><span style={{fontSize:13,fontWeight:600,color:T.textPrimary,fontFamily:F}}>52 Maple Avenue, Bristol</span></div>
          <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>Plumbing · Accepted 08:30</div>
          <div style={{display:"flex",gap:4,marginTop:10,flexWrap:"wrap",alignItems:"center"}}>
            {["Accepted","En route","On site","Complete","Invoice"].map((st,i)=>(
              <div key={st} style={{display:"flex",alignItems:"center",gap:3}}>
                <div style={{width:20,height:20,borderRadius:"50%",background:i<=2?T.teal:T.border,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  {i<=2?<Ic n="check" sz={10} c="#fff"/>:<span style={{fontSize:9,color:T.textFaint,fontFamily:F,fontWeight:700}}>{i+1}</span>}
                </div>
                <span style={{fontSize:9,color:i<=2?T.teal:T.textFaint,fontFamily:F,fontWeight:i===2?700:400}}>{st}</span>
                {i<4&&<div style={{width:12,height:1.5,background:i<2?T.teal:T.border}}/>}
              </div>
            ))}
          </div>
        </div>
        <Btn v="teal" s="sm" full ic="camera">Upload completion photos</Btn>
      </Crd>
    </div>
  </div>);
}

function DeveloperDash(){
  return(<div style={{display:"flex",flexDirection:"column",gap:16}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10}}>
      {[{v:"3",l:"Active projects",ic:"building"},{v:"487",l:"Total units",ic:"home"},{v:"312",l:"Units sold",ic:"check",c:T.teal},{v:"£2.1M",l:"Proj. revenue",ic:"dollar",mn:true},{v:"4.2yr",l:"Avg hold",ic:"clock"}].map(s=>(
        <Crd key={s.l} p={12}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:2}}>
            <div style={{fontSize:20,fontWeight:800,color:s.c||T.textPrimary,fontFamily:s.mn?M:F,letterSpacing:-.4}}>{s.v}</div>
            <Ic n={s.ic} sz={14} c={s.c||T.textMuted}/>
          </div>
          <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{s.l}</div>
        </Crd>
      ))}
    </div>
    {[{name:"Riverside Gardens, Lagos",total:120,sold:87,reserved:18,avail:15,status:"selling"},{name:"Maple Court, Manchester",total:48,sold:12,reserved:6,avail:30,status:"under_construction"},{name:"The Pines, Cape Town",total:72,sold:0,reserved:0,avail:72,status:"planning"}].map(p=>{
      const soldPct=p.total>0?Math.round(p.sold/p.total*100):0;
      const resvPct=p.total>0?Math.round(p.reserved/p.total*100):0;
      return(<Crd key={p.name} p={16}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
          <div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="building" sz={14} c={T.textMuted}/><span style={{fontSize:15,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{p.name}</span></div>
            <div style={{display:"flex",gap:6}}><Bdg color={p.status==="selling"?"green":p.status==="under_construction"?"amber":"blue"}>{p.status.replace(/_/g," ")}</Bdg><span style={{fontSize:12,color:T.textMuted,fontFamily:F}}>{p.total} units</span></div>
          </div>
          <KikiCard state="output" msg={`Absorption: ${soldPct}%. Sell-out est: ${p.status==="selling"?"Q3 2025":"N/A"}`}/>
        </div>
        <div style={{height:8,borderRadius:99,overflow:"hidden",background:T.border,display:"flex",marginBottom:6}}>
          <div style={{width:`${soldPct}%`,background:T.navy,transition:"width .5s ease"}}/>
          <div style={{width:`${resvPct}%`,background:T.warning,transition:"width .5s ease"}}/>
          <div style={{flex:1,background:`${T.teal}44`}}/>
        </div>
        <div style={{display:"flex",gap:16}}>
          {[{l:`${p.sold} sold`,c:T.navy},{l:`${p.reserved} reserved`,c:T.warning},{l:`${p.avail} available`,c:T.teal}].map(lm=>(
            <span key={lm.l} style={{fontSize:11,color:lm.c,fontFamily:F,fontWeight:600}}>{lm.l}</span>
          ))}
        </div>
      </Crd>);
    })}
  </div>);
}

function InvestorDash(){
  const [form,setForm]=useState({price:"350000",rent:"1800",rate:"5.5",ltv:"75",years:"5",growth:"3"});
  const calc=()=>{
    const p=+form.price,r=+form.rent*12,rate=+form.rate/100,ltv=+form.ltv/100,
      dep=p*(1-ltv),loan=p*ltv,mth=loan*(rate/12)/(1-(1+rate/12)**(-+form.years*12)),
      grossYield=(r/p*100).toFixed(1),netYield=((r-mth*12)/p*100).toFixed(1),cashflow=(r-mth*12).toFixed(0);
    return{grossYield,netYield,cashflow,deposit:dep.toLocaleString(),monthly:mth.toFixed(0),rating:+grossYield>6?"Excellent":+grossYield>4?"Good":"Caution"};
  };
  const res=calc();
  return(<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
    <div>
      <div style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:12}}>ROI CALCULATOR</div>
      <Crd>
        {[["price","Purchase price (£)","350000"],["rent","Monthly rent (£)","1800"],["rate","Mortgage rate (%)","5.5"],["ltv","LTV (%)","75"],["years","Hold years","5"],["growth","Capital growth %/yr","3"]].map(([k,l,ph])=>(
          <div key={k} style={{marginBottom:10}}>
            <label style={{fontSize:12,fontWeight:600,color:T.textSecondary,fontFamily:F,display:"block",marginBottom:4}}>{l}</label>
            <input value={form[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} placeholder={ph} type="number"
              style={{width:"100%",height:44,padding:"0 12px",borderRadius:10,border:`1.5px solid ${T.border}`,fontSize:14,fontFamily:M,color:T.textPrimary,background:"#fff",outline:"none",boxSizing:"border-box"}}/>
          </div>
        ))}
      </Crd>
    </div>
    <div>
      <div style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:12}}>LIVE ANALYSIS</div>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,paddingBottom:16,borderBottom:`1px solid ${T.border}`}}>
          <div style={{padding:"4px 14px",borderRadius:99,background:res.rating==="Excellent"?T.successSurface:res.rating==="Good"?T.infoSurface:T.warningSurface,color:res.rating==="Excellent"?T.successText:res.rating==="Good"?T.infoText:T.warningText,fontSize:13,fontWeight:700,fontFamily:F}}>
            <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="star" sz={12} c="currentColor"/>{res.rating}</div>
          </div>
          <span style={{fontSize:12,color:T.textMuted,fontFamily:F}}>Kiki AI rating</span>
        </div>
        {[["Gross yield",res.grossYield+"%",T.teal],["Net yield",res.netYield+"%",T.teal],["Annual cashflow","£"+Number(res.cashflow).toLocaleString(),+res.cashflow>0?T.success:T.danger],["Monthly mortgage","£"+res.monthly+"/mo",T.textPrimary],["Deposit required","£"+res.deposit,T.textPrimary]].map(([l,v,c])=>(
          <div key={l} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
            <span style={{fontSize:13,color:T.textMuted,fontFamily:F}}>{l}</span>
            <span style={{fontSize:13,fontWeight:700,color:c,fontFamily:M}}>{v}</span>
          </div>
        ))}
        <div style={{marginTop:14}}><KikiCard state="output" msg={`${res.grossYield}% yield is ${+res.grossYield>5.5?"above":"below"} UK average 5.1%. ${+res.cashflow>0?"Positive cashflow — investment covers its costs.":"Negative cashflow at this LTV."}`}/></div>
      </Crd>
    </div>
  </div>);
}

function AccountantDash(){
  return(<div style={{display:"flex",flexDirection:"column",gap:16}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
      {[{v:"£48,200",l:"Rent collected MTD",c:T.teal,ic:"dollar"},{v:"£44,850",l:"Payouts processed",c:T.navy,ic:"arrowRight"},{v:"£3,350",l:"Outstanding",c:T.warning,ic:"clock"},{v:"£12,000",l:"Deposits held",c:T.textMuted,ic:"lock"}].map(s=>(
        <Crd key={s.l} p={14}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:2}}><div style={{fontSize:20,fontWeight:800,color:s.c,fontFamily:M,letterSpacing:-.3}}>{s.v}</div><Ic n={s.ic} sz={14} c={s.c}/></div>
          <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{s.l}</div>
        </Crd>
      ))}
    </div>
    <Crd>
      <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="receipt" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>TRANSACTION LEDGER — JANUARY 2025</span></div>
      <div style={{overflowX:"auto",borderRadius:10,border:`1px solid ${T.border}`}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:13,fontFamily:F}}>
          <thead><tr style={{background:T.surfaceRaised}}>{["Date","Type","Reference","Amount","Status"].map(h=>(
            <th key={h} style={{padding:"10px 14px",textAlign:h==="Amount"?"right":"left",fontSize:10,fontWeight:700,letterSpacing:"0.06em",textTransform:"uppercase",color:T.textMuted,borderBottom:`1px solid ${T.border}`,whiteSpace:"nowrap"}}>{h}</th>
          ))}</tr></thead>
          <tbody>
            {[{d:"01 Jan",t:"Rent payment",r:"TXN-2025-0101",a:1850,pos:true,s:"completed"},{d:"01 Jan",t:"Landlord payout",r:"PAY-2025-0045",a:-1665,pos:false,s:"completed"},{d:"03 Jan",t:"Maintenance fee",r:"INV-2025-0022",a:-280,pos:false,s:"processing"},{d:"05 Jan",t:"Rent payment",r:"TXN-2025-0108",a:2200,pos:true,s:"completed"},{d:"07 Jan",t:"Deposit held",r:"DEP-2025-0011",a:2500,pos:true,s:"completed"}].map((row,i)=>(
              <tr key={i} style={{borderBottom:`1px solid rgba(226,232,240,.6)`}}>
                <td style={{padding:"12px 14px",fontFamily:M,color:T.textMuted,fontSize:12}}>{row.d}</td>
                <td style={{padding:"12px 14px",color:T.textSecondary}}>{row.t}</td>
                <td style={{padding:"12px 14px",fontFamily:M,fontSize:11,color:T.textFaint}}>{row.r}</td>
                <td style={{padding:"12px 14px",fontFamily:M,fontWeight:700,textAlign:"right",color:row.pos?T.success:T.danger}}>{row.pos?"+":""}{row.a<0?"-£"+Math.abs(row.a).toLocaleString():"£"+row.a.toLocaleString()}</td>
                <td style={{padding:"12px 14px"}}><Bdg color={row.s==="completed"?"green":"blue"}>{row.s}</Bdg></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Crd>
  </div>);
}

function AdminDash(){
  return(<div style={{display:"flex",flexDirection:"column",gap:16}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
      {[{v:"2,847",l:"Active users",st:"green",ic:"users"},{v:"94ms",l:"API avg response",st:"green",ic:"zap"},{v:"47",l:"Active transactions",st:"green",ic:"dollar"},{v:"3",l:"Failed events/hr",st:"amber",ic:"alertTri"}].map(s=>(
        <div key={s.l} style={{background:"#fff",borderRadius:14,padding:14,border:`1px solid ${T.border}`,display:"flex",gap:10,alignItems:"center"}}>
          <div style={{position:"relative"}}><Ic n={s.ic} sz={20} c={s.st==="green"?T.success:T.warning}/><div style={{position:"absolute",bottom:-2,right:-2,width:8,height:8,borderRadius:"50%",background:s.st==="green"?T.success:T.warning,border:"2px solid #fff"}}/></div>
          <div><div style={{fontSize:18,fontWeight:800,color:T.textPrimary,fontFamily:M,letterSpacing:-.3}}>{s.v}</div><div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{s.l}</div></div>
        </div>
      ))}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:12}}>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="building" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>AGENCY REGISTRY</span></div>
        <div style={{overflowX:"auto",borderRadius:10,border:`1px solid ${T.border}`}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
            <thead><tr style={{background:T.surfaceRaised}}>{["Agency","Plan","Agents","Status","Joined"].map(h=><th key={h} style={{padding:"8px 12px",fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",color:T.textMuted,borderBottom:`1px solid ${T.border}`,textAlign:"left",fontFamily:F}}>{h}</th>)}</tr></thead>
            <tbody>
              {[{n:"Whitfield & Co",p:"Pro",a:12,s:"active",j:"Jan 2024"},{n:"Chen Properties",p:"Enterprise",a:34,s:"active",j:"Mar 2023"},{n:"Diallo Estates",p:"Basic",a:3,s:"under review",j:"Dec 2024"},{n:"Summit Realty",p:"Pro",a:8,s:"suspended",j:"Aug 2023"}].map(ag=>(
                <tr key={ag.n} style={{borderBottom:`1px solid rgba(226,232,240,.6)`}}>
                  <td style={{padding:"10px 12px",fontWeight:600,color:T.textPrimary,fontFamily:F}}>{ag.n}</td>
                  <td style={{padding:"10px 12px"}}><Bdg color="blue">{ag.p}</Bdg></td>
                  <td style={{padding:"10px 12px",fontFamily:M,color:T.textSecondary}}>{ag.a}</td>
                  <td style={{padding:"10px 12px"}}><Bdg color={ag.s==="active"?"green":ag.s==="suspended"?"red":"amber"}>{ag.s}</Bdg></td>
                  <td style={{padding:"10px 12px",fontSize:11,color:T.textFaint,fontFamily:F}}>{ag.j}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Crd>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><Ic n="file" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>AUDIT LOG — RECENT</span></div>
        {[{action:"Agency suspended",actor:"admin@nextroof.co.uk",target:"Summit Realty",time:"2m ago",sev:"red"},{action:"KYC override approved",actor:"ops@nextroof.co.uk",target:"User #U-2847",time:"14m ago",sev:"amber"},{action:"Bulk lead reassign (47)",actor:"manager@nextroof.co.uk",target:"Agent J. Chen",time:"1h ago",sev:"blue"},{action:"New agency created",actor:"system",target:"Diallo Estates",time:"2h ago",sev:"green"}].map(e=>(
          <div key={e.action} style={{padding:"8px 0",borderBottom:`1px solid ${T.border}`}}>
            <div style={{display:"flex",gap:6,alignItems:"flex-start"}}>
              <div style={{width:7,height:7,borderRadius:"50%",background:e.sev==="red"?T.danger:e.sev==="amber"?T.warning:e.sev==="blue"?T.info:T.success,marginTop:5,flexShrink:0}}/>
              <div>
                <div style={{fontSize:12,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{e.action}</div>
                <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{e.actor} · {e.target}</div>
                <div style={{fontSize:10,color:T.textFaint,fontFamily:M}}>{e.time}</div>
              </div>
            </div>
          </div>
        ))}
      </Crd>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* ONBOARDING                                                  */
/* ─────────────────────────────────────────────────────────── */
function Onboarding(){
  const [step,setStep]=useState(0);
  const [role,setRole]=useState(null);
  const ROLES=[{id:"agent",ic:"users",label:"Agent",desc:"Manage listings, leads & tenancies"},{id:"landlord",ic:"home",label:"Landlord",desc:"Oversee your rental portfolio"},{id:"tenant",ic:"key",label:"Tenant",desc:"Pay rent & manage your home"},{id:"contractor",ic:"wrench",label:"Contractor",desc:"Accept jobs & get paid"},{id:"developer",ic:"building",label:"Developer",desc:"Sell new-build developments"},{id:"investor",ic:"chart",label:"Investor",desc:"Analyse investment opportunities"}];
  const steps=["Account","Role","Profile","Verify","Done"];
  return(<div>
    <SH title="Onboarding Flow" desc="5-step registration. Role selector at Step 2 determines the entire subsequent dashboard and navigation experience."/>
    <div style={{display:"flex",alignItems:"center",marginBottom:28,gap:0,maxWidth:520}}>
      {steps.map((s,i)=><>
        <div key={s} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
          <div style={{width:32,height:32,borderRadius:"50%",background:i<step?T.teal:i===step?T.navy:"#fff",border:`2px solid ${i<=step?T.teal:T.border}`,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 300ms",flexShrink:0}}>
            {i<step?<Ic n="check" sz={14} c="#fff"/>:<span style={{fontSize:12,fontWeight:700,color:i===step?"#fff":T.textFaint,fontFamily:F}}>{i+1}</span>}
          </div>
          <span style={{fontSize:10,fontWeight:600,color:i<=step?T.teal:T.textFaint,fontFamily:F,whiteSpace:"nowrap"}}>{s}</span>
        </div>
        {i<steps.length-1&&<div style={{flex:1,height:2,background:i<step?T.teal:T.border,margin:"0 4px",marginBottom:18,transition:"background .3s",minWidth:24}}/>}
      </>)}
    </div>
    <div style={{maxWidth:480}}>
      {step===0&&<Crd>
        <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:16}}>Create your account</div>
        {[["Email address","you@example.com","mail"],["Password","Min 8 characters","lock"],["Confirm password","Re-enter password","lock"]].map(([l,ph,ic])=>(
          <div key={l} style={{marginBottom:14}}>
            <label style={{fontSize:12,fontWeight:600,color:T.textSecondary,fontFamily:F,display:"block",marginBottom:5}}>{l}</label>
            <div style={{position:"relative"}}><div style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)"}}><Ic n={ic} sz={14} c={T.textFaint}/></div>
              <input placeholder={ph} style={{width:"100%",height:48,paddingLeft:38,paddingRight:14,borderRadius:10,border:`1.5px solid ${T.border}`,fontSize:14,fontFamily:F,color:T.textPrimary,background:"#fff",outline:"none",boxSizing:"border-box"}}/>
            </div>
          </div>
        ))}
        <div style={{display:"flex",flexDirection:"column",gap:10,marginTop:4}}>
          <Btn v="teal" s="lg" full ic="arrowRight" onClick={()=>setStep(1)}>Continue</Btn>
          <div style={{display:"flex",alignItems:"center",gap:10}}><div style={{flex:1,height:1,background:T.border}}/><span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>or</span><div style={{flex:1,height:1,background:T.border}}/></div>
          <Btn v="secondary" full><div style={{display:"flex",alignItems:"center",gap:8}}><Ic n="globe" sz={14} c={T.textMuted}/>Continue with Google</div></Btn>
        </div>
      </Crd>}
      {step===1&&<Crd>
        <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:4}}>How will you use nextroof?</div>
        <div style={{fontSize:13,color:T.textMuted,fontFamily:F,marginBottom:16}}>Your role determines your dashboard and features.</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
          {ROLES.map(r=>(
            <div key={r.id} onClick={()=>setRole(r.id)} style={{padding:14,borderRadius:12,border:`1.5px solid ${role===r.id?T.teal:T.border}`,background:role===r.id?`${T.teal}08`:"#fff",cursor:"pointer",transition:"all 150ms"}}>
              <div style={{marginBottom:6}}><Ic n={r.ic} sz={24} c={role===r.id?T.teal:T.navy}/></div>
              <div style={{fontSize:13,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{r.label}</div>
              <div style={{fontSize:11,color:T.textMuted,fontFamily:F,marginTop:2,lineHeight:1.4}}>{r.desc}</div>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:8}}>
          <Btn v="secondary" onClick={()=>setStep(0)} ic="arrowRight">Back</Btn>
          <Btn v="teal" s="md" full disabled={!role} onClick={()=>setStep(2)} ic="arrowRight">Continue{role?` as ${role}`:""}</Btn>
        </div>
      </Crd>}
      {step===2&&<Crd>
        <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:16}}>Tell us about yourself</div>
        {[["First name","user"],["Last name","user"],["Phone number","phone"],["Country / region","globe"]].map(([l,ic])=>(
          <div key={l} style={{marginBottom:12}}>
            <label style={{fontSize:12,fontWeight:600,color:T.textSecondary,fontFamily:F,display:"block",marginBottom:5}}>{l} <span style={{color:T.danger}}>*</span></label>
            <div style={{position:"relative"}}><div style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)"}}><Ic n={ic} sz={14} c={T.textFaint}/></div><input style={{width:"100%",height:48,paddingLeft:38,paddingRight:14,borderRadius:10,border:`1.5px solid ${T.border}`,fontSize:14,fontFamily:F,background:"#fff",outline:"none",boxSizing:"border-box"}}/></div>
          </div>
        ))}
        <div style={{display:"flex",gap:8,marginTop:4}}>
          <Btn v="secondary" onClick={()=>setStep(1)}>Back</Btn>
          <Btn v="teal" s="md" full onClick={()=>setStep(3)} ic="arrowRight">Continue</Btn>
        </div>
        <div style={{fontSize:11,color:T.textFaint,fontFamily:F,marginTop:10,textAlign:"center",display:"flex",alignItems:"center",justifyContent:"center",gap:4}}><Ic n="checkCircle" sz={12} c={T.success}/>Auto-saved · * Required fields</div>
      </Crd>}
      {step===3&&<Crd>
        <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:4}}>Verify your identity</div>
        <div style={{fontSize:13,color:T.textMuted,fontFamily:F,marginBottom:16}}>Required to access financial features and sign documents.</div>
        <div style={{border:`1.5px dashed ${T.border}`,borderRadius:12,padding:24,textAlign:"center",marginBottom:16,background:T.surfaceMuted}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Ic n="camera" sz={40} c={T.textFaint}/></div>
          <div style={{fontSize:14,fontWeight:600,color:T.textPrimary,fontFamily:F}}>Upload ID document</div>
          <div style={{fontSize:12,color:T.textMuted,fontFamily:F,marginTop:4}}>Passport, driving licence, or national ID</div>
          <div style={{marginTop:14}}><Btn v="teal" s="sm" ic="camera">Choose document</Btn></div>
        </div>
        <div style={{background:T.infoSurface,borderRadius:10,padding:12,marginBottom:16,display:"flex",gap:8}}>
          <Ic n="lock" sz={14} c={T.info} style={{flexShrink:0,marginTop:1}}/>
          <div style={{fontSize:12,color:T.infoText,fontFamily:F,lineHeight:1.5}}>Your document is encrypted and stored securely. Used only for identity verification under UK AML regulations.</div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <Btn v="secondary" onClick={()=>setStep(2)}>Back</Btn>
          <Btn v="teal" s="md" full onClick={()=>setStep(4)} ic="checkCircle">Verify and finish</Btn>
        </div>
        <div style={{textAlign:"center",marginTop:10}}><button style={{background:"none",border:"none",color:T.textFaint,fontSize:12,fontFamily:F,cursor:"pointer",textDecoration:"underline"}}>Complete later</button></div>
      </Crd>}
      {step===4&&<div style={{textAlign:"center",padding:"32px 0"}}>
        <div style={{display:"flex",justifyContent:"center",marginBottom:16}}><Ic n="checkCircle" sz={64} c={T.success}/></div>
        <div style={{fontSize:24,fontWeight:800,color:T.navy,fontFamily:F,letterSpacing:-.5,marginBottom:8}}>Welcome to nextroof</div>
        <div style={{fontSize:14,color:T.textMuted,fontFamily:F,marginBottom:24}}>Your account is ready. Your {role||"user"} dashboard is waiting.</div>
        <Btn v="teal" s="lg" ic="arrowRight" onClick={()=>setStep(0)}>Start over (demo)</Btn>
      </div>}
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* RENT PAYMENT                                               */
/* ─────────────────────────────────────────────────────────── */
function RentPayment(){
  const [screen,setScreen]=useState("review");
  const [method,setMethod]=useState("card");
  return(<div>
    <SH title="Rent Payment Flow" desc="Three screens maximum. Success state is permanent — never a toast for a transaction of this significance."/>
    <div style={{display:"flex",gap:10,marginBottom:24,flexWrap:"wrap"}}>
      {[["review","1 · Review"],["processing","2 · Processing"],["success","3 · Confirmed"],["failure","✕ Failed"]].map(([s,l])=>(
        <button key={s} onClick={()=>setScreen(s)} style={{padding:"7px 16px",borderRadius:99,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${screen===s?T.teal:T.border}`,background:screen===s?`${T.teal}12`:"#fff",color:screen===s?T.teal:T.textMuted,transition:"all 150ms"}}>{l}</button>
      ))}
    </div>
    <div style={{display:"flex",gap:32,alignItems:"flex-start",flexWrap:"wrap"}}>
      <Phone title="Tenant Mobile" label={screen==="review"?"Payment review":screen==="processing"?"Processing...":screen==="success"?"Confirmed":"Failed"}>
        {screen==="review"&&<div style={{padding:20,display:"flex",flexDirection:"column",gap:16,flex:1}}>
          <div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="home" sz={12} c={T.textFaint}/><div style={{fontSize:11,color:T.textFaint,fontFamily:F}}>14 Kensington Gardens, London</div></div>
            <div style={{fontSize:28,fontWeight:800,color:T.textPrimary,fontFamily:M,letterSpacing:-1,marginTop:4}}>£1,850</div>
            <div style={{fontSize:12,color:T.textMuted,fontFamily:F,marginTop:2}}>Monthly rent · Due 1 Feb 2025</div>
          </div>
          <div style={{background:T.surfaceMuted,borderRadius:12,padding:12}}>
            <div style={{fontSize:9,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:8}}>PAYMENT METHOD</div>
            <div style={{display:"flex",gap:8}}>
              {[["card","card","Visa •••• 4242"],["bank","building","Open Banking"]].map(([m,ic,l])=>(
                <div key={m} onClick={()=>setMethod(m)} style={{flex:1,padding:8,borderRadius:10,border:`1.5px solid ${method===m?T.teal:T.border}`,background:method===m?`${T.teal}08`:"#fff",textAlign:"center",cursor:"pointer"}}>
                  <div style={{display:"flex",justifyContent:"center",marginBottom:3}}><Ic n={ic} sz={14} c={method===m?T.teal:T.textMuted}/></div>
                  <div style={{fontSize:11,fontWeight:600,color:method===m?T.teal:T.textMuted,fontFamily:F}}>{l}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="lock" sz={11} c={T.textFaint}/><div style={{fontSize:11,color:T.textFaint,fontFamily:F,lineHeight:1.5}}>Processed within 1 business day. Landlord notified on receipt.</div></div>
          <button onClick={()=>setScreen("processing")} style={{width:"100%",height:52,borderRadius:14,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,color:"#fff",border:"none",fontSize:16,fontWeight:700,fontFamily:F,cursor:"pointer",boxShadow:`0 4px 12px rgba(14,116,144,.35)`,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <Ic n="dollar" sz={18} c="#fff"/>Pay £1,850
          </button>
        </div>}
        {screen==="processing"&&<div style={{padding:24,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flex:1}}>
          <div style={{width:64,height:64,borderRadius:"50%",border:`3px solid ${T.teal}`,borderTopColor:"transparent",animation:"spin .8s linear infinite",marginBottom:20}}/>
          <div style={{fontSize:15,fontWeight:700,color:T.textPrimary,fontFamily:F,marginBottom:6}}>Processing payment</div>
          <div style={{fontSize:12,color:T.textMuted,fontFamily:F,textAlign:"center"}}>Verifying with your bank...</div>
          <div style={{marginTop:20,width:"100%",height:3,background:T.border,borderRadius:99,overflow:"hidden"}}>
            <div style={{height:"100%",width:"65%",background:T.teal,borderRadius:99}}/>
          </div>
        </div>}
        {screen==="success"&&<div style={{background:T.successSurface,flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,textAlign:"center"}}>
          <div style={{width:72,height:72,borderRadius:"50%",background:"#fff",border:`2px solid ${T.success}`,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:16}}><Ic n="checkCircle" sz={36} c={T.success}/></div>
          <div style={{fontSize:22,fontWeight:800,color:T.successText,fontFamily:F,letterSpacing:-.4,marginBottom:4}}>Payment confirmed</div>
          <div style={{fontSize:24,fontWeight:800,color:T.successText,fontFamily:M,marginBottom:8}}>£1,850</div>
          <div style={{fontSize:12,color:T.successText,fontFamily:F,marginBottom:4}}>1 Feb 2025 · 09:14</div>
          <div style={{fontSize:11,fontFamily:M,color:T.success,marginBottom:16}}>TXN-2025-0234</div>
          <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:16}}><Ic n="check" sz={12} c={T.success}/><div style={{fontSize:12,color:T.successText,fontFamily:F}}>Your landlord has been notified.</div></div>
          <button style={{width:"100%",height:44,borderRadius:12,background:"rgba(16,185,129,.15)",color:T.successText,border:`1px solid ${T.success}`,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Ic n="receipt" sz={14} c={T.successText}/>Download receipt
          </button>
        </div>}
        {screen==="failure"&&<div style={{padding:20,display:"flex",flexDirection:"column",gap:14,flex:1}}>
          <div style={{background:T.dangerSurface,borderRadius:12,padding:12,border:`1px solid ${T.danger}33`,display:"flex",gap:10,alignItems:"flex-start"}}>
            <Ic n="alertTri" sz={18} c={T.danger} style={{flexShrink:0,marginTop:1}}/>
            <div>
              <div style={{fontSize:13,fontWeight:600,color:T.dangerText,fontFamily:F}}>Payment declined</div>
              <div style={{fontSize:12,color:T.dangerText,fontFamily:F,marginTop:2,lineHeight:1.4}}>Your card was declined. Please check your details or try a different payment method.</div>
            </div>
          </div>
          <button style={{width:"100%",height:44,borderRadius:12,background:T.infoSurface,color:T.infoText,border:`1px solid ${T.info}33`,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Ic n="edit" sz={14} c={T.infoText}/>Change payment method
          </button>
          <button onClick={()=>setScreen("review")} style={{width:"100%",height:52,borderRadius:14,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,color:"#fff",border:"none",fontSize:16,fontWeight:700,fontFamily:F,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <Ic n="refresh" sz={16} c="#fff"/>Try again — Pay £1,850
          </button>
        </div>}
        <BottomNav items={[["home","Home",false],["key","Tenancy",false],["dollar","Pay",true],["wrench","Fix",false],["file","Docs",false]]}/>
      </Phone>
      <div style={{flex:1,maxWidth:380}}>
        <Crd>
          <div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:12}}>Flow design decisions</div>
          {[{title:"No navigation during processing",desc:"The processing screen does not navigate away. Navigating while a payment is in-flight creates anxiety. The user waits on the same screen.",ic:"lock"},{title:"Permanent success state",desc:"The confirmation screen replaces the payment form. It does not auto-redirect. The user must consciously navigate away — the permanence is part of the reassurance.",ic:"checkCircle"},{title:"Specific error language",desc:"'Your card was declined' not 'Payment failed'. The specific reason lets the user know what to do. Vague errors generate support tickets.",ic:"alertTri"},{title:"Three entry points, one flow",desc:"Home screen, push notification, and WhatsApp deep-link all land on the same review screen with the property address shown as context.",ic:"arrowRight"}].map(item=>(
            <div key={item.title} style={{marginBottom:12,paddingBottom:12,borderBottom:`1px solid ${T.border}`}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:3}}><Ic n={item.ic} sz={12} c={T.teal}/><div style={{fontSize:12,fontWeight:700,color:T.teal,fontFamily:F}}>{item.title}</div></div>
              <div style={{fontSize:12,color:T.textMuted,fontFamily:F,lineHeight:1.5}}>{item.desc}</div>
            </div>
          ))}
        </Crd>
      </div>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* MAINTENANCE                                                */
/* ─────────────────────────────────────────────────────────── */
function Maintenance(){
  const [step,setStep]=useState("list");
  const [cat,setCat]=useState(null);
  const [urg,setUrg]=useState(null);
  const CATS=[{v:"plumbing",ic:"zap",l:"Plumbing"},{v:"electrical",ic:"cpu",l:"Electrical"},{v:"heating",ic:"home",l:"Heating"},{v:"structural",ic:"building",l:"Structural"},{v:"pest",ic:"alertTri",l:"Pest Control"},{v:"appliances",ic:"settings",l:"Appliances"},{v:"doors",ic:"lock",l:"Doors/Windows"},{v:"other",ic:"wrench",l:"Other"}];
  return(<div>
    <SH title="Maintenance Flow" desc="Tenant submits in 4 steps. Category selection enables Kiki contractor matching. Agent triage ordered by urgency then days open — not configurable."/>
    <div style={{display:"flex",gap:8,marginBottom:24,flexWrap:"wrap"}}>
      {[["list","Request list"],["cat","Step 1: Category"],["detail","Step 2: Describe"],["priority","Step 3: Urgency"],["done","Step 4: Submitted"],["agent","Agent triage"]].map(([s,l])=>(
        <button key={s} onClick={()=>setStep(s)} style={{padding:"7px 14px",borderRadius:99,fontSize:12,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${step===s?T.teal:T.border}`,background:step===s?`${T.teal}12`:"#fff",color:step===s?T.teal:T.textMuted,transition:"all 150ms"}}>{l}</button>
      ))}
    </div>
    <div style={{display:"flex",gap:28,flexWrap:"wrap",alignItems:"flex-start"}}>
      <Phone title="Tenant Mobile" label={step}>
        {step==="list"&&<div style={{flex:1,display:"flex",flexDirection:"column"}}>
          <div style={{background:T.navy,padding:"24px 16px 14px"}}><div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}><Ic n="wrench" sz={16} c="#fff"/><div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:F}}>Maintenance</div></div><div style={{fontSize:11,color:"rgba(255,255,255,.5)",fontFamily:F}}>14 Kensington Gardens</div></div>
          <div style={{padding:12,flex:1}}>
            {[{cat:"Heating",s:"in_progress",c:"amber"},{cat:"Plumbing",s:"scheduled",c:"blue"}].map(r=>(
              <div key={r.cat} style={{background:"#fff",borderRadius:12,padding:12,marginBottom:8,border:`1px solid ${T.border}`,borderLeft:`3px solid ${r.c==="amber"?T.warning:T.info}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><div style={{display:"flex",alignItems:"center",gap:6}}><Ic n="wrench" sz={13} c={T.textMuted}/><span style={{fontSize:13,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{r.cat} issue</span></div><Bdg color={r.c}>{r.s.replace("_"," ")}</Bdg></div>
              </div>
            ))}
            <button onClick={()=>setStep("cat")} style={{width:"100%",height:52,borderRadius:14,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,color:"#fff",border:"none",fontSize:14,fontWeight:700,fontFamily:F,cursor:"pointer",marginTop:4,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
              <Ic n="plus" sz={16} c="#fff"/>Report new issue
            </button>
          </div>
          <BottomNav items={[["home","Home",false],["key","Tenancy",false],["dollar","Pay",false],["wrench","Fix",true],["file","Docs",false]]}/>
        </div>}
        {step==="cat"&&<div style={{padding:16,flex:1,display:"flex",flexDirection:"column"}}>
          <div style={{fontSize:15,fontWeight:700,color:T.textPrimary,fontFamily:F,marginBottom:4}}>What type of issue?</div>
          <div style={{fontSize:12,color:T.textMuted,fontFamily:F,marginBottom:14}}>Select the category that best describes the problem.</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,flex:1}}>
            {CATS.map(c=>(
              <div key={c.v} onClick={()=>setCat(c.v)} style={{borderRadius:12,border:`1.5px solid ${cat===c.v?T.teal:T.border}`,background:cat===c.v?`${T.teal}08`:"#fff",padding:"12px 8px",textAlign:"center",cursor:"pointer",transition:"all 150ms"}}>
                <div style={{display:"flex",justifyContent:"center",marginBottom:4}}><Ic n={c.ic} sz={22} c={cat===c.v?T.teal:T.navy}/></div>
                <div style={{fontSize:11,fontWeight:600,color:cat===c.v?T.teal:T.textPrimary,fontFamily:F}}>{c.l}</div>
              </div>
            ))}
          </div>
          <button onClick={()=>setStep("detail")} disabled={!cat} style={{width:"100%",height:52,borderRadius:14,background:cat?`linear-gradient(135deg,${T.teal},${T.tealLight})`:`${T.border}`,color:"#fff",border:"none",fontSize:14,fontWeight:700,fontFamily:F,cursor:cat?"pointer":"not-allowed",marginTop:14}}>Next</button>
        </div>}
        {step==="detail"&&<div style={{padding:16,flex:1,display:"flex",flexDirection:"column"}}>
          <div style={{fontSize:15,fontWeight:700,color:T.textPrimary,fontFamily:F,marginBottom:4}}>Describe the issue</div>
          <div style={{fontSize:12,color:T.textMuted,fontFamily:F,marginBottom:12}}>The more detail, the faster we can help.</div>
          <textarea placeholder="e.g. The kitchen tap has been dripping for 3 days. Water collecting under the sink." style={{flex:1,minHeight:80,padding:12,borderRadius:10,border:`1.5px solid ${T.border}`,fontSize:13,fontFamily:F,resize:"none",outline:"none",lineHeight:1.5,marginBottom:10}}/>
          <div style={{border:`1.5px dashed ${T.border}`,borderRadius:10,padding:12,textAlign:"center",background:T.surfaceMuted,marginBottom:10,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Ic n="camera" sz={16} c={T.textFaint}/><span style={{fontSize:13,fontFamily:F,color:T.textMuted}}>Add photos (optional)</span>
          </div>
          <button onClick={()=>setStep("priority")} style={{width:"100%",height:52,borderRadius:14,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,color:"#fff",border:"none",fontSize:14,fontWeight:700,fontFamily:F,cursor:"pointer"}}>Next</button>
        </div>}
        {step==="priority"&&<div style={{padding:16,flex:1,display:"flex",flexDirection:"column"}}>
          <div style={{fontSize:15,fontWeight:700,color:T.textPrimary,fontFamily:F,marginBottom:14}}>How urgent is this?</div>
          {[{v:"emergency",ic:"alertTri",l:"Emergency",d:"Immediate risk to safety or property",b:T.danger,c:"red"},{v:"urgent",ic:"clock",l:"Urgent",d:"Needs fixing within 24–48 hours",b:T.warning,c:"amber"},{v:"routine",ic:"checkCircle",l:"Routine",d:"Can wait up to 2 weeks",b:T.info,c:"blue"}].map(u=>(
            <div key={u.v} onClick={()=>setUrg(u.v)} style={{borderRadius:12,border:`1.5px solid ${urg===u.v?u.b:T.border}`,background:urg===u.v?`${u.b}10`:"#fff",padding:12,marginBottom:8,cursor:"pointer",transition:"all 150ms",display:"flex",gap:10,alignItems:"flex-start"}}>
              <Ic n={u.ic} sz={22} c={urg===u.v?u.b:T.textMuted} style={{flexShrink:0,marginTop:2}}/>
              <div><div style={{fontSize:13,fontWeight:700,color:urg===u.v?u.b:T.textPrimary,fontFamily:F}}>{u.l}</div><div style={{fontSize:11,color:T.textMuted,fontFamily:F,lineHeight:1.4,marginTop:2}}>{u.d}</div></div>
            </div>
          ))}
          <button onClick={()=>setStep("done")} disabled={!urg} style={{width:"100%",height:52,borderRadius:14,background:urg?`linear-gradient(135deg,${T.teal},${T.tealLight})`:`${T.border}`,color:"#fff",border:"none",fontSize:14,fontWeight:700,fontFamily:F,cursor:urg?"pointer":"not-allowed",marginTop:4}}>Submit request</button>
        </div>}
        {step==="done"&&<div style={{background:T.successSurface,flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,textAlign:"center"}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:12}}><Ic n="checkCircle" sz={48} c={T.success}/></div>
          <div style={{fontSize:18,fontWeight:800,color:T.successText,fontFamily:F,marginBottom:6}}>Request submitted</div>
          <div style={{fontSize:11,fontFamily:M,color:T.success,marginBottom:14}}>MNT-2025-0447</div>
          <div style={{textAlign:"left",width:"100%",background:"#fff",borderRadius:12,padding:14}}>
            <div style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F,marginBottom:8}}>WHAT HAPPENS NEXT</div>
            {["Confirmed within 2 hours","Qualified contractor assigned","Notified once scheduled"].map((s,i)=>(
              <div key={i} style={{display:"flex",gap:8,marginBottom:8,alignItems:"flex-start"}}>
                <div style={{width:18,height:18,borderRadius:"50%",background:T.successSurface,border:`1.5px solid ${T.success}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><span style={{fontSize:10,fontWeight:700,color:T.success,fontFamily:F}}>{i+1}</span></div>
                <span style={{fontSize:12,color:T.textSecondary,fontFamily:F,lineHeight:1.4}}>{s}</span>
              </div>
            ))}
          </div>
          <button onClick={()=>setStep("list")} style={{width:"100%",height:44,borderRadius:12,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,color:"#fff",border:"none",fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",marginTop:14,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Ic n="arrowRight" sz={14} c="#fff"/>Back to maintenance
          </button>
        </div>}
        {step==="agent"&&<div style={{flex:1,background:"#fff",padding:16}}>
          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8}}><Ic n="users" sz={14} c={T.teal}/><div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F}}>Agent triage view</div></div>
          <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>See full agent view in Role Dashboards.</div>
        </div>}
      </Phone>
      {step==="agent"&&<div style={{flex:1,maxWidth:560}}>
        <Crd>
          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><Ic n="wrench" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>MAINTENANCE TRIAGE — URGENCY THEN AGE</span></div>
          {[{urg:"emergency",cat:"Heating failure",addr:"14 Kensington Gardens",age:"4h",kikiMsg:"Classified: Heating — Boiler failure. Est. £150–400. Match: Reliable Gas Ltd",c:T.danger},{urg:"urgent",cat:"Plumbing leak",addr:"27 Victoria Crescent",age:"1d",kikiMsg:"Classified: Plumbing — Active leak. Est. £180–320. Match: A1 Plumbing",c:T.warning},{urg:"routine",cat:"Light fittings",addr:"8 Ocean View Rise",age:"3d",kikiMsg:"Classified: Electrical — Fittings replacement. Est. £80–120. Match: Swift Electric",c:T.info}].map(j=>(
            <div key={j.cat} style={{borderRadius:12,border:`1px solid ${T.border}`,borderLeft:`3px solid ${j.c}`,padding:12,marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <div>
                  <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:3}}><Ic n={j.urg==="emergency"?"alertTri":j.urg==="urgent"?"clock":"checkCircle"} sz={13} c={j.c}/><Bdg color={j.urg==="emergency"?"red":j.urg==="urgent"?"amber":"blue"}>{j.urg}</Bdg><span style={{fontSize:13,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{j.cat}</span></div>
                  <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="pin" sz={11} c={T.textFaint}/><span style={{fontSize:12,color:T.textMuted,fontFamily:F}}>{j.addr} · {j.age} ago</span></div>
                </div>
              </div>
              <div style={{marginBottom:8}}><KikiCard state="output" msg={j.kikiMsg}/></div>
              <div style={{display:"flex",gap:8}}>
                <Btn v="teal" s="sm" ic="users">Assign contractor</Btn>
                <Btn v="secondary" s="sm" ic="eye">View details</Btn>
              </div>
            </div>
          ))}
        </Crd>
      </div>}
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* MESSAGING                                                   */
/* ─────────────────────────────────────────────────────────── */
function Messaging(){
  const [conv,setConv]=useState(0);
  const CONVS=[{name:"Sarah Chen (Agent)",ctx:"tenancy",ic:"users",last:"Your viewing has been confirmed...",unread:2,time:"2m"},{name:"A1 Plumbing",ctx:"maintenance",ic:"wrench",last:"I'm on my way, arriving at 10:30",unread:0,time:"1h"},{name:"Whitfield Estate",ctx:"general",ic:"building",last:"Please review the updated inventory",unread:1,time:"Yesterday"}];
  const MSGS=[{sender:"them",text:"Hi, just confirming your viewing at 14 Kensington Gardens is scheduled for tomorrow at 10am. Please let me know if you need to reschedule.",time:"09:32"},{sender:"me",text:"Perfect, I'll be there at 10. Looking forward to it!",time:"09:45"},{sender:"them",text:"Great! The property manager will meet you there. Here's the access code for the key safe: 4821.",time:"09:46"},{sender:"me",text:"Thanks, I'll see you then.",time:"09:52"}];
  const ctxC={tenancy:T.teal,maintenance:T.warning,general:T.info};
  return(<div>
    <SH title="Messaging Module" desc="Two-panel desktop, full-screen stack mobile. Every conversation has a context tag. Attachments carry semantic metadata."/>
    <div style={{display:"grid",gridTemplateColumns:"300px 1fr",gap:0,borderRadius:16,overflow:"hidden",border:`1px solid ${T.border}`,height:480}}>
      <div style={{background:T.surfaceRaised,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column"}}>
        <div style={{padding:"14px 14px 8px",borderBottom:`1px solid ${T.border}`}}>
          <div style={{fontSize:14,fontWeight:700,color:T.navy,fontFamily:F}}>Messages</div>
          <div style={{marginTop:8,position:"relative"}}>
            <div style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)"}}><Ic n="search" sz={13} c={T.textFaint}/></div>
            <input placeholder="Search conversations..." style={{width:"100%",height:34,paddingLeft:30,paddingRight:10,borderRadius:8,border:`1px solid ${T.border}`,fontSize:12,fontFamily:F,background:"#fff",outline:"none",boxSizing:"border-box"}}/>
          </div>
        </div>
        <div style={{overflowY:"auto",flex:1}}>
          {CONVS.map((c,i)=>(
            <div key={i} onClick={()=>setConv(i)} style={{padding:"12px 14px",cursor:"pointer",background:conv===i?"#fff":T.surfaceRaised,borderBottom:`1px solid ${T.border}`,display:"flex",gap:10,transition:"background 100ms"}}>
              <div style={{width:38,height:38,borderRadius:10,background:`linear-gradient(135deg,${T.navy},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,position:"relative"}}>
                <Ic n={c.ic} sz={16} c="#fff"/>
                {c.unread>0&&<div style={{position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:T.danger,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:9,color:"#fff",fontWeight:700}}>{c.unread}</span></div>}
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:2}}><span style={{fontSize:12,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{c.name}</span><span style={{fontSize:10,color:T.textFaint,fontFamily:F,flexShrink:0}}>{c.time}</span></div>
                <div style={{display:"flex",gap:5,alignItems:"center"}}>
                  <span style={{fontSize:9,fontWeight:700,padding:"1px 6px",borderRadius:99,background:`${ctxC[c.ctx]}18`,color:ctxC[c.ctx],fontFamily:F,flexShrink:0,textTransform:"uppercase",letterSpacing:"0.06em"}}>{c.ctx}</span>
                  <span style={{fontSize:11,color:T.textMuted,fontFamily:F,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.last}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",background:"#fff"}}>
        <div style={{padding:"12px 16px",borderBottom:`1px solid ${T.border}`,display:"flex",gap:10,alignItems:"center"}}>
          <div style={{width:36,height:36,borderRadius:10,background:`linear-gradient(135deg,${T.navy},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center"}}><Ic n={CONVS[conv].ic} sz={16} c="#fff"/></div>
          <div>
            <div style={{fontSize:13,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{CONVS[conv].name}</div>
            <div style={{display:"flex",gap:4,alignItems:"center"}}><div style={{width:6,height:6,borderRadius:"50%",background:T.success}}/><span style={{fontSize:11,color:T.textMuted,fontFamily:F}}>Online · </span><span style={{fontSize:9,padding:"1px 6px",borderRadius:99,background:`${ctxC[CONVS[conv].ctx]}18`,color:ctxC[CONVS[conv].ctx],fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",fontFamily:F}}>{CONVS[conv].ctx}</span></div>
          </div>
          <div style={{marginLeft:"auto",display:"flex",gap:8}}><Ic n="phone" sz={18} c={T.textMuted}/><Ic n="settings" sz={18} c={T.textMuted}/></div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"14px 16px",display:"flex",flexDirection:"column",gap:10,background:T.surfaceMuted}}>
          <div style={{textAlign:"center",fontSize:11,color:T.textFaint,fontFamily:F,marginBottom:4}}>Today</div>
          {MSGS.map((m,i)=>(
            <div key={i} style={{display:"flex",justifyContent:m.sender==="me"?"flex-end":"flex-start"}}>
              <div style={{maxWidth:"72%",background:m.sender==="me"?T.teal:"#fff",borderRadius:m.sender==="me"?"14px 14px 4px 14px":"14px 14px 14px 4px",padding:"10px 14px",boxShadow:"0 1px 3px rgba(0,0,0,.06)"}}>
                <div style={{fontSize:13,color:m.sender==="me"?"#fff":T.textPrimary,fontFamily:F,lineHeight:1.5}}>{m.text}</div>
                <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:4,marginTop:4}}>
                  <span style={{fontSize:10,color:m.sender==="me"?"rgba(255,255,255,.6)":T.textFaint,fontFamily:F}}>{m.time}</span>
                  {m.sender==="me"&&<Ic n="check" sz={11} c="rgba(255,255,255,.6)"/>}
                </div>
              </div>
            </div>
          ))}
          <div style={{background:"#fff",borderRadius:"14px 14px 14px 4px",padding:"10px 14px",border:`1px solid ${T.border}`,maxWidth:"72%"}}>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <div style={{width:36,height:36,borderRadius:8,background:T.infoSurface,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic n="file" sz={18} c={T.info}/></div>
              <div><div style={{fontSize:12,fontWeight:600,color:T.textPrimary,fontFamily:F}}>EPC Certificate.pdf</div><div style={{fontSize:10,color:T.textFaint,fontFamily:F}}>Energy Performance · Rating B</div></div>
            </div>
          </div>
          <div style={{display:"flex",gap:4,alignItems:"center",padding:"4px 0"}}>
            {[0,1,2].map(i=><div key={i} style={{width:6,height:6,borderRadius:"50%",background:T.textFaint,animation:`bounce .8s ease-in-out ${i*.2}s infinite`}}/>)}
            <span style={{fontSize:11,color:T.textFaint,fontFamily:F,marginLeft:6}}>Sarah is typing...</span>
          </div>
        </div>
        <div style={{padding:"10px 14px",borderTop:`1px solid ${T.border}`,display:"flex",gap:8,alignItems:"flex-end"}}>
          <div style={{flex:1,background:T.surfaceMuted,borderRadius:12,border:`1px solid ${T.border}`,padding:"10px 14px",fontSize:13,fontFamily:F,color:T.textFaint}}>Type a message...</div>
          <button style={{width:40,height:40,borderRadius:12,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,border:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic n="send" sz={16} c="#fff"/></button>
        </div>
      </div>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* CRM PIPELINE                                               */
/* ─────────────────────────────────────────────────────────── */
function CrmPipeline(){
  const STAGES=[{s:"New",c:"slate"},{s:"Contacted",c:"blue"},{s:"Qualified",c:"purple"},{s:"Proposal",c:"amber"},{s:"Negotiating",c:"teal"},{s:"Closed",c:"green"}];
  const LEADS={New:[{n:"James Whitfield",p:"14 Kensington Gdns",score:87,t:"2h ago"},{n:"Amara Diallo",p:"Riverside — New Build",score:72,t:"4h ago"},{n:"Chen Wei",p:"27 Victoria Cres",score:54,t:"1d ago"}],Contacted:[{n:"Priya Sharma",p:"8 Ocean View Rise",score:91,t:"30m ago"},{n:"David Okonkwo",p:"52 Maple Ave",score:68,t:"2h ago"}],Qualified:[{n:"Sarah Johnson",p:"14 Kensington Gdns",score:95,t:"5m ago"},{n:"Mike Torres",p:"Riverside — 2B",score:82,t:"1h ago"}],Proposal:[{n:"Emma Clarke",p:"27 Victoria Cres",score:78,t:"2h ago"}],Negotiating:[{n:"Robert Kim",p:"14 Kensington Gdns",score:88,t:"Yesterday"}],Closed:[]};
  const scoreDot=s=>s>=70?T.danger:s>=50?T.warning:T.success;
  return(<div>
    <SH title="CRM Pipeline" desc="Kanban view. Leads sorted by Kiki AI score — hottest first. Score dot: red=hot (>70), amber=warm (>50), green=cool. One-click contact from card."/>
    <div style={{display:"flex",gap:12,overflowX:"auto",paddingBottom:16}}>
      {STAGES.map(({s,c})=>(
        <div key={s} style={{minWidth:210,flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8,padding:"0 2px"}}>
            <Bdg color={c}>{s}</Bdg>
            <span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>{(LEADS[s]||[]).length}</span>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:8,minHeight:120}}>
            {(LEADS[s]||[]).map((lead,i)=>(
              <div key={i} style={{background:"#fff",borderRadius:12,padding:12,border:`1px solid ${T.border}`,cursor:"pointer",transition:"all 200ms"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
                  <div style={{fontSize:13,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{lead.n}</div>
                  <div style={{display:"flex",alignItems:"center",gap:4}}>
                    <div style={{width:8,height:8,borderRadius:"50%",background:scoreDot(lead.score)}}/>
                    <span style={{fontSize:10,fontFamily:M,color:T.textFaint}}>{lead.score}</span>
                  </div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:8}}><Ic n="home" sz={11} c={T.textFaint}/><span style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{lead.p}</span></div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:10,color:T.textFaint,fontFamily:F}}>{lead.t}</span>
                  <div style={{display:"flex",gap:4}}>
                    {[["phone","Call"],["chat","Message"],["mail","Email"]].map(([ic,lbl])=>(
                      <button key={lbl} title={lbl} style={{background:T.surfaceMuted,border:"none",borderRadius:6,width:26,height:26,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <Ic n={ic} sz={11} c={T.textMuted}/>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
            {!(LEADS[s]||[]).length&&<div style={{border:`1.5px dashed ${T.border}`,borderRadius:12,padding:16,textAlign:"center"}}><span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>No leads</span></div>}
          </div>
        </div>
      ))}
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* E-SIGNING                                                   */
/* ─────────────────────────────────────────────────────────── */
function ESigning(){
  const [step,setStep]=useState(0);
  const STEPS=["Review","Signature","Confirm","Complete"];
  return(<div>
    <SH title="E-Signing Flow" desc="Full-screen document context — no navigation chrome. Required fields highlighted yellow. Blockchain hash on completion. Solemn register throughout."/>
    <div style={{display:"flex",gap:10,marginBottom:20}}>
      {STEPS.map((s,i)=><button key={s} onClick={()=>setStep(i)} style={{padding:"7px 14px",borderRadius:99,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${step===i?T.teal:T.border}`,background:step===i?`${T.teal}12`:"#fff",color:step===i?T.teal:T.textMuted,transition:"all 150ms"}}>{i+1}. {s}</button>)}
    </div>
    {step===0&&<div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:16}}>
      <Crd>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:10}}><Ic n="file" sz={14} c={T.textMuted}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>ASSURED SHORTHOLD TENANCY — PAGE 1 OF 12</span></div>
        <div style={{background:T.surfaceMuted,borderRadius:10,padding:16,fontFamily:F,fontSize:13,lineHeight:1.7,color:T.textSecondary,marginBottom:12}}>
          <div style={{fontWeight:700,color:T.textPrimary,marginBottom:8}}>ASSURED SHORTHOLD TENANCY AGREEMENT</div>
          <p>This Agreement is made on <strong>1 February 2025</strong> between <strong>Whitfield Estate Ltd</strong> ("the Landlord") and <strong>James Whitfield</strong> ("the Tenant") for the property known as <strong>14 Kensington Gardens, London, W8 4PT</strong>.</p>
          <div style={{background:"rgba(245,158,11,.15)",border:`1px solid ${T.warning}`,borderRadius:6,padding:"8px 12px",margin:"10px 0",display:"flex",gap:8,alignItems:"flex-start"}}>
            <Ic n="sign" sz={14} c={T.warning} style={{flexShrink:0,marginTop:1}}/><span style={{fontSize:12,color:T.warningText}}>Required: Tenant signature at bottom of this page</span>
          </div>
          <p><strong>1. Term</strong> The tenancy shall commence on 1 February 2025 and end on 31 January 2026, being a fixed term of 12 months...</p>
          <p><strong>2. Rent</strong> The rent is £1,850 per calendar month, payable in advance on the 1st day of each month...</p>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="info" sz={12} c={T.textFaint}/><span style={{fontSize:12,color:T.textMuted,fontFamily:F}}>Page 1 of 12 · 2 signatures required</span></div>
          <Btn v="teal" onClick={()=>setStep(1)} ic="sign">Add signature</Btn>
        </div>
      </Crd>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        <Crd>
          <div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:10}}>Signing parties</div>
          {[{name:"James Whitfield",role:"Tenant",status:"pending"},{name:"Whitfield Estate Ltd",role:"Landlord",status:"signed"}].map(p=>(
            <div key={p.name} style={{display:"flex",gap:8,alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${T.border}`}}>
              <div style={{width:32,height:32,borderRadius:8,background:`linear-gradient(135deg,${T.navy},${T.teal})`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic n="user" sz={14} c="#fff"/></div>
              <div style={{flex:1}}><div style={{fontSize:12,fontWeight:600,color:T.textPrimary,fontFamily:F}}>{p.name}</div><div style={{fontSize:10,color:T.textMuted,fontFamily:F}}>{p.role}</div></div>
              <Bdg color={p.status==="signed"?"green":"amber"}>{p.status}</Bdg>
            </div>
          ))}
        </Crd>
        <Crd><div style={{display:"flex",gap:8,alignItems:"flex-start"}}><Ic n="lock" sz={14} c={T.textMuted} style={{flexShrink:0,marginTop:1}}/><div style={{fontSize:12,color:T.textMuted,fontFamily:F,lineHeight:1.6}}>This document is encrypted and stored on the nextroof blockchain. The signed PDF will be available immediately upon completion.</div></div></Crd>
      </div>
    </div>}
    {step===1&&<Crd p={24}>
      <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:4}}>Add your signature</div>
      <div style={{fontSize:13,color:T.textMuted,fontFamily:F,marginBottom:20}}>Draw your signature below, or type your name to generate one.</div>
      <div style={{border:`2px dashed ${T.border}`,borderRadius:12,height:140,background:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:16,position:"relative"}}>
        <div style={{fontSize:30,fontStyle:"italic",color:T.textFaint,fontFamily:"Georgia,serif"}}>James Whitfield</div>
        <div style={{position:"absolute",bottom:8,right:12,display:"flex",alignItems:"center",gap:4}}><Ic n="edit" sz={12} c={T.textFaint}/><span style={{fontSize:10,color:T.textFaint,fontFamily:F}}>or draw above</span></div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <Btn v="secondary" ic="refresh">Clear</Btn>
        <Btn v="teal" full ic="arrowRight" onClick={()=>setStep(2)}>Apply signature</Btn>
      </div>
    </Crd>}
    {step===2&&<Crd p={24}>
      <div style={{fontSize:16,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:4}}>Review and confirm</div>
      <div style={{fontSize:13,color:T.textMuted,fontFamily:F,marginBottom:16}}>By clicking "Sign document" you confirm your signature is legally binding.</div>
      <div style={{background:T.warningSurface,borderRadius:12,padding:14,border:`1px solid ${T.warning}33`,marginBottom:16,display:"flex",gap:10,alignItems:"flex-start"}}>
        <Ic n="alertTri" sz={18} c={T.warning} style={{flexShrink:0,marginTop:1}}/>
        <div style={{fontSize:13,color:T.warningText,fontFamily:F,lineHeight:1.5}}>This action is final. Once signed, the document cannot be modified. Ensure you have read all 12 pages before proceeding.</div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <Btn v="secondary" onClick={()=>setStep(1)} ic="arrowRight">Edit signature</Btn>
        <Btn v="teal" s="lg" full ic="sign" onClick={()=>setStep(3)}>Sign document</Btn>
      </div>
    </Crd>}
    {step===3&&<div style={{background:T.successSurface,borderRadius:18,padding:40,textAlign:"center",border:`1px solid ${T.success}33`}}>
      <div style={{display:"flex",justifyContent:"center",marginBottom:16}}><Ic n="checkCircle" sz={56} c={T.success}/></div>
      <div style={{fontSize:24,fontWeight:800,color:T.successText,fontFamily:F,letterSpacing:-.5,marginBottom:8}}>Document fully signed</div>
      <div style={{fontSize:14,color:T.successText,fontFamily:F,marginBottom:20}}>All parties have signed. The signed PDF has been sent to your email.</div>
      <div style={{background:"#fff",borderRadius:14,padding:16,marginBottom:20,display:"inline-block",textAlign:"left",minWidth:360}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><Ic n="link" sz={14} c={T.teal}/><span style={{fontSize:10,fontWeight:700,color:T.textFaint,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>BLOCKCHAIN VERIFICATION</span></div>
        <div style={{fontFamily:M,fontSize:11,color:T.textPrimary,wordBreak:"break-all"}}>0x4a2f8c1e3b9d7a0f...e2c5</div>
        <div style={{fontSize:11,color:T.textFaint,fontFamily:F,marginTop:4}}>Immutable record · Verified 1 Feb 2025 09:17</div>
      </div>
      <div style={{display:"flex",gap:10,justifyContent:"center"}}>
        <Btn v="teal" s="lg" ic="file">Download signed PDF</Btn>
        <Btn v="secondary" s="lg" ic="eye" onClick={()=>setStep(0)}>View document</Btn>
      </div>
    </div>}
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* KIKI AI                                                     */
/* ─────────────────────────────────────────────────────────── */
function KikiAI(){
  const [state,setState]=useState("output");
  return(<div>
    <SH title="Kiki AI States" desc="AI outputs appear in context — never in a separate module. Purple = Kiki. Four states. Every output explains itself in plain language, not just a number."/>
    <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
      {["processing","output","error","inline"].map(s=>(
        <button key={s} onClick={()=>setState(s)} style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:99,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${state===s?T.purple:T.border}`,background:state===s?`${T.purple}12`:"#fff",color:state===s?T.purple:T.textMuted,transition:"all 150ms"}}>
          <Ic n="sparkle" sz={13} c={state===s?T.purple:T.textMuted}/>{s.charAt(0).toUpperCase()+s.slice(1)}
        </button>
      ))}
    </div>
    {state==="processing"&&<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16}}>
      {[{ctx:"Analysing tenancy history",proc:"Checking 18 months of payment records..."},{ctx:"Screening applicant",proc:"Running affordability and risk checks..."},{ctx:"Generating listing copy",proc:"Crafting SEO-optimised description..."}].map(({ctx,proc})=>(
        <Crd key={ctx}><div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:8}}>{ctx}</div><KikiCard state="processing" proc={proc}/></Crd>
      ))}
    </div>}
    {state==="output"&&<div style={{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:16}}>
      {[{t:"Arrears risk prediction",m:"Risk band: High — tenant income covers 2.1× rent (below 2.5× threshold). Open banking shows irregular income in last 60 days. Recommend formal notice if payment missed again."},{t:"Listing intelligence score",m:"Quality score: 87/100. Missing: virtual tour (−8 pts), EPC (−5 pts). Add 3 more bedroom photos. Predicted time to let: 12 days at this quality level."},{t:"Lead scoring — James Whitfield",m:"Score: 91 (Hot). Viewed 5 properties in your portfolio in 72h. Budget matches listings. High intent — call within 2 hours to prevent going cold."},{t:"Tenant screening",m:"Affordability: Pass (3.1× income). Credit: Pass. Right to rent: Confirmed. Open banking: Stable income 18 months. Risk band: Low. Proceed to tenancy offer."}].map(k=>(
        <Crd key={k.t}><div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:8}}>{k.t}</div><KikiCard state="output" msg={k.m}/></Crd>
      ))}
    </div>}
    {state==="error"&&<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16}}>
      {[{t:"Valuation",r:"No comparable sales in this area in the last 6 months."},{t:"Screening",r:"Open banking connection timed out. Retry or request manual bank statements."},{t:"Contract analysis",r:"Document format not supported."}].map(({t,r})=>(
        <Crd key={t}><div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:8}}>{t}</div><KikiCard state="error"/><div style={{fontSize:12,color:T.dangerText,fontFamily:F,marginTop:8}}>{r}</div><div style={{marginTop:8}}><Btn v="secondary" s="sm" ic="refresh">Retry</Btn></div></Crd>
      ))}
    </div>}
    {state==="inline"&&<Crd>
      <div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:12}}>Inline AI badges — appear beside AI-generated values with tooltip on hover</div>
      {[{label:"Estimated property value",value:"£485,000",note:"±£22k · 94% confidence"},{label:"Lead quality score",value:"91/100"},{label:"Listing quality score",value:"87/100 · Good"},{label:"Tenant risk band",value:"Low risk"}].map(item=>(
        <div key={item.label} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
          <div style={{flex:1,fontSize:13,color:T.textMuted,fontFamily:F}}>{item.label}</div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:14,fontWeight:700,color:T.textPrimary,fontFamily:M}}>{item.value}</span>
            <span title="Generated by Kiki AI — click for full analysis" style={{background:T.purpleSurface,color:T.purple,fontSize:9,fontWeight:700,padding:"2px 6px",borderRadius:99,fontFamily:F,cursor:"pointer",letterSpacing:"0.08em",textTransform:"uppercase",display:"flex",alignItems:"center",gap:3}}>
              <Ic n="sparkle" sz={9} c={T.purple}/>AI
            </span>
          </div>
          {item.note&&<div style={{fontSize:11,color:T.textFaint,fontFamily:F}}>{item.note}</div>}
        </div>
      ))}
    </Crd>}
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* COMPLIANCE                                                  */
/* ─────────────────────────────────────────────────────────── */
function Compliance(){
  return(<div>
    <SH title="Compliance Module" desc="Traffic-light table. Emergency at top with red border, urgent amber, routine blue. Ordered by urgency then days overdue — this ordering is not configurable."/>
    <Crd>
      {[{group:"OVERDUE",c:T.danger,bg:T.dangerSurface,ic:"alertTri",items:[{prop:"14 Kensington Gdns",doc:"Gas Safety Certificate",exp:"31 Dec 2024",days:32},{prop:"52 Maple Avenue",doc:"EPC Rating",exp:"15 Jan 2025",days:17}]},{group:"DUE WITHIN 30 DAYS",c:T.warning,bg:T.warningSurface,ic:"clock",items:[{prop:"27 Victoria Cres",doc:"Electrical Report",exp:"28 Feb 2025",days:-12},{prop:"8 Ocean View Rise",doc:"HMO Licence",exp:"15 Mar 2025",days:-27}]},{group:"COMPLIANT",c:T.success,bg:T.successSurface,ic:"checkCircle",items:[{prop:"Riverside Gardens",doc:"Gas Safety Certificate",exp:"14 Nov 2025",days:-287},{prop:"The Pines",doc:"EPC Rating",exp:"3 Aug 2026",days:-549}]}].map(section=>(
        <div key={section.group} style={{marginBottom:20}}>
          <div style={{background:section.bg,borderRadius:"10px 10px 0 0",padding:"8px 14px",border:`1px solid ${section.c}33`,display:"flex",alignItems:"center",gap:6}}>
            <Ic n={section.ic} sz={13} c={section.c}/>
            <span style={{fontSize:10,fontWeight:700,color:section.c,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>{section.group}</span>
          </div>
          <div style={{border:`1px solid ${section.c}33`,borderTop:"none",borderRadius:"0 0 10px 10px",overflow:"hidden"}}>
            {section.items.map((item,i)=>(
              <div key={item.prop} style={{display:"flex",alignItems:"center",padding:"12px 14px",background:i%2===0?"#fff":T.surfaceRaised,borderBottom:i<section.items.length-1?`1px solid ${T.border}`:"none",borderLeft:`3px solid ${section.c}`}}>
                <div style={{flex:1,fontFamily:F}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}><Ic n="pin" sz={12} c={T.textFaint}/><span style={{fontSize:13,fontWeight:600,color:T.textPrimary}}>{item.prop}</span></div>
                  <div style={{display:"flex",alignItems:"center",gap:4}}><Ic n="file" sz={11} c={T.textFaint}/><span style={{fontSize:11,color:T.textMuted}}>{item.doc}</span></div>
                </div>
                <div style={{textAlign:"right",marginRight:16,fontFamily:F}}>
                  <div style={{fontSize:12,fontWeight:600,color:section.c,fontFamily:M}}>{item.exp}</div>
                  <div style={{fontSize:11,color:T.textFaint}}>{item.days>0?`${item.days} days overdue`:`Due in ${Math.abs(item.days)} days`}</div>
                </div>
                <Btn v={section.group==="OVERDUE"?"danger":"secondary"} s="sm" ic={section.group==="OVERDUE"?"alertTri":section.group==="DUE WITHIN 30 DAYS"?"refresh":"eye"}>
                  {section.group==="OVERDUE"?"Renew now":section.group==="DUE WITHIN 30 DAYS"?"Renew":"View"}
                </Btn>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Crd>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* COMMAND PALETTE                                            */
/* ─────────────────────────────────────────────────────────── */
function CommandPalette(){
  const [q,setQ]=useState("");
  const [active,setActive]=useState(0);
  const RESULTS=[
    {group:"Properties",ic:"home",items:[{label:"14 Kensington Gardens, London",sub:"3 bed · Active tenancy",ic:"home"},{label:"27 Victoria Crescent, Manchester",sub:"2 bed · Available",ic:"home"}]},
    {group:"Leads",ic:"users",items:[{label:"James Whitfield",sub:"Hot lead · Score 91 · Qualified",ic:"users"},{label:"Amara Diallo",sub:"Warm lead · Score 72 · New",ic:"users"}]},
    {group:"Tenancies",ic:"key",items:[{label:"T-2025-0847",sub:"14 Kensington Gdns · Active",ic:"key"}]},
    {group:"Actions",ic:"zap",items:[{label:"Add new lead",sub:"Create CRM record",ic:"plus"},{label:"List a property",sub:"Start property listing",ic:"home"},{label:"Schedule viewing",sub:"Book a viewing slot",ic:"key"}]},
  ];
  return(<div>
    <SH title="Command Palette ⌘K" desc="Always available. Instant results across all modules. Full keyboard navigation. Results grouped by type with visual icons."/>
    <div style={{position:"relative",maxWidth:640,margin:"0 auto"}}>
      <div style={{background:"rgba(15,41,66,.45)",backdropFilter:"blur(4px)",borderRadius:18,padding:16}}>
        <div style={{background:"#fff",borderRadius:14,boxShadow:"0 20px 60px rgba(0,0,0,.2), 0 4px 16px rgba(0,0,0,.1)"}}>
          <div style={{padding:14,borderBottom:`1px solid ${T.border}`,display:"flex",gap:10,alignItems:"center"}}>
            <Ic n="search" sz={18} c={T.textFaint}/>
            <input value={q} onChange={e=>setQ(e.target.value)}
              placeholder="Search nextroof — properties, leads, tenancies, or type a command..."
              style={{flex:1,border:"none",outline:"none",fontSize:15,fontFamily:F,color:T.textPrimary,background:"transparent"}}
              autoFocus/>
            <kbd style={{background:T.surfaceMuted,border:`1px solid ${T.border}`,borderRadius:6,padding:"3px 7px",fontSize:11,color:T.textFaint,fontFamily:M}}>ESC</kbd>
          </div>
          <div style={{padding:"8px 0",maxHeight:340,overflowY:"auto"}}>
            {RESULTS.map(group=>(
              <div key={group.group}>
                <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 14px 4px"}}><Ic n={group.ic} sz={11} c={T.textFaint}/><span style={{fontSize:10,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",color:T.textFaint,fontFamily:F}}>{group.group}</span></div>
                {group.items.map((item,i)=>{
                  const gi=RESULTS.slice(0,RESULTS.indexOf(group)).reduce((s,g)=>s+g.items.length,0)+i;
                  return(<div key={item.label} onClick={()=>setActive(gi)} style={{display:"flex",gap:10,alignItems:"center",padding:"9px 14px",background:active===gi?T.surfaceMuted:"transparent",borderLeft:active===gi?`2px solid ${T.teal}`:"2px solid transparent",cursor:"pointer",transition:"all 100ms"}}>
                    <div style={{width:32,height:32,borderRadius:8,background:active===gi?`${T.teal}12`:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                      <Ic n={item.ic} sz={15} c={active===gi?T.teal:T.textMuted}/>
                    </div>
                    <div style={{flex:1}}>
                      <div style={{fontSize:13,fontWeight:active===gi?600:400,color:T.textPrimary,fontFamily:F}}>{item.label}</div>
                      <div style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{item.sub}</div>
                    </div>
                    {active===gi&&<kbd style={{background:T.teal,color:"#fff",borderRadius:6,padding:"3px 7px",fontSize:11,fontFamily:M,flexShrink:0}}>↵</kbd>}
                  </div>);
                })}
              </div>
            ))}
          </div>
          <div style={{padding:"8px 14px",borderTop:`1px solid ${T.border}`,display:"flex",gap:16}}>
            {[["↑↓","Navigate"],["↵","Open"],["ESC","Close"]].map(([k,l])=>(
              <div key={k} style={{display:"flex",gap:4,alignItems:"center"}}>
                <kbd style={{background:T.surfaceMuted,border:`1px solid ${T.border}`,borderRadius:4,padding:"2px 6px",fontSize:11,fontFamily:M,color:T.textFaint}}>{k}</kbd>
                <span style={{fontSize:11,color:T.textFaint,fontFamily:F}}>{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* MULTI-MARKET                                               */
/* ─────────────────────────────────────────────────────────── */
function MultiMarket(){
  const [market,setMarket]=useState("UK");
  const MKTS={UK:{flag:"GB",currency:"£",code:"GBP",rent:"1,850",dep:"8,500",yield:"4.8",date:"14 Feb 2025"},NG:{flag:"NG",currency:"₦",code:"NGN",rent:"2,800,000",dep:"5,600,000",yield:"6.2",date:"14/02/2025"},GH:{flag:"GH",currency:"₵",code:"GHS",rent:"8,400",dep:"16,800",yield:"5.5",date:"14 Feb 2025"},KE:{flag:"KE",currency:"KSh",code:"KES",rent:"95,000",dep:"190,000",yield:"5.9",date:"14/02/2025"},ZA:{flag:"ZA",currency:"R",code:"ZAR",rent:"18,500",dep:"37,000",yield:"5.1",date:"2025-02-14"},AE:{flag:"AE",currency:"AED",code:"AED",rent:"7,200",dep:"28,800",yield:"6.8",date:"14 Feb 2025"}};
  const m=MKTS[market];
  const FlagIcon=({code})=>(
    <div style={{width:28,height:20,borderRadius:3,border:`1px solid ${T.border}`,background:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
      <span style={{fontSize:10,fontWeight:700,color:T.textMuted,fontFamily:M}}>{code}</span>
    </div>
  );
  return(<div>
    <SH title="Multi-Market Design" desc="Six markets, one design system. Currency, locale, and date format adapt automatically. No US-format MM/DD/YYYY anywhere in the platform."/>
    <div style={{display:"flex",gap:8,marginBottom:24,flexWrap:"wrap"}}>
      {Object.entries(MKTS).map(([k,v])=>(
        <button key={k} onClick={()=>setMarket(k)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 14px",borderRadius:99,fontSize:13,fontWeight:600,fontFamily:F,cursor:"pointer",border:`1.5px solid ${market===k?T.teal:T.border}`,background:market===k?`${T.teal}12`:"#fff",color:market===k?T.teal:T.textMuted,transition:"all 150ms"}}>
          <FlagIcon code={k}/>{k}
        </button>
      ))}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
      <Crd>
        <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:16,paddingBottom:16,borderBottom:`1px solid ${T.border}`}}>
          <div style={{width:48,height:36,borderRadius:6,border:`1px solid ${T.border}`,background:T.surfaceMuted,display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{fontSize:14,fontWeight:800,color:T.textMuted,fontFamily:M}}>{market}</span></div>
          <div><div style={{fontSize:15,fontWeight:700,color:T.navy,fontFamily:F}}>{market} Market</div><div style={{fontSize:12,color:T.textMuted,fontFamily:F}}>{m.code} · Currency: {m.currency}</div></div>
        </div>
        {[["Monthly rent",`${m.currency}${m.rent}`],["Deposit held",`${m.currency}${m.dep}`],["Gross yield",`${m.yield}%`],["Date format",m.date]].map(([l,v])=>(
          <div key={l} style={{display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:`1px solid ${T.border}`}}>
            <div style={{display:"flex",alignItems:"center",gap:6}}><Ic n={l==="Gross yield"?"barChart":l==="Date format"?"clock":"dollar"} sz={12} c={T.textFaint}/><span style={{fontSize:13,color:T.textMuted,fontFamily:F}}>{l}</span></div>
            <span style={{fontSize:13,fontWeight:700,color:T.textPrimary,fontFamily:M}}>{v}</span>
          </div>
        ))}
      </Crd>
      <Crd>
        <div style={{fontSize:13,fontWeight:700,color:T.navy,fontFamily:F,marginBottom:12}}>Currency display rules</div>
        {[{label:"Inline with text",example:`"Monthly rent: ${m.currency}${m.rent}"`,ok:true},{label:"Table column (DM Mono)",example:`${m.currency}${m.rent}`,ok:true},{label:"Cross-market hint",example:`(approx. £${market==="UK"?"1,850":"1,200"})`,ok:true},{label:"Date format",example:m.date,ok:true},{label:"Never use",example:"$1,234 or 01/14/2025",ok:false}].map(r=>(
          <div key={r.label} style={{background:r.ok?T.surfaceMuted:T.dangerSurface,borderRadius:10,padding:"8px 12px",marginBottom:8,border:`1px solid ${r.ok?T.border:T.danger+"33"}`}}>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:3}}>{r.ok?<Ic n="check" sz={11} c={T.success}/>:<Ic n="xmark" sz={11} c={T.danger}/>}<div style={{fontSize:10,fontWeight:700,color:r.ok?T.textFaint:T.dangerText,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>{r.label}</div></div>
            <div style={{fontSize:13,fontFamily:M,color:r.ok?T.textPrimary:T.dangerText}}>{r.example}</div>
          </div>
        ))}
      </Crd>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* MOBILE FLOWS                                               */
/* ─────────────────────────────────────────────────────────── */
function MobileFlows(){
  return(<div>
    <SH title="Mobile Flows — All Platforms" desc="iOS and Android native patterns. Top-border pill active indicator. Safe area handling. Frosted glass bottom navigation."/>
    <div style={{display:"flex",gap:32,flexWrap:"wrap",justifyContent:"center"}}>
      <Phone title="Tenant — Rent paid" label="iOS · All rents cleared">
        <div style={{display:"flex",flexDirection:"column",flex:1}}>
          <div style={{background:T.navy,padding:"28px 16px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div><div style={{fontSize:10,color:"rgba(255,255,255,.5)",fontFamily:F}}>Good morning,</div><div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:F}}>Emma</div></div>
            <Ic n="bell" sz={20} c="rgba(255,255,255,.6)"/>
          </div>
          <div style={{flex:1,background:T.surfaceMuted,padding:12,overflowY:"auto"}}>
            <div style={{background:T.successSurface,borderRadius:14,padding:14,border:`1.5px solid ${T.success}33`,marginBottom:10}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><Ic n="checkCircle" sz={14} c={T.success}/><span style={{fontSize:9,fontWeight:700,color:T.successText,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:F}}>RENT PAID</span></div>
              <div style={{fontSize:24,fontWeight:800,color:T.successText,fontFamily:M,letterSpacing:-1,margin:"4px 0"}}>£1,850</div>
              <div style={{fontSize:10,color:T.successText,fontFamily:F}}>Paid 1 Feb 2025</div>
              <button style={{marginTop:8,width:"100%",height:34,borderRadius:10,background:"rgba(16,185,129,.15)",color:T.successText,border:`1px solid ${T.success}`,fontSize:12,fontWeight:600,fontFamily:F,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:4}}>
                <Ic n="receipt" sz={12} c={T.successText}/>View receipt
              </button>
            </div>
            <Crd p={12}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}><Ic n="home" sz={13} c={T.textMuted}/><div style={{fontSize:11,fontWeight:600,color:T.textPrimary,fontFamily:F}}>Tenancy — Active</div></div>
              <div style={{fontSize:10,color:T.textFaint,fontFamily:F}}>14 Kensington Gardens · Ends 31 Jan 2026</div>
            </Crd>
          </div>
          <BottomNav items={[["home","Home",true],["key","Tenancy",false],["dollar","Pay",false],["wrench","Fix",false],["file","Docs",false]]}/>
        </div>
      </Phone>
      <Phone title="Contractor — Job board" label="Android · Available jobs">
        <div style={{display:"flex",flexDirection:"column",flex:1}}>
          <div style={{background:T.navy,padding:"28px 14px 12px"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}><Ic n="wrench" sz={16} c="#fff"/><div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:F}}>Available Jobs</div></div>
            <div style={{fontSize:11,color:"rgba(255,255,255,.5)",fontFamily:F}}>3 matching your trades nearby</div>
          </div>
          <div style={{flex:1,background:T.surfaceMuted,overflowY:"auto",padding:10}}>
            {[{ic:"zap",cat:"Plumbing",addr:"14 Kensington Gdns",dist:"0.8 mi",urg:"emergency",price:"£280"},{ic:"home",cat:"Heating",addr:"27 Victoria Cres",dist:"2.1 mi",urg:"urgent",price:"£150"}].map(j=>(
              <div key={j.cat} style={{background:"#fff",borderRadius:12,padding:12,marginBottom:8,border:`1px solid ${T.border}`,borderLeft:`3px solid ${j.urg==="emergency"?T.danger:T.warning}`}}>
                <div style={{display:"flex",gap:8,alignItems:"flex-start",marginBottom:8}}>
                  <Ic n={j.ic} sz={24} c={j.urg==="emergency"?T.danger:T.warning}/>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:13,fontWeight:700,color:T.textPrimary,fontFamily:F}}>{j.cat}</span><span style={{fontSize:14,fontWeight:800,color:T.textPrimary,fontFamily:M}}>{j.price}</span></div>
                    <div style={{display:"flex",alignItems:"center",gap:4,marginTop:2}}><Ic n="pin" sz={11} c={T.textFaint}/><span style={{fontSize:11,color:T.textMuted,fontFamily:F}}>{j.addr} · {j.dist}</span></div>
                  </div>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <div style={{flex:1,height:44,background:`linear-gradient(135deg,${T.teal},${T.tealLight})`,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",gap:6}}>
                    <Ic n="check" sz={14} c="#fff"/><span style={{color:"#fff",fontSize:13,fontWeight:700,fontFamily:F}}>Accept</span>
                  </div>
                  <div style={{flex:1,height:44,border:`1.5px solid ${T.border}`,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",gap:6}}>
                    <Ic n="xmark" sz={14} c={T.textMuted}/><span style={{color:T.textMuted,fontSize:13,fontWeight:600,fontFamily:F}}>Decline</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <BottomNav items={[["wrench","Jobs",true],["hammer","My Work",false],["wallet","Wallet",false],["user","Profile",false]]}/>
        </div>
      </Phone>
      <Phone title="Agent — Action-dense" label="iOS · Command-centre view">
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
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:2}}>
                    <div style={{fontSize:18,fontWeight:800,color:T.textPrimary,fontFamily:F,letterSpacing:-.4}}>{s.v}</div>
                    <Ic n={s.ic} sz={13} c={s.c}/>
                  </div>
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
          <BottomNav items={[["home","Home",true],["users","Pipeline",false],["building","Props",false],["key","Views",false],["user","Profile",false]]}/>
        </div>
      </Phone>
    </div>
  </div>);
}

/* ─────────────────────────────────────────────────────────── */
/* ROOT                                                       */
/* ─────────────────────────────────────────────────────────── */
export default function NDLSFlows(){
  const [active,setActive]=useState("roles");
  const css=`
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&display=swap');
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    *{box-sizing:border-box}input,textarea{font-family:inherit}
    ::-webkit-scrollbar{width:5px;height:5px}::-webkit-scrollbar-thumb{background:${T.border};border-radius:99px}
    button:focus-visible{outline:2px solid ${T.teal};outline-offset:2px;border-radius:4px}
  `;
  const RENDER={roles:<RoleDashboards/>,onboarding:<Onboarding/>,payment:<RentPayment/>,maintenance:<Maintenance/>,messaging:<Messaging/>,crm:<CrmPipeline/>,esigning:<ESigning/>,kiki:<KikiAI/>,compliance:<Compliance/>,search:<CommandPalette/>,multimarket:<MultiMarket/>,mobile:<MobileFlows/>};
  return(<>
    <style>{css}</style>
    <div style={{display:"flex",height:"100vh",fontFamily:F,background:T.surfaceMuted,overflow:"hidden"}}>
      <div style={{width:220,background:T.navy,display:"flex",flexDirection:"column",padding:"16px 8px",flexShrink:0,overflowY:"auto"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",marginBottom:8}}><Ic n="nr_logo" sz={28}/><span style={{fontSize:14,fontWeight:800,color:"#fff",letterSpacing:-.4,fontFamily:F}}>nextroof</span></div>
        <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,.25)",textTransform:"uppercase",letterSpacing:"0.12em",padding:"8px 10px 4px",fontFamily:F}}>FLOWS & SCREENS</div>
        {SECTIONS.map(s=>(
          <button key={s.id} onClick={()=>setActive(s.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:8,cursor:"pointer",background:active===s.id?"linear-gradient(90deg,rgba(14,116,144,.2),transparent)":"transparent",color:active===s.id?T.tealLighter:"rgba(255,255,255,.55)",fontSize:13,fontWeight:500,border:"none",borderLeft:active===s.id?`2px solid ${T.teal}`:"2px solid transparent",width:"100%",textAlign:"left",transition:"all 150ms",fontFamily:F}}>
            <Ic n={s.ic} sz={15} c={active===s.id?T.tealLighter:"rgba(255,255,255,.5)"}/>
            {s.label}
          </button>
        ))}
        <div style={{marginTop:"auto",padding:"14px 10px 6px",borderTop:"1px solid rgba(255,255,255,.08)"}}>
          <div style={{fontSize:10,color:"rgba(255,255,255,.25)",fontFamily:M}}>NDLS v1.0 · flows</div>
          <div style={{fontSize:10,color:"rgba(255,255,255,.15)",fontFamily:F,marginTop:2}}>Part 2 of 2</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:28}}><div style={{maxWidth:960}}>{RENDER[active]||null}</div></div>
    </div>
  </>);
}
