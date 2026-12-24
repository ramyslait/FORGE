const push=['Horizontal push','Vertical push','Triceps'];
const pull=['Horizontal pull','Vertical pull','Biceps','Grip'];
const legs=['Knee dominant','Hip dominant','Calf','Hip adduction','Hip abduction'];
const chest=['Horizontal push'];
const back=['Horizontal pull','Vertical pull'];
const shoulders=['Vertical push'];
const arms=['Biceps','Triceps','Grip'];
const upper=[...chest,...back,...shoulders,...arms];
const full=['Knee dominant','Horizontal push','Horizontal pull','Hip dominant','Vertical pull','Core','Calf','Biceps','Triceps','Vertical push','Grip','Hip adduction','Hip abduction'];

interface Day {
 name:string;
 patterns:string[];
 strength?:boolean;
}
const day=(name:string,patterns:string[]):Day=>({name,patterns});
const whole=day('Full body',full);
const upperDay=day('Upper body',upper);
const lowerDay=day('Lower body',legs);
const ppl=[day('Push',push),day('Pull',pull),day('Legs',legs)];
const arnold=[day('Chest & back',[...chest,...back]),day('Shoulders & arms',[...shoulders,...arms]),day('Legs',legs)];
const power=[
 {name:'Upper strength',patterns:[...chest,...back,...shoulders,...arms],strength:true},
 {name:'Lower strength',patterns:legs,strength:true}
];
const paired=[day('Chest & triceps',[...chest,'Triceps']),day('Back & biceps',[...back,'Biceps','Grip'])];
const opposite=[day('Chest & biceps',[...chest,'Biceps']),day('Back & triceps',[...back,'Triceps'])];
const legsShoulders=day('Legs & shoulders',['Knee dominant',...shoulders,'Hip dominant','Calf','Hip adduction','Hip abduction']);
const fourDay=[day('Legs',legs),day('Shoulders & core',[...shoulders,'Core'])];

export const splitDays={
 'Full Body':[whole],
 'Upper/Lower':[upperDay,lowerDay],
 PPL:ppl,
 'Body Part':[day('Chest',chest),day('Back',back),day('Legs',legs),day('Arms',['Triceps','Biceps','Grip']),day('Shoulders & core',[...shoulders,'Core'])],
 'Push/Pull':[day('Push + quads',['Knee dominant',...push,'Calf','Hip adduction']),day('Pull + hamstrings',['Hip dominant',...pull,'Hip abduction'])],
 'Torso/Limbs':[day('Torso',[...chest,...back,...shoulders,'Core']),day('Limbs',['Knee dominant',...arms,'Hip dominant',...legs.slice(2)])],
 'Front/Back':[day('Front',[...chest,'Knee dominant',...shoulders,'Biceps','Core','Hip adduction']),day('Back',[...back,'Hip dominant','Triceps','Calf','Grip','Hip abduction'])],
 'Arnold':arnold,
 'Upper/Lower/Full Body':[upperDay,lowerDay,whole],
 'Chest & triceps / Back & biceps':[...paired,legsShoulders],
 'Chest & biceps / Back & triceps':[...opposite,legsShoulders],
 'PPL + Upper':[...ppl,upperDay],
 'Four-day classic':[...paired,...fourDay],
 'Four-day opposite pairs':[...opposite,...fourDay],
 PHUL:[...power,day('Upper size',[...back,...chest,...shoulders,...arms]),day('Lower size',['Hip dominant','Knee dominant',...legs.slice(2)])],
 'Upper/Lower + PPL':[upperDay,lowerDay,...ppl],
 'PPL + Upper/Lower':[...ppl,upperDay,lowerDay],
 PHAT:[...power,day('Back & shoulders',[...back,...shoulders]),day('Legs – size',['Hip dominant','Knee dominant',...legs.slice(2)]),day('Chest & arms',[...chest,...arms])],
 'PPL + Arnold':[...ppl,...arnold]
} satisfies Record<string,Day[]>;

export type BuiltInSplit=keyof typeof splitDays;
export const splits=Object.keys(splitDays) as BuiltInSplit[];
export const weekdayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export function sessionName(template:import('./model').SessionTemplate,program:import('./model').Program){
 const slot=template.weekday===undefined?'Rotation '+((template.rotationSlot??0)+1):weekdayNames[template.weekday];
 const days=program.split==='Custom'?undefined:splitDays[program.split];
 const focus=template.focus??days?.[program.sessions.indexOf(template)%days.length]?.name;
 return focus?focus+' · '+slot:slot;
}
