import {useState} from 'react';
import {db} from './db';
import {equipmentForExercise,equipmentLibrary,equipmentTargets,exerciseLibrary} from './catalog';
import {id,muscleLabel,muscles,type Equipment,type Exercise,type ExerciseMachineBinding,type Unit,type RecordingMode,type MuscleRegion} from './model';

export function EquipmentForm({equipment,onSave}:{equipment?:Equipment;onSave:(item:Equipment)=>void}){
 const [draft,setDraft]=useState<Equipment>(equipment??{id:id(),name:'',category:'Machine',primaryMuscle:'otherCore',secondaryMuscles:[],movementPattern:'Multiple',resistanceMechanism:'Machine',weightIncrement:0,unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'',isBuiltin:false});
 const [error,setError]=useState('');
 const edit=<K extends keyof Equipment>(key:K,value:Equipment[K])=>setDraft(current=>({...current,[key]:value}));
 return <form className="stack inner" onSubmit={async event=>{
  event.preventDefault();
  try{if(!draft.name.trim()||draft.weightIncrement<0||!Number.isFinite(draft.weightIncrement))throw Error('Enter a name and valid increment.');
   const item={...draft,name:draft.name.trim(),isBuiltin:false};await db.equipment.put(item);onSave(item)}
  catch(error){setError((error as Error).message)}
 }}>
  <label>Equipment name<input required value={draft.name} onChange={event=>edit('name',event.target.value)}/></label>
  <div className="columns">
   <label>Unit<select value={draft.unit} onChange={event=>edit('unit',event.target.value as Unit)}><option>kg</option><option>lb</option></select></label>
   <label>Increment<input type="number" min="0" step="any" value={draft.weightIncrement} onChange={event=>edit('weightIncrement',event.target.valueAsNumber||0)}/></label>
  </div>
  <details open={equipment?true:undefined}><summary>Equipment details</summary><div className="columns priorities">
   <label>Manufacturer<input value={draft.manufacturer??''} onChange={event=>edit('manufacturer',event.target.value)}/></label>
   <label>Category<input required value={draft.category} onChange={event=>edit('category',event.target.value)}/></label>
   <label>Movement pattern<input required value={draft.movementPattern} onChange={event=>edit('movementPattern',event.target.value)}/></label>
   <label>Resistance mechanism<input required value={draft.resistanceMechanism} onChange={event=>edit('resistanceMechanism',event.target.value)}/></label>
   <label>Maximum load<input type="number" min="0" step="any" value={draft.maxResistance??''} onChange={event=>edit('maxResistance',event.target.valueAsNumber||undefined)}/></label>
   <label>Recording<select value={draft.recordingMode} onChange={event=>edit('recordingMode',event.target.value as RecordingMode)}><option value="total">Total</option><option value="per-side">Per side</option></select></label>
   <label>Configuration<select value={draft.configuration} onChange={event=>edit('configuration',event.target.value as Equipment['configuration'])}><option>bilateral</option><option>unilateral</option></select></label>
   <label>Primary muscle<select value={draft.primaryMuscle} onChange={event=>edit('primaryMuscle',event.target.value as MuscleRegion)}>{muscles.map(muscle=><option value={muscle} key={muscle}>{muscleLabel(muscle)}</option>)}</select></label>
  </div><label>Secondary muscles<select multiple value={draft.secondaryMuscles} onChange={event=>edit('secondaryMuscles',Array.from(event.target.selectedOptions,option=>option.value as MuscleRegion))}>{muscles.filter(muscle=>muscle!==draft.primaryMuscle).map(muscle=><option value={muscle} key={muscle}>{muscleLabel(muscle)}</option>)}</select></label>
  <label>Notes<textarea value={draft.notes} onChange={event=>edit('notes',event.target.value)}/></label>
  <label>Equipment photo<input type="file" accept="image/*" onChange={event=>edit('photoBlob',event.target.files?.[0])}/></label>
  </details>
  {error&&<p className="notice" role="alert">{error}</p>}<button className="primary">Save equipment</button>
 </form>;
}

export function BindingForm({exercise,equipment,existing,onSave}:{exercise:Exercise;equipment:Equipment[];existing?:ExerciseMachineBinding;onSave:(binding:ExerciseMachineBinding)=>void}){
 const [items,setItems]=useState(equipment);
 const [template,setTemplate]=useState<Equipment>();
 const catalogEquipment=equipmentForExercise(exercise);
 const [draft,setDraft]=useState<ExerciseMachineBinding>(existing??{id:id(),exerciseId:exercise.id,equipmentId:'',bindingName:'',configurationConfirmed:false,unit:'kg',recordingMode:'total',weightIncrement:0,notes:''});
 const [adding,setAdding]=useState(false);
 const [error,setError]=useState('');
 const edit=<K extends keyof ExerciseMachineBinding>(key:K,value:ExerciseMachineBinding[K])=>setDraft(current=>({...current,[key]:value}));
 const choose=(item:Equipment)=>setDraft(current=>({...current,equipmentId:item.id,bindingName:item.name,unit:item.unit,recordingMode:item.recordingMode,weightIncrement:item.weightIncrement,configurationConfirmed:false}));
 return <div className="stack inner">
  {adding?<EquipmentForm onSave={item=>{setTemplate(undefined);setItems(current=>[...current,item]);choose(item);setAdding(false)}}/>:
  <form className="stack" onSubmit={async event=>{
   event.preventDefault();setError('');
   try{
    if(!draft.bindingName.trim()||!Number.isFinite(draft.weightIncrement)||draft.weightIncrement<0||draft.configurationConfirmed&&!draft.equipmentId)throw Error('Select physical equipment and enter valid binding details.');
    const binding={...draft,bindingName:draft.bindingName.trim()};
    await db.transaction('rw',[db.bindings,db.equipment,db.exercises,db.sets],async()=>{
     if(template)await db.equipment.add({...template,unit:binding.unit,recordingMode:binding.recordingMode,weightIncrement:binding.weightIncrement});
     const used=existing&&await db.sets.where('bindingId').equals(existing.id).count();
     if(used&&(existing.equipmentId&&existing.equipmentId!==binding.equipmentId||existing.variantKey&&existing.variantKey!==binding.variantKey||existing.unit!==binding.unit||existing.recordingMode!==binding.recordingMode))binding.id=id();
     if(!await db.exercises.get(exercise.id))await db.exercises.add(exercise);
     await db.bindings.put(binding);
    });onSave(binding);
   }catch(error){setError((error as Error).message)}
  }}>
   <label>Physical equipment<select value={draft.equipmentId} onChange={event=>{const item=items.find(item=>item.id===event.target.value);setTemplate(undefined);if(item)choose(item);else setDraft(current=>({...current,equipmentId:'',configurationConfirmed:false}))}}><option value="">Unknown equipment</option>{template&&<option value={template.id}>{template.name} · New setup</option>}{items.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
   {catalogEquipment.length>0&&<label>Choose a built-in equipment template<select value="" onChange={event=>{
    const family=catalogEquipment.find(item=>item.id===event.target.value);
    if(!family)return;
    const physical={...family,id:id(),catalogFamilyId:family.id,isBuiltin:false};setTemplate(physical);choose(physical);
   }}><option value="">Choose equipment you have access to</option>{catalogEquipment.map(item=><option key={item.id} value={item.id}>{item.name} · {item.resistanceMechanism}</option>)}</select></label>}
   <button type="button" onClick={()=>setAdding(true)}>Quick-add equipment</button>
   <label>Binding name<input required value={draft.bindingName} onChange={event=>edit('bindingName',event.target.value)}/></label>
   {exercise.variants&&<label>Configuration variant<select value={draft.variantKey??''} onChange={event=>edit('variantKey',event.target.value||undefined)}><option value="">Unspecified</option>{exercise.variants.map(variant=><option key={variant.key} value={variant.key}>{variant.label}</option>)}</select></label>}
   <div className="columns">
    <label>Unit<select value={draft.unit} onChange={event=>edit('unit',event.target.value as Unit)}><option>kg</option><option>lb</option></select></label>
    <label>Increment<input type="number" min="0" step="any" value={draft.weightIncrement} onChange={event=>edit('weightIncrement',event.target.valueAsNumber||0)}/></label>
   </div>
   <label>Recording<select value={draft.recordingMode} onChange={event=>edit('recordingMode',event.target.value as RecordingMode)}><option value="total">Total</option><option value="per-side">Per side</option></select></label>
   <label>Location<input value={draft.location??''} onChange={event=>edit('location',event.target.value)}/></label>
   <label>Notes<textarea value={draft.notes} onChange={event=>edit('notes',event.target.value)}/></label>
   <label className="check"><input type="checkbox" checked={draft.configurationConfirmed} onChange={event=>edit('configurationConfirmed',event.target.checked)}/>Configuration confirmed</label>
   {!draft.configurationConfirmed&&<p className="muted">Configuration not yet confirmed</p>}
   {error&&<p className="notice" role="alert">{error}</p>}<button className="primary">Save machine binding</button>
  </form>}
 </div>;
}

export function ExerciseForm({onSave}:{onSave:()=>void}){
 const [name,setName]=useState('');
 const [pattern,setPattern]=useState('Horizontal push');
 const [equipmentType,setEquipmentType]=useState('');
 const [instructions,setInstructions]=useState('');
 const [timed,setTimed]=useState(false);
 const [primary,setPrimary]=useState<MuscleRegion[]>([]);
 const [secondary,setSecondary]=useState<Partial<Record<MuscleRegion,number>>>({});
 const [error,setError]=useState('');
 return <form className="stack inner" onSubmit={async event=>{
  event.preventDefault();setError('');
  const secondaryMuscles=muscles.filter(muscle=>!primary.includes(muscle)&&secondary[muscle]!==undefined).map(muscle=>({muscle,coefficient:secondary[muscle]!}));
  if(!name.trim()||!instructions.trim()||!equipmentType.trim()||!primary.length||secondaryMuscles.some(item=>item.coefficient<0||item.coefficient>1||!Number.isFinite(item.coefficient))){setError('Enter the movement details and at least one primary muscle. Coefficients must be between 0 and 1.');return}
  try{await db.exercises.add({id:id(),name:name.trim(),movementPattern:pattern,equipmentType,instructions,primaryMuscles:primary,secondaryMuscles,suggestedRepRange:timed?[20,40]:[8,12],measure:timed?'seconds':undefined,suggestedRestSec:90,limitations:[],difficulty:'beginner',isBuiltin:false});onSave()}
  catch(error){setError((error as Error).message)}
 }}>
  <label>Exercise name<input required value={name} onChange={event=>setName(event.target.value)}/></label>
  <label>Movement pattern<select value={pattern} onChange={event=>setPattern(event.target.value)}>{[...new Set(exerciseLibrary.map(exercise=>exercise.movementPattern))].map(value=><option key={value}>{value}</option>)}</select></label>
  <label>Equipment type<input required value={equipmentType} onChange={event=>setEquipmentType(event.target.value)}/></label>
  <label className="check"><input type="checkbox" checked={timed} onChange={event=>setTimed(event.target.checked)}/>Track hold duration in seconds</label>
  <label>Instructions<textarea required value={instructions} onChange={event=>setInstructions(event.target.value)}/></label>
  <label>Primary muscles · 1.0 per set<select multiple value={primary} onChange={event=>setPrimary(Array.from(event.target.selectedOptions,option=>option.value as MuscleRegion))}>{muscles.map(muscle=><option key={muscle} value={muscle}>{muscleLabel(muscle)}</option>)}</select></label>
  <details><summary>Secondary contributions</summary><div className="columns priorities">{muscles.filter(muscle=>!primary.includes(muscle)).map(muscle=><label key={muscle}>{muscleLabel(muscle)}<input type="number" min="0" max="1" step="0.05" placeholder="0.5" value={secondary[muscle]??''} onChange={event=>setSecondary(current=>({...current,[muscle]:event.target.value===''?undefined:event.target.valueAsNumber}))}/></label>)}</div></details>
  {error&&<p className="notice" role="alert">{error}</p>}<button className="primary">Save exercise</button>
 </form>;
}

function BulkGymEquipment({equipment}:{equipment:Equipment[]}){
 const [search,setSearch]=useState('');
 const [selected,setSelected]=useState<string[]>([]);
 const [unit,setUnit]=useState<Unit>('kg');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const available=equipmentLibrary.filter(template=>!equipment.some(item=>item.catalogFamilyId===template.id||item.name===template.name&&item.category===template.category));
 const query=search.trim().toLowerCase();
 const visible=available.filter(item=>(item.name+' '+item.resistanceMechanism).toLowerCase().includes(query));
 return <details className="inner"><summary>Select gym equipment</summary>
  <div className="stack">
   <div className="columns"><label>Find gym equipment<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label>
    <label>Gym load unit<select value={unit} onChange={event=>setUnit(event.target.value as Unit)}><option>kg</option><option>lb</option></select></label></div>
   <div className="list">{visible.map(item=><label className="check" key={item.id}>
    <input type="checkbox" checked={selected.includes(item.id)} onChange={event=>{
     const checked=event.target.checked;
     setSelected(current=>checked?[...current,item.id]:current.filter(key=>key!==item.id));
    }}/>{item.name} · {item.resistanceMechanism}
   </label>)}</div>
   {!visible.length&&<p className="muted">No matching equipment to add.</p>}
   <button className="primary" disabled={!selected.length||busy} onClick={async()=>{
    setBusy(true);setNotice('');
    try{
     const choices=available.filter(item=>selected.includes(item.id));
     await db.transaction('rw',db.equipment,async()=>{
      const current=await db.equipment.toArray();
      const additions=choices.filter(template=>!current.some(item=>item.catalogFamilyId===template.id||item.name===template.name&&item.category===template.category));
      await db.equipment.bulkAdd(additions.map(template=>({...template,id:id(),unit,catalogFamilyId:template.id,isBuiltin:false})));
      setNotice(additions.length+' equipment templates added to your gym.');
     });
     setSelected([]);
    }catch(error){setNotice((error as Error).message)}
    finally{setBusy(false)}
   }}>Add selected equipment ({selected.length})</button>
   {notice&&<p role="status">{notice}</p>}
  </div>
 </details>;
}

export function Inventory({exercises,equipment,bindings}:{exercises:Exercise[];equipment:Equipment[];bindings:ExerciseMachineBinding[]}){
 const [tab,setTab]=useState<'exercises'|'equipment'>('exercises');
 const [search,setSearch]=useState('');
 const [muscle,setMuscle]=useState<MuscleRegion|''>('');
 const [all,setAll]=useState(false);
 const [editor,setEditor]=useState('');
 const matches=(text:string)=>search.trim().toLowerCase().split(/\s+/).every(term=>text.toLowerCase().includes(term));
 const candidateExercises=exercises.filter(exercise=>!exercise.isBuiltin||bindings.some(binding=>binding.exerciseId===exercise.id));
 const visibleLibrary=exerciseLibrary.filter(item=>!candidateExercises.some(exercise=>exercise.id===item.id)&&
 (all||!candidateExercises.some(exercise=>bindings.some(binding=>binding.exerciseId===exercise.id&&binding.configurationConfirmed)&&item.name.toLowerCase().startsWith(exercise.name.toLowerCase()+' ·'))));
 const visibleEquipment=equipmentLibrary.filter(item=>all||!equipment.some(owned=>owned.name.toLowerCase().includes(item.name.toLowerCase())));
 return <section className="panel stack">
  <div className="spread"><h2>Inventory</h2><button onClick={()=>setEditor(editor?'':tab==='equipment'?'add-equipment':'add-exercise')}>{editor?'Close':tab==='equipment'?'Add equipment':'Add exercise'}</button></div>
  <div className="chips"><button aria-pressed={tab==='exercises'} onClick={()=>{setTab('exercises');setEditor('')}}>Exercises</button><button aria-pressed={tab==='equipment'} onClick={()=>{setTab('equipment');setEditor('')}}>Equipment</button></div>
  <div className="columns"><label>Search {tab}<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Target muscle<select value={muscle} onChange={event=>setMuscle(event.target.value as MuscleRegion|'')}><option value="">All muscles</option>{muscles.map(item=><option key={item} value={item}>{muscleLabel(item)}</option>)}</select></label></div>
  <label className="check"><input type="checkbox" checked={all} onChange={event=>setAll(event.target.checked)}/>Show all built-in equivalents</label>
  {tab==='equipment'&&<BulkGymEquipment equipment={equipment}/>}
  {editor==='add-equipment'&&<EquipmentForm onSave={()=>setEditor('')}/>}
  {editor==='add-exercise'&&<ExerciseForm onSave={()=>setEditor('')}/>}
  <div className="list">{tab==='equipment'?[...equipment,...visibleEquipment].filter(item=>matches(item.name+' '+item.category+' '+item.resistanceMechanism)&&(!muscle||equipmentTargets(item,muscle))).map(item=><details className="list-item" key={item.id}><summary>{item.name}<small>{item.isBuiltin?'Built-in family · '+item.resistanceMechanism:'Your equipment'}</small></summary>{item.notes&&<p>{item.notes}</p>}{editor===item.id?<EquipmentForm equipment={item.isBuiltin?{...item,id:id(),catalogFamilyId:item.id}:item} onSave={()=>setEditor('')}/>:<button onClick={()=>setEditor(item.id)}>{item.isBuiltin?'Add to inventory':'Edit equipment'}</button>}</details>):
  [...candidateExercises,...visibleLibrary].filter(item=>matches(item.name+' '+item.equipmentType)&&(!muscle||item.primaryMuscles.includes(muscle))).map(exercise=><details className="list-item" key={exercise.id}><summary>{exercise.name}<small>{exercise.isBuiltin?'Built-in · '+exercise.equipmentType:'Your exercise'}</small></summary><p>{exercise.instructions}</p><p className="muted">{exercise.primaryMuscles.map(muscleLabel).join(', ')||exercise.movementPattern}</p>
   {bindings.filter(binding=>binding.exerciseId===exercise.id).map(binding=><div className="inner" key={binding.id}>
    <div className="spread"><div>{binding.bindingName}<small>{binding.configurationConfirmed?'Confirmed':'Configuration not yet confirmed'}</small></div><button onClick={()=>setEditor(binding.id)}>Edit binding</button></div>
    {editor===binding.id&&<BindingForm exercise={exercise} equipment={equipment} existing={binding} onSave={()=>setEditor('')}/>}
   </div>)}
   {editor===exercise.id?<BindingForm exercise={exercise} equipment={equipment} onSave={()=>setEditor('')}/>:<button onClick={()=>setEditor(exercise.id)}>Set up exercise</button>}
  </details>)}</div>
 </section>;
}
