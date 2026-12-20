import {field,extent,rad,targets,offset,compare} from './model.mjs';
const gold='#ffce7d',mint='#79ebda';
const fmt=v=>v.toFixed(2);
const seg=(x,y,X,Y,c,w=1,d='')=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'" stroke="'+c+'" stroke-width="'+w+'" '+d+'/>';
function title(x,y,s,c='#d1e4e7',size=15,anchor='start'){
 return '<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+'" text-anchor="'+anchor+'" stroke="#0b1e28" stroke-width="4" paint-order="stroke">'+s+'</text>';
}
function base(){
 let seed=5702;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 let stars='';
 for(let i=0;i<462;i++)stars+='<circle cx="'+fmt(760*rnd())+'" cy="'+fmt(450*rnd())+'" r="'+fmt(.23+Math.pow(rnd(),4)*1.1)+'" fill="#c3e3eb" opacity="'+fmt(.15+.55*rnd())+'"/>';
 return '<defs><radialGradient id="halo"><stop stop-color="#fff5d0"/><stop offset=".15" stop-color="#ffda96" stop-opacity=".92"/><stop offset=".5" stop-color="#bbc9d5" stop-opacity=".64"/><stop offset="1" stop-color="#7894ac" stop-opacity="0"/></radialGradient></defs>'+stars;
}
const backdrop=base();
function glyph(g,x,y,size){
 const r=size*g.ratio;
 return '<g transform="translate('+x+','+y+') rotate('+g.tilt+')"><ellipse rx="'+size+'" ry="'+r+'" fill="url(#halo)"/><ellipse rx="'+size*.69+'" ry="'+r*.65+'" fill="none" stroke="#f6e0c4" opacity=".35"/><circle r="2.2" fill="#fff9dd"/></g>';
}
function frame(f,x,y,s,col,letter,caption){
 let a=extent(f.w)*s,b=extent(f.h)*s,rot=f.angle||0;
 let r='<g transform="translate('+x+' '+y+') rotate('+(-rot)+')">';
 r+='<rect x="'+(-a)+'" y="'+(-b)+'" width="'+(2*a)+'" height="'+(2*b)+'" stroke="'+col+'" stroke-width="2" fill="'+col+'" fill-opacity=".035" '+(letter==='B'?'stroke-dasharray="9 5"':'')+'/>';
 const t=Math.min(14,a/3,b/3);
 for(const j of [-1,1])for(const k of [-1,1])r+=seg(j*a,k*b,j*(a-t),k*b,col,3)+seg(j*a,k*b,j*a,k*(b-t),col,3);
 if(a>19&&b>13)r+=title(-a+10,-b+23,letter,col,19);
 r+='</g>';
 return r;
}
function bounds(f){
 const a=Math.abs(Math.cos(f.angle*rad)),b=Math.abs(Math.sin(f.angle*rad));
 return [extent(f.w)*a+extent(f.h)*b,extent(f.w)*b+extent(f.h)*a];
}
export function chart(svg,{a,b,plan,gear,grid,names}){
 let c=a.calibration,fa=field(c),fb=gear?plan:b&&field(b.calibration);
 let shift={x:0,y:0},msg='',same=true;
 if(fb&&!gear){
  const d=compare(a,b).separation;
  if(d<=Math.min(5,Math.max(fa?.w||0,fb.w)*1.1))shift=offset(c,b.calibration);
  else{same=false;msg='Different sky regions. Centres aligned for size comparison only. '}
 }
 const drawA=fa&&Math.max(fa.w,fa.h)<150,drawB=fb&&Math.max(fb.w,fb.h)<150;
 const [ax,ay]=drawA?bounds(fa):[0,0],[bx,by]=drawB?bounds(fb):[0,0];
 const ex=Math.max(ax,bx+Math.abs(shift.x)),ey=Math.max(ay,by+Math.abs(shift.y));
 let drawing=backdrop;
 if(!drawA&&!drawB){
   svg.innerHTML='<title id="maplabel">No drawable field dimensions</title>'+drawing+title(380,220,'Field dimensions unavailable','#d1e4e7',24,'middle')+title(380,252,'Import the calibration with width and height.','#d1e4e7',18,'middle');
   return 'The lab needs both dimensions, each below 150°. A field radius alone cannot tell us the shape.';
 }
 const s=Math.min(311/Math.max(ex,1e-9),184/Math.max(ey,1e-9));
 const tick=130/s,unit=10**Math.floor(Math.log10(tick)),interval=[1,2,5,10].map(k=>unit*k).filter(t=>t<=tick).at(-1)||unit;
 const step=interval*s;
 if(grid){
 for(let x=380%step;x<760;x+=step)drawing+=seg(x,0,x,450,'#b6e3ea22',1);
 for(let y=225%step;y<450;y+=step)drawing+=seg(0,y,760,y,'#b6e3ea22',1);
 }
 drawing+=seg(43,73,43,31,'#acc9ce',1.8)+seg(43,73,9,73,'#acc9ce',1.8)+title(43,23,'N','#bfdae1',17,'middle')+title(10,95,'E','#bfdae1',17,'middle');
 if(drawB)drawing+=frame(fb,380+shift.x*s,225-shift.y*s,s,mint,'B');
 if(drawA)drawing+=frame(fa,380,225,s,gold,'A');
 drawing+=seg(368,225,392,225,gold,1.8)+seg(380,213,380,237,gold,1.8);
 if(drawB&&same&&!gear&&Math.hypot(shift.x*s,shift.y*s)>2)drawing+='<circle cx="'+(380+shift.x*s)+'" cy="'+(225-shift.y*s)+'" r="5" stroke="'+mint+'" stroke-width="1.8" fill="none"/>';
 const plotted=[];
 if(same)for(const g of targets(c)){
  const x=380+g.x*s,y=225-g.y*s;
  if(x<15||x>745||y<18||y>425)continue;
  const size=Math.min(36,Math.max(9,s*.082));
  drawing+=glyph(g,x,y,size);
  const labelX=x>390?x+16:x-16;
  if(names&&s>80)drawing+=title(labelX,y+(g.label==='M66'?21:g.label==='NGC 3628'&&y<103?23:-10),g.label,'#f4f8f8',svg.clientWidth<510?26:19,x>390?'start':'end');
  plotted.push(g.label);
 }
 const bar=2*Math.atan(step*rad/2/s)/rad;
 const distance=bar>=.99?+bar.toPrecision(2)+'°':bar*60>=.99?+(bar*60).toPrecision(2)+'′':+(bar*3600).toPrecision(2)+'″';
 drawing+=seg(18,428,18+step,428,'#adcad1',2)+seg(18,423,18,433,'#adcad1',2)+seg(18+step,423,18+step,433,'#adcad1',2)+title(26+step,434,distance,'#bcd4da',17);
 svg.innerHTML='<title id="maplabel">Angular field comparison</title><desc id="mapdesc">North is up and east is left. '+msg+' Gold marks the first field. The second is dashed green when available. Reference centres shown: '+plotted.join(', ')+'.</desc>'+drawing;
 if(!drawA)msg+='A has no drawable dimensions. ';
 if(!drawB&&(!gear&&b))msg+='B has no drawable dimensions. ';
 return msg+(gear?'Camera centred on A. ':'Aligned north-up for scale. ')+(plotted.length?'Galaxy symbols mark approximate centres. ':'')+'Illustrative star background.';
}
