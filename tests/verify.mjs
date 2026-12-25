import assert from 'node:assert/strict';
import {chart,morphPoints,action} from '../scripts/graphics.mjs';
import {assembly} from '../examples/assembly.mjs';
const T=await import(process.env.THREE_MODULE || 'three');
const stage=new T.Group(),seek=assembly(T,stage),pin=stage.getObjectByName('socket');
const states=Array.from({length:150},(_,f)=>{seek(f);return [...pin.position]});
for(let f=149;f>=0;f--){seek(f);assert.deepEqual([...pin.position],states[f]);}
assert(states[64][1]>states[0][1]);assert.deepEqual(states[149],states[0]);
const end=chart([0,5,10],100,200,[0,10]);assert.deepEqual(end,[[0,200],[50,100],[100,0]]);
assert.deepEqual(morphPoints([[0,0],[0,0],[0,0]],end,1),end);
assert.equal(action(30,{start:0,release:5,contact:20,end:30}),1);
console.log('CPU geometry, chart, morph and 150 bidirectional poses passed');

