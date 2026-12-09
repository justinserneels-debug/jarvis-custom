"use strict";
let generator=null;
let loading=false;
self.onmessage=async e=>{
 const m=e.data||{};
 try{
  if(m.type==="init"){
   if(loading)throw Error("Model already loading");loading=true;
   const {pipeline,env}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
   env.allowLocalModels=false;
   env.backends.onnx.wasm.numThreads=1;
   env.backends.onnx.wasm.proxy=false;
   const models={"smol135":"onnx-community/SmolLM2-135M-Instruct-ONNX-MHA","smol360":"onnx-community/SmolLM2-360M-Instruct-ONNX","qwen500":"onnx-community/Qwen2.5-0.5B-Instruct"};const chosen=Object.hasOwn(models,m.modelKey)?models[m.modelKey]:models.smol135;generator=await pipeline("text-generation",chosen,{device:"wasm",dtype:"q4",progress_callback:p=>{self.postMessage({type:"progress",value:p.status==="progress"&&Number.isFinite(p.progress)?p.progress/100:null,text:p.status==="progress"?"Downloading "+(p.file||"model")+" ("+Math.round(p.progress||0)+"%)":"Preparing CPU model…"});}});
   self.postMessage({type:"ready"});
  }else if(m.type==="generate"){
   if(!generator)throw Error("Model not ready");
   const messages=Array.isArray(m.messages)?[m.messages[0],...m.messages.slice(1).slice(-7)].filter(Boolean).map(x=>({role:x.role,content:String(x.content).slice(0,1200)})):[];
   const out=await generator(messages,{max_new_tokens:Math.min(160,Number(m.max_tokens)||120),do_sample:false,return_full_text:false});
   let text=out?.[0]?.generated_text;
   if(Array.isArray(text))text=text.filter(x=>x.role==="assistant").at(-1)?.content;
   if(typeof text!=="string"||!text.trim())throw Error("Empty model answer");
   self.postMessage({type:"answer",text:text.trim()});
  }
 }catch(e){self.postMessage({type:"error",message:String(e?.message||e).slice(0,300)});}
};
