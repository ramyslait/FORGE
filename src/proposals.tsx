import {toneAt} from './menu-colors';
import {ColorSelect} from './color-select';
import {useState} from 'react';
import {proposalDiff,queueProposal,resolveProposal,visibleProposals,windowLabel,type volumeRows} from './adaptation';
import {weekdayNames} from './engine';
import {sessionName} from './splits';
import {exerciseLibrary,workUnit} from './catalog';
import {BindingForm} from './inventory';
import {db} from './db';
import type {GymSetup} from './gym-planning';
import {id,muscleLabel,now,type Equipment,type Exercise,type ExerciseMachineBinding,type Program,type ProgramProposal,type SessionTemplate} from './model';
import type {WorkoutState} from './training';
import {equivalence,targetsSameMuscles} from './machine-catalog';
import type {MachineData} from './machine-catalog';
import {isRestricted} from './training';
export {targetsSameMuscles} from './machine-catalog';

type Catalog=Omit<MachineData,'equipment'>&{equipment?:Equipment[]};

function PlanEditor({initial,exercises,bindings,equipment=[],injuries=[],sets=[],onSave,saveLabel}:{initial:Program;onSave:(plan:Program)=>Promise<void>;saveLabel:string}&Catalog){
 const [draft,setDraft]=useState<Program>(structuredClone(initial));
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [returnTo,setReturnTo]=useState('');
 const [setup,setSetup]=useState<{exercise:Exercise;existing?:ExerciseMachineBinding;apply:(binding:ExerciseMachineBinding,exercise:Exercise)=>void}>();
 const [configured,setConfigured]=useState<{exercise:Exercise;binding:ExerciseMachineBinding}[]>([]);
 const byId=new Map([...exerciseLibrary,...exercises,...configured.map(item=>item.exercise)].map(exercise=>[exercise.id,exercise]));
 const savedBindings=[...new Map([...bindings,...configured.map(item=>item.binding)].map(binding=>[binding.id,binding])).values()];
 const replace=(index:number,template:SessionTemplate)=>setDraft(current=>({...current,sessions:current.sessions.map((item,i)=>i===index?template:item)}));
 const reorder=(source:number,target:number)=>{
  const sessions=[...draft.sessions];[sessions[source],sessions[target]]=[sessions[target],sessions[source]];
  const slots=draft.sessions.map(template=>({weekday:template.weekday,rotationSlot:template.rotationSlot}));
  setDraft({...draft,sessions:sessions.map((template,index)=>({...template,...slots[index]}))});
 };
 if(setup)return <section className="stack inner">
  <div className="spread"><h3>Set up {setup.exercise.name}</h3><button type="button" onClick={()=>setSetup(undefined)}>Back to plan</button></div>
  <BindingForm exercise={setup.exercise} equipment={equipment} exercises={exercises} bindings={savedBindings} injuries={injuries} sets={sets} existing={setup.existing} chooseFirst onSave={(binding,exercise)=>{
   setConfigured(current=>[...current,{exercise,binding}]);setup.apply(binding,exercise);setSetup(undefined);
  }}/>
 </section>;
 return <form className="stack inner" onSubmit={async event=>{
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try{
   if(!draft.sessions.length||draft.sessions.some(template=>!template.exercises.length||template.exercises.some(item=>!item.bindingId)))throw Error('Choose an exercise and equipment setup for every slot.');
   let slot=0;
   const pinned=draft.sessions.flatMap(template=>template.weekday===undefined?[]:[template.weekday]);
   if(new Set(pinned).size!==pinned.length)throw Error('A fixed weekday can have only one session.');
   await onSave({...draft,split:'Custom',sessions:draft.sessions.map(template=>({...template,rotationSlot:template.weekday===undefined?slot++:undefined,exercises:template.exercises.map((item,order)=>({...item,order}))}))});
  }catch(error){setError((error as Error).message)}finally{setBusy(false)}
 }}>
  {draft.sessions.map((template,index)=><details data-tone={toneAt(index)} key={template.id} className="list-item" open={returnTo===template.id?true:undefined}><summary>Session {index+1} · {template.weekday===undefined?'Rotation':weekdayNames[template.weekday]}<small>{template.exercises.length} exercises</small></summary>
   <div className="chips">
    <button type="button" disabled={index===0} onClick={()=>reorder(index,index-1)}>Earlier session</button>
    <button type="button" disabled={index===draft.sessions.length-1} onClick={()=>reorder(index,index+1)}>Later session</button>
    <button type="button" onClick={()=>setDraft({...draft,sessions:draft.sessions.filter((_,i)=>i!==index)})}>Remove session</button>
   </div>
   <label>Schedule<ColorSelect value={template.weekday??''} onChange={event=>replace(index,{...template,weekday:event.target.value===''?undefined:Number(event.target.value)})}><option value="">Rotation</option>{weekdayNames.map((name,day)=><option value={day} key={name}>{name}</option>)}</ColorSelect></label>
   {template.exercises.map((item,position)=>{
    const exchange=(other:number)=>{const ordered=[...template.exercises];[ordered[position],ordered[other]]=[ordered[other],ordered[position]];replace(index,{...template,manualOrder:true,exercises:ordered})};
    const update=(patch:Partial<typeof item>)=>replace(index,{...template,exercises:template.exercises.map((entry,i)=>i===position?{...entry,...patch}:entry)});
    const current=byId.get(item.exerciseId);
    const matches=(exercise:Exercise)=>(!current||targetsSameMuscles(current,exercise))&&!isRestricted(exercise,injuries)&&!sets.some(set=>set.exerciseId===exercise.id&&set.discomfort);
    const apply=(exercise:Exercise,binding:ExerciseMachineBinding)=>{
     const useDefaults=!current||workUnit(current)!==workUnit(exercise)||equivalence(current,exercise).match==='Different';
     update({bindingId:binding.id,exerciseId:exercise.id,...(useDefaults?{repRange:exercise.suggestedRepRange,restSec:exercise.suggestedRestSec}:{})});
    };
    return <div key={position} className="inner stack">
     {current&&<p className="muted">Targets {current.primaryMuscles.map(muscleLabel).join(', ')||current.movementPattern}</p>}
     {current&&<button type="button" onClick={()=>{
      setReturnTo(template.id);
      setSetup({exercise:current,existing:savedBindings.find(binding=>binding.id===item.bindingId),apply:(binding:ExerciseMachineBinding,exercise:Exercise)=>apply(exercise,binding)});
     }}>Choose machine · {savedBindings.find(binding=>binding.id===item.bindingId)?.bindingName??'Select'}</button>}
     <details data-tone="teal"><summary>{current?'Browse matching exercises':'Browse exercises'}</summary>
      {current&&<p className="muted">Different movements may train the same muscle in a different way. Check the exercise before replacing it.</p>}
      <label>Exercise to set up<ColorSelect value="" onChange={event=>{
       const exercise=byId.get(event.target.value);
       if(exercise&&matches(exercise)){
        setReturnTo(template.id);setSetup({exercise,apply:(binding:ExerciseMachineBinding,next:Exercise)=>apply(next,binding)});
       }
      }}><option value="">Choose an exercise</option>{[...byId.values()].filter(matches).sort((a,b)=>a.name.localeCompare(b.name)).map(exercise=><option key={exercise.id} value={exercise.id}>{exercise.name} · {exercise.equipmentType}{current&&equivalence(current,exercise).match==='Different'?' · Different movement':''}</option>)}</ColorSelect></label>
     </details>
     <div className="columns"><label>Sets<input required type="number" min="1" max="20" value={item.sets||''} onChange={event=>update({sets:event.target.valueAsNumber})}/></label><label>Rest (seconds)<input required type="number" min="0" max="600" value={Number.isFinite(item.restSec)?item.restSec:''} onChange={event=>update({restSec:event.target.valueAsNumber})}/></label>
     <label>{workUnit(current)==='seconds'?'Min seconds':'Min reps'}<input required type="number" min="1" max={item.repRange[1]||100} value={item.repRange[0]||''} onChange={event=>update({repRange:[event.target.valueAsNumber,item.repRange[1]]})}/></label><label>{workUnit(current)==='seconds'?'Max seconds':'Max reps'}<input required type="number" min={item.repRange[0]||1} max="100" value={item.repRange[1]||''} onChange={event=>update({repRange:[item.repRange[0],event.target.valueAsNumber]})}/></label></div>
     <div className="chips"><button type="button" disabled={!position} onClick={()=>exchange(position-1)}>Move up</button><button type="button" disabled={position===template.exercises.length-1} onClick={()=>exchange(position+1)}>Move down</button><button type="button" onClick={()=>replace(index,{...template,exercises:template.exercises.filter((_,i)=>i!==position)})}>Remove exercise</button></div>
    </div>;
   })}
   <button type="button" onClick={()=>replace(index,{...template,exercises:[...template.exercises,{exerciseId:'',sets:2,repRange:[8,12],restSec:90,order:template.exercises.length}]})}>Add exercise</button>
  </details>)}
  <button type="button" onClick={()=>setDraft({...draft,sessions:[...draft.sessions,{id:id(),rotationSlot:draft.sessions.length,exercises:[]}]})}>Add rotation session</button>
  {error&&<p className="notice" role="alert">{error}</p>}
  <button className="primary" disabled={busy}>{saveLabel}</button>
 </form>;
}

export function CustomProgram({program,onProposed,...catalog}:{program:Program;onProposed?:()=>void}&Catalog){
 const [open,setOpen]=useState(false);
 const [status,setStatus]=useState('');
 return <section className="panel stack">
  <div className="spread"><h2>Custom program</h2><button onClick={()=>setOpen(!open)}>{open?'Close editor':'Edit program'}</button></div>
  {open&&<PlanEditor initial={program} {...catalog} saveLabel="Create proposal" onSave={async after=>{
   const queued=await queueProposal({id:id(),type:'Program reorganization',diff:{kind:'program',before:program,after},
    reason:'USER_PROGRAM_EDIT · You requested changes to the approved training program.',
    evidence:[`Approved version ${program.version} · ${new Date(program.createdAt).toLocaleDateString()}`],state:'pending',createdAt:now()});
   setOpen(false);setStatus(queued?'Proposal ready for review.':'An equivalent proposal already exists.');
   if(queued)onProposed?.();
  }}/>}
  {status&&<p role="status">{status}</p>}
 </section>;
}

export async function proposeGeneratedProgram(before:Program,after:Program,setups:GymSetup[]=[],advice?:{reason:string;evidence:string[];changes:{essential:boolean;text:string}[]}){
 return queueProposal({id:id(),type:before.split===after.split?'Program reorganization':'Training split change',
  diff:{kind:'program',before,after},reason:advice?[advice.reason,...advice.changes.map(item=>(item.essential?'Essential. ':'Optional. ')+item.text)].join(' '):after.notes,
  evidence:[`Current version ${before.version} · ${before.sessions.length} sessions`,`Preview · ${after.sessions.length} sessions · ${new Date(after.createdAt).toLocaleDateString()}`,...advice?.evidence??[]],
  state:'pending',createdAt:now()},db,setups);
}

function ProgramSnapshot({title,program,exercises,bindings}:{title:string;program:Program}&Catalog){
 return <details data-tone={title==="Current"?"blue":"violet"} className="inner"><summary>{title} · {program.split} · {program.sessions.length} sessions</summary>
  {program.sessions.map(template=><div key={template.id} className="line"><strong>{sessionName(template,program)}{template.restAfter!==undefined?' · '+template.restAfter+' rest days after':''}</strong>
   <ol>{template.exercises.map((item,i)=><li key={i}>{exercises.find(exercise=>exercise.id===item.exerciseId)?.name??'Exercise unavailable'} · {bindings.find(binding=>binding.id===item.bindingId)?.bindingName??'Unbound'} · {item.sets} × {item.repRange.join('–')} {workUnit(exercises.find(exercise=>exercise.id===item.exerciseId))} · {item.restSec}s</li>)}</ol>
  </div>)}
 </details>;
}

function ProposalCard({proposal,readOnly=false,onProgramUpdated,...catalog}:{proposal:ProgramProposal;readOnly?:boolean;onProgramUpdated?:()=>void}&Catalog){
 const diff=proposalDiff(proposal);
 const [modifying,setModifying]=useState(false);
 const [amount,setAmount]=useState(diff.kind==='volume'?String(diff.after):'');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const decide=async(action:Parameters<typeof resolveProposal>[1],modified?:number|Program)=>{
  if(busy)return;
  setBusy(true);setError('');
  try{
   await resolveProposal(proposal.id,action,modified);setModifying(false);
   if(diff.kind==='program'&&(action==='accepted'||action==='modified'))onProgramUpdated?.();
  }
  catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 };
 return <details data-tone={diff.kind==="volume"?"teal":"pink"} className="list-item" open={readOnly?undefined:true}>
  <summary>{proposal.type}<small>{proposal.state} · {new Date(proposal.createdAt).toLocaleDateString()}</small></summary>
  <p>{proposal.reason.split(' · ').at(-1)}</p>
  {diff.kind==='volume'?<p>{muscleLabel(diff.muscle)} · {windowLabel(diff.window)} · {diff.before} → {diff.after} sets</p>:<>
   <ProgramSnapshot title="Current" program={diff.before} {...catalog}/>
   <ProgramSnapshot title="Proposed" program={diff.after} {...catalog}/>
  </>}
  <details data-tone="cyan"><summary>Evidence</summary><ul>{proposal.evidence.map((entry,i)=><li key={i}>{entry}</li>)}</ul></details>
  {proposal.suppressionUntil&&<p className="muted">{proposal.state==='rejected'?'Suppressed until':'Remind on'} {new Date(proposal.suppressionUntil).toLocaleDateString()}</p>}
  {!readOnly&&proposal.state==='pending'&&<>
   <div className="chips"><button disabled={busy} className="primary" onClick={()=>decide('accepted')}>Accept</button><button disabled={busy} onClick={()=>decide('rejected')}>Reject</button><button disabled={busy} onClick={()=>setModifying(!modifying)}>Modify</button><button disabled={busy} onClick={()=>decide('later')}>Remind tomorrow</button></div>
   {modifying&&(diff.kind==='volume'?<form className="inner stack" onSubmit={event=>{event.preventDefault();void decide('modified',Number(amount))}}><label>Approved weekly target<input required type="number" min="0" max="99" step="0.25" value={amount} onChange={event=>setAmount(event.target.value)}/></label><button className="primary" disabled={busy}>Approve modified target</button></form>:
    <PlanEditor initial={diff.after} {...catalog} saveLabel="Approve modified program" onSave={plan=>decide('modified',plan)}/>)}
  </>}
  {error&&<p className="notice" role="alert">{error}</p>}
 </details>;
}

export function Proposals({proposals,audit=false,onProgramUpdated,...catalog}:{proposals:ProgramProposal[];audit?:boolean;onProgramUpdated?:()=>void}&Catalog){
 const visible=visibleProposals(proposals);
 const later=proposals.filter(item=>!visible.includes(item));
 if(!audit&&!visible.length)return null;
 return <section className="panel stack"><h2>{audit?'Proposal audit trail':'Pending proposals'}</h2>
  {visible.map(proposal=><ProposalCard key={proposal.id} proposal={proposal} {...catalog} onProgramUpdated={onProgramUpdated}/>)}
  {audit&&later.map(proposal=><ProposalCard key={proposal.id} proposal={proposal} {...catalog} readOnly/>)}
  {audit&&!proposals.length&&<p className="muted">No proposals have been recorded.</p>}
 </section>;
}

export function RecentChanges({states}:{states:WorkoutState[]}){
 const latest=states.flatMap(state=>state.changes).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,15);
 return latest.length>0&&<section className="panel stack"><h2>Recent changes</h2>{latest.map((item,index)=><p className="line" key={index}>{item.reason}<small className="block">{new Date(item.at).toLocaleString()}</small></p>)}</section>;
}
export function VolumeTable({rows,compact=false}:{rows:ReturnType<typeof volumeRows>;compact?:boolean}){
 const visible=compact?rows.filter(row=>(row.target??0)>0||row.completed>0).slice(0,6):rows;
 return <section className="panel stack">
  <div className="spread"><h2>Muscle volume</h2>{rows[0]&&<span className="pill">{windowLabel(rows[0].window)}</span>}</div>
  {!visible.length?<p className="muted">Approve a plan to see targets, or log a working set to see completed volume.</p>:
   <div className="volume-grid"><span>Muscle</span><span>Target</span><span>Done</span><span>Planned</span>
   {visible.map(row=><div className="volume-row" key={row.muscle}>
    <span>{muscleLabel(row.muscle)}</span><span>{row.target===undefined?'—':Number(row.target.toFixed(2))}</span><span>{Number(row.completed.toFixed(2))}</span><span>{Number(row.remaining.toFixed(2))}</span>
   </div>)}</div>}
 </section>;
}
