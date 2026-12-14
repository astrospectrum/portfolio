in vec2 uv;
out vec4 pixel;
uniform sampler2D velocity;
uniform float dt;
uniform bool fresh;
uniform vec2 motion;
vec2 flow(vec2 p){
 return (texture(velocity,p).rg*255.-128.)/127./vec2(res.x/res.y,1.);
}
void main(){
 vec2 aspect=vec2(res.x/res.y,1.);
 vec2 p=(uv-.5)*aspect;
 vec2 mid=uv-.5*dt*flow(uv);
 vec3 dye=texture(field,uv-dt*flow(mid)).rgb;
 float r0=min(.23,aspect.x*.29);
 if(fresh){
  float a=atan(p.y,p.x);
  float r=length(p)-r0-.028*cos(5.*a);
  float veins=.38+.62*noise(vec2(r*310.,a*2.));
  dye=mix(vec3(.07,.48,1.),vec3(1.,.17,.028),.5+.5*sin(2.*a))*exp(-abs(r)*20.)*veins;
 }
 dye*=exp(-dt*(1.1-1.06*knobs.z));
 if(!mode) for(int i=0;i<3;i++){
  float a=time*.59+float(i)*2.094;
  vec2 d=p-r0*vec2(cos(a),sin(a));
  dye+=vec3(i==0?.03:1.,i==0?.41:.13,i==1?.015:.81)*dt*4.*exp(-dot(d,d)*620.);
 }
 vec2 diff=(uv-mouse)*aspect;
 vec2 stroke=motion*aspect;
 diff+=stroke*clamp(-dot(diff,stroke)/max(dot(stroke,stroke),.00001),0.,1.);
 dye+=vec3(1.,.48+.32*sin(time*2.),.15)*held*exp(-dot(diff,diff)*850.)*.55;
 pixel=vec4(dye+(hash(gl_FragCoord.xy+fract(time*13.))-.5)/255.,1.);
}
