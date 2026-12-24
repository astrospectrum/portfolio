#version 300 es
precision highp float;
uniform sampler2D previousFrame, nextFrame, ridge;
uniform float nightHeight;
uniform vec4 frame, sections, crop;
uniform vec2 resolution, mouse;
uniform float time, presence;
// Pin the beam at the summit. Only the column above it refracts.
float deflection(vec2 p, float center){
  float offset=mouse.x-center;
  float freeEnd=1.-smoothstep(.035,.238,p.y);
  return presence*freeEnd*.027*tanh(offset*6.)*exp(-offset*offset*5.);
}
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
  if(id<.5){
    float nearRay=1.-smoothstep(.028,.105,abs(p.x-.808));
    p.x-=nearRay*deflection(p,crop.x+.808*crop.z);
  }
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
  vec3 c;
  if(frame.z>=1.) c=photo(nextFrame,p,frame.y);
  else {
    // Travelling refraction front between the two exposures.
    float wave=sin(p.y*7.+time)*.036+sin(p.y*21.-time)*.009;
    float d=mix(uv.x,1.-uv.x,frame.w)+wave-mix(-.28,1.28,frame.z);
    float edge=1.-smoothstep(0.,.225,abs(d));
    vec2 bend=vec2(edge*edge*.135,edge*wave);
    vec3 a=photo(previousFrame,p+bend,frame.x);
    vec3 b=photo(nextFrame,p-bend,frame.y);
    c=mix(b,a,smoothstep(-.11,.11,d));
    c+=amber*(.26*edge*edge+.65*exp(-abs(d)*100.));
  }
  float fire=max(0.,c.r-c.g);
  c+=fire*vec3(.13,.12,.045)*(.6+.4*sin(time*1.65+p.y*4.));
  if(frame.y<.5){
    float halo=exp(-abs(p.x-.808)*14.-abs(p.y-.26)*8.);
    c+=amber*halo*presence*(.06+fire*.34)*frame.z;
  }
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
float noise(vec2 p){
  vec2 f=fract(p), i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float mist(vec2 p){
  return .54*noise(p)+.27*noise(2.1*p+8.)+.13*noise(4.4*p)+.06*noise(9.*p);
}
vec3 night(vec2 uv,float aspect){
  vec3 black=vec3(.024,.031,.055);
  if(uv.y>1.)return black;
  float sunset=smoothstep(.0,.94,sections.w);
  vec2 aim=(mouse-.5)*vec2(.014,.009);
  vec2 v=uv+aim;
  float y=clamp(v.y,0.,1.);
  vec2 plane=v*vec2(aspect,1.);
  vec3 sky=mix(vec3(.016,.025,.071),vec3(.13,.245,.42),smoothstep(.01,.78,y));
  sky+=vec3(.43,.157,.056)*sunset*smoothstep(.05,.78,y);
  // Winds at two altitudes shear the fading twilight.
  float clouds=mist(plane*vec2(2.6,15.)+vec2(time*.022,sunset));
  float dust=mist(plane*vec2(5.,8.)-time*.007);
  float band=y+.38*(v.x-.55)+dust*.27-.49;
  sky+=vec3(.18,.225,.39)*smoothstep(.29,.83,dust)*exp(-24.*band*band);
  sky+=vec3(.86,.279,.084)*exp(-abs(y-.77+clouds*.13)*10.)*(.26+sunset);
  sky+=vec3(.27,.18,.25)*(clouds-.47)*smoothstep(.2,.7,y);
  // The same ridge as the opening, with a cooler exposure and the summit
  // held in frame through both the scroll push and narrow portrait crops.
  float scale=min(1.,aspect/1.77778);
  float peak=mix(.76,.808,scale);
  vec2 p=(uv-vec2(peak,.415+sunset*.18)+aim*.4)*vec2(scale,min(1.,1.77778/aspect));
  p=p*(1.-sunset*.19)+vec2(.808,.237);
  vec3 rock=texture(ridge,p).rgb;
  float fire=max(0.,rock.r-rock.g);
  float solid=1.-smoothstep(.59,.845,rock.b);
  float beam=abs(p.x-.808-deflection(p,peak));
  if(p.y<.237 && beam<.018)solid=0.;
  float ray=exp(-beam*113.)*.44+exp(-beam*710.);
  float breath=.86+.14*sin(time*1.4);
  vec3 stone=black+vec3(.205,.261,.36)*rock.b;
  stone+=fire*vec3(1.1,.3,.037)*breath;
  vec3 scene=mix(sky,stone,solid);
  scene+=vec3(1.,.32,.068)*ray*smoothstep(.09,.235,p.y)*(1.-smoothstep(.24,.56,p.y))*breath;
  scene+=vec3(.12,.19,.28)*clouds*exp(-abs(y-.82+clouds*.17)*19.);
  return mix(scene,black,smoothstep(.73,1.,uv.y));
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
    // Carry a warmer rim along the horizon as the sheet recedes.
    float reveal=smoothstep(.0,.3,sections.z)*(1.-smoothstep(.72,1.,sections.z));
    dawn+=reveal*.012*sin(uv.x*3.14);
    float dusk=sections.w-uv.y-curve-.045*(1.-smoothstep(0.,.35,sections.w));
    float h=min(dawn,dusk);
    float width=.003+fwidth(h);
    c=mix(ink,paper,smoothstep(-width,width,h));
    // Finish the fade inside the About padding, before its solid paper starts.
    float edge=uv.y-sections.z;
    float falloff=dawn<dusk ? 1.-smoothstep(.038,.085,edge) : 1.;
    c+=amber*falloff*(exp(-abs(h)*34.)*.52+exp(-abs(h)*290.)*.84
                    +reveal*.17*exp(-abs(dawn)*18.));
    float veil=1.-smoothstep(-width,width,dusk);
    if(veil>0.){
      vec2 sky=vec2(uv.x,(uv.y-sections.w)/nightHeight);
      c=mix(c,night(sky,ratio/nightHeight)+amber*.6*exp(-abs(dusk)*145.),veil);
    }
  }
  pixel=vec4(c+grain*.018,1.);
}
