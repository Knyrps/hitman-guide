# Next, Back and Tick in the guide while the game has the focus

Two ways. The helper works with every browser; the extension is for Chrome/Chromium only.

## Helper (Firefox and every other browser)

1. Run `python3 helper.py` (on NixOS without Python installed: `nix run nixpkgs#python3 -- helper.py`). It listens on
   this computer only, port 47047.
2. Switch the remote on in the guide once: open a mission's Play page with `?remote=1` before the `#`, for example
   `https://knyrps.github.io/hitman-guide/paris/?remote=1`. The browser remembers it; `?remote=0` turns it off.
3. Bind three keys in your desktop's own shortcut settings to these commands:

   ```
   curl -s http://127.0.0.1:47047/next
   curl -s http://127.0.0.1:47047/back
   curl -s http://127.0.0.1:47047/tick
   ```

Each command answers with how many guide tabs it reached. "0 guide tab(s)" means the Play page is not open or the
remote is not switched on in that browser.

## Extension (Chrome/Chromium)

Open `chrome://extensions`, switch on Developer mode, "Load unpacked", pick this folder. Then set each of the three
keys to "Global" under `chrome://extensions/shortcuts` (Chrome only allows Ctrl+Shift+0 to 9 for global keys).
Defaults: Ctrl+Shift+2 next, Ctrl+Shift+1 back, Ctrl+Shift+3 tick. Firefox has no global extension hotkeys.
