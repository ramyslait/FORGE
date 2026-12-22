import assert from 'node:assert/strict';
import test from 'node:test';
import {equipmentForExercise,equipmentLibrary,exerciseLibrary,workUnit} from '../src/catalog';
import {muscles} from '../src/model';
import {targetsSameMuscles} from '../src/proposals';

const exercise=(id:string)=>exerciseLibrary.find(item=>item.id==='LIB-'+id)!;
test('catalog covers each primary muscle and separates chest press and core equipment',()=>{
 for(const region of muscles)assert.ok(exerciseLibrary.some(item=>item.primaryMuscles.includes(region)),region);
 const stack=exercise('seated-incline-chest-press-weight-stack');
 const plates=exercise('seated-incline-chest-press-plate-loaded-vertical-grip');
 assert.deepEqual(stack.primaryMuscles,['upperChest']);
 assert.deepEqual(plates.primaryMuscles,['upperChest']);
 assert.ok(equipmentForExercise(stack).every(item=>item.category==='Selectorized'));
 assert.ok(equipmentForExercise(plates).every(item=>item.category==='Plate loaded'));
 assert.ok(equipmentLibrary.some(item=>item.name==='Incline chest press with vertical grips'));
 assert.equal(workUnit(exercise('plank-forearm')),'seconds');
 assert.equal(workUnit(exercise('plank-shoulder-tap')),'reps');
 const crunch=exercise('kneeling-cable-crunch-high-pulley-rope');
 assert.deepEqual(crunch.primaryMuscles,['abs']);
 assert.ok(equipmentForExercise(crunch).some(item=>item.name==='High pulley with rope'));
});
test('replacement matching requires direct coverage of every original target muscle',()=>{
 const incline=exercise('seated-incline-chest-press-weight-stack');
 assert.equal(targetsSameMuscles(incline,exercise('dumbbell-bench-press-incline')),true);
 assert.equal(targetsSameMuscles(incline,exercise('barbell-bench-press-flat')),false);
 assert.equal(targetsSameMuscles(incline,exercise('kneeling-cable-crunch-high-pulley-rope')),false);
});
