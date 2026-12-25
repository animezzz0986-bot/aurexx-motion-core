import {makeRig,roundedBlock} from '../scripts/studio.mjs';
import {keyedHeader,circuit,action} from '../scripts/graphics.mjs';
// Mount into a lit Three.js studio. Parent owns camera and renderer.
export function assembly(T,stage){
 const rig=makeRig(T,stage), board=new T.MeshStandardMaterial({color:0x186456,roughness:.55}),
 gold=new T.MeshStandardMaterial({color:0xe6b45d,metalness:.83,roughness:.26}),
 polymer=new T.MeshStandardMaterial({color:0x263039,roughness:.38});
 const pcb=roundedBlock(T,2.6,3,.12,board);stage.add(pcb);
 for(let i=0;i<6;i++){const x=-.57+i*.19;pcb.add(circuit(T,[[x,.092,1],[x,.092,.5],[x+.2,.092,.28],[x+.2,.092,-.6]],gold,.012));}
 rig.add('socket',keyedHeader(T,8,.18,polymer,gold),{origin:[0,.22,.89],travel:[0,1.1,.32],angle:.12,axis:[1,0,0]});
 return frame=>rig.pose('socket',action(frame,{start:4,release:14,contact:52,end:66})-action(frame,{start:74,release:85,contact:126,end:144}));
}
