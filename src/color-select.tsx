import {Children,isValidElement,useId,useLayoutEffect,useRef,useState,type ComponentProps,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronDown,X} from 'lucide-react';
import {optionGrade,optionTone,type Tone} from './menu-colors';

type Props=ComponentProps<'select'>&{tone?:Tone;optionTones?:Record<string,Tone>};
type Choice={value:string;label:string;disabled:boolean;group?:string;tone:Tone;index:number;grade:number};
function choicesOf(children:ReactNode,tone?:Tone,optionTones?:Record<string,Tone>){
 const choices:Choice[]=[];
 function collect(nodes:ReactNode,group?:string,disabled=false){
  Children.forEach(nodes,node=>{
   if(!isValidElement<ComponentProps<'option'>&{label?:string}>(node))return;
   if(node.type==='optgroup'){
    collect(node.props.children,node.props.label,node.props.disabled);
   }else if(node.type==='option'){
    const label=Children.toArray(node.props.children).join('');
    const value=String(node.props.value??label);
    const index=choices.length;
    choices.push({label,value,index,group,disabled:disabled||!!node.props.disabled,tone:optionTones?.[value]??optionTone(value,index,tone),grade:optionGrade(value,index,group)});
   }
  });
 }
 collect(children);
 return choices;
}

export function ColorSelect({children,tone,optionTones,multiple,value,...props}:Props){
 const select=useRef<HTMLSelectElement>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const titleId=useId();
 const [open,setOpen]=useState(false);
 const [title,setTitle]=useState('');
 const [query,setQuery]=useState('');
 const choices=choicesOf(children,tone,optionTones);
 const selected=choices.filter(item=>Array.isArray(value)?value.includes(item.value):item.value===String(value));
 const active=selected[0]??choices[0];
 const visible=choices.filter(item=>item.label.toLowerCase().includes(query.trim().toLowerCase()));
 useLayoutEffect(()=>{
  const node=dialog.current;
  if(!open||!node)return;
  node.showModal();
  const initial=node.querySelector<HTMLButtonElement>('[aria-pressed=true]:not(:disabled)')??node.querySelector<HTMLButtonElement>('.menu-option:not(:disabled)');
  initial?.focus({preventScroll:true});
  initial?.scrollIntoView({block:'nearest'});
 },[open]);
 function show(){
  if(!select.current||props.disabled||dialog.current?.open)return;
  setTitle(select.current.labels?.[0]?.firstChild?.textContent?.trim()||'Choose an option');
  setQuery('');
  setOpen(true);
 }
 function close(){
  dialog.current?.close();
  setOpen(false);
  select.current?.focus({preventScroll:true});
 }
 function choose(item:Choice){
  const control=select.current;
  if(!control||item.disabled)return;
  const option=control.options[item.index];
  if(!multiple)close();
  if(multiple)option.selected=!option.selected;
  else control.selectedIndex=item.index;
  control.dispatchEvent(new Event('change',{bubbles:true}));
 }
 return <span className="color-select" data-tone={active?.tone??tone} data-grade={active?.grade}>
  <select {...props} ref={select} value={value} multiple={multiple} aria-haspopup="dialog" aria-expanded={open}
   onClick={event=>{event.preventDefault();show()}}
   onKeyDown={event=>{
    if(['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
     event.preventDefault();show();
    }
   }}>{children}</select>
  <span className="select-face" aria-hidden="true" onPointerDown={event=>event.preventDefault()} onClick={event=>{
   event.preventDefault();event.stopPropagation();select.current?.focus({preventScroll:true});show();
  }}>
   {multiple&&selected.length?<span className="selected-values">{selected.map(item=>
    <span key={item.index} data-tone={item.tone} data-grade={item.grade}>{item.label}</span>
   )}</span>:<span>{multiple?'Choose options':active?.label}</span>}
   <ChevronDown size={17}/>
  </span>
  {open&&createPortal(<dialog ref={dialog} className="color-menu" aria-labelledby={titleId} onClose={()=>{setOpen(false);select.current?.focus({preventScroll:true})}}
   onClick={event=>{if(event.target===event.currentTarget)close()}}>
   <div className="menu-content">
    <div className="spread"><h2 id={titleId}>{title}</h2><button type="button" className="quiet" aria-label="Close options" onClick={close}><X size={20}/></button></div>
    {choices.length>12&&<input type="search" aria-label="Filter options" placeholder="Filter options" value={query} onChange={event=>setQuery(event.target.value)}/>}
    <div className="menu-options" onKeyDown={event=>{
     const keys=['ArrowUp','ArrowDown','Home','End'];
     if(!keys.includes(event.key))return;
     event.preventDefault();
     const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
     const index=buttons.indexOf(event.target as HTMLButtonElement);
     const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:index+(event.key==='ArrowUp'?-1:1);
     buttons[Math.max(0,Math.min(next,buttons.length-1))]?.focus();
    }}>
     {visible.map((item,i)=><div key={item.index}>
      {item.group&&item.group!==visible[i-1]?.group&&<h3 className="menu-group">{item.group}</h3>}
      <button type="button" className="menu-option" disabled={item.disabled} data-tone={item.tone} data-grade={item.grade}
       aria-pressed={selected.includes(item)} onClick={()=>choose(item)}>
       <span>{item.label}</span>{selected.includes(item)&&<Check size={18}/>}
      </button>
     </div>)}
     {!visible.length&&<p className="muted">No matching options.</p>}
    </div>
    {multiple&&<button type="button" className="primary" onClick={close}>Done · {selected.length} selected</button>}
   </div>
  </dialog>,document.body)}
 </span>;
}
