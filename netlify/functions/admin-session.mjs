import { handler } from '../lib/netlify-adapter.mjs';
export default handler('session');
export const config = {path:'/api/admin/session',rateLimit:{windowLimit:30,windowSize:60,aggregateBy:['ip','domain']}};
