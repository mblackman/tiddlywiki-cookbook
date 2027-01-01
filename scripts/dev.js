#!/usr/bin/env node
/**
 * Live development server for Cookbook ($:/plugins/mblackman/cookbook).
 * Watches plugins/mblackman/cookbook/ and automatically restarts
 * the TiddlyWiki server on port 8080 when source files change.
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const pluginDir = path.join(rootDir, "plugins", "mblackman", "cookbook");
const demoDir = path.join(rootDir, "demo");
const debugDir = path.join(rootDir, "debug");
const twBin = path.join(rootDir, "node_modules", "tiddlywiki", "tiddlywiki.js");
const port = process.env.PORT || "8080";
const host = process.env.HOST || "0.0.0.0";

let tiddlyWikiProcess = null;
let debounceTimer = null;
let isRestarting = false;

function shouldIgnoreRuntimeFile(name) {
  return (
    name.startsWith("$__UpgradeLibrary") ||
    name.startsWith("$__Import") ||
    name.startsWith("$__info") ||
    name.startsWith("$__currentTiddler")
  );
}

function syncDebugWiki() {
  if (!fs.existsSync(debugDir)) {
    fs.cpSync(demoDir, debugDir, { recursive: true });
  } else {
    fs.copyFileSync(
      path.join(demoDir, "tiddlywiki.info"),
      path.join(debugDir, "tiddlywiki.info")
    );
    const demoTiddlersDir = path.join(demoDir, "tiddlers");
    const debugTiddlersDir = path.join(debugDir, "tiddlers");
    fs.mkdirSync(debugTiddlersDir, { recursive: true });

    for (const entry of fs.readdirSync(demoTiddlersDir, { withFileTypes: true })) {
      if (shouldIgnoreRuntimeFile(entry.name)) continue;
      const srcPath = path.join(demoTiddlersDir, entry.name);
      const destPath = path.join(debugTiddlersDir, entry.name);
      if (entry.isDirectory()) {
        fs.cpSync(srcPath, destPath, { recursive: true, force: true });
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
  const debugTiddlersDir = path.join(debugDir, "tiddlers");
  if (fs.existsSync(debugTiddlersDir)) {
    for (const file of fs.readdirSync(debugTiddlersDir)) {
      if (shouldIgnoreRuntimeFile(file)) {
        fs.rmSync(path.join(debugTiddlersDir, file), {
          recursive: true,
          force: true,
        });
      }
    }
  }
}

function startServer() {
  if (tiddlyWikiProcess) return;
  syncDebugWiki();
  console.log(`Starting Cookbook dev server on http://${host}:${port} ...`);
  tiddlyWikiProcess = spawn(
    process.execPath,
    [twBin, "debug", "--listen", `port=${port}`, `host=${host}`],
    {
      stdio: "inherit",
      cwd: rootDir,
      env: { ...process.env, TIDDLYWIKI_PLUGIN_PATH: "plugins" },
    }
  );

  tiddlyWikiProcess.on("exit", () => {
    tiddlyWikiProcess = null;
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (!tiddlyWikiProcess) {
      resolve();
      return;
    }
    const proc = tiddlyWikiProcess;
    const forceKillTimer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch (e) {
        // ignore if already exited
      }
    }, 3000);
    proc.once("exit", () => {
      clearTimeout(forceKillTimer);
      if (tiddlyWikiProcess === proc) {
        tiddlyWikiProcess = null;
      }
      resolve();
    });
    proc.kill("SIGTERM");
  });
}

async function restartServer() {
  if (isRestarting) return;
  isRestarting = true;
  try {
    await stopServer();
    startServer();
  } finally {
    isRestarting = false;
  }
}

startServer();

console.log(`Watching ${pluginDir} for changes...`);
fs.watch(pluginDir, { recursive: true }, (eventType, filename) => {
  if (!filename || filename.startsWith(".")) return;
  console.log(`Change detected in ${filename} (${eventType}) - restarting server...`);
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    restartServer();
  }, 300);
});

const shutdown = async () => {
  await stopServer();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
