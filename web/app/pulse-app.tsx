'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Activity,CalendarDays,Check,ChevronDown,Clock3,Dumbbell,ExternalLink,Info,MapPin,Radio,Users,X} from 'lucide-react';
import UclaCounts from './ucla-counts';
import BfitHoursPanel from './bfit-hours-panel';
import {useBfitHours} from './use-bfit-hours';
import {LEVELS,type Report} from '../lib/pulse';
import {FACILITIES,facilityWidget,type FacilityKey} from '../lib/facilities';

const AREA_NAMES:Record<string,string>={overall:'Whole gym',cardio:'Cardio',machines:'Strength machines',weights:'Free weights'};
function timeAgo(time:number,now:number){const minutes=Math.max(0,Math.floor((now-time)/60000));return minutes===0?'Just now':`${minutes} min ago`;}

function VisitHours({facility}:{facility:FacilityKey}){const hours=useBfitHours(facility);return <div className="visit-hours"><BfitHoursPanel schedule={hours.schedule} availability={hours.availability} warning={hours.warning} name={FACILITIES[facility].name}/></div>;}

export default function PulseApp(){
 const [tab,setTab]=useState('dashboard');
 const [facility,setFacility]=useState<FacilityKey>('bfit');
 const config=FACILITIES[facility];
 const [reports,setReports]=useState<Report[]>([]);
 const [authenticated,setAuthenticated]=useState(false);
 const [reportLoading,setReportLoading]=useState(false);
 const [reportError,setReportError]=useState('');
 const [reportOpen,setReportOpen]=useState(false);
 const [level,setLevel]=useState<number|null>(null);
 const [onSite,setOnSite]=useState(false);
 const [saving,setSaving]=useState(false);
 const [formError,setFormError]=useState('');
 const [toast,setToast]=useState('');
 const [now,setNow]=useState(0);
 const closeRef=useRef<HTMLButtonElement>(null);
 const openerRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),15000);return()=>clearInterval(timer);},[]);
 async function refreshReports(){
  setReportLoading(true);setReportError('');
  try{const response=await fetch('/api/pulse',{cache:'no-store'});const data=await response.json() as {reports:Report[];authenticated:boolean;error?:string};if(!response.ok)throw new Error(data.error);setReports(data.reports);setAuthenticated(data.authenticated);}
  catch(e){setReportError(e instanceof Error?e.message:'Observations could not be loaded.');}
  finally{setReportLoading(false);}
 }
 function openReport(){openerRef.current=document.activeElement as HTMLElement;setLevel(null);setOnSite(false);setFormError('');setReportOpen(true);refreshReports();}
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(timer);},[toast]);
 useEffect(()=>{
  if(!reportOpen)return;
  closeRef.current?.focus();const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  function key(e:KeyboardEvent){
   if(e.key==='Escape')setReportOpen(false);
   if(e.key==='Tab'){
    const items=Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button:not([disabled]),[role="dialog"] input,[role="dialog"] a[href]'));
    const first=items[0],last=items.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  }
  document.addEventListener('keydown',key);
  return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',key);openerRef.current?.focus();};
 },[reportOpen]);
 async function submit(e:FormEvent){
  e.preventDefault();if(level===null||!onSite)return;
  setSaving(true);setFormError('');
  try{
   const response=await fetch('/api/pulse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area:'overall',level,source:'student',onSite})});
   const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error);
   await refreshReports();setNow(Date.now());setReportOpen(false);setToast('Thanks! Your observation was shared separately from UCLA’s counts.');
  }catch(e){setFormError(e instanceof Error?e.message:'Could not save your observation. Please try again.');}
  finally{setSaving(false);}
 }
 function navigate(value:string){setTab(value);window.scrollTo({top:0,behavior:'smooth'});}
 const recent=reports.filter(r=>r.createdAt<=now&&now-r.createdAt<1800000).sort((a,b)=>b.createdAt-a.createdAt);
 return <div className="app-shell nom-app">
  <a className="skip-link" href="#main">Skip to content</a>
  <header className="nom-masthead">
   <div className="nom-toolbar"><button className="nom-brand" onClick={()=>navigate('dashboard')} aria-label="BFit Pulse home"><span className="brand-icon"><Dumbbell size={25}/></span><span>BFit <b>Pulse</b></span></button><a className="nom-campus" href={config.page} target="_blank" rel="noreferrer">UCLA <ExternalLink size={14}/></a></div>
   <div className="nom-hero"><p><MapPin size={14}/> {config.place} · LOS ANGELES</p><h1>{tab==='dashboard'?config.fullName:tab==='visit'?'Plan your visit':'About the data'}</h1><span>{tab==='dashboard'?'A little less waiting. A little more workout.':tab==='visit'?'Hours, directions, and the details before you go.':'Know where the numbers come from.'}</span></div>
  </header>
  <main id="main" className="nom-main">
   <div className="facility-tabs" role="tablist" aria-label="Choose a gym">{(['bfit','wooden'] as const).map(key=><button key={key} role="tab" id={'tab-'+key} aria-selected={facility===key} aria-controls="gym-panel" tabIndex={facility===key?0:-1} onKeyDown={event=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?'bfit':event.key==='End'?'wooden':key==='bfit'?'wooden':'bfit';setFacility(next);document.getElementById('tab-'+next)?.focus();}}} onClick={()=>setFacility(key)}><Dumbbell size={18}/><span>{key==='bfit'?'BFit':'Wooden'}</span></button>)}</div>
   <div id="gym-panel" role="tabpanel" aria-labelledby={'tab-'+facility}>

   {tab==='dashboard'&&<>
    <UclaCounts key={facility} facility={facility}/>
    {facility==='bfit'&&<details className="optional-reports" onToggle={e=>{if(e.currentTarget.open)refreshReports();}}><summary><span className="optional-report-icon"><Radio size={19}/></span><div><h2>At the gym right now?</h2><p>Share an optional community observation</p></div><ChevronDown size={19}/></summary><div className="optional-report-body"><p className="body-text">Tell others how the gym feels. Observations are separate from UCLA’s counts and stay visible for 30 minutes.</p><button className="button primary" onClick={openReport}>Share an observation</button>{reportLoading?<p className="fine-print" role="status">Loading observations…</p>:reportError?<p className="form-error" role="alert">{reportError}</p>:recent.length?<div className="optional-recent">{recent.slice(0,3).map(r=><div className="update-row" key={r.id}><Users size={19}/><div><b>{AREA_NAMES[r.area]||'Gym'} feels {LEVELS[r.level].name.toLowerCase()}</b><span>Community observation</span></div><time>{timeAgo(r.createdAt,now)}</time></div>)}</div>:<p className="fine-print">No recent community observations.</p>}</div></details>}
   </>}
   {tab==='visit'&&<>
    <VisitHours key={facility} facility={facility}/>
    <div className="planning-grid"><section className="white-card visit-card"><span className="round-icon"><MapPin size={25}/></span><h2>Find {config.name}</h2><p className="body-text">{facility==='bfit'?<>Carnesale Commons, underneath Bruin Plate<br/>251 Charles E Young Dr. W</>:<>Westwood Plaza at Bruin Walk<br/>Central campus, above Parking Structure 4</>}<br/>Los Angeles, CA 90095</p><div className="visit-actions"><a className="button primary" href={facility==='bfit'?'https://www.google.com/maps/search/?api=1&query=Bruin+Fitness+Center+UCLA':'https://www.google.com/maps/search/?api=1&query=John+Wooden+Center+UCLA'} target="_blank" rel="noreferrer">Get directions <ExternalLink size={16}/></a><a className="button outline" href={config.page} target="_blank" rel="noreferrer">UCLA facility page <ExternalLink size={16}/></a></div></section><section className="white-card"><span className="round-icon"><Info size={25}/></span><h2>Before you head over</h2><p className="body-text">Check today’s hours and the source update time. A count is a snapshot of people in an area, so it cannot tell you which benches or machines are available.</p><p className="body-text">Holiday and break hours can change. Confirm access policies and any unconfirmed hours on UCLA’s facility page.</p><button className="button outline" onClick={()=>navigate('dashboard')}>Back to live counts</button></section></div>
   </>}
   {tab==='source'&&<div className="about-grid">
    <section className="white-card"><span className="round-icon"><Activity size={25}/></span><h2>UCLA-linked counts</h2><p className="body-text">UCLA Recreation’s {config.name} page links to the public Connect2 Live Facility Counts widget. We use the same public feed for the selected gym’s workout areas and preserve its reported counts, listed capacities, and update times.</p><a className="text-action" href={facilityWidget(facility)} target="_blank" rel="noreferrer">View the original counts <ExternalLink size={16}/></a></section>
    <section className="white-card"><span className="round-icon"><Clock3 size={25}/></span><h2>Freshness comes first</h2><p className="body-text">While the selected gym is open and this page is visible, we check counts every 15 seconds. With a short shared cache, changes normally appear within about 30 seconds plus network delay. A refresh only changes the numbers if UCLA has posted a new count.</p><p className="body-text">Published closures take priority. Old numbers stay hidden while closed, when hours need confirmation, and until a new count arrives after reopening. Source timestamps are interpreted as campus Pacific time because the feed does not specify its time zone.</p></section>
    <section className="white-card"><h2>What occupancy means</h2><p className="body-text">Each percentage is the reported area count divided by its listed capacity. The total adds open-area reports; it is not a deduplicated building headcount or a verified safety limit.</p><p className="body-text">If a source update fails, a saved snapshot can appear with its original time and a warning. Missing data is never replaced with sample attendance.</p></section>
    <section className="white-card"><h2>Made by a student</h2><p className="body-text">BFit Pulse is an independent student project, not an official UCLA, Connect2, or NOM app.</p><p className="body-text">Optional community observations require sign-in and an on-site confirmation. Public names are not shown; physical presence and campus affiliation are not independently verified. These observations never change the UCLA-linked counts.</p>{facility==='bfit'&&<button className="text-action" onClick={openReport}>Share an observation</button>}</section>
   </div>}
   </div>
   <footer className="page-footer"><span><Dumbbell size={15}/> BFit Pulse</span><p>Independent student project · Not affiliated with UCLA or Connect2</p><a href={config.page} target="_blank" rel="noreferrer">Source: UCLA Recreation <ExternalLink size={13}/></a></footer>
  </main>
  <nav className="mobile-nav" aria-label="Main navigation">{[{key:'dashboard',name:'Live counts',Icon:Dumbbell},{key:'visit',name:'Your visit',Icon:CalendarDays},{key:'source',name:'About the data',Icon:Info}].map(({key,name,Icon})=><button key={key} aria-current={tab===key?'page':undefined} className={tab===key?'active':''} onClick={()=>navigate(key)}><Icon size={22}/><span>{name}</span></button>)}</nav>
  {toast&&<div className="toast" role="status"><Check size={18}/>{toast}</div>}
  {reportOpen&&<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!saving)setReportOpen(false);}}><section className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><button ref={closeRef} className="modal-close icon-button" aria-label="Close report" onClick={()=>setReportOpen(false)}><X size={21}/></button><span className="round-icon"><Radio size={25}/></span><p className="eyebrow">OPTIONAL COMMUNITY OBSERVATION</p><h2 id="report-title">How’s BFit feeling?</h2><p>Your observation stays separate from UCLA-linked counts.</p><form onSubmit={submit}><fieldset><legend className="field-label">Choose a crowd level</legend><div className="level-grid">{LEVELS.map((l,i)=><button type="button" key={l.name} aria-pressed={level===i} className={`level-choice ${l.color} ${level===i?'selected':''}`} onClick={()=>setLevel(i)}><span>{['🌿','☀️','🔥','⚡'][i]}</span><b>{l.name}</b><small>{['Lots of open equipment','Some equipment in use','Waiting for equipment','Most equipment occupied'][i]}</small>{level===i&&<Check size={16}/>}</button>)}</div></fieldset><label className="checkbox-label"><input type="checkbox" checked={onSite} onChange={e=>setOnSite(e.target.checked)}/><span>I am at BFit and reporting what I can see right now.</span></label>{formError&&<p className="form-error" role="alert">{formError}</p>}{reportLoading?<button className="button primary submit-button" disabled>Checking sign-in…</button>:!authenticated?<a className="button primary submit-button" href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in to contribute </a>:<button className="button primary submit-button" type="submit" disabled={saving||level===null||!onSite}>{saving?'Sending…':'Share observation'}</button>}<p className="fine-print">Your name is never shown. Your observation is visible for 30 minutes.</p></form></section></div>}
 </div>;
}
