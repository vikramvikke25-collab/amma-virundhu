import { handler } from '../lib/netlify-adapter.mjs';
export default handler('ready');
export const config={path:'/api/orders/ready',rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}};
