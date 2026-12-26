export const muscleGroups={
 Chest:['upperChest','middleChest','lowerChest'],
 Back:['lats','upperBack','middleBack','lowerBack'],
 Shoulders:['frontDelts','lateralDelts','rearDelts'],
 Arms:['biceps','triceps','brachialis','forearms'],
 Legs:['quads','hamstrings','glutes','calves','adductors','abductors'],
 Core:['abs','obliques','spinalErectors','otherCore']
} as const;
export type Group=keyof typeof muscleGroups;
export type MuscleRegion=typeof muscleGroups[Group][number];
export type MuscleKey=Group|MuscleRegion;
export const groups=Object.keys(muscleGroups) as Group[];
export const muscles:MuscleRegion[]=groups.flatMap(group=>[...muscleGroups[group]]);
export const muscleLabel=(muscle:MuscleKey)=>muscle==='lateralDelts'?'Side Delts':muscle==='quads'?'Quadriceps':
 muscle.replace(/([A-Z])/g,' $1').trim().replace(/^./,letter=>letter.toUpperCase());
export const priorityLabels={highest:'Highest',high:'High',normal:'Normal',low:'Low',none:'Not training directly'} as const;
export type Priority=keyof typeof priorityLabels;
// Old rankings break ties only within High. Editing that muscle replaces the entry.
export type PriorityConfig=Partial<Record<MuscleKey,Priority|{level:'high';legacyRank:number}>>;
type Goals={musclePriorities:PriorityConfig};
const parent=new Map<MuscleRegion,Group>();
for(const group of groups)for(const muscle of muscleGroups[group])parent.set(muscle,group);
export const parentOf=(muscle:MuscleRegion)=>parent.get(muscle)!;
export const level=(entry:PriorityConfig[MuscleKey])=>typeof entry==='object'?entry.level:entry;
export function effectivePriority(profile:Goals,muscle:MuscleRegion):Priority{
 return level(profile.musclePriorities[muscle])??level(profile.musclePriorities[parentOf(muscle)])??'normal';
}
const priorityWeight={highest:3,high:2,normal:0,low:-1,none:-2};
export function priorityScore(profile:Goals,muscle:MuscleRegion){
 const selection=profile.musclePriorities[muscle];
 const weight=priorityWeight[effectivePriority(profile,muscle)];
 return typeof selection==='object'?weight+1/(2+selection.legacyRank):weight;
}
export const isFocus=(profile:Goals,muscle:MuscleRegion)=>priorityScore(profile,muscle)>0;
export function priorities(profile:Goals){
 return muscles.filter(muscle=>isFocus(profile,muscle)).sort((a,b)=>priorityScore(profile,b)-priorityScore(profile,a));
}
export function importance(profile:Goals,exercise:{primaryMuscles:MuscleRegion[]}){
 return Math.max(-2,...exercise.primaryMuscles.map(muscle=>priorityScore(profile,muscle)));
}
export function allowsDirect(profile:Goals,exercise:{primaryMuscles:MuscleRegion[]}){
 return exercise.primaryMuscles.every(muscle=>effectivePriority(profile,muscle)!=='none');
}
export function prioritySummary(profile:Goals,key:MuscleKey){
 if(parent.has(key as MuscleRegion))return priorityLabels[effectivePriority(profile,key as MuscleRegion)];
 const levels=new Set(muscleGroups[key as Group].map(muscle=>effectivePriority(profile,muscle)));
 return levels.size===1?priorityLabels[[...levels][0]]:'Mixed';
}
export function validatePriorities(config:PriorityConfig){
 if(!config||typeof config!=='object'||Array.isArray(config))throw Error('Invalid muscle priorities.');
 for(const [key,value] of Object.entries(config)){
  const validKey=groups.includes(key as Group)||parent.has(key as MuscleRegion);
  const valid=typeof value==='string'?Object.hasOwn(priorityLabels,value):
   !!value&&value.level==='high'&&Number.isInteger(value.legacyRank)&&value.legacyRank>=0&&parent.has(key as MuscleRegion);
  if(!validKey||!valid)throw Error('Invalid muscle priorities.');
 }
}

export function migratePriorities<T extends Goals>(profile:T&{priorityOrder?:MuscleRegion[]}):T{
 const {priorityOrder,...saved}=profile;
 const config={...profile.musclePriorities};
 validatePriorities(config);
 // The v4 form wrote every region, including untouched Normal defaults.
 const fullLegacyMap=!Object.hasOwn(config,'spinalErectors')&&muscles.filter(muscle=>muscle!=='spinalErectors').every(muscle=>Object.hasOwn(config,muscle));
 const legacy=priorityOrder!==undefined||fullLegacyMap&&!groups.some(group=>Object.hasOwn(config,group));
 if(legacy){
  for(const muscle of muscles)if(config[muscle]==='normal'&&!Object.hasOwn(config,parentOf(muscle)))delete config[muscle];
  if(config.lowerBack&&config.spinalErectors===undefined&&!Object.hasOwn(config,'Core'))config.spinalErectors=config.lowerBack;
 }
 if(priorityOrder!==undefined){
  if(!Array.isArray(priorityOrder)||priorityOrder.some(muscle=>!parent.has(muscle))||new Set(priorityOrder).size!==priorityOrder.length)throw Error('Invalid muscle ranking.');
  priorityOrder.forEach((muscle,legacyRank)=>{
   if(config[muscle]==='high'||!Object.hasOwn(profile.musclePriorities,muscle)&&!Object.hasOwn(config,parentOf(muscle)))config[muscle]={level:'high',legacyRank};
  });
 }
 return {...saved,musclePriorities:config} as T;
}
