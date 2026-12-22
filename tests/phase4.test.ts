import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';
import Dexie from 'dexie';
import {ForgeDB,schema} from '../src/db';
import {photoDimensions} from '../src/photos';
test('photo scaling preserves aspect ratio and caps the longest dimension',()=>{
 assert.deepEqual(photoDimensions(3200,2400),{width:1600,height:1200});
 assert.deepEqual(photoDimensions(100,2000),{width:80,height:1600});
 assert.deepEqual(photoDimensions(800,600),{width:800,height:600});
 assert.throws(()=>photoDimensions(0,600));
});
test('version 3 fixture opens with the new progress stores and preserves photos',async()=>{
 const fixture=new Dexie('progress-migration-test');
 fixture.version(3).stores({...schema,workoutStates:'id'});
 await fixture.table('photos').add({id:'photo',date:'2026-01-01',category:'front',blob:new Blob(['test'],{type:'image/jpeg'}),width:20,height:20,notes:'fixture'});
 fixture.close();
 const upgraded=new ForgeDB('progress-migration-test');
 assert.equal(await (await upgraded.photos.get('photo'))?.blob.text(),'test');
 assert.equal(await upgraded.bodyweights.count(),0);
 assert.equal(await upgraded.trainingPreferences.count(),0);
 await upgraded.delete();
});
