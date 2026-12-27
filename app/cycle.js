// Cycle, cheat day and progress sums. The same rules as in the iPhone and Android apps.
/** Whole days since 1 January 1970 in the user's own calendar. */
export const dayOf=t=>{const d=new Date(t);return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)},dateOf=n=>{const d=new Date(n*864e5);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12)},weekday=n=>((n+3)%7+7)%7,week=n=>n-weekday(n);
export const noCycle={periods:[],logs:[],tests:[],usualCycle:28,usualPeriod:5,hidesFertile:false,isReady:false};
const half=x=>Math.floor(x/2),median=v=>{const s=[...v].sort((a,b)=>a-b),n=s.length;return n%2?s[half(n)]:half(s[n/2-1]+s[n/2]+1)},gaps=v=>v.slice(1).map((x,k)=>x-v[k]),ok=l=>l>=15&&l<=90,avg=v=>v.reduce((a,b)=>a+b,0)/v.length;
/** Learns the length of the next cycle from her own dates (Bayesian average). It starts at her usual length and trusts recent cycles more.
 *  A gap about two or three times as long as normal, or with a month she does not remember, most likely hides a period, so it is shared out. */
export function learn(d,all_){const starts=cycleStarts(all_);
  const all=gaps(starts).map((x,k)=>[x,(d.unknown??[]).some(u=>u>starts[k]&&u<starts[k+1])]).filter(([x])=>ok(x)).slice(-12),short=all.map(a=>a[0]).filter(x=>x<=45),base=short.length?median(short):all.length>=2&&!all.some(a=>a[1])?median(all.map(a=>a[0])):d.usualCycle;const start=all.length>=2?.35:1;let W=start,S=start*d.usualCycle,hidden=0;
  const l=all.map(([x,u],k)=>{const n=Math.round(x/base),cut=n>=2&&x/n>=18&&x>1.6*base&&(u||!d.pmos);if(cut)hidden++;return[cut?x/n:x,.8**(all.length-1-k)*(cut?.5:1)]});for(const[x,w]of l){W+=w;S+=w*x}
  const mean=S/W;let V=start*9;for(const[x,w]of l)V+=w*(x-mean)**2;const sd=Math.sqrt(V/W*(1+1/W));return{mean,sd,typical:Math.round(mean),spread:Math.min(10,Math.max(2,Math.round(1.28*sd))),learned:all.length-hidden,hidden}}
/** The normal curve, so every app gives the same chances. */
const curve=x=>{const t=1/(1+.2316419*Math.abs(x)),p=Math.exp(-x*x/2)*.3989422804*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return x>0?1-p:p};
/** Bleeding less than 15 days after a period started is most likely not a new cycle, so the lengths are counted without it. */
export const cycleStarts=v=>v.reduce((a,x)=>{if(!a.length||x-a.at(-1)>=15)a.push(x);return a},[]);
/** What two periods close together mean: same (one period), between (maybe bleeding between periods), short or normal. */
export const closeness=gap=>gap<10?'same':gap<15?'between':gap<21?'short':'normal';
/** Keeps periods in order: starts less than 10 days apart are one period, and no period runs into the next one. */
const tidy=(d,len)=>{d.periods.sort((a,b)=>a.start-b.start);d.periods=d.periods.filter((p,k,a)=>!k||p.start-a[k-1].start>=10);d.periods.forEach((p,k,a)=>{const n=a[k+1]?.start;if(n!=null)p.end=Math.min(p.end??p.start+len,n-1)})};
/** Puts the dates from the last months into her data. months: [{from,to,days}]. days: every first day of bleeding in that month, null (nothing chosen, nothing changes), [] (none) or [-1] (she does not remember). */
export function setPast(d,months,today){const usual=d.usualPeriod-1;
  for(const m of months){if(m.days==null)continue;const inside=x=>x>=m.from&&x<=m.to,old=d.periods.filter(p=>inside(p.start)),want=[...new Set(m.days.filter(x=>x>=0))].sort((a,b)=>a-b);d.unknown=(d.unknown??[]).filter(u=>!inside(u));if(!want.length&&m.days.includes(-1))d.unknown.push(m.from+14);
    const kept=old.filter(p=>want.includes(p.start)),left=old.filter(p=>!want.includes(p.start)),fresh=want.filter(x=>!old.some(p=>p.start===x)).map((x,k)=>{const o=left[k],len=o?.end!=null?o.end-o.start:usual;return{start:x,end:today-x>len?x+len:null}});d.periods=[...d.periods.filter(p=>!inside(p.start)),...kept,...fresh]}
  (d.unknown??=[]).sort((a,b)=>a-b);tidy(d,usual)}
/** One tap in the calendar: a period started on this day. A start less than 10 days away is moved instead. */
export function startPeriod(d,n,today){const len=d.usualPeriod-1,p=d.periods.filter(p=>Math.abs(p.start-n)<10).sort((a,b)=>Math.abs(a.start-n)-Math.abs(b.start-n))[0];if(p){if(p.end!=null&&p.end<n)p.end=today-n>len?n+len:null;p.start=n}else d.periods.push({start:n,end:today-n>len?n+len:null});d.unknown=(d.unknown??[]).filter(u=>Math.abs(u-n)>14);tidy(d,len)}
/** One tap in the calendar: the period that runs on this day ended on it. */
export function endPeriod(d,n,today){const m=new CycleMath(d,today),p=d.periods.find(p=>n>=p.start&&n<=m.end(p));if(p)p.end=n}
export class CycleMath{
  constructor(d,today){Object.assign(this,{d,today});this.starts=d.periods.map(p=>p.start);this.lengths=gaps(cycleStarts(this.starts)).filter(ok);this.recent=this.lengths.slice(-6);Object.assign(this,learn(d,this.starts));
    const p=d.periods.filter(p=>p.end!=null).map(p=>p.end-p.start+1).slice(-6);this.periodLength=p.length?median(p):d.usualPeriod;this.last=this.starts.findLast(s=>s<=today)??null;this.cycleDay=this.last==null?null:today-this.last+1;this.expected=this.last!=null&&today-this.last<90?this.last+this.typical:null;this.lateBy=this.expected!=null&&today>this.expected+this.spread?today-this.expected:0}
  end(p){return p.end??Math.min(p.start+this.periodLength-1,p.start+9)}
  isBleeding(n){return this.d.periods.some(p=>n>=p.start&&n<=this.end(p))}
  coming(n){return this.expected==null?[]:Array.from({length:n},(_,i)=>{const m=this.expected+i*this.typical,s=Math.min(10,this.spread+i);return{from:m-s,middle:m,to:m+s}})}
  /** Chances in percent: that it starts today, in the next 7 days, and that it comes more than a week late. Null when nothing can be said. */
  get chance(){if(this.expected==null)return null;const t=this.today-this.last,F=x=>curve((x-this.mean)/this.sd),left=1-F(t-.5);if(left<.02)return null;const pc=v=>Math.max(0,Math.min(99,Math.round(v/left*100)));return{today:pc(F(t+.5)-F(t-.5)),week:pc(F(t+6.5)-F(t-.5)),late:Math.max(1,pc(1-Math.max(F(t-.5),F(this.typical+7.5))))}}
  /** 0 a first guess, 1 fair, 2 good. */
  get sure(){return this.learned>=4&&this.spread<=4?2:this.learned>=2?1:0}
  /** Mood for the next 7 days, from the same days of her past cycles. Null for a day without at least two notes from two cycles. */
  get moodAhead(){
    const at=(day,s,next,bleeds)=>bleeds?day-s:-(next-day),past=[];for(const l of this.d.logs){if(l.mood==null)continue;const c=this.cycle(l.day);if(!c?.real||c.next-c.start>90)continue;const b=this.isBleeding(l.day);past.push([b,at(l.day,c.start,c.next,b),l.mood,c.start])}
    return Array.from({length:7},(_,k)=>{const n=this.today+k,c=this.cycle(n);if(!c||this.expected==null)return null;const s=this.stage(n);if(s==null||s==='late')return null;const b=s==='period',x=at(n,c.start,c.next,b),near=past.filter(p=>p[0]===b&&Math.abs(p[1]-x)<=(b?1:2));return near.length>=2&&new Set(near.map(p=>p[3])).size>=2?Math.round(avg(near.map(p=>p[2]))*10)/10:null})}
  cycle(n){const i=this.starts.findLastIndex(s=>s<=n);if(i<0)return null;if(i+1<this.starts.length)return{start:this.starts[i],next:this.starts[i+1],real:true};let a=this.starts[i];while(n>=a+this.typical&&n>this.today)a+=this.typical;return{start:a,next:a+this.typical,real:false}}
  /** A positive ovulation test beats the calendar. */
  ovulation(c){const t=this.d.tests.findLast(t=>t.kind==='ovulation'&&t.result==='positive'&&t.day>=c.start+5&&t.day<c.next);return t?t.day+1:c.next-14}
  stage(n){const c=this.cycle(n);if(!c||(n-c.start>=90&&!c.real))return null;if(this.isBleeding(n)||(n>this.today&&n-c.start<this.periodLength&&c.start>this.today))return'period';if(n>=c.next||(!c.real&&c.start<=this.today&&!this.starts.includes(c.start)))return'late';const o=this.ovulation(c);if(!this.d.hidesFertile){if(n>=o-1&&n<=o+1)return'ovulation';if(n>=o-5&&n<o-1)return'fertile'}return n<o?'follicular':n>=c.next-7?'premenstrual':'luteal'}
  get fertile(){if(this.d.hidesFertile||this.last==null||this.expected==null)return null;let o=this.ovulation({start:this.last,next:this.expected});if(o+1<this.today)o=this.expected+this.typical-14;return[o-5,o+1]}
  get flags(){const f=[],{d,today:t}=this;const near6=this.starts.slice(-7);if(gaps(cycleStarts(near6)).filter(x=>x<21).length+near6.length-cycleStarts(near6).length>=2)f.push('short');if(gaps(this.starts).filter((x,k)=>ok(x)&&!(d.unknown??[]).some(u=>u>this.starts[k]&&u<this.starts[k+1])).slice(-6).filter(x=>x>35).length>=2)f.push('long');if(d.periods.slice(-3).some(p=>p.end!=null&&p.end-p.start+1>7))f.push('longPeriod');if(this.last!=null&&t-this.last>=90&&!d.hidesFertile)f.push('missed');const near=d.logs.filter(l=>l.day>t-90&&l.day<=t);if(near.filter(l=>l.flow>0&&!d.periods.some(p=>l.day>=p.start-1&&l.day<=this.end(p)+1)).length>=2)f.push('between');if(near.filter(l=>l.pain===3).length>=2)f.push('pain');if(this.lowMoodCycles>=2)f.push('mood');return f}
  /** Finished cycles where mood was clearly lower in the week before the period. */
  get lowMoodCycles(){return this.starts.slice(1).filter((b,k)=>{const a=this.starts[k];if(!ok(b-a))return false;const m=this.d.logs.filter(l=>l.day>=a&&l.day<b&&l.mood!=null&&!this.isBleeding(l.day)),pre=m.filter(l=>l.day>=b-7).map(l=>l.mood),rest=m.filter(l=>l.day<b-7).map(l=>l.mood);return pre.length>=2&&rest.length>=2&&avg(rest)-avg(pre)>=1}).length}
  /** Things logged clearly more often before or during a period. Needs two finished cycles. */
  get patterns(){if(this.lengths.length<2)return[];const pre=[],during=[],rest=[];for(const l of this.d.logs){const c=this.cycle(l.day);if(!c?.real||c.next-c.start>90)continue;(this.isBleeding(l.day)?during:l.day>=c.next-7?pre:rest).push(l)}if(rest.length<4)return[];const has=(l,i)=>l.feelings.includes(i)||l.symptoms.includes(i),out=[];
    for(const i of new Set(this.d.logs.flatMap(l=>[...l.feelings,...l.symptoms]))){const o=rest.filter(l=>has(l,i)).length/rest.length;for(const[g,before]of[[pre,true],[during,false]]){const h=g.filter(l=>has(l,i)).length;if(g.length>=4&&h>=3&&h/g.length-o>=.25)out.push({item:i,before,hits:h,days:g.length,other:Math.round(o*100)})}}return out.sort((a,b)=>b.hits*a.days-a.hits*b.days||(a.item<b.item?-1:a.item>b.item?1:0))}
  get moodByStage(){return[['period'],['follicular'],['fertile','ovulation'],['luteal'],['premenstrual','late']].map(s=>{const v=this.d.logs.filter(l=>l.mood!=null&&s.includes(this.stage(l.day))).map(l=>l.mood);return v.length?[s[0],avg(v),v.length]:null}).filter(Boolean)}
  get history(){return this.d.periods.map((p,i)=>{const n=this.d.periods[i+1]?.start;return{start:p.start,length:n==null?null:n-p.start,period:this.end(p)-p.start+1,low:this.d.logs.filter(l=>l.day>=p.start&&l.day<(n??Infinity)&&(l.mood??5)<=2).length}}).reverse()}
}
export const logOf=(d,n)=>d.logs.find(l=>l.day===n)??{day:n,flow:0,mood:null,pain:0,feelings:[],symptoms:[]};
export const saveLog=(d,l)=>{d.logs=d.logs.filter(x=>x.day!==l.day);if(l.flow||l.mood!=null||l.pain||l.feelings.length||l.symptoms.length)d.logs.push(l);d.logs.sort((a,b)=>a.day-b.day)};
export const testOf=(d,n,k)=>d.tests.find(t=>t.day===n&&t.kind===k)?.result??null,setTest=(d,n,k,r)=>{d.tests=d.tests.filter(t=>t.day!==n||t.kind!==k);if(r)d.tests.push({day:n,kind:k,result:r});d.tests.sort((a,b)=>a.day-b.day)};
/** Marks one day as bleeding or not, and joins it to the period next to it. */
export function bleed(d,n,on,today){const m=new CycleMath(d,today),p=d.periods;if(on){if(m.isBleeding(n))return;const i=p.findLastIndex(x=>n>x.start&&n-m.end(x)<=2&&n-x.start<15),j=p.findIndex(x=>x.start-n>0&&x.start-n<=2);if(i>=0)p[i].end=n;else if(j>=0)p[j]={start:n,end:m.end(p[j])};else p.push({start:n,end:n===today?null:n})}else{const i=p.findIndex(x=>n>=x.start&&n<=m.end(x));if(i<0)return;if(n===p[i].start){if(p[i].end==null||m.end(p[i])<=n)p.splice(i,1);else p[i].start=n+1}else p[i].end=n-1}p.sort((a,b)=>a.start-b.start)}
// Cheat day. weekday 0 is Monday. moved: weeks where the day was changed, by their Monday, -1 is none.
export const noCheat={weekday:null,extra:600,moved:{}};
export const cheatIn=(c,n)=>{const w=week(n),k=c.moved[w]??c.weekday??-1;return k<0?null:w+k},isCheat=(c,n)=>cheatIn(c,n)===n,moveCheat=(c,n,on)=>{c.moved[week(n)]=on?weekday(n):-1;for(const k in c.moved)if(+k<=n-400)delete c.moved[k]};
export const saved=(c,m)=>m.canCut?Math.floor(Math.min(Math.floor(c.extra/6),Math.max(0,m.calories-m.floor))/10)*10:0,caloriesOn=(c,n,m)=>{const k=cheatIn(c,n);return k==null?m.calories:k===n?m.calories+c.extra:m.calories-saved(c,m)};
