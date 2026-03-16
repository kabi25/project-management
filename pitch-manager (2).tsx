import { useState, useEffect, useRef, useCallback } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const PITCH_STAGES_GANTT = ["Lead Identified","Contact Initiated","Proposal Sent","Negotiation","Closed Won","Closed Lost"];
const STAGE_COLORS = {"Lead Identified":"#8b5cf6","Contact Initiated":"#3b82f6","Proposal Sent":"#f59e0b","Negotiation":"#f97316","Closed Won":"#22c55e","Closed Lost":"#ef4444"};
const PITCH_COLORS = ["#14b8a6","#8b5cf6","#f59e0b","#3b82f6","#ec4899","#22c55e","#f97316","#a78bfa","#06b6d4","#84cc16"];
const PITCH_TYPES = ["Website Revamp","App Development","Branding","Social Media Management","Retainer Services","Consulting","Other"];
const OB_STATUSES = ["Lead","Contacted","Proposal Sent","Negotiation","Won","Lost"];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const PROB_OPTIONS = [100,75,50,25];
const PITCH_PIPELINE_STAGES = ["Client Briefing","Internal Briefing Preparation","Internal Briefing","Ideation Session","Working Sessions","Check-In (Internal)","Check-In with Bosses","Final Revision","Submission","Presentation"];

function genId() { return Math.random().toString(36).slice(2,9); }
function today() { return new Date().toISOString().slice(0,10); }
function fmtDate(d) { if(!d) return ""; return new Date(d).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"}); }
function daysBetween(a,b) { return Math.ceil((new Date(b)-new Date(a))/(864e5)); }
function addDays(d,n) { const dt=new Date(d); dt.setDate(dt.getDate()+n); return dt.toISOString().slice(0,10); }
function fmtMYR(n) { return "RM "+Number(n||0).toLocaleString("en-MY",{minimumFractionDigits:0,maximumFractionDigits:0}); }

// ─── STORAGE ──────────────────────────────────────────────────────────────────
function useStorage() {
  const [data, setData] = useState({ resources:[], outbounds:[], pitches:[], revPitches:[] });
  const [loaded, setLoaded] = useState(false);
  useEffect(()=>{
    (async()=>{
      try { const r=await window.storage.get("pitchos_v2"); if(r?.value) setData(JSON.parse(r.value)); } catch{}
      setLoaded(true);
    })();
  },[]);
  const save = (nd) => { setData(nd); window.storage.set("pitchos_v2",JSON.stringify(nd)).catch(()=>{}); };
  return [data,save,loaded];
}

// ─── UI PRIMITIVES ────────────────────────────────────────────────────────────
const inp = "w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-teal-500";
const btnC = (v="teal",extra="") => `px-3 py-2 rounded-lg text-sm font-semibold cursor-pointer border-0 transition-all ${extra} ${
  v==="teal"?"bg-teal-600 hover:bg-teal-500 text-white":
  v==="red"?"bg-red-800 hover:bg-red-700 text-white":
  v==="ghost"?"bg-slate-700 hover:bg-slate-600 text-white":
  v==="xs"?"bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs px-2 py-1":
  "bg-slate-800 hover:bg-slate-700 text-slate-300"}`;

function Modal({title,onClose,children,wide=false}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{background:"rgba(0,0,0,0.75)"}}>
      <div className={`rounded-xl border border-slate-700 bg-slate-900 shadow-2xl w-full ${wide?"max-w-3xl":"max-w-lg"} flex flex-col`} style={{maxHeight:"90vh"}}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 flex-shrink-0">
          <h2 className="text-base font-bold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
function Field({label,children,half=false}) {
  return <div className={`mb-4 ${half?"":"w-full"}`}><label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wide">{label}</label>{children}</div>;
}
function Badge({label,color}) {
  const map={Lead:"bg-slate-700 text-slate-300",Contacted:"bg-blue-900 text-blue-300","Proposal Sent":"bg-yellow-900 text-yellow-300",Negotiation:"bg-orange-900 text-orange-300",Won:"bg-green-900 text-green-300",Lost:"bg-red-900 text-red-300","Lead Identified":"bg-purple-900 text-purple-300","Contact Initiated":"bg-blue-900 text-blue-300","Closed Won":"bg-green-900 text-green-300","Closed Lost":"bg-red-900 text-red-300"};
  return <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${map[label]||"bg-slate-700 text-slate-300"}`}>{label}</span>;
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function Dashboard({data}) {
  const {pitches,outbounds,resources,revPitches=[]} = data;
  const active = outbounds.filter(o=>!["Won","Lost"].includes(o.status)).length;
  const won = outbounds.filter(o=>o.status==="Won").length;
  const pipeline = outbounds.filter(o=>!["Won","Lost"].includes(o.status)).reduce((s,o)=>s+(Number(o.value)||0),0);
  const totalHours = pitches.reduce((s,p)=>{(p.stages||[]).forEach(st=>(st.entries||[]).forEach(e=>{s+=Number(e.hours)||0;}));return s;},0);
  const overdue = outbounds.filter(o=>o.submissionDate&&o.submissionDate<today()&&!["Won","Lost"].includes(o.status));
  const needFollowup = outbounds.filter(o=>{if(!o.lastContacted||["Won","Lost"].includes(o.status)) return false; return daysBetween(o.lastContacted,today())>=(o.followupDays||7);});

  return (
    <div className="space-y-6">
      <div className="grid gap-4" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
        {[{l:"Active Pitches",v:active,c:"teal"},{l:"Pipeline Value",v:fmtMYR(pipeline),c:"violet"},{l:"Won",v:won,c:"green"},{l:"Hours Logged",v:totalHours+"h",c:"amber"}].map(c=>(
          <div key={c.l} className="rounded-xl bg-slate-800 border border-slate-700 p-4">
            <div className={`text-2xl font-bold text-${c.c}-400`}>{c.v}</div>
            <div className="text-xs text-slate-400 mt-1">{c.l}</div>
          </div>
        ))}
      </div>
      {needFollowup.length>0&&<div className="rounded-xl bg-yellow-950 border border-yellow-700 p-4"><div className="text-sm font-semibold text-yellow-400 mb-2">🔔 Follow-Up Reminders ({needFollowup.length})</div>{needFollowup.map(o=><div key={o.id} className="text-xs text-yellow-300 mb-1">• <b>{o.company}</b> — last contacted {fmtDate(o.lastContacted)} ({daysBetween(o.lastContacted,today())} days ago)</div>)}</div>}
      {overdue.length>0&&<div className="rounded-xl bg-red-950 border border-red-800 p-4"><div className="text-sm font-semibold text-red-400 mb-2">⚠ Overdue Submissions</div>{overdue.map(o=><div key={o.id} className="text-xs text-red-300 mb-1">• <b>{o.company}</b> — <b>{o.pitchTitle}</b> was due {fmtDate(o.submissionDate)}</div>)}</div>}
    </div>
  );
}

// ─── GANTT CALENDAR ───────────────────────────────────────────────────────────
function CalendarTab({data,save}) {
  const [calView,setCalView]=useState("gantt");
  const [monthOffset,setMonthOffset]=useState(0);
  const ganttRef=useRef(null);
  const dragging=useRef(null);

  // Build gantt rows from outbounds that have startDate
  const rows = data.outbounds.filter(o=>o.startDate).map((o,i)=>({...o,color:PITCH_COLORS[i%PITCH_COLORS.length]}));

  const allDates=[today(),...rows.flatMap(r=>[r.startDate,r.submissionDate,r.expectedClose].filter(Boolean))].sort();
  const minD=new Date(allDates[0]); minD.setDate(minD.getDate()-3);
  const maxD=new Date(allDates[allDates.length-1]||today()); maxD.setDate(maxD.getDate()+14);
  const totalMs=maxD-minD; const totalDays=Math.max(totalMs/864e5,30);

  function pct(d){return((new Date(d)-minD)/totalMs)*100;}
  function widthPct(s,e){return Math.max(((new Date(e)-new Date(s))/totalMs)*100,0.5);}
  const todayPct=pct(today());

  const handleMouseDown=(e,id,field)=>{
    const rect=ganttRef.current.getBoundingClientRect();
    dragging.current={id,field,startX:e.clientX,rect,origDate:data.outbounds.find(o=>o.id===id)?.[field]};
    e.preventDefault();
  };
  const handleMouseMove=useCallback((e)=>{
    if(!dragging.current||!ganttRef.current) return;
    const {id,field,startX,rect,origDate}=dragging.current;
    const dx=e.clientX-startX;
    const pxPerDay=rect.width/totalDays;
    const daysDelta=Math.round(dx/pxPerDay);
    if(daysDelta===0) return;
    const newDate=addDays(origDate,daysDelta);
    const upd={...data,outbounds:data.outbounds.map(o=>{
      if(o.id!==id) return o;
      const diff=daysBetween(o.startDate||today(),o.submissionDate||today());
      if(field==="startDate"){
        const newSub=o.submissionDate?addDays(o.submissionDate,daysDelta):o.submissionDate;
        return {...o,startDate:newDate,submissionDate:newSub};
      }
      return {...o,[field]:newDate};
    })};
    save(upd);
  },[data,save,totalDays]);
  const handleMouseUp=()=>{ dragging.current=null; };

  useEffect(()=>{
    window.addEventListener("mousemove",handleMouseMove);
    window.addEventListener("mouseup",handleMouseUp);
    return()=>{window.removeEventListener("mousemove",handleMouseMove);window.removeEventListener("mouseup",handleMouseUp);};
  },[handleMouseMove]);

  // Monthly
  const base=new Date(); base.setDate(1); base.setMonth(base.getMonth()+monthOffset);
  const yr=base.getFullYear(),mo=base.getMonth();
  const firstDay=new Date(yr,mo,1).getDay();
  const dim=new Date(yr,mo+1,0).getDate();
  const cells=[]; for(let i=0;i<firstDay;i++) cells.push(null); for(let d=1;d<=dim;d++) cells.push(d);
  const ds=(d)=>`${yr}-${String(mo+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const pitchesOnDay=(d)=>data.outbounds.filter(o=>o.startDate&&o.submissionDate&&o.startDate<=ds(d)&&o.submissionDate>=ds(d));

  // Stage legend
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-white">Calendar</h2>
        <div className="flex gap-2">
          <button className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${calView==="gantt"?"bg-teal-600 text-white":"bg-slate-700 text-slate-300"}`} onClick={()=>setCalView("gantt")}>Gantt</button>
          <button className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${calView==="month"?"bg-teal-600 text-white":"bg-slate-700 text-slate-300"}`} onClick={()=>setCalView("month")}>Monthly</button>
        </div>
      </div>

      {calView==="gantt"&&(
        <div>
          <div className="flex flex-wrap gap-3 mb-4">
            {PITCH_STAGES_GANTT.map(s=><div key={s} className="flex items-center gap-1.5 text-xs text-slate-300"><div className="w-3 h-3 rounded-sm" style={{background:STAGE_COLORS[s]}}></div>{s}</div>)}
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900 overflow-x-auto">
            {rows.length===0&&<div className="py-16 text-center text-slate-500 text-sm">No pitches with start dates. Set a start date in Outbound Tracker.</div>}
            <div ref={ganttRef} className="relative select-none" style={{minWidth:"800px"}}>
              {/* Header dates */}
              <div className="flex border-b border-slate-700 px-4 py-2">
                <div className="text-xs text-slate-500 w-44 flex-shrink-0">Pitch</div>
                <div className="flex-1 relative h-5">
                  {[0,25,50,75,100].map(p=>{
                    const d=new Date(minD.getTime()+totalMs*(p/100));
                    return <div key={p} className="absolute text-xs text-slate-500 transform -translate-x-1/2" style={{left:`${p}%`}}>{d.toLocaleDateString("en-MY",{day:"2-digit",month:"short"})}</div>;
                  })}
                </div>
              </div>
              {/* Today line */}
              <div className="absolute top-0 bottom-0 w-px bg-red-500 z-20 pointer-events-none" style={{left:`calc(${todayPct}% + 176px)`}}>
                <div className="absolute -top-0 left-1 text-xs text-red-400 font-semibold bg-slate-900 px-1">Today</div>
              </div>
              {rows.map((r,ri)=>{
                const stagePct=r.startDate?pct(r.startDate):0;
                const barW=r.startDate&&r.submissionDate?widthPct(r.startDate,r.submissionDate):5;
                const stageColor=STAGE_COLORS[r.status]||r.color;
                return (
                  <div key={r.id} className="flex items-center border-b border-slate-800 px-4 py-2 hover:bg-slate-800/30">
                    <div className="w-44 flex-shrink-0 pr-3">
                      <div className="text-xs font-semibold text-white truncate">{r.company}</div>
                      <div className="text-xs text-slate-500 truncate">{r.pitchTitle}</div>
                    </div>
                    <div className="flex-1 relative h-8">
                      {/* Bar */}
                      {r.startDate&&r.submissionDate&&(
                        <div className="absolute h-6 top-1 rounded-md flex items-center cursor-ew-resize group"
                          style={{left:`${stagePct}%`,width:`${barW}%`,background:stageColor+"cc",border:`1.5px solid ${stageColor}`}}
                          onMouseDown={e=>handleMouseDown(e,r.id,"startDate")}>
                          <div className="px-2 text-xs text-white font-medium truncate pointer-events-none">{r.company}</div>
                          {/* Right drag handle */}
                          <div className="absolute right-0 top-0 bottom-0 w-3 cursor-e-resize" onMouseDown={e=>{e.stopPropagation();handleMouseDown(e,r.id,"submissionDate");}}></div>
                        </div>
                      )}
                      {/* Submission marker */}
                      {r.submissionDate&&<div className="absolute top-0 bottom-0 flex items-center" style={{left:`${pct(r.submissionDate)}%`}}><div className="w-2 h-2 rounded-full bg-white border-2 z-10" style={{borderColor:stageColor}}></div></div>}
                      {/* Decision marker */}
                      {r.expectedClose&&<div className="absolute top-0 bottom-0 flex items-center" style={{left:`${pct(r.expectedClose)}%`}}><div className="w-2 h-2 rounded-sm bg-yellow-400 z-10 rotate-45"></div></div>}
                    </div>
                    <div className="ml-3 flex-shrink-0"><Badge label={r.status} /></div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex gap-4 mt-3 text-xs text-slate-500">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-white border-2 border-teal-400"></div> Submission date</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 bg-yellow-400 rotate-45 inline-block"></div> Expected decision</span>
            <span className="text-slate-600">Drag bars to reschedule pitches</span>
          </div>
        </div>
      )}

      {calView==="month"&&(
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
          <div className="flex items-center justify-between mb-4">
            <button className={btnC("ghost")} onClick={()=>setMonthOffset(m=>m-1)}>‹ Prev</button>
            <span className="text-white font-semibold">{base.toLocaleString("en-MY",{month:"long",year:"numeric"})}</span>
            <button className={btnC("ghost")} onClick={()=>setMonthOffset(m=>m+1)}>Next ›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 mb-1">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><div key={d} className="text-center text-xs text-slate-500 font-semibold py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d,i)=>{
              if(!d) return <div key={i}/>;
              const ps=pitchesOnDay(d);
              const isToday=ds(d)===today();
              return (
                <div key={i} className={`min-h-16 rounded-lg p-1 ${isToday?"bg-teal-900/40 border border-teal-600":"bg-slate-800 border border-slate-700"}`}>
                  <div className={`text-xs font-semibold mb-1 ${isToday?"text-teal-400":"text-slate-400"}`}>{d}</div>
                  {ps.slice(0,2).map(p=><div key={p.id} className="text-xs rounded px-1 py-0.5 mb-0.5 truncate text-white" style={{background:STAGE_COLORS[p.status]||PITCH_COLORS[0]}}>{p.company}</div>)}
                  {ps.length>2&&<div className="text-xs text-slate-500">+{ps.length-2}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── OUTBOUND TRACKER ─────────────────────────────────────────────────────────
function priorityScore(o) {
  const value=Number(o.value)||0;
  const vScore=value>=100000?30:value>=50000?20:value>=20000?10:5;
  const today_=new Date(today());
  const sub=o.submissionDate?new Date(o.submissionDate):null;
  const daysLeft=sub?daysBetween(today(),o.submissionDate):999;
  const deadlineScore=daysLeft<=7?30:daysLeft<=14?20:daysLeft<=30?10:5;
  const effort=Number(o.effort)||3;
  const effortScore=(6-effort)*4;
  const strategic=Number(o.strategic)||3;
  const stratScore=strategic*5;
  const rep=Number(o.reputation)||3;
  const repScore=rep*3;
  const gut=Number(o.gut)||3;
  const gutScore=gut*4;
  const total=vScore+deadlineScore+effortScore+stratScore+repScore+gutScore;
  const level=total>=70?"High":total>=45?"Medium":"Low";
  return {total,level};
}

const priorityBadge={High:"bg-red-900 text-red-300 border border-red-700",Medium:"bg-yellow-900 text-yellow-300 border border-yellow-700",Low:"bg-slate-800 text-slate-400 border border-slate-600"};

function OutboundTracker({data,save}) {
  const empty={company:"",pitchTitle:"",contact:"",phone:"",email:"",pitchType:"Website Revamp",value:"",startDate:"",submissionDate:"",expectedClose:"",status:"Lead",lastContacted:"",followupDays:7,effort:3,strategic:3,reputation:3,gut:3,notes:""};
  const [modal,setModal]=useState(null);
  const [form,setForm]=useState(empty);
  const [sortBy,setSortBy]=useState("priority");
  const [filterStatus,setFilterStatus]=useState("All");

  const openAdd=()=>{setForm({...empty});setModal("add");};
  const openEdit=(o)=>{setForm({...o});setModal("edit");};

  const handleSave=()=>{
    if(!form.company.trim()) return;
    let outbounds;
    if(modal==="add") outbounds=[...data.outbounds,{...form,id:genId()}];
    else outbounds=data.outbounds.map(o=>o.id===form.id?form:o);
    save({...data,outbounds});
    setModal(null);
  };
  const del=(id)=>save({...data,outbounds:data.outbounds.filter(o=>o.id!==id)});

  let rows=[...data.outbounds].map(o=>({...o,...priorityScore(o)}));
  if(filterStatus!=="All") rows=rows.filter(r=>r.status===filterStatus);
  if(sortBy==="priority") rows.sort((a,b)=>b.total-a.total);
  else if(sortBy==="value") rows.sort((a,b)=>(Number(b.value)||0)-(Number(a.value)||0));
  else if(sortBy==="deadline") rows.sort((a,b)=>(a.submissionDate||"z").localeCompare(b.submissionDate||"z"));

  const needFollowup=(o)=>o.lastContacted&&!["Won","Lost"].includes(o.status)&&daysBetween(o.lastContacted,today())>=(o.followupDays||7);

  const RatingInput=({field,label,max=5})=>(
    <Field label={`${label} (1-${max})`}>
      <div className="flex gap-1">
        {Array.from({length:max},(_,i)=>i+1).map(v=>(
          <button key={v} type="button"
            className={`w-8 h-8 rounded-lg text-sm font-bold border ${Number(form[field])===v?"bg-teal-600 border-teal-500 text-white":"bg-slate-800 border-slate-600 text-slate-400 hover:border-teal-500"}`}
            onClick={()=>setForm({...form,[field]:v})}>{v}</button>
        ))}
      </div>
    </Field>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-white">Outbound Tracker</h2>
        <div className="flex gap-2 items-center">
          <select className={inp+" !w-auto"} value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>
            <option>All</option>{OB_STATUSES.map(s=><option key={s}>{s}</option>)}
          </select>
          <select className={inp+" !w-auto"} value={sortBy} onChange={e=>setSortBy(e.target.value)}>
            <option value="priority">Sort: Priority</option>
            <option value="value">Sort: Value</option>
            <option value="deadline">Sort: Deadline</option>
          </select>
          <button className={btnC()} onClick={openAdd}>+ Add</button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="bg-slate-800 text-slate-400 text-xs uppercase">
            <th className="px-3 py-3 text-left">Priority</th>
            <th className="px-3 py-3 text-left">Company / Pitch</th>
            <th className="px-3 py-3 text-left">Contact</th>
            <th className="px-3 py-3 text-left">Type</th>
            <th className="px-3 py-3 text-left">Value</th>
            <th className="px-3 py-3 text-left">Submission</th>
            <th className="px-3 py-3 text-left">Status</th>
            <th className="px-3 py-3 text-left">Follow-Up</th>
            <th className="px-3 py-3 text-left">Actions</th>
          </tr></thead>
          <tbody>
            {rows.length===0&&<tr><td colSpan={9} className="px-4 py-10 text-center text-slate-500">No outbounds yet.</td></tr>}
            {rows.map(o=>(
              <tr key={o.id} className="border-t border-slate-700 hover:bg-slate-800/40">
                <td className="px-3 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${priorityBadge[o.level]}`}>{o.level}</span>
                  <div className="text-xs text-slate-500 mt-0.5">{o.total}pts</div>
                </td>
                <td className="px-3 py-3">
                  <div className="font-semibold text-white">{o.company}</div>
                  <div className="text-xs text-slate-400">{o.pitchTitle}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="text-slate-300 text-xs">{o.contact}</div>
                  <div className="text-slate-500 text-xs">{o.phone}</div>
                </td>
                <td className="px-3 py-3 text-slate-300 text-xs">{o.pitchType}</td>
                <td className="px-3 py-3 text-teal-400 font-semibold text-xs">{o.value?fmtMYR(o.value):"-"}</td>
                <td className="px-3 py-3 text-slate-300 text-xs">{fmtDate(o.submissionDate)||"-"}</td>
                <td className="px-3 py-3"><Badge label={o.status}/></td>
                <td className="px-3 py-3">
                  {needFollowup(o)
                    ? <span className="text-xs text-yellow-400 font-semibold">🔔 {daysBetween(o.lastContacted,today())}d ago</span>
                    : <span className="text-xs text-slate-500">{o.lastContacted?fmtDate(o.lastContacted):"—"}</span>}
                </td>
                <td className="px-3 py-3 flex gap-1">
                  <button className={btnC("xs")} onClick={()=>openEdit(o)}>Edit</button>
                  <button className={btnC("red","text-xs px-2 py-1")} onClick={()=>del(o.id)}>Del</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal&&(
        <Modal title={modal==="add"?"Add Outbound":"Edit Outbound"} onClose={()=>setModal(null)} wide>
          <div className="grid grid-cols-2 gap-x-4">
            <Field label="Company Name"><input className={inp} value={form.company} onChange={e=>setForm({...form,company:e.target.value})}/></Field>
            <Field label="Pitch Title"><input className={inp} value={form.pitchTitle} onChange={e=>setForm({...form,pitchTitle:e.target.value})}/></Field>
            <Field label="Contact Person"><input className={inp} value={form.contact} onChange={e=>setForm({...form,contact:e.target.value})}/></Field>
            <Field label="Phone"><input className={inp} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></Field>
            <Field label="Email"><input className={inp} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></Field>
            <Field label="Pitch Type">
              <select className={inp} value={form.pitchType} onChange={e=>setForm({...form,pitchType:e.target.value})}>
                {PITCH_TYPES.map(t=><option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Pitch Value (RM)"><input type="number" className={inp} value={form.value} onChange={e=>setForm({...form,value:e.target.value})}/></Field>
            <Field label="Status">
              <select className={inp} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
                {OB_STATUSES.map(s=><option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Start Date"><input type="date" className={inp} value={form.startDate||""} onChange={e=>setForm({...form,startDate:e.target.value})}/></Field>
            <Field label="Submission Date"><input type="date" className={inp} value={form.submissionDate||""} onChange={e=>setForm({...form,submissionDate:e.target.value})}/></Field>
            <Field label="Expected Decision Date"><input type="date" className={inp} value={form.expectedClose||""} onChange={e=>setForm({...form,expectedClose:e.target.value})}/></Field>
            <Field label="Last Contacted"><input type="date" className={inp} value={form.lastContacted||""} onChange={e=>setForm({...form,lastContacted:e.target.value})}/></Field>
            <Field label="Follow-Up Alert (days)"><input type="number" className={inp} min="1" value={form.followupDays||7} onChange={e=>setForm({...form,followupDays:Number(e.target.value)})}/></Field>
          </div>
          <div className="border-t border-slate-700 pt-4 mt-2">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Priority Scoring Inputs</div>
            <div className="grid grid-cols-2 gap-x-6">
              <RatingInput field="effort" label="Effort Required (1=low, 5=high)"/>
              <RatingInput field="strategic" label="Strategic Value (1=low, 5=high)"/>
              <RatingInput field="reputation" label="Reputation/Brand Value"/>
              <RatingInput field="gut" label="Gut Feel"/>
            </div>
          </div>
          <Field label="Notes"><textarea className={inp} rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></Field>
          <div className="flex gap-3 mt-2">
            <button className={btnC()} onClick={handleSave}>Save</button>
            <button className={btnC("ghost")} onClick={()=>setModal(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── REVENUE PROJECTION ───────────────────────────────────────────────────────
function RevenueProjection({data,save}) {
  const revPitches=data.revPitches||[];
  const [modal,setModal]=useState(false);
  const [form,setForm]=useState({name:"",client:"",value:"",startMonth:"",endMonth:"",probability:75});
  const [probFilter,setProbFilter]=useState("all");

  const openAdd=()=>{setForm({name:"",client:"",value:"",startMonth:"",endMonth:"",probability:75});setModal(true);};
  const handleSave=()=>{
    if(!form.name||!form.value) return;
    save({...data,revPitches:[...revPitches,{...form,id:genId(),value:Number(form.value)}]});
    setModal(false);
  };
  const del=(id)=>save({...data,revPitches:revPitches.filter(p=>p.id!==id)});
  const updateProb=(id,p)=>save({...data,revPitches:revPitches.map(r=>r.id===id?{...r,probability:p}:r)});

  const filterThreshold={all:0,"100":100,"75":75,"50":50};
  const threshold=filterThreshold[probFilter]||0;
  const filtered=revPitches.filter(p=>Number(p.probability)>=threshold);

  const currentYear=new Date().getFullYear();
  const monthlyData=MONTHS.map((m,mi)=>{
    let total=0;
    filtered.forEach(p=>{
      if(!p.startMonth||!p.endMonth) return;
      const sm=new Date(p.startMonth),em=new Date(p.endMonth);
      const smIdx=sm.getFullYear()*12+sm.getMonth();
      const emIdx=em.getFullYear()*12+em.getMonth();
      const curIdx=currentYear*12+mi;
      if(curIdx<smIdx||curIdx>emIdx) return;
      const months=emIdx-smIdx+1;
      const monthly=Number(p.value)/months;
      total+=monthly*(Number(p.probability)/100);
    });
    return total;
  });
  const maxMonthly=Math.max(...monthlyData,1);
  const annualTotal=monthlyData.reduce((a,b)=>a+b,0);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-white">Monthly Revenue Projection</h2>
        <div className="flex gap-2 items-center">
          <span className="text-xs text-slate-400">Filter:</span>
          {[{v:"all",l:"All"},{"v":"50",l:"50%+"},{"v":"75",l:"75%+"},{"v":"100",l:"100% only"}].map(f=>(
            <button key={f.v} onClick={()=>setProbFilter(f.v)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${probFilter===f.v?"bg-teal-600 text-white":"bg-slate-700 text-slate-300"}`}>{f.l}</button>
          ))}
          <button className={btnC()} onClick={openAdd}>+ Add Pitch</button>
        </div>
      </div>

      {/* Annual summary card */}
      <div className="grid gap-4 mb-6" style={{gridTemplateColumns:"repeat(3,1fr)"}}>
        <div className="rounded-xl bg-slate-800 border border-teal-700 p-4 col-span-1">
          <div className="text-xs text-slate-400 mb-1">Projected Annual Revenue ({currentYear})</div>
          <div className="text-2xl font-bold text-teal-400">{fmtMYR(annualTotal)}</div>
          <div className="text-xs text-slate-500 mt-1">{filtered.length} active pitches</div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Avg Monthly</div>
          <div className="text-xl font-bold text-white">{fmtMYR(annualTotal/12)}</div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Total Pipeline Value</div>
          <div className="text-xl font-bold text-white">{fmtMYR(filtered.reduce((s,p)=>s+(Number(p.value)||0),0))}</div>
        </div>
      </div>

      {/* Bar chart */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 mb-6">
        <div className="text-sm font-semibold text-slate-300 mb-4">Monthly Projection — {currentYear}</div>
        <div className="flex items-end gap-2 h-36">
          {monthlyData.map((v,i)=>(
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div className="text-xs text-teal-400 font-semibold" style={{fontSize:"10px"}}>{v>0?fmtMYR(v).replace("RM ",""):""}</div>
              <div className="w-full rounded-t-sm transition-all" style={{height:`${Math.max((v/maxMonthly)*100,2)}%`,background:v>0?"#14b8a6":"#1e293b"}}></div>
              <div className="text-xs text-slate-500">{MONTHS[i]}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-700 overflow-hidden mb-6">
        <table className="w-full text-xs">
          <thead><tr className="bg-slate-800 text-slate-400 uppercase">
            <th className="px-3 py-3 text-left">Pitch</th>
            <th className="px-3 py-3 text-left">Client</th>
            <th className="px-3 py-3 text-left">Value</th>
            <th className="px-3 py-3 text-left">Period</th>
            <th className="px-3 py-3 text-left">Probability</th>
            {MONTHS.map(m=><th key={m} className="px-2 py-3 text-center">{m}</th>)}
            <th className="px-3 py-3"></th>
          </tr></thead>
          <tbody>
            {filtered.length===0&&<tr><td colSpan={16} className="py-10 text-center text-slate-500">No pitches. Add one above.</td></tr>}
            {filtered.map(p=>{
              const sm=p.startMonth?new Date(p.startMonth):null;
              const em=p.endMonth?new Date(p.endMonth):null;
              const smIdx=sm?sm.getFullYear()*12+sm.getMonth():null;
              const emIdx=em?em.getFullYear()*12+em.getMonth():null;
              const months=smIdx!==null&&emIdx!==null?emIdx-smIdx+1:1;
              const monthly=Number(p.value)/months;
              return (
                <tr key={p.id} className="border-t border-slate-700 hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                  <td className="px-3 py-2 text-slate-300">{p.client}</td>
                  <td className="px-3 py-2 text-teal-400 font-semibold">{fmtMYR(p.value)}</td>
                  <td className="px-3 py-2 text-slate-400">{p.startMonth?new Date(p.startMonth).toLocaleDateString("en-MY",{month:"short",year:"2-digit"}):"-"} – {p.endMonth?new Date(p.endMonth).toLocaleDateString("en-MY",{month:"short",year:"2-digit"}):"-"}</td>
                  <td className="px-3 py-2">
                    <select className="bg-slate-800 border border-slate-600 rounded text-xs text-white px-1 py-0.5" value={p.probability} onChange={e=>updateProb(p.id,Number(e.target.value))}>
                      {PROB_OPTIONS.map(pr=><option key={pr} value={pr}>{pr}%</option>)}
                    </select>
                  </td>
                  {MONTHS.map((m,mi)=>{
                    const curIdx=currentYear*12+mi;
                    const inRange=smIdx!==null&&emIdx!==null&&curIdx>=smIdx&&curIdx<=emIdx;
                    const val=inRange?monthly*(p.probability/100):0;
                    return <td key={m} className={`px-2 py-2 text-center ${inRange?"text-teal-300":"text-slate-600"}`}>{inRange?fmtMYR(val).replace("RM ",""):"-"}</td>;
                  })}
                  <td className="px-3 py-2"><button className={btnC("red","text-xs px-2 py-1")} onClick={()=>del(p.id)}>Del</button></td>
                </tr>
              );
            })}
            {filtered.length>0&&(
              <tr className="border-t-2 border-teal-700 bg-slate-800">
                <td colSpan={5} className="px-3 py-2 text-xs font-bold text-slate-300 uppercase">Total Projected</td>
                {monthlyData.map((v,i)=><td key={i} className="px-2 py-2 text-center text-xs font-bold text-teal-400">{v>0?fmtMYR(v).replace("RM ",""):"-"}</td>)}
                <td/>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal&&(
        <Modal title="Add Revenue Pitch" onClose={()=>setModal(false)}>
          <Field label="Pitch Name"><input className={inp} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></Field>
          <Field label="Client"><input className={inp} value={form.client} onChange={e=>setForm({...form,client:e.target.value})}/></Field>
          <Field label="Pitch Value (RM)"><input type="number" className={inp} value={form.value} onChange={e=>setForm({...form,value:e.target.value})}/></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start Month"><input type="month" className={inp} value={form.startMonth} onChange={e=>setForm({...form,startMonth:e.target.value})}/></Field>
            <Field label="End Month"><input type="month" className={inp} value={form.endMonth} onChange={e=>setForm({...form,endMonth:e.target.value})}/></Field>
          </div>
          <Field label="Probability of Closing">
            <div className="flex gap-2">
              {PROB_OPTIONS.map(p=>(
                <button key={p} type="button"
                  className={`flex-1 py-2 rounded-lg text-sm font-bold border ${form.probability===p?"bg-teal-600 border-teal-500 text-white":"bg-slate-800 border-slate-600 text-slate-400 hover:border-teal-500"}`}
                  onClick={()=>setForm({...form,probability:p})}>{p}%</button>
              ))}
            </div>
          </Field>
          <div className="flex gap-3 mt-4">
            <button className={btnC()} onClick={handleSave}>Add Pitch</button>
            <button className={btnC("ghost")} onClick={()=>setModal(false)}>Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── PITCH PIPELINE (kept from v1) ───────────────────────────────────────────
function PitchPipeline({data,save}) {
  const [selected,setSelected]=useState(null);
  const [stageModal,setStageModal]=useState(null);
  const [hoursModal,setHoursModal]=useState(null);
  const [hoursForm,setHoursForm]=useState({memberId:"",hours:"",date:today(),note:""});
  const [stageForm,setStageForm]=useState({});

  const pitch=selected?data.pitches.find(p=>p.id===selected):null;
  const updP=(up)=>save({...data,pitches:data.pitches.map(p=>p.id===up.id?up:p)});
  const delP=(id)=>{save({...data,pitches:data.pitches.filter(p=>p.id!==id)});if(selected===id)setSelected(null);};

  const openStage=(s)=>{setStageForm({...s});setStageModal(s.id);};
  const saveStage=()=>{updP({...pitch,stages:pitch.stages.map(s=>s.id===stageModal?stageForm:s)});setStageModal(null);};
  const openHours=(sid)=>{setHoursModal(sid);setHoursForm({memberId:"",hours:"",date:today(),note:""});};
  const saveHours=()=>{
    if(!hoursForm.memberId||!hoursForm.hours) return;
    updP({...pitch,stages:pitch.stages.map(s=>s.id===hoursModal?{...s,entries:[...(s.entries||[]),{...hoursForm,id:genId()}]}:s)});
    setHoursModal(null);
  };
  const delEntry=(sid,eid)=>updP({...pitch,stages:pitch.stages.map(s=>s.id===sid?{...s,entries:(s.entries||[]).filter(e=>e.id!==eid)}:s)});
  const totalH=(p)=>{let t=0;(p.stages||[]).forEach(s=>(s.entries||[]).forEach(e=>{t+=Number(e.hours)||0;}));return t;};
  const memberH=(p,mid)=>{let t=0;(p.stages||[]).forEach(s=>(s.entries||[]).forEach(e=>{if(e.memberId===mid)t+=Number(e.hours)||0;}));return t;};
  const sB={Pending:"bg-slate-700 text-slate-300","In Progress":"bg-teal-900 text-teal-300",Done:"bg-green-900 text-green-300",Skipped:"bg-slate-800 text-slate-500"};
  const td=today();

  const addPitch=()=>{
    const p={id:genId(),client:"New Pitch",contact:"",status:"Active",color:PITCH_COLORS[data.pitches.length%PITCH_COLORS.length],stages:PITCH_PIPELINE_STAGES.map(name=>({id:genId(),name,status:"Pending",startDate:"",endDate:"",entries:[],assignees:[]})),createdAt:today()};
    save({...data,pitches:[...data.pitches,p]});
    setSelected(p.id);
  };

  return (
    <div className="flex gap-4">
      <div className="w-64 flex-shrink-0 space-y-2">
        <div className="flex justify-between items-center mb-2">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Pitches</div>
          <button className={btnC("xs")} onClick={addPitch}>+ New</button>
        </div>
        {data.pitches.length===0&&<div className="text-slate-500 text-xs">No pitches yet.</div>}
        {data.pitches.map(p=>(
          <div key={p.id} onClick={()=>setSelected(p.id)} className={`rounded-xl border p-3 cursor-pointer transition-all ${selected===p.id?"border-teal-500 bg-slate-800":"border-slate-700 bg-slate-800/50 hover:border-slate-500"}`}>
            <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full flex-shrink-0" style={{background:p.color}}></div><div className="font-semibold text-white text-sm truncate">{p.client}</div></div>
            <div className="text-xs text-slate-400">{(p.stages||[]).filter(s=>s.status==="Done").length}/{p.stages?.length||0} stages · {totalH(p)}h</div>
          </div>
        ))}
      </div>
      <div className="flex-1 min-w-0">
        {!pitch&&<div className="flex items-center justify-center h-48 text-slate-500">Select a pitch.</div>}
        {pitch&&(
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <input className="bg-transparent text-xl font-bold text-white border-b border-transparent hover:border-slate-600 focus:border-teal-500 outline-none" value={pitch.client} onChange={e=>updP({...pitch,client:e.target.value})}/>
                <div className="text-xs text-slate-400 mt-1">Created: {fmtDate(pitch.createdAt)}</div>
              </div>
              <div className="flex gap-2">
                <select className={inp+" !w-auto"} value={pitch.status} onChange={e=>updP({...pitch,status:e.target.value})}>
                  {["Active","Won","Lost","On Hold"].map(s=><option key={s}>{s}</option>)}
                </select>
                <button className={btnC("red")} onClick={()=>delP(pitch.id)}>Delete</button>
              </div>
            </div>
            <div className="rounded-xl bg-slate-800 border border-slate-700 p-4 mb-4">
              <div className="text-sm font-semibold text-slate-300 mb-2">Hours: <span className="text-teal-400">{totalH(pitch)}h total</span></div>
              <div className="flex flex-wrap gap-2">
                {data.resources.filter(r=>(pitch.stages||[]).some(s=>(s.entries||[]).some(e=>e.memberId===r.id))).map(r=>(
                  <div key={r.id} className="flex items-center gap-1.5 bg-slate-700 rounded-lg px-2 py-1 text-xs">
                    <div className="w-5 h-5 rounded-full bg-teal-700 flex items-center justify-center text-xs font-bold text-white">{r.name[0]}</div>
                    <span className="text-slate-300">{r.name}</span><span className="text-teal-400 font-semibold">{memberH(pitch,r.id)}h</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {(pitch.stages||[]).map((s,i)=>{
                const ov=s.endDate&&s.endDate<td&&s.status!=="Done";
                return (
                  <div key={s.id} className={`rounded-xl border ${ov?"border-red-700 bg-red-950/20":"border-slate-700 bg-slate-800/40"} p-3`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-xs text-slate-400 font-bold flex-shrink-0">{i+1}</div>
                        <div>
                          <div className="font-semibold text-white text-sm">{s.name}</div>
                          {(s.startDate||s.endDate)&&<div className="text-xs text-slate-500">{fmtDate(s.startDate)}{s.endDate?" → "+fmtDate(s.endDate):""}</div>}
                        </div>
                        {ov&&<span className="text-xs text-red-400 font-semibold ml-2">OVERDUE</span>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${sB[s.status]||"bg-slate-700 text-slate-300"}`}>{s.status}</span>
                        <span className="text-xs text-teal-400">{(s.entries||[]).reduce((a,e)=>a+(Number(e.hours)||0),0)}h</span>
                        <button className="text-xs bg-teal-900 text-teal-300 px-2 py-1 rounded hover:bg-teal-800" onClick={()=>openHours(s.id)}>+h</button>
                        <button className="text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded hover:bg-slate-600" onClick={()=>openStage(s)}>Edit</button>
                      </div>
                    </div>
                    {(s.entries||[]).length>0&&<div className="mt-2 flex flex-wrap gap-1.5">{s.entries.map(e=>{const m=data.resources.find(r=>r.id===e.memberId);return(<div key={e.id} className="flex items-center gap-1 bg-slate-700 rounded px-2 py-0.5 text-xs"><span className="text-slate-300">{m?.name||"?"}</span><span className="text-teal-400">{e.hours}h</span><button onClick={()=>delEntry(s.id,e.id)} className="text-slate-500 hover:text-red-400 ml-1">×</button></div>);})}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {stageModal&&<Modal title={`Edit: ${stageForm.name}`} onClose={()=>setStageModal(null)}><Field label="Status"><select className={inp} value={stageForm.status} onChange={e=>setStageForm({...stageForm,status:e.target.value})}>{["Pending","In Progress","Done","Skipped"].map(s=><option key={s}>{s}</option>)}</select></Field><Field label="Start Date"><input type="date" className={inp} value={stageForm.startDate||""} onChange={e=>setStageForm({...stageForm,startDate:e.target.value})}/></Field><Field label="End Date"><input type="date" className={inp} value={stageForm.endDate||""} onChange={e=>setStageForm({...stageForm,endDate:e.target.value})}/></Field><div className="flex gap-3 mt-2"><button className={btnC()} onClick={saveStage}>Save</button><button className={btnC("ghost")} onClick={()=>setStageModal(null)}>Cancel</button></div></Modal>}
      {hoursModal&&<Modal title="Log Hours" onClose={()=>setHoursModal(null)}><Field label="Team Member"><select className={inp} value={hoursForm.memberId} onChange={e=>setHoursForm({...hoursForm,memberId:e.target.value})}><option value="">Select...</option>{data.resources.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Field><Field label="Hours"><input type="number" className={inp} min="0.5" step="0.5" value={hoursForm.hours} onChange={e=>setHoursForm({...hoursForm,hours:e.target.value})}/></Field><Field label="Date"><input type="date" className={inp} value={hoursForm.date} onChange={e=>setHoursForm({...hoursForm,date:e.target.value})}/></Field><Field label="Note"><input className={inp} value={hoursForm.note} onChange={e=>setHoursForm({...hoursForm,note:e.target.value})}/></Field><div className="flex gap-3 mt-2"><button className={btnC()} onClick={saveHours}>Log</button><button className={btnC("ghost")} onClick={()=>setHoursModal(null)}>Cancel</button></div></Modal>}
    </div>
  );
}

// ─── RESOURCES ────────────────────────────────────────────────────────────────
function Resources({data,save}) {
  const [form,setForm]=useState({name:"",role:"",email:""});
  const addR=()=>{if(!form.name.trim())return;save({...data,resources:[...data.resources,{...form,id:genId()}]});setForm({name:"",role:"",email:""});};
  const del=(id)=>save({...data,resources:data.resources.filter(r=>r.id!==id)});
  return (
    <div>
      <h2 className="text-lg font-bold text-white mb-4">Resource Pool</h2>
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 mb-6">
        <div className="text-sm font-semibold text-slate-300 mb-3">Add Team Member</div>
        <div className="flex gap-3">
          <input className={inp} placeholder="Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
          <input className={inp} placeholder="Role" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}/>
          <input className={inp} placeholder="Email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
          <button className={btnC()} onClick={addR}>Add</button>
        </div>
      </div>
      <div className="grid gap-3" style={{gridTemplateColumns:"repeat(auto-fill,minmax(190px,1fr))"}}>
        {data.resources.length===0&&<div className="text-slate-500 text-sm">No members yet.</div>}
        {data.resources.map(r=>{
          const hrs=data.pitches.reduce((s,p)=>{(p.stages||[]).forEach(st=>(st.entries||[]).forEach(e=>{if(e.memberId===r.id)s+=Number(e.hours)||0;}));return s;},0);
          return (
            <div key={r.id} className="rounded-xl border border-slate-700 bg-slate-800 p-4">
              <div className="flex items-center gap-3 mb-3"><div className="w-9 h-9 rounded-full bg-teal-700 flex items-center justify-center text-base font-bold text-white">{r.name[0]}</div><div><div className="font-semibold text-white text-sm">{r.name}</div><div className="text-xs text-slate-400">{r.role}</div></div></div>
              <div className="flex justify-between text-xs mb-3"><span className="text-slate-400">Total hours</span><span className="text-teal-400 font-semibold">{hrs}h</span></div>
              <button className={btnC("red","text-xs w-full")} onClick={()=>del(r.id)}>Remove</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [data,save,loaded]=useStorage();
  const [tab,setTab]=useState("dashboard");
  const tabs=[{id:"dashboard",l:"Dashboard"},{id:"outbound",l:"Outbound Tracker"},{id:"calendar",l:"Calendar"},{id:"pipeline",l:"Pitch Pipeline"},{id:"revenue",l:"Revenue Projection"},{id:"resources",l:"Resources"}];
  if(!loaded) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-teal-400 text-lg font-semibold">Loading...</div>;
  return (
    <div className="min-h-screen bg-slate-950 text-white" style={{fontFamily:"Inter,system-ui,sans-serif"}}>
      <div className="border-b border-slate-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-sm">P</div>
          <span className="font-bold text-white text-lg">PitchOS</span>
        </div>
        <div className="flex gap-1">
          {tabs.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${tab===t.id?"bg-teal-600 text-white":"text-slate-400 hover:text-white hover:bg-slate-800"}`}>{t.l}</button>
          ))}
        </div>
      </div>
      <div className="p-6">
        {tab==="dashboard"&&<Dashboard data={data}/>}
        {tab==="outbound"&&<OutboundTracker data={data} save={save}/>}
        {tab==="calendar"&&<CalendarTab data={data} save={save}/>}
        {tab==="pipeline"&&<PitchPipeline data={data} save={save}/>}
        {tab==="revenue"&&<RevenueProjection data={data} save={save}/>}
        {tab==="resources"&&<Resources data={data} save={save}/>}
      </div>
    </div>
  );
}
