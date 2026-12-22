import {useState} from 'react';
import {backupDiff,backupDue,deleteData,exportBackup,exportCsv,parseBackup,replaceBackup,type Backup} from './backup';
import {db} from './db';

function download(name:string,content:string,type:string){
 const url=URL.createObjectURL(new Blob([content],{type}));
 const link=document.createElement('a');
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),60_000);
}
const stamp=()=>new Date().toISOString().slice(0,10);
const dateText=(date?:string)=>date?new Date(date).toLocaleDateString():'Never';
const tableLabels:Record<string,string>={profiles:'Profiles',injuries:'Restrictions',equipment:'Equipment',exercises:'Exercises',bindings:'Machine bindings',historicalNotes:'Historical notes',programs:'Program versions',sessions:'Workouts',sets:'Sets',volumeTargets:'Volume targets',proposals:'Proposals',photos:'Progress photos',settings:'Settings',workoutStates:'Workout recovery data',bodyweights:'Bodyweight entries',trainingPreferences:'Training preferences'};

export function BackupReminder({lastBackupAt,onOpen}:{lastBackupAt?:string;onOpen:()=>void}){
 return <section className="panel stack">
  <div className="spread"><div><h2>{backupDue(lastBackupAt)?'Backup due':'Backup'}</h2><p className="muted">Last export · {dateText(lastBackupAt)}</p></div><button onClick={onOpen}>Manage data</button></div>
 </section>;
}
export function DataPanel({lastBackupAt,restoreOnly=false,onReset}:{lastBackupAt?:string;restoreOnly?:boolean;onReset:()=>void}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [imported,setImported]=useState<{value:Backup;diff:ReturnType<typeof backupDiff>}>();
 const [confirmDelete,setConfirmDelete]=useState(false);
 const [picker,setPicker]=useState(0);
 const run=async(action:()=>Promise<void>)=>{
  if(busy)return;
  setBusy(true);setError('');setNotice('');
  try{await action()}catch(error){setError((error as Error).message)}finally{setBusy(false)}
 };
 return <section className="panel stack" id="data-management">
  <h2>{restoreOnly?'Restore a backup':'Data management'}</h2>
  {!restoreOnly&&<>
   <p className="muted">Last export · {dateText(lastBackupAt)}{backupDue(lastBackupAt)?' · Backup due':''}</p>
   <div className="chips">
    <button className="primary" disabled={busy} onClick={()=>run(async()=>{
     const backup=await exportBackup();
     download('FORGE-'+stamp()+'.json',JSON.stringify(backup),'application/json');
     await db.settings.update('settings',{lastBackupAt:backup.exportedAt});
     setNotice('Backup download started.');
    })}>Export JSON backup</button>
    <button disabled={busy} onClick={()=>run(async()=>download('FORGE-sets-'+stamp()+'.csv',await exportCsv(),'text/csv;charset=utf-8'))}>Export sets CSV</button>
   </div>
  </>}
  <label>Choose a FORGE JSON file<input key={picker} type="file" accept=".json,application/json" disabled={busy} onChange={event=>{
   const file=event.target.files?.[0];setImported(undefined);
   if(file)void run(async()=>{
    const content=await file.text(),value=parseBackup(content);
    const before=await exportBackup(db,undefined,false);
    setImported({value,diff:backupDiff(before,JSON.parse(content) as Backup)});
   });
  }}/></label>
  {imported&&<div className="inner stack">
   <h2>Restore preview</h2>
   <p>Backup from {new Date(imported.value.exportedAt).toLocaleString()}. Restore replaces the current app data with this file.</p>
   <div className="volume-grid"><span>Data</span><span>Add</span><span>Update</span><span>Remove</span>
    {imported.diff.filter(row=>row.before>0||row.after>0).map(row=><div className="volume-row" key={row.name}><span>{tableLabels[row.name]}</span><span>{row.added}</span><span>{row.changed}</span><span>{row.removed}</span></div>)}
   </div>
   <div className="chips"><button disabled={busy} onClick={()=>{setImported(undefined);setPicker(value=>value+1)}}>Cancel restore</button><button className="primary" disabled={busy} onClick={()=>run(async()=>{await replaceBackup(imported.value);setImported(undefined);setPicker(value=>value+1);onReset()})}>Confirm restore</button></div>
  </div>}
  {!restoreOnly&&<>
   <button disabled={busy} onClick={()=>setConfirmDelete(!confirmDelete)}>{confirmDelete?'Cancel deletion':'Delete all local data'}</button>
   {confirmDelete&&<div className="notice stack"><p>This removes your profile, workouts, inventory, photos, and settings from FORGE on this device.</p><button disabled={busy} onClick={()=>run(async()=>{await deleteData();setConfirmDelete(false);onReset()})}>Confirm deletion of all data</button></div>}
  </>}
  {notice&&<p role="status">{notice}</p>}{error&&<p className="notice" role="alert">{error}</p>}
 </section>;
}
