import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
const base=SUPABASE_URL.replace(/\/$/,'');
export const configured=/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(SUPABASE_KEY)&&!SUPABASE_KEY.includes('HIER_EINFUEGEN');
let token=null,uid=null,sessionEpoch=0;
export const userId=()=>uid;
export function clearSession(){token=null;uid=null;sessionEpoch++}
async function request(path,{method='GET',body,auth=true,prefer}={}){
 if(!configured)throw new Error('config.js ist noch nicht eingerichtet.');
 if(auth&&!token)throw new Error('Bitte erneut anmelden.');
 const requestEpoch=sessionEpoch;
 const headers={apikey:SUPABASE_KEY,Accept:'application/json'};
 if(auth)headers.Authorization='Bearer '+token;
 if(body!==undefined)headers['Content-Type']='application/json';
 if(prefer)headers.Prefer=prefer;
 const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(auth&&response.status===401){if(requestEpoch===sessionEpoch)clearSession();throw new Error('Sitzung abgelaufen. Bitte erneut anmelden.');}
 if(!response.ok){if(path==='/auth/v1/user'){let detail={};try{detail=await response.json()}catch{}const messages={same_password:'Das neue Passwort muss sich vom bisherigen unterscheiden.',weak_password:'Das neue Passwort erfüllt die Passwortregeln nicht.',current_password_mismatch:'Das bisherige Passwort ist falsch.',current_password_required:'Bitte bisheriges Passwort eingeben.',reauthentication_needed:'Bitte erneut anmelden und den Passwortwechsel sofort durchführen.'};const e=new Error(messages[detail.error_code]||'Passwort konnte nicht geändert werden (HTTP '+response.status+').');e.status=response.status;throw e;}const e=new Error(response.status===409?'Für dieses Datum existiert bereits eine Reflexion.':response.status===403?'Keine Berechtigung.':`Anfrage fehlgeschlagen (HTTP ${response.status}).`);e.status=response.status;throw e;}
 const text=await response.text();return text?JSON.parse(text):null;
}
export async function login(email,password){clearSession();const epoch=sessionEpoch;const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password},auth:false});if(epoch!==sessionEpoch)throw new Error('Anmeldung abgebrochen.');if(!data.access_token||!data.user?.id)throw new Error('Anmeldung fehlgeschlagen.');token=data.access_token;uid=data.user.id;return uid;}
export async function logout(){try{if(token)await request('/auth/v1/logout?scope=local',{method:'POST'})}finally{clearSession()}}
export function rows(table,query={}){return request('/rest/v1/'+table+'?'+new URLSearchParams(query));}
export function insert(table,body){return request('/rest/v1/'+table,{method:'POST',body,prefer:'return=representation'});}
export function update(table,filters,body){return request('/rest/v1/'+table+'?'+new URLSearchParams(filters),{method:'PATCH',body,prefer:'return=representation'});}
export function remove(table,filters){return request('/rest/v1/'+table+'?'+new URLSearchParams(filters),{method:'DELETE',prefer:'return=representation'});}

export function changePassword(currentPassword,password){return request('/auth/v1/user',{method:'PUT',body:{current_password:currentPassword,password}})}
export function confirmPasswordChange(){return request('/rest/v1/rpc/l4l_confirm_password_change',{method:'POST',body:{}})}

export function complaintStaff(){return request('/rest/v1/rpc/l4l_complaint_staff',{method:'POST',body:{}})}
export function sendComplaint(target,body,anonymous){return request('/rest/v1/rpc/l4l_send_complaint',{method:'POST',body:{p_target:target,p_body:body,p_anonymous:anonymous}})}
export function complaintInbox(limit=0,offset=0){return request('/rest/v1/rpc/l4l_complaint_inbox',{method:'POST',body:{p_limit:limit,p_offset:offset}})}
