# Hotkeys for the guide while the game has the focus

A small Chrome/Chromium extension. It presses Next, Back and Tick in the open guide tab from anywhere.

Install: open `chrome://extensions`, switch on Developer mode, "Load unpacked", pick this folder.
Keys: `chrome://extensions/shortcuts`. Each of the three must be set to "Global" there (Chrome only allows
Ctrl+Shift+0 to 9 for global keys). Defaults: Ctrl+Shift+2 next, Ctrl+Shift+1 back, Ctrl+Shift+3 tick.

Limits: Firefox has no global extension hotkeys, so this is Chrome/Chromium only. The guide tab must be open on the
Play page of a mission. On Wayland, global keys work only if the browser and the desktop support the global
shortcuts portal; otherwise start the browser under XWayland, or bind the keys in the desktop instead.
