const fs = require('fs');
const glob = require('glob');

const files = glob.sync('src/**/*.tsx');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  if (content.includes('16.9.1')) {
    // Inject import if not already
    if (!content.includes('usePatch')) {
      content = content.replace(/import React[^;]*;/, "$&\nimport { usePatch } from './PatchContext';");
      // If no generic import React was matched, we might need to find something else
      if (!content.includes('usePatch')) {
         content = "import { usePatch } from './PatchContext';\n" + content;
         // Adjust path if file is deeper
         // All files with 16.9.1 are currently directly in src/ so './PatchContext' works.
      }
    }

    // Now inject usePatch hook into component if not present
    // We can just use it where we render, but we need `const { patchVersion } = usePatch();`
    // Alternatively, we can use a simpler regex or manual edit.
  }
});
