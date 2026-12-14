layout(location=0) in vec4 position;
out vec4 tint;
void main(){
 float id=float(gl_VertexID);
 vec3 seed=vec3(hash(vec2(id,4)),hash(vec2(id,20)),hash(vec2(id,12)));
 vec3 q=vec3(0.);
 float size=.0019;
 if(scene==1){
  float r=pow(seed.x,1.53)*.64;
  float arm=mod(id,4.)*PI*.5;
  float a=arm+knobs.y*15.*sqrt(r)+time*.15*knobs.x/(r+.17)+drag.x*4.;
  a+=(seed.y-.5)*(.3+knobs.z*1.7+step(.83,seed.z)*3.);
  q=vec3(r*cos(a),(seed.z-.5)*(.027+knobs.z*.07),r*sin(a));
  q.yz=spin(.56+drag.y*2.)*q.yz;
  q.xy=spin(.37)*q.xy;
  vec3 c=mix(vec3(1.,.56,.23),vec3(.23,.46,1.),smoothstep(.03,.36,r));
  tint=vec4(c+.19,.22+seed.z*.68);
  size=.001+pow(seed.z,10.)*.004;
 }else if(scene==2){
  float a=mod(id,1024.)*2.*PI/1024.,b=floor(id/1024.)/88.*2.*PI;
  float wave=sin(a*(3.+floor(knobs.z*8.))+b*2.+time*(.6+knobs.x*3.));
  float d=.097+knobs.y*(.07*wave+.096*beat);
  q=vec3((.253+d*cos(b))*cos(a),(.253+d*cos(b))*sin(a),d*sin(b));
  q.yz=spin(.61+.3*sin(time*.27)+drag.y)*q.yz;
  q.xy=spin(time*.1+drag.x)*q.xy;
  tint=vec4(mix(vec3(.12,.37,.94),vec3(1.,.24,.33),.5+.5*cos(a+time*.2))+.1,.34+.52*beat);
  size=.0023;
 }else if(scene==3){
  float age=float(gl_InstanceID)/7.;
  q.xy=position.xy-position.zw*.06*age;
  float speed=length(position.zw);
  tint=vec4(mix(vec3(.12,.68,1.),vec3(1.,.52,.16),smoothstep(.27,.6,speed)+seed.x*.12),.88*pow(1.-age,2.));
  size=.0023+seed.z*.0022;
 }else{
  vec2 p=vec2(mod(id,640.)/639.-.5,floor(id/640.)/168.-.5);
  vec2 sampleAt=p*vec2(3.8,2.9)+vec2(0.,time*knobs.x*.18);
  float height=fbm(sampleAt)+.18*knobs.z*noise(sampleAt*8.);
  q=vec3(p.x*1.6,(height-.42)*(.35+knobs.y*.56),p.y*1.16);
  q.xz=spin(drag.x*2.)*q.xz;
  q.yz=spin(.41+drag.y)*q.yz;
  tint=vec4(mix(vec3(.07,.32,.34),vec3(.87,1.,.77),smoothstep(.22,.86,height)),.42+p.y*.34);
  size=.00275;
 }
 float depth=1./max(.5,1.-q.z*.54);
 gl_Position=vec4((center()+q.xy*depth*unit()*zoom/res)*2.-1.,0.,1.);
 gl_PointSize=clamp(size*unit()*depth*sqrt(zoom),1.,9.);
}
