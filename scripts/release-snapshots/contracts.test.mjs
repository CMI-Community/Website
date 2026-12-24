import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { allowed, inspectHome, matrix, origin, plan } from "./cases.mjs";
import { checkDeployment, matchTag, sameDeployment } from "./deployment.mjs";

const sha = "a".repeat(40);
const deploy = { environment: "production", id: 4, sha };
const status = { state: "success", log_url: "https://github.com/CMI-Community/Website/actions/runs/12/job/17" };

test("match the successful production job, not main or a prior run of the same SHA", () => {
  assert.equal(checkDeployment(deploy, status, sha, "12").deploymentId, 4);
  assert.throws(() => checkDeployment({ ...deploy, environment: "staging" }, status));
  for (const state of ["waiting", "failure", "in_progress", "inactive"]) {
    assert.throws(() => checkDeployment(deploy, { ...status, state }));
  }
  assert.throws(() => checkDeployment(deploy, status, sha, "1"));
  assert.throws(() => checkDeployment(deploy, status, "b".repeat(40), "12"));
  const before = checkDeployment(deploy, status);
  assert.ok(sameDeployment(before, { ...before }));
  assert.ok(!sameDeployment(before, { ...before, deploymentId: 5 }));
  assert.ok(!sameDeployment(before, { ...before, deployedAt: "later" }));
});

test("attach a release only by matching runtime commit", () => {
  const tags = [{ name: "v0.9.4", commit: { sha } }];
  assert.equal(matchTag(tags, sha), "v0.9.4");
  assert.match(matchTag(tags, "b".repeat(40)), /^unversioned-b+$/);
  assert.throws(() => inspectHome("Maintenance"));
  assert.equal(inspectHome('/assets/manifest-aBc_0-D.js').manifest, "manifest-aBc_0-D.js");
});

test("freeze distinct cases at phone and desktop widths with a strict read boundary", () => {
  const pages = plan("/events/" + "b".repeat(36));
  const { cases } = matrix(pages);
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length);
  for (const page of pages) assert.ok(allowed(page.url, "GET"));
  for (const c of cases) assert.ok(c.viewports.length >= 2);
  for (const id of ["home", "english", "blog", "series", "site-tools"]) {
    assert.deepEqual(cases.find(c => c.id === id).viewports, ["mobile-390", "desktop-1280", "mobile-320", "desktop-1440"]);
  }
  for (const path of ["/admin", "/admin/photos", "/api/admin/keys", "/api/auth"]) {
    assert.equal(allowed(origin + path, "GET"), false);
  }
  assert.equal(allowed(origin + "/", "POST"), false);
  assert.equal(allowed("https://invalid.example.com/", "GET"), false);
});

test("only production triggers automatic snapshots and only encrypted bytes leave the runner", () => {
  const read = file => readFileSync(new URL("../../.github/workflows/" + file, import.meta.url), "utf8");
  assert.match(read("deploy.yml"), /snapshots:\s+needs: production/);
  const wf = read("release-snapshots.yml");
  assert.match(wf, /workflow_dispatch:/);
  assert.doesNotMatch(wf, /secrets\.|environment: production|deploy:production|contents: write|deployments: write/);
  assert.equal(wf.split("actions/upload-artifact@").length, 2);
  assert.match(wf, /path: .*\/snapshots\.zip\.age\n/);
  assert.match(readFileSync(new URL("recipient.txt", import.meta.url), "utf8"), /^age1[a-z0-9]+\s*$/);
});
