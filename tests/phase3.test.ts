import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {ForgeDB} from '../src/db';
import {performance,queueProposal,resolveProposal,sessionSignals,visibleProposals,volumeRows} from '../src/adaptation';
import {seed} from './inventory-fixture';
import {recommendSplit} from '../src/split-advice';
import {generateProgram} from '../src/engine';
import {muscles,type Profile,type ProgramProposal,type SetRecord,type WorkoutSession} from '../src/model';
const now=new Date();
const timestamp=new Date(now.getTime()-60000).toISOString();
const profile:Profile={id:'profile',username:'Test',birthday:'1995-01-01',heightCm:170,weightKg:70,experience:'beginner',goal:'maintain',availabilityMode:'variable',daysPerWeek:3,musclePriorities:Object.fromEntries(muscles.map(muscle=>[muscle,'normal'])) as Profile['musclePriorities'],createdAt:timestamp,updatedAt:timestamp};
const row:SetRecord={id:'set',sessionId:'s',exerciseId:'EX001',bindingId:'B001',unit:'kg',recordingMode:'total',weightMagnitude:20,reps:10,rir:2,setType:'working',completed:true,notes:'',timestamp};
const session:WorkoutSession={id:'s',programId:'p',status:'completed',notes:'',startedAt:timestamp};

test('split suggestions follow availability and priorities without changing the saved profile',()=>{
 const data={...seed,injuries:[],sets:[],sessions:[],workoutStates:[],targets:[]};
 const single=recommendSplit({...profile,daysPerWeek:1},data)!;
 assert.equal(single.program.split,'Full Body');
 const four={...profile,daysPerWeek:4};
 assert.equal(recommendSplit(four,data)?.program.split,'Upper/Lower');
 const focus={...profile,musclePriorities:{...profile.musclePriorities,biceps:'high' as const}};
 const suggestion=recommendSplit(focus,data)!;
 assert.notEqual(suggestion.program.split,'Full Body');
 assert.match(suggestion.reason,/Biceps 2/);
 assert.equal(recommendSplit(profile,data,undefined,[]),undefined);
 assert.equal(profile.musclePriorities.biceps,'normal');
});

test('only repeated gaps in fully attended weeks affect the next split',()=>{
 const current=generateProgram(profile,'Full Body',seed.exercises,seed.bindings,[]);
 const date=new Date('2026-04-12T12:00:00Z');
 const sessions:WorkoutSession[]=[];
 const sets:SetRecord[]=[];
 for(const offset of [0,7]){
  for(const [i,template] of current.sessions.entries()){
   const startedAt=new Date(date.getTime()-(offset+i+1)*86400000).toISOString();
   const id=offset+'-'+i;
   sessions.push({...session,id,programId:current.id,templateId:template.id,startedAt});
   for(const item of template.exercises){
    if(item.exerciseId==='EX001')continue;
    for(let n=0;n<item.sets;n++)sets.push({...row,id:id+item.exerciseId+n,sessionId:id,exerciseId:item.exerciseId,bindingId:item.bindingId!,timestamp:startedAt});
   }
  }
 }
 const workoutStates=sessions.map(item=>({id:item.id,effort:'as expected' as const,index:0,plan:[],warmupDone:true,changes:[]}));
 const data={...seed,injuries:[],sessions,sets,workoutStates,targets:[]};
 const check=(history:typeof data)=>recommendSplit(profile,history,current,undefined,date)!;
 assert.doesNotMatch(check({...data,sessions:sessions.slice(0,3)}).reason,/Below target/);
 assert.doesNotMatch(check({...data,sessions:sessions.slice(0,5)}).reason,/Below target/);
 assert.match(check(data).reason,/Below target in two training weeks: Upper Chest/);
 assert.ok(check(data).evidence.some(line=>line.includes('Trailing 7 days')));
 assert.doesNotMatch(check({...data,workoutStates:workoutStates.slice(1)}).reason,/Below target/);
 const discomfort={area:'Chest',type:'Reported',notes:''};
 const blocked=check({...data,sets:[...sets,{...row,discomfort}]});
 assert.doesNotMatch(blocked.reason,/Below target/);
 assert.ok(blocked.program.sessions.every(item=>item.exercises.every(move=>move.exerciseId!=='EX001')));
});
test('counts actual sets and separately credits secondaries. Optional failure volume defaults off',()=>{
 const sets=[row,{...row,id:'warm',setType:'warmup' as const},{...row,id:'drop',setType:'drop' as const},{...row,id:'failure',setType:'failure' as const},{...row,id:'not-completed',completed:false}];
 const volume=volumeRows(profile,undefined,seed.exercises,sets,[session],[],[],now);
 assert.equal(volume.find(item=>item.muscle==='upperChest')?.primary,1);
 assert.equal(volume.find(item=>item.muscle==='triceps')?.secondary,0.5);
 assert.equal(volume.find(item=>item.muscle==='upperChest')?.target,undefined);
 assert.equal(volume.find(item=>item.muscle==='upperChest')?.remaining,0);
 assert.equal(volumeRows(profile,undefined,seed.exercises,sets,[],[],[],now,true).find(item=>item.muscle==='upperChest')?.primary,2);
 assert.equal(performance(seed.bindings[0],[row],[session]).state,'Insufficient data');
});
test('requires two sessions for recovery, volume, and repeat discomfort observations',()=>{
 const second={...session,id:'second',startedAt:new Date(Date.parse(timestamp)+60_000).toISOString()};
 const states=[session,second].map(item=>({id:item.id,plan:[],index:0,warmupDone:true,changes:[],effort:'harder' as const,observation:'below plan · 2 completed working sets'}));
 const sets=[session,second].flatMap(item=>[0,1].map(value=>({...row,id:item.id+value,sessionId:item.id,rir:1,discomfort:{area:'Shoulder',type:'Reported discomfort',notes:''}})));
 assert.equal(sessionSignals([session],states,sets).signals.length,0);
 assert.deepEqual(sessionSignals([session,second],states,sets).signals.map(signal=>signal.code),['RECOVERY_REVIEW','VOLUME_VARIATION','REPEATED_DISCOMFORT']);
});
const proposal:ProgramProposal={id:'p',type:'Weekly volume target',diff:{kind:'volume',muscle:'quads',window:'trailing-7d',before:6,after:7},reason:'Test proposal',evidence:['Session one','Session two'],state:'pending',createdAt:timestamp};
test('proposal decisions defer, suppress duplicates, accept new evidence, and require explicit approval',async()=>{
 const db=new ForgeDB('proposal-test');
 assert.equal(await queueProposal(proposal,db),true);
 assert.equal(await db.volumeTargets.count(),0);
 await resolveProposal('p','later',undefined,db);
 assert.equal(visibleProposals(await db.proposals.toArray()).length,0);
 await resolveProposal('p','rejected',undefined,db);
 assert.equal(await queueProposal({...proposal,id:'duplicate'},db),false);
 assert.equal(await queueProposal({...proposal,id:'new',evidence:[...proposal.evidence,'Session three']},db),true);
 await resolveProposal('new','modified',6.5,db);
 assert.equal((await db.volumeTargets.get('trailing-7d:quads'))?.targetSets,6.5);
 assert.equal((await db.proposals.get('new'))?.state,'modified');
 assert.equal(await queueProposal({...proposal,id:'accept',evidence:['A new session'],diff:{...proposal.diff,before:6.5,after:7}},db),true);
 await resolveProposal('accept','accepted',undefined,db);
 assert.equal((await db.volumeTargets.get('trailing-7d:quads'))?.targetSets,7);
 await db.delete();
});
