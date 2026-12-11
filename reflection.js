export const MOODS=[
 {emoji:'😄',label:'Super!',desc:'Ich hatte Energie und Spaß.'},
 {emoji:'🙂',label:'Ganz okay.',desc:'Normaler Tag, unauffällig.'},
 {emoji:'😴',label:'Müde / Lustlos',desc:'Die Motivation hat heute gefehlt.'},
 {emoji:'😣',label:'Genervt / Gestresst',desc:'Irgendwas lief heute schief.'}
];
export const QUESTIONS=[
 {id:'mood',type:'mood',label:'Stimmungsbarometer',text:'Wie war deine Grundstimmung heute?'},
 {id:'head',type:'scale',label:'🧠 Kopf',text:'Ich habe heute etwas Neues gelernt oder verstanden.'},
 {id:'heart',type:'scale',label:'❤️ Herz',text:'Ich habe mich in der Gruppe respektiert und wohl gefühlt.'},
 {id:'hand',type:'scale',label:'✋ Hand',text:'Ich war aktiv und habe produktiv mitgearbeitet.'},
 {id:'high',type:'text',label:'👍 Highlight',text:'Mein persönlicher Erfolg des Tages',hint:'Was lief richtig gut? Worauf bin ich stolz?'},
 {id:'low',type:'text',label:'👎 Lowlight',text:'Meine größte Herausforderung',hint:'Was fiel mir heute schwer?'}
];
export function dateKey(d=new Date()){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function localDate(key){const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,12)}
export function validAnswer(q,value){
  if(q.type==='text')return typeof value==='string'&&value.length<=1500;
  if(q.type==='mood')return Number.isInteger(value)&&value>=0&&value<MOODS.length;
  return Number.isInteger(value)&&value>=1&&value<=5;
}
export function entryFor(day,answers){
  const clean={};for(const q of QUESTIONS){const v=answers[q.id]??(q.type==='text'?'':undefined);if(!validAnswer(q,v))throw new Error('Bitte alle Pflichtfragen beantworten.');clean[q.id]=q.type==='text'?v.trim():v}
  return {day,version:1,answers:clean};
}
export function summarize(entries){
  const counts=MOODS.map(()=>0);const totals={head:0,heart:0,hand:0};const n={head:0,heart:0,hand:0};
  for(const e of entries){const a=e.answers;if(validAnswer(QUESTIONS[0],a.mood))counts[a.mood]++;for(const k of Object.keys(totals)){if(Number.isInteger(a[k])&&a[k]>=1&&a[k]<=5){totals[k]+=a[k];n[k]++}}}
  return {counts,averages:Object.fromEntries(Object.keys(totals).map(k=>[k,n[k]?totals[k]/n[k]:null]))};
}
