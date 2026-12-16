#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D first,second,walker;
uniform vec2 foot,terrainA,terrainB,cropA,cropB;
uniform float stature,grade;
uniform int scene;
uniform float clock,blend,ratio,age;
uniform vec2 touch;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){return .57*noise(p)+.28*noise(p*2.13+8.)+.15*noise(p*4.65);}
vec2 plane(vec2 v){return v*vec2(1.5,1.);}
vec2 turn(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
float glow(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
float dust(vec2 p,float scale){
 vec2 q=p*scale;
 vec2 i=floor(q);
 float seed=hash(i);
 if(seed<=.7)return 0.;
 vec2 pos=.5+.34*sin(vec2(42.,19.)*seed+clock*.42);
 return glow(fract(q)-pos,.027+.034*seed)*smoothstep(.7,1.,seed)*(.6+.4*sin(clock+seed*188.));
}
// Nested eddies follow the round brush marks, tapering to zero at the ridges.
vec2 eddy(vec2 p,vec2 origin,float radius,float speed){
 vec2 d=plane(p-origin);
 float local=glow(d,radius);
 return (turn(d,speed*local*sin(clock*.47+length(d)*13.))-d)/vec2(1.5,1.);
}
vec3 dusk(sampler2D art,vec2 p){
 float ridge=.305-.094*exp(-pow(abs(p.x-.34)*6.,2.))+.043*sin(p.x*11.);
 float sky=1.-smoothstep(ridge-.066,ridge,p.y);
 vec2 flow=vec2(0.);
 if(sky>0.) flow=eddy(p,vec2(.446,.15),.119,.84)+eddy(p,vec2(.56,.20),.078,-1.08)
 +eddy(p,vec2(.09,.2),.066,-1.15)+eddy(p,vec2(.805,.148),.15,.58);
 float moon=length(plane(p-vec2(.805,.148)));
 vec3 c=texture(art,p+sky*flow*smoothstep(.073,.102,moon)).rgb;
 c+=vec3(1.,.65,.16)*(.1+.05*sin(clock*.9))*exp(-moon*9.);
 float windows=smoothstep(.21,.48,c.r-c.b)*smoothstep(.63,.69,p.x)*(1.-smoothstep(.025,.091,abs(p.y-.58)));
 c+=vec3(.23,.11,.02)*windows*sin(clock*2.+floor(p.x*127.));
 return c+vec3(1.,.76,.34)*dust(plane(p)+vec2(0.,clock*.006),18.)*smoothstep(.42,.68,p.y);
}
// Moving groups of ink strokes. Each bird has a different wing phase.
float flock(vec2 p,float y){
 if(p.y<y-.06 || p.y>y+.11)return 0.;
 float birds=0.;
 for(int i=0;i<6;i++){
   float n=float(i);
   vec2 b=vec2(fract(clock*.026+.38-n*.031),y+.037*sin(n*1.4+clock*.4)+n*.009);
   vec2 d=plane(p-b);
   float x=abs(d.x);
   float wing=d.y+x*(.32+.49*sin(clock*4.+n*3.))-17.*x*x;
   birds+= (1.-smoothstep(.009,.012,x))*(1.-smoothstep(.0006,.002,abs(wing)));
 }
 return min(1.,birds);
}
vec3 pass(sampler2D art,vec2 p){
 vec3 c=texture(art,p).rgb;
 float air=cloud(p*vec2(3.,38.)-vec2(clock*.045,0.));
 float veil=smoothstep(.48,.78,air)*glow(vec2(0.,p.y-.46),.132);
 c=mix(c,vec3(.98,.89,.71),veil*.42);
 return mix(c,vec3(.045,.104,.114),flock(p,.285)*.9);
}
vec3 lake(sampler2D art,vec2 p,vec2 tap){
 float water=smoothstep(.48,.56,p.y)*(1.-smoothstep(.76,.87,p.x+.09*p.y));
 // Preserve the wooden pier and break up its reflection.
 water*=smoothstep(.014,.034,abs(p.y-.677));
 if(water<=0.)return texture(art,p).rgb;
 vec2 d=plane(p-tap);
 float r=length(d);
 float ripple=sin(158.*(r-age*.13))*exp(-age*1.4)*exp(-abs(r-age*.16)*19.);
 float wave=sin(186.*p.y+12.*p.x-clock*1.7)+.56*sin(327.*p.y-21.*p.x+clock*2.1);
 float small=noise(p*vec2(52.,240.)+clock*.63);
 float slope=wave*.46+small-.5+ripple*2.;
 vec2 q=p+vec2(.002*wave,.004*slope)*water;
 vec3 c=texture(art,q).rgb;
 c+=vec3(1.,.8,.57)*water*(.28*smoothstep(.76,1.24,slope)+.16*abs(ripple));
 return c;
}
vec3 city(sampler2D art,vec2 p){
 vec3 c=texture(art,p).rgb;
 float sun=sin(clock*.29);
 float wall=step(.25,p.y)*smoothstep(.1,.4,c.r-c.b);
 float x=p.x+.53*p.y;
 float edge=.93+.13*sun+.06*floor(p.y*7.)-.2;
 float light=smoothstep(edge-.003,edge+.003,x)-smoothstep(edge+.13,edge+.133,x);
 float shutter=step(.7,fract(3.*(p.x-.88*p.y)-sun*.15));
 c*=1.+wall*(light*.24-shutter*.16);
 return c+vec3(1.,.72,.32)*dust(plane(p)+vec2(-clock*.004,clock*.009),21.)*(.24+light);
}
vec3 mist(sampler2D art,vec2 p){
 vec3 c=texture(art,p).rgb;
 float haze=cloud(p*vec2(5.,18.)+vec2(clock*.058,1.));
 float fog=p.y<=.78?0.:cloud(p*vec2(7.,31.)-vec2(clock*.099,1.));
 float bank=glow(vec2(0.,p.y-.494+.139*(haze-.5)),.15);
 float trees=smoothstep(.21,.57,c.g);
 c=mix(c,vec3(.995,.936,.84),bank*trees*smoothstep(.13,.8,haze)*.68);
 c=mix(c,vec3(.94,.88,.76),smoothstep(.38,.81,fog)*smoothstep(.78,.94,p.y)*.6);
 return mix(c,vec3(.14,.09,.055),flock(p,.32)*.64);
}
vec3 paint(sampler2D art,int id,vec2 ground,vec2 crop){
 vec2 pos=ground+(uv-foot)*crop;
 if(id==0)return dusk(art,pos);
 if(id==1)return pass(art,pos);
 if(id==2)return lake(art,pos,ground+(touch-foot)*crop);
 if(id==3)return city(art,pos);
 return mist(art,pos);
}
vec3 light(int id){
 if(id==0)return vec3(.88,.89,1.09);
 if(id==1)return vec3(.95,.97,.94);
 if(id==2)return vec3(1.05,.94,1.23);
 if(id==3)return vec3(1.19,1.09,.87);
 return vec3(.83,.82,.73);
}
void main(){
 vec3 c=vec3(0.);
 float rim=0.;
 float reveal=0.;
 if(blend>0.){
   vec2 q=uv*vec2(ratio,1.);
   float grain=cloud(q*vec2(6.,14.))+.11*noise(q*vec2(42.,248.));
   float edge=uv.y+blend*1.8-1.4+.34*(grain-.55);
   reveal=smoothstep(-.19,.19,edge);
   rim=exp(-abs(edge)*15.);
 }
 if(reveal<1.) c=paint(first,scene,terrainA,cropA);
 if(reveal>0.) c=mix(c,paint(second,scene+1,terrainB,cropB),reveal);
 c+=vec3(.13,.085,.032)*rim;
 // Composite one figure over both exposures to keep the stride unbroken.
 vec2 d=(uv-foot)*vec2(ratio,1.)/stature;
 float lakeWeight=scene==2?1.-reveal:scene==1?reveal:0.;
 if(abs(d.x)<.8 && abs(d.y)<1.2){
   float shadow=glow(vec2(d.x+.05,(d.y-grade*d.x)*6.),.32);
   c*=1.-.54*shadow;
   if(lakeWeight>0. && d.y>.04){
     vec2 reflection=vec2(d.x+.031*sin(99.*d.y+clock*3.),-d.y);
     vec4 tint=texture(walker,(reflection*100.+vec2(72,119))/144.);
     c=mix(c,tint.rgb,tint.a*lakeWeight*.37*exp(-1.8*d.y));
   }
   vec2 coord=(d*100.+vec2(72,119))/144.;
   vec4 figure=texture(walker,coord);
   float pigment=.91+.18*hash(floor(coord*97.));
   vec3 lit=figure.rgb*pigment*mix(light(scene),light(scene+1),smoothstep(.23,.76,blend));
   lit+=c*.085+vec3(.055,.035,.072)*lakeWeight;
   c=mix(c,lit,figure.a);
 }
 color=vec4(c,1.);
}
