import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import handler from './api/search.js';
import trip from './api/trip.js';
import tariffs from './api/tariffs.js';
import jlbPdf from './api/jlb-pdf.js';
const root=resolve('dist');
const mozy=process.env.MOZY_LOCAL_WORKER?await (await import('./dev/mozy-local.mjs')).createMozyLocal(process.env.MOZY_LOCAL_WORKER):null;
http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(pathname.startsWith('/api/mozy-local/')){if(mozy)return mozy(req,res);res.writeHead(404);return res.end();}
 if(pathname==='/api/tariffs')return tariffs(req,res);
 if(pathname==='/api/search'||pathname==='/api/jlb-pdf'||pathname==='/api/trip'){
  let body='';for await(const chunk of req){body+=chunk;if(body.length>4096){res.writeHead(413);res.end();return;}}
  req.body=body;return (pathname==='/api/trip'?trip:pathname==='/api/jlb-pdf'?jlbPdf:handler)(req,res);
 }
 const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!path.startsWith(root+sep)){res.writeHead(403);return res.end();}
 try{if(!(await stat(path)).isFile())throw new Error();const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.xml':'application/xml','.txt':'text/plain','.svg':'image/svg+xml','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2'};res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found');}
}).listen(4173,'127.0.0.1',()=>console.log('JejakTol: http://127.0.0.1:4173'));
