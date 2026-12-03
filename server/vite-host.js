import { createServer } from 'vite';
import { makeServer,listen } from './index.js';

const app=makeServer({dev:(request,response)=>vite.middlewares(request,response)});
const vite=await createServer({ server:{ middlewareMode:true, hmr:{server:app} }, appType:'spa' });
app.on('close',()=>void vite.close());
listen(app);
