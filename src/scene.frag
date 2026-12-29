#version 300 es
precision highp float;
uniform sampler2D previousFrame, nextFrame, ridge;
uniform sampler2D typePlate;
uniform float typeAlpha, settle;
uniform float nightHeight;
uniform vec2 anomaly;
uniform vec4 weather;
uniform vec3 passes;
uniform float season;
uniform vec4 day; // golden light, night, drag displacement, scroll velocity
float mist(vec2 p);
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
  // Reproject terrain independently of the sky. Bright sky pixels stay at infinity.
  vec3 farColor=texture(tex,p).rgb;
  float terrain=(1.-smoothstep(.30,.82,farColor.b))*smoothstep(.14,.38,p.y);
  float z=mix(4.,1.15,smoothstep(.45,.98,p.y));
  vec3 ray=vec3(p-.5,1.);
  vec3 eye=vec3((mouse-.5)*vec2(.024,.014),-.014*abs(day.z));
  vec3 ground=eye+ray*(z-eye.z);
  vec3 closer=texture(tex,ground.xy/z+.5).rgb;
  vec3 c=mix(farColor,closer,terrain);
  return mix(paper,c,smoothstep(0.,id>1.5?.018:.075,p.y));
}
vec3 landscape(vec2 uv,float grain){
  float scroll=sections.x;
  float push=smoothstep(0.,1.,scroll);
  vec2 p=(vec2(uv.x,uv.y*sections.y)-crop.xy)/crop.zw;
  vec2 focus=vec2(.808,.47);
  p=focus+(p-focus)/(1.+push*1.9+settle*.036);
  // Perspective projection through depth planes, anchored at the ridge.
  float depth=smoothstep(.23,.96,p.y);
  float nearPlane=smoothstep(.52,1.,p.y);
  vec2 axis=vec2(.808,.237);
  float travel=(push*.13+.025*abs(day.z))*(.32+depth+nearPlane);
  p=axis+(p-axis)/max(.72,1.-travel);
  p+=(mouse-.5)*vec2(.029,.014)*(depth+.6*nearPlane);
  p.x-=day.z*(.039+.043*depth);
  p.y+=day.w*.013*depth;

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
  vec3 raw=c;
  float clearance=smoothstep(.42,.79,c.b);
  float fire=max(0.,c.r-c.g);
  c+=fire*vec3(.13,.12,.045)*(.6+.4*sin(time*1.65+p.y*4.));
  if(frame.y<.5){
    float halo=exp(-abs(p.x-.808)*14.-abs(p.y-.26)*8.);
    float spark=exp(-abs(p.x-.808)*340.-abs(p.y-(.2+.38*mouse.y))*24.);
    c+=amber*spark*presence*.64;
    c+=amber*halo*presence*(.06+fire*.34)*frame.z;
  }
  float air=1.-smoothstep(.25,.83,p.y);
  float haze=mist(vec2(p.x*3.1+time*(.011+.025*weather.z),p.y*14.-time*.009));
  float high=smoothstep(.24,.82,c.b);
  vec3 gold=vec3(1.,.62,.31);
  c=mix(c,c*vec3(1.04,.87,.70)+gold*.105*high,day.x);
  vec3 midnight=mix(vec3(.036,.049,.104),vec3(.105,.211,.37),clamp(p.y+.14,0.,1.));
  midnight+=vec3(.045,.056,.087)*haze;
  c=mix(c,c*vec3(.08,.12,.22)+midnight*high*.7+amber*fire*.72,day.y);
  c+=air*(haze-.5)*(.075+day.x*.08)*high;
  float clouds=smoothstep(.68-weather.x*.4,.95-weather.x*.25,haze);
  c=mix(c, mix(vec3(.75,.79,.83),vec3(.09,.14,.21),day.y), clamp(weather.y*(.52+.8*haze)+air*clouds*weather.x*.38,0.,.72));
  c*=1.-weather.w*.16;
  vec2 sun=vec2(.808,.238)+vec2(.04*day.z,0.);
  float bloom=length((p-sun)*vec2(1.7,1.));
  if(air>0.){
    float shafts=.6+.4*sin(atan(p.y-sun.y,p.x-sun.x)*13.+time*.15+haze);
    c+=gold*exp(-bloom*6.)*shafts*(.12+day.x*.33+presence*.085)*air;
  }
  if(day.y>0. && air>0.){
    vec2 pin=uv*resolution/resolution.y*67.;
    float grainStar=hash(floor(pin));
    c+=vec3(.84,.9,1.)*day.y*air*step(.986,grainStar)*(1.-smoothstep(.02,.09,length(fract(pin)-.5)))*(.64+.32*sin(time+grainStar*600.));
  }
  if(frame.y<.5){
    float slopes=(1.-clearance)*(1.-smoothstep(.04,.3,fire))*frame.z;
    float grainRock=smoothstep(.11,.46,raw.b)*(1.-smoothstep(.26,.77,p.y));
    vec3 accent=season<.5?vec3(.56,.69,.86):season<1.5?vec3(.14,.32,.075):season<2.5?vec3(.31,.20,.065):vec3(.62,.205,.04);
    c*=1.-slopes*weather.x*clouds*.16*(1.-day.y);
    c+=accent*grainRock*slopes*(1.-day.y*.65)*.44;
  }
  c=mix(raw,c,passes.x);
  if(passes.y<.5)c=mix(c,vec3(c.b),smoothstep(.05,.5,fire));
  if(passes.z>.5){
    vec2 line=abs(fract(p*vec2(56.,32.))-.5)/max(fwidth(p*vec2(56.,32.)),vec2(.001));
    c=mix(c,vec3(.94,.35,.09),.65*(1.-smoothstep(.1,1.,min(line.x,line.y))));
  }
  if(typeAlpha>0. && scroll<.78){
    vec2 textUV=vec2(uv.x,uv.y*sections.y+scroll*.72);
    textUV=(textUV-vec2(.36,.38))/(1.+push*.9)+vec2(.36,.38);
    textUV+=(mouse-.5)*vec2(.011,.006);
    float glyph=texture(typePlate,textUV).a;
    float highlight=exp(-abs(p.x-.808)*11.)*.8+presence*exp(-length(delta)*11.)*.6;
    vec3 pigment=mix(ink,vec3(1.,.974,.90),smoothstep(.25,.65,day.y));
    pigment=mix(pigment,vec3(1.,.46,.15),highlight);
    float mask=clearance*(1.-clouds*.32)*(1.-smoothstep(.26,.74,scroll));
    c=mix(c,pigment,glyph*mask*typeAlpha);
  }
  float fog=sin(uv.x*5.+time*.24)*.035+grain*.038;
  float curtain=smoothstep(mix(.82,.60,push),.99,uv.y*sections.y+scroll*.82+push*.3+fog*(.28+.72*push));
  c+=amber*exp(-abs(curtain-.41)*9.)*push*(.18+.14*abs(day.w));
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
  // Inverse lens mapping in viewport units keeps the horizon circular.
  if(anomaly.x>0.){
    vec2 aspect=vec2(ratio,1.)/min(1.,ratio);
    vec2 d=(uv-.5)*aspect;
    float lens=anomaly.x*.046/(dot(d,d)+.009);
    float a=lens*.86;
    uv=.5+mat2(cos(a),sin(a),-sin(a),cos(a))*d*(1.+lens*.54)/aspect;
  }
  if(anomaly.y>0.){
    uv.y=fract(uv.y+anomaly.y*.48);
    uv.x+=.038*sin(uv.y*72.+time*11.)*smoothstep(.87,1.,sin(uv.y*13.+time*5.));
  }
  vec3 c=ink;
  if(sections.x<1.) c=landscape(uv,grain);
  else if(sections.z<1.14){
    // Two curved horizons, registered to the actual section boundaries.
    float curve=((uv.x-.5)*(uv.x-.5)-.125)*(.28+day.w*.085);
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
