import React,{useState} from 'react';
import {Modal,Button,Field} from './ui';

const hex=(a:Uint8Array)=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
export default function Recovery({owner,account,close,done,t,lang}:any){
 const [action,set]=useState(owner?'recoverOwner':account?.viewerSaved?'logoutViewer':'loginViewer');
 const [code,key]=useState(''),[hash,stamp]=useState(''),[receipt,save]=useState('');
 const [busy,wait]=useState(false),[error,fail]=useState('');
 const tr=(en:string,ms:string)=>lang==='ms'?ms:en;
 const recovery=action.startsWith('recover'),logout=action==='logoutViewer',fresh=action!=='loginViewer';
 const title=owner?tr('Recover owner access','Pulihkan akses pemilik'):tr('Viewer profile','Profil penonton');
 const label=logout?t('logout'):recovery?tr('Reset password','Tetapkan semula kata laluan'):fresh?tr('Save profile','Simpan profil'):t('login');
 return <Modal title={title} onClose={close}>
 {receipt?<><p>{tr('Save your new recovery code privately. It is shown only once.','Simpan kod pemulihan baharu secara peribadi. Kod hanya dipaparkan sekali.')}</p><code style={{overflowWrap:'anywhere',userSelect:'all'}}>{receipt}</code><p><Button onClick={close}>{t('close')}</Button></p></>:<>
 {!owner&&!logout&&<><p>{tr('Watching is free without an account. Save your chat name for other devices.','Tonton tanpa akaun. Simpan nama sembang untuk peranti lain.')}</p><div className="actions">{['loginViewer','saveViewer','recoverViewer'].map((a,i)=><button key={a} disabled={busy||a===action} className="text-button" onClick={()=>{set(a);fail('');key('')}}>{[t('login'),tr('Register','Daftar'),tr('Forgot password','Lupa kata laluan')][i]}</button>)}</div></>}
 {owner&&<details><summary>{tr('Generate a one-time code','Jana kod sekali guna')}</summary>
 <p>{tr('Keep this page open. In Cloudflare → goalforge-football1 → Settings → Variables and Secrets, deploy this SHA-256 value as a Secret named OWNER_RECOVERY_SHA256. Never use a value from another person.','Biarkan halaman ini terbuka. Di Cloudflare → goalforge-football1 → Settings → Variables and Secrets, deploy nilai SHA-256 ini sebagai Secret bernama OWNER_RECOVERY_SHA256. Jangan guna nilai daripada orang lain.')}</p>
 <button className="text-button" disabled={busy} onClick={async()=>{const c=hex(crypto.getRandomValues(new Uint8Array(32)));stamp(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c)))));key(c)}}>{tr('Generate','Jana')}</button>
 {hash&&<Field label="Cloudflare · SHA-256"><input readOnly value={hash} onFocus={e=>e.target.select()}/></Field>}</details>}
 <form key={action} onSubmit={async e=>{
 e.preventDefault();const data=new FormData(e.currentTarget);fail('');
 if(fresh&&!logout&&data.get('password')!==data.get('confirm'))return fail(tr('Passwords differ','Kata laluan tidak sama'));
 wait(true);
 try{
 const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,username:data.get('username'),password:data.get('password'),code:code.trim()})});
 const d=await r.json();
 if(!r.ok)return fail(r.status===429?t('rateError'):r.status===409?tr('Username unavailable','Nama pengguna tidak tersedia'):tr('Check your details or recovery code.','Semak maklumat atau kod pemulihan.'));
 if(d.code)save(d.code);
 await done();if(!d.code)close()
 }catch{fail(t('requestFailed'))}finally{wait(false)}
 }}>
 {!logout&&<>
 {recovery&&<Field label={tr('Private recovery code','Kod pemulihan peribadi')}><input type="password" autoComplete="off" required value={code} onChange={e=>key(e.target.value)}/></Field>}
 <Field label={(owner?tr('New ','Baharu · '):'')+t('username')+' (3–32)'}><input required name="username" autoComplete="username" pattern="[A-Za-z0-9_.\-]{3,32}"/></Field>
 <Field label={t('password')+' (12–128)'}><input required name="password" type="password" minLength={12} maxLength={128} autoComplete={fresh?'new-password':'current-password'}/></Field>
 {fresh&&<Field label={tr('Confirm password','Sahkan kata laluan')}><input required type="password" name="confirm" autoComplete="new-password"/></Field>}</>}
 {error&&<p role="alert">{error}</p>}<Button variant="coral" disabled={busy} type="submit">{label}</Button></form></>}</Modal>
}
