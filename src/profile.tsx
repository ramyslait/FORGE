import {useState} from 'react';
import {saveProfile} from './db';
import {parseInventory} from './backup';
import type {InventorySeed} from './seed';
import {weekdayNames} from './engine';
import {muscles,muscleLabel,now,type Profile,type Priority} from './model';

export function ProfileForm({profile,onSave}:{profile?:Profile;onSave:()=>void}){
 const [draft,setDraft]=useState<Profile>(profile??{id:'profile',username:'',birthday:'',heightCm:0,weightKg:0,goal:'maintain',experience:'beginner',availabilityMode:'variable',daysPerWeek:3,fixedWeekdays:[],musclePriorities:Object.fromEntries(muscles.map(muscle=>[muscle,'normal'])) as Profile['musclePriorities'],createdAt:now(),updatedAt:now()});
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const [seed,setSeed]=useState<InventorySeed>();
 const [reading,setReading]=useState(false);
 const [invalidImport,setInvalidImport]=useState(false);
 const edit=<K extends keyof Profile>(key:K,value:Profile[K])=>setDraft(current=>({...current,[key]:value}));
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
    <label>Goal<select value={draft.goal} onChange={event=>edit('goal',event.target.value as Profile['goal'])}><option value="maintain">Maintain</option><option value="bulk">Bulk</option><option value="cut">Cut</option></select></label>
    <label>Experience<select value={draft.experience} onChange={event=>edit('experience',event.target.value as Profile['experience'])}>{['beginner','intermediate','advanced'].map(value=><option key={value}>{value}</option>)}</select></label>
   </div>
   <div className="columns">
    <label>Availability<select value={draft.availabilityMode} onChange={event=>edit('availabilityMode',event.target.value as Profile['availabilityMode'])}><option value="variable">Rolling rotation</option><option value="fixed">Fixed weekdays</option><option value="mixed">Mixed schedule</option></select></label>
    <label>Days per week<input required type="number" min="1" max="7" value={draft.daysPerWeek||''} onChange={event=>edit('daysPerWeek',event.target.valueAsNumber)}/></label>
   </div>
   {draft.availabilityMode!=='variable'&&<fieldset><legend>Pinned weekdays</legend><div className="chips">{weekdayNames.map((day,index)=><button key={day} type="button" aria-pressed={draft.fixedWeekdays?.includes(index)??false} onClick={()=>edit('fixedWeekdays',draft.fixedWeekdays?.includes(index)?draft.fixedWeekdays.filter(value=>value!==index):[...draft.fixedWeekdays??[],index])}>{day}</button>)}</div></fieldset>}
   <p className="muted">Volume window · {draft.availabilityMode==='variable'?'Trailing 7 days':'Calendar week (Monday–Sunday)'}</p>
   <details><summary>Muscle priorities</summary><div className="columns priorities">{muscles.map(muscle=><label key={muscle}>{muscleLabel(muscle)}<select value={draft.musclePriorities[muscle]} onChange={event=>edit('musclePriorities',{...draft.musclePriorities,[muscle]:event.target.value as Priority})}>{['low','normal','high'].map(value=><option key={value}>{value}</option>)}</select></label>)}</div></details>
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
