import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from './public/_worker.js';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('schema.sql','utf8'));
export const env={BOOKINGS:{prepare(sql){
  return {bind(...params){
     const st=db.prepare(sql);
     return {all:async()=>({results:st.all(...params)}),run:async()=>({meta:st.run(...params)})};
  }}
}},SCHEDULE_THROUGH:'2027-05-31',PREVIEW:'true',
ASSETS:{fetch(req){
 let name=new URL(req.url).pathname.slice(1)||'index.html';
 const ext=name.split('.').pop();
 const mime={css:'text/css',html:'text/html',js:'text/javascript',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',png:'image/png'}[ext];
 if(!mime||!/^(images\/|fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(name)||name==='_worker.js')return new Response('',{status:404});
 try{return new Response(readFileSync('public/'+name),{headers:{'content-type':mime,'cache-control':'no-store'}})}catch{return new Response('',{status:404})}
}}};
export {db};
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {createDesk}=await import('./demo/engine.mjs');
 const homepage=process.argv.includes('--portfolio')
   ? (await import('./demo/portfolio.mjs')).portfolioPreview(readFileSync(0,'utf8'))
   : null;
 const desk=createDesk(db,env);
 await desk.reset();
 const files={'/dashboard':'dashboard.html','/desk.css':'desk.css','/desk.js':'desk.js'};
 const server=createServer(async(req,res)=>{
   const origin='http://127.0.0.1:'+server.address().port;
   res.setHeader('Cache-Control','no-store');
   res.setHeader('Cross-Origin-Resource-Policy','same-origin');
   res.setHeader('X-Frame-Options','DENY');
   res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'");
   res.setHeader('X-Content-Type-Options','nosniff');
   function json(value,status=200){
     res.writeHead(status,{'Content-Type':'application/json'});
     res.end(JSON.stringify(value));
   }
   if(req.headers.host!==new URL(origin).host)return json({},403);
   try{
     const url=new URL(req.url,origin),path=url.pathname;
     if(path==='/demo'){
       if(req.headers['x-demo']!=='desk')return json({},403);
       if(req.method==='GET')return json(desk.state());
       if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return json({},403);
       let raw='';
       for await (const part of req){raw+=part;if(raw.length>12000)return json({},413)}
       const args=JSON.parse(raw);
       return json(await (args.action==='reset'?desk.reset():args.action==='request'?desk.student(args.data):desk.act(args)));
     }
     if(req.method!=='GET')return json({},405);
     if(homepage){
       if(path==='/'||path==='/index.html'){
         res.setHeader('Content-Security-Policy',res.getHeader('Content-Security-Policy')+
           "; img-src 'self' https://rojaemighty.com; media-src 'self' https://rojaemighty.com");
         res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
         return res.end(homepage);
       }
       if(path==='/tutoring'){
         res.writeHead(302,{Location:'/tutoring/'});
         return res.end();
       }
       if(path==='/tutoring/'||path==='/tutoring/index.html'){
         res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
         return res.end(readFileSync('public/index.html','utf8')
           .replaceAll('href="https://rojaemighty.com/"','href="/"'));
       }
       if(path.startsWith('/tutoring/'))url.pathname=path.slice('/tutoring'.length);
     }
     if(Object.hasOwn(files,path)){
       const mime={'/dashboard':'text/html','/desk.css':'text/css','/desk.js':'text/javascript'}[path];
       res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});
       const body=readFileSync('demo/'+files[path],'utf8');
       return res.end(homepage&&path==='/dashboard'?body.replace('href="/"','href="/tutoring/"'):body);
     }
     const r=await worker.fetch(new Request(url),env);
     if(path==='/api/appointments'&&r.ok)return json({...await r.json(),localDesk:true});
     res.writeHead(r.status,Object.fromEntries(r.headers));res.end(new Uint8Array(await r.arrayBuffer()));
   }catch(error){json({error:error.message},409)}
 });
 server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
}
