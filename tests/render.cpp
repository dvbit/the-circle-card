// Draws one layer per input line with the code of the component. See compare.mjs.
#include "profile.h"
#include <cstdio>
using namespace esphome; using namespace the_circle;
// type p0..p3 int bound value min max thon now n
int main(){int t,in,b,on,n;float p[4],v,mn,mx;unsigned now;static Color buf[300];
while(scanf("%d %f %f %f %f %d %d %f %f %f %d %u %d",&t,p,p+1,p+2,p+3,&in,&b,&v,&mn,&mx,&on,&now,&n)==13){auto*q=create_primitive((PrimitiveType)t);
for(int i=0;i<4;i++)q->params[i]=p[i];q->intensity=in;q->ha_bound=b;q->ha_value=v;q->value_map_min=mn;q->value_map_max=mx;q->threshold.enabled=on;
q->colors[0]=Color(200,100,50);q->colors[1]=Color(10,220,90);q->colors[2]=Color(0,0,255);q->colors[3]=Color(90,9,99);
for(int i=0;i<n;i++)buf[i]=Color(0,0,0);q->render(buf,n,now);for(int i=0;i<n;i++)printf("%d,%d,%d ",buf[i].r,buf[i].g,buf[i].b);puts("");}}
