import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const repo = "CMI-Community/Website";
const api = path => JSON.parse(execFileSync("gh", ["api", "repos/" + repo + path], {
  encoding: "utf8", timeout: 25000, stdio: ["ignore", "pipe", "pipe"],
}));

export function checkDeployment(deployment, status, expectedSha, runId) {
  if (deployment?.environment !== "production" || !/^[a-f0-9]{40}$/.test(deployment.sha)
      || !Number.isSafeInteger(deployment.id) || status?.state !== "success") {
    throw new Error("Production is unconfirmed or changing");
  }
  if (expectedSha && (deployment.sha !== expectedSha ||
      !status.log_url?.startsWith("https://github.com/" + repo + "/actions/runs/" + runId + "/"))) {
    throw new Error("Deployment does not match the publishing run");
  }
  return { deploymentId: deployment.id, sha: deployment.sha, deployedAt: status.created_at };
}

export function sameDeployment(before, after) {
  return before.sha === after.sha && before.deploymentId === after.deploymentId && before.deployedAt === after.deployedAt;
}

export function matchTag(tags, sha) {
  return tags.find(t => t.commit.sha === sha && /^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(t.name))?.name
    ?? "unversioned-" + sha.slice(0, 12);
}

function active() {
  const [current] = api("/deployments?environment=production&per_page=1");
  const [status] = api("/deployments/" + current.id + "/statuses?per_page=1");
  return checkDeployment(current, status, process.env.PUBLISHED_SHA, process.env.GITHUB_RUN_ID);
}

async function run() {
  const file = "output/production-target.json";
  const manual = !process.env.PUBLISHED_SHA;
  const expected = process.env.ASSET_MANIFEST || "";
  if (!manual && !/^manifest-[\w-]+\.js$/.test(expected)) throw new Error("Missing build manifest");
  let target;
  for (let i = 0; i < 5; i++) {
    try { target = active(); break; }
    catch {
      if (i === 4) throw new Error("No confirmed matching production deployment. Do not redeploy to retry.");
      await sleep(5000);
    }
  }
  if (process.argv[2] === "verify") {
    const before = JSON.parse(readFileSync(file, "utf8"));
    if (!sameDeployment(before, target)) throw new Error("Production changed during capture");
    return;
  }
  let tags = [];
  try { tags = api("/tags?per_page=100"); } catch { /* tags may arrive after deployment */ }
  const info = { ...target, version: matchTag(tags, target.sha), expected, manual,
    runId: process.env.GITHUB_RUN_ID || "local", attempt: process.env.GITHUB_RUN_ATTEMPT || "1" };
  writeFileSync(file, JSON.stringify(info, null, 2));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT,
    "deployment=" + target.deploymentId + "\nsha=" + target.sha + "\n");
  console.log("Production", target.deploymentId, target.sha, info.version);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => { console.error(error.message); process.exitCode = 1; });
}
