import type {Equipment,Exercise,MuscleRegion,Experience} from './model';
import {variantOptions,variants} from './seed';

type Group = {pattern:string;primary:MuscleRegion[];secondary:MuscleRegion[];cue:string;rows:string};
const groups:Group[]=[
 {pattern:'Horizontal push',primary:['middleChest'],secondary:['triceps','frontDelts'],cue:'Keep your shoulder blades supported when possible. Press or sweep through a controlled range, then return smoothly.',rows:`
Barbell bench press|Barbell|Flat;Incline;Decline;Paused
Dumbbell bench press|Dumbbell|Flat;Incline;Decline;Single-arm;Neutral-grip
Machine chest press|Machine|Flat;Incline;Decline;Converging;Plate-loaded;Selectorized;Single-arm|chest-press
Pec deck|Machine|Flat;Incline|pec-deck
Cable fly|Cable|High-to-low;Mid-height;Low-to-high;Single-arm;Seated
Push-up|Bodyweight|Standard;Incline;Decline;Diamond;Wide;Close-grip;Deficit;Weighted
Chest dip|Bodyweight|Forward lean;Assisted;Weighted
Smith bench press|Smith|Flat;Incline;Decline
Floor press|Barbell|Barbell;Dumbbell;Single-arm dumbbell
`},
 {pattern:'Vertical push',primary:['frontDelts'],secondary:['triceps','lateralDelts'],cue:'Brace your torso. Move the resistance smoothly within your shoulder range and control the return.',rows:`
Barbell overhead press|Barbell|Standing;Seated;Paused
Dumbbell overhead press|Dumbbell|Standing;Seated;Single-arm;Neutral-grip;Arnold
Machine shoulder press|Machine|Plate-loaded;Selectorized;Single-arm|shoulder-press
Smith shoulder press|Smith|Seated;Standing
Landmine press|Landmine|Standing;Half-kneeling;Tall-kneeling;Two-handed;Single-arm
Lateral raise|Dumbbell|Standing dumbbell;Seated dumbbell;Lean-away cable;Low cable;Behind-body cable;Machine;Single-arm machine
Front raise|Dumbbell|Alternating dumbbell;Bilateral dumbbell;Single-arm cable;Plate
`},
 {pattern:'Horizontal pull',primary:['middleBack','upperBack'],secondary:['biceps','lats','rearDelts'],cue:'Brace your torso and draw your elbows behind you. Extend your arms again without jerking the resistance.',rows:`
Barbell row|Barbell|Bent-over;Pendlay;Underhand;Overhand;Seal
Dumbbell row|Dumbbell|Single-arm;Chest-supported;Double-arm;Single-arm chest-supported;Incline bench
Seated cable row|Cable|Wide;Close;Neutral;Single-arm;Underhand|row
Machine row|Machine|Plate-loaded;Selectorized;Chest-supported;Single-arm;High row
T-bar row|Landmine|Landmine;Supported machine;Unilateral landmine
Inverted row|Bodyweight|Bent-knee;Straight-leg;Feet-elevated;Suspension
Rear delt fly|Dumbbell|Bent-over dumbbell;Chest-supported dumbbell;Cable;Single-arm cable;Machine
Reverse pec deck|Machine|Rear-delt|pec-deck
Face pull|Cable|Standing rope;Seated rope;Band
`},
 {pattern:'Vertical pull',primary:['lats'],secondary:['biceps','middleBack'],cue:'Draw the upper arms down towards your ribs and control the return to the start.',rows:`
Lat pulldown|Cable|Wide;Close;Neutral;Reverse;Single-arm;Kneeling|pulldown
Pull-up|Bodyweight|Pronated;Neutral;Wide;Weighted;Assisted;Mixed grip
Chin-up|Bodyweight|Supinated;Weighted;Assisted
Machine pulldown|Machine|Plate-loaded;Selectorized;Single-arm;High row
Straight-arm pulldown|Cable|Straight bar;Rope;Single-arm;Band
`},
 {pattern:'Knee dominant',primary:['quads','glutes'],secondary:['adductors'],cue:'Keep your feet supported and let your knees track with your toes. Lower under control and drive back up.',rows:`
Back squat|Barbell|High-bar;Low-bar;Paused;Box;Safety bar
Front squat|Barbell|Clean grip;Cross-arm;Paused
Goblet squat|Kettlebell|Kettlebell;Dumbbell;Heels elevated
Dumbbell squat|Dumbbell|Suitcase;Front rack
Hack squat|Machine|Plate-loaded;Reverse stance
Leg press|Machine|45°;Horizontal;Vertical;Single-leg|leg-press
Machine squat|Machine|Pendulum;V-squat;Lever
Smith squat|Smith|Neutral stance;Feet forward;Split stance
Bulgarian split squat|Dumbbell|Bodyweight;Dumbbell;Barbell;Smith
Lunge|Dumbbell|Forward;Reverse;Walking;Lateral;Deficit reverse;Barbell walking;Bodyweight reverse
Step-up|Dumbbell|Forward;Lateral;Bodyweight
Leg extension|Machine|Seated;Single-leg;Plate-loaded
Sissy squat|Bodyweight|Supported;Machine
Belt squat|Machine|Cable;Lever;Platform
`},
 {pattern:'Hip dominant',primary:['hamstrings','glutes'],secondary:['lowerBack'],cue:'Control the lowering phase and keep the movement centered at the intended joint.',rows:`
Deadlift|Barbell|Conventional;Sumo;Trap-bar;Deficit;Block pull;Paused
Romanian deadlift|Barbell|Barbell;Dumbbell;Single-leg dumbbell;Kickstand dumbbell;Smith;Stiff-leg barbell
Hip thrust|Barbell|Barbell;Machine;Single-leg;Smith;Banded
Glute bridge|Bodyweight|Bodyweight;Barbell;Single-leg;Dumbbell
Pull-through|Cable|Rope;Band
Back extension|Machine|45° bench;Horizontal bench;Selectorized;Single-leg;Reverse hyper
Good morning|Barbell|Standing;Seated;Safety bar
Nordic curl|Bodyweight|Assisted;Eccentric
Leg curl|Machine|Seated;Lying;Standing;Single-leg|leg-curl
Glute-ham raise|GHD|Bodyweight;Assisted
Kettlebell swing|Kettlebell|Two-handed;Single-arm;Alternating
`},
 {pattern:'Calf',primary:['calves'],secondary:[],cue:'Raise and lower your heels slowly through a range you can control.',rows:`
Calf raise|Machine|Standing;Seated;Donkey;Leg-press;Smith;Dumbbell;Single-leg;Plate-loaded seated;Single-leg leg-press|calf
Tibialis raise|Bodyweight|Wall-supported;Tib bar;Band
`},
 {pattern:'Biceps',primary:['biceps','brachialis'],secondary:['forearms'],cue:'Keep your upper arm steady as you bend and straighten the elbow without swinging.',rows:`
Barbell curl|Barbell|Straight bar;EZ-bar;Wide grip;Close grip;Reverse;Drag
Dumbbell curl|Dumbbell|Standing;Seated;Incline;Hammer;Cross-body hammer;Concentration;Zottman;Spider;Alternating
Cable curl|Cable|Straight bar;EZ-bar;Rope;Single-arm;Bayesian;High pulley
Preacher curl|Machine|Machine;Barbell;Dumbbell;Cable;EZ-bar;Single-arm machine|preacher
`},
 {pattern:'Triceps',primary:['triceps'],secondary:[],cue:'Control the resistance as you bend and extend your elbows. Keep the upper arm steady for isolation variations.',rows:`
Pushdown|Cable|Straight bar;EZ-bar;Rope;Single-arm;Reverse grip
Overhead triceps extension|Cable|Cable-rope;Cable-bar;Dumbbell;EZ;Machine;Single-arm dumbbell;Single-arm cable|triceps
Skull crusher|Barbell|EZ-bar;Dumbbell;Incline;Cable
Close-grip bench press|Barbell|Barbell;Smith;Dumbbell
Triceps dip|Bodyweight|Upright;Assisted;Weighted
JM press|Barbell|Barbell;Smith
Triceps kickback|Dumbbell|Dumbbell;Cable;Chest-supported dumbbell
`},
 {pattern:'Core',primary:['abs','otherCore'],secondary:['obliques'],cue:'Brace your trunk and move deliberately while breathing steadily. End the set if you lose position.',rows:`
Crunch|Bodyweight|Floor;Cable;Machine;Decline;Weighted;Reverse
Leg raise|Bodyweight|Hanging;Captain's chair;Lying;Weighted;Bent-knee
Plank|Bodyweight|Forearm;High;Side;Weighted;Long lever;Shoulder tap;Copenhagen
Pallof press|Cable|Standing;Half-kneeling;Tall-kneeling;Band;Isometric
Ab wheel rollout|Ab wheel|Kneeling;Standing
Dead bug|Bodyweight|Alternating;Banded;Dumbbell pullover
Bird dog|Bodyweight|Bodyweight;Band;Isometric
Russian twist|Bodyweight|Bodyweight;Medicine ball;Cable
Wood chop|Cable|High-to-low;Low-to-high;Horizontal;Half-kneeling
Loaded carry|Dumbbell|Suitcase;Farmer's;Front rack;Overhead
Hollow hold|Bodyweight|Tuck;Extended;Rock
Dragon flag|Bodyweight|Tuck;Eccentric;Full
V-up|Bodyweight|Standard;Alternating;Weighted
`},
 {pattern:'Grip',primary:['forearms'],secondary:[],cue:'Use a controlled grip and maintain wrist position except when the movement calls for wrist flexion or extension.',rows:`
Wrist curl|Dumbbell|Seated dumbbell;Barbell;Cable;Reverse dumbbell;Reverse cable
Dead hang|Bodyweight|Pronated;Neutral;Towel;Single-arm
Plate pinch|Plate|Two-handed;Single-hand
Wrist roller|Wrist roller|Flexion;Extension
Farmer's carry|Dumbbell|Dumbbells;Kettlebells;Trap bar
`},
 {pattern:'Power',primary:['quads','glutes'],secondary:['upperBack','otherCore'],cue:'Rehearse the receiving position with a light implement. Keep each repetition crisp and reset between reps.',rows:`
Clean|Barbell|Full;Power;Hang power;Block power
Snatch|Barbell|Full;Power;Hang power;Dumbbell
Jerk|Barbell|Push jerk;Split jerk
Thruster|Barbell|Barbell;Dumbbell;Kettlebell
High pull|Barbell|Clean grip;Snatch grip
Push press|Barbell|Barbell;Dumbbell
`},
 {pattern:'Conditioning',primary:[],secondary:[],cue:'Start at a sustainable effort and track intervals by time or distance where available.',rows:`
Rower|Rower|Steady;Intervals
Treadmill|Treadmill|Walk;Incline walk;Run
Exercise bike|Bike|Steady;Intervals
Air bike|Air bike|Steady;Intervals
Stair climber|Stair climber|Steady;Intervals
Elliptical|Elliptical|Steady;Intervals
Jump rope|Jump rope|Single unders;Alternating feet
Sled|Sled|Push;Backward drag;Forward drag
Battle ropes|Battle ropes|Alternating waves;Double waves
Burpee|Bodyweight|Step-back;Chest-to-floor
`}
];
function equipmentFor(label:string,base:string){
 const types:Record<string,string>={'smith':'Smith','machine':'Machine','cable':'Cable','barbell':'Barbell','dumbbell':'Dumbbell','band':'Bands','kettlebell':'Kettlebell','bodyweight':'Bodyweight','landmine':'Landmine','trap-bar':'Trap bar','ez-bar':'EZ bar','rope':'Cable','plate-loaded':'Machine','selectorized':'Machine'};
 const lower=label.toLowerCase();
 const match=Object.entries(types).find(([variant])=>lower.includes(variant));
 return match?.[1]??base;
}
function musclesFor(group:Group,name:string,label:string){
 const text=(name+' '+label).toLowerCase();
 if(group.pattern==='Horizontal push'){
  if(text.includes('incline')&&!name.includes('Push-up'))return ['upperChest'] as const;
  if(text.includes('decline')&&!name.includes('Push-up')||name.includes('dip'))return ['lowerChest'] as const;
  if(label==='Diamond'||label==='Close-grip')return ['triceps'] as const;
 }
 if(name.includes('Lateral raise'))return ['lateralDelts'] as const;
 if(/rear delt|reverse pec|face pull/i.test(name))return ['rearDelts'] as const;
 if(name.includes('Leg curl')||name.includes('Nordic'))return ['hamstrings'] as const;
 if(/hip thrust|glute bridge/i.test(name))return ['glutes'] as const;
 if(name==='Leg extension')return ['quads'] as const;
 if(/pallof|wood chop|side plank|russian twist/i.test(name+' '+label))return ['obliques','otherCore'] as const;
 return group.primary;
}
export type CatalogExercise=Exercise & {configuration:Equipment['configuration']};
export const exerciseLibrary:CatalogExercise[]=groups.flatMap(group=>group.rows.trim().split('\n').flatMap(row=>{
 const [name,base,labels,family]=row.split('|');
 const options=labels.split(';');
 return options.map((label):CatalogExercise=>{
  const difficulty:Experience=group.pattern==='Power'||/dragon flag|standing ab|deficit deadlift|single-arm dead hang/.test((label+' '+name).toLowerCase())?'advanced':/Barbell|Landmine|GHD/.test(base)?'intermediate':'beginner';
  const primaryMuscles=[...musclesFor(group,name,label)];
  return {
   id:'LIB-'+(name+'-'+label).toLowerCase().replace(/[^a-z0-9]+/g,'-'),
   name:name+' · '+label,primaryMuscles,secondaryMuscles:group.secondary.filter(muscle=>!primaryMuscles.includes(muscle)).map(muscle=>({muscle,coefficient:0.5})),
   movementPattern:group.pattern,equipmentType:equipmentFor(label,base),configuration:/single[- ]arm|single[- ]leg|unilateral|alternating|suitcase|split squat|lunge|step-up/i.test(label+' '+name)?'unilateral':'bilateral',
   instructions:group.cue,suggestedRepRange:group.pattern==='Power'?[2,5]:group.pattern==='Conditioning'?[1,1]:[8,12],
   suggestedRestSec:group.pattern==='Power'||group.pattern==='Knee dominant'||group.pattern==='Hip dominant'?120:75,
   limitations:group.pattern==='Conditioning'?['Log separately from resistance-training volume.']:['Set up the named variation before selecting resistance.'],
   difficulty,variants:family?variantOptions(family as keyof typeof variants):options.length>1?options.map(option=>({key:option.toLowerCase().replaceAll(' ','-'),label:option})):undefined,isBuiltin:true
  };
 });
}));
const families={
 'Free weights':['Standard 20 kg barbell','15 kg barbell','EZ bar','Trap bar','Safety squat bar','Fixed dumbbells','Adjustable dumbbells','Kettlebells','Weight plates'],
 Selectorized:['Chest press','Shoulder press','Lat pulldown','Seated row','Leg extension','Seated leg curl','Lying leg curl','Leg press','Calf raise','Pec deck','Rear delt','Biceps curl','Triceps extension','Ab crunch','Back extension','Hip abductor','Hip adductor'],
 'Plate loaded':['Hack squat','Leg press','Chest press','Shoulder press','Row','Pulldown','Biceps curl','Triceps extension'],
 Cable:['Single adjustable pulley','Dual adjustable pulley','Cable crossover','Functional trainer','Lat pulldown and low row combo'],
 Specialty:['Smith machine','Landmine','Belt squat','Glute-ham developer','Reverse hyper','Sled','Rower','Air bike','Bodyweight station','Suspension trainer','Resistance bands','Treadmill','Elliptical','Exercise bike','Stair climber','Battle ropes','Jump rope','Ab wheel','Wrist roller']
};
export const equipmentLibrary:Equipment[]=Object.entries(families).flatMap(([category,names])=>names.map(name=>({
 id:'FAMILY-'+(category+'-'+name).toLowerCase().replace(/[^a-z0-9]+/g,'-'),
 name,category,primaryMuscle:exerciseLibrary.find(exercise=>exercise.name.toLowerCase().startsWith(name.toLowerCase()))?.primaryMuscles[0]??'otherCore',
 secondaryMuscles:[],movementPattern:exerciseLibrary.find(exercise=>exercise.name.toLowerCase().startsWith(name.toLowerCase()))?.movementPattern??'Multiple',
 resistanceMechanism:category,weightIncrement:0,unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'',isBuiltin:true
})));
