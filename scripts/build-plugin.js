#!/usr/bin/env node
/**
 * Builds the Cookbook plugin ($:/plugins/mblackman/cookbook):
 * Minifies embedded CSS in the output artifacts (build/cookbook.tid,
 * build/cookbook-plugin.json, and dist/cookbook-plugin.json) using esbuild
 * without ever modifying source files on disk.
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const esbuild = require("esbuild");

const ROOT_DIR = path.resolve(__dirname, "..");
const BUILD_DIR = path.join(ROOT_DIR, "build");
const DIST_DIR = path.join(ROOT_DIR, "dist");

/**
 * Matches TiddlyWiki macro, transclusion, pragma, or widget syntax that must
 * never be fed to a static CSS parser/minifier.
 */
const WIKITEXT_SYNTAX_RE =
  /<<|\{\{|\\(?:define|procedure|function|widget|rules|import)\b|<\$[a-z]/i;

function hasWikiTextSyntax(source) {
  return typeof source === "string" && WIKITEXT_SYNTAX_RE.test(source);
}

function minifyCss(source) {
  return esbuild
    .transformSync(source, { loader: "css", minify: true })
    .code.trim();
}

function shouldMinifyCssTiddler(title, fields, warn = console.warn) {
  if (!fields || fields.type !== "text/css" || typeof fields.text !== "string") {
    return false;
  }
  if (hasWikiTextSyntax(fields.text)) {
    warn(
      `[build-plugin] Skipping CSS minification for "${title}": detected TiddlyWiki macro/transclusion/pragma syntax inside text/css tiddler. Use type: text/vnd.tiddlywiki for templated stylesheets.`
    );
    return false;
  }
  return true;
}

function minifyPluginTiddlers(pluginObj, options = {}) {
  const warn = typeof options.warn === "function" ? options.warn : console.warn;
  if (!pluginObj || typeof pluginObj.text !== "string") {
    return pluginObj;
  }
  const payload = JSON.parse(pluginObj.text);
  if (payload && payload.tiddlers && typeof payload.tiddlers === "object") {
    for (const [title, fields] of Object.entries(payload.tiddlers)) {
      if (shouldMinifyCssTiddler(title, fields, warn)) {
        payload.tiddlers[title] = {
          ...fields,
          text: minifyCss(fields.text),
        };
      }
    }
  }
  return {
    ...pluginObj,
    text: JSON.stringify(payload),
  };
}

function updateTidBody(tidContent, newBody) {
  const crlfIdx = tidContent.indexOf("\r\n\r\n");
  if (crlfIdx !== -1) {
    return tidContent.slice(0, crlfIdx + 4) + newBody;
  }
  const lfIdx = tidContent.indexOf("\n\n");
  if (lfIdx !== -1) {
    return tidContent.slice(0, lfIdx + 2) + newBody;
  }
  return tidContent;
}

function main() {
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  execSync(
    "npx cross-env TIDDLYWIKI_PLUGIN_PATH=plugins tiddlywiki demo --output build --build cookbook",
    { stdio: "inherit", cwd: ROOT_DIR }
  );

  const rawJsonPath = path.join(BUILD_DIR, "cookbook-plugin.json");
  const rawTidPath = path.join(BUILD_DIR, "cookbook.tid");

  if (fs.existsSync(rawJsonPath)) {
    const rawPlugin = JSON.parse(fs.readFileSync(rawJsonPath, "utf8"));
    const minifiedPlugin = Array.isArray(rawPlugin)
      ? rawPlugin.map(minifyPluginTiddlers)
      : minifyPluginTiddlers(rawPlugin);

    fs.writeFileSync(
      rawJsonPath,
      JSON.stringify(minifiedPlugin, null, 2),
      "utf8"
    );

    const dragDropBundle = Array.isArray(minifiedPlugin)
      ? minifiedPlugin
      : [minifiedPlugin];
    fs.writeFileSync(
      path.join(DIST_DIR, "cookbook-plugin.json"),
      JSON.stringify(dragDropBundle, null, 2),
      "utf8"
    );

    const primaryPlugin = dragDropBundle[0];
    if (
      primaryPlugin &&
      typeof primaryPlugin.text === "string" &&
      fs.existsSync(rawTidPath)
    ) {
      const tidContent = fs.readFileSync(rawTidPath, "utf8");
      fs.writeFileSync(
        rawTidPath,
        updateTidBody(tidContent, primaryPlugin.text),
        "utf8"
      );
    }
  }

  console.log(
    "Built build/cookbook.tid, build/cookbook-plugin.json, and dist/cookbook-plugin.json"
  );
}

if (require.main === module) {
  main();
}

module.exports = {
  main,
  hasWikiTextSyntax,
  shouldMinifyCssTiddler,
  minifyCss,
  minifyPluginTiddlers,
  updateTidBody,
};
