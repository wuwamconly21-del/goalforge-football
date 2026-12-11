import assert from 'node:assert/strict';import {load,cleanup,memory} from './load.mjs';
const {createPasswordAccountHandler,resolveSession}=await load('password-auth'),{createArenaHandler}=await load('arena-server'),{digest}=await load('arena-access'),db=memory(),owner={},guest={},one={},two={};const realNow=Date.now;let now=1e8;Date.now=()=>now;
async function call(body,jar=guest,query=''){const r=new Request('https://goal.test/api/account'+query,{method:body?'POST':'GET',headers:{cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join(';')},...(body?{body:JSON.stringify(body)}:{})}),res=await createPasswordAccountHandler(db,{ownerRecoveryHash:await digest('a'.repeat(64)),setupHash:await digest('test-setup'),clientIp:'test-'+(jar===owner?'owner':jar===one?'one':jar===two?'two':'guest')})(r);for(const c of res.headers.getSetCookie()){const [key,value]=c.split(';')[0].split('=');jar[key]=value}return {status:res.status,...await res.json()}}
try{
 assert.equal((await call({action:'setupPassword',username:'owner',password:'Owner-password-123',setupKey:'test-setup'},owner)).status,200);assert((await call(null,owner)).owner);
 assert.equal((await call(null,guest,'?admins=1')).status,403);assert.equal((await call({action:'createAdminInvite'},guest)).status,403);
 let invite=await call({action:'createAdminInvite',label:'Second host'},owner);assert.equal(invite.status,200);assert.match(invite.inviteToken,/^[a-f0-9]{64}$/);const stored=JSON.parse((await db.get('__password_admin')).data);assert(!JSON.stringify(stored).includes(invite.inviteToken));
 let accepted=await call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'CoHost',password:'Cohost-password-123'},one);assert.equal(accepted.status,200);let profile=await call(null,one);assert(profile.organizer&&!profile.owner);assert.equal(profile.user.name,'cohost');assert(!JSON.stringify(profile).includes('hash'));assert.equal((await call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'replay',password:'Replay-password-123'},two)).status,403);
 assert.equal((await call({action:'createAdminInvite'},one)).status,403);assert.equal((await call(null,one,'?admins=1')).status,403);
 const req=new Request('https://goal.test/api/arena',{method:'POST',headers:{cookie:Object.entries(one).map(([k,v])=>k+'='+v).join(';')},body:JSON.stringify({action:'create',autoFlow:false,preset:'custom',name:'Created by second admin'})}),identity=await resolveSession(req,db),created=await createArenaHandler(db,{identity,passwordOnly:true})(req);assert.equal(created.status,200,'invited admin can manage tournaments');
 const originalSession={...one};assert.equal((await call({action:'changePassword',currentPassword:'Cohost-password-123',password:'Changed-password-123'},one)).status,200);assert(!(await call(null,originalSession)).organizer);assert((await call(null,owner)).owner,'child rotation must not affect owner');assert((await call(null,one)).organizer);
 let list=await call(null,owner,'?admins=1');assert.equal(list.admins.length,2);assert(!JSON.stringify(list).includes('hash'));assert.equal((await call({action:'revokeAdmin',adminId:'owner'},owner)).status,400);
 assert.equal((await call({action:'revokeAdmin',adminId:list.admins[1].id},owner)).status,200);assert(!(await call(null,one)).organizer);assert.equal((await call({action:'login',username:'cohost',password:'Changed-password-123'},one)).status,401);
 invite=await call({action:'createAdminInvite'},owner);list=await call(null,owner,'?admins=1');const pending=list.invites.find(v=>!v.used&&!v.revoked);await call({action:'revokeAdminInvite',inviteId:pending.id},owner);assert.equal((await call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'cancelled',password:'Cancelled-password-123'},two)).code,'invalidAdminInvite');
 invite=await call({action:'createAdminInvite'},owner);now+=86400001;assert.equal((await call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'expired',password:'Expired-password-123'},two)).code,'invalidAdminInvite');
 // Restore owner session after elapsed time, then race two claims on one invitation.
 await call({action:'login',username:'owner',password:'Owner-password-123'},owner);invite=await call({action:'createAdminInvite'},owner);const results=await Promise.all([call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'raceone',password:'Race-one-password-123'},one),call({action:'acceptInvite',inviteToken:invite.inviteToken,username:'racetwo',password:'Race-two-password-123'},two)]);assert.deepEqual(results.map(v=>v.status).sort(),[200,409]);
 for(let i=0;i<6;i++)assert.equal((await call({action:'createAdminInvite'},owner)).status,200);assert.equal((await call({action:'createAdminInvite'},owner)).code,'adminLimit');
 const csrf=await createPasswordAccountHandler(db)(new Request('https://goal.test/api/account',{method:'POST',headers:{origin:'https://evil.test'},body:JSON.stringify({action:'createAdminInvite'})}));assert.equal(csrf.status,403);
 now+=700000;
 const recovery={action:'recoverOwner',code:'a'.repeat(64),username:'newowner',password:'a-new-owner-password'};
 const previous={...owner},fresh={};
 assert.equal((await call({...recovery,code:'b'.repeat(64)},fresh)).status,403);
 assert.equal((await call(recovery,fresh)).status,200);
 assert.equal((await call(null,fresh)).owner,true);
 assert.equal((await call(null,previous)).owner,false);
 assert.equal((await call(recovery,previous)).status,403);
 const viewer={},other={};await call(null,viewer);await call(null,other);
 const base={username:'newowner',password:'viewer-password-123'};
 const saved=await call({...base,action:'saveViewer'},viewer);
 assert.equal(saved.status,200);assert.equal((await call(null,viewer)).organizer,false);
 const reset={...base,action:'recoverViewer',password:'new-viewer-password',code:saved.code};
 assert.equal((await call(reset,other)).status,200);
 assert.equal((await call(null,viewer)).viewerSaved,false);
 assert.equal((await call(reset,viewer)).status,403);
 assert.equal((await call({...base,action:'loginViewer'},viewer)).status,401);
 assert.equal((await call({...base,password:reset.password,action:'loginViewer'},viewer)).status,200);
 assert.equal((await call(null,viewer)).viewerSaved,true);
 console.log('PASS: owner-only admin invitations, hashed single-use 24h tokens, duplicate claim CAS, eight-admin capacity, no privilege escalation, password isolation, access revocation and protected owner.');
}finally{Date.now=realNow;cleanup()}
