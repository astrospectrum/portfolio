import { chromium } from 'playwright';
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const base=process.env.SITE_URL||"http://127.0.0.1:5174";
try {
for(const route of ["/","/art","/lab","/shelf","/projects","/os"]){
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 await p.addInitScript(()=>{
 localStorage.setItem("portfolio-sound","off");
 window.calls={};
 for(const method of ["drawArrays","texImage2D","texSubImage2D","uniform1f","uniform1i"]){
 const fn=WebGL2RenderingContext.prototype[method];
 WebGL2RenderingContext.prototype[method]=function(...args){
 const key=(this.canvas.id||"canvas")+"."+method;
 window.calls[key]=(window.calls[key]||0)+1;
 return fn.apply(this,args);
 };
 }
 });
 await p.goto(base+route);
 await p.waitForTimeout(1600);
 console.log(route,await p.evaluate(()=>{
 const r=performance.getEntriesByType("resource");
 return {resources:r.length,bytes:r.reduce((v,r)=>v+r.encodedBodySize,0),images:r.filter(r=>r.name.includes('.webp')).length,uploads:window.calls['canvas.texImage2D']};
 }));
 if(route==="/")await p.evaluate(()=>document.querySelector("#light").scrollIntoView({behavior:"instant"}));
 if(route==="/"||route==="/lab"||route==="/art"){
 await p.waitForTimeout(1300);
 if(route==="/lab")await p.click("#run");
 await p.waitForTimeout(350);
 await p.evaluate(()=>window.calls={});
 await p.waitForTimeout(900);
 console.log("idle",await p.evaluate(()=>window.calls));
 if(route==="/"){
 await p.evaluate(()=>{window.calls={};let n=0;function scroll(){scrollBy({top:7,behavior:"instant"});if(++n<20)requestAnimationFrame(scroll)}scroll()});
 await p.waitForFunction(()=>scrollY>innerHeight+126);
 console.log("gallery scroll",await p.evaluate(()=>window.calls));
 }
 }
 await p.close();
}
}finally{await browser.close()}
