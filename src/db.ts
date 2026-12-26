import Dexie, {type Table} from 'dexie';
import type {Profile,InjuryRecord,Equipment,Exercise,ExerciseMachineBinding,HistoricalWeightNote,Program,WorkoutSession,SetRecord,VolumeTarget,ProgramProposal,ProgressPhoto,Settings,BodyweightEntry,TrainingPreference} from './model';
import {id,muscles} from './model';
import {migratePriorities,validatePriorities} from './muscle-priorities';
import {emptyInventory,type InventorySeed} from './seed';
import type {WorkoutState} from './training';

export const schema = {
 profiles:'id', injuries:'id,status', equipment:'id', exercises:'id',
 bindings:'id,exerciseId,equipmentId', historicalNotes:'id,exerciseId,bindingId',
 programs:'id,version,approvalState', sessions:'id,programId,templateId,status,startedAt',
 sets:'id,sessionId,exerciseId,bindingId,timestamp,[bindingId+timestamp]',
 volumeTargets:'id,muscle,window', proposals:'id,state,createdAt',
 photos:'id,date,category', settings:'id'
};
export class ForgeDB extends Dexie {
 profiles!:Table<Profile,string>; injuries!:Table<InjuryRecord,string>; equipment!:Table<Equipment,string>;
 exercises!:Table<Exercise,string>; bindings!:Table<ExerciseMachineBinding,string>;
 historicalNotes!:Table<HistoricalWeightNote,string>; programs!:Table<Program,string>;
 sessions!:Table<WorkoutSession,string>; sets!:Table<SetRecord,string>; volumeTargets!:Table<VolumeTarget,string>;
 proposals!:Table<ProgramProposal,string>; photos!:Table<ProgressPhoto,string>; settings!:Table<Settings,string>;
 workoutStates!:Table<WorkoutState,string>;
 bodyweights!:Table<BodyweightEntry,string>;
 trainingPreferences!:Table<TrainingPreference,string>;
 constructor(name='FORGE') {
  super(name);
  this.version(1).stores({...schema,sets:'id,sessionId,exerciseId,bindingId,timestamp'});
  this.version(2).stores(schema);
  this.version(3).stores({...schema,workoutStates:'id'}).upgrade(async transaction=>{
   const sessions=transaction.table<WorkoutSession>('sessions');
   const active=await sessions.where('status').equals('active').toArray();
   for(const session of active){
    const program=await transaction.table<Program>('programs').get(session.programId);
    const plan=program?.sessions.find(template=>template.id===session.templateId)?.exercises;
    if(plan?.length)await transaction.table<WorkoutState>('workoutStates').put({id:session.id,plan,index:0,warmupDone:true,changes:[]});
    else await sessions.update(session.id,{status:'abandoned',endedAt:session.startedAt});
   }
  });
  this.version(4).stores({...schema,workoutStates:'id',bodyweights:'id,date',trainingPreferences:'id'});
  this.version(5).stores({...schema,workoutStates:'id',bodyweights:'id,date',trainingPreferences:'id'}).upgrade(async transaction=>{
   const profiles=transaction.table<Profile>('profiles');
   for(const profile of await profiles.toArray())await profiles.put(migratePriorities(profile));
  });
 }
}
export const db=new ForgeDB();
export function validateProfile(profile:Profile) {
 if(profile.cycleRest!==undefined&&(!Array.isArray(profile.cycleRest)||profile.availabilityMode!=='variable'||!profile.cycleRest.length||profile.cycleRest.length>14||profile.cycleRest.some(n=>!Number.isInteger(n)||n<0||n>14)))throw Error('Choose 1–14 rotations and 0–14 rest days after each.');
 if(profile.maxMinutes!==undefined&&(!Number.isInteger(profile.maxMinutes)||profile.maxMinutes<10||profile.maxMinutes>240))throw Error('Choose a workout limit of 10–240 minutes.');
 if(profile.indirectWeight!==undefined&&!(profile.indirectWeight>=0&&profile.indirectWeight<=1&&Number.isFinite(profile.indirectWeight)))throw Error('Indirect set credit must be between 0 and 1.');
 validatePriorities(profile.musclePriorities);
 if(profile.preferredBindings!==undefined&&(!Array.isArray(profile.preferredBindings)||profile.preferredBindings.some(id=>typeof id!=='string')))throw Error('Invalid exercise preferences.');
 if(profile.recovery!==undefined&&(!profile.recovery||!Number.isFinite(Date.parse(profile.recovery.date))||typeof profile.recovery.fatigue!=='boolean'||!Array.isArray(profile.recovery.sore)||profile.recovery.sore.some(m=>!muscles.includes(m))))throw Error('Invalid recovery check-in.');
 if(!profile.username.trim() || !profile.birthday || profile.birthday>new Date().toISOString().slice(0,10) ||
 !Number.isFinite(profile.heightCm)||profile.heightCm<=0||!Number.isFinite(profile.weightKg)||profile.weightKg<=0||
 !Number.isInteger(profile.daysPerWeek)||profile.daysPerWeek<1||profile.daysPerWeek>7) throw Error('Enter a name, valid birthday, height, weight and 1–7 training days.');
 const pinned=new Set(profile.fixedWeekdays??[]);
 if([...pinned].some(day=>!Number.isInteger(day)||day<0||day>6)||pinned.size>profile.daysPerWeek||
 profile.availabilityMode==='fixed'&&pinned.size!==profile.daysPerWeek||
 profile.availabilityMode==='mixed'&&(pinned.size===0||pinned.size>=profile.daysPerWeek)) throw Error('Fixed mode needs one weekday per session. Mixed mode needs both pinned and rotation sessions.');
}
export async function saveProfile(profile:Profile, store=db, seed:InventorySeed=emptyInventory) {
 validateProfile(profile);
 await store.transaction('rw',[store.profiles,store.equipment,store.exercises,store.bindings,store.historicalNotes,store.settings,store.bodyweights],async()=>{
  const before=await store.profiles.get(profile.id);
  if(!before||before.weightKg!==profile.weightKg)await store.bodyweights.add({id:id(),date:profile.updatedAt,weightKg:profile.weightKg});
  if(!await store.profiles.count()){
   await store.equipment.bulkAdd(seed.equipment);
   await store.exercises.bulkAdd(seed.exercises);
   await store.bindings.bulkAdd(seed.bindings);
   await store.historicalNotes.bulkAdd(seed.historicalNotes);
   await store.settings.add({id:'settings',theme:'dark',units:'kg',haptics:true,sound:false});
  }
  await store.profiles.put(profile);
 });
}
