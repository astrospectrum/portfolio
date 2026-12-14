#version 300 es
precision highp float;
uniform sampler2D previousFrame, nextFrame;
uniform vec4 frame, sections, crop;
uniform vec2 resolution, mouse;
uniform float time;
out vec4 pixel;
const vec3 paper=vec3(.953,.922,.886);
const vec3 amber=vec3(1.,.245,.025);
const vec3 ink=vec3(.046,.046,.043);

float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
vec3 photo(sampler2D tex,vec2 p,float id){
  if(id>1.5) p.y=(p.y-.13)/.87;
  vec3 c=texture(tex,p).rgb;
  return mix(paper,c,smoothstep(0.,id>1.5?.018:.075,p.y));
}
vec3 landscape(vec2 uv,float grain){
  float scroll=sections.x;
  float push=smoothstep(0.,1.,scroll);
  vec2 p=(vec2(uv.x,uv.y*sections.y)-crop.xy)/crop.zw;
  vec2 focus=vec2(.808,.47);
  p=focus+(p-focus)/(1.+push*1.9);
  p+=(mouse-.5)*vec2(.014,.009)*smoothstep(.0,.65,p.y);
  vec2 delta=(uv-mouse)*vec2(resolution.x/resolution.y,1.);
  float radius=length(delta);
  float lens=1.-smoothstep(0.,.245,radius);
  p-=delta*lens*.075;
  // Travelling refraction front between the two exposures.
  float wave=sin(p.y*7.+time)*.036+sin(p.y*21.-time)*.009;
  float d=mix(uv.x,1.-uv.x,frame.w)+wave-mix(-.28,1.28,frame.z);
  float edge=1.-smoothstep(0.,.225,abs(d));
  vec2 bend=vec2(edge*edge*.135,edge*wave);
  vec3 a=photo(previousFrame,p+bend,frame.x);
  vec3 b=photo(nextFrame,p-bend,frame.y);
  vec3 c=mix(b,a,smoothstep(-.11,.11,d));
  c+=amber*(.26*edge*edge+.65*exp(-abs(d)*100.));
  float fire=max(0.,c.r-c.g);
  c+=fire*vec3(.13,.12,.045)*(.6+.4*sin(time*1.65+p.y*4.));
  float mist=sin(uv.x*5.+time*.24)*.035+grain*.038;
  float curtain=smoothstep(mix(.82,.60,push),.99,uv.y*sections.y+scroll*.82+push*.3+mist*(.28+.72*push));
  c=mix(c,ink,curtain);
  // Sparks drift out of the ridge as the camera passes into shadow.
  vec2 grid=(uv*resolution/resolution.y+vec2(.018*time,.07*time+scroll*.32))*19.;
  float seed=hash(floor(grid));
  float sparkle=1.-smoothstep(0.,.037,length(fract(grid)-vec2(seed,fract(seed*13.))));
  c+=amber*sparkle*step(.67,seed)*sin(push*3.14159)*1.8;
  return c;
}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  uv.y=1.-uv.y;
  float grain=hash(gl_FragCoord.xy)-.5;
  float ratio=resolution.x/resolution.y;
  vec3 c=ink;
  if(sections.x<1.) c=landscape(uv,grain);
  else if(sections.z<1.14){
    // Two curved horizons, registered to the actual section boundaries.
    float curve=(pow(uv.x-.5,2.)-.125)*.28;
    float dawn=uv.y-sections.z-curve;
    float dusk=sections.w-uv.y-curve;
    float h=min(dawn,dusk);
    float width=.003+fwidth(h);
    c=mix(ink,paper,smoothstep(-width,width,h));
    c+=amber*(exp(-abs(h)*34.)*.52+exp(-abs(h)*290.)*.84);
    if(dusk<0.){
      vec2 v=vec2((uv.x-.91)*ratio,uv.y-sections.w-.62);
      float r=length(v);
      float theta=atan(v.y,v.x);
      float ring=r-.34-.008*sin(8.*theta+time*.6);
      float glow=exp(-abs(ring)*12.)*.33+exp(-abs(ring)*260.);
      c+=amber*glow*smoothstep(.0,.18,-dusk)*smoothstep(.54,.9,uv.x);
    }
  }
  pixel=vec4(c+grain*.018,1.);
}
