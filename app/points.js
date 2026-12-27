// Streaks, points and what the daily check-in shows. The same rules as in the Android and iPhone apps, checked by the same test cases (points.json).
const mon=n=>((n+3)%7+7)%7;
export const RULES=[['gym','Finish a workout','50'],['walk','Walk, 1 point a minute','up to 40'],['cal','Do what your week plan says','20'],['party','Try an exercise for the first time','10'],['drop','Drink 8 glasses of water','10'],['flame','Every active day from day 3 of a streak','10'],['smile','Log how you feel','5']];
/** days: what happened, by day number: {w: workouts, walk: minutes, water: glasses, feel: logged, moves: [names]}. plan: the week plan, Monday first.
 *  A day is active with a workout or a 10 minute walk. Rest days in the plan never break a streak, and today can still be done. */
export function score(days,plan,today){
  const nums=Object.keys(days).map(Number).filter(n=>n<=today).sort((a,b)=>a-b),active=n=>!!days[n]&&((days[n].w??0)>0||(days[n].walk??0)>=10),rest=n=>!plan[mon(n)],first=nums.find(active),seen=new Set,points={};let run=0,best=0;
  if(first!=null)for(let n=first;n<=today;n++){if(active(n)){run++;best=Math.max(best,run)}else if(!rest(n)&&n<today)run=0;if(active(n)&&run>=3)points[n]=10}
  for(const n of nums){const d=days[n],w=d.w??0,walk=d.walk??0,e=plan[mon(n)];let p=(points[n]??0)+50*Math.min(2,w)+Math.min(40,Math.floor(walk));if(e&&(e==='walk'?walk>=10:w>0))p+=20;let fresh=0;for(const m of d.moves??[])if(!seen.has(m)){seen.add(m);fresh++}p+=10*Math.min(3,fresh);if((d.water??0)>=8)p+=10;if(d.feel)p+=5;if(p)points[n]=p}
  const start=today-mon(today),week=Array.from({length:7},(_,k)=>points[start+k]??0),sum=a=>a.reduce((x,y)=>x+y,0);
  return{streak:run,best,today:points[today]??0,week,weekPoints:sum(week),total:sum(Object.values(points)),active:Array.from({length:7},(_,k)=>start+k<=today&&active(start+k)),tried:seen.size}}
export const ASK=[['mood','How is your mood?',['Very low','Low','Okay','Good','Great']],['energy','How much energy do you have?',['None','Little','Okay','Good','Lots']],['sleep','How did you sleep?',['Awful','Badly','Okay','Well','Great']],['stress','How stressed are you?',['Not at all','A little','Some','A lot','Very']],['sore','How sore are your muscles?',['Not at all','A little','Some','A lot','Very']]];
/** What goes together in the check-ins of the last 60 days. Needs 3 days on each side and a clear difference. */
export function noticed(feel,days,today){
  const l=Object.entries(feel).map(([n,f])=>[+n,f]).filter(([n])=>n<=today&&n>today-60),act=n=>!!days[n]&&((days[n].w??0)>0||(days[n].walk??0)>=10),out=[];
  const look=(key,split,a,b)=>{const x=[],y=[];for(const[n,f]of l){const s=split(n,f);if(f[key]==null||s==null)continue;(s?x:y).push(f[key])}if(x.length<3||y.length<3)return;const m=v=>Math.round(v.reduce((p,q)=>p+q,0)/v.length*10)/10,p=m(x),q=m(y);if(Math.abs(p-q)<.5)return;out.push([a+p.toFixed(1)+' of 5.',b+q.toFixed(1)+' of 5.'])};
  look('mood',n=>act(n),'On days you move, your mood is ','On other days: ');look('energy',n=>act(n),'On days you move, your energy is ','On other days: ');look('stress',n=>act(n),'On days you move, your stress is ','On other days: ');
  look('mood',(n,f)=>f.sleep==null?null:f.sleep>=4,'After good sleep, your mood is ','After other nights: ');look('energy',(n,f)=>f.sleep==null?null:f.sleep>=4,'After good sleep, your energy is ','After other nights: ');return out}
