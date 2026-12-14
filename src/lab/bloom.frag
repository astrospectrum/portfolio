in vec2 uv;
out vec4 pixel;
uniform vec2 axis;
uniform bool extractLight;
vec3 sampleLight(float offset){
 vec3 c=texture(field,uv+offset*axis).rgb;
 return extractLight?c*smoothstep(.46,.94,max(c.r,max(c.g,c.b))):c;
}
void main(){
 // Paired linear samples approximate a nine-tap separable Gaussian.
 vec3 c=sampleLight(0.)*.227027;
 c+=(sampleLight(1.384615)+sampleLight(-1.384615))*.316216;
 c+=(sampleLight(3.230769)+sampleLight(-3.230769))*.070270;
 pixel=vec4(c,1.);
}
