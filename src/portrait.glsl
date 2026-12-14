precision highp float;
uniform sampler2D photo;
uniform vec2 crop;
uniform float focusX, colorMix;
uniform float progress;
uniform float aspect;
uniform vec3 pointer;
uniform float direction;
uniform float clock;
uniform vec2 grid;
uniform float size;

float noise(vec2 uv){
  vec3 v=fract(uv.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
vec3 portrait(vec2 uv){
  vec3 rgb=texture(photo,vec2(focusX,.5)*(1.-crop)+uv*crop).rgb;
  float luma=dot(rgb,vec3(.2126,.7152,.0722));
  vec3 mono=vec3(1.045,1.016,.96)*clamp((luma-.5)*1.08+.5,.0,1.);
  return mix(mono,rgb,colorMix);
}
// A light front advances across the negative. Both passes use its signed distance.
float front(vec2 uv){
  float x=direction>0.?uv.x:1.-uv.x;
  float edge=.55*uv.y+.45*x+.04*sin(uv.y*12.+x*4.)+.021*cos(x*20.);
  float lens=length((uv-pointer.xy)*vec2(aspect,1.));
  return min(mix(-.25,1.32,progress)-edge,.32-pointer.z*.43*(1.-smoothstep(.0,.18,lens)));
}
#ifdef PARTICLES
out vec4 tint;
void main(){
  float i=float(gl_VertexID);
  vec2 cell=vec2(mod(i,grid.x),floor(i/grid.x));
  vec3 seed=vec3(noise(cell),noise(cell.yx+81.),noise(cell+42.));
  vec2 uv=(cell+seed.xy)/grid;
  float d=front(uv);
  if(d>.21){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;tint=vec4(0.);return;}
  float spread=1.-smoothstep(-.72,.1,d);
  float gather=smoothstep(-.8,-.04,d);
  vec3 pos=vec3(uv-.5,0.);
  float phase=clock*1.65+uv.y*8.+seed.x*4.;
  pos.xy+=spread*vec2(direction*(.37+.16*sin(phase)),.21*cos(phase)+seed.y-.5);
  pos.z=spread*(seed.z-.48);
  float depth=1./(1.-pos.z*.86);
  gl_Position=vec4(pos.xy*vec2(2.,-2.)*depth,0.,1.);
  gl_PointSize=clamp(size*(1.+seed.z)*depth,1.,7.);
  vec3 c=portrait(uv);
  float spark=step(.885,seed.z)*(1.-smoothstep(.0,.12,d));
  tint=vec4(mix(c,vec3(1.,.27,.035),spark),(.18+.8*gather)*(1.-smoothstep(.0,.2,d)));
}
#else
in vec2 uv;
out vec4 pixel;
void main(){
  float d=front(uv);
  float grit=noise(gl_FragCoord.xy)-.5;
  float developed=smoothstep(-.03,.175,d+grit*.095);
  vec3 c=mix(vec3(.055,.05,.044),portrait(uv),developed);
  c+=vec3(.25,.052,.008)*exp(-abs(d)*23.);
  pixel=vec4(c+grit*.018,1.);
}
#endif
