# Recipes

A small web app, locked with a code. Everything private is inside `book.bin`, encrypted with that code (AES-GCM, key made with PBKDF2). `family.json` is encrypted the same way. The code is not written anywhere in this repository, and must never be.

## Changing the app

1. `CODE=.... node tools/build.js open . ../open` puts the readable app in a folder outside this repository.
2. Change it there. For every upload raise the number in both `sw.js` (`recipes-N`) and `index.html` (`?v=N`), or phones will not notice the update.
3. `CODE=.... node tools/build.js lock ../open .` locks it again and writes the public files here.
4. Commit. Never commit the open folder.

Phones update by themselves and do not ask for the code again. `family.json` is written by the app: never replace it with an older copy.
