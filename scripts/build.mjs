#!/usr/bin/env node
/**
 * Bundles the extension with esbuild.
 *
 * Outputs
 *   - dist/background.js – background service worker (ES module)
 *   - dist/content.js    – content script
 *   - dist/popup.js      – popup script powering the action popup
 * Plus all static assets copied from /public (manifest, icons, popup HTML).
 */

import { context as esbuildContext } from "esbuild";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import fs from "fs/promises";

const WATCH_FLAG = "--watch";
const isWatchMode = process.argv.includes(WATCH_FLAG);

const scriptDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(scriptDir, "..");
const srcDir = join(projectRoot, "src");
const publicDir = join(projectRoot, "public");
const outDir = join(projectRoot, "dist");

async function cleanDist() {
  await fs.rm(outDir, { recursive: true, force: true });
}

async function ensureOutDir() {
  await fs.mkdir(outDir, { recursive: true });
}

async function copyStaticAssets() {
  await ensureOutDir();
  await fs.cp(publicDir, outDir, { recursive: true });
}

async function buildScripts() {
  const entryPoints = {
    background: join(srcDir, "background/index.ts"),
    content: join(srcDir, "content/index.ts"),
    popup: join(srcDir, "popup/popup.ts"),
  };

  const ctx = await esbuildContext({
    entryPoints,
    bundle: true,
    format: "esm",
    target: ["chrome114"],
    outdir: outDir,
    sourcemap: true,
    platform: "browser",
    logLevel: "info",
    charset: "utf8",
  });

  const rebuild = async () => {
    await ctx.rebuild();
    await copyStaticAssets();
    console.log(`[tana-clipper] Build complete (${new Date().toLocaleTimeString()})`);
  };

  if (isWatchMode) {
    await rebuild();
    await ctx.watch({
      onRebuild(error) {
        if (error) {
          console.error("[tana-clipper] Rebuild failed", error);
        } else {
          copyStaticAssets()
            .then(() => {
              console.log(`[tana-clipper] Rebuild complete (${new Date().toLocaleTimeString()})`);
            })
            .catch((copyError) => {
              console.error("[tana-clipper] Failed to copy static assets", copyError);
            });
        }
      },
    });

    console.log("[tana-clipper] Watching for changes… (press Ctrl+C to exit)");
  } else {
    await rebuild();
    await ctx.dispose();
  }
}

async function run() {
  try {
    await cleanDist();
    await buildScripts();
  } catch (error) {
    console.error("[tana-clipper] Build failed", error);
    process.exitCode = 1;
  }
}

run();
