#version 300 es
precision highp float;
uniform sampler2D first, second;
uniform vec2 grid, cursor;
uniform vec4 field;
uniform float time, density, progress;
uniform bool orbit;
out vec4 tint;
float hash(float n){return fract(sin(n)*43758.5453);}
mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  float i=float(gl_VertexID);
  vec3 seed=vec3(hash(i+.2),hash(i+2.7),hash(i+6.3));
  if(orbit){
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
    return;
  }
  vec2 uv=(vec2(mod(i,grid.x),floor(i/grid.x))+seed.xy)/grid;
  vec2 crop=min(vec2(1.),vec2(field.x/1.777,1.777/field.x));
  vec2 sampleAt=1.-(1.-uv)*crop;
  vec3 a=texture(first,sampleAt).rgb;
  vec3 b=texture(second,sampleAt).rgb;
  vec3 c=mix(a,b,smoothstep(.0,1.,field.z*1.5-seed.z*.5));
  vec3 pos=vec3(uv-.5,(seed.z-.5)*.42);
  vec2 distanceToPointer=uv-cursor;
  distanceToPointer.x*=field.x;
  float force=1.-smoothstep(0.,.26,length(distanceToPointer));
  pos.xy+=rotate(force*1.8)*distanceToPointer*force*.94;
  float burst=sin(3.14159*field.z)+progress;
  float dispersion=field.y*field.y*(.54+.28*sin(time+uv.x*8.+uv.y*4.));
  pos+=(seed-.5)*(dispersion+burst*.69);
  pos.xz=rotate(.63*burst+.045*sin(time*.48))*pos.xz;
  float depth=1./(1.-pos.z*(.19+burst*.6));
  gl_Position=vec4(pos.xy*vec2(2.,-2.)*depth,0.,1.);
  float hot=max(0.,c.r-c.g);
  gl_PointSize=clamp(density*depth*(.85+seed.z*.7+hot*1.6),1.,7.);
  tint=vec4(c+hot*vec3(.65,.13,.01),.45+seed.y*.55);
}
