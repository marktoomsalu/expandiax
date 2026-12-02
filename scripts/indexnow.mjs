// IndexNow: tells Bing (and Yandex, Seznam, Naver; and through Bing, ChatGPT's
// search) the moment pages change, instead of waiting for them to crawl.
//
//   node scripts/indexnow.mjs                   the main pages
//   node scripts/indexnow.mjs /explore /u/maya  just these
//   node scripts/indexnow.mjs --deploy          after `next build` (package.json
//                                               postbuild): main pages, only on a
//                                               Vercel production build
//
// The key is public by design: it's the file at https://expandiax.com/<key>.txt,
// which proves the site is ours. It never fails a build.

const HOST = "expandiax.com";
const KEY = "d7de28cedfc8137a25c42a9680cf92e3";
const MAIN = ["/", "/explore", "/partners", "/llms.txt", "/sign-up", "/privacy", "/terms"];

const args = process.argv.slice(2);
const deploy = args.includes("--deploy");
if (deploy && process.env.VERCEL_ENV !== "production") process.exit(0);

const paths = args.filter((a) => !a.startsWith("--"));
const urlList = (paths.length ? paths : MAIN).map((p) => (p.startsWith("http") ? p : `https://${HOST}${p.startsWith("/") ? p : `/${p}`}`));

try {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(10000),
  });
  // 200 OK and 202 Accepted (key check pending) both mean it's in.
  console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URL${urlList.length === 1 ? "" : "s"}`);
} catch (e) {
  console.log(`IndexNow: not sent (${e.message})`);
}
