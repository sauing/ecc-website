import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { createClient }=createRequire('/tmp/wb-realtime-sdk/package.json')('@supabase/supabase-js')
const DB=process.env.QA_DB, KEY=process.env.QA_KEY, L=process.env.QA_LEAGUE
assert.equal(DB,'https://msalbrppeacdtvawtnde.supabase.co')
assert.match(L,/^[0-9a-f-]{36}$/)
const NAME='PERF-QA-20261227-realtime'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
let clients=[], requests=0, readErrors=0, statusErrors=0, stopped=false, phase='setup'
const readTimes=[], errors={}, checks=[]
const log=(test,detail)=>{const result={test,...detail};checks.push(result);console.log('RT_RESULT '+JSON.stringify(result))}
const client=()=>createClient(DB,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},realtime:{timeout:12000},global:{fetch:async(...args)=>{const r=await fetch(...args);if(r.status===429)stopped=true;return r}}})
const admin=client()
const rest=async q=>{const r=await q;if(r.error){throw new Error(r.error.code+': '+r.error.message)}return r.data}
const league=await rest(admin.from('leagues').select('id,league_name').eq('id',L).single())
assert.equal(league.league_name,NAME)
const members=await rest(admin.from('league_members').select('id,user_name,role,budget_remaining').eq('league_id',L).order('joined_at'))
assert.equal(members.length,200)
const owner=members.find(x=>x.role==='admin')
const ordered=[owner,...members.filter(x=>x.id!==owner.id)]
const pool=await rest(admin.from('league_players').select('player_id,base_price').eq('league_id',L).order('added_at'))
assert.ok(pool.length>=3)
const readState=()=>rest(admin.from('auction_state').select('*').eq('league_id',L).single())
let state=await readState()
assert.equal(state.status,'waiting')
const writeState=async patch=>rest(admin.from('auction_state').update(patch).eq('league_id',L).select('*').single())
const expiry=()=>new Date(Date.now()+15000).toISOString()
const sig=s=>JSON.stringify([s.status,s.current_player_id,s.current_bid,s.current_bidder_id,s.expires_at?Date.parse(s.expires_at):null])
const at=()=>Date.now()
const p95=a=>a.length?Math.round(a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*.95))]):null
async function measured(q) {
 const t=at();requests++
 try{return await rest(q)}catch(e){readErrors++;let k=String(e.message).slice(0,100);errors[k]=(errors[k]||0)+1;throw e}
 finally{readTimes.push(at()-t)}
}
function single(fn) {
 let running=false,pending=false,closed=false
 const go=async()=>{if(closed||stopped)return;pending=true;if(running)return;running=true;try{while(pending&&!closed&&!stopped){pending=false;try{await fn()}catch{}}}finally{running=false}}
 return {go,close:()=>{closed=true;pending=false}}
}
function loop(f,delay,initial) {
 let closed=false,t
 const tick=async()=>{if(closed||stopped)return;await f();if(!closed&&!stopped)t=setTimeout(tick,delay()+Math.random()*500)}
 t=setTimeout(tick,initial);return ()=>{closed=true;clearTimeout(t)}
}
function open(i) {
 const sdk=i===0?admin:client()
 const c={i,sdk,ready:false,closed:false,events:new Map(),observed:new Map(),leagueEvents:0,teamEvents:0,changes:0}
 c.state=single(async()=>{let s=await measured(sdk.from('auction_state').select('*').eq('league_id',L).single());c.latest=s;c.observed.set(sig(s),at())})
 c.squad=single(async()=>{await Promise.allSettled([measured(sdk.from('league_members').select('id,user_name,team_name,budget_total,budget_remaining,role').eq('league_id',L)),measured(sdk.from('team_players').select('member_id,player_id,purchase_price,players(player_name)').eq('league_id',L))])})
 c.pool=single(async()=>{await Promise.allSettled([measured(sdk.from('league_players').select('id,player_id,base_price,is_sold,is_unsold,sold_to_member_id,sold_price,added_at,players(id,player_name,ipl_team,role_type,base_price)').eq('league_id',L).eq('is_sold',false)),measured(sdk.from('team_players').select('player_id').eq('league_id',L))])})
 c.stopState=loop(c.state.go,()=>c.ready&&i!==0?8000:2000,2000+Math.random()*500)
 c.stopSquad=loop(c.squad.go,()=>6000,2000+Math.random()*500)
 const channel=sdk.channel('auction-room-'+L)
 .on('postgres_changes',{event:'*',schema:'public',table:'auction_state',filter:'league_id=eq.'+L},p=>{if(p.new?.league_id!==L)return;c.changes++;c.events.set(sig(p.new),at());c.state.go()})
 .on('postgres_changes',{event:'*',schema:'public',table:'league_players',filter:'league_id=eq.'+L},p=>{if(p.new?.league_id===L){c.leagueEvents++;c.pool.go()}})
 .on('postgres_changes',{event:'*',schema:'public',table:'team_players',filter:'league_id=eq.'+L},p=>{if(p.new?.league_id===L){c.teamEvents++;c.squad.go()}})
 .subscribe((status,err)=>{if(c.closed)return;c.ready=status==='SUBSCRIBED';if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){statusErrors++;const k=status+': '+String(err?.message||err||'').slice(0,100);errors[k]=(errors[k]||0)+1}c.state.go()})
 c.channel=channel;clients.push(c);return c
}
async function close(c){c.closed=true;c.ready=false;c.stopState();c.stopSquad();c.state.close();c.pool.close();c.squad.close();try{await c.sdk.removeChannel(c.channel)}catch{}try{c.sdk.realtime.disconnect()}catch{}}
const ready=()=>clients.filter(c=>!c.closed&&c.ready)
const active=()=>clients.filter(c=>!c.closed)
async function until(fn,ms){const end=at()+ms;while(at()<end&&!fn()&&!stopped)await wait(100);return fn()}
async function ramp(n){
 phase='ramp '+n
 for(let i=active().length;i<n&&!stopped;i++){open(i);await wait(100)}
 await until(()=>ready().length===n,15000)
 let count=ready().length
 log('connect '+n,{target:n,subscribed:count,statusErrors,passed:count===n&&!stopped})
 return count===n&&!stopped
}
async function observe(label,expected,t0,group){
 const key=sig(expected)
 await until(()=>group.every(c=>c.events.has(key)&&c.observed.has(key)),12000)
 const delivered=group.filter(c=>c.events.has(key)), seen=group.filter(c=>c.observed.has(key))
 const result={expected:group.length,delivered:delivered.length,refreshed:seen.length,realtime_p95_ms:p95(delivered.map(c=>Math.max(0,c.events.get(key)-t0))),refresh_p95_ms:p95(seen.map(c=>Math.max(0,c.observed.get(key)-t0))),stillConnected:ready().length,passed:delivered.length===group.length&&seen.length===group.length&&!stopped}
 result.deliveryPassed=result.passed;result.latencyPassed=(result.realtime_p95_ms??Infinity)<=1000&&(result.refresh_p95_ms??Infinity)<=2000;result.passed=result.deliveryPassed&&result.latencyPassed;log(label,result);return result
}
async function event(label,patch){
 let group=ready().slice(),t=at()
 state=await writeState(patch)
 const r=await observe(label,state,t,group)
 await wait(1800)
 if(ready().length!==active().length)log('connection stability after '+label,{connected:ready().length,active:active().length,passed:false})
 return r.passed&&ready().length===active().length
}
async function guardedBid(label,contenders){
 const before=await readState(),group=ready().slice(),t=at(),price=Number(before.current_bid||0)+1
 const nextExpiry=expiry()
 const responses=await Promise.allSettled(contenders.map(c=>rest(c.sdk.from('auction_state').update({current_bid:price,current_highest_bid:price,current_bidder_id:ordered[c.i].id,current_highest_bidder_name:ordered[c.i].user_name,expires_at:nextExpiry,status:'live',auction_status:'live'}).eq('league_id',L).eq('status','live').eq('current_player_id',before.current_player_id).eq('current_bid',before.current_bid).select('id').maybeSingle())))
 const accepted=responses.filter(x=>x.status==='fulfilled'&&x.value).length, stale=responses.filter(x=>x.status==='fulfilled'&&!x.value).length
 state=await readState()
 log(label+' integrity',{attempts:contenders.length,accepted,stale,errors:responses.length-accepted-stale,finalBid:state.current_bid,passed:accepted===1&&stale===contenders.length-1&&state.current_bid===price})
 let r=await observe(label+' event and refresh',state,t,group)
 await wait(1800)
 return accepted===1&&stale===contenders.length-1&&r.deliveryPassed&&(r.refresh_p95_ms??Infinity)<=5000
}
async function lifecycle(){
 // Current high bidder must be an actual member of this isolated league.
 const current=await readState()
 if(!current.current_bidder_id){let ok=await guardedBid('lifecycle bid',[ready().find(c=>c.i===1)]);if(!ok)return}
 const won=await readState(),winner=members.find(x=>x.id===won.current_bidder_id)
 assert.ok(winner)
 const group=ready().slice(),before=group.map(c=>[c,c.leagueEvents,c.teamEvents]),t=at()
 const count=await admin.from('team_players').select('id',{count:'exact',head:true}).eq('league_id',L).eq('member_id',winner.id)
 assert.ok(!count.error&&count.count<25)
 await rest(admin.from('league_players').update({is_sold:true,is_unsold:false,sold_to_member_id:winner.id,sold_price:won.current_bid}).eq('league_id',L).eq('player_id',won.current_player_id).eq('is_sold',false))
 await rest(admin.from('team_players').insert({league_id:L,member_id:winner.id,player_id:won.current_player_id,purchase_price:won.current_bid}))
 await rest(admin.from('league_members').update({budget_remaining:winner.budget_remaining-won.current_bid}).eq('id',winner.id).eq('league_id',L))
 const p2=pool.find(p=>p.player_id!==won.current_player_id)
 state=await writeState({current_player_id:p2.player_id,current_bid:0,current_highest_bid:0,current_bidder_id:null,current_highest_bidder_name:null,status:'live',auction_status:'live',expires_at:expiry()})
 const sold=await rest(admin.from('league_players').select('is_sold,is_unsold,sold_price,sold_to_member_id').eq('league_id',L).eq('player_id',won.current_player_id).single())
 const squad=await rest(admin.from('team_players').select('player_id,member_id,purchase_price').eq('league_id',L).eq('player_id',won.current_player_id))
 const m=await rest(admin.from('league_members').select('budget_remaining').eq('league_id',L).eq('id',winner.id).single())
 const good=sold.is_sold&&!sold.is_unsold&&squad.length===1&&squad[0].member_id===winner.id&&m.budget_remaining===winner.budget_remaining-won.current_bid
 const delivery=await observe('sold and next player event',state,t,group)
 await until(()=>before.every(([c,l,s])=>c.leagueEvents>l&&c.teamEvents>s),4000)
 log('sale integrity and pool/squad update',{expected:group.length,poolEvents:before.filter(([c,l])=>c.leagueEvents>l).length,squadEvents:before.filter(([c,l,s])=>c.teamEvents>s).length,passed:good&&delivery.passed&&before.every(([c,l,s])=>c.leagueEvents>l&&c.teamEvents>s)})
 if(stopped||ready().length!==active().length)return
 // Observe the actual shared expiry and admin's timer behavior at the protocol level.
 const timer=await readState(),deadline=Date.parse(timer.expires_at)
 const still=ready().filter(c=>c.latest?.expires_at===timer.expires_at).length
 log('shared timer deadline',{expected:ready().length,matching:still,passed:still===ready().length})
 await wait(Math.max(0,deadline-at())+150)
 const after=await readState()
 assert.ok(Date.parse(after.expires_at)<=at()&&after.current_bidder_id===null)
 const b=ready().map(c=>[c,c.leagueEvents])
 await rest(admin.from('league_players').update({is_sold:true,is_unsold:true,sold_to_member_id:null,sold_price:null}).eq('league_id',L).eq('player_id',after.current_player_id).eq('is_sold',false))
 const unsold=await rest(admin.from('league_players').select('is_sold,is_unsold,sold_price').eq('league_id',L).eq('player_id',after.current_player_id).single())
 const p3=pool.find(p=>p.player_id!==won.current_player_id&&p.player_id!==after.current_player_id)
 const nex=await event('unsold timer and next player',{current_player_id:p3.player_id,current_bid:0,current_highest_bid:0,current_bidder_id:null,current_highest_bidder_name:null,status:'live',auction_status:'live',expires_at:expiry()})
 log('unsold integrity',{poolEvents:b.filter(([c,l])=>c.leagueEvents>l).length,expected:b.length,passed:unsold.is_sold&&unsold.is_unsold&&unsold.sold_price===null&&nex})
}
try{
 // Start before subscriber ramp: seed-time bulk player reset is not part of the fanout test.
 state=await writeState({status:'live',auction_status:'live',expires_at:expiry()})
 log('start auction protocol',{status:state.status,passed:state.status==='live'})
 let best=0
 for(const n of [70,150,200]){
   if(!await ramp(n))break
   // One write, measured fanout plus actual refresh, then cool down.
   if(!await guardedBid('bid at '+n,[ready().find(c=>c.i===1)]))break
   best=n
 }
 log('highest verified realtime group',{users:best,passed:best===200})
 if(!stopped&&best>0){
   if(active().length!==best||ready().length!==best){
     // Stop faulty clients completely, then lower load to the last verified level. Never exceed plan connection cap.
     await Promise.all(active().map(close));clients=[];await wait(5000)
     await ramp(best)
   }
   if(ready().length===best){
     await guardedBid('20 competing bids',ready().filter(c=>c.i>0).slice(0,20))
     if(!stopped&&ready().length===best){
       const gone=ready().slice(-5),ids=gone.map(x=>x.i)
       await Promise.all(gone.map(close));await wait(2500)
       const eventGood=await guardedBid('bid while 5 offline',[ready().find(c=>c.i===1)])
       const missed=await readState()
       await wait(1000)
       ids.forEach(open)
       await until(()=>ids.every(i=>active().find(c=>c.i===i)?.ready&&active().find(c=>c.i===i)?.latest&&sig(active().find(c=>c.i===i).latest)===sig(missed)),15000)
       let recovered=ids.filter(i=>{let c=active().find(c=>c.i===i);return c?.ready&&c?.latest&&sig(c.latest)===sig(missed)}).length
       log('5 disconnected clients resubscribe and catch up',{recovered,expected:5,passed:eventGood&&recovered===5})
       if(!stopped&&ready().length===best)await lifecycle()
       if(!stopped&&ready().length===best)await event('pause / close auction',{status:'closed',auction_status:'closed',expires_at:null})
     }
   }
 }
} catch(e){log('harness exception',{phase,error:String(e.message).slice(0,240),passed:false})}
finally{
 await Promise.allSettled(active().map(close))
 console.log('RT_SUMMARY '+JSON.stringify({requests,readErrors,statusErrors,p95ReadMs:p95(readTimes),rateLimit:stopped,errors,checks:checks.map(({test,passed})=>({test,passed}))}))
 if(checks.some(x=>x.passed===false)||stopped||readErrors||statusErrors)process.exitCode=1
}
