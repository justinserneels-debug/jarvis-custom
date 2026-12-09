export const MODEL="gpt-6-luna";
export function validKey(s){return typeof s==="string"&&/^sk-[A-Za-z0-9_-]{16,509}$/.test(s);}
export function validPrompt(s){return typeof s==="string"&&s.trim().length>0&&s.length<=2000;}
const instructions="You are JARVIS, a general educational assistant including teen users. Keep answers age-appropriate. Avoid facilitating dangerous activities, weapons, self-harm, explicit sexual content, harmful body ideals, illegal activities or bypassing safety or age restrictions. For distress, offer supportive non-graphic guidance and trusted adult support. Do not request private information or simulate romantic relationships. Be honest about limitations. You cannot browse or control devices. Answer concisely.";
export function makeClient(fetcher=fetch, timeout=()=>AbortSignal.timeout(30000)){
 async function call(path,key,body){
  if(!validKey(key)||!["/moderations","/chat/completions"].includes(path))throw Error("Invalid configuration.");
  const r=await fetcher("https://api.openai.com/v1"+path,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",cache:"no-store",signal:timeout()});
  if(!r.ok)throw Error(({401:"Key rejected.",403:"Account or key lacks permission.",429:"Provider quota or rate limit reached.",402:"Provider billing required."})[r.status]||"Provider request failed.");
  return r.json();
 }
 async function moderate(key,text){
  const r=await call("/moderations",key,{model:"omni-moderation-latest",input:text});
  if(typeof r?.results?.[0]?.flagged!=="boolean")throw Error("Safety check unavailable.");
  return r.results[0].flagged;
 }
 return {
  async verify(key){if(await moderate(key,"Connection check."))throw Error("Safety check failed.");return true;},
  async answer(key,prompt){
   if(!validPrompt(prompt))throw Error("Enter a message of 1–2000 characters.");
   if(await moderate(key,prompt))return "I can help with a safer, age-appropriate version of that question. If something is worrying or unsafe, a trusted adult can help.";
   const data=await call("/chat/completions",key,{model:MODEL,messages:[{role:"developer",content:instructions},{role:"user",content:prompt}],reasoning_effort:"none",max_completion_tokens:300,store:false});
   const answer=data?.choices?.[0]?.message?.content;
   if(typeof answer!=="string"||!answer.trim()||answer.length>12000)throw Error("No usable answer returned.");
   if(await moderate(key,answer))return "I couldn't provide a suitable answer. Try asking a different question.";
   return answer;
  }
 };
}
