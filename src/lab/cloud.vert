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
  float omega=.105/sqrt(r*r+.009);
  float a=arm+knobs.y*5.6*log(1.+r*8.)+phase*.32+drag.x*4.;
  // Small epicycles around the rotating density wave.
  r*=1.+.08*cos(1.414*omega*phase+seed.y*6.28);
  a+=.15*sin(1.414*omega*phase+seed.y*6.28);
  if(seed.z>.78)a+=phase*(omega-.32);
  a+=(seed.y-.5)*(.3+knobs.z*1.7+step(.83,seed.z)*3.);
  q=vec3(r*cos(a),(seed.z-.5)*(.027+knobs.z*.07),r*sin(a));
  if(mode){
    float side=mod(floor(id/4.),2.)*2.-1.;
    q*=.57;
    q.xz=spin(phase*.44)*vec2(q.x+.246*side,q.z);
    q.y+=side*.03;
  }
  q.yz=spin(.56+drag.y*2.)*q.yz;
  q.xy=spin(.37)*q.xy;
  vec3 c=mix(vec3(1.,.56,.23),vec3(.23,.46,1.),smoothstep(.03,.36,r));
  tint=vec4(c+.19,.22+seed.z*.68);
  size=.001+pow(seed.z,10.)*.004;
 }else if(scene==2){
  float a=mod(id,1024.)*2.*PI/1024.,b=floor(id/1024.)/88.*2.*PI;
  float harmonic=3.+floor(knobs.z*8.);
  float wave=mode?cos(a*harmonic)*sin(phase*6.+b*2.):sin(a*harmonic+b*2.+phase*6.);
  float source=atan(pressedAt.y-.55,pressedAt.x-.5);
  wave+=pulse*.7*cos(13.*(a-source))*cos(phase*19.);
  float d=clamp(.097+knobs.y*(.065*wave+.096*beat),.024,.222);
  q=vec3((.253+d*cos(b))*cos(a),(.253+d*cos(b))*sin(a),d*sin(b));
  q.yz=spin(.61+.3*sin(time*.27)+drag.y)*q.yz;
  q.xy=spin(time*.1+drag.x)*q.xy;
  tint=vec4(mix(vec3(.12,.37,.94),vec3(1.,.24,.33),.5+.5*cos(a+time*.2))+.1,.34+.52*beat);
  size=.0023;
 }else if(scene==3){
  float age=float(gl_InstanceID)/7.;
  float trail=.064*age;
  float d2=dot(position.xy,position.xy)+.001;
  vec2 acceleration=-position.xy*(.004+knobs.x*.044)/(d2*sqrt(d2));
  q.xy=position.xy-position.zw*trail+.5*acceleration*trail*trail;
  float speed=length(position.zw);
  tint=vec4(mix(vec3(.12,.68,1.),vec3(1.,.52,.16),smoothstep(.27,.6,speed)+seed.x*.12),.88*pow(1.-age,2.));
  size=.0023+seed.z*.0022;
 }else{
  vec2 p=vec2(mod(id,640.)/639.-.5,floor(id/640.)/168.-.5);
  vec2 sampleAt=p*vec2(3.8,2.9)+vec2(0.,phase*.18);
  float moor=fbm(sampleAt);
  float ridge=1.-abs(2.*fbm(sampleAt*1.7+moor*.58)-1.);
  float height=moor*.79+knobs.z*.48*ridge*ridge;
  float flood=.44+.045*sin(time*.6);
  bool water=mode && height<flood;
  if(water)height=flood+.007*sin(p.x*80.+time*3.)*cos(p.y*45.-time*2.);
  q=vec3(p.x*1.6,(height-.42)*(.35+knobs.y*.56),p.y*1.16);
  q.xz=spin(drag.x*2.)*q.xz;
  q.yz=spin(.41+drag.y)*q.yz;
  tint=vec4(mix(vec3(.07,.32,.34),vec3(.87,1.,.77),smoothstep(.22,.86,height)),.42+p.y*.34);
  if(water)tint=vec4(.055,.38,.76,.27+.16*cos(p.y*120.+time*1.6));
  else if(mode)tint.rgb+=vec3(.72,.39,.11)*exp(-abs(height-flood)*75.);
  size=.00275;
 }
 float depth=1./max(.5,1.-q.z*.54);
 gl_Position=vec4((center()+q.xy*depth*unit()*zoom/res)*2.-1.,0.,1.);
 gl_PointSize=clamp(size*unit()*depth*sqrt(zoom),1.,9.);
}
