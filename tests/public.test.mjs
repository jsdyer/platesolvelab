import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {receipt,nativeResult,compare,field,sensorField,targets,contains,offset,jobId} from '../web/model.mjs';
const [a,b,m]=['example','wide','sunflower'].map(n=>receipt(JSON.parse(readFileSync(new URL('../web/data/'+n+'.json',import.meta.url)))));
const {width_arcsec,height_arcsec,...calibration}=m.calibration;
const info={status:'success',original_filename:m.name,objects_in_field:m.objects,calibration};
test('native info alone keeps labels without inventing a field size',()=>{
 const r=nativeResult(m.jobId,[info]);assert.deepEqual(r.objects,m.objects);assert.equal(field(r.calibration),null);
});
test('native calibration alone and matching pairs import in either order',()=>{
 const cal=m.calibration;
 assert.deepEqual(nativeResult(m.jobId,[cal]).objects,[]);
 for(const inputs of [[info,cal],[cal,info]]){
  const r=nativeResult(m.jobId,inputs);
  assert.deepEqual(r.calibration,m.calibration);assert.deepEqual(r.objects,m.objects);
 }
 assert.equal(jobId('https://nova.astrometry.net/annotated_full/10349196'),'10349196')
});
test('failed jobs, different fields, duplicate inputs, missing data and mixed IDs are rejected',()=>{
 for(const x of [[info,b.calibration],[info,info],[{...info,status:'failure'}],[{...info,jobid:a.jobId}],[{}],[],[m],[null],[{...calibration,ra:Infinity}]])assert.throws(()=>nativeResult(m.jobId,x));
});
test('two independent solves have nearly the same centre but opposite parity',()=>{
 const c=compare(a,b);assert.ok(Math.abs(c.separation*60-2.103)<.001);
 assert.ok(Math.abs(c.rotation-40.848)<.001);assert.notEqual(a.calibration.parity,b.calibration.parity);
});
test('signed delta correctly wraps even across two full turns',()=>{
 assert.equal(compare({calibration:{...a.calibration,orientation:350}},{calibration:{...a.calibration,orientation:-350}}).rotation,20);
});
test('gnomonic chart positions and camera containment',()=>{
 const center={ra:0,dec:0};assert.ok(offset(center,{ra:359.99,dec:0}).x>0);assert.equal(offset(center,{ra:180,dec:0}),null);
 const gs=targets(a.calibration);assert.equal(gs.length,3);
 const small=sensorField(23.5,15.6,1250,3.76);
 assert.deepEqual(gs.filter(g=>contains(g,small)).map(g=>g.label),['M65','M66']);
 const rotated=sensorField(23.5,15.6,1250,3.76,90);
 assert.equal(gs.filter(g=>contains(g,rotated)).length,3);
 assert.throws(()=>sensorField(0,24,1350,4));
 assert.equal(targets(m.calibration).length,1);
});
