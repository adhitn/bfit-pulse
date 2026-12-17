import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RESEARCHED_HOURS,RESEARCHED_WOODEN_HOURS,parseFacilityHours,bfitAvailability,dayHours,attendanceDisplayMode,shiftDate} from '../lib/bfit-hours.ts';
import {normalizeUclaCounts,applyAreaClosures} from '../lib/ucla-counts.ts';
import {facilityKey,facilityWidget} from '../lib/facilities.ts';
const fixtures=Object.fromEntries(['bfit','wooden'].map(f=>[f,readFileSync(new URL(`./fixtures/${f}-winter-break-2026.html`,import.meta.url),'utf8')]));
const at=(date,time)=>Date.parse(`${date}T${time}-08:00`);
const state=(s,date,time='12:00:00')=>bfitAvailability(s,at(date,time));
const row=(facility,id,count=10)=>({FacilityId:facility,LocationId:id,LocationName:'Area',LastCount:count,TotalCapacity:50,IsClosed:false,LastUpdatedDateAndTime:'2026-12-13T12:00:00'});

test('both real UCLA hours sections parse into bounded independent schedules',()=>{
 for(const f of ['bfit','wooden']){const s=parseFacilityHours(fixtures[f],f,123);assert.equal(s.checkedAt,123);assert.equal(s.validFrom,'2026-12-07');assert.equal(s.regularValidThrough,'2026-12-13');assert.equal(Object.keys(s.weekly).length,7);}
 assert.equal(state(parseFacilityHours(fixtures.bfit,'bfit'),'2026-12-13').status,'closed');
 assert.equal(state(parseFacilityHours(fixtures.wooden,'wooden'),'2026-12-13').status,'open');
});
test('BFit finals opening is inclusive, early closing is exclusive, weekend closed',()=>{
 for(const [date,close] of [['2026-12-07','23:00:00'],['2026-12-09','23:00:00'],['2026-12-10','20:00:00'],['2026-12-11','15:00:00']]){
  assert.equal(state(RESEARCHED_HOURS,date,'05:59:59').status,'closed');assert.equal(state(RESEARCHED_HOURS,date,'06:00:00').status,'open');
  assert.equal(bfitAvailability(RESEARCHED_HOURS,at(date,close)-1).status,'open');assert.equal(state(RESEARCHED_HOURS,date,close).status,'closed');
 }
 for(const date of ['2026-12-12','2026-12-13'])assert.equal(state(RESEARCHED_HOURS,date).status,'closed');
});
test('BFit winter closure covers every date across New Year and hides old open flags',()=>{
 for(let date='2026-12-14';date<='2027-01-03';date=shiftDate(date,1))for(const time of ['00:00:00','12:00:00','23:59:59']){
  const a=state(RESEARCHED_HOURS,date,time);assert.equal(a.status,'closed');assert.equal(a.reason,'Winter break closure');assert.equal(attendanceDisplayMode(a,{oldestUpdatedAt:at('2026-12-11','12:00:00'),allClosed:false}),'closed');
 }
 const a=state(RESEARCHED_HOURS,'2026-12-13');assert.equal(a.nextOpening,null);assert.equal(a.nextOpeningDate,'2027-01-04');
 assert.equal(state(RESEARCHED_HOURS,'2027-01-04','06:00:00').status,'unknown');
});
test('Wooden finals hours do not inherit BFit closures or old 1 AM fall hours',()=>{
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-10','05:14:59').status,'closed');assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-10','05:15:00').status,'open');
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-11','20:00:00').status,'closed');
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-13','08:59:59').status,'closed');assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-13','09:00:00').status,'open');assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-13','17:00:00').status,'closed');
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-08','00:30:00').status,'closed');
});
test('all Wooden break open days use 9–5, closures span Dec 23–Jan 1, Jan 4 unknown',()=>{
 for(let date='2026-12-14';date<='2027-01-03';date=shiftDate(date,1)){
  const closed=date>='2026-12-23'&&date<='2027-01-01';
  assert.equal(state(RESEARCHED_WOODEN_HOURS,date,'08:59:59').status,'closed');assert.equal(state(RESEARCHED_WOODEN_HOURS,date,'09:00:00').status,closed?'closed':'open');assert.equal(state(RESEARCHED_WOODEN_HOURS,date,'16:59:59').status,closed?'closed':'open');assert.equal(state(RESEARCHED_WOODEN_HOURS,date,'17:00:00').status,'closed');
 }
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2026-12-23').nextOpening,at('2027-01-02','09:00:00'));
 assert.equal(state(RESEARCHED_WOODEN_HOURS,'2027-01-04').status,'unknown');
});
test('Pacific UTC midnight boundaries and reopening counts stay correct',()=>{
 assert.equal(bfitAvailability(RESEARCHED_WOODEN_HOURS,Date.parse('2026-12-23T07:59:59Z')).today.kind,'hours');assert.equal(bfitAvailability(RESEARCHED_WOODEN_HOURS,Date.parse('2026-12-23T08:00:00Z')).today.kind,'closed');
 const open=state(RESEARCHED_WOODEN_HOURS,'2027-01-02','09:30:00');assert.equal(attendanceDisplayMode(open,{oldestUpdatedAt:at('2026-12-22','16:00:00'),allClosed:false}),'awaiting-count');assert.equal(attendanceDisplayMode(open,{oldestUpdatedAt:at('2027-01-02','09:20:00'),allClosed:false}),'counts');
});
test('incomplete, overlapping, changed-year and unsupported break schedules are rejected',()=>{
 for(const html of [fixtures.wooden.replace('12/23-1/1','12/23-12/31'),fixtures.wooden.replace('12/14-12/22','12/14-12/23'),fixtures.wooden.replace('12/7 - 12/13','12/6 - 12/12'),fixtures.wooden.replace('9:00AM - 5:00PM','hours pending')])assert.throws(()=>parseFacilityHours(html,'wooden'));
 assert.throws(()=>parseFacilityHours(fixtures.bfit.replace('Winter hours begin 1/4','Winter hours begin 1/5'),'bfit'));
 assert.equal(dayHours(RESEARCHED_HOURS,'2027-12-14').kind,'unknown');
});
test('a new published break time is read directly rather than hardcoded',()=>{
 const s=parseFacilityHours(fixtures.wooden.replace('12/14-12/22: 9:00AM - 5:00PM','12/14-12/22: 10:00AM - 4:00PM'),'wooden');assert.equal(state(s,'2026-12-14','09:30:00').status,'closed');assert.equal(state(s,'2026-12-14','10:00:00').status,'open');assert.equal(state(s,'2026-12-14','16:00:00').status,'closed');
});
test('facility selection strictly separates counts including duplicate IDs in other facilities',()=>{
 const raw=[row(803,4006,21),row(802,3901,12),row(1,3901,999)];assert.equal(normalizeUclaCounts(raw,123,'bfit').reportedCount,21);assert.equal(normalizeUclaCounts(raw,123,'wooden').reportedCount,12);assert.throws(()=>normalizeUclaCounts([row(803,4006)],123,'wooden'));
 assert.equal(facilityKey(null),'bfit');assert.equal(facilityKey('wooden'),'wooden');assert.equal(facilityKey('anything'),null);assert.match(facilityWidget('wooden'),/facility=802&/);
});
test('Collins construction closure suppresses its conflicting live count without mutating provider',()=>{
 const schedule=parseFacilityHours(fixtures.wooden,'wooden');assert.ok(schedule.areaClosures[3899]);const raw=normalizeUclaCounts([row(802,3899,20),row(802,3901,12)],123,'wooden');const display=applyAreaClosures(raw,schedule.areaClosures);assert.equal(display.reportedCount,12);assert.equal(display.capacity,50);assert.equal(display.zones[0].isClosed,true);assert.equal(raw.zones[0].isClosed,false);assert.equal(raw.reportedCount,32);
 const reopened=parseFacilityHours(fixtures.wooden.replace('Collins Court is currently closed','Collins Court is now open'),'wooden');assert.equal(reopened.areaClosures,undefined);
});
