#version 300 es
precision highp float;
uniform vec2 cursor;
uniform float time, density, progress;

out vec4 tint;
float hash(float n){return fract(sin(n)*43758.5453);}
mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  float i=float(gl_VertexID);
  vec3 seed=vec3(hash(i+.2),hash(i+2.7),hash(i+6.3));

  // A rolling ribbon of particles folds back into the horizon.
  float t=mod(i,640.)/639.;
  float lane=floor(i/640.)/96.-.5;
  float phase=6.28*t+time*.38+progress*4.;
  float angle=phase*1.55+lane*2.2;
  vec3 pos=vec3(t-.5,.18*sin(phase),.15*cos(phase));
  pos.yz+=rotate(angle)*vec2(.51*lane,.16*sin(lane*5.));
  pos.yz=rotate(progress*2.+(cursor.y-.5)*.75)*pos.yz;
  pos.y*=sin(3.14159*t);
  float depth=1./(1.-pos.z*.18);
  gl_Position=vec4(pos.x*2.25*depth,pos.y*1.9*depth,0.,1.);
  gl_PointSize=density*(1.1+seed.z);
  tint=vec4(mix(vec3(.13,.08,.045),vec3(1.,.22,.01),smoothstep(-.2,.15,pos.z)),.24+.6*seed.y);
}
