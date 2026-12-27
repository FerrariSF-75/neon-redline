const courses=/*COURSES*/[];
const city=/*CITY*/0;
function indexFor(day){
 // Seeded daily rotation. A permutation prevents adjacent repeats.
 let seed=913;
 const order=Array.from({length:100},(_,i)=>i);
 for(let i=99;i>0;i--){
 seed=seed*16807%2147483647;
 const j=seed%(i+1);[order[i],order[j]]=[order[j],order[i]];
 }
 return order[day%100];
}
function valid(path,ms,trace){
 if(!Number.isInteger(ms)||ms<1000||ms>600000||!Array.isArray(trace)||trace.length%3!==0||Math.abs(trace.length/3-1-ms/100)>1.1)return false;
 let gate=1;
 const near=(x,z,k,d)=>Math.hypot(x-path[k][0],z-path[k][1])<d;
 for(let i=0;i<trace.length;i+=3){
 const x=trace[i]/10,z=trace[i+1]/10;
 if(!Number.isSafeInteger(trace[i])||!Number.isSafeInteger(trace[i+1])||!Number.isSafeInteger(trace[i+2])||Math.abs(trace[i+2])>10000||Math.max(Math.abs(x),Math.abs(z))>2300)return false;
 if(!i&&!near(x,z,0,2))return false;
 if(i&&Math.hypot(x-trace[i-3]/10,z-trace[i-2]/10)>11.9)return false;
 if(gate<path.length&&near(x,z,gate,28))gate++;
 }
 return gate===path.length&&near(trace.at(-3)/10,trace.at(-2)/10,path.length-1,23);
}
export default {
 async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname!=="/api/daily")return env.ASSETS.fetch(request);
 const headers={"Cache-Control":"no-store"};
 const reply=(obj,status=200)=>Response.json(obj,{status,headers});
 if(url.searchParams.get("city")!==String(city))return reply({error:"City updated. Reload for the current course."},409);
 if(!env.SCORES)return reply({error:"Leaderboard offline"},503);
 try{
 const day=Math.floor(Date.now()/86400000),index=indexFor(day);
 let id=request.headers.get("cookie")?.match(/(?:^|; *)nr_id=([a-f0-9-]{36})(?:;|$)/)?.[1];
 if(!id){
 if(request.method!=="GET")return reply({error:"Enable cookies to rank"},403);
 id=crypto.randomUUID();
 headers["Set-Cookie"]="nr_id="+id+"; HttpOnly; Secure; SameSite=Strict; Path=/api/daily; Max-Age=31536000";
 }
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id));
 const me=Array.from(new Uint8Array(bytes)).slice(0,6).map(b=>b.toString(16).padStart(2,"0")).join("");
 const db=env.SCORES;
 await db.prepare("CREATE TABLE IF NOT EXISTS city_times (city INTEGER, day INTEGER, racer TEXT, ms INTEGER, ghost TEXT, PRIMARY KEY(city,day,racer))").run();
 if(request.method==="POST"){
 if(request.headers.get("origin")!==url.origin||request.headers.get("content-type")!=="application/json")return reply({error:"Invalid submission"},403);
 if(Number(request.headers.get("content-length"))>145000)return reply({error:"Run too large"},413);
 const raw=await request.text();if(raw.length>145000)return reply({error:"Run too large"},413);
 const data=JSON.parse(raw);
 if(data.day!==day||!valid(courses[index],data.ms,data.trace))return reply({error:"Expired or invalid run"},400);
 await db.batch([
 db.prepare("INSERT INTO city_times VALUES (?,?,?,?,?) ON CONFLICT(city,day,racer) DO UPDATE SET ms=excluded.ms,ghost=excluded.ghost WHERE excluded.ms<city_times.ms").bind(city,day,me,data.ms,JSON.stringify(data.trace)),
 db.prepare("DELETE FROM city_times WHERE day<?").bind(day-1)
 ]);
 }else if(request.method!=="GET")return reply({error:"Unsupported method"},405);
 const page=Math.min(100000,Math.max(0,parseInt(url.searchParams.get("page"))||0));
 const {results}=await db.prepare("SELECT racer,ms FROM city_times WHERE city=? AND day=? ORDER BY ms,racer LIMIT 51 OFFSET ?").bind(city,day,page*50).all();
 const best=await db.prepare("SELECT racer,ms,ghost FROM city_times WHERE city=? AND day=? ORDER BY ms,racer LIMIT 1").bind(city,day).first();
 const pb=await db.prepare("SELECT ms FROM city_times WHERE city=? AND day=? AND racer=?").bind(city,day,me).first();
 return reply({city,remaining:(day+1)*86400000-Date.now(),day,index,me,page,more:results.length>50,rows:results.slice(0,50),pb:pb?.ms,leader:best?.racer,trace:best?JSON.parse(best.ghost):[]});
 }catch{return reply({error:"Leaderboard unavailable"},503)}
 }
}
