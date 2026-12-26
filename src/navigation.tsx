import {useEffect,useState} from 'react';
import {areaTone} from './menu-colors';
import {CalendarDays,ChartNoAxesCombined,Dumbbell,House,UserRound} from 'lucide-react';

export const navigation=[{page:'Home',icon:House},{page:'Program',icon:CalendarDays},{page:'Workout',icon:Dumbbell},{page:'Progress',icon:ChartNoAxesCombined},{page:'Profile',icon:UserRound}] as const;
type Page=typeof navigation[number]['page'];
export const sections={
 Program:['Plan','Gym equipment','Changes'],
 Progress:['Overview','Muscles','Photos'],
 Profile:['Training','Settings','Data']
} as const;
type Section=typeof sections[keyof typeof sections][number];
interface Route {page:Page;section?:Section}

const slug=(value:string)=>value.toLowerCase().replaceAll(' ','-');
function routeFor(page:Page,section?:Section):Route{
 const choices:readonly Section[]=page in sections?sections[page as keyof typeof sections]:[];
 return {page,section:section&&choices.includes(section)?section:choices[0]};
}
function readRoute(){
 const [tab,sub]=window.location.hash.slice(1).split('/');
 const page=navigation.find(item=>slug(item.page)===tab)?.page??'Home';
 const section=Object.values(sections).flat().find(item=>slug(item)===sub);
 return routeFor(page,section);
}
export function useNavigation(){
 const [route,setRoute]=useState(readRoute);
 useEffect(()=>{
  const sync=()=>setRoute(readRoute());
  window.addEventListener('popstate',sync);
  window.addEventListener('hashchange',sync);
  return ()=>{
   window.removeEventListener('popstate',sync);
   window.removeEventListener('hashchange',sync);
  };
 },[]);
 useEffect(()=>{window.scrollTo(0,0)},[route.page,route.section]);

 function go(page:Page,section?:Section){
  const next=routeFor(page,section);
  if(next.page===route.page&&next.section===route.section){window.scrollTo(0,0);return}
  const hash='#'+slug(page)+(next.section?'/'+slug(next.section):'');
  window.history.pushState(null,'',hash);
  setRoute(next);
 }
 return {route,go};
}
export function SectionNav<T extends readonly Section[]>({label,items,current,onChange}:{label:string;items:T;current?:Section;onChange:(section:T[number])=>void}){
 return <nav className="section-nav" aria-label={label}>
  {items.map(item=><button data-tone={areaTone[item]} key={item} type="button" aria-current={item===current?'page':undefined} onClick={()=>onChange(item)}>{item}</button>)}
 </nav>;
}
