(()=>{"use strict";
const core=document.getElementById("core"),button=document.getElementById("motion-toggle");if(!core||!button)return;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const rings=[[".reactor-ticks",9],[".ring-orbit",48],[".ring-drive",-75],[".ring-cells",32],[".ring-geometry",-24],[".ring-inner",110]].map(([selector,speed])=>({el:core.querySelector(selector),speed,angle:0})).filter(r=>r.el);
let paused=reduced.matches,frame=0,last=null;
function advance(dt){const factor=core.dataset.phase==="thinking"?1.8:core.dataset.phase==="loading"?1.35:1;for(const ring of rings){ring.angle=(ring.angle+ring.speed*dt*factor)%360;ring.el.setAttribute("transform","rotate("+ring.angle.toFixed(2)+" 180 180)");}}
function tick(time){frame=0;if(paused||document.hidden){last=null;return;}if(last!==null)advance(Math.min(.05,Math.max(0,(time-last)/1000)));last=time;frame=requestAnimationFrame(tick);}
function sync(){core.dataset.motion=paused?"paused":"running";button.textContent=paused?"Resume core":"Pause core";button.setAttribute("aria-pressed",String(paused));last=null;if(frame){cancelAnimationFrame(frame);frame=0;}if(!paused&&!document.hidden)frame=requestAnimationFrame(tick);}
button.addEventListener("click",()=>{paused=!paused;sync();});document.addEventListener("visibilitychange",sync);reduced.addEventListener?.("change",e=>{paused=e.matches;sync();});sync();
})();