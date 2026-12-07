const fs = require("fs");

const cat = fs.readFileSync("src/models/MuseumCatalog.ts", "utf8");
const catLines = cat.split(/\r?\n/);
console.log("=== MuseumCatalog.ts (primeiras 140 linhas) ===");
for (let i = 0; i < Math.min(140, catLines.length); i++) {
  console.log(`${i + 1}: ${catLines[i]}`);
}

const scr = fs.readFileSync("src/screens/NeuroQuestScreen.tsx", "utf8");
const scrLines = scr.split(/\r?\n/);
console.log("=== NeuroQuestScreen.tsx (linhas com dialogue / choices / step / npc) ===");
scrLines.forEach((l, idx) => {
  if (/dialogue|choices|npcObj|advanceDialogue|step/i.test(l)) {
    console.log(`${idx + 1}: ${l.trim()}`);
  }
});