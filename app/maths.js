// All the sums behind the plan. The same as in the iPhone and Android apps.
export const goals={loseFat:['Lose fat','Eat a little less, keep your muscle',-500],buildMuscle:['Build muscle','Eat a little more, lift more',250],stayHealthy:['Stay healthy','Keep your weight, feel fitter',0]};
export const activities={sitting:['Mostly sitting','Desk job, little exercise',1.2],light:['Lightly active','Exercise 1 to 3 days a week',1.375],active:['Active','Exercise 3 to 5 days a week',1.55],veryActive:['Very active','Exercise 6 to 7 days a week',1.725]};
export const woman={isWoman:true,metric:true,height:168,weight:64,age:28,neck:33,chest:92,waist:72,hips:97,goal:'buildMuscle',activity:'active',person:'mira'};
export const man={...woman,isWoman:false,height:178,weight:78,neck:38,chest:101,waist:86,hips:98,person:'arjun'};
export function maths(p){
  const girth=p.isWoman?p.waist+p.hips-p.neck:p.waist-p.neck,l=Math.log10;let fat=null;
  if(girth>0){const d=p.isWoman?1.29579-.35004*l(girth)+.221*l(p.height):1.0324-.19077*l(girth)+.15456*l(p.height),v=495/d-450;if(v>=2&&v<=60)fat=v}
  const from=p.isWoman?[10,14,21,25,32]:[2,6,14,18,25],names=['Very low','Athlete','Fit','Normal','High'],band=fat==null?0:Math.max(0,from.findLastIndex(f=>fat>=f)),bmi=p.weight/(p.height/100)**2,light=bmi<18.5;
  const burned=(10*p.weight+6.25*p.height-5*p.age+(p.isWoman?-161:5))*activities[p.activity][2];
  // Never plan weight loss for someone who is already light for their height.
  const floor=p.isWoman?1200:1500,calories=Math.max(floor,Math.round((burned+(light&&p.goal==='loseFat'?0:goals[p.goal][2]))/50)*50),protein=Math.round(p.weight*1.8/5)*5,fatG=Math.round(p.weight*.9/5)*5,carbs=Math.max(0,Math.round((calories-protein*4-fatG*9)/4));
  const k=(burned-calories)*7/7700,diff=Math.round(Math.abs(calories-burned));
  const headline=p.goal==='loseFat'?(light?'Your weight is already low. Keep it steady':k<.05?'Eat well and move more':k>=.4&&k<=.55?'Lose about half a kilo a week':`Lose about ${k.toFixed(1)} kg a week`):p.goal==='buildMuscle'?'Build muscle, slowly and steadily':'Keep your weight, feel fitter';
  return{floor,canCut:!light,fat,from,names,band,bmi,waistToHeight:p.waist/p.height,burned,calories,protein,fatG,carbs,headline,why:diff<60?'This plan matches it.':`This plan is ${diff} ${calories<burned?'less':'more'}.`};
}
export const joined=list=>{let t=0,end=-Infinity;for(const[a,b]of[...list].sort((x,y)=>x[0]-y[0])){const f=Math.max(a,end);if(b>f)t+=b-f;end=Math.max(end,b)}return t};
/** Reads the text made by the Rcane Fit shortcut. Lines look like: steps 6240, heart 62, sleep <start> <end>. */
export function readHealth(text,now=new Date()){
  if(!/rcane/i.test(text||''))return null;const num=k=>{const m=text.match(new RegExp('^\\s*'+k+'\\s*[:= ]\\s*([\\d.,\\u00a0\\u202f\' ]+)','im'));if(!m)return null;let s=m[1].trim().replace(/[\s\u00a0\u202f']/g,'');s=/[.,]\d{3}(\D|$)/.test(s)&&k==='steps'?s.replace(/[.,](?=\d{3})/g,''):s.replace(',','.');const v=parseFloat(s);return isFinite(v)?v:null};
  // Shortcuts can put extra day totals on the lines below: use the largest.
  const more=(text.match(/^\s*steps[^\n]*((?:\n\s*[\d.,]+\s*(?=\n|$))*)/im)?.[1]??'').split('\n').map(s=>parseFloat(s.replace(/[.,](?=\d{3})/g,''))).filter(isFinite);
  const first=num('steps'),steps=first==null&&!more.length?null:Math.max(first??0,...more),heart=num('heart'),day=new Date(now);day.setHours(0,0,0,0);const from=day-6*36e5,sleep=[...text.matchAll(/^\s*sleep\s+(\d{4}-\S+)\s+(\d{4}-\S+)(.*)$/gim)].filter(m=>!/awake|in bed/i.test(m[3])).map(m=>[Date.parse(m[1]),Date.parse(m[2])]).filter(([a,b])=>a>=from&&b>a&&b<=+now+6e4);
  const asleep=joined(sleep)/1000;const ok=(v,a,b)=>v!=null&&v>=a&&v<=b?Math.round(v):null;
  return{at:+now,steps:ok(steps,0,2e5),heart:ok(heart,25,250),sleep:asleep>0&&asleep<=64800?asleep:null};
}
