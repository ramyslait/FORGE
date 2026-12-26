import {muscles,parentOf,type Group,type MuscleRegion} from './muscle-priorities';

export const tones=['blue','amber','teal','violet','coral','lime','pink','cyan'] as const;
export type Tone=typeof tones[number];
export const toneAt=(index:number)=>tones[index%tones.length];
export const groupTone:Record<Group,Tone>={Chest:'coral',Back:'blue',Shoulders:'violet',Arms:'amber',Legs:'teal',Core:'pink'};
export const areaTone:Record<string,Tone>={
 Home:'lime',Program:'blue',Workout:'amber',Progress:'teal',Profile:'violet',
 Plan:'blue','Gym equipment':'amber',Changes:'pink',Overview:'teal',Muscles:'coral',Photos:'violet',
 Training:'violet',Settings:'blue',Data:'amber'
};
const values:Record<string,Tone>={
 ...groupTone,highest:'coral',high:'amber',normal:'teal',low:'blue',none:'violet',
 working:'blue',warmup:'teal',drop:'violet',failure:'coral',
 easier:'teal','as expected':'blue',harder:'coral',current:'amber',historical:'blue','medical-restriction':'coral',
 kg:'blue',lb:'amber',total:'teal','per-side':'violet',bilateral:'blue',unilateral:'amber',
 maintain:'teal',bulk:'blue',cut:'coral',variable:'teal',fixed:'blue',mixed:'violet',
 front:'blue',side:'amber',back:'teal',dark:'violet',light:'amber',system:'teal'
};
export function optionTone(value:string,index:number,fallback?:Tone):Tone{
 if(!value)return fallback??'cyan';
 if(muscles.includes(value as MuscleRegion))return groupTone[parentOf(value as MuscleRegion)];
 return values[value]??toneAt(index);
}
export function optionGrade(value:string,index:number,group?:string){
 if(muscles.includes(value as MuscleRegion)){
  const siblings=muscles.filter(muscle=>parentOf(muscle)===parentOf(value as MuscleRegion));
  return siblings.indexOf(value as MuscleRegion);
 }
 return group?index%6:Math.floor(index/tones.length)%6;
}
