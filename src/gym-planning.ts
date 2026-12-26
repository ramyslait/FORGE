import {equipmentLibrary,exerciseLibrary} from './catalog';
import type {ForgeDB} from './db';
import {generateProgram} from './engine';
import {trainingHistory} from './planning-history';
import type {WorkoutState} from './training';
import type {Equipment,Exercise,ExerciseMachineBinding,InjuryRecord,Profile,Program,SetRecord,Split,WorkoutSession} from './model';

export interface GymSetup {exercise:Exercise;binding:ExerciseMachineBinding}
export interface GymPlanPreview {program:Program;setups:GymSetup[]}
const catalog=new Map(exerciseLibrary.map(exercise=>[exercise.id.slice(4),exercise]));
const normalized=(name:string)=>name.toLowerCase().replace(/[^a-z0-9°]+/g,' ').trim();

function equipmentExercises(equipment:Equipment,inventory:Equipment[],previous:ExerciseMachineBinding[]):string[]{
 const family=equipmentLibrary.find(item=>item.id===equipment.catalogFamilyId);
 const name=normalized(family?.name??equipment.name);
 const source=[family?.resistanceMechanism,equipment.category,equipment.resistanceMechanism,name].filter(Boolean).join(' ');
 const stack=/selectorized|weight stack|pin.selected/i.test(source);
 const plates=/plate.loaded|weight plates/i.test(source);
 const having=(pattern:RegExp)=>inventory.some(item=>pattern.test(item.name));
 const confirmedVariant=previous.find(item=>item.configurationConfirmed&&item.variantKey)?.variantKey;
 if(/adjustable multi press|multi press/.test(name))return ['seated-chest-press-horizontal-press-weight-stack','seated-incline-chest-press-multi-press-incline-setting','machine-shoulder-press-selectorized'];
 if(/incline (chest )?press/.test(name)){
  if(stack)return ['seated-incline-chest-press-weight-stack'];
  if(plates)return [name.includes('horizontal grip')?'seated-incline-chest-press-plate-loaded-horizontal-grip':name.includes('vertical grip')?'seated-incline-chest-press-plate-loaded-vertical-grip':'seated-incline-chest-press-plate-loaded-independent-arms'];
  return ['machine-chest-press-incline'];
 }
 if(/decline chest press/.test(name))return [stack?'seated-decline-chest-press-weight-stack':plates?'seated-decline-chest-press-plate-loaded-independent-arms':'machine-chest-press-decline'];
 if(/chest press/.test(name))return [stack?'seated-chest-press-horizontal-press-weight-stack':plates?'machine-chest-press-plate-loaded':'machine-chest-press-flat'];
 if(/pec deck|pectoral fly|butterfly/.test(name))return ['pec-deck-flat'];
 if(/rear delt/.test(name))return ['reverse-pec-deck-rear-delt'];
 if(/t bar row/.test(name))return ['t-bar-row-supported-machine'];
 if(/chest supported row/.test(name))return ['machine-row-chest-supported'];
 if(/seated row|row machine|^row$/.test(name))return [plates?'machine-row-plate-loaded':stack?'machine-row-selectorized':'machine-row-standard-seated'];
 if(/high row/.test(name))return ['machine-row-high-row'];
 if(/low row/.test(name)&&!name.includes('combo'))return ['machine-row-chest-supported'];
 if(/lat pulldown|^pulldown$/.test(name)&&!name.includes('combo'))return [plates?'machine-pulldown-plate-loaded':stack?'machine-pulldown-selectorized':'machine-pulldown-standard'];
 if(/leg press/.test(name)){
  if(name.includes('horizontal')||confirmedVariant==='horizontal')return ['leg-press-horizontal'];
  if(name.includes('45°')||confirmedVariant==='45°')return ['leg-press-45-'];
  if(name.includes('vertical')||confirmedVariant==='vertical')return ['leg-press-vertical'];
  return [];
 }
 if(/leg curl/.test(name)){
  const variant=['seated','lying','standing','kneeling'].find(position=>name.includes(position)||confirmedVariant===position);
  if(variant==='kneeling')return plates?['leg-curl-kneeling-plate-loaded']:[];
  return variant?['leg-curl-'+variant]:[];
 }
 if(/leg extension/.test(name))return [plates?'leg-extension-plate-loaded':stack?'leg-extension-weight-stack':'leg-extension-seated'];
 if(/calf raise|calf press/.test(name)){
  if(name.includes('seated')||confirmedVariant==='seated')return [plates?'calf-raise-plate-loaded-seated':'calf-raise-seated'];
  if(name.includes('standing')||confirmedVariant==='standing')return ['calf-raise-standing'];
  return [];
 }
 if(/shoulder press/.test(name))return stack||plates?[stack?'machine-shoulder-press-selectorized':'machine-shoulder-press-plate-loaded']:[];
 if(/lateral raise/.test(name))return ['lateral-raise-machine'];
 if(/preacher curl machine/.test(name))return ['preacher-curl-machine'];
 if(/biceps curl/.test(name))return stack||plates?[stack?'seated-biceps-curl-machine-weight-stack':'seated-biceps-curl-machine-plate-loaded']:[];
 if(/triceps extension/.test(name))return stack||plates?[stack?'triceps-extension-machine-weight-stack':'triceps-extension-machine-plate-loaded']:[];
 if(/abdominal crunch|ab crunch/.test(name))return [plates?'seated-abdominal-crunch-plate-loaded':stack?'seated-abdominal-crunch-weight-stack':'crunch-machine'];
 if(/rotary torso/.test(name))return ['torso-rotation-seated-weight-stack'];
 if(/hip adductor/.test(name))return ['hip-adduction-seated-weight-stack'];
 if(/standing hip abductor/.test(name))return ['hip-abduction-standing-plate-loaded'];
 if(/hip abductor/.test(name))return ['hip-abduction-seated-weight-stack'];
 if(/hip thrust/.test(name))return ['hip-thrust-machine'];
 if(/glute kickback/.test(name))return [plates?'machine-glute-kickback-plate-loaded':'machine-glute-kickback-weight-stack'];
 if(/hack squat/.test(name))return ['hack-squat-plate-loaded'];
 if(/pendulum squat/.test(name))return ['machine-squat-pendulum'];
 if(/belt squat/.test(name))return [plates?'belt-squat-lever':'belt-squat-platform'];
 if(/45° back extension/.test(name))return ['lumbar-extension-45-bench'];
 if(/^back extension/.test(name))return ['back-extension-selectorized'];
 if(/lat pulldown and low row combo/.test(name))return ['lat-pulldown-close','seated-cable-row-neutral'];
 if(/high pulley with rope/.test(name))return ['kneeling-cable-crunch-high-pulley-rope','pushdown-rope','straight-arm-pulldown-rope'];
 if(/low pulley with ankle cuff/.test(name))return ['cable-glute-kickback-standing-ankle-cuff','hip-abduction-standing-ankle-cable','hip-adduction-standing-ankle-cable'];
 if(/adjustable pulley|cable crossover|functional trainer/.test(name))return ['cable-chest-press-single-arm-horizontal','lateral-raise-low-cable','cable-curl-single-arm'];
 if(/dumbbell/.test(name))return ['dumbbell-overhead-press-standing','dumbbell-curl-hammer','romanian-deadlift-dumbbell','dumbbell-squat-suitcase','floor-press-dumbbell','lateral-raise-standing-dumbbell',...(having(/adjustable.*bench|incline bench/i)?['dumbbell-bench-press-incline','dumbbell-row-chest-supported']:[])];
 if(/kettlebell/.test(name))return ['goblet-squat-kettlebell','kettlebell-swing-two-handed','overhead-kettlebell-press-standing-single-arm'];
 if(/smith machine/.test(name))return ['smith-squat-neutral-stance','romanian-deadlift-smith',...(having(/adjustable.*bench|incline bench/i)?['smith-bench-press-incline']:[])];
 if(/pull up bar/.test(name))return ['pull-up-pronated','chin-up-supinated'];
 if(/dip bars/.test(name))return ['chest-dip-forward-lean','triceps-dip-upright'];
 if(/exercise mat|floor space|push up handles/.test(name))return name.includes('push up')?['push-up-standard']:['push-up-standard','crunch-floor','plank-forearm','glute-bridge-bodyweight'];
 if(/ab wheel/.test(name))return ['ab-wheel-rollout-kneeling'];
 if(/resistance bands/.test(name))return ['band-pull-apart-palms-down','clamshell-loop-band'];
 return [];
}

export function gymExerciseSetups(inventory:Equipment[],existing:ExerciseMachineBinding[]):GymSetup[]{
 return inventory.flatMap(equipment=>{
  const onMachine=existing.filter(binding=>binding.equipmentId===equipment.id);
  return equipmentExercises(equipment,inventory,onMachine).flatMap(key=>{
   const exercise=catalog.get(key);
   if(!exercise||onMachine.some(binding=>binding.exerciseId===exercise.id))return [];
   return [{exercise,binding:{
    id:'gym:'+encodeURIComponent(equipment.id)+':'+exercise.id,
    exerciseId:exercise.id,equipmentId:equipment.id,bindingName:equipment.name,
    configurationConfirmed:Boolean(equipment.catalogFamilyId)||onMachine.some(binding=>binding.configurationConfirmed),
    unit:equipment.unit,recordingMode:equipment.recordingMode,weightIncrement:equipment.weightIncrement,
    notes:'Matched from your gym equipment. Each exercise has independent load history.'
   }}];
  });
 });
}

export interface GymData {
 equipment:Equipment[];exercises:Exercise[];bindings:ExerciseMachineBinding[];injuries:InjuryRecord[];sessions:WorkoutSession[];sets:SetRecord[];
 workoutStates?:WorkoutState[];
}
export function prepareGymPlan(profile:Profile,data:GymData,selectedIds?:string[],reported:string[]=[]){
 const inventory=selectedIds===undefined?data.equipment:data.equipment.filter(item=>selectedIds.includes(item.id));
 const selected=new Set(inventory.map(item=>item.id));
 const exercisesById=new Map(data.exercises.map(exercise=>[exercise.id,exercise]));
 const avoided=new Set([...reported,...data.sets.filter(set=>set.discomfort).map(set=>set.exerciseId),...data.injuries.filter(injury=>injury.status!=='historical').flatMap(injury=>injury.avoidExercises)]);
 const restrictedBindings=data.bindings.filter(binding=>avoided.has(binding.exerciseId));
 const restrictedMatch=(exercise:Exercise,binding:ExerciseMachineBinding)=>restrictedBindings.some(existing=>{
  if(existing.equipmentId!==binding.equipmentId)return false;
  const former=exercisesById.get(existing.exerciseId);
  return former?.movementPattern===exercise.movementPattern&&former.primaryMuscles.some(muscle=>exercise.primaryMuscles.includes(muscle));
 });
 const bindings=data.bindings.filter(binding=>{
  if(avoided.has(binding.exerciseId))return false;
  if(selectedIds!==undefined&&!selected.has(binding.equipmentId))return false;
  const exercise=exercisesById.get(binding.exerciseId);
  return !binding.id.startsWith('gym:')||!exercise||!restrictedMatch(exercise,binding);
 });
 const setups=gymExerciseSetups(inventory,data.bindings).filter(({exercise,binding})=>!avoided.has(exercise.id)&&!restrictedMatch(exercise,binding));
 const exercises=[...new Map([...setups.map(setup=>setup.exercise),...data.exercises].map(exercise=>[exercise.id,exercise])).values()];
 const available=[...bindings,...setups.map(setup=>setup.binding)];
 const history=trainingHistory(profile,exercises,available,data.sessions,data.sets,data.workoutStates);
 const injuries=avoided.size?[...data.injuries,{id:'reported',area:'',muscleOrJoint:'',date:'',status:'current' as const,discomfortMovements:[],avoidExercises:[...avoided],notes:''}]:data.injuries;
 return {exercises,available,history,injuries,setups,generate:(split:Exclude<Split,'Custom'>,recoveryLimited=false):GymPlanPreview=>{
  const program=generateProgram(profile,split,exercises,available,injuries,data.sessions,data.sets,history,recoveryLimited);
  const used=new Set(program.sessions.flatMap(session=>session.exercises.map(item=>item.bindingId)));
  return {program,setups:setups.filter(setup=>used.has(setup.binding.id))};
 }};
}
export function previewGymPlan(profile:Profile,split:Exclude<Split,'Custom'>,data:GymData,selectedIds?:string[]):GymPlanPreview{
 return prepareGymPlan(profile,data,selectedIds).generate(split);
}

export async function storeGymSetups(program:Program,setups:GymSetup[],store:ForgeDB){
 const used=new Set(program.sessions.flatMap(session=>session.exercises.map(item=>item.bindingId)));
 for(const {exercise,binding} of setups){
  if(!used.has(binding.id))continue;
  const equipment=await store.equipment.get(binding.equipmentId);
  if(!equipment||equipment.unit!==binding.unit||equipment.recordingMode!==binding.recordingMode||equipment.weightIncrement!==binding.weightIncrement){
   throw Error('Your gym equipment changed. Preview the plan again to refresh its setups.');
  }
  if(!await store.exercises.get(exercise.id))await store.exercises.add(exercise);
  if(!await store.bindings.get(binding.id))await store.bindings.add(binding);
 }
}
