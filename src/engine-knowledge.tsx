import {ColorSelect} from './color-select';
import {useState} from 'react';
import {db} from './db';
import {id,muscleLabel,muscles,now,windowFor,type Exercise,type ExerciseMachineBinding,type InjuryRecord,type Profile,type SetRecord} from './model';
import {windowLabel} from './adaptation';

export function EngineKnowledge({profile,bindings,sets,injuries,exercises}:{profile:Profile;bindings:ExerciseMachineBinding[];sets:SetRecord[];injuries:InjuryRecord[];exercises:Exercise[]}){
 const [area,setArea]=useState('');
 const [muscle,setMuscle]=useState('');
 const [exercise,setExercise]=useState('');
 const [status,setStatus]=useState<InjuryRecord['status']>('current');
 const [notes,setNotes]=useState('');
 const [error,setError]=useState('');
 return <>
  <section className="panel stack">
   <h2>What the engine knows</h2>
   <dl className="facts"><dt>Experience</dt><dd>{profile.experience}</dd><dt>Goal</dt><dd>{profile.goal}</dd><dt>Availability</dt><dd>{profile.availabilityMode} · {profile.daysPerWeek} days</dd><dt>Volume window</dt><dd>{windowLabel(windowFor(profile))}</dd><dt>Confirmed bindings</dt><dd>{bindings.filter(binding=>binding.configurationConfirmed).length}</dd><dt>Completed working sets</dt><dd>{sets.filter(set=>set.setType==='working'&&set.completed).length}</dd></dl>
   <p className="muted">Load suggestions use actual sets from the same machine, unit, and recording mode. Imported weight ranges appear as reference only.</p>
   <details data-tone="amber"><summary>Unconfirmed configurations</summary>{bindings.filter(binding=>!binding.configurationConfirmed).map(binding=><p className="line" key={binding.id}>{exercises.find(exercise=>exercise.id===binding.exerciseId)?.name} · {binding.bindingName}</p>)}</details>
  </section>
  <section className="panel stack">
   <h2>Movement restrictions</h2>
   {injuries.map(item=><div className="inner stack" key={item.id}><strong>{item.area}</strong><span>{item.notes}</span><label>Restriction status<ColorSelect value={item.status} onChange={event=>void db.injuries.update(item.id,{status:event.target.value as InjuryRecord['status']}).catch(error=>setError(error.message))}><option>current</option><option>historical</option><option>medical-restriction</option></ColorSelect></label></div>)}
   <details data-tone="coral"><summary>Add a restriction</summary><form className="stack inner" onSubmit={async event=>{
    event.preventDefault();setError('');
    try{
     if(!area.trim())throw Error('Enter an area or joint.');
     await db.injuries.add({id:id(),area:area.trim(),muscleOrJoint:muscle||area.trim(),date:now(),status,discomfortMovements:[],avoidExercises:exercise?[exercise]:[],notes});setArea('');setNotes('');setExercise('');setMuscle('');
    }catch(error){setError((error as Error).message)}
   }}>
    <label>Area or joint<input required value={area} onChange={event=>setArea(event.target.value)}/></label>
    <label>Muscle region<ColorSelect value={muscle} onChange={event=>setMuscle(event.target.value)}><option value="">Unspecified</option>{muscles.map(muscle=><option value={muscle} key={muscle}>{muscleLabel(muscle)}</option>)}</ColorSelect></label>
    <label>Exercise to avoid<ColorSelect value={exercise} onChange={event=>setExercise(event.target.value)}><option value="">None selected</option>{exercises.map(exercise=><option value={exercise.id} key={exercise.id}>{exercise.name}</option>)}</ColorSelect></label>
    <label>Status<ColorSelect value={status} onChange={event=>setStatus(event.target.value as InjuryRecord['status'])}><option>current</option><option>historical</option><option>medical-restriction</option></ColorSelect></label>
    <label>Notes<textarea value={notes} onChange={event=>setNotes(event.target.value)}/></label>
    <button className="primary">Save restriction</button>
   </form></details>
   {error&&<p className="notice" role="alert">{error}</p>}
  </section>
 </>;
}
