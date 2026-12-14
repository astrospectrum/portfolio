in vec2 uv;
out vec4 pixel;
uniform vec2 motion;
uniform float dt;
uniform bool fresh;
void main(){
 vec2 aspect=vec2(res.x/res.y,1.);
 vec2 p=(uv-.5)*aspect;
 vec2 v=vec2(sin(4.*p.y+time*.44),cos(5.*p.x-time*.33))*.065;
 for(int i=0;i<6;i++){
  float fi=float(i);
  vec2 loc=vec2(sin(time*.33+fi*2.),cos(time*.4+fi*4.))*.32;
  vec2 d=p-loc;
  v+=vec2(-d.y,d.x)*sin(fi*43.+.5)*(.012+.052*knobs.y)/(.017+dot(d,d));
 }
 v+=motion*exp(-length((uv-mouse)*aspect)*10.)*27.*held;
 vec2 prev=uv-dt*(.35+knobs.x*1.55)*v/aspect;
 vec3 dye=texture(field,prev).rgb;
 if(fresh){
  float a=atan(p.y,p.x);
  float r=length(p)-.22-.04*cos(5.*a);
  dye=mix(vec3(.14,.28,1.),vec3(1.,.24,.04),.5+.5*sin(2.*a))*exp(-abs(r)*24.);
 }
 dye*=exp(-dt*(1.4-1.22*knobs.z));
 for(int i=0;i<3;i++){
  float a=time*.59+float(i)*2.094;
  vec2 d=p-.23*vec2(cos(a),sin(a));
  dye+=vec3(i==0?.06:1.,.19,i==1?.02:.95)*dt*4.*exp(-dot(d,d)*280.);
 }
 vec2 diff=(uv-mouse)*aspect;
 dye+=vec3(1.,.45+.32*sin(time*2.),.15)*held*exp(-dot(diff,diff)*390.)*.48;
 pixel=vec4(dye+(hash(gl_FragCoord.xy+fract(time*13.))-.5)/255.,1.);
}
