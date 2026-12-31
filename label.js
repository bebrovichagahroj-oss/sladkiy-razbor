function makeLabel(){
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true})
 c.width=3200;c.height=1170;g.translate(1600,0)
 const navy='#113c54',blue='#67bdce',sky='#a2dce0',white='#fff5d8',gold='#ecaa43'
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function path(d,color,stroke,w=3){let p=new Path2D(d);if(color){g.fillStyle=color;g.fill(p)}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}}
 function circle(x,y,r,color){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=color;g.fill()}
 function words(s,y,size,color=navy,font='bold',max=1030){g.textAlign='center';g.fillStyle=color;g.font=font+' '+size+'px Georgia, serif';g.fillText(s,0,y,max)}
 rect(-1600,0,3200,1170,blue)
 for(let x=-1600;x<1600;x+=80)rect(x,0,39,1170,'#ffffff15')
 for(let y of [0,1094]){
 rect(-1600,y,3200,76,navy)
 rect(-1600,y+8,3200,4,white);rect(-1600,y+64,3200,4,white)
 for(let x=-1600;x<1600;x+=64)path('M'+x+' '+(y+38)+'l32 -22 32 22 -32 22z',white)
 }
 path('M-1600 327Q-990 417 -475 258 Q0 120 475 258Q990 417 1600 327V810 Q960 882 480 797 Q0 719 -480 797 Q-960 882 -1600 810Z',white,navy,9)
 path('M-1600 350Q-990 440 -475 281 Q0 143 475 281Q990 440 1600 350M-1600 787 Q-960 859 -480 774 Q0 696 480 774 Q960 859 1600 787',null,blue,6)
 // Sunrise and engraved mountain ridges
 circle(0,229,122,white);circle(0,229,106,gold)
 for(let i=0;i<32;i++){g.rotate(0);let a=i*Math.PI/16;path('M'+Math.cos(a)*72+' '+(229+Math.sin(a)*72)+'L'+Math.cos(a)*104+' '+(229+Math.sin(a)*104),null,white,4)}
 path('M-550 320L-362 184 -290 221 -184 128 -43 253 79 175 163 219 275 148 470 298Q0 232 -550 320',navy)
 path('M-362 184l-97 86 98 -44 47 15zM-184 128l-105 108 76 -40 25 17 10 -36 84 54zM275 148l-101 89 96 -40 45 26 -18 -33 84 52zM79 175l-69 64 68 -28 44 14z',white)
 path('M-565 326Q0 204 565 326L550 361Q0 324 -550 361Z',white)
 words('Л У Г О В И Ц А',390,51)
 words('Молоко',567,239,navy,'bold',1070)
 words('С Г У Щ Ё Н Н О Е',649,73,navy,'bold',913)
 words('с сахаром',714,64,navy,'bold italic')
 for(let sign of [-1,1]){g.save();g.scale(sign,1);path('M210 697l240 8 -240 4z',navy);circle(475,728,8,navy);g.restore()}
 // Rolling fields, farm and trees
 path('M-1600 928Q-920 663 -140 955Q460 714 1600 922V1094H-1600',sky,navy,6)
 path('M-1600 966Q-840 730 0 1000Q850 707 1600 955V1094H-1600',white,navy,5)
 for(let s of [-1,1]){g.save();g.scale(s,1)
 for(let i=0;i<10;i++)path('M'+(60+i*50)+' 1089 Q'+(380+i*33)+' 907 940 866',null,blue,11)
 for(let [x,y,h] of [[443,910,131],[533,899,173],[615,886,114],[759,883,167],[389,932,79]]){
 g.save();g.translate(x,y);g.scale(h/100,h/100);path('M0 -100L-22 -62H-13L-31 -37H-19L-37 -10H-4V0H4V-10H37L19 -37H31L13 -62H22Z',navy);g.restore()}
 g.restore()}
 path('M-348 953V868L-287 812 -174 818 -133 878V947Z',white,navy,7)
 path('M-358 869L-290 802 -170 806 -117 879 -234 879 -290 823 -340 869Z M-313 949V886H-269V949M-212 898H-183V927H-212',navy)
 path('M-1600 935Q-825 868 -325 951Q0 1000 325 951Q825 868 1600 935V1094H-1600',navy)
 for(let i=0;i<3;i++)path('M-1600 '+(971+36*i)+'Q-825 '+(890+i*50)+' -380 '+(969+i*51)+'M1600 '+(971+36*i)+'Q825 '+(890+i*50)+' 380 '+(969+i*51),null,blue,8)
 words('✦   380 г   ✦',1056,69,white)
 // Information panels on either side of the vertical lap joint.
 for(const x of [-1110,1110]){
   g.save();g.translate(x,0)
   const left=x<0
   words(left?'Состав':'Луговица',485,83)
   rect(-213,514,426,5,blue)
   words(left?'Молоко и сахар':'Сгущённое молоко',588,55)
   words(left?'Масса нетто 380 г':'с сахаром',659,53)
   words(left?'Данные для примера':'Выставочный образец',745,42,navy,'italic')
   g.restore()
 }
 for(let x of [-1584,1578])rect(x,82,6,1007,'#113c5466')
 for(let x of [-1475,1475]){
   g.save();g.translate(x,584);g.rotate(-Math.PI/2)
   words('✦  Л У Г О В И Ц А  ✦',0,29)
   g.restore()
 }
 let pixels=g.getImageData(0,0,c.width,c.height),a=pixels.data
 for(let i=0;i<a.length;i+=4){let n=(Math.random()-.5)*27;for(let j=0;j<3;j++)a[i+j]+=n}
 g.putImageData(pixels,0,0);return c
}


