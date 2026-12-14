in vec2 uv;
out vec4 pixel;
uniform vec4 orbits[8];
float stars(vec2 p,float s){
 vec2 u=p*s;
 float v=hash(floor(u));
 return step(.971,v)*exp(-length(fract(u)-vec2(fract(v*39.),fract(v*79.)))*24.)*pow(v,53.);
}
vec3 sky(vec2 p){
 float st=stars(p,90.)*.68+stars(p,166.)*.55+stars(p,34.);
 return vec3(.009,.009,.014)+st*vec3(1.4,1.25,1.15);
}
vec3 heat(float i){
 return vec3(1.-exp(-2.5*i),1.-exp(-.72*i*i),1.-exp(-.28*i*i));
}
vec3 blackHole(vec2 p){
 p=spin(-.165+drag.x*2.)*p;
 float r=length(p);
 float tilt=clamp(.127+drag.y*.64,-.39,.39);
 float R=.185;
 float edge=r-R;
 float az=atan(p.y,p.x);
 // Radial lens mapping around the apparent photon ring.
 vec2 ray=p*(1.-R*R*(.64+.72*knobs.z)/max(r*r,.002));
 vec3 col=sky(ray+drag*.033);
 col+=vec3(.65,.78,1.)*stars(ray,54.)*exp(-abs(edge)*12.);
 float bright=.48+knobs.y*1.35;
 float warp=.53+knobs.z;
 float dust=fbm(p*vec2(3.,14.)+time*.011);
 col+=vec3(.34,.092,.032)*dust*dust*exp(-abs(p.y)*6.-r*1.5);
 // The far side is stretched into arcs, while the near side crosses the silhouette.
 float ring=exp(-abs(edge)*170.)*.55+exp(-abs(edge)*550.)*2.4;
 float glow=.16*exp(-abs(edge)*19.)+.06*exp(-abs(edge)*6.);
 col+=heat(ring+glow)*bright;
 float a=abs(tilt)+.015;
 for(int layer=0;layer<3;layer++){
   bool nearSide=layer==0;
   float side=layer==2?-1.:1.;
   if(!nearSide && (edge<-.002||p.y*side<0.)) continue;
   float h=nearSide ? p.y+tilt*.062 : edge*side;
   float local=nearSide?length(vec2(p.x,h/a)):.245+abs(h)*(2.1+2.*sqrt(p.x*p.x+.004)/R)/warp;
   float azimuth=nearSide?atan(h/a,p.x):az;
   float spinTime=phase*.33*pow(.26/max(local,.20),1.5);
   float beta=.43*sqrt(.22/max(.22,local));
   float doppler=sqrt(1.-beta*beta)/(1.+beta*p.x/max(local,.02));
   vec2 flow=vec2(local*18.,azimuth*2.5+local*5.+spinTime);
   float knots=fbm(flow);
   float streak=noise(vec2(local*225.+knots*2.,azimuth*1.8+spinTime));
   float filaments=noise(vec2(local*480.+knots*2.,azimuth*12.+spinTime*6.));
   float bands=.19+.91*knots+streak*streak*.72+filaments*.26;
   float facing=nearSide?smoothstep(-.018,.01,-h*sign(tilt)):1.;
   float fall=nearSide?exp(-max(0.,local-.26)*4.3):exp(-abs(edge)*28./warp);
   float core=nearSide?smoothstep(.198,.255,local):smoothstep(.0,.018,edge);
   float light=fall*bands*core*facing*clamp(doppler*doppler, .42,2.1);
   light*=1.+.65*pulse*exp(-abs(local-.24-(1.-pulse)*.6)*38.);
   if(!nearSide) light*=mix(.32,1.,step(0.,side*tilt))*(.88+.12*sin(az*7.+time));
   else light+=exp(-abs(h)*120.-abs(p.x)*3.5)*.44*smoothstep(.08,.3,abs(p.x));
   vec3 emission=heat(light*bright)*vec3(1.,.86,.67);
   if(mode) emission=mix(emission,emission.bgr*vec3(.84,1.3,1.45),smoothstep(.84,1.26,doppler));
   col+=emission;
 }
 if(edge<0.){
  float front=smoothstep(.0,.028,-(p.y+tilt*.062)*sign(tilt));
  col*=max(front,exp(edge*240.));
 }

 return col;
}
vec3 world(vec2 p,int i,float rad,vec3 sun){
 vec2 q=p/rad;
 float d=length(q);
 vec3 base=vec3(.94,.42,.16);
 if(i==0){
  float f=fbm(q*5.+vec2(time*.1,0.));
  return heat((1.+.6*knobs.z)*((1.-smoothstep(.86,1.,d))*(f+1.2)+.78*exp(-abs(d-1.)*3.)+.12*exp(-d*.5)));
 }
 if(i==6){
  float band=length(vec2(q.x,(q.y-.24*q.x)*3.6));
  if(band>1.18&&band<1.85&&(d>1.||q.y<.24*q.x)){
   float gap=smoothstep(.008,.034,abs(band-1.62));
   float shadow=1.-.76*smoothstep(.45,.85,-dot(normalize(q),normalize(sun.xy)));
   return vec3(.96,.81,.61)*(.68+.14*sin(band*81.)+.11*sin(band*242.))*gap*shadow;
  }
 }
 if(d>=1.)return vec3(0.);
 vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
 vec2 map=vec2(atan(n.z,n.x)+phase*.25+drag.x*4.,asin(n.y));
 float terrain=fbm(map*4.);
 if(i==1)base=vec3(.65,.57,.48)*(.6+terrain);
 if(i==2)base=vec3(.91,.58,.3)*(.5+terrain);
 if(i==3)base=mix(vec3(.04,.33,.69),vec3(.28,.57,.29),smoothstep(.5,.54,terrain))+smoothstep(.58,.74,fbm(map*vec2(3.,9.)+time*.06))*.55;
 if(i==4)base=vec3(.88,.32,.14)*(.35+terrain);
 if(i==5||i==6)base=mix(vec3(.51,.25,.1),vec3(1.,.93,.77),.52+.33*sin(n.y*28.+terrain*4.)+.15*cos(n.y*88.));
 if(i==7)base=vec3(.34,.87,.89)*(.94+.065*sin(n.y*24.+terrain*3.));
 if(i==8)base=vec3(.16,.41,.9)*(.87+.18*sin(n.y*19.+terrain*2.))+smoothstep(.66,.8,terrain)*.55;
 float daylight=dot(n,normalize(sun));
 float rim=pow(1.-n.z,2.);
 vec3 haze=mix(vec3(.34,.53,1.),base,i==3?.05:.64);
 vec3 lit=base*(.085+max(0.,daylight)*(1.+knobs.z))+haze*rim*(.18+.62*smoothstep(-.35,.42,daylight));
 if(i==3)lit+=vec3(1.,.58,.21)*smoothstep(.52,.6,terrain)*step(.9,hash(floor(map*200.)))*smoothstep(.02,.4,-daylight);
 return lit;
}
vec3 solar(vec2 p){
 vec3 col=sky(p);
 if(planet>0)return col+world(p,planet,.24*(.7+knobs.y*.6),vec3(-.72,.32+drag.y,.48));
 p=spin(drag.x*.8+.16)*p;
 float tilt=clamp(.58+drag.y,.28,.97);
 col+=world(p,0,.045,vec3(1.));
 for(int i=1;i<9;i++){
  vec4 orbit=orbits[i-1];
  float a=orbit.z,e=orbit.w;
  vec2 local=vec2(p.x+a*e,p.y/(tilt*sqrt(1.-e*e)));
  float line=abs(length(local)-a);
  float aa=max(fwidth(line),.001);
  col+=vec3(.26,.25,.23)*(1.-smoothstep(.0004,.0015+aa,line));
  vec2 q=p-orbit.xy*vec2(1.,tilt);
  float size=(i==5?.035:i==6?.026:.016)*(.55+knobs.y);
  if(dot(q,q)<4.*size*size){
    vec3 sun=vec3(-orbit.x,-orbit.y*tilt,-orbit.y*sqrt(1.-tilt*tilt));
    vec3 body=world(q,i,size,sun);
    if(length(q)<size||length(body)>.0)col=body;
  }
 }
 return col;
}
float torus(vec3 p){
 p.xz=spin(phase+drag.x*4.)*p.xz;
 p.yz=spin(.88+drag.y*5.)*p.yz;
 float angle=atan(p.x,p.z);
 // The shock decays while two flexural modes travel around the hoop.
 float bend=.023*sin(3.*angle+phase*2.)+pulse*.044*cos(angle*5.-time*9.);
 return length(vec2(length(p.xz)-.224,p.y-bend))-.094;
}
vec3 asciiArt(){
 float cell=mix(17.,6.,knobs.y)*min(res.x/700.,1.6);
 vec2 grid=uv*res/vec2(cell,cell*1.5);
 vec2 st=(floor(grid)+.5)*vec2(cell,cell*1.5)/res;
 vec2 p=coord(st);
 float lum=0.;
 if(live){
  vec2 dim=vec2(textureSize(video,0));
  float ratio=(res.x/res.y)/(dim.x/dim.y);
  vec2 sampleAt=.5-(st-.5)*min(vec2(1),vec2(ratio,1./ratio))/zoom;
  lum=dot(texture(video,sampleAt).rgb,vec3(.3,.59,.11));
 }else{
  vec3 pos=vec3(p,.6);
  for(int i=0;i<36;i++){float delta=torus(pos);if(delta<.001||pos.z<-.5)break;pos.z-=delta;}
  if(pos.z>-.5){
   vec2 e=vec2(.002,0.);
   vec3 normal=normalize(vec3(torus(pos+e.xyy),torus(pos+e.yxy),torus(pos+e.yyx))-torus(pos));
   lum=.19+.78*max(0.,dot(normal,normalize(vec3(-.6,.7,.45))))+.19*pow(1.-abs(normal.z),2.);
  }
 }
 float level=clamp((lum-.45)*(.55+knobs.z*1.4)+.45,0.,.999);
 vec2 g=fract(grid);
 float ink=texture(alphabet,vec2((floor(level*12.)+g.x)/12.,1.-g.y)).r;
 return vec3(.012)+mix(vec3(.98,.25,.03),vec3(1.,.95,.78),level)*ink;
}
void main(){
 vec2 p=coord(uv);
 vec3 c;
 if(scene==0)c=blackHole(p);
 else if(scene==6)c=solar(p);
 else if(scene==7)c=asciiArt();
 else if(scene==5){
  vec3 pigment=texture(field,uv).rgb;
  vec2 texel=1./vec2(textureSize(field,0));
  vec2 slope=vec2(length(texture(field,uv+vec2(texel.x,0)).rgb),length(texture(field,uv+vec2(0,texel.y)).rgb))-length(pigment);
  vec3 normal=normalize(vec3(slope*6.,1.));
  float glint=pow(max(0.,dot(normal,normalize(vec3(.5,.6,.72)))),14.);
  c=vec3(.007,.008,.016)+1.-exp(-pigment*2.4)+glint*.46*sqrt(pigment);
 }else if(scene==3){
   float radius=length(p);
   vec2 attractor=(mouse-center())*res/(unit()*zoom);
   c=sky(p)*.5+vec3(.24,.73,1.)*(.12*exp(-radius*9.)+exp(-abs(radius-.041)*220.)*.26);
   float dist=length(p-attractor);
   c+=(mode?vec3(.88,.16,.53):vec3(1.,.37,.11))*(exp(-22.*dist)+.5*exp(-abs(dist-.046)*340.))*held;
 }else c=sky(p)*.46;
 pixel=vec4(c,1.);
}
