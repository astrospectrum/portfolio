#version 300 es
precision highp float;
uniform sampler2D origin, destination;
uniform vec3 first, last; // aspect, focal point
uniform vec2 pointer, focusPoint;
uniform float aspect, phase, direction, defocus, advance;
in vec2 uv;
out vec4 color;

vec3 expose(sampler2D photo, vec3 info, vec2 p, float blur) {
  vec2 crop=min(vec2(1.),vec2(aspect/info.x,info.x/aspect));
  vec2 at=clamp(info.yz,crop*.5,1.-crop*.5);
  vec2 ray=(p-.5)*crop;
  vec2 coord=at+ray*(.966-.036*advance-.022*defocus)+pointer*.013;
  vec3 c=texture(photo,coord).rgb;
  if(blur<.001)return c;
  // Spiral samples approximate a circular aperture. The chosen point
  // resolves first as the size of the blur circle falls back to zero.
  vec2 radius=vec2(1./aspect,1.)*crop*.011*blur;
  vec2 offset=vec2(1.,0.);
  for(int i=1;i<=12;i++){
    offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
    vec2 q=coord+offset*radius*sqrt(float(i)/12.);
    c+=texture(photo,q).rgb;
  }
  return c/13.;
}
void main(){
  float aperture=sin(3.14159265*phase);
  vec2 p=uv-.5;
  float distanceToFocus=length((uv-focusPoint)*vec2(aspect,1.));
  float blur=defocus*(.24+smoothstep(.0,.55,distanceToFocus));
  vec3 c;
  if(phase>=.999)c=expose(destination,last,uv,blur);
  else if(phase<=.001)c=expose(origin,first,uv,blur);
  else{
    vec2 warped=uv-p*aperture*(.067+.14*dot(p,p));
    float t=phase*2.7-.85;
    float sweep=t-uv.y+.09*dot(p,p);
    float edge=exp(-abs(sweep)*15.)*aperture;
    vec2 shift=vec2(0.,direction*.052)*aperture;
    // Only pixels inside the travelling edge need two aperture samples.
    if(sweep<=-.18)c=expose(origin,first,warped-shift,.72*aperture);
    else if(sweep>=.18)c=expose(destination,last,warped+shift,blur+.68*aperture);
    else {
      vec3 a=expose(origin,first,warped-shift,.72*aperture);
      vec3 b=expose(destination,last,warped+shift,blur+.68*aperture);
      c=mix(a,b,smoothstep(-.18,.18,sweep));
    }
    c+=vec3(1.,.49,.22)*edge*.095;
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+phase*8.));
  color=vec4(c+(grain-.5)*(.018+.056*aperture),1.);
}
