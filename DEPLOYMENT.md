# Publishing

[Production](https://neon-redline.pages.dev) is served by Cloudflare Pages from [FerrariSF-75/neon-redline](https://github.com/FerrariSF-75/neon-redline). The project uses Git integration with main for production, Node 24, npm run build, output dist and SITE_URL set to https://neon-redline.pages.dev. No custom domain is attached.

Use development for changes. Review GitHub Actions and any Pages preview before merging to main. The CI workflow runs independently of the Pages build. Keep credentials out of Vite and Git.

Check the deployment URL from the dashboard, HTTPS redirects, response headers, compressed assets, sitemap, social image and a complete race with persistence. Check the preview independently. For rollback use the previous successful production deployment in Pages and revert the faulty changes through a reviewed commit. Retain backwards-compatible save readers.

Only after domain approval, add the domain in Pages, review DNS conflicts, verify certificates, redirect the alternate host and update SITE_URL. Verify Search Console ownership through the authorized domain owner and submit sitemap.xml. No DNS changes or registrar quotes yet.

Budget estimate $0 monthly within free allowances, excluding optional domain registration and renewal. No paid services enabled.

[Cloudflare build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)

## Preview daily trial
The isolated MANHUNT Pages project uses a D1 binding named SCORES. The build emits _worker.js with checkpoint coordinates and _routes.json covering /api/daily only. The Worker creates its score table when first requested. An upsert retains the fastest replay per anonymous racer and UTC day. Submissions remove rows older than the previous day. Preserve this binding when redeploying. Main is separate.
