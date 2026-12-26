import {areaTone,toneAt} from './menu-colors';
import {ColorSelect} from './color-select';
import {createRoot} from 'react-dom/client';
import {useEffect,useMemo,useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {ArrowRight,CalendarDays,ChevronRight,Dumbbell,Flame,SlidersHorizontal} from 'lucide-react';
import {navigation,sections,SectionNav,useNavigation} from './navigation';
import {db} from './db';
import {workUnit} from './catalog';
import {floorCrunch,storeProgramExerciseReferences} from './floor-crunch';
import {nextTemplate} from './engine';
import {cycleDays,sessionCount} from './cycle';
import {RoutinePanel,RecoveryCheck} from './routine-panel';
import {reviewRoutine} from './routine-review';
import {trainingHistory} from './planning-history';
import {sessionName,splitDays,splits} from './splits';
import {previewGymPlan,storeGymSetups,type GymPlanPreview} from './gym-planning';
import {recommendSplit,type SplitAdvice} from './split-advice';
import {BindingForm,EquipmentForm,Inventory} from './inventory';
import {MachinePicker} from './machine-picker';
import {ProfileForm} from './profile';
import {PwaStatus} from './pwa';
import {Workout,WorkoutPicker} from './workout';
import {recoverSessions,startWorkout} from './training';
import {visibleProposals} from './adaptation';
import {CustomProgram,Proposals,RecentChanges,proposeGeneratedProgram} from './proposals';
import {windowFor,muscleLabel} from './model';
import {Progress} from './progress';
import {EngineKnowledge} from './engine-knowledge';
import {BackupReminder,DataPanel} from './data-panel';
import './styles.css';

function App(){
 const {route:{page,section},go}=useNavigation();
 const [selectedSplit,setSplit]=useState<typeof splits[number]>();
 const [selectedId,setSelectedId]=useState<string>();
 const [showGenerator,setShowGenerator]=useState(false);
 const [preview,setDraft]=useState<GymPlanPreview|SplitAdvice>();
 const [excludedGear,setExcludedGear]=useState<string[]>([]);
 const [addingMachine,setAddingMachine]=useState(false);
 const [choosing,setChoosing]=useState('');
 const draft=preview?.program;
 const [error,setError]=useState('');
 const [loadingError,setLoadingError]=useState('');
 const data=useLiveQuery(async()=>{
  try{
   const [profile,equipment,exercises,bindings,injuries,programs,sessions,sets,settings,workoutStates,proposals,targets,bodyweights,preference]=await Promise.all([
    db.profiles.toCollection().first(),db.equipment.toArray(),db.exercises.toArray(),db.bindings.toArray(),
    db.injuries.toArray(),db.programs.orderBy('version').reverse().toArray(),db.sessions.toArray(),db.sets.toArray(),db.settings.get('settings'),db.workoutStates.toArray(),db.proposals.orderBy('createdAt').reverse().toArray(),db.volumeTargets.toArray(),db.bodyweights.toArray(),db.trainingPreferences.get('training')
   ]);
   return {profile,equipment,exercises,bindings,injuries,programs,sessions,sets,settings,workoutStates,proposals,targets,bodyweights,preference};
  }catch(error){setLoadingError((error as Error).message);return undefined}
 });
 useEffect(()=>{document.documentElement.dataset.theme=data?.settings?.theme??'dark'},[data?.settings?.theme]);
 useEffect(()=>{
  const recover=()=>{void recoverSessions().catch(error=>setLoadingError(error.message))};
  recover();document.addEventListener('visibilitychange',recover);
  return ()=>document.removeEventListener('visibilitychange',recover);
 },[]);
 const reset=()=>{setDraft(undefined);setExcludedGear([]);setSplit(undefined);setShowGenerator(false);setError('');go('Home')};
 const active=data?.sessions.find(session=>session.status==='active');
 useEffect(()=>{if(active)setSelectedId(undefined)},[active?.id]);
 const profile=data?.profile;
 const program=data?.programs.find(item=>item.approvalState==='approved');
 const activeTemplate=program&&program.id===active?.programId?program.sessions.find(item=>item.id===active.templateId):undefined;
 const selectedGear=useMemo(()=>excludedGear.length?data?.equipment.filter(item=>!excludedGear.includes(item.id)).map(item=>item.id):undefined,[data?.equipment,excludedGear]);
 const showAdvice=(page==='Home'&&!!program&&!active)||(page==='Program'&&section==='Plan'&&!draft);
 const building=showGenerator&&page==='Program';
 const advice=useMemo(()=>profile&&data&&showAdvice?recommendSplit(profile,data,building?undefined:program,building?selectedGear:undefined):undefined,[profile,data,showAdvice,program,building,selectedGear]);
 const review=useMemo(()=>{
  if(!data||!profile||page!=='Program'||section!=='Plan')return;
  if(!draft&&advice)return advice.original??advice.review;
  const plan=draft??program;
  if(!plan)return;
  const exercises=[...data.exercises,...preview?.setups.map(item=>item.exercise)??[],floorCrunch];
  const bindings=[...data.bindings,...preview?.setups.map(item=>item.binding)??[]];
  return reviewRoutine(profile,plan,{...data,exercises},trainingHistory(profile,exercises,bindings,data.sessions,data.sets,data.workoutStates));
 },[data,profile,page,section,preview,draft,advice,program]);
 const preferred=selectedSplit??advice?.program.split??'Full Body';
 const split=profile&&preferred!=='Custom'&&splitDays[preferred].length<=sessionCount(profile)?preferred:'Full Body';
 const next=program&&nextTemplate(program,data?.sessions??[]);
 const pending=data?visibleProposals(data.proposals):[];
 const latest=data?.sessions.filter(item=>item.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt))[0];
 const latestState=data?.workoutStates.find(item=>item.id===latest?.id);
 const windowLabel=profile&&windowFor(profile)==='trailing-7d'?'Trailing 7 days':'Calendar week';
 const exerciseFor=(exerciseId:string)=>data?.exercises.find(exercise=>exercise.id===exerciseId)??preview?.setups.find(setup=>setup.exercise.id===exerciseId)?.exercise??(exerciseId===floorCrunch.id?floorCrunch:undefined);
 const schedule=profile?.cycleRest?cycleDays(profile.cycleRest)+'-day cycle':profile?.daysPerWeek+' days per week';
 const approve=async()=>{
  if(!draft||draft.sessions.some(template=>!template.exercises.length))return;
  setError('');
  try{
   if(program){await proposeGeneratedProgram(program,draft,preview?.setups,preview&&'evidence' in preview?preview:undefined);setDraft(undefined);setShowGenerator(false);go('Program','Changes');return}
   await db.transaction('rw',[db.programs,db.equipment,db.exercises,db.bindings],async()=>{
    const previous=await db.programs.orderBy('version').last();
    if(await db.programs.where('approvalState').equals('approved').count())throw Error('An approved program already exists. Reopen the program preview to propose changes.');
    await storeProgramExerciseReferences(draft,db);
    await storeGymSetups(draft,preview?.setups??[],db);
    await db.programs.add({...draft,approvalState:'approved',version:(previous?.version??0)+1});
   });
   setDraft(undefined);
   setShowGenerator(false);
   window.scrollTo(0,0);
  }catch(error){setError((error as Error).message)}
 };
 return <div className="shell">
  <a className="skip-link" href="#forge-main" onClick={event=>{event.preventDefault();document.getElementById('forge-main')?.focus()}}>Skip to content</a>
  <header className="top">
   <div className="brand"><span className="brand-mark" aria-hidden="true"><Flame size={19}/></span>FORGE</div>
   {profile&&<span className="local"><i/>On this device</span>}
  </header>
  <PwaStatus showInstall={!profile||(page==='Profile'&&section==='Settings')}/>
  <main id="forge-main" tabIndex={-1} className="stack page-content">
   {loadingError?<p className="notice" role="alert">Local storage could not open. {loadingError}</p>:!data?<p role="status">Opening your training log…</p>:!profile?<>
    <section className="intro" data-tone={areaTone[section??page]}><h1>Set up FORGE</h1><p className="muted">Add your training preferences and the equipment you use.</p></section>
    <ProfileForm onSave={()=>go('Home')}/>
    <DataPanel restoreOnly onReset={reset}/>
   </>:<>
    {page==='Home'&&<>
     <section className="intro" data-tone={areaTone[section??page]}>
      <p className="eyebrow">{new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date())}</p>
      <h1>Welcome, {profile.username}.</h1>
     </section>
     <section className="hero home-workout stack">
      {program&&next&&!active?<WorkoutPicker data={data} program={program} next={next} selectedId={selectedId} onChoose={setSelectedId} onStart={session=>{
       if(pending.length){go('Workout');return}
       void startWorkout(program,session).then(()=>go('Workout')).catch(error=>setError(error.message));
      }}/>:<>
       <div className="spread"><p className="eyebrow">{active?'In progress':'Next workout'}</p><span className="feature-icon" aria-hidden="true"><Dumbbell size={23}/></span></div>
       <div><h2>{activeTemplate&&program?sessionName(activeTemplate,program):active?'Continue your workout':'Build your first program'}</h2>
       <p className="muted">{active?'Your place and logged sets are saved.':'Choose a split and use the equipment at your gym.'}</p></div>
       {active?<button className="primary spread" onClick={()=>go('Workout')}>Resume workout<ArrowRight size={19}/></button>:
        <button className="primary spread" onClick={()=>go('Program')}>Choose a split<ArrowRight size={19}/></button>}
      </>}
      {error&&<p role="alert">{error}</p>}
      {program&&<button className="quiet spread" onClick={()=>go('Program')}>View program<ChevronRight size={17}/></button>}
     </section>
     {pending.length>0&&<section className="panel spread"><div><h2>Pending proposals</h2><p className="muted">{pending.length} {pending.length===1?'change':'changes'} to review</p></div><button onClick={()=>go('Program','Changes')}>Review changes</button></section>}
     {advice&&!advice.samePlan&&!pending.length&&<button className="panel spread split-link" onClick={()=>{setDraft(undefined);setShowGenerator(false);go('Program','Plan')}}>
      <span><small className="block">{advice.program.split===program?.split?'Routine refinements':'Recommended split'}</small>{advice.program.split}</span><ChevronRight size={18}/>
     </button>}
     <div className="columns home-stats">
      <button className="stat-link" onClick={()=>go('Progress')}><span>Bodyweight</span><strong>{profile.weightKg} <small>kg</small></strong><ChevronRight size={16}/></button>
      <button className="stat-link" onClick={()=>go('Profile')}><span>Training schedule</span><strong>{profile.cycleRest?cycleDays(profile.cycleRest):profile.daysPerWeek} <small>{profile.cycleRest?'days / cycle':'days / week'}</small></strong><ChevronRight size={16}/></button>
     </div>
     {latest&&<section className="panel stack"><div className="spread"><h2>Latest session</h2><small>{new Date(latest.startedAt).toLocaleDateString()}</small></div>{latestState?.observation&&<p>{latestState.observation} · effort {latestState.effort}</p>}</section>}
     <BackupReminder lastBackupAt={data.settings?.lastBackupAt} onOpen={()=>go('Profile','Data')}/>
    </>}
    {page==='Program'&&<>
     <section className="intro" data-tone={areaTone[section??page]}><h1>Program</h1></section>
     <SectionNav label="Program sections" items={sections.Program} current={section} onChange={item=>go('Program',item)}/>
     {section==='Gym equipment'&&<Inventory exercises={data.exercises} bindings={data.bindings} equipment={data.equipment}/>}
     {section==='Changes'&&<>
      <Proposals {...data} audit onProgramUpdated={()=>go('Program','Plan')}/>
      <RecentChanges states={data.workoutStates}/>
      {data.programs.length>0&&<section className="panel stack"><h2>Version history</h2>{data.programs.map(version=><details data-tone={toneAt(version.version-1)} key={version.id} className="list-item"><summary>Version {version.version} · {version.split}<small>{new Date(version.createdAt).toLocaleDateString()} · {version.approvalState}</small></summary><p>{version.notes.split(' · ').at(-1)}</p></details>)}</section>}
     </>}
    {section==='Plan'&&<>
      {advice&&<section className="hero stack split-advice">
       <p className="eyebrow">{advice.samePlan?'Your split fits':advice.program.split===program?.split&&!building?'Refine your split':'Recommended split'}</p>
       <h2>{advice.program.split}</h2>
       <p>{advice.reason}</p>
       <details data-tone="cyan"><summary>Why this split?</summary>
        <p className="muted">FORGE checks your current routine first. It compares coverage, recovery, duration and direct work for your priorities. Repeated gaps need two fully logged periods. Arrows show current and suggested training days.</p>
        {advice.evidence.map((entry,index)=><p className="line" key={index}>{entry}</p>)}
       </details>
       {advice.changes.length>0&&<p>{advice.changes[0].text}</p>}
       {program&&!showGenerator&&!advice.samePlan&&<button className="primary spread" onClick={()=>{setSplit(undefined);setDraft(advice);window.scrollTo(0,0)}}>Preview recommendation<ArrowRight size={17}/></button>}
      </section>}
      {!advice&&!draft&&<p className="muted">Add gym equipment or check your restrictions to get a split recommendation.</p>}
      {(!program||showGenerator)&&!draft&&<section className="panel stack">
       <div className="spread"><h2>{program?'Build a new plan':'Build your plan'}</h2>{program&&<button className="quiet" onClick={()=>setShowGenerator(false)}>Back to plan</button>}</div>
       <label>Training split<ColorSelect value={split} optionTones={Object.fromEntries(splits.map(value=>[value,toneAt(splitDays[value].length-1)]))} onChange={event=>{setSplit(event.target.value as typeof split);setDraft(undefined)}}>
        {[1,2,3,4,5,6].map(count=><optgroup key={count} label={count===1?'Any schedule':count+'+ workouts per '+(profile.cycleRest?'cycle':'week')} disabled={count>sessionCount(profile)}>
         {splits.filter(value=>splitDays[value].length===count).map(value=><option key={value} value={value}>{value==='PPL'?'Push / Pull / Legs (PPL)':value}</option>)}
        </optgroup>)}
       </ColorSelect></label>
       <p className="muted">{splitDays[split].map(day=>day.name).join(' → ')}</p>
       <button className="quiet spread" onClick={()=>go('Profile','Training')}>{schedule}<ChevronRight size={17}/></button>
       <details data-tone="amber" className="list-item"><summary>Machines for this plan<small>{data.equipment.filter(item=>!excludedGear.includes(item.id)).length} selected</small></summary>
        {addingMachine?<><button onClick={()=>setAddingMachine(false)}>Back to machines</button><EquipmentForm onSave={()=>setAddingMachine(false)}/></>:
         <MachinePicker data={data} onAdd={()=>setAddingMachine(true)} excluded={excludedGear} onToggle={(id,checked)=>{
          setExcludedGear(current=>checked?current.filter(key=>key!==id):[...current,id]);
         }}/>}
       </details>
       <button className="primary spread" onClick={()=>{setError('');setDraft(advice?.program.split===split?advice:previewGymPlan(profile,split,data,selectedGear));window.scrollTo(0,0)}}>Preview plan<ArrowRight size={17}/></button>
      </section>}
      {(draft||program&&!showGenerator)&&<section className="panel stack">
       <div className="spread"><h2>{(draft??program)!.split}</h2><span className="pill">{draft?'Preview':'Version '+program?.version}</span></div>
       {preview&&'reason' in preview&&<p>{preview.reason}</p>}
       {draft?<p className="muted">{draft.notes.split(' · ').at(-1)}</p>:<p className="muted">{program?.sessions.length} sessions · {windowLabel}</p>}
       {preview&&preview.setups.length>0&&<p className="muted">Matched {preview.setups.length} new exercise setups to your gym equipment.</p>}
       {(draft??program)!.sessions.map((template,index)=><details data-tone={toneAt(index)} className="list-item" key={template.id}>
        <summary>{sessionName(template,(draft??program)!)}<small>{template.exercises.length} exercises · ~{review?.minutes[index]} min{template.restAfter?' · '+template.restAfter+' rest days after':''}{template.manualOrder?' · Your order':''}</small></summary>
        {template.exercises.length?template.exercises.map((item,position)=>{
         const exercise=exerciseFor(item.exerciseId);
         const binding=data.bindings.find(binding=>binding.id===item.bindingId)??preview?.setups.find(setup=>setup.binding.id===item.bindingId)?.binding;
         const slot=template.id+':'+position;
         const update=(items:typeof template.exercises,manualOrder=template.manualOrder)=>{
          if(!draft||!preview)return;
          const sessions=draft.sessions.map(session=>session.id===template.id?{...session,manualOrder,exercises:items.map((entry,order)=>({...entry,order}))}:session);
          const used=new Set(sessions.flatMap(session=>session.exercises.map(entry=>entry.bindingId)));
          setDraft({...preview,program:{...draft,sessions},setups:preview.setups.filter(setup=>used.has(setup.binding.id))});
          setChoosing('');
         };
         const move=(index:number)=>{
          const ordered=[...template.exercises];
          [ordered[position],ordered[index]]=[ordered[index],ordered[position]];
          update(ordered,true);
         };
         return <div className="line" key={position}>
          <strong>{position+1}. <span>{exercise?.name??item.exerciseId}</span></strong>
          <small className="block">{exercise?.primaryMuscles.map(muscleLabel).join(', ')} · {binding?.bindingName??'Bodyweight floor space'}</small>
          <p>{item.sets} × {item.repRange.join('–')} {workUnit(exercise)} · {item.restSec}s rest</p>
          <small>{review?.reasons.get(review.key(template,position))}</small>
          {draft&&exercise&&<div className="chips">
           <button onClick={()=>setChoosing(choosing===slot?'':slot)}>{choosing===slot?'Close':'Change machine'}</button>
           <button disabled={!position} onClick={()=>move(position-1)}>Move up</button>
           <button disabled={position===template.exercises.length-1} onClick={()=>move(position+1)}>Move down</button>
          </div>}
          {draft&&exercise&&choosing===slot&&<BindingForm {...data} exercise={exercise} existing={binding} chooseFirst onSave={(saved,next)=>{
           update(template.exercises.map((entry,i)=>i===position?{...entry,exerciseId:next.id,bindingId:saved.id}:entry));
          }}/>}
         </div>;
        }):<p className="muted">No eligible exercise fits this session and time limit.</p>}
       </details>)}
       {review&&<RoutinePanel review={review} program={(draft??program)!} changes={preview&&'changes' in preview?preview.changes:undefined} original={preview&&'original' in preview?preview.original:undefined}/>}
       {!draft&&<RecoveryCheck key={profile.id} profile={profile}/>}
       {error&&<p className="notice" role="alert">{error}</p>}
       {draft?.sessions.some(template=>!template.exercises.length)&&<p className="muted">This split has a session without matching equipment. Select more equipment or another split.</p>}
       {draft?<div className="action-row"><button className="quiet" onClick={()=>setDraft(undefined)}>Change options</button><button className="primary" disabled={draft.sessions.some(template=>!template.exercises.length)} onClick={approve}>{program?'Create proposal':'Approve program'}</button></div>:
        <button className="spread" onClick={()=>{setSplit(undefined);setShowGenerator(true);window.scrollTo(0,0)}}><span className="inline-label"><SlidersHorizontal size={17}/>Build a new plan</span><ChevronRight size={17}/></button>}
      </section>}
      {program&&!draft&&!showGenerator&&<CustomProgram key={program.id} program={program} {...data} onProposed={()=>go('Program','Changes')}/>}
     </>}
    </>}
    {page==='Workout'&&<Workout data={data} program={program} next={next} selectedId={selectedId} onChoose={setSelectedId} onProgram={()=>go('Program')}/>}
    {page==='Progress'&&<>
     <section className="intro" data-tone={areaTone[section??page]}><h1>Progress</h1></section>
     <SectionNav label="Progress sections" items={sections.Progress} current={section} onChange={item=>go('Progress',item)}/>
     <Progress data={data} program={program} profile={profile} view={section==='Photos'?'Photos':section==='Muscles'?'Muscles':'Overview'} includeFailure={data.preference?.includeFailure??false} onFailure={includeFailure=>void db.trainingPreferences.put({id:'training',includeFailure}).catch(error=>setError(error.message))}/>
    </>}
    {page==='Profile'&&<>
     <section className="intro" data-tone={areaTone[section??page]}><h1>Profile</h1></section>
     <SectionNav label="Profile sections" items={sections.Profile} current={section} onChange={item=>go('Profile',item)}/>
     {section==='Training'&&<>
      <ProfileForm profile={profile} bindings={data.bindings} onSave={()=>{setDraft(undefined);setShowGenerator(false);setSplit(undefined);go('Home')}}/>
      <details data-tone="coral" className="panel"><summary>Training restrictions and engine details</summary><div className="stack disclosure-body"><EngineKnowledge {...data} profile={profile}/></div></details>
     </>}
     {section==='Data'&&<DataPanel lastBackupAt={data.settings?.lastBackupAt} onReset={reset}/>}
     {section==='Settings'&&data.settings&&<section className="panel stack"><h2>Appearance and timer</h2><label>Theme<ColorSelect value={data.settings.theme} onChange={event=>db.settings.update('settings',{theme:event.target.value as 'dark'|'light'|'system'}).catch(error=>setError(error.message))}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></ColorSelect></label><label className="check"><input type="checkbox" checked={data.settings.haptics} onChange={event=>void db.settings.update('settings',{haptics:event.target.checked}).catch(error=>setError(error.message))}/>Rest timer haptics</label><label className="check"><input type="checkbox" checked={data.settings.sound} onChange={event=>void db.settings.update('settings',{sound:event.target.checked}).catch(error=>setError(error.message))}/>Rest timer sound</label>{error&&<p role="alert">{error}</p>}</section>}
    </>}
   </>}
  </main>
  {profile&&<nav aria-label="Main navigation" className="bottom">{navigation.map(({page:destination,icon:Icon})=><button data-tone={areaTone[destination]} key={destination} aria-current={page===destination?'page':undefined} onClick={()=>go(destination)}><span className="nav-icon"><Icon size={21}/></span>{destination}</button>)}</nav>}
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
