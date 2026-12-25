import type {Exercise,MuscleRegion} from './model';

// Movement patterns in the catalog include both compounds and isolation work.
export function movement(exercise:Exercise){
 const {movementPattern:pattern,primaryMuscles:primary}=exercise;
 const name=exercise.name.toLowerCase();
 const targets=(...muscles:MuscleRegion[])=>muscles.some(muscle=>primary.includes(muscle));
 if(pattern==='Core'||targets('abs','obliques','otherCore'))return 'core';
 if(pattern==='Horizontal push')return /fly|pec deck|butterfly/.test(name)?'chest fly':'chest press';
 if(pattern==='Vertical push')return /raise|upright row/.test(name)||targets('lateralDelts')&&!targets('frontDelts')?'shoulder isolation':'overhead press';
 if(pattern==='Horizontal pull'){
  if(/fly|reverse pec|face pull|pull.apart|prone y|shrug|scapular/.test(name)||targets('rearDelts')&&!targets('middleBack','upperBack'))return 'upper back isolation';
  return 'row';
 }
 if(pattern==='Vertical pull')return /pullover|straight.arm/.test(name)?'lat isolation':'pulldown';
 if(pattern==='Knee dominant'){
  if(/leg extension|sissy squat/.test(name))return 'knee extension';
  if(/leg press/.test(name))return 'leg press';
  return /lunge|step.up|split squat/.test(name)?'single-leg squat':'squat';
 }
 if(pattern==='Hip dominant'){
  if(/leg curl|nordic/.test(name))return 'leg curl';
  if(/kickback|back extension|lumbar extension/.test(name))return 'hip isolation';
  return /thrust|bridge/.test(name)?'hip thrust':'hinge';
 }
 if(pattern==='Triceps'&&/dip|close.grip bench press/.test(name))return 'dip';
 return pattern;
}

const compounds=new Set(['chest press','overhead press','row','pulldown','leg press','squat','single-leg squat','hinge','hip thrust','dip','Power']);
export function isCompound(exercise:Exercise){return compounds.has(movement(exercise))}

export function muscleLoad(exercise:Exercise){
 const load=new Map<MuscleRegion,number>();
 for(const {muscle,coefficient} of exercise.secondaryMuscles)load.set(muscle,coefficient);
 const role=movement(exercise);
 // Imported presses and rows can lack assistant metadata. These estimates are
 // for sequencing only. They leave logged volume coefficients untouched.
 const assist=(muscle:MuscleRegion,weight:number)=>load.set(muscle,Math.max(load.get(muscle)??0,weight));
 if(role==='chest press'||role==='overhead press'||role==='dip')assist('triceps',.5);
 if(role==='chest press')assist('frontDelts',.5);
 if(role==='row'||role==='pulldown'){
  assist('biceps',.5);assist('brachialis',.4);assist('forearms',.35);
 }
 if(role==='Biceps')assist('forearms',.35);
 if(role==='leg press'||role==='squat')assist('glutes',.5);
 if(role==='chest fly'||role==='shoulder isolation')load.delete('triceps');
 if(role==='leg curl')load.delete('lowerBack');
 for(const muscle of exercise.primaryMuscles)load.set(muscle,1);
 return load;
}
