import http from "node:http";
import {randomBytes,timingSafeEqual} from "node:crypto";
import {readFile} from "node:fs/promises";
import {makeClient,validKey,validPrompt} from "./connector.mjs";
const host="127.0.0.1",port=8765,origin="http://"+host+":"+port,csrf=randomBytes(32).toString("hex");
const [page,script,style]=await Promise.all(["index.html","client.js","style.css"].map(name=>readFile(new URL(name,import.meta.url),"utf8")));
const client=makeClient();
let key="",expires=0,remaining=0,busy=false;
function clear(){key="";expires=0;remaining=0;}
function active(){if(Date.now()>=expires&&!busy)clear();return !!key;}
const timer=setInterval(active,15000);timer.unref();
function sameNonce(s){return typeof s==="string"&&/^[a-f0-9]{64}$/.test(s)&&timingSafeEqual(Buffer.from(s),Buffer.from(csrf));}
function send(res,code,body,type="application/json; charset=utf-8"){res.writeHead(code,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});res.end(type.startsWith("application/json")?JSON.stringify(body):body);}
async function body(req){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error("Request too large.");chunks.push(chunk);}const parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("Invalid request.");return parsed;}
const server=http.createServer(async(req,res)=>{
 if(req.headers.host!==host+":"+port)return send(res,403,{error:"Use the local address only."});
 if(req.method==="GET"&&req.url==="/")return send(res,200,page.replace("__CSRF__",csrf),"text/html; charset=utf-8");
 if(req.method==="GET"&&req.url==="/client.js")return send(res,200,script,"text/javascript; charset=utf-8");
 if(req.method==="GET"&&req.url==="/style.css")return send(res,200,style,"text/css; charset=utf-8");
 if(req.method!=="POST"||req.headers.origin!==origin||!sameNonce(req.headers["x-jarvis-csrf"])||req.headers["content-type"]!=="application/json")return send(res,403,{error:"Request rejected."});
 if(!["/connect","/chat","/disconnect","/status"].includes(req.url))return send(res,404,{error:"Not found."});
 if(busy)return send(res,409,{error:"A request is in progress."});
 busy=true;
 try{
  const data=await body(req);
  if(req.url==="/disconnect"){clear();return send(res,200,{connected:false});}
  if(req.url==="/status"){if(Date.now()>=expires)clear();return send(res,200,{connected:!!key,remaining});}
  if(req.url==="/connect"){
   clear();
   if(data.consent!==true||!validKey(data.key))throw Error("Eligible account, consent and a valid key are required.");
   await client.verify(data.key);key=data.key;expires=Date.now()+15*60*1000;remaining=10;
   return send(res,200,{connected:true,remaining});
  }
  if(Date.now()>=expires)clear();
  if(!key||remaining<=0)throw Error("Session expired or limit reached. Disconnect and review your provider usage.");
  if(!validPrompt(data.prompt))throw Error("Enter a message of 1–2000 characters.");
  remaining--;const answer=await client.answer(key,data.prompt);
  return send(res,200,{answer,remaining});
 }catch(err){
  const allowed=["Key rejected.","Account or key lacks permission.","Provider quota or rate limit reached.","Provider billing required.","Provider request failed.","Safety check unavailable.","Safety check failed.","No usable answer returned.","Eligible account, consent and a valid key are required.","Session expired or limit reached. Disconnect and review your provider usage.","Enter a message of 1–2000 characters."];
  return send(res,400,{error:allowed.includes(err?.message)?err.message:"Connection failed. Check your internet connection and provider account."});
 }finally{busy=false;if(Date.now()>=expires)clear();}
});
server.requestTimeout=35000;server.headersTimeout=10000;
server.listen(port,host,()=>console.log("Private JARVIS preview: "+origin));
