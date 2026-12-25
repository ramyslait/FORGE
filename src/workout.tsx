import {useEffect,useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {ArrowRight,Check,Timer} from 'lucide-react';
import {sessionName} from './splits';
import {restRemaining} from './engine';
import {db} from './db';
import {workUnit} from './catalog';
import {BindingForm} from './inventory';
import {Proposals} from './proposals';
import {id,muscleLabel,now,type Equipment,type Exercise,type ExerciseMachineBinding,type HistoricalWeightNote,type InjuryRecord,type Program,type SetRecord,type Settings,type WorkoutSession,type SessionTemplate,type ProgramProposal} from './model';
import {alternatives,bindingHistory,completedWork,finishWorkout,isRestricted,recommendation,saveSet,startWorkout,targetRir,type Effort,type Prescription,type WorkoutState} from './training';

type Data={equipment:Equipment[];exercises:Exercise[];bindings:ExerciseMachineBinding[];injuries:InjuryRecord[];programs:Program[];sets:SetRecord[];sessions:WorkoutSession[];settings?:Settings;proposals:ProgramProposal[]};
interface WorkoutChoice {
 data:Data;
 program:Program;
 next:SessionTemplate;
 selectedId?:string;
 onChoose:(id:string)=>void;
}
export function WorkoutPicker({data,program,next,selectedId,onChoose,onStart}:WorkoutChoice&{onStart:(session:SessionTemplate)=>void}){
 const [open,setOpen]=useState(false);
 const choices=program.sessions.filter(item=>item.exercises.length);
 const selected=choices.find(item=>item.id===selectedId)??next;
 const rest=restRemaining(program,data.sessions);
 const names=(session:SessionTemplate)=>session.exercises.map(item=>data.exercises.find(exercise=>exercise.id===item.exerciseId)?.name??item.exerciseId);
 return <>
  <div>
   <p className="eyebrow">{rest?'Rest recommended today':selected===next?'Recommended workout':'Your choice'}</p>
   {rest>0&&<p className="muted">{rest} {rest===1?'day':'days'} until the next planned workout. You can still train today.</p>}
   <h2>{sessionName(selected,program)}</h2>
   <p className="muted">{program.split} · {selected.exercises.length} exercises</p>
  </div>
  <button className="primary spread" onClick={()=>onStart(selected)}>Start workout<ArrowRight size={19}/></button>
  {choices.length>1&&<details className="home-exercises" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
   <summary>Choose another workout</summary>
   <div className="stack workout-choices">
    {choices.map(item=><button className="spread" key={item.id} aria-pressed={item===selected} onClick={()=>{
     onChoose(item.id);
     setOpen(false);
     window.scrollTo(0,0);
    }}>
     <span>{sessionName(item,program)}{item===next&&<small className="block">{rest?'Next after rest':'Recommended'}</small>}
      <small className="block">{names(item).join(' · ')}</small>
     </span>
     {item===selected&&<Check size={18}/>}
    </button>)}
   </div>
  </details>}
  <details className="home-exercises" key={selected.id}><summary>Workout exercises</summary>
   <ol>{names(selected).map((name,index)=><li key={index}>{name}<small>{selected.exercises[index].sets} sets</small></li>)}</ol>
  </details>
 </>;
}
export function Workout({data,program,next,onProgram,selectedId,onChoose}:Omit<WorkoutChoice,'program'|'next'>&{program?:Program;next?:SessionTemplate;onProgram:()=>void}){
 const active=data.sessions.find(session=>session.status==='active');
 const [summary,setSummary]=useState('');
 const [error,setError]=useState('');
 const state=useLiveQuery(()=>active?db.workoutStates.get(active.id):undefined,[active?.id]);
 if(active&&state)return <ActiveWorkout key={active.id} data={data} workout={active} state={state} onFinish={setSummary}/>;
 if(active)return <p role="status">Recovering workout…</p>;
 return <><section className="intro"><h1>Workout</h1></section>
  {summary&&<section className="panel stack"><h2>Session saved</h2><p>{summary}</p></section>}
  <section className="hero stack">
   {next&&program?<WorkoutPicker data={data} program={program} next={next} selectedId={selectedId} onChoose={onChoose} onStart={session=>{setSummary('');startWorkout(program,session).catch(error=>setError(error.message))}}/>:<><h2>Choose a program</h2><button onClick={onProgram}>View program</button></>}
   {error&&<p className="notice" role="alert">{error}</p>}
  </section>
  <Proposals {...data}/>
 </>;
}
function Rest({until,settings,onAdjust,next,progress}:{until:number;settings?:Settings;onAdjust:(time?:number)=>void;next:string;progress:string}){
 const [time,setTime]=useState(Date.now());
 useEffect(()=>{
  const update=()=>setTime(Date.now());
  const interval=window.setInterval(update,250);
  document.addEventListener('visibilitychange',update);
  let lock:WakeLockSentinel|undefined,active=true;
  const keepAwake=async()=>{
   if(!navigator.wakeLock||document.visibilityState!=='visible'||lock&&!lock.released)return;
   try{const requested=await navigator.wakeLock.request('screen');if(active)lock=requested;else await requested.release()}catch{}
  };
  void keepAwake();
  document.addEventListener('visibilitychange',keepAwake);
  return ()=>{active=false;clearInterval(interval);document.removeEventListener('visibilitychange',update);document.removeEventListener('visibilitychange',keepAwake);void lock?.release()};
 },[]);
 const remaining=Math.max(0,Math.ceil((until-time)/1000));
 useEffect(()=>{
  if(remaining!==0)return;
  if(settings?.haptics)navigator.vibrate?.(150);
  if(settings?.sound){
   try{const audio=new AudioContext();const tone=audio.createOscillator();const volume=audio.createGain();volume.gain.value=0.07;tone.connect(volume);volume.connect(audio.destination);tone.start();tone.stop(audio.currentTime+0.18);tone.onended=()=>void audio.close()}catch{}
  }
 },[remaining===0]);
 return <section className="hero stack rest-card">
  <div className="spread"><span className="inline-label"><Timer size={20}/>Rest timer</span><span className="pill">{progress}</span></div>
  <p className="timer" aria-label={remaining+' seconds remaining'}>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</p>
  <div><p className="muted">Back to</p><h2>{next}</h2></div>
  <button className="primary spread" onClick={()=>onAdjust()}>{remaining?'Skip rest':'Continue'}<ArrowRight size={18}/></button>
  <div className="chips"><button onClick={()=>onAdjust(Math.max(Date.now(),until-15_000))}>−15 sec</button><button onClick={()=>onAdjust(Math.max(Date.now(),until)+15_000)}>+15 sec</button></div>
  <p className="muted">Keep this screen open for timer alerts.</p>
 </section>;
}
function ActiveWorkout({data,workout,state,onFinish}:{data:Data;workout:WorkoutSession;state:WorkoutState;onFinish:(summary:string)=>void}){
 const [error,setError]=useState('');
 const [effort,setEffort]=useState<Effort>('as expected');
 const [notes,setNotes]=useState('');
 const [busy,setBusy]=useState(false);
 const changes=async (patch:Partial<WorkoutState>)=>{try{await db.workoutStates.update(workout.id,patch)}catch(error){setError((error as Error).message)}};
 const move=()=>changes({index:state.index+1,restUntil:undefined});
 const plan=state.plan[state.index];
 const exercise=data.exercises.find(item=>item.id===plan?.exerciseId);
 const binding=data.bindings.find(item=>item.id===plan?.bindingId);
 const finished=!plan;
 const resting=state.restUntil!==undefined;
 useEffect(()=>{window.scrollTo(0,0)},[resting,state.index,state.warmupDone]);
 const working=binding?bindingHistory(binding,data.sets).filter(set=>set.sessionId===workout.id&&completedWork(set)).length:0;
 const result=async()=>{
  if(busy)return;
  setBusy(true);
  try{const observation=await finishWorkout(workout.id,effort,notes);onFinish(observation+' Effort: '+effort+'. '+state.changes.filter(item=>item.code==='ONE_STEP_DELOAD').map(item=>item.reason).join(' '))}
  catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 };
 const replace=async(replacement:Prescription,reason:string)=>{
  const updated=[...state.plan];updated[state.index]=replacement;
  await changes({plan:updated,changes:[...state.changes,{at:now(),code:'SESSION_SUBSTITUTION',reason}]});
 };
 return <>
  {(finished||!state.warmupDone||resting)&&<section className="intro"><p className="eyebrow">Workout in progress</p><h1>{finished?'Finish up':resting?'Rest':'Warm up'}</h1></section>}
  {!state.warmupDone?<section className="panel stack"><h2>General warm-up</h2><p className="muted">Start with a few minutes of easy movement. Each exercise has a separate warm-up option before the working sets.</p><button className="primary" onClick={()=>changes({warmupDone:true,changes:[...state.changes,{at:now(),code:'WARMUP_DEFAULT',reason:'General warm-up followed by movement-specific ramp sets.'}]})}>Continue to exercises</button></section>:
   finished?<section className="panel stack">
    <h2>Session review</h2><p>{data.sets.filter(set=>set.sessionId===workout.id&&completedWork(set)).length} completed working sets</p>
    <label>Effort<select value={effort} onChange={event=>setEffort(event.target.value as Effort)}><option>easier</option><option>as expected</option><option>harder</option></select></label>
    <label>Session notes<textarea value={notes} onChange={event=>setNotes(event.target.value)}/></label>
    <button className="primary" disabled={busy} onClick={result}>Finish workout</button>
   </section>:exercise?state.restUntil!==undefined?<Rest until={state.restUntil} settings={data.settings} next={exercise.name} progress={working+'/'+plan.sets+' working sets'} onAdjust={restUntil=>changes({restUntil})}/>:
    <Movement key={plan.exerciseId+'-'+plan.bindingId+'-'+state.index} exercise={exercise} binding={binding} data={data} workout={workout} state={state} plan={plan} replace={replace} move={move}/>
   :<section className="panel stack"><p>Exercise unavailable.</p><button onClick={move}>Skip exercise</button></section>}
  {error&&<p className="notice" role="alert">{error}</p>}
 </>;
}
function Movement({exercise,binding,data,workout,state,plan,replace,move}:{exercise:Exercise;binding?:ExerciseMachineBinding;data:Data;workout:WorkoutSession;state:WorkoutState;plan:Prescription;replace:(plan:Prescription,reason:string)=>Promise<void>;move:()=>Promise<void>}){
 const [error,setError]=useState('');
 const [bindingEditor,setBindingEditor]=useState(false);
 const [busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<SetRecord>();
 const [showExtra,setShowExtra]=useState(false);
 const [kind,setKind]=useState<SetRecord['setType']>('working');
 const [weight,setWeight]=useState('');
 const [reps,setReps]=useState('');
 const [rir,setRir]=useState(String(targetRir));
 const [notes,setNotes]=useState('');
 const [done,setDone]=useState(true);
 const [report,setReport]=useState(false);
 const [area,setArea]=useState('');
 const [description,setDescription]=useState('');
 const [discomfortNotes,setDiscomfortNotes]=useState('');
 const history=binding?bindingHistory(binding,data.sets):[];
 const current=history.filter(set=>set.sessionId===workout.id);
 const working=current.filter(completedWork).length;
 const setsDone=working>=plan.sets;
 const showLogger=!setsDone||showExtra||Boolean(editing)||kind!=='working'||report;
 const last=history.find(set=>set.sessionId!==workout.id&&completedWork(set));
 const historical=useLiveQuery(async()=>{
  const own=await db.historicalNotes.where('exerciseId').equals(exercise.id).toArray();
  if(exercise.id!=='EX011'||exercise.name!=='Hammer Curl')return own;
  const shared=await db.historicalNotes.get('HN010');
  return shared&&!shared.bindingId?[...own,shared]:own;
 },[exercise.id,exercise.name],[] as HistoricalWeightNote[]);
 const applicable=historical.filter(note=>!note.bindingId||note.bindingId===binding?.id);
 const restricted=isRestricted(exercise,data.injuries);
 const measure=workUnit(exercise);
 const timed=measure==='seconds';
 const rec=binding?recommendation(binding,plan,workout.id,data.sets,data.sessions,data.programs,restricted,data.equipment.find(item=>item.id===binding.equipmentId)?.maxResistance,exercise):undefined;
 const useSet=(record:SetRecord,edit=false)=>{
  setEditing(edit?record:undefined);setWeight(String(record.weightMagnitude));setReps(String(record.reps));setRir(String(record.rir));setKind(record.setType);setDone(record.completed);setNotes(edit?record.notes:'');
  setArea(edit?record.discomfort?.area??'':'');setDescription(edit?record.discomfort?.type??'':'');setDiscomfortNotes(edit?record.discomfort?.notes??'':'');setReport(Boolean(edit&&record.discomfort));
 };
 const reset=()=>{setShowExtra(false);setEditing(undefined);setWeight('');setReps('');setRir(String(targetRir));setKind('working');setDone(true);setNotes('');setReport(false);setArea('');setDescription('');setDiscomfortNotes('')};
 const reportMovement=async()=>{
  if(!area.trim()||!description.trim()){setError('Enter the discomfort area and description.');return}
  try{await db.injuries.add({id:id(),area:area.trim(),muscleOrJoint:area.trim(),date:now(),status:'current',discomfortMovements:[],avoidExercises:[exercise.id],notes:description.trim()+(discomfortNotes?' · '+discomfortNotes:'')});setError('');setReport(false)}
  catch(error){setError((error as Error).message)}
 };
 return <>
  <section className="workout-heading intro">
   <div className="spread"><p className="eyebrow">Exercise {state.index+1} of {state.plan.length}</p><span className="pill">{working}/{plan.sets} working sets</span></div>
   <h1>{exercise.name}</h1><p className="muted">{binding?.bindingName??exercise.primaryMuscles.map(muscleLabel).join(' · ')}</p>
   <progress className="exercise-progress" aria-label="Workout progress" value={state.index+(setsDone?1:0)} max={state.plan.length}/>
  </section>
  <section className="panel stack">
  <div className="target-card stack" aria-label="Working target">
   <p className="kicker">WORKING TARGET</p>
   <div className="columns">
    <div><small>Suggested load</small><p className="metric">{rec?.weight!==undefined?rec.weight+' '+binding?.unit:rec?.code==='ESTABLISH_BASELINE'?'Start light':'Choose load'}</p></div>
    <div><small>{timed?'Target hold':'Target reps'}</small><p className="metric">{plan.repRange.join('–')} <small>{measure}</small></p></div>
   </div>
   <p className="muted">{!timed?targetRir+'+ reps left · ':''}{plan.restSec}s rest</p>
  </div>
  {binding&&!binding.configurationConfirmed&&!bindingEditor&&<button onClick={()=>setBindingEditor(true)}>Confirm configuration before progressing</button>}
  {binding&&showLogger&&<form id="log-set" className="stack" onSubmit={async event=>{
   event.preventDefault();if(busy)return;setBusy(true);setError('');
   try{
    if(weight===''&&(kind!=='working'||rec?.weight===undefined)||reps===''||rir==='')throw Error(timed?'Enter the load and hold duration.':'Enter a load, repetitions, and RIR.');
    if(report&&(!area.trim()||!description.trim()))throw Error('Enter a discomfort area and description, or dismiss the report.');
    const actual=weight===''?rec!.weight!:Number(weight);
    const override=kind==='working'&&rec?.weight!==undefined&&actual!==rec.weight?'Manual override of '+rec.weight+' '+binding.unit+' target.':'';
    await saveSet({id:editing?.id??id(),sessionId:workout.id,exerciseId:exercise.id,bindingId:binding.id,weightMagnitude:actual,unit:binding.unit,recordingMode:binding.recordingMode,reps:Number(reps),rir:Number(rir),setType:kind,completed:done,notes:[notes,override].filter(Boolean).join(' '),timestamp:editing?.timestamp??now(),discomfort:report?{area,type:description,notes:discomfortNotes}:undefined},plan.restSec,rec);
    reset();
   }catch(error){setError((error as Error).message)}finally{setBusy(false)}
  }}>
   <h2>{editing?'Edit set':kind==='warmup'?'Log warm-up':'Log your set'}</h2>
   <div className={'columns set-fields'+(timed?' timed':'')}>
    <label>Load ({binding.unit})<input type="number" min="0" step="any" inputMode="decimal" value={weight} placeholder={kind==='working'?String(rec?.weight??''):''} onChange={event=>setWeight(event.target.value)}/></label>
    <label>{timed?'Hold (seconds)':'Reps'}<input required type="number" min="0" inputMode="numeric" placeholder={plan.repRange.join('–')} value={reps} onChange={event=>setReps(event.target.value)}/></label>
    {!timed&&<label>Reps left<input required type="number" min="0" max="20" inputMode="numeric" value={rir} onChange={event=>setRir(event.target.value)}/></label>}
   </div>
   {report&&<div className="inner stack"><label>Area<input required value={area} onChange={event=>setArea(event.target.value)}/></label><label>Discomfort type<input required value={description} onChange={event=>setDescription(event.target.value)}/></label><label>Discomfort notes<input value={discomfortNotes} onChange={event=>setDiscomfortNotes(event.target.value)}/></label><button type="button" onClick={reportMovement}>Flag movement and pause progression</button><button type="button" onClick={()=>setReport(false)}>Dismiss report</button></div>}
   <button className="primary spread log-button" disabled={busy}>{editing?'Save set edit':working>=plan.sets?'Add set':'Log set'}<ArrowRight size={18}/></button>
   {error&&<p className="notice" role="alert">{error}</p>}
   <div className="chips">{(current[0]||last)&&<button type="button" onClick={()=>useSet(current[0]??last!)}>Reuse last set</button>}<button type="button" onClick={()=>setReport(!report)}>Report discomfort</button>{editing&&<button type="button" onClick={reset}>Cancel edit</button>}</div>
   <details className="list-item"><summary>Set options</summary><div className="stack">
    <label>Set type<select value={kind} onChange={event=>setKind(event.target.value as SetRecord['setType'])}><option>working</option><option>warmup</option><option>drop</option><option>failure</option></select></label>
    <label>Set notes<input value={notes} onChange={event=>setNotes(event.target.value)}/></label>
    <label className="check"><input type="checkbox" checked={done} onChange={event=>setDone(event.target.checked)}/>Completed</label>
   </div></details>
  </form>}
  {setsDone&&!showLogger&&<button className="primary spread" onClick={move}>{state.index+1===state.plan.length?'Review workout':'Next exercise'}<ArrowRight size={18}/></button>}
  {setsDone&&!showLogger&&binding&&<button className="quiet" type="button" onClick={()=>setShowExtra(true)}>Log an extra set</button>}
  {error&&!(binding&&showLogger)&&<p className="notice" role="alert">{error}</p>}
  <p className="muted">{rec?.reason??'Choose an equipment setup to track load on this exercise.'}</p>
  <details className="list-item"><summary>Instructions and warm-up</summary><p>{exercise.instructions}</p>
   <p>Start with a light practice set. {rec?.weight!==undefined?'Ramp with approximately 50% and 75% of the working target if useful.':'Choose comfortable ramp weights while you establish a working load.'}</p>
   {binding&&!timed&&<div className="chips">{[0.5,0.75].map(factor=><button key={factor} type="button" onClick={()=>{reset();setKind('warmup');setRir('5');setReps(factor===0.5?'8':'4');if(rec?.weight!==undefined)setWeight(String(Math.round(rec.weight*factor*4)/4));requestAnimationFrame(()=>document.getElementById('log-set')?.scrollIntoView({block:'center'}))}}>Log {factor===0.5?'first':'second'} ramp set</button>)}</div>}
  </details>
  <div className="spread"><small>{binding?.configurationConfirmed?'Confirmed machine':binding?'Configuration not yet confirmed':'Select your equipment'}</small><button className="quiet" onClick={()=>setBindingEditor(!bindingEditor)}>{bindingEditor?'Close':'Machine options'}</button></div>
  {bindingEditor&&<div className="stack">
   <label>Use a saved binding<select value={binding?.id??''} onChange={event=>{const selected=data.bindings.find(item=>item.id===event.target.value);if(selected)void replace({...plan,bindingId:selected.id},'Use '+selected.bindingName+' for this session.')}}><option value="" disabled>Choose binding</option>{data.bindings.filter(item=>item.exerciseId===exercise.id).map(item=><option key={item.id} value={item.id}>{item.bindingName}</option>)}</select></label>
   {binding&&<details><summary>Confirm or edit current binding</summary><BindingForm exercise={exercise} equipment={data.equipment} existing={binding} onSave={item=>{void replace({...plan,bindingId:item.id},'Use the updated machine configuration for this session.');setBindingEditor(false)}}/></details>}
   <details><summary>Add another binding</summary><BindingForm exercise={exercise} equipment={data.equipment} onSave={item=>{void replace({...plan,bindingId:item.id},'Use a new machine binding for this session.');setBindingEditor(false)}}/></details>
  </div>}
  <details className="list-item"><summary>Previous performance</summary>{last?<p>{last.weightMagnitude} {last.unit} · {last.reps} {measure}{!timed?' · '+last.rir+' RIR':''} · {new Date(last.timestamp).toLocaleDateString()}</p>:<p className="muted">Log a working set on this machine to establish history.</p>}</details>
  {applicable.length>0&&<details className="list-item"><summary>Historical weights · Reference only</summary>{applicable.map(note=><p key={note.id}>{note.min===note.max?note.min:note.min+'–'+note.max} {note.unit}{note.unit!==binding?.unit?' · Recorded unit differs from this machine':''}</p>)}</details>}
  {current.length>0&&<details><summary>Logged sets · {current.length}</summary>{current.map(set=><div className="line spread" key={set.id}><span>{set.setType} · {set.weightMagnitude} {set.unit} × {set.reps} {measure} {set.discomfort?'· Discomfort':''}</span><button onClick={()=>useSet(set,true)}>Edit</button>{set.id===current[0].id&&<button onClick={async()=>{try{await db.transaction('rw',[db.sets,db.workoutStates],async()=>{await db.sets.delete(set.id);await db.workoutStates.update(workout.id,{restUntil:undefined})})}catch(error){setError((error as Error).message)}}}>Undo</button>}</div>)}</details>}
  <details open={restricted?true:undefined}><summary>Stop or replace this exercise</summary><p className="muted">Stop the exercise if it causes discomfort. Choose a suitable alternative only if you want to continue.</p>{alternatives(exercise,data.exercises,data.bindings,data.injuries).map(candidate=><div className="line spread" key={candidate.binding.id}><div>{candidate.exercise.name}<small>{candidate.reason}</small></div><button onClick={()=>replace({...plan,exerciseId:candidate.exercise.id,bindingId:candidate.binding.id,repRange:candidate.exercise.suggestedRepRange,restSec:candidate.exercise.suggestedRestSec},candidate.reason+' Replaced '+exercise.name+' with '+candidate.exercise.name+'.')}>Use</button></div>)}</details>
  {state.index+1<state.plan.length&&working===0&&<button onClick={async()=>{
   const updated=[...state.plan];[updated[state.index],updated[state.index+1]]=[updated[state.index+1],updated[state.index]];
   try{await db.workoutStates.update(workout.id,{plan:updated,changes:[...state.changes,{at:now(),code:'SESSION_REORDER',reason:'Moved '+exercise.name+' one position later in this session at your request.'}]})}catch(error){setError((error as Error).message)}
  }}>Move exercise later</button>}
  {(!setsDone||showLogger)&&<button className="quiet" onClick={move}>{setsDone?'Next exercise':'Skip remaining sets'}</button>}
  </section>
 </>;
}
