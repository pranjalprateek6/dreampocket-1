// DreamPocket's objects. Every one is original: a distance field (shape), its finished colours (paint), and the paper behind it (field).
// Colours are paired like a Kanjivaram saree, whose border always contrasts with its body.
export const FIELDS = {
  ultramarine: '#2B45E6', sea: '#087F7C', plum: '#6E1F5C', forest: '#0B5B46', coral: '#F4633F',
  marigold: '#FFB31F', blush: '#F7AFC0', lilac: '#B5A5F8', sky: '#8FCBF3', pista: '#B9DA9C', ink: '#111C2D',
};
const paint = (rules, gloss = '.85') => `void paint(int m,vec3 p,out vec3 c,out float g,out float k){ g=${gloss}; k=0.; c=#FFF3E2; ${rules} }`;

export const OBJECTS = {
  controller: {
    field: 'ultramarine',
    shape: `
float outline(vec2 p){ vec2 q=vec2(abs(p.x),p.y); float d=rect2(p-vec2(0.,.30),vec2(.82,.35),.26);
  d=smin(d,length(q-vec2(.80,.29))-.43,.16); d=smin(d,cone(vec3(q,0.),vec3(.88,.10,0.),vec3(1.14,-.64,0.),.37,.225),.22); return d; }
void object(vec3 p,inout Hit h){ p.y-=1.02; p.yz=rot(.26)*p.yz; p.xy=rot(.12)*p.xy; p.xz=rot(-.36)*p.xz;
  vec3 q=vec3(abs(p.x),p.y,p.z); float lean=max(0.,.12-p.y); vec3 b=p; b.z+=.34*lean*lean*1.6; vec3 bq=vec3(q.xy,b.z);
  float body=slab(outline(p.xy),b.z,.285,.235);
  body=smax(body,-(cyl((q-vec3(.37,-.02,.30)).xzy,.225,.09,.03)),.05); add(h,body*.9,1);
  add(h,cyl((q-vec3(.37,-.02,.19)).xzy,.21,.03,.01),2);
  float stick=smin(cyl((q-vec3(.37,-.02,.30)).xzy,.09,.12,.02),cyl((q-vec3(.37,-.02,.42)).xzy,.17,.04,.036),.06);
  add(h,smax(stick,-sphere(q-vec3(.37,-.02,.575),.15),.03),3);
  vec3 a=p-vec3(.84,.36,.28); float r=.082;
  add(h,cyl((a-vec3(0.,.155,0.)).xzy,r,.05,.024),4); add(h,cyl((a-vec3(0.,-.155,0.)).xzy,r,.05,.024),5);
  add(h,cyl((a-vec3(.155,0.,0.)).xzy,r,.05,.024),3); add(h,cyl((a-vec3(-.155,0.,0.)).xzy,r,.05,.024),2);
  vec3 c=p-vec3(-.84,.36,.28); add(h,smin(box(c,vec3(.064,.20,.055),.026),box(c,vec3(.20,.064,.055),.026),.03),3);
  add(h,box(p-vec3(0.,.42,.275),vec3(.27,.15,.035),.03),2);
  add(h,box(q-vec3(.40,.50,.275),vec3(.028,.06,.035),.02),3);
  add(h,box(q-vec3(.80,.70,-.02),vec3(.25,.075,.15),.065),3); }`,
    paint: paint('if(m==1) c=#FF5226; if(m==2) c=#141B4D; if(m==3) c=#FFE9D2; if(m==4) c=#FFB31F; if(m==5) c=#FFE9D2;'),
  },
  laptop: {
    field: 'sky',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(.52)*p.xz; p.z-=.30; p/=.94;
  float base=box(p-vec3(0.,.07,0.),vec3(1.16,.055,.76),.05); base=max(base,-box(p-vec3(0.,.135,-.17),vec3(1.0,.03,.36),.02)); base=max(base,-box(p-vec3(0.,.131,.46),vec3(.33,.012,.2),.01)); add(h,base,1);
  vec3 k=p-vec3(0.,.112,-.17); vec2 cell=vec2(.142,.142); vec2 id=clamp(round(k.xz/cell),vec2(-6.,-2.),vec2(6.,2.)); vec3 kk=vec3(k.x-id.x*cell.x,k.y,k.z-id.y*cell.y); add(h,box(kk,vec3(.056,.022,.056),.016),id==vec2(6.,-2.)?4:(id.y==2.&&abs(id.x)<2.5?3:2));
  vec3 s=p-vec3(0.,.12,-.76); s.yz=rot(-.30)*s.yz; add(h,box(s-vec3(0.,.80,0.),vec3(1.16,.78,.035),.034),1); add(h,box(s-vec3(0.,.81,.032),vec3(1.07,.69,.008),.006),2);
  vec3 w=s-vec3(0.,.81,.042); add(h,box(w-vec3(-.34,.0,0.),vec3(.60,.52,.006),.005),3); add(h,box(w-vec3(.66,.26,0.),vec3(.28,.26,.006),.005),5); add(h,box(w-vec3(.66,-.27,0.),vec3(.28,.25,.006),.005),6);
  add(h,cyl((w-vec3(-.34,-.08,.004)).xzy,.27,.008,.004),4); }`,
    paint: paint('if(m==1) c=#2A2F78; if(m==2) c=#12153A; if(m==3) c=#FFE9D2; if(m==4) c=#FF5226; if(m==5) c=#FFB31F; if(m==6) c=#FF8A5C;'),
  },
  phone: {
    field: 'marigold',
    shape: `
void object(vec3 p,inout Hit h){ p.y-=1.06; p.xy=rot(-.16)*p.xy; p.xz=rot(-.56)*p.xz;
  add(h,slab(rect2(p.xy,vec2(.55,1.06),.17),p.z,.085,.045),1); add(h,slab(rect2(p.xy,vec2(.552,1.062),.172),p.z,.05,.01),2);
  vec3 c=p-vec3(-.20,.68,.10); add(h,slab(rect2(c.xy,vec2(.30,.30),.12),c.z,.04,.03),3);
  vec3 l=c-vec3(0.,0.,.06); for(int i=0;i<3;i++){ vec2 o=i==0?vec2(-.125,.125):i==1?vec2(-.125,-.125):vec2(.125,.0); vec3 q=l-vec3(o,0.); add(h,cyl(q.xzy,.108,.04,.012),2); add(h,cyl((q-vec3(0.,0.,.03)).xzy,.075,.016,.006),5); add(h,sphere(q-vec3(0.,0.,-.02),.075),4); }
  add(h,cyl((l-vec3(.125,.19,-.02)).xzy,.035,.02,.008),6); add(h,box(p-vec3(-.555,.25,0.),vec3(.014,.12,.03),.012),2); }`,
    paint: paint('if(m==1) c=#5B2BB5; if(m==2) c=#3B1684; if(m==3) c=#6F3BCB; if(m==4) c=#0E0A22; if(m==5) c=#1C1340;'),
  },
  headphones: {
    field: 'lilac',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.62)*p.xz; p.yz=rot(-.06)*p.yz; vec3 q=vec3(abs(p.x),p.yz);
  vec3 b=p-vec3(0.,1.0,0.); add(h,arc(vec3(b.x,b.y,b.z*.62),.86,.066,1.50)*.9,1); add(h,arc(vec3(b.x,b.y,b.z*.52),.775,.085,.86)*.9,2);
  add(h,capsule(q,vec3(.86,1.02,0.),vec3(.90,.62,0.),.05),3);
  vec3 c=q-vec3(.80,.49,0.); c.xy=rot(.07)*c.xy; vec3 e=c*vec3(1.,.90,1.05);
  add(h,cyl(e.yxz,.43,.135,.07)*.9,1); add(h,cyl((e-vec3(.135,0.,0.)).yxz,.29,.03,.02)*.9,3); add(h,cyl((e-vec3(.165,0.,0.)).yxz,.17,.022,.016)*.9,4);
  vec3 t=e-vec3(-.19,0.,0.); add(h,(length(vec2(length(t.yz)-.27,t.x))-.135)*.9,2); }`,
    paint: paint('if(m==1) c=#2A1470; if(m==2) c=#FF6A2B; if(m==3) c=#FFF3E2; if(m==4) c=#FFC21A;'),
  },
  camera: {
    field: 'coral',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.46)*p.xz; p/=1.16; p.y-=.60;
  add(h,box(p,vec3(1.0,.60,.32),.12),1); add(h,box(p-vec3(0.,-.03,0.),vec3(1.012,.34,.332),.10),2);
  add(h,smax(box(p-vec3(0.,.62,-.02),vec3(.34,.17,.28),.07),dot(vec2(abs(p.x)-.36,p.y-.62),normalize(vec2(1.,.55))),.05),1); add(h,box(p-vec3(0.,.63,.26),vec3(.20,.085,.012),.01),4);
  add(h,cyl(p-vec3(.70,.64,0.),.13,.055,.02),3); add(h,cyl(p-vec3(-.70,.645,0.),.16,.065,.02),1); add(h,cyl(p-vec3(-.70,.71,0.),.10,.03,.015),3);
  vec3 l=p-vec3(.0,-.04,.32); add(h,cyl((l-vec3(0.,0.,.06)).xzy,.50,.08,.02),3); add(h,cyl((l-vec3(0.,0.,.26)).xzy,.44,.18,.03),4);
  float ring=cyl((l-vec3(0.,0.,.30)).xzy,.455,.055,.01); ring+=.006*cos(atan(l.y,l.x)*48.); add(h,ring*.8,5);
  float rim=cyl((l-vec3(0.,0.,.47)).xzy,.42,.05,.02); rim=max(rim,-cyl((l-vec3(0.,0.,.55)).xzy,.35,.10,.01)); add(h,rim,3); add(h,sphere(l-vec3(0.,0.,.12),.44),6);
  add(h,box(p-vec3(-.72,.36,.325),vec3(.13,.07,.02),.02),7); add(h,cyl((p-vec3(.78,.36,.32)).xzy,.055,.03,.01),8); }`,
    paint: paint('if(m==1) c=#17A398; if(m==2) c=#0C5557; if(m==3) c=#F3D9B0; if(m==4) c=#0A1F2A; if(m==5) c=#FFB31F; if(m==6){ c=#0C1030; g=1.6; } if(m==7) c=#F3D9B0; if(m==8) c=#FFB31F;'),
  },
  palm: {
    field: 'sea',
    shape: `
void object(vec3 p,inout Hit h){ p.x+=.02; p/=1.02; float s=ellipsoid(p-vec3(0.,-.10,0.),vec3(1.30,.42,1.0)); s=smin(s,ellipsoid(p-vec3(-.45,.02,.1),vec3(.62,.34,.5)),.2); s=smax(s,-p.y+.0,.06); add(h,s*.8,1);
  vec3 a=vec3(-.34,.12,0.), b=vec3(-.16,.62,.02), c=vec3(.10,1.06,.0), d=vec3(.32,1.50,-.02);
  float t=min(cone(p,a,b,.135,.105),min(cone(p,b,c,.105,.09),cone(p,c,d,.09,.082))); t+=.010*sin(p.y*46.+p.x*18.); add(h,t*.8,2);
  vec3 q=p-vec3(.32,1.55,-.02); float best=1e3; for(int k=0;k<2;k++){ vec3 w=q; w.y-=float(k)*.055; w.xz=rot(k==0?.12:.05)*w.xz; float n=k==0?7.:6., sec=6.2831853/n, an=atan(w.z,w.x), i=round(an/sec); w.xz=rot(i*sec)*w.xz;
    float r=max(w.x,0.), len=k==0?1.04:.86; r=min(r,len*1.06); float y0=(k==0?.20:.36)*sin(min(r/len,1.)*2.2)-(k==0?.62:.30)*r*r; float u=(w.x-len*.5)/(len*.54), wide=.15*sqrt(max(0.,1.-u*u))*(.86+.14*cos(w.x*40.)); float leaf=max(abs(w.z)-wide,(abs(u)-1.)*len*.54), fold=abs(w.y-y0+abs(w.z)*.42)-.020; best=min(best,(smax(leaf,fold,.035)-.012)*.42); } add(h,best,3);
  add(h,min(sphere(q-vec3(.10,-.10,.10),.095),min(sphere(q-vec3(-.09,-.12,.09),.09),sphere(q-vec3(.02,-.13,-.12),.09))),4);
  vec3 o=p-vec3(.60,.44,.52); float ball=sphere(o,.20); o.xy=rot(.5)*o.xy; o.yz=rot(.4)*o.yz; float seg=fract(atan(o.z,o.x)/6.2831853*6.); add(h,ball,abs(o.y)>.185?5:(seg<.5?5:6)); }`,
    paint: paint('if(m==1){ c=#F7B733; g=.2; } if(m==2){ c=#8A4B2A; g=.3; } if(m==3) c=#4FDC8B; if(m==4) c=#5A2B1D; if(m==5) c=#FFF3E2; if(m==6) c=#FF5226;'),
  },
  suitcase: {
    field: 'marigold',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.52)*p.xz; vec3 q=vec3(abs(p.x),p.y,abs(p.z)); vec3 c=p-vec3(0.,.90,0.);
  float b=box(c,vec3(.66,.76,.34),.13); float rib=smoothstep(.62,.50,abs(c.x))*smoothstep(.72,.60,abs(c.y)); b+=rib*.016*smoothstep(-.35,.35,cos(c.x*31.)); add(h,b*.85,1);
  add(h,box(c,vec3(.672,.772,.030),.03),2); vec3 k=vec3(abs(c.x),abs(c.y),abs(c.z)); float corner=max(box(c,vec3(.676,.776,.356),.14),-(dot(k-vec3(.66,.76,.34),normalize(vec3(1.)))+.235)); add(h,corner,2);
  add(h,min(max(length(vec2(q.x-.30,p.z+.16))-.030,abs(p.y-1.86)-.24),capsule(p,vec3(-.30,2.10,-.16),vec3(.30,2.10,-.16),.055)),3);
  vec3 g=p-vec3(0.,1.66,.10); add(h,smin(capsule(vec3(abs(g.x),g.yz),vec3(.20,.02,0.),vec3(.14,.10,0.),.036),capsule(g,vec3(-.14,.10,0.),vec3(.14,.10,0.),.036),.02),2);
  vec3 w=q-vec3(.50,.075,.22); add(h,cyl(w.xzy,.085,.045,.02),3); add(h,box(w-vec3(0.,.085,0.),vec3(.06,.05,.06),.02),2);
  vec3 t=p-vec3(.24,1.30,.375); t.xy=rot(-.2)*t.xy; add(h,slab(rect2(t.xy,vec2(.17,.10),.03),t.z,.012,.006),4); add(h,cyl((p-vec3(-.28,.62,.36)).xzy,.15,.014,.006),5); }`,
    paint: paint('if(m==1) c=#0B7A62; if(m==2) c=#B8642A; if(m==3) c=#10362F; if(m==4) c=#FFE9D2; if(m==5) c=#FF5226;'),
  },
  mountain: {
    field: 'blush',
    shape: `
float peak(vec3 p,vec3 a,float s,float o){ float d=-1e3; for(int i=0;i<7;i++){ float t=float(i)*.8976+o, k=.58+.10*sin(float(i)*2.4+o*3.); d=max(d,dot(p-a,normalize(vec3(cos(t),k*s,sin(t))))); } return max(d,-p.y); }
void object(vec3 p,inout Hit h){ p/=.86; p.x-=.06; p.xz=rot(.3)*p.xz; vec3 A=vec3(-.16,1.92,0.), B=vec3(.82,1.22,.22), C=vec3(-.98,.98,.30);
  float a=peak(p,A,1.,.2)-.02, b=peak(p,B,1.06,.9)-.02, c=peak(p,C,1.1,1.7)-.02;
  float z=.09*(abs(fract((p.x+p.z*.6)*3.1)-.5)*2.-.5)+.05*(abs(fract((p.x-p.z)*5.3)-.5)*2.);
  add(h,a*.95,p.y>1.36+z?2:1); add(h,b*.95,p.y>.90+z?2:3); add(h,c*.95,p.y>.70+z?2:3);
  add(h,box(p-vec3(-.16,2.02,0.),vec3(.012,.17,.012),.01),4); vec3 f=p-vec3(-.02,2.12,0.); f.z-=.02*sin(f.x*22.); add(h,box(f,vec3(.13,.07,.008),.006)*.8,5); }`,
    paint: paint('if(m==1) c=#3F2FA6; if(m==2) c=#FFD7C9; if(m==3) c=#6B55D6; if(m==4) c=#1B1250; if(m==5) c=#FF5226;', '.35'),
  },
  bag: {
    field: 'pista',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.50)*p.xz; vec3 c=p-vec3(0.,.64,0.); float taper=1.-.13*c.y; vec3 t=vec3(c.x*taper,c.y,c.z*(1.+.35*(c.y+.2)));
  add(h,box(t,vec3(.86,.62,.34),.10)*.8,1);
  float f=max(slab(rect2(t.xy-vec2(0.,.34),vec2(.88,.42),.24),t.z-.02,.375,.06),-(t.z+.42)); f=max(f,-(t.y+.075)-.0+min(0.,abs(t.x)-.88)); add(h,f*.8,2);
  add(h,slab(rect2(t.xy-vec2(0.,-.05),vec2(.13,.09),.04),t.z-.40,.035,.02),3);
  vec3 a=p-vec3(0.,1.22,0.); add(h,arc(vec3(a.x*.92,a.y*.86,a.z),.46,.052,1.62)*.86,2); vec3 q=vec3(abs(p.x)-.50,p.y-1.24,p.z); add(h,(length(vec2(length(q.xy)-.075,q.z))-.022),3);
  add(h,box(vec3(abs(p.x)-.62,p.y-.02,abs(p.z)-.22),vec3(.05,.03,.05),.015),3); }`,
    paint: paint('if(m==1) c=#E0447F; if(m==2) c=#B3195A; if(m==3) c=#FFB31F;'),
  },
  sneaker: {
    field: 'blush',
    shape: `
float foot(vec2 p){ float d=length(p-vec2(-.80,.0))-.335; d=smin(d,length((p-vec2(.66,.02))*vec2(.78,1.))-.375,.44); d=smin(d,length(p-vec2(-.12,-.02))-.325,.30); return d; }
float side_(vec2 p){ const vec2 v[11]=vec2[11](vec2(-1.02,.16),vec2(-1.06,.62),vec2(-1.03,1.16),vec2(-.80,1.06),vec2(-.50,1.07),vec2(-.24,1.17),vec2(.20,.86),vec2(.62,.62),vec2(.94,.52),vec2(1.10,.34),vec2(1.04,.16));
  float d=dot(p-v[0],p-v[0]), s=1.; for(int i=0,j=10;i<11;j=i,i++){ vec2 e=v[j]-v[i], w=p-v[i], b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b)); bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; } return s*sqrt(d); }
void object(vec3 p,inout Hit h){ p.xz=rot(-.42)*p.xz; p.x-=.02; p/=1.15; vec3 s=p; s.y-=smoothstep(.55,1.25,p.x)*.10; float f=foot(p.xz);
  float mid=slab(f-.06,s.y-.205,.115,.055); add(h,mid*.85,2); float sole=slab(f-.05,s.y-.055,.05,.02)+.009*step(.5,fract(p.x*7.)); add(h,sole*.8,5);
  float rise=max(0.,p.y-.30); float upper=smax(side_(p.xy)-.045,f+.06*rise+.015,.15);
  vec3 o=p-vec3(-.62,1.34,0.); upper=smax(upper,-ellipsoid(o,vec3(.34,.50,.18)),.035);
  vec3 r=p-vec3(.02,1.02,0.); r.xy=rot(-.58)*r.xy; upper=smax(upper,-box(r,vec3(.46,.085,.095),.06),.035);
  int m=1; if(p.x<-.74-.10*(p.y-.5)) m=3; if(p.x>.74+.5*p.z*p.z-.25*(p.y-.4)) m=3; bool flank=abs(p.z)>.16; float bar=p.x+.34*(p.y-.5); if(flank&&p.y<.92&&abs(bar+.30)<.055) m=2; if(flank&&p.y<.92&&abs(bar+.13)<.055) m=6; add(h,upper*.72,m);
  vec3 t=p-vec3(-.04,.975,0.); t.xy=rot(-.58)*t.xy; t.y+=t.z*t.z*1.2; add(h,box(t,vec3(.52,.04,.12),.038)*.8,3);
  for(int i=0;i<5;i++){ float u=float(i)/4.; vec3 c=mix(vec3(-.20,1.17,0.),vec3(.38,.80,0.),u); vec3 l=p-c; l.y+=l.z*l.z*3.0; add(h,capsule(l,vec3(-.03,0.,-.225),vec3(.03,0.,.225),.034)*.6,4); } }`,
    paint: paint('if(m==1) c=#C5123D; if(m==2) c=#FFE9D2; if(m==3) c=#7F0B2B; if(m==4) c=#FFE9D2; if(m==5) c=#2A1470; if(m==6) c=#FF5226;', '.45'),
  },
  books: {
    field: 'coral',
    shape: `
void book(vec3 p,vec3 b,int cover,inout Hit h){ float t=.028; float plates=box(vec3(p.x,abs(p.y)-b.y+t,p.z),vec3(b.x,t,b.z),.014); float spine=box(p-vec3(-b.x+t,0.,0.),vec3(t,b.y,b.z),.02); add(h,min(plates,spine),cover);
  float pg=box(p-vec3(.0,0.,0.),vec3(b.x-.05,b.y-t*1.6,b.z-.045),.004); add(h,pg+.0016*sin(p.y*170.),5); }
void object(vec3 p,inout Hit h){ p.xz=rot(-.50)*p.xz; vec3 a=p-vec3(0.,.17,0.); a.xz=rot(.06)*a.xz; book(a,vec3(.92,.17,.66),1,h); a=p-vec3(.03,.50,0.); a.xz=rot(-.16)*a.xz; book(a,vec3(.84,.155,.62),2,h); a=p-vec3(-.02,.80,0.); a.xz=rot(.16)*a.xz; book(a,vec3(.76,.14,.56),3,h);
  vec3 c=p-vec3(0.,1.10,0.); c.xy=rot(.07)*c.xy; add(h,cone(c,vec3(0.,-.05,0.),vec3(0.,.10,0.),.40,.36),4); vec3 b=c-vec3(0.,.37,0.); b.xz=rot(.62)*b.xz; add(h,box(b,vec3(.70,.035,.70),.02),4); add(h,cyl(c-vec3(0.,.42,0.),.06,.03,.015),6);
  vec3 e=vec3(.62,.42,.56); add(h,capsule(c,vec3(0.,.425,0.),e,.018),6); add(h,capsule(c,e,e-vec3(-.02,.30,-.02),.018),6); add(h,cone(c,e-vec3(-.02,.30,-.02),e-vec3(-.02,.50,-.02),.045,.065),6); }`,
    paint: paint('if(m==1) c=#2A2F78; if(m==2) c=#FFB31F; if(m==3) c=#0E6E6B; if(m==4) c=#1B2057; if(m==5){ c=#FFF0DC; g=.1; } if(m==6) c=#FFB31F;', '.5'),
  },
  lifebuoy: {
    field: 'sky',
    shape: `
void object(vec3 p,inout Hit h){ p.y-=.985; p.xz=rot(-.50)*p.xz; p.yz=rot(.08)*p.yz; float R=length(p.xy), a=atan(p.y,p.x); vec2 q=vec2(R-.665,p.z); float d=length(q*vec2(1.,.92))-.31; float s=abs(fract(a/1.5707963+.5)-.5)*1.5707963*R; 
  add(h,d,1); add(h,max(d-.012,s-.17),2); float rr=1.02+.05*cos(a*4.); add(h,(length(vec2(R-rr,p.z))-.028)*.8,3); add(h,max(length(vec2(R-1.005,p.z))-.055,s-.05),4); }`,
    paint: paint('if(m==1) c=#FF4A1F; if(m==2) c=#FFE9D2; if(m==3) c=#1B2360; if(m==4) c=#1B2360;', '.7'),
  },
  car: {
    field: 'marigold',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.56)*p.xz; p/=1.14; vec3 q=vec3(p.x,p.y,abs(p.z)); vec3 c=p-vec3(0.,.50,0.); float nose=1.-.10*smoothstep(.4,1.2,abs(c.x));
  float b=box(vec3(c.x,c.y,c.z/nose),vec3(1.20,.29,.56),.20); vec3 k=p-vec3(-.10,.92,0.); float slope=1.+.62*max(0.,k.y+.05); float cab=box(vec3(k.x*slope,k.y,k.z*(1.+.22*max(0.,k.y+.1))),vec3(.80,.38,.49),.17)*.8; float body=smin(b,cab,.10);
  vec3 w=vec3(abs(p.x)-.70,p.y-.29,abs(p.z)-.50); body=smax(body,-cyl(w.xzy,.345,.2,.02),.03);
  int m=1; float side=abs(k.x+.02)-.0; bool band=k.y>-.03&&k.y<.245; if(k.y>.275) m=2; if(band&&abs(p.z)>.33&&side>.045&&side<.50-.34*k.y) m=3; if(band&&abs(p.z)<.36&&abs(k.x)>.40) m=3; add(h,body*.85,m);
  add(h,cyl(w.xzy,.285,.115,.05),4); add(h,cyl((w-vec3(0.,0.,.085)).xzy,.165,.04,.02),2); add(h,cyl((w-vec3(0.,0.,.12)).xzy,.06,.02,.01),5);
  add(h,sphere(q-vec3(1.085,.56,.34),.115),6); add(h,box(q-vec3(-1.17,.56,.36),vec3(.03,.075,.09),.025),5); add(h,box(p-vec3(0.,.30,0.),vec3(1.24,.055,.50),.05),2); add(h,box(q-vec3(.03,.62,.565),vec3(.08,.018,.018),.015),2); }`,
    paint: paint('if(m==1) c=#2B45E6; if(m==2) c=#FFE9D2; if(m==3){ c=#0F1A4A; g=1.5; } if(m==4) c=#1A1A2A; if(m==5) c=#FF5226; if(m==6) c=#FFE9A8;'),
  },
  scooter: {
    field: 'pista',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.42)*p.xz; p/=1.10; p.x+=.02; vec3 q=vec3(p.xy,abs(p.z));
  for(int i=0;i<2;i++){ vec3 w=p-vec3(i==0?-.80:.88,.30,0.); add(h,(length(vec2(length(w.xy)-.205,w.z*.8))-.095)*.9,4); add(h,cyl(w.xzy,.15,.06,.02),2); add(h,cyl(w.xzy,.05,.085,.01),5); }
  float rear=ellipsoid(p-vec3(-.70,.66,0.),vec3(.58,.36,.30)); rear=smin(rear,ellipsoid(p-vec3(-.36,.62,0.),vec3(.30,.36,.22)),.16); vec3 w=p-vec3(-.80,.30,0.); rear=smax(rear,-cyl(w.xzy,.335,.14,.02),.03); 
  float deck=box(p-vec3(.10,.325,0.),vec3(.52,.055,.235),.05); vec3 s=p-vec3(.66,.80,0.); s.xy=rot(-.24)*s.xy; s.x+=.35*s.z*s.z*2.; float shield=slab(rect2(vec2(s.y,s.z),vec2(.50,.31),.20),s.x,.045,.035)*.85;
  float body=smin(smin(rear,deck,.14),shield,.10); add(h,body*.88,1);
  vec3 f=p-vec3(.88,.30,0.); float guard=max(max(length(f.xy)-.385,.330-length(f.xy)),abs(f.z)-.13)-.015; guard=max(guard,-(f.y-.02+f.x*.25)); add(h,guard,1); add(h,cone(p,vec3(.86,.42,0.),vec3(.60,1.26,0.),.055,.06),1);
  add(h,smin(ellipsoid(p-vec3(-.60,1.03,0.),vec3(.52,.10,.215)),ellipsoid(p-vec3(-.88,1.08,0.),vec3(.26,.10,.21)),.1)*.8,3);
  add(h,ellipsoid(p-vec3(.60,1.32,0.),vec3(.17,.13,.17)),1); add(h,cyl((p-vec3(.755,1.32,0.)).yxz,.10,.03,.02),6); add(h,capsule(q,vec3(.54,1.36,.10),vec3(.46,1.42,.40),.030),5); add(h,capsule(q,vec3(.475,1.41,.32),vec3(.445,1.43,.46),.048),3);
  add(h,capsule(q,vec3(.50,1.40,.26),vec3(.50,1.62,.36),.014),5); add(h,cyl((q-vec3(.50,1.68,.38)).yxz,.085,.02,.015),5); add(h,box(p-vec3(-1.27,.74,0.),vec3(.03,.06,.09),.025),7); add(h,box(q-vec3(-.70,.60,.285),vec3(.30,.018,.02),.015),2); }`,
    paint: paint('if(m==1) c=#E2331C; if(m==2) c=#FFF6EA; if(m==3) c=#5A2B1D; if(m==4) c=#1D1B2B; if(m==5){ c=#D5DAE2; k=1.; } if(m==6) c=#FFE9A8; if(m==7) c=#FFC21A;'),
  },
  house: {
    field: 'plum',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.60)*p.xz; vec3 q=vec3(abs(p.x),p.yz); add(h,box(p-vec3(0.,.05,0.),vec3(1.12,.05,.92),.03),5);
  vec3 c=p-vec3(0.,.62,0.); float w=box(c,vec3(.78,.54,.60),.02); float g=max(max(dot(q.xy-vec2(0.,1.72),normalize(vec2(.72,1.))),abs(p.z)-.60),-p.y+1.); w=min(w,g); add(h,w,1);
  float r=slab(abs(dot(q.xy-vec2(0.,1.80),normalize(vec2(.72,1.))))-.055,p.z,.74,.02); r=max(r,q.x-1.0); r=max(r,-(p.y-.6)); add(h,r,2);
  add(h,box(p-vec3(.42,1.62,-.18),vec3(.12,.34,.12),.02),1); add(h,box(p-vec3(.42,1.97,-.18),vec3(.15,.04,.15),.02),3);
  vec3 d=p-vec3(-.02,.45,.61); add(h,slab(min(rect2(d.xy,vec2(.17,.32),.01),length(d.xy-vec2(0.,.32))-.17),d.z,.03,.01),3); add(h,sphere(d-vec3(.10,.02,.04),.025),4);
  vec3 n=vec3(abs(p.x+.02)-.50,p.y-.72,p.z-.61); add(h,box(n,vec3(.15,.18,.03),.012),3); add(h,box(n-vec3(0.,0.,.025),vec3(.12,.15,.015),.005),4); add(h,min(box(n-vec3(0.,0.,.04),vec3(.12,.012,.01),.004),box(n-vec3(0.,0.,.04),vec3(.012,.15,.01),.004)),3);
  add(h,cyl((p-vec3(0.,1.28,.61)).xzy,.12,.03,.01),3); add(h,cyl((p-vec3(0.,1.28,.635)).xzy,.09,.015,.005),4);
  vec3 s=vec3(p.x-.79,p.y-.72,abs(p.z)-.27); add(h,box(s,vec3(.03,.18,.14),.012),3); add(h,box(s-vec3(.025,0.,0.),vec3(.015,.15,.11),.005),4);
  add(h,sphere(p-vec3(-.88,.28,.68),.22),6); add(h,sphere(p-vec3(.92,.24,.70),.17),6); }`,
    paint: paint('if(m==1) c=#FFB31F; if(m==2) c=#E8472A; if(m==3) c=#FFE9D2; if(m==4) c=#1D5F8C; if(m==5) c=#1C8F6C; if(m==6) c=#0C6E50;', '.3'),
  },
  gift: {
    field: 'forest',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.56)*p.xz; vec3 c=p-vec3(0.,.60,0.); add(h,box(c,vec3(.80,.60,.80),.045),1); vec3 l=p-vec3(0.,1.27,0.); add(h,box(l,vec3(.87,.15,.87),.045),2);
  add(h,box(c,vec3(.16,.60,.806),.045),3); add(h,box(c,vec3(.806,.60,.16),.045),3); add(h,box(l,vec3(.16,.156,.876),.045),3); add(h,box(l,vec3(.876,.156,.16),.045),3);
  vec3 b=p-vec3(0.,1.44,0.); b.xz=rot(-.5)*b.xz; vec3 q=vec3(abs(b.x),b.yz); q-=vec3(.36,.20,0.); q.xy=rot(-.42)*q.xy; float e=length(q.xy*vec2(.80,1.45))-.27; float loop=max(abs(e*.75)-.026,abs(q.z)-.13)-.012; add(h,loop*.8,3); add(h,ellipsoid(b-vec3(0.,.07,0.),vec3(.13,.12,.15)),3);
  vec3 t=vec3(abs(b.x),b.yz); t-=vec3(.34,.03,.16); t.xz=rot(.5)*t.xz; add(h,box(t-vec3(0.,-.0,0.),vec3(.34,.018,.11),.014),3); }`,
    paint: paint('if(m==1) c=#EE4C88; if(m==2) c=#F87AA8; if(m==3) c=#FFB31F;', '.6'),
  },
  tiffin: {
    field: 'coral',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.50)*p.xz; vec3 q=vec3(abs(p.x),p.yz); for(int i=0;i<3;i++){ float y=.27+float(i)*.47; vec3 c=p-vec3(0.,y,0.); add(h,cyl(c,.64,.205,.05),i==1?4:1); add(h,torus(c-vec3(0.,.20,0.),.635,.034),2); add(h,torus(c+vec3(0.,.17,0.),.60,.022),2); }
  vec3 l=p-vec3(0.,1.45,0.); float lid=max(ellipsoid(l,vec3(.66,.24,.66)),-l.y-.03); add(h,lid*.9,1); add(h,cyl(l-vec3(0.,.27,0.),.075,.05,.03),3);
  add(h,box(q-vec3(.72,.80,0.),vec3(.022,.74,.085),.018),2); vec3 a=p-vec3(0.,1.50,0.); add(h,slab(abs(length(a.xy*vec2(1.,1.35))-.72)-.022,a.z,.085,.015)*.75+step(a.y,-.02)*.5,2); add(h,box(p-vec3(0.,2.035,0.),vec3(.26,.055,.11),.05),3);
  add(h,box(q-vec3(.75,1.44,0.),vec3(.035,.10,.12),.02),3); }`,
    paint: paint('if(m==1){ c=#E6EAF0; k=1.; } if(m==2){ c=#C3CBD8; k=1.; } if(m==3) c=#FFB31F; if(m==4) c=#1D5FD6;'),
  },
  target: {
    field: 'lilac',
    shape: `
void object(vec3 p,inout Hit h){ p.xz=rot(-.50)*p.xz; vec3 q=p-vec3(0.,1.03,0.); q.yz=rot(.16)*q.yz; float r=length(q.xy); float d=cyl(q.xzy,.98,.10,.04); int ring=int(floor(r/.196)); d+=.010*smoothstep(.012,.0,abs(fract(r/.196+.5)-.5)*.196); add(h,d*.9,ring==0?3:(ring%2==1?2:1));
  vec3 a=vec3(.05,.04,.10), b=vec3(.62,.42,1.02); add(h,capsule(q,a,b,.030),4); vec3 n=normalize(b-a), u=normalize(cross(n,vec3(0.,1.,0.))), v=cross(u,n); vec3 w=q-b; vec3 l=vec3(dot(w,u),dot(w,v),dot(w,n)); float fl=min(box(l+vec3(0.,0.,.10),vec3(.15,.012,.14),.01),box(l+vec3(0.,0.,.10),vec3(.012,.15,.14),.01)); add(h,fl*.9,5);
  add(h,capsule(p,vec3(0.,1.2,-.16),vec3(0.,.03,-.80),.045),4); }`,
    paint: paint('if(m==1) c=#FF5226; if(m==2) c=#FFE9D2; if(m==3) c=#FFB31F; if(m==4) c=#2A1470; if(m==5) c=#2A1470;', '.5'),
  },
  coins: {
    field: 'ink',
    shape: `
void coin(vec3 p,inout Hit h){ float r=length(p.xz); float e=.008*cos(atan(p.z,p.x)*64.)*smoothstep(.60,.66,r); float d=cyl(p,.68+e,.082,.022); d=max(d,-(cyl(vec3(p.x,abs(p.y)-.092,p.z),.55,.022,.008))); 
  float cres=max(length(p.xz)-.36,.30-length(p.xz-vec2(.17,-.13))); float up=max(cres,abs(abs(p.y)-.070)-.022)-.006; add(h,d*.9,1); add(h,up*.9,2); }
void object(vec3 p,inout Hit h){ p.x+=.40; p/=1.06; float o[6]=float[6](0.,.05,-.04,.06,-.03,.04); for(int i=0;i<6;i++){ vec3 c=p-vec3(o[i],.085+float(i)*.168,o[5-i]); c.xz=rot(float(i)*1.3)*c.xz; coin(c,h); }
  vec3 c=p-vec3(1.02,.655,.62); c.yz=rot(1.28)*c.yz; vec3 k=p-vec3(1.00,.67,.46); k.xz=rot(-.42)*k.xz; k.yz=rot(-1.36)*k.yz; coin(k,h); }`,
    paint: paint('c=#F7AE1D; g=1.5; if(m==2) c=#FFDB7D;'),
  },
};
