import { getStore } from '@netlify/blobs';
import { createHandler } from './core.mjs';
export const handler = route => async request => {
 const env={ADMIN_PASSWORD:Netlify.env.get('ADMIN_PASSWORD'),ADMIN_SESSION_SECRET:Netlify.env.get('ADMIN_SESSION_SECRET')};
 // Fail closed in previews/unconfigured sites; production-only secrets set in Netlify UI.
 try{
   const store=getStore({name:'amma-virundhu-orders-v1',consistency:'strong'});
   return await createHandler(route,{store,env})(request);
 }catch{
   return new Response(JSON.stringify({error:'Order service unavailable. Contact Amma Virundhu before paying again.'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 }
};
