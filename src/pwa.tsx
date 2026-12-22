import {useEffect,useState} from 'react';
import {Download} from 'lucide-react';
export function PwaStatus({showInstall=true}:{showInstall?:boolean}){
 const mode=window.matchMedia('(display-mode: standalone)');
 const [standalone,setStandalone]=useState(mode.matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
 const [waiting,setWaiting]=useState<ServiceWorker>();
 const [error,setError]=useState(false);
 useEffect(()=>{
  const change=(event:MediaQueryListEvent)=>setStandalone(event.matches);
  mode.addEventListener('change',change);
  let active=true;
  let reload=false;
  const controller=()=>{if(reload)window.location.reload()};
  navigator.serviceWorker?.addEventListener('controllerchange',controller);
  if(import.meta.env.PROD&&'serviceWorker' in navigator){
   const url=new URL(import.meta.env.BASE_URL+'sw.js',document.baseURI);
   navigator.serviceWorker.register(url).then(registration=>{
    const update=()=>{if(active&&registration.waiting&&navigator.serviceWorker.controller)setWaiting(registration.waiting)};
    update();
    registration.addEventListener('updatefound',()=>registration.installing?.addEventListener('statechange',update));
   }).catch(()=>{if(active)setError(true)});
  }
  window.addEventListener('forge-update',()=>{reload=true},{once:true});
  return ()=>{active=false;mode.removeEventListener('change',change);navigator.serviceWorker?.removeEventListener('controllerchange',controller)};
 },[]);
 return <>
  {showInstall&&!standalone&&<aside className="install"><Download size={17}/><span>Safari tab data can be evicted. In Safari, tap <strong>Share → Add to Home Screen</strong>.</span></aside>}
  {waiting&&<aside className="notice spread"><span>Update available</span><button onClick={()=>{window.dispatchEvent(new Event('forge-update'));waiting.postMessage('SKIP_WAITING')}}>Reload</button></aside>}
  {error&&<aside className="notice" role="alert">Offline setup failed. Reload while connected to finish installation.</aside>}
 </>;
}
