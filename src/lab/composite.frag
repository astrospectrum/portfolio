in vec2 uv;
out vec4 pixel;
uniform sampler2D oldFrame,bloom;
uniform float transition;
void main(){
 vec3 c;
 if(transition>=1.) c=texture(field,uv).rgb;
 else {
  vec2 d=uv-.5;
  float r=length(d*vec2(res.x/res.y,1.));
  float front=transition*2.8-.38-r;
  float mask=smoothstep(-.3,.3,front);
  float flash=sin(PI*transition);
  vec2 q=spin(.12*flash)*d*(1.-flash*.24);
  vec3 next=mask<=0.?vec3(0.):texture(field,.5+q).rgb;
  vec3 prev=mask>=1.?vec3(0.):texture(oldFrame,.5+d*(1.-transition*.5)).rgb;
  c=mix(prev,next,mask)+vec3(1.,.27,.055)*flash*exp(-abs(front)*12.);
 }
 if(scene!=7){
   vec3 light=texture(bloom,uv).rgb;
   c+=light*(1.-c)*transition*(scene==0?.38:.72);
 }
 float vignette=smoothstep(.29,.78,length(uv-.5));
 pixel=vec4(c*(1.-.47*vignette)+.022*(hash(gl_FragCoord.xy)-.5),1.);
}
