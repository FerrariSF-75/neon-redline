# Publishing

Local build only. No remote has been linked. With authorized GitHub CLI access and an unused repository name, run from main after confirming the intended owner.

    gh auth login
    gh repo create neon-redline --public --source=. --remote=origin --push
    git push origin development --tags

If a repository exists, inspect it first. Never force push. Review Actions checks before release.

In Cloudflare Workers & Pages choose Pages Git integration. Authorize only neon-redline. Select main for production, development for preview, project root, Node 24, npm run build and dist. Keep the free plan. Set SITE_URL to the final HTTPS origin when known and rebuild for canonical and sitemap metadata. CF_PAGES_URL is the fallback. Keep credentials out of Vite and Git.

Check the deployment URL from the dashboard, HTTPS redirects, response headers, compressed assets, sitemap, social image and a complete race with persistence. Check the preview independently. For rollback use the previous successful production deployment in Pages and revert the faulty changes through a reviewed commit. Retain backwards-compatible save readers.

Only after domain approval, add the domain in Pages, review DNS conflicts, verify certificates, redirect the alternate host and update SITE_URL. Verify Search Console ownership through the authorized domain owner and submit sitemap.xml. No DNS changes or registrar quotes yet.

Budget estimate $0 monthly within free allowances, excluding optional domain registration and renewal. No paid services enabled.

[Cloudflare build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
