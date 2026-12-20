export const PROVIDER='https://nova.astrometry.net';
export function jobId(value){const text=String(value).trim(); if(/^\d{1,12}$/.test(text)&&Number(text)>0)return String(Number(text));let u;try{u=new URL(text);}catch{}if(u?.origin===PROVIDER){const m=u.pathname.match(/^\/(?:api\/jobs|job)\/(\d{1,12})(?:\/(?:info|calibration))?\/?$/)||u.pathname.match(/^\/(?:wcs_file|new_fits_file|annotated_display|annotated_full)\/(\d{1,12})\/?$/);if(m&&Number(m[1])>0)return String(Number(m[1]));}throw Error('Enter a positive Astrometry job ID or a nova.astrometry.net API job / result URL. Submission and image IDs are different.');}
function finite(v,name,min=-Infinity,max=Infinity){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error(`Invalid ${name} in calibration.`);return v;}
export function receipt(raw){if(!raw||raw.schema!=='coolcode.platesolve.v1')throw Error('This is not a Plate Solve Lab receipt. Choose Astrometry.net JSON for a native response.');let id=jobId(raw.jobId),c=raw.calibration;if(!c||!raw.capturedAt||!Number.isFinite(Date.parse(raw.capturedAt)))throw Error('Receipt is missing a dated calibration.');const out={schema:raw.schema,jobId:id,capturedAt:new Date(raw.capturedAt).toISOString(),name:String(raw.name||`Job ${id}`).slice(0,200),calibration:{ra:finite(c.ra,'right ascension',0,360),dec:finite(c.dec,'declination',-90,90),orientation:finite(c.orientation,'orientation',-360,360),pixscale:finite(c.pixscale,'pixel scale',Number.MIN_VALUE,36000),radius:finite(c.radius,'field radius',0,180),parity:finite(c.parity,'parity',-1,1)},objects:Array.isArray(raw.objects)?raw.objects.filter(x=>typeof x==='string').slice(0,200).map(x=>x.slice(0,200)):[]};for(const k of ['width_arcsec','height_arcsec'])if(c[k]!=null)out.calibration[k]=finite(c[k],k,0,1296000);if(typeof raw.note==='string')out.note=raw.note.slice(0,1000);return out;}
export function fromProvider(id,info,cal=info?.calibration){if(info?.status!=='success')throw Error('This job has not solved successfully. Check its submission status at Astrometry.net.');return receipt({schema:'coolcode.platesolve.v1',jobId:jobId(id),capturedAt:new Date().toISOString(),name:info.original_filename,calibration:cal,objects:info.objects_in_field});}
export function compare(a,b){const r=Math.PI/180,A=a.calibration,B=b.calibration;const dra=(B.ra-A.ra)*r,ddec=(B.dec-A.dec)*r;const h=Math.sin(ddec/2)**2+Math.cos(A.dec*r)*Math.cos(B.dec*r)*Math.sin(dra/2)**2;return {separation:2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))/r,rotation:(((B.orientation-A.orientation+180)%360+360)%360)-180,scaleChange:(B.pixscale/A.pixscale-1)*100};}
export function raHours(degrees){const total=Math.round(degrees/15*3600)%86400;return `${String(Math.floor(total/3600)).padStart(2,'0')}h ${String(Math.floor(total/60)%60).padStart(2,'0')}m ${String(total%60).padStart(2,'0')}s`;}
export function publicImageUrl(value){let u;try{u=new URL(value);}catch{throw Error('Use a public HTTPS image URL.');}const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||h==='localhost'||!h.includes('.')||/^[\d.:\[\]]+$/.test(h)||/\.(local|internal|localhost|test|invalid)$/.test(h))throw Error('Use a public HTTPS hostname without credentials, port or fragment.');return u.href;}

export function nativeResult(id,inputs){
 const job=jobId(id);
 if(inputs.length<1||inputs.length>2)throw Error('Choose one result, or the info and calibration responses for one job.');
 let info,cal;
 for(const obj of inputs){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||obj.schema)throw Error('Use an Astrometry.net response here. Saved receipts go in Import receipt JSON.');
  if(obj.jobid!=null||obj.job_id!=null||obj.jobId!=null){
   if(jobId(obj.jobid??obj.job_id??obj.jobId)!==job)throw Error('The response has a different job ID.');
  }
  if(obj.status!=null && obj.status!=='success')throw Error('The job has no successful result yet.');
  if(obj.calibration&&obj.status==='success'){
   if(info)throw Error('Use one info response and one calibration.');
   info=obj;
  }else if(obj.ra!=null&&obj.dec!=null){
   if(cal)throw Error('Only one calibration file is needed.');
   cal=obj;
  }else throw Error('Expected a successful job info or calibration response. A submission number alone has no solve data.');
 }
 if(info&&cal){
  for(const k of ['ra','dec','pixscale','orientation','parity','radius','width_arcsec','height_arcsec']){
   const a=info.calibration[k],b=cal[k];
   if(a!=null&&b!=null&&(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>1e-6))throw Error('The two calibrations disagree. Check that both responses belong to the same job.');
  }
 }
 const c={...info?.calibration,...cal};
 const out=fromProvider(job,info||{status:'success'},c);
 out.note='Imported locally from '+(info&&cal?'job info and calibration':info?'job info':'a calibration response')+'. The job ID was supplied by the user. The timestamp records import time.';
 return out;
}
export const rad=Math.PI/180;
export function sensorField(width,height,focal,pitch,angle=0){
 for(const [v,label,lo,hi] of [[width,'sensor width',.1,100],[height,'sensor height',.1,100],[focal,'focal length',10,20000],[pitch,'pixel size',.1,100],[angle,'frame angle',-90,90]]){
  if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Use a '+label+' between '+lo+' and '+hi+'.');
 }
 return {w:2*Math.atan(width/(2*focal))/rad,h:2*Math.atan(height/(2*focal))/rad,pixscale:206264.80624709636*pitch/1000/focal,angle};
}
export function field(c){
 return c.width_arcsec>0&&c.height_arcsec>0?{w:c.width_arcsec/3600,h:c.height_arcsec/3600,angle:0}:null;
}
// Gnomonic coordinates in tangent-plane degrees. Positive x is west, y is north.
export function offset(o,t){
 const da=(t.ra-o.ra)*rad, d=t.dec*rad, d0=o.dec*rad;
 const q=Math.sin(d0)*Math.sin(d)+Math.cos(d0)*Math.cos(d)*Math.cos(da);
 if(q<=0)return null;
 return {x:-Math.cos(d)*Math.sin(da)/q/rad,y:(Math.cos(d0)*Math.sin(d)-Math.sin(d0)*Math.cos(d)*Math.cos(da))/q/rad};
}
export const extent=angle=>Math.tan(angle*rad/2)/rad;
export function contains(p,f){
 const a=f.angle*rad;
 return Math.abs(p.x*Math.cos(a)+p.y*Math.sin(a))<=extent(f.w)+1e-11 &&
 Math.abs(p.y*Math.cos(a)-p.x*Math.sin(a))<=extent(f.h)+1e-11;
}
export const references=[
 {ra:169.725,dec:13+5/60,label:'M65',other:'NGC 3623',tilt:102,ratio:.37},
 {ra:170.05,dec:12+59/60,label:'M66',other:'NGC 3627',tilt:64,ratio:.55},
 {ra:170.075,dec:13+35/60,label:'NGC 3628',other:'',tilt:-12,ratio:.22},
 {ra:(13+15/60+49/3600)*15,dec:42+1/60+59/3600,label:'M63',other:'NGC 5055',tilt:19,ratio:.61}
];
export function targets(c){return references.map(g=>({...g,...offset(c,g)})).filter(g=>Math.hypot(g.x,g.y)<1.8);}
