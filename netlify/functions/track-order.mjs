import { handler } from '../lib/netlify-adapter.mjs';
export default handler('track');
export const config = {path:'/api/orders/track',rateLimit:{windowLimit:50,windowSize:60,aggregateBy:['ip','domain']}};
