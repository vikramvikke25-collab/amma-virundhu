import { handler } from '../lib/netlify-adapter.mjs';
export default handler('logout');
export const config = {path:'/api/admin/logout',rateLimit:{windowLimit:20,windowSize:60,aggregateBy:['ip','domain']}};
