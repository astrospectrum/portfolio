precision highp float;
uniform vec2 res,drag,mouse;
uniform vec3 knobs;
uniform float time,zoom,held,beat;
uniform int scene,planet;
uniform sampler2D field,video,alphabet;
uniform bool live,mode;
uniform float phase,pulse;
uniform vec2 pressedAt;
const float PI=3.14159265;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float n=0.,a=.54;
 for(int i=0;i<5;i++){n+=a*noise(p);p=mat2(1.7,1.2,-1.2,1.7)*p+12.;a*=.49;}
 return n;
}
float portrait(){return smoothstep(.65,1.32,res.y/res.x);}
float unit(){
 float fill=scene==0?1.08:scene==6?.7:scene==1?.81:.94;
 return min(res.x*mix(.58,fill,portrait()),res.y*.95);
}
vec2 center(){return vec2(.5,.55+.045*portrait());}
vec2 coord(vec2 uv){return (uv-center())*res/(unit()*zoom);}
