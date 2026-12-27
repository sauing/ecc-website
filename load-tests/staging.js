/* global __ENV, __VU, __ITER */
import http from 'k6/http';
import { check, sleep } from 'k6';

const base = (__ENV.BASE_URL || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base) || __ENV.ISOLATED_STAGING !== 'yes') throw new Error('Provide BASE_URL and ISOLATED_STAGING=yes only for an isolated test deployment.');
const host = base.split('/')[2].toLowerCase();
if (/(^|\.)(wicketboard\.com|eindhovencricketclub\.nl|eindhovencc\.nl|eindhovencc\.com|ecc-website\.vercel\.app|wicketboard\.vercel\.app)(:\d+)?$/.test(host)) throw new Error('Production load test forbidden');
const vus = Number(__ENV.VUS || 200);
if (![10,70,150,200,250].includes(vus)) throw new Error('Choose VUS=10,70,150,200,250');
export const options = {
  stages: [{duration:'30s',target:vus},{duration:__ENV.HOLD || '2m',target:vus},{duration:'30s',target:0}],
  thresholds: {http_req_failed:['rate<0.01'], http_req_duration:['p(95)<500'], checks:['rate>0.99']},
  maxRedirects: 0,
};

export default function() {
  const paths=['/','/membership','/stats','/api/club-notice'];
  const path=paths[(__VU+__ITER)%paths.length];
  const r=http.get(base+path,{tags:{name:path}});
  check(r,{'public route OK':a=>a.status===200});
  sleep(3+Math.random()*5);
}
