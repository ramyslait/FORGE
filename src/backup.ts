import {db,validateProfile} from './db';
import {muscles,now,type Profile} from './model';
import type {InventorySeed} from './seed';
import {splits} from './splits';

export const tables=['profiles','injuries','equipment','exercises','bindings','historicalNotes','programs','sessions','sets','volumeTargets','proposals','photos','settings','workoutStates','bodyweights','trainingPreferences'] as const;
type TableName=typeof tables[number];
type Row={id:string;[key:string]:unknown};
type Rows=Record<TableName,Row[]>;
export type Backup={format:'FORGE';version:1;exportedAt:string;data:Rows};
export const backupDue=(lastBackupAt?:string,time=Date.now())=>!lastBackupAt||time-Date.parse(lastBackupAt)>=14*86_400_000;

export async function snapshot(store=db):Promise<Rows>{
 return store.transaction('r',tables.map(name=>store.table(name)),async()=>{
  const rows=await Promise.all(tables.map(async name=>[name,await store.table<Row>(name).toArray()] as const));
  return Object.fromEntries(rows) as Rows;
 });
}
function base64(bytes:Uint8Array){
 let str='';
 for(let start=0;start<bytes.length;start+=0x4000)str+=String.fromCharCode(...bytes.subarray(start,start+0x4000));
 return btoa(str);
}
const blobFields={photos:'blob',equipment:'photoBlob'} as Partial<Record<TableName,string>>;
export async function exportBackup(store=db,exportedAt=now(),recordExport=true):Promise<Backup>{
 const data=await snapshot(store);
 if(recordExport)data.settings=data.settings.map(row=>({...row,lastBackupAt:exportedAt}));
 for(const name of tables){
  const field=blobFields[name];if(!field)continue;
  data[name]=await Promise.all(data[name].map(async row=>{
   const blob=row[field];
   return blob instanceof Blob?{...row,[field]:{type:blob.type,base64:base64(new Uint8Array(await blob.arrayBuffer()))}}:row;
  }));
 }
 return {format:'FORGE',version:1,exportedAt,data};
}
const object=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const string=(value:unknown)=>typeof value==='string';
const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value);
const boolean=(value:unknown)=>typeof value==='boolean';
const date=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const nonnegative=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const positive=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>0;
const list=(value:unknown)=>Array.isArray(value)&&value.every(string);
const oneOf=(...options:string[])=>(value:unknown)=>typeof value==='string'&&options.includes(value);
const muscle=oneOf(...muscles);
const window=oneOf('calendar-week','trailing-7d');
const difficulty=oneOf('beginner','intermediate','advanced');
const unit=oneOf('kg','lb');
const recordingMode=oneOf('total','per-side');
const recordFields:Record<TableName,Record<string,(value:unknown)=>boolean>>={
 profiles:{username:string,birthday:date,heightCm:positive,weightKg:positive,goal:oneOf('cut','bulk','maintain'),experience:difficulty,availabilityMode:oneOf('fixed','mixed','variable'),daysPerWeek:positive,musclePriorities:object,createdAt:date,updatedAt:date},
 injuries:{area:string,muscleOrJoint:string,date,status:oneOf('historical','current','medical-restriction'),discomfortMovements:list,avoidExercises:list,notes:string},
 equipment:{name:string,category:string,primaryMuscle:muscle,secondaryMuscles:value=>Array.isArray(value)&&value.every(muscle),movementPattern:string,resistanceMechanism:string,weightIncrement:nonnegative,unit,recordingMode,configuration:oneOf('unilateral','bilateral'),notes:string,isBuiltin:boolean},
 exercises:{name:string,primaryMuscles:value=>Array.isArray(value)&&value.every(muscle),secondaryMuscles:value=>Array.isArray(value)&&value.every(item=>object(item)&&muscle(item.muscle)&&nonnegative(item.coefficient)&&Number(item.coefficient)<=1),movementPattern:string,equipmentType:string,instructions:string,suggestedRepRange:value=>Array.isArray(value)&&value.length===2&&value.every(positive)&&value[0]<=value[1],suggestedRestSec:nonnegative,limitations:list,difficulty,isBuiltin:boolean},
 bindings:{exerciseId:string,equipmentId:string,bindingName:string,configurationConfirmed:boolean,unit,recordingMode,weightIncrement:nonnegative,notes:string},
 historicalNotes:{exerciseId:string,unit,min:nonnegative,max:nonnegative,source:oneOf('imported','manual'),confidence:oneOf('range-only','exact')},
 programs:{version:positive,split:oneOf(...splits,'Custom'),sessions:Array.isArray,approvalState:oneOf('draft','approved','archived'),createdAt:date,notes:string},
 sessions:{programId:string,startedAt:date,status:oneOf('active','completed','abandoned'),notes:string},
 sets:{sessionId:string,exerciseId:string,bindingId:string,weightMagnitude:nonnegative,unit,recordingMode,reps:nonnegative,rir:nonnegative,setType:oneOf('working','warmup','drop','failure'),completed:boolean,notes:string,timestamp:date},
 volumeTargets:{muscle,window,targetSets:nonnegative,computedFrom:string,createdAt:date},
 proposals:{type:string,diff:object,reason:string,evidence:list,state:oneOf('pending','accepted','rejected','modified'),createdAt:date},
 photos:{date,category:oneOf('front','side','back'),width:positive,height:positive,notes:string},
 settings:{theme:oneOf('dark','light','system'),units:unit,haptics:boolean,sound:boolean},
 workoutStates:{plan:Array.isArray,index:nonnegative,warmupDone:boolean,changes:value=>Array.isArray(value)&&value.every(change=>object(change)&&date(change.at)&&string(change.code)&&string(change.reason))},
 bodyweights:{date,weightKg:positive},
 trainingPreferences:{includeFailure:boolean}
};
function validateRows(data:Rows){
 const indexes=Object.fromEntries(tables.map(name=>[name,new Map(data[name].map(row=>[row.id,row]))])) as Record<TableName,Map<string,Row>>;
 const ref=(name:TableName,key:unknown)=>typeof key==='string'?indexes[name].get(key):undefined;
 if(data.profiles.length>1||data.settings.length>1||data.programs.filter(row=>row.approvalState==='approved').length>1||data.sessions.filter(row=>row.status==='active').length>1)throw Error('Backup contains multiple active records.');
 for(const profile of data.profiles){
  const priorities=profile.musclePriorities as Record<string,unknown>;
  if(muscles.some(region=>!oneOf('low','normal','high')(priorities[region])))throw Error('Backup contains invalid muscle priorities.');
  validateProfile(profile as unknown as Profile);
 }
 for(const exercise of data.exercises)if(exercise.measure!==undefined&&exercise.measure!=='seconds')throw Error('Backup contains an invalid exercise measurement.');
 for(const row of data.bindings){
  if(!ref('exercises',row.exerciseId)||((row.equipmentId||row.configurationConfirmed)&&!ref('equipment',row.equipmentId)))throw Error('Backup has a machine binding with a missing exercise or equipment.');
 }
 for(const row of data.historicalNotes){
  if(!ref('exercises',row.exerciseId)||row.bindingId&&ref('bindings',row.bindingId)?.exerciseId!==row.exerciseId||Number(row.min)>Number(row.max))throw Error('Backup has an invalid historical weight note.');
 }
 function validPlan(items:unknown){
  return Array.isArray(items)&&items.every(item=>object(item)&&ref('exercises',item.exerciseId)&&
   (item.bindingId===undefined||ref('bindings',item.bindingId)?.exerciseId===item.exerciseId)&&
   positive(item.sets)&&Number.isInteger(item.sets)&&Array.isArray(item.repRange)&&item.repRange.length===2&&item.repRange.every(positive)&&item.repRange[0]<=item.repRange[1]&&nonnegative(item.restSec)&&nonnegative(item.order));
 }
 function validProgram(program:unknown){
  return object(program)&&oneOf(...splits,'Custom')(program.split)&&Array.isArray(program.sessions)&&program.sessions.every(template=>object(template)&&typeof template.id==='string'&&validPlan(template.exercises)&&
   (template.focus===undefined||string(template.focus))&&
   (template.manualOrder===undefined||boolean(template.manualOrder))&&
   (template.restAfter===undefined||Number.isInteger(template.restAfter)&&Number(template.restAfter)>=0&&Number(template.restAfter)<=14)&&
   (template.weekday===undefined||Number.isInteger(template.weekday)&&Number(template.weekday)>=0&&Number(template.weekday)<=6)&&
   (template.rotationSlot===undefined||Number.isInteger(template.rotationSlot)&&Number(template.rotationSlot)>=0));
 }
 for(const program of data.programs)if(!validProgram(program))throw Error('Backup has an invalid session template.');
 for(const row of data.sessions){
  const program=ref('programs',row.programId);
  if(!program||row.templateId&&!(program.sessions as Row[]).some(template=>template.id===row.templateId)||row.endedAt!==undefined&&!date(row.endedAt))throw Error('Backup has a workout with a missing program or invalid date.');
 }
 for(const row of data.sets){
  const binding=ref('bindings',row.bindingId);
  if(!ref('sessions',row.sessionId)||!ref('exercises',row.exerciseId)||row.setType==='working'&&!binding||
    (row.bindingId&&(!binding||binding.exerciseId!==row.exerciseId||binding.unit!==row.unit||binding.recordingMode!==row.recordingMode))||
    !Number.isInteger(row.rir)||Number(row.rir)>20||!Number.isInteger(row.reps)||row.completed&&row.reps===0||
    row.discomfort!==undefined&&(!object(row.discomfort)||!string(row.discomfort.area)||!string(row.discomfort.type)||!string(row.discomfort.notes)))throw Error('Backup has a set with an invalid machine binding or values.');
 }
 for(const row of data.workoutStates){
  if(!ref('sessions',row.id)||!validPlan(row.plan)||Number(row.index)>(row.plan as unknown[]).length||
  row.restUntil!==undefined&&!number(row.restUntil)||row.effort!==undefined&&!oneOf('easier','as expected','harder')(row.effort))throw Error('Backup has invalid workout recovery data.');
 }
 for(const row of data.proposals){
  const diff=row.diff as Record<string,unknown>;
  if(diff.kind==='volume'&&muscle(diff.muscle)&&window(diff.window)&&nonnegative(diff.before)&&nonnegative(diff.after))continue;
  if(diff.kind==='program'&&validProgram(diff.before)&&validProgram(diff.after))continue;
  throw Error('Backup has an invalid proposal diff.');
 }
}
export function parseBackup(text:string):Backup{
 let raw:unknown;
 try{raw=JSON.parse(text)}catch{throw Error('Choose a valid FORGE JSON backup.')}
 if(!object(raw)||raw.format!=='FORGE'||raw.version!==1||!date(raw.exportedAt)||!object(raw.data))throw Error('This backup format is unsupported.');
 const data={} as Rows;
 for(const name of tables){
  const rows=raw.data[name];
  if(!Array.isArray(rows))throw Error('Backup is missing '+name+'.');
  const ids=new Set<string>();
  data[name]=rows.map(value=>{
   if(!object(value)||typeof value.id!=='string'||!value.id||ids.has(value.id))throw Error('Backup has missing or duplicate IDs in '+name+'.');
   ids.add(value.id);
   for(const [field,check] of Object.entries(recordFields[name]))if(!check(value[field]))throw Error('Backup has an invalid '+field+' in '+name+'.');
   const row={...value,id:value.id};
   const field=blobFields[name];
   if(field&&(name==='photos'||value[field]!==undefined)){
    const encoded=value[field];
    if(!object(encoded)||typeof encoded.type!=='string'||typeof encoded.base64!=='string'||!/^image\/[a-z0-9.+-]+$/i.test(encoded.type))throw Error('Backup contains unsupported image data.');
    try{(row as Row)[field]=new Blob([Uint8Array.from(atob(encoded.base64),char=>char.charCodeAt(0))],{type:encoded.type})}
    catch{throw Error('Backup has corrupted image data.')}
   }
   return row;
  });
 }
 validateRows(data);
 return {format:'FORGE',version:1,exportedAt:String(raw.exportedAt),data};
}
export function parseInventory(text:string):InventorySeed {
 let raw:unknown;
 try{raw=JSON.parse(text)}catch{throw Error('Choose a valid FORGE inventory JSON file.')}
 if(!object(raw)||raw.format!=='FORGE-inventory'||raw.version!==1)throw Error('This inventory format is unsupported.');
 const names=['equipment','exercises','bindings','historicalNotes'] as const;
 const data=Object.fromEntries(tables.map(name=>[name,[]])) as Record<string,unknown>;
 for(const name of names)data[name]=raw[name];
 const validated=parseBackup(JSON.stringify({format:'FORGE',version:1,exportedAt:now(),data}));
 return Object.fromEntries(names.map(name=>[name,validated.data[name]])) as unknown as InventorySeed;
}
export function backupDiff(current:Backup,imported:Backup){
 return tables.map(name=>{
  const old=new Map(current.data[name].map(row=>[row.id,JSON.stringify(row)]));
  const incoming=new Map(imported.data[name].map(row=>[row.id,JSON.stringify(row)]));
  return {name,before:old.size,after:incoming.size,added:[...incoming.keys()].filter(key=>!old.has(key)).length,
   removed:[...old.keys()].filter(key=>!incoming.has(key)).length,changed:[...incoming].filter(([key,value])=>old.has(key)&&old.get(key)!==value).length};
 });
}
export async function replaceBackup(backup:Backup,store=db){
 validateRows(backup.data);
 return store.transaction('rw',tables.map(name=>store.table(name)),async()=>{
  for(const name of tables){
   await store.table(name).clear();
   if(backup.data[name].length)await store.table(name).bulkAdd(backup.data[name]);
  }
 });
}
export async function deleteData(store=db){
 await store.transaction('rw',tables.map(name=>store.table(name)),async()=>{
  for(const name of tables)await store.table(name).clear();
 });
}
function csvCell(value:unknown){
 let text=typeof value==='object'&&value!==null?JSON.stringify(value):String(value??'');
 if(typeof value==='string'&&/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export async function exportCsv(store=db){
 const data=await snapshot(store);
 const columns=['id','sessionId','exerciseId','bindingId','weightMagnitude','unit','recordingMode','reps','rir','setType','completed','discomfort','notes','timestamp'];
 const exerciseRows=new Map(data.exercises.map(row=>[row.id,row]));
 const machineNames=new Map(data.bindings.map(row=>[row.id,row.bindingName]));
 return [columns.concat('exerciseName','bindingName','quantityUnit').join(','),...data.sets.map(row=>[
  ...columns.map(column=>row[column]),exerciseRows.get(String(row.exerciseId))?.name,machineNames.get(String(row.bindingId)),exerciseRows.get(String(row.exerciseId))?.measure??'reps'
 ].map(csvCell).join(','))].join('\r\n');
}
