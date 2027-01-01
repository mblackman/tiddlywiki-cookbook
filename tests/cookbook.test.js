const fs = require("fs");
const path = require("path");
const { TiddlyWiki } = require("tiddlywiki");
const {
  main: buildPluginMain,
  hasWikiTextSyntax,
  shouldMinifyCssTiddler,
  minifyCss,
  minifyPluginTiddlers,
} = require("../scripts/build-plugin");

const ROOT_DIR = path.resolve(__dirname, "..");

describe("Cookbook Plugin ($:/plugins/mblackman/cookbook)", () => {
  let $tw;

  beforeAll(() => {
    process.env.TIDDLYWIKI_PLUGIN_PATH = path.join(ROOT_DIR, "plugins");
    $tw = TiddlyWiki();
    $tw.boot.argv = [path.join(ROOT_DIR, "demo")];
    $tw.boot.boot();
    global.$tw = $tw;
    if ($tw.syncer) {
      if ($tw.syncer.pollTimerId) {
        clearInterval($tw.syncer.pollTimerId);
      }
      $tw.syncer.syncadaptor = { isReady: () => false };
    }
  });

  afterAll(() => {
    delete global.$tw;
  });

  function renderWithGlobals(wikitext, variables = {}) {
    const wrapped = [
      "\\import [[$:/plugins/mblackman/cookbook/procedures]]",
      "\\import [[$:/plugins/mblackman/cookbook/procedures-capture]]",
      "\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]",
      wikitext,
    ].join("\n");
    return $tw.wiki.renderText("text/html", "text/vnd.tiddlywiki", wrapped, {
      variables,
    });
  }

  function renderPlainWithGlobals(wikitext, variables = {}) {
    const wrapped = [
      "\\import [[$:/plugins/mblackman/cookbook/procedures]]",
      "\\import [[$:/plugins/mblackman/cookbook/procedures-capture]]",
      "\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]",
      wikitext,
    ].join("\n");
    return $tw.wiki
      .renderText("text/plain", "text/vnd.tiddlywiki", wrapped, { variables })
      .trim();
  }

  function renderTiddlerBody(title) {
    return $tw.wiki.renderTiddler("text/html", "$:/core/ui/ViewTemplate/body", {
      variables: {
        currentTiddler: title,
        storyTiddler: title,
      },
    });
  }

  function renderTiddlerEditBody(title) {
    return $tw.wiki.renderTiddler("text/html", "$:/core/ui/EditTemplate/body", {
      variables: {
        currentTiddler: title,
        storyTiddler: title,
      },
    });
  }

  test("loads plugin manifest with >=5.4.0 baseline and no external dependencies", () => {
    const pluginTiddler = $tw.wiki.getTiddler("$:/plugins/mblackman/cookbook");
    expect(pluginTiddler).toBeDefined();
    expect(pluginTiddler.fields.name).toBe("Cookbook");
    expect(pluginTiddler.fields["core-version"]).toBe(">=5.4.0");
    expect(pluginTiddler.fields.version).toBe(require("../package.json").version);
    expect(pluginTiddler.fields["plugin-type"]).toBe("plugin");
    expect(pluginTiddler.fields.dependents || []).toEqual([]);
    expect(pluginTiddler.fields.list).toEqual(["readme", "config", "tree"]);
  });

  test("registers all expected shadow tiddlers", () => {
    const expectedShadows = [
      "$:/plugins/mblackman/cookbook/readme",
      "$:/plugins/mblackman/cookbook/config",
      "$:/plugins/mblackman/cookbook/tree",
      "$:/plugins/mblackman/cookbook/dashboard",
      "$:/plugins/mblackman/cookbook/procedures",
      "$:/plugins/mblackman/cookbook/procedures-capture",
      "$:/plugins/mblackman/cookbook/procedures-testing",
      "$:/plugins/mblackman/cookbook/images/cookbook-icon",
      "$:/plugins/mblackman/cookbook/images/new-recipe-icon",
      "$:/plugins/mblackman/cookbook/styles/suite-tokens",
      "$:/plugins/mblackman/cookbook/styles/index",
      "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe",
      "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-quicklog",
      "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-cooklogs",
      "$:/plugins/mblackman/cookbook/ui/ViewTemplate/cooklog",
      "$:/plugins/mblackman/cookbook/ui/EditTemplate/recipe",
      "$:/plugins/mblackman/cookbook/ui/EditTemplate/cooklog",
      "$:/plugins/mblackman/cookbook/ui/sidebar-tab",
      "$:/plugins/mblackman/cookbook/ui/toolbar-button",
      "$:/plugins/mblackman/cookbook/ui/Buttons/new-recipe",
      "$:/plugins/mblackman/cookbook/ui/KeyboardShortcuts/new-recipe",
      "$:/plugins/mblackman/cookbook/modules/startup-lifecycle.js",
      "$:/config/ViewTemplateBodyFilters/recipe",
      "$:/config/EditTemplateBodyFilters/recipe",
      "$:/config/flibbles/relink/fields/recipe",
      "$:/config/flibbles/relink/fields/ingredients",
      "$:/config/flibbles/relink/fields/equipment",
      "$:/config/shortcuts/cookbook-new-recipe",
      "$:/config/ShortcutInfo/cookbook-new-recipe",
    ];

    for (const title of expectedShadows) {
      expect($tw.wiki.isShadowTiddler(title)).toBe(true);
    }
  });

  test("enforces 3-Tier Suite Design System CSS contract (MASTER.md)", () => {
    const suiteTokens = $tw.wiki.getTiddler(
      "$:/plugins/mblackman/cookbook/styles/suite-tokens"
    );
    const indexStyles = $tw.wiki.getTiddler(
      "$:/plugins/mblackman/cookbook/styles/index"
    );

    expect(suiteTokens.fields.type).toBe("text/vnd.tiddlywiki");
    expect(suiteTokens.fields.tags).toContain("$:/tags/Stylesheet");
    expect(suiteTokens.fields.text).toContain(":where(:root, .tc-page-container)");
    expect(suiteTokens.fields.text).toContain("color-mix(in oklab,");
    expect(suiteTokens.fields.text).toContain("--suite-border-control:");
    expect(suiteTokens.fields.text).toContain("color-scheme: {{{ [{$:/palette}get[color-scheme]match[dark]then[dark]else[light]] }}};");
    expect(suiteTokens.fields.text).toContain("accent-color: var(--suite-accent);");
    expect(suiteTokens.fields.text).toContain('data-suite-density="touch"');

    expect(indexStyles.fields.type).toBe("text/css");
    expect(indexStyles.fields.tags).toContain("$:/tags/Stylesheet");
    expect(indexStyles.fields.text).not.toContain("<<colour");
    expect(indexStyles.fields.text).toContain("--cb-surface-card: var(--suite-surface-card)");
    expect(indexStyles.fields.text).toContain("container: suite-view / inline-size");
    expect(indexStyles.fields.text).toContain("@container suite-view (max-width: 640px)");
    expect(indexStyles.fields.text).toContain("@container suite-view (max-width: 420px)");
    expect(indexStyles.fields.text).toContain("@container (width < 600px)");
    expect(indexStyles.fields.text).toContain("font-variant-numeric: tabular-nums");
    expect(indexStyles.fields.text).toContain("@media (forced-colors: active)");
    expect(indexStyles.fields.text).toContain(":hover:not(:disabled, [aria-disabled=\"true\"])");
  });

  test("computes f.scale-Factor and f.scale-Qty across integers, decimals, fractions, and mixed numbers", () => {
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Factor[4],[6]] }}}")
    ).toBe("1.5");
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Factor[4],[]] }}}")
    ).toBe("1");

    // Integer scaling
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[400],[1.5]] }}}")
    ).toBe("600");

    // Simple fraction scaling
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[1/2],[1]] }}}")
    ).toBe("0.5");
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[1/2],[2]] }}}")
    ).toBe("1");
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[1/2],[0.5]] }}}")
    ).toBe("0.25");

    // Mixed number scaling
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[1 1/2],[2]] }}}")
    ).toBe("3");
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[2 1/4],[0.5]] }}}")
    ).toBe("1.13");

    // Repeating fraction rounded to 2 decimal places
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty[1/3],[1]] }}}")
    ).toBe("0.33");
  });

  test("renders <<ing>> procedure with live scaling and ephemeral mise en place state", () => {
    const recipeTitle = "Crisis-Proof Cast Iron Pan Pizza";
    const scaleTiddler = `$:/temp/recipe/scale/${recipeTitle}`;
    const miseTiddler = `$:/temp/recipe/mise/${recipeTitle}/[[Bread Flour]]400`;

    try {
      // Default 1x scale, unchecked
      const html1x = renderWithGlobals(
        '<<ing qty="400" unit="g" item="[[Bread Flour]]" note="sifted">>',
        { currentTiddler: recipeTitle, storyTiddler: recipeTitle }
      );
      expect(html1x).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">400</strong>');
      expect(html1x).toContain("tw-recipe-ing-active");
      expect(html1x).toContain("(sifted)");

      // Set 1.5x scale and mark mise en place done
      $tw.wiki.addTiddler({ title: scaleTiddler, text: "1.5" });
      $tw.wiki.addTiddler({ title: miseTiddler, status: "done" });

      const html15x = renderWithGlobals(
        '<<ing qty="400" unit="g" item="[[Bread Flour]]" note="sifted">>',
        { currentTiddler: recipeTitle, storyTiddler: recipeTitle }
      );
      expect(html15x).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">600</strong>');
      expect(html15x).toContain("tw-recipe-ing-done");
    } finally {
      $tw.wiki.deleteTiddler(scaleTiddler);
      $tw.wiki.deleteTiddler(miseTiddler);
    }
  });

  test("routes Recipe and CookLog tiddlers via ViewTemplateBody cascade", () => {
    const recipeHtml = renderTiddlerBody("Crisis-Proof Cast Iron Pan Pizza");
    expect(recipeHtml).toContain("tw-recipe-container");
    expect(recipeHtml).toContain("Serious Eats Foolproof Pan Pizza");
    expect(recipeHtml).toContain("Dough (70% Hydration)");
    expect(recipeHtml).toContain("Pinned Kitchen Notes &amp; Tweaks");
    expect(recipeHtml).toContain("Cooked 1× (Last: 2026-10-25)");

    const cookLogHtml = renderTiddlerBody(
      "CookLog: Crisis-Proof Cast Iron Pan Pizza (2026-10-25)"
    );
    expect(cookLogHtml).toContain("tw-cooklog-view");
    expect(cookLogHtml).toContain("Crispiest frico edge yet");
    expect(cookLogHtml).toContain("Keep the 3.5g yeast adjustment");
  });

  test("switches Recipe ViewTemplate into touch density when Cook Mode is active and scales yield", () => {
    const recipeTitle = "Crisis-Proof Cast Iron Pan Pizza";
    const scaleTiddler = `$:/temp/recipe/scale/${recipeTitle}`;
    const cookModeTiddler = `$:/temp/recipe/cookmode/${recipeTitle}`;

    try {
      $tw.wiki.addTiddler({ title: scaleTiddler, text: "2" });
      $tw.wiki.addTiddler({ title: cookModeTiddler, text: "yes" });

      const html = renderTiddlerBody(recipeTitle);
      expect(html).toContain('data-suite-density="touch"');
      expect(html).toContain("tw-recipe-cookmode-on");
      expect(html).toContain("Exit Cook Mode");
      expect(html).toContain("Yield (2×)");
      expect(html).toContain("4 10-inch pizzas");
      // 400g flour * 2 = 800g
      expect(html).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">800</strong>');
      // 1/2 tsp oregano * 2 = 1 tsp
      expect(html).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">1</strong>');
    } finally {
      $tw.wiki.deleteTiddler(scaleTiddler);
      $tw.wiki.deleteTiddler(cookModeTiddler);
    }
  });

  test("displays sub-recipe component backlinks when a Recipe is linked inside another Recipe", () => {
    const subRecipeHtml = renderTiddlerBody("Crushed San Marzano Tomatoes");
    expect(subRecipeHtml).toContain("Used as a component in:");
    expect(subRecipeHtml).toContain("Crisis-Proof Cast Iron Pan Pizza");
  });

  test("renders Cookbook Dashboard and filters recipes by dish-type, status, and search query", () => {
    const filterState = "$:/temp/recipe/dashboard-filter";

    try {
      const fullDashboard = $tw.wiki.renderTiddler(
        "text/html",
        "$:/plugins/mblackman/cookbook/dashboard"
      );
      expect(fullDashboard).toContain("Crisis-Proof Cast Iron Pan Pizza");
      expect(fullDashboard).toContain("Crushed San Marzano Tomatoes");
      expect(fullDashboard).toContain("2026-10-25");

      // Filter by dish-type = Sauce
      $tw.wiki.addTiddler({
        title: filterState,
        "dish-type": "Sauce",
        status: "",
        search: "",
      });
      const sauceDashboard = $tw.wiki.renderTiddler(
        "text/html",
        "$:/plugins/mblackman/cookbook/dashboard"
      );
      const recipeTableSection = sauceDashboard.split("cookbook-logs-heading")[0];
      // Recipe table should show Crushed San Marzano Tomatoes and exclude Baking recipes
      expect(recipeTableSection).toContain("Crushed San Marzano Tomatoes");
      expect(recipeTableSection).not.toContain("Crisis-Proof Cast Iron Pan Pizza");

      // Filter by non-matching search query
      $tw.wiki.addTiddler({
        title: filterState,
        "dish-type": "",
        status: "",
        search: "nonexistent-dish-xyz",
      });
      const emptyDashboard = $tw.wiki.renderTiddler(
        "text/html",
        "$:/plugins/mblackman/cookbook/dashboard"
      );
      expect(emptyDashboard).toContain("No matching recipes found.");
    } finally {
      $tw.wiki.deleteTiddler(filterState);
    }
  });

  test("renders compact Sidebar Tool View for skinny columns and shares filter state", () => {
    const filterState = "$:/temp/recipe/dashboard-filter";

    try {
      const sidebarHtml = $tw.wiki.renderTiddler(
        "text/html",
        "$:/plugins/mblackman/cookbook/ui/sidebar-tab"
      );
      expect(sidebarHtml).toContain("tw-recipe-sidebar");
      expect(sidebarHtml).toContain('data-suite-density="compact"');
      expect(sidebarHtml).toContain("tw-recipe-sidebar-card");
      expect(sidebarHtml).toContain("Crisis-Proof Cast Iron Pan Pizza");
      expect(sidebarHtml).toContain("Crushed San Marzano Tomatoes");
      expect(sidebarHtml).toContain("Open Dashboard");

      $tw.wiki.addTiddler({
        title: filterState,
        "dish-type": "Baking",
        status: "",
        search: "",
      });
      const filteredSidebar = $tw.wiki.renderTiddler(
        "text/html",
        "$:/plugins/mblackman/cookbook/ui/sidebar-tab"
      );
      expect(filteredSidebar).toContain("Crisis-Proof Cast Iron Pan Pizza");
      expect(filteredSidebar).toContain("Clear Filters");
    } finally {
      $tw.wiki.deleteTiddler(filterState);
    }
  });

  test("action-Create-Recipe populates default equipment title list without filter syntax error", () => {
    const parser = $tw.wiki.parseText("text/vnd.tiddlywiki", "");
    const widgetNode = $tw.wiki.makeWidget(parser, {
      document: $tw.fakeDocument,
    });
    const container = $tw.fakeDocument.createElement("div");
    let capturedEvent = null;
    widgetNode.addEventListener("tm-new-tiddler", (event) => {
      capturedEvent = event;
      return false;
    });
    widgetNode.render(container, null);
    widgetNode.invokeActionString(
      "\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<<action-Create-Recipe>>",
      widgetNode,
      {}
    );

    expect(capturedEvent).not.toBeNull();
    expect(capturedEvent.paramObject.equipment).toBe(
      "[[Chef's Knife]] [[Large Skillet]]"
    );
    expect(capturedEvent.paramObject.equipment).not.toContain("Filter error");
  });

  test("routes Recipe and CookLog drafts via EditTemplateBody cascade with guided sections", () => {
    const recipeEditHtml = renderTiddlerEditBody(
      "Crisis-Proof Cast Iron Pan Pizza"
    );
    expect(recipeEditHtml).toContain("tw-recipe-editor");
    expect(recipeEditHtml).toContain("1. Classification, Status &amp; Rating");
    expect(recipeEditHtml).toContain("2. Timing, Oven &amp; Batch Yield");
    expect(recipeEditHtml).toContain("3. Equipment &amp; Cookware");
    expect(recipeEditHtml).toContain("4. Ingredients &amp; Mise en Place List");
    expect(recipeEditHtml).toContain("5. Step-by-Step Directions &amp; Notes");
    expect(recipeEditHtml).toContain(
      "6. Pinned Kitchen Tweaks &amp; Source Attribution"
    );
    expect(recipeEditHtml).toContain("tw-recipe-ing-editor-row");
    expect(recipeEditHtml).toContain("tw-recipe-ing-editor-section");
    expect(recipeEditHtml).toContain("tw-recipe-ing-cell-label");
    expect(recipeEditHtml).toContain("tw-recipe-ing-mobile-label");
    expect(recipeEditHtml).toContain("10-Inch Cast Iron Skillet");
    expect(recipeEditHtml).not.toContain("Filter error");

    const cookLogEditHtml = renderTiddlerEditBody(
      "CookLog: Crisis-Proof Cast Iron Pan Pizza (2026-10-25)"
    );
    expect(cookLogEditHtml).toContain("tw-cooklog-editor");
    expect(cookLogEditHtml).toContain("1. Cook Session Details");
    expect(cookLogEditHtml).toContain("2. Modifications, Verdict &amp; Next Time");
    expect(cookLogEditHtml).toContain("3. Detailed Tasting &amp; Process Notes");
    expect(cookLogEditHtml).toContain("tw-recipe-date-input-label");
    expect(cookLogEditHtml).not.toContain("Filter error");
  });

  test("evaluates ingredient builder helper functions (wrap/unwrap links, replace, swap, delete, extract names)", () => {
    expect(
      renderPlainWithGlobals(
        "<$let b='[[Bread Flour]]' p='Garlic'><$text text={{{ [f.unwrap-Link<b>] }}}/>|<$text text={{{ [f.wrap-Link<p>] }}}/></$let>"
      )
    ).toBe("Bread Flour|[[Garlic]]");

    expect(
      renderPlainWithGlobals(
        "<$let q='2' u='tbsp' i='Olive Oil' n='extra virgin'><$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/></$let>"
      )
    ).toBe("2 | tbsp | [[Olive Oil]] | extra virgin");

    const sampleLines = "# Dough\n400 | g | [[Bread Flour]] | sifted\n10 | g | [[Sea Salt]] |";
    expect(
      renderPlainWithGlobals(
        "<$text text={{{ [f.replace-Line<sample>,[2],<newLine>] }}}/>",
        { sample: sampleLines, newLine: "500 | g | [[Bread Flour]] | sifted" }
      )
    ).toBe("# Dough\n500 | g | [[Bread Flour]] | sifted\n10 | g | [[Sea Salt]] |");

    expect(
      renderPlainWithGlobals(
        "<$text text={{{ [f.swap-Lines<sample>,[2],[3]] }}}/>",
        { sample: sampleLines }
      )
    ).toBe("# Dough\n10 | g | [[Sea Salt]] |\n400 | g | [[Bread Flour]] | sifted");

    expect(
      renderPlainWithGlobals(
        "<$text text={{{ [f.delete-Line<sample>,[1]] }}}/>",
        { sample: sampleLines }
      )
    ).toBe("400 | g | [[Bread Flour]] | sifted\n10 | g | [[Sea Salt]] |");

    expect(
      renderPlainWithGlobals(
        "<$text text={{{ [f.recipe-Ingredient-Names<sample>] +[join[, ]] }}}/>",
        { sample: sampleLines }
      )
    ).toBe("Bread Flour, Sea Salt");
  });

  test("preserves ingredient row input DOM nodes across keystrokes and toggles bulk text mode", () => {
    const draftTitle = "Draft of 'Test Recipe Editor'";
    const modeState = `$:/temp/recipe/editor/ing-mode/${draftTitle}`;

    try {
      $tw.wiki.addTiddler({
        title: draftTitle,
        tags: "Recipe",
        ingredients: "400 | g | [[Bread Flour]] | sifted\n280 | g | [[Warm Water]] |",
      });

      const parser = $tw.wiki.parseTiddler(
        "$:/plugins/mblackman/cookbook/ui/EditTemplate/recipe"
      );
      const widgetNode = $tw.wiki.makeWidget(parser, {
        document: $tw.fakeDocument,
        variables: { currentTiddler: draftTitle, storyTiddler: draftTitle },
      });
      const container = $tw.fakeDocument.createElement("div");
      widgetNode.render(container, null);

      function findQtyInputs(node, acc = []) {
        if (
          node.parseTreeNode &&
          node.parseTreeNode.type === "edit-text" &&
          node.editField === "qty" &&
          node.editTitle &&
          node.editTitle.startsWith("$:/temp/recipe/editor/row/")
        ) {
          acc.push(node);
        }
        (node.children || []).forEach((c) => findQtyInputs(c, acc));
        return acc;
      }

      const qtyWidgets = findQtyInputs(widgetNode);
      expect(qtyWidgets.length).toBe(2);
      const firstQtyDom = qtyWidgets[0].engine.domNode;
      expect(firstQtyDom.value).toBe("400");

      // Simulate typing "45" then "450" into first ingredient row Qty
      firstQtyDom.value = "45";
      qtyWidgets[0].engine.handleInputEvent({});
      const rowTempTitle = qtyWidgets[0].editTitle;
      widgetNode.refresh({
        [draftTitle]: { modified: true },
        [rowTempTitle]: { modified: true },
      });

      expect(findQtyInputs(widgetNode)[0].engine.domNode).toBe(firstQtyDom);
      expect($tw.wiki.getTiddler(draftTitle).fields.ingredients).toBe(
        "45 | g | [[Bread Flour]] | sifted\n280 | g | [[Warm Water]] |"
      );

      firstQtyDom.value = "450";
      qtyWidgets[0].engine.handleInputEvent({});
      widgetNode.refresh({
        [draftTitle]: { modified: true },
        [rowTempTitle]: { modified: true },
      });

      expect(findQtyInputs(widgetNode)[0].engine.domNode).toBe(firstQtyDom);
      expect($tw.wiki.getTiddler(draftTitle).fields.ingredients).toBe(
        "450 | g | [[Bread Flour]] | sifted\n280 | g | [[Warm Water]] |"
      );

      // Toggle Bulk Text mode
      $tw.wiki.addTiddler({ title: modeState, text: "bulk" });
      const bulkHtml = renderTiddlerEditBody(draftTitle);
      expect(bulkHtml).toContain("tw-recipe-ing-bulk-box");
      expect(bulkHtml).toContain("Pipe Syntax Format:");
    } finally {
      $tw.wiki.deleteTiddler(draftTitle);
      $tw.wiki.deleteTiddler(modeState);
      const leakedRows = $tw.wiki.filterTiddlers(
        "[all[tiddlers]prefix[$:/temp/recipe/editor/]]"
      );
      for (const t of leakedRows) {
        $tw.wiki.deleteTiddler(t);
      }
    }
  });

  test("P0 #1: equip-Add-Custom appends to existing equipment instead of wiping it", () => {
    const draftTitle = "Draft of 'Equip Test Recipe'";
    const draftKey = renderPlainWithGlobals("{{{ [f.recipe-Key<t>] }}}", {
      t: draftTitle,
    });
    const equipTemp = `$:/temp/recipe/editor/equip/${draftKey}`;

    try {
      $tw.wiki.addTiddler({
        title: draftTitle,
        tags: "Recipe",
        equipment: "[[10-Inch Cast Iron Skillet]] [[Digital Kitchen Scale]]",
      });
      $tw.wiki.addTiddler({ title: equipTemp, text: "Dutch Oven" });

      const parser = $tw.wiki.parseText("text/vnd.tiddlywiki", "");
      const widgetNode = $tw.wiki.makeWidget(parser, {
        document: $tw.fakeDocument,
        variables: { currentTiddler: draftTitle, storyTiddler: draftTitle },
      });
      widgetNode.render($tw.fakeDocument.createElement("div"), null);
      widgetNode.invokeActionString(
        `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<$tiddler tiddler="${draftTitle}"><<equip-Add-Custom>></$tiddler>`,
        widgetNode,
        {}
      );

      const updated = $tw.wiki.getTiddler(draftTitle).fields.equipment;
      expect($tw.utils.parseStringArray(updated)).toEqual([
        "10-Inch Cast Iron Skillet",
        "Digital Kitchen Scale",
        "Dutch Oven",
      ]);
      expect($tw.wiki.tiddlerExists(equipTemp)).toBe(false);
    } finally {
      $tw.wiki.deleteTiddler(draftTitle);
      $tw.wiki.deleteTiddler(equipTemp);
    }
  });

  test("P0 #2 & wet-hand fix: <<ing>> escapes HTML/WikiText and renders sub-recipe link outside checkbox", () => {
    const recipeTitle = "Crisis-Proof Cast Iron Pan Pizza";

    // Plain ingredient with raw HTML / WikiText in unit, item, and note must NOT inject HTML
    const safeHtml = renderWithGlobals(
      '<<ing qty="1" unit="<b>tbsp</b>" item="[[Salt]]" note="<img src=x onerror=alert(1)> //italic//">>',
      { currentTiddler: recipeTitle, storyTiddler: recipeTitle }
    );
    expect(safeHtml).not.toContain("<b>tbsp</b>");
    expect(safeHtml).not.toContain("<img ");
    expect(safeHtml).toContain("&lt;b&gt;tbsp&lt;/b&gt;");
    expect(safeHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(safeHtml).not.toContain("tw-recipe-ing-sublink");

    // Existing sub-recipe tiddler renders label inside <label> (no <a> inside <label>) and sibling ↗ link outside <label>
    const subRecipeHtml = renderWithGlobals(
      '<<ing qty="1" unit="cup" item="[[San Marzano|Crushed San Marzano Tomatoes]]" note="crushed">>',
      { currentTiddler: recipeTitle, storyTiddler: recipeTitle }
    );
    const labelMatch = subRecipeHtml.match(/<label[^>]*>[\s\S]*?<\/label>/);
    expect(labelMatch).not.toBeNull();
    expect(labelMatch[0]).not.toContain("<a ");
    expect(labelMatch[0]).toContain("San Marzano");
    // Sibling link outside label
    const afterLabel = subRecipeHtml.slice(
      subRecipeHtml.indexOf("</label>") + "</label>".length
    );
    expect(afterLabel).toContain("tw-recipe-ing-sublink");
    expect(afterLabel).toContain('title="Crushed San Marzano Tomatoes"');
    expect(afterLabel).toContain("↗");
  });

  test("P1 #7 & #8: f.recipe-Key encodes % and /, and transcluded <<ing>> scales/tracks by currentTiddler", () => {
    expect(
      renderPlainWithGlobals("{{{ [f.recipe-Key[Pizza/Dough 100%]] }}}")
    ).toBe("Pizza%2FDough 100%25");

    const recA = "Pizza/Base";
    const recB = "Pizza";
    const keyA = "Pizza%2FBase";
    const scaleA = `$:/temp/recipe/scale/${keyA}`;
    const miseA = `$:/temp/recipe/mise/${keyA}/row-1`;
    const scaleStory = "$:/temp/recipe/scale/Meal Plan";

    try {
      $tw.wiki.addTiddler({ title: scaleA, text: "2" });
      $tw.wiki.addTiddler({ title: scaleStory, text: "3" });
      $tw.wiki.addTiddler({ title: miseA, status: "done" });

      // Transcluded inside "Meal Plan": must read currentTiddler ("Pizza/Base" -> 2x), NOT storyTiddler ("Meal Plan" -> 3x)
      const htmlA = renderWithGlobals(
        '<<ing qty="1/2" unit="cup" item="[[Water]]" key="row-1">>',
        { currentTiddler: recA, storyTiddler: "Meal Plan" }
      );
      expect(htmlA).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">1</strong>');
      expect(htmlA).toContain("tw-recipe-ing-done");

      // Sibling recipe "Pizza" must remain untouched (1x, unchecked)
      const htmlB = renderWithGlobals(
        '<<ing qty="1/2" unit="cup" item="[[Water]]" key="row-1">>',
        { currentTiddler: recB, storyTiddler: "Meal Plan" }
      );
      expect(htmlB).toContain('<strong class="tw-recipe-ing-qty suite-tabular-nums">½</strong>');
      expect(htmlB).toContain("tw-recipe-ing-active");
    } finally {
      $tw.wiki.deleteTiddler(scaleA);
      $tw.wiki.deleteTiddler(miseA);
      $tw.wiki.deleteTiddler(scaleStory);
    }
  });

  test("P1 #9: f.clean-Scale-Factor, f.scale-Factor, and f.scale-Qty handle Unicode fractions, NBSP, ranges, and invalid inputs", () => {
    // f.clean-Scale-Factor
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[1.5]] }}}")).toBe("1.5");
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[0]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[-2]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[abc]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[Infinity]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.clean-Scale-Factor[]] }}}")).toBe("1");

    // f.scale-Factor guards
    expect(renderPlainWithGlobals("{{{ [f.scale-Factor[0],[4]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Factor[],[4]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Factor[abc],[4]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Factor[4],[-2]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Factor[4],[0]] }}}")).toBe("1");

    // Unicode fractions & NBSP
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[½],[2]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1½],[2]] }}}")).toBe("3");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1 ½],[2]] }}}")).toBe("3");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[¼],[4]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[¾],[2]] }}}")).toBe("1.5");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅓],[3]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅔],[3]] }}}")).toBe("2");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅛],[8]] }}}")).toBe("1");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅜],[8]] }}}")).toBe("3");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅝],[8]] }}}")).toBe("5");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[⅞],[8]] }}}")).toBe("7");
    expect(
      renderPlainWithGlobals("{{{ [f.scale-Qty<q>,[2]] }}}", { q: "1\u00a01/2" })
    ).toBe("3");

    // Non-numeric / ranges / invalid fractions pass through unchanged (trimmed)
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[pinch],[2]] }}}")).toBe("pinch");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[to taste],[1]] }}}")).toBe("to taste");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[2-3],[2]] }}}")).toBe("2-3");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1 to 2],[2]] }}}")).toBe("1 to 2");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1/0],[1]] }}}")).toBe("1/0");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1/],[1]] }}}")).toBe("1/");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[1/2/3],[1]] }}}")).toBe("1/2/3");

    // Invalid scale factor falls back to 1
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[400],[0]] }}}")).toBe("400");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[400],[-2]] }}}")).toBe("400");
    expect(renderPlainWithGlobals("{{{ [f.scale-Qty[400],[abc]] }}}")).toBe("400");
  });

  test("P1 #10 & P2 #16: pretty links with |, #1 qty, whitespace lines, ## sections, 1-pipe lines, and stray pipe stripping", () => {
    const rawIngs =
      "  \r\n  ## Sauce Base  \r\n1 | cup | [[San Marzano|Crushed San Marzano Tomatoes]] | drained\r\n#1 | g | [[Sea Salt]] | flaky\r\n1 | [[Unstructured Line]]\r\n   ";

    // f.clean-Lines drops blank/whitespace-only lines and trims \r
    expect(
      renderPlainWithGlobals("{{{ [f.clean-Lines<raw>count[]] }}}", { raw: rawIngs })
    ).toBe("4");

    // f.is-Section-Line: true for ## Sauce Base, false for #1 | g | [[Sea Salt]] | flaky
    expect(
      renderPlainWithGlobals("{{{ [f.is-Section-Line[  ## Sauce Base  ]then[yes]else[no]] }}}")
    ).toBe("yes");
    expect(
      renderPlainWithGlobals(
        "{{{ [f.is-Section-Line<line>then[yes]else[no]] }}}",
        { line: "#1 | g | [[Sea Salt]] | flaky" }
      )
    ).toBe("no");

    // f.line-Section-Clean strips multiple # and whitespace
    expect(
      renderPlainWithGlobals("{{{ [f.line-Section-Clean<raw>,[1]] }}}", { raw: rawIngs })
    ).toBe("Sauce Base");

    // f.is-Structured-Ing requires >= 2 pipes outside [[...]]
    expect(
      renderPlainWithGlobals(
        "{{{ [f.is-Structured-Ing<line>then[yes]else[no]] }}}",
        { line: "1 | cup | [[San Marzano|Crushed San Marzano Tomatoes]] | drained" }
      )
    ).toBe("yes");
    expect(
      renderPlainWithGlobals(
        "{{{ [f.is-Structured-Ing<line>then[yes]else[no]] }}}",
        { line: "1 | [[Unstructured Line]]" }
      )
    ).toBe("no");
    expect(
      renderPlainWithGlobals(
        "{{{ [f.is-Structured-Ing<line>then[yes]else[no]] }}}",
        { line: "[[San Marzano|Crushed San Marzano Tomatoes]]" }
      )
    ).toBe("no");

    // f.line-Part preserves pretty link [[Label|Target]] and note after it
    expect(
      renderPlainWithGlobals("{{{ [f.line-Part<raw>,[2],[3]] }}}", { raw: rawIngs })
    ).toBe("[[San Marzano|Crushed San Marzano Tomatoes]]");
    expect(
      renderPlainWithGlobals("{{{ [f.line-Part<raw>,[2],[4]] }}}", { raw: rawIngs })
    ).toBe("drained");
    expect(
      renderPlainWithGlobals("{{{ [f.line-Part<raw>,[3],[1]] }}}", { raw: rawIngs })
    ).toBe("#1");

    // f.recipe-Ingredient-Names resolves pretty link target and includes #1 row
    expect(
      renderPlainWithGlobals(
        "{{{ [f.recipe-Ingredient-Names<raw>] +[join[, ]] }}}",
        { raw: rawIngs }
      )
    ).toBe("Crushed San Marzano Tomatoes, Sea Salt, 1 | [[Unstructured Line]]");

    // f.build-Ing-Line strips stray | in qty/unit/note while preserving [[Label|Target]]
    expect(
      renderPlainWithGlobals(
        "<$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/>",
        {
          q: "1|2",
          u: "c|up",
          i: "San Marzano|Crushed San Marzano Tomatoes",
          n: "a | b",
        }
      )
    ).toBe("12 | cup | [[San Marzano|Crushed San Marzano Tomatoes]] | a b");
  });

  test("helpers: f.pin-Append, f.is-Pinned, f.valid-Http-Url, f.subrecipe-Parents, and action-Create-Recipe customTitle", () => {
    // f.pin-Append uses real newline, never literal \n
    const firstPin = renderPlainWithGlobals(
      "<$text text={{{ [f.pin-Append<ex>,<en>] }}}/>",
      { ex: "", en: "Use 3.5g yeast" }
    );
    expect(firstPin).toBe("* Use 3.5g yeast");

    const secondPin = renderPlainWithGlobals(
      "<$text text={{{ [f.pin-Append<ex>,<en>] }}}/>",
      { ex: firstPin, en: "Bake 14 mins" }
    );
    expect(secondPin).toBe("* Use 3.5g yeast\n* Bake 14 mins");
    expect(secondPin).not.toContain("\\n");

    // f.is-Pinned
    expect(
      renderPlainWithGlobals("{{{ [f.is-Pinned<ex>,<en>else[no]] }}}", {
        ex: secondPin,
        en: "  Use 3.5g yeast  ",
      })
    ).toBe("yes");
    expect(
      renderPlainWithGlobals("{{{ [f.is-Pinned<ex>,<en>else[no]] }}}", {
        ex: secondPin,
        en: "yeast",
      })
    ).toBe("no");
    expect(
      renderPlainWithGlobals("{{{ [f.is-Pinned<ex>,<en>else[no]] }}}", {
        ex: secondPin,
        en: "",
      })
    ).toBe("no");

    // f.valid-Http-Url
    expect(
      renderPlainWithGlobals("{{{ [f.valid-Http-Url[https://example.com/recipe]] }}}")
    ).toBe("https://example.com/recipe");
    expect(
      renderPlainWithGlobals("{{{ [f.valid-Http-Url[http://example.com]] }}}")
    ).toBe("http://example.com");
    expect(
      renderPlainWithGlobals("{{{ [f.valid-Http-Url[javascript:alert(1)]else[blocked]] }}}")
    ).toBe("blocked");
    expect(
      renderPlainWithGlobals("{{{ [f.valid-Http-Url[data:text/html,hi]else[blocked]] }}}")
    ).toBe("blocked");

    // f.subrecipe-Parents: catches ingredients-only references & pretty links, excludes drafts & self-links
    const subTitle = "Test Sub-Sauce";
    const parentIngOnly = "Test Parent Ingredients Only";
    const draftParent = "Draft of 'Test Draft Parent'";
    try {
      $tw.wiki.addTiddler({
        title: subTitle,
        tags: "Recipe",
        ingredients: `1 | cup | [[${subTitle}]] | self-ref`,
        text: `Self reference [[${subTitle}]]`,
      });
      $tw.wiki.addTiddler({
        title: parentIngOnly,
        tags: "Recipe",
        ingredients: `1 | cup | [[House Sauce|${subTitle}]] |`,
        text: "No mention in body text.",
      });
      $tw.wiki.addTiddler({
        title: draftParent,
        tags: "Recipe",
        "draft.of": "Test Draft Parent",
        ingredients: `1 | cup | [[${subTitle}]] |`,
        text: `[[${subTitle}]]`,
      });

      const parents = renderPlainWithGlobals(
        "{{{ [f.subrecipe-Parents<target>] +[join[, ]] }}}",
        { target: subTitle }
      );
      expect(parents).toBe(parentIngOnly);
    } finally {
      $tw.wiki.deleteTiddler(subTitle);
      $tw.wiki.deleteTiddler(parentIngOnly);
      $tw.wiki.deleteTiddler(draftParent);
    }

    // action-Create-Recipe supports customTitle
    const parser = $tw.wiki.parseText("text/vnd.tiddlywiki", "");
    const widgetNode = $tw.wiki.makeWidget(parser, {
      document: $tw.fakeDocument,
    });
    let capturedEvent = null;
    widgetNode.addEventListener("tm-new-tiddler", (event) => {
      capturedEvent = event;
      return false;
    });
    widgetNode.render($tw.fakeDocument.createElement("div"), null);
    widgetNode.invokeActionString(
      '\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<<action-Create-Recipe customTitle:"Sourdough Focaccia">>',
      widgetNode,
      {}
    );
    expect(capturedEvent).not.toBeNull();
    expect(capturedEvent.paramObject.title).toBe("Sourdough Focaccia");
  });

  test("startup-lifecycle: cleans up draft editor temps on save/delete and cascades Recipe renames", async () => {
    const oldTitle = "Old Sauce/v1";
    const newTitle = "New Sauce/v2";
    const oldKey = "Old Sauce%2Fv1";
    const newKey = "New Sauce%2Fv2";
    const draftTitle = `Draft of '${oldTitle}'`;
    const draftKey = `Draft of '${oldKey}'`;
    const logTitle = "CookLog: Old Sauce Test";
    const parentTitle = "Test Parent Pasta";

    const editorTemps = [
      `$:/temp/recipe/editor/rev/${draftKey}`,
      `$:/temp/recipe/editor/ing-mode/${draftKey}`,
      `$:/temp/recipe/editor/row/${draftKey}/20260101/0/1`,
      `$:/temp/recipe/editor/equip/${draftKey}`,
      `$:/temp/recipe/editor/quick-ing/${draftKey}`,
      `$:/temp/recipe/editor/paste/${draftKey}`,
      `$:/temp/recipe/editor/undo-ing/${draftKey}`,
      `$:/temp/recipe/editor/show-raw/${draftKey}`,
    ];

    const runtimeBuckets = [
      [`$:/temp/recipe/scale/${oldKey}`, `$:/temp/recipe/scale/${newKey}`, { text: "2" }],
      [`$:/temp/recipe/scale-input/${oldKey}`, `$:/temp/recipe/scale-input/${newKey}`, { text: "1.75" }],
      [`$:/temp/recipe/cookmode/${oldKey}`, `$:/temp/recipe/cookmode/${newKey}`, { text: "yes" }],
      [`$:/temp/recipe/mise/${oldKey}/1`, `$:/temp/recipe/mise/${newKey}/1`, { status: "done" }],
      [`$:/temp/recipe/steps/${oldKey}/2`, `$:/temp/recipe/steps/${newKey}/2`, { status: "done" }],
      [`$:/temp/recipe/stepmode/${oldKey}`, `$:/temp/recipe/stepmode/${newKey}`, { text: "yes" }],
      [`$:/temp/recipe/hide-done/${oldKey}`, `$:/temp/recipe/hide-done/${newKey}`, { text: "yes" }],
      [`$:/temp/recipe/quicklog/${oldKey}`, `$:/temp/recipe/quicklog/${newKey}`, { verdict: "Great" }],
      [`$:/temp/recipe/quicklog-open/${oldKey}`, `$:/temp/recipe/quicklog-open/${newKey}`, { text: "yes" }],
    ];

    try {
      $tw.wiki.addTiddler({ title: oldTitle, tags: ["Recipe"] });
      $tw.wiki.addTiddler({
        title: logTitle,
        tags: ["CookLog"],
        recipe: oldTitle,
        "cook-date": "2026-11-01",
      });
      $tw.wiki.addTiddler({
        title: parentTitle,
        tags: ["Recipe"],
        ingredients: `1 | cup | [[${oldTitle}]] |\n2 | tbsp | [[My Sauce|${oldTitle}]] |\n1 | tsp | [[${oldTitle}/Extra]] |`,
      });
      for (const t of editorTemps) {
        $tw.wiki.addTiddler({ title: t, text: "stale" });
      }
      for (const [oldTemp, _newTemp, fields] of runtimeBuckets) {
        $tw.wiki.addTiddler({ title: oldTemp, ...fields });
      }

      const draftTiddler = new $tw.Tiddler({
        title: draftTitle,
        tags: ["Recipe"],
        "draft.of": oldTitle,
        "draft.title": newTitle,
      });
      const savedTiddler = new $tw.Tiddler({
        title: newTitle,
        tags: ["Recipe"],
      });

      const returned = $tw.hooks.invokeHook(
        "th-saving-tiddler",
        savedTiddler,
        draftTiddler
      );
      expect(returned.fields.title).toBe(newTitle);

      // All editor temps for the draft must be cleaned up
      for (const t of editorTemps) {
        expect($tw.wiki.tiddlerExists(t)).toBe(false);
      }

      // (a) CookLog.recipe updated
      expect($tw.wiki.getTiddler(logTitle).fields.recipe).toBe(newTitle);

      // (b) Parent Recipe.ingredients links updated (plain and pretty, not subpath)
      const updatedParentIng = $tw.wiki.getTiddler(parentTitle).fields.ingredients;
      expect(updatedParentIng).toBe(
        `1 | cup | [[${newTitle}]] |\n2 | tbsp | [[My Sauce|${newTitle}]] |\n1 | tsp | [[${oldTitle}/Extra]] |`
      );

      // (c) All runtime temp state moved from oldKey to newKey
      for (const [oldTemp, newTemp, fields] of runtimeBuckets) {
        expect($tw.wiki.tiddlerExists(oldTemp)).toBe(false);
        const moved = $tw.wiki.getTiddler(newTemp);
        expect(moved).toBeDefined();
        for (const [k, v] of Object.entries(fields)) {
          expect(moved.fields[k]).toBe(v);
        }
      }

      // Verify th-deleting-tiddler hook cleans up editor temps synchronously
      const delDraft = "Draft of 'Deleted Recipe'";
      const delRowTemp = `$:/temp/recipe/editor/row/${delDraft}/2026/0/1`;
      const delDraftTiddler = new $tw.Tiddler({
        title: delDraft,
        tags: ["Recipe"],
        "draft.of": "Deleted Recipe",
      });
      $tw.wiki.addTiddler({ title: delRowTemp, qty: "123" });
      $tw.hooks.invokeHook("th-deleting-tiddler", delDraftTiddler);
      expect($tw.wiki.tiddlerExists(delRowTemp)).toBe(false);

      // Verify draft cancel/delete via wiki.deleteTiddler cleans up editor temps on change event
      const cancelDraft = "Draft of 'Cancelled Recipe'";
      const cancelTemps = [
        `$:/temp/recipe/editor/row/${cancelDraft}/2026/0/1`,
        `$:/temp/recipe/editor/paste/${cancelDraft}`,
        `$:/temp/recipe/editor/undo-ing/${cancelDraft}`,
        `$:/temp/recipe/editor/show-raw/${cancelDraft}`,
      ];
      $tw.wiki.addTiddler({
        title: cancelDraft,
        tags: ["Recipe"],
        "draft.of": "Cancelled Recipe",
      });
      for (const ct of cancelTemps) {
        $tw.wiki.addTiddler({ title: ct, text: "999" });
      }
      $tw.wiki.deleteTiddler(cancelDraft);
      await new Promise((resolve) => setTimeout(resolve, 20));
      for (const ct of cancelTemps) {
        expect($tw.wiki.tiddlerExists(ct)).toBe(false);
      }
    } finally {
      $tw.wiki.deleteTiddler(oldTitle);
      $tw.wiki.deleteTiddler(newTitle);
      $tw.wiki.deleteTiddler(logTitle);
      $tw.wiki.deleteTiddler(parentTitle);
      for (const t of editorTemps) {
        $tw.wiki.deleteTiddler(t);
      }
      for (const [oldTemp, newTemp] of runtimeBuckets) {
        $tw.wiki.deleteTiddler(oldTemp);
        $tw.wiki.deleteTiddler(newTemp);
      }
    }
  });

  test("build-plugin minifyCss preserves CSS string literals and minifies plugin JSON without touching disk", () => {
    const sampleCss = 'td::before { content: var(--label-2) ": "; /* comment */ color: red; }';
    const minified = minifyCss(sampleCss);
    expect(minified).toContain('": "');
    expect(minified).not.toContain("comment");

    const fakePlugin = {
      title: "$:/plugins/mblackman/cookbook",
      text: JSON.stringify({
        tiddlers: {
          "$:/plugins/mblackman/cookbook/styles/index": {
            title: "$:/plugins/mblackman/cookbook/styles/index",
            type: "text/css",
            text: sampleCss,
          },
          "$:/plugins/mblackman/cookbook/readme": {
            title: "$:/plugins/mblackman/cookbook/readme",
            type: "text/vnd.tiddlywiki",
            text: "! Hello",
          },
        },
      }),
    };
    const out = minifyPluginTiddlers(fakePlugin);
    const parsed = JSON.parse(out.text);
    expect(parsed.tiddlers["$:/plugins/mblackman/cookbook/styles/index"].text).toBe(minified);
    expect(parsed.tiddlers["$:/plugins/mblackman/cookbook/readme"].text).toBe("! Hello");
  });

  describe("Wave 4: Fast Capture Ergonomics", () => {
    test("f.parse-Plain-Ing-Line and f.parse-Plain-Ing-List parse plain ingredient text cleanly", () => {
      const cases = [
        ["2 cups all-purpose flour, sifted", "2 | cups | [[all-purpose flour]] | sifted"],
        ["- 1½ tbsp olive oil (extra virgin)", "1 1/2 | tbsp | [[olive oil]] | extra virgin"],
        ["1. 400g bread flour", "400 | g | [[bread flour]] |"],
        ["250ml warm water", "250 | ml | [[warm water]] |"],
        ["8 fl oz buttermilk", "8 | fl oz | [[buttermilk]] |"],
        ["2 cups of crushed tomatoes, drained", "2 | cups | [[crushed tomatoes]] | drained"],
        ["3 cloves garlic (minced), divided", "3 | cloves | [[garlic]] | minced, divided"],
        ["For the Sauce:", "# For the Sauce"],
        ["## Topping", "# Topping"],
        ["10 | g | [[Sea Salt]] | flaky", "10 | g | [[Sea Salt]] | flaky"],
        ["pinch of kosher salt", " | pinch | [[kosher salt]] |"],
      ];

      for (const [input, expected] of cases) {
        const out = renderPlainWithGlobals(
          "<$text text={{{ [f.parse-Plain-Ing-Line<inp>] }}}/>",
          { inp: input }
        );
        expect(out).toBe(expected.trim());
      }

      // Blank or symbol-only lines return empty
      expect(
        renderPlainWithGlobals("{{{ [f.parse-Plain-Ing-Line[   ]] }}}")
      ).toBe("");
      expect(
        renderPlainWithGlobals("{{{ [f.parse-Plain-Ing-Line[-   ]] }}}")
      ).toBe("");

      // Multi-line list
      const rawList = "Dough:\n- 400g bread flour\n1/2 tsp instant yeast, fresh\n\n";
      const parsedList = renderPlainWithGlobals(
        "<$text text={{{ [f.parse-Plain-Ing-List<raw>] }}}/>",
        { raw: rawList }
      );
      expect(parsedList).toBe(
        "# Dough\n400 | g | [[bread flour]] | \n1/2 | tsp | [[instant yeast]] | fresh"
      );
    });

    test("f.format-Lines-As-Steps and f.duplicate-Line transform directions and ingredient lists", () => {
      const rawSteps = [
        "!!! Method",
        "1. Heat oil in skillet.",
        "2) Add onions and cook 5 mins.",
        "Deglaze with stock.",
        "# Already numbered",
        "* Keep bullet",
        "",
      ].join("\n");

      const formatted = renderPlainWithGlobals(
        "<$text text={{{ [f.format-Lines-As-Steps<raw>] }}}/>",
        { raw: rawSteps }
      );
      expect(formatted).toBe(
        [
          "!!! Method",
          "# Heat oil in skillet.",
          "# Add onions and cook 5 mins.",
          "# Deglaze with stock.",
          "# Already numbered",
          "* Keep bullet",
        ].join("\n")
      );

      const ingList = "# Dough\n400 | g | [[Bread Flour]] |\n10 | g | [[Sea Salt]] |";
      const duplicated = renderPlainWithGlobals(
        "<$text text={{{ [f.duplicate-Line<raw>,[2]] }}}/>",
        { raw: ingList }
      );
      expect(duplicated).toBe(
        "# Dough\n400 | g | [[Bread Flour]] |\n400 | g | [[Bread Flour]] |\n10 | g | [[Sea Salt]] |"
      );
    });

    test("action-Quick-Create-Recipe dispatches tm-new-tiddler with title, default equipment, and clears temp", () => {
      const quickTemp = "$:/temp/recipe/quick-new-title";
      try {
        $tw.wiki.addTiddler({ title: quickTemp, text: "  Garlic Chili Noodles  " });

        const parser = $tw.wiki.parseText("text/vnd.tiddlywiki", "");
        const widgetNode = $tw.wiki.makeWidget(parser, {
          document: $tw.fakeDocument,
        });
        let capturedEvent = null;
        widgetNode.addEventListener("tm-new-tiddler", (event) => {
          capturedEvent = event;
          return false;
        });
        widgetNode.render($tw.fakeDocument.createElement("div"), null);
        widgetNode.invokeActionString(
          "\\import [[$:/plugins/mblackman/cookbook/procedures]]\n\\import [[$:/plugins/mblackman/cookbook/procedures-capture]]\n<<action-Quick-Create-Recipe>>",
          widgetNode,
          {}
        );

        expect(capturedEvent).not.toBeNull();
        expect(capturedEvent.paramObject.title).toBe("Garlic Chili Noodles");
        expect(capturedEvent.paramObject.equipment).toBe(
          "[[Chef's Knife]] [[Large Skillet]]"
        );
        expect($tw.wiki.tiddlerExists(quickTemp)).toBe(false);
      } finally {
        $tw.wiki.deleteTiddler(quickTemp);
      }
    });

    test("renders Paste panel (XSS-safe preview), Undo bar, Quick Capture, and shortcut config", () => {
      const draftTitle = "Draft of 'Wave4 Capture Test'";
      const draftKey = renderPlainWithGlobals("{{{ [f.recipe-Key<t>] }}}", {
        t: draftTitle,
      });
      const modeTemp = `$:/temp/recipe/editor/ing-mode/${draftKey}`;
      const pasteTemp = `$:/temp/recipe/editor/paste/${draftKey}`;
      const undoTemp = `$:/temp/recipe/editor/undo-ing/${draftKey}`;

      try {
        $tw.wiki.addTiddler({
          title: draftTitle,
          tags: "Recipe",
          ingredients: "400 | g | [[Bread Flour]] |\n10 | g | [[Sea Salt]] |",
        });

        // Visual editor has collapsed presets, unit presets, and no undo bar initially
        const visualHtml = renderTiddlerEditBody(draftTitle);
        expect(visualHtml).toContain("tw-recipe-preset-disclosure");
        expect(visualHtml).toContain("tw-recipe-unit-presets");
        expect(visualHtml).not.toContain("tw-recipe-undo-bar");

        // Paste mode shows live preview with escaped HTML
        $tw.wiki.addTiddler({ title: modeTemp, text: "paste" });
        $tw.wiki.addTiddler({
          title: pasteTemp,
          text: "2 cups <script>alert(1)</script> flour, sifted",
        });
        const pasteHtml = renderTiddlerEditBody(draftTitle);
        expect(pasteHtml).toContain("tw-recipe-paste-panel");
        expect(pasteHtml).toContain("tw-recipe-paste-preview");
        expect(pasteHtml).not.toContain("<script>alert(1)</script>");
        expect(pasteHtml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

        // Delete row with undo -> shows undo bar -> restore restores original ingredients
        const parser = $tw.wiki.parseText("text/vnd.tiddlywiki", "");
        const widgetNode = $tw.wiki.makeWidget(parser, {
          document: $tw.fakeDocument,
        });
        widgetNode.render($tw.fakeDocument.createElement("div"), null);
        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n\\import [[$:/plugins/mblackman/cookbook/procedures-capture]]\n<$tiddler tiddler="${draftTitle}"><$let rowIdx="1"><<ing-Delete-Row-Undo>></$let></$tiddler>`,
          widgetNode,
          {}
        );

        expect($tw.wiki.getTiddler(draftTitle).fields.ingredients).toBe(
          "10 | g | [[Sea Salt]] |"
        );
        expect($tw.wiki.tiddlerExists(undoTemp)).toBe(true);
        $tw.wiki.addTiddler({ title: modeTemp, text: "visual" });
        const withUndoHtml = renderTiddlerEditBody(draftTitle);
        expect(withUndoHtml).toContain("tw-recipe-undo-bar");

        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n\\import [[$:/plugins/mblackman/cookbook/procedures-capture]]\n<$tiddler tiddler="${draftTitle}"><<ing-Undo-Restore>></$tiddler>`,
          widgetNode,
          {}
        );
        expect($tw.wiki.getTiddler(draftTitle).fields.ingredients).toBe(
          "400 | g | [[Bread Flour]] |\n10 | g | [[Sea Salt]] |"
        );
        expect($tw.wiki.tiddlerExists(undoTemp)).toBe(false);

        // Quick Capture in Dashboard & Sidebar
        const dashboardHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/dashboard"
        );
        const sidebarHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/sidebar-tab"
        );
        expect(dashboardHtml).toContain("tw-recipe-quick-capture");
        expect(sidebarHtml).toContain("tw-recipe-quick-capture");

        // Shortcut shadow tiddlers & tooltip
        expect(
          $tw.wiki.getTiddlerText("$:/config/shortcuts/cookbook-new-recipe").trim()
        ).toBe("alt-shift-R");
        const handler = $tw.wiki.getTiddler(
          "$:/plugins/mblackman/cookbook/ui/KeyboardShortcuts/new-recipe"
        );
        expect(handler.fields.tags).toContain("$:/tags/KeyboardShortcut");
        expect(handler.fields.key).toBe("((cookbook-new-recipe))");
        const btnHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/Buttons/new-recipe"
        );
        expect(btnHtml).toContain("alt-shift-R");
      } finally {
        $tw.wiki.deleteTiddler(draftTitle);
        $tw.wiki.deleteTiddler(modeTemp);
        $tw.wiki.deleteTiddler(pasteTemp);
        $tw.wiki.deleteTiddler(undoTemp);
        const leaked = $tw.wiki.filterTiddlers(
          "[all[tiddlers]prefix[$:/temp/recipe/editor/]]"
        );
        for (const t of leaked) {
          $tw.wiki.deleteTiddler(t);
        }
      }
    });
  });

  describe("Wave 4: Active Cooking & Countertop Ergonomics", () => {
    test("f.format-Kitchen-Qty snaps volume fractions while keeping metric/weight values decimal", () => {
      // Volume & count units snap to Unicode fractions
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.125],[tsp]] }}}")).toBe("⅛");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.25],[cup]] }}}")).toBe("¼");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.33],[cup]] }}}")).toBe("⅓");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.375],[tsp]] }}}")).toBe("⅜");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.5],[tbsp]] }}}")).toBe("½");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.625],[cup]] }}}")).toBe("⅝");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.67],[cups]] }}}")).toBe("⅔");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.75],[fl oz]] }}}")).toBe("¾");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.875],[cup]] }}}")).toBe("⅞");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[1.5],[cups]] }}}")).toBe("1½");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[2.25],[sticks]] }}}")).toBe("2¼");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[1.98],[cup]] }}}")).toBe("2");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.5],[]] }}}")).toBe("½");

      // Out-of-tolerance stays decimal
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.43],[cup]] }}}")).toBe("0.43");

      // Weights & metric units stay decimal
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.5],[g]] }}}")).toBe("0.5");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[1.5],[kg]] }}}")).toBe("1.5");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[0.25],[oz]] }}}")).toBe("0.25");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[1.5],[lb]] }}}")).toBe("1.5");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[250.5],[ml]] }}}")).toBe("250.5");

      // Non-numeric passes through unchanged
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[pinch],[tsp]] }}}")).toBe("pinch");
      expect(renderPlainWithGlobals("{{{ [f.format-Kitchen-Qty[2-3],[cloves]] }}}")).toBe("2-3");
    });

    test("step helper functions parse # steps, find first unchecked step, and preserve non-step notes", () => {
      const recTitle = "Wave4 Step Helpers Test";
      const stepsPrefix = `$:/temp/recipe/steps/${recTitle}/`;
      const body = [
        "!!! Directions",
        "# Mix dry ingredients.",
        "# Whisk in warm water.",
        "# Rest 30 minutes.",
        "",
        "!!! Chef Notes",
        "* Rest overnight for extra flavor.",
      ].join("\n");

      try {
        expect(
          renderPlainWithGlobals("{{{ [f.step-Count<raw>] }}}", { raw: body })
        ).toBe("3");
        expect(
          renderPlainWithGlobals(
            "<$text text={{{ =[f.step-Lines<raw>] +[join[ ; ]] }}}/>",
            { raw: body }
          )
        ).toBe("# Mix dry ingredients. ; # Whisk in warm water. ; # Rest 30 minutes.");
        expect(
          renderPlainWithGlobals("{{{ [f.step-Body[# Mix dry ingredients.]] }}}")
        ).toBe("Mix dry ingredients.");
        expect(
          renderPlainWithGlobals(
            "{{{ [f.first-Unchecked-Step<pref>,[3]] }}}",
            { pref: stepsPrefix }
          )
        ).toBe("1");

        $tw.wiki.addTiddler({ title: `${stepsPrefix}1`, status: "done" });
        expect(
          renderPlainWithGlobals(
            "{{{ [f.first-Unchecked-Step<pref>,[3]] }}}",
            { pref: stepsPrefix }
          )
        ).toBe("2");

        const notes = renderPlainWithGlobals(
          "<$text text={{{ [f.non-Step-Notes<raw>] }}}/>",
          { raw: body }
        );
        expect(notes).toContain("!!! Chef Notes");
        expect(notes).toContain("* Rest overnight for extra flavor.");
        expect(notes).not.toContain("!!! Directions");
        expect(notes).not.toContain("# Mix dry ingredients.");
      } finally {
        $tw.wiki.deleteTiddler(`${stepsPrefix}1`);
      }
    });

    test("renders Step Checklist, Target-Yield stepper, Hide Done, Reset Session, and sticky Countertop Bar", () => {
      const recipeTitle = "Crisis-Proof Cast Iron Pan Pizza";
      const scaleState = `$:/temp/recipe/scale/${recipeTitle}`;
      const scaleInputState = `$:/temp/recipe/scale-input/${recipeTitle}`;
      const stepModeState = `$:/temp/recipe/stepmode/${recipeTitle}`;
      const step1State = `$:/temp/recipe/steps/${recipeTitle}/1`;
      const mise1State = `$:/temp/recipe/mise/${recipeTitle}/2`;
      const hideDoneState = `$:/temp/recipe/hide-done/${recipeTitle}`;

      try {
        // Apply custom scale via recipe-Apply-Custom-Scale
        $tw.wiki.addTiddler({ title: scaleInputState, text: "1.5" });
        const actionWidget = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: recipeTitle, storyTiddler: recipeTitle },
          }
        );
        actionWidget.render($tw.fakeDocument.createElement("div"), null);
        actionWidget.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<$tiddler tiddler="${recipeTitle}"><<recipe-Apply-Custom-Scale>></$tiddler>`,
          actionWidget,
          {}
        );
        expect($tw.wiki.getTiddlerText(scaleState)).toBe("1.5");
        expect($tw.wiki.tiddlerExists(scaleInputState)).toBe(false);

        // Enable Step Checklist, mark step 1 and ingredient 2 done, and activate Hide Done
        $tw.wiki.addTiddler({ title: stepModeState, text: "yes" });
        $tw.wiki.addTiddler({ title: step1State, status: "done" });
        $tw.wiki.addTiddler({ title: mise1State, status: "done" });
        $tw.wiki.addTiddler({ title: hideDoneState, text: "yes" });

        const html = renderTiddlerBody(recipeTitle);
        expect(html).toContain("tw-recipe-yield-stepper");
        expect(html).toContain("tw-recipe-scale-active-badge");
        expect(html).toContain("Scaled 1.5×");
        expect(html).toContain("tw-recipe-countertop-bar");
        expect(html).toContain("tw-recipe-peek-drawer");
        expect(html).toContain("tw-recipe-peek-body");
        expect(html).toContain("tw-recipe-progress-pill");
        expect(html).toContain("tw-recipe-ing-list tw-recipe-hide-done");
        expect(html).toContain("tw-recipe-ing-row tw-recipe-ing-done");
        expect(html).toContain("tw-recipe-step-list");
        expect(html).toContain("tw-recipe-step-item is-done");
        expect(html).toContain("tw-recipe-step-item is-current");
        expect(html).toContain("Current");
        expect(html).toContain("Reset Session");

        // Trigger Reset Session action (clears mise, steps, hide-done)
        actionWidget.invokeActionString(
          `<$action-deletetiddler $filter="[all[tiddlers]prefix[$:/temp/recipe/mise/${recipeTitle}/]] [all[tiddlers]prefix[$:/temp/recipe/steps/${recipeTitle}/]] [[${hideDoneState}]]"/>`,
          actionWidget,
          {}
        );
        expect($tw.wiki.tiddlerExists(mise1State)).toBe(false);
        expect($tw.wiki.tiddlerExists(step1State)).toBe(false);
        expect($tw.wiki.tiddlerExists(hideDoneState)).toBe(false);
      } finally {
        $tw.wiki.deleteTiddler(scaleState);
        $tw.wiki.deleteTiddler(scaleInputState);
        $tw.wiki.deleteTiddler(stepModeState);
        $tw.wiki.deleteTiddler(step1State);
        $tw.wiki.deleteTiddler(mise1State);
        $tw.wiki.deleteTiddler(hideDoneState);
      }
    });
  });

  describe("Wave 4: Recipe Testing & Iteration Loop", () => {
    test("f.cooklog-Avg-Rating, f.rating-Tier, f.notes-Append, and f.is-Note-Applied behave accurately", () => {
      const rec = "Wave4 Rating Test Recipe";
      const logs = [
        { title: "Wave4 Log 1", tags: "CookLog", recipe: rec, "cook-date": "2026-10-01", "session-rating": "5" },
        { title: "Wave4 Log 2", tags: "CookLog", recipe: rec, "cook-date": "2026-10-05", "session-rating": "5" },
        { title: "Wave4 Log 3", tags: "CookLog", recipe: rec, "cook-date": "2026-10-10", "session-rating": "4" },
        { title: "Wave4 Log Unrated", tags: "CookLog", recipe: rec, "cook-date": "2026-10-12", "session-rating": "" },
        { title: "Draft of 'Wave4 Log 1'", tags: "CookLog", "draft.of": "Wave4 Log 1", recipe: rec, "session-rating": "1" },
      ];

      try {
        $tw.wiki.addTiddler({ title: rec, tags: "Recipe" });
        for (const l of logs) {
          $tw.wiki.addTiddler(l);
        }

        // Duplicate-safe average: (5 + 5 + 4) / 3 = 4.7, excludes unrated & draft
        expect(
          renderPlainWithGlobals("{{{ [f.cooklog-Avg-Rating<r>] }}}", { r: rec })
        ).toBe("4.7");

        // f.rating-Tier
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[5]] }}}")).toBe("high");
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[4]] }}}")).toBe("high");
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[3]] }}}")).toBe("mid");
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[2]] }}}")).toBe("low");
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[1]] }}}")).toBe("low");
        expect(renderPlainWithGlobals("{{{ [f.rating-Tier[]] }}}")).toBe("");

        // f.notes-Append & f.is-Note-Applied deduplication
        const appended = renderPlainWithGlobals(
          "<$text text={{{ [f.notes-Append<ex>,[2026-11-01],[Used 3g yeast - Nailed It]] }}}/>",
          { ex: "# Mix dough." }
        );
        expect(appended).toBe("# Mix dough.\n* 2026-11-01: Used 3g yeast - Nailed It");
        expect(
          renderPlainWithGlobals(
            "{{{ [f.is-Note-Applied<ex>,[2026-11-01],[Used 3g yeast - Nailed It]] }}}",
            { ex: appended }
          )
        ).toBe("yes");
        // Calling notes-Append again must not duplicate the bullet
        const appendedAgain = renderPlainWithGlobals(
          "<$text text={{{ [f.notes-Append<ex>,[2026-11-01],[Used 3g yeast - Nailed It]] }}}/>",
          { ex: appended }
        );
        expect(appendedAgain).toBe(appended);
      } finally {
        $tw.wiki.deleteTiddler(rec);
        for (const l of logs) {
          $tw.wiki.deleteTiddler(l.title);
        }
      }
    });

    test("recipe-quicklog renders inline panel and action-Save-Quick-Log saves with scale, pin-next, and status/rating sync", () => {
      const rec = "Wave4 QuickLog Recipe";
      const scaleState = `$:/temp/recipe/scale/${rec}`;
      const openState = `$:/temp/recipe/quicklog-open/${rec}`;
      const draftLog = `$:/temp/recipe/quicklog/${rec}`;
      const createdLogs = [];

      try {
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          status: "To Try",
          rating: "",
          "pinned-tweaks": "",
          text: "# Bake at 450F.",
        });
        $tw.wiki.addTiddler({ title: scaleState, text: "2" });

        // Closed by default
        const closedHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-quicklog",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(closedHtml).not.toContain("tw-recipe-quicklog-panel");

        // Open panel
        $tw.wiki.addTiddler({ title: openState, text: "yes" });
        const openHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-quicklog",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(openHtml).toContain("tw-recipe-quicklog-panel");
        expect(openHtml).toContain("tw-recipe-rating-pills");
        expect(openHtml).toContain("tw-recipe-verdict-chips");
        expect(openHtml).toContain("tw-recipe-quicklog-toggles");

        // Populate quicklog draft without explicit scale-used (should inherit 2x)
        $tw.wiki.addTiddler({
          title: draftLog,
          "cook-date": "2026-11-15",
          "session-rating": "5",
          modifications: "Baked 2 mins longer",
          verdict: "Nailed It",
          "next-time": "Keep 2 mins longer bake",
          "pin-next": "yes",
          "sync-recipe": "yes",
          text: "Golden crust.",
        });

        const widgetNode = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: rec, storyTiddler: rec },
          }
        );
        widgetNode.render($tw.fakeDocument.createElement("div"), null);
        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]\n<$tiddler tiddler="${rec}"><<action-Save-Quick-Log>></$tiddler>`,
          widgetNode,
          {}
        );

        const logs = $tw.wiki.filterTiddlers(
          `[tag[CookLog]field:recipe[${rec}]]`
        );
        createdLogs.push(...logs);
        expect(logs.length).toBe(1);
        const savedLog = $tw.wiki.getTiddler(logs[0]);
        expect(savedLog.fields["scale-used"]).toBe("2x");
        expect(savedLog.fields["session-rating"]).toBe("5");
        expect(savedLog.fields.verdict).toBe("Nailed It");

        // Recipe updated: pinned-tweaks, rating, and status To Try -> Tested
        const updatedRec = $tw.wiki.getTiddler(rec);
        expect(updatedRec.fields["pinned-tweaks"]).toBe("* Keep 2 mins longer bake");
        expect(updatedRec.fields.rating).toBe("5");
        expect(updatedRec.fields.status).toBe("Tested");

        // Temp draft deleted and panel closed
        expect($tw.wiki.tiddlerExists(draftLog)).toBe(false);
        expect($tw.wiki.getTiddlerText(openState)).toBe("no");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        $tw.wiki.deleteTiddler(scaleState);
        $tw.wiki.deleteTiddler(openState);
        $tw.wiki.deleteTiddler(draftLog);
        for (const l of createdLogs) {
          $tw.wiki.deleteTiddler(l);
        }
      }
    });

    test("recipe-cooklogs renders stats, iterations, folding >3 logs, dedup Pin/Apply, and CookLog view/edit pills", () => {
      const rec = "Wave4 History Recipe";
      const logDefs = [
        { title: "Wave4 Hist 1", tags: "CookLog", recipe: rec, "cook-date": "2026-09-01", "session-rating": "2", modifications: "Too salty", verdict: "Adjust Seasoning", "next-time": "Halve salt" },
        { title: "Wave4 Hist 2", tags: "CookLog", recipe: rec, "cook-date": "2026-09-10", "session-rating": "3", modifications: "Less salt", verdict: "Needs Tweaks", "next-time": "Add lemon" },
        { title: "Wave4 Hist 3", tags: "CookLog", recipe: rec, "cook-date": "2026-09-20", "session-rating": "4", modifications: "Added lemon", verdict: "Great", "next-time": "Toast spices" },
        { title: "Wave4 Hist 4", tags: "CookLog", recipe: rec, "cook-date": "2026-10-01", "session-rating": "5", modifications: "Toasted spices", verdict: "Nailed It", "next-time": "Keep exact ratios" },
      ];

      try {
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          "pinned-tweaks": "",
          text: "# Cook dish.",
        });
        for (const d of logDefs) {
          $tw.wiki.addTiddler(d);
        }

        const logsHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-cooklogs",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(logsHtml).toContain("tw-recipe-cooklog-stats");
        expect(logsHtml).toContain("Cooked 4× · Avg ★ 3.5/5 · Last: 2026-10-01");
        expect(logsHtml).toContain("tw-recipe-cooklog-iter");
        expect(logsHtml).toContain("#4");
        expect(logsHtml).toContain("#1");
        expect(logsHtml).toContain("is-rating-high");
        expect(logsHtml).toContain("is-rating-mid");
        expect(logsHtml).toContain("is-rating-low");
        expect(logsHtml).toContain("tw-recipe-cooklog-older");
        expect(logsHtml).toContain("Show 1 older session");
        expect(logsHtml).toContain("tw-recipe-cooklog-actions");

        // Deduplicated Pin & Apply actions
        const widgetNode = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: rec, storyTiddler: rec },
          }
        );
        widgetNode.render($tw.fakeDocument.createElement("div"), null);
        const invokePinAndApply = [
          "\\import [[$:/plugins/mblackman/cookbook/procedures]]",
          "\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]",
          `<$tiddler tiddler="${rec}">`,
          '<$transclude $variable="action-Pin-Entry" recipeTitle=<<currentTiddler>> entry="Keep exact ratios"/>',
          '<$transclude $variable="action-Apply-To-Notes" recipeTitle=<<currentTiddler>> dateStr="2026-10-01" entry="Toasted spices - Nailed It"/>',
          "</$tiddler>",
        ].join("\n");

        widgetNode.invokeActionString(invokePinAndApply, widgetNode, {});
        widgetNode.invokeActionString(invokePinAndApply, widgetNode, {});

        expect($tw.wiki.getTiddler(rec).fields["pinned-tweaks"]).toBe(
          "* Keep exact ratios"
        );
        expect($tw.wiki.getTiddler(rec).fields.text).toBe(
          "# Cook dish.\n* 2026-10-01: Toasted spices - Nailed It"
        );

        const afterPinHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-cooklogs",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(afterPinHtml).toContain("✓ Pinned");
        expect(afterPinHtml).toContain("✓ Applied to Notes");

        // CookLog ViewTemplate & EditTemplate Wave 4 polish
        const cookLogViewHtml = renderTiddlerBody("Wave4 Hist 4");
        expect(cookLogViewHtml).toContain("tw-recipe-cooklog-iter");
        expect(cookLogViewHtml).toContain("#4 of 4");
        expect(cookLogViewHtml).toContain("is-rating-high");
        expect(cookLogViewHtml).toContain("tw-recipe-cooklog-actions");

        const cookLogEditHtml = renderTiddlerEditBody("Wave4 Hist 4");
        expect(cookLogEditHtml).toContain("tw-recipe-rating-pills");
        expect(cookLogEditHtml).toContain("tw-recipe-verdict-chips");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        for (const d of logDefs) {
          $tw.wiki.deleteTiddler(d.title);
        }
      }
    });
  });

  describe("Wave 5B: QA Bugfix Regressions", () => {
    test("P1 #2: .tw-recipe-section-header omits suite-toolbar so print preserves section headings", () => {
      const html = renderTiddlerBody("Crisis-Proof Cast Iron Pan Pizza");
      expect(html).toContain('class="tw-recipe-section-header"');
      expect(html).not.toContain("tw-recipe-section-header suite-toolbar");
      expect(html).toContain("tw-recipe-section-controls");
    });

    test("P1 #4: f.pin-Clean, f.pin-Append, f.is-Pinned, and action-Pin-Entry normalize multiline and *-prefixed text", () => {
      expect(
        renderPlainWithGlobals("{{{ [f.pin-Clean<v>] }}}", {
          v: "  * Line 1\r\n\r\nLine 2  ",
        })
      ).toBe("Line 1 Line 2");
      expect(
        renderPlainWithGlobals("{{{ [f.pin-Clean<v>] }}}", { v: " *  \n  " })
      ).toBe("");

      const appended = renderPlainWithGlobals(
        "<$text text={{{ [f.pin-Append<ex>,<en>] }}}/>",
        { ex: "", en: "Subbed shallots\nBaked 3 mins longer" }
      );
      expect(appended).toBe("* Subbed shallots Baked 3 mins longer");
      expect(appended).not.toContain("\n");

      expect(
        renderPlainWithGlobals("{{{ [f.is-Pinned<ex>,<en>else[no]] }}}", {
          ex: appended,
          en: "Subbed shallots\nBaked 3 mins longer",
        })
      ).toBe("yes");
      expect(
        renderPlainWithGlobals("{{{ [f.is-Pinned<ex>,<en>else[no]] }}}", {
          ex: appended,
          en: "* Subbed shallots\r\nBaked 3 mins longer",
        })
      ).toBe("yes");

      // End-to-end action-Pin-Entry dedup with multiline CookLog modifications
      const rec = "Wave5B Multiline Pin Recipe";
      const log = "Wave5B Multiline Pin Log";
      const multilineMod = "Subbed shallots\nBaked 3 mins longer";
      try {
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          "pinned-tweaks": "",
        });
        $tw.wiki.addTiddler({
          title: log,
          tags: "CookLog",
          recipe: rec,
          "cook-date": "2026-12-01",
          modifications: multilineMod,
        });

        const widgetNode = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: rec, storyTiddler: rec },
          }
        );
        widgetNode.render($tw.fakeDocument.createElement("div"), null);

        const pinTwice = [
          "\\import [[$:/plugins/mblackman/cookbook/procedures]]",
          "\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]",
          `<$let modText={{{ [[${log}]get[modifications]] }}}>`,
          `<$transclude $variable="action-Pin-Entry" recipeTitle="${rec}" entry=<<modText>>/>`,
          `<$transclude $variable="action-Pin-Entry" recipeTitle="${rec}" entry=<<modText>>/>`,
          `<$transclude $variable="action-Pin-Entry" recipeTitle="${rec}" entry="* Subbed shallots\nBaked 3 mins longer"/>`,
          "</$let>",
        ].join("\n");
        widgetNode.invokeActionString(pinTwice, widgetNode, {});

        expect($tw.wiki.getTiddler(rec).fields["pinned-tweaks"]).toBe(
          "* Subbed shallots Baked 3 mins longer"
        );

        const logsHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-cooklogs",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(logsHtml).toContain("✓ Mod Pinned");
        expect(logsHtml).not.toContain("📌 Pin Mod");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        $tw.wiki.deleteTiddler(log);
      }
    });

    test("P1 #5: multi-pipe items sanitize extra pipes and preserve row columns and notes", () => {
      // Visual Editor / build-Ing-Line with multiple pipes keeps first pretty-link pipe and preserves note
      const builtMulti = renderPlainWithGlobals(
        "<$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/>",
        { q: "1", u: "cup", i: "A | B | C", n: "chopped" }
      );
      expect(builtMulti).toBe("1 | cup | [[A|B C]] | chopped");
      expect(
        renderPlainWithGlobals("{{{ [f.line-Part<raw>,[1],[3]] }}}", {
          raw: builtMulti,
        })
      ).toBe("[[A|B C]]");
      expect(
        renderPlainWithGlobals("{{{ [f.line-Part<raw>,[1],[4]] }}}", {
          raw: builtMulti,
        })
      ).toBe("chopped");

      // Single pretty link [[Label|Target]] stays intact
      const builtPretty = renderPlainWithGlobals(
        "<$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/>",
        {
          q: "1",
          u: "cup",
          i: "San Marzano|Crushed San Marzano Tomatoes",
          n: "drained",
        }
      );
      expect(builtPretty).toBe(
        "1 | cup | [[San Marzano|Crushed San Marzano Tomatoes]] | drained"
      );

      // Leading/trailing/empty pipes never break columns
      expect(
        renderPlainWithGlobals(
          "<$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/>",
          { q: "1", u: "tsp", i: "Salt | ", n: "flaky" }
        )
      ).toBe("1 | tsp | [[Salt]] | flaky");
      expect(
        renderPlainWithGlobals(
          "<$text text={{{ [f.build-Ing-Line<q>,<u>,<i>,<n>] }}}/>",
          { q: "1", u: "tsp", i: "| Kosher | Salt", n: "flaky" }
        )
      ).toBe("1 | tsp | [[Kosher Salt]] | flaky");

      // Raw bulk line with multiple pipes inside [[...]] still parses part 3 and note cleanly
      const rawBulk = "1 | cup | [[A | B | C]] | chopped";
      expect(
        renderPlainWithGlobals("{{{ [f.line-Part<raw>,[1],[3]] }}}", {
          raw: rawBulk,
        })
      ).toBe("[[A | B | C]]");
      expect(
        renderPlainWithGlobals("{{{ [f.line-Part<raw>,[1],[4]] }}}", {
          raw: rawBulk,
        })
      ).toBe("chopped");
    });

    test("P2 #6: doneIngs and doneSteps ignore stale orphaned temp keys and never exceed totals", () => {
      const rec = "Wave5B Stale Counter Recipe";
      const misePrefix = `$:/temp/recipe/mise/${rec}/`;
      const stepsPrefix = `$:/temp/recipe/steps/${rec}/`;
      const hideDoneState = `$:/temp/recipe/hide-done/${rec}`;
      const stepModeState = `$:/temp/recipe/stepmode/${rec}`;
      const temps = [
        `${misePrefix}1`, // section row index (stale)
        `${misePrefix}2`, // valid ingredient row
        `${misePrefix}4`, // deleted row index (stale)
        `${misePrefix}5`, // deleted row index (stale)
        `${stepsPrefix}1`, // valid step
        `${stepsPrefix}3`, // deleted step (stale)
        `${stepsPrefix}4`, // deleted step (stale)
        hideDoneState,
        stepModeState,
      ];

      try {
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          ingredients:
            "# Dough\n400 | g | [[Bread Flour]] |\n10 | g | [[Sea Salt]] |",
          text: "!!! Directions\n# Mix dry ingredients.\n# Bake until golden.",
        });
        // Mark stale indices + only 1 valid ingredient and 1 valid step done
        $tw.wiki.addTiddler({ title: `${misePrefix}1`, status: "done" });
        $tw.wiki.addTiddler({ title: `${misePrefix}2`, status: "done" });
        $tw.wiki.addTiddler({ title: `${misePrefix}4`, status: "done" });
        $tw.wiki.addTiddler({ title: `${misePrefix}5`, status: "done" });
        $tw.wiki.addTiddler({ title: `${stepsPrefix}1`, status: "done" });
        $tw.wiki.addTiddler({ title: `${stepsPrefix}3`, status: "done" });
        $tw.wiki.addTiddler({ title: `${stepsPrefix}4`, status: "done" });
        $tw.wiki.addTiddler({ title: hideDoneState, text: "yes" });
        $tw.wiki.addTiddler({ title: stepModeState, text: "yes" });

        const html = renderTiddlerBody(rec);
        expect(html).toContain("Prepped 1/2");
        expect(html).toContain("Steps 1/2");
        expect(html).not.toContain("Prepped 3/2");
        expect(html).not.toContain("Prepped 4/2");
        expect(html).not.toContain("Steps 3/2");
        expect(html).not.toContain("All ingredients prepped!");

        // Once the second valid ingredient (rowIdx 3) is checked, banner appears
        $tw.wiki.addTiddler({ title: `${misePrefix}3`, status: "done" });
        temps.push(`${misePrefix}3`);
        const allDoneHtml = renderTiddlerBody(rec);
        expect(allDoneHtml).toContain("Prepped 2/2");
        expect(allDoneHtml).toContain("All ingredients prepped!");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        for (const t of temps) {
          $tw.wiki.deleteTiddler(t);
        }
      }
    });

    test("P2 #7: multi-section Step Checklist renders section headings inline and omits them from bottom notes", () => {
      const rec = "Wave5B Multi-Section Recipe";
      const stepModeState = `$:/temp/recipe/stepmode/${rec}`;
      const bodyWithNotes = [
        "!!! Dough",
        "# Mix flour and water.",
        "# Knead for 5 minutes.",
        "",
        "!!! Sauce",
        "# Crush tomatoes.",
        "# Simmer 15 minutes.",
        "",
        "!!! Chef Notes",
        "* Rest overnight for deeper flavor.",
      ].join("\n");

      const bodyNoNotes = [
        "!!! Dough",
        "# Mix flour and water.",
        "",
        "!!! Sauce",
        "# Crush tomatoes.",
      ].join("\n");

      try {
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          text: bodyWithNotes,
        });
        $tw.wiki.addTiddler({ title: stepModeState, text: "yes" });

        const html = renderTiddlerBody(rec);
        const listStart = html.indexOf("tw-recipe-step-list");
        const notesStart = html.indexOf("tw-recipe-directions-notes");
        expect(listStart).toBeGreaterThan(-1);
        expect(notesStart).toBeGreaterThan(listStart);

        const stepListHtml = html.slice(listStart, notesStart);
        const notesHtml = html.slice(notesStart);

        // Headings appear inline before their respective steps without numbering them as steps
        expect(stepListHtml).toContain("tw-recipe-step-subheading");
        const doughPos = stepListHtml.indexOf("Dough");
        const mixPos = stepListHtml.indexOf("Mix flour and water.");
        const saucePos = stepListHtml.indexOf("Sauce");
        const crushPos = stepListHtml.indexOf("Crush tomatoes.");
        expect(doughPos).toBeGreaterThan(-1);
        expect(mixPos).toBeGreaterThan(doughPos);
        expect(saucePos).toBeGreaterThan(mixPos);
        expect(crushPos).toBeGreaterThan(saucePos);

        // Steps are numbered 1..4 (not shifted by section headings)
        expect(html).toContain("Steps 0/4");
        expect(stepListHtml).toContain('<span class="tw-recipe-step-num suite-tabular-nums">1</span>');
        expect(stepListHtml).toContain('<span class="tw-recipe-step-num suite-tabular-nums">2</span>');
        expect(stepListHtml).toContain('<span class="tw-recipe-step-num suite-tabular-nums">3</span>');
        expect(stepListHtml).toContain('<span class="tw-recipe-step-num suite-tabular-nums">4</span>');
        expect(stepListHtml).not.toContain('<span class="tw-recipe-step-num suite-tabular-nums">5</span>');

        // Bottom notes keep Chef Notes and omit Dough/Sauce
        expect(notesHtml).toContain("Chef Notes");
        expect(notesHtml).toContain("Rest overnight for deeper flavor.");
        expect(notesHtml).not.toContain("Dough");
        expect(notesHtml).not.toContain("Sauce");

        // When there are no trailing notes, .tw-recipe-directions-notes is omitted completely
        $tw.wiki.addTiddler({
          title: rec,
          tags: "Recipe",
          text: bodyNoNotes,
        });
        const noNotesHtml = renderTiddlerBody(rec);
        expect(noNotesHtml).toContain("tw-recipe-step-subheading");
        expect(noNotesHtml).not.toContain("tw-recipe-directions-notes");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        $tw.wiki.deleteTiddler(stepModeState);
      }
    });

    test("P2 #8: recipe-Apply-Custom-Scale accepts trailing x/× multipliers", () => {
      const rec = "Wave5B Custom Scale Recipe";
      const scaleState = `$:/temp/recipe/scale/${rec}`;
      const inputState = `$:/temp/recipe/scale-input/${rec}`;

      try {
        $tw.wiki.addTiddler({ title: rec, tags: "Recipe" });
        const widgetNode = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: rec, storyTiddler: rec },
          }
        );
        widgetNode.render($tw.fakeDocument.createElement("div"), null);

        for (const [typed, expected] of [
          ["2x", "2"],
          ["1.5×", "1.5"],
          ["1 1/2 X ", "1.5"],
          [".5x", "0.5"],
        ]) {
          $tw.wiki.addTiddler({ title: inputState, text: typed });
          widgetNode.invokeActionString(
            `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<$tiddler tiddler="${rec}"><<recipe-Apply-Custom-Scale>></$tiddler>`,
            widgetNode,
            {}
          );
          expect($tw.wiki.getTiddlerText(scaleState)).toBe(expected);
          expect($tw.wiki.tiddlerExists(inputState)).toBe(false);
        }

        // Invalid input does not overwrite scaleState
        $tw.wiki.addTiddler({ title: inputState, text: "2xx" });
        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<$tiddler tiddler="${rec}"><<recipe-Apply-Custom-Scale>></$tiddler>`,
          widgetNode,
          {}
        );
        expect($tw.wiki.getTiddlerText(scaleState)).toBe("0.5");
        expect($tw.wiki.tiddlerExists(inputState)).toBe(true);
      } finally {
        $tw.wiki.deleteTiddler(rec);
        $tw.wiki.deleteTiddler(scaleState);
        $tw.wiki.deleteTiddler(inputState);
      }
    });

    test("P2 #9: cooklog-edit provides Show Raw Fields toggle backed by $:/temp/recipe/editor/show-raw/", () => {
      const draftTitle = "Draft of 'Wave5B CookLog Raw Toggle'";
      const draftKey = renderPlainWithGlobals("{{{ [f.recipe-Key<t>] }}}", {
        t: draftTitle,
      });
      const showRawState = `$:/temp/recipe/editor/show-raw/${draftKey}`;

      try {
        $tw.wiki.addTiddler({
          title: draftTitle,
          tags: "CookLog",
          "draft.of": "Wave5B CookLog Raw Toggle",
          recipe: "Crisis-Proof Cast Iron Pan Pizza",
        });

        const hiddenHtml = renderTiddlerEditBody(draftTitle);
        expect(hiddenHtml).toContain("Show Raw Fields");
        expect(hiddenHtml).not.toContain("tw-recipe-show-raw");

        $tw.wiki.addTiddler({ title: showRawState, text: "yes" });
        const shownHtml = renderTiddlerEditBody(draftTitle);
        expect(shownHtml).toContain("tw-recipe-show-raw");
        expect(shownHtml).toContain("Hide Raw Fields");
      } finally {
        $tw.wiki.deleteTiddler(draftTitle);
        $tw.wiki.deleteTiddler(showRawState);
      }
    });

    test("P2 #11: leading-dot decimals, rounded 1.33x scale in logs, strict URL validation, and non-draft Recipe deletion cleanup", async () => {
      // Strict f.valid-Http-Url rejects embedded spaces, newlines, and bare schemes
      expect(
        renderPlainWithGlobals(
          "{{{ [f.valid-Http-Url[https://example.com/a b]else[blocked]] }}}"
        )
      ).toBe("blocked");
      expect(
        renderPlainWithGlobals(
          "{{{ [f.valid-Http-Url<u1>else[blocked]] }}}",
          { u1: "https://example.com/\nfoo" }
        )
      ).toBe("blocked");
      expect(
        renderPlainWithGlobals(
          "{{{ [f.valid-Http-Url[https://]else[blocked]] }}}"
        )
      ).toBe("blocked");

      // Leading-dot decimals in scale presets
      const presetsConfig = "$:/config/cookbook/scale-presets";
      const prevPresets = $tw.wiki.getTiddler(presetsConfig);
      try {
        $tw.wiki.addTiddler({ title: presetsConfig, text: ".5 1 2" });
        const html = renderTiddlerBody("Crisis-Proof Cast Iron Pan Pizza");
        expect(html).toContain(".5×");
      } finally {
        if (prevPresets) {
          $tw.wiki.addTiddler(prevPresets);
        } else {
          $tw.wiki.deleteTiddler(presetsConfig);
        }
      }

      // Rounded 1.33x scale in Quick Log and Full Cook Log (from 3->4 yield step 1.3333)
      const rec = "Wave5B Rounded Scale Recipe";
      const scaleState = `$:/temp/recipe/scale/${rec}`;
      const openState = `$:/temp/recipe/quicklog-open/${rec}`;
      const draftLog = `$:/temp/recipe/quicklog/${rec}`;
      const createdLogs = [];
      try {
        $tw.wiki.addTiddler({ title: rec, tags: "Recipe", "base-servings": "3" });
        $tw.wiki.addTiddler({ title: scaleState, text: "1.3333" });
        $tw.wiki.addTiddler({ title: openState, text: "yes" });

        const quickHtml = $tw.wiki.renderTiddler(
          "text/html",
          "$:/plugins/mblackman/cookbook/ui/ViewTemplate/recipe-quicklog",
          { variables: { currentTiddler: rec, storyTiddler: rec } }
        );
        expect(quickHtml).toContain("1.33x");
        expect(quickHtml).not.toContain("1.3333x");

        const widgetNode = $tw.wiki.makeWidget(
          $tw.wiki.parseText("text/vnd.tiddlywiki", ""),
          {
            document: $tw.fakeDocument,
            variables: { currentTiddler: rec, storyTiddler: rec },
          }
        );
        let capturedFullLog = null;
        widgetNode.addEventListener("tm-new-tiddler", (event) => {
          capturedFullLog = event;
          return false;
        });
        widgetNode.render($tw.fakeDocument.createElement("div"), null);
        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n<$tiddler tiddler="${rec}"><<action-Create-Cook-Log>></$tiddler>`,
          widgetNode,
          {}
        );
        expect(capturedFullLog).not.toBeNull();
        expect(capturedFullLog.paramObject["scale-used"]).toBe("1.33x");

        $tw.wiki.addTiddler({ title: draftLog, "cook-date": "2026-12-02" });
        widgetNode.invokeActionString(
          `\\import [[$:/plugins/mblackman/cookbook/procedures]]\n\\import [[$:/plugins/mblackman/cookbook/procedures-testing]]\n<$tiddler tiddler="${rec}"><<action-Save-Quick-Log>></$tiddler>`,
          widgetNode,
          {}
        );
        const logs = $tw.wiki.filterTiddlers(
          `[tag[CookLog]field:recipe[${rec}]]`
        );
        createdLogs.push(...logs);
        expect(logs.length).toBe(1);
        expect($tw.wiki.getTiddler(logs[0]).fields["scale-used"]).toBe("1.33x");
      } finally {
        $tw.wiki.deleteTiddler(rec);
        $tw.wiki.deleteTiddler(scaleState);
        $tw.wiki.deleteTiddler(openState);
        $tw.wiki.deleteTiddler(draftLog);
        for (const l of createdLogs) {
          $tw.wiki.deleteTiddler(l);
        }
      }

      // Non-draft Recipe deletion cleans RUNTIME_TEMP_BUCKETS without touching sibling recipes
      const delRec = "Wave5B Delete Me/Sub";
      const keepRec = "Wave5B Keep Me";
      const delKey = "Wave5B Delete Me%2FSub";
      const keepKey = "Wave5B Keep Me";
      const delTemps = [
        `$:/temp/recipe/scale/${delKey}`,
        `$:/temp/recipe/scale-input/${delKey}`,
        `$:/temp/recipe/cookmode/${delKey}`,
        `$:/temp/recipe/mise/${delKey}/1`,
        `$:/temp/recipe/steps/${delKey}/2`,
        `$:/temp/recipe/stepmode/${delKey}`,
        `$:/temp/recipe/hide-done/${delKey}`,
        `$:/temp/recipe/quicklog/${delKey}`,
        `$:/temp/recipe/quicklog-open/${delKey}`,
      ];
      const keepTemp = `$:/temp/recipe/scale/${keepKey}`;
      try {
        const delTiddler = new $tw.Tiddler({ title: delRec, tags: ["Recipe"] });
        $tw.wiki.addTiddler(delTiddler);
        $tw.wiki.addTiddler({ title: keepRec, tags: ["Recipe"] });
        for (const t of delTemps) {
          $tw.wiki.addTiddler({ title: t, text: "active" });
        }
        $tw.wiki.addTiddler({ title: keepTemp, text: "2" });

        $tw.hooks.invokeHook("th-deleting-tiddler", delTiddler);

        for (const t of delTemps) {
          expect($tw.wiki.tiddlerExists(t)).toBe(false);
        }
        expect($tw.wiki.getTiddlerText(keepTemp)).toBe("2");

        // Deleting a non-temp tiddler when no $:/temp/recipe/editor/ exists short-circuits cleanly
        const plainTitle = "Wave5B Plain Tiddler";
        $tw.wiki.addTiddler({ title: plainTitle, text: "hi" });
        $tw.wiki.deleteTiddler(plainTitle);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect($tw.wiki.getTiddlerText(keepTemp)).toBe("2");
      } finally {
        $tw.wiki.deleteTiddler(delRec);
        $tw.wiki.deleteTiddler(keepRec);
        $tw.wiki.deleteTiddler(keepTemp);
        for (const t of delTemps) {
          $tw.wiki.deleteTiddler(t);
        }
      }
    });
  });

  describe("Build & CSS Minification Boundary", () => {
    test("package.json explicitly declares esbuild in devDependencies and lockfile pins it", () => {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8")
      );
      expect(pkg.devDependencies).toBeDefined();
      expect(typeof pkg.devDependencies.esbuild).toBe("string");
      expect(pkg.devDependencies.esbuild.trim().length).toBeGreaterThan(0);

      const lock = JSON.parse(
        fs.readFileSync(path.join(ROOT_DIR, "package-lock.json"), "utf8")
      );
      expect(lock.packages[""].devDependencies.esbuild).toBe(
        pkg.devDependencies.esbuild
      );
      expect(lock.packages["node_modules/esbuild"]).toBeDefined();
      expect(typeof lock.packages["node_modules/esbuild"].version).toBe("string");
    });

    test("build-plugin minifies styles/index.css in output artifacts while preserving CSS features and leaving source untouched", () => {
      const indexCssPath = path.join(
        ROOT_DIR,
        "plugins",
        "mblackman",
        "cookbook",
        "styles",
        "index.css"
      );
      const suiteTokensPath = path.join(
        ROOT_DIR,
        "plugins",
        "mblackman",
        "cookbook",
        "styles",
        "suite-tokens.tid"
      );

      const sourceIndexBefore = fs.readFileSync(indexCssPath, "utf8");
      const sourceTokensBefore = fs.readFileSync(suiteTokensPath, "utf8");

      const originalLog = console.log;
      console.log = () => {};
      try {
        buildPluginMain();
      } finally {
        console.log = originalLog;
        // Clean any transient runtime tiddlers emitted in demo/tiddlers/
        const demoTiddlersDir = path.join(ROOT_DIR, "demo", "tiddlers");
        for (const f of fs.readdirSync(demoTiddlersDir)) {
          if (
            f.startsWith("$__StoryList") ||
            f.startsWith("$__HistoryList") ||
            f.startsWith("$__UpgradeLibrary")
          ) {
            fs.rmSync(path.join(demoTiddlersDir, f), {
              recursive: true,
              force: true,
            });
          }
        }
      }

      // Source files under plugins/ must remain byte-for-byte untouched
      expect(fs.readFileSync(indexCssPath, "utf8")).toBe(sourceIndexBefore);
      expect(fs.readFileSync(suiteTokensPath, "utf8")).toBe(sourceTokensBefore);

      // Verify build/cookbook-plugin.json, dist/cookbook-plugin.json, and build/cookbook.tid
      const buildJson = JSON.parse(
        fs.readFileSync(
          path.join(ROOT_DIR, "build", "cookbook-plugin.json"),
          "utf8"
        )
      );
      const distJson = JSON.parse(
        fs.readFileSync(
          path.join(ROOT_DIR, "dist", "cookbook-plugin.json"),
          "utf8"
        )
      );
      const buildTid = fs.readFileSync(
        path.join(ROOT_DIR, "build", "cookbook.tid"),
        "utf8"
      );
      const tidBodyIdx = buildTid.indexOf("\n\n");
      expect(tidBodyIdx).toBeGreaterThan(0);

      const buildPayload = JSON.parse(buildJson.text);
      const distPayload = JSON.parse(distJson[0].text);
      const tidPayload = JSON.parse(buildTid.slice(tidBodyIdx + 2));

      for (const payload of [buildPayload, distPayload, tidPayload]) {
        const builtIndex =
          payload.tiddlers["$:/plugins/mblackman/cookbook/styles/index"];
        expect(builtIndex).toBeDefined();
        expect(builtIndex.type).toBe("text/css");
        expect(builtIndex.text.length).toBeLessThan(sourceIndexBefore.length);
        // Preserves modern CSS features and rules
        expect(builtIndex.text).toContain("--suite-");
        expect(builtIndex.text).toContain(":where(");
        expect(builtIndex.text).toContain("color-mix(in oklab");
        expect(builtIndex.text).toContain("@media print");
      }

      // Explicitly verify CSS string literal preservation (e.g. content: ": ")
      const sampleWithColon =
        'td::before { content: ": "; color: color-mix(in oklab, var(--suite-fg-primary) 80%, transparent); } @media print { :where(.a) { display: none; } }';
      const minSample = minifyCss(sampleWithColon);
      expect(minSample).toContain('content:": "');
      expect(minSample).toContain("color-mix(in oklab");
      expect(minSample).toContain("@media print");
      expect(minSample).toContain(":where(.a)");
    });

    test("build-plugin leaves styles/suite-tokens.tid un-minified with <<colour ...>> and WikiText intact", () => {
      const suiteTokensPath = path.join(
        ROOT_DIR,
        "plugins",
        "mblackman",
        "cookbook",
        "styles",
        "suite-tokens.tid"
      );
      const rawFile = fs.readFileSync(suiteTokensPath, "utf8");
      const splitIdx = rawFile.indexOf("\n\n");
      const expectedBody = rawFile.slice(splitIdx + 2).replace(/\r\n/g, "\n").trim();

      const buildJson = JSON.parse(
        fs.readFileSync(
          path.join(ROOT_DIR, "build", "cookbook-plugin.json"),
          "utf8"
        )
      );
      const payload = JSON.parse(buildJson.text);
      const builtTokens =
        payload.tiddlers["$:/plugins/mblackman/cookbook/styles/suite-tokens"];

      expect(builtTokens).toBeDefined();
      expect(builtTokens.type).toBe("text/vnd.tiddlywiki");
      expect(builtTokens.text.trim()).toBe(expectedBody);
      expect(builtTokens.text).toContain("\\rules only");
      expect(builtTokens.text).toContain("<<colour primary>>");
      expect(builtTokens.text).toContain("<<colour page-background>>");
      expect(builtTokens.text).toContain("{{{ [{$:/palette}get[color-scheme]");
    });

    test("defensive guard skips WikiText-templated stylesheets instead of passing them to esbuild", () => {
      expect(hasWikiTextSyntax("body { color: <<colour foreground>>; }")).toBe(true);
      expect(hasWikiTextSyntax("body { color: {{!!color}}; }")).toBe(true);
      expect(hasWikiTextSyntax("\\define x() red\nbody { color: <<x>>; }")).toBe(true);
      expect(hasWikiTextSyntax("<$list filter='[tag[a]]'>.a{}</$list>")).toBe(true);
      expect(hasWikiTextSyntax('.a { content: ": "; color: color-mix(in oklab, red 50%, blue); }')).toBe(false);

      const warnings = [];
      const warn = (msg) => warnings.push(msg);

      const templatedCssText =
        ":root { --bad: <<colour primary>>; --trans: {{$:/Palette}}; }";
      const wikiTokensText =
        "\\rules only macrocallinline\n:root { --accent: <<colour primary>>; }";
      const validCssText =
        '/* ok */ .box::before { content: ": "; color: var(--suite-accent); }';

      expect(
        shouldMinifyCssTiddler(
          "$:/plugins/mblackman/cookbook/styles/suite-tokens",
          { type: "text/vnd.tiddlywiki", text: wikiTokensText },
          warn
        )
      ).toBe(false);
      // Normal text/vnd.tiddlywiki stylesheets are skipped silently without warnings
      expect(warnings).toHaveLength(0);

      const fakePlugin = {
        title: "$:/plugins/mblackman/cookbook",
        text: JSON.stringify({
          tiddlers: {
            "$:/plugins/mblackman/cookbook/styles/suite-tokens": {
              title: "$:/plugins/mblackman/cookbook/styles/suite-tokens",
              type: "text/vnd.tiddlywiki",
              text: wikiTokensText,
            },
            "$:/plugins/mblackman/cookbook/styles/mislabeled": {
              title: "$:/plugins/mblackman/cookbook/styles/mislabeled",
              type: "text/css",
              text: templatedCssText,
            },
            "$:/plugins/mblackman/cookbook/styles/pure": {
              title: "$:/plugins/mblackman/cookbook/styles/pure",
              type: "text/css",
              text: validCssText,
            },
          },
        }),
      };

      const out = minifyPluginTiddlers(fakePlugin, { warn });
      const parsed = JSON.parse(out.text);

      // Pure text/css tiddler is minified
      expect(
        parsed.tiddlers["$:/plugins/mblackman/cookbook/styles/pure"].text
      ).toBe(minifyCss(validCssText));
      // text/vnd.tiddlywiki stylesheet is untouched
      expect(
        parsed.tiddlers["$:/plugins/mblackman/cookbook/styles/suite-tokens"].text
      ).toBe(wikiTokensText);
      // Mislabeled text/css with WikiText syntax is skipped & preserved with warning
      expect(
        parsed.tiddlers["$:/plugins/mblackman/cookbook/styles/mislabeled"].text
      ).toBe(templatedCssText);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("mislabeled");
      expect(warnings[0]).toContain("text/vnd.tiddlywiki");
    });
  });
});
