const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "demo", "tiddlers");
if (fs.existsSync(dir)) {
  for (const file of fs.readdirSync(dir)) {
    if (
      file.startsWith("$__StoryList") ||
      file.startsWith("$__HistoryList") ||
      file.startsWith("$__UpgradeLibrary") ||
      file.startsWith("$__Import") ||
      file.startsWith("$__currentTiddler") ||
      file.startsWith("$__info_") ||
      file.startsWith("$__temp_") ||
      file.startsWith("$__state_")
    ) {
      try {
        fs.rmSync(path.join(dir, file), { recursive: true, force: true });
      } catch (e) {
        // ignore
      }
    }
  }
}
