import {useEffect,useRef} from 'react';
import {muscleLabel,type MuscleRegion} from './model';

type Shape=[MuscleRegion,string];
const bothSides=(entries:Shape[]):Shape[]=>entries.flatMap(([region,path])=>[[region,path],[region,'mirror:'+path]]);
const common:Shape[]=bothSides([
 ['lateralDelts','M54 38 Q46 37 41 49 L44 58 L56 50 Z'],
 ['forearms','M38 79 L46 81 L38 118 L31 116 Z']
]);
const front:Shape[]=[...common,...bothSides([
 ['frontDelts','M56 42 L56 52 L48 63 L43 58 Z'],
 ['upperChest','M61 44 L79 50 L78 57 L57 53 Z'],
 ['middleChest','M57 55 L78 59 L78 68 Q66 70 56 63 Z'],
 ['lowerChest','M56 65 Q66 73 78 70 L78 76 Q63 79 56 70 Z'],
 ['biceps','M44 61 L52 61 L49 76 L42 77 Z'],
 ['brachialis','M40 70 L43 70 L42 78 L38 79 Z'],
 ['obliques','M56 74 L66 79 L65 104 L58 110 L54 90 Z'],
 ['quads','M58 113 L75 112 L73 148 L65 168 L54 158 L52 137 Z'],
 ['adductors','M77 115 L80 123 L76 154 L70 166 L72 150 Z'],
 ['calves','M54 174 L62 175 L60 199 L55 211 L51 195 Z']
 ]),['abs','M68 79 L92 79 L94 104 L80 117 L66 104 Z']];
const back:Shape[]=[...common,...bothSides([
 ['rearDelts','M46 53 L56 44 L61 47 L55 58 L47 65 Z'],
 ['upperBack','M60 43 L74 32 L79 43 L77 62 L59 53 Z'],
 ['middleBack','M59 55 L77 64 L78 78 L61 69 Z'],
 ['lats','M58 58 L62 71 L74 80 L71 94 L56 90 L52 75 Z'],
 ['lowerBack','M70 81 L73 82 L73 102 L70 107 L67 97 Z'],
 ['spinalErectors','M74 81 L79 80 L79 100 L74 101 Z'],
 ['triceps','M44 63 L51 65 L49 78 L39 78 Z'],
 ['abductors','M55 99 L62 102 L58 117 L51 130 L51 113 Z'],
 ['glutes','M63 102 L76 105 L78 116 L72 126 L56 119 Z'],
 ['hamstrings','M55 124 L72 129 L74 144 L66 169 L55 162 L51 145 Z'],
 ['calves','M54 174 L66 174 L62 190 L58 210 L52 211 L50 190 Z']
 ]),['otherCore','M75 104 L80 100 L85 104 L82 118 L78 118 Z']];
const outline='M70 29 Q67 20 67 15 Q66 2 80 2 Q94 2 93 15 Q93 20 90 29 L93 34 Q109 35 121 44 Q125 48 129 74 Q139 105 143 125 L137 128 L130 122 L121 98 L113 78 L108 81 L109 109 Q116 130 110 149 L106 168 L110 199 L106 218 L111 224 L98 226 L95 219 L91 193 L92 173 L85 147 L80 127 L75 147 L68 173 L69 193 L65 219 L62 226 L49 224 L54 218 L50 199 L54 168 L50 149 Q44 130 51 109 L52 81 L47 78 L39 98 L30 122 L23 128 L17 125 Q21 105 31 74 Q35 48 39 44 Q51 35 67 34 Z';

export function MuscleMap({side,selected,onSelect,colors}:{side:'Front'|'Back';selected:MuscleRegion;onSelect:(muscle:MuscleRegion)=>void;colors:Partial<Record<MuscleRegion,string>>}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const paths=useRef<{region:MuscleRegion;path:Path2D}[]>([]);
 useEffect(()=>{
  const context=canvas.current?.getContext('2d');if(!context)return;
  context.setTransform(2,0,0,2,0,0);context.clearRect(0,0,160,230);
  context.fillStyle='#41473d';context.fill(new Path2D(outline));
  paths.current=(side==='Front'?front:back).map(([region,commands])=>{
   const path=new Path2D();
   if(commands.startsWith('mirror:'))path.addPath(new Path2D(commands.slice(7)),new DOMMatrix([-1,0,0,1,160,0]));
   else path.addPath(new Path2D(commands));
   context.fillStyle=colors[region]??'#656d60';
   context.fill(path);context.strokeStyle=region===selected?'#fff':'#222720';context.lineWidth=region===selected?1.6:0.5;
   context.stroke(path);
   return {region,path};
  });
 },[side,selected,colors]);
 return <canvas width={320} height={460} ref={canvas} role="img" aria-label={side+' muscle diagram. Selected '+muscleLabel(selected)+'. Use the muscle menu for keyboard selection.'}
  onClick={event=>{
   const bounds=event.currentTarget.getBoundingClientRect(),context=event.currentTarget.getContext('2d');
   const x=(event.clientX-bounds.left)/bounds.width*320,y=(event.clientY-bounds.top)/bounds.height*460;
   const hit=[...paths.current].reverse().find(item=>context?.isPointInPath(item.path,x,y));if(hit)onSelect(hit.region);
  }}/>;
}
