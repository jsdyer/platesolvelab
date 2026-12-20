import {receipt,jobId,compare,raHours,publicImageUrl,PROVIDER,nativeResult,field,sensorField,targets,contains,rad} from './model.mjs';
import {chart} from './plot.mjs';
const $=id=>document.getElementById(id);
const records=[],refs=[],buttons=['example','example2','example3'];
let config={},busy=false,gear=false;
const node=(tag,txt,cls='')=>{const el=document.createElement(tag);el.textContent=txt;el.className=cls;return el;};
function link(parent,txt,href){const el=node('a',txt);el.href=href;el.target='_blank';el.rel='noopener noreferrer';parent.append(el)}
function btn(parent,txt,fn){const el=node('button',txt,'subtle');el.onclick=fn;parent.append(el)}
function status(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error)}
function notice(msg){$('notice').textContent=msg}
function scroll(id){$(id).scrollIntoView({block:'start'})}
const key=r=>r.jobId+'/'+r.capturedAt;
const label=r=>refs.includes(r)?['Leo Triplet','Leo Triplet · wide','Sunflower Galaxy'][refs.indexOf(r)]:r.name;
const choice=r=>label(r)+' · '+r.jobId;
const size=f=>f?f.w.toFixed(3)+'° × '+f.h.toFixed(3)+'°':'Unknown size';
const angle=d=>d<1/60?(3600*d).toFixed(2)+'″':d<1?(60*d).toFixed(2)+'′':d.toFixed(3)+'°';
const positive=v=>(v>0?'+':'');
function selected(){return records[Number($('selected').value)]}
function second(){return $('compare').value===''?null:records[Number($('compare').value)]}
function populate(a,b){
 const first=$('selected'),other=$('compare');
 first.replaceChildren();other.replaceChildren(new Option('A only',''));
 records.forEach((r,i)=>{
   const text=choice(r)+(i>=refs.length?' · '+r.capturedAt.slice(0,16).replace('T',' '):'');
   first.append(new Option(text,i));if(a!==r)other.append(new Option(text,i));
 });
 first.value=String(records.indexOf(a));other.value=b&&b!==a?String(records.indexOf(b)):'';
 render();
}
function mode(isGear){gear=isGear;render()}
function choose(a,b){
 gear=false;populate(a,b);notice('');
}
function measurement(label,value){
 const el=node('div','','measure');el.append(node('span',label),node('strong',value));$('comparison').append(el);
}
function camera(){
 const dimensions=$('sensor').value==='custom'?[Number($('width').value),Number($('height').value)]:$('sensor').value.split(',').map(Number);
 return {dimensions,plan:sensorField(...dimensions,Number($('focal').value),Number($('pitch').value),Number($('rotation').value))};
}
function render(){
 const a=selected(),b=second();if(!a)return;
 const c=a.calibration,fa=field(c);
 let plan=null;
 buttons.forEach((id,i)=>$(id).setAttribute('aria-pressed',a===refs[i]));
 $('tab-compare').setAttribute('aria-pressed',!gear);$('tab-gear').setAttribute('aria-pressed',gear);
 $('compare-setup').hidden=gear;$('gear-setup').hidden=!gear;
 $('first').textContent=gear?'Centre on field A':'Field A';
 $('swap').hidden=!b;$('custom').hidden=$('sensor').value!=='custom';
 $('match').hidden=!fa;$('ang').textContent=$('rotation').value+'°';
 $('comparison').replaceChildren();$('interpret').textContent='';
 if(!gear&&b){
  const D=compare(a,b),cb=b.calibration,fb=field(cb);
  measurement('Centre separation',angle(D.separation));
  measurement('Pixel scale B',cb.pixscale.toFixed(3)+'″/px');
  measurement('Scale change',positive(D.scaleChange)+D.scaleChange.toFixed(1)+'%');
  measurement('Orientation Δ',positive(D.rotation)+D.rotation.toFixed(2)+'°');
  let lines=[];
  if(fa&&fb){
   const area=fb.w*fb.h/(fa.w*fa.h);
   lines.push('B covers about '+(area>=1?area.toFixed(2)+'× the sky area of A.':(area*100).toFixed(1)+'% of A’s sky area.'));
  }
  if(c.parity!==cb.parity)lines.push('Opposite parity. The fields have different handedness, so the angle alone cannot describe a camera rotation.');
  else if(D.separation>5)lines.push('These point at different parts of the sky. Compare their scale, not the stars.');
  else lines.push('Angles are the provider’s reported orientations. Use the WCS for precise registration.');
  $('interpret').textContent=lines.join(' ');
 }else if(!gear){$('interpret').textContent='Select another field to compare the pointing, orientation and angular size of one pixel.'}
 if(gear){
  const msg=$('gearinfo');msg.classList.remove('error');
  try{
   plan=camera().plan;const gs=targets(c),inside=gs.filter(p=>contains(p,plan));
   msg.textContent=size(plan)+' · '+plan.pixscale.toFixed(3)+'″/px. '+(gs.length?inside.length+' of '+gs.length+' reference centres fit. '+(inside.length<gs.length?'Outside the frame — '+gs.filter(p=>!inside.includes(p)).map(p=>p.label).join(', ')+'.':'Allow room around the edges.'):'No reference centres in this field. Compare the angular dimensions.');
  }catch(e){msg.classList.add('error');msg.textContent=e.message;}
 }
 $('maptitle').textContent=gear?'Camera framing':'Angular size';
 $('sheet').textContent='Field A · '+choice(a)+(gear&&plan?'   /   Sensor '+camera().dimensions.join(' × ')+' mm · '+$('focal').value+' mm focal length · '+$('pitch').value+' µm pixels · '+plan.angle+'°':!gear&&b?'    /    B · '+choice(b):'');
 $('leg-a').textContent='A  '+size(fa);
 $('leg-b').hidden=gear?!plan:!b;
 $('leg-b').textContent=gear?'Camera  '+size(plan):b?'B  '+size(field(b.calibration)):'';
 $('map-note').textContent=chart($('map'),{a,b,plan,gear,grid:$('grid').checked,names:$('names').checked});
 $('metrics').replaceChildren();
 for(const [name,value] of [['A · Right ascension',raHours(c.ra)],['Declination',positive(c.dec)+c.dec.toFixed(5)+'°'],['Pixel scale',c.pixscale.toFixed(3)+'″/px'],['Orientation',c.orientation.toFixed(2)+'°'],['Parity',c.parity>0?'+1':c.parity===-1?'−1':'Unknown']]){
  const dl=node('dl','');dl.append(node('dt',name),node('dd',value));$('metrics').append(dl);
 }
 $('objects').replaceChildren(node('span','Labels in A'));
 for(const obj of a.objects)$('objects').append(node('span',obj,'tag'));
 if(!a.objects.length)$('objects').append(node('span','No object labels in this result.'));
 const idx=refs.indexOf(a);
 const activities=[
 ['Five names for three galaxies. Which ones match?', 'M65 is NGC 3623 and M66 is NGC 3627. The third galaxy is NGC 3628. Now choose My camera and try the APS-C sensor at 1,250 mm, then 2,500 mm. Which galaxy centres move outside the frame?'],
 ['Two Leo fields. Why did the wider one find extra names?', 'Both list the three galaxies of the Leo Triplet. The wider result adds two labels for a star. Each extra name need not represent another object. Compare the centres and notice how little the pointing changed.'],
 ['Which galaxy has three names?', 'M63, NGC 5055 and the Sunflower Galaxy refer to one object. Compare this result with the first Leo field. Which image samples a smaller angle per pixel?'],
 ['What can I learn from a solved field?', 'The centre gives the telescope pointing. Angular width and height describe the field. Open My camera to see which optics could give a similar width. If the size is missing, import the calibration response alongside the info result.']
 ][idx<0?3:idx];
 if($('question').textContent!==activities[0])$('activity').open=false;
 $('question').textContent=activities[0];$('activitytext').replaceChildren(node('p',activities[1]));
 if(idx===0)link($('activitytext'),'Check the names at the University of Alabama ↗','https://pages.astronomy.ua.edu/gifimages/m65.html');
}
function session(){
 document.querySelectorAll('.chunk').forEach(b=>b.remove());
 $('list').replaceChildren();
 records.forEach((r,i)=>{
  const e=node('article','','entry'),head=node('div','','row'),controls=node('div','','actions'),c=r.calibration;
  head.append(node('strong',choice(r)),controls);
  btn(controls,'Use as A',()=>{choose(r,r===second()?selected():second());scroll('main')});
  btn(controls,'Use as B',()=>{choose(r===selected()?second()||records.find(x=>x!==r):selected(),r);scroll('main')});
  if(i>=refs.length)btn(controls,'Remove',()=>{
   const a=selected(),b=second();records.splice(i,1);session();populate(a===r?(b===refs[0]?refs[1]:refs[0]):a,b===r?null:b);
  });
  e.append(head,node('p',size(field(c))+' · '+c.pixscale.toFixed(3)+'″/px · Centre '+c.ra.toFixed(5)+'°, '+positive(c.dec)+c.dec.toFixed(5)+'° · Radius '+c.radius.toFixed(3)+'° · '+r.capturedAt.slice(0,16).replace('T',' ')+' UTC'));
  if(r.note)e.append(node('small',r.note));
  const links=node('div','','links');
  for(const [t,path] of [['Info','api/jobs/'+r.jobId+'/info/'],['Calibration','api/jobs/'+r.jobId+'/calibration/'],['Annotated image','annotated_display/'+r.jobId],['WCS','wcs_file/'+r.jobId],['Calibrated FITS','new_fits_file/'+r.jobId]])link(links,t+' ↗',PROVIDER+'/'+path);
  e.append(links);$('list').append(e);
 });
 $('clear').hidden=records.length===refs.length;
}
function ingest(items){
 if(!items.length)throw Error('Choose a file containing at least one result.');
 const byKey=new Map(records.map(r=>[key(r),r])),added=[];
 for(const r of items)if(!byKey.has(key(r))){byKey.set(key(r),r);added.push(r)}
 if(byKey.size>300)throw Error('Keep at most 300 receipts in this tab.');
 const a=byKey.get(key(items[0])),b=items.map(r=>byKey.get(key(r))).find(r=>r!==a);
 records.push(...added);session();choose(a,b||null);
 const nam=label(a);const msg=added.length?'Imported '+added.length+' new result'+(added.length===1?'':'s')+' locally. Save receipts JSON to keep a copy.':'Already in this tab. Opened the saved result.';
 status(msg);notice('Opened '+nam+'. '+msg);scroll('main');
}
function add(raw){ingest([receipt(raw)])}
async function json(url,options={}){
 if(window.PREVIEW_DATA&&Object.hasOwn(window.PREVIEW_DATA,url))return window.PREVIEW_DATA[url];
 const res=await fetch(url,{...options,signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error('No result returned. HTTP '+res.status+'.');
 return parseJSON(await res.text());
}
function parseJSON(text){
 if(text.length>2_000_000)throw Error('Choose a JSON result under 2 MB.');
 try{return JSON.parse(text)}catch{throw Error('The input is not valid JSON. Check that you copied the whole response.')}
}
async function action(fn){
 if(busy)return;busy=true;
 try{await fn()}catch(e){status(e.message||'Could not read the result.',true);$('status').focus()}finally{busy=false}
}
async function files(input,raw){
 const list=Array.from(input);
 if(!list.length)return;
 if(list.length>(raw?2:100))throw Error(raw?'Choose up to two responses from a single job.':'Choose up to 100 receipt files at once.');
 if(list.some(f=>f.size>2000000)||list.reduce((s,f)=>s+f.size,0)>10000000)throw Error('Use JSON files under 2 MB each and 10 MB in total.');
 const texts=await Promise.all(list.map(f=>f.text()));
 if(raw){
  texts.forEach(parseJSON);$('raw').value=texts[0];$('raw2').value=texts[1]||'';$('companion').open=!!texts[1];
  status('Loaded the JSON locally. Check the job ID before importing.');return;
 }
 const batch=[];
 for(const text of texts){
  const data=parseJSON(text),arr=Array.isArray(data)?data:[data];
  if(arr.length>100)throw Error('This file has over 100 receipts. Split it into smaller files.');
  if(batch.length+arr.length>300)throw Error('Import at most 300 receipts in one batch.');
  for(const raw of arr)batch.push(receipt(raw));
 }
 ingest(batch)
}
for(const id of ['import','native-files'])$(id).onchange=()=>action(async()=>{
 const selection=Array.from($(id).files);$(id).value='';await files(selection,id!=='import')
});
$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();action(()=>files(e.dataTransfer.files,false))};
function links(){
 const id=jobId($('job').value);
 $('requested-job').textContent='Astrometry.net job '+id;$('info-url').href=PROVIDER+'/api/jobs/'+id+'/info/';$('cal-url').href=PROVIDER+'/api/jobs/'+id+'/calibration/';$('job-help').hidden=false;return id;
}
$('job').oninput=()=>{$('job-help').hidden=true};
$('inspect-form').onsubmit=e=>{e.preventDefault();action(async()=>{
 const id=links();status('Use one or both links for job '+id+'. Copy the JSON responses into the matching boxes here.');
 if(config.adapterUrl)add(await json(adapter('/api/job/'+id),{credentials:'include'}));
})};
$('sample').onclick=()=>{
 if(($('raw').value||$('raw2').value)&&!confirm('Replace your current input with the M63 example?'))return;
 const r=refs[2],{width_arcsec,height_arcsec,...calibration}=r.calibration;
 $('job').value=r.jobId;links();
 $('raw').value=JSON.stringify({status:'success',objects_in_field:r.objects,original_filename:r.name,calibration},null,2);
 $('raw2').value=JSON.stringify(r.calibration,null,2);$('companion').open=true;
 status('Sample responses reconstructed from the public M63 result. Select Import Astrometry result to load them.');
};
$('native').onclick=()=>action(()=>{
 const id=links(),inputs=[$('raw').value.trim(),$('raw2').value.trim()].filter(Boolean).map(parseJSON);
 ingest([nativeResult(id,inputs)]);
 $('raw').value='';$('raw2').value='';$('job').value='';$('job-help').hidden=true;$('companion').open=false;
});
function save(group,n){
 const u=URL.createObjectURL(new Blob([JSON.stringify(group,null,2)+'\n'],{type:'application/json'}));
 const a=node('a','');a.href=u;a.download='plate-solve-receipts-'+new Date().toISOString().slice(0,10)+(n?'-'+n:'')+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(u),1200);
}
$('save').onclick=()=>{
 const parts=[];let current=[],bytes=0;
 for(const r of records){
  const n=new Blob([JSON.stringify(r,null,2)]).size+1500;
  if(current.length>=100||bytes+n>1900000){parts.push(current);current=[];bytes=0}
  current.push(r);bytes+=n;
 }parts.push(current);
 if(parts.length===1)save(parts[0],0);
 else{const where=$('save').parentElement;where.querySelectorAll('.chunk').forEach(e=>e.remove());parts.forEach((part,i)=>{btn(where,'Part '+(i+1),()=>save(part,i+1));where.lastChild.classList.add('chunk')})}
 status(parts.length===1?'Saved the local session as JSON.':'Choose each part to download a complete backup.');
};
$('clear').onclick=()=>{
 if(!confirm('Remove imported results from this tab? Save a copy first if you want to keep them.'))return;
 records.splice(refs.length);session();choose(refs[0],refs[1]);status('Imported results cleared.')
};
$('print').onclick=()=>window.print();
$('import-jump').onclick=()=>{scroll('importer');$('job').focus({preventScroll:true})};
$('swap').onclick=()=>choose(second(),selected());
$('selected').onchange=()=>{const a=selected();populate(a,second()===a?null:second())};
$('compare').onchange=render;
$('tab-compare').onclick=()=>mode(false);$('tab-gear').onclick=()=>mode(true);
for(const id of ['grid','names','sensor','width','height','focal','pitch','rotation'])$(id).oninput=render;
$('default').onclick=()=>{
 for(const [id,v] of Object.entries({sensor:'23.5,15.6',width:23.5,height:15.6,focal:1250,pitch:3.76,rotation:0}))$(id).value=v;
 render();
};
$('match').onclick=()=>{
 try{
  const span=field(selected().calibration).w;
  const f=camera().dimensions[0]/(2*Math.tan(span*rad/2));
  if(f<10||f>20000)throw Error('Matching this width requires a focal length outside the supported range.');
  $('focal').value=+f.toFixed(3);render();
 }catch(e){$('gearinfo').textContent=e.message}
};
window.addEventListener('resize',render);
function adapter(path){return `${config.adapterUrl.replace(/\/$/,'')}${path}`;}
async function poll(subid){$('submission').value=subid;const limit=Math.min(18,Math.max(1,Number(config.maxPolls)||12));for(let n=0;n<limit;n++){status(`Submission ${subid} · checking for a solved job (${n+1}/${limit})…`);const data=await json(adapter(`/api/submission/${subid}`),{credentials:'include'});if(data.receipt){add(data.receipt);status(`Submission ${subid} solved. Save the receipt before closing this tab.`);return;}if(data.failed)throw Error(`Submission ${subid} finished without a solved field. Try better scale bounds or a clearer image.`);if(n+1<limit)await new Promise(resolve=>setTimeout(resolve,Math.max(3000,Math.min(15000,config.pollIntervalMs||10000))));}status(`Submission ${subid} is still processing. Keep this ID and use Resume submission later; no second image is submitted.`);}
$('solve-form').addEventListener('submit',e=>{e.preventDefault();action(async()=>{if(!config.adapterUrl)throw Error('No owner upload adapter is configured.');const file=$('photo').files[0],url=$('image-url').value.trim();if(Boolean(file)===Boolean(url))throw Error('Choose one image file or one public URL.');if(!$('rights').checked)throw Error('Confirm your permission to submit this image.');const form=new FormData();if(file){if(file.size>Math.min(config.maxFileBytes||10485760,10485760))throw Error('Maximum image size is 10 MB.');if(!/\.(jpe?g|png|fits?|fts)$/i.test(file.name))throw Error('Use JPEG, PNG or FITS.');form.append('file',file);}else form.append('url',publicImageUrl(url));const lower=$('scale-low').value,upper=$('scale-high').value;if(lower||upper){if(!(Number(lower)>0&&Number(upper)>Number(lower)&&Number(upper)<=180))throw Error('Set both scale bounds between 0 and 180°, with maximum greater than minimum.');form.append('scale_lower',lower);form.append('scale_upper',upper);}form.append('consent','yes');status('Sending the image to your owner adapter and Astrometry.net…');const data=await json(adapter('/api/solve'),{method:'POST',credentials:'include',body:form});if(!/^\d+$/.test(String(data.subid)))throw Error('Provider did not return a submission ID.');await poll(String(data.subid));});});
$('resume-form').addEventListener('submit',e=>{e.preventDefault();action(()=>poll(jobId($('submission').value)));});
async function start(){
 config=await json('./config.json');
 const inputs=await Promise.all([config.example||'./data/example.json','./data/wide.json','./data/sunflower.json'].map(path=>json(path)));
 refs.push(...inputs.map(receipt));records.push(...refs);
 buttons.forEach((id,i)=>$(id).onclick=()=>choose(refs[i],i===2?null:refs[i===0?1:0]));
 session();choose(refs[0],refs[1]);
 for(const [id,href] of [['owner-portal',config.ownerPortalUrl],['workflow',config.ownerWorkflow]]){
  if(!href){$(id).hidden=true;continue}
  const u=new URL(href);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error('Invalid owner link.');$(id).href=u.href;
 }
 if(config.adapterUrl){
  const u=new URL(config.adapterUrl);
  if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error('Invalid adapter link.');
  $('adapter-login').href=adapter('/');$('adapter-panel').hidden=false;
 }
}
start().catch(e=>notice('Could not load the reference data. '+e.message));
