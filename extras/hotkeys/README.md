# Next, Back and Tick in the guide while the game has the focus

Two ways. The helper works with every browser; the extension is for Chrome/Chromium only.

## Helper (Firefox and every other browser)

1. Run `python3 helper.py` (on NixOS without Python installed: `nix run nixpkgs#python3 -- helper.py`). It listens on
   this computer only, port 47047; another port: `python3 helper.py 5000`.
2. Switch it on in the guide: More, Settings, tick "Remote control" and, if you changed it, enter the port. The page says
   whether the helper answers. The browser remembers the setting.
3. Bind four keys in your desktop's own shortcut settings to these commands:

   ```
   curl -s http://127.0.0.1:47047/next
   curl -s http://127.0.0.1:47047/back
   curl -s http://127.0.0.1:47047/tick
   curl -s http://127.0.0.1:47047/skip
   ```

   Tick marks the highlighted challenge of the step and moves on to the next open one; skip moves on without
   ticking. First and third popped: tick, skip, tick.

Only a guide tab that is on screen listens; a tab in the background does not react. Each command answers with how many guide tabs it reached. "0 guide tab(s)" means the Play page is not open or the
remote is not switched on in that browser.

## Extension (Chrome/Chromium)

Open `chrome://extensions`, switch on Developer mode, "Load unpacked", pick this folder. Then set each of the four
keys to "Global" under `chrome://extensions/shortcuts` (Chrome only allows Ctrl+Shift+0 to 9 for global keys).
Defaults: Ctrl+Shift+2 next, Ctrl+Shift+1 back, Ctrl+Shift+3 tick, Ctrl+Shift+4 skip. Firefox has no global extension hotkeys.
