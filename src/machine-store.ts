import {db,type ForgeDB} from './db';
import {represents,type Machine} from './machine-catalog';
import {id,type Equipment,type Exercise,type ExerciseMachineBinding,type Unit} from './model';

export async function addMachines(choices:Machine[],unit:Unit,store:ForgeDB=db){
 return store.transaction('rw',store.equipment,async()=>{
  const current=await store.equipment.toArray();
  const saved:Equipment[]=[];
  for(const {item,available} of choices){
   if(available)continue;
   const existing=current.find(machine=>represents(machine,item));
   if(existing){saved.push(existing);continue}
   const physical={...item,id:id(),catalogFamilyId:item.id,unit,isBuiltin:false};
   await store.equipment.add(physical);
   current.push(physical);saved.push(physical);
  }
  return saved;
 });
}

export async function saveMachineSetup(machine:Machine|undefined,exercise:Exercise,draft:ExerciseMachineBinding,store:ForgeDB=db){
 return store.transaction('rw',[store.equipment,store.exercises,store.bindings],async()=>{
  let binding={...draft,exerciseId:exercise.id,bindingName:draft.bindingName.trim()};
  if(machine&&!machine.available){
   const saved=await store.equipment.toArray();
   const [physical]=await addMachines([machine],binding.unit,store);
   binding.equipmentId=physical.id;
   if(binding.id.startsWith('gym:'))binding.id=id();
   if(!saved.some(item=>item.id===physical.id)){
    await store.equipment.update(physical.id,{weightIncrement:binding.weightIncrement,recordingMode:binding.recordingMode});
   }
  }
  if(binding.equipmentId&&!await store.equipment.get(binding.equipmentId))throw Error('Choose a machine that is still available.');
  const existing=await store.bindings.get(binding.id);
  const sameSetup=(other:ExerciseMachineBinding)=>other.exerciseId===binding.exerciseId&&other.equipmentId===binding.equipmentId&&
   other.variantKey===binding.variantKey&&other.unit===binding.unit&&other.recordingMode===binding.recordingMode;
  if(existing&&!sameSetup(existing))binding.id=id();
  if(binding.equipmentId){
   const others=await store.bindings.where('equipmentId').equals(binding.equipmentId).toArray();
   const match=others.find(sameSetup);
   if(match&&match.id!==binding.id)return match;
  }
  if(!await store.exercises.get(exercise.id))await store.exercises.add(exercise);
  await store.bindings.put(binding);
  return binding;
 });
}
