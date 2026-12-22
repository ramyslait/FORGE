import type {InventorySeed} from '../src/seed';
import type {MuscleRegion} from '../src/model';
const key=(prefix:string,index:number)=>prefix+String(index+1).padStart(3,'0');
const patterns=['Horizontal push','Horizontal push','Horizontal push','Triceps','Triceps','Horizontal pull','Vertical pull','Horizontal pull','Biceps','Biceps','Biceps','Knee dominant','Hip dominant','Knee dominant','Calf','Core'];
const primary:MuscleRegion[]=['upperChest','middleChest','lowerChest','triceps','triceps','middleBack','lats','upperBack','biceps','biceps','brachialis','quads','hamstrings','quads','calves','abs'];
export const seed:InventorySeed={
 equipment:Array.from({length:12},(_,index)=>({id:key('EQ',index),name:'Fixture machine '+(index+1),category:'Fixture',primaryMuscle:primary[index],secondaryMuscles:[],movementPattern:patterns[index],resistanceMechanism:'Fixture',weightIncrement:2,unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'A synthetic test record.',isBuiltin:false})),
 exercises:patterns.map((movementPattern,index)=>({
  id:key('EX',index),name:index===10?'Fixture Hammer Curl':'Fixture movement '+(index+1),primaryMuscles:[primary[index]],
  secondaryMuscles:index===0?[{muscle:'triceps',coefficient:0.5}]:[],movementPattern,equipmentType:'Fixture',
  instructions:'Fixture instructions.',suggestedRepRange:[8,12],suggestedRestSec:90,limitations:[],difficulty:'beginner',isBuiltin:false
 })),
 bindings:patterns.map((_,index)=>({id:key('B',index),exerciseId:key('EX',index),equipmentId:[10,15].includes(index)?'':key('EQ',index===4?3:index%12),bindingName:'Fixture binding '+(index+1),configurationConfirmed:![10,12,15].includes(index),unit:'kg',recordingMode:'total',weightIncrement:2,notes:''})),
 historicalNotes:Array.from({length:15},(_,index)=>({id:key('HN',index),exerciseId:key('EX',index),bindingId:key('B',index),min:2,max:4,unit:'kg',source:'imported',confidence:'range-only'}))
};
