import { handler } from '../lib/netlify-adapter.mjs';
export default handler('list');
export const config = {path:'/api/admin/orders',rateLimit:{windowLimit:20,windowSize:60,aggregateBy:['ip','domain']}};
