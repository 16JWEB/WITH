import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../world/index.html',import.meta.url),'utf8');
for(const marker of ['world-compact-hud','worldHelpToggle','worldHelpPanel','aria-expanded','withCloseWorldControls','100dvh','safe-area-inset-bottom','world-help-mobile','world-help-desktop'])assert.ok(html.includes(marker),marker);
assert.ok(html.includes("if(window.withCloseWorldControls?.())return;"));
assert.ok(html.includes("html:has(#worldBack) body>main>.bar{display:none!important}"));
console.log('compact HUD source checks passed (browser verification still required)');
