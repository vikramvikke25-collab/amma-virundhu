import { handler } from '../lib/netlify-adapter.mjs';
export default handler('update');
export const config = {path:'/api/admin/update',rateLimit:{windowLimit:40,windowSize:60,aggregateBy:['ip','domain']}};
