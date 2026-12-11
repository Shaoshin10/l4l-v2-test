import * as api from './api.js?v=gedanken22';
import {MOODS,QUESTIONS,entryFor,summarize,localDate,dateKey,validAnswer} from './reflection.js';
const main=document.querySelector('#main'), nav=document.querySelector('#nav'), status=document.querySelector('#status');
let profile=null,view='',generation=0,draft=null,week=monday(),month=berlinDay().slice(0,7),target=null,busy=false,polling=false,planSignature=null,planChanged=false;
let complaintCount=null, complaintOffset=0, complaintPolling=false, inboxSignature=null;
const df=new Intl.DateTimeFormat('de-DE',{dateStyle:'long'});
function berlinDay(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function shift(day,n){const d=localDate(day);d.setDate(d.getDate()+n);return dateKey(d)}
function weekOf(d){return shift(d,-((localDate(d).getDay()+6)%7))}
function monday(){return weekOf(berlinDay())}
function monthNext(key,n){const [y,m]=key.split('-').map(Number);return dateKey(new Date(y,m-1+n,1,12)).slice(0,7)}
function e(tag,props={},...children){const node=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')node.className=v;else if(k==='text')node.textContent=v;else if(k.startsWith('on'))node.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)node.setAttribute(k,v===true?'':String(v));}for(const c of children.flat(Infinity))if(c!=null)node.append(c);return node}
const h=t=>e('h1',{text:t}),p=(t,c='')=>e('p',{text:t,class:c}),card=(...c)=>e('section',{class:'card'},...c),btn=(t,fn,c='')=>e('button',{type:'button',class:c,onclick:fn,text:t}),actions=(...c)=>e('div',{class:'actions'},...c);
function field(label,input){return e('div',{class:'field'},e('label',{},label,input))}
function show(...nodes){main.replaceChildren(...nodes.filter(x=>x!=null))}
function message(t){status.textContent=t}
function error(err){message(err.message||'Verbindung fehlgeschlagen.');if(!api.userId()&&profile){reset();loginScreen('Sitzung beendet. Bitte erneut anmelden.')} }
function reset(){generation++;complaintCount=null;complaintOffset=0;inboxSignature=null;profile=null;draft=null;target=null;view='';busy=false;planSignature=null;planChanged=false;week=monday();month=berlinDay().slice(0,7);api.clearSession();nav.hidden=true;nav.replaceChildren()}
async function loadProfile(id){
 const list=await api.rows('l4l_profiles',{id:'eq.'+id,select:'id,nickname,role,active,password_required_since,password_changed_at'});
 if(list.length!==1||!list[0].active)throw new Error('Konto nicht für Learn4Life freigeschaltet.');return list[0];
}
function enterApp(id){target=profile.role==='youth'?id:null;message('Angemeldet · Online-Test');go(profile.role==='parent'?'schedule':'home')}
function loginScreen(notice=''){
 nav.hidden=true;const email=e('input',{type:'email',required:true,autocomplete:'username',placeholder:'alex@example.com'}),pass=e('input',{type:'password',required:true,autocomplete:'current-password'}),submit=e('button',{type:'submit',text:'Anmelden'});
 const form=e('form',{class:'login-form',onsubmit:async ev=>{
 ev.preventDefault();submit.disabled=true;const g=++generation;try{
 const address=email.value.trim(),id=await api.login(address,pass.value);pass.value='';const account=await loadProfile(id);if(g!==generation)return;
 profile=account;
 if(profile.role!=='parent'){
  const allowed=await api.confirmPasswordChange();if(g!==generation)return;
  if(allowed!==true){if(!profile.password_required_since)throw new Error('Sitzung nicht freigeschaltet. Bitte erneut anmelden.');passwordScreen(address);return;}
  profile=await loadProfile(id);if(g!==generation)return;
 }
 enterApp(id);
 }catch(err){if(g===generation){reset();loginScreen(err.message)}}finally{submit.disabled=false;pass.value=''}
 }},field('E-Mail-Adresse',email),field('Passwort',pass),submit);
 show(h('Willkommen bei Learn4Life'),card(p('Nur freigeschaltete Testkonten. Keine öffentliche Registrierung.'),notice?p(notice,'notice'):null,!api.configured?p('Zuerst config.js mit Projekt-URL und Publishable Key einrichten.','error'):null,form),p('Die Cloud-Testversion benötigt Internet. Nach einem vollständigen Neuladen ist eine erneute Anmeldung erforderlich.','notice'));if(!api.configured)submit.disabled=true;
}
function passwordScreen(address){
 view='password';nav.hidden=true;const g=++generation;
 const old=e('input',{type:'password',required:true,autocomplete:'current-password'}),fresh=e('input',{type:'password',required:true,minlength:12,autocomplete:'new-password'}),repeat=e('input',{type:'password',required:true,minlength:12,autocomplete:'new-password'}),submit=e('button',{type:'submit',text:'Passwort ändern'}),feedback=p('','error');feedback.hidden=true;
 const fail=t=>{feedback.textContent=t;feedback.hidden=false};
 const form=e('form',{class:'login-form',onsubmit:async ev=>{
 ev.preventDefault();if(busy)return;feedback.hidden=true;
 if(fresh.value!==repeat.value)return fail('Die neuen Passwörter stimmen nicht überein.');
 if(fresh.value.length<12||new TextEncoder().encode(fresh.value).length>72)return fail('Bitte mindestens 12 Zeichen und höchstens 72 UTF-8-Bytes verwenden.');
 if(fresh.value===old.value)return fail('Bitte ein anderes Passwort als dein Startpasswort wählen.');
 busy=true;submit.disabled=true;let changed=false;
 try{await api.changePassword(old.value,fresh.value);changed=true;try{await api.logout()}catch{}if(g!==generation)return;reset();loginScreen('Passwort geändert. Melde dich jetzt mit deinem neuen Passwort an.');message('Neue Anmeldung erforderlich.');}
 catch(err){if(g===generation){if(changed||!api.userId()){reset();loginScreen('Bitte erneut anmelden. Falls das Passwort bereits geändert wurde, verwende dein neues Passwort.');}else fail(err.message)}}
 finally{old.value='';fresh.value='';repeat.value='';submit.disabled=false;if(g===generation)busy=false;}
 }},field('Bisheriges Passwort',old),field('Neues Passwort',fresh),field('Neues Passwort wiederholen',repeat),feedback,submit);
 show(h('Lege dein eigenes Passwort fest'),card(p('Hallo, '+profile.nickname+'! Bevor du Learn4Life nutzen kannst, musst du dein Startpasswort ändern.'),p('Mindestens 12 Zeichen. Verwende ein eigenes, einzigartiges Passwort.','notice'),form,btn('Abmelden',async()=>{if(busy)return;try{await api.logout()}catch{}finally{reset();loginScreen()}},'secondary full')),p('Dein neues Passwort wird von Supabase verwaltet und ist für Mitarbeitende nicht einsehbar.','notice'));
}
function navigation(){nav.hidden=false;const links=profile.role==='staff'?[['home','Start'],['evaluations','Auswertungen'],['schedule','Wochenplan'],['inbox','Postfach'+countSuffix()]]:profile.role==='youth'?[['home','Start'],['diary','Tagebuch'],['schedule','Wochenplan'],['complaint','Gedankenschmiede']]:[['schedule','Wochenplan']];nav.replaceChildren(...links.map(([v,t])=>{const b=btn(t,()=>go(v));if(v===view)b.setAttribute('aria-current','page');if(v==='inbox')b.id='complaint-nav';return b}),btn('Abmelden',async()=>{if(busy)return;try{await api.logout()}catch{}finally{reset();loginScreen();message('Abgemeldet')}}));}
async function go(v){if(!profile|| (profile.role!=='parent'&&profile.password_required_since))return;if(busy)return;if(view==='complaint'&&v!=='complaint'&&(document.querySelector('#complaint-body')?.value.trim()||document.querySelector('#idea-subject')?.value.trim())&&!confirm('Ungesendete Nachricht verwerfen?'))return;if(view==='reflection'&&v!=='reflection'&&draft&&!confirm('Ungespeicherte Antworten verwerfen?'))return;if(v!=='reflection')draft=null;view=v;const g=++generation;navigation();show(p('Daten werden geladen …'));try{if(v==='home')await home(g);else if(v==='reflection')await startReflection(g);else if(v==='diary'||v==='evaluations')await diary(g);else if(v==='schedule')await schedule(g);else if(v==='complaint'&&profile.role==='youth')await complaintForm(g);else if(v==='inbox'&&profile.role==='staff')await inbox(g);else throw new Error('Unbekannte Ansicht.')}catch(err){if(g===generation){show(h('Verbindung fehlgeschlagen'),p(err.message,'error'),btn('Erneut versuchen',()=>go(v)));error(err)}}}
async function home(g){if(profile.role==='staff'){show(h('Hallo, '+profile.nickname+'!'),card(p('Mitarbeiterbereich'),actions(btn('Auswertungen ansehen',()=>go('evaluations')),btn('Wochenplan bearbeiten',()=>go('schedule'),'secondary'))),card(e('h2',{text:'Gedankenschmiede'}),p('Wünsche, Ideen und Rückmeldungen zum Projekt.'),e('button',{id:'complaint-home',type:'button',class:'full',text:'Postfach'+countSuffix(),onclick:()=>{complaintOffset=0;go('inbox')}})));await refreshCount(g);return}const today=berlinDay();const found=await api.rows('l4l_reflections',{select:'day',day:'eq.'+today,user_id:'eq.'+profile.id});if(g!==generation)return;show(h('Hey, '+profile.nickname+'! 👋'),p(df.format(localDate(today)),'muted'),card(e('h2',{text:found.length?'Für heute geschafft!':'Wie war dein Tag?'}),p(found.length?'Deine Reflexion wurde in der Test-Cloud gespeichert.':'Deine Antworten sind auch für berechtigte Mitarbeitende sichtbar.'),btn(found.length?'Tagebuch ansehen':'Tagesreflexion starten',()=>go(found.length?'diary':'reflection'),'full')),actions(btn('Mein Tagebuch',()=>go('diary'),'secondary'),btn('Wochenplan',()=>go('schedule'),'secondary'),btn('Gedankenschmiede',()=>go('complaint'),'secondary')))}
async function startReflection(g){if(profile.role!=='youth')return go('home');const day=berlinDay();const old=await api.rows('l4l_reflections',{select:'day',user_id:'eq.'+profile.id,day:'eq.'+day});if(g!==generation)return;if(old.length)return go('diary');draft={day,index:0,answers:{}};question()}
function question(){if(!draft)return;const q=QUESTIONS[draft.index],v=draft.answers[q.id];let next;const choose=value=>{draft.answers[q.id]=value;question()};let controls;if(q.type==='mood')controls=MOODS.map((m,i)=>e('button',{type:'button',class:'choice','aria-pressed':String(v===i),onclick:()=>choose(i)},e('span',{text:m.emoji}),e('div',{},e('strong',{text:m.label}),e('small',{text:m.desc}))));else if(q.type==='scale')controls=[e('div',{class:'scale'},[1,2,3,4,5].map(i=>e('button',{type:'button','aria-pressed':String(i===v),text:String(i),onclick:()=>choose(i)}))),p('1 = Gar nicht · 5 = Voll und ganz','muted')];else{const input=e('textarea',{maxlength:1500,oninput:x=>{draft.answers[q.id]=x.target.value}});input.value=v||'';controls=[field(q.hint,input),p('Freiwillig · maximal 1.500 Zeichen','notice')]}
 next=btn(draft.index===5?'Speichern':'Weiter',async()=>{if(busy)return;if(draft.index<5){draft.index++;question();return}await saveReflection()});next.disabled=q.type!=='text'&&!validAnswer(q,v);show(p(`Frage ${draft.index+1} von 6`),e('div',{class:'progress'},e('span',{style:`width:${(draft.index+1)/6*100}%`})),card(h(q.text),p(q.label,'muted'),...controls),actions(btn('Zurück',()=>{if(busy)return;if(draft.index===0)go('home');else{draft.index--;question()}},'secondary'),next))}
async function saveReflection(){if(!draft||busy)return;busy=true;const g=generation;try{if(draft.day!==berlinDay())throw new Error('Datum hat gewechselt. Bitte neue Reflexion beginnen.');const entry=entryFor(draft.day,draft.answers);await api.insert('l4l_reflections',{user_id:profile.id,day:entry.day,version:entry.version,...entry.answers});if(g!==generation)return;draft=null;busy=false;month=entry.day.slice(0,7);message('Reflexion gespeichert.');go('diary')}catch(err){if(g===generation){error(err);if(profile)main.append(p('Nicht gespeichert. Eingaben bleiben bis zum Verlassen der Ansicht erhalten. '+err.message,'error'))}}finally{busy=false}}
function stat(label,value,max){return e('div',{class:'stat'},e('label',{text:label}),e('div',{class:'bar'},e('span',{style:`width:${max&&value!==null?value/max*100:0}%`})),e('b',{text:value===null?'–':String(value)}))}
async function diary(g){const staff=profile.role==='staff';let people=[];if(staff){people=await api.rows('l4l_profiles',{select:'id,nickname,active',role:'eq.youth',order:'nickname.asc',limit:200});if(g!==generation)return;if(!people.some(x=>x.id===target))target=people[0]?.id||null}else target=profile.id;
 const personSelect=e('select',{'aria-label':'Jugendliche auswählen',onchange:x=>{target=x.target.value;go('evaluations')}},people.map(x=>e('option',{value:x.id,text:x.nickname+(x.active?'':' (inaktiv)')})));if(target)personSelect.value=target;
 const nodes=[h(staff?'Individuelle Auswertungen':'Mein Tagebuch'),staff?card(field('Jugendliche Person',personSelect)):null];if(!target){show(...nodes,p('Noch keine Testprofile vorhanden.'));return}
 const list=await api.rows('l4l_reflections',{select:'day,mood,head,heart,hand,high,low',user_id:'eq.'+target,day:'gte.'+month+'-01',and:`(day.lt.${monthNext(month,1)}-01)`,order:'day.desc',limit:32});if(g!==generation)return;const summary=summarize(list.map(x=>({answers:x})));nodes.push(card(e('div',{class:'between'},btn('‹',()=>{month=monthNext(month,-1);go(view)},'secondary'),e('strong',{text:new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(localDate(month+'-01'))}),btn('›',()=>{month=monthNext(month,1);go(view)},'secondary')),p(`${list.length} Reflexionen`,'muted'),...summary.counts.map((n,i)=>stat(MOODS[i].emoji+' '+MOODS[i].label,n,list.length)),e('h3',{text:'Kopf · Herz · Hand'}),...['head','heart','hand'].map((key,i)=>stat(['Kopf','Herz','Hand'][i],summary.averages[key]===null?null:Number(summary.averages[key].toFixed(1)),5)),p(list.length?'Durchschnitt eigener Antworten; keine Noten.':'Keine Werte vorhanden.','notice')));
 const byDay=new Map(list.map(x=>[x.day,x]));const first=localDate(month+'-01'),offset=(first.getDay()+6)%7,num=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();const cal=e('div',{class:'calendar'},['Mo','Di','Mi','Do','Fr','Sa','So'].map(t=>e('span',{class:'weekday',text:t})),Array.from({length:offset},()=>e('span')));const detail=e('section',{class:'card',hidden:true});function details(x){detail.hidden=false;detail.replaceChildren(e('h2',{text:df.format(localDate(x.day))}),p(MOODS[x.mood].emoji+' '+MOODS[x.mood].label),...QUESTIONS.slice(1).map(q=>e('div',{},e('strong',{text:q.label}),p(q.type==='scale'?`${x[q.id]} / 5`:x[q.id]||'Keine Angabe','entry-text'))));}
 for(let i=1;i<=num;i++){const day=month+'-'+String(i).padStart(2,'0'),x=byDay.get(day);cal.append(x?btn(`${i} ${MOODS[x.mood].emoji}`,()=>details(x),'secondary'):e('span',{class:'empty-day',text:String(i)}))}nodes.push(card(e('h2',{text:'Kalender'}),cal),detail);show(...nodes)}
const weekdayNames=new Intl.DateTimeFormat('de-DE',{weekday:'long'});
const shortDate=new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
async function getWeek(){return api.rows('l4l_weekdays',{select:'day,status,note,updated_at',day:'gte.'+week,and:`(day.lte.${shift(week,4)})`,order:'day.asc',limit:5})}
function scheduleNodes(list){
 const staff=profile.role==='staff';
 const byDay=new Map(list.map(row=>[row.day,row]));
 const pick=e('input',{type:'date','aria-label':'Woche direkt auswählen',onchange:ev=>{if(!ev.target.value)return;week=weekOf(ev.target.value);planSignature=null;go('schedule')}});pick.value=week;
 const nodes=[h('Wochenplan'),card(
  e('div',{class:'between'},btn('‹',()=>{week=shift(week,-7);planSignature=null;go('schedule')},'secondary'),e('strong',{text:`${shortDate.format(localDate(week))} – ${shortDate.format(localDate(shift(week,4)))}`}),btn('›',()=>{week=shift(week,7);planSignature=null;go('schedule')},'secondary')),
  field('Woche direkt auswählen (beliebiger Tag)',pick),
  p(staff?'Trage pro Tag die geplanten Punkte ein oder markiere ihn als projektfrei. Leere Tage sind nicht automatisch bestätigt.':'Automatische Aktualisierung alle 30 Sekunden, solange diese Ansicht online geöffnet ist.','notice'),
  actions(btn('Aktuelle Woche',()=>{week=monday();planSignature=null;go('schedule')},'secondary'),btn('Aktualisieren',()=>go('schedule'),'secondary')),
  planChanged?p('Der Wochenplan wurde aktualisiert.','notice'):null)];
 for(let i=0;i<5;i++){
  const day=shift(week,i),x=byDay.get(day),date=localDate(day);
  const items=(x?.note||'').split(/\r?\n/).map(line=>line.trim().replace(/^[-•]\s+/, '').trim()).filter(Boolean);
  const lines=x?.status==='cancelled'?['Projektfrei',...items]:items;
  nodes.push(card(e('h2',{text:weekdayNames.format(date)}),
   lines.length?e('ul',{class:'week-items',style:'padding-left:1.35rem;margin:10px 0;overflow-wrap:anywhere'},lines.map((line,j)=>e('li',{style:x?.status==='cancelled'&&j===0?'font-weight:700;color:#9b2626':null,text:line}))):null,
   staff?actions(btn(x?'Tag bearbeiten':'Tag festlegen',()=>editSchedule(day,x),'secondary full')):null));
 }
 return nodes;
}
async function schedule(g){const list=await getWeek();if(g!==generation)return;planSignature=JSON.stringify(list);planChanged=false;show(...scheduleNodes(list));message('Plan abgerufen · '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}))}
function editSchedule(day,x){
 if(profile.role!=='staff'||busy)return;
 view='edit';++generation;navigation();
 const state=e('select',{required:true},e('option',{value:'',disabled:true,text:'Bitte auswählen'}),e('option',{value:'normal',text:'Findet statt'}),e('option',{value:'cancelled',text:'Projektfrei'}));
 const note=e('textarea',{maxlength:1000,placeholder:'Kochen\nMathematik\nSpiel und Bewegung\nBitte Sportsachen mitbringen.'});
 state.value=x?.status||'normal';note.value=x?.note||'';
 const submit=e('button',{type:'submit',text:'Veröffentlichen'}),feedback=p('','error');feedback.hidden=true;
 const form=e('form',{onsubmit:async ev=>{
  ev.preventDefault();if(busy)return;
  if(!['normal','cancelled'].includes(state.value)){message('Bitte einen Status auswählen.');return}
  busy=true;submit.disabled=true;feedback.hidden=true;const g=generation;
  const body={status:state.value,note:note.value.trim()};
  try{
   const saved=x?await api.update('l4l_weekdays',{day:'eq.'+day,updated_at:'eq.'+x.updated_at},body):await api.insert('l4l_weekdays',{day,...body});
   if(saved?.length!==1)throw new Error('Der Tag wurde inzwischen geändert. Bitte abbrechen und neu laden.');
   if(g!==generation)return;busy=false;go('schedule');
  }catch(err){if(g===generation){const msg=err.status===409?'Der Tag wurde inzwischen von jemand anderem angelegt. Bitte abbrechen und neu laden.':err.message;error(new Error(msg));if(profile){feedback.textContent=msg;feedback.hidden=false}}
  }finally{if(g===generation)busy=false;submit.disabled=false}
 }},field('Status des Tages',state),field('Tagespunkte und Hinweise (optional)',note),p('Ein Punkt pro Zeile. Keine Uhrzeiten nötig. Bei Projektfrei erscheinen Hinweise unter dem Status; entferne nicht mehr stattfindende Aktivitäten. Keine persönlichen Angaben. Maximal 1.000 Zeichen.','notice'),feedback,actions(btn('Abbrechen',()=>go('schedule'),'secondary'),submit));
 show(h(x?'Tag bearbeiten':'Tag festlegen'),p(weekdayNames.format(localDate(day))+', '+shortDate.format(localDate(day))),card(form));
}
async function poll(){if(!profile||view!=='schedule'||document.hidden||polling||busy)return;polling=true;const g=generation;try{const list=await getWeek();if(g!==generation)return;const s=JSON.stringify(list);if(s!==planSignature){planSignature=s;planChanged=true;show(...scheduleNodes(list));message('Wochenplan aktualisiert · '+new Date().toLocaleTimeString('de-DE'))}else message('Plan aktuell · '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}))}catch(err){if(g===generation){error(err);if(profile)message('Aktualisierung fehlgeschlagen. Angezeigter Plan möglicherweise veraltet.')}}finally{polling=false}}
function countSuffix(){return ' ('+(complaintCount===null?'–':complaintCount)+')'}
function applyCount(n){if(!Number.isSafeInteger(n)||n<0)throw new Error('Ungültiger Nachrichtenzähler.');complaintCount=n;for(const id of ['complaint-nav','complaint-home']){const b=document.getElementById(id);if(b)b.textContent='Postfach'+countSuffix()}}
async function refreshCount(g){try{const data=await api.ideaInbox();if(g===generation&&profile?.role==='staff')applyCount(data.unread)}catch(err){if(g===generation&&profile?.role==='staff'){complaintCount=null;for(const id of ['complaint-home','complaint-nav']){const b=document.getElementById(id);if(b)b.textContent='Postfach (–)'}error(err)}}}
async function complaintForm(g){
 if(g!==generation)return;
 const intro=card(p('Hier ist Platz für deine Ideen, Wünsche und Rückmeldungen zum Projekt.'),e('ul',{},['Was wünschst du dir für den Kiosk?','Was möchtest du im Projekt anders machen?','Was hat dir heute nicht gefallen?','Hast du eine Idee für ein neues Angebot?'].map(t=>e('li',{text:t}))),p('Alle zum Sendezeitpunkt aktiven Mitarbeitenden erhalten deine Nachricht. Für persönliche Beschwerden über Mitarbeitende oder dringende Probleme nutze einen vertraulichen Beschwerdeweg.','notice'));
 const subject=e('input',{id:'idea-subject',type:'text',required:true,maxlength:120,placeholder:'z. B. Ideen für den Kiosk'});
 const body=e('textarea',{id:'complaint-body',required:true,maxlength:3000,placeholder:'Erzähl uns mehr von deiner Idee …'});
 const anonymous=e('input',{type:'checkbox',checked:true,style:'width:auto;min-width:20px;min-height:20px;vertical-align:middle;margin-right:8px'});
 const submit=e('button',{type:'submit',text:'Nachricht senden'}),feedback=p('','error');feedback.hidden=true;
 const form=e('form',{onsubmit:async ev=>{ev.preventDefault();if(busy)return;const title=subject.value.trim(),text=body.value.trim();if(!title||title.length>120||!text||text.length>3000){feedback.textContent='Bitte Betreff und Nachricht eingeben.';feedback.hidden=false;return;}
 if(!confirm(anonymous.checked?'Nachricht ohne Namensangabe an alle Mitarbeitenden senden?':'Nachricht mit deinem Namen an alle Mitarbeitenden senden?'))return;
 busy=true;submit.disabled=true;feedback.hidden=true;try{const ok=await api.sendIdea(title,text,anonymous.checked);if(ok!==true)throw new Error('Keine Versandbestätigung.');if(g!==generation)return;subject.value='';body.value='';show(h('Gedankenschmiede'),card(e('h2',{text:'Nachricht gesendet'}),p('Dein Beitrag wurde im Postfach der Mitarbeitenden gespeichert.'),btn('Zurück zur Startseite',()=>go('home'),'full')));message('Nachricht gespeichert.')}catch(err){if(g===generation){feedback.textContent='Versand nicht bestätigt. '+err.message;feedback.hidden=false;error(err)}}finally{if(g===generation)busy=false;submit.disabled=false}
 }},field('Betreff',subject),field('Deine Nachricht',body),e('label',{},anonymous,'Ohne meinen Namen senden'),p('Ohne Namensangabe wird dein Name nicht im Beitrag gespeichert. Inhalt, Zeitpunkt oder technische Protokolle können trotzdem Rückschlüsse ermöglichen. Administratoren haben übergeordnete Datenbankrechte.','notice'),feedback,submit);
 show(h('Gedankenschmiede'),intro,card(form));
}
const mailDate=t=>new Intl.DateTimeFormat('de-DE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Berlin'}).format(new Date(t));
function renderInbox(data){applyCount(data.unread);inboxSignature=JSON.stringify(data);const items=data.items;const controls=actions(btn('Aktualisieren',()=>go('inbox'),'secondary'),complaintOffset>0?btn('Neuere',()=>{complaintOffset=Math.max(0,complaintOffset-50);go('inbox')},'secondary'):null,complaintOffset+50<data.total?btn('Ältere',()=>{complaintOffset+=50;go('inbox')},'secondary'):null);
 show(h('Gedankenschmiede'),p(data.unread+' ungelesen · '+data.total+' Nachrichten','muted'),controls,...(items.length?items.map(item=>e('button',{type:'button',class:'mail-row '+(item.read?'mail-read':'mail-unread'),onclick:()=>openMail(item.id)},e('span',{class:'mail-subject',text:(item.read?'':'● ')+item.subject}),e('span',{class:'mail-meta',text:(item.sender_name===null?'Ohne Namensangabe':item.sender_name)+' · '+mailDate(item.created_at)}),e('span',{class:'sr-only',text:item.read?'Gelesen':'Ungelesen'}))):[card(p('Noch keine Nachrichten.'))]));}
async function openMail(id){if(busy||profile?.role!=='staff'||view!=='inbox')return;busy=true;view='mail';const g=++generation;navigation();show(p('Nachricht wird geladen …'));try{const item=await api.openIdea(id);if(g!==generation)return;applyCount(item.unread);show(h(item.subject),card(p('Von: '+(item.sender_name===null?'Ohne Namensangabe':item.sender_name),'muted'),p(mailDate(item.created_at),'muted'),p(item.body,'entry-text')),btn('← Zurück zum Postfach',()=>go('inbox'),'secondary full'));message('Nachricht gelesen.')}catch(err){if(g===generation){error(err);if(profile)show(h('Nachricht konnte nicht geöffnet werden'),p(err.message,'error'),btn('Zurück zum Postfach',()=>go('inbox'),'secondary'))}}finally{if(g===generation)busy=false}}
async function inbox(g){const data=await api.ideaInbox(50,complaintOffset);if(g!==generation)return;renderInbox(data)}
async function pollComplaints(){if(!profile||profile.role!=='staff'||profile.password_required_since||document.hidden||busy||complaintPolling)return;complaintPolling=true;const g=generation;try{if(view==='inbox'){const data=await api.ideaInbox(50,complaintOffset);if(g===generation&&JSON.stringify(data)!==inboxSignature)renderInbox(data)}else await refreshCount(g)}catch(err){if(g===generation){error(err);if(profile&&view==='inbox'){inboxSignature=null;show(h('Gedankenschmiede'),p('Nachrichten konnten nicht aktualisiert werden.','error'),btn('Erneut versuchen',()=>go('inbox')))}}}finally{complaintPolling=false}}
setInterval(poll,30000);setInterval(pollComplaints,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();pollComplaints()}});window.addEventListener('online',()=>{poll();pollComplaints()});loginScreen();
