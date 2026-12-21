const arr=x=>typeof x==='string'?JSON.parse(x):x;
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});if(!r.ok)throw Error('Polymarket HTTP '+r.status);return r.json()}
async function lookup(slug){const base='https://gamma-api.polymarket.com/markets?slug='+encodeURIComponent(slug);for(const suffix of ['&closed=true','']){try{const a=await json(base+suffix);const m=Array.isArray(a)&&a.find(x=>x.slug===slug);if(m)return m}catch(e){console.warn('Polymarket lookup',slug,e.message)}}throw Error('Polymarket round unavailable: '+slug)}
const cache=new Map();
function valid(x){return x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x))&&Number(x)>0?Number(x):null}
async function openingPrice(slug,m){if(cache.has(slug))return cache.get(slug);const match=/^btc-updown-5m-(\d+)$/.exec(slug);if(!match)return null;let price=valid(m.events?.[0]?.eventMetadata?.priceToBeat??m.eventMetadata?.priceToBeat);if(price===null){const start=Number(match[1])*1000;const params=new URLSearchParams({symbol:'BTC',eventStartTime:new Date(start).toISOString(),variant:'fiveminute',endDate:new Date(start+300000).toISOString()});try{const data=await json('https://polymarket.com/api/crypto/crypto-price?'+params);price=valid(data.openPrice)}catch(e){console.warn('Polymarket opening price:',e.message)}}if(price!==null){cache.set(slug,price);if(cache.size>288)cache.delete(cache.keys().next().value)}return price}
export async function polyMarket(slug){const m=await lookup(slug);const outcomes=arr(m.outcomes),prices=arr(m.outcomePrices);if(!outcomes?.includes('Up')||!outcomes?.includes('Down'))throw Error('Unexpected outcomes');let result;if(m.closed&&Array.isArray(prices)&&prices.length===2&&prices.filter(x=>Number(x)===1).length===1&&prices.filter(x=>Number(x)===0).length===1){const resolution=String(m.umaResolutionStatus??'').toLowerCase();if(resolution==='resolved'||(m.closed===true&&m.acceptingOrders===false&& !resolution)){const n=prices.findIndex(x=>Number(x)===1);result=outcomes[n]==='Up'?'yes':'no'}}if(!result&&Date.parse(m.endDate)<=Date.now()&&m.conditionId&&/^0x[0-9a-f]{64}$/i.test(m.conditionId)){try{const official=await json('https://clob.polymarket.com/markets/'+m.conditionId);const winners=(official.tokens??[]).filter(t=>t.winner===true);if(official.condition_id===m.conditionId&&official.closed===true&&winners.length===1){const outcome=String(winners[0].outcome).toLowerCase();if(outcome==='up'||outcome==='down')result=outcome==='up'?'yes':'no'}}catch(e){console.warn('Polymarket official resolution',slug,e.message)}}if(m.closed&&!result)console.info('Polymarket awaiting resolution',slug,m.umaResolutionStatus,JSON.stringify(prices));return {ticker:slug,title:m.question,close_time:m.endDate,status:m.active&&!m.closed&&m.acceptingOrders?'active':'closed',result,eventMetadata:m.eventMetadata,events:m.events}}
export async function polyRound(){
 for(let attempt=0;attempt<2;attempt++){
 const start=Math.floor(Date.now()/300000)*300,slug='btc-updown-5m-'+start;
 const m=await polyMarket(slug);
 if(Math.floor(Date.now()/300000)*300!==start)continue;
 if(Date.parse(m.close_time)!==(start+300)*1000||m.status!=='active')throw Error('Waiting for current Polymarket round');
 m.strike_price=await openingPrice(slug,m);
 if(Math.floor(Date.now()/300000)*300!==start)continue;
 return m;
 }
 throw Error('Round changing. Refresh in a moment.');
}
