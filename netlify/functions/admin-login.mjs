import { handler } from '../lib/netlify-adapter.mjs';
export default handler('login');
export const config = {path:'/api/admin/login',rateLimit:{windowLimit:6,windowSize:60,aggregateBy:['ip','domain']}};
