
const base = 'https://sjofvpbvidvletwmisal.supabase.co';
const publicKey = 'sb_publishable_gdY_ursb73QwgkkQ_PQcvQ_1gHLz2mo';
export const localOnly = new URLSearchParams(location.search).get('modo') === 'local';
const sessions = new Map();
// Keep only Supabase-issued session tokens, never passwords or registry data.
const sessionKey = 'Cadastro-Telecentro:cloud-session:v1';
function storedSession(){try{return JSON.parse(sessionStorage.getItem(sessionKey)||'null');}catch{return null;}}
function storeSession(s){try{sessionStorage.setItem(sessionKey,JSON.stringify({access:s.access,refresh:s.refresh,expires:s.expires}));}catch{}}
function clearStoredSession(){try{sessionStorage.removeItem(sessionKey);}catch{}}
function publicUser(u){
 if(!roles.includes(u?.app_metadata?.telecentro_role)||!u?.app_metadata?.telecentro_username||u?.app_metadata?.telecentro_active===false)throw Object.assign(new Error('Conta sem permissão no Supabase.'),{status:403});
 return {id:u.id,name:u.app_metadata.telecentro_name??(u.app_metadata.telecentro_username==='telecentro'?'Telecentro':u.app_metadata.telecentro_username),username:u.app_metadata.telecentro_username,role:u.app_metadata.telecentro_role,active:true,createdAt:u.created_at,lastLoginAt:u.last_sign_in_at??null};
}
function tokenData(data){
 if(typeof data?.access_token!=='string'||typeof data?.refresh_token!=='string')throw new Error('Sessão inválida.');
 return {access:data.access_token,refresh:data.refresh_token,expires:Date.now()+Math.max(0,(data.expires_in??3600)-60)*1000};
}
async function accessToken(handle){
 const s=sessions.get(handle);
 if(!s)return handle;
 if(s.expires>Date.now())return s.access;
 if(!s.pending){
  s.pending=(async()=>{
   try{
    const data=await call('/auth/v1/token?grant_type=refresh_token',null,'POST',{refresh_token:s.refresh});
    if(sessions.get(handle)!==s)throw new Error('Sessão encerrada.');
    const user=publicUser(data.user);
    if(user.id!==s.user.id||user.role!==s.user.role)throw Object.assign(new Error('Seu acesso mudou. Entre novamente.'),{status:403});
    Object.assign(s,tokenData(data),{user});storeSession(s);return s.access;
   }catch(e){if([400,401,403].includes(e.status)&&sessions.get(handle)===s){clearStoredSession();sessions.delete(handle);window.dispatchEvent(new Event('telecentro-session-ended'));}throw e;}
   finally{s.pending=null;}
  })();
 }
 return s.pending;
}
function startCloudSession(data,user){
 const handle=crypto.randomUUID();
 const s={...tokenData(data),user,pending:null};
 sessions.set(handle,s);
 return handle;
}
const roles = ['admin','editor','viewer'];
const staffEmail = alias => alias === 'telecentro' ? 'telecentro281@gmail.com' : alias.includes('@') ? alias : alias+'@telecentro.example.com';
const rpc=(token,name,body={},signal)=>call('/rest/v1/rpc/'+name,token,'POST',body,signal);
const staff=(token,action,payload,id)=>call('/functions/v1/telecentro-users',token,'POST',{action,payload,id});
const fail = message => { throw new Error(message); };
async function call(path, token, method='GET', body, signal) {
  const headers = {apikey:publicKey, Accept:'application/json'};
  if (token) headers.Authorization = 'Bearer '+await accessToken(token);
  if (body !== undefined) headers['Content-Type']='application/json';
  if (method==='PATCH') headers.Prefer='return=representation';
  const res=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal,cache:'no-store'});
  const data=await res.json().catch(()=>null);
  if (!res.ok) throw Object.assign(new Error(res.status===400 && typeof data?.error==='string' ? data.error : res.status===400 && typeof data?.message==='string' ? data.message : res.status===401 ? 'Usuário ou senha inválidos, ou sessão expirada.' : res.status===403 ? 'Acesso não autorizado.' : res.status===429 ? 'Muitas tentativas. Tente novamente mais tarde.' : 'Não foi possível concluir a operação no Supabase ('+res.status+').'),{status:res.status});
  return data;
}
function session(token) {
  const s=sessions.get(token);
  if(!s)fail('Sessão expirada. Entre novamente.');
  return s;
}
async function load(token,defaults,signal) {
  session(token);
  const rows=await call('/rest/v1/telecentro_cloud?id=eq.1&select=revision,state',token,'GET',undefined,signal);
  if(!Array.isArray(rows)||rows.length!==1)fail('A conta não possui acesso ao banco de cadastros.');
  const row=rows[0], state=row.state;
  if(!state||!Array.isArray(state.people)||!Array.isArray(state.backups)||!Array.isArray(state.auditLogs))fail('Estrutura do banco inválida. Nenhum dado foi alterado.');
  state.settings={...defaults,...state.settings};
  return {revision:row.revision,state};
}
async function save(token,revision,state) {
  session(token);
  const rows=await call('/rest/v1/telecentro_cloud?id=eq.1&revision=eq.'+encodeURIComponent(revision)+'&select=revision',token,'PATCH',{state});
  if(!Array.isArray(rows)||rows.length!==1)fail('Os dados mudaram em outro computador. Repita a operação; nada foi sobrescrito.');
}
const csvCell=v=>'"'+(/^[\s]*[=+\-@]/.test(String(v??''))?"'":"")+String(v??'').replace(/"/g,'""')+'"';
const modeUrl=local=>{const u=new URL(location.href);if(local)u.searchParams.set('modo','local');else u.searchParams.delete('modo');return u.href;};
let bar;
function showBar(token, importFile) {
  if(bar)bar.remove();
  bar=document.createElement('aside');
  bar.setAttribute('aria-label','Armazenamento');
  Object.assign(bar.style,{position:'fixed',bottom:'10px',right:'10px',zIndex:'9999',background:'#fff',border:'1px solid #cbd5e1',borderRadius:'8px',padding:'7px 11px',font:'12px system-ui',boxShadow:'0 2px 8px #0002',display:'flex',gap:'10px',alignItems:'center'});
  const label=document.createElement('span');label.textContent=localOnly?'Modo local — não sincroniza':'Modo nuvem — Supabase';bar.append(label);
  if(token&&importFile){
    const button=document.createElement('button');button.type='button';button.textContent='Importar backup JSON';button.style.cssText='color:#1d4ed8;text-decoration:underline;cursor:pointer';
    const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
    button.onclick=()=>input.click();
    input.onchange=async()=>{const f=input.files?.[0];if(!f)return;button.disabled=true;try{const data=JSON.parse(await f.text());if(!Array.isArray(data.people))fail('Arquivo sem lista de cadastros.');if(confirm('Importar '+data.people.length+' registros sem sobrescrever os existentes?')){const result=await importFile(data.people);alert(result);location.reload();}}catch(e){alert(e.message||'Falha na importação.');}finally{button.disabled=false;input.value='';}};
    bar.append(button,input);
  }
  const link=document.createElement('a');link.href=modeUrl(!localOnly);link.textContent=localOnly?'Voltar à nuvem':'Cadastros locais antigos';link.style.cssText='color:#1d4ed8;text-decoration:underline';bar.append(link);
  document.body.append(bar);
}
export function closeCloudSession(token) {
  const s=token&&sessions.get(token);clearStoredSession();sessions.clear();showBar();if(s)void call('/auth/v1/logout?scope=local',s.access,'POST').catch(()=>{});
}
export function createCloudClient({localApi,localClose,defaults,normalize,unique,audit,backup,automatic}) {
  const status={needsSetup:false,platformName:defaults.platformName,organizationName:defaults.organizationName};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>showBar(),{once:true});else showBar();
  async function mutate(token,fn) {
    const row=await load(token,defaults);const result=await fn(row.state,session(token).user);
    await save(token,row.revision,row.state);return result;
  }
  async function importPeople(token,people) {
    return mutate(token,async (state,user)=>{
      let added=0,duplicates=0,conflicts=0,invalid=0;
      if(people.length>10000)fail('Arquivo muito grande; divida em lotes.');
      await backup(state,user,'pre-restore');
      for(const p of people){
        try{
          if(!p||typeof p.id!=='string'||!/^[0-9a-f-]{36}$/i.test(p.id))throw Error('ID inválido');
          const input=normalize({...p,rg:p.rg??'',cpf:p.cpf??'',address:p.address??'',description:p.description??'',phone:p.phone??'',photoDataUrl:p.photoDataUrl??null},{...state.settings,requirePhoto:false,validateCpfDigits:false});
          const existing=state.people.find(x=>x.id===p.id);
          if(existing){if(['name','rg','cpf','phone','address','description','photoDataUrl'].every(k=>(existing[k]??'')===(input[k]??'')))duplicates++;else conflicts++;continue;}
          if(input.cpfDigits&&state.people.some(x=>x.cpfDigits===input.cpfDigits)){conflicts++;continue;}
          const date=v=>typeof v==='string'&&!Number.isNaN(Date.parse(v))?new Date(v).toISOString():new Date().toISOString();
          state.people.push({...input,id:p.id,createdAt:date(p.createdAt),updatedAt:date(p.updatedAt),createdByName:typeof p.createdByName==='string'?p.createdByName.slice(0,80):user.name,updatedByName:typeof p.updatedByName==='string'?p.updatedByName.slice(0,80):user.name});added++;
        }catch{invalid++;}
      }
      audit(state,user,'CREATE_PERSON','Importação','Importados: '+added+'; existentes: '+duplicates+'; conflitos: '+conflicts+'; inválidos: '+invalid);
      return 'Importados: '+added+' | Já existentes: '+duplicates+' | Conflitos preservados: '+conflicts+' | Inválidos: '+invalid+'. Mantenha o backup original.';
    });
  }
  const readStaff=async(token,signal)=>{session(token);const r=await rpc(token,'telecentro_read_registry',{},signal);if(!Array.isArray(r.people)||!roles.includes(r.role))fail('Acesso ao cadastro indisponível.');if(r.role!==session(token).user.role)fail('Seu perfil mudou. Entre novamente.');return {...r,settings:{...defaults,...r.settings}};};
  let restoring=null;
  async function restoreSession(){
    if(localOnly)return null;
    if(restoring)return restoring;
    restoring=(async()=>{
      const saved=storedSession();
      if(!saved||typeof saved.refresh!=='string'||typeof saved.access!=='string')return null;
      let handle;
      try{
        let credentials=saved;
        if(!(saved.expires>Date.now())){
          const data=await call('/auth/v1/token?grant_type=refresh_token',null,'POST',{refresh_token:saved.refresh});
          credentials=tokenData(data);storeSession(credentials);
        }
        const user=publicUser(await call('/auth/v1/user',credentials.access));
        handle=crypto.randomUUID();sessions.set(handle,{...credentials,user,pending:null});
        const state=await readStaff(handle);
        storeSession(sessions.get(handle));
        showBar(user.role==='admin'?handle:null,user.role==='admin'?people=>importPeople(handle,people):null);
        return {token:handle,user,settings:state.settings};
      }catch(e){
        if(handle)sessions.delete(handle);
        if([400,401,403].includes(e.status)){clearStoredSession();return null;}
        throw e;
      }
    })();
    try{return await restoring;}finally{restoring=null;}
  }
  return {
    restoreSession,
    api:{
      async getAuthStatus(){return status;},
      async setupAdmin(){fail('O administrador da nuvem já foi configurado.');},
      async login({username,password}){
        const alias=username.trim().toLowerCase();
        if(!alias)fail('Informe seu usuário.');
        const data=await call('/auth/v1/token?grant_type=password',null,'POST',{email:staffEmail(alias),password});
        const user=publicUser(data?.user), token=startCloudSession(data,user);
        if(user.role!=='admin'){try{const r=await readStaff(token);storeSession(sessions.get(token));showBar();return {token,user,settings:r.settings};}catch(e){sessions.delete(token);throw e;}}
        let row;
        try{row=await load(token,defaults);const count=row.state.backups.length;await automatic(row.state);audit(row.state,user,'LOGIN',user.username,'Acesso autenticado no Supabase.');await save(token,row.revision,row.state);row=await load(token,defaults);}catch(e){sessions.delete(token);throw e;}
        showBar(token,people=>importPeople(token,people));
        // Import only after both cloud and local administrator authenticate. Never delete the source.
        if(!localOnly&&user.username==='telecentro'){
          let old;
          try{old=await localApi.login({username:'telecentro',password});}catch{}
          if(old){
            try{if(old.user.role==='admin'){const result=await localApi.listPeople(old.token);const pending=result.people.filter(p=>!row.state.people.some(x=>x.id===p.id));if(pending.length&&confirm('Há '+pending.length+' cadastros locais. Copiar para o Supabase sem apagar ou sobrescrever?')){alert(await importPeople(token,pending));row=await load(token,defaults);}}}
            catch(e){alert('Os registros locais foram preservados. '+(e.message||'Use a importação de backup.'));}
            finally{localClose(old.token);}
          }
        }
        storeSession(sessions.get(token));
        return {token,user,settings:row.state.settings};
      },
      async getMe(token){const r=await readStaff(token);return {user:session(token).user,settings:r.settings};},
      async listPeople(token,q='',signal){const state=await readStaff(token,signal);const term=q.trim().toLocaleLowerCase('pt-BR');return {people:state.people.filter(p=>!term||[p.name,p.rg,p.cpf,p.cpfDigits,p.phone,p.address,p.description].some(v=>String(v??'').toLocaleLowerCase('pt-BR').includes(term))),total:state.people.length};},
      createPerson:(token,payload)=>{session(token);return rpc(token,'telecentro_write_person',{person_id:null,payload});},
      updatePerson:(token,id,payload)=>{session(token);return rpc(token,'telecentro_write_person',{person_id:id,payload});},
      deletePerson:(token,id)=>mutate(token,async(state,user)=>{const i=state.people.findIndex(p=>p.id===id);if(i<0)fail('Cadastro não encontrado.');await backup(state,user,'pre-restore');const [p]=state.people.splice(i,1);audit(state,user,'DELETE_PERSON',p.name,'Cadastro excluído após backup.');return {deletedId:id};}),
      async getAdminOverview(token){const {state}=await load(token,defaults);const {users}=await staff(token,'list');return {users,settings:state.settings,backups:state.backups.map(b=>b.record),auditLogs:state.auditLogs.slice(0,80)};},
      createUser:(token,payload)=>staff(token,'create',payload),updateUser:(token,id,payload)=>staff(token,'update',payload,id),deleteUser:(token,id)=>staff(token,'delete',{},id),
      updateSettings:(token,changes)=>mutate(token,(state,user)=>{const s=state.settings;for(const k of ['requirePhoto','validateCpfDigits','preventDuplicateCpf','maskCpfForViewer','autoBackupEnabled'])if(typeof changes[k]==='boolean')s[k]=changes[k];for(const k of ['platformName','organizationName'])if(typeof changes[k]==='string'&&changes[k].trim())s[k]=changes[k].trim().slice(0,80);if(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(changes.backupTime??''))s.backupTime=changes.backupTime;if(Number.isFinite(changes.backupRetentionDays))s.backupRetentionDays=Math.max(3,Math.min(90,Math.round(changes.backupRetentionDays)));audit(state,user,'UPDATE_SETTINGS',s.platformName,'Configurações atualizadas.');return {settings:s};}),
      createBackup:(token)=>mutate(token,async(state,user)=>({backup:await backup(state,user,'manual'),settings:state.settings})),
      restoreBackup:(token,id)=>mutate(token,async(state,user)=>{const b=state.backups.find(b=>b.record.id===id);if(!b)fail('Backup não encontrado.');const data=JSON.parse(b.content);if(!Array.isArray(data.people))fail('Backup inválido.');await backup(state,user,'pre-restore');state.people=data.people;state.settings={...defaults,...data.settings,lastBackupAt:state.settings.lastBackupAt,lastBackupStatus:state.settings.lastBackupStatus};audit(state,user,'RESTORE_BACKUP',b.record.filename,'Backup restaurado.');return {restoredCount:state.people.length,settings:state.settings,backups:state.backups.map(x=>x.record)};})
    },
    async download(url,filename,token){const {state}=await load(token,defaults);if(url==='/api/admin/export-csv'){const rows=state.people.map(p=>[p.name,p.rg,p.cpf,p.phone,p.address,p.description,p.createdAt,p.updatedAt,p.createdByName,p.updatedByName].map(csvCell).join(';'));return {blob:new Blob(['\uFEFF'+['Nome;RG;CPF;Telefone;Endereço;Descrição;Criado em;Atualizado em;Criado por;Atualizado por',...rows].join('\r\n')],{type:'text/csv;charset=utf-8'}),filename};}const match=/^\/api\/admin\/backups\/([^/]+)\/download$/.exec(url);const b=match&&state.backups.find(x=>x.record.id===decodeURIComponent(match[1]));if(!b)fail('Backup não encontrado.');return {blob:new Blob([b.content],{type:'application/json'}),filename:b.record.filename};}
  };
}
