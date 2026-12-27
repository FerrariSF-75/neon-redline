import {readFileSync,writeFileSync} from "node:fs"
const url=process.env.SITE_URL || process.env.CF_PAGES_URL
if(url){
 const {origin,protocol}=new URL(url)
 if(protocol!=="https:")throw Error("Expected HTTPS site URL")
 const path="dist/index.html"
 writeFileSync(path,readFileSync(path,"utf8").replace("</head>",`<link rel="canonical" href="${origin}/"><meta property="og:url" content="${origin}/"><meta property="og:image" content="${origin}/preview.jpg"></head>`))
 writeFileSync("dist/sitemap.xml",`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`)
}

// Bake checkpoint coordinates so the edge worker validates the same routes without WebGL.
const {runnerImport}=await import("vite")
const {module:{dailyCourse}}=await runnerImport("./src/dailyCourse.ts")
const {module:{mapVersion}}=await runnerImport("./src/mapVersion.ts")
const courses=Array.from({length:100},(_,i)=>dailyCourse(i).path.map(([x,z])=>[Math.round(x),Math.round(z)]))
writeFileSync("dist/_worker.js",readFileSync("server/daily.mjs","utf8").replace("/*COURSES*/[]",JSON.stringify(courses)).replace("/*CITY*/0",String(mapVersion)))
writeFileSync("dist/_routes.json",JSON.stringify({version:1,include:["/api/daily"],exclude:[]}))
