import {ColorSelect} from './color-select';
import {useState} from 'react';
import {muscleGroups,roundNumber,total,type Credit} from './cycle';
import {muscles,muscleLabel,now,type Profile,type Program,type MuscleRegion} from './model';
import type {Finding,RoutineReview} from './routine-review';
import {sessionName} from './splits';
import {saveProfile} from './db';

function Findings({items}:{items:Finding[]}){
 return <>{[true,false].map(essential=>{
  const entries=items.filter(item=>item.essential===essential);
  return entries.length?<div key={String(essential)}>
   <h3>{essential?'Essential changes':'Optional refinements'}</h3>
   {entries.map((item,index)=><p key={index} className="line">{item.text}</p>)}
  </div>:null;
 })}</>;
}
function credit(item:Credit){
 return roundNumber(item.direct)+' direct + '+roundNumber(item.indirect)+' indirect';
}
export function RoutinePanel({review,program,changes,original}:{review:RoutineReview;program:Program;changes?:Finding[];original?:RoutineReview}){
 const [repeats,setRepeats]=useState(1);
 const {timing,rows}=review.volume;
 const [region,setRegion]=useState<string>('Chest');
 const row=rows.find(item=>item.name===region)!;
 const before=original?.volume.rows.find(item=>item.name===region);
 const range=review.ranges.get(row.name);
 return <>
  {changes?.length?<Findings items={changes}/>:null}
  <details data-tone="teal" className="list-item"><summary>Cycle and muscle volume<small>{program.sessions.length} workouts · {roundNumber(timing.days)} days per cycle</small></summary>
   <div className="stack">
    <p>{program.sessions.map(item=>sessionName(item,program)+(item.restAfter?' → Rest × '+item.restAfter:'')).join(' → ')} → Repeat</p>
    <p className="muted">{timing.explicit?'Includes every rest day, including after the last workout.':timing.fixed?'Weekday schedule.':timing.observed?'Based on time between logged repeats.':'Estimated from your availability until a repeat is logged.'} {roundNumber(7/timing.days)} cycles per week.</p>
    {timing.observed!==undefined&&<p>Observed average · {roundNumber(timing.observed)} days over {timing.durations.length} measured cycles</p>}
    <label>Muscle group or region<ColorSelect value={region} onChange={event=>setRegion(event.target.value)}>
     <optgroup label="Groups">{Object.keys(muscleGroups).map(name=><option key={name}>{name}</option>)}</optgroup>
     <optgroup label="Regions">{muscles.map(name=><option key={name} value={name}>{muscleLabel(name)}</option>)}</optgroup>
    </ColorSelect></label>
    <p className="muted">Priority · {row.priority}</p>
    {row.workouts.map((item,i)=><div key={i} className="line"><strong>{sessionName(program.sessions[i],program)}</strong><p>{credit(item)}</p></div>)}
    <div><h3>Complete cycle</h3><p>{credit(row.cycle)} · {roundNumber(total(row.cycle))} credited sets</p></div>
    <label>Cycle repeats<ColorSelect value={repeats} onChange={event=>setRepeats(Number(event.target.value))}>{Array.from({length:52},(_,i)=><option key={i}>{i+1}</option>)}</ColorSelect></label>
    {repeats>1&&<p>{roundNumber(timing.days*repeats)} days · {credit({direct:row.cycle.direct*repeats,indirect:row.cycle.indirect*repeats})}</p>}
    <div><h3>Weekly average</h3><p>{credit(row.weekly)} · {roundNumber(total(row.weekly))} credited sets</p>
     <p>{roundNumber(row.frequency)} direct sessions per week</p>
     {before&&<p>Original plan · {roundNumber(total(before.weekly))} credited sets per week</p>}
     {range&&<p className="muted">Starting guide · {range} sets per week. Adjust for recovery and progress.</p>}
     {row.actualWeekly&&<p>Logged weekly average · {credit(row.actualWeekly)}</p>}
    </div>
    <p className="muted">A set counts once per group. Indirect work uses your selected credit. Weekly averages use seven days divided by the cycle length.</p>
   </div>
  </details>
  <details data-tone="blue" className="list-item"><summary>Routine review<small>{review.issues.length} points to review</small></summary>
   <Findings items={review.issues}/>
   {!review.issues.length&&<p>No issues found for your current preferences.</p>}
   <p className="muted">Time estimates include five minutes to warm up, setup, working sets and planned rest.</p>
   {review.evidence.length>0&&<details data-tone="amber"><summary>Machine history</summary>{review.evidence.map((entry,i)=><p key={i}>{entry}</p>)}</details>}
  </details>
 </>;
}

export function RecoveryCheck({profile}:{profile:Profile}){
 const [fatigue,setFatigue]=useState(profile.recovery?.fatigue??false);
 const [sore,setSore]=useState<MuscleRegion[]>(profile.recovery?.sore??[]);
 const [status,setStatus]=useState('');
 return <details data-tone="coral" className="list-item"><summary>Fatigue and soreness<small>Recovery check-in · applies for 48 hours</small></summary>
  <div className="stack">
   <label className="check"><input type="checkbox" checked={fatigue} onChange={event=>setFatigue(event.target.checked)}/>I feel unusually fatigued</label>
   <label>Sore muscles<ColorSelect value="" onChange={event=>{const muscle=event.target.value as MuscleRegion;if(muscle&&!sore.includes(muscle))setSore([...sore,muscle])}}>
    <option value="">Choose a muscle</option>{muscles.map(muscle=><option key={muscle} value={muscle}>{muscleLabel(muscle)}</option>)}
   </ColorSelect></label>
   <div className="chips">{sore.map(muscle=><button key={muscle} onClick={()=>setSore(sore.filter(item=>item!==muscle))}>{muscleLabel(muscle)} ×</button>)}</div>
   <button onClick={()=>{const date=now();void saveProfile({...profile,updatedAt:date,recovery:{date,fatigue,sore}}).then(()=>setStatus('Recovery check-in saved.')).catch(error=>setStatus(error.message))}}>Save check-in</button>
   {status&&<p role="status">{status}</p>}
  </div>
 </details>;
}
