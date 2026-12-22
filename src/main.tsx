import {createRoot} from 'react-dom/client';
import {useEffect,useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {ArrowRight,CalendarDays,ChartNoAxesCombined,Dumbbell,Flame,House,UserRound} from 'lucide-react';
import {db} from './db';
import {workUnit} from './catalog';
import {floorCrunch,storeProgramExerciseReferences} from './floor-crunch';
import {nextTemplate,splits,weekdayNames} from './engine';
import {previewGymPlan,storeGymSetups,type GymPlanPreview} from './gym-planning';
import {Inventory} from './inventory';
import {ProfileForm} from './profile';
import {PwaStatus} from './pwa';
import {Workout} from './workout';
import {recoverSessions,startWorkout} from './training';
import {investigateVolume,queueProposal,volumeRows,visibleProposals} from './adaptation';
import {CustomProgram,Proposals,RecentChanges,VolumeTable,proposeGeneratedProgram} from './proposals';
import {windowFor,type Program,type SessionTemplate} from './model';
import {Progress} from './progress';
import {EngineKnowledge} from './engine-knowledge';
import {BackupReminder,DataPanel} from './data-panel';
import './styles.css';

type Page='Home'|'Program'|'Workout'|'Progress'|'Profile';
const navigation=[{page:'Home',icon:House},{page:'Program',icon:CalendarDays},{page:'Workout',icon:Dumbbell},{page:'Progress',icon:ChartNoAxesCombined},{page:'Profile',icon:UserRound}] as const;

function App(){
 const [page,setPage]=useState<Page>('Home');
 const [split,setSplit]=useState<typeof splits[number]>('Full Body');
 const [preview,setDraft]=useState<GymPlanPreview>();
 const [excludedGear,setExcludedGear]=useState<string[]>([]);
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
 const go=(next:Page)=>{setPage(next);window.scrollTo(0,0)};
 useEffect(()=>{
  const recover=()=>{void recoverSessions().catch(error=>setLoadingError(error.message))};
  recover();document.addEventListener('visibilitychange',recover);
  return ()=>document.removeEventListener('visibilitychange',recover);
 },[]);
 const reset=()=>{setDraft(undefined);setError('');go('Home')};
 const active=data?.sessions.find(session=>session.status==='active');
 const profile=data?.profile;
 const program=data?.programs.find(item=>item.approvalState==='approved');
 const next=program&&nextTemplate(program,data?.sessions??[]);
 const pending=data?visibleProposals(data.proposals):[];
 const latest=data?.sessions.filter(item=>item.status==='completed').sort((a,b)=>b.startedAt.localeCompare(a.startedAt))[0];
 const latestState=data?.workoutStates.find(item=>item.id===latest?.id);
 const volume=data&&profile?volumeRows(profile,program,data.exercises,data.sets,data.sessions,data.targets,data.workoutStates,new Date(),data.preference?.includeFailure):[];
 useEffect(()=>{
  if(!data||!profile||!program||!latest?.id)return;
  const candidates=investigateVolume(profile,program,data.exercises,data.bindings,data.sets,data.sessions,data.workoutStates,data.targets,data.injuries);
  void Promise.all(candidates.map(candidate=>queueProposal(candidate))).catch(error=>setError(error.message));
 },[profile?.updatedAt,program?.id,latest?.id,latestState?.observation]);
 const windowLabel=profile&&windowFor(profile)==='trailing-7d'?'Trailing 7 days':'Calendar week';
 const exerciseFor=(exerciseId:string)=>data?.exercises.find(exercise=>exercise.id===exerciseId)??preview?.setups.find(setup=>setup.exercise.id===exerciseId)?.exercise??(exerciseId===floorCrunch.id?floorCrunch:undefined);
 const nameFor=(exerciseId:string)=>exerciseFor(exerciseId)?.name??exerciseId;
 const templateName=(template:SessionTemplate)=>template.weekday===undefined?'Rotation '+((template.rotationSlot??0)+1):weekdayNames[template.weekday];
 const approve=async()=>{
  if(!draft||draft.sessions.some(template=>!template.exercises.length))return;
  setError('');
  try{
   if(program){await proposeGeneratedProgram(program,draft,preview?.setups);setDraft(undefined);return}
   await db.transaction('rw',[db.programs,db.equipment,db.exercises,db.bindings],async()=>{
    const previous=await db.programs.orderBy('version').last();
    if(await db.programs.where('approvalState').equals('approved').count())throw Error('An approved program already exists. Reopen the program preview to propose changes.');
    await storeProgramExerciseReferences(draft,db);
    await storeGymSetups(draft,preview?.setups??[],db);
    await db.programs.add({...draft,approvalState:'approved',version:(previous?.version??0)+1});
   });
   setDraft(undefined);
  }catch(error){setError((error as Error).message)}
 };
 return <div className="shell">
  <header className="top"><div className="brand"><span className="brand-mark"><Flame size={19} fill="currentColor"/></span> FORGE</div>{profile&&<span className="local"><i/> On this device</span>}</header>
  <PwaStatus/>
  <main className="stack">
   {loadingError?<p className="notice" role="alert">Local storage could not open. {loadingError}</p>:!data?<p role="status">Opening your training log…</p>:!profile?<>
    <section className="intro"><p className="kicker">LOCAL TRAINING LOG</p><h1>Build your<br/>training plan.</h1><p className="muted">Set your goals and schedule to generate a program from the equipment you use.</p></section>
    <ProfileForm onSave={()=>go('Home')}/>
    <DataPanel restoreOnly onReset={reset}/>
   </>:<>
    {page==='Home'&&<>
     <section className="intro"><p className="kicker">{new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date())}</p><h1>Training<br/>overview.</h1><p className="muted">Welcome, {profile.username}.</p></section>
     <section className="hero stack">
      <div className="spread"><p className="kicker">NEXT WORKOUT</p><CalendarDays size={20}/></div>
      <h2>{next?program?.split:'Build your first program'}</h2>
      <p>{next?templateName(next)+' · '+next.exercises.length+' exercises':'Preview a split based on your schedule and available equipment.'}</p>
      {next&&<ul>{next.exercises.map(item=><li key={item.exerciseId}>{nameFor(item.exerciseId)} · {item.sets} sets</li>)}</ul>}
      {active?<button className="primary" onClick={()=>go('Workout')}>Resume workout</button>:program&&next&&<button className="primary" onClick={()=>{if(pending.length){go('Workout');return}void startWorkout(program,next).then(()=>go('Workout')).catch(error=>setError(error.message))}}>Start workout</button>}
      {error&&<p role="alert">{error}</p>}
      <button className={program?'spread':'primary spread'} onClick={()=>go('Program')}>{program?'View program':'Choose a split'}<ArrowRight size={17}/></button>
     </section>
     <Proposals {...data}/>
     {latest&&<section className="panel stack"><h2>Latest session</h2><p>{new Date(latest.startedAt).toLocaleDateString()}</p>{latestState?.observation&&<p>{latestState.observation} · effort {latestState.effort}</p>}</section>}
     <VolumeTable rows={volume} compact/>
     <BackupReminder lastBackupAt={data.settings?.lastBackupAt} onOpen={()=>{go('Profile');requestAnimationFrame(()=>document.getElementById('data-management')?.scrollIntoView())}}/>
     <div className="columns"><section className="panel"><p className="kicker">BODYWEIGHT</p><strong className="metric">{profile.weightKg} <small>kg</small></strong></section><section className="panel"><p className="kicker">SCHEDULE</p><strong className="metric">{profile.daysPerWeek} <small>days</small></strong><p className="muted">{windowLabel}</p></section></div>
    </>}
    {page==='Program'&&<>
     <section className="intro"><p className="kicker">{windowLabel}</p><h1>Program.</h1></section>
     <section className="panel stack">
      <h2>{program?'Generate a new version':'Generate a program'}</h2>
      <label>Training split<select value={split} onChange={event=>{setSplit(event.target.value as typeof split);setDraft(undefined)}}>{splits.map(value=><option key={value}>{value}</option>)}</select></label>
      <details className="stack"><summary>Gym equipment · {data.equipment.filter(item=>!excludedGear.includes(item.id)).length} selected</summary>
       {data.equipment.map(item=><label className="check" key={item.id}><input type="checkbox" checked={!excludedGear.includes(item.id)} onChange={event=>{
        const checked=event.target.checked;
        setExcludedGear(current=>checked?current.filter(key=>key!==item.id):[...current,item.id]);setDraft(undefined);
       }}/>{item.name}</label>)}
       <p className="muted">Add equipment in Inventory. FORGE will match exercises to your selected equipment when you preview a plan.</p>
      </details>
      <button onClick={()=>setDraft(previewGymPlan(profile,split,data,excludedGear.length?data.equipment.filter(item=>!excludedGear.includes(item.id)).map(item=>item.id):undefined))}>Preview plan</button>
     </section>
     {(draft||program)&&<section className="panel stack">
      <div className="spread"><h2>{(draft??program)!.split}</h2><span className="pill">{draft?'Preview':'Version '+program?.version}</span></div>
      <p className="muted">{(draft??program)!.notes.split(' · ').at(-1)}</p>
      {preview&&preview.setups.length>0&&<p className="muted">Matched {preview.setups.length} new exercise setups to your gym equipment.</p>}
      {(draft??program)!.sessions.map(template=><details className="list-item" key={template.id}><summary>{templateName(template)}<small>{template.exercises.length} exercises</small></summary>{template.exercises.length?template.exercises.map(item=><div className="spread line" key={item.exerciseId}><span><span>{nameFor(item.exerciseId)}</span><small className="block">{(data.bindings.find(binding=>binding.id===item.bindingId)??preview?.setups.find(setup=>setup.binding.id===item.bindingId)?.binding)?.bindingName}</small></span><small>{item.sets} × {item.repRange.join('–')} {workUnit(exerciseFor(item.exerciseId))}</small></div>):<p className="muted">No eligible exercise bindings for this session.</p>}</details>)}
      {error&&<p className="notice" role="alert">{error}</p>}
      {draft?.sessions.some(template=>!template.exercises.length)&&<p className="muted">This split has a session without matching equipment. Select more equipment or preview another split.</p>}
      {draft&&<button className="primary" disabled={draft.sessions.some(template=>!template.exercises.length)} onClick={approve}>{program?'Create proposal':'Approve program'}</button>}
     </section>}
     {program&&<CustomProgram key={program.id} program={program} {...data}/>}
     <Proposals {...data} audit/>
     <RecentChanges states={data.workoutStates}/>
     <Inventory exercises={data.exercises} bindings={data.bindings} equipment={data.equipment}/>
     {data.programs.length>0&&<section className="panel stack"><h2>Version history</h2>{data.programs.map(version=><details key={version.id} className="list-item"><summary>Version {version.version} · {version.split}<small>{new Date(version.createdAt).toLocaleDateString()} · {version.approvalState}</small></summary><p>{version.notes.split(' · ').at(-1)}</p></details>)}</section>}
    </>}
    {page==='Workout'&&<Workout data={data} program={program} next={next} onProgram={()=>go('Program')}/>}
    {page==='Progress'&&<Progress data={data} program={program} profile={profile} includeFailure={data.preference?.includeFailure??false} onFailure={includeFailure=>void db.trainingPreferences.put({id:'training',includeFailure}).catch(error=>setError(error.message))}/>}
    {page==='Profile'&&<>
     <section className="intro"><h1>Profile.</h1></section><ProfileForm profile={profile} onSave={()=>go('Home')}/>
     <DataPanel lastBackupAt={data.settings?.lastBackupAt} onReset={reset}/>
     <EngineKnowledge {...data} profile={profile}/>
     {data.settings&&<section className="panel stack"><h2>Appearance</h2><label>Theme<select value={data.settings.theme} onChange={event=>db.settings.update('settings',{theme:event.target.value as 'dark'|'light'|'system'}).catch(error=>setError(error.message))}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></label><label className="check"><input type="checkbox" checked={data.settings.haptics} onChange={event=>void db.settings.update('settings',{haptics:event.target.checked}).catch(error=>setError(error.message))}/>Rest timer haptics</label><label className="check"><input type="checkbox" checked={data.settings.sound} onChange={event=>void db.settings.update('settings',{sound:event.target.checked}).catch(error=>setError(error.message))}/>Rest timer sound</label>{error&&<p role="alert">{error}</p>}</section>}
    </>}
   </>}
  </main>
  {profile&&<nav aria-label="Main navigation" className="bottom">{navigation.map(({page:destination,icon:Icon})=><button key={destination} aria-current={page===destination?'page':undefined} onClick={()=>go(destination)}><Icon size={21}/>{destination}</button>)}</nav>}
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
