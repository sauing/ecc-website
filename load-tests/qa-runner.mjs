import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
const db = process.env.NEXT_PUBLIC_SUPABASE_URL
const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const league = process.env.QA_LEAGUE_ID
assert.equal(db, 'https://msalbrppeacdtvawtnde.supabase.co')
assert.equal(league, 'bb3c549e-64a1-4bc1-ab98-cfb2e9f705a5')
assert.ok(apikey?.startsWith('sb_publishable_'))
const kind=process.argv[2]
const start=performance.now(); const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const base=kind==='wicketboard'?db:'http://127.0.0.1:3100'
const auth=kind==='wicketboard'?{apikey}:{}
let results=[], stopped=false, warmup=false
async function req(path, validate=()=>true) {
  const t=performance.now()
  let status=0,ok=false
  try {
    const r=await fetch(base+path,{headers:auth,redirect:'error',signal:AbortSignal.timeout(15000)})
    status=r.status
    const text=await r.text()
    ok=r.ok && validate(text)
    if(status===429) stopped=true
  } catch(e) {status=e.name}
  if(warmup) results.push({path:path.split('?')[0],ms:performance.now()-t,status,ok})
  return ok
}
if(kind==='wicketboard') {
  assert.ok(await req('/rest/v1/leagues?id=eq.'+league+'&select=league_name', s=>JSON.parse(s)[0]?.league_name==='PERF-QA-20261227-staging'))
} else {
  assert.ok(await req('/membership',s=>s.includes('PERF-QA-Synthetic membership')))
  assert.ok(await req('/api/club-notice',s=>s.trim()==='null'))
}
async function stage(n,seconds) {
  stopped=false; results=[]; warmup=true
  const t0=performance.now(), end=t0+seconds*1000
  console.log(JSON.stringify({kind,users:n,phase:'start',seconds}))
  async function loop(period,path,validate) {
    await sleep(Math.random()*period)
    while(performance.now()<end&&!stopped) {
      await req(path,validate);await sleep(period+Math.random()*500)
    }
  }
  async function user(i) {
    await sleep(i*10000/n)
    if(kind==='wicketboard') {
      await Promise.all([
        loop(8000,'/rest/v1/auction_state?league_id=eq.'+league+'&select=id,league_id,status,current_player_id,current_bid,current_bidder_id,expires_at',s=>JSON.parse(s).length===1),
        loop(6000,'/rest/v1/league_members?league_id=eq.'+league+'&select=id,user_name,budget_remaining,role',s=>JSON.parse(s).length===202),
        loop(6000,'/rest/v1/team_players?league_id=eq.'+league+'&select=id,member_id,player_id,purchase_price',s=>Array.isArray(JSON.parse(s)))
      ])
    } else {
      const paths=['/','/membership','/about','/api/club-notice']
      await req('/images/ecc-logo.png')
      let j=i
      while(performance.now()<end&&!stopped) {
        const path=paths[j++%paths.length];await req(path,path==='/membership'?s=>s.includes('PERF-QA-Synthetic membership'):()=>true);await sleep(7000+Math.random()*3000)
      }
    }
  }
  await Promise.all(Array.from({length:n},(_,i)=>user(i)))
  const sorted=results.map(x=>x.ms).sort((a,b)=>a-b), errors=results.filter(x=>!x.ok)
  const p95=Math.round(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.95))]||0)
  const p50=Math.round(sorted[Math.floor(sorted.length*.5)]||0)
  const statusCounts=Object.fromEntries([...new Set(results.map(x=>x.status))].map(s=>[s,results.filter(x=>x.status===s).length]))
  const pct=100*errors.length/(results.length||1)
  const summary={kind,users:n,requests:results.length,errors:errors.length,error_pct:+pct.toFixed(2),p50_ms:p50,p95_ms:p95,statusCounts,passed:!stopped&&results.length>=n&&pct<1&&p95<500}
  console.log('QA_RESULT '+JSON.stringify(summary))
  return summary
}
const r=await stage(200,40)
if(!r.passed)process.exitCode=1
