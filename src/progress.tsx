import {optionTone} from './menu-colors';
import {ColorSelect} from './color-select';
import {useState} from 'react';
import {db} from './db';
import {workUnit} from './catalog';
import {coefficients,performance,sessionSignals,volumeRows,volumeWindow,windowLabel} from './adaptation';
import {priorityLabels} from './muscle-priorities';
import {MuscleMap} from './muscle-map';
import {Photos} from './photos';
import {completedWork,type WorkoutState} from './training';
import {id,muscleLabel,muscles,now,type BodyweightEntry,type Exercise,type ExerciseMachineBinding,type MuscleRegion,type Profile,type Program,type SetRecord,type VolumeTarget,type WorkoutSession} from './model';

type ProgressData={exercises:Exercise[];bindings:ExerciseMachineBinding[];sets:SetRecord[];sessions:WorkoutSession[];targets:VolumeTarget[];workoutStates:WorkoutState[];bodyweights:BodyweightEntry[]};
const format=(number:number)=>Number(number.toFixed(2));
const day=86_400_000;
function Metric({name,value,hint}:{name:string;value?:number|string;hint:string}){
 return <div className="inner"><p className="kicker">{name}</p><strong className="metric">{value??'—'}</strong><p className="muted">{hint}</p></div>;
}
export function Bodyweight({profile,entries}:{profile:Profile;entries:BodyweightEntry[]}){
 const [weight,setWeight]=useState('');
 const [error,setError]=useState('');
 return <section className="panel stack">
  <h2>Bodyweight</h2><strong className="metric">{profile.weightKg} kg</strong>
  <form className="columns" onSubmit={async event=>{
   event.preventDefault();setError('');
   const kg=Number(weight);
   if(!Number.isFinite(kg)||kg<=0){setError('Enter a valid bodyweight.');return}
   try{const date=now();await db.transaction('rw',[db.bodyweights,db.profiles],async()=>{
    await db.bodyweights.add({id:id(),date,weightKg:kg});
    await db.profiles.update(profile.id,{weightKg:kg,updatedAt:date});
   });setWeight('')}catch(error){setError((error as Error).message)}
  }}><label>New measurement (kg)<input type="number" required min="0.1" step="0.1" inputMode="decimal" value={weight} onChange={event=>setWeight(event.target.value)}/></label><button className="primary">Log measurement</button></form>
  {error&&<p role="alert" className="notice">{error}</p>}
  {entries.length<2?<p className="muted">Two measurements in the selected range are needed for a change.</p>:<p>Change in range · {format(entries.at(-1)!.weightKg-entries[0].weightKg)} kg</p>}
  {entries.length>0&&<details data-tone="teal"><summary>Measurements in range · {entries.length}</summary>{[...entries].reverse().map(item=><div className="spread line" key={item.id}><span>{new Date(item.date).toLocaleDateString()}</span><strong>{item.weightKg} kg</strong></div>)}</details>}
 </section>;
}
function VolumeDetails({row,side,setSide,select,rows,priority,exerciseStats}:{row:ReturnType<typeof volumeRows>[number];side:'Front'|'Back';setSide:(value:'Front'|'Back')=>void;select:(muscle:MuscleRegion)=>void;rows:ReturnType<typeof volumeRows>;priority:string;exerciseStats:{exercise:Exercise;primary:number;secondary:number;count:number}[]}){
 const colors=Object.fromEntries(rows.map(item=>[item.muscle,item.completed===0?'#6d7668':item.target===undefined?'#89a194':item.completed<item.target?'#c29b54':item.completed===item.target?'#a5d370':'#e1a372']));
 const state=row.frequency===0?'Insufficient data':row.target===undefined?'No approved target':row.completed===row.target?'At target':row.completed<row.target?'Below target':'Above target';
 const window=windowLabel(row.window);
 return <section className="panel stack">
  <div className="spread"><h2>Muscle activity</h2><span className="pill">{window}</span></div>
  <p className="muted">Training volume is not a measure of muscle size or development.</p>
  <div className="map-layout"><div className="stack">
   <div className="chips">{(['Front','Back'] as const).map(value=><button data-tone={value==="Front"?"blue":"teal"} key={value} aria-pressed={side===value} onClick={()=>setSide(value)}>{value}</button>)}</div>
   <MuscleMap side={side} selected={row.muscle} onSelect={select} colors={colors}/>
  </div><div className="stack">
   <label>Muscle region<ColorSelect value={row.muscle} onChange={event=>select(event.target.value as MuscleRegion)}>{muscles.map(muscle=><option key={muscle} value={muscle}>{muscleLabel(muscle)}</option>)}</ColorSelect></label>
   <div><h2>{muscleLabel(row.muscle)}</h2><p>{state} · {priority} priority</p></div>
   <dl className="facts"><dt>Recommended sets</dt><dd>{row.target===undefined?'—':format(row.target)}</dd><dt>Completed sets</dt><dd>{format(row.completed)}</dd><dt>Remaining planned</dt><dd>{format(row.remaining)}</dd><dt>Primary contribution</dt><dd>{format(row.primary)}</dd><dt>Secondary contribution</dt><dd>{format(row.secondary)}</dd><dt>Training frequency</dt><dd>{row.frequency} sessions</dd></dl>
   <details data-tone="violet"><summary>Target reason</summary><p>{row.target===undefined?'Approve a program to establish a volume target.':row.reason.split(' · ').at(-1)}</p></details>
  </div></div>
  <p className="muted">{row.trend===undefined?'Volume trend needs at least two contributing sessions in each of two consecutive windows.':`Volume change vs previous ${window.toLowerCase()} · ${format(row.trend)} sets`}</p>
  <details data-tone="blue"><summary>Exercises in selected date range</summary>{exerciseStats.length?exerciseStats.map(({exercise,primary,secondary,count})=><p className="line" key={exercise.id}>{exercise.name} · {count} working sets · {format(primary)} primary · {format(secondary)} secondary</p>):<p className="muted">Log at least one contributing working set in the selected range.</p>}</details>
 </section>;
}
export function Progress({data,profile,program,view,includeFailure,onFailure}:{data:ProgressData;profile:Profile;program?:Program;view:'Overview'|'Muscles'|'Photos';includeFailure:boolean;onFailure:(value:boolean)=>void}){
 const [period,setPeriod]=useState('week');
 const [side,setSide]=useState<'Front'|'Back'>('Front');
 const [muscle,select]=useState<MuscleRegion>('upperChest');
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const date=Date.now();
 const start=period==='custom'?(from?Date.parse(from+'T00:00:00'):-Infinity):date-(period==='week'?7:30)*day;
 const end=period==='custom'&&to?Date.parse(to+'T00:00:00')+day:date;
 const inRange=(time:string)=>Date.parse(time)>=start&&Date.parse(time)<=end;
 const records=data.sets.filter(set=>inRange(set.timestamp));
 const byExercise=new Map(data.exercises.map(exercise=>[exercise.id,exercise]));
 const work=records.filter(set=>completedWork(set)&&byExercise.get(set.exerciseId)?.movementPattern!=='Conditioning');
 const sessions=data.sessions.filter(session=>session.status==='completed'&&inRange(session.startedAt));
 const observations=sessionSignals(sessions,data.workoutStates,records);
 const durations=sessions.flatMap(session=>session.endedAt&&Date.parse(session.endedAt)>=Date.parse(session.startedAt)?[(Date.parse(session.endedAt)-Date.parse(session.startedAt))/60_000]:[]);
 const rows=volumeRows(profile,program,data.exercises,data.sets,data.sessions,data.targets,data.workoutStates,new Date(),includeFailure);
 const row=rows.find(item=>item.muscle===muscle)!;
 const trends=data.bindings.filter(binding=>binding.configurationConfirmed&&byExercise.get(binding.exerciseId)?.movementPattern!=='Conditioning').map(binding=>({binding,trend:performance(binding,records,sessions,byExercise.get(binding.exerciseId))}));
 const ranked=trends.filter(item=>item.trend.delta!==undefined).sort((a,b)=>b.trend.delta!-a.trend.delta!);
 const mostImproved=ranked.find(item=>item.trend.state==='Improving');
 const stagnant=ranked.filter(item=>item.trend.state==='Stagnating');
 const focused=trends.filter(item=>{const contribution=coefficients(byExercise.get(item.binding.exerciseId),muscle,profile.indirectWeight);return contribution.primary>0||contribution.secondary>0});
 const entries=data.bodyweights.filter(entry=>inRange(entry.date)).sort((a,b)=>a.date.localeCompare(b.date));
 const weeks=new Set(sessions.map(session=>volumeWindow('calendar-week',new Date(session.startedAt)).from));
 const span=Number.isFinite(start)&&Number.isFinite(end)?Math.floor((end-start)/day/7):0;
 const exerciseStats=data.exercises.flatMap(exercise=>{
  const weights=coefficients(exercise,muscle,profile.indirectWeight),sets=work.filter(set=>set.exerciseId===exercise.id);
  return sets.length&&(weights.primary||weights.secondary)?[{exercise,count:sets.length,primary:sets.length*weights.primary,secondary:sets.length*weights.secondary}]:[];
 });
 const weekly=work.filter(set=>Date.parse(set.timestamp)>=date-7*day).length;
 if(view==='Photos')return <Photos/>;
 return <>
  <section className="panel stack">
   <div className="spread"><h2>Training log</h2><span className="pill">{period==='week'?'Last 7 days':period==='month'?'Last 30 days':'Custom range'}</span></div>
   <div className="chips">{['week','month','custom'].map(value=><button data-tone={value==="week"?"teal":value==="month"?"blue":"violet"} key={value} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{value==='week'?'Week':value==='month'?'Month':'Custom'}</button>)}</div>
   {period==='custom'&&<div className="columns"><label>From<input type="date" value={from} onChange={event=>setFrom(event.target.value)}/></label><label>To<input type="date" min={from} value={to} onChange={event=>setTo(event.target.value)}/></label></div>}
   {view==='Overview'&&<div className="columns">
    <Metric name="Completed workouts" value={sessions.length||undefined} hint={sessions.length?'In selected range':'Finish one workout in range.'}/>
    <Metric name="Average duration" value={durations.length?Math.round(durations.reduce((sum,value)=>sum+value,0)/durations.length)+' min':undefined} hint={durations.length?'From workouts with an end time':'Finish one timed workout in range.'}/>
    <Metric name="Working sets" value={weekly||undefined} hint={weekly?'Trailing 7 days within selected range':'Log one working set in the trailing 7 days and selected range.'}/>
    <Metric name="Consistency" value={span>=2&&sessions.length?`${weeks.size} active weeks`:undefined} hint={span>=2&&sessions.length?'Calendar weeks with at least one completed workout.':'Select at least two weeks with one completed workout.'}/>
   </div>}
  </section>
  {view==='Overview'?<>
  <Bodyweight profile={profile} entries={entries}/>
  <section className="panel stack"><h2>Session observations</h2>
   {observations.signals.length?observations.signals.map(signal=><p key={signal.code+signal.reason}>{signal.reason}</p>):<p className="muted">{observations.hasTwoSessions?'No repeated effort, volume, or discomfort signal in the last two sessions in range.':'Complete two workouts with logged effort in the selected range to assess repeated signals.'}</p>}
  </section>
  </>:<>
  <VolumeDetails row={row} side={side} setSide={setSide} select={select} rows={rows} priority={priorityLabels[row.priority]} exerciseStats={exerciseStats}/>
  <section className="panel stack"><h2>Machine performance</h2>
   <p className="muted">Performance compares rep-adjusted sets or timed holds on the same confirmed binding in the selected range.</p>
   {mostImproved?<p>Most improved · {mostImproved.binding.bindingName} · +{format(mostImproved.trend.delta!)}%</p>:<p className="muted">Most improved · Two comparable sessions on one machine and a gain above 1% are needed.</p>}
   {stagnant.length?<p>Stagnating · {stagnant.map(item=>item.binding.bindingName).join(', ')}</p>:<p className="muted">Stagnation · Two comparable sessions within 1% are needed.</p>}
   <details data-tone={optionTone(muscle,0)}><summary>{muscleLabel(muscle)} performance</summary>
   {focused.length?focused.map(({binding,trend})=><div className="line" key={binding.id}><strong>{binding.bindingName} · {trend.state}</strong><p className="muted">{trend.reason}</p>{trend.samples[0]&&<p>Latest best · {trend.samples[0].best.weightMagnitude} {binding.unit} × {trend.samples[0].best.reps} {workUnit(byExercise.get(binding.exerciseId))}</p>}</div>):<p className="muted">Add a confirmed binding for a contributing exercise and log two workouts.</p>}
   </details>
   <details data-tone="amber"><summary>Personal records</summary>
    {ranked.length?ranked.map(({binding,trend})=>{
     const measure=workUnit(byExercise.get(binding.exerciseId));
     const peak=[...trend.samples].sort((a,b)=>measure==='seconds'?b.best.reps-a.best.reps:b.best.weightMagnitude-a.best.weightMagnitude||b.best.reps-a.best.reps)[0].best;
     return <p className="line" key={binding.id}>{binding.bindingName} · {peak.weightMagnitude} {binding.unit} × {peak.reps} {measure} · {new Date(peak.timestamp).toLocaleDateString()}</p>;
    }):<p className="muted">Two sessions with working sets on a confirmed machine are required.</p>}
   </details>
   <label className="check"><input type="checkbox" checked={includeFailure} onChange={event=>onFailure(event.target.checked)}/>Include completed failure sets in muscle volume</label>
  </section>
  </>}
 </>;
}
