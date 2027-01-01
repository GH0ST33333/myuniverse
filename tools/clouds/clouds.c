// Cumulus, as a volume: bubbles growing on bubbles, eroded by billows, lit by marching to the sun. Seen as a panorama from the meadow.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <omp.h>
#define NA 900
#define ND 300
#define NY 128
static const float A0=-2.10f,A1=1.05f,D0=6.0f,D1=18.0f,Y0=-.45f,Y1=4.65f;
static float *sdf,*den,*tau,*amb;
#define ID(a,d,y) (((size_t)(a)*ND+(d))*NY+(y))
static unsigned rs=1234567u; static float R(){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return (rs>>8)/16777216.f; }
static inline float fr(float x){ return x-floorf(x); }
static inline unsigned hs(int x,int y,int z){ unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u; h=(h^(h>>13))*1274126177u; return h^(h>>16); }
static inline float h1(int x,int y,int z){ return (hs(x,y,z)&0xffffff)/16777216.f; }
static float vn(float x,float y,float z){ int i=floorf(x),j=floorf(y),k=floorf(z); float a=x-i,b=y-j,c=z-k; a=a*a*(3-2*a); b=b*b*(3-2*b); c=c*c*(3-2*c);
#define L(p,q,t) ((p)+((q)-(p))*(t))
 return L(L(L(h1(i,j,k),h1(i+1,j,k),a),L(h1(i,j+1,k),h1(i+1,j+1,k),a),b),L(L(h1(i,j,k+1),h1(i+1,j,k+1),a),L(h1(i,j+1,k+1),h1(i+1,j+1,k+1),a),b),c); }
static float worley(float x,float y,float z){ int i=floorf(x),j=floorf(y),k=floorf(z); float m=9; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ unsigned h=hs(i+a,j+b,k+c); float px=i+a+(h&1023)/1023.f,py=j+b+((h>>10)&1023)/1023.f,pz=k+c+((h>>20)&1023)/1023.f; float dx=px-x,dy=py-y,dz=pz-z; float d=dx*dx+dy*dy+dz*dz; if(d<m) m=d; } return sqrtf(m); }
typedef struct{ float x,y,z,r; } B; static B *bs; static int nb=0,cap=0; static void add(float x,float y,float z,float r){ if(nb==cap){ cap=cap?cap*2:4096; bs=realloc(bs,cap*sizeof(B)); } bs[nb++]=(B){x,y,z,r}; }
static void grow(float x,float y,float z,float r,int lv){ add(x,y,z,r); if(lv<=0||r<.085f) return; int n=lv>=3?9:lv==2?8:6; float l=sqrtf(x*x+z*z), ux=-x/l,uz=-z/l; for(int i=0;i<n;i++){ float dx,dy,dz,d2; do{ dx=R()*2-1;dy=R()*2-1;dz=R()*2-1; d2=dx*dx+dy*dy+dz*dz; }while(d2>1||d2<.01f); d2=1/sqrtf(d2); dx*=d2;dy*=d2;dz*=d2; dx+=ux*.55f;dz+=uz*.55f;dy+=.42f; d2=1/sqrtf(dx*dx+dy*dy+dz*dz); dx*=d2;dy*=d2;dz*=d2; float cr=r*(.34f+.30f*R()); float o=r*.90f-cr*.22f; grow(x+dx*o,y+dy*o*.95f,z+dz*o,cr,lv-1); } }
static float prof(float a){ // how high the bank stands, in degrees, by azimuth in degrees
 static const float K[][2]={{-125,8},{-100,6.5},{-84,7.0},{-72,6.2},{-62,8.8},{-54,8.0},{-47,10.6},{-40,13.4},{-33,15.2},{-25,17.8},{-15,19.4},{-4,18.0},{8,20.5},{22,16},{36,17.5},{50,11},{65,9}}; int n=sizeof K/sizeof K[0]; if(a<=K[0][0]) return K[0][1]; for(int i=0;i<n-1;i++) if(a<K[i+1][0]){ float t=(a-K[i][0])/(K[i+1][0]-K[i][0]); t=t*t*(3-2*t); return K[i][1]+(K[i+1][1]-K[i][1])*t; } return K[n-1][1]; }
static inline float smin(float a,float b,float k){ float h=k-fabsf(a-b); if(h<=0) return a<b?a:b; h/=k; return (a<b?a:b)-h*h*k*.25f; }
static inline float samp(const float*g,float a,float d,float y){ float fa=(a-A0)/(A1-A0)*(NA-1),fd=(d-D0)/(D1-D0)*(ND-1),fy=(y-Y0)/(Y1-Y0)*(NY-1); if(fa<0||fd<0||fy<0||fa>=NA-1||fd>=ND-1||fy>=NY-1) return 0; int i=fa,j=fd,k=fy; fa-=i;fd-=j;fy-=k; const float*p=g+ID(i,j,k),*q=g+ID(i,j+1,k),*r=g+ID(i+1,j,k),*s=g+ID(i+1,j+1,k); float c0=L(L(p[0],p[1],fy),L(q[0],q[1],fy),fd),c1=L(L(r[0],r[1],fy),L(s[0],s[1],fy),fd); return L(c0,c1,fa); }
int main(int c,char**v){
 int W=atoi(v[1]),H=atoi(v[2]); float a0=atof(v[3])*M_PI/180,a1=atof(v[4])*M_PI/180,e0=atof(v[5])*M_PI/180,e1=atof(v[6])*M_PI/180;
 size_t N=(size_t)NA*ND*NY; sdf=malloc(N*4); den=calloc(N,4); tau=calloc(N,4); amb=calloc(N,4); for(size_t i=0;i<N;i++) sdf[i]=9;
 // towers, each with its own distance, so they stand in front of each other and cast shade
 { static const float T[][5]={ // azimuth, distance km, top in degrees, width km, how many shoulders
   {-120,9.5,9,1.5,3},{-104,10.5,7.0,1.2,3},{-90,9.0,8.0,1.2,3},{-78,11.0,5.2,1.0,3},{-70,8.6,5.2,.85,3},{-60.5,10.2,6.6,1.10,4},{-52,8.2,7.4,.90,4},{-43.5,10.6,14.2,1.50,5},{-34,8.6,13.6,1.15,5},{-26,11.4,19.6,1.85,6},{-13,9.2,16.2,1.35,5},{-2,11.6,21.5,2.0,6},{10,9.0,16,1.3,5},{21,11,19,1.8,5},{34,9.2,14,1.4,4},{47,10.6,16,1.6,5},{58,9.5,11,1.3,3} };
   for(unsigned i=0;i<sizeof T/sizeof T[0];i++){ float t=T[i][0]*M_PI/180, dd=T[i][1], HH=dd*tanf(T[i][2]*M_PI/180), w=T[i][3]; int ns=T[i][4]; float cx=dd*sinf(t), cz=-dd*cosf(t), rx=cosf(t), rz=sinf(t);
     for(float y=-.35f;y<HH;){ float u=(y+.35f)/(HH+.35f); float r=w*(1.f-.58f*powf(u,1.35f))*(.82f+.30f*R())*.78f; if(y+r>HH) r=fmaxf(w*.26f,HH-y); float jx=(R()-.5f)*w*.55f*(1-u*.4f), jd=(R()-.5f)*w*.4f; grow(cx+rx*jx+sinf(t)*jd,y,cz+rz*jx-cosf(t)*jd,r,3); y+=r*.78f; if(r<w*.27f) break; }
     for(int k=0;k<ns;k++){ float sd=(k&1)?1:-1; float o=w*(.65f+.85f*R())*sd, hh=HH*(.18f+.44f*R()), r=w*(.36f+.26f*R()), jd=-w*.5f*R(); for(float y=-.3f;y<hh;y+=r*.85f) grow(cx+rx*(o+(R()-.5f)*r*.5f)+sinf(t)*jd,y,cz+rz*(o+(R()-.5f)*r*.5f)-cosf(t)*jd,r*(1-.25f*y/(hh+.1f)),3); } } }
 // the low, far range that closes the horizon
 for(float a=-122;a<62;a+=3.4f){ float aa=a+(R()-.5f)*3, dd=15.4f+(R()-.5f)*1.6f; float HH=dd*tanf((3.6f+2.6f*R())*M_PI/180), t=aa*M_PI/180; for(float y=-.2f;y<HH*.9f;){ float r=.62f+.35f*R(); grow(dd*sinf(t),y,-dd*cosf(t),r,2); y+=r*.8f; } }
 // loose puffs on their own in the blue
 float P[][4]={{4,27.5,8.2,.36},{-98,12,7.8,.34},{38,22,8,.4}}; for(unsigned i=0;i<sizeof P/sizeof P[0];i++){ float t=P[i][0]*M_PI/180,D=P[i][2],y=D*tanf(P[i][1]*M_PI/180); grow(D*sinf(t),y,-D*cosf(t),P[i][3],3); for(int k=0;k<4;k++){ float t2=t+(R()-.5f)*.11f; grow(D*sinf(t2),y-.05f+(R()-.6f)*.14f,-D*cosf(t2),P[i][3]*(.35f+.3f*R()),2); } }
 fprintf(stderr,"%d bubbles\n",nb);
 // write them into the volume (threads own slices of azimuth)
 #pragma omp parallel for schedule(dynamic,8)
 for(int ia=0;ia<NA;ia++){ float a=A0+(A1-A0)*ia/(NA-1), sa=sinf(a), ca=cosf(a); for(int b=0;b<nb;b++){ B q=bs[b]; float k=.30f*q.r, rr=q.r+k; float al=q.x*sa-q.z*ca; float pe=q.x*ca+q.z*sa; if(fabsf(pe)>rr||al<D0-rr) continue; float hr=sqrtf(rr*rr-pe*pe); int d0=(al-hr-D0)/(D1-D0)*(ND-1),d1=(al+hr-D0)/(D1-D0)*(ND-1)+1; if(d0<0)d0=0; if(d1>ND-1)d1=ND-1; int y0=(q.y-rr-Y0)/(Y1-Y0)*(NY-1),y1=(q.y+rr-Y0)/(Y1-Y0)*(NY-1)+1; if(y0<0)y0=0; if(y1>NY-1)y1=NY-1; for(int d=d0;d<=d1;d++){ float D=D0+(D1-D0)*d/(ND-1); float e=D-al; float s2=e*e+pe*pe; if(s2>rr*rr) continue; for(int y=y0;y<=y1;y++){ float Y=Y0+(Y1-Y0)*y/(NY-1)-q.y; float l=sqrtf(s2+Y*Y)-q.r; if(l<k){ float*p=&sdf[ID(ia,d,y)]; *p=smin(*p,l,k); } } } } }
 #pragma omp parallel for schedule(dynamic,8)
 for(int ia=0;ia<NA;ia++){ float a=A0+(A1-A0)*ia/(NA-1), sa=sinf(a), ca=cosf(a); for(int d=0;d<ND;d++){ float D=D0+(D1-D0)*d/(ND-1); for(int y=0;y<NY;y++){ size_t i=ID(ia,d,y); if(sdf[i]>.22f) continue; float X=D*sa,Z=-D*ca,Yy=Y0+(Y1-Y0)*y/(NY-1); float wx=(vn(X*2.1f,Yy*2.1f,Z*2.1f)-.5f)*.22f; float n=worley(X*3.1f+wx*4,Yy*3.1f,Z*3.1f)*.55f+worley(X*6.7f+5,Yy*6.7f+wx*5,Z*6.7f)*.30f+worley(X*14.f,Yy*14.f+9,Z*14.f)*.15f; float s=sdf[i]+(n-.40f)*.21f; float e=-s/.080f; den[i]=e<=0?0:e>=1?1:e; } } }
 fprintf(stderr,"density\n");
 float lx=-.5625f,ly=.5635f,lz=.6055f; // the sun, behind the viewer's left shoulder
 #pragma omp parallel for schedule(dynamic,8)
 for(int ia=0;ia<NA;ia++){ float a=A0+(A1-A0)*ia/(NA-1), sa=sinf(a), ca=cosf(a); for(int d=0;d<ND;d++){ float D=D0+(D1-D0)*d/(ND-1); for(int y=0;y<NY;y++){ size_t i=ID(ia,d,y); if(sdf[i]>.30f) continue; float X=D*sa,Z=-D*ca,Yy=Y0+(Y1-Y0)*y/(NY-1); float t=0,st=.035f,q=.02f; for(int k=0;k<15;k++){ float px=X+lx*q,py=Yy+ly*q,pz=Z+lz*q; float dd=sqrtf(px*px+pz*pz),aa=atan2f(px,-pz); t+=samp(den,aa,dd,py)*st; q+=st*.5f; st*=1.22f; q+=st*.5f; } tau[i]=t; float u=0; st=.05f; q=.03f; for(int k=0;k<9;k++){ u+=samp(den,a,D,Yy+q)*st*.6f+samp(den,a,D-q*.8f,Yy+q*.5f)*st*.4f; q+=st*.5f; st*=1.3f; q+=st*.5f; } amb[i]=u; } } }
 fprintf(stderr,"light\n");
 float*out=calloc((size_t)W*H*4,4);
 #pragma omp parallel for schedule(dynamic,4)
 for(int px=0;px<W;px++){ float a=a0+(a1-a0)*(px+.5f)/W, sa=sinf(a), ca=cosf(a); for(int py=0;py<H;py++){ float e=e1+(e0-e1)*(py+.5f)/H; float te=tanf(e); float T=1,S=0,Am=0,Dd=0; float ds=.020f; float j=h1(px,py,3); float D=D0+.03f+ds*j; float ce=1/cosf(e);
   while(D<D1-.05f){ float Y=D*te; if(Y>Y1-.05f) break; float dn=samp(den,a,D,Y); if(dn<=0){ D+=ds*1.6f; continue; } float X=D*sa,Z=-D*ca; float n=worley(X*24.f,Y*24.f,Z*24.f)*.6f+vn(X*52.f,Y*52.f,Z*52.f)*.4f; dn=dn*1.16f-(n-.12f)*.34f*(1-dn*.75f)-.03f; if(dn<=0){ D+=ds; continue; } if(dn>1) dn=1;
     float tt=samp(tau,a,D,Y), am=samp(amb,a,D,Y); float k=13.f; float s=.62f*expf(-tt*k)+.30f*expf(-tt*k*.28f)+.14f*expf(-tt*k*.075f); s*=1-.55f*expf(-dn*3.2f)*.35f; float pw=1-expf(-dn*ds*60.f); float aa=expf(-am*4.6f)*.66f+.34f*expf(-am*1.0f); float o=1-expf(-dn*ds*ce*34.f); S+=T*o*s; Am+=T*o*aa; Dd+=T*o*D; T*=1-o; (void)pw; if(T<.004f) break; D+=ds; }
   float al=1-T; float*q=out+((size_t)py*W+px)*4; if(al>1e-4f){ q[0]=S/al; q[1]=Am/al; q[2]=Dd/al; } q[3]=al; } }
 fwrite(out,4,(size_t)W*H*4,stdout); return 0; }
