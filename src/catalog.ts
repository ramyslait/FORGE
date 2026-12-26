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
Push-up|Bodyweight|Standard;Incline;Decline;Diamond;Wide;Close-grip;Deficit;Weighted;Kneeling;Wall;Hands-elevated;Feet-elevated;Suspension handles
Chest dip|Bodyweight|Forward lean;Assisted;Weighted
Smith bench press|Smith|Flat;Incline;Decline
Floor press|Barbell|Barbell;Dumbbell;Single-arm dumbbell;Kettlebell
Seated chest press|Machine|Horizontal press weight stack;Horizontal grip plate-loaded;Vertical grip plate-loaded;Converging weight stack;Flat bench plate-loaded|chest-press
Seated incline chest press|Machine|Weight stack;Plate-loaded independent arms;Plate-loaded horizontal grip;Plate-loaded vertical grip;Converging weight stack;Multi-press incline setting|chest-press
Seated decline chest press|Machine|Plate-loaded independent arms;Weight stack|chest-press
Incline dumbbell fly|Dumbbell|Both arms;Single-arm
Incline cable press|Cable|Low-to-high standing;Incline bench;Single-arm low-to-high
Cable chest press|Cable|Standing horizontal;Seated horizontal;Single-arm horizontal
Dumbbell squeeze press|Dumbbell|Flat;Incline
Band chest press|Bands|Standing;Single-arm standing
Band chest fly|Bands|Standing horizontal;Low-to-high standing;High-to-low standing
`},
 {pattern:'Vertical push',primary:['frontDelts'],secondary:['triceps','lateralDelts'],cue:'Brace your torso. Move the resistance smoothly within your shoulder range and control the return.',rows:`
Barbell overhead press|Barbell|Standing;Seated;Paused
Dumbbell overhead press|Dumbbell|Standing;Seated;Single-arm;Neutral-grip;Arnold
Machine shoulder press|Machine|Plate-loaded;Selectorized;Single-arm|shoulder-press
Smith shoulder press|Smith|Seated;Standing
Landmine press|Landmine|Standing;Half-kneeling;Tall-kneeling;Two-handed;Single-arm
Lateral raise|Dumbbell|Standing dumbbell;Seated dumbbell;Lean-away cable;Low cable;Behind-body cable;Machine;Single-arm machine
Front raise|Dumbbell|Alternating dumbbell;Bilateral dumbbell;Single-arm cable;Plate;Barbell;Band
Upright row|Cable|Wide-grip cable;Wide-grip EZ bar;Dumbbell
Overhead kettlebell press|Kettlebell|Standing single-arm;Seated single-arm
`},
 {pattern:'Horizontal pull',primary:['middleBack','upperBack'],secondary:['biceps','lats','rearDelts'],cue:'Brace your torso and draw your elbows behind you. Extend your arms again without jerking the resistance.',rows:`
Barbell row|Barbell|Bent-over;Pendlay;Underhand;Overhand;Seal
Dumbbell row|Dumbbell|Single-arm;Chest-supported;Double-arm;Single-arm chest-supported;Incline bench
Seated cable row|Cable|Wide;Close;Neutral;Single-arm;Underhand|row
Machine row|Machine|Plate-loaded;Selectorized;Chest-supported;Single-arm;High row;Standard seated
T-bar row|Landmine|Landmine;Supported machine;Unilateral landmine
Inverted row|Bodyweight|Bent-knee;Straight-leg;Feet-elevated;Suspension
Rear delt fly|Dumbbell|Bent-over dumbbell;Chest-supported dumbbell;Cable;Single-arm cable;Machine
Reverse pec deck|Machine|Rear-delt|pec-deck
Face pull|Cable|Standing rope;Seated rope;Band
Rear delt row|Dumbbell|Chest-supported dumbbell;Cable elbows out;Machine wide grip
Band pull-apart|Bands|Palms down;Palms up
Scapular retraction row|Cable|Seated cable;Chest-supported machine
Shrug|Dumbbell|Standing dumbbell;Barbell;Trap bar;Plate-loaded machine;Low cable
Prone Y raise|Dumbbell|Incline bench;Bodyweight floor;Single-arm cable
`},
 {pattern:'Vertical pull',primary:['lats'],secondary:['biceps','middleBack'],cue:'Draw the upper arms down towards your ribs and control the return to the start.',rows:`
Lat pulldown|Cable|Wide;Close;Neutral;Reverse;Single-arm;Kneeling|pulldown
Pull-up|Bodyweight|Pronated;Neutral;Wide;Weighted;Assisted;Mixed grip;Band-assisted;Weight-stack assisted;Scapular
Chin-up|Bodyweight|Supinated;Weighted;Assisted
Machine pulldown|Machine|Plate-loaded;Selectorized;Single-arm;High row;Standard
Straight-arm pulldown|Cable|Straight bar;Rope;Single-arm;Band
Lat pullover|Machine|Plate-loaded;Weight stack;Dumbbell bench;Cable bench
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
Leg extension|Machine|Seated;Single-leg;Plate-loaded;Weight stack
Sissy squat|Bodyweight|Supported;Machine
Belt squat|Machine|Cable;Lever;Platform
Bodyweight squat|Bodyweight|Standard;Box;Supported split squat;Pistol squat;Cyclist squat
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
Leg curl|Machine|Seated;Lying;Standing;Single-leg;Seated weight stack;Lying weight stack;Standing plate-loaded;Kneeling plate-loaded;Lying cable;Stability ball;Floor sliders|leg-curl
Glute-ham raise|GHD|Bodyweight;Assisted
Kettlebell swing|Kettlebell|Two-handed;Single-arm;Alternating
Cable glute kickback|Cable|Standing ankle cuff;Bent-knee ankle cuff
Machine glute kickback|Machine|Weight stack;Plate-loaded
Lumbar extension|Machine|Seated weight stack;45° bench;Prone floor
`},
 {pattern:'Hip adduction',primary:['adductors'],secondary:[],cue:'Move the thigh toward your midline while keeping your pelvis steady. Return slowly.',rows:`
Hip adduction|Machine|Seated weight stack;Standing ankle cable;Side-lying bodyweight;Resistance band
`},
 {pattern:'Hip abduction',primary:['abductors'],secondary:['glutes'],cue:'Move the thigh away from your midline while keeping your pelvis level. Return under control.',rows:`
Hip abduction|Machine|Seated weight stack;Standing plate-loaded;Standing ankle cable;Side-lying bodyweight;Standing resistance band
Clamshell|Bodyweight|Side-lying;Loop band
Lateral band walk|Bands|Band above knees;Band at ankles
`},
 {pattern:'Calf',primary:['calves'],secondary:[],cue:'Raise and lower your heels slowly through a range you can control.',rows:`
Calf raise|Machine|Standing;Seated;Donkey;Leg-press;Smith;Dumbbell;Single-leg;Plate-loaded seated;Single-leg leg-press|calf
Tibialis raise|Bodyweight|Wall-supported;Tib bar;Band
`},
 {pattern:'Biceps',primary:['biceps'],secondary:['brachialis','forearms'],cue:'Keep your upper arm steady as you bend and straighten the elbow without swinging.',rows:`
Barbell curl|Barbell|Straight bar;EZ-bar;Wide grip;Close grip;Reverse;Drag
Dumbbell curl|Dumbbell|Standing;Seated;Incline;Hammer;Cross-body hammer;Concentration;Zottman;Spider;Alternating
Cable curl|Cable|Straight bar;EZ-bar;Rope;Single-arm;Bayesian;High pulley
Seated biceps curl machine|Machine|Weight stack;Plate-loaded;Independent-arm weight stack
Preacher curl|Machine|Machine;Barbell;Dumbbell;Cable;EZ-bar;Single-arm machine|preacher
`},
 {pattern:'Triceps',primary:['triceps'],secondary:[],cue:'Control the resistance as you bend and extend your elbows. Keep the upper arm steady for isolation variations.',rows:`
Pushdown|Cable|Straight bar;EZ-bar;Rope;Single-arm;Reverse grip
Overhead triceps extension|Cable|Cable-rope;Cable-bar;Dumbbell;EZ;Machine;Single-arm dumbbell;Single-arm cable|triceps
Skull crusher|Barbell|EZ-bar;Dumbbell;Incline;Cable
Close-grip bench press|Barbell|Barbell;Smith;Dumbbell
Triceps dip|Bodyweight|Upright;Assisted;Weighted;Weight-stack assisted;Band-assisted
Seated triceps press|Machine|Weight stack;Plate-loaded
Triceps extension machine|Machine|Weight stack;Plate-loaded
JM press|Barbell|Barbell;Smith
Triceps kickback|Dumbbell|Dumbbell;Cable;Chest-supported dumbbell
`},
 {pattern:'Core',primary:['abs','otherCore'],secondary:['obliques'],cue:'Brace your trunk and move deliberately while breathing steadily. End the set if you lose position.',rows:`
Crunch|Bodyweight|Floor;Cable;Machine;Decline;Weighted;Reverse
Kneeling cable crunch|Cable|High pulley rope;High pulley straight bar
Seated abdominal crunch|Machine|Weight stack;Plate-loaded;Independent-arm weight stack
Torso rotation|Machine|Seated weight stack;Standing cable
Side bend|Dumbbell|Standing dumbbell;Low cable;45° bench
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
Forearm rotation|Dumbbell|Supported pronation;Supported supination
Gripper close|Gripper|Hand gripper;Plate-loaded gripper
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
 const types:Record<string,string>={'smith':'Smith','machine':'Machine','cable':'Cable','barbell':'Barbell','dumbbell':'Dumbbell','band':'Bands','kettlebell':'Kettlebell','bodyweight':'Bodyweight','landmine':'Landmine','trap-bar':'Trap bar','ez-bar':'EZ bar','rope':'Cable','plate-loaded':'Plate-loaded machine','weight stack':'Weight-stack machine','selectorized':'Weight-stack machine','multi-press':'Weight-stack machine','stability ball':'Stability ball','floor sliders':'Sliders'};
 const lower=label.toLowerCase().replace('weight-stack','weight stack');
 const match=Object.entries(types).sort(([a],[b])=>b.length-a.length).find(([variant])=>lower.includes(variant));
 return match?.[1]??base;
}
function musclesFor(group:Group,name:string,label:string){
 const text=(name+' '+label).toLowerCase();
 if(group.pattern==='Horizontal push'){
  if(text.includes('incline')&&!name.includes('Push-up')||text.includes('low-to-high')||name==='Push-up'&&/decline|feet-elevated/i.test(label))return ['upperChest'] as const;
  if(text.includes('decline')&&!name.includes('Push-up')||name.includes('Chest dip')||text.includes('high-to-low'))return ['lowerChest'] as const;
  if(label==='Diamond'||label==='Close-grip')return ['triceps'] as const;
 }
 if(name.includes('Lateral raise')||name.includes('Upright row'))return ['lateralDelts'] as const;
 if(/rear delt|reverse pec|face pull/i.test(name))return ['rearDelts'] as const;
 if(/shrug|prone y raise/i.test(name))return ['upperBack'] as const;
 if(name==='Lumbar extension')return ['spinalErectors'] as const;
 if(/back extension/i.test(name)&&!text.includes('reverse hyper'))return ['lowerBack'] as const;
 if(/scapular retraction/i.test(name))return ['middleBack'] as const;
 if(/kickback/i.test(name)&&group.pattern==='Hip dominant')return ['glutes'] as const;
 if(/crunch|dragon flag|v-up/i.test(name))return ['abs'] as const;
 if(/hammer|reverse.*curl|zottman/i.test(text)&&group.pattern==='Biceps')return ['brachialis','biceps'] as const;
 if(name.includes('Leg curl')||name.includes('Nordic'))return ['hamstrings'] as const;
 if(/hip thrust|glute bridge/i.test(name))return ['glutes'] as const;
 if(name==='Leg extension')return ['quads'] as const;
 if(/torso rotation|side bend|wood chop|russian twist/i.test(name))return ['obliques'] as const;
 if(name==='Plank')return label==='Side'?['obliques'] as const:['abs'] as const;
 if(/pallof/i.test(name))return ['obliques','otherCore'] as const;
 if(/dead bug|bird dog/i.test(name))return ['otherCore'] as const;
 return group.primary;
}
function holdMovement(name:string,label:string){
 return (name==='Plank'&&label!=='Shoulder tap')||['Hollow hold','Dead hang','Plate pinch'].includes(name);
}
export function workUnit(exercise:Pick<Exercise,'measure'>|undefined){
 return exercise?.measure??'reps';
}
function exerciseCue(name:string,label:string,fallback:string){
 if(name==='Kneeling cable crunch')return 'Face the high pulley from a kneeling position. Hold the attachment near your head, curl your ribs toward your pelvis, and return without sitting back.';
 if(name==='Plank'&&label!=='Shoulder tap')return 'Brace your trunk and keep your hips in line with your shoulders. Breathe steadily through the hold.';
 if(name==='Pull-up'||name==='Chin-up')return 'Grip the bar, keep your legs still, and draw your elbows down. Lower until your arms are extended again.';
 if(name==='Push-up')return 'Keep your torso steady as you lower your chest toward the support, then press back up.';
 return fallback;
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
   instructions:exerciseCue(name,label,group.cue),measure:holdMovement(name,label)?'seconds':undefined,suggestedRepRange:holdMovement(name,label)?[20,40]:group.pattern==='Power'?[2,5]:group.pattern==='Conditioning'?[1,1]:[8,12],
   suggestedRestSec:group.pattern==='Power'||group.pattern==='Knee dominant'||group.pattern==='Hip dominant'?120:75,
   limitations:group.pattern==='Conditioning'?['Log separately from resistance-training volume.']:['Set up the named variation before selecting resistance.'],
   difficulty,variants:family?variantOptions(family as keyof typeof variants):options.length>1?options.map(option=>({key:option.toLowerCase().replaceAll(' ','-'),label:option})):undefined,isBuiltin:true
  };
 });
}));
const pressMuscles:MuscleRegion[]=['upperChest','middleChest','lowerChest','frontDelts','triceps'];
const familyTargets:Record<string,MuscleRegion[]>={
 'Chest press':['middleChest','frontDelts','triceps'],'Seated horizontal chest press':['middleChest','frontDelts','triceps'],
 'Seated incline chest press':['upperChest','frontDelts','triceps'],'Seated decline chest press':['lowerChest','triceps'],
 'Adjustable multi-press':pressMuscles,'Converging chest press':pressMuscles,
 'Incline chest press with horizontal grips':['upperChest','frontDelts','triceps'],
 'Incline chest press with vertical grips':['upperChest','frontDelts','triceps'],
 'Adjustable bench':pressMuscles,
 'Shoulder press':['frontDelts','lateralDelts','triceps'],'Lateral raise':['lateralDelts'],'Shrug':['upperBack'],
 'Lat pulldown':['lats','biceps'],'Pulldown':['lats','biceps'],'Pullover':['lats'],
 'Seated row':['middleBack','upperBack','lats','biceps'],'Row':['middleBack','upperBack','lats'],'High row':['upperBack','lats'],'Low row':['middleBack','lats'],'T-bar row':['middleBack','upperBack','lats'],
 'Pec deck':['middleChest','rearDelts'],'Rear delt':['rearDelts'],
 'Leg extension':['quads'],'Seated leg curl':['hamstrings'],'Lying leg curl':['hamstrings'],'Standing leg curl':['hamstrings'],'Kneeling leg curl':['hamstrings'],
 'Leg press':['quads','glutes'],'Horizontal leg press':['quads','glutes'],'45° leg press':['quads','glutes'],
 'Hack squat':['quads','glutes'],'Pendulum squat':['quads','glutes'],'Belt squat':['quads','glutes'],
 'Hip thrust':['glutes'],'Glute kickback':['glutes'],'Hip abductor':['abductors','glutes'],'Standing hip abductor':['abductors','glutes'],'Hip adductor':['adductors'],
 'Calf raise':['calves'],'Standing calf raise':['calves'],'Seated calf raise':['calves'],'Horizontal calf press':['calves'],
 'Biceps curl':['biceps','brachialis'],'Preacher curl bench':['biceps','brachialis'],
 'Seated dip':['triceps','lowerChest'],'Triceps extension':['triceps'],'Assisted pull-up and dip':['lats','biceps','triceps','lowerChest'],
 'Ab crunch':['abs'],'Rotary torso':['obliques'],'Back extension':['lowerBack','spinalErectors','glutes','hamstrings'],
 '45° back extension bench':['lowerBack','spinalErectors','glutes','hamstrings'],'Glute-ham developer':['hamstrings','glutes','lowerBack'],'Reverse hyper':['glutes','hamstrings','lowerBack'],
 'Pull-up bar':['lats','biceps','forearms'],'Dip bars':['lowerChest','triceps'],'Captain’s chair':['abs','obliques'],
 'Exercise mat':['abs','obliques','otherCore','middleChest','glutes','abductors','adductors'],
 'Ab wheel':['abs','otherCore'],'Wrist roller':['forearms'],'Hand gripper':['forearms'],'Plate-loaded gripper':['forearms'],
 'Stability ball':['abs','otherCore','hamstrings'],'Floor sliders':['abs','otherCore','hamstrings','adductors']
};
const families={
 'Free weights':['Standard 20 kg barbell','15 kg barbell','EZ bar','Trap bar','Safety squat bar','Fixed dumbbells','Adjustable dumbbells','Kettlebells','Weight plates','Adjustable bench','Preacher curl bench'],
 Selectorized:['Chest press','Seated horizontal chest press','Seated incline chest press','Seated decline chest press','Adjustable multi-press','Converging chest press','Shoulder press','Lateral raise','Lat pulldown','Pullover','Seated row','High row','Low row','Leg extension','Seated leg curl','Lying leg curl','Standing leg curl','Leg press','Horizontal leg press','Calf raise','Standing calf raise','Seated calf raise','Horizontal calf press','Pec deck','Rear delt','Biceps curl','Triceps extension','Seated dip','Assisted pull-up and dip','Ab crunch','Rotary torso','Back extension','Hip abductor','Hip adductor','Glute kickback','Hip thrust'],
 'Plate loaded':['Hack squat','Pendulum squat','Belt squat','Leg press','45° leg press','Horizontal leg press','Chest press','Seated incline chest press','Seated decline chest press','Incline chest press with horizontal grips','Incline chest press with vertical grips','Shoulder press','Lateral raise','Row','High row','Low row','T-bar row','Pulldown','Pullover','Shrug','Biceps curl','Triceps extension','Seated dip','Leg extension','Standing leg curl','Kneeling leg curl','Hip thrust','Glute kickback','Standing hip abductor','Seated calf raise','Standing calf raise','Ab crunch','Plate-loaded gripper'],
 Cable:['Single adjustable pulley','Dual adjustable pulley','Cable crossover','Functional trainer','Lat pulldown and low row combo','High pulley with rope','Low pulley with ankle cuff'],
 Bodyweight:['Exercise mat','Pull-up bar','Dip bars','Captain’s chair','Push-up handles','Gymnastic rings'],
 Specialty:['45° back extension bench','Stability ball','Floor sliders','Hand gripper','Smith machine','Landmine','Belt squat','Glute-ham developer','Reverse hyper','Sled','Rower','Air bike','Bodyweight station','Suspension trainer','Resistance bands','Treadmill','Elliptical','Exercise bike','Stair climber','Battle ropes','Jump rope','Ab wheel','Wrist roller']
};
const multiUse=/dumbbell|barbell|kettlebell|weight plates|smith machine|pulley|crossover|functional trainer|resistance bands|suspension trainer/i;
export const equipmentLibrary:Equipment[]=Object.entries(families).flatMap(([category,names])=>names.map(name=>{
 const regions=familyTargets[name]??(multiUse.test(name)?[]:undefined);
 const match=exerciseLibrary.find(exercise=>exercise.name.toLowerCase().startsWith(name.toLowerCase()));
 return {
 id:'FAMILY-'+(category+'-'+name).toLowerCase().replace(/[^a-z0-9]+/g,'-'),
 name,category,primaryMuscle:regions?.[0]??match?.primaryMuscles[0]??'otherCore',
 secondaryMuscles:regions?.slice(1)??[],movementPattern:match?.movementPattern??'Multiple',
 resistanceMechanism:category==='Selectorized'?'Pin-selected weight stack':category==='Plate loaded'?'Weight plates':category,
 weightIncrement:0,unit:'kg',recordingMode:'total',configuration:'bilateral',notes:'',isBuiltin:true
 };
}));

export function equipmentTargets(item:Equipment,muscle:MuscleRegion){
 if(multiUse.test(item.name)&&item.isBuiltin)return true;
 return item.primaryMuscle===muscle||item.secondaryMuscles.includes(muscle);
}

export function equipmentForExercise(exercise:Exercise){
 const type=exercise.equipmentType.toLowerCase();
 const gear=equipmentLibrary.filter(item=>{
  if(type==='weight-stack machine')return item.category==='Selectorized';
  if(type==='plate-loaded machine')return item.category==='Plate loaded';
  if(type==='machine')return item.category==='Selectorized'||item.category==='Plate loaded';
  if(type==='cable')return item.category==='Cable';
  if(type==='bodyweight')return item.category==='Bodyweight';
  if(type==='bands')return /resistance band/i.test(item.name);
  if(type==='suspension')return /suspension/i.test(item.name);
  return item.name.toLowerCase().includes(type);
 });
 const relevant=gear.filter(item=>exercise.primaryMuscles.some(muscle=>equipmentTargets(item,muscle)));
 return relevant.length?relevant:gear;
}
