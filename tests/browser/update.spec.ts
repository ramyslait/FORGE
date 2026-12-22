import {expect,test,devices} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';

test('an offline-capable update waits for approval and retains local data',async({browser})=>{
 let revision=1;
 const projectPath=process.env.FORGE_TEST_BASE||'/';
 const root=resolve('dist');
 const mime:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
 const server=createServer(async(request,response)=>{
  try{
   const url=new URL(request.url??'/','http://localhost');
   if(!url.pathname.startsWith(projectPath)){response.writeHead(404).end();return}
   const file=url.pathname.slice(projectPath.length)||'index.html';
   const path=resolve(root,file);
   if(!path.startsWith(root+(/win32/.test(process.platform)?'\\':'/'))){response.writeHead(404).end();return}
   const data=await readFile(path);
   const content=file==='sw.js'?data.toString().replace(/const cacheName=([^;]+);/,`const cacheName=$1+'-test-${revision}';`):data;
   response.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(content);
  }catch{response.writeHead(404).end()}
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address();
 if(!address||typeof address==='string')throw Error('Test server failed to bind.');
 const context=await browser.newContext({...devices['iPhone 15']});
 try{
  await context.addInitScript(()=>{
   const original=window.matchMedia.bind(window);
   window.matchMedia=query=>query==='(display-mode: standalone)'?new Proxy(original(query),{get(target,key){
    if(key==='matches')return true;
    const result=Reflect.get(target,key,target);
    return typeof result==='function'?result.bind(target):result;
   }}):original(query);
  });
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:'+address.port+projectPath);
  await expect(page.getByText(/Safari tab data can be evicted/)).toHaveCount(0);
  await page.getByLabel('Username').fill('Update fixture');
  await page.getByLabel('Birthday').fill('1995-02-01');
  await page.getByLabel('Height (cm)').fill('170');
  await page.getByLabel('Bodyweight (kg)').fill('70');
  await page.getByRole('button',{name:'Create profile'}).click();
  await expect(page.getByText('Welcome, Update fixture.')).toBeVisible();
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  revision=2;
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
  await page.waitForFunction(async()=>Boolean((await navigator.serviceWorker.ready).waiting));
  await expect(page.getByText('Update available',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Reload',exact:true}).click();
  await expect(page.getByText('Update available',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Welcome, Update fixture.')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Welcome, Update fixture.')).toBeVisible();
 }finally{await context.close();await new Promise<void>(resolve=>server.close(()=>resolve()))}
});
