import {groupTone,toneAt} from './menu-colors';
import {ColorSelect} from './color-select';
import {useState} from 'react';
import {saveProfile} from './db';
import {parseInventory} from './backup';
import type {InventorySeed} from './seed';
import {weekdayNames} from './engine';
import {muscleLabel,now,type Profile,type Priority,type ExerciseMachineBinding} from './model';
import {cycleDays,roundNumber} from './cycle';
import {groups,muscleGroups,priorityLabels,level,type MuscleKey} from './muscle-priorities';

export function ProfileForm({profile,onSave,bindings=[]}:{profile?:Profile;onSave:()=>void;bindings?:ExerciseMachineBinding[]}){
 const [draft,setDraft]=useState<Profile>(profile??{id:'profile',username:'',birthday:'',heightCm:0,weightKg:0,goal:'maintain',experience:'beginner',availabilityMode:'variable',daysPerWeek:3,fixedWeekdays:[],musclePriorities:{},createdAt:now(),updatedAt:now()});
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const [seed,setSeed]=useState<InventorySeed>();
 const [reading,setReading]=useState(false);
 const [invalidImport,setInvalidImport]=useState(false);
 const edit=<K extends keyof Profile>(key:K,value:Profile[K])=>setDraft(current=>({...current,[key]:value}));
 const setPriority=(muscle:MuscleKey,value:Priority|'')=>setDraft(current=>{
  const musclePriorities={...current.musclePriorities};
  if(value)musclePriorities[muscle]=value;
  else delete musclePriorities[muscle];
  return {...current,musclePriorities};
 });
 const options=Object.entries(priorityLabels).map(([value,label])=><option value={value} key={value}>{label}</option>);
 const rest=draft.cycleRest;
 return <form className="stack" onSubmit={async event=>{
  event.preventDefault();setError('');setSaving(true);
  try{await saveProfile({...draft,username:draft.username.trim(),updatedAt:now()},undefined,seed);onSave()}
  catch(error){setError((error as Error).message)}
  finally{setSaving(false)}
 }}>
  <section className="panel stack">
   <h2>Personal details</h2>
   <label>Username<input required autoComplete="nickname" value={draft.username} onChange={event=>edit('username',event.target.value)}/></label>
   <label>Birthday<input required type="date" value={draft.birthday} onChange={event=>edit('birthday',event.target.value)}/></label>
   <div className="columns">
    <label>Height (cm)<input required type="number" min="1" step="0.1" value={draft.heightCm||''} onChange={event=>edit('heightCm',event.target.valueAsNumber)}/></label>
    <label>Bodyweight (kg)<input required type="number" min="1" step="0.1" value={draft.weightKg||''} onChange={event=>edit('weightKg',event.target.valueAsNumber)}/></label>
   </div>
  </section>
  <section className="panel stack">
   <h2>Training preferences</h2>
   <div className="columns">
    <label>Goal<ColorSelect value={draft.goal} onChange={event=>edit('goal',event.target.value as Profile['goal'])}><option value="maintain">Maintain</option><option value="bulk">Bulk</option><option value="cut">Cut</option></ColorSelect></label>
    <label>Experience<ColorSelect value={draft.experience} onChange={event=>edit('experience',event.target.value as Profile['experience'])}>{['beginner','intermediate','advanced'].map(value=><option key={value}>{value}</option>)}</ColorSelect></label>
   </div>
   <div className="columns">
    <label>Availability<ColorSelect value={draft.availabilityMode} onChange={event=>setDraft({...draft,availabilityMode:event.target.value as Profile['availabilityMode'],cycleRest:undefined})}><option value="variable">Rolling rotation</option><option value="fixed">Fixed weekdays</option><option value="mixed">Mixed schedule</option></ColorSelect></label>
    {rest?<label>Workouts per cycle<ColorSelect value={rest.length} onChange={event=>edit('cycleRest',Array.from({length:Number(event.target.value)},(_,i)=>rest[i]??1))}>{Array.from({length:14},(_,i)=><option key={i}>{i+1}</option>)}</ColorSelect></label>:<label>Days per week<input required type="number" min="1" max="7" value={draft.daysPerWeek||''} onChange={event=>edit('daysPerWeek',event.target.valueAsNumber)}/></label>}
   </div>
   {draft.availabilityMode==='variable'&&<label className="check"><input type="checkbox" checked={!!rest} onChange={event=>edit('cycleRest',event.target.checked?Array.from({length:draft.daysPerWeek||3},()=>1):undefined)}/>Set rest days between rotations</label>}
   {rest&&<div className="inner stack">
    <p>{cycleDays(rest)}-day cycle · {roundNumber(rest.length*7/cycleDays(rest))} workouts per week on average</p>
    {rest.map((days,i)=><label key={i}>Rest days after rotation {i+1}<ColorSelect value={days} onChange={event=>edit('cycleRest',rest.map((value,index)=>index===i?Number(event.target.value):value))}>{Array.from({length:15},(_,n)=><option key={n}>{n}</option>)}</ColorSelect></label>)}
   </div>}
   {draft.availabilityMode!=='variable'&&<fieldset><legend>Pinned weekdays</legend><div className="chips">{weekdayNames.map((day,index)=><button key={day} data-tone={toneAt(index)} type="button" aria-pressed={draft.fixedWeekdays?.includes(index)??false} onClick={()=>edit('fixedWeekdays',draft.fixedWeekdays?.includes(index)?draft.fixedWeekdays.filter(value=>value!==index):[...draft.fixedWeekdays??[],index])}>{day}</button>)}</div></fieldset>}
   <p className="muted">Volume window · {draft.availabilityMode==='variable'?'Trailing 7 days':'Calendar week (Monday–Sunday)'}</p>
   <details data-tone="violet"><summary>Muscle priorities</summary>
    <p className="muted">Set a group once. Regions follow it unless you choose their own level. Indirect work can still count when direct training is off.</p>
    {groups.map(group=><details data-tone={groupTone[group]} className="list-item" key={group}>
     <summary>{group}<small>{priorityLabels[level(draft.musclePriorities[group])??'normal']} · Overrides {muscleGroups[group].filter(muscle=>draft.musclePriorities[muscle]!==undefined).length}</small></summary>
     <div className="stack">
      <label>Overall {group.toLowerCase()}<ColorSelect value={level(draft.musclePriorities[group])??'normal'} onChange={event=>setPriority(group,event.target.value as Priority)}>{options}</ColorSelect></label>
      {muscleGroups[group].map(muscle=><label key={muscle}>{muscleLabel(muscle)}
       <ColorSelect tone="cyan" value={level(draft.musclePriorities[muscle])??''} onChange={event=>setPriority(muscle,event.target.value as Priority|'')}>
        <option value="">Use group · {priorityLabels[level(draft.musclePriorities[group])??'normal']}</option>{options}
       </ColorSelect>
       {typeof draft.musclePriorities[muscle]==='object'&&<small>Previous High ranking retained. Choose another level to clear it.</small>}
      </label>)}
     </div>
    </details>)}
   </details>
   <details data-tone="teal"><summary>Workout limits and preferences</summary><div className="stack">
    <label>Maximum workout minutes<input type="number" min="10" max="240" placeholder="No limit" value={draft.maxMinutes??''} onChange={event=>edit('maxMinutes',event.target.value?event.target.valueAsNumber:undefined)}/></label>
    <label>Indirect credit per set<ColorSelect value={draft.indirectWeight??''} onChange={event=>edit('indirectWeight',event.target.value===''?undefined:Number(event.target.value))}><option value="">Use each exercise’s weights</option>{[0,.25,.5,.75,1].map(value=><option key={value}>{value}</option>)}</ColorSelect></label>
    {bindings.length>0&&<details data-tone="amber"><summary>Preferred exercises and machines</summary>{bindings.map(item=><label key={item.id} className="check"><input type="checkbox" checked={draft.preferredBindings?.includes(item.id)??false} onChange={event=>edit('preferredBindings',event.target.checked?[...draft.preferredBindings??[],item.id]:draft.preferredBindings?.filter(id=>id!==item.id))}/>{item.bindingName}</label>)}</details>}
   </div></details>
  </section>
  {!profile&&<section className="panel stack"><h2>Bring your inventory</h2><label>Import private inventory<input type="file" accept=".json,application/json" onChange={async event=>{
   const file=event.target.files?.[0];setSeed(undefined);setInvalidImport(false);setError('');
   if(!file)return;
   setReading(true);
   try{setSeed(parseInventory(await file.text()))}catch(error){setInvalidImport(true);setError((error as Error).message)}finally{setReading(false)}
  }}/></label>{seed&&<p role="status">{seed.equipment.length} equipment · {seed.bindings.length} machine bindings ready to import.</p>}<p className="muted">Optional. Importing keeps the file and its records on this device.</p></section>}
  {error&&<p className="notice" role="alert">{error}</p>}
  <button className="primary" disabled={saving||reading||invalidImport}>{profile?'Save profile':'Create profile'}</button>
 </form>;
}
