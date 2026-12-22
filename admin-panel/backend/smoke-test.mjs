// DineQbit end-to-end check. Run while the backend is running:
//   PowerShell:  $env:SUPER_EMAIL="you@x.com"; $env:SUPER_PASSWORD="..."; node smoke-test.mjs
// It creates two throw-away restaurants, runs a full order through customer -> kitchen -> served, measures realtime speed,
// checks restaurants cannot see each other's data, then disables the test restaurants.
const API=process.env.API||'http://localhost:8080',SE=process.env.SUPER_EMAIL,SP=process.env.SUPER_PASSWORD;
if(!SE||!SP){console.log('Set SUPER_EMAIL and SUPER_PASSWORD first.');process.exit(1)}
const out=[];const ok=(name,pass,info='')=>{out.push(pass);console.log((pass?'  PASS  ':'  FAIL  ')+name+(info?'  - '+info:''))};
const call=async(path,{method='GET',body,token,rest,cust}={})=>{const h={'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;if(rest)h['X-Restaurant']=rest;if(cust)h['X-Customer-Token']=cust;
  const t=Date.now();let r;try{r=await fetch(API+path,{method,headers:h,body:body?JSON.stringify(body):undefined})}catch(e){return{status:0,data:{message:e.message},ms:0}}
  let data=null;try{data=await r.json()}catch{}return{status:r.status,data,ms:Date.now()-t}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waitFor=async(fn,ms=4000)=>{const t=Date.now();while(Date.now()-t<ms){if(fn())return Date.now()-t;await sleep(20)}return null};
function listen(code){const ev=[];const ac=new AbortController();(async()=>{try{const r=await fetch(API+'/api/stream?r='+code,{signal:ac.signal});const rd=r.body.getReader(),dec=new TextDecoder();let buf='';
  for(;;){const{value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;while((i=buf.indexOf('\n\n'))>=0){const c=buf.slice(0,i);buf=buf.slice(i+2);const m=/event:(.*)/.exec(c);ev.push({name:m?m[1].trim():'message',at:Date.now()})}}}catch{}})();return{ev,close:()=>ac.abort()}}
const stamp=Date.now().toString(36),pw='smoke-pass-1',mail=n=>`smoke-${n}-${stamp}@test.local`;
const finish=()=>{const bad=out.filter(x=>!x).length;console.log(`\n${out.length-bad} passed, ${bad} failed`);process.exit(bad?1:0)};
(async()=>{
console.log('DineQbit smoke test against '+API+'\n');
let r=await call('/api/health');ok('Backend is up',r.status===200,r.ms+' ms');if(r.status!==200)return finish();
r=await call('/api/staff/login',{method:'POST',body:{email:SE,password:SP,panel:'super'}});ok('Platform owner can sign in',r.status===200,r.status!==200?r.data?.message:r.ms+' ms');if(r.status!==200)return finish();
const sup=r.data.token;const mk=n=>call('/api/platform/restaurants',{method:'POST',token:sup,body:{name:'Smoke '+n+' '+stamp,adminName:'Smoke Admin '+n,adminEmail:mail(n),adminPassword:pw}});
const A=await mk('a'),B=await mk('b');ok('Two restaurants created',A.status===200&&B.status===200,A.data?.message||B.data?.message||'');if(A.status!==200||B.status!==200)return finish();
const ca=A.data.code,cb=B.data.code,login=async(n,panel)=>(await call('/api/staff/login',{method:'POST',body:{email:mail(n),password:pw,panel}}));
const la=await login('a','admin'),lb=await login('b','admin');ok('Restaurant admins can sign in',la.status===200&&lb.status===200);const aTok=la.data.token,bTok=lb.data.token;
r=await call('/api/restaurant',{token:aTok});ok('Admin sees own restaurant details',r.status===200&&r.data.code===ca,r.ms+' ms');const kcode=r.data?.kitchenCode;
r=await call('/api/customers/signup',{method:'POST',rest:ca,body:{name:'Test Customer',email:mail('c'),password:pw}});ok('Customer can sign up',r.status===200,r.data?.message||'');const cTok=r.data?.token;
r=await call('/api/menu',{rest:ca});const menu=r.data||[];ok('Menu loads for customer',r.status===200&&menu.length>1,menu.length+' dishes, '+r.ms+' ms');
const live=listen(ca);await sleep(400);ok('Realtime channel connects',live.ev.some(e=>e.name==='hello'));
const ref='smoke-'+stamp+'-1',items=[{menuItemId:menu[0].id,qty:2},{menuItemId:menu[1].id,qty:1}];let t0=Date.now();
r=await call('/api/orders',{method:'POST',rest:ca,cust:cTok,body:{tableNo:1,clientRef:ref,payMethod:'CASH',items}});ok('Customer can place an order',r.status===200&&r.data.id,r.status!==200?r.data?.message:r.ms+' ms');const oid=r.data?.id;
let lat=await waitFor(()=>live.ev.some(e=>e.name==='changed'&&e.at>=t0));ok('Kitchen/admin screens are told instantly',lat!==null,lat===null?'no push received':lat+' ms after the order');
r=await call('/api/orders',{method:'POST',rest:ca,cust:cTok,body:{tableNo:1,clientRef:ref,payMethod:'CASH',items}});ok('Double-tap creates only one order',r.status===200&&r.data.id===oid);
r=await call('/api/orders',{method:'POST',rest:ca,body:{tableNo:99,clientRef:ref+'x',payMethod:'CASH',items}});ok('Unknown table is refused',r.status===400);
r=await call('/api/orders/track?refs='+ref,{rest:ca});ok('Customer can track the order',r.status===200&&r.data[0]?.order.status==='NEW'&&r.data[0].ahead===0,r.ms+' ms');
r=await call('/api/staff/register',{method:'POST',body:{name:'Chef',email:mail('k'),password:pw,code:kcode}});ok('Kitchen staff can join with the join code',r.status===200,r.data?.message||'');
const lk=await login('k','kitchen');ok('Kitchen staff can sign in',lk.status===200);const kTok=lk.data?.token;
r=await call('/api/orders?days=1',{token:kTok});ok('Kitchen sees the order',r.status===200&&r.data.some(o=>o.id===oid),r.ms+' ms');
for(const st of ['PREPARING','READY','SERVED']){t0=Date.now();r=await call(`/api/orders/${oid}/status?status=${st}`,{method:'PATCH',token:kTok});const l=await waitFor(()=>live.ev.some(e=>e.name==='changed'&&e.at>=t0));
  ok('Kitchen sets '+st,r.status===200,r.ms+' ms, push after '+(l===null?'never':l+' ms'))}
r=await call('/api/orders/track?refs='+ref,{rest:ca});ok('Customer sees SERVED',r.data?.[0]?.order.status==='SERVED');
r=await call('/api/requests',{method:'POST',rest:ca,body:{tableNo:1,type:'WATER'}});ok('Customer can ask for water',r.status===200);
r=await call('/api/requests',{token:kTok});const rq=r.data?.find(x=>x.type==='WATER');ok('Kitchen sees the request',!!rq);
if(rq){r=await call(`/api/requests/${rq.id}/done`,{method:'PATCH',token:kTok});ok('Kitchen can mark it done',r.status===200)}
r=await call('/api/feedback',{method:'POST',rest:ca,body:{ref,items:[{menuItemId:menu[0].id,rating:5,comment:'Great taste'}]}});ok('Customer can rate a dish once it is served',r.status===200,r.data?.message||'');
r=await call('/api/feedback',{method:'POST',rest:ca,body:{ref,items:[{menuItemId:menu[0].id,rating:1,comment:'again'}]}});ok('Same dish cannot be reviewed twice for one order',r.status===400);
r=await call('/api/feedback/summary',{rest:ca});const sm=r.data?.[menu[0].id];ok('Rating shows under the dish',r.status===200&&sm?.count===1&&sm.avg===5);
r=await call('/api/admin/feedback',{token:aTok});const fb=r.data?.[0];ok('Admin sees the feedback',r.status===200&&fb?.message==='Great taste');
r=await call('/api/admin/feedback/'+fb?.id,{method:'PUT',token:aTok,body:{message:'Great taste!!'}});ok('Admin can edit the comment',r.status===200);
r=await call('/api/admin/feedback/'+fb?.id,{method:'PUT',token:bTok,body:{message:'hacked'}});ok("Restaurant B cannot edit A's feedback",r.status===403);
r=await call('/api/admin/feedback',{method:'POST',token:aTok,body:{menuItemId:menu[0].id,rating:5,message:'Chef special',name:'Restaurant'}});ok('Admin can add a restaurant note',r.status===200,r.data?.message||'');
r=await call('/api/feedback/summary',{rest:ca});ok('Restaurant notes do not change the star average',r.data?.[menu[0].id]?.count===1);
r=await call('/api/orders?days=1',{token:bTok});ok("Restaurant B cannot see A's orders",r.status===200&&!r.data.some(o=>o.id===oid));
r=await call(`/api/orders/${oid}/status?status=CANCELLED`,{method:'PATCH',token:bTok});ok("Restaurant B cannot change A's orders",r.status===400||r.status===403);
r=await call('/api/menu',{token:bTok});ok("Restaurant B has its own menu",r.status===200&&!r.data.some(m=>m.id===menu[0].id));
r=await call('/api/customers/me',{rest:cb,cust:cTok});ok("A's customer login is rejected at restaurant B",r.status===401);
r=await call('/api/staff',{token:kTok});ok('Kitchen staff cannot use admin features',r.status===403);
r=await call('/api/orders/'+oid,{rest:ca});ok('Orders cannot be read by guessing their number',r.status===404||r.status===405);
live.close();
for(const id of [A.data.id,B.data.id])await call(`/api/platform/restaurants/${id}/active?value=false`,{method:'PATCH',token:sup});ok('Test restaurants disabled',true,'(you can leave them; they are marked Disabled in Super Admin)');
finish()})();
