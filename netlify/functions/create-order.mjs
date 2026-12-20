import { handler } from '../lib/netlify-adapter.mjs';
export default handler('create');
export const config = {path:'/api/orders/create',rateLimit:{windowLimit:12,windowSize:60,aggregateBy:['ip','domain']}};
