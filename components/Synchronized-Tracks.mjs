// Geometry and track clock must use the same native frame time.
export function frameTime(frame,fps=30){return frame/fps;}
export function playhead(t,{duration,x0,x1}){const a=Math.max(0,Math.min(1,t/duration));return {x:x0+(x1-x0)*a,revealWidth:(x1-x0)*a,t};}
export function pointSeries(signal,{duration,x0,x1,y0,height,n=151}){
 return Array.from({length:n},(_,i)=>{const a=i/(n-1);return [x0+(x1-x0)*a,y0-height*signal(a*duration)];});
}
export function trace(signal,settings){
 return pointSeries(signal,settings).map(([x,y],i)=>(i?'L ':'M ')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
}
export function cueWindow(t,cues){return cues.reduce((sum,c)=>sum+(c.gain??1)*Math.exp(-Math.abs(t-c.seconds)/Math.max(.001,c.tail??.18)),0);}
