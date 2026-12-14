#version 300 es
precision highp float;
uniform sampler2D origin, destination;
uniform vec3 first, last; // aspect, focal point
uniform vec2 pointer;
uniform float aspect, phase, direction;
in vec2 uv;
out vec4 color;

vec3 expose(sampler2D photo, vec3 info, vec2 p, float streak) {
  vec2 crop=min(vec2(1.),vec2(aspect/info.x,info.x/aspect));
  vec2 at=clamp(info.yz,crop*.5,1.-crop*.5);
  vec2 ray=(p-.5)*crop;
  vec2 coord=at+ray*.966+pointer*.014;
  // Sample along the ray for a short radial blur during the change of focus.
  vec3 c=texture(photo,coord).rgb;
  if(streak>.001){
    for(int i=1;i<=6;i++){
      float k=float(i)/6.;
      vec2 q=coord-ray*k*streak;
      c+=texture(photo,q).rgb;
    }
    c/=7.;
  }
  return c;
}
void main(){
  float t=phase;
  float aperture=sin(3.14159265*t);
  vec2 p=uv-.5;
  float x=.5+direction*p.x;
  float edge=x+.28*p.y*p.y-.07*sin(uv.y*3.14159);
  float sweep=t*1.66-.33-edge;
  float band=exp(-abs(sweep)*9.)*aperture;
  vec2 bend=p*(.08*aperture+.24*band);
  vec2 slide=vec2(direction*.22,0.);
  vec3 c;
  if(t<=.001) c=expose(origin,first,uv,0.);
  else if(t>=.999) c=expose(destination,last,uv,0.);
  else {
    vec3 a=expose(origin,first,uv-bend+slide*t,.13*band);
    vec3 b=expose(destination,last,uv-bend-slide*(1.-t),.13*band);
    c=mix(a,b,smoothstep(-.23,.23,sweep));
    c+=vec3(1.,.44,.14)*band*.19;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  color=vec4(c+(grain-.5)*.023,1.);
}
