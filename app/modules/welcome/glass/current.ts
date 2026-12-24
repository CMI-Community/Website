// A single 3:2 artwork on the plane below all twelve solids. The caller
// supplies the exit point of the refracted ray, in artwork space. Rasterizing
// the original mesh provides the identical multisampled mask at all sizes.
export const current = `
vec3 strands(float d, float span, float phase, float along, vec3 pigment) {
  float u=d/span;
  float silk=exp2(-2.8*u*u);
  float core=exp2(-20.*(u+.32)*(u+.32));
  float edge=exp2(-180.*(u+.49)*(u+.49));
  float rib=5.4*u+.24*sin(phase+.018*along+2.*u);
  float alias=1.-smoothstep(.16,.57,fwidth(rib));
  float vein=(1.-smoothstep(.01,.19,abs(fract(rib)-.5)))*alias;
  float falloff=.62+.38*cos(.013*along-phase);
  vec3 band=(.45*silk+.19*core+.16*edge)*(pigment-vec3(.93,.90,.86));
  vec3 glare=vec3(.36,.34,.32)*(vein*.65*silk+edge*.67+.10*core);
  return (band+glare)*(.52+.48*falloff);
}
vec3 currentAt(vec2 q,float sec) {
  vec2 p=(q-.5)*size;
  const float tau=6.28318530718;
  float t=tau*sec/32.;
  float x=p.x, y=p.y;
  float roll=sin(x*.0105-t);
  float swell=sin(.006*x-2.*t+1.1);
  float drift=sin(.018*x-.003*y-t*3.+2.2);
  float wave=-35.+59.*roll+40.*swell+11.*drift+.069*x;
  float lift=.15*x+35.*cos(.012*x-2.*t+.56);
  float phase=x*.0075-t+1.15;
  vec3 coral=vec3(.98,.22,.38);
  vec3 gold=vec3(1.,.62,.065);
  vec3 lagoon=vec3(.015,.68,.75);
  vec3 iris=vec3(.37,.30,.95);
  vec3 warm=mix(coral,gold,.5+.5*sin(phase*2.+.4));
  vec3 cool=mix(lagoon,iris,.5+.5*cos(phase*2.-.4));
  vec3 spectrum=mix(warm,cool,smoothstep(-.6,.62,sin(phase)));
  vec3 a=strands(y-wave,41.+16.*cos(phase+.5),2.*t,x,spectrum);
  vec3 b=strands(y-wave-lift+55.,32.+15.*sin(phase+.94),t,x+90.,
                 mix(cool,warm,.5+.5*sin(phase+.8)));
  float crest=y-142.+35.*cos(.012*x-2.*t)+21.*roll+7.*drift;
  vec3 c=strands(crest,24.+8.*swell,2.*t,x-20.,mix(cool,warm,.5+.5*cos(phase)));
  return a+.77*b+.67*c;
}
`;
