// AUREXX Motion: real timing data only. Caller controls DOM and measured line anchors.
export function normalizeWords(rows,fix={}){
 const words=rows.flatMap(row=>row[3]??row).map(([start,end,txt])=>({start:+start,end:+end,text:String(txt).trim()}));
 return words.sort((a,b)=>a.start-b.start).reduce((out,x)=>{if(/^[-–]/.test(x.text)&&out.length){out.at(-1).text+=x.text;out.at(-1).end=x.end;return out;}x.text=fix[x.text]??x.text;if(x.end>x.start)out.push(x);return out;},[]);
}
export function activeWord(phrase,t){return phrase.findIndex(w=>t+1e-6>=w.start&&t<w.end);}
export function phraseRows(words,{wordLimit=7,charLimit=43,minPause=.29}={}){
 const result=[];let line=[];
 for(const w of words){const chars=line.reduce((n,x)=>n+x.text.length+1,0);if(line.length&&(line.length>=wordLimit||chars+w.text.length>charLimit||(line.length>=3&&w.start-line.at(-1).end>minPause))){result.push(line);line=[];}line.push(w);}
 if(line.length)result.push(line);
 for(let i=1;i<result.length;i++){let a=result[i-1],b=result[i];if(a.length>=5&&b.length===1&&b[0].start-a.at(-1).end<.20)b.unshift(...a.splice(-3));}
 return result;
}
export const lowerSafe1080=Object.freeze({left:80,right:962,top:1360,bottom:1605});
export function boundsPass(nodes,safe=lowerSafe1080){
 return Array.from(nodes,e=>e.getBoundingClientRect()).every(r=>r.left>=safe.left&&r.right<=safe.right&&r.top>=safe.top&&r.bottom<=safe.bottom);
}
