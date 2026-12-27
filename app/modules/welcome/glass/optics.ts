import { current } from "./current";

// Object-space coordinates are in the artwork's original drawing units.
// Only the irradiance on the table is precomputed. Both interfaces of the
// glass, their reflection directions and the image under it are evaluated here.
export const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float piece;
uniform bool atlas;
out vec3 P;
out vec3 N;
flat out int part;
void main(){
  N=normal;
  P=point;
  part=int(piece);
  // A fixed front projection shares its exact 900 × 600 bounds with the mask.
  gl_Position=atlas ? vec4(point.xy/vec2(340.,224.),0.,1.)
                    : vec4(point.xy/vec2(450.,300.),-point.z/550.,1.);
}`;

// The two halves are symmetric. Rasterize once in UV space, so finding an
// exit normal on pointer moves requires no additional scene renders.
export const surface = `#version 300 es
precision highp float;
in vec3 P;
in vec3 N;
flat in int part;
out vec4 frag;
void main(){
  frag=vec4(normalize(N).xy*.5+.5,P.z/25.,float(part+1)/255.);
}`;

export const tableVertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 corner=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  uv=corner;
  gl_Position=vec4(corner*2.-1.,.99,1.);
}`;

// A stable sub-level offset avoids contour lines in 8-bit output. It must
// never be applied to the packed normal/part atlas or vary with animation time.
const dither = `
float dither() {
  return (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5) / 255.;
}`;

export const table = `#version 300 es
precision highp float;
${dither}
uniform sampler2D irradiance;
uniform vec2 pointer;
uniform float strength;
in vec2 uv;
out vec4 frag;
void main(){
  vec2 t=vec2(uv.x,1.-uv.y);
  vec2 offset=pointer*vec2(.012,-.014);
  vec2 st=t+offset;
  float occ=texture(irradiance,vec2(t.x+offset.x*.19,.5+.5*t.y+offset.y*.095)).r;
  vec3 e=texture(irradiance,st*vec2(1.,.5)).rgb;
  float hi=max(max(e.r,e.g),e.b);
  float grey=dot(e,vec3(.3333));
  float a=smoothstep(.015,.70,hi)*.93;
  float flare=smoothstep(.43,.94,grey);
  vec3 sun=clamp(vec3(1.06,.927,.78)+1.32*(e-vec3(hi))+.275*grey+flare*.22,0.,1.);
  vec2 p=(t-.5)*vec2(900.,600.);
  float fan=smoothstep(24.,162.,p.x)*smoothstep(112.,226.,p.y);
  sun=mix(sun,sun.brg,fan*.86);
  float fade=smoothstep(.002,.056,min(min(t.x,1.-t.x),min(t.y,1.-t.y)));
  float shade=.46*occ;
  // Premultiplied light over a warm, soft contact shadow. The underlying
  // page remains visible both in the shadow and between the light rays.
  vec4 layer=mix(vec4(vec3(.176,.104,.087)*shade,shade),vec4(sun,1.),a);
  frag=layer*fade*strength;
  frag.a=clamp(frag.a+dither()*smoothstep(0.,.014,frag.a),0.,1.);
  frag.rgb=min(frag.rgb,vec3(frag.a));
}`;

export const glass = `#version 300 es
precision highp float;
${dither}
uniform sampler2D shell;
uniform sampler2D plate;
uniform sampler2D cameraPlate;
uniform int cameraMode;
uniform vec2 cameraCover;
uniform sampler2D irradiance;
uniform vec2 cover;
uniform vec2 pointer;
uniform float time;
uniform float intensity;
uniform bool backdrop;
uniform bool hasInk;
uniform int mode;
uniform vec3 ground;
in vec3 N;
in vec3 P;
flat in int part;
out vec4 frag;
const vec2 size=vec2(680.,448.);
float sat(float a){return clamp(a,0.,1.);}

float bell(float x){return exp2(-1.44*x*x);}
float strip(float v,float w,float blur){return 1.-smoothstep(w,w+blur,abs(v));}

// Panes, black flags, skylights and two narrow strip lights in a virtual studio.
// Their reflections run continuously along the curved shoulders of each solid.
vec3 studio(vec3 r,vec3 p){
  vec3 q=normalize(r+.0015*p-vec3(.18*pointer,0.));
  float x=q.x,y=q.y,z=q.z;
  float a=.82*x+.57*y;
  float b=.82*y-.57*x;
  float k=y+.22*x;
  vec3 s=mix(vec3(.08,.095,.12),vec3(.72,.80,.92),smoothstep(-.55,.85,k));
  s*=.18+.82*smoothstep(.025,.105,abs(k+.14));
  s+=vec3(.92,.96,1.)*1.75*strip(a+.53,.026,.105)*smoothstep(.08,.4,z);
  s+=vec3(1.,.97,.89)*3.1*strip(a+.385,.004,.020)*smoothstep(.2,.4,z);
  s+=vec3(1.,.94,.85)*1.63*strip(x-.31*y-.69,.104,.095)*smoothstep(-.72,.6,y);
  s+=vec3(1.,.98,.95)*4.4*strip(b-.65,.018,.035)*smoothstep(-.2,.33,z);
  s+=vec3(.84,.95,1.)*2.1*strip(y+.26*x+.75,.03,.03);
  s+=vec3(1.,.83,.68)*2.7*strip(k+.31,.013,.031)*smoothstep(.16,.4,-z);
  s+=vec3(1.,.98,.94)*3.9*strip(z+.29,.025,.034)*smoothstep(-.33,.5,-x);
  s+=vec3(.8,.92,1.)*1.68*strip(z+.69,.026,.024)*smoothstep(-.6,.2,y);
  s+=vec3(1.,.89,.79)*4.4*bell((x+.7)*6.5)*bell((y-.61)*7.);
  return s;
}
${current}
// Coordinates on the paper below the crown. The neutral glass has no
// part-specific attenuation. For a supplied image use the actual ray exits.
vec3 paper(vec2 q) {
  vec2 st=(q-.5)*size/vec2(900.,-600.)+.5;
  vec4 pic=texture(plate,(st-.5)*cover+.5);
  return mix(ground,pic.rgb,pic.a*intensity);
}
// A focused strip of white sunlight separates at the curved interface.
// With distance from the waist, spread the spectral components across
// a wider pencil of light. No colour away from the pencil.
vec3 beam(float d,float width,float spread){
  vec3 x=(d-vec3(-1.,0.,1.)*spread)/width;
  return exp2(-1.44*x*x)*vec3(1.12,1.,.93);
}
vec3 sunlight(vec2 q,vec3 n,float rim) {
  vec2 p=(q-.5)*size;
  float x=p.x+.26*p.y;
  float y=p.y-.26*p.x;
  vec2 st=p/vec2(900.,-600.)+.5;
  vec3 energy=texture(irradiance,st*vec2(1.,.5)).rgb;
  float lum=dot(energy,vec3(.33));
  float dispersion=mode==2 ? .05 : 1.;
  float caustic=mode==2 ? .28 : 1.;
  float phase=mode==3 ? time*.53 : 0.;
  float w=x*.022+y*.013+phase+.08*pointer.y+1.4*dot(n.xy,vec2(.69,.74));
  float v=y+.62*x+13.*sin(w)+.00052*x*x-10.*n.x;
  float distance=v-120.;
  float fan=3.+3.*sin(.018*x+phase);
  float secondary=y-.05*x-22.*cos(.016*x+phase)+22.*n.y;
  vec3 result=.12*lum+dispersion*.24*(energy-lum);
  result+=beam(distance,3.7+.5*fan,fan*dispersion)*(.086+.061*sin(.025*x+1.8));
  result+=beam(v+56.,6.+fan,-dispersion*(9.-fan))*(.104+.091*sin(.030*x+phase));
  result+=beam(secondary-24.,6.+fan,dispersion*(9.-fan))*(.078+.075*cos(.024*x-phase));
  result+=beam(secondary+146.,6.+fan,dispersion*(6.+fan))*(.093+.071*cos(.022*x+2.));
  float sun=y+.54*x+.0005*x*x+6.*sin(.024*y+phase);
  result+=vec3(1.,.79,.48)*beam(sun-179.,2.3,-1.2*dispersion)*(.115+.092*cos(.024*x+phase));
  result+=vec3(1.,.87,.58)*beam(v-158.-16.*sin(w),5.5,2.7*dispersion)*(.085+.072*sin(.035*x+.6));
  float lower=length((p+vec2(169.,71.))*vec2(.87,1.22))-137.;
  result+=beam(lower,6.5,(4.+6.*sin(.019*x+phase))*dispersion)*.127*bell((p.x+193.)*.009);
  float pool=p.y+47.+18.*sin(.022*p.x+phase)+14.*n.x;
  result+=vec3(1.,.9,.65)*beam(pool,3.,2.*dispersion)*.18*bell((p.x-81.)*.008);
  result+=beam(p.y-162.-.092*p.x,4.,2.5*dispersion)*.075;
  float neck=p.y-124.+.35*(p.x-196.)+9.*n.y;
  result+=beam(neck,2.2,-1.8*dispersion)*.16*bell((p.x-192.)*.016);
  result+=beam(neck-19.,5.3,5.*dispersion)*.099*bell((p.x-208.)*.015);
  result+=beam(secondary+192.-.17*p.x,8.,-9.*dispersion)*.174*bell((p.x-193.)*.013);
  // A broken focus where the two curves cross below the left opening.
  float waist=(p.x+75.)*.020;
  result+=beam(p.y-.7*p.x+20.+16.*n.y,3.8,3.*dispersion)*.162*bell(waist);
  result+=vec3(1.,.84,.53)*beam(p.y-.37*p.x-15.,2.,.8*dispersion)*.152*bell(waist);
  result+=vec3(1.,.86,.6)*beam(v+76.,2.2+fan*.14,-2.7*dispersion)*(.11+.095*sin(.034*x-phase));
  result+=beam(v-31.+.001*x*x,4.,-dispersion*(8.-fan))*(.084+.078*sin(.030*x+phase));
  result+=beam(secondary+155.,2.4,dispersion*1.9)*(.074+.070*cos(.04*x-phase));
  if(mode==1){
    float a=p.y+.82*p.x+22.*sin(.012*p.x);
    result=.12*lum+.18*beam(a+43.,11.,-6.)+.09*beam(a-105.,12.,4.);
  }
  if(mode==3){
    float w=p.y-.35*p.x+53.*sin(.008*x+phase*.86)+82.*sin(phase*.74);
    result+=.27*beam(w,13.,18.)+.22*beam(w+108.,10.,-12.);
    result*=intensity;
  }
  return result*caustic*(1.-.75*rim);
}
void main(){
  // The camera is orthographic to keep the silhouette and artwork registered.
  vec3 eye=vec3(0.,0.,1.);
  vec3 n=normalize(N);
  float front=step(0.,P.z);
  float side=2.*front-1.;
  float cosI=sat(dot(eye,n));
  float fresnel=.039+.961*pow(1.-cosI,5.);
  // Change the incident light only. The camera and mesh never rotate.
  vec3 ray=refract(normalize(vec3(.075*pointer,-1.)),n,1./1.49);
  float travel=max(abs(ray.z),.23);
  vec2 uv=P.xy/size+.5;
  vec2 stepUV=ray.xy/(travel*size);
  vec2 probe=uv+stepUV*(abs(P.z)+15.);
  vec4 exitHit=texture(shell,probe);
  float same=1.-step(.75,abs(exitHit.a*255.-float(part+1)));
  float depth=abs(P.z)+mix(9.,exitHit.b*25.,same);
  vec2 hit=uv+stepUV*depth;
  exitHit=texture(shell,hit);
  same=1.-step(.75,abs(exitHit.a*255.-float(part+1)));
  vec2 grad=exitHit.xy*2.-1.;
  vec3 outN=vec3(grad,-side*sqrt(max(.0001,1.-dot(grad,grad))));
  outN=normalize(mix(vec3(n.xy,-n.z),outN,same));
  vec3 outgoing=refract(ray,-outN,1.49);
  vec3 bounce=reflect(ray,outN);
  // Cross the lower surface and intercept a flat media plane behind the mark.
  float eta=dot(ray,outN);
  float total=1.-smoothstep(.715,.78,eta);
  vec2 path=outgoing.xy/max(.36,abs(outgoing.z));
  vec2 target=hit+path*(31.-abs(exitHit.b*25.))/size;
  target+=pointer*vec2(.014,.021);
  vec2 chroma=(stepUV*depth+path*15./size)*.043;
  vec3 trans=ground;
  // Moving content is evaluated below the glass, before surface highlights.
  // Neither the floor shader nor the projection receives its clock.
  if(cameraMode==2){
    // Trace the RGB rays into one continuous scene under all the pieces.
    vec2 xy=(target-.5)*size/vec2(900.,-600.)*cameraCover+.5;
    vec2 d=chroma*size/vec2(900.,-600.)*cameraCover;
    vec3 view=vec3(texture(cameraPlate,xy+d).r,texture(cameraPlate,xy).g,texture(cameraPlate,xy-d).b);
    trans=mix(ground,view,.91);
  } else if(mode==5) trans+=currentAt(target,time)*intensity;
  if(mode==4) trans=vec3(paper(target+chroma).r,paper(target).g,paper(target-chroma).b);
  // A print just below the front surface. Limit travel near the steep
  // bevel so a face cannot sample a neighbouring piece. The unchanged
  // lighting, caustics, Fresnel reflections and glints all follow this step.
  if(hasInk){
    vec2 bendXY = clamp((hit-uv)*size,vec2(-15.),vec2(15.))*.42;
    vec2 printXY = P.xy + bendXY + pointer*vec2(1.75,1.25);
    vec2 st = printXY/vec2(900.,-600.)+.5;
    vec4 ink = texture(plate,st);
    trans = mix(trans, ink.rgb * (.76 + .24*trans), .93*ink.a);
  }
  if(cameraMode==1){
    // Reflect only blurred coverage, never a front-facing photograph.
    vec2 xy=(P.xy+6.*n.xy)/vec2(-900.,-600.)*cameraCover+.5;
    xy.y-=.12*(1.-cameraCover.y);
    float shadow=texture(cameraPlate,xy).r;
    float edgeLight=texture(cameraPlate,xy+vec2(.019,.025)).r-shadow;
    trans=mix(trans,vec3(.19,.225,.26),.235*shadow)+max(0.,edgeLight)*.24;
  }
  vec3 w=P;
  vec3 normal=n;
  vec3 light=normalize(vec3(-.56,.68,.57)+vec3(pointer*.37,0.)-.0009*w);
  vec3 reflected=reflect(vec3(0.,0.,-1.),normal);
  vec3 env=studio(reflected,w);
  vec3 interior=studio(bounce,w);
  float slope=length(n.xy);
  float rim=smoothstep(.115,.89,slope);
  float bend=length(grad);
  float spec=pow(sat(dot(light,reflected)),128.);
  float spot=pow(sat(dot(light,reflected)),660.);
  float focus=bell((bend-.46)*13.);
  float sparkle=bell((slope-.575)*24.);
  float edge=bell((slope-.86)*24.);
  float shoulder=smoothstep(.014,.26,slope);
  float sunSide=dot(n.xy,normalize(vec2(-.78,.57)+pointer*.22));
  // Skylight is cut off on the side facing the sun. The opposite bevel
  // collects the bright line of the refracted source.
  float dusk=.103+.101*shoulder+.19*clamp(5.4*sunSide,-.55,1.);
  float form=clamp(dusk,.045,.45);
  if(mode==4 || cameraMode==2) form*=.50;
  float darkLine=.32*bell((bend-.36)*14.)+.24*bell((slope-.56)*15.);
  float kick=smoothstep(.1,.54,-sunSide);
  vec3 liquid=trans*(1.-form-.34*rim-darkLine);
  liquid+=.019*interior*(.39+.9*rim);
  liquid+=vec3(1.,.95,.87)*focus*(.08+.30*kick);
  liquid=mix(liquid,interior*.20+.102*trans,total*.91);
  liquid+=vec3(.93,.965,1.)*sparkle*(.16+.42*sat(n.y-n.x));
  liquid+=edge*(.22+.39*kick);
  // Reflected bands of sky and sun appear only along the polished edge.
  float crown=dot(n.xy,vec2(.76,-.65));
  float angular=atan(n.y,n.x+.00001);
  float facet=sin(angular*18.+P.x*.051+pointer.y*2.+slope*19.);
  float fire=bell((slope-.736)*8.4)*(.52+.31*facet);
  liquid+=fire*mix(vec3(.15,.38,.73),vec3(1.,.56,.23),.5+.5*facet);
  liquid+=vec3(.73,.90,1.)*rim*bell((slope-.958)*24.)*.36;
  liquid+=rim*vec3(1.,.95,.90)*.23*bell((slope-.34-.12*crown)*40.);
  // Two narrow reflections from the rear bevel. A flag interrupts the
  // white strip to keep a dark outline visible at grazing angles.
  float stripe=bell((slope-.42+.06*crown)*16.);
  float key=.5+.5*sin(angular*4.1+.017*P.y+dot(pointer,vec2(.93,.7)));
  liquid*=1.-.22*stripe*(.8+.2*facet);
  liquid+=stripe*(.09+.62*key)*mix(vec3(.88,.94,1.),vec3(1.,.79,.53),.5+.5*facet);
  liquid+=vec3(1.,.95,.86)*bell((slope-.232)*27.)*(.032+.26*key)*kick;
  if(mode!=4)liquid+=sunlight(target,n,rim);
  vec3 finalColor=mix(liquid,env,fresnel);
  finalColor+=env*(.003+.074*rim);
  finalColor=mix(finalColor,vec3(.19,.13,.12)+.29*env, .57*bell((slope-.91)*13.)*(1.-.54*kick));
  finalColor+=fire*.24*vec3(1.,.78,.49);
  float white=bell((slope-.38)*13.)*kick*(.33+.66*key);
  // A second, broader return runs just inside the lower lip.
  float lower=smoothstep(.0,.68,-n.y+.19*n.x);
  float facing=bell((slope-.257)*14.);
  vec3 edgeLight=mix(vec3(.85,.93,1.),vec3(1.,.79,.52),key);
  finalColor=mix(finalColor,vec3(.17,.146,.155)+edgeLight*(.20+.095*facet),facing*(.21+.53*lower));
  finalColor+=edgeLight*bell((slope-.205)*32.)*(.059+.36*lower);
  finalColor+=vec3(1.,.93,.83)*bell((slope-.29)*24.)*lower*(.13+.31*key);
  float lowerFire=bell((slope-.48)*8.)*kick;
  finalColor+=lowerFire*vec3(.076,.045,.022);
  finalColor+=edgeLight*bell((slope-.21)*14.)*spec*.27;
  finalColor+=vec3(1.,.96,.91)*white*.25;
  finalColor+=vec3(1.,.95,.85)*(spec*.23+spot*.97);
  finalColor+=.13*bell((cosI-.045)*24.);
  // Roll off the very bright strips without flattening the glossy shoulder.
  vec3 high=max(finalColor-.835,vec3(0.));
  finalColor=min(finalColor,vec3(.835))+.165*(1.-exp(-high*6.06));
  float roughness=smoothstep(.15,.82,fwidth(cosI));
  finalColor=mix(finalColor,vec3(.61,.59,.56),.54*roughness);
  // Leave the unstained centre open to the real paper behind the canvas.
  // For a cutout export the same result on a neutral receiver with exact
  // mesh coverage, so its alpha channel doubles as a registration mask.
  float through=0.;
  if(backdrop && mode!=4){
    float ceiling=1.-max(max(finalColor.r,finalColor.g),finalColor.b);
    through=min(.79*(1.-rim),min(ceiling*10.,min(finalColor.r,min(finalColor.g,finalColor.b))));
  }
  finalColor+=dither();
  frag=vec4(clamp(finalColor-through*ground,vec3(0.),vec3(1.-through)),1.-through);
}`;

// Small diffraction lobes at polished points on the silhouette. Their
// amplitudes follow the moving key, with no independent time animation.
export const glintVertex = `#version 300 es
uniform vec2 pointer;
out vec2 xy;
out float amplitude;
const vec3 locations[7]=vec3[](
  vec3(-283.26,46.05,8.55),vec3(-229.13,189.14,8.88),vec3(40.81,90.99,8.88),
  vec3(141.92,190.09,8.88),vec3(228.08,92.91,8.55),vec3(237.5,-194.72,12.28),
  vec3(26.76,-195.63,12.27));
const float gain[7]=float[](1.16,.63,.72,.6,.63,.91,.53);
void main(){
  int i=gl_InstanceID;
  vec2 corner=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  xy=corner*2.-1.;
  vec3 w=locations[i];
  vec2 v=pointer-w.xy/vec2(350.,260.);
  float light=.39+exp(-1.8*dot(v,v));
  amplitude=(.59+light)*gain[i];
  gl_Position=vec4((w.xy+xy*(23.+gain[i]*25.))/vec2(450.,300.),0.,1.);
}`;
export const glint = `#version 300 es
precision highp float;
in vec2 xy;
in float amplitude;
out vec4 frag;
void main(){
  float r=length(xy);
  vec2 a=abs(mat2(.97,.243,-.243,.97)*xy);
  vec2 b=abs(mat2(.7,.714,-.714,.7)*a);
  float spikes=exp(-min(a.x,a.y)*80.-r*3.)+.58*exp(-min(b.x,b.y)*87.-r*5.);
  float bright=exp(-r*r*104.)*3.25+.53*exp(-r*r*9.)+spikes*1.84;
  frag=vec4(1.,.94+.06*exp(-r*r*16.),.79+.21*exp(-r*r*17.),min(1.,bright*amplitude)*(1.-smoothstep(.61,1.,r)));
}`;
