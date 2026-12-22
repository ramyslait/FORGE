import {exerciseLibrary} from './catalog';
import type {ForgeDB} from './db';
import type {Equipment,ExerciseMachineBinding,Program} from './model';

export const floorCrunch=exerciseLibrary.find(exercise=>exercise.id==='LIB-crunch-floor')!;
const floor:Equipment={
 id:'builtin-bodyweight-floor',name:'Bodyweight floor space',category:'Bodyweight',primaryMuscle:'abs',
 secondaryMuscles:[],movementPattern:'Core',resistanceMechanism:'Bodyweight',weightIncrement:0,
 unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'Load represents any added resistance.',isBuiltin:true
};
export const floorCrunchBinding:ExerciseMachineBinding={
 id:'builtin-floor-crunch',exerciseId:floorCrunch.id,equipmentId:floor.id,bindingName:'Bodyweight floor space',
 variantKey:'floor',configurationConfirmed:true,unit:'kg',recordingMode:'total',weightIncrement:0,
 notes:'Log 0 kg for an unweighted set.'
};

export async function storeProgramExerciseReferences(program:Program,store:ForgeDB){
 if(!program.sessions.some(session=>session.exercises.some(item=>item.bindingId===floorCrunchBinding.id)))return;
 if(!await store.equipment.get(floor.id))await store.equipment.add(floor);
 if(!await store.exercises.get(floorCrunch.id))await store.exercises.add(floorCrunch);
 if(!await store.bindings.get(floorCrunchBinding.id))await store.bindings.add(floorCrunchBinding);
}
