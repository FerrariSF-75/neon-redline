import {readFileSync,writeFileSync} from "node:fs"
const url=process.env.SITE_URL || process.env.CF_PAGES_URL
if(url){
 const {origin,protocol}=new URL(url)
 if(protocol!=="https:")throw Error("Expected HTTPS site URL")
 const path="dist/index.html"
 writeFileSync(path,readFileSync(path,"utf8").replace("</head>",`<link rel="canonical" href="${origin}/"><meta property="og:url" content="${origin}/"><meta property="og:image" content="${origin}/preview.jpg"></head>`))
 writeFileSync("dist/sitemap.xml",`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`)
}
