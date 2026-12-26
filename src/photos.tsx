import {optionTone} from './menu-colors';
import {ColorSelect} from './color-select';
import {useEffect,useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {db} from './db';
import {id,type ProgressPhoto} from './model';

export function photoDimensions(width:number,height:number){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('Choose a readable image.');
 const scale=Math.min(1,1600/Math.max(width,height));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export async function downscalePhoto(file:File){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;
  await image.decode();
  const dimensions=photoDimensions(image.naturalWidth,image.naturalHeight);
  const canvas=document.createElement('canvas');
  canvas.width=dimensions.width;canvas.height=dimensions.height;
  const context=canvas.getContext('2d');
  if(!context)throw Error('Image conversion is unavailable.');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.8));
  if(!blob)throw Error('Could not save the image as JPEG.');
  return {...dimensions,blob};
 }finally{URL.revokeObjectURL(url)}
}
function PhotoImage({photo}:{photo:ProgressPhoto}){
 const [url,setUrl]=useState('');
 useEffect(()=>{const url=URL.createObjectURL(photo.blob);setUrl(url);return()=>URL.revokeObjectURL(url)},[photo.blob]);
 return url?<img src={url} alt={photo.category+' progress photo, '+photo.date} width={photo.width} height={photo.height} loading="lazy"/>:null;
}
const currentDay=()=>new Date().toLocaleDateString('en-CA');
export function Photos(){
 const photos=useLiveQuery(()=>db.photos.orderBy('date').reverse().toArray(),[],[]);
 const [category,setCategory]=useState<ProgressPhoto['category']>('front');
 const [date,setDate]=useState(currentDay);
 const [notes,setNotes]=useState('');
 const [file,setFile]=useState<File>();
 const [key,setKey]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [compare,setCompare]=useState<string[]>([]);
 const [confirm,setConfirm]=useState('');
 return <section className="panel stack">
  <h2>Physique photos</h2>
  <details data-tone="violet"><summary>Add a photo</summary><form className="inner stack" onSubmit={async event=>{
   event.preventDefault();if(!file||busy)return;
   setBusy(true);setError('');
   try{const image=await downscalePhoto(file);await db.photos.add({id:id(),date,category,notes,...image});setFile(undefined);setNotes('');setKey(value=>value+1)}
   catch{setError('Could not save the image. Try a JPEG or PNG with enough free device storage.')}
   finally{setBusy(false)}
  }}>
   <label>Camera or photo library<input required key={key} type="file" accept="image/*" onChange={event=>setFile(event.target.files?.[0])}/></label>
   <div className="columns"><label>Photo date<input required type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><label>View<ColorSelect value={category} onChange={event=>setCategory(event.target.value as ProgressPhoto['category'])}><option>front</option><option>side</option><option>back</option></ColorSelect></label></div>
   <label>Photo notes<input value={notes} onChange={event=>setNotes(event.target.value)}/></label>
   <button className="primary" disabled={busy||!file}>Save photo</button>
  </form></details>
  {error&&<p role="alert" className="notice">{error}</p>}
  {compare.length===2&&<div className="columns photo-compare" aria-label="Photo comparison">{compare.map(photoId=>{const photo=photos.find(item=>item.id===photoId);return photo&&<figure key={photo.id}><PhotoImage photo={photo}/><figcaption>{photo.date} · {photo.category}</figcaption></figure>})}</div>}
  {!photos.length&&<p className="muted">Add a photo to start your timeline. Select two photos to compare them.</p>}
  {photos.map(photo=><details data-tone={optionTone(photo.category,0)} key={photo.id} className="list-item"><summary>{photo.date} · {photo.category}</summary><PhotoImage photo={photo}/>{photo.notes&&<p>{photo.notes}</p>}
   <div className="chips"><button aria-pressed={compare.includes(photo.id)} onClick={()=>setCompare(current=>current.includes(photo.id)?current.filter(item=>item!==photo.id):[...current.slice(-1),photo.id])}>Compare</button>
   <button onClick={()=>setConfirm(confirm===photo.id?'':photo.id)}>{confirm===photo.id?'Cancel':'Delete photo'}</button>
   {confirm===photo.id&&<button onClick={async()=>{try{await db.photos.delete(photo.id);setCompare(current=>current.filter(item=>item!==photo.id));setConfirm('')}catch(error){setError((error as Error).message)}}}>Confirm deletion</button>}</div>
  </details>)}
 </section>;
}
