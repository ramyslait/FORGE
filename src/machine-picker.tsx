import {ColorSelect} from './color-select';
import {useMemo,useState} from 'react';
import {equipmentTargets} from './catalog';
import {machineCatalog,machineOptions,type Machine,type MachineData,type MachineOption} from './machine-catalog';
import {addMachines} from './machine-store';
import {muscles,muscleLabel,type Equipment,type Exercise,type ExerciseMachineBinding,type MuscleRegion,type Unit} from './model';

type Props={data:MachineData;onAdd:()=>void;onEdit?:(item:Equipment)=>void;onUse?:(choice:MachineOption)=>void;
 exercise?:Exercise;existing?:ExerciseMachineBinding;excluded?:string[];onToggle?:(id:string,checked:boolean)=>void};
export function MachinePicker({data,onAdd,onEdit,onUse,exercise,existing,excluded,onToggle}:Props){
 const [search,setSearch]=useState('');
 const [muscle,setMuscle]=useState<MuscleRegion|''>('');
 const [showDifferent,setShowDifferent]=useState(false);
 const [selected,setSelected]=useState<string[]>([]);
 const [unit,setUnit]=useState<Unit>('kg');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const options=useMemo(()=>exercise?machineOptions(data,exercise,existing):[],[data,exercise,existing]);
 const catalog:Machine[]=exercise?options:machineCatalog(data.equipment);
 const matches=catalog.filter(({item})=>{
  const searchText=[item.name,item.manufacturer,item.resistanceMechanism,item.category,item.movementPattern,muscleLabel(item.primaryMuscle)].join(' ').toLowerCase();
  return search.trim().toLowerCase().split(/\s+/).every(term=>searchText.includes(term))&&(!muscle||equipmentTargets(item,muscle));
 });
 const visible=matches.filter(row=>!('match' in row)||row.match!=='Different'||showDifferent);
 const add=async()=>{
  setBusy(true);setNotice('');
  try{
   const saved=await addMachines(catalog.filter(row=>selected.includes(row.item.id)),unit);
   setNotice(saved.length+' machines added to your gym.');
   setSelected([]);
  }catch(error){setNotice((error as Error).message)}
  finally{setBusy(false)}
 };
 return <div className="stack machine-picker">
  <label>Search machines<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Name, manufacturer or resistance"/></label>
  <div className="spread">
   {exercise?<span className="muted">{exercise.primaryMuscles.map(muscleLabel).join(', ')} · {exercise.movementPattern}</span>:
    <label>Target muscle<ColorSelect value={muscle} onChange={event=>setMuscle(event.target.value as MuscleRegion|'')}><option value="">All muscles</option>{muscles.map(item=><option key={item} value={item}>{muscleLabel(item)}</option>)}</ColorSelect></label>}
   <button type="button" onClick={onAdd}>Add machine</button>
  </div>
  {exercise&&<p className="muted">Each machine keeps its own loads and progression.</p>}
  <div className="list">
   {visible.map(row=>{
    const {item,available}=row;
    const title=item.name+' · '+item.resistanceMechanism;
    const selectedMachine=available&&item.id===existing?.equipmentId;
    const detail=[item.manufacturer,available?'At your gym':'Add to gym',item.configuration,available?item.unit:''].filter(Boolean).join(' · ');
    if('match' in row){
     const choice=row as MachineOption;
     return <div key={item.id} className="line stack">
      <div><strong>{item.name}</strong><small className="block">{item.resistanceMechanism} · {detail}</small></div>
      <div><strong>{selectedMachine?'Current machine':choice.match==='Different'?'exercise' in choice&&choice.exercise===exercise?'Needs confirmation':'Not interchangeable':choice.match+' alternative'}</strong>
       {'exercise' in choice&&<p>{choice.exercise.name}</p>}
       <small>{choice.reason}</small></div>
      {choice.match!=='Different'&&<button type="button" onClick={()=>onUse?.(choice)}>{selectedMachine?'Edit current setup':available?'Use machine':'Add and use machine'}</button>}
      {choice.match==='Different'&&'exercise' in choice&&choice.exercise===exercise&&<button type="button" onClick={()=>onUse?.(choice)}>Confirm this movement</button>}
     </div>;
    }
    return <div className="line stack" key={item.id}>
     {available&&!onToggle?<div><strong>{title}</strong><small className="block">{detail}</small></div>:<label className="check"><input type="checkbox" checked={available?!excluded?.includes(item.id):selected.includes(item.id)} onChange={event=>{
      const checked=event.target.checked;
      if(available)onToggle?.(item.id,checked);
      else setSelected(current=>checked?[...current,item.id]:current.filter(id=>id!==item.id));
     }}/><span>{title}<small className="block">{detail}</small></span></label>}
     {onEdit&&<button type="button" onClick={()=>onEdit(item)}>{available?'Edit machine':'Configure machine'}</button>}
    </div>;
   })}
   {!visible.length&&<p className="muted">{exercise?'No matching machine. Add yours or check other movements below.':'No matching machines.'}</p>}
  </div>
  {exercise&&matches.some(row=>'match' in row&&row.match==='Different')&&<button type="button" onClick={()=>setShowDifferent(!showDifferent)}>{showDifferent?'Hide different movements':'Show why other machines differ'}</button>}
  {!exercise&&selected.length>0&&<div className="stack">
   <label>Gym load unit<ColorSelect value={unit} onChange={event=>setUnit(event.target.value as Unit)}><option>kg</option><option>lb</option></ColorSelect></label>
   <button type="button" disabled={busy} className="primary" onClick={add}>Add selected machines ({selected.length})</button>
  </div>}
  {notice&&<p role="status">{notice}</p>}
 </div>;
}
