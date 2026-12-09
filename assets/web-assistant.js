(() => {
"use strict";
function localAnswer(raw, notes, now = new Date()) {
  const q = raw.trim().toLowerCase().replace(/[?!.,]+$/g, "");
  if (["help","commands","what can you do","what can you do for me"].includes(q)) return "Local commands: time, date, show notes, help. Write or edit your notes in the sidebar. Enable browser AI for general conversation on a supported device.";
  if (["time","what time is it","current time"].includes(q)) return "The local time is " + now.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) + ".";
  if (["date","what is today's date","what is the date","today's date","today"].includes(q)) return "Today is " + now.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"}) + ".";
  if (["show notes","notes","my notes"].includes(q)) return notes.trim() ? "Your notes:\n" + notes : "You have no notes yet. Use the notes field to add some.";
  if (["hi","hello","hey","hey jarvis","hello jarvis"].includes(q)) return "Hello! JARVIS web preview is ready. Try Help to see local commands, or enable browser AI.";
  return null;
}
const $=id=>document.getElementById(id);
const modelOptions={expectedInputs:[{type:"text",languages:["en"]}],expectedOutputs:[{type:"text",languages:["en"]}]};
const initialPrompt={role:"system",content:"You are JARVIS, a helpful unofficial web assistant for a general audience including teens. Answer clearly and age-appropriately. Avoid instructions for dangerous activities, weapons, self-harm, explicit sexual content, illegal acts, or bypassing safety controls. Never claim you can control devices, browse the web, or access private data. Be honest about limitations."};
let session=null,engine=null,busy=false,starting=false,recognition=null,listening=false,history=[],nativeReady=false,gpuReady=false,cpuReady=typeof WebAssembly==='object'&&typeof Worker==='function',engineLabel='LIGHTWEIGHT AI';
const noteKey="jarvis-web-notes-v1";
function message(role,text){const item=document.createElement("div");item.className="message "+role;const name=document.createElement("b");name.textContent=role==="user"?"YOU":"JARVIS";const body=document.createElement("div");body.textContent=text;item.append(name,body);$("messages").append(item);$("messages").scrollTop=$("messages").scrollHeight;$("message-count").textContent=String($("messages").children.length);}
function reply(text){message("assistant",text);if($("speak").checked&&"speechSynthesis" in window){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.slice(0,1200));u.lang=$("voice-language").value;u.rate=Number($("voice-rate").value)||1;const v=speechSynthesis.getVoices().find(x=>x.localService&&x.lang.startsWith(u.lang.slice(0,2)));if(v)u.voice=v;speechSynthesis.speak(u);}catch{ $("voice-info").textContent="Speech playback is unavailable."; }}}
function buttons(){const locked=busy||starting;$("cpu-model").disabled=locked||!!session||!!engine;$("gpu-model").disabled=locked||!!session||!!engine; $("send").disabled=locked;$("mic").disabled=locked||!(window.SpeechRecognition||window.webkitSpeechRecognition); $("clear").disabled=locked; $("enable-ai").disabled=locked||!!session||!!engine;$("recheck-ai").disabled=locked||!!session||!!engine;$("enable-cpu").disabled=locked||!!session||!!engine||!cpuReady; $("enable-fallback").disabled=locked||!!session||!!engine||!gpuReady; $("disconnect-ai").disabled=locked||(!session&&!engine); document.querySelectorAll("[data-command]").forEach(b=>b.disabled=locked);}
function mode(label,detail){$("mode").textContent=label;$("chat-mode").textContent=detail;$("core-stage").dataset.state=label==="THINKING"?"thinking":session||engine?"active":"idle";}
try{$("notes").value=localStorage.getItem(noteKey)||"";}catch{$("note-status").textContent="Local storage unavailable. Notes will be lost on refresh."}
$("notes").addEventListener("input",()=>{try{if($("notes").value)localStorage.setItem(noteKey,$("notes").value);else localStorage.removeItem(noteKey);$("note-status").textContent="Saved in this browser.";}catch{$("note-status").textContent="Could not save notes. Copy them before leaving.";}})
function chromeStatus(state){
 const descriptions={available:["Ready","Chrome AI is ready. Click Enable Chrome AI."],downloadable:["Download needed","Chrome AI is supported. Click Enable Chrome AI to start the model download."],downloading:["Downloading","Chrome is downloading its model. Click Enable Chrome AI to connect when ready."],unavailable:["Unavailable","Chrome reports that this device or configuration cannot run Gemini Nano. Check the requirements below, update Chrome and recheck."],missing:["API not exposed","The Chrome Prompt API is not exposed here. Use an updated supported desktop Chrome window. Check the requirements below."],error:["Check failed","Could not check Chrome AI. Restart Chrome and use Check Chrome AI again."]};
 const [label,detail]=descriptions[state]||descriptions.error;
 if(["missing","unavailable","error"].includes(state))$("chrome-ai-setup").open=true;
 $("diag-native").textContent=label;$("ai-info").textContent=detail;
 nativeReady=["available","downloadable","downloading"].includes(state);buttons();
}
async function checkAI(force=false){
 if(session||engine)return;
 if(typeof window.LanguageModel?.availability!=="function"||typeof window.LanguageModel?.create!=="function"){chromeStatus("missing");return;}
 try{const state=await window.LanguageModel.availability(modelOptions);if(!session&&!engine&&(!starting||force===true))chromeStatus(state);}catch(e){console.warn("Chrome availability check failed",e);chromeStatus("error");}
}
$("recheck-ai").addEventListener("click",checkAI);
document.querySelectorAll("[data-copy-address]").forEach(b=>b.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(b.dataset.copyAddress);$("copy-status").textContent="Address copied. Paste it into Chrome’s address bar.";}catch{$("copy-status").textContent="Copy failed. Select and copy the address manually.";}}));
async function checkGPU(){
  gpuReady=false;
  try{gpuReady=!!(navigator.gpu&&await navigator.gpu.requestAdapter());}catch{}
  $("fallback-info").textContent=gpuReady?"GPU AI available to try.":"WebGPU unavailable. CPU AI does not need WebGPU.";
  $("diag-fallback").textContent=gpuReady?"Supported":"Unavailable";buttons();
}
function progress(value){const p=$("ai-progress");p.hidden=false;if(Number.isFinite(value))p.value=Math.min(1,Math.max(0,value));else p.removeAttribute("value");}
function stopProgress(){$("ai-progress").hidden=true;}
$("enable-ai").addEventListener("click",async()=>{
 if(starting||busy||session||engine)return;
 if(typeof window.LanguageModel?.create!=="function"){chromeStatus("missing");return;}
 starting=true;buttons();$("ai-info").textContent="Connecting to Chrome AI…";progress(NaN);
 try{
  // Start directly inside the click handler, before any asynchronous availability check.
  session=await window.LanguageModel.create({...modelOptions,initialPrompts:[initialPrompt],monitor(m){m.addEventListener("downloadprogress",e=>{progress(e.loaded);$("ai-info").textContent="Chrome model download: "+Math.round(e.loaded*100)+"%";$("diag-native").textContent="Downloading";});}});
  $("ai-info").textContent="Chrome Gemini Nano enabled.";$("diag-native").textContent="Connected";mode("CHROME AI","On-device conversation is ready.");reply("Chrome AI is ready. Ask a question in English.");
 }catch(e){
  console.warn("Chrome model initialization failed",e);
  $("chrome-ai-setup").open=true;
  const reason=e?.name==="NotAllowedError"?"Chrome did not allow the model to start. Try clicking again in a normal Chrome window; browser policies may prevent access.":e?.name==="NotSupportedError"?"Chrome does not support this model configuration or device.":"Chrome could not initialize its model. Check Chrome model status, disk space and network, then retry.";
  $("ai-info").textContent=reason+" ("+(e?.name||"Error")+")";
 }finally{starting=false;stopProgress();buttons();}
});
$("enable-fallback").addEventListener("click",async()=>{
 if(starting||busy||session||engine||!gpuReady)return;
 if(!window.confirm("Download a lightweight AI model and runtime? This may use several hundred MB of data and device storage. Answers can be inaccurate."))return;
 starting=true;buttons();progress(0);$("fallback-info").textContent="Loading AI runtime…";
 try{
  const mlc=await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm");
  const models={"smol360":"SmolLM2-360M-Instruct-q4f32_1-MLC","qwen500":"Qwen2.5-0.5B-Instruct-q4f32_1-MLC","smol1700":"SmolLM2-1.7B-Instruct-q4f32_1-MLC"};const model=models[$("gpu-model").value]||models.smol360;
  if(!mlc.prebuiltAppConfig.model_list.some(m=>m.model_id===model))throw Error("Model unavailable in this runtime");
  engine=await mlc.CreateMLCEngine(model,{initProgressCallback:r=>{progress(r.progress);$("fallback-info").textContent=r.text||"Loading model…";}});
  engineLabel="GPU AI";history=[];$("fallback-info").textContent="GPU AI is loaded.";mode(engineLabel,model+" runs on your device.");reply("Lightweight AI is ready. Ask a short question in English. I can make mistakes.");document.dispatchEvent(new Event("jarvis:show-chat"));
 }catch(e){if(engine){try{await engine.unload();}catch{}engine=null;}$("fallback-info").textContent="AI could not load. Check your connection, browser graphics support and free storage, then retry.";console.warn("Model initialization failed",e);}
 finally{starting=false;stopProgress();buttons();}
});

// CPU inference runs in a dedicated worker to keep the HUD responsive.
function makeCPUAdapter(modelKey){
 const worker=new Worker(new URL("assets/cpu-ai-worker.js?v=10",document.baseURI),{type:"module"});
 let pending=null,closed=false;
 function fail(error){if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(error);}}
 worker.onmessage=e=>{const m=e.data||{};if(m.type==="progress"){if(Number.isFinite(m.value))progress(m.value);else progress(NaN);$("ai-info").textContent=m.text||"Loading CPU model…";return;}if(!pending)return;if(m.type==="error"){fail(new Error(m.message||"CPU inference failed"));return;}if(m.type==="ready"||m.type==="answer"){const p=pending;pending=null;clearTimeout(p.timer);p.resolve(m.text);}};
 worker.onerror=()=>{closed=true;worker.terminate();fail(new Error("CPU worker could not load."));};
 function request(type,data,ms){return new Promise((resolve,reject)=>{if(closed||pending){reject(new Error("CPU engine not ready"));return;}pending={resolve,reject,timer:setTimeout(()=>{fail(new Error("CPU request timed out"));worker.terminate();closed=true;},ms)};try{worker.postMessage({type,...data});}catch(e){fail(e);}});}
 return {isClosed:()=>closed,init:()=>request("init",{modelKey},600000),chat:{completions:{create:async({messages,max_tokens})=>({choices:[{message:{content:await request("generate",{messages,max_tokens},180000)}}]})}},resetChat:async()=>{},unload:async()=>{closed=true;fail(new Error("CPU engine disconnected"));worker.terminate();}};
}
async function startCPU(){
 if(starting||busy||session||engine||!cpuReady)return;
 if(!window.confirm("Load a small AI model using your CPU? The first download may use hundreds of MB of data and storage. Answers can be slow or inaccurate. Continue?"))return;
 starting=true;buttons();progress(NaN);$("ai-info").textContent="Starting CPU AI…";let candidate=null;
 try{candidate=makeCPUAdapter($("cpu-model").value);await candidate.init();engine=candidate;engineLabel="CPU AI";history=[];$("ai-info").textContent="CPU AI enabled.";$("diag-cpu").textContent="Loaded";mode(engineLabel,$("cpu-model").selectedOptions[0].textContent+" is ready.");reply("CPU AI is ready. Ask a short question in English. Answers may be inaccurate.");document.dispatchEvent(new Event("jarvis:show-chat"));}
 catch(e){if(candidate)await candidate.unload();$("ai-info").textContent="CPU AI could not load. Check your connection, available memory and browser support, then retry.";$("diag-cpu").textContent="Load failed";console.warn("CPU model initialization failed",e);}
 finally{starting=false;stopProgress();buttons();}
}
$("enable-cpu").addEventListener("click",startCPU);

async function disconnect(){if(session){try{session.destroy();}catch{}session=null;}if(engine){const old=engine;engine=null;try{await old.unload();}catch{}}history=[];$("diag-cpu").textContent=cpuReady?"Available to try":"Unavailable";mode("LOCAL TOOLS","Local commands are ready.");$("fallback-info").textContent=gpuReady?"GPU AI available to try.":"WebGPU unavailable; CPU AI may work.";await checkAI(true);buttons();}
$("disconnect-ai").addEventListener("click",async()=>{if(busy||starting)return;starting=true;buttons();try{await disconnect();message("assistant","AI disconnected. Local tools remain available.");}finally{starting=false;buttons();}});
async function send(raw){const q=raw.trim().slice(0,4000);if(!q||busy||starting)return;if(recognition){try{recognition.abort();}catch{}}busy=true;const started=performance.now();buttons();$("prompt").value="";message("user",q);
 try{const local=localAnswer(q,$("notes").value);if(local!==null){reply(local);}
 else if(session||engine){mode("THINKING","Processing locally…");let answer;
  if(session){answer=await session.prompt(q);}else{
   const messages=[initialPrompt,...history.slice(-6),{role:"user",content:q.slice(0,1200)}];
   const response=await engine.chat.completions.create({messages,max_tokens:240,temperature:0.4});
   answer=response.choices?.[0]?.message?.content;
   if(typeof answer==="string"&&answer.trim())history=[...history,{role:"user",content:q.slice(0,1200)},{role:"assistant",content:answer.slice(0,1200)}].slice(-6);
  }
  reply(typeof answer==="string"&&answer.trim()?answer:"The model returned an empty answer. Try rephrasing.");mode(session?"CHROME AI":engineLabel,"On-device AI is ready.");
 }else{reply("Click Enable Chrome AI or Load CPU AI to ask general questions. Local commands work without AI.");}}
 catch(e){console.warn("AI response failed",e);if(engine?.isClosed?.()){await disconnect();reply("The CPU model stopped responding. Reload CPU AI to continue. Local tools still work.");}else{reply("The AI could not finish this request. Try a shorter message, or disconnect and reload the model.");mode(session?"CHROME AI":engine?engineLabel:"LOCAL TOOLS","Ready to retry.");}}
 finally{$("latency-readout").textContent=Math.round(performance.now()-started)+" ms";busy=false;buttons();}}
$("chat-form").addEventListener("submit",e=>{e.preventDefault();send($("prompt").value);});
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>send(b.dataset.command)));
$("clear").addEventListener("click",async()=>{if(busy||starting)return;starting=true;buttons();try{if("speechSynthesis" in window)speechSynthesis.cancel();if(session){try{session.destroy();}catch{}session=null;}history=[];if(engine){try{await engine.resetChat();}catch{await disconnect();}}$("messages").replaceChildren();mode(engine?engineLabel:"LOCAL TOOLS",engine?"AI is ready.":"Local commands are ready.");message("assistant",engine?"Chat cleared. AI is ready.":"Chat cleared. Enable AI again if needed.");await checkAI(true);}finally{starting=false;buttons();}});
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;$("diag-mic").textContent=Recognition?"Supported":"Unavailable";$("diag-speech").textContent="speechSynthesis" in window?"Supported":"Unavailable";
if(!Recognition){$("mic").disabled=true;$("voice-info").textContent="Microphone input is not supported in this browser.";}
if(!("speechSynthesis" in window)){$("speak").disabled=true;$("stop-speech").disabled=true;}
$("mic").addEventListener("click",()=>{if(!Recognition||busy||starting)return;if(recognition){try{recognition.stop();}catch{}return;}if(!window.confirm("Use the microphone for this message? Your browser's speech service may process audio online. You can review the transcript before sending."))return;try{const r=new Recognition();recognition=r;r.lang=$("voice-language").value;r.continuous=false;r.interimResults=false;r.onstart=()=>{listening=true;$("mic").textContent="Stop microphone";$("voice-info").textContent="Listening for one message…";};r.onresult=e=>{if(busy||starting)return;$("prompt").value=String(e.results[0][0].transcript).slice(0,4000);$("voice-info").textContent="Transcript ready. Review it before clicking Send.";$("prompt").focus();};r.onerror=()=>{$("voice-info").textContent="Microphone or speech recognition failed. You can type instead.";};r.onend=()=>{listening=false;recognition=null;$("mic").textContent="Microphone";};r.start();}catch{recognition=null;listening=false;$("mic").textContent="Microphone";$("voice-info").textContent="Could not start microphone. You can type instead.";}});
window.addEventListener("pagehide",()=>{try{if(recognition)recognition.abort();if(session)session.destroy();if(engine)engine.unload().catch(()=>{});if("speechSynthesis" in window)speechSynthesis.cancel();}catch{}});
function tick(){ $("clock-readout").textContent=new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"}); }
tick();setInterval(tick,1000);
$("motion").addEventListener("click",()=>{const p=$("core-stage").dataset.paused!=="true";$("core-stage").dataset.paused=String(p);$("motion").setAttribute("aria-pressed",String(p));$("motion").textContent=p?"Resume motion":"Pause motion";});
$("fullscreen").disabled=!document.fullscreenEnabled;
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$("fullscreen").textContent="Full screen unavailable";}});
document.addEventListener("fullscreenchange",()=>{$("fullscreen").textContent=document.fullscreenElement?"Exit full screen":"Full screen";});

const prefsKey="jarvis-web-preferences-v1",tasksKey="jarvis-web-tasks-v1";
const themes=["cyan","gold","green","purple","red","ice"];
function readJSON(key,fallback){try{const s=localStorage.getItem(key);return s?JSON.parse(s):fallback;}catch{return fallback;}}
function storeJSON(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
function validPrefs(raw){const p=raw&&typeof raw==="object"?raw:{};return {theme:themes.includes(p.theme)?p.theme:"cyan",rate:Number.isFinite(p.rate)&&p.rate>=.7&&p.rate<=1.5?p.rate:1,lang:["en-US","nl-NL"].includes(p.lang)?p.lang:"en-US",paused:p.paused===true};}
let prefs=validPrefs(readJSON(prefsKey,{}));
function applyPrefs(){document.documentElement.dataset.hudTheme=prefs.theme;$("theme").value=prefs.theme;$("voice-rate").value=String(prefs.rate);$("voice-rate-label").textContent=prefs.rate.toFixed(1)+"×";$("voice-language").value=prefs.lang;$("core-stage").dataset.paused=String(prefs.paused);$("motion").setAttribute("aria-pressed",String(prefs.paused));$("motion").textContent=prefs.paused?"Resume motion":"Pause motion";}
function savePrefs(){storeJSON(prefsKey,prefs);}
$("theme").addEventListener("change",()=>{prefs.theme=$("theme").value;applyPrefs();savePrefs();});
$("voice-rate").addEventListener("input",()=>{prefs.rate=Number($("voice-rate").value);applyPrefs();savePrefs();});
$("voice-language").addEventListener("change",()=>{prefs.lang=$("voice-language").value;savePrefs();});
$("motion").addEventListener("click",()=>{prefs.paused=$("core-stage").dataset.paused==="true";savePrefs();});
$("reset-settings").addEventListener("click",()=>{prefs=validPrefs({});applyPrefs();savePrefs();});
$("stop-speech").addEventListener("click",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();});
$("speak").addEventListener("change",()=>{if(!$("speak").checked&&"speechSynthesis" in window)speechSynthesis.cancel();});
$("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send($("prompt").value);}});
$("copy-chat").addEventListener("click",async()=>{try{const text=Array.from($("messages").children).map(x=>x.innerText).join("\n\n");await navigator.clipboard.writeText(text);$("chat-feedback").textContent="Conversation copied.";}catch{$("chat-feedback").textContent="Copy unavailable. Select the conversation text manually."; }});
function cleanTasks(raw){return Array.isArray(raw)?raw.filter(x=>x&&typeof x.text==="string"&&x.text.trim()).slice(0,100).map(x=>({text:x.text.trim().slice(0,160),done:x.done===true})):[];}
let tasks=cleanTasks(readJSON(tasksKey,[]));
function renderTasks(){const list=$("task-list");list.replaceChildren();if(!tasks.length){const li=document.createElement("li");li.textContent="No tasks yet.";list.append(li);}tasks.forEach((task,i)=>{const li=document.createElement("li"),label=document.createElement("label"),check=document.createElement("input"),text=document.createElement("span"),remove=document.createElement("button");check.type="checkbox";check.checked=task.done;text.textContent=task.text;label.append(check,text);label.className=task.done?"task-done":"";remove.type="button";remove.textContent="Remove";remove.className="task-remove";remove.setAttribute("aria-label","Remove task: "+task.text);check.addEventListener("change",()=>{task.done=check.checked;label.className=task.done?"task-done":"";saveTasks();});remove.addEventListener("click",()=>{tasks.splice(i,1);saveTasks();renderTasks();});li.append(label,remove);list.append(li);});}
function saveTasks(){$("task-status").textContent=storeJSON(tasksKey,tasks)?"Tasks saved in this browser.":"Local storage unavailable. Tasks will be lost on refresh.";}
$("task-form").addEventListener("submit",e=>{e.preventDefault();const text=$("task-input").value.trim();if(!text)return;if(tasks.length>=100){$("task-status").textContent="Maximum 100 tasks. Remove one first.";return;}tasks.push({text:text.slice(0,160),done:false});$("task-input").value="";saveTasks();renderTasks();});
applyPrefs();renderTasks();
$("diag-cpu").textContent=cpuReady?"Available to try":"Unavailable";buttons();message("assistant","JARVIS online. Local commands are ready. Try Help or enable optional browser AI for general questions.");checkAI();checkGPU();
})();