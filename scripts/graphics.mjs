import {phase,mix} from './timeline.mjs';
// Equal topology preserves feature correspondence during a diagram-to-chart transition.
export function morphPoints(a,b,t){
  if(!a.length || a.length!==b.length) throw Error('Provide matching point pairs');
  return a.map(([x,y],i)=>[mix(x,b[i][0],t),mix(y,b[i][1],t)]);
}
export function chart(values,width,height,domain){
  const [lo,hi]=domain;
  if(!(hi>lo)||values.length<2||!values.every(Number.isFinite))throw Error('Invalid chart series');
  return values.map((v,i)=>[i*width/(values.length-1),height*(1-(v-lo)/(hi-lo))]);
}
export function action(frame,{start,release,contact,end}){
  if(!(start<release&&release<contact&&contact<end))throw Error('Invalid action anchors');
  if(frame<release)return -.065*phase(frame,start,release);
  if(frame<contact)return mix(-.065,1,phase(frame,release,contact));
  const t=phase(frame,contact,end,x=>x);
  return 1+.09*Math.sin(2*Math.PI*t)*(1-t)**2;
}
export function circuit(T,points,material,radius=.014){
  const curve=new T.CurvePath();
  for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
  return new T.Mesh(new T.TubeGeometry(curve,Math.max(24,points.length*8),radius,8,false),material);
}
export function keyedHeader(T,count,pitch,housing,metal){
  const group=new T.Group(),body=new T.Mesh(new T.BoxGeometry((count+1)*pitch,.22,.38),housing);
  body.castShadow=body.receiveShadow=true; group.add(body);
  for(let i=0;i<count;i++){
    if(i===Math.floor(count/2))continue;
    const x=(i-(count-1)/2)*pitch;
    const pin=circuit(T,[[x,0,0],[x,0,.28],[x,-.12,.34],[x,-.12,.43]],metal,.022);
    pin.castShadow=true; group.add(pin);
  }
  return group;
}
