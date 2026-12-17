'use client';

import { useEffect, useRef, useState } from 'react';
import { Activity, Cable, ChevronDown, ChevronRight, Clock3, Dumbbell, ExternalLink, HeartPulse, Info, PersonStanding, RotateCcw, Weight } from 'lucide-react';
import { CAMPUS_TIME_ZONE, applyAreaClosures, countsAreStale, type OfficialResponse, type OfficialSnapshot, type OfficialZone } from '../lib/ucla-counts';
import { fetchJsonWithTimeout, RequestTimeoutError } from '../lib/network';
import { useBfitHours } from './use-bfit-hours';
import BfitHoursPanel from './bfit-hours-panel';
import {attendanceDisplayMode} from '../lib/bfit-hours';
import {FACILITIES,facilityWidget,type FacilityKey} from '../lib/facilities';

const sourceTime = (value: number | null) => value===null ? 'Update time unavailable' : new Intl.DateTimeFormat('en-US',{timeZone:CAMPUS_TIME_ZONE,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(value);
function age(value:number|null,now:number){
  if(value===null)return '';
  const minutes=Math.floor((now-value)/60_000);
  if(minutes<0)return 'update time needs checking';
  if(minutes===0)return 'less than a minute ago';
  if(minutes<60)return `${minutes} min ago`;
  const hours=Math.floor(minutes/60),remaining=minutes%60;
  if(hours<24)return `${hours} ${hours===1?'hour':'hours'}${remaining?` ${remaining} min`:''} ago`;
  const days=Math.floor(hours/24);return `${days} ${days===1?'day':'days'} ago`;
}
export default function UclaCounts({facility='bfit'}:{facility?:FacilityKey}) {
  const config=FACILITIES[facility];
  const areaNames:Record<number,string>=config.areas;
  const hours=useBfitHours(facility);
  const [example,setExample]=useState(false);
  const [filter,setFilter]=useState('all');
  const [data,setData] = useState<OfficialResponse>({snapshot:null,cached:false});
  const [loading,setLoading] = useState(true);
  const [now,setNow] = useState(Date.now());
  const inFlight=useRef(false);
  async function refresh() {
    if(inFlight.current)return;
    inFlight.current=true;
    setLoading(true);
    try {
      const response = await fetchJsonWithTimeout<OfficialResponse>('/api/ucla-counts?facility='+facility,{cache:'no-store'});
      const result = response.data;
      if(!result || !Object.prototype.hasOwnProperty.call(result,'snapshot'))throw new Error('The count service returned an unexpected response. Please try again.');
      if (!response.ok && !result.snapshot) throw new Error(result.error || 'Counts are temporarily unavailable.');
      setData(result);
    } catch(e) {
      setData(previous=>({...previous,cached:!!previous.snapshot,error:e instanceof RequestTimeoutError?'This update took too long. We’ll try again automatically; you can also use Check again.':e instanceof Error?e.message:'Counts are temporarily unavailable.'}));
    } finally {inFlight.current=false;setNow(Date.now());setLoading(false);}
  }
  useEffect(()=>{
    if(hours.availability?.status!=='open')return;
    refresh();
    const checkVisible=()=>{if(document.visibilityState==='visible')refresh();};
    const timer=setInterval(checkVisible,15_000);
    document.addEventListener('visibilitychange',checkVisible);
    window.addEventListener('focus',checkVisible);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',checkVisible);window.removeEventListener('focus',checkVisible);};
  },[hours.availability?.status,hours.availability?.openedAt]);
  const liveSnapshot=applyAreaClosures(data.snapshot,hours.schedule.areaClosures);
  const exampleCounts=facility==='bfit'?[21,13,27,22,18]:[0,11,18,9,43,26,22,41];
  const exampleZones=Object.entries(areaNames).map(([id,name],index)=>{const capacity=(facility==='bfit'?[100,30,80,50,50]:[1808,50,60,20,65,40,45,50])[index],count=exampleCounts[index];return {id:Number(id),name,count,capacity,percent:Math.round(count/capacity*100),isClosed:!!hours.schedule.areaClosures?.[Number(id)],sourceTimestamp:'',updatedAt:null,closureNote:hours.schedule.areaClosures?.[Number(id)]};});
  const openExamples=exampleZones.filter(z=>!z.isClosed);
  const exampleTotal=openExamples.reduce((n,z)=>n+z.count,0),exampleCapacity=openExamples.reduce((n,z)=>n+z.capacity,0);
  const snapshot:OfficialSnapshot|null=example?{zones:exampleZones,reportedCount:exampleTotal,capacity:exampleCapacity,percent:Math.round(exampleTotal/exampleCapacity*100),fetchedAt:0,oldestUpdatedAt:null,allClosed:false,assumedTimeZone:CAMPUS_TIME_ZONE}:liveSnapshot;
  const stale=snapshot?countsAreStale(snapshot,now):false;
  const openAreas=snapshot?.zones.filter(zone=>!zone.isClosed).length??0;
  const availability=hours.availability;
  const mode=example?'counts':attendanceDisplayMode(availability,snapshot,hours.now);
  const beforeOpening=mode==='awaiting-count';
  const liveClosed=mode==='feed-closed';
  const showNumbers=mode==='counts';
  const closed=mode==='closed'||liveClosed;
  const ids=(showNumbers&&snapshot?snapshot.zones.map(z=>z.id):Object.keys(areaNames).map(Number)).filter(id=>filter==='all'||(filter==='cardio'?(config.cardioIds as readonly number[]).includes(id):(config.strengthIds as readonly number[]).includes(id)));
  const groups=showNumbers&&snapshot?[{label:'Open areas',ids:ids.filter(id=>!snapshot.zones.find(z=>z.id===id)?.isClosed)},{label:'Closed areas',ids:ids.filter(id=>snapshot.zones.find(z=>z.id===id)?.isClosed)}]:[{label:availability?.status==='open'&&!liveClosed?'Open now':'Workout areas',ids}];
  return <section className="official-panel" aria-labelledby="official-title">
    <div className="section-heading"><div><h2 id="official-title">At a glance</h2><p>UCLA-linked counts & opening hours</p></div><button className="refresh-button" onClick={()=>{hours.refresh();if(availability?.status==='open')refresh();}} disabled={availability?.status==='open'?loading:hours.loading} aria-label="Refresh UCLA counts"><RotateCcw size={18} className={(availability?.status==='open'?loading:hours.loading)?'spinning':''}/><span>{(availability?.status==='open'?loading:hours.loading)?'Checking':'Refresh'}</span></button></div>
    <BfitHoursPanel schedule={hours.schedule} availability={availability} warning={hours.warning} liveClosed={liveClosed} name={config.name}/>
    <div className="example-toggle"><button className="text-action" onClick={()=>setExample(!example)}>{example?'Exit example preview':'See an example with counts'}</button></div>
    {example&&<div className="example-banner" role="status"><Info size={22}/><div><b>Example preview · Not live</b><p>These made-up numbers show how the design looks with attendance. Today’s real hours above still apply.</p></div><button onClick={()=>setExample(false)} aria-label="Close example preview">Close</button></div>}
    {!example&&hours.schedule.areaClosures&&<div className="inline-notice"><Info size={19}/><p><b>Collins Court is closed for renovations.</b> UCLA’s facility notice takes priority over the count feed. Its count is excluded from totals.</p></div>}
    {showNumbers&&snapshot&&<div className="nom-overview"><div><span>{example?'Example people count':'People counted'}</span><strong>{snapshot.reportedCount}<small>people</small></strong><p>Across {openAreas} open workout areas</p></div><div><span>Capacity in use</span><strong className={snapshot.percent!==null&&snapshot.percent>=80?'tone-busy':snapshot.percent!==null&&snapshot.percent>=50?'tone-medium':'tone-quiet'}>{snapshot.percent===null?'—':snapshot.percent+'%'}<small>occupied</small></strong><p>{snapshot.capacity} total listed capacity</p></div><p className="nom-overview-note">A sum of area reports, not a unique building headcount.</p></div>}
    {beforeOpening&&<div className="inline-notice" role="status"><Clock3 size={19}/><p><b>Open — waiting for a new count.</b> The saved report predates this opening period. Attendance will appear when UCLA posts a fresh update.</p></div>}
    {showNumbers&&!snapshot&&<div className="inline-notice" role="status"><Activity size={19}/><p><b>{loading?'Getting the latest counts…':'Counts are temporarily unavailable.'}</b> {loading?'Checking UCLA’s public count feed.':data.error||'We’ll retry automatically.'}</p></div>}
    {showNumbers&&snapshot&&!example&&(stale||data.cached)&&<div className="inline-notice warning" role="status"><Info size={19}/><p><b>{data.cached?'Showing the last saved counts.':'These counts may be out of date.'}</b> {data.cached?'The source could not be refreshed.':'Some source times are over an hour old or unclear.'} Check the update times before relying on these numbers.</p></div>}
    <div className="area-toolbar"><h2>{example?'Example workout areas':'Explore the gym'}</h2><div className="area-filters" aria-label="Filter workout areas">{[{key:'all',label:'All areas'},{key:'strength',label:'Strength'},{key:'cardio',label:facility==='wooden'?'Cardio':'Cardio & stretch'}].map(item=><button key={item.key} aria-pressed={filter===item.key} className={filter===item.key?'selected':''} onClick={()=>setFilter(item.key)}>{item.label}</button>)}</div></div>
    {groups.filter(group=>group.ids.length).map(group=><section className="nom-area-group" key={group.label} aria-label={group.label}><div className="list-heading"><h3>{group.label}</h3><span>{group.ids.length} {group.ids.length===1?'area':'areas'}</span></div><div className="official-zones">{group.ids.map(id=><ZoneRow key={id} id={id} zone={showNumbers?snapshot?.zones.find(z=>z.id===id):undefined} mode={mode} loading={loading} sourceTime={sourceTime} name={areaNames[id]} example={example}/>)}</div></section>)}
    <div className="nom-freshness"><Clock3 size={16}/><p>{example?'Example numbers only — no live attendance is shown in this preview.':showNumbers&&snapshot?<>Oldest source update: <b>{sourceTime(snapshot.oldestUpdatedAt)}</b>{snapshot.oldestUpdatedAt!==null&&<span> · {age(snapshot.oldestUpdatedAt,now)}</span>}</>:closed?'Past attendance is hidden while the gym is closed.':availability?.status==='unknown'?'Attendance stays hidden until current hours are confirmed.':'Fresh counts appear when UCLA updates the source.'}</p></div>
    <div className="official-links"><a href={facilityWidget(facility)} target="_blank" rel="noreferrer">Original UCLA-linked counts <ExternalLink size={14}/></a><a href={config.page} target="_blank" rel="noreferrer">UCLA {config.name} page <ExternalLink size={14}/></a></div>
    <details className="count-explanation"><summary>How to read these numbers <ChevronDown size={17}/></summary><div><p><b>Count</b> means people reported in that area. <b>Capacity in use</b> is that count divided by the area’s listed capacity, not the percentage of equipment occupied. Green, amber, and red distinguish percentages below 50%, 50–79%, and 80% or more; these are display bands, not UCLA wait-time predictions.</p><p>Totals sum open-area reports, which may have different update times. They are not a deduplicated building headcount or a verified safety limit. Counts cannot tell you which machines or benches are free.</p><p>While the selected gym is open and the page is visible, we check every 15 seconds. Source changes normally appear within about 30 seconds plus network delay. Refreshing does not mean UCLA has taken a new count. Campus times are Pacific; the source omits its time zone.</p>{showNumbers&&snapshot&&!example&&<p>Last checked: {sourceTime(now)}. Original UCLA area names: {snapshot.zones.map(z=>z.name).join(' · ')}.</p>}</div></details>
  </section>;
}

function ZoneRow({id,zone,mode,loading,sourceTime,name,example=false}:{id:number;zone?:OfficialZone;mode:string;loading:boolean;sourceTime:(value:number|null)=>string;name:string;example?:boolean}){
 const glyphs:Record<number,typeof Dumbbell>={4006:HeartPulse,4008:PersonStanding,4009:Dumbbell,4010:Cable,4011:Weight,3901:HeartPulse,3902:Weight,3903:Dumbbell,3904:Cable,4339:Weight};
 const Glyph=glyphs[id]||Dumbbell;
 const isClosed=mode==='closed'||mode==='feed-closed'||zone?.isClosed;
 const status=isClosed?'Closed':mode==='unknown-hours'?'Check hours':mode==='waiting-hours'?'Checking':mode==='awaiting-count'?'Awaiting count':loading?'Checking':'Unavailable';
 const tone=zone&&!zone.isClosed?(zone.percent>=80?'busy':zone.percent>=50?'medium':'quiet'):'neutral';
 return <details className={'nom-zone '+(isClosed?'is-closed':'')}><summary><span className="zone-glyph"><Glyph size={22}/></span><span className="zone-title"><b>{name||zone?.name}</b><small>{zone&&!zone.isClosed?zone.count+' people · capacity '+zone.capacity:isClosed?'Attendance hidden':mode==='unknown-hours'?'Confirm current opening hours':'No fresh count to display'}</small></span><span className={'zone-occupancy tone-'+tone}><b>{zone&&!zone.isClosed?zone.percent+'%':status}</b><small>{zone&&!zone.isClosed?'capacity in use':isClosed?'UCLA hours':'Tap for details'}</small></span><ChevronRight size={18} className="zone-chevron"/></summary><div className="zone-details">{zone&&!zone.isClosed?<><div className="zone-meter" role="img" aria-label={zone.percent+'% of listed capacity in use'}><span className={'fill-'+tone} style={{width:Math.min(100,zone.percent)+'%'}}/></div><p><b>{zone.count} people counted</b> out of a listed capacity of {zone.capacity}.</p>{example?<p>Illustrative numbers, not a UCLA attendance report.</p>:<p>UCLA last updated <time dateTime={zone.sourceTimestamp}>{sourceTime(zone.updatedAt)}</time>.</p>}<p className="zone-original">UCLA area name: {zone.name}</p></>:<p>{isClosed?zone?.closureNote||'This area is marked closed, so past attendance numbers are hidden.':mode==='unknown-hours'?'The current schedule needs confirmation. We hide past counts so they cannot be mistaken for current activity.':'There is no current attendance count to show. Check the source update again shortly.'}</p>}</div></details>;
}
