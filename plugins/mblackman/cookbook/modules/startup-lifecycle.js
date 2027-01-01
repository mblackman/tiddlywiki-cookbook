/*\
title: $:/plugins/mblackman/cookbook/modules/startup-lifecycle.js
type: application/javascript
module-type: startup

Lifecycle hooks for Cookbook:
- Cleans up stale $:/temp/recipe/editor/<bucket>/<draftKey> tiddlers when drafts are saved, deleted, or cancelled.
- Cascades Recipe renames across CookLog.recipe fields, parent Recipe.ingredients links, and $:/temp/recipe/<bucket>/<key> runtime state.
\*/
(function () {
  "use strict";

  exports.name = "cookbook-lifecycle";
  exports.after = ["startup"];
  exports.synchronous = true;

  var EDITOR_TEMP_PREFIX = "$:/temp/recipe/editor/";
  var EDITOR_TEMP_BUCKETS = [
    "ing-mode",
    "rev",
    "row",
    "equip",
    "quick-ing",
    "paste",
    "undo-ing",
    "show-raw",
  ];
  var RUNTIME_TEMP_BUCKETS = [
    "scale",
    "scale-input",
    "cookmode",
    "mise",
    "steps",
    "stepmode",
    "hide-done",
    "quicklog",
    "quicklog-open",
  ];

  function encodeRecipeKey(title) {
    return String(title || "").replace(/%/g, "%25").replace(/\//g, "%2F");
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function hasTag(tiddler, tagName) {
    if (!tiddler || !tiddler.fields || !tiddler.fields.tags) {
      return false;
    }
    var tags = tiddler.fields.tags;
    if (Array.isArray(tags)) {
      return tags.indexOf(tagName) !== -1;
    }
    if (typeof tags === "string") {
      return $tw.utils.parseStringArray(tags).indexOf(tagName) !== -1;
    }
    return false;
  }

  function cleanupDraftEditorTemps(wiki, draftTitle) {
    if (!wiki || !draftTitle) {
      return;
    }
    var candidates = wiki.filterTiddlers(
      "[all[tiddlers]prefix[" + EDITOR_TEMP_PREFIX + "]]"
    );
    if (candidates.length === 0) {
      return;
    }
    var draftKey = encodeRecipeKey(draftTitle);
    for (var b = 0; b < EDITOR_TEMP_BUCKETS.length; b++) {
      var exact = EDITOR_TEMP_PREFIX + EDITOR_TEMP_BUCKETS[b] + "/" + draftKey;
      var sub = exact + "/";
      for (var i = 0; i < candidates.length; i++) {
        var t = candidates[i];
        if (t === exact || t.indexOf(sub) === 0) {
          wiki.deleteTiddler(t);
        }
      }
    }
  }

  function cleanupRecipeRuntimeTemps(wiki, recipeTitle) {
    if (!wiki || !recipeTitle) {
      return;
    }
    var candidates = wiki.filterTiddlers(
      "[all[tiddlers]prefix[$:/temp/recipe/]]"
    );
    if (candidates.length === 0) {
      return;
    }
    var recipeKey = encodeRecipeKey(recipeTitle);
    for (var b = 0; b < RUNTIME_TEMP_BUCKETS.length; b++) {
      var exact = "$:/temp/recipe/" + RUNTIME_TEMP_BUCKETS[b] + "/" + recipeKey;
      var sub = exact + "/";
      for (var i = 0; i < candidates.length; i++) {
        var t = candidates[i];
        if (t === exact || t.indexOf(sub) === 0) {
          wiki.deleteTiddler(t);
        }
      }
    }
  }

  function replaceIngredientLinks(ingredientsText, oldTitle, newTitle) {
    if (!ingredientsText || typeof ingredientsText !== "string") {
      return ingredientsText;
    }
    var escaped = escapeRegExp(oldTitle);
    var pattern = new RegExp(
      "\\[\\[((?:[^\\]|]+\\|)?)(" + escaped + ")\\]\\]",
      "g"
    );
    return ingredientsText.replace(pattern, function (_match, labelPrefix) {
      return "[[" + labelPrefix + newTitle + "]]";
    });
  }

  function cascadeRecipeRename(wiki, oldTitle, newTitle) {
    if (!wiki || !oldTitle || !newTitle || oldTitle === newTitle) {
      return;
    }

    // (a) Update `recipe` field on all CookLog tiddlers referencing oldTitle
    var cookLogs = wiki.filterTiddlers("[tag[CookLog]]");
    for (var i = 0; i < cookLogs.length; i++) {
      var logTiddler = wiki.getTiddler(cookLogs[i]);
      if (logTiddler && logTiddler.fields.recipe === oldTitle) {
        wiki.addTiddler(new $tw.Tiddler(logTiddler, { recipe: newTitle }));
      }
    }

    // (b) Update [[oldTitle]] and [[Label|oldTitle]] in ingredients field of other Recipes
    var recipes = wiki.filterTiddlers("[tag[Recipe]]");
    for (var j = 0; j < recipes.length; j++) {
      var recTitle = recipes[j];
      if (recTitle === oldTitle || recTitle === newTitle) {
        continue;
      }
      var recTiddler = wiki.getTiddler(recTitle);
      if (recTiddler && typeof recTiddler.fields.ingredients === "string") {
        var origIng = recTiddler.fields.ingredients;
        var nextIng = replaceIngredientLinks(origIng, oldTitle, newTitle);
        if (nextIng !== origIng) {
          wiki.addTiddler(new $tw.Tiddler(recTiddler, { ingredients: nextIng }));
        }
      }
    }

    // (c) Move runtime $:/temp/recipe/<bucket>/<oldKey>(/...) to <newKey>(/...)
    var oldKey = encodeRecipeKey(oldTitle);
    var newKey = encodeRecipeKey(newTitle);
    for (var b = 0; b < RUNTIME_TEMP_BUCKETS.length; b++) {
      var bucketPrefix = "$:/temp/recipe/" + RUNTIME_TEMP_BUCKETS[b] + "/";
      var oldExact = bucketPrefix + oldKey;
      var oldSub = oldExact + "/";
      var newExact = bucketPrefix + newKey;
      var candidates = wiki.filterTiddlers(
        "[all[tiddlers]prefix[" + bucketPrefix + "]]"
      );
      for (var k = 0; k < candidates.length; k++) {
        var tempTitle = candidates[k];
        var targetTitle = null;
        if (tempTitle === oldExact) {
          targetTitle = newExact;
        } else if (tempTitle.indexOf(oldSub) === 0) {
          targetTitle = newExact + tempTitle.slice(oldExact.length);
        }
        if (targetTitle && targetTitle !== tempTitle) {
          var tempTiddler = wiki.getTiddler(tempTitle);
          if (tempTiddler) {
            wiki.addTiddler(
              new $tw.Tiddler(tempTiddler, { title: targetTitle })
            );
            wiki.deleteTiddler(tempTitle);
          }
        }
      }
    }
  }

  exports.startup = function () {
    if (
      typeof $tw === "undefined" ||
      !$tw ||
      !$tw.hooks ||
      typeof $tw.hooks.addHook !== "function"
    ) {
      return;
    }

    $tw.hooks.addHook("th-saving-tiddler", function (newTiddler, draftTiddler) {
      if (!newTiddler || !newTiddler.fields) {
        return newTiddler;
      }
      var draftTitle =
        draftTiddler && draftTiddler.fields && draftTiddler.fields.title;
      var oldTitle =
        (draftTiddler &&
          draftTiddler.fields &&
          draftTiddler.fields["draft.of"]) ||
        newTiddler.fields["draft.of"];
      var newTitle = newTiddler.fields.title;
      var isRecipe =
        hasTag(newTiddler, "Recipe") || hasTag(draftTiddler, "Recipe");

      if (draftTitle) {
        cleanupDraftEditorTemps($tw.wiki, draftTitle);
      }
      if (
        isRecipe &&
        oldTitle &&
        newTitle &&
        oldTitle !== newTitle
      ) {
        cascadeRecipeRename($tw.wiki, oldTitle, newTitle);
      }
      return newTiddler;
    });

    $tw.hooks.addHook("th-deleting-tiddler", function (tiddler) {
      if (tiddler && tiddler.fields) {
        if (tiddler.fields["draft.of"]) {
          cleanupDraftEditorTemps($tw.wiki, tiddler.fields.title);
        } else if (hasTag(tiddler, "Recipe")) {
          cleanupRecipeRuntimeTemps($tw.wiki, tiddler.fields.title);
        }
      }
      return tiddler;
    });

    if ($tw.wiki && typeof $tw.wiki.addEventListener === "function") {
      $tw.wiki.addEventListener("change", function (changes) {
        if (!changes) {
          return;
        }
        var deletedTitles = [];
        for (var title in changes) {
          if (
            Object.prototype.hasOwnProperty.call(changes, title) &&
            changes[title] &&
            changes[title].deleted &&
            title.indexOf("$:/temp/") !== 0 &&
            !$tw.wiki.tiddlerExists(title)
          ) {
            deletedTitles.push(title);
          }
        }
        if (deletedTitles.length === 0) {
          return;
        }
        var hasEditorTemps =
          $tw.wiki.filterTiddlers(
            "[all[tiddlers]prefix[" + EDITOR_TEMP_PREFIX + "]limit[1]]"
          ).length > 0;
        if (!hasEditorTemps) {
          return;
        }
        for (var i = 0; i < deletedTitles.length; i++) {
          cleanupDraftEditorTemps($tw.wiki, deletedTitles[i]);
        }
      });
    }
  };
})();
