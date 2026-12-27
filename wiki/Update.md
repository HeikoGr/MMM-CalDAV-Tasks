# Update

From the module directory run:

```bash
cd ~/MagicMirror/modules/MMM-CalDAV-Tasks
git pull
npm ci --omit=dev
```

Restart MagicMirror after the update so the new backend code is loaded.

## Switching From `master` to `main`

The default branch is now called `main`. If you installed the module before the rename, your copy
still follows `master`. It keeps getting updates for now, but the module shows a hint on the mirror
until you switch once:

```bash
cd ~/MagicMirror/modules/MMM-CalDAV-Tasks
git remote set-branches origin main
git fetch origin
git switch main
```

Restart MagicMirror afterwards.
