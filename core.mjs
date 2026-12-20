import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import menu from './menu.json' with {type:'json'};
export const statuses = ['received','confirmed','preparing','out_for_delivery','delivered','cancelled'];
const nextStatus={received:['received','confirmed','cancelled'],confirmed:['confirmed','preparing','cancelled'],preparing:['preparing','out_for_delivery','cancelled'],out_for_delivery:['out_for_delivery','delivered','cancelled'],delivered:['delivered'],cancelled:['cancelled']};
const cookieName='av_admin';
const enc=s=>Buffer.from(s).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('hex');
const hmac=(secret,s)=>createHmac('sha256',secret).update(s).digest('base64url');
const eq=(a,b)=>{const x=Buffer.from(digest(String(a)),'hex'),y=Buffer.from(digest(String(b)),'hex');return timingSafeEqual(x,y)};
const ist=ms=>new Date(ms+330*60000).toISOString().slice(0,16);
const text=(v,max)=>typeof v==='string'?v.trim().replace(/[\s\u0000-\u001F\u007F]+/g,' ').slice(0,max+1):'';
const idRe=/^AV-\d{8}-[A-F0-9]{20}$/;
const keyFor=id=>idRe.test(id)?'orders/'+id.slice(3,7)+'-'+id.slice(7,9)+'/'+id:null;
class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new HttpError(status,message)};
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...extra}});
const sessionCookie=(value,maxAge)=>cookieName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+maxAge;
function config(env){const password=env.ADMIN_PASSWORD||'',secret=env.ADMIN_SESSION_SECRET||'';if(password.length<14||password.length>200||secret.length<32)fail(503,'Order service is not configured. Contact Amma Virundhu.');return {password,secret}}
async function body(req){
 if(req.method!=='POST')fail(405,'Method not allowed.');
 const origin=req.headers.get('origin');if(origin!==new URL(req.url).origin)fail(403,'Request origin rejected.');
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))fail(415,'JSON required.');
 const len=Number(req.headers.get('content-length')||0);if(len>16000)fail(413,'Request too large.');
 const raw=await req.text();if(Buffer.byteLength(raw)>16000)fail(413,'Request too large.');
 let b;try{b=JSON.parse(raw)}catch{fail(400,'Invalid JSON.')}
 if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'Invalid request.');return b;
}
function auth(req,secret,now){
 const value=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 if(!value||value.length>1000)fail(401,'Please sign in.');
 const [payload,signature,...extra]=value.split('.');if(extra.length||!payload||!signature||!eq(signature,hmac(secret,'session:'+payload)))fail(401,'Please sign in.');
 let token;try{token=JSON.parse(Buffer.from(payload,'base64url').toString())}catch{fail(401,'Please sign in.')}
 if(token?.role!=='admin'||!Number.isSafeInteger(token.exp)||token.exp<=now)fail(401,'Your session expired. Sign in again.');
}
function validateOrder(b,now){
 if(typeof b.requestId!=='string'||!/^\d{13}-[a-f0-9]{32}$/.test(b.requestId))fail(400,'Invalid order request ID.');
 const createdMs=Number(b.requestId.slice(0,13));if(Math.abs(now-createdMs)>86400000)fail(409,'Order request expired. If you already paid, contact Amma Virundhu before trying again.');
 const name=text(b.name,80),mobile=typeof b.phone==='string'?b.phone.trim().replace(/[\s()-]/g,''):'',address=text(b.address,350),notes=text(b.notes,200),reference=typeof b.paymentReference==='string'?b.paymentReference.trim().toUpperCase():'';
 if(name.length<2||name.length>80||!/[\p{L}]/u.test(name)||!/^(?:\+91|91)?[6-9][0-9]{9}$/.test(mobile)||address.length<10||address.length>350||notes.length>200)fail(400,'Check the name, mobile number and delivery address.');
 if(typeof b.bookingDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.bookingDate)||typeof b.bookingTime!=='string'||!/^\d{2}:\d{2}$/.test(b.bookingTime))fail(400,'Enter a future delivery date and time.');
 const delivery=b.bookingDate+'T'+b.bookingTime;let dateMs=Date.parse(delivery+':00+05:30');
 if(!Number.isFinite(dateMs)||ist(dateMs)!==delivery||delivery<=ist(now))fail(400,'Select a valid future delivery date and time (IST).');
 if(!['upi','qr'].includes(b.paymentMode)||b.paymentCompleted!==true||b.consent!==true||!/^[A-Z0-9][A-Z0-9-]{5,49}$/.test(reference))fail(400,'Confirm payment and enter the transaction reference.');
 if(!Array.isArray(b.items)||b.items.length<1||b.items.length>100)fail(400,'Select valid items.');
 let totalQty=0,subtotalPaise=0;const seen=new Set(),items=[];
 for(const row of b.items){if(!row||!Number.isInteger(row.id)||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>50||seen.has(row.id)||!menu[row.id])fail(400,'Invalid cart quantities or menu item.');seen.add(row.id);totalQty+=row.quantity;const item=menu[row.id];const unitPaise=Math.round(item.price*100);subtotalPaise+=unitPaise*row.quantity;items.push({id:row.id,name:item.name,portion:item.portion,quantity:row.quantity,unitPaise,linePaise:unitPaise*row.quantity})}
 if(totalQty>100)fail(400,'Maximum total quantity is 100.');
 items.sort((a,b)=>a.id-b.id);
 const discountPaise=subtotalPaise>70000?Math.round(subtotalPaise*.1):0,totalPaise=subtotalPaise-discountPaise;
 if(!Number.isSafeInteger(b.reportedAmountPaise)||b.reportedAmountPaise!==totalPaise)fail(409,'Food total has changed. If payment was made, contact Amma Virundhu before paying again.');
 return {requestId:b.requestId,createdMs,name,phone:'+91'+mobile.slice(-10),address,notes,bookingDate:b.bookingDate,bookingTime:b.bookingTime,paymentMode:b.paymentMode,paymentReference:reference,items,subtotalPaise,discountPaise,totalPaise};
}
const publicOrder=o=>({id:o.id,status:o.status,paymentStatus:o.paymentStatus,totalPaise:o.totalPaise,bookingDate:o.bookingDate,bookingTime:o.bookingTime,createdAt:o.createdAt,updatedAt:o.updatedAt,timeline:o.timeline.map(t=>({status:t.status,at:t.at}))});
const adminOrder=(o,etag)=>{const {trackingHash,requestDigest,...safe}=o;return {...safe,etag}};
export function createHandler(route,{store,env,now=Date.now}){
 return async(req)=>{
  try{
   const cfg=config(env),time=now();
   if(route==='ready'){if(req.method!=='GET')fail(405,'Method not allowed.');await store.get('__healthcheck__',{type:'text',consistency:'strong'});return json({ok:true});}
   if(route==='login'){
    const b=await body(req);
    if(typeof b.password!=='string'||b.password.length>200||!eq(b.password,cfg.password))fail(401,'Incorrect password.');
    const payload=enc(JSON.stringify({role:'admin',exp:time+8*3600000,nonce:randomBytes(16).toString('hex')}));
    return json({ok:true},200,{'Set-Cookie':sessionCookie(payload+'.'+hmac(cfg.secret,'session:'+payload),28800)});
   }
   if(route==='logout'){await body(req);return json({ok:true},200,{'Set-Cookie':sessionCookie('',0)});}
   if(route==='session'){if(req.method!=='GET')fail(405,'Method not allowed.');auth(req,cfg.secret,time);return json({ok:true});}
   if(route==='create'){
    const b=await body(req),v=validateOrder(b,time),{requestId,createdMs,...details}=v;
    const id='AV-'+ist(createdMs).slice(0,10).replaceAll('-','')+'-'+digest(requestId).slice(0,20).toUpperCase(),key=keyFor(id);
    const trackingToken=hmac(cfg.secret,'tracking:'+requestId),requestDigest=digest(JSON.stringify(details));
    const stamp=new Date(time).toISOString();
    const order={id,...details,status:'received',paymentStatus:'reported_unverified',createdAt:stamp,updatedAt:stamp,timeline:[{status:'received',at:stamp}],trackingHash:digest(trackingToken),requestDigest};
    const existing=await store.get(key,{type:'json',consistency:'strong'});
    if(existing){if(!eq(existing.requestDigest,requestDigest)||!eq(existing.trackingHash,digest(trackingToken)))fail(409,'Order request changed. Do not submit another payment. Contact Amma Virundhu.');return json({id,trackingToken,status:existing.status,totalPaise:existing.totalPaise},200);}
    const created=await store.setJSON(key,order,{onlyIfNew:true});
    if(!created.modified){const current=await store.get(key,{type:'json',consistency:'strong'});if(!current||!eq(current.requestDigest,requestDigest)||!eq(current.trackingHash,digest(trackingToken)))fail(409,'Order request conflict. Contact Amma Virundhu.');}
    return json({id,trackingToken,status:'received',totalPaise:details.totalPaise},201);
   }
   if(route==='track'){
    const b=await body(req),key=typeof b.id==='string'?keyFor(b.id.trim().toUpperCase()):null;
    if(!key||typeof b.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.token))fail(404,'Order not found. Check your private tracking details.');
    const o=await store.get(key,{type:'json',consistency:'strong'});
    if(!o||!eq(o.trackingHash,digest(b.token)))fail(404,'Order not found. Check your private tracking details.');
    return json(publicOrder(o));
   }
   auth(req,cfg.secret,time);
   if(route==='list'){
    if(req.method!=='GET')fail(405,'Method not allowed.');
    const month=new URL(req.url).searchParams.get('month')||ist(time).slice(0,7);
    if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))fail(400,'Invalid month.');
    const {blobs}=await store.list({prefix:'orders/'+month+'/'});
    const keys=blobs.map(x=>x.key).filter(k=>k.startsWith('orders/'+month+'/')).sort().reverse();
    const truncated=keys.length>500,selected=keys.slice(0,500),orders=[];
    for(let i=0;i<selected.length;i+=20){const rows=await Promise.all(selected.slice(i,i+20).map(k=>store.getWithMetadata(k,{type:'json',consistency:'strong'})));for(const r of rows)if(r?.data)orders.push(adminOrder(r.data,r.etag));}
    orders.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));return json({orders,totalCount:keys.length,truncated,month});
   }
   if(route==='update'){
    const b=await body(req),key=typeof b.id==='string'?keyFor(b.id):null;
    if(!key||!statuses.includes(b.status)||!['reported_unverified','verified'].includes(b.paymentStatus)||typeof b.etag!=='string'||b.etag.length>256)fail(400,'Invalid order update.');
    const r=await store.getWithMetadata(key,{type:'json',consistency:'strong'});
    if(!r?.data)fail(404,'Order not found.');
    if(!eq(r.etag,b.etag))fail(409,'Order was updated on another device. Refresh and try again.');
    const o=r.data;
    if(!nextStatus[o.status]?.includes(b.status))fail(400,'Invalid status change. Move the order one step at a time.');
    if(o.paymentStatus==='verified'&&b.paymentStatus!=='verified')fail(400,'Verified payment cannot be reversed here; contact the owner for correction.');
    if(b.paymentStatus==='verified'&&o.paymentStatus!=='verified'&&b.verifiedInBank!==true)fail(400,'Confirm the payment was received in your bank before marking it verified.');
    if(['confirmed','preparing','out_for_delivery','delivered'].includes(b.status)&&b.paymentStatus!=='verified')fail(400,'Verify payment receipt before confirming or preparing the order.');
    const stamp=new Date(time).toISOString();const updated={...o,status:b.status,paymentStatus:b.paymentStatus,updatedAt:stamp,timeline:o.status!==b.status?[...o.timeline,{status:b.status,at:stamp}]:o.timeline};
    const result=await store.setJSON(key,updated,{onlyIfMatch:r.etag});
    if(!result.modified)fail(409,'Order changed on another device. Refresh and try again.');
    return json(adminOrder(updated,result.etag));
   }
   fail(404,'Unknown endpoint.');
  }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error('Order service error:',e?.name||'Error');return json({error:'Order service unavailable. If you already paid, do not pay again; contact Amma Virundhu.'},503);}
 };
}
