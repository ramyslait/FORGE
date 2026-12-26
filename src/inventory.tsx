import {optionTone} from './menu-colors';
import {ColorSelect} from './color-select';
import {useState} from 'react';
import {db} from './db';
import {exerciseLibrary} from './catalog';
import {MachinePicker} from './machine-picker';
import {saveMachineSetup} from './machine-store';
import {type Machine,type MachineData,type MachineOption} from './machine-catalog';
import {id,muscleLabel,muscles,type Equipment,type Exercise,type ExerciseMachineBinding,type Unit,type RecordingMode,type MuscleRegion} from './model';

export function EquipmentForm({equipment,onSave,exercise}:{equipment?:Equipment;onSave:(item:Equipment)=>void;exercise?:Exercise}){
 const [draft,setDraft]=useState<Equipment>(equipment??{id:id(),name:'',category:'Machine',primaryMuscle:exercise?.primaryMuscles[0]??'otherCore',secondaryMuscles:exercise?.secondaryMuscles.map(item=>item.muscle)??[],movementPattern:exercise?.movementPattern??'Multiple',resistanceMechanism:'Machine',weightIncrement:0,unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'',isBuiltin:false});
 const [error,setError]=useState('');
 const edit=<K extends keyof Equipment>(key:K,value:Equipment[K])=>setDraft(current=>({...current,[key]:value}));
 return <form className="stack inner" onSubmit={async event=>{
  event.preventDefault();
  try{if(!draft.name.trim()||draft.weightIncrement<0||!Number.isFinite(draft.weightIncrement))throw Error('Enter a name and valid increment.');
   const item={...draft,name:draft.name.trim()};
   await db.transaction('rw',db.equipment,async()=>{
    const current=await db.equipment.toArray();
    if(!equipment&&current.some(other=>other.name.toLowerCase()===item.name.toLowerCase()&&other.manufacturer===item.manufacturer&&other.resistanceMechanism===item.resistanceMechanism))throw Error('This machine is already in your gym. Give a second physical machine a distinct name.');
    if(item.catalogFamilyId&&!current.some(other=>other.id===item.id)&&current.some(other=>other.catalogFamilyId===item.catalogFamilyId))throw Error('This machine is already in your gym.');
    await db.equipment.put(item);
   });onSave(item)}
  catch(error){setError((error as Error).message)}
 }}>
  <label>Machine name<input required value={draft.name} onChange={event=>edit('name',event.target.value)}/></label>
  <div className="columns">
   <label>Unit<ColorSelect value={draft.unit} onChange={event=>edit('unit',event.target.value as Unit)}><option>kg</option><option>lb</option></ColorSelect></label>
   <label>Increment<input type="number" min="0" step="any" value={draft.weightIncrement} onChange={event=>edit('weightIncrement',event.target.valueAsNumber||0)}/></label>
  </div>
  <details data-tone="blue" open={equipment?true:undefined}><summary>Machine details</summary><div className="columns priorities">
   <label>Manufacturer<input value={draft.manufacturer??''} onChange={event=>edit('manufacturer',event.target.value)}/></label>
   <label>Category<input required value={draft.category} onChange={event=>edit('category',event.target.value)}/></label>
   <label>Movement pattern<input required value={draft.movementPattern} onChange={event=>edit('movementPattern',event.target.value)}/></label>
   <label>Resistance mechanism<input required value={draft.resistanceMechanism} onChange={event=>edit('resistanceMechanism',event.target.value)}/></label>
   <label>Maximum load<input type="number" min="0" step="any" value={draft.maxResistance??''} onChange={event=>edit('maxResistance',event.target.valueAsNumber||undefined)}/></label>
   <label>Recording<ColorSelect value={draft.recordingMode} onChange={event=>edit('recordingMode',event.target.value as RecordingMode)}><option value="total">Total</option><option value="per-side">Per side</option></ColorSelect></label>
   <label>Configuration<ColorSelect value={draft.configuration} onChange={event=>edit('configuration',event.target.value as Equipment['configuration'])}><option>bilateral</option><option>unilateral</option></ColorSelect></label>
   <label>Primary muscle<ColorSelect value={draft.primaryMuscle} onChange={event=>edit('primaryMuscle',event.target.value as MuscleRegion)}>{muscles.map(muscle=><option value={muscle} key={muscle}>{muscleLabel(muscle)}</option>)}</ColorSelect></label>
  </div><label>Secondary muscles<ColorSelect multiple value={draft.secondaryMuscles} onChange={event=>edit('secondaryMuscles',Array.from(event.target.selectedOptions,option=>option.value as MuscleRegion))}>{muscles.filter(muscle=>muscle!==draft.primaryMuscle).map(muscle=><option value={muscle} key={muscle}>{muscleLabel(muscle)}</option>)}</ColorSelect></label>
  <label>Notes<textarea value={draft.notes} onChange={event=>edit('notes',event.target.value)}/></label>
  <label>Machine photo<input type="file" accept="image/*" onChange={event=>edit('photoBlob',event.target.files?.[0])}/></label>
  </details>
  {error&&<p className="notice" role="alert">{error}</p>}<button className="primary">Save machine</button>
 </form>;
}

export function BindingForm({exercise,equipment,bindings=[],exercises=[],injuries,sets,existing,onSave,chooseFirst=false}:{exercise:Exercise;existing?:ExerciseMachineBinding;onSave:(binding:ExerciseMachineBinding,exercise:Exercise)=>void;chooseFirst?:boolean}&Omit<MachineData,'exercises'|'bindings'>&Partial<Pick<MachineData,'exercises'|'bindings'>>){
 const [machine,setMachine]=useState<Machine>();
 const [movement,setMovement]=useState(exercise);
 const [draft,setDraft]=useState<ExerciseMachineBinding>(existing??{id:id(),exerciseId:exercise.id,equipmentId:'',bindingName:'',configurationConfirmed:false,unit:'kg',recordingMode:'total',weightIncrement:0,notes:''});
 const [mode,setMode]=useState<'pick'|'add'|'configure'>(existing&&!chooseFirst?'configure':'pick');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const edit=<K extends keyof ExerciseMachineBinding>(key:K,value:ExerciseMachineBinding[K])=>setDraft(current=>({...current,[key]:value}));
 const choose=(item:Machine,next:Exercise,known?:ExerciseMachineBinding)=>{
  setError('');
  setMachine(item);
  setMovement(next);
  setDraft(known&&item.available?known:{id:id(),exerciseId:next.id,equipmentId:item.item.id,bindingName:item.item.name,unit:item.item.unit,recordingMode:item.item.recordingMode,weightIncrement:item.item.weightIncrement,configurationConfirmed:false,notes:''});
  setMode('configure');
 };
 const select=(choice:MachineOption)=>{
  if(!('exercise' in choice)||choice.match==='Different'&&choice.exercise!==exercise)return;
  if(chooseFirst&&'binding' in choice&&choice.binding.id!==existing?.id&&choice.binding.configurationConfirmed&&bindings.some(item=>item.id===choice.binding.id)){
   onSave(choice.binding,choice.exercise);return;
  }
  choose(choice,choice.exercise,'binding' in choice?choice.binding:undefined);
 };
 return <div className="stack inner">
  {mode==='add'?<><button type="button" onClick={()=>setMode('pick')}>Back to machines</button><EquipmentForm exercise={exercise} onSave={item=>choose({item,available:true},exercise)}/></>:
  mode==='pick'?<MachinePicker data={{equipment,bindings,exercises,injuries,sets}} exercise={exercise} existing={existing} onAdd={()=>setMode('add')} onUse={select}/>:
  <form className="stack" onSubmit={async event=>{
   event.preventDefault();if(busy)return;
   setError('');setBusy(true);
   try{
    if(!draft.bindingName.trim()||!Number.isFinite(draft.weightIncrement)||draft.weightIncrement<0||draft.configurationConfirmed&&!draft.equipmentId)throw Error('Select a machine and enter valid setup details.');
    const saved=await saveMachineSetup(machine,movement,draft);
    onSave(saved,movement);
   }catch(error){setError((error as Error).message)}
   finally{setBusy(false)}
  }}>
   <div className="spread"><div><strong>{movement.name}</strong><small className="block">{machine?.item.name??equipment.find(item=>item.id===draft.equipmentId)?.name??'Unknown machine'}</small></div><button type="button" onClick={()=>setMode('pick')}>Choose machine</button></div>
   {machine&&!machine.available&&<p className="muted">Saving adds this machine to your gym.</p>}
   <label>Machine setup name<input required value={draft.bindingName} onChange={event=>edit('bindingName',event.target.value)}/></label>
   {movement.variants&&<label>Configuration variant<ColorSelect value={draft.variantKey??''} onChange={event=>edit('variantKey',event.target.value||undefined)}><option value="">Unspecified</option>{movement.variants.map(variant=><option key={variant.key} value={variant.key}>{variant.label}</option>)}</ColorSelect></label>}
   <div className="columns">
    <label>Unit<ColorSelect value={draft.unit} onChange={event=>edit('unit',event.target.value as Unit)}><option>kg</option><option>lb</option></ColorSelect></label>
    <label>Increment<input type="number" min="0" step="any" value={draft.weightIncrement} onChange={event=>edit('weightIncrement',event.target.valueAsNumber||0)}/></label>
   </div>
   <label>Recording<ColorSelect value={draft.recordingMode} onChange={event=>edit('recordingMode',event.target.value as RecordingMode)}><option value="total">Total</option><option value="per-side">Per side</option></ColorSelect></label>
   <label>Location<input value={draft.location??''} onChange={event=>edit('location',event.target.value)}/></label>
   <label>Notes<textarea value={draft.notes} onChange={event=>edit('notes',event.target.value)}/></label>
   <label className="check"><input type="checkbox" checked={draft.configurationConfirmed} onChange={event=>edit('configurationConfirmed',event.target.checked)}/>Configuration confirmed</label>
   {!draft.configurationConfirmed&&<p className="muted">Configuration not yet confirmed</p>}
   {error&&<p className="notice" role="alert">{error}</p>}<button disabled={busy} className="primary">Save machine setup</button>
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
  <label>Movement pattern<ColorSelect value={pattern} onChange={event=>setPattern(event.target.value)}>{[...new Set(exerciseLibrary.map(exercise=>exercise.movementPattern))].map(value=><option key={value}>{value}</option>)}</ColorSelect></label>
  <label>Equipment type<input required value={equipmentType} onChange={event=>setEquipmentType(event.target.value)}/></label>
  <label className="check"><input type="checkbox" checked={timed} onChange={event=>setTimed(event.target.checked)}/>Track hold duration in seconds</label>
  <label>Instructions<textarea required value={instructions} onChange={event=>setInstructions(event.target.value)}/></label>
  <label>Primary muscles · 1.0 per set<ColorSelect multiple value={primary} onChange={event=>setPrimary(Array.from(event.target.selectedOptions,option=>option.value as MuscleRegion))}>{muscles.map(muscle=><option key={muscle} value={muscle}>{muscleLabel(muscle)}</option>)}</ColorSelect></label>
  <details data-tone="teal"><summary>Secondary contributions</summary><div className="columns priorities">{muscles.filter(muscle=>!primary.includes(muscle)).map(muscle=><label key={muscle}>{muscleLabel(muscle)}<input type="number" min="0" max="1" step="0.05" placeholder="0.5" value={secondary[muscle]??''} onChange={event=>setSecondary(current=>({...current,[muscle]:event.target.value===''?undefined:event.target.valueAsNumber}))}/></label>)}</div></details>
  {error&&<p className="notice" role="alert">{error}</p>}<button className="primary">Save exercise</button>
 </form>;
}

export function Inventory({exercises,equipment,bindings}:{exercises:Exercise[];equipment:Equipment[];bindings:ExerciseMachineBinding[]}){
 const [tab,setTab]=useState<'exercises'|'equipment'>('equipment');
 const [search,setSearch]=useState('');
 const [muscle,setMuscle]=useState<MuscleRegion|''>('');
 const [editing,setEditing]=useState<Equipment>();
 const [editor,setEditor]=useState('');
 const matches=(text:string)=>search.trim().toLowerCase().split(/\s+/).every(term=>text.toLowerCase().includes(term));
 const candidateExercises=exercises.filter(exercise=>!exercise.isBuiltin||bindings.some(binding=>binding.exerciseId===exercise.id));
 const visibleLibrary=exerciseLibrary.filter(item=>!candidateExercises.some(exercise=>exercise.id===item.id));
 return <section className="panel stack">
  <div className="spread"><h2>Inventory</h2>{tab==='exercises'&&<button onClick={()=>setEditor(editor?'':'add-exercise')}>{editor?'Close':'Add exercise'}</button>}</div>
  <div className="chips"><button data-tone="teal" aria-pressed={tab==='exercises'} onClick={()=>{setTab('exercises');setEditor('')}}>Exercises</button><button data-tone="amber" aria-pressed={tab==='equipment'} onClick={()=>{setTab('equipment');setEditor('')}}>Machines</button></div>
  {tab==='equipment'?editor?<><button onClick={()=>setEditor('')}>Back to machines</button><EquipmentForm equipment={editing} onSave={()=>setEditor('')}/></>:
   <MachinePicker data={{equipment,exercises,bindings}} onAdd={()=>{setEditing(undefined);setEditor('add-equipment')}} onEdit={item=>{
    setEditing(equipment.some(saved=>saved.id===item.id)?item:{...item,id:id(),catalogFamilyId:item.id,isBuiltin:false});
    setEditor(item.id);
   }}/>:<>
  <div className="columns"><label>Search {tab}<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label><label>Target muscle<ColorSelect value={muscle} onChange={event=>setMuscle(event.target.value as MuscleRegion|'')}><option value="">All muscles</option>{muscles.map(item=><option key={item} value={item}>{muscleLabel(item)}</option>)}</ColorSelect></label></div>
  {editor==='add-exercise'&&<ExerciseForm onSave={()=>setEditor('')}/>}
  <div className="list">{  [...candidateExercises,...visibleLibrary].filter(item=>matches(item.name+' '+item.equipmentType)&&(!muscle||item.primaryMuscles.includes(muscle))).map(exercise=><details data-tone={optionTone(exercise.primaryMuscles[0]??"",0)} className="list-item" key={exercise.id}><summary>{exercise.name}<small>{exercise.equipmentType}</small></summary><p>{exercise.instructions}</p><p className="muted">{exercise.primaryMuscles.map(muscleLabel).join(', ')||exercise.movementPattern}</p>
   {bindings.filter(binding=>binding.exerciseId===exercise.id).map(binding=><div className="inner" key={binding.id}>
    <div className="spread"><div>{binding.bindingName}<small>{binding.configurationConfirmed?'Confirmed':'Configuration not yet confirmed'}</small></div><button onClick={()=>setEditor(binding.id)}>Edit setup</button></div>
    {editor===binding.id&&<BindingForm exercise={exercise} equipment={equipment} bindings={bindings} exercises={exercises} existing={binding} onSave={()=>setEditor('')}/>}
   </div>)}
   {editor===exercise.id?<BindingForm exercise={exercise} equipment={equipment} bindings={bindings} exercises={exercises} onSave={()=>setEditor('')}/>:<button onClick={()=>setEditor(exercise.id)}>Set up exercise</button>}
  </details>)}</div></>}
 </section>;
}
