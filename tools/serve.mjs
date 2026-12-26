// node tools/serve.mjs [version …] [--port 8081] [--slow 10] : several versions of the site at once, each on a port of its own, to click
// through live. A version is a branch, tag or commit, read from git (site.mjs): nothing is checked out, and a reload shows the
// branch's newest commit. Or a folder, with whatever isn't committed yet: "." is this one. Without any, every branch that isn't
// merged into master. A port that is taken is skipped. Runs until Ctrl+C. --slow: the room takes that many seconds to come in, as on a
// slow line, for a proper look at the loading screen, which is gone in a second or two here
import { argv, option } from "./browser.mjs";
import { git, serve } from "./site.mjs";

let port = +option("--port", 8081);
const slow = +option("--slow", 0);
const versions = argv.length > 2 ? argv.slice(2) : git("branch", "--no-merged", "master", "--format=%(refname:short)").split("\n").filter(Boolean);
if (!versions.length) console.log("every branch is merged into master: name a version to serve");
for (const version of versions) {
  let site = null;
  while (!site) {
    site = await serve(version, port++, {}, slow).catch(e => {
      if (e.code !== "EADDRINUSE") throw e;
    });
  }
  let last = "a folder";
  try {
    last = git("log", "-1", "--format=%h %s (%cr)", version, "--");
  } catch { /* not in git */ }
  console.log(`http://localhost:${site.port}  ${version.padEnd(24)} ${last}`);
}
